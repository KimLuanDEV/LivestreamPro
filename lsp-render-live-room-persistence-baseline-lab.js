
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.1

   ACTUAL LEGACY LIVE STATE BASELINE

   PINNED ACTUAL STORAGE SOURCE
   ISOLATED TEMPORARY FILESYSTEM
   NO DATABASE CONNECTION
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.1";

const ROOT = "/opt/render/project/src";

/* ==========================================
   STRICT ENVIRONMENT
========================================== */

const ENV = Object.freeze({

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE:
    "worker",

  RENDER_GIT_BRANCH:
    "lsp-application-lab-v22",

  LSP_APPLICATION_LAB:
    "V22_RENDER_ISOLATED",

  LSP_WALLET_AUTHORITY:
    "JSON",

  LSP_RUNTIME_WRITER_ENABLED:
    "false",

  LSP_PG_REQUIRED_MANIFEST:
    "10"

});

/* ==========================================
   LOCKED SOURCE REGISTRY
========================================== */

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-live-room-persistence-audit.js":
    "14d45935661e70b1541a0c64da628c307ac13b55d22d98f688366475c652feaa",

  storage:
    "e51ef631c1e38497c43d7ae710b218b56150a27e056eafd27fb8fec07e4bfb12",

  candidate:
    "d3f37e832d1326f24f414a120eee43ac6cf694f12173dfbe112bda9257a0c31b",

  restore:
    "965989b8bbfb6646fd3bebae470f6bad2216839be78f9bddf0563751f8f002fa"

});

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const checks = [];

let phase = "GATE";
let temp;
let compileStorage;
let restore;

/* ==========================================
   ISOLATION GATE
========================================== */

function gate() {

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  for (const [key, val] of Object.entries(ENV)) {

    assert.equal(
      process.env[key],
      val,
      "UNSAFE_ENV:" + key
    );

  }

  for (const key of Object.keys(process.env)) {

    assert.ok(

      Object.hasOwn(ENV, key) ||

      ["PATH", "HOME"].includes(key),

      "ENV_NOT_ALLOWED:" + key

    );

  }

}

/* ==========================================
   RAW SOURCE FINGERPRINT
========================================== */

function pinned(name) {

  const bytes = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(

    sha(bytes),

    PIN[name],

    "SOURCE_PIN_CHANGED:" + name

  );

  return bytes.toString("utf8");

}

/* ==========================================
   ACTUAL SOURCE PREPARATION

   Storage candidate inherited from 5A.

   Restore source discovered separately
   and locked before execution.
========================================== */

function prepare() {

  const s = pinned("server.js");

  pinned(
    "lsp-render-live-room-persistence-audit.js"
  );

  const lines = s.split("\n");

  const slice = (a, b) =>
    lines.slice(a - 1, b).join("\n") + "\n";

  const storage = slice(1917, 1932);

  const candidate =

    storage +

    "\nreturn { loadLiveState, saveLiveState };\n";

  const restoreSource =
    slice(31939, 31961);

  assert.equal(
    sha(storage),
    PIN.storage
  );

  assert.equal(
    sha(candidate),
    PIN.candidate
  );

  assert.equal(
    sha(restoreSource),
    PIN.restore
  );

  console.log(

    "[STORAGE CANDIDATE SHA256]",

    sha(candidate)

  );

  console.log(

    "[RESTORE SOURCE SHA256]",

    sha(restoreSource)

  );

  compileStorage = vm.compileFunction(

    candidate,

    [
      "fs",
      "LIVE_STATE_FILE",
      "console"
    ]

  );

  restore = vm.compileFunction(

    restoreSource,

    [
      "loadLiveState",
      "rooms",
      "console"
    ]

  );

}

/* ==========================================
   PRIVATE FILESYSTEM FIXTURE

   Every check gets its own directory.
   No production filesystem paths.

   Restricted filesystem capabilities.
========================================== */

function fixture(name) {

  const dir = fs.mkdtempSync(

    path.join(temp, name + "-")

  );

  const file = path.join(
    dir,
    "live_state.json"
  );

  const logs = [];

  const logger = Object.freeze({

    log() {},

    error(label, err) {

      logs.push({

        label,

        code: err?.code

      });

    }

  });

  function open(fault = "none") {

    assert.ok(

      ["none", "read", "partial"]
        .includes(fault)

    );

    function bound(p) {

      assert.equal(
        p,
        file,
        "STORAGE_PATH_ESCAPE"
      );

    }

    const capability = Object.freeze({

      existsSync(p) {

        bound(p);

        return fs.existsSync(p);

      },

      readFileSync(p, encoding) {

        bound(p);

        assert.equal(
          encoding,
          "utf8"
        );

        if (fault === "read") {

          throw Object.assign(

            new Error("LAB_READ_FAULT"),

            { code: "EIO" }

          );

        }

        return fs.readFileSync(
          p,
          encoding
        );

      },

      writeFileSync(p, text) {

        bound(p);

        assert.equal(
          typeof text,
          "string"
        );

        if (fault === "partial") {

          /*
           * Real partial filesystem write,
           * followed by injected I/O failure.
           */

          fs.writeFileSync(
            p,
            text.slice(0, 1)
          );

          throw Object.assign(

            new Error("LAB_PARTIAL_WRITE"),

            { code: "EIO" }

          );

        }

        return fs.writeFileSync(
          p,
          text
        );

      }

    });

    return compileStorage(

      capability,

      file,

      logger

    );

  }

  return {
    file,
    logs,
    logger,
    open
  };

}

/* ==========================================
   CHECK REGISTRY
========================================== */

function check(name, fn) {

  phase = name;

  assert.ok(
    !checks.includes(name)
  );

  fn(fixture(name));

  checks.push(name);

  console.log(

    "[5B.1 STORAGE]",

    name,

    "PASS"

  );

}

/* ==========================================
   SYNTHETIC LIVE STATE
========================================== */

const initial = () => ({

  "lab-room-a": {

    ownerUid: "lab-host-a",

    liveStartTs: 1700000000000

  },

  "lab-room-b": {

    ownerUid: "lab-host-b",

    liveStartTs: 1700000000001

  }

});

/* ==========================================
   ACTUAL STORAGE TEST SUITE
========================================== */

function suite() {

  /* 01 — Missing storage */

  check("MISSING_FILE_EMPTY", f => {

    assert.deepEqual(
      f.open().loadLiveState(),
      {}
    );

    assert.equal(
      fs.existsSync(f.file),
      false
    );

  });

  /* 02 — Actual filesystem round trip */

  check("REAL_FILESYSTEM_ROUND_TRIP", f => {

    const storage = f.open();

    const state = initial();

    storage.saveLiveState(state);

    assert.equal(

      fs.readFileSync(f.file, "utf8"),

      JSON.stringify(state, null, 2)

    );

    assert.deepEqual(
      storage.loadLiveState(),
      state
    );

    assert.equal(
      f.logs.length,
      0
    );

  });

  /* 03 — Fresh storage instance */

  check("FRESH_STORAGE_INSTANCE_READ", f => {

    const state = initial();

    f.open().saveLiveState(state);

    assert.deepEqual(

      f.open().loadLiveState(),

      state

    );

  });

  /* 04 — Remove only the selected room */

  check("REMOVE_ONE_ROOM_PRESERVE_OTHER", f => {

    const storage = f.open();

    storage.saveLiveState(initial());

    const state =
      storage.loadLiveState();

    delete state["lab-room-a"];

    storage.saveLiveState(state);

    assert.deepEqual(

      f.open().loadLiveState(),

      {
        "lab-room-b":
          initial()["lab-room-b"]
      }

    );

  });

  /* 05 — Actual startup restore source */

  check("ACTUAL_RESTORE_INACTIVE_PLACEHOLDERS", f => {

    const state = initial();

    f.open().saveLiveState(state);

    const rooms = new Map();

    restore(

      f.open().loadLiveState,

      rooms,

      f.logger

    );

    assert.deepEqual(

      [...rooms.keys()],

      Object.keys(state)

    );

    for (const room of rooms.values()) {

      assert.equal(
        room.broadcasterId,
        null
      );

      assert.equal(
        room.hostProfile,
        null
      );

      assert.equal(
        room.liveStartTs,
        null
      );

      assert.equal(
        room.streamReady,
        false
      );

      assert.equal(
        room.pendingRelease,
        false
      );

      assert.equal(
        room.releaseTimer,
        null
      );

      assert.equal(
        room.viewers.size,
        0
      );

      assert.equal(
        room.viewerProfiles.size,
        0
      );

    }

    assert.deepEqual(

      f.open().loadLiveState(),

      state

    );

  });

  /* 06 — Malformed JSON fallback */

  check("MALFORMED_JSON_FALLBACK_OBSERVED", f => {

    fs.writeFileSync(
      f.file,
      '{"broken":'
    );

    assert.deepEqual(
      f.open().loadLiveState(),
      {}
    );

    assert.equal(

      fs.readFileSync(f.file, "utf8"),

      '{"broken":'

    );

  });

  /* 07 — Invalid storage root accepted */

  check("INVALID_ROOT_ACCEPTED_OBSERVED", f => {

    for (const value of [

      null,

      [],

      42,

      "invalid"

    ]) {

      fs.writeFileSync(

        f.file,

        JSON.stringify(value)

      );

      assert.deepEqual(

        f.open().loadLiveState(),

        value

      );

    }

  });

  /* 08 — Actual filesystem read failure */

  check("REAL_READ_ERROR_FALLBACK_OBSERVED", f => {

    fs.mkdirSync(f.file);

    assert.throws(

      () => fs.readFileSync(
        f.file,
        "utf8"
      ),

      { code: "EISDIR" }

    );

    assert.deepEqual(

      f.open().loadLiveState(),

      {}

    );

    assert.equal(

      fs.statSync(f.file).isDirectory(),

      true

    );

  });

  /* 09 — Transient read failure */

  check("INJECTED_READ_EIO_FALLBACK_OBSERVED", f => {

    const state = initial();

    f.open().saveLiveState(state);

    assert.deepEqual(

      f.open("read").loadLiveState(),

      {}

    );

    assert.deepEqual(

      f.open().loadLiveState(),

      state

    );

  });

  /* 10 — Actual filesystem write failure */

  check("REAL_WRITE_ERROR_SWALLOWED_OBSERVED", f => {

    fs.mkdirSync(f.file);

    assert.equal(

      f.open().saveLiveState(initial()),

      undefined

    );

    assert.deepEqual(

      f.logs,

      [{

        label: "Save live state failed:",

        code: "EISDIR"

      }]

    );

    assert.equal(

      fs.statSync(f.file).isDirectory(),

      true

    );

  });

  /* 11 — Partial write destroys old state */

  check("PARTIAL_WRITE_LOSS_OBSERVED", f => {

    f.open().saveLiveState(initial());

    assert.equal(

      f.open("partial").saveLiveState({}),

      undefined

    );

    assert.equal(

      fs.readFileSync(f.file, "utf8"),

      "{"

    );

    assert.deepEqual(

      f.open().loadLiveState(),

      {}

    );

    assert.deepEqual(

      f.logs,

      [{

        label: "Save live state failed:",

        code: "EIO"

      }]

    );

  });

  /* 12 — Read fallback followed by overwrite */

  check("READ_FALLBACK_OVERWRITE_LOSS_OBSERVED", f => {

    f.open().saveLiveState(initial());

    const storage = f.open("read");

    const state =
      storage.loadLiveState();

    delete state["lab-room-a"];

    storage.saveLiveState(state);

    assert.deepEqual(

      f.open().loadLiveState(),

      {}

    );

    assert.equal(

      fs.readFileSync(f.file, "utf8"),

      "{}"

    );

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

      "lsp-live-state-5b1-"

    )

  );

  fs.chmodSync(temp, 0o700);

  suite();

  assert.equal(
    checks.length,
    12
  );

  phase = "CLEANUP";

  /*
   * Delete only the private synthetic
   * directory created by this controller.
   *
   * No existing recovery evidence touched.
   */

  fs.rmSync(temp, {
    recursive: true
  });

  temp = null;

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_LEGACY_LIVE_STATE_BASELINE",

    newIntegrationChecks:
      checks.length,

    actualStorageSource: true,

    actualRestoreSource: true,

    realFilesystemIO: true,

    freshStorageInstance: true,

    actualProcessRestart: false,

    partialWriteFaultInjected: true,

    knownGapsOpen: true,

    atomicPersistenceFixed: false,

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

} catch (error) {

  console.error(

    "[5B.1 FAIL]",

    phase,

    error.message

  );

  if (temp) {

    console.error(

      "[SYNTHETIC EVIDENCE RETAINED]",

      temp

    );

  }

  process.exitCode = 1;

}
