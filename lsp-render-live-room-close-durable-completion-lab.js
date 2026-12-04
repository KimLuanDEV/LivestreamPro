"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.5A

   DURABLE COMPLETION MARKER
   STARTUP FENCE CANDIDATE

   ACTUAL JOURNAL V3
   FRESH PROCESS READBACK
   SYNTHETIC RECEIPT AND EFFECT PROOFS

   NO DATABASE CONNECTION
   NO AUTOMATIC REPLAY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");
const { spawnSync } = require("node:child_process");

const ROOT = "/opt/render/project/src";

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.5A";

const BINDING =
  "lsp-render-live-room-close-intent-binding-lab.js";

const PIN = Object.freeze({
  binding:
    "ce1d233516e6ab5d34ade23426ee3f1495fcbe59e04fd981812364886cde56b1",

  overlay:
    "0925e6d3ed4578a517510dc47a4d9707fd54e8078db893317982b5b915a83cbf"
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

const sha = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const digest = value =>
  sha(JSON.stringify(value));

let phase = "START";
let evidenceDir = null;

/* ==========================================
   01 - STRICT OFFLINE ISOLATION
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  for (const [key, value] of Object.entries(ENV)) {
    assert.equal(
      process.env[key],
      value,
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
   02 - LOCKED JOURNAL V3 LOADER

   Do not execute inherited main().
========================================== */

function loadBinding() {

  const filename = path.join(ROOT, BINDING);

  const raw = fs.readFileSync(filename);

  assert.equal(
    sha(raw),
    PIN.binding,
    "BINDING_SOURCE_CHANGED"
  );

  const source = raw.toString("utf8") + `

module.exports.build = build;

`;

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = Module._nodeModulePaths(ROOT);

  m._compile(source, filename);

  const binding = m.exports.build();

  assert.equal(binding.overlaySha, PIN.overlay);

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
   03 - PRIVATE FIXTURE STORAGE
========================================== */

function privateDir(dir) {

  assert.equal(fs.realpathSync(dir), dir);

  const st = fs.lstatSync(dir);

  assert.ok(st.isDirectory());
  assert.equal(st.uid, process.getuid());
  assert.equal(st.mode & 0o077, 0);

}

function fixtureGuard(dir) {

  assert.equal(
    path.dirname(dir),
    fs.realpathSync(os.tmpdir())
  );

  assert.match(
    path.basename(dir),
    /^lsp-close-done-[a-zA-Z0-9]+$/
  );

  privateDir(dir);
  privateDir(path.join(dir, "journal"));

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

function readJson(file) {

  const fd = fs.openSync(
    file,
    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW |
    fs.constants.O_NONBLOCK
  );

  try {

    const st = fs.fstatSync(fd);

    assert.ok(st.isFile());
    assert.equal(st.uid, process.getuid());
    assert.equal(st.mode & 0o077, 0);
    assert.ok(st.size <= 1024 * 1024);

    return JSON.parse(
      fs.readFileSync(fd, "utf8")
    );

  } finally {
    fs.closeSync(fd);
  }

}

function writeNew(file, value) {

  const fd = fs.openSync(file, "wx", 0o600);

  try {

    fs.writeFileSync(
      fd,
      JSON.stringify(value, null, 2)
    );

    fs.fsyncSync(fd);

  } finally {
    fs.closeSync(fd);
  }

  syncDir(path.dirname(file));

}

/* ==========================================
   04 - ACTUAL DURABLE INTENT DISCOVERY

   Single-operation scope only.
========================================== */

function discover(dir, binding) {

  fixtureGuard(dir);

  const journal = path.join(dir, "journal");

  const store = binding.createStore({
    fs,
    path,
    crypto,
    dir: journal
  });

  assert.equal(
    store.inspectPending().status,
    "NO_PENDING",
    "PENDING_JOURNAL_FENCED"
  );

  const archives = fs.readdirSync(journal)
    .filter(name =>
      /^\.live-state-intent-[a-f0-9-]{36}-(OLD|NEW)\.json$/
        .test(name)
    );

  assert.equal(
    archives.length,
    1,
    "MULTIPLE_ARCHIVES_FENCED"
  );

  const match = archives[0].match(
    /^\.live-state-intent-([a-f0-9-]{36})-NEW\.json$/
  );

  assert.ok(match, "ARCHIVED_NEW_REQUIRED");

  const state = store.loadLiveState();

  const durable = store.readCloseIntent(
    match[1],
    state.revision
  );

  assert.equal(
    Object.hasOwn(state.state, durable.roomId),
    false,
    "ROOM_STILL_PRESENT"
  );

  const controller = binding.createController({

    isCurrent: () => false,

    getAccount: () => null,

    append: () =>
      assert.fail("NOTIFICATION_APPEND_FORBIDDEN"),

    emit: () =>
      assert.fail("SOCKET_EMIT_FORBIDDEN")

  });

  return controller.prepare(durable);

}

/* ==========================================
   05 - SYNTHETIC PROOF CONTRACT

   These are LAB fixture effect IDs.
   Not proof of production side effects.
========================================== */

const EFFECTS = Object.freeze([
  "PK_FINALIZED",
  "VOICE_CLEANUP",
  "ROOM_CLOSED_DISPATCH",
  "ENDED_STATS_DISPATCH",
  "MEMBERSHIP_CLEANUP",
  "ROOM_REMOVED"
]);

function effectProof(intent) {

  return {

    version: 1,

    scope: "SYNTHETIC_LAB_ONLY",

    operationId: intent.operationId,
    requestId: intent.requestId,

    roomId: intent.roomId,
    ownerUid: intent.ownerUid,
    liveStartTs: intent.liveStartTs,
    closeTime: intent.closeTime,

    oldRevision: intent.oldRevision,
    revision: intent.revision,

    completedEffects: [...EFFECTS]

  };

}

/* ==========================================
   06 - COMPLETION MARKER CONTRACT

   Receipt alone never authorizes DONE.
========================================== */

function buildMarker(intent, observed, effects) {

  const receipt = observed?.receipt;
  const inbox = observed?.inbox;

  assert.equal(
    receipt?.status,
    "COMMITTED",
    "RECEIPT_NOT_COMMITTED"
  );

  assert.deepEqual(
    receipt.intent,
    intent,
    "RECEIPT_INTENT_CONFLICT"
  );

  assert.equal(
    typeof receipt.itemKey,
    "string"
  );

  assert.match(
    receipt.itemKey,
    /^-?\d+$/
  );

  assert.equal(
    inbox?.status,
    "PRESENT_MATCH"
  );

  assert.equal(
    inbox.itemKey,
    receipt.itemKey,
    "INBOX_ITEM_CONFLICT"
  );

  assert.deepEqual(
    effects,
    effectProof(intent),
    "LIFECYCLE_EFFECT_PROOF_INCOMPLETE"
  );

  return {

    version: 1,

    scope: "SYNTHETIC_LAB_ONLY",

    status: "DONE",

    operationId: intent.operationId,
    requestId: intent.requestId,

    roomId: intent.roomId,
    ownerUid: intent.ownerUid,
    liveStartTs: intent.liveStartTs,
    closeTime: intent.closeTime,

    oldRevision: intent.oldRevision,
    revision: intent.revision,

    notificationItemKey: receipt.itemKey,

    intentDigest: digest(intent),

    effectEvidenceDigest: digest(effects)

  };

}

function expectedMarker(dir, binding) {

  const intent = discover(dir, binding);

  const observed = readJson(
    path.join(dir, "receipt-proof.json")
  );

  const effects = readJson(
    path.join(dir, "effect-proof.json")
  );

  return buildMarker(
    intent,
    observed,
    effects
  );

}

/* ==========================================
   07 - DURABLE WRITE WITHOUT OVERWRITE

   fsync file
   atomic link
   fsync directory

   Existing conflicting marker is rejected.
========================================== */

function persistDone(dir, binding) {

  fixtureGuard(dir);

  const expected = expectedMarker(dir, binding);

  const file = path.join(dir, "done.json");

  const temp = path.join(
    dir,
    ".done-" + crypto.randomUUID() + ".tmp"
  );

  writeNew(temp, expected);

  let created = false;

  try {

    try {

      fs.linkSync(temp, file);

      created = true;

    } catch (error) {

      if (error.code !== "EEXIST") {
        throw error;
      }

      assert.deepEqual(
        readJson(file),
        expected,
        "COMPLETION_MARKER_CONFLICT"
      );

    }

    syncDir(dir);

  } finally {

    fs.unlinkSync(temp);

    syncDir(dir);

  }

  return {

    created,

    marker: readJson(file)

  };

}

/* ==========================================
   08 - STARTUP POLICY

   No mutation.
   No replay.
   Fail closed.

   Admission eligibility is LAB only.
========================================== */

function inspectStartup(dir, binding) {

  try {

    fixtureGuard(dir);

    const file = path.join(dir, "done.json");

    const marker = readJson(file);

    const expected = expectedMarker(
      dir,
      binding
    );

    assert.deepEqual(
      marker,
      expected,
      "COMPLETION_MARKER_CONFLICT"
    );

    return {

      pid: process.pid,

      status: "VERIFIED_LAB_DONE",

      operationId: marker.operationId,

      roomFenced: false,

      admissionEligible: true,

      notificationSubmissionAllowed: false,

      productionAdmissionAllowed: false

    };

  } catch {

    return {

      pid: process.pid,

      status: "RECOVERY_FENCED",

      roomFenced: true,

      admissionEligible: false,

      notificationSubmissionAllowed: false,

      productionAdmissionAllowed: false

    };

  }

}

/* ==========================================
   09 - FRESH PROCESS READBACK
========================================== */

function readFresh(dir) {

  const child = spawnSync(

    process.execPath,

    [
      __filename,
      "--inspect-fixture",
      dir
    ],

    {
      cwd: ROOT,

      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        ...ENV
      },

      encoding: "utf8",
      timeout: 30000,
      maxBuffer: 1024 * 1024
    }

  );

  assert.equal(child.error, undefined);
  assert.equal(child.signal, null);

  assert.equal(
    child.status,
    0,
    child.stderr
  );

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
   10 - INDEPENDENT NEW LAB SUITE

   No inherited test suite execution.
========================================== */

function run(binding) {

  phase = "CREATE_FIXTURE";

  const dir = fs.mkdtempSync(
    path.join(
      fs.realpathSync(os.tmpdir()),
      "lsp-close-done-"
    )
  );

  evidenceDir = dir;

  const journal = path.join(dir, "journal");

  fs.mkdirSync(journal, {
    mode: 0o700
  });

  syncDir(dir);
  syncDir(path.dirname(dir));

  fixtureGuard(dir);

  const roomId = "durable-completion-room";

  const close = {

    ownerUid: "durable-completion-host",

    liveStartTs: 1700000000000,

    closeTime: 1700000001000

  };

  writeNew(
    path.join(journal, "live_state.json"),
    {
      [roomId]: {
        ownerUid: close.ownerUid,
        liveStartTs: close.liveStartTs
      },

      sentinel: {
        preserve: true
      }
    }
  );

  const store = binding.createStore({
    fs,
    path,
    crypto,
    dir: journal
  });

  const proof = store.removeRoom(
    roomId,
    store.loadLiveState().revision,
    close
  );

  assert.equal(proof.status, "PERSISTED");

  const intent = discover(dir, binding);

  assert.equal(
    intent.operationId,
    proof.operationId
  );

  const observed = {

    receipt: {
      status: "COMMITTED",
      intent,
      itemKey: "100"
    },

    inbox: {
      status: "PRESENT_MATCH",
      itemKey: "100"
    }

  };

  writeNew(
    path.join(dir, "receipt-proof.json"),
    observed
  );

  const checks = [];

  function pass(name) {

    checks.push(name);

    console.log(
      "[5C.3B.5A]",
      name,
      "PASS"
    );

  }

  function fenced(result) {

    assert.equal(
      result.status,
      "RECOVERY_FENCED"
    );

    assert.equal(
      result.roomFenced,
      true
    );

    assert.equal(
      result.admissionEligible,
      false
    );

    assert.equal(
      result.notificationSubmissionAllowed,
      false
    );

  }

  const markerFile = path.join(dir, "done.json");

  /* TEST 01 - Receipt is not DONE. */

  phase = "RECEIPT_WITHOUT_DONE";

  fenced(inspectStartup(dir, binding));

  assert.equal(
    fs.existsSync(markerFile),
    false
  );

  pass("COMMITTED_RECEIPT_NOT_LIFECYCLE_DONE");

  /* TEST 02 - Missing effect proof. */

  phase = "MISSING_EFFECT_PROOF";

  assert.throws(
    () => persistDone(dir, binding)
  );

  assert.equal(
    fs.existsSync(markerFile),
    false
  );

  pass("MISSING_EFFECT_PROOF_DENIES_MARKER");

  /* TEST 03 - Wrong generation. */

  phase = "GENERATION_CONFLICT";

  assert.throws(() =>
    buildMarker(
      intent,
      observed,
      {
        ...effectProof(intent),
        liveStartTs: intent.liveStartTs + 1
      }
    )
  );

  pass("GENERATION_CONFLICT_DENIED");

  /* TEST 04 - Wrong revision. */

  phase = "REVISION_CONFLICT";

  assert.throws(() =>
    buildMarker(
      intent,
      {
        ...observed,

        receipt: {
          ...observed.receipt,

          intent: {
            ...intent,
            revision: "0".repeat(64)
          }
        }
      },
      effectProof(intent)
    )
  );

  pass("REVISION_CONFLICT_DENIED");

  /* TEST 05 - Conflicting receipt item. */

  phase = "ITEM_CONFLICT";

  assert.throws(() =>
    buildMarker(
      intent,
      {
        ...observed,

        inbox: {
          status: "PRESENT_MATCH",
          itemKey: "101"
        }
      },
      effectProof(intent)
    )
  );

  pass("RECEIPT_ITEM_CONFLICT_DENIED");

  /* TEST 06 - Restart without marker. */

  phase = "RESTART_WITHOUT_MARKER";

  fenced(readFresh(dir));

  pass("FRESH_PROCESS_RETAINS_STARTUP_FENCE");

  /* TEST 07 - Durable DONE. */

  phase = "DURABLE_DONE";

  writeNew(
    path.join(dir, "effect-proof.json"),
    effectProof(intent)
  );

  const first = persistDone(dir, binding);

  assert.equal(first.created, true);

  assert.equal(
    first.marker.status,
    "DONE"
  );

  pass("DURABLE_COMPLETION_MARKER_WRITTEN");

  /* TEST 08 - Duplicate marker. */

  phase = "DUPLICATE_MARKER";

  const before = fs.readFileSync(markerFile);

  const second = persistDone(dir, binding);

  assert.equal(second.created, false);

  assert.deepEqual(
    second.marker,
    first.marker
  );

  assert.deepEqual(
    fs.readFileSync(markerFile),
    before
  );

  pass("DUPLICATE_COMPLETION_IS_IDEMPOTENT");

  /* TEST 09 - Fresh process positive admission. */

  phase = "RESTART_WITH_MARKER";

  const fresh = readFresh(dir);

  assert.equal(
    fresh.status,
    "VERIFIED_LAB_DONE"
  );

  assert.equal(
    fresh.operationId,
    intent.operationId
  );

  assert.equal(fresh.roomFenced, false);

  assert.equal(
    fresh.admissionEligible,
    true
  );

  assert.equal(
    fresh.notificationSubmissionAllowed,
    false
  );

  assert.equal(
    fresh.productionAdmissionAllowed,
    false
  );

  pass("FRESH_PROCESS_VERIFIES_DURABLE_DONE");

  /* TEST 10 - Conflicting marker cannot open fence.

     Mutate ONLY a new synthetic fixture.
     Never touch previous checkpoint evidence.
  */

  phase = "CORRUPTED_SYNTHETIC_MARKER";

  const conflict = {
    ...first.marker,
    requestId: "notify-" + "0".repeat(64)
  };

  fs.writeFileSync(
    markerFile,
    JSON.stringify(conflict),
    { mode: 0o600 }
  );

  syncDir(dir);

  fenced(readFresh(dir));

  assert.throws(
    () => persistDone(dir, binding)
  );

  assert.deepEqual(
    readJson(markerFile),
    conflict
  );

  pass("CONFLICTING_MARKER_FAILS_CLOSED");

  /* FINAL REPORT */

  assert.equal(checks.length, 10);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_DURABLE_COMPLETION_CANDIDATE",

    passed: checks.length,

    newIntegrationChecks: checks.length,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain: false,

    actualJournalV3: true,

    freshProcessReadback: true,

    durableMarkerCandidateVerified: true,

    startupFenceCandidateVerified: true,

    syntheticReceiptProof: true,

    syntheticEffectProof: true,

    actualSocketCompletionVerified: false,

    actualSqlCompletionVerified: false,

    actualSigkillCompletionVerified: false,

    multiRoomRevisionSafetyVerified: false,

    databaseConnections: 0,

    actualNewBusinessCommits: 0,

    automaticReplay: false,

    productionCutover: false,

    evidenceDir: dir

  }, null, 2));

}

/* ==========================================
   11 - ENTRYPOINT
========================================== */

function main() {

  gate();

  const [mode, dir] = process.argv.slice(2);

  assert.ok(
    [
      "--check",
      "--inspect-fixture"
    ].includes(mode)
  );

  const binding = loadBinding();

  if (mode === "--inspect-fixture") {

    assert.equal(process.argv.length, 4);

    console.log(JSON.stringify(
      inspectStartup(dir, binding)
    ));

    return;

  }

  assert.equal(process.argv.length, 3);

  run(binding);

}

try {

  main();

} catch (error) {

  console.error(
    "[5C.3B.5A FAIL]",
    phase,
    error.code || error.name,
    error.message
  );

  process.exitCode = 1;

} finally {

  if (evidenceDir) {

    console.log(
      "[DURABLE COMPLETION EVIDENCE RETAINED]",
      evidenceDir
    );

  }

}