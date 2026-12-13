"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");
const express = require("express");

const { createAuth } = require("../security-auth");
const { createNativeCors } = require("../lsp-native-cors");
const policy = require("../lsp-native-account-policy");

const NATIVE = policy.NATIVE_ORIGIN;
const WEB = "https://livestreampro.tv";

const secret = crypto.randomBytes(48).toString("hex");

const users = {
    "10001": {
        authVersion: "version-1",
        blocked: false,
        profile: { uid: "10001" }
    },
    "10002": {
        authVersion: "version-1",
        blocked: true,
        profile: { uid: "10002" }
    }
};

function cookie(uid = "10001", overrides = {}) {

    const payload = Buffer.from(JSON.stringify({
        uid,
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

async function createLab(enabled = true) {

    const app = express();

    const securityAuth = createAuth({
        secret,
        loadUsers: () => users,
        allowedOrigins: [WEB],
        allowScopedWriteOrigin: req =>
            policy.isScopedWriteRequest(req, enabled)
    });

    // Extract actual production password guard.

    const source = fs.readFileSync("server.js", "utf8");

    const start = source.indexOf(
        "function lspNativePasswordGuard("
    );

    const end = source.indexOf("\n}", start);

    assert.ok(start >= 0 && end > start);

    const passwordGuard = vm.runInNewContext(
        "(" + source.slice(start, end + 2) + ")",
        {
            securityAuth,
            lspNativeAccountPolicy: policy,
            LSP_NATIVE_ACCOUNT_ENABLED: enabled
        }
    );

    app.use(createNativeCors({
        accountEnabled: enabled,
        requireAuth: securityAuth.requireAuth
    }));

    app.use(express.json());

    let hits = 0;

    function handler(req, res) {

        hits++;

        res.json({
            ok: true,
            uid: req.auth?.uid || null
        });
    }

    app.post("/api/register-device", handler);
    app.post("/api/register", handler);

    app.post(
        "/api/auth/logout-all",
        securityAuth.requireAuth,
        handler
    );

    app.post(
        "/api/change-password",
        passwordGuard,
        handler
    );

    app.post(
        "/api/change-security-code",
        securityAuth.requireAuth,
        handler
    );

    app.get(
        "/api/account/delete-request",
        securityAuth.requireAuth,
        handler
    );

    app.post(
        "/api/account/delete-request",
        securityAuth.requireAuth,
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
        "http://127.0.0.1:" + server.address().port;

    async function request(route, options = {}) {

        const {
            method = "POST",
            origin = NATIVE,
            session = cookie(),
            body,
            headers = {}
        } = options;

        const requestHeaders = { ...headers };

        if (origin) requestHeaders.Origin = origin;
        if (session) requestHeaders.Cookie = session;

        if (body !== undefined) {
            requestHeaders["Content-Type"] ??=
                "application/json";
        }

        return fetch(base + route, {
            method,
            headers: requestHeaders,
            body: body === undefined
                ? undefined
                : JSON.stringify(body),
            signal: AbortSignal.timeout(5000)
        });
    }

    return {
        request,
        hits: () => hits,
        close: () => new Promise(resolve =>
            server.close(resolve)
        )
    };
}

test("Native Account HTTP Security LAB", async t => {

    const lab = await createLab();

    t.after(() => lab.close());

    async function check(name, route, options, status) {

        await t.test(name, async () => {

            const before = lab.hits();

            const response = await lab.request(
                route,
                options
            );

            assert.equal(response.status, status);

            if (status >= 400 || status === 204) {
                assert.equal(lab.hits(), before);
            }

            await response.text();
        });
    }

    const protectedRoutes = [
        ["/api/auth/logout-all", "POST", undefined],
        ["/api/change-password", "POST", {
            username: "10001"
        }],
        ["/api/change-security-code", "POST", {}],
        ["/api/account/delete-request", "GET", undefined],
        ["/api/account/delete-request", "POST", {}]
    ];

    for (const [route, method, body] of protectedRoutes) {

        await check(
            "Valid session " + method + " " + route,
            route,
            { method, body },
            200
        );

        await check(
            "Missing session " + method + " " + route,
            route,
            { method, body, session: "" },
            401
        );

        await check(
            "Invalid session " + method + " " + route,
            route,
            { method, body, session: "lsp_spirit_sid=invalid" },
            401
        );
    }

    await check(
        "Guest device registration",
        "/api/register-device",
        { session: "" },
        200
    );

    await check(
        "Guest account registration",
        "/api/register",
        { session: "", body: {} },
        200
    );

    await check(
        "Foreign password denied",
        "/api/change-password",
        { body: { username: "10002" } },
        403
    );

    await check(
        "Missing username denied",
        "/api/change-password",
        { body: {} },
        403
    );

    await check(
        "Expired session denied",
        "/api/change-password",
        {
            session: cookie("10001", {
                exp: Date.now() - 1000
            }),
            body: { username: "10001" }
        },
        401
    );

    await check(
        "Invalid session version denied",
        "/api/change-password",
        {
            session: cookie("10001", {
                ver: "invalid-version"
            }),
            body: { username: "10001" }
        },
        401
    );

    await check(
        "Registration requires JSON",
        "/api/register",
        { session: "" },
        415
    );

    await check(
        "Password requires JSON",
        "/api/change-password",
        {},
        415
    );

    await check(
        "Withdrawal denied",
        "/api/withdraw",
        { body: {} },
        403
    );

    await check(
        "Admin denied",
        "/api/admin/delete-comment",
        { body: {} },
        403
    );

    for (const method of ["GET", "POST"]) {

        await check(
            "Delete request preflight " + method,
            "/api/account/delete-request",
            {
                method: "OPTIONS",
                session: "",
                headers: {
                    "Access-Control-Request-Method": method
                }
            },
            204
        );
    }

    await check(
        "Invalid preflight method",
        "/api/account/delete-request",
        {
            method: "OPTIONS",
            session: "",
            headers: {
                "Access-Control-Request-Method": "DELETE"
            }
        },
        403
    );

    await check(
        "Invalid preflight header",
        "/api/change-password",
        {
            method: "OPTIONS",
            session: "",
            headers: {
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization"
            }
        },
        403
    );

    await check(
        "Foreign origin write denied",
        "/api/change-security-code",
        {
            origin: "https://evil.example",
            body: {}
        },
        403
    );

    await check(
        "Website password recovery guard preserved",
        "/api/change-password",
        {
            origin: WEB,
            session: "",
            body: { username: "10001" }
        },
        200
    );

    await t.test("Native credentialed CORS", async () => {

        const response = await lab.request(
            "/api/account/delete-request",
            { method: "GET" }
        );

        assert.equal(response.status, 200);

        assert.equal(
            response.headers.get("access-control-allow-origin"),
            NATIVE
        );

        assert.equal(
            response.headers.get("access-control-allow-credentials"),
            "true"
        );

        assert.equal(
            response.headers.get("cache-control"),
            "no-store"
        );

        await response.text();
    });
});

test("Account Feature Disabled LAB", async t => {

    const lab = await createLab(false);

    t.after(() => lab.close());

    const routes = [
        ["/api/register-device", "POST"],
        ["/api/register", "POST"],
        ["/api/auth/logout-all", "POST"],
        ["/api/change-password", "POST"],
        ["/api/change-security-code", "POST"],
        ["/api/account/delete-request", "GET"],
        ["/api/account/delete-request", "POST"]
    ];

    for (const [route, method] of routes) {

        await t.test(
            "Disabled " + method + " " + route,
            async () => {

                const response = await lab.request(
                    route,
                    { method }
                );

                assert.equal(response.status, 403);
                assert.equal(lab.hits(), 0);

                await response.text();
            }
        );
    }
});