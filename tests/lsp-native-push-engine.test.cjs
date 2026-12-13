"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    isValidToken,
    createNativePushEngine
} = require("../lsp-native-push-engine");

const TOKEN = "FCM_TEST_TOKEN_1234567890";

test("Valid token", () => {
    assert.equal(isValidToken(TOKEN), true);
});

for (const token of [
    null,
    undefined,
    123,
    {},
    "",
    "short",
    "a".repeat(4097),
    "invalid token 1234567890",
    "https://example.com/token",
    "token\n12345678901234567890"
]) {
    test("Invalid token: " + typeof token, () => {
        assert.equal(isValidToken(token), false);
    });
}

test("Disabled by default", async () => {

    const engine = createNativePushEngine();

    assert.equal(engine.enabled, false);

    const result = await engine.send(TOKEN);

    assert.equal(result.ok, false);
    assert.equal(result.code, "FCM_DISABLED");
    assert.equal(result.removeToken, false);
});

test("Invalid token rejected before SDK", async () => {

    const engine = createNativePushEngine({
        enabled: true
    });

    const result = await engine.send("invalid");

    assert.equal(result.ok, false);
    assert.equal(result.code, "INVALID_TOKEN");
    assert.equal(result.removeToken, true);
});

test("Missing credentials fail safely", async () => {

    const key = "LSP_FIREBASE_SERVICE_ACCOUNT_JSON";

    const original = process.env[key];

    try {

        delete process.env[key];

        const engine = createNativePushEngine({
            enabled: true
        });

        const result = await engine.send(TOKEN);

        assert.equal(result.ok, false);
        assert.equal(result.code, "FCM_DELIVERY_FAILED");
        assert.equal(result.removeToken, false);

    } finally {

        if (original === undefined) {
            delete process.env[key];
        } else {
            process.env[key] = original;
        }
    }
});

test("Immutable engine", () => {

    const engine = createNativePushEngine();

    assert.equal(Object.isFrozen(engine), true);
});

test("No unrestricted messaging interface", () => {

    const engine = createNativePushEngine();

    assert.deepEqual(
        Object.keys(engine).sort(),
        ["enabled", "send", "sendChallenge", "version"]
    );
});