
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2B";

const ROOT = "/opt/render/project/src";

const CANDIDATE =
  "lsp-live-state-atomic-candidate.js";

/* ==========================================
   LOCKED SOURCE REGISTRY
========================================== */

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-live-room-persistence-audit.js":
    "14d45935661e70b1541a0c64da628c307ac13b55d22d98f688366475c652feaa",

  "lsp-render-live-room-persistence-baseline-lab.js":
    "d820a53611fe8e378765acc478a0f7bf61765550f0e3336feb10aaa34d9a72c8",

  "lsp-render-live-room-persistence-atomic-lab.js":
    "bddbb1c20849df3f41a976b716526862de6fe3daefd287ed2500df86cb365b0e",

  [CANDIDATE]:
    "94c38829d4e398bb015ed3756126b3db973d8115cee5da550f5b617119f51908"

});

const ENV = {

  RENDER_SERVICE_NAME: "lsp-application-lab-v22",
  RENDER_SERVICE_TYPE: "worker",
  RENDER_GIT_BRANCH: "lsp-application-lab-v22",
  LSP_APPLICATION_LAB: "V22_RENDER_ISOLATED",
  LSP_WALLET_AUTHORITY: "JSON",
  LSP_RUNTIME_WRITER_ENABLED: "false",
  LSP_PG_REQUIRED_MANIFEST: "10"

};

const sha = b =>
  crypto.createHash("sha256")
    .update(b)
    .digest("hex");

const checks = [];

let phase = "GATE";
let temp;
let create;

/* ==========================================
   STRICT ENVIRONMENT GATE
========================================== */

function gate() {

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  for (const [k, v] of Object.entries(ENV)) {

    assert.equal(
      process.env[k],
      v,
      "UNSAFE_ENV:" + k
    );

  }

  for (const k of Object.keys(process.env)) {

    assert.ok(

      Object.hasOwn(ENV, k) ||
      ["PATH", "HOME"].includes(k),

      "ENV_NOT_ALLOWED:" + k

    );

  }

}

/* ==========================================
   PINNED ACTUAL CANDIDATE
========================================== */

function prepare() {

  let source;

  for (const [name, pin] of Object.entries(PIN)) {

    const bytes = fs.readFileSync(
      path.join(ROOT, name)
    );

    assert.equal(
      sha(bytes),
      pin,
      "SOURCE_PIN_CHANGED:" + name
    );

    console.log(
      "[SOURCE PIN]",
      name,
      "MATCH"
    );

    if (name === CANDIDATE) {

      source = bytes.toString("utf8");

    }

  }

  const mod = { exports: {} };

  vm.compileFunction(
    source,
    ["module"]
  )(mod);

  create =
    mod.exports.createAtomicLiveState;

  assert.equal(typeof create, "function");

}

/* ==========================================
   SYNTHETIC STATE
========================================== */

const initial = () => ({

  a: {
    ownerUid: "lab-a",
    liveStartTs: 1700000000000
  },

  b: {
    ownerUid: "lab-b",
    liveStartTs: 1700000000001,
    extra: { preserve: true }
  }

});

const remaining = () => ({
  b: initial().b
});

const encode = obj =>
  Buffer.from(JSON.stringify(obj, null, 2));

const before = () => encode(initial());

const after = () => encode(remaining());

const eio = () =>
  Object.assign(
    new Error("INJECTED_EIO"),
    { code: "EIO" }
  );

/* ==========================================
   PRIVATE FILESYSTEM CAPABILITIES

   Each test receives a fresh directory.

   No production data paths.
========================================== */

function fixture(name) {

  const dir = fs.mkdtempSync(
    path.join(temp, name + "-")
  );

  const file = path.join(
    dir,
    "live_state.json"
  );

  const seed = (bytes = before()) =>
    fs.writeFileSync(file, bytes);

  const bytes = () =>
    fs.readFileSync(file);

  const orphans = () =>
    fs.readdirSync(dir)
      .filter(n => n.endsWith(".tmp"));

  function open(fault = "none") {

    const trace = [];

    const fds = new Map();

    const isTmp = p =>

      path.dirname(p) === dir &&

      /^\.live-state-[a-f0-9-]{36}\.tmp$/
        .test(path.basename(p));

    function role(fd) {

      assert.ok(fds.has(fd));

      return fds.get(fd);

    }

    function event(name) {

      trace.push(name);

      if (fault === name) throw eio();

    }

    const cap = Object.freeze({

      constants: fs.constants,

      openSync(p, flags, mode) {

        const kind =

          p === file ? "read" :

          p === dir ? "dir" :

          isTmp(p) ? "temp" :

          null;

        assert.ok(kind, "PATH_DENIED");

        event("open-" + kind);

        const fd =
          fs.openSync(p, flags, mode);

        fds.set(fd, kind);

        return fd;

      },

      fstatSync(fd) {

        assert.equal(role(fd), "read");

        return fs.fstatSync(fd);

      },

      readFileSync(fd) {

        assert.equal(role(fd), "read");

        event("read");

        return fs.readFileSync(fd);

      },

      writeFileSync(fd, data) {

        assert.equal(role(fd), "temp");

        trace.push("write");

        if (fault === "partial") {

          fs.writeFileSync(
            fd,
            data.subarray(0, 1)
          );

          throw eio();

        }

        fs.writeFileSync(fd, data);

      },

      fsyncSync(fd) {

        const kind = role(fd);

        assert.ok(
          ["temp", "dir"].includes(kind)
        );

        event("sync-" + kind);

        fs.fsyncSync(fd);

      },

      closeSync(fd) {

        const kind = role(fd);

        fs.closeSync(fd);

        fds.delete(fd);

        trace.push("close-" + kind);

      },

      renameSync(a, b) {

        assert.ok(isTmp(a));

        assert.equal(b, file);

        event("rename-before");

        fs.renameSync(a, b);

        event("rename-after");

      },

      unlinkSync(p) {

        assert.ok(isTmp(p));

        trace.push("unlink-temp");

        fs.unlinkSync(p);

      }

    });

    return {

      store: create({
        fs: cap,
        path,
        crypto,
        dir
      }),

      trace,

      fds

    };

  }

  return {

    dir,
    file,
    seed,
    bytes,
    orphans,
    open

  };

}

/* ==========================================
   CHECK HELPERS
========================================== */

function check(name, fn) {

  phase = name;

  assert.ok(!checks.includes(name));

  fn(fixture(name));

  checks.push(name);

  console.log(
    "[5B.2B STORAGE]",
    name,
    "PASS"
  );

}

function expectError(fn, code) {

  let caught;

  assert.throws(fn, e => {

    caught = e;

    return e.code === code;

  });

  return caught;

}

function noMutation(x) {

  assert.ok(

    !x.trace.some(n =>

      [
        "open-temp",
        "write",
        "rename-before"
      ].includes(n)

    )

  );

  assert.equal(x.fds.size, 0);

}

/* ==========================================
   ACTUAL ATOMIC PERSISTENCE SUITE
========================================== */

function suite() {

  /* 01 - Confirm actual write order */

  check("ATOMIC_REMOVE_AND_SYNC_ORDER", f => {

    f.seed();

    const x = f.open();

    const old =
      x.store.loadLiveState();

    assert.deepEqual(
      old.state,
      initial()
    );

    assert.equal(
      old.revision,
      sha(before())
    );

    x.trace.length = 0;

    assert.deepEqual(

      x.store.removeRoom("a", old.revision),

      {
        status: "PERSISTED",
        changed: true,
        revision: sha(after())
      }

    );

    assert.deepEqual(
      f.bytes(),
      after()
    );

    assert.deepEqual(x.trace, [

      "open-read",
      "read",
      "close-read",
      "open-dir",
      "open-temp",
      "write",
      "sync-temp",
      "close-temp",
      "rename-before",
      "rename-after",
      "sync-dir",
      "close-dir"

    ]);

    assert.equal(x.fds.size, 0);

    assert.deepEqual(f.orphans(), []);

    assert.equal(
      x.store.needsReconciliation(),
      false
    );

  });

  /* 02 - Fresh instance */

  check("FRESH_INSTANCE_CONFIRMED_READ", f => {

    f.seed();

    f.open().store.removeRoom(
      "a",
      sha(before())
    );

    assert.deepEqual(

      f.open().store.loadLiveState(),

      {
        state: remaining(),
        revision: sha(after())
      }

    );

  });

  /* 03 - Already absent */

  check("ALREADY_ABSENT_NO_WRITE", f => {

    f.seed();

    const x = f.open();

    assert.deepEqual(

      x.store.removeRoom(
        "absent",
        sha(before())
      ),

      {
        status: "ALREADY_ABSENT",
        changed: false,
        revision: sha(before())
      }

    );

    noMutation(x);

    assert.deepEqual(f.bytes(), before());

  });

  /* 04 - Stale revision */

  check("STALE_REVISION_REJECTED", f => {

    f.seed();

    const x = f.open();

    expectError(

      () => x.store.removeRoom(
        "a",
        "0".repeat(64)
      ),

      "LIVE_STATE_REVISION_CONFLICT"

    );

    noMutation(x);

    assert.deepEqual(f.bytes(), before());

  });

  /* 05 - Invalid request */

  check("INVALID_REQUEST_REJECTED", f => {

    f.seed();

    const x = f.open();

    for (const id of [

      "",
      "__proto__",
      "constructor",
      "prototype"

    ]) {

      expectError(

        () => x.store.removeRoom(
          id,
          sha(before())
        ),

        "LIVE_STATE_INVALID_REQUEST"

      );

    }

    expectError(

      () => x.store.removeRoom("a", "bad"),

      "LIVE_STATE_INVALID_REQUEST"

    );

    assert.deepEqual(x.trace, []);

    assert.deepEqual(f.bytes(), before());

  });

  /* 06 - Missing file */

  check("MISSING_FILE_NO_CREATION", f => {

    const x = f.open();

    expectError(

      () => x.store.removeRoom(
        "a",
        "0".repeat(64)
      ),

      "LIVE_STATE_MISSING"

    );

    noMutation(x);

    assert.equal(
      fs.existsSync(f.file),
      false
    );

  });

  /* 07 - Invalid JSON, UTF8 and numbers */

  check("INVALID_JSON_UTF8_NUMBER_PRESERVED", f => {

    for (const input of [

      Buffer.from("{"),

      Buffer.from([0xff]),

      Buffer.from(
        '{"a":{"n":9007199254740993}}'
      )

    ]) {

      f.seed(input);

      const x = f.open();

      expectError(

        () => x.store.removeRoom(
          "a",
          sha(input)
        ),

        "LIVE_STATE_INVALID_JSON"

      );

      noMutation(x);

      assert.deepEqual(f.bytes(), input);

    }

  });

  /* 08 - Invalid structure */

  check("INVALID_STRUCTURE_PRESERVED", f => {

    for (const input of [

      "null",
      "[]",
      "42",
      '{"a":null}',
      '{"__proto__":{}}'

    ]) {

      const b = Buffer.from(input);

      f.seed(b);

      const x = f.open();

      expectError(

        () => x.store.removeRoom(
          "a",
          sha(b)
        ),

        "LIVE_STATE_INVALID_STRUCTURE"

      );

      noMutation(x);

      assert.deepEqual(f.bytes(), b);

    }

  });

  /* 09 - Real nonregular file and symlink */

  check("NONREGULAR_AND_SYMLINK_DENIED", f => {

    fs.mkdirSync(f.file);

    let x = f.open();

    expectError(

      () => x.store.loadLiveState(),

      "LIVE_STATE_READ_FAILED"

    );

    noMutation(x);

    fs.rmdirSync(f.file);

    const target = path.join(
      f.dir,
      "sentinel"
    );

    fs.writeFileSync(target, before());

    fs.symlinkSync(target, f.file);

    x = f.open();

    expectError(

      () => x.store.loadLiveState(),

      "LIVE_STATE_READ_FAILED"

    );

    noMutation(x);

    assert.deepEqual(

      fs.readFileSync(target),

      before()

    );

    assert.ok(
      fs.lstatSync(f.file).isSymbolicLink()
    );

  });

  /* 10 - Read EIO */

  check("READ_EIO_NO_OVERWRITE", f => {

    f.seed();

    const x = f.open("read");

    expectError(

      () => x.store.removeRoom(
        "a",
        sha(before())
      ),

      "LIVE_STATE_READ_FAILED"

    );

    noMutation(x);

    assert.deepEqual(f.bytes(), before());

  });

  /* 11-14 - Failure before rename */

  for (const [name, fault] of [

    ["DIR_OPEN_FAILURE", "open-dir"],

    ["TEMP_OPEN_FAILURE", "open-temp"],

    ["PARTIAL_TEMP_WRITE", "partial"],

    ["TEMP_FSYNC_FAILURE", "sync-temp"]

  ]) {

    check(name + "_OLD_STATE_PRESERVED", f => {

      f.seed();

      const x = f.open(fault);

      const e = expectError(

        () => x.store.removeRoom(
          "a",
          sha(before())
        ),

        "LIVE_STATE_WRITE_NOT_APPLIED"

      );

      assert.equal(e.cause.code, "EIO");

      assert.ok(

        x.trace.includes(

          fault === "partial" ?

            "write" : fault

        )

      );

      assert.deepEqual(f.bytes(), before());

      assert.deepEqual(f.orphans(), []);

      assert.equal(
        x.store.needsReconciliation(),
        false
      );

      assert.equal(x.fds.size, 0);

      assert.ok(
        !x.trace.includes("rename-before")
      );

    });

  }

  /* 15-17 - Unknown persistence outcome */

  for (const [name, fault, visible] of [

    [
      "RENAME_BEFORE_EFFECT",
      "rename-before",
      "OLD"
    ],

    [
      "RENAME_AFTER_EFFECT",
      "rename-after",
      "NEW"
    ],

    [
      "DIRECTORY_FSYNC_FAILURE",
      "sync-dir",
      "NEW"
    ]

  ]) {

    check(name + "_UNKNOWN_FENCE", f => {

      f.seed();

      const x = f.open(fault);

      const e = expectError(

        () => x.store.removeRoom(
          "a",
          sha(before())
        ),

        "LIVE_STATE_OUTCOME_UNKNOWN"

      );

      assert.equal(e.cause.code, "EIO");

      assert.ok(x.trace.includes(fault));

      assert.equal(
        e.expectedRevision,
        sha(before())
      );

      assert.equal(
        e.nextRevision,
        sha(after())
      );

      assert.equal(
        x.store.needsReconciliation(),
        true
      );

      assert.equal(x.fds.size, 0);

      /*
       * Confirm that the next mutation
       * is rejected before any I/O.
       */

      const n = x.trace.length;

      expectError(

        () => x.store.removeRoom(
          "b",
          e.nextRevision
        ),

        "LIVE_STATE_RECONCILIATION_REQUIRED"

      );

      assert.equal(x.trace.length, n);

      /*
       * Read-only observation.
       * This does not confirm durability.
       */

      const observed =
        x.store.loadLiveState().revision;

      assert.equal(

        observed,

        visible === "OLD" ?

          e.expectedRevision :

          e.nextRevision

      );

      assert.deepEqual(

        f.bytes(),

        visible === "OLD" ?

          before() : after()

      );

      assert.equal(

        f.orphans().length,

        visible === "OLD" ? 1 : 0

      );

      if (visible === "OLD") {

        assert.deepEqual(

          fs.readFileSync(
            path.join(
              f.dir,
              f.orphans()[0]
            )
          ),

          after()

        );

      }

      console.log(

        "[OBSERVED REVISION]",

        name,

        visible,

        "NOT_DURABILITY_PROOF"

      );

    });

  }

  /* 18 - Observe nonpersistent fence */

  check("FRESH_INSTANCE_FENCE_LOSS_OBSERVED", f => {

    f.seed();

    const x = f.open("sync-dir");

    expectError(

      () => x.store.removeRoom(
        "a",
        sha(before())
      ),

      "LIVE_STATE_OUTCOME_UNKNOWN"

    );

    assert.equal(
      x.store.needsReconciliation(),
      true
    );

    const fresh = f.open();

    assert.equal(
      fresh.store.needsReconciliation(),
      false
    );

    assert.equal(

      fresh.store.loadLiveState().revision,

      sha(after())

    );

    /*
     * Observe the gap only.
     * Never retry a mutation.
     */

    noMutation(fresh);

  });

  /* 19 - Observe duplicate JSON key gap */

  check("DUPLICATE_JSON_KEYS_ACCEPTED_OBSERVED", f => {

    const b = Buffer.from(
      '{"a":{"x":1},"a":{"x":2},"b":{}}'
    );

    f.seed(b);

    const x = f.open();

    assert.deepEqual(

      x.store.loadLiveState().state,

      {
        a: { x: 2 },
        b: {}
      }

    );

    noMutation(x);

    assert.deepEqual(f.bytes(), b);

  });

}

/* ==========================================
   MAIN CONTROLLER
========================================== */

function main() {

  gate();

  phase = "SOURCE_PINS";

  prepare();

  phase = "TEMP_STORAGE";

  temp = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-live-state-5b2b-"

    )

  );

  fs.chmodSync(temp, 0o700);

  suite();

  assert.equal(checks.length, 19);

  phase = "CLEANUP";

  /*
   * Remove only synthetic test fixtures
   * created by this successful test run.
   */

  fs.rmSync(temp, {
    recursive: true
  });

  temp = null;

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ATOMIC_PERSISTENCE_FAULT_BASELINE",

    newIntegrationChecks: checks.length,

    actualCandidateExecuted: true,

    realFilesystemIO: true,

    injectedFaults: true,

    preRenameStatePreserved: true,

    sameInstanceUnknownFenceVerified: true,

    revisionObservationOnly: true,

    durableUnknownFence: false,

    duplicateKeysRejected: false,

    actualProcessRestart: false,

    powerLossVerified: false,

    closeRoomIntegrationCompleted: false,

    temporaryStorageRemoved: true,

    databaseConnections: 0,

    businessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

}

try {

  main();

} catch (e) {

  console.error(
    "[5B.2B FAIL]",
    phase,
    e.message
  );

  if (temp) {

    console.error(
      "[SYNTHETIC EVIDENCE RETAINED]",
      temp
    );

  }

  process.exitCode = 1;

}
