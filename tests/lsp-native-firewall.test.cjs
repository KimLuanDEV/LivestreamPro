"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const firewall = require("../security-firewall");
const nativeCors = require("../lsp-native-cors");

const NATIVE = "https://app.livestreampro.tv";
const WEB = "https://livestreampro.tv";

const AUTH_ONLY = {
    authEnabled: true,
    sfuEnabled: false,
    apiEnabled: false,
    accountEnabled: false,
    uploadEnabled: false
};

const ALL_ENABLED = {
    authEnabled: true,
    sfuEnabled: true,
    apiEnabled: true,
    accountEnabled: true,
    uploadEnabled: true
};

function allowed(path, method, options = AUTH_ONLY,
                 origin = NATIVE, requestedMethod) {

    return nativeCors.isScopedNativeOrigin({
        path,
        method,
        headers: {
            origin,
            "access-control-request-method": requestedMethod
        }
    }, options);
}

/* AUTH ROUTES */

for (const [path, method] of [
    ["/api/login", "POST"],
    ["/api/prelogin", "POST"],
    ["/api/check-trusted", "POST"],
    ["/api/push-current-account", "GET"]
]) {

    test(`AUTH allowed ${method} ${path}`, () => {
        assert.equal(allowed(path, method), true);
    });

    test(`AUTH preflight ${path}`, () => {
        assert.equal(
            allowed(path, "OPTIONS", AUTH_ONLY, NATIVE, method),
            true
        );
    });

    test(`AUTH disabled ${path}`, () => {
        assert.equal(
            allowed(path, method, {
                ...AUTH_ONLY,
                authEnabled: false
            }),
            false
        );
    });
}

/* FEATURE FLAG ISOLATION */

for (const [path, method, flag] of [
    ["/api/sfu/token", "POST", "sfuEnabled"],
    ["/api/sfu/pk-token", "POST", "sfuEnabled"],
    ["/api/inbox", "GET", "apiEnabled"],
    ["/api/deposit-history", "GET", "apiEnabled"],
    ["/api/register", "POST", "accountEnabled"],
    ["/api/auth/logout-all", "POST", "accountEnabled"],
    ["/api/upload-avatar", "POST", "uploadEnabled"],
    ["/api/upload-post-video", "POST", "uploadEnabled"]
]) {

    test(`Feature disabled ${path}`, () => {
        assert.equal(allowed(path, method), false);
    });

    test(`Feature enabled ${path}`, () => {
        assert.equal(
            allowed(path, method, {
                ...AUTH_ONLY,
                [flag]: true
            }),
            true
        );
    });
}

/* FOREIGN ORIGIN PROTECTION */

for (const origin of [
    WEB,
    "https://evil.example",
    "http://app.livestreampro.tv",
    "https://app.livestreampro.tv.evil.example",
    "null",
    ""
]) {

    test(`Scoped origin denied ${origin}`, () => {
        assert.equal(
            allowed("/api/login", "POST", ALL_ENABLED, origin),
            false
        );
    });
}

/* ROUTE ISOLATION */

for (const path of [
    "/api/admin/auth/login",
    "/api/admin/delete-comment",
    "/api/withdraw-request",
    "/api/card-topup/create",
    "/api/diamonds/convert",
    "/api/transfer",
    "/api/login/",
    "/api/LOGIN",
    "/api/%6cogin",
    "/api/login/extra"
]) {

    test(`Unlisted route denied ${path}`, () => {
        assert.equal(
            allowed(path, "POST", ALL_ENABLED),
            false
        );
    });
}

/* METHOD ISOLATION */

for (const method of [
    "GET", "PUT", "PATCH", "DELETE", "HEAD"
]) {

    test(`Login method denied ${method}`, () => {
        assert.equal(
            allowed("/api/login", method),
            false
        );
    });
}

test("Invalid preflight method denied", () => {
    assert.equal(
        allowed("/api/login", "OPTIONS", AUTH_ONLY, NATIVE, "DELETE"),
        false
    );
});

/* REAL FIREWALL + CORS INTEGRATION */

test("Native HTTP Firewall Integration", async t => {

    const app = express();

    app.use(express.json());

    firewall.installHttp(app, {
        allowedOrigins: [WEB],
        getClientIp: () => "127.0.0.1",

        allowScopedOrigin(req) {
            return nativeCors.isScopedNativeOrigin(
                req,
                AUTH_ONLY
            );
        }
    });

    app.use(nativeCors.createNativeCors(AUTH_ONLY));

    app.all("/api/login", (req, res) => {
        res.json({ ok: true });
    });

    const server = await new Promise(resolve => {
        const instance = app.listen(
            0,
            "127.0.0.1",
            () => resolve(instance)
        );
    });

    t.after(() => new Promise(resolve => {
        server.close(resolve);
    }));

    const base =
        `http://127.0.0.1:${server.address().port}`;

    await t.test("Native preflight passes real firewall", async () => {

        const res = await fetch(base + "/api/login", {
            method: "OPTIONS",
            headers: {
                Origin: NATIVE,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type"
            }
        });

        assert.equal(res.status, 204);

        assert.equal(
            res.headers.get("access-control-allow-origin"),
            NATIVE
        );

        assert.equal(
            res.headers.get("access-control-allow-credentials"),
            "true"
        );
    });

    await t.test("Native JSON request reaches handler", async () => {

        const res = await fetch(base + "/api/login", {
            method: "POST",
            headers: {
                Origin: NATIVE,
                "Content-Type": "application/json",
                "Sec-Fetch-Site": "same-site"
            },
            body: "{}"
        });

        assert.equal(res.status, 200);
    });

    await t.test("Foreign origin rejected", async () => {

        const res = await fetch(base + "/api/login", {
            method: "OPTIONS",
            headers: {
                Origin: "https://evil.example",
                "Access-Control-Request-Method": "POST"
            }
        });

        assert.equal(res.status, 403);
        assert.equal((await res.json()).error, "INVALID_ORIGIN");
    });

    await t.test("Cross-site write remains blocked", async () => {

        const res = await fetch(base + "/api/login", {
            method: "POST",
            headers: {
                Origin: NATIVE,
                "Content-Type": "application/json",
                "Sec-Fetch-Site": "cross-site"
            },
            body: "{}"
        });

        assert.equal(res.status, 403);
        assert.equal((await res.json()).error, "CROSS_SITE_REQUEST");
    });

    await t.test("Invalid preflight header rejected", async () => {

        const res = await fetch(base + "/api/login", {
            method: "OPTIONS",
            headers: {
                Origin: NATIVE,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization"
            }
        });

        assert.equal(res.status, 403);
    });

    await t.test("Disabled Native API rejected", async () => {

        const res = await fetch(base + "/api/inbox", {
            headers: { Origin: NATIVE }
        });

        assert.equal(res.status, 403);
    });

    await t.test("Website behavior preserved", async () => {

        const res = await fetch(base + "/api/login", {
            method: "POST",
            headers: {
                Origin: WEB,
                "Content-Type": "application/json"
            },
            body: "{}"
        });

        assert.equal(res.status, 200);
    });
});