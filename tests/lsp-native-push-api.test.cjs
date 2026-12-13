"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    createNativePushApi
} = require("../lsp-native-push-api");

const {
    createNativePushStore
} = require("../lsp-native-push-store");

const TOKEN = "FCM_TEST_TOKEN_1234567890";
const UID = "10001";
const SESSION = "a".repeat(64);

function setup(enabled = true) {

    const store = createNativePushStore();

    const api = createNativePushApi({
        enabled,
        store
    });

    function run(operation, overrides = {}) {

        const req = {
            method: "POST",
            path: "/api/native-push/" + operation,
            headers: {
                origin: "https://app.livestreampro.tv"
            },
            is: type => type === "application/json",
            auth: {
                uid: UID,
                sessionId: SESSION
            },
            body: { token: TOKEN },
            ...overrides
        };

        const result = {
            status: 200,
            headers: {}
        };

        const res = {

            set(key, value) {
                result.headers[key] = value;
                return this;
            },

            status(code) {
                result.status = code;
                return this;
            },

            json(body) {
                result.body = body;
                return this;
            }
        };

        api[operation](req, res);

        return result;
    }

    return { store, api, run };
}

test("Registration fails closed", () => {

    const { store, run } = setup();

    const r = run("register");

    assert.equal(r.status, 503);
    assert.equal(
        r.body.code,
        "DEVICE_VERIFICATION_PENDING"
    );

    assert.equal(store.size(), 0);
});

test("Feature disabled", () => {

    const { run } = setup(false);

    assert.equal(run("register").status, 403);
});

test("Foreign origin denied", () => {

    const { run } = setup();

    assert.equal(run("register", {
        headers: {
            origin: "https://evil.example"
        }
    }).status, 403);
});

test("Guest denied", () => {

    const { run } = setup();

    assert.equal(run("register", {
        auth: null
    }).status, 401);
});

test("Forged UID payload denied", () => {

    const { run } = setup();

    assert.equal(run("register", {
        body: {
            token: TOKEN,
            uid: "10002"
        }
    }).status, 400);
});

test("Invalid token denied", () => {

    const { run } = setup();

    assert.equal(run("register", {
        body: { token: "invalid" }
    }).status, 400);
});

test("Owner can unregister", () => {

    const { store, run } = setup();

    assert.equal(
        store.bind(
            UID,
            SESSION,
            TOKEN,
            Date.now() + 3600000
        ).ok,
        true
    );

    assert.equal(store.size(), 1);

    assert.equal(
        run("unregister").body.ok,
        true
    );

    assert.equal(store.size(), 0);
});
test("Foreign account cannot unregister", () => {

    const { store, run } = setup();

    assert.equal(
        store.bind(
            "10002",
            SESSION,
            TOKEN,
            Date.now() + 3600000
        ).ok,
        true
    );

    assert.equal(store.size(), 1);

    assert.equal(
        run("unregister").body.ok,
        true
    );

    assert.equal(store.size(), 1);
    assert.equal(store.list("10002").length, 1);
    assert.equal(store.list(UID).length, 0);
});

test("Foreign session cannot unregister", () => {

    const { store, run } = setup();

    assert.equal(
        store.bind(
            UID,
            "b".repeat(64),
            TOKEN,
            Date.now() + 3600000
        ).ok,
        true
    );

    assert.equal(store.size(), 1);

    assert.equal(
        run("unregister").body.ok,
        true
    );

    assert.equal(store.size(), 1);

    assert.equal(
        store.list(UID)[0].sessionId,
        "b".repeat(64)
    );
});

test("Repeated unregister is safe", () => {

    const { run } = setup();

    assert.equal(run("unregister").body.ok, true);
    assert.equal(run("unregister").body.ok, true);
});

test("Rate limit enforced", () => {

    const { run } = setup();

    for (let i = 0; i < 15; i++) {

        assert.equal(
            run("register").status,
            503
        );
    }

    assert.equal(run("register").status, 429);
});

test("Rate limit isolated by account", () => {

    const { run } = setup();

    for (let i = 0; i < 15; i++) {
        run("register");
    }

    assert.equal(run("register", {
        auth: {
            uid: "10002",
            sessionId: SESSION
        }
    }).status, 503);
});

test("Response no-store", () => {

    const { run } = setup();

    assert.equal(
        run("register").headers["Cache-Control"],
        "no-store"
    );
});

test("Token never returned", () => {

    const { run } = setup();

    assert.equal(
        JSON.stringify(run("register"))
            .includes(TOKEN),
        false
    );
});

test("Immutable API", () => {

    const { api } = setup();

    assert.equal(Object.isFrozen(api), true);
});