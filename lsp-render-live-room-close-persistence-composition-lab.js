"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3A

   CLOSE ROOM PERSISTENCE SOURCE DISCOVERY

   OFFLINE ONLY
   NO DATABASE CONNECTION
   NO STORAGE MUTATION
   NO APPLICATION BOOT
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3A";

const ROOT = "/opt/render/project/src";

const MEMBERSHIP =
  "lsp-render-live-room-membership-lab.js";

const V2 =
  "lsp-live-state-journal-candidate.js";

const GEN =
  "lsp-render-live-room-persistence-journal-finalization-lab.js";

const FINALIZATION_RUNTIME =
  "lsp-render-live-room-persistence-journal-finalization-runtime-lab.js";

const PIN = Object.freeze({

  "lsp-render-live-room-close-persistence-discovery.js":
    "7586bd4deab0027090e98c334ed8cca8b5547b4db3fc775fbd7a706bf7f644de",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  [MEMBERSHIP]:
    "060d31990575d500a27abb197736570d78de24f4cfa8ca6e42b7babd0bbbdebc",

  "lsp-render-live-room-live-stop-lab.js":
    "7105a528ea9da81682cb3bceaf69621172c4bec814793ab58a17bc017b7ff2bb",

  "lsp-render-live-room-host-recovery-lab.js":
    "14c0daa5162b5c46d55444863f6cebd410135ada8282331aa2467318681c7404",

  [V2]:
    "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea",

  [GEN]:
    "d25932e4b2dc906952dc36bda3b329a8c81eb67432ab67212d3c9127b3796b08",

  [FINALIZATION_RUNTIME]:
    "05676c8afee9be52222e510a38d192c0684a81e1b0c6abc15b6d2b4acdd7140c"

});

const GENERATED = Object.freeze({

  membershipStop:
    "0607775247c64dc5ef24ea98d2acd5008ebba861c746caa05562c57e82d619bf",

  membershipJoin:
    "5258255634170796b00de8387e68ddb8c88330849ab2b4d6042af58b6b2ce697",

  membershipCombined:
    "73745314620c3bcf15034a860ea3c7172a3d909acafcd9e40939d627bf7297f0",

  journalV3:
    "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5"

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

  LSP_WALLET_AUTHORITY:
    "JSON",

  LSP_RUNTIME_WRITER_ENABLED:
    "false",

  LSP_PG_REQUIRED_MANIFEST:
    "10",

  LAB_ADMIN_TOPUP_REPO_SHA:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  LAB_AGENT_HTTP_SHA:
    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

  LAB_AGENT_REALTIME_SHA:
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

let phase = "START";

let captured = null;
let completed = false;

/* ==========================================
   STRICT OFFLINE GATE
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  for (const [key, value] of
    Object.entries(ENV)) {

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
   SOURCE FINGERPRINT
========================================== */

function pinned(name) {

  assert.ok(Object.hasOwn(PIN, name));

  const bytes = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(

    hash(bytes),

    PIN[name],

    "SOURCE_PIN_CHANGED:" + name

  );

  return bytes;

}

function once(source, before, after) {

  assert.equal(

    source.split(before).length,

    2,

    "SOURCE_ANCHOR_CHANGED:" + hash(before)

  );

  return source.replace(
    before,
    () => after
  );

}

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2
  );

  assert.equal(
    source.split(end).length,
    2
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}

function printSource(name, source) {

  console.log(
    "\n========== BEGIN " + name + " =========="
  );

  console.log("[SHA256]", hash(source));

  console.log(source);

  console.log(
    "========== END " + name + " ==========\n"
  );

}

/* ==========================================
   REGENERATE PINNED JOURNAL V3

   Do not instantiate storage.
   Do not call removeRoom.
========================================== */

function buildJournalV3() {

  phase = "JOURNAL_V3_SOURCE";

  const mod = { exports: {} };

  vm.compileFunction(

    pinned(GEN).toString("utf8"),

    ["require", "module", "__dirname"]

  )(require, mod, ROOT);

  assert.equal(

    typeof mod.exports.buildCandidate,

    "function"

  );

  const source = mod.exports.buildCandidate(
    pinned(V2)
  );

  assert.equal(

    hash(source),

    GENERATED.journalV3,

    "JOURNAL_V3_GENERATED_PIN_CHANGED"

  );

  vm.compileFunction(source, ["module"]);

  console.log(
    "[JOURNAL V3 GENERATED PIN] MATCH"
  );

  return source;

}

/* ==========================================
   CAPTURE ACTUAL MEMBERSHIP SOURCE

   Modify controller source in memory only.
   Inherited --check mode remains unchanged.
========================================== */

function captureMembership() {

  phase = "MEMBERSHIP_SOURCE";

  let source = pinned(MEMBERSHIP)
    .toString("utf8");

  source = once(

    source,

    "  m.prepareMembership =\n    prepareMembership;",

    `  m.prepareMembership = (recovery, stopSource) => {

    prepareMembership(recovery, stopSource);

    module.captureSources(

      stopCandidate,

      joinCandidate

    );

  };`

  );

  new vm.Script(Module.wrap(source));

  const filename =
    path.join(ROOT, MEMBERSHIP);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths = Module._nodeModulePaths(ROOT);

  m.captureSources = (stop, join) => {

    assert.equal(captured, null);

    assert.equal(typeof stop, "string");
    assert.equal(typeof join, "string");

    assert.equal(

      hash(stop),

      GENERATED.membershipStop,

      "MEMBERSHIP_STOP_PIN_CHANGED"

    );

    assert.equal(

      hash(join),

      GENERATED.membershipJoin,

      "MEMBERSHIP_JOIN_PIN_CHANGED"

    );

    assert.equal(

      hash(JSON.stringify([stop, join])),

      GENERATED.membershipCombined,

      "MEMBERSHIP_COMBINED_PIN_CHANGED"

    );

    captured = Object.freeze({
      stop,
      join
    });

  };

  m._compile(source, filename);

  assert.equal(
    process.exitCode || 0,
    0
  );

  assert.ok(
    captured,
    "MEMBERSHIP_SOURCE_NOT_CAPTURED"
  );

  console.log(
    "[MEMBERSHIP GENERATED SOURCES] MATCH"
  );

  return captured;

}

/* ==========================================
   ACTUAL CLOSE ROOM SOURCE DISCOVERY
========================================== */

function discover(journal, membership) {

  phase = "CLOSE_ROOM_DISCOVERY";

  const close = section(

    membership.stop,

    'function closeRoom(roomId, reason = "host_left") {',

    'socket.on("live-stop", (data = {}) => {'

  );

  const stop = section(

    membership.stop,

    'socket.on("live-stop", (data = {}) => {',

    "return closeRoom;"

  );

  printSource(
    "ACTUAL_MEMBERSHIP_CLOSE_ROOM",
    close
  );

  printSource(
    "ACTUAL_MEMBERSHIP_LIVE_STOP",
    stop
  );

  printSource(
    "ACTUAL_GENERATED_JOURNAL_V3",
    journal
  );

  /*
   * Inspect existing closing-room fences.
   */

  const joinLines =
    membership.join.split("\n");

  const indices = new Set();

  for (let i = 0; i < joinLines.length; i++) {

    if (

      /lspLifecycleClosing|room_closing/
        .test(joinLines[i])

    ) {

      for (

        let n = Math.max(0, i - 8);

        n <= Math.min(
          joinLines.length - 1,
          i + 8
        );

        n++

      ) {

        indices.add(n);

      }

    }

  }

  console.log(
    "\n========== JOIN FENCE REFERENCES =========="
  );

  for (const i of [...indices].sort((a, b) => a - b)) {

    console.log(
      `${i + 1}: ${joinLines[i]}`
    );

  }

  /*
   * Inspect production source references.
   * Read only. Never execute server.js.
   */

  const serverLines = pinned("server.js")
    .toString("utf8")
    .split("\n");

  console.log(
    "\n========== SERVER BOUNDARY REFERENCES =========="
  );

  for (let i = 0; i < serverLines.length; i++) {

    if (

      /\b(?:closeRoom|loadLiveState|saveLiveState)\s*\(/
        .test(serverLines[i])

    ) {

      console.log(
        `${i + 1}: ${serverLines[i]}`
      );

    }

  }

}

/* ==========================================
   MAIN
========================================== */



/* ==========================================
   5B.3A - CLOSE PERSISTENCE COMPOSITION

   Preserve locked Membership 4B.

   Storage capability:
     lspCloseStore

   Trusted generation admission:
     lspCloseAdmissions

   No storage execution in this checkpoint.
========================================== */

const CLOSE_SOURCE_PIN = Object.freeze({

  originalClose:
    "9e03b4bc5cd26abfaf6ee359475e7dcb9c85e8d6f0b73ec0d5283f3e0e0a0f23",

  originalStop:
    "02003931a07cb3c74be65e7ca86e86d72778595985559bcc2903e101b824bdb9",

  generatedClose:
    "d4f0d8899ddc9476e03ce5dd433f0feafdaa2cbc12967ddadc3b0c1cc0775a6a",

  generatedStop:
    "028fcdb86c3260b799a36af2375f5e27120fa9588a0da44c3aacae99fda32e70"

});

function composeClosePersistence(journal, membership) {

  phase = "CLOSE_PERSISTENCE_COMPOSITION";

  assert.equal(
    hash(journal),
    GENERATED.journalV3
  );

  assert.equal(
    hash(membership.stop),
    GENERATED.membershipStop
  );

  assert.equal(
    hash(membership.join),
    GENERATED.membershipJoin
  );

  const originalClose = section(

    membership.stop,

    'function closeRoom(roomId, reason = "host_left") {',

    'socket.on("live-stop", (data = {}) => {'

  );

  const originalStop = section(

    membership.stop,

    'socket.on("live-stop", (data = {}) => {',

    "return closeRoom;"

  );

  assert.equal(
    hash(originalClose),
    CLOSE_SOURCE_PIN.originalClose
  );

  assert.equal(
    hash(originalStop),
    CLOSE_SOURCE_PIN.originalStop
  );

  let close = originalClose;
  let stop = originalStop;

  /* ========================================
     01 - CONTROLLED POST-PERSISTENCE CALLBACK
  ======================================== */

  close = once(

    close,

    'function closeRoom(roomId, reason = "host_left") {',

    'function closeRoom(roomId, reason = "host_left", afterPersistence = null) {'

  );

  /* ========================================
     02 - PERSISTENCE BEFORE SIDE EFFECTS
  ======================================== */

  close = once(

    close,

    '  room.lspLifecycleClosing = true;',

    `  room.lspLifecycleClosing = true;

  try {
    const deny = code => { throw Object.assign(new Error(code), { code }); };
    const admission = lspCloseAdmissions.get(roomId);
    if (!admission || admission.room !== room ||
        rooms.get(roomId) !== room ||
        admission.ownerUid !== room.ownerUid ||
        admission.liveStartTs !== room.liveStartTs ||
        typeof room.ownerUid !== "string" || !room.ownerUid ||
        !Number.isSafeInteger(room.liveStartTs) || room.liveStartTs <= 0) {
      deny("LIVE_CLOSE_GENERATION_UNVERIFIED");
    }

    const current = lspCloseStore.loadLiveState();
    if (current.revision !== admission.revision) {
      deny("LIVE_STATE_REVISION_CONFLICT");
    }
    if (!Object.hasOwn(current.state, roomId)) {
      deny("LIVE_CLOSE_ABSENCE_UNVERIFIED");
    }
    const entry = current.state[roomId];
    if (entry.ownerUid !== admission.ownerUid ||
        entry.liveStartTs !== admission.liveStartTs) {
      deny("LIVE_CLOSE_GENERATION_MISMATCH");
    }
    const proof = lspCloseStore.removeRoom(roomId, admission.revision);
    if (proof.status !== "PERSISTED" ||
        !/^[a-f0-9-]{36}$/.test(proof.operationId || "") ||
        !/^[a-f0-9]{64}$/.test(proof.revision || "") ||
        proof.revision === admission.revision) {
      deny("LIVE_CLOSE_PERSISTENCE_UNCONFIRMED");
    }
    room.lspClosePersistenceProof = Object.freeze({
      operationId: proof.operationId,
      oldRevision: admission.revision,
      revision: proof.revision
    });
    if (rooms.get(roomId) !== room) {
      deny("LIVE_CLOSE_GENERATION_CHANGED");
    }
    if (afterPersistence !== null) afterPersistence();`

  );

  /* ========================================
     03 - REMOVE LEGACY WHOLE-FILE WRITE
  ======================================== */

  close = once(

    close,

    '  // 💾 xóa live_state\n  const state = loadLiveState();\n  delete state[roomId];\n  saveLiveState(state);\n',

    ''

  );

  /* ========================================
     04 - RETAIN UNKNOWN OUTCOME EVIDENCE
  ======================================== */

  close = once(

    close,

    '}, 1000);\n\n}',

    `}, 1000);

    return true;
  } catch (error) {
    room.lspCloseFailure = Object.freeze({
      code: error.code || error.name || "LIVE_CLOSE_FAILED",
      operationId: error.operationId || room.lspClosePersistenceProof?.operationId || null,
      oldRevision: error.oldRevision || room.lspClosePersistenceProof?.oldRevision || null,
      nextRevision: error.nextRevision || room.lspClosePersistenceProof?.revision || null
    });
    return false;
  }
}`

  );

  /* ========================================
     05 - DEFER PK AND HOST SIDE EFFECTS
  ======================================== */

  const pk = `const currentPk = pkMatches.get(normRoomId(roomId));

if (currentPk) {
  pkFinish(currentPk, "host_stopped");
}

pkClearInvitesFor(normRoomId(roomId));`;

  stop = once(

    stop,

    pk,

    '  if (room.lspLifecycleClosing === true) return;'

  );

  stop = once(

    stop,

    ' // ⛔ dừng live',

    `  closeRoom(roomId, "host_stop", () => {
${pk}

 // ⛔ dừng live`

  );

  stop = once(

    stop,

    '  closeRoom(roomId, "host_stop");',

    '  });'

  );

  /* ========================================
     06 - INDEPENDENT OVERLAY SOURCE LOCK
  ======================================== */

  assert.equal(

    hash(close),

    CLOSE_SOURCE_PIN.generatedClose,

    "GENERATED_CLOSE_PERSISTENCE_PIN_CHANGED"

  );

  console.log(
    "[CLOSE PERSISTENCE OVERLAY] PIN MATCH"
  );

  assert.equal(

    hash(stop),

    CLOSE_SOURCE_PIN.generatedStop,

    "GENERATED_LIVE_STOP_PIN_CHANGED"

  );

  console.log(
    "[LIVE STOP PERSISTENCE OVERLAY] PIN MATCH"
  );

  /* ========================================
     07 - RECOMPOSE LOCKED MEMBERSHIP PROGRAM
  ======================================== */

  let candidate = once(

    membership.stop,

    originalClose,

    close

  );

  candidate = once(

    candidate,

    originalStop,

    stop

  );

  assert.ok(

    !/\b(?:loadLiveState|saveLiveState)\s*\(/
      .test(
        candidate.replace(
          "lspCloseStore.loadLiveState()",
          ""
        )
      ),

    "LEGACY_STORAGE_BOUNDARY_REMAINS"

  );

  assert.equal(

    candidate.split(
      "lspCloseStore.removeRoom("
    ).length,

    2,

    "PERSISTENCE_MUTATION_NOT_UNIQUE"

  );

  assert.equal(

    hash(membership.join),

    GENERATED.membershipJoin

  );

  vm.compileFunction(

    candidate,

    [
      "lspCloseStore",
      "lspCloseAdmissions"
    ]

  );

  vm.compileFunction(
    membership.join
  );

  console.log(
    "[CLOSE PERSISTENCE COMPOSITION] SYNTAX PASS"
  );

  const candidateSha = hash(candidate);

  const combinedSha = hash(

    JSON.stringify([
      candidate,
      membership.join
    ])

  );

  console.log(
    "[CLOSE OVERLAY SHA256]",
    hash(close)
  );

  console.log(
    "[LIVE STOP OVERLAY SHA256]",
    hash(stop)
  );

  console.log(
    "[CLOSE PERSISTENCE PROGRAM SHA256]",
    candidateSha
  );

  console.log(
    "[CLOSE PERSISTENCE COMBINED SHA256]",
    combinedSha
  );

  return Object.freeze({

    stop: candidate,

    join: membership.join,

    candidateSha,

    combinedSha

  });

}




function main() {

  phase = "GATE";

  gate();

  console.log("[OFFLINE GATE] PASS");

  phase = "SOURCE_PINS";

  for (const name of Object.keys(PIN)) {

    pinned(name);

    console.log(
      "[SOURCE PIN]",
      name,
      "MATCH"
    );

  }

  const journal = buildJournalV3();

  const membership = captureMembership();

  const candidate = composeClosePersistence(
    journal,
    membership
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_CLOSE_PERSISTENCE_OVERLAY_COMPOSITION",

    originalMembershipSha256:
      GENERATED.membershipCombined,

    journalV3Sha256:
      GENERATED.journalV3,

    closeOverlaySha256:
      CLOSE_SOURCE_PIN.generatedClose,

    liveStopOverlaySha256:
      CLOSE_SOURCE_PIN.generatedStop,

    generatedProgramSha256:
      candidate.candidateSha,

    generatedCombinedSha256:
      candidate.combinedSha,

    closePersistenceOverlayGenerated: true,

    closePersistenceOverlayLocked: true,

    fullProgramFingerprintLocked: false,

    membershipJoinPreserved: true,

    legacyStorageBoundaryRemoved: true,

    persistenceBeforeSideEffects: true,

    generationAdmissionRequired: true,

    revisionCheckRequired: true,

    unverifiedAbsenceAccepted: false,

    unknownOutcomeEvidenceRetained: true,

    automaticReplay: false,

    newIntegrationChecks: 0,

    newPreflightChecks: 3,

    inheritedRegressionCountedAgain: false,

    actualStorageRuntimeExecuted: false,

    actualSocketTransport: false,

    actualNotificationWriter: false,

    actualPkSettlement: false,

    reconciliationRuntimeVerified: false,

    storageMutation: false,

    databaseConnections: 0,

    newBusinessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

  completed = true;

}




process.once("beforeExit", () => {

  if (!completed) {

    process.exitCode = 1;

  }

});

try {

  main();

} catch (error) {

  console.error(

   "[5B.3A COMPOSITION FAIL]",

    phase,

    error.stack || error.message

  );

  process.exitCode = 1;

}
