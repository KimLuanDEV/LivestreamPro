"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { spawnSync } = require("node:child_process");

const VERSION = "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2C.2";
const ROOT = "/opt/render/project/src";
const CANDIDATE = "lsp-live-state-journal-candidate.js";

const PIN = Object.freeze({
  "server.js": "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",
  "lsp-render-live-room-persistence-audit.js": "14d45935661e70b1541a0c64da628c307ac13b55d22d98f688366475c652feaa",
  "lsp-render-live-room-persistence-baseline-lab.js": "d820a53611fe8e378765acc478a0f7bf61765550f0e3336feb10aaa34d9a72c8",
  "lsp-live-state-atomic-candidate.js": "94c38829d4e398bb015ed3756126b3db973d8115cee5da550f5b617119f51908",
  "lsp-render-live-room-persistence-atomic-lab.js": "bddbb1c20849df3f41a976b716526862de6fe3daefd287ed2500df86cb365b0e",
  "lsp-render-live-room-persistence-atomic-fault-lab.js": "26e68224afb99dfa156c25025ad24b50b2cc09c233b54a635659ea249e099269",
  "lsp-render-live-room-persistence-journal-lab.js": "ab967191a23a8136732e915ea38cfc2e38c37629b410b88d04c3ef3797dfeab0",
  [CANDIDATE]: "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea"
});

const ENV = Object.freeze({
  RENDER_SERVICE_NAME: "lsp-application-lab-v22",
  RENDER_SERVICE_TYPE: "worker",
  RENDER_GIT_BRANCH: "lsp-application-lab-v22",
  LSP_APPLICATION_LAB: "V22_RENDER_ISOLATED",
  LSP_WALLET_AUTHORITY: "JSON",
  LSP_RUNTIME_WRITER_ENABLED: "false",
  LSP_PG_REQUIRED_MANIFEST: "10"
});

const sha = b =>
  crypto.createHash("sha256").update(b).digest("hex");

const encode = x =>
  Buffer.from(JSON.stringify(x, null, 2));

const old = encode({
  a: { ownerUid: "lab-a" },
  b: { ownerUid: "lab-b", extra: [1, 2] }
});

const next = encode({
  b: { ownerUid: "lab-b", extra: [1, 2] }
});

const oldRev = sha(old);
const nextRev = sha(next);

const PENDING = ".live-state-pending.json";
const tmpRoot = () => fs.realpathSync(os.tmpdir());

let temp;
let phase = "GATE";
let checks = [];
let children = 0;
let killed = 0;

/* ==========================================
   STRICT ENVIRONMENT
========================================== */

function gate() {
  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  for (const [k, v] of Object.entries(ENV)) {
    assert.equal(process.env[k], v, "UNSAFE_ENV:" + k);
  }

  for (const k of Object.keys(process.env)) {
    assert.ok(
      Object.hasOwn(ENV, k) ||
      ["PATH", "HOME"].includes(k),
      "ENV_NOT_ALLOWED:" + k
    );
  }
}

function pinned(name) {
  const b = fs.readFileSync(path.join(ROOT, name));

  assert.equal(
    sha(b),
    PIN[name],
    "SOURCE_PIN_CHANGED:" + name
  );

  return b;
}

function privateDir(dir) {
  assert.equal(fs.realpathSync(dir), dir);

  const st = fs.lstatSync(dir);

  assert.ok(
    st.isDirectory() &&
    (st.mode & 0o077) === 0 &&
    st.uid === process.getuid()
  );
}

function eio() {
  return Object.assign(
    new Error("LAB_EIO"),
    { code: "EIO" }
  );
}

/* ==========================================
   INDEPENDENT CHILD PROCESS

   Pinned candidate only.
   Synthetic filesystem only.
========================================== */

function child() {

  assert.equal(process.argv.length, 4);

  const dir = process.argv[3];
  const root = path.dirname(dir);

  assert.equal(
    path.dirname(root),
    tmpRoot()
  );

  assert.match(
    path.basename(root),
    /^lsp-journal-5b2c2-[A-Za-z0-9]+$/
  );

  assert.match(
    path.basename(dir),
    /^case-[0-9]+$/
  );

  privateDir(root);
  privateDir(dir);

  const input = JSON.parse(
    fs.readFileSync(0, "utf8")
  );

  const {
    action,
    fault = "none",
    operationId,
    revision
  } = input;

  assert.ok(
    ["remove", "probe", "reconcile", "load"]
      .includes(action)
  );

  assert.ok([
    "none",
    "partial-intent",
    "intent-durable",
    "before-state-rename",
    "after-state-rename",
    "state-durable",
    "before-archive",
    "after-archive",
    "archive-sync-error"
  ].includes(fault));

  const file = path.join(
    dir, "live_state.json"
  );

  const pending = path.join(
    dir, PENDING
  );

  const trace = [];
  const fds = new Map();

  let dirSyncs = 0;
  let archiveMoved = false;

  function kind(p) {

    if (p === dir) return "dir";
    if (p === file) return "state";
    if (p === pending) return "intent";

    assert.equal(
      path.dirname(p),
      dir,
      "PATH_DENIED"
    );

    if (
      /^\.live-state-[a-f0-9-]{36}\.tmp$/
        .test(path.basename(p))
    ) return "temp";

    if (
      /^\.live-state-intent-[a-f0-9-]{36}-(OLD|NEW)\.json$/
        .test(path.basename(p))
    ) return "archive";

    throw new Error("PATH_DENIED");
  }

  function role(fd) {
    assert.ok(fds.has(fd));
    return fds.get(fd);
  }

  function crash(at) {

    if (fault !== at) return;

    fs.writeSync(
      2,
      "[CHILD_CRASH] " + at + "\n"
    );

    /*
     * Kill only this dedicated child.
     * Never kill parent or Render service.
     */

    process.kill(
      process.pid,
      "SIGKILL"
    );

    throw new Error("SIGKILL_NOT_DELIVERED");
  }

  /* Restricted filesystem capability */

  const cap = Object.freeze({

    constants: fs.constants,

    realpathSync(p) {
      assert.equal(p, dir);
      return fs.realpathSync(p);
    },

    lstatSync(p) {
      kind(p);
      return fs.lstatSync(p);
    },

    openSync(p, flags, mode) {

      const k = kind(p);

      if (flags === "wx") {

        assert.ok(
          ["intent", "temp"].includes(k)
        );

      } else {

        assert.ok(
          ["dir", "state", "intent"].includes(k)
        );

      }

      const fd = fs.openSync(
        p, flags, mode
      );

      fds.set(fd, k);

      return fd;
    },

    fstatSync(fd) {
      role(fd);
      return fs.fstatSync(fd);
    },

    readFileSync(fd) {
      role(fd);
      return fs.readFileSync(fd);
    },

    writeFileSync(fd, b) {

      const k = role(fd);

      assert.ok(
        ["intent", "temp"].includes(k)
      );

      trace.push("write-" + k);

      if (
        k === "intent" &&
        fault === "partial-intent"
      ) {

        fs.writeFileSync(
          fd,
          b.subarray(0, 1)
        );

        fs.fsyncSync(fd);

        crash("partial-intent");
      }

      fs.writeFileSync(fd, b);
    },

    fsyncSync(fd) {

      const k = role(fd);

      if (
        k === "dir" &&
        archiveMoved &&
        fault === "archive-sync-error"
      ) {

        throw eio();

      }

      fs.fsyncSync(fd);

      trace.push("sync-" + k);

      if (k === "dir") {

        dirSyncs++;

        if (dirSyncs === 1) {
          crash("intent-durable");
        }

        if (dirSyncs === 2) {
          crash("state-durable");
        }

      }
    },

    closeSync(fd) {

      role(fd);

      fs.closeSync(fd);

      fds.delete(fd);
    },

    renameSync(a, b) {

      const pair = kind(a) + "-" + kind(b);

      assert.ok([
        "temp-state",
        "intent-archive"
      ].includes(pair));

      if (pair === "temp-state") {

        crash("before-state-rename");

      } else if (fault === "before-archive") {

        throw eio();

      }

      fs.renameSync(a, b);

      trace.push("rename-" + pair);

      if (pair === "temp-state") {

        crash("after-state-rename");

      } else {

        archiveMoved = true;

        crash("after-archive");

      }
    }

  });

  /* Execute only SHA-256 pinned source */

  const mod = { exports: {} };

  vm.compileFunction(
    pinned(CANDIDATE).toString("utf8"),
    ["module"]
  )(mod);

  const store =
    mod.exports.createJournalLiveState({
      fs: cap,
      path,
      crypto,
      dir
    });

  function attempt(fn) {

    try {

      return {
        ok: true,
        value: fn()
      };

    } catch (e) {

      return {
        ok: false,
        code: e.code || e.name
      };

    }
  }

  let result;

  if (action === "probe") {

    result = {

      fenced:
        store.needsReconciliation(),

      inspect:
        attempt(() => store.inspectPending()),

      load:
        attempt(() => store.loadLiveState())

    };

    if (result.fenced) {

      result.blocked = attempt(
        () => store.removeRoom("b", nextRev)
      );

    }

  } else if (action === "remove") {

    result = attempt(
      () => store.removeRoom("a", oldRev)
    );

  } else if (action === "reconcile") {

    result = attempt(
      () => store.reconcilePending(
        operationId,
        revision
      )
    );

  } else {

    result = attempt(
      () => store.loadLiveState()
    );

  }

  assert.equal(fds.size, 0);

  console.log(JSON.stringify({
    result,
    trace,
    fenced: store.needsReconciliation(),
    pid: process.pid
  }));

}

/* ==========================================
   PARENT CONTROLLER

   Candidate execution occurs exclusively
   inside independent synthetic children.
========================================== */

function run(
  dir,
  action,
  options = {},
  crashAt = null
) {

  const p = spawnSync(

    process.execPath,

    [__filename, "--child", dir],

    {
      cwd: ROOT,
      env: process.env,

      input: JSON.stringify({
        action,
        ...options
      }),

      encoding: "utf8",
      timeout: 10000,
      maxBuffer: 2 * 1024 * 1024
    }

  );

  children++;

  assert.ifError(p.error);

  if (crashAt) {

    assert.equal(p.signal, "SIGKILL");
    assert.equal(p.status, null);

    assert.equal(
      p.stderr.trim(),
      "[CHILD_CRASH] " + crashAt
    );

    assert.equal(p.stdout, "");

    killed++;

    return;
  }

  assert.equal(p.status, 0, p.stderr);
  assert.equal(p.signal, null);

  const out = JSON.parse(p.stdout);

  assert.notEqual(out.pid, process.pid);

  return out;
}

function file(dir) {
  return path.join(dir, "live_state.json");
}

function journal(dir) {
  return path.join(dir, PENDING);
}

function contents(dir) {
  return fs.readFileSync(file(dir));
}

function files(dir) {
  return fs.readdirSync(dir).sort();
}

function noStateMutation(out) {

  assert.ok(

    !out.trace.some(t =>

      t.startsWith("write-") ||

      t === "rename-temp-state"

    )

  );
}

function denied(result, code) {

  assert.deepEqual(
    result,
    { ok: false, code }
  );

}

/* ==========================================
   CHECK REGISTRY
========================================== */

function check(name, fn) {

  phase = name;

  const dir = path.join(
    temp,
    "case-" + (checks.length + 1)
  );

  fs.mkdirSync(
    dir,
    { mode: 0o700 }
  );

  fs.writeFileSync(
    file(dir),
    old,
    { mode: 0o600 }
  );

  fn(dir);

  checks.push(name);

  console.log(
    "[5B.2C.2 JOURNAL]",
    name,
    "PASS"
  );

}

/* ==========================================
   VERIFY RESTART FENCE
========================================== */

function pendingProbe(dir, expected) {

  const p = run(dir, "probe");

  assert.equal(p.fenced, true);

  denied(
    p.result.load,
    "LIVE_STATE_RECONCILIATION_REQUIRED"
  );

  denied(
    p.result.blocked,
    "LIVE_STATE_RECONCILIATION_REQUIRED"
  );

  assert.equal(
    p.result.inspect.ok,
    true
  );

  const j = p.result.inspect.value;

  assert.equal(j.status, expected);

  assert.equal(
    j.intent.oldRevision,
    oldRev
  );

  assert.equal(
    j.intent.nextRevision,
    nextRev
  );

  assert.equal(j.intent.roomId, "a");

  noStateMutation(p);

  return j;
}

/* ==========================================
   EXPLICIT RECONCILIATION

   Verify archive evidence byte-for-byte.
   Never replay state mutation.
========================================== */

function reconcile(dir, j) {

  const raw = fs.readFileSync(
    journal(dir)
  );

  const prior = contents(dir);

  const orphans = files(dir)
    .filter(n => n.endsWith(".tmp"));

  const r = run(

    dir,

    "reconcile",

    {
      operationId: j.intent.id,
      revision: j.observedRevision
    }

  );

  assert.deepEqual(r.result, {

    ok: true,

    value: {

      status: "RECONCILED_" + j.status,

      revision: j.observedRevision

    }

  });

  assert.equal(r.fenced, false);

  noStateMutation(r);

  assert.deepEqual(
    contents(dir),
    prior
  );

  assert.equal(
    fs.existsSync(journal(dir)),
    false
  );

  assert.deepEqual(

    fs.readFileSync(

      path.join(

        dir,

        `.live-state-intent-${j.intent.id}-${j.status}.json`

      )

    ),

    raw

  );

  assert.deepEqual(

    files(dir).filter(n => n.endsWith(".tmp")),

    orphans

  );

  const fresh = run(dir, "load");

  assert.equal(
    fresh.result.ok,
    true
  );

  assert.equal(
    fresh.result.value.revision,
    j.observedRevision
  );

}

/* ==========================================
   ACTUAL RESTART TEST SUITE
========================================== */

function suite() {

  /* 01 - Normal durable mutation */

  check("CONFIRMED_WRITE_AND_FRESH_PROCESS", dir => {

    const r = run(dir, "remove");

    assert.equal(
      r.result.value.status,
      "PERSISTED"
    );

    assert.equal(
      r.result.value.revision,
      nextRev
    );

    assert.deepEqual(r.trace, [

      "write-intent",

      "sync-intent",

      "sync-dir",

      "write-temp",

      "sync-temp",

      "rename-temp-state",

      "sync-dir",

      "rename-intent-archive",

      "sync-dir"

    ]);

    assert.deepEqual(
      contents(dir),
      next
    );

    assert.equal(r.fenced, false);

    assert.deepEqual(files(dir), [

      `.live-state-intent-${r.result.value.operationId}-NEW.json`,

      "live_state.json"

    ]);

    assert.equal(

      run(dir, "load").result.value.revision,

      nextRev

    );

  });

  /* 02-05 - Actual child process crashes */

  for (const [fault, outcome] of [

    ["intent-durable", "OLD"],

    ["before-state-rename", "OLD"],

    ["after-state-rename", "NEW"],

    ["state-durable", "NEW"]

  ]) {

    check(

      "CRASH_" +
      fault.toUpperCase().replaceAll("-", "_") +
      "_RECONCILE_" + outcome,

      dir => {

        run(
          dir,
          "remove",
          { fault },
          fault
        );

        const j = pendingProbe(
          dir,
          outcome
        );

        assert.deepEqual(

          contents(dir),

          outcome === "OLD" ? old : next

        );

        reconcile(dir, j);

      }

    );

  }

  /* 06 - Partial journal write + SIGKILL */

  check("PARTIAL_INTENT_CRASH_FAIL_CLOSED", dir => {

    run(

      dir,

      "remove",

      { fault: "partial-intent" },

      "partial-intent"

    );

    const p = run(dir, "probe");

    assert.equal(p.fenced, true);

    denied(
      p.result.inspect,
      "SyntaxError"
    );

    denied(
      p.result.load,
      "LIVE_STATE_RECONCILIATION_REQUIRED"
    );

    denied(
      p.result.blocked,
      "LIVE_STATE_RECONCILIATION_REQUIRED"
    );

    noStateMutation(p);

    assert.equal(

      fs.readFileSync(journal(dir), "utf8"),

      "{"

    );

    assert.deepEqual(
      contents(dir),
      old
    );

  });

  /* 07 - Invalid journal schema */

  check("INVALID_INTENT_SCHEMA_FAIL_CLOSED", dir => {

    fs.writeFileSync(

      journal(dir),

      "{}",

      { mode: 0o600 }

    );

    const p = run(dir, "probe");

    assert.equal(p.fenced, true);

    denied(
      p.result.inspect,
      "LIVE_STATE_INVALID_INTENT"
    );

    denied(
      p.result.load,
      "LIVE_STATE_RECONCILIATION_REQUIRED"
    );

    denied(
      p.result.blocked,
      "LIVE_STATE_RECONCILIATION_REQUIRED"
    );

    noStateMutation(p);

    assert.equal(

      fs.readFileSync(journal(dir), "utf8"),

      "{}"

    );

    assert.deepEqual(
      contents(dir),
      old
    );

  });

  /* 08 - Revision conflict */

  check("CONFLICT_RETAINS_INTENT_AND_STATE", dir => {

    run(

      dir,

      "remove",

      { fault: "intent-durable" },

      "intent-durable"

    );

    const raw = fs.readFileSync(
      journal(dir)
    );

    const conflict = encode({

      a: {
        ownerUid: "lab-other"
      },

      b: {}

    });

    // Synthetic divergence only.

    fs.writeFileSync(
      file(dir),
      conflict
    );

    const j = pendingProbe(
      dir,
      "CONFLICT"
    );

    const r = run(

      dir,

      "reconcile",

      {

        operationId: j.intent.id,

        revision: j.observedRevision

      }

    );

    denied(
      r.result,
      "LIVE_STATE_RECONCILIATION_CONFLICT"
    );

    noStateMutation(r);

    assert.deepEqual(

      fs.readFileSync(journal(dir)),

      raw

    );

    assert.deepEqual(
      contents(dir),
      conflict
    );

  });

  /* 09 - Explicit reconciliation guards */

  check("WRONG_RECONCILIATION_ID_OR_REVISION_DENIED", dir => {

    run(

      dir,

      "remove",

      { fault: "intent-durable" },

      "intent-durable"

    );

    const j = pendingProbe(
      dir,
      "OLD"
    );

    const raw = fs.readFileSync(
      journal(dir)
    );

    for (const [
      operationId,
      revision,
      code
    ] of [

      [
        "wrong",
        oldRev,
        "LIVE_STATE_INVALID_RECONCILIATION"
      ],

      [
        j.intent.id,
        nextRev,
        "LIVE_STATE_RECONCILIATION_CONFLICT"
      ]

    ]) {

      const r = run(

        dir,

        "reconcile",

        { operationId, revision }

      );

      denied(r.result, code);

      noStateMutation(r);

      assert.equal(r.fenced, true);

      assert.deepEqual(

        fs.readFileSync(journal(dir)),

        raw

      );

      assert.deepEqual(
        contents(dir),
        old
      );

    }

  });

  /* 10 - Duplicate decoded JSON keys */

  check("DUPLICATE_DECODED_KEYS_REJECTED", dir => {

    for (const text of [

      '{"a":{},"\\u0061":{}}',

      '{"a":{"x":1,"\\u0078":2}}',

      '{"a":{"list":[{"x":1,"x":2}]}}'

    ]) {

      fs.writeFileSync(
        file(dir),
        text
      );

      const r = run(dir, "load");

      denied(
        r.result,
        "LIVE_STATE_DUPLICATE_KEY"
      );

      noStateMutation(r);

      assert.equal(

        fs.readFileSync(file(dir), "utf8"),

        text

      );

      assert.equal(

        fs.existsSync(journal(dir)),

        false

      );

    }

  });

  /* 11 - Conservative numeric contract */

  check("UNSUPPORTED_NUMBER_REJECTED", dir => {

    for (const n of [

      "1.5",

      "1e0",

      "-0",

      "9007199254740993"

    ]) {

      const text =
        '{"a":{"n":' + n + '}}';

      fs.writeFileSync(
        file(dir),
        text
      );

      const r = run(dir, "load");

      denied(
        r.result,
        "LIVE_STATE_UNSUPPORTED_NUMBER"
      );

      noStateMutation(r);

      assert.equal(

        fs.readFileSync(file(dir), "utf8"),

        text

      );

    }

  });

  /* 12 - Archive rename failure before effect */

  check("ARCHIVE_PRE_RENAME_ERROR_RETAINS_FENCE", dir => {

    const r = run(

      dir,

      "remove",

      { fault: "before-archive" }

    );

    denied(
      r.result,
      "LIVE_STATE_OUTCOME_UNKNOWN"
    );

    assert.equal(r.fenced, true);

    reconcile(

      dir,

      pendingProbe(dir, "NEW")

    );

  });

  /* ========================================
     ARCHIVE FINALIZATION GAP OBSERVATION

     Observe only.
     No mutation replay.
  ======================================== */

  function archiveGap(dir, outcome) {

    assert.equal(
      fs.existsSync(journal(dir)),
      false
    );

    const archive = files(dir).find(

      n => n.endsWith(
        "-" + outcome + ".json"
      )

    );

    assert.ok(archive);

    const j = JSON.parse(

      fs.readFileSync(

        path.join(dir, archive),

        "utf8"

      )

    );

    assert.equal(
      j.oldRevision,
      oldRev
    );

    assert.equal(
      j.nextRevision,
      nextRev
    );

    const p = run(dir, "probe");

    assert.equal(p.fenced, false);

    assert.equal(

      p.result.inspect.value.status,

      "NO_PENDING"

    );

    assert.equal(

      p.result.load.value.revision,

      outcome === "NEW" ? nextRev : oldRev

    );

    assert.deepEqual(

      contents(dir),

      outcome === "NEW" ? next : old

    );

    noStateMutation(p);

  }

  /* 13 - Archive directory fsync failure */

  check("ARCHIVE_SYNC_ERROR_FRESH_FENCE_GAP_OBSERVED", dir => {

    const r = run(

      dir,

      "remove",

      { fault: "archive-sync-error" }

    );

    denied(
      r.result,
      "LIVE_STATE_OUTCOME_UNKNOWN"
    );

    assert.equal(r.fenced, true);

    archiveGap(dir, "NEW");

  });

  /* 14 - Actual crash after archive rename */

  check("CRASH_AFTER_ARCHIVE_RENAME_FENCE_GAP_OBSERVED", dir => {

    run(

      dir,

      "remove",

      { fault: "after-archive" },

      "after-archive"

    );

    archiveGap(dir, "NEW");

  });

  /* 15 - Reconciliation finalization failure */

  check("RECONCILE_ARCHIVE_SYNC_ERROR_FENCE_GAP_OBSERVED", dir => {

    run(

      dir,

      "remove",

      { fault: "intent-durable" },

      "intent-durable"

    );

    const j = pendingProbe(
      dir,
      "OLD"
    );

    const r = run(

      dir,

      "reconcile",

      {

        operationId: j.intent.id,

        revision: j.observedRevision,

        fault: "archive-sync-error"

      }

    );

    denied(r.result, "EIO");

    assert.equal(r.fenced, true);

    noStateMutation(r);

    archiveGap(dir, "OLD");

  });

}

/* ==========================================
   MAIN CONTROLLER
========================================== */

function main() {

  gate();

  if (process.argv[2] === "--child") {

    return child();

  }

  assert.deepEqual(

    process.argv.slice(2),

    ["--check"]

  );

  phase = "SOURCE_PINS";

  for (const name of Object.keys(PIN)) {

    pinned(name);

    console.log(
      "[SOURCE PIN]",
      name,
      "MATCH"
    );

  }

  phase = "TEMP_STORAGE";

  temp = fs.mkdtempSync(

    path.join(

      tmpRoot(),

      "lsp-journal-5b2c2-"

    )

  );

  privateDir(temp);

  suite();

  assert.equal(checks.length, 15);
  assert.equal(killed, 9);

  phase = "CLEANUP";

  /*
   * Remove only this successful synthetic
   * fixture directory.
   *
   * Never remove production or existing
   * recovery evidence.
   */

  fs.rmSync(temp, {
    recursive: true
  });

  temp = null;

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_DURABLE_JOURNAL_RESTART_BASELINE",

    newIntegrationChecks:
      checks.length,

    independentChildProcesses:
      children,

    sigkillCrashes:
      killed,

    actualProcessRestart: true,

    pendingRestartFenceVerified: true,

    duplicateKeysRejected: true,

    oldNewConflictReconciliationVerified: true,

    archiveFinalizationFenceGapObserved: true,

    durableUnknownFenceAllPhases: false,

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

    "[5B.2C.2 FAIL]",

    phase,

    e.stack || e.message

  );

  if (temp) {

    console.error(

      "[SYNTHETIC EVIDENCE RETAINED]",

      temp

    );

  }

  process.exitCode = 1;

}
