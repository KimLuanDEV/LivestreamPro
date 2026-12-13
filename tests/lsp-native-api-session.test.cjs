"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");

const { createAuth } = require("../security-auth");

const {
    NATIVE_ORIGIN,
    createNativeCors
} = require("../lsp-native-cors");

const WEB = "https://livestreampro.tv";
const SECRET = crypto.randomBytes(48).toString("hex");

const ROUTES = [
    "/api/all-users",
    "/api/inbox",
    "/api/me/10001",
    "/api/deposit-history"
];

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

async function runLab(enabled, callback, authAvailable = true) {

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
        allowedOrigins: [WEB]
    });

    const app = express();

    let handlerCalls = 0;

    app.use(createNativeCors({
        apiEnabled: enabled,

        requireAuth: authAvailable
            ? (req, res, next) =>
                auth.requireAuth(req, res, next)
            : undefined
    }));

    function handler(req, res) {

        handlerCalls++;

        res.json({
            ok: true,
            uid: req.auth?.uid || null,
            sessionId: req.auth?.sessionId || null,
            frozen: Object.isFrozen(req.auth),
            spiritUid: req.spiritUid || null
        });
    }

    app.get("/api/all-users", handler);
    app.get("/api/inbox", handler);
    app.get("/api/me/:uid", handler);
    app.get("/api/deposit-history", handler);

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
        path = "/api/inbox",
        method = "GET",
        origin = NATIVE_ORIGIN,
        cookie = createCookie(),
        uid,
        extraHeaders = {}
    } = {}) {

        const headers = {
            ...extraHeaders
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

        const before = handlerCalls;

        const response = await fetch(base + path, {
            method,
            headers,
            signal: AbortSignal.timeout(5000)
        });

        const raw = await response.text();

        let data = null;

        try {
            data = JSON.parse(raw);
        } catch {}

        return {
            status: response.status,
            headers: response.headers,
            data,
            handlerCalls: handlerCalls - before
        };
    }

    try {

        await callback({ request });

    } finally {

        server.closeAllConnections();

        await new Promise(resolve => {
            server.close(resolve);
        });
    }
}

test("Native API Signed Cookie LAB", async t => {

    await runLab(true, async ({ request }) => {

        const valid = createCookie();

        for (const path of ROUTES) {

            await t.test("Valid session " + path, async () => {

                const r = await request({
                    path,
                    cookie: valid
                });

                assert.equal(r.status, 200);
                assert.equal(r.data.uid, "10001");
                assert.equal(r.data.spiritUid, "10001");
                assert.equal(r.data.frozen, true);
                assert.equal(r.handlerCalls, 1);

                assert.equal(
                    r.data.sessionId,
                    crypto.createHash("sha256")
                        .update(valid.slice("lsp_spirit_sid=".length))
                        .digest("hex")
                );

                assert.equal(
                    r.headers.get("cache-control"),
                    "no-store"
                );

                assert.equal(
                    r.headers.get("access-control-allow-origin"),
                    NATIVE_ORIGIN
                );

                assert.equal(
                    r.headers.get("access-control-allow-credentials"),
                    "true"
                );
            });
        }

        const invalid = [
            ["Missing cookie", null],

            ["Malformed cookie",
                "lsp_spirit_sid=invalid"],

            ["Wrong signature",
                createCookie({}, "wrong-secret")],

            ["Expired session",
                createCookie({ exp: Date.now() - 1000 })],

            ["Unknown account",
                createCookie({ uid: "99999" })],

            ["Blocked account",
                createCookie({ uid: "10002" })],

            ["Invalid session version",
                createCookie({ ver: "old-version" })],

            ["Invalid nonce",
                createCookie({ nonce: "invalid" })],

            ["Duplicate cookie",
                valid + "; " + valid],

            ["Oversized token",
                "lsp_spirit_sid=" + "a".repeat(3000)]
        ];

        for (const [name, cookie] of invalid) {

            await t.test(name, async () => {

                const r = await request({ cookie });

                assert.equal(r.status, 401);
                assert.equal(r.handlerCalls, 0);
            });
        }

        await t.test("Forged UID denied", async () => {

            const r = await request({
                uid: "10002"
            });

            assert.equal(r.status, 403);
            assert.equal(r.handlerCalls, 0);
        });

        await t.test("Matching UID accepted", async () => {

            const r = await request({
                uid: "10001"
            });

            assert.equal(r.status, 200);
            assert.equal(r.data.uid, "10001");
            assert.equal(r.handlerCalls, 1);
        });

        await t.test("Valid preflight without cookie", async () => {

            const r = await request({
                method: "OPTIONS",
                cookie: null,
                extraHeaders: {
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "x-uid"
                }
            });

            assert.equal(r.status, 204);
            assert.equal(r.handlerCalls, 0);

            assert.equal(
                r.headers.get("access-control-allow-headers"),
                "x-uid"
            );
        });

        await t.test("Invalid preflight header", async () => {

            const r = await request({
                method: "OPTIONS",
                cookie: null,
                extraHeaders: {
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "authorization"
                }
            });

            assert.equal(r.status, 403);
            assert.equal(r.handlerCalls, 0);
        });

        await t.test("Invalid preflight method", async () => {

            const r = await request({
                method: "OPTIONS",
                cookie: null,
                extraHeaders: {
                    "Access-Control-Request-Method": "POST"
                }
            });

            assert.equal(r.status, 403);
            assert.equal(r.handlerCalls, 0);
        });

        for (const method of ["POST", "PUT", "DELETE"]) {

            await t.test("Method denied " + method, async () => {

                const r = await request({ method });

                assert.equal(r.status, 405);
                assert.equal(r.handlerCalls, 0);
            });
        }

for (const path of [
    "/api/deposit-history/extra",
    "/api/admin/delete-comment",
            "/api/withdraw",
            "/api/upload-avatar",
            "/api/me/user/extra"
        ]) {

            await t.test("Route denied " + path, async () => {

                const r = await request({ path });

                assert.equal(r.status, 403);
                assert.equal(r.handlerCalls, 0);
            });
        }

        for (const origin of [
            "https://evil.example",
            "https://app.livestreampro.tv.evil.example",
            "http://app.livestreampro.tv",
            "null",
            null
        ]) {

            await t.test("No native CORS grant " + origin, async () => {

                const r = await request({ origin });

                assert.equal(
                    r.headers.get("access-control-allow-origin"),
                    null
                );

                assert.equal(
                    r.headers.get("access-control-allow-credentials"),
                    null
                );
            });
        }


        /* DEPOSIT HISTORY SECURITY LAB */

for (const [name, cookie] of invalid) {

    await t.test(
        "Deposit History: " + name,
        async () => {

            const r = await request({
                path: "/api/deposit-history",
                cookie
            });

            assert.equal(r.status, 401);
            assert.equal(r.handlerCalls, 0);
        }
    );
}

await t.test("Deposit History forged UID denied", async () => {

    const r = await request({
        path: "/api/deposit-history",
        uid: "10002"
    });

    assert.equal(r.status, 403);
    assert.equal(r.handlerCalls, 0);
});

await t.test("Deposit History matching UID accepted", async () => {

    const r = await request({
        path: "/api/deposit-history",
        uid: "10001"
    });

    assert.equal(r.status, 200);
    assert.equal(r.data.uid, "10001");
    assert.equal(r.handlerCalls, 1);
});

for (const method of [
    "POST", "PUT", "PATCH", "DELETE"
]) {

    await t.test(
        "Deposit History denies " + method,
        async () => {

            const r = await request({
                path: "/api/deposit-history",
                method
            });

            assert.equal(r.status, 405);
            assert.equal(r.handlerCalls, 0);
        }
    );
}

await t.test("Deposit History preflight", async () => {

    const r = await request({
        path: "/api/deposit-history",
        method: "OPTIONS",
        cookie: null,
        extraHeaders: {
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "x-uid"
        }
    });

    assert.equal(r.status, 204);
    assert.equal(r.handlerCalls, 0);
});


        await t.test("Website behavior preserved", async () => {

            const r = await request({
                origin: WEB,
                cookie: null
            });

            assert.equal(r.status, 200);
            assert.equal(r.handlerCalls, 1);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                null
            );
        });
    });
});

test("Native API Feature Disabled LAB", async t => {

    await runLab(false, async ({ request }) => {

        for (const path of ROUTES) {

            await t.test("Disabled " + path, async () => {

                const r = await request({ path });

                assert.equal(r.status, 403);
                assert.equal(r.handlerCalls, 0);
            });
        }
    });
});

test("Missing authentication engine fails closed", async () => {

    await runLab(true, async ({ request }) => {

        const r = await request();

        assert.equal(r.status, 503);
        assert.equal(r.handlerCalls, 0);

        assert.equal(
            r.data.error,
            "NATIVE_AUTH_UNAVAILABLE"
        );

    }, false);
});