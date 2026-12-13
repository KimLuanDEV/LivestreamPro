"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createNativePushChallenge,
    TTL_MS
} = require("../lsp-native-push-challenge");

const AUTH = Object.freeze({
    uid: "10001",
    sessionId: "a".repeat(64)
});

const TOKEN = "FCM_TEST_TOKEN_1234567890";

function setup() {

    let time = 1000000;

    const engine = createNativePushChallenge({
        now: () => time
    });

    const challenge = engine.issue(AUTH, TOKEN);

    function verify(
        auth = AUTH,
        token = TOKEN,
        id = challenge.id,
        secret = challenge.secret
    ) {
        return engine.consume(
            auth, token, id, secret
        );
    }

    return {
        engine,
        challenge,
        verify,
        advance(ms) {
            time += ms;
        }
    };
}

test("Challenge generated securely", () => {

    const { challenge } = setup();

    assert.equal(challenge.ok, true);
    assert.match(challenge.id, /^[a-f0-9]{32}$/);
    assert.match(challenge.secret, /^[a-f0-9]{64}$/);
});

test("Valid challenge accepted", () => {

    assert.equal(setup().verify(), true);
});

test("Challenge cannot be replayed", () => {

    const { verify } = setup();

    assert.equal(verify(), true);
    assert.equal(verify(), false);
});

test("Foreign account denied", () => {

    const { verify } = setup();

    assert.equal(verify({
        ...AUTH,
        uid: "10002"
    }), false);
});

test("Foreign session denied", () => {

    const { verify } = setup();

    assert.equal(verify({
        ...AUTH,
        sessionId: "b".repeat(64)
    }), false);
});

test("Foreign token denied", () => {

    const { verify } = setup();

    assert.equal(
        verify(AUTH, TOKEN + "_OTHER"),
        false
    );
});

test("Incorrect secret denied", () => {

    const { verify, challenge } = setup();

    assert.equal(
        verify(
            AUTH,
            TOKEN,
            challenge.id,
            "0".repeat(64)
        ),
        false
    );
});

test("Unknown challenge denied", () => {

    const { verify } = setup();

    assert.equal(
        verify(AUTH, TOKEN, "0".repeat(32)),
        false
    );
});

test("Expired challenge denied", () => {

    const { verify, advance } = setup();

    advance(TTL_MS);

    assert.equal(verify(), false);
});

test("Challenge valid before expiry", () => {

    const { verify, advance } = setup();

    advance(TTL_MS - 1);

    assert.equal(verify(), true);
});

test("Expired challenge cleanup", () => {

    const { engine, advance } = setup();

    advance(TTL_MS);

    assert.equal(engine.size(), 0);
});

test("Cancelled challenge denied", () => {

    const { engine, challenge, verify } = setup();

    engine.cancel(challenge.id);

    assert.equal(verify(), false);
});

test("Account revocation invalidates challenge", () => {

    const { engine, verify } = setup();

    assert.equal(
        engine.revokeAccount(AUTH.uid),
        1
    );

    assert.equal(verify(), false);
});

test("Foreign revocation preserves challenge", () => {

    const { engine, verify } = setup();

    engine.revokeAccount("10002");

    assert.equal(verify(), true);
});

test("Account pending limit enforced", () => {

    const { engine } = setup();

    for (let i = 0; i < 4; i++) {

        assert.equal(
            engine.issue(AUTH, TOKEN).ok,
            true
        );
    }

    assert.equal(
        engine.issue(AUTH, TOKEN).code,
        "CHALLENGE_LIMIT"
    );
});

test("Guest cannot issue challenge", () => {

    const { engine } = setup();

    assert.equal(
        engine.issue(null, TOKEN).ok,
        false
    );
});

test("Invalid token rejected", () => {

    const { engine } = setup();

    assert.equal(
        engine.issue(AUTH, "invalid").ok,
        false
    );
});

test("Challenge secrets are unique", () => {

    const { engine, challenge } = setup();

    const next = engine.issue(AUTH, TOKEN);

    assert.notEqual(next.id, challenge.id);
    assert.notEqual(next.secret, challenge.secret);
});

test("Restart invalidates pending challenge", () => {

    const { challenge } = setup();

    const fresh = createNativePushChallenge();

    assert.equal(
        fresh.consume(
            AUTH,
            TOKEN,
            challenge.id,
            challenge.secret
        ),
        false
    );
});

test("Immutable engine", () => {

    assert.equal(
        Object.isFrozen(setup().engine),
        true
    );
});