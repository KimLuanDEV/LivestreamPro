"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const express = require("express");

const {
    NATIVE_ORIGIN,
    createNativeCors,
    isNativeSfuRequest
} = require("../lsp-native-cors");

const WEB = "https://livestreampro.tv";

const PRIMARY = "/api/sfu/token";
const PK = "/api/sfu/pk-token";

function requestMock({
    origin = NATIVE_ORIGIN,
    path = PRIMARY,
    method = "POST",
    json = true
} = {}) {
    return {
        headers: { origin },
        path,
        method,
        is: () => json
    };
}

test("Native SFU Authorization Policy LAB", async t => {

    const cases = [
        ["Primary enabled", {}, true, true],

        ["PK enabled", {
            path: PK
        }, true, true],

        ["Primary disabled", {}, false, false],

        ["PK disabled", {
            path: PK
        }, false, false],

        ["Strict feature flag", {}, "true", false],

        ["Foreign origin", {
            origin: "https://evil.example"
        }, true, false],

        ["Fake native origin", {
            origin: NATIVE_ORIGIN + ".evil.example"
        }, true, false],

        ["Insecure origin", {
            origin: "http://app.livestreampro.tv"
        }, true, false],

        ["Website uses existing policy", {
            origin: WEB
        }, true, false],

        ["Null origin", {
            origin: "null"
        }, true, false],

        ["GET denied", {
            method: "GET"
        }, true, false],

        ["PUT denied", {
            method: "PUT"
        }, true, false],

        ["OPTIONS not write-authorized", {
            method: "OPTIONS"
        }, true, false],

        ["Non JSON denied", {
            json: false
        }, true, false],

        ["Withdraw denied", {
            path: "/api/withdraw"
        }, true, false],

        ["Transfer denied", {
            path: "/api/transfer"
        }, true, false],

        ["Admin denied", {
            path: "/api/admin"
        }, true, false],

        ["Logout route denied", {
            path: "/api/auth/logout-all"
        }, true, false],

        ["Route suffix denied", {
            path: PRIMARY + "/extra"
        }, true, false],

        ["Route prefix denied", {
            path: "/fake" + PRIMARY
        }, true, false]
    ];

    for (const [name, options, enabled, expected] of cases) {

        await t.test(name, () => {

            assert.equal(
                isNativeSfuRequest(
                    requestMock(options),
                    enabled
                ),
                expected
            );

        });
    }
});

test("Native SFU HTTP CORS LAB", async t => {

    async function run(enabled, callback) {

        const app = express();

        app.use(express.json());

        app.use(createNativeCors({
            sfuEnabled: enabled
        }));

        app.use((req, res) => {
            res.json({ ok: true });
        });

        const server = await new Promise(resolve => {
            const instance = app.listen(
                0,
                "127.0.0.1",
                () => resolve(instance)
            );
        });

        try {
            const base =
                "http://127.0.0.1:" +
                server.address().port;

            await callback(base);

        } finally {

            server.closeAllConnections();

            await new Promise(resolve => {
                server.close(resolve);
            });
        }
    }

    function post(base, path, origin, type) {

        return fetch(base + path, {
            method: "POST",
            headers: {
                Origin: origin,
                "Content-Type": type
            },
            body: "{}"
        });
    }

    await run(true, async base => {

        for (const path of [PRIMARY, PK]) {

            await t.test("Enabled " + path, async () => {

                const res = await post(
                    base,
                    path,
                    NATIVE_ORIGIN,
                    "application/json"
                );

                assert.equal(res.status, 200);

                assert.equal(
                    res.headers.get(
                        "access-control-allow-origin"
                    ),
                    NATIVE_ORIGIN
                );

                assert.equal(
                    res.headers.get(
                        "access-control-allow-credentials"
                    ),
                    "true"
                );

                assert.equal(
                    res.headers.get("cache-control"),
                    "no-store"
                );
            });

            await t.test("Preflight " + path, async () => {

                const res = await fetch(base + path, {
                    method: "OPTIONS",
                    headers: {
                        Origin: NATIVE_ORIGIN,
                        "Access-Control-Request-Method":
                            "POST",
                        "Access-Control-Request-Headers":
                            "content-type"
                    }
                });

                assert.equal(res.status, 204);

                assert.equal(
                    res.headers.get(
                        "access-control-allow-origin"
                    ),
                    NATIVE_ORIGIN
                );
            });
        }

        await t.test("Invalid content type", async () => {

            const res = await post(
                base,
                PRIMARY,
                NATIVE_ORIGIN,
                "text/plain"
            );

            assert.equal(res.status, 415);
        });

        await t.test("Foreign CORS denied", async () => {

            const res = await post(
                base,
                PRIMARY,
                "https://evil.example",
                "application/json"
            );

            assert.equal(
                res.headers.get(
                    "access-control-allow-origin"
                ),
                null
            );
        });

        await t.test("Website preserved", async () => {

            const res = await post(
                base,
                PRIMARY,
                WEB,
                "application/json"
            );

            assert.equal(res.status, 200);
        });

        await t.test("Unrelated route denied", async () => {

            const res = await post(
                base,
                "/api/withdraw",
                NATIVE_ORIGIN,
                "application/json"
            );

            assert.equal(res.status, 403);
        });
    });

    await run(false, async base => {

        for (const path of [PRIMARY, PK]) {

            await t.test("Disabled " + path, async () => {

                const res = await post(
                    base,
                    path,
                    NATIVE_ORIGIN,
                    "application/json"
                );

                assert.equal(res.status, 403);
            });
        }
    });
});

test("SFU Source Security Integrity", async t => {

    const server = fs.readFileSync(
        "server.js",
        "utf8"
    );

    const auth = fs.readFileSync(
        "security-auth.js",
        "utf8"
    );

    await t.test("SFU requires Socket flag", () => {

        assert.match(
            server,
            /const LSP_NATIVE_SFU_ENABLED\s*=\s*LSP_NATIVE_SOCKET_ENABLED\s*&&/
        );
    });

    await t.test("Primary authentication preserved", () => {

        assert.match(
            server,
            /"\/api\/sfu\/token",\s*securityAuth\.requireAuth,/
        );
    });

    await t.test("PK authentication preserved", () => {

        assert.match(
            server,
            /"\/api\/sfu\/pk-token",\s*securityAuth\.requireAuth,/
        );
    });

    await t.test("Scoped policy connected", () => {

        assert.match(
            server,
            /allowScopedWriteOrigin:\s*req\s*=>\s*lspNativeCors\.isNativeSfuRequest/
        );
    });

    await t.test("Cookie verification before scoped policy", () => {

        const start = auth.indexOf(
            "function requireAuth("
        );

        assert.ok(start >= 0);

        const source = auth.slice(start);

        const identity = source.indexOf(
            "const identity = getIdentity("
        );

        const rejection = source.indexOf(
            "if (!identity)"
        );

        const policy = source.indexOf(
            "options.allowScopedWriteOrigin(req)"
        );

        assert.ok(identity >= 0);
        assert.ok(rejection > identity);
        assert.ok(policy > rejection);
    });
});