"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const policy = require(
    "../lsp-native-api-policy"
);

const allowed = [
    "/api/all-users",
    "/api/inbox",
    "/api/me/user123",
    "/api/me/123456",
    "/api/deposit-history"
];

const denied = [
    "/api/deposit-history/extra",
    "/api/admin/delete-comment",
    "/api/social/admin/delete-post",
    "/api/change-password",
    "/api/upload-avatar",
    "/api/register",
    "/api/sfu/token",
    "/api/me/",
    "/api/me/../admin",
    "/api/me/%2e%2e",
    "/api/me/user?uid=other",
    "/api/me/user#test",
    "/api/me/user/extra",
    "/api/inbox/",
    "/api/INBOX",
    "https://livestreampro.tv/api/inbox",
    null,
    undefined,
    {},
    ""
];

for (const route of allowed) {

    test("ALLOW " + route, () => {

        const result = policy.resolveRoute(route);

        assert.ok(result);
        assert.equal(result.method, "GET");
        assert.equal(result.authenticated, true);
        assert.ok(Object.isFrozen(result));
        assert.ok(Object.isFrozen(result.headers));

    });
}

for (const route of denied) {

    test("DENY " + String(route), () => {

        assert.equal(
            policy.resolveRoute(route),
            null
        );

    });
}

function request(overrides = {}) {

    return {
        path: "/api/inbox",
        method: "GET",
        headers: {
            origin: policy.NATIVE_ORIGIN
        },
        ...overrides
    };
}

test("Native enabled", () => {

    assert.equal(
        policy.isAllowedRequest(request(), true),
        true
    );

});

test("Native disabled", () => {

    assert.equal(
        policy.isAllowedRequest(request(), false),
        false
    );

});

test("Foreign origin denied", () => {

    assert.equal(
        policy.isAllowedRequest(
            request({
                headers: {
                    origin: "https://evil.example"
                }
            }),
            true
        ),
        false
    );

});

test("Missing origin denied", () => {

    assert.equal(
        policy.isAllowedRequest(
            request({ headers: {} }),
            true
        ),
        false
    );

});

for (const method of [
    "POST", "PUT", "PATCH", "DELETE", "OPTIONS"
]) {

    test("METHOD DENIED " + method, () => {

        assert.equal(
            policy.isAllowedRequest(
                request({ method }),
                true
            ),
            false
        );

    });
}

test("Unknown route denied", () => {

    assert.equal(
        policy.isAllowedRequest(
            request({
                path: "/api/deposit-history/extra"
            }),
            true
        ),
        false
    );

});