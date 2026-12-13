"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createNativePushStore,
    MAX_DEVICES_PER_USER,
    TOKEN_TTL_MS
} = require("../lsp-native-push-store");

const A = "10001";
const B = "10002";

const SA = "a".repeat(64);
const SB = "b".repeat(64);

const T = "FCM_TEST_TOKEN_1234567890";

const EXP = Date.now() + TOKEN_TTL_MS;

const MOCK_EXP = 1000 + TOKEN_TTL_MS * 3;


test("Bind authenticated account", () => {

    const s = createNativePushStore();

    assert.equal(s.bind(A, SA, T, EXP).ok, true);
    assert.equal(s.list(A).length, 1);
    assert.equal(s.size(), 1);
});

test("Idempotent registration", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    assert.equal(s.bind(A, SA, T, EXP).reused, true);
    assert.equal(s.size(), 1);
});

test("Account isolation", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    assert.equal(s.list(B).length, 0);
});

test("Token account transfer", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);
    s.bind(B, SB, T, EXP);

    assert.equal(s.list(A).length, 0);
    assert.equal(s.list(B).length, 1);
    assert.equal(s.size(), 1);
});

test("Foreign account cannot unbind", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);
    s.unbind(B, SB, T);

    assert.equal(s.size(), 1);
});

test("Foreign session cannot unbind", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);
    s.unbind(A, SB, T);

    assert.equal(s.size(), 1);
});

test("Owner session can unbind", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);
    s.unbind(A, SA, T);

    assert.equal(s.size(), 0);
});

test("Repeated unbind is safe", () => {

    const s = createNativePushStore();

    assert.equal(s.unbind(A, SA, T).ok, true);
    assert.equal(s.size(), 0);
});

test("Stale delivery rejected after transfer", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    const old = s.list(A)[0];

    s.bind(B, SB, T, EXP);

    assert.equal(s.isCurrent(old), false);
});

test("Stale Firebase failure cannot remove new binding", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    const old = s.list(A)[0];

    s.bind(B, SB, T, EXP);

    assert.equal(s.removeIfCurrent(old), false);
    assert.equal(s.list(B).length, 1);
});

test("Stale same-account session protected", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    const old = s.list(A)[0];

    s.bind(A, SB, T, EXP);

    assert.equal(s.isCurrent(old), false);

    s.unbind(A, SA, T);

    assert.equal(s.size(), 1);
});

test("Current expired Firebase token removable", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    const record = s.list(A)[0];

    assert.equal(s.removeIfCurrent(record), true);
    assert.equal(s.size(), 0);
});

test("Logout all removes account devices only", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);
    s.bind(A, SA, T + "A", EXP);
    s.bind(B, SB, T + "B", EXP);

    assert.equal(s.revokeAccount(A), 2);
    assert.equal(s.list(A).length, 0);
    assert.equal(s.list(B).length, 1);
});

test("Revoked snapshot cannot deliver", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    const record = s.list(A)[0];

    s.revokeAccount(A);

    assert.equal(s.isCurrent(record), false);
});

test("Device limit enforced", () => {

    const s = createNativePushStore();

    for (let i = 0; i < MAX_DEVICES_PER_USER; i++) {

        assert.equal(
            s.bind(A, SA, T + i, EXP).ok,
            true
        );
    }

    assert.equal(
        s.bind(A, SA, T + "EXTRA", EXP).code,
        "DEVICE_LIMIT"
    );

    assert.equal(
        s.size(),
        MAX_DEVICES_PER_USER
    );
});

test("Existing device can refresh at limit", () => {

    const s = createNativePushStore();

    for (let i = 0; i < MAX_DEVICES_PER_USER; i++) {

        s.bind(A, SA, T + i, EXP);
    }

    assert.equal(s.bind(A, SA, T + "0", EXP).ok, true);
});

test("Expired binding cleanup", () => {

    let ts = 1000;

    const s = createNativePushStore({
        now: () => ts
    });

    s.bind(A, SA, T, MOCK_EXP);

    const record = s.list(A)[0];

    ts += TOKEN_TTL_MS;

    assert.equal(s.isCurrent(record), false);
    assert.equal(s.cleanupExpired(), 1);
    assert.equal(s.size(), 0);
});

test("Refresh extends token lifetime", () => {

    let ts = 1000;

    const s = createNativePushStore({
        now: () => ts
    });

    s.bind(A, SA, T, MOCK_EXP);

    ts += TOKEN_TTL_MS - 1;

    s.bind(A, SA, T, MOCK_EXP);

    ts += 2;

    assert.equal(s.size(), 1);
});
for (const [uid, session, token] of [
    ["", SA, T],
    ["guest", SA, T],
    [123, SA, T],
    ["invalid uid", SA, T],
    [A, "", T],
    [A, "invalid-session", T],
    [A, SA, "invalid-token"],
    [A, SA, null]
]) {

    test("Invalid binding rejected", () => {

        const s = createNativePushStore();

        assert.equal(
            s.bind(uid, session, token, EXP).ok,
            false
        );

        assert.equal(s.size(), 0);
    });
}

test("Immutable records and public API", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    assert.equal(Object.isFrozen(s), true);
    assert.equal(Object.isFrozen(s.list(A)[0]), true);
});

test("Returned list cannot mutate store", () => {

    const s = createNativePushStore();

    s.bind(A, SA, T, EXP);

    s.list(A).length = 0;

    assert.equal(s.size(), 1);
});

test("Fresh store has no previous account bindings", () => {

    const first = createNativePushStore();

    first.bind(A, SA, T, EXP);

    const second = createNativePushStore();

    assert.equal(second.size(), 0);
});



test("Missing session expiration denied", () => {

    const s = createNativePushStore();

    assert.equal(s.bind(A, SA, T).ok, false);
});

for (const expiresAt of [
    null,
    "9999999999999",
    NaN,
    Infinity,
    -1,
    1000,
    999
]) {

    test("Invalid session expiration denied", () => {

        const s = createNativePushStore({
            now: () => 1000
        });

        assert.equal(
            s.bind(A, SA, T, expiresAt).ok,
            false
        );

        assert.equal(s.size(), 0);
    });
}

test("Session expiration overrides token TTL", () => {

    let ts = 1000;

    const s = createNativePushStore({
        now: () => ts
    });

    assert.equal(
        s.bind(A, SA, T, 2000).ok,
        true
    );

    const record = s.list(A)[0];

    ts = 1999;

    assert.equal(s.isCurrent(record), true);

    ts = 2000;

    assert.equal(s.isCurrent(record), false);
    assert.equal(s.list(A).length, 0);
});

test("Refresh cannot extend session expiration", () => {

    let ts = 1000;

    const s = createNativePushStore({
        now: () => ts
    });

    s.bind(A, SA, T, 2000);

    ts = 1500;

    assert.equal(
        s.bind(A, SA, T, 2000).ok,
        true
    );

    const record = s.list(A)[0];

    ts = 2000;

    assert.equal(s.isCurrent(record), false);

    assert.equal(
        s.bind(A, SA, T, 2000).ok,
        false
    );

    assert.equal(s.size(), 0);
});

test("New session replaces expired binding", () => {

    let ts = 1000;

    const s = createNativePushStore({
        now: () => ts
    });

    s.bind(A, SA, T, 2000);

    const old = s.list(A)[0];

    ts = 2000;

    assert.equal(
        s.bind(A, SB, T, 3000).ok,
        true
    );

    assert.equal(s.isCurrent(old), false);
    assert.equal(s.removeIfCurrent(old), false);
    assert.equal(s.list(A)[0].sessionId, SB);
    assert.equal(s.size(), 1);
});
