"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.4A

   ACTUAL PROCESS SIGKILL
   DURABLE CLOSE OBLIGATION DISCOVERY

   PINNED JOURNAL V3 BINDING
   FRESH PROCESS RECOVERY

   NO DATABASE CONNECTION
   NO PRODUCTION MUTATION
   NO AUTOMATIC REPLAY
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const {
  spawnSync
} = require("node:child_process");

const ROOT = "/opt/render/project/src";

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.4A";

const BINDING =
  "lsp-render-live-room-close-intent-binding-lab.js";

const PIN = Object.freeze({

  binding:
    "ce1d233516e6ab5d34ade23426ee3f1495fcbe59e04fd981812364886cde56b1",

  overlay:
    "0925e6d3ed4578a517510dc47a4d9707fd54e8078db893317982b5b915a83cbf"

});

const ENV = Object.freeze({

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE:
    "worker",

  RENDER_GIT_BRANCH:
    "lsp-application-lab-v22",

  LSP_APPLICATION_LAB:
    "V22_RENDER_ISOLATED",

  LSP_WALLET_AUTHORITY: "JSON",

  LSP_RUNTIME_WRITER_ENABLED: "false",

  LSP_PG_REQUIRED_MANIFEST: "10"

});

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const encode = x =>
  Buffer.from(JSON.stringify(x, null, 2));

const UUID =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

const REV = /^[a-f0-9]{64}$/;

const ROOM = "process-crash-room";

const CLOSE = Object.freeze({

  ownerUid: "process-crash-host",

  liveStartTs: 1700000000000,

  closeTime: 1700000001000

});

const OLD = encode({

  [ROOM]: {

    ownerUid: CLOSE.ownerUid,

    liveStartTs: CLOSE.liveStartTs

  },

  sentinel: {
    preserve: true
  }

});

const NEXT = encode({

  sentinel: {
    preserve: true
  }

});

const OLD_REV = sha(OLD);
const NEXT_REV = sha(NEXT);

const POINTS = Object.freeze([

  "BEFORE_STATE_RENAME",

  "AFTER_STATE_FSYNC",

  "ARCHIVE_DURABLE_PENDING_PRESENT",

  "ARCHIVE_FINALIZED"

]);

let evidenceDir = null;

/* ==========================================
   01 - STRICT OFFLINE ISOLATION
========================================== */

function gate() {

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
   02 - PINNED BINDING LOADER

   Never invoke inherited main().
========================================== */

function loadBinding() {

  const filename =
    path.join(ROOT, BINDING);

  const raw =
    fs.readFileSync(filename);

  assert.equal(
    sha(raw),
    PIN.binding
  );

  const source =
    raw.toString("utf8") + `

module.exports.build = build;

`;

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(ROOT);

  m._compile(source, filename);

  const binding = m.exports.build();

  assert.equal(
    binding.overlaySha,
    PIN.overlay
  );

  assert.equal(
    typeof binding.createStore,
    "function"
  );

  assert.equal(
    typeof binding.createController,
    "function"
  );

  return binding;

}

/* ==========================================
   03 - PRIVATE DIRECTORY VALIDATION
========================================== */

function privateDir(dir) {

  assert.equal(
    path.isAbsolute(dir),
    true
  );

  assert.equal(
    fs.realpathSync(dir),
    dir
  );

  const st = fs.lstatSync(dir);

  assert.ok(st.isDirectory());

  assert.equal(
    st.uid,
    process.getuid()
  );

  assert.equal(
    st.mode & 0o077,
    0
  );

}

function fixtureGuard(dir) {

  const tmp =
    fs.realpathSync(os.tmpdir());

  const parent =
    path.dirname(dir);

  assert.equal(
    path.dirname(parent),
    tmp
  );

  assert.match(

    path.basename(parent),

    /^lsp-close-process-crash-[a-zA-Z0-9]+$/

  );

  assert.match(

    path.basename(dir),

    /^case-[1-4]$/

  );

  privateDir(parent);
  privateDir(dir);

}

function syncDir(dir) {

  const fd = fs.openSync(

    dir,

    fs.constants.O_RDONLY |
    fs.constants.O_DIRECTORY |
    fs.constants.O_NOFOLLOW

  );

  try {

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}

function makeFixture(dir) {

  fs.mkdirSync(dir, {
    mode: 0o700
  });

  fixtureGuard(dir);

  const file =
    path.join(dir, "live_state.json");

  const fd =
    fs.openSync(file, "wx", 0o600);

  try {

    fs.writeFileSync(fd, OLD);

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  syncDir(dir);

  syncDir(path.dirname(dir));

}

/* ==========================================
   04 - REAL PROCESS CRASH

   Kill this child process only.
========================================== */

function crashChild(dir, point) {

  fixtureGuard(dir);

  assert.ok(
    POINTS.includes(point)
  );

  const binding = loadBinding();

  const file =
    path.join(dir, "live_state.json");

  const pending =
    path.join(dir, ".live-state-pending.json");

  let renamed = false;
  let stateSynced = false;
  let linked = false;
  let archiveSynced = false;
  let unlinked = false;

  function killAt(name) {

    if (name !== point) return;

    fs.writeSync(

      1,

      "[CRASH_POINT] " + name + "\n"

    );

    process.kill(
      process.pid,
      "SIGKILL"
    );

    /*
     * Never continue storage mutation if
     * the signal has not yet terminated us.
     */

    Atomics.wait(

      new Int32Array(
        new SharedArrayBuffer(4)
      ),

      0,
      0,
      10000

    );

    assert.fail("SIGKILL_DID_NOT_TERMINATE");

  }

  const cap = {

    ...fs,

    renameSync(a, b) {

      assert.equal(b, file);

      const j = JSON.parse(

        fs.readFileSync(pending, "utf8")

      );

      assert.equal(j.version, 2);

      assert.deepEqual(j.close, CLOSE);

      assert.equal(j.oldRevision, OLD_REV);

      assert.equal(j.nextRevision, NEXT_REV);

      killAt("BEFORE_STATE_RENAME");

      fs.renameSync(a, b);

      renamed = true;

    },

    fsyncSync(fd) {

      fs.fsyncSync(fd);

      if (!fs.fstatSync(fd).isDirectory()) {
        return;
      }

      if (renamed) {

        stateSynced = true;

      }

      if (linked) {

        archiveSynced = true;

      }

      if (unlinked) {

        killAt("ARCHIVE_FINALIZED");

      }

    },

    linkSync(a, b) {

      assert.equal(a, pending);

      assert.equal(stateSynced, true);

      killAt("AFTER_STATE_FSYNC");

      fs.linkSync(a, b);

      linked = true;

    },

    unlinkSync(p) {

      assert.equal(p, pending);

      assert.equal(archiveSynced, true);

      killAt(
        "ARCHIVE_DURABLE_PENDING_PRESENT"
      );

      fs.unlinkSync(p);

      unlinked = true;

    }

  };

  const store = binding.createStore({

    fs: cap,

    path,
    crypto,
    dir

  });

  store.removeRoom(

    ROOM,

    OLD_REV,

    CLOSE

  );

  assert.fail("EXPECTED_PROCESS_CRASH");

}

/* ==========================================
   05 - FRESH PROCESS DISCOVERY

   No operation ID supplied by caller.
   No SQL writer.
   No room release.
========================================== */

function archiveFiles(dir) {

  return fs.readdirSync(dir)

    .sort()

    .map(name => {

      const match = name.match(

        /^\.live-state-intent-([a-f0-9-]{36})-(OLD|NEW)\.json$/

      );

      if (!match) return null;

      assert.match(
        match[1],
        UUID
      );

      return {

        name,

        operationId: match[1],

        outcome: match[2]

      };

    })

    .filter(Boolean);

}

function openStore(dir, binding) {

  fixtureGuard(dir);

  return binding.createStore({

    fs,
    path,
    crypto,
    dir

  });

}

function discover(dir) {

  const binding = loadBinding();

  const store =
    openStore(dir, binding);

  const archives =
    archiveFiles(dir);

  const pending =
    store.inspectPending();

  /*
   * Pending journal always takes precedence
   * over archived completion evidence.
   */

  if (pending.status !== "NO_PENDING") {

    assert.ok(

      ["OLD", "NEW"].includes(
        pending.status
      ),

      "PENDING_OUTCOME_CONFLICT"

    );

    assert.equal(
      pending.intent.version,
      2
    );

    assert.match(
      pending.intent.id,
      UUID
    );

    return {

      pid: process.pid,

      status:
        "PENDING_" + pending.status,

      operationId:
        pending.intent.id,

      observedRevision:
        pending.observedRevision,

      journal: pending.intent,

      archives,

      roomFenced: true,

      notificationSubmissionAllowed: false,

      roomReleaseAllowed: false

    };

  }

  /*
   * This checkpoint intentionally accepts
   * one archived operation only.
   *
   * Multi-operation revision chains require
   * a separate admission/recovery policy.
   */

  assert.equal(

    archives.length,

    1,

    "ARCHIVE_DISCOVERY_REQUIRES_RECONCILIATION"

  );

  const archive = archives[0];

  const state =
    store.loadLiveState();

  const proof = store.confirmArchived(

    archive.operationId,

    state.revision

  );

  assert.equal(

    proof.status,

    "RECONCILED_ARCHIVED_" +
      archive.outcome

  );

  if (archive.outcome === "OLD") {

    return {

      pid: process.pid,

      status: "ARCHIVED_OLD",

      operationId: archive.operationId,

      observedRevision: state.revision,

      roomFenced: true,

      notificationSubmissionAllowed: false,

      roomReleaseAllowed: false

    };

  }

  const durable = store.readCloseIntent(

    archive.operationId,

    state.revision

  );

  const controller =
    binding.createController({

      isCurrent: () => false,

      getAccount: () => null,

      append: () =>
        assert.fail("SQL_APPEND_FORBIDDEN"),

      emit: () =>
        assert.fail("EVENT_EMIT_FORBIDDEN")

    });

  const intent =
    controller.prepare(durable);

  return {

    pid: process.pid,

    status: "ARCHIVED_NEW",

    operationId: archive.operationId,

    observedRevision: state.revision,

    durable,

    intent,

    roomFenced: true,

    notificationSubmissionAllowed: false,

    roomReleaseAllowed: false

  };

}

/* ==========================================
   06 - EXPLICIT JOURNAL RECONCILIATION

   This is storage reconciliation only.
   Never retry room removal.
========================================== */

function reconcile(dir, operationId, revision) {

  assert.match(operationId, UUID);
  assert.match(revision, REV);

  const binding = loadBinding();

  const store =
    openStore(dir, binding);

  const pending =
    store.inspectPending();

  assert.ok(

    ["OLD", "NEW"].includes(
      pending.status
    )

  );

  assert.equal(
    pending.intent.version,
    2
  );

  assert.equal(
    pending.intent.id,
    operationId
  );

  assert.equal(

    pending.observedRevision,

    revision

  );

  const result =
    store.reconcilePending(

      operationId,

      revision

    );

  assert.equal(

    result.status,

    "RECONCILED_" + pending.status

  );

  return {

    pid: process.pid,

    ...result,

    operationId,

    roomReleaseAllowed: false

  };

}

/* ==========================================
   07 - CHILD PROCESS TRANSPORT
========================================== */

function childEnv() {

  return {

    PATH: process.env.PATH,

    HOME: process.env.HOME,

    ...ENV

  };

}

function invoke(args) {

  const child = spawnSync(

    process.execPath,

    [__filename, ...args],

    {

      cwd: ROOT,

      env: childEnv(),

      encoding: "utf8",

      timeout: 30000,

      maxBuffer: 1024 * 1024

    }

  );

  assert.equal(

    child.error,

    undefined

  );

  return child;

}

function readChild(args) {

  const child = invoke(args);

  assert.equal(

    child.status,

    0,

    child.stderr || "CHILD_FAILED"

  );

  assert.equal(child.signal, null);

  const result = JSON.parse(

    child.stdout.trim()

  );

  assert.notEqual(

    result.pid,

    process.pid

  );

  return result;

}

/* ==========================================
   08 - NEW CRASH INTEGRATION SUITE
========================================== */

function main() {

  gate();

  assert.deepEqual(

    process.argv.slice(2),

    ["--check"]

  );

  const binding = loadBinding();

  console.log("[ISOLATION GATE] PASS");

  console.log(

    "[DURABLE BINDING PIN]",

    binding.overlaySha

  );

  evidenceDir = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-close-process-crash-"

    )

  );

  privateDir(evidenceDir);

  const checks = [];

  const evidence = [];

  let killed = 0;

  for (const [index, point] of
    POINTS.entries()) {

    const dir = path.join(

      evidenceDir,

      "case-" + (index + 1)

    );

    makeFixture(dir);

    /* Actual child termination. */

    const crash = invoke([

      "--crash-child",

      dir,

      point

    ]);

    assert.equal(

      crash.status,

      null,

      crash.stderr || "CRASH_NOT_OBSERVED"

    );

    assert.equal(

      crash.signal,

      "SIGKILL"

    );

    assert.ok(

      crash.stdout.includes(
        "[CRASH_POINT] " + point
      )

    );

    killed++;

    const file =
      path.join(dir, "live_state.json");

    const expectedRevision =

      index === 0
        ? OLD_REV
        : NEXT_REV;

    assert.equal(

      sha(fs.readFileSync(file)),

      expectedRevision

    );

    /*
     * Fresh process discovers operation ID
     * from disk, not from crash child RAM.
     */

    const found = readChild([

      "--discover-child",

      dir

    ]);

    assert.match(

      found.operationId,

      UUID

    );

    assert.equal(

      found.observedRevision,

      expectedRevision

    );

    assert.equal(found.roomFenced, true);

    assert.equal(

      found.notificationSubmissionAllowed,

      false

    );

    assert.equal(

      found.roomReleaseAllowed,

      false

    );

    const expectedStatus = [

      "PENDING_OLD",

      "PENDING_NEW",

      "PENDING_NEW",

      "ARCHIVED_NEW"

    ][index];

    assert.equal(

      found.status,

      expectedStatus

    );

    if (index < 3) {

      assert.deepEqual(

        found.journal.close,

        CLOSE

      );

      assert.equal(

        found.journal.roomId,

        ROOM

      );

      const pending =
        path.join(
          dir,
          ".live-state-pending.json"
        );

      const raw =
        fs.readFileSync(pending);

      assert.equal(

        found.archives.length,

        index === 2 ? 1 : 0

      );

      if (index === 2) {

        assert.deepEqual(

          fs.readFileSync(

            path.join(
              dir,
              found.archives[0].name
            )

          ),

          raw

        );

      }

      const recovered = readChild([

        "--reconcile-child",

        dir,

        found.operationId,

        found.observedRevision

      ]);

      assert.equal(

        recovered.status,

        index === 0
          ? "RECONCILED_OLD"
          : "RECONCILED_NEW"

      );

      assert.equal(

        recovered.roomReleaseAllowed,

        false

      );

      assert.equal(

        fs.existsSync(pending),

        false

      );

      const outcome =
        index === 0 ? "OLD" : "NEW";

      const archive = path.join(

        dir,

        ".live-state-intent-" +
          found.operationId +
          "-" + outcome + ".json"

      );

      assert.deepEqual(

        fs.readFileSync(archive),

        raw

      );

    }

    /*
     * Reopen again after reconciliation.
     */

    const resumed = readChild([

      "--discover-child",

      dir

    ]);

    assert.equal(

      resumed.operationId,

      found.operationId

    );

    assert.equal(

      resumed.status,

      index === 0
        ? "ARCHIVED_OLD"
        : "ARCHIVED_NEW"

    );

    assert.equal(

      resumed.roomReleaseAllowed,

      false

    );

    if (index === 0) {

      assert.equal(

        resumed.intent,

        undefined

      );

    } else {

      assert.deepEqual(

        resumed.durable,

        {

          roomId: ROOM,

          ...CLOSE,

          operationId:
            found.operationId,

          oldRevision: OLD_REV,

          revision: NEXT_REV

        }

      );

      /*
       * Another independent fresh process
       * must reconstruct identical IDs
       * and identical notification payload.
       */

      const again = readChild([

        "--discover-child",

        dir

      ]);

      assert.deepEqual(

        again.intent,

        resumed.intent

      );

      assert.equal(

        again.roomReleaseAllowed,

        false

      );

    }

    /*
     * Recovery must not rewrite room state.
     */

    assert.equal(

      sha(fs.readFileSync(file)),

      expectedRevision

    );

    evidence.push({

      crashPoint: point,

      operationId:
        resumed.operationId,

      outcome: resumed.status,

      roomReleaseAllowed: false,

      requestId:
        resumed.intent?.requestId || null

    });

    checks.push(point);

    console.log(

      "[5C.3B.4A]",

      point,

      "PASS"

    );

  }

  assert.equal(checks.length, 4);
  assert.equal(killed, 4);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_PROCESS_CRASH_OBLIGATION_DISCOVERY",

    passed: checks.length,

    newIntegrationChecks:
      checks.length,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain: false,

    actualKilledChildProcesses: killed,

    actualSigkillVerified: true,

    freshProcessDiscoveryVerified: true,

    operationIdRecoveredFromDisk: true,

    stableNotificationIdentityVerified: true,

    oldOutcomeNotificationBlocked: true,

    archivedPendingRecoveryVerified: true,

    roomReleaseAllowedWithoutReceipt: false,

    automaticReplay: false,

    databaseConnections: 0,

    actualNewBusinessCommits: 0,

    actualReceiptPrepareCommits: 0,

    actualSocketBridgeRestartVerified: false,

    actualSqlRestartReconciliationVerified: false,

    durableCompletionMarkerVerified: false,

    productionCutover: false,

    evidence

  }, null, 2));

}

/* ==========================================
   09 - ENTRYPOINT
========================================== */

try {

  gate();

  const [
    mode,
    dir,
    a,
    b
  ] = process.argv.slice(2);

  if (mode === "--crash-child") {

    assert.equal(process.argv.length, 5);

    crashChild(dir, a);

  } else if (mode === "--discover-child") {

    assert.equal(process.argv.length, 4);

    console.log(

      JSON.stringify(discover(dir))

    );

  } else if (mode === "--reconcile-child") {

    assert.equal(process.argv.length, 6);

    console.log(

      JSON.stringify(

        reconcile(dir, a, b)

      )

    );

  } else {

    main();

  }

} catch (error) {

  console.error(

    "[5C.3B.4A FAIL]",

    error.code || error.name,

    error.message

  );

  process.exitCode = 1;

} finally {

  if (evidenceDir) {

    console.log(

      "[PROCESS CRASH EVIDENCE RETAINED]",

      evidenceDir

    );

  }

}
