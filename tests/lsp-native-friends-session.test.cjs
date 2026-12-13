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

const {
    resolveRoute
} = require("../lsp-native-api-policy");

const SECRET = crypto.randomBytes(48).toString("hex");

function cookie(uid = "10001") {

    const payload = Buffer.from(JSON.stringify({
        uid,
        exp: Date.now() + 600000,
        nonce: crypto.randomBytes(16).toString("hex"),
        ver: "version-1"
    })).toString("base64url");

    const signature = crypto
        .createHmac("sha256", SECRET)
        .update(payload)
        .digest("base64url");

    return "lsp_spirit_sid=" + payload + "." + signature;
}

for (const group of ["friends", "blocked"]) {

    test("Allowed policy " + group, () => {

        const policy = resolveRoute(
            "/api/" + group + "/10001"
        );

        assert.equal(policy.method, "GET");
        assert.equal(policy.authenticated, true);
    });

    for (const suffix of [
        "",
        "../admin",
        "%2e%2e",
        "user/extra",
        "user?uid=other",
        "a".repeat(129)
    ]) {

        test("Denied path " + group + "/" + suffix, () => {

            assert.equal(
                resolveRoute("/api/" + group + "/" + suffix),
                null
            );
        });
    }
}

test("Friends and Blocked Signed Session LAB", async t => {

    const users = {};

    for (const uid of ["10001", "10002", "10003"]) {

        users[uid] = {
            role: "user",
            authVersion: "version-1",
            profile: {
                accountBlocked: uid === "10003"
            }
        };
    }

    const auth = createAuth({
        secret: SECRET,
        loadUsers: () => users,
        allowedOrigins: ["https://livestreampro.tv"]
    });

    const app = express();

    app.use(createNativeCors({
        apiEnabled: true,

        requireAuth(req, res, next) {
            return auth.requireAuth(req, res, next);
        }
    }));

    let handlerCalls = 0;

    for (const group of ["friends", "blocked"]) {

        app.get(
            "/api/" + group + "/:uid",

            auth.requireAuth,
            auth.requireSelf,

            (req, res) => {

                handlerCalls++;

                res.json({
                    ok: true,
                    uid: req.auth.uid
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

    async function request(
        path,
        session = cookie(),
        headers = {},
        method = "GET"
    ) {

        const before = handlerCalls;

        const response = await fetch(base + path, {
            method,
            headers: {
                Origin: NATIVE_ORIGIN,
                ...(session ? { Cookie: session } : {}),
                ...headers
            },
            signal: AbortSignal.timeout(5000)
        });

        const raw = await response.text();

        return {
            status: response.status,
            headers: response.headers,
            raw,
            calls: handlerCalls - before
        };
    }

    try {

        for (const group of ["friends", "blocked"]) {

            const own = "/api/" + group + "/10001";
            const other = "/api/" + group + "/10002";

            await t.test(group + " own account", async () => {

                const r = await request(own);

                assert.equal(r.status, 200);
                assert.equal(r.calls, 1);
                assert.equal(JSON.parse(r.raw).uid, "10001");
                assert.equal(r.headers.get("cache-control"), "no-store");
            });

            await t.test(group + " foreign account denied", async () => {

                const r = await request(other);

                assert.equal(r.status, 403);
                assert.equal(r.calls, 0);
            });

            await t.test(group + " forged UID denied", async () => {

                const r = await request(other, cookie(), {
                    "x-uid": "10002"
                });

                assert.equal(r.status, 403);
                assert.equal(r.calls, 0);
            });

            await t.test(group + " missing cookie", async () => {

                const r = await request(own, null);

                assert.equal(r.status, 401);
                assert.equal(r.calls, 0);
            });

            await t.test(group + " invalid cookie", async () => {

                const r = await request(
                    own,
                    "lsp_spirit_sid=invalid"
                );

                assert.equal(r.status, 401);
                assert.equal(r.calls, 0);
            });

            await t.test(group + " blocked account", async () => {

                const r = await request(
                    "/api/" + group + "/10003",
                    cookie("10003")
                );

                assert.equal(r.status, 401);
                assert.equal(r.calls, 0);
            });

            await t.test(group + " POST denied", async () => {

                const r = await request(
                    own,
                    cookie(),
                    {},
                    "POST"
                );

                assert.equal(r.status, 405);
                assert.equal(r.calls, 0);
            });

            await t.test(group + " valid preflight", async () => {

                const r = await request(own, null, {
                    "Access-Control-Request-Method": "GET"
                }, "OPTIONS");

                assert.equal(r.status, 204);
                assert.equal(r.calls, 0);
            });
        }

    } finally {

        server.closeAllConnections();

        await new Promise(resolve => {
            server.close(resolve);
        });
    }
});