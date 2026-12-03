
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2A

   ATOMIC LIVE STATE PERSISTENCE
   SOURCE DISCOVERY & LOCK

   COMPILE ONLY
   NO DATABASE
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2A";

const ROOT = "/opt/render/project/src";

const CANDIDATE =
  "lsp-live-state-atomic-candidate.js";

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

  "lsp-render-live-room-persistence-baseline-lab.js":
    "d820a53611fe8e378765acc478a0f7bf61765550f0e3336feb10aaa34d9a72c8",

  legacyStorage:
    "e51ef631c1e38497c43d7ae710b218b56150a27e056eafd27fb8fec07e4bfb12",

  legacyCandidate:
    "d3f37e832d1326f24f414a120eee43ac6cf694f12173dfbe112bda9257a0c31b",

  restore:
    "965989b8bbfb6646fd3bebae470f6bad2216839be78f9bddf0563751f8f002fa",

  atomicCandidate:
    "94c38829d4e398bb015ed3756126b3db973d8115cee5da550f5b617119f51908"

});

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const checks = [];

let phase = "GATE";

/* ==========================================
   ENVIRONMENT GATE
========================================== */

function gate() {

  assert.equal(process.argv.length, 3);

  assert.ok(

    ["--discover", "--check"]
      .includes(process.argv[2]),

    "INVALID_MODE"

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

}

/* ==========================================
   SOURCE HELPERS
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

  console.log(

    "[PARENT SOURCE PIN]",

    name,

    "MATCH"

  );

  return bytes.toString("utf8");

}

function has(source, ...tokens) {

  for (const token of tokens) {

    assert.ok(

      source.includes(token),

      "SOURCE_TOKEN_MISSING:" + token

    );

  }

}

function absent(source, ...tokens) {

  for (const token of tokens) {

    assert.ok(

      !source.includes(token),

      "UNEXPECTED_SOURCE_TOKEN:" + token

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

      "SOURCE_ORDER_MISMATCH:" + token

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

    "[5B.2A SOURCE]",

    name,

    "PASS"

  );

}

/* ==========================================
   VERIFY INHERITED EVIDENCE

   No inherited test execution.
========================================== */

function verifyParents() {

  const s = pinned("server.js");

  pinned(
    "lsp-render-live-room-persistence-audit.js"
  );

  pinned(
    "lsp-render-live-room-persistence-baseline-lab.js"
  );

  const lines = s.split("\n");

  const slice = (a, b) =>
    lines.slice(a - 1, b).join("\n") + "\n";

  const legacy = slice(1917, 1932);

  assert.equal(
    sha(legacy),
    PIN.legacyStorage
  );

  assert.equal(

    sha(

      legacy +

      "\nreturn { loadLiveState, saveLiveState };\n"

    ),

    PIN.legacyCandidate

  );

  assert.equal(

    sha(slice(31939, 31961)),

    PIN.restore

  );

  console.log(
    "[INHERITED STORAGE EVIDENCE] MATCH"
  );

}

/* ==========================================
   OFFLINE CANDIDATE PREPARATION
========================================== */

function main() {

  gate();

  phase = "PARENT_SOURCE_PINS";

  verifyParents();

  phase = "CANDIDATE_DISCOVERY";

  const bytes = fs.readFileSync(

    path.join(ROOT, CANDIDATE)

  );

  const actual = sha(bytes);

  const source = bytes.toString("utf8");

  console.log(

    "[ATOMIC CANDIDATE SHA256]",

    actual

  );

  console.log(

    "[ATOMIC CANDIDATE EXPECTED]",

    PIN.atomicCandidate

  );

  /*
   * Compile only.
   * Never evaluate the script.
   */

  new vm.Script(source, {

    filename: CANDIDATE

  });

  if (process.argv[2] === "--discover") {

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "ATOMIC_CANDIDATE_DISCOVERED",

      candidateSha256: actual,

      expectedPinMatch:
        actual === PIN.atomicCandidate,

      candidateCompiledOnly: true,

      candidateExecuted: false,

      databaseConnections: 0,

      businessCommits: 0

    }, null, 2));

    return;

  }

  assert.equal(

    actual,

    PIN.atomicCandidate,

    "ATOMIC_CANDIDATE_PIN_CHANGED"

  );

  /* ========================================
     01 - CAPABILITY BOUNDARY
  ======================================== */

  check("ATOMIC_SOURCE_CAPABILITY_BOUNDARY", () => {

    has(

      source,

      "function createAtomicLiveState({ fs, path, crypto, dir })",

      'path.join(dir, "live_state.json")',

      "module.exports = Object.freeze({ createAtomicLiveState })"

    );

    absent(

      source,

      "require(",

      "process.env",

      "/opt/render/project/data",

      "users.json",

      "setTimeout(",

      "setInterval("

    );

  });

  /* ========================================
     02 - STRICT READ CONTRACT
  ======================================== */

  check("STRICT_READ_AND_STRUCTURE_CONTRACT", () => {

    has(

      source,

      "fs.constants.O_NOFOLLOW",

      "fs.constants.O_NONBLOCK",

      "fs.fstatSync(fd).isFile()",

      "LIVE_STATE_MISSING",

      "LIVE_STATE_READ_FAILED",

      "LIVE_STATE_INVALID_JSON",

      "LIVE_STATE_INVALID_STRUCTURE",

      "LIVE_STATE_UNSAFE_NUMBER",

      'fatal: true'

    );

    absent(

      source,

      "return {};"

    );

  });

  /* ========================================
     03 - SNAPSHOT REVISION & REMOVE ONLY
  ======================================== */

  check("REVISION_AND_REMOVE_ONLY_CONTRACT", () => {

    ordered(

      source,

      "const { state, revision } = loadLiveState();",

      "revision !== expectedRevision",

      "Object.hasOwn(state, roomId)",

      "delete state[roomId];",

      "const nextRevision = hash(bytes);"

    );

    has(

      source,

      "LIVE_STATE_REVISION_CONFLICT",

      'status: "ALREADY_ABSENT"'

    );

  });

  /* ========================================
     04 - DURABLE REPLACEMENT ORDER
  ======================================== */

  check("ATOMIC_REPLACE_FSYNC_ORDER", () => {

    ordered(

      source,

      'fs.openSync(tmp, "wx", 0o600)',

      "fs.writeFileSync(fd, bytes)",

      "fs.fsyncSync(fd)",

      "fs.closeSync(closingFd)",

      "renameAttempted = true",

      "fs.renameSync(tmp, file)",

      "fs.fsyncSync(dirFd)"

    );

    absent(

      source,

      "fs.writeFileSync(file,"

    );

  });

  /* ========================================
     05 - UNKNOWN OUTCOME FENCE
  ======================================== */

  check("UNKNOWN_OUTCOME_FENCE_CONTRACT", () => {

    ordered(

      source,

      "if (uncertain)",

      "LIVE_STATE_RECONCILIATION_REQUIRED",

      "renameAttempted = true",

      "if (renameAttempted)",

      "uncertain = true",

      "LIVE_STATE_OUTCOME_UNKNOWN",

      "expectedRevision, nextRevision"

    );

    has(

      source,

      "LIVE_STATE_WRITE_NOT_APPLIED",

      "needsReconciliation: () => uncertain"

    );

  });

  /* ========================================
     06 - CLEANUP & CONFIRMED RESULT
  ======================================== */

  check("TEMP_CLEANUP_AND_CONFIRMED_RESULT", () => {

    has(

      source,

      "if (owned && !renameAttempted)",

      "fs.unlinkSync(tmp)"

    );

    ordered(

      source,

      "fs.renameSync(tmp, file)",

      "fs.fsyncSync(dirFd)",

      'status: "PERSISTED"'

    );

    absent(

      source,

      "fs.unlinkSync(file)",

      "fs.rmSync("

    );

  });

  assert.equal(
    checks.length,
    6
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ATOMIC_PERSISTENCE_SOURCE_LOCK",

    newSourceChecks: checks.length,

    candidateSha256: actual,

    candidatePinVerified: true,

    inheritedEvidenceVerified: true,

    candidateCompiledOnly: true,

    candidateExecuted: false,

    filesystemFaultSuitePassed: false,

    closeRoomIntegrationCompleted: false,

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

    "[5B.2A FAIL]",

    phase,

    error.message

  );

  process.exitCode = 1;

}
