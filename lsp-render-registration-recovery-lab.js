
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4B.3

   PERSISTENT REGISTRATION RECOVERY
   INDEPENDENT SQL READBACK
   COMMITTED TRANSACTION VERIFICATION
   NEW BASELINE PINNING

   NO BUSINESS MUTATION
   NO JOURNAL CLEAR
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.7D.2B.2C.4B.3";

const PREVIOUS = "V22.0D.3B.7D.2B.2C.4B.2";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const UID =
  "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

const OPERATION =
  "9426babd-31bf-452c-974c-84e05703ae47";

const DIRECTORY =
  "/var/lsp-recovery/actual-registration-bmWrU3";

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const MARKER =
  "controller-identity.json";

const RECEIPT =
  "registration-receipt.json";

const VERIFICATION =
  "registration-recovery-verification.json";

const RECEIPT_SHA =
  "9d95aa2093fc0f6e36d8373af0fa6cd9c2d8df5df50a898bd9b696935f95580e";

const JOURNAL_SHA =
  "2a3092683b8742b0710d5cbc3786ca470f804ea410f965084a196ac59c48c76a";

const OLD_MANIFEST =
  "534eb898d381b6064e8bd3020b173b1be5aae2b441fcb7676f1937b941878339";

const NEW_MANIFEST =
  "86bc0e86239d5c0562c864a90cf739b1706cb0a8dd93bf66a608a6a0092a29b9";

const ADAPTER =
  "lsp-render-registration-writer-lab.js";

const REG =
  "lsp-render-registration-reconciliation-lab.js";

const ZERO =
  "lsp-render-gift-pk-zero-boot-lab.js";

const GATE =
  "lsp-render-auth-persistent-gate-lab.js";

const AUTH =
  "lsp-render-auth-reconciliation-lab.js";

const PIN = Object.freeze({

  [ADAPTER]:
    "2fa6781ab4881c461bd044a26b065871c002ce9278cc67fee3cd664f05f8eaec",

  [REG]:
    "33108eb365493f0f404186fd381a06f12cb340da29f9ebee1b49cc1659b4a6d5",

  [ZERO]:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  [GATE]:
    "7500c00ce21a8d544443f6058f5cfc42ced17fc360c866ac9f8f2e65f8eaeff8",

  [AUTH]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  "lsp-render-registration-commit-lab.js":
    "25d8ed8ed652b567047a74cde6a789c279bb62d2badedf9648948cf979de4a57"

});

const NAMES = Object.freeze([

  "synthetic-login.private.json",
  "registration-baseline.json",
  "registration-intent.json",
  "registration-binding.json",
  "registration-journal-binding.json",
  "registration-commit-attempt.json",
  "registration-commit-ack.json",
  "registration-after.json"

]);

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const manifestHash = snapshot =>
  hash(JSON.stringify(snapshot.snapshot.manifest));

const checks = [];

let phase = "START";

function pass(name) {

  checks.push(name);

  console.log(
    "[REGISTRATION RECOVERY]",
    name,
    "PASS"
  );

}


/* ==========================================
   PINNED SOURCE LOADER
========================================== */

function pinned(file) {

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

function loadZero() {

  const mark = "\nmain().catch(error => {";

  let source = pinned(ZERO);

  assert.equal(
    source.split(mark).length,
    2
  );

  source = source.replace(

    mark,

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  const filename =
    path.join(__dirname, ZERO);

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = Module._nodeModulePaths(__dirname);

  m._compile(

    source +

    "\nmodule.exports = Object.freeze({" +
    "guard,loadWiring,financialUrl" +
    "});\n",

    filename

  );

  m.exports.guard();

  return m.exports;

}


/* ==========================================
   PERSISTENT REGISTRATION EVIDENCE
========================================== */

function loadEvidence() {

  phase = "PINNED_SOURCES";

  for (const file of Object.keys(PIN)) {

    pinned(file);

  }

  const adapter = require("./" + ADAPTER);
  const reg = require("./" + REG);
  const gateApi = require("./" + GATE);
  const auth = require("./" + AUTH);

  adapter.verifySources();
  reg.verifySources();
  auth.verifySources();

  const parent = adapter.loadParent(false);
  const zero = loadZero();

  parent.guard();

  const actualDirectory =
    parent.RUNTIME_DIR;

  const runtimeStat =
    parent.verifyRuntimeDirectory();

  const evidenceStat =
    adapter.privateDirectory(DIRECTORY);

  assert.equal(
    runtimeStat.dev,
    evidenceStat.dev
  );

  const gate =
    gateApi.createPersistentGate(parent);

  assert.throws(

    () => gate.assertClear(),

    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

  );

  gateApi.verifyRehearsal(auth);

  const journalPath =
    path.join(actualDirectory, JOURNAL);

  const markerPath =
    path.join(actualDirectory, MARKER);

  const markerSha =
    adapter.fileHash(markerPath);

  const read = name => JSON.parse(

    adapter.readPrivate(
      path.join(DIRECTORY, name)
    )

  );

  const fileHash = name =>
    adapter.fileHash(
      path.join(DIRECTORY, name)
    );

  phase = "REGISTRATION_RECEIPT";

  assert.equal(
    fileHash(RECEIPT),
    RECEIPT_SHA
  );

  const receipt = read(RECEIPT);

  assert.equal(receipt.version, PREVIOUS);
  assert.equal(receipt.operationId, OPERATION);
  assert.equal(receipt.uid, UID);
  assert.equal(receipt.database, DB);
  assert.equal(receipt.databaseUser, USER);

  assert.equal(
    receipt.actualRegistrationCommitCount,
    1
  );

  assert.equal(receipt.accountsBefore, 6);
  assert.equal(receipt.accountsAfter, 7);
  assert.equal(receipt.journalCleared, false);
  assert.equal(receipt.productionCutover, false);

  assert.equal(
    receipt.classification,
    "MATCH_REGISTRATION_DELTA"
  );

  assert.equal(
    receipt.baselineManifestSha256,
    OLD_MANIFEST
  );

  assert.equal(
    receipt.resultManifestSha256,
    NEW_MANIFEST
  );

  assert.equal(
    receipt.journalSha256,
    JOURNAL_SHA
  );

  assert.deepEqual(

    Object.keys(receipt.evidenceHashes).sort(),

    [...NAMES].sort()

  );

  pass("PINNED_ACTUAL_REGISTRATION_RECEIPT");

  function stable() {

    parent.guard();

    const runtimeNow =
      parent.verifyRuntimeDirectory();

    const evidenceNow =
      adapter.privateDirectory(DIRECTORY);

    assert.equal(runtimeNow.dev, runtimeStat.dev);
    assert.equal(runtimeNow.ino, runtimeStat.ino);

    assert.equal(evidenceNow.dev, evidenceStat.dev);
    assert.equal(evidenceNow.ino, evidenceStat.ino);

    assert.deepEqual(

      fs.readdirSync(actualDirectory).sort(),

      [MARKER, JOURNAL].sort()

    );

    assert.equal(
      adapter.fileHash(markerPath),
      markerSha
    );

    assert.equal(
      adapter.fileHash(journalPath),
      JOURNAL_SHA
    );

    assert.equal(
      fileHash(RECEIPT),
      RECEIPT_SHA
    );

    for (const name of NAMES) {

      assert.equal(

        fileHash(name),

        receipt.evidenceHashes[name],

        "EVIDENCE_CHANGED:" + name

      );

    }

    assert.throws(

      () => gate.assertClear(),

      /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

    );

    return true;

  }

  assert.deepEqual(

    fs.readdirSync(DIRECTORY).sort(),

    [...NAMES, RECEIPT].sort(),

    "REGISTRATION_EVIDENCE_INVENTORY_CHANGED"

  );

  stable();

  pass("PERSISTENT_EIGHT_FILE_HASH_CHAIN");

  phase = "REGISTRATION_JOURNAL";

  const journal = JSON.parse(
    adapter.readPrivate(journalPath)
  );

  assert.equal(journal.stage, "registration");
  assert.equal(journal.operationId, OPERATION);
  assert.equal(journal.database, DB);
  assert.equal(journal.databaseUser, USER);
  assert.equal(journal.lock, LOCK);

  assert.equal(

    journal.state,

    "RECONCILIATION_REQUIRED"

  );

  pass("ACTUAL_REGISTRATION_GATE_REMAINS_BLOCKED");


  /* ========================================
     VERIFY DURABLE INTENT AND COMMIT CHAIN
  ======================================== */

  phase = "TRANSACTION_HASH_CHAIN";

  const before = read("registration-baseline.json");

  const after = read("registration-after.json");

  const intent = read("registration-intent.json");

  const binding = read("registration-binding.json");

  const journalBinding =
    read("registration-journal-binding.json");

  const attempt =
    read("registration-commit-attempt.json");

  const ack =
    read("registration-commit-ack.json");

  for (const record of [

    intent,
    binding,
    journalBinding,
    attempt,
    ack

  ]) {

    assert.equal(
      record.operationId,
      OPERATION
    );

  }

  assert.equal(intent.uid, UID);
  assert.equal(intent.stage, "registration");
  assert.equal(intent.action, "register_account");

  assert.equal(
    binding.action,
    "register_account"
  );

  assert.equal(
    intent.baselineFileSha256,
    fileHash("registration-baseline.json")
  );

  assert.equal(
    binding.intentSha256,
    fileHash("registration-intent.json")
  );

  assert.equal(
    binding.baselineSha256,
    reg.baselineDigest(before)
  );

  assert.equal(
    binding.paramsSha256,
    intent.paramsSha256
  );

  assert.equal(
    journalBinding.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(
    journalBinding.bindingSha256,
    fileHash("registration-binding.json")
  );

  assert.equal(
    journalBinding.intentSha256,
    fileHash("registration-intent.json")
  );

  assert.equal(attempt.uid, UID);

  assert.equal(
    attempt.state,
    "COMMIT_ATTEMPTED"
  );

  assert.equal(
    attempt.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(
    attempt.bindingSha256,
    fileHash("registration-binding.json")
  );

  assert.equal(ack.uid, UID);
  assert.equal(ack.command, "COMMIT");

  assert.equal(
    ack.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(
    ack.attemptSha256,
    fileHash("registration-commit-attempt.json")
  );

  const tx = receipt.writerTransaction;

  for (const record of [

    binding,
    attempt,
    ack

  ]) {

    assert.deepEqual(
      record.transactionIdentity,
      tx
    );

  }

  assert.equal(tx.db, DB);
  assert.equal(tx.username, USER);
  assert.equal(tx.session_role, USER);
  assert.equal(tx.ro, "off");
  assert.equal(tx.isolation, "serializable");
  assert.equal(tx.sync, "on");
  assert.equal(tx.fsync, "on");

  assert.match(tx.xid, /^[0-9]+$/);

  assert.ok(
    Number.isSafeInteger(tx.pid) &&
    tx.pid > 0
  );

  pass("DURABLE_COMMIT_TRANSACTION_CHAIN");


  /* ========================================
     VERIFY SAVED BEFORE/AFTER DELTA
  ======================================== */

  phase = "SAVED_REGISTRATION_DELTA";

  assert.equal(before.uid, UID);
  assert.equal(after.uid, UID);

  reg.assertFresh(before);

  assert.equal(
    manifestHash(before),
    OLD_MANIFEST
  );

  assert.equal(
    manifestHash(after),
    NEW_MANIFEST
  );

  assert.equal(
    reg.baselineDigest(before),
    receipt.baselineSha256
  );

  assert.equal(
    reg.baselineDigest(after),
    receipt.afterSha256
  );

  assert.equal(

    reg.classify({
      before,
      after,
      intent
    }),

    "MATCH_REGISTRATION_DELTA"

  );

  pass("SAVED_REGISTRATION_BASELINES_PINNED");

  stable();

  return {

    adapter,
    reg,
    parent,
    zero,
    receipt,
    tx,
    before,
    after,
    intent,
    stable,
    read,
    fileHash,
    markerSha

  };

}


/* ==========================================
   INDEPENDENT READ-ONLY DATABASE RECOVERY
========================================== */

async function verifyActual(raw, context) {

  const {

    reg,
    parent,
    zero,
    receipt,
    tx,
    before,
    after,
    intent,
    stable,
    read,
    fileHash,
    markerSha

  } = context;

  phase = "STRICT_RECOVERY_TARGET";

  const { loaded } =
    zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  const url =
    zero.financialUrl(raw, src);

  const { Client } = require("pg");
  const bcrypt = require("bcrypt");

  const db = new Client({

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    application_name:
      "LSP-V22-Registration-Recovery-Observer",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 3000,

    idle_in_transaction_session_timeout: 60000

  });

  let poisoned = false;
  let pid;

  db.on("error", () => {

    poisoned = true;

  });

  function guard() {

    parent.guard();
    zero.guard();

    assert.equal(
      poisoned,
      false
    );

  }

  async function verifyLocks() {

    guard();

    const q = await db.query(`

      SELECT

        pg_backend_pid() AS pid,

        current_database() AS db,

        current_user AS username,

        session_user AS session_role,

        current_setting(
          'default_transaction_read_only'
        ) AS read_only,

        current_setting('fsync') AS fsync

    `);

    assert.deepEqual(q.rows[0], {

      pid,
      db: DB,
      username: USER,
      session_role: USER,
      read_only: "on",
      fsync: "on"

    });

    const locks = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (

          SELECT oid

          FROM pg_database

          WHERE datname = current_database()

        )

        AND pid = $1

        AND mode = 'ExclusiveLock'

        AND granted

        AND (

          (
            classid = 0::oid
            AND objid = $2::oid
            AND objsubid = 1
          )

          OR

          (
            classid = $2::oid
            AND objid = $3::oid
            AND objsubid = 2
          )

        )

    `, [pid, LOCK, FENCE]);

    assert.equal(locks.rows[0].n, 2);

    const peers = await db.query(`

      SELECT pid

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

      ORDER BY pid

    `);

    assert.deepEqual(

      peers.rows.map(x => x.pid),

      [pid],

      "UNEXPECTED_DATABASE_PEERS"

    );

    const prepared = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database = current_database()

    `);

    assert.equal(prepared.rows[0].n, 0);

    return true;

  }

  async function verifyCommittedTransaction() {

    const q = await db.query(

      "SELECT pg_xact_status($1::xid8) AS status",

      [tx.xid]

    );

    assert.equal(

      q.rows[0].status,

      "committed",

      "REGISTRATION_XID_NOT_CONFIRMED"

    );

    return true;

  }

  let verificationSha;
  let connected = false;

  try {

    phase = "ACQUIRE_RECOVERY_LOCKS";

    await db.connect();

    connected = true;

    await src.h.verifyConnection(db);

    const mainLock = await db.query(

      "SELECT pg_try_advisory_lock(" +
      "$1::bigint) AS ok, " +
      "pg_backend_pid() AS pid",

      [LOCK]

    );

    assert.equal(mainLock.rows[0].ok, true);

    pid = mainLock.rows[0].pid;

    const fence = await db.query(

      "SELECT pg_try_advisory_lock(" +
      "$1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    assert.equal(fence.rows[0].ok, true);

    await verifyLocks();

    stable();

    pass("INDEPENDENT_RECOVERY_LOCKS_ACQUIRED");


    /* ======================================
       VERIFY POSTGRESQL TRANSACTION STATUS
    ====================================== */

    phase = "VERIFY_COMMITTED_XID";

    await verifyCommittedTransaction();

    pass("POSTGRESQL_REGISTRATION_XID_COMMITTED");


    /* ======================================
       FRESH INDEPENDENT SQL OBSERVATION
    ====================================== */

    phase = "LIVE_REGISTRATION_RECONCILIATION";

    const live = await reg.captureRegistration(

      db,
      UID

    );

    assert.equal(

      reg.classify({

        before,

        after: live,

        intent

      }),

      "MATCH_REGISTRATION_DELTA"

    );

    assert.equal(
      manifestHash(live),
      NEW_MANIFEST
    );

    assert.deepEqual(live.parts, after.parts);

    for (const key of [

      "manifest",
      "devices",
      "triggers",
      "usersSha256",
      "usersPresent"

    ]) {

      assert.deepEqual(

        live.snapshot[key],

        after.snapshot[key]

      );

    }

    assert.equal(
      live.snapshot.usersPresent,
      false
    );

    assert.ok(

      live.snapshot.dbTimeMs >=

      after.snapshot.dbTimeMs

    );

    pass("INDEPENDENT_NEW_BASELINE_RECONCILED");


    /* ======================================
       VERIFY SYNTHETIC LOGIN FIXTURE

       Do not print or return credentials.
       No authentication mutation occurs.
    ====================================== */

    phase = "SYNTHETIC_CREDENTIAL_BINDING";

    const fixture =
      read("synthetic-login.private.json");

    assert.equal(fixture.uid, UID);

    assert.equal(
      fixture.operationId,
      OPERATION
    );

    assert.equal(fixture.database, DB);
    assert.equal(fixture.syntheticOnly, true);
    assert.equal(fixture.productionCutover, false);

    const credentials = await db.query(`

      SELECT credential_data

      FROM lsp_accounts.credentials

      WHERE uid = $1

    `, [UID]);

    assert.equal(credentials.rowCount, 1);

    const data =
      credentials.rows[0].credential_data;

    assert.equal(

      await bcrypt.compare(

        fixture.password,

        data.password

      ),

      true

    );

    assert.equal(

      await bcrypt.compare(

        fixture.securityCode,

        data.securityCode

      ),

      true

    );

    const params = context.adapter.registrationScope([

      UID,

      data.password,

      data.securityCode,

      data.authVersion

    ]);

    assert.equal(

      hash(JSON.stringify(params)),

      intent.paramsSha256

    );

    const rebuilt = reg.buildIntent(

      params,
      before

    );

    assert.deepEqual(

      rebuilt.expected,

      intent.expected

    );

    pass("SYNTHETIC_CREDENTIALS_AND_INTENT_BOUND");


    /* ======================================
       VERIFY FINANCIAL INVENTORY
    ====================================== */

    phase = "VERIFY_FINAL_INVENTORY";

    const state = await src.h.snapshot(db);

    assert.equal(state.wallets.length, 7);
    assert.equal(state.ops.length, 28);
    assert.equal(state.ledger.length, 35);
    assert.equal(state.holds.length, 5);

    src.h.reconcile(state);

    const manifest =
      live.snapshot.manifest;

    assert.equal(
      Object.keys(manifest).length,
      28
    );

    for (const table of [

      "lsp_accounts.profiles",
      "lsp_accounts.credentials",
      "lsp_runtime.wallets",
      "lsp_runtime.relationships"

    ]) {

      assert.equal(
        manifest[table].count,
        7
      );

    }

    assert.equal(

      manifest["lsp_accounts.trusted_devices"].count,

      4

    );

    /*
     * Repeat independent snapshot after
     * credential and inventory verification.
     */

    const finalSnapshot =
      await reg.captureRegistration(db, UID);

    assert.equal(
      manifestHash(finalSnapshot),
      NEW_MANIFEST
    );

    assert.deepEqual(

      finalSnapshot.parts,

      live.parts

    );

    for (const key of [

      "manifest",
      "devices",
      "triggers",
      "usersSha256",
      "usersPresent"

    ]) {

      assert.deepEqual(

        finalSnapshot.snapshot[key],

        live.snapshot[key]

      );

    }

    await verifyLocks();
    await verifyCommittedTransaction();

    stable();

    pass("RECOVERY_SNAPSHOT_AND_INVENTORY_STABLE");


    /* ======================================
       DURABLE RECOVERY VERIFICATION RECEIPT

       This file is NOT a journal-clear grant.
    ====================================== */

    phase = "PERSIST_RECOVERY_VERIFICATION";

    const verificationPath = path.join(

      DIRECTORY,

      VERIFICATION

    );

    parent.writeExclusive(

      verificationPath,

      {

        version: VERSION,

        operationId: OPERATION,

        uid: UID,

        database: DB,

        databaseUser: USER,

        originalReceiptSha256: RECEIPT_SHA,

        journalSha256: JOURNAL_SHA,

        controllerIdentitySha256: markerSha,

        originalManifestSha256: OLD_MANIFEST,

        verifiedManifestSha256: NEW_MANIFEST,

        savedAfterSha256: receipt.afterSha256,

        liveSnapshotSha256:

          reg.baselineDigest(finalSnapshot),

        manifest: finalSnapshot.snapshot.manifest,

        writerTransaction: tx,

        postgresTransactionStatus: "committed",

        recoveryBackendPid: pid,

        recoveryHostname: process.env.HOSTNAME || null,

        classification: "MATCH_REGISTRATION_DELTA",

        verifiedAt: new Date().toISOString(),

        accounts: 7,

        wallets: 7,

        operations: 28,

        ledger: 35,

        holds: 5,

        trustedDevices: 4,

        manifestTables: 28,

        credentialBindingVerified: true,

        usersJsonPresent: false,

        newBusinessCommits: 0,

        journalCleared: false,

        recoveryRequired: true,

        productionCutover: false

      }

    );

    verificationSha =
      fileHash(VERIFICATION);

    assert.deepEqual(

      fs.readdirSync(DIRECTORY).sort(),

      [...NAMES, RECEIPT, VERIFICATION].sort()

    );

    stable();

    assert.equal(

      fileHash(VERIFICATION),

      verificationSha

    );

    pass("DURABLE_RECOVERY_VERIFICATION_RECEIPT");

    const unlockFence = await db.query(

      "SELECT pg_advisory_unlock(" +
      "$1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    assert.equal(
      unlockFence.rows[0].ok,
      true
    );

    const unlockMain = await db.query(

      "SELECT pg_advisory_unlock(" +
      "$1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(
      unlockMain.rows[0].ok,
      true
    );

  } finally {

    if (connected) {

      await db.end();

    }

  }

  assert.equal(checks.length, 11);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 11,

    database: DB,

    uid: UID,

    operationId: OPERATION,

    evidenceDirectory: DIRECTORY,

    originalReceiptSha256: RECEIPT_SHA,

    recoveryVerificationSha256: verificationSha,

    journalSha256: JOURNAL_SHA,

    verifiedManifestSha256: NEW_MANIFEST,

    postgresTransactionStatus: "committed",

    classification: "MATCH_REGISTRATION_DELTA",

    independentRecoveryVerified: true,

    syntheticCredentialBindingVerified: true,

    accounts: 7,

    wallets: 7,

    operations: 28,

    ledger: 35,

    holds: 5,

    trustedDevices: 4,

    manifestTables: 28,

    usersJsonPresent: false,

    newBusinessCommits: 0,

    actualJournalArmed: true,

    actualJournalCleared: false,

    recoveryRequired: true,

    actualWriterEnabled: false,

    productionCutover: false,

    status: "PASS_PERSISTENT_REGISTRATION_RECOVERY"

  }, null, 2));

}


/* ==========================================
   SAFE ENTRYPOINT
========================================== */

const raw = process.env.RESTORE_URL;

delete process.env.RESTORE_URL;

async function main() {

  const mode = process.argv[2];

  assert.ok([

    "--check",
    "--verify"

  ].includes(mode));

  assert.equal(process.argv.length, 3);

  if (mode === "--check") {

    assert.equal(raw, undefined);

  } else {

    assert.ok(raw);

  }

  const context = loadEvidence();

  if (mode === "--check") {

    assert.equal(checks.length, 5);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 5,

      databaseConnected: false,

      actualJournalArmed: true,

      actualJournalCleared: false,

      newBusinessCommits: 0,

      productionCutover: false,

      status: "PASS_REGISTRATION_RECOVERY_PREFLIGHT"

    }, null, 2));

    return;

  }

  await verifyActual(raw, context);

}

main().catch(error => {

  console.error(

    "[REGISTRATION RECOVERY FAILED]",

    JSON.stringify({

      phase,

      code: error.code || error.name,

      passed: checks.length,

      evidencePreserved: true,

      automaticRetry: false,

      productionCutover: false,

      status: "STOP_AND_INSPECT_REGISTRATION_RECOVERY"

    }, null, 2)

  );

  process.exitCode = 1;

});
