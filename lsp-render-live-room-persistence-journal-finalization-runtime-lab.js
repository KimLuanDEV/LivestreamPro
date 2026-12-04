"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const { spawnSync } = require("node:child_process");

const VERSION = "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2C.3B";
const ROOT = "/opt/render/project/src";

const V2 =
  "lsp-live-state-journal-candidate.js";

const GEN =
  "lsp-render-live-room-persistence-journal-finalization-lab.js";

const V3_PIN =
  "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5";

/* ==========================================
   LOCKED SOURCE REGISTRY
========================================== */

const PIN = {

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-live-room-persistence-audit.js":
    "14d45935661e70b1541a0c64da628c307ac13b55d22d98f688366475c652feaa",

  "lsp-render-live-room-persistence-baseline-lab.js":
    "d820a53611fe8e378765acc478a0f7bf61765550f0e3336feb10aaa34d9a72c8",

  "lsp-live-state-atomic-candidate.js":
    "94c38829d4e398bb015ed3756126b3db973d8115cee5da550f5b617119f51908",

  "lsp-render-live-room-persistence-atomic-lab.js":
    "bddbb1c20849df3f41a976b716526862de6fe3daefd287ed2500df86cb365b0e",

  "lsp-render-live-room-persistence-atomic-fault-lab.js":
    "26e68224afb99dfa156c25025ad24b50b2cc09c233b54a635659ea249e099269",

  "lsp-render-live-room-persistence-journal-lab.js":
    "ab967191a23a8136732e915ea38cfc2e38c37629b410b88d04c3ef3797dfeab0",

  "lsp-render-live-room-persistence-journal-restart-lab.js":
    "91d3e5673bcf93bd5246f73229ac5cd834a5cb4cf8835857900b3fec4bdcf391",

  [V2]:
    "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea",

  [GEN]:
    "d25932e4b2dc906952dc36bda3b329a8c81eb67432ab67212d3c9127b3796b08"

};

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
  crypto.createHash("sha256").update(b).digest("hex");

const encode = x =>
  Buffer.from(JSON.stringify(x, null, 2));

const old = encode({
  a: { ownerUid: "lab-a" },
  b: { extra: [1, 2] }
});

const next = encode({
  b: { extra: [1, 2] }
});

const oldRev = sha(old);
const nextRev = sha(next);

const state = d =>
  path.join(d, "live_state.json");

const pending = d =>
  path.join(d, ".live-state-pending.json");

const archive = (d, j, o) =>
  path.join(d, `.live-state-intent-${j.id}-${o}.json`);

const tmpRoot = () =>
  fs.realpathSync(os.tmpdir());

let temp;
let phase = "GATE";
let children = 0;
let killed = 0;

const checks = [];

/* ==========================================
   STRICT ENVIRONMENT GATE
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
   PINNED SOURCE GENERATION
========================================== */

function pinned(name) {

  const b = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(
    sha(b),
    PIN[name],
    "SOURCE_PIN_CHANGED:" + name
  );

  return b;

}

function build() {

  const mod = { exports: {} };

  vm.compileFunction(

    pinned(GEN).toString("utf8"),

    ["require", "module", "__dirname"]

  )(require, mod, ROOT);

  const source =
    mod.exports.buildCandidate(pinned(V2));

  assert.equal(
    sha(source),
    V3_PIN,
    "V3_PIN_CHANGED"
  );

  const out = { exports: {} };

  vm.compileFunction(
    source,
    ["module"]
  )(out);

  return out.exports.createJournalLiveStateV3;

}

function privateDir(d) {

  assert.equal(
    fs.realpathSync(d),
    d
  );

  const s = fs.lstatSync(d);

  assert.ok(

    s.isDirectory() &&
    s.uid === process.getuid() &&
    (s.mode & 0o077) === 0

  );

}

/* ==========================================
   ISOLATED CHILD PROCESS
========================================== */

function child() {

  assert.equal(process.argv.length, 4);

  const dir = process.argv[3];
  const root = path.dirname(dir);

  assert.equal(path.dirname(root), tmpRoot());

  assert.match(
    path.basename(root),
    /^lsp-v3-final-[A-Za-z0-9]+$/
  );

  assert.match(
    path.basename(dir),
    /^case-\d+$/
  );

  privateDir(root);
  privateDir(dir);

  const {

    action,
    point = "none",
    effect = "none",
    operationId,
    revision

  } = JSON.parse(fs.readFileSync(0, "utf8"));

  assert.ok(
    ["remove", "probe", "reconcile", "confirm", "load"]
      .includes(action)
  );

  assert.ok(
    ["none", "kill", "error"].includes(effect)
  );

  const trace = [];
  const fds = new Map();

  let intentWritten = false;
  let stateMoved = false;
  let archiveRead = false;
  let unlinked = false;

  function kind(p) {

    if (p === dir) return "dir";
    if (p === state(dir)) return "state";
    if (p === pending(dir)) return "intent";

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

  function hit(p) {

    trace.push(p);

    if (point !== p) return;

    if (effect === "kill") {

      fs.writeSync(
        2,
        "[CHILD_CRASH] " + p + "\n"
      );

      // Kill only this synthetic child.

      process.kill(
        process.pid,
        "SIGKILL"
      );

      throw new Error("SIGKILL_NOT_DELIVERED");

    }

    if (effect === "error") {

      throw Object.assign(

        new Error("LAB_EIO"),

        { code: "EIO" }

      );

    }

  }

  /* ========================================
     RESTRICTED FILESYSTEM CAPABILITY
  ======================================== */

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
          ["dir", "state", "intent", "archive"]
            .includes(k)
        );

        assert.equal(

          flags,

          fs.constants.O_RDONLY |
          fs.constants.O_NOFOLLOW |
          (
            k === "dir"
              ? fs.constants.O_DIRECTORY
              : fs.constants.O_NONBLOCK
          )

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

      fs.writeFileSync(fd, b);

      trace.push("write-" + k);

      if (k === "intent") {
        intentWritten = true;
      }

    },

    fsyncSync(fd) {

      const k = role(fd);

      const label =

        k !== "dir" ? "sync-" + k :

        unlinked ? "final-dir" :

        archiveRead ? "archive-dir" :

        stateMoved ? "state-dir" :

        intentWritten ? "intent-dir" :

        "startup-dir";

      hit(label + "-before");

      fs.fsyncSync(fd);

      if (k === "archive") {
        archiveRead = true;
      }

      hit(label + "-after");

    },

    closeSync(fd) {

      role(fd);

      fs.closeSync(fd);

      fds.delete(fd);

    },

    renameSync(a, b) {

      assert.equal(kind(a), "temp");
      assert.equal(kind(b), "state");

      fs.renameSync(a, b);

      stateMoved = true;

      trace.push("rename-state");

    },

    linkSync(a, b) {

      assert.equal(kind(a), "intent");
      assert.equal(kind(b), "archive");

      hit("link-before");

      fs.linkSync(a, b);

      hit("link-after");

    },

    unlinkSync(p) {

      assert.equal(p, pending(dir));

      hit("unlink-before");

      fs.unlinkSync(p);

      unlinked = true;

      hit("unlink-after");

    }

  });

  const store = build()({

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

  if (action === "remove") {

    result = attempt(
      () => store.removeRoom("a", oldRev)
    );

  }

  if (action === "load") {

    result = attempt(
      () => store.loadLiveState()
    );

  }

  if (action === "reconcile") {

    result = attempt(
      () => store.reconcilePending(
        operationId,
        revision
      )
    );

  }

  if (action === "confirm") {

    result = attempt(
      () => store.confirmArchived(
        operationId,
        revision
      )
    );

  }

  if (action === "probe") {

    result = {

      inspect: attempt(
        () => store.inspectPending()
      ),

      load: attempt(
        () => store.loadLiveState()
      )

    };

    if (store.needsReconciliation()) {

      result.blocked = attempt(
        () => store.removeRoom("b", nextRev)
      );

    }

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
   PARENT PROCESS CONTROLLER
========================================== */

function run(dir, action, options = {}) {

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

      maxBuffer: 1024 * 1024

    }

  );

  children++;

  assert.ifError(p.error);

  if (options.effect === "kill") {

    assert.equal(p.signal, "SIGKILL");
    assert.equal(p.status, null);

    assert.equal(

      p.stderr.trim(),

      "[CHILD_CRASH] " + options.point

    );

    assert.equal(p.stdout, "");

    killed++;

    return;

  }

  assert.equal(p.status, 0, p.stderr);
  assert.equal(p.signal, null);

  const out = JSON.parse(p.stdout);

  assert.notEqual(
    out.pid,
    process.pid
  );

  return out;

}

/* ==========================================
   TEST HELPERS
========================================== */

function denied(r, code) {

  assert.deepEqual(
    r,
    { ok: false, code }
  );

}

function noReplay(r) {

  assert.ok(

    !r.trace.some(t =>

      t.startsWith("write-") ||
      t === "rename-state"

    )

  );

}

function unchanged(d, b) {

  assert.deepEqual(
    fs.readFileSync(state(d)),
    b
  );

}

function check(name, fn) {

  phase = name;

  assert.ok(!checks.includes(name));

  const d = path.join(

    temp,

    "case-" + (checks.length + 1)

  );

  fs.mkdirSync(d, {
    mode: 0o700
  });

  fs.writeFileSync(
    state(d),
    old,
    { mode: 0o600 }
  );

  fn(d);

  checks.push(name);

  console.log(

    "[5B.2C.3B V3]",

    name,

    "PASS"

  );

}

/* ==========================================
   PENDING RESTART FENCE
========================================== */

function probePending(d, outcome) {

  const p = run(d, "probe");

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

  assert.equal(j.status, outcome);

  assert.equal(
    j.intent.oldRevision,
    oldRev
  );

  assert.equal(
    j.intent.nextRevision,
    nextRev
  );

  assert.equal(
    j.intent.roomId,
    "a"
  );

  noReplay(p);

  return j;

}

/* ==========================================
   ARCHIVED OUTCOME CONFIRMATION

   No state mutation replay.
========================================== */

function archived(d, outcome, b) {

  assert.equal(
    fs.existsSync(pending(d)),
    false
  );

  const names = fs.readdirSync(d)
    .filter(n => /^\.live-state-intent-/.test(n));

  assert.equal(names.length, 1);

  const p = path.join(d, names[0]);

  const raw = fs.readFileSync(p);

  const j = JSON.parse(raw);

  assert.equal(
    p,
    archive(d, j, outcome)
  );

  assert.equal(j.oldRevision, oldRev);
  assert.equal(j.nextRevision, nextRev);
  assert.equal(j.roomId, "a");

  const rev = sha(b);

  const r = run(

    d,

    "confirm",

    {

      operationId: j.id,

      revision: rev

    }

  );

  assert.deepEqual(r.result, {

    ok: true,

    value: {

      status:
        "RECONCILED_ARCHIVED_" + outcome,

      revision: rev,

      operationId: j.id

    }

  });

  assert.equal(r.fenced, false);

  noReplay(r);

  assert.deepEqual(
    fs.readFileSync(p),
    raw
  );

  unchanged(d, b);

  const loaded = run(d, "load");

  assert.equal(
    loaded.result.value.revision,
    rev
  );

  assert.ok(
    loaded.trace.includes("startup-dir-after")
  );

  noReplay(loaded);

  return j;

}

/* ==========================================
   EXPLICIT PENDING RECONCILIATION
========================================== */

function recover(d, outcome) {

  const j = probePending(
    d,
    outcome
  );

  const raw =
    fs.readFileSync(pending(d));

  const b =
    outcome === "NEW" ? next : old;

  unchanged(d, b);

  const dest =
    archive(d, j.intent, outcome);

  if (fs.existsSync(dest)) {

    assert.deepEqual(
      fs.readFileSync(dest),
      raw
    );

  }

  const r = run(

    d,

    "reconcile",

    {

      operationId: j.intent.id,

      revision: j.observedRevision

    }

  );

  assert.deepEqual(r.result, {

    ok: true,

    value: {

      status: "RECONCILED_" + outcome,

      revision: sha(b)

    }

  });

  assert.equal(r.fenced, false);

  noReplay(r);

  assert.deepEqual(

    fs.readFileSync(dest),

    raw

  );

  archived(d, outcome, b);

}

/* ==========================================
   ACTUAL V3 RUNTIME SUITE
========================================== */

function suite() {

  /* 01 - Durable finalization order */

  check("NORMAL_ARCHIVE_DURABLE_ORDER", d => {

    const r = run(d, "remove");

    assert.equal(
      r.result.value.status,
      "PERSISTED"
    );

    assert.equal(
      r.result.value.revision,
      nextRev
    );

    assert.equal(r.fenced, false);

    let i = -1;

    for (const t of [

      "intent-dir-after",

      "rename-state",

      "state-dir-after",

      "link-after",

      "sync-archive-after",

      "archive-dir-after",

      "unlink-after",

      "final-dir-after"

    ]) {

      const k = r.trace.indexOf(t);

      assert.ok(k > i, t);

      i = k;

    }

    archived(d, "NEW", next);

  });

  /* 02-08 - Actual child process crashes */

  for (const point of [

    "link-before",

    "link-after",

    "sync-archive-after",

    "archive-dir-after",

    "unlink-before",

    "unlink-after",

    "final-dir-after"

  ]) {

    check(

      "CRASH_" +
      point.toUpperCase().replaceAll("-", "_"),

      d => {

        run(

          d,

          "remove",

          {
            point,
            effect: "kill"
          }

        );

        unchanged(d, next);

        if (

          ["unlink-after", "final-dir-after"]
            .includes(point)

        ) {

          archived(d, "NEW", next);

        } else {

          recover(d, "NEW");

        }

      }

    );

  }

  /* 09-15 - Injected I/O errors */

  for (const point of [

    "link-before",

    "link-after",

    "sync-archive-before",

    "archive-dir-before",

    "unlink-before",

    "unlink-after",

    "final-dir-before"

  ]) {

    check(

      "EIO_" +
      point.toUpperCase().replaceAll("-", "_"),

      d => {

        const r = run(

          d,

          "remove",

          {
            point,
            effect: "error"
          }

        );

        denied(

          r.result,

          "LIVE_STATE_OUTCOME_UNKNOWN"

        );

        assert.equal(r.fenced, true);

        assert.ok(
          r.trace.includes(point)
        );

        unchanged(d, next);

        if (

          ["unlink-after", "final-dir-before"]
            .includes(point)

        ) {

          archived(d, "NEW", next);

        } else {

          recover(d, "NEW");

        }

      }

    );

  }

  /* 16 - OLD reconciliation interrupted */

  check("OLD_RECONCILE_CRASH_AFTER_UNLINK", d => {

    run(

      d,

      "remove",

      {

        point: "intent-dir-after",

        effect: "kill"

      }

    );

    const j = probePending(
      d,
      "OLD"
    );

    run(

      d,

      "reconcile",

      {

        operationId: j.intent.id,

        revision: oldRev,

        point: "unlink-after",

        effect: "kill"

      }

    );

    archived(d, "OLD", old);

  });

  /* 17 - Opposite outcome archive conflict */

  check("OPPOSITE_ARCHIVE_CONFLICT_RETAINS_PENDING", d => {

    run(

      d,

      "remove",

      {

        point: "link-before",

        effect: "kill"

      }

    );

    const j = probePending(d, "NEW");

    const raw =
      fs.readFileSync(pending(d));

    const dest =
      archive(d, j.intent, "OLD");

    fs.writeFileSync(
      dest,
      raw,
      { flag: "wx" }
    );

    const r = run(

      d,

      "reconcile",

      {

        operationId: j.intent.id,

        revision: nextRev

      }

    );

    denied(

      r.result,

      "LIVE_STATE_ARCHIVE_CONFLICT"

    );

    assert.equal(r.fenced, true);

    noReplay(r);

    unchanged(d, next);

    assert.deepEqual(

      fs.readFileSync(pending(d)),

      raw

    );

    assert.deepEqual(

      fs.readFileSync(dest),

      raw

    );

  });

  /* 18 - Existing archive content mismatch */

  check("MISMATCHED_ARCHIVE_RETAINS_PENDING", d => {

    run(

      d,

      "remove",

      {

        point: "link-before",

        effect: "kill"

      }

    );

    const j = probePending(d, "NEW");

    const raw =
      fs.readFileSync(pending(d));

    const dest =
      archive(d, j.intent, "NEW");

    const wrong = Buffer.from("{}");

    fs.writeFileSync(

      dest,

      wrong,

      { flag: "wx" }

    );

    const r = run(

      d,

      "reconcile",

      {

        operationId: j.intent.id,

        revision: nextRev

      }

    );

    denied(

      r.result,

      "LIVE_STATE_ARCHIVE_CONFLICT"

    );

    assert.equal(r.fenced, true);

    noReplay(r);

    unchanged(d, next);

    assert.deepEqual(

      fs.readFileSync(pending(d)),

      raw

    );

    assert.deepEqual(

      fs.readFileSync(dest),

      wrong

    );

  });

  /* 19 - Startup and archived revision guard */

  check("STARTUP_SYNC_FAILURE_AND_ARCHIVED_REVISION_GUARD", d => {

    run(

      d,

      "remove",

      {

        point: "unlink-after",

        effect: "kill"

      }

    );

    const j = archived(
      d,
      "NEW",
      next
    );

    const bad = run(

      d,

      "load",

      {

        point: "startup-dir-before",

        effect: "error"

      }

    );

    denied(bad.result, "EIO");

    noReplay(bad);

    const wrong = run(

      d,

      "confirm",

      {

        operationId: j.id,

        revision: oldRev

      }

    );

    denied(

      wrong.result,

      "LIVE_STATE_RECONCILIATION_CONFLICT"

    );

    noReplay(wrong);

    unchanged(d, next);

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

      "lsp-v3-final-"

    )

  );

  privateDir(temp);

  suite();

  assert.equal(checks.length, 19);
  assert.equal(killed, 12);

  phase = "CLEANUP";

  // Remove only successful synthetic fixtures.

  fs.rmSync(temp, {
    recursive: true
  });

  temp = null;

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_V3_ARCHIVE_FINALIZATION_RESTART",

    newIntegrationChecks:
      checks.length,

    independentChildProcesses:
      children,

    sigkillCrashes:
      killed,

    generatedSha256:
      V3_PIN,

    archiveBeforePendingReleaseVerified: true,

    pendingRestartFenceVerified: true,

    archivedOutcomeConfirmationVerified: true,

    automaticReplay: false,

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

    "[5B.2C.3B FAIL]",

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
