"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2C.1";

const ROOT = "/opt/render/project/src";

const CANDIDATE =
  "lsp-live-state-journal-candidate.js";

const EXPECTED =
  "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea";

/* ==========================================
   INHERITED SOURCE FINGERPRINTS
========================================== */

const PIN = Object.freeze({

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
    "26e68224afb99dfa156c25025ad24b50b2cc09c233b54a635659ea249e099269"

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
  crypto.createHash("sha256")
    .update(b)
    .digest("hex");

const checks = [];

let phase = "GATE";

/* ==========================================
   STRICT OFFLINE ENVIRONMENT
========================================== */

function gate() {

  assert.equal(process.argv.length, 3);

  assert.ok(

    ["--discover", "--check"]
      .includes(process.argv[2])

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
   SOURCE HELPERS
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

    const at =
      source.indexOf(token, offset);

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
    "[5B.2C.1 SOURCE]",
    name,
    "PASS"
  );

}

/* ==========================================
   MAIN OFFLINE CONTROLLER
========================================== */

function main() {

  gate();

  phase = "PARENT_SOURCE_PINS";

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
      "[PARENT SOURCE PIN]",
      name,
      "MATCH"
    );

  }

  phase = "CANDIDATE_DISCOVERY";

  const bytes = fs.readFileSync(
    path.join(ROOT, CANDIDATE)
  );

  const actual = sha(bytes);

  const source =
    bytes.toString("utf8");

  console.log(
    "[JOURNAL CANDIDATE SHA256]",
    actual
  );

  console.log(
    "[JOURNAL CANDIDATE EXPECTED]",
    EXPECTED
  );

  new vm.Script(source, {
    filename: CANDIDATE
  });

  if (process.argv[2] === "--discover") {

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "JOURNAL_CANDIDATE_DISCOVERED",

      candidateSha256: actual,

      expectedPinMatch:
        actual === EXPECTED,

      candidateCompiledOnly: true,

      candidateExecuted: false,

      databaseConnections: 0,

      businessCommits: 0

    }, null, 2));

    return;

  }

  assert.equal(
    actual,
    EXPECTED,
    "JOURNAL_CANDIDATE_PIN_CHANGED"
  );

  /* 01 — Capability boundary */

  check("JOURNAL_CAPABILITY_BOUNDARY", () => {

    has(

      source,

      "function createJournalLiveState({ fs, path, crypto, dir })",

      "fs.realpathSync(dir) === dir",

      "(info.mode & 0o077) === 0",

      "fs.constants.O_NOFOLLOW",

      "fs.constants.O_NONBLOCK"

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

  /* 02 — Strict JSON parser */

  check("STRICT_JSON_DUPLICATE_KEY_CONTRACT", () => {

    ordered(

      source,

      "const value = JSON.parse(text)",

      "const decoded = JSON.parse(k)",

      "!seen.has(decoded)",

      "seen.add(decoded)"

    );

    has(

      source,

      "LIVE_STATE_DUPLICATE_KEY",

      "LIVE_STATE_DEPTH_LIMIT",

      "LIVE_STATE_UNSUPPORTED_NUMBER",

      "Number.isSafeInteger(n) && String(n) === t",

      'fatal: true'

    );

  });

  /* 03 — Durable journal ordering */

  check("INTENT_DURABLE_BEFORE_MUTATION", () => {

    has(

      source,

      'fs.openSync(p, "wx", 0o600)',

      "fs.writeFileSync(fd, bytes); fs.fsyncSync(fd);"

    );

    ordered(

      source,

      "writeNew(pending, encode(j))",

      "syncDir(); // Durable intent",

      "writeNew(tmp, bytes)",

      "fs.renameSync(tmp, file)",

      "syncDir(); // State durable",

      'archive(j, "NEW")',

      'status: "PERSISTED"'

    );

  });

  /* 04 — Persistent pending fence */

  check("PERSISTENT_PENDING_FENCE_CONTRACT", () => {

    has(

      source,

      "!uncertain && !exists(pending)",

      "LIVE_STATE_RECONCILIATION_REQUIRED",

      "function loadLiveState() { assertClear();",

      "needsReconciliation: () => uncertain || exists(pending)"

    );

    ordered(

      source,

      "function removeRoom(",

      "assertClear();",

      "const current = snapshot();",

      "current.revision === expectedRevision"

    );

  });

  /* 05 — Read-only outcome classification */

  check("OLD_NEW_CONFLICT_CLASSIFICATION", () => {

    has(

      source,

      "current.revision === j.oldRevision && present",

      "current.revision === j.nextRevision && !present",

      'return "CONFLICT"'

    );

    const start =
      source.indexOf("function inspectPending()");

    const end =
      source.indexOf("function reconcilePending(");

    assert.ok(start >= 0 && end > start);

    const inspect =
      source.slice(start, end);

    absent(

      inspect,

      "writeNew(",

      "renameSync(",

      "archive(",

      "removeRoom("

    );

  });

  /* 06 — Explicit reconciliation */

  check("EXPLICIT_RECONCILIATION_NO_REPLAY", () => {

    const start =
      source.indexOf("function reconcilePending(");

    const end =
      source.indexOf("function removeRoom(");

    assert.ok(start >= 0 && end > start);

    const reconcile =
      source.slice(start, end);

    ordered(

      reconcile,

      "uncertain = true",

      "const j = readIntent()",

      "j.id === operationId",

      "const current = snapshot(true)",

      "current.revision === observedRevision",

      "syncDir()",

      "archive(j, outcome)",

      "uncertain = false"

    );

    absent(

      reconcile,

      "removeRoom(",

      "writeNew(",

      "delete current.state"

    );

  });

  /* 07 — Evidence preservation */

  check("JOURNAL_EVIDENCE_AND_UNKNOWN_OUTCOME", () => {

    has(

      source,

      "LIVE_STATE_ARCHIVE_EXISTS",

      "fs.renameSync(pending, dest)",

      "LIVE_STATE_OUTCOME_UNKNOWN",

      "operationId: j.id",

      "oldRevision: j.oldRevision",

      "nextRevision: j.nextRevision"

    );

    absent(

      source,

      "fs.unlinkSync(",

      "fs.rmSync(",

      "fs.truncateSync("

    );

  });

  assert.equal(checks.length, 7);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_DURABLE_JOURNAL_SOURCE_LOCK",

    newSourceChecks: checks.length,

    candidateSha256: actual,

    candidatePinVerified: true,

    inheritedSourcePinsVerified: 6,

    candidateCompiledOnly: true,

    candidateExecuted: false,

    durableJournalRuntimeVerified: false,

    actualProcessRestart: false,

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
    "[5B.2C.1 FAIL]",
    phase,
    error.message
  );

  process.exitCode = 1;

}
