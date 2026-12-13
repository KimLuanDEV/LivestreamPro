"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");

const { createAuth } = require("../security-auth");

const {
    NATIVE_ORIGIN,
    createNativeCors,
    isNativeSfuRequest
} = require("../lsp-native-cors");

const WEB = "https://livestreampro.tv";
const PRIMARY = "/api/sfu/token";
const PK = "/api/sfu/pk-token";

const SECRET = crypto.randomBytes(48).toString("hex");

function createCookie(overrides = {}, secret = SECRET) {

    const payload = Buffer.from(JSON.stringify({
        uid: "10001",
        exp: Date.now() + 600000,
        nonce: crypto.randomBytes(16).toString("hex"),
        ver: "version-1",
        ...overrides
    })).toString("base64url");

    const signature = crypto
        .createHmac("sha256", secret)
        .update(payload)
        .digest("base64url");

    return "lsp_spirit_sid=" + payload + "." + signature;
}

async function runLab(enabled, callback) {

    const users = {
        "10001": {
            role: "user",
            authVersion: "version-1",
            profile: {
                accountBlocked: false
            }
        },
        "10002": {
            role: "user",
            authVersion: "version-1",
            profile: {
                accountBlocked: true
            }
        }
    };

    const auth = createAuth({
        secret: SECRET,
        loadUsers: () => users,
        allowedOrigins: [WEB],
        allowScopedWriteOrigin: req =>
            isNativeSfuRequest(req, enabled)
    });

    const app = express();

    app.use(express.json());

    app.use(createNativeCors({
        sfuEnabled: enabled
    }));

    function handler(req, res) {

        res.json({
            ok: true,
            uid: req.auth.uid,
            sessionId: req.auth.sessionId,
            frozen: Object.isFrozen(req.auth),
            spiritUid: req.spiritUid
        });
    }

    app.post(PRIMARY, auth.requireAuth, handler);
    app.post(PK, auth.requireAuth, handler);

    app.post(
        "/api/withdraw",
        auth.requireAuth,
        handler
    );

    const server = await new Promise(resolve => {
        const instance = app.listen(
            0,
            "127.0.0.1",
            () => resolve(instance)
        );
    });

    const base =
        "http://127.0.0.1:" +
        server.address().port;

    async function request({
        path = PRIMARY,
        origin = NATIVE_ORIGIN,
        cookie = createCookie(),
        uid,
        type = "application/json"
    } = {}) {

        const headers = {
            "Content-Type": type
        };

        if (origin !== null) {
            headers.Origin = origin;
        }

        if (cookie !== null) {
            headers.Cookie = cookie;
        }

        if (uid !== undefined) {
            headers["x-uid"] = uid;
        }

        const response = await fetch(base + path, {
            method: "POST",
            headers,
            body: "{}",
            signal: AbortSignal.timeout(5000)
        });

        return {
            status: response.status,
            headers: response.headers,
            data: await response.json()
        };
    }

    try {

        await callback({
            auth,
            users,
            request
        });

    } finally {

        server.closeAllConnections();

        await new Promise(resolve => {
            server.close(resolve);
        });
    }
}

test("Native SFU Signed Session LAB", async t => {

    await runLab(true, async ({
        auth,
        users,
        request
    }) => {

        const valid = createCookie();

        for (const path of [PRIMARY, PK]) {

            await t.test(
                "Valid signed session " + path,
                async () => {

                    const result = await request({
                        path,
                        cookie: valid
                    });

                    assert.equal(result.status, 200);
                    assert.equal(result.data.ok, true);
                    assert.equal(result.data.uid, "10001");
                    assert.equal(result.data.spiritUid, "10001");
                    assert.equal(result.data.frozen, true);

                    const token = valid.slice(
                        "lsp_spirit_sid=".length
                    );

                    assert.equal(
                        result.data.sessionId,
                        crypto.createHash("sha256")
                            .update(token)
                            .digest("hex")
                    );

                    assert.equal(
                        result.headers.get("cache-control"),
                        "no-store"
                    );
                }
            );
        }

        const invalidCases = [

            ["Missing cookie", null],

            ["Malformed cookie",
                "lsp_spirit_sid=invalid"],

            ["Wrong signature",
                createCookie({}, "wrong-lab-secret")],

            ["Expired session",
                createCookie({
                    exp: Date.now() - 1000
                })],

            ["Unknown account",
                createCookie({
                    uid: "99999"
                })],

            ["Blocked account",
                createCookie({
                    uid: "10002"
                })],

            ["Invalid session version",
                createCookie({
                    ver: "old-version"
                })],

            ["Invalid nonce",
                createCookie({
                    nonce: "invalid"
                })],

            ["Duplicate session cookie",
                valid + "; " + valid],

            ["Oversized session",
                "lsp_spirit_sid=" + "a".repeat(2049)]
        ];

        for (const [name, cookie] of invalidCases) {

            await t.test(name, async () => {

                for (const path of [PRIMARY, PK]) {

                    const result = await request({
                        path,
                        cookie
                    });

                    assert.equal(result.status, 401);

                    assert.equal(
                        result.data.error,
                        "AUTH_REQUIRED"
                    );
                }
            });
        }

        const deniedCases = [

            ["Foreign origin", {
                origin: "https://evil.example"
            }],

            ["Fake native origin", {
                origin: NATIVE_ORIGIN + ".evil.example"
            }],

            ["Insecure native origin", {
                origin: "http://app.livestreampro.tv"
            }],

            ["Missing origin", {
                origin: null
            }],

            ["Null origin", {
                origin: "null"
            }]
        ];

        for (const [name, options] of deniedCases) {

            await t.test(name, async () => {

                const result = await request(options);

                assert.equal(result.status, 403);

                assert.equal(
                    result.data.error,
                    "INVALID_ORIGIN"
                );
            });
        }

        await t.test("Forged UID denied", async () => {

            const result = await request({
                uid: "10002"
            });

            assert.equal(result.status, 403);

            assert.equal(
                result.data.error,
                "UID_MISMATCH"
            );
        });

        await t.test("Matching UID accepted", async () => {

            const result = await request({
                uid: "10001"
            });

            assert.equal(result.status, 200);
        });

        await t.test("Native withdrawal denied", async () => {

            const result = await request({
                path: "/api/withdraw"
            });

            assert.equal(result.status, 403);

            assert.equal(
                result.data.error,
                "NATIVE_ROUTE_DENIED"
            );
        });

        await t.test("Non JSON denied", async () => {

            const result = await request({
                type: "text/plain"
            });

            assert.equal(result.status, 415);
        });

        await t.test("Website SFU preserved", async () => {

            for (const path of [PRIMARY, PK]) {

                const result = await request({
                    path,
                    origin: WEB
                });

                assert.equal(result.status, 200);
            }
        });

        await t.test("Website guest denied", async () => {

            const result = await request({
                origin: WEB,
                cookie: null
            });

            assert.equal(result.status, 401);
        });

        await t.test("Account block invalidation", async () => {

            users["10001"].profile.accountBlocked = true;

            auth.invalidateCache();

            const result = await request({
                cookie: valid
            });

            assert.equal(result.status, 401);

            users["10001"].profile.accountBlocked = false;

            auth.invalidateCache();
        });

        await t.test("Account session revocation", async () => {

            auth.revokeAccount(users["10001"]);

            auth.invalidateCache();

            const result = await request({
                cookie: valid
            });

            assert.equal(result.status, 401);

            assert.deepEqual(
                users["10001"].trusted,
                {}
            );
        });

        await t.test("New session after revocation", async () => {

            const result = await request({
                cookie: createCookie({
                    ver: users["10001"].authVersion
                })
            });

            assert.equal(result.status, 200);
            assert.equal(result.data.uid, "10001");
        });
    });
});

test("Native SFU Feature Disabled LAB", async t => {

    await runLab(false, async ({ request }) => {

        for (const path of [PRIMARY, PK]) {

            await t.test(
                "Native disabled " + path,
                async () => {

                    const result = await request({
                        path
                    });

                    assert.equal(result.status, 403);

                    assert.equal(
                        result.data.error,
                        "NATIVE_ROUTE_DENIED"
                    );
                }
            );

            await t.test(
                "Website preserved " + path,
                async () => {

                    const result = await request({
                        path,
                        origin: WEB
                    });

                    assert.equal(result.status, 200);
                }
            );
        }
    });
});