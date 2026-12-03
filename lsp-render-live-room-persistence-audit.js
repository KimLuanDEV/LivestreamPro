
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5A

   PERSISTENCE SOURCE & DEPENDENCY AUDIT

   OFFLINE SOURCE ONLY
   NO DATABASE CONNECTION
   NO BUSINESS COMMIT
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5A";

const ROOT = "/opt/render/project/src";

/* ==========================================
   STRICT ISOLATED ENVIRONMENT
========================================== */

const ENV = {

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

};

/* ==========================================
   EXACT SOURCE FINGERPRINT REGISTRY
========================================== */

const PIN = {

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-live-room-host-recovery-lab.js":
    "14c0daa5162b5c46d55444863f6cebd410135ada8282331aa2467318681c7404",

  "lsp-render-live-room-live-stop-lab.js":
    "7105a528ea9da81682cb3bceaf69621172c4bec814793ab58a17bc017b7ff2bb",

  "lsp-render-live-room-membership-lab.js":
    "060d31990575d500a27abb197736570d78de24f4cfa8ca6e42b7babd0bbbdebc",

  "lsp-content-writer.js":
    "53d190cc295d6c1d1aebefe13e3cb063e6e3d856772b628dd43186a442ba618b",

  "lsp-pk-runtime.js":
    "22889ce0d02c5010974ec5d682c3cbf4f5efb60c3d21c5c5bd3715fe71a5897b",

  "lsp-runtime-transaction.js":
    "e0cdf91b163ff61b4f454782377611afec98c6bc2be22fce795bacc882189014"

};

/* ==========================================
   LOCKED STORAGE SOURCE

   Discovered from the pinned server.js.

   Candidate compiled only.
   Never executed in 5A.
========================================== */

const STORAGE_PIN =
  "e51ef631c1e38497c43d7ae710b218b56150a27e056eafd27fb8fec07e4bfb12";

const STORAGE_CANDIDATE_PIN =
  "d3f37e832d1326f24f414a120eee43ac6cf694f12173dfbe112bda9257a0c31b";

const sha = data =>
  crypto.createHash("sha256")
    .update(data)
    .digest("hex");

const checks = [];

let phase = "ENVIRONMENT";

/* ==========================================
   SOURCE AUDIT HELPERS
========================================== */

function has(source, ...tokens) {

  for (const token of tokens) {

    assert.ok(
      source.includes(token),
      "MISSING_TOKEN:" + token
    );

  }

}

function absent(source, ...tokens) {

  for (const token of tokens) {

    assert.ok(
      !source.includes(token),
      "UNEXPECTED_TOKEN:" + token
    );

  }

}

function ordered(source, ...tokens) {

  let offset = 0;

  for (const token of tokens) {

    const at = source.indexOf(
      token,
      offset
    );

    assert.ok(
      at >= 0,
      "ORDER_MISMATCH:" + token
    );

    offset = at + token.length;

  }

}

function check(name, fn) {

  phase = name;

  assert.ok(!checks.includes(name));

  fn();

  checks.push(name);

  console.log(
    "[5A SOURCE AUDIT]",
    name,
    "PASS"
  );

}

/* ==========================================
   EXACT RAW BYTE VERIFICATION

   No normalization.
   No automatic pin replacement.
========================================== */

function readPinned(name) {

  const bytes = fs.readFileSync(
    path.join(ROOT, name)
  );

  const actual = sha(bytes);

  console.log(
    "[SOURCE SHA256]",
    name,
    actual
  );

  assert.equal(
    actual,
    PIN[name],
    "SOURCE_PIN_CHANGED:" + name
  );

  return bytes.toString("utf8");

}

/* ==========================================
   MAIN OFFLINE AUDIT
========================================== */

function main() {

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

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

  phase = "SOURCE_PINS";

  const files = Object.fromEntries(

    Object.keys(PIN).map(name => [

      name,
      readPinned(name)

    ])

  );

  const s = files["server.js"];

  const recovery =
    files["lsp-render-live-room-host-recovery-lab.js"];

  const stopLab =
    files["lsp-render-live-room-live-stop-lab.js"];

  const writer =
    files["lsp-content-writer.js"];

  const adapter =
    files["lsp-pk-runtime.js"];

  const repo =
    files["lsp-runtime-transaction.js"];

  /*
   * Exact line inventory.
   *
   * Safe because the complete server.js
   * fingerprint has already been verified.
   */

  const lines = s.split("\n");

  const slice = (a, b) =>
    lines.slice(a - 1, b).join("\n") + "\n";

  const storage = slice(1917, 1932);
  const restore = slice(31939, 31961);
  const close = slice(33595, 33653);
  const stop = slice(40526, 40567);
  const notify = slice(22706, 22791);
  const finalize = slice(21642, 21769);
  const finish = slice(21896, 21956);
  const voice = slice(20807, 20813);
  const invites = slice(20867, 20883);
  const media = slice(20904, 20943);

  const candidate =

    storage +

    "\nreturn { loadLiveState, saveLiveState };\n";

  /* ========================================
     01 — STORAGE SCOPE
  ======================================== */

  check("LIVE_STATE_SCOPE", () => {

    has(
      s,
      'const LIVE_STATE_FILE = path.join("/opt/render/project/data", "live_state.json");'
    );

    absent(
      storage,
      "USERS_FILE",
      "loadUsers(",
      "saveUsers(",
      "lspWalletAuthority",
      "process.env"
    );

    assert.equal(
      sha(storage),
      STORAGE_PIN
    );

  });

  /* ========================================
     02 — READ FAILURE BEHAVIOR
  ======================================== */

  check("LOAD_ERROR_FALLBACK_OBSERVED", () => {

    has(

      storage,

      "fs.existsSync(LIVE_STATE_FILE)",

      'JSON.parse(fs.readFileSync(LIVE_STATE_FILE, "utf8"))',

      "} catch {\n    return {};"

    );

  });

  /* ========================================
     03 — WRITE FAILURE BEHAVIOR
  ======================================== */

  check("WRITE_ERROR_SWALLOWED_OBSERVED", () => {

    has(

      storage,

      "fs.writeFileSync(LIVE_STATE_FILE",

      'console.error("Save live state failed:", e)'

    );

    absent(

      storage,

      "fs.renameSync",
      "fs.fsyncSync",
      "throw e",
      "return true"

    );

  });

  /* ========================================
     04 — RESTART & CALLSITE INVENTORY
  ======================================== */

  check("RESTORE_AND_CALLSITE_INVENTORY", () => {

    has(

      restore,

      "const persisted = loadLiveState();",

      "rooms.set(roomId",

      "hostProfile: null",

      "liveStartTs: null"

    );

    assert.equal(
      [...s.matchAll(/\bloadLiveState\s*\(/g)].length,
      4
    );

    assert.equal(
      [...s.matchAll(/\bsaveLiveState\s*\(/g)].length,
      3
    );

  });

  /* ========================================
     05 — LEGACY DUPLICATE STORAGE MUTATION
  ======================================== */

  check("ORIGINAL_DOUBLE_WRITE_AND_OVERLAY_DEDUP", () => {

    ordered(

      stop,

      "loadLiveState()",

      "saveLiveState(state)",

      'closeRoom(roomId, "host_stop")'

    );

    has(
      close,
      "saveLiveState(state)"
    );

    has(

      recovery,

      "closeRoom owns live state deletion.",

      "Remove duplicate storage mutation."

    );

    has(
      stopLab,
      "Controlled persistence boundary."
    );

  });

  /* ========================================
     06 — CLOSE SIDE EFFECT ORDER
  ======================================== */

  check("CLOSE_SIDE_EFFECT_ORDER_AND_ENTRYPOINTS", () => {

    ordered(

      close,

      "clearSfuVoiceRoom(roomId)",

      "pushNotify(",

      "loadLiveState()",

      "saveLiveState(state)",

      'emit("room-closed"',

      "rooms.delete(roomId)"

    );

    absent(

      close,

      "pkFinish(",

      "pkClearInvitesFor("

    );

    has(

      s,

      'closeRoom(rid, "admin_closed")',

      'closeRoom(roomId, "host_timeout")'

    );

  });

  /* ========================================
     07 — NOTIFICATION DISPATCH CONTRACT
  ======================================== */

  check("NOTIFICATION_ASYNC_ACK_AND_EVENT_ID", () => {

    has(

      notify,

      "lspContentStorageSqlSelected()",

      "lspAppendLegacyNotification(",

      "void (async () =>",

      "eventId: crypto.randomUUID()",

      "result.committed && authorized()",

      "return true;"

    );

  });

  /* ========================================
     08 — ACTUAL WRITER SOURCE CONTRACT

     Source audit only.
     No writer is initialized.
  ======================================== */

  check("NOTIFICATION_WRITER_TRANSACTION_CONTRACT", () => {

    has(

      writer,

      "async function appendNotification(",

      "eventId",

      '"notify-" +',

      "lsp_runtime.write_inbox_item_v1",

      "outcome.replayed",

      "CONTENT_COMMIT_OUTCOME_UNKNOWN",

      "wallet.cutoverReady === true",

      'client.query("COMMIT")'

    );

  });

  /* ========================================
     09 — PK ASYNC CLOSE BRIDGE
  ======================================== */

  check("PK_ASYNC_CLOSE_BRIDGE", () => {

    ordered(

      stop,

      'pkFinish(currentPk, "host_stopped")',

      'closeRoom(roomId, "host_stop")'

    );

    has(

      finish,

      "return lspFinalizeSqlPkMatch(",

      "void pkRevokePeerParticipants(match)"

    );

    has(

      s,

      "async function lspFinishSqlPkRound(",

      ".settlePkRound(roundId)",

      ".cancelPkRound(roundId, reason)"

    );

    has(

      adapter,

      "repo.settlePkRound(roundId)",

      "repo.cancelPkRound("

    );

  });

  /* ========================================
     10 — PK RECEIPT & RECOVERY CONTRACT
  ======================================== */

  check("PK_RECEIPT_AND_RECOVERY_CONTRACT", () => {

    has(

      repo,

      "async function finishPkRound(",

      "await lockPkRound(client, roundId)",

      "receipt: state.settled",

      '"pk.round.settle"',

      "async function listUnsettledPkRounds(",

      "INVALID_PK_CANCEL_REASON"

    );

    has(

      s,

      "async function lspRecoverSqlPkRounds()",

      "repository.listUnsettledPkRounds(100)"

    );

  });

  /* ========================================
     11 — UNKNOWN COMMIT RETRY GAP

     PASS = existing gap confirmed.
     NOT = retry gap fixed.
  ======================================== */

  check("PK_UNKNOWN_COMMIT_RETRY_GAP", () => {

    has(

      repo,

      'unknown.code = "COMMIT_OUTCOME_UNKNOWN"'

    );

    ordered(

      finalize,

      "await lspFinishSqlPkRound(",

      "} catch (error) {",

      "match.timer = setTimeout(",

      "() => void lspFinalizeSqlPkMatch(",

      "2000"

    );

    absent(

      finalize,

      "COMMIT_OUTCOME_UNKNOWN"

    );

  });

  /* ========================================
     12 — VOICE, INVITE & MEDIA BOUNDARIES
  ======================================== */

  check("VOICE_INVITES_MEDIA_AND_GENERATION_BOUNDARY", () => {

    has(

      voice,

      "sfuVoiceRooms.delete(id)",

      'emit("sfu:voice:ended")'

    );

    absent(

      voice,

      "removeParticipant",

      "deleteRoom"

    );

    has(

      invites,

      "pkInvites.delete(id)",

      'emit("sfu:pk:cancelled")'

    );

    has(

      media,

      "await client.removeParticipant(",

      "Promise.allSettled(tasks)"

    );

    has(

      finish,

      "pkMatches.delete(id)"

    );

  });

  /* ========================================
     LOCK FUTURE STORAGE CANDIDATE

     Compile only.
     Do not invoke generated function.
  ======================================== */

  phase = "STORAGE_CANDIDATE_LOCK";

  assert.equal(

    sha(candidate),

    STORAGE_CANDIDATE_PIN

  );

  vm.compileFunction(

    candidate,

    [

      "fs",

      "LIVE_STATE_FILE",

      "console"

    ]

  );

  assert.equal(checks.length, 12);

  /* ========================================
     FINAL SOURCE AUDIT REPORT
  ======================================== */

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_PERSISTENCE_SOURCE_DEPENDENCY_AUDIT",

    newSourceChecks:
      checks.length,

    sourcePinsVerified: 7,

    storageSourceSha256:
      sha(storage),

    storageCandidateSha256:
      sha(candidate),

    candidateCompiledOnly: true,

    knownGapsOpen: true,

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

    "[5A FAIL]",

    phase,

    error.message

  );

  process.exitCode = 1;

}
