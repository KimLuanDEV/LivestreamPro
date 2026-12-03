"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.2C.3A";

const ROOT = "/opt/render/project/src";

const V2 =
  "lsp-live-state-journal-candidate.js";

const V2_PIN =
  "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea";

const V3_PIN =
  "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5";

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

  [V2]: V2_PIN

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
   V3 EXACT SOURCE GENERATION

   Source transformation only.
   No storage execution.
========================================== */

function buildCandidate(bytes) {
  assert.equal(sha(bytes), V2_PIN, "V2_PIN_CHANGED");
  let source = bytes.toString("utf8");
  function once(before, after) {
    assert.equal(source.split(before).length, 2,
      "OVERLAY_ANCHOR_CHANGED:" + sha(before));
    source = source.replace(before, () => after);
  }
  once("// 5B.2C.1 - isolated candidate, single writer, private directory.",
    "// 5B.2C.3A - V3 durable archive, single writer, private directory.");
  once("function createJournalLiveState({ fs, path, crypto, dir }) {",
    "function createJournalLiveStateV3({ fs, path, crypto, dir }) {");
  once(`  function assertClear() {
    ensure(!uncertain && !exists(pending), "LIVE_STATE_RECONCILIATION_REQUIRED");
  }`, `  function assertClear() {
    ensure(!uncertain && !exists(pending), "LIVE_STATE_RECONCILIATION_REQUIRED");
    // Stabilize the visible directory namespace before admitting new work.
    syncDir();
    ensure(!exists(pending), "LIVE_STATE_RECONCILIATION_REQUIRED");
  }`);
  once(`  function readIntent() {
    const j = parse(read(pending));`, `  function readIntent(p = pending, sync = false) {
    const j = parse(read(p, sync));`);
  once(`  function archive(j, outcome) {
    const dest = path.join(dir, \`.live-state-intent-\${j.id}-\${outcome}.json\`);
    ensure(!exists(dest), "LIVE_STATE_ARCHIVE_EXISTS");
    fs.renameSync(pending, dest);
    syncDir();
  }`, `  function archivePath(operationId, outcome) {
    ensure(id(operationId) && ["OLD", "NEW"].includes(outcome),
      "LIVE_STATE_INVALID_ARCHIVE_REQUEST");
    return path.join(dir, \`.live-state-intent-\${operationId}-\${outcome}.json\`);
  }
  function archive(j, outcome) {
    const dest = archivePath(j.id, outcome);
    const opposite = archivePath(j.id, outcome === "OLD" ? "NEW" : "OLD");
    ensure(!exists(opposite), "LIVE_STATE_ARCHIVE_CONFLICT");
    const raw = read(pending, true);
    // Link is exclusive: never overwrite existing completion evidence.
    if (!exists(dest)) fs.linkSync(pending, dest);
    const archived = read(dest, true);
    ensure(raw.equals(archived), "LIVE_STATE_ARCHIVE_CONFLICT");
    syncDir(); // Completion evidence durable while pending still exists.
    fs.unlinkSync(pending);
    syncDir(); // Only now confirm fence release to the caller.
  }
  function confirmArchived(operationId, observedRevision) {
    ensure(id(operationId) && revision(observedRevision),
      "LIVE_STATE_INVALID_RECONCILIATION");
    ensure(!exists(pending), "LIVE_STATE_RECONCILIATION_REQUIRED");
    const oldPath = archivePath(operationId, "OLD");
    const newPath = archivePath(operationId, "NEW");
    const oldExists = exists(oldPath);
    const newExists = exists(newPath);
    ensure(oldExists || newExists, "LIVE_STATE_ARCHIVE_MISSING");
    ensure(!(oldExists && newExists), "LIVE_STATE_ARCHIVE_CONFLICT");
    const outcome = oldExists ? "OLD" : "NEW";
    const j = readIntent(oldExists ? oldPath : newPath, true);
    ensure(j.id === operationId, "LIVE_STATE_ARCHIVE_CONFLICT");
    const current = snapshot(true);
    ensure(current.revision === observedRevision && classify(j, current) === outcome,
      "LIVE_STATE_RECONCILIATION_CONFLICT");
    syncDir();
    // Confirmation only. Do not clear an existing in-memory unknown fence.
    return { status: "RECONCILED_ARCHIVED_" + outcome,
      revision: current.revision, operationId };
  }`);
  once(`  return Object.freeze({ loadLiveState, removeRoom, inspectPending,
    reconcilePending, needsReconciliation: () => uncertain || exists(pending) });`,
    `  return Object.freeze({ loadLiveState, removeRoom, inspectPending,
    reconcilePending, confirmArchived,
    needsReconciliation: () => uncertain || exists(pending) });`);
  once("module.exports = Object.freeze({ createJournalLiveState });",
    "module.exports = Object.freeze({ createJournalLiveStateV3 });");
  return source;
}

/* ==========================================
   SOURCE VALIDATION HELPERS
========================================== */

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

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2,
    "SECTION_START_CHANGED"
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}

function check(name, fn) {

  phase = name;

  assert.ok(!checks.includes(name));

  fn();

  checks.push(name);

  console.log(
    "[5B.2C.3A SOURCE]",
    name,
    "PASS"
  );

}

/* ==========================================
   MAIN SOURCE DISCOVERY & LOCK
========================================== */

function main() {

  gate();

  phase = "PARENT_SOURCE_PINS";

  let v2Bytes;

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

    if (name === V2) {

      v2Bytes = bytes;

    }

  }

  phase = "V3_SOURCE_GENERATION";

  const v2 = v2Bytes.toString("utf8");

  const source = buildCandidate(v2Bytes);

  const actual = sha(source);

  console.log(
    "[V3 GENERATED SHA256]",
    actual
  );

  console.log(
    "[V3 GENERATED EXPECTED]",
    V3_PIN
  );

  /*
   * Compile only.
   * Never execute generated source here.
   */

  new vm.Script(source, {

    filename:
      "lsp-live-state-journal-v3.generated.js"

  });

  if (process.argv[2] === "--discover") {

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "JOURNAL_V3_CANDIDATE_DISCOVERED",

      generatedSha256: actual,

      expectedPinMatch:
        actual === V3_PIN,

      generatedSourceCompiledOnly: true,

      candidateExecuted: false,

      databaseConnections: 0,

      businessCommits: 0

    }, null, 2));

    if (actual !== V3_PIN) {

      process.exitCode = 1;

    }

    return;

  }

  assert.equal(
    actual,
    V3_PIN,
    "V3_GENERATED_PIN_CHANGED"
  );

  /* 01 - V3 capability boundary */

  check("V3_CAPABILITY_AND_EXPORT_CONTRACT", () => {

    has(

      source,

      "function createJournalLiveStateV3(",

      "module.exports = Object.freeze({ createJournalLiveStateV3 })",

      "confirmArchived,"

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

  /* 02 - Preserve verified strict parser */

  check("STRICT_JSON_PARSER_UNCHANGED", () => {

    assert.equal(

      section(
        source,
        "  function parse(bytes)",
        "  function exists(p)"
      ),

      section(
        v2,
        "  function parse(bytes)",
        "  function exists(p)"
      )

    );

  });

  /* 03 - Preserve verified mutation pipeline */

  check("DURABLE_INTENT_MUTATION_PIPELINE_UNCHANGED", () => {

    assert.equal(

      section(
        source,
        "  function removeRoom(",
        "  return Object.freeze({ loadLiveState"
      ),

      section(
        v2,
        "  function removeRoom(",
        "  return Object.freeze({ loadLiveState"
      )

    );

  });

  /* 04 - Durable archive before fence release */

  check("ARCHIVE_DURABLE_BEFORE_PENDING_RELEASE", () => {

    const archive = section(

      source,

      "  function archive(j, outcome)",

      "  function confirmArchived("

    );

    ordered(

      archive,

      "const raw = read(pending, true)",

      "fs.linkSync(pending, dest)",

      "const archived = read(dest, true)",

      "raw.equals(archived)",

      "syncDir(); // Completion evidence durable",

      "fs.unlinkSync(pending)",

      "syncDir(); // Only now confirm fence release"

    );

    absent(

      archive,

      "fs.renameSync(pending, dest)",

      "fs.unlinkSync(dest)",

      "fs.writeFileSync("

    );

  });

  /* 05 - Existing evidence protection */

  check("ARCHIVE_CONFLICT_AND_IDEMPOTENT_LINK_CONTRACT", () => {

    const archive = section(

      source,

      "  function archive(j, outcome)",

      "  function confirmArchived("

    );

    ordered(

      archive,

      "ensure(!exists(opposite)",

      "const raw = read(pending, true)",

      "if (!exists(dest)) fs.linkSync(pending, dest)",

      "raw.equals(archived)",

      "fs.unlinkSync(pending)"

    );

    has(

      archive,

      "LIVE_STATE_ARCHIVE_CONFLICT"

    );

  });

  /* 06 - Startup admission barrier */

  check("STARTUP_NAMESPACE_SYNC_AND_PENDING_FENCE", () => {

    const guard = section(

      source,

      "  function assertClear()",

      "  function loadLiveState()"

    );

    ordered(

      guard,

      "!uncertain && !exists(pending)",

      "syncDir()",

      "ensure(!exists(pending)"

    );

    has(

      source,

      "function loadLiveState() { assertClear();",

      "needsReconciliation: () => uncertain || exists(pending)"

    );

  });

  /* 07 - Explicit archived outcome reconciliation */

  check("ARCHIVED_OUTCOME_CONFIRMATION_NO_REPLAY", () => {

    const confirm = section(

      source,

      "  function confirmArchived(",

      "  function inspectPending()"

    );

    ordered(

      confirm,

      "ensure(!exists(pending)",

      "ensure(oldExists || newExists",

      "ensure(!(oldExists && newExists)",

      "readIntent(oldExists ? oldPath : newPath, true)",

      "j.id === operationId",

      "const current = snapshot(true)",

      "current.revision === observedRevision",

      "classify(j, current) === outcome",

      "syncDir()",

      '"RECONCILED_ARCHIVED_" + outcome'

    );

    absent(

      confirm,

      "removeRoom(",

      "writeNew(",

      "fs.renameSync(",

      "fs.unlinkSync(",

      "uncertain = false"

    );

  });

  assert.equal(checks.length, 7);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_JOURNAL_V3_FINALIZATION_SOURCE_LOCK",

    newSourceChecks:
      checks.length,

    parentSourcePinsVerified:
      Object.keys(PIN).length,

    v2CandidateUnchanged: true,

    generatedSha256: actual,

    generatedPinVerified: true,

    generatedSourceCompiledOnly: true,

    candidateExecuted: false,

    archiveFinalizationRuntimeVerified: false,

    actualProcessRestart: false,

    powerLossVerified: false,

    closeRoomIntegrationCompleted: false,

    databaseConnections: 0,

    businessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

}

/*
 * Export pure source generator for the next
 * pinned runtime controller.
 *
 * Requiring this module does not run main().
 */

module.exports = Object.freeze({
  buildCandidate
});

if (require.main === module) {

  try {

    main();

  } catch (error) {

    console.error(
      "[5B.2C.3A FAIL]",
      phase,
      error.message
    );

    process.exitCode = 1;

  }

}
