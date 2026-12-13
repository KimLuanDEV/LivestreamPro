"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const policy = require("../lsp-native-push-policy");

const TOKEN = "FCM_TEST_TOKEN_1234567890";

const REGISTER = "/api/native-push/register";
const UNREGISTER = "/api/native-push/unregister";

function request(overrides = {}) {

    return {
        headers: {
            origin: policy.NATIVE_ORIGIN
        },
        method: "POST",
        path: REGISTER,
        is: type => type === "application/json",
        ...overrides
    };
}

test("Register route", () => {
    assert.equal(policy.resolveRoute(REGISTER), "POST");
});

test("Unregister route", () => {
    assert.equal(policy.resolveRoute(UNREGISTER), "POST");
});

for (const path of [
    "/api/push-subscribe",
    "/api/push-unsubscribe",
    "/api/native-push/register/",
    "/api/native-push/admin",
    "/api/native-push/register?uid=10001",
    "/api/native-push/REGISTER",
    ""
]) {

    test("Unknown route denied: " + path, () => {
        assert.equal(policy.resolveRoute(path), null);
    });
}

test("Native registration allowed", () => {
    assert.equal(
        policy.isAllowedRequest(request(), true),
        true
    );
});

test("Native unregistration allowed", () => {
    assert.equal(
        policy.isAllowedRequest(
            request({ path: UNREGISTER }),
            true
        ),
        true
    );
});

test("Feature disabled", () => {
    assert.equal(
        policy.isAllowedRequest(request(), false),
        false
    );
});

for (const origin of [
    "https://livestreampro.tv",
    "https://evil.example",
    "https://app.livestreampro.tv.evil.example",
    "http://app.livestreampro.tv",
    "https://app.livestreampro.tv:8443",
    "null",
    undefined
]) {

    test("Foreign origin denied: " + origin, () => {

        assert.equal(
            policy.isAllowedRequest(
                request({ headers: { origin } }),
                true
            ),
            false
        );
    });
}

for (const method of [
    "GET", "PUT", "PATCH", "DELETE", "OPTIONS"
]) {

    test("Method denied: " + method, () => {

        assert.equal(
            policy.isAllowedRequest(
                request({ method }),
                true
            ),
            false
        );
    });
}

test("Non JSON request denied", () => {

    assert.equal(
        policy.isAllowedRequest(
            request({ is: () => false }),
            true
        ),
        false
    );
});

test("Valid token payload", () => {
    assert.equal(
        policy.validateBody({ token: TOKEN }),
        true
    );
});

for (const body of [
    null,
    [],
    {},
    { token: "" },
    { token: 123 },
    { token: TOKEN, uid: "10002" },
    { token: TOKEN, sessionId: "fake" },
    { token: TOKEN, title: "fake" },
    { token: TOKEN, body: "fake" },
    { token: TOKEN, admin: true }
]) {

    test("Invalid payload denied", () => {
        assert.equal(policy.validateBody(body), false);
    });
}

test("Authenticated identity accepted", () => {

    assert.equal(
        policy.validateIdentity({
            uid: "10001",
            sessionId: "a".repeat(64)
        }),
        true
    );
});

for (const auth of [
    null,
    {},
    { uid: "guest", sessionId: "a".repeat(64) },
    { uid: "10001", sessionId: "invalid" },
    { uid: "", sessionId: "a".repeat(64) },
    { uid: 10001, sessionId: "a".repeat(64) }
]) {

    test("Invalid identity denied", () => {
        assert.equal(
            policy.validateIdentity(auth),
            false
        );
    });
}

test("Immutable policy", () => {
    assert.equal(Object.isFrozen(policy), true);
});