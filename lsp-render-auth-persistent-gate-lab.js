
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.3A

   PERSISTENT AUTH EVIDENCE GATE
   CROSS-DEPLOYMENT VERIFICATION
   FAIL-CLOSED RECOVERY PREFLIGHT

   NO DATABASE MUTATION
   NO JOURNAL CLEAR
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.7D.2B.2C.3A";

const PREVIOUS = "V22.0D.3B.7D.2B.2C.2";

const ROOT = "/var/lsp-recovery";

const ACTUAL = path.join(
  ROOT,
  "actual-parent-v22"
);

const EVIDENCE = path.join(
  ROOT,
  "auth-binding-rehearsal-XMu28g"
);

const PARENT =
  "lsp-render-gift-pk-parent-recovery-lab.js";

const CLASSIFIER =
  "lsp-render-auth-reconciliation-lab.js";

const MARKER = "controller-identity.json";

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const INTENT = "auth-mutation-intent.json";

const PIN = Object.freeze({

  [PARENT]:
    "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",

  [CLASSIFIER]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  "lsp-render-auth-transaction-binding-lab.js":
    "fe9cb8b832aa4c1cc8a3404ccf003dde93a53446e52a16f21ec27fab99b42791",

  "lsp-render-auth-independent-observer-lab.js":
    "e3724e4b2b34d688a72a27b30b5b0e7958e82ad6a32d06da9c7ecc2fa93a5c26",

  "lsp-render-auth-mutation-authorization-lab.js":
    "d7f156ad7e827dab5a2d3b6c104b110beb9026b1490e3d816c542858ed6fdaf2"

});

const MANIFEST_SHA =
  "534eb898d381b6064e8bd3020b173b1be5aae2b441fcb7676f1937b941878339";

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const hex = x =>
  typeof x === "string" &&
  /^[a-f0-9]{64}$/.test(x);

const checks = [];

function pass(name) {

  checks.push(name);

  console.log(
    "[AUTH PERSISTENT GATE]",
    name,
    "PASS"
  );

}


/* ==========================================
   EXACT SOURCE VERIFICATION
========================================== */

function pinned(file) {

  assert.ok(Object.hasOwn(PIN, file));

  const raw = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(raw),
    PIN[file],
    "SOURCE_CHANGED:" + file
  );

  return raw.toString("utf8");

}

function verifySources() {

  for (const file of Object.keys(PIN)) {
    pinned(file);
  }

}


/* ==========================================
   LOAD ORIGINAL PARENT WITHOUT MAIN
========================================== */

function loadParent() {

  let source = pinned(PARENT);

  const needle =
    "\nmain().catch(error => {";

  assert.equal(
    source.split(needle).length,
    2
  );

  source = source.replace(
    needle,
    "\nif (require.main === module) " +
    "main().catch(error => {"
  );

  const filename = path.join(
    __dirname,
    PARENT
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m._compile(

    source +

    "\nmodule.exports = Object.freeze({" +
    "guard,verifyRuntimeDirectory," +
    "createRuntimeGate,createFence," +
    "writeExclusive,RUNTIME_DIR" +
    "});\n",

    filename

  );

  m.exports.guard();

  assert.equal(
    m.exports.RUNTIME_DIR,
    ACTUAL
  );

  return m.exports;

}


/* ==========================================
   PRIVATE DIRECTORY VERIFICATION
========================================== */

function verifyPrivateDirectory(directory) {

  const st = fs.lstatSync(directory);

  assert.ok(st.isDirectory());
  assert.ok(!st.isSymbolicLink());

  assert.equal(
    fs.realpathSync(directory),
    directory
  );

  assert.equal(st.mode & 0o077, 0);

  return st;

}


/* ==========================================
   READ PRIVATE EVIDENCE FILE

   Reject symlinks, hard links and
   unexpectedly large evidence files.
========================================== */

function readEvidence(directory, name) {

  assert.equal(path.basename(name), name);

  const file = path.join(directory, name);

  const fd = fs.openSync(

    file,

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW

  );

  try {

    const before = fs.fstatSync(fd);

    assert.ok(before.isFile());

    assert.equal(before.nlink, 1);
    assert.equal(before.mode & 0o077, 0);

    assert.ok(
      before.size > 0 &&
      before.size <= 8 * 1024 * 1024
    );

    const raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd);

    assert.equal(before.dev, after.dev);
    assert.equal(before.ino, after.ino);
    assert.equal(before.size, after.size);
    assert.equal(before.mtimeMs, after.mtimeMs);
    assert.equal(raw.length, after.size);

    return {

      sha256: hash(raw),

      value: JSON.parse(
        raw.toString("utf8")
      )

    };

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   FAIL-CLOSED ARTIFACT INVENTORY

   A valid marker alone is not enough.
   Any remaining mutation artifact blocks
   the next mutation.
========================================== */

function assertCleanInventory(directory) {

  assert.deepEqual(

    fs.readdirSync(directory).sort(),

    [MARKER],

    "UNRESOLVED_RECOVERY_ARTIFACTS"

  );

  return true;

}


/* ==========================================
   STRICT ACTUAL GATE PREFLIGHT

   No mutation method is exported here.
========================================== */

function createPersistentGate(parent) {

  const original =
    parent.verifyRuntimeDirectory();

  const gate =
    parent.createRuntimeGate();

  function assertClear() {

    parent.guard();

    const current =
      parent.verifyRuntimeDirectory();

    assert.equal(
      original.dev,
      current.dev
    );

    assert.equal(
      original.ino,
      current.ino
    );

    assert.equal(

      gate.assertClear(),

      true

    );

    assertCleanInventory(ACTUAL);

    return true;

  }

  return Object.freeze({
    assertClear
  });

}


/* ==========================================
   REHEARSAL EVIDENCE VERIFICATION
========================================== */

function verifyRehearsal(classifier) {

  const original =
    verifyPrivateDirectory(EVIDENCE);

  assert.equal(

    original.dev,

    fs.statSync(ACTUAL).dev

  );

  const names = [

    "baseline.json",
    JOURNAL,
    INTENT,
    "transaction-binding.json",
    "rehearsal-receipt.json"

  ];

  assert.deepEqual(

    fs.readdirSync(EVIDENCE).sort(),

    [...names].sort()

  );

  pass("ALL_FIVE_EVIDENCE_FILES_PRESENT");

  const records = Object.fromEntries(

    names.map(name => [

      name,

      readEvidence(EVIDENCE, name)

    ])

  );

  const baseline =
    records["baseline.json"];

  const journal =
    records[JOURNAL];

  const intent =
    records[INTENT];

  const binding =
    records["transaction-binding.json"];

  const receipt =
    records["rehearsal-receipt.json"];

  const b = baseline.value;
  const j = journal.value;
  const i = intent.value;
  const t = binding.value;
  const r = receipt.value;


  /* ======================================
     ORIGINAL FINANCIAL BASELINE
  ====================================== */

  const baselineSha256 =
    classifier.baselineDigest(b);

  assert.equal(

    hash(JSON.stringify(b.manifest)),

    MANIFEST_SHA

  );

  assert.equal(b.usersPresent, false);

  assert.equal(b.devices.length, 4);

  assert.equal(

    Object.keys(b.manifest).length,

    28

  );

  pass("ORIGINAL_28_TABLE_BASELINE_VERIFIED");


  /* ======================================
     JOURNAL IDENTITY
  ====================================== */

  assert.equal(
    j.version,
    "V22.0D.3B.7D.1C.1"
  );

  assert.equal(
    j.database,
    "lsp_financial_v22"
  );

  assert.equal(
    j.databaseUser,
    "lsp_restore_user"
  );

  assert.equal(j.lock, 30302222);
  assert.equal(j.stage, "auth");

  assert.equal(

    j.state,

    "RECONCILIATION_REQUIRED"

  );

  assert.match(

    j.operationId,

    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/

  );

  pass("DURABLE_JOURNAL_IDENTITY_VERIFIED");


  /* ======================================
     MUTATION INTENT BINDING
  ====================================== */

  assert.equal(

    i.version,

    "V22.0D.3B.7D.2B.1"

  );

  assert.equal(i.stage, "auth");

  assert.equal(i.action, "issue_device");

  assert.equal(
    i.operationId,
    j.operationId
  );

  assert.equal(
    i.baselineSha256,
    baselineSha256
  );

  assert.equal(
    i.journalSha256,
    journal.sha256
  );

  assert.ok(
    Array.isArray(i.params) &&
    i.params.length === 7
  );

  assert.match(
    i.params[0],
    /^runtime-v6-[a-f0-9]{32}$/
  );

  assert.equal(i.params[1], "issue_device");
  assert.equal(i.params[2], "legacy");
  assert.equal(i.params[3], null);
  assert.equal(i.params[4], null);
  assert.ok(hex(i.params[5]));
  assert.equal(i.params[6], null);

  pass("MUTATION_INTENT_HASH_CHAIN_VERIFIED");


  /* ======================================
     TRANSACTION IDENTITY AND PARAMETERS
  ====================================== */

  assert.equal(t.version, PREVIOUS);

  assert.equal(
    t.mode,
    "READ_ONLY_REHEARSAL"
  );

  assert.equal(
    t.operationId,
    j.operationId
  );

  assert.equal(
    t.baselineSha256,
    baselineSha256
  );

  assert.equal(
    t.baselineFileSha,
    baseline.sha256
  );

  assert.equal(
    t.journalSha,
    journal.sha256
  );

  assert.equal(
    t.intentSha,
    intent.sha256
  );

  assert.equal(

    t.paramsSha256,

    hash(JSON.stringify(i.params))

  );

  assert.ok(
    hex(t.challengeSha256)
  );

  assert.ok(
    Number.isSafeInteger(t.childPid) &&
    t.childPid > 0
  );

  assert.equal(
    t.identity.db,
    "lsp_financial_v22"
  );

  assert.equal(
    t.identity.username,
    "lsp_restore_user"
  );

  assert.equal(t.identity.ro, "on");

  assert.ok(
    Number.isSafeInteger(t.identity.pid) &&
    t.identity.pid > 0
  );

  assert.ok(
    typeof t.identity.started === "string" &&
    t.identity.started.length > 0
  );

  pass("TRANSACTION_BINDING_HASH_CHAIN_VERIFIED");


  /* ======================================
     REHEARSAL RECEIPT
  ====================================== */

  assert.equal(r.version, PREVIOUS);

  assert.equal(
    r.mode,
    "READ_ONLY_REHEARSAL"
  );

  assert.equal(
    r.baselineSha256,
    baselineSha256
  );

  assert.equal(
    r.bindingSha256,
    binding.sha256
  );

  assert.equal(
    r.classification,
    "MATCH_NO_DELTA"
  );

  assert.equal(r.actualMutation, false);

  assert.equal(r.actualJournalArmed, false);

  pass("REHEARSAL_RECEIPT_VERIFIED");


  /* ======================================
     RECHECK ALL FILES AFTER VERIFICATION
  ====================================== */

  const current =
    verifyPrivateDirectory(EVIDENCE);

  assert.equal(original.dev, current.dev);
  assert.equal(original.ino, current.ino);

  for (const name of names) {

    assert.equal(

      readEvidence(EVIDENCE, name).sha256,

      records[name].sha256,

      "EVIDENCE_CHANGED_DURING_CHECK"

    );

  }

  assert.deepEqual(

    fs.readdirSync(EVIDENCE).sort(),

    [...names].sort()

  );

  pass("PERSISTENT_EVIDENCE_STABLE");

  return Object.freeze({

    evidenceDirectory: EVIDENCE,

    baselineSha256,

    manifestSha256: MANIFEST_SHA,

    operationId: j.operationId,

    receiptSha256: receipt.sha256,

    evidenceHashes: Object.fromEntries(

      names.map(name => [

        name,

        records[name].sha256

      ])

    )

  });

}


/* ==========================================
   READ-ONLY CHECKPOINT
========================================== */

function main() {

  assert.equal(process.argv[2], "--verify");

  verifySources();

  pass("PINNED_SOURCE_FINGERPRINTS");

  const parent = loadParent();

  const classifier = require(
    "./" + CLASSIFIER
  );

  classifier.verifySources();

  const gate = createPersistentGate(parent);

  assert.equal(
    gate.assertClear(),
    true
  );

  pass("ACTUAL_PARENT_GATE_INITIAL_CLEAR");

  const evidence =
    verifyRehearsal(classifier);

  assert.equal(
    gate.assertClear(),
    true
  );

  pass("ACTUAL_PARENT_GATE_FINAL_CLEAR");

  assert.equal(checks.length, 10);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    ...evidence,

    databaseConnected: false,

    actualJournalArmed: false,

    mutationGrantIssued: false,

    actualWriterEnabled: false,

    recoveryArtifactsDeleted: false,

    productionCutover: false,

    status: "PASS_AUTH_PERSISTENT_EVIDENCE"

  }, null, 2));

}

module.exports = Object.freeze({

  createPersistentGate,
  assertCleanInventory,
  verifyRehearsal

});

if (require.main === module) {

  try {

    main();

  } catch (error) {

    console.error(

      "[AUTH PERSISTENT GATE FAILED]",

      error.code || error.name

    );

    process.exitCode = 1;

  }

}
