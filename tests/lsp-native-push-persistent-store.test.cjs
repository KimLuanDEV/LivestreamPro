"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
    createNativePushStore,
    TOKEN_TTL_MS
} = require("../lsp-native-push-store");

const {
    createNativePushPersistence
} = require("../lsp-native-push-persistence");

const A = "10001";
const B = "10002";

const SA = "a".repeat(64);
const SB = "b".repeat(64);

const T = "FCM_TEST_TOKEN_1234567890";

const EXP = 1000 + TOKEN_TTL_MS * 3;

function setup(t) {

    const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), "lsp-persistent-")
    );

    t.after(() => fs.rmSync(dir, {
        recursive: true,
        force: true
    }));

    const persistence =
        createNativePushPersistence(
            path.join(dir, "devices.json")
        );

    let ts = 1000;

    function restart() {

        return createNativePushStore({
            persistence,
            now: () => ts
        });
    }

    return {
        persistence,
        restart,
        store: restart(),
        advance(ms) {
            ts += ms;
        }
    };
}

test("Binding survives restart", t => {

    const { store, restart } = setup(t);

    assert.equal(store.bind(A, SA, T, EXP).ok, true);

    assert.equal(restart().list(A).length, 1);
});

test("Account version survives restart", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP, "version-123");

    assert.equal(
        restart().list(A)[0].authVersion,
        "version-123"
    );
});

test("Account transfer survives restart", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP);
    store.bind(B, SB, T, EXP);

    const recovered = restart();

    assert.equal(recovered.list(A).length, 0);
    assert.equal(recovered.list(B).length, 1);
});

test("Unbind survives restart", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP);
    store.unbind(A, SA, T);

    assert.equal(restart().size(), 0);
});

test("Account revocation survives restart", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP);
    store.bind(B, SB, T + "B", EXP);

    assert.equal(store.revokeAccount(A), 1);

    const recovered = restart();

    assert.equal(recovered.list(A).length, 0);
    assert.equal(recovered.list(B).length, 1);
});

test("Firebase token removal survives restart", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP);

    assert.equal(
        store.removeIfCurrent(store.list(A)[0]),
        true
    );

    assert.equal(restart().size(), 0);
});

test("Expired token rejected during restore", t => {

    const {
        store,
        restart,
        advance,
        persistence
    } = setup(t);

    store.bind(A, SA, T, EXP);

    advance(TOKEN_TTL_MS);

    assert.equal(restart().size(), 0);

    assert.deepEqual(persistence.load(), []);
});

test("Expired session rejected during restore", t => {

    const { store, restart, advance } = setup(t);

    store.bind(A, SA, T, 2000);

    advance(1000);

    assert.equal(restart().size(), 0);
});

test("Duplicate token database rejected", t => {

    const {
        store,
        restart,
        persistence
    } = setup(t);

    store.bind(A, SA, T, EXP);

    const record = store.list(A)[0];

    persistence.save([record, record]);

    assert.throws(restart);
});

test("Invalid persisted record rejected", t => {

    const { persistence, restart } = setup(t);

    persistence.save([{
        uid: "guest",
        token: T
    }]);

    assert.throws(restart);
});

test("Future timestamp rejected", t => {

    const {
        store,
        persistence,
        restart
    } = setup(t);

    store.bind(A, SA, T, EXP);

    persistence.save([{
        ...store.list(A)[0],
        updatedAt: 2000
    }]);

    assert.throws(restart);
});

test("Restored records immutable", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP);

    assert.equal(
        Object.isFrozen(restart().list(A)[0]),
        true
    );
});

test("Failed write disables delivery", () => {

    let fail = false;

    const store = createNativePushStore({

        now: () => 1000,

        persistence: {

            load: () => [],

            save() {

                if (fail) {
                    throw new Error("DISK_FAILURE");
                }
            }
        }
    });

    store.bind(A, SA, T, EXP);

    const old = store.list(A)[0];

    fail = true;

    assert.equal(
        store.bind(B, SB, T, EXP).ok,
        false
    );

    assert.equal(store.isHealthy(), false);
    assert.equal(store.isCurrent(old), false);
    assert.equal(store.list(A).length, 0);
    assert.equal(store.list(B).length, 0);
});

test("Failed revocation never reports success", () => {

    let fail = false;

    const store = createNativePushStore({

        now: () => 1000,

        persistence: {

            load: () => [],

            save() {

                if (fail) {
                    throw new Error("DISK_FAILURE");
                }
            }
        }
    });

    store.bind(A, SA, T, EXP);

    fail = true;

    assert.throws(() => store.revokeAccount(A));

    assert.equal(store.isHealthy(), false);
    assert.equal(store.list(A).length, 0);
});


test("Sealed store rejects all future delivery", t => {

    const { store } = setup(t);

    store.bind(A, SA, T, EXP);

    const old = store.list(A)[0];

    assert.equal(store.sealForShutdown(), true);

    assert.equal(store.isHealthy(), false);
    assert.equal(store.isCurrent(old), false);
    assert.equal(store.list(A).length, 0);
    assert.equal(store.size(), 0);

});

test("Sealed store rejects future mutations", t => {

    const { store } = setup(t);

    store.bind(A, SA, T, EXP);

    store.sealForShutdown();

    assert.equal(
        store.bind(B, SB, T, EXP).ok,
        false
    );

    assert.equal(
        store.unbind(A, SA, T).ok,
        false
    );

    assert.throws(() =>
        store.revokeAccount(A)
    );

});

test("Healthy shutdown preserves persistent bindings", t => {

    const { store, restart } = setup(t);

    store.bind(A, SA, T, EXP);

    assert.equal(store.sealForShutdown(), true);

    assert.equal(restart().list(A).length, 1);

});

test("Unhealthy store cannot authorize clean shutdown", () => {

    const store = createNativePushStore({

        now: () => 1000,

        persistence: {

            load: () => [],

            save() {
                throw new Error("DISK_FAILURE");
            }

        }

    });

    assert.equal(
        store.bind(A, SA, T, EXP).ok,
        false
    );

    assert.equal(
        store.sealForShutdown(),
        false
    );

});

test("Repeated shutdown cannot authorize marker removal", t => {

    const { store } = setup(t);

    assert.equal(store.sealForShutdown(), true);

    assert.equal(store.sealForShutdown(), false);

});