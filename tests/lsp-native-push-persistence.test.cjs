"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
    createNativePushPersistence
} = require("../lsp-native-push-persistence");

function setup(t) {

    const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), "lsp-push-")
    );

    t.after(() => fs.rmSync(dir, {
        recursive: true,
        force: true
    }));

    const file = path.join(
        dir,
        "native_push_devices.json"
    );

    return {
        dir,
        file,
        store: createNativePushPersistence(file)
    };
}

const record = {
    uid: "10001",
    sessionId: "a".repeat(64),
    token: "FCM_TEST_TOKEN_1234567890",
    authVersion: "legacy",
    updatedAt: Date.now(),
    expiresAt: Date.now() + 60000
};

test("Missing database starts empty", t => {

    const { store } = setup(t);

    assert.deepEqual(store.load(), []);

});

test("Persistent write and read", t => {

    const { store } = setup(t);

    store.save([record]);

    assert.deepEqual(store.load(), [record]);

});

test("Restart restores saved records", t => {

    const { file, store } = setup(t);

    store.save([record]);

    const restarted =
        createNativePushPersistence(file);

    assert.deepEqual(restarted.load(), [record]);

});

test("Revoked snapshot stays empty after restart", t => {

    const { file, store } = setup(t);

    store.save([record]);
    store.save([]);

    assert.deepEqual(
        createNativePushPersistence(file).load(),
        []
    );

});

test("Atomic replacement keeps latest snapshot", t => {

    const { store } = setup(t);

    store.save([record]);

    const updated = {
        ...record,
        uid: "10002"
    };

    store.save([updated]);

    assert.deepEqual(store.load(), [updated]);

});

test("Corrupted JSON rejected", t => {

    const { file, store } = setup(t);

    fs.writeFileSync(file, "{invalid");

    assert.throws(() => store.load());

});

test("Unsupported database version rejected", t => {

    const { file, store } = setup(t);

    fs.writeFileSync(file, JSON.stringify({
        version: 2,
        records: []
    }));

    assert.throws(() => store.load());

});

test("Invalid records container rejected", t => {

    const { file, store } = setup(t);

    fs.writeFileSync(file, JSON.stringify({
        version: 1,
        records: {}
    }));

    assert.throws(() => store.load());

});

test("Invalid write preserves previous snapshot", t => {

    const { store } = setup(t);

    store.save([record]);

    assert.throws(() => store.save(null));

    assert.deepEqual(store.load(), [record]);

});

test("Temporary files cleaned after successful write", t => {

    const { dir, store } = setup(t);

    store.save([record]);

    assert.deepEqual(fs.readdirSync(dir), [
        "native_push_devices.json"
    ]);

});

test("Relative storage path rejected", () => {

    assert.throws(() =>
        createNativePushPersistence("devices.json")
    );

});

test("Missing storage directory rejects write", t => {

    const { dir } = setup(t);

    const store = createNativePushPersistence(
        path.join(dir, "missing", "devices.json")
    );

    assert.throws(() => store.save([record]));

});

test("Storage API immutable", t => {

    const { store } = setup(t);

    assert.equal(Object.isFrozen(store), true);

});


test("Incomplete transaction blocks restart recovery", t => {

    const { file, store } = setup(t);

    store.save([record]);

    fs.writeFileSync(
        file + ".pending",
        "PENDING\n"
    );

    const restarted =
        createNativePushPersistence(file);

    assert.throws(
        () => restarted.load(),
        /PUSH_TRANSACTION_INCOMPLETE/
    );

});

test("Pending transaction cannot be overwritten", t => {

    const { file, store } = setup(t);

    store.save([record]);

    fs.writeFileSync(
        file + ".pending",
        "PENDING\n"
    );

    const original = fs.readFileSync(file);

    assert.throws(
        () => store.save([]),
        /PUSH_TRANSACTION_INCOMPLETE/
    );

    assert.deepEqual(
        fs.readFileSync(file),
        original
    );

});

test("Successful transaction removes marker", t => {

    const { file, store } = setup(t);

    store.save([record]);

    assert.equal(
        fs.existsSync(file + ".pending"),
        false
    );

    store.save([]);

    assert.deepEqual(store.load(), []);

    assert.equal(
        fs.existsSync(file + ".pending"),
        false
    );

});

test("Failed snapshot preserves transaction marker", t => {

    const { file, store } = setup(t);

    fs.mkdirSync(file);

    assert.throws(() => store.save([record]));

    assert.equal(
        fs.existsSync(file + ".pending"),
        true
    );

    assert.throws(
        () => store.load(),
        /PUSH_TRANSACTION_INCOMPLETE/
    );

});

test("Revoked binding cannot recover during pending transaction", t => {

    const { file, store } = setup(t);

    store.save([record]);

    fs.writeFileSync(
        file + ".pending",
        "PENDING\n"
    );

    const {
        createNativePushStore
    } = require("../lsp-native-push-store");

    assert.throws(
        () => createNativePushStore({
            persistence:
                createNativePushPersistence(file)
        }),
        /PUSH_TRANSACTION_INCOMPLETE/
    );

});


test("Runtime marker created before activation", t => {

    const { file, store } = setup(t);

    store.startRuntime();

    assert.equal(
        fs.existsSync(file + ".running"),
        true
    );

});

test("Concurrent runtime activation rejected", t => {

    const { file, store } = setup(t);

    store.startRuntime();

    const second =
        createNativePushPersistence(file);

    assert.throws(() => second.startRuntime());

});

test("Clean shutdown removes runtime marker", t => {

    const { file, store } = setup(t);

    store.startRuntime();

    store.save([record]);

    store.finishRuntime();

    assert.equal(
        fs.existsSync(file + ".running"),
        false
    );

    const restarted =
        createNativePushPersistence(file);

    restarted.startRuntime();

    assert.deepEqual(
        restarted.load(),
        [record]
    );

    restarted.finishRuntime();

});

test("Unclean shutdown blocks next activation", t => {

    const { file, store } = setup(t);

    store.startRuntime();

    store.save([record]);

    const restarted =
        createNativePushPersistence(file);

    assert.throws(() =>
        restarted.startRuntime()
    );

});

test("Pending transaction prevents clean shutdown", t => {

    const { file, store } = setup(t);

    store.startRuntime();

    fs.writeFileSync(
        file + ".pending",
        "PENDING\n"
    );

    assert.throws(() =>
        store.finishRuntime()
    );

    assert.equal(
        fs.existsSync(file + ".running"),
        true
    );

});

test("Failed write preserves runtime protection", t => {

    const { file, store } = setup(t);

    store.startRuntime();

    fs.mkdirSync(file);

    assert.throws(() =>
        store.save([record])
    );

    assert.throws(() =>
        store.finishRuntime()
    );

    assert.equal(
        fs.existsSync(file + ".running"),
        true
    );

});

test("Oversized registry rejected", t => {

    const { store } = setup(t);

    assert.throws(() =>
        store.save(
            Array.from(
                { length: 5001 },
                () => record
            )
        )
    );

});