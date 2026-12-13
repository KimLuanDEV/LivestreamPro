"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("server.js", "utf8");

const NATIVE = "https://app.livestreampro.tv";
const WEBSITE = "https://livestreampro.tv";
const WWW = "https://www.livestreampro.tv";

const policyStart = source.indexOf(
    "const LSP_NATIVE_SOCKET_ENABLED ="
);

const policyEnd = source.indexOf(
    'console.log("[LSP DOMAIN] Primary:"',
    policyStart
);

assert(policyStart >= 0);
assert(policyEnd > policyStart);

const socketFlagEnd = source.indexOf(
    ";",
    policyStart
);

const socketFunctionsStart = source.indexOf(
    "function lspIsNativeSocketOrigin(",
    socketFlagEnd
);

assert(socketFlagEnd > policyStart);
assert(socketFunctionsStart > socketFlagEnd);
assert(policyEnd > socketFunctionsStart);

const policySource =
    source.slice(policyStart, socketFlagEnd + 1) +
    "\n" +
    source.slice(socketFunctionsStart, policyEnd);

const guardStart = source.indexOf(
    "io.use((socket, next) => {",
    source.indexOf("LSP NATIVE SOCKET SESSION GUARD V1.0")
);

const guardEnd = source.indexOf(
    "LSP SERVER HARDENING V1.0A.2",
    guardStart
);

assert(guardStart >= 0);
assert(guardEnd > guardStart);

const guardSource = source
    .slice(guardStart, guardEnd)
    .split("/* ==========================================")[0];

function createLab(authEnabled, socketEnabled) {

    const middleware = [];

    const context = vm.createContext({
        LSP_NATIVE_AUTH_ENABLED: authEnabled,

        process: {
            env: {
                LSP_NATIVE_SOCKET_ENABLED:
                    String(socketEnabled)
            }
        },

        lspNativeCors: {
            NATIVE_ORIGIN: NATIVE
        },

        isLspAllowedOrigin: origin =>
            origin === WEBSITE || origin === WWW,

        io: {
            use: handler => middleware.push(handler)
        }
    });

    vm.runInContext(
        policySource + "\n" + guardSource,
        context
    );

    assert.equal(middleware.length, 1);

    return {
        allowed: context.lspIsAllowedSocketOrigin,

        guard(origin, data = {}) {

            let calls = 0;
            let error = null;

            middleware[0]({
                handshake: {
                    headers: { origin }
                },
                data
            }, value => {
                calls++;
                error = value || null;
            });

            assert.equal(calls, 1);

            return error?.message || null;
        }
    };
}

test("Native Socket Server Policy LAB", async t => {

    const enabled = createLab(true, true);
    const disabled = createLab(true, false);
    const noAuth = createLab(false, true);

    const validSession = {
        authenticated: true,
        uid: "LAB_USER",
        sessionId: "LAB_SESSION"
    };

    const originCases = [
        ["Native enabled", enabled, NATIVE, true],
        ["Native disabled", disabled, NATIVE, false],
        ["Auth flag required", noAuth, NATIVE, false],

        ["Website enabled", enabled, WEBSITE, true],
        ["Website disabled", disabled, WEBSITE, true],
        ["WWW website", enabled, WWW, true],

        ["Missing Origin preserved", enabled, undefined, true],
        ["Foreign Origin denied", enabled, "https://evil.example", false],
        ["HTTP Native denied", enabled, "http://app.livestreampro.tv", false],
        ["Fake subdomain denied", enabled, NATIVE + ".evil.example", false],
        ["Null Origin denied", enabled, "null", false],
        ["Origin suffix denied", enabled, NATIVE + "/", false]
    ];

    for (const [name, lab, origin, expected] of originCases) {

        await t.test(name, () => {
            assert.equal(
                lab.allowed(origin),
                expected
            );
        });
    }

    const sessionCases = [
        ["Valid Native session", enabled, NATIVE, validSession, null],

        ["Native guest denied", enabled, NATIVE, {}, "AUTH_REQUIRED"],

        ["Unauthenticated denied", enabled, NATIVE, {
            ...validSession,
            authenticated: false
        }, "AUTH_REQUIRED"],

        ["Missing UID denied", enabled, NATIVE, {
            ...validSession,
            uid: null
        }, "AUTH_REQUIRED"],

        ["Missing session denied", enabled, NATIVE, {
            ...validSession,
            sessionId: null
        }, "AUTH_REQUIRED"],

        ["Fake authenticated value denied", enabled, NATIVE, {
            ...validSession,
            authenticated: "true"
        }, "AUTH_REQUIRED"],

        ["Disabled Native session denied", disabled, NATIVE,
            validSession, "NATIVE_SOCKET_DISABLED"],

        ["Auth disabled session denied", noAuth, NATIVE,
            validSession, "NATIVE_SOCKET_DISABLED"],

        ["Website guest preserved", enabled, WEBSITE, {}, null],

        ["Website session preserved", enabled, WEBSITE,
            validSession, null],

        ["WWW guest preserved", enabled, WWW, {}, null],

        ["Missing Origin behavior preserved", enabled,
            undefined, {}, null]
    ];

    for (const [name, lab, origin, data, expected] of sessionCases) {

        await t.test(name, () => {
            assert.equal(
                lab.guard(origin, data),
                expected
            );
        });
    }

    await t.test("Verified identity runs before Native guard", () => {

        const identity = source.indexOf(
            "LIVESTREAMPRO - VERIFIED SOCKET IDENTITY"
        );

        const guard = source.indexOf(
            "LSP NATIVE SOCKET SESSION GUARD V1.0"
        );

        assert(identity >= 0);
        assert(guard > identity);
    });

    await t.test("Native guard runs before packet firewall", () => {

        const guard = source.indexOf(
            "LSP NATIVE SOCKET SESSION GUARD V1.0"
        );

        const firewall = source.indexOf(
            "LSP SERVER HARDENING V1.0A.2"
        );

        assert(guard >= 0);
        assert(firewall > guard);
    });

    await t.test("Cloudflare handshake protection preserved", () => {

        const start = source.indexOf("allowRequest:");
        const end = source.indexOf(
            "ENGINE.IO - EDGE REQUEST PROTECTION",
            start
        );

        assert(start >= 0);
        assert(end > start);

        const block = source.slice(start, end);

        assert(block.includes("LSP_EDGE_REQUIRED"));
        assert(block.includes("lspVerifyCloudflare(req)"));
        assert(block.includes("EDGE_ACCESS_DENIED"));
        assert(block.includes("lspIsAllowedSocketOrigin(origin)"));
    });

    await t.test("Native Origin not added globally", () => {

        assert(
            !/LSP_ALLOWED_ORIGINS\s*\.\s*add\s*\(\s*lspNativeCors\.NATIVE_ORIGIN\s*\)/
                .test(source)
        );

        assert(
            !source.includes(
                'LSP_ALLOWED_ORIGINS.add("https://app.livestreampro.tv")'
            )
        );
    });

});