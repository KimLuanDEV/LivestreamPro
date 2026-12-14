"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const express = require("express");

const { createAuth } = require("../security-auth");

const {
    NATIVE_ORIGIN,
    createNativeCors,
    isScopedNativeOrigin
} = require("../lsp-native-cors");

const policy = require("../lsp-native-api-policy");

const WEB = "https://livestreampro.tv";
const SECRET = crypto.randomBytes(48).toString("hex");

const ROUTES = [
    "rent",
    "extend",
    "product/add",
    "product/update",
    "product/delete",
    "product/buy",
    "order/cancel",
    "order/contact",
    "order/done",
    "order/hide",
    "order/received",
    "order/dispute"
];

const TRANSACTIONS = [
    "rent",
    "extend",
    "product/buy"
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

async function runLab(
    enabled,
    callback,
    authAvailable = true
) {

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
            policy.isScopedWriteRequest(req, enabled)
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

    app.use(express.json());

    for (const route of ROUTES) {

        app.post(
            "/api/market/" + route,

            auth.requireAuth,

            (req, res) => {

                handlerCalls++;

                res.json({
                    ok: true,
                    uid: req.auth.uid,
                    frozen: Object.isFrozen(req.auth),
                    actor: req.headers["x-market-actor"],
                    requestId:
                        req.headers["x-market-request-id"],
                    body: req.body
                });
            }
        );
    }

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
        route = "rent",
        method = "POST",
        origin = NATIVE_ORIGIN,
        cookie = createCookie(),
        uid = "10001",
        contentType = "application/json",
        extraHeaders = {}
    } = {}) {

        const headers = {};

        if (origin !== null) {
            headers.Origin = origin;
        }

        if (cookie !== null) {
            headers.Cookie = cookie;
        }

        if (uid !== null) {
            headers["x-uid"] = uid;
        }

        if (contentType !== null) {
            headers["Content-Type"] = contentType;
        }

        if (
            method === "POST" &&
            TRANSACTIONS.includes(route)
        ) {
            headers["x-market-actor"] = "10001";

            headers["x-market-request-id"] =
                Date.now() + "." + crypto.randomUUID();
        }

        Object.assign(headers, extraHeaders);

        const before = handlerCalls;

        const response = await fetch(
            base + "/api/market/" + route,
            {
                method,
                headers,
                body: method === "POST"
                    ? JSON.stringify({ boothId: 1 })
                    : undefined,
                signal: AbortSignal.timeout(5000)
            }
        );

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

        await callback(request);

    } finally {

        server.closeAllConnections();

        await new Promise(resolve =>
            server.close(resolve)
        );
    }
}

test("Market HTTP Signed Session LAB", async t => {

    await runLab(true, async request => {

        for (const route of ROUTES) {

            await t.test("Valid POST " + route, async () => {

                const r = await request({ route });

                assert.equal(r.status, 200);
                assert.equal(r.handlerCalls, 1);
                assert.equal(r.data.uid, "10001");
                assert.equal(r.data.frozen, true);
                assert.equal(r.data.body.boothId, 1);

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

                if (TRANSACTIONS.includes(route)) {

                    assert.equal(r.data.actor, "10001");

                    assert.match(
                        r.data.requestId,
                        /^\d{13}\.[0-9a-f-]{36}$/
                    );
                }
            });

            await t.test(
                "Guest denied " + route,
                async () => {

                    const r = await request({
                        route,
                        cookie: null
                    });

                    assert.equal(r.status, 401);
                    assert.equal(r.handlerCalls, 0);
                }
            );

            await t.test(
                "Valid preflight " + route,
                async () => {

                    const headers = [
                        "content-type",
                        "x-uid"
                    ];

                    if (TRANSACTIONS.includes(route)) {
                        headers.push(
                            "x-market-actor",
                            "x-market-request-id"
                        );
                    }

                    const r = await request({
                        route,
                        method: "OPTIONS",
                        cookie: null,
                        extraHeaders: {
                            "Access-Control-Request-Method":
                                "POST",
                            "Access-Control-Request-Headers":
                                headers.join(", ")
                        }
                    });

                    assert.equal(r.status, 204);
                    assert.equal(r.handlerCalls, 0);

                    const allowed = r.headers
                        .get("access-control-allow-headers")
                        .split(",")
                        .map(x => x.trim().toLowerCase());

                    for (const name of headers) {
                        assert.ok(allowed.includes(name));
                    }
                }
            );
        }

        const valid = createCookie();

        const invalidCookies = [
            ["Malformed", "lsp_spirit_sid=invalid"],
            ["Wrong signature", createCookie({}, "wrong")],
            ["Expired", createCookie({
                exp: Date.now() - 1000
            })],
            ["Unknown account", createCookie({
                uid: "99999"
            })],
            ["Blocked account", createCookie({
                uid: "10002"
            })],
            ["Old version", createCookie({
                ver: "old-version"
            })],
            ["Invalid nonce", createCookie({
                nonce: "invalid"
            })],
            ["Duplicate", valid + "; " + valid],
            ["Oversized", "lsp_spirit_sid=" + "a".repeat(3000)]
        ];

        for (const [name, cookie] of invalidCookies) {

            await t.test(name + " denied", async () => {

                const r = await request({ cookie });

                assert.equal(r.status, 401);
                assert.equal(r.handlerCalls, 0);
            });
        }

        await t.test("Forged UID denied", async () => {

            const r = await request({ uid: "10002" });

            assert.equal(r.status, 403);
            assert.equal(r.handlerCalls, 0);
        });

        for (const origin of [
            "https://evil.example",
            "http://app.livestreampro.tv",
            "https://app.livestreampro.tv.evil.example",
            "null",
            null
        ]) {

            await t.test(
                "Foreign origin denied " + origin,
                async () => {

                    const r = await request({ origin });

                    assert.equal(r.status, 403);
                    assert.equal(r.handlerCalls, 0);

                    assert.equal(
                        r.headers.get(
                            "access-control-allow-origin"
                        ),
                        null
                    );
                }
            );
        }

        for (const method of [
            "GET", "PUT", "PATCH", "DELETE", "HEAD"
        ]) {

            await t.test(
                "Wrong method denied " + method,
                async () => {

                    const r = await request({ method });

                    assert.equal(r.status, 405);
                    assert.equal(r.handlerCalls, 0);
                }
            );
        }

        for (const contentType of [
            "text/plain",
            "application/x-www-form-urlencoded",
            "application/octet-stream",
            null
        ]) {

            await t.test(
                "Invalid content type " + contentType,
                async () => {

                    const r = await request({ contentType });

                    assert.equal(r.status, 415);
                    assert.equal(r.handlerCalls, 0);
                }
            );
        }

        await t.test("Invalid preflight header", async () => {

            const r = await request({
                method: "OPTIONS",
                cookie: null,
                extraHeaders: {
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers":
                        "authorization"
                }
            });

            assert.equal(r.status, 403);
            assert.equal(r.handlerCalls, 0);
        });

        await t.test(
            "Transaction headers denied on ordinary route",
            async () => {

                const r = await request({
                    route: "product/add",
                    method: "OPTIONS",
                    cookie: null,
                    extraHeaders: {
                        "Access-Control-Request-Method": "POST",
                        "Access-Control-Request-Headers":
                            "x-market-request-id"
                    }
                });

                assert.equal(r.status, 403);
                assert.equal(r.handlerCalls, 0);
            }
        );

        await t.test("Website POST preserved", async () => {

            const r = await request({ origin: WEB });

            assert.equal(r.status, 200);
            assert.equal(r.handlerCalls, 1);

            assert.equal(
                r.headers.get("access-control-allow-origin"),
                null
            );
        });

        await t.test("Unknown Market route denied", async () => {

            const r = await request({
                route: "unknown"
            });

            assert.equal(r.status, 403);
            assert.equal(r.handlerCalls, 0);
        });
    });
});

test("Market feature disabled", async () => {

    await runLab(false, async request => {

        const r = await request();

        assert.equal(r.status, 403);
        assert.equal(r.handlerCalls, 0);
    });
});

test("Missing auth engine fails closed", async () => {

    await runLab(true, async request => {

        const r = await request();

        assert.equal(r.status, 503);
        assert.equal(r.handlerCalls, 0);

        assert.equal(
            r.data.error,
            "NATIVE_AUTH_UNAVAILABLE"
        );

    }, false);
});

test("Market Firewall Policy LAB", async t => {

    for (const route of ROUTES) {

        await t.test(
            "Firewall scope " + route,
            () => {

                const req = {
                    path: "/api/market/" + route,
                    method: "POST",
                    headers: {
                        origin: NATIVE_ORIGIN
                    }
                };

                assert.equal(
                    isScopedNativeOrigin(req, {
                        authEnabled: true,
                        apiEnabled: true
                    }),
                    true
                );

                assert.equal(
                    isScopedNativeOrigin(req, {
                        authEnabled: true,
                        apiEnabled: false
                    }),
                    false
                );

                assert.equal(
                    isScopedNativeOrigin(req, {
                        authEnabled: false,
                        apiEnabled: true
                    }),
                    false
                );
            }
        );
    }
});