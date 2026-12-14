"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const {
    spawnSync
} = require("node:child_process");

const {
    performance
} = require("node:perf_hooks");

const {
    createNativePushPersistence
} = require("../lsp-native-push-persistence");

const {
    createNativePushStore
} = require("../lsp-native-push-store");

const UID = "10001";
const SESSION = "a".repeat(64);
const TOKEN = "FCM_RUNTIME_TEST_TOKEN_123456789";

function setup(t) {

    const dir = fs.mkdtempSync(
        path.join(os.tmpdir(), "lsp-runtime-")
    );

    t.after(() => fs.rmSync(dir, {
        recursive: true,
        force: true
    }));

    return path.join(dir, "devices.json");
}

function runProcess(file, action) {

    const source = `
        const {
            createNativePushPersistence
        } = require("./lsp-native-push-persistence");

        const {
            createNativePushStore
        } = require("./lsp-native-push-store");

        const assert = require("node:assert/strict");

        const persistence =
            createNativePushPersistence(
                ${JSON.stringify(file)}
            );

        persistence.startRuntime();

        const store = createNativePushStore({
            persistence
        });

        ${action}
    `;

    return spawnSync(
        process.execPath,
        ["-e", source],
        {
            cwd: path.resolve(__dirname, ".."),
            encoding: "utf8",
            timeout: 15000
        }
    );
}

const bindAction = `
    assert.equal(
        store.bind(
            "${UID}",
            "${SESSION}",
            "${TOKEN}",
            Date.now() + 3600000
        ).ok,
        true
    );
`;

const shutdownAction = `
    assert.equal(store.sealForShutdown(), true);
    persistence.finishRuntime();
`;

test("Real process restart restores binding", t => {

    const file = setup(t);

    const first = runProcess(
        file,
        bindAction + shutdownAction
    );

    assert.equal(first.status, 0, first.stderr);

    const second = runProcess(file, `
        assert.equal(store.list("${UID}").length, 1);
        ${shutdownAction}
    `);

    assert.equal(second.status, 0, second.stderr);

});

test("Abnormal process exit blocks stale recovery", t => {

    const file = setup(t);

    const first = runProcess(
        file,
        bindAction + "process.exit(9);"
    );

    assert.equal(first.status, 9);

    assert.equal(
        fs.existsSync(file + ".running"),
        true
    );

    const second = runProcess(file, "");

    assert.equal(second.status, 1);

    assert.match(second.stderr, /EEXIST/);

});

test("Revocation survives independent process restart", t => {

    const file = setup(t);

    const first = runProcess(file, `
        ${bindAction}
        assert.equal(store.revokeAccount("${UID}"), 1);
        ${shutdownAction}
    `);

    assert.equal(first.status, 0, first.stderr);

    const second = runProcess(file, `
        assert.equal(store.list("${UID}").length, 0);
        ${shutdownAction}
    `);

    assert.equal(second.status, 0, second.stderr);

});

test("Production storage benchmark", t => {

    const file = setup(t);

    const persistence =
        createNativePushPersistence(file);

    const now = Date.now();

    const records = Array.from(
        { length: 5000 },
        (_, i) => ({
            uid: String(10000 + i),
            sessionId: SESSION,
            token: "FCM_BENCHMARK_" +
                String(i).padStart(10, "0"),
            authVersion: "legacy",
            updatedAt: now,
            expiresAt: now + 3600000
        })
    );

    persistence.startRuntime();

    let start = performance.now();

    persistence.save(records);

    console.log(
        "WRITE_5000_MS=" +
        (performance.now() - start).toFixed(2)
    );

    start = performance.now();

    const store = createNativePushStore({
        persistence
    });

    console.log(
        "RESTORE_5000_MS=" +
        (performance.now() - start).toFixed(2)
    );

    assert.equal(store.size(), 5000);

    start = performance.now();

    const current = records[0];

    assert.equal(
        store.bind(
            current.uid,
            current.sessionId,
            current.token,
            current.expiresAt
        ).ok,
        true
    );

    console.log(
        "REFRESH_5000_MS=" +
        (performance.now() - start).toFixed(2)
    );

    console.log(
        "DATABASE_BYTES=" +
        fs.statSync(file).size
    );

    assert.equal(store.sealForShutdown(), true);

    persistence.finishRuntime();

});