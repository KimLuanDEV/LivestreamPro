"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    NATIVE_ORIGIN,
    resolveRoute,
    isAllowedRequest,
    isScopedWriteRequest,
    isRegistrationRequest,
    isSelfPasswordRequest
} = require("../lsp-native-account-policy");

function request(
    path,
    method = "POST",
    origin = NATIVE_ORIGIN,
    contentType = "application/json"
) {
    return {
        path,
        method,
        headers: { origin },
        is: type => type === contentType,
        auth: { uid: "10001" },
        body: { username: "10001" }
    };
}

const routes = [
    ["/api/register-device", "POST", false],
    ["/api/register", "POST", false],
    ["/api/auth/logout-all", "POST", true],
    ["/api/change-password", "POST", true],
    ["/api/change-security-code", "POST", true],
    ["/api/account/delete-request", "GET", true],
    ["/api/account/delete-request", "POST", true]
];

for (const [path, method, authenticated] of routes) {

    test("Allowed " + method + " " + path, () => {

        const route = resolveRoute(path, method);

        assert.ok(route);

        assert.equal(
            route.authenticated,
            authenticated
        );

        assert.equal(
            isAllowedRequest(
                request(path, method),
                true
            ),
            true
        );
    });
}

for (const path of [
    "/api/admin/delete-comment",
    "/api/withdraw",
    "/api/transfer",
    "/api/upload-avatar",
    "/api/login",
    "/api/register/",
    "/api/register?uid=other",
    "/api/account/delete-request/10002",
    "/api/../register",
    "/api/%72egister"
]) {

    test("Denied route " + path, () => {

        assert.equal(
            isAllowedRequest(request(path), true),
            false
        );
    });
}

for (const method of [
    "GET",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS"
]) {

    test("Denied registration method " + method, () => {

        assert.equal(
            isAllowedRequest(
                request("/api/register", method),
                true
            ),
            false
        );
    });
}

for (const origin of [
    "",
    "null",
    "https://evil.example",
    "http://app.livestreampro.tv",
    "https://livestreampro.tv"
]) {

    test("Denied native origin " + origin, () => {

        assert.equal(
            isAllowedRequest(
                request("/api/register", "POST", origin),
                true
            ),
            false
        );
    });
}

for (const path of [
    "/api/register",
    "/api/change-password",
    "/api/change-security-code",
    "/api/account/delete-request"
]) {

    test("Reject non-JSON " + path, () => {

        assert.equal(
            isAllowedRequest(
                request(
                    path,
                    "POST",
                    NATIVE_ORIGIN,
                    "text/plain"
                ),
                true
            ),
            false
        );
    });
}

test("Feature flag disabled", () => {

    assert.equal(
        isAllowedRequest(
            request("/api/register"),
            false
        ),
        false
    );
});

test("Device registration allowed", () => {

    assert.equal(
        isRegistrationRequest(
            request("/api/register-device"),
            true
        ),
        true
    );
});

test("Account registration allowed", () => {

    assert.equal(
        isRegistrationRequest(
            request("/api/register"),
            true
        ),
        true
    );
});

test("Registration scope excludes password change", () => {

    assert.equal(
        isRegistrationRequest(
            request("/api/change-password"),
            true
        ),
        false
    );
});

test("Scoped logout write", () => {

    assert.equal(
        isScopedWriteRequest(
            request("/api/auth/logout-all"),
            true
        ),
        true
    );
});

test("GET excluded from write scope", () => {

    assert.equal(
        isScopedWriteRequest(
            request("/api/account/delete-request", "GET"),
            true
        ),
        false
    );
});

test("Own password change", () => {

    assert.equal(
        isSelfPasswordRequest(
            request("/api/change-password")
        ),
        true
    );
});

test("Foreign password change denied", () => {

    const req = request("/api/change-password");

    req.body.username = "10002";

    assert.equal(isSelfPasswordRequest(req), false);
});

test("Missing session denied", () => {

    const req = request("/api/change-password");

    delete req.auth;

    assert.equal(isSelfPasswordRequest(req), false);
});

test("Missing username denied", () => {

    const req = request("/api/change-password");

    delete req.body.username;

    assert.equal(isSelfPasswordRequest(req), false);
});

test("Password policy immutable", () => {

    const route = resolveRoute(
        "/api/change-password",
        "POST"
    );

    assert.equal(route.self, true);
    assert.ok(Object.isFrozen(route));
});