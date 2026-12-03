
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4B.4

   CONTROLLED RECOVERY GATE TRANSITION
   ATOMIC JOURNAL ARCHIVE
   DURABLE RELEASE AUTHORIZATION
   INDEPENDENT SQL REVERIFICATION

   NO DATABASE MUTATION
   NO RECOVERY ARTIFACT DELETION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.7D.2B.2C.4B.4";
const PREVIOUS = "V22.0D.3B.7D.2B.2C.4B.3";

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

const INTENT =
  "registration-gate-transition-intent.json";

const PENDING =
  "registration-transition-pending.json";

const PRESERVED =
  "registration-journal-preserved.json";

const ARCHIVE =
  "registration-journal-archived.json";

const AUTHORIZATION =
  "registration-gate-release-authorization.json";

const RELEASE =
  "registration-transition-release.json";

const FINAL =
  "registration-gate-clear-receipt.json";

const RECEIPT_SHA =
  "9d95aa2093fc0f6e36d8373af0fa6cd9c2d8df5df50a898bd9b696935f95580e";

const VERIFICATION_SHA =
  "c47fdf2b580e4d3848d24a4c0e17822b9934d3f65010a5961ae395ef2602b5d9";

const JOURNAL_SHA =
  "2a3092683b8742b0710d5cbc3786ca470f804ea410f965084a196ac59c48c76a";

const MANIFEST_SHA =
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
    "25d8ed8ed652b567047a74cde6a789c279bb62d2badedf9648948cf979de4a57",

  "lsp-render-registration-recovery-lab.js":
    "9772f1f669967eef16511aedb1516a6b7cfb05160cb096d02fa2bbf6bb13a660"

});

const ORIGINAL_FILES = Object.freeze([
  "synthetic-login.private.json",
  "registration-baseline.json",
  "registration-intent.json",
  "registration-binding.json",
  "registration-journal-binding.json",
  "registration-commit-attempt.json",
  "registration-commit-ack.json",
  "registration-after.json"
]);

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const checks = [];

let phase = "START";

let journalMoved = false;
let pendingMoved = false;
let finalReceiptWritten = false;

function pass(name) {
  checks.push(name);
  console.log("[REGISTRATION TRANSITION]", name, "PASS");
}

function pinned(file) {
  assert.ok(Object.hasOwn(PIN, file));

  const bytes = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(bytes),
    PIN[file],
    "SOURCE_CHANGED:" + file
  );

  return bytes.toString("utf8");
}

function loadZero() {
  let source = pinned(ZERO);
  const mark = "\nmain().catch(error => {";

  assert.equal(source.split(mark).length, 2);

  source = source.replace(
    mark,
    "\nif (require.main === module) " +
    "main().catch(error => {"
  );

  const filename = path.join(__dirname, ZERO);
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
   DURABLE FILE OPERATIONS
========================================== */

function syncDirectory(directory) {
  const fd = fs.openSync(directory, "r");

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function absent(file) {
  try {
    fs.lstatSync(file);
  } catch (error) {
    if (error.code === "ENOENT") return true;
    throw error;
  }

  throw new Error(
    "UNEXPECTED_TRANSITION_ARTIFACT"
  );
}

function writeBytesExclusive(file, bytes) {
  const fd = fs.openSync(
    file,
    "wx",
    0o600
  );

  try {
    fs.writeFileSync(fd, bytes);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }

  syncDirectory(path.dirname(file));
}

function sameIdentity(a, b) {
  assert.equal(a.dev, b.dev);
  assert.equal(a.ino, b.ino);
}

function archiveFile(source, destination) {
  absent(destination);

  const before = fs.lstatSync(source);

  assert.equal(before.isFile(), true);
  assert.equal(before.isSymbolicLink(), false);
  assert.equal(before.nlink, 1);

  assert.equal(
    before.dev,
    fs.statSync(path.dirname(destination)).dev
  );

  /*
   * Atomic rename on the same filesystem.
   * Never unlink or overwrite an artifact.
   */

  fs.renameSync(source, destination);

  syncDirectory(path.dirname(destination));
  syncDirectory(path.dirname(source));

  absent(source);

  sameIdentity(
    before,
    fs.lstatSync(destination)
  );
}


/* ==========================================
   VERIFY PINNED REGISTRATION EVIDENCE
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

  const runtime = parent.RUNTIME_DIR;

  const runtimeStat =
    parent.verifyRuntimeDirectory();

  const evidenceStat =
    adapter.privateDirectory(DIRECTORY);

  assert.equal(
    runtimeStat.dev,
    evidenceStat.dev
  );

  gateApi.verifyRehearsal(auth);

  const gate =
    gateApi.createPersistentGate(parent);

  const ep = name => path.join(DIRECTORY, name);
  const rp = name => path.join(runtime, name);

  const read = name =>
    JSON.parse(adapter.readPrivate(ep(name)));

  const fh = name =>
    adapter.fileHash(ep(name));

  const rh = name =>
    adapter.fileHash(rp(name));

  phase = "PINNED_RECOVERY_VERIFICATION";

  assert.equal(fh(RECEIPT), RECEIPT_SHA);
  assert.equal(fh(VERIFICATION), VERIFICATION_SHA);

  const receipt = read(RECEIPT);
  const verification = read(VERIFICATION);

  for (const item of [receipt, verification]) {
    assert.equal(item.uid, UID);
    assert.equal(item.operationId, OPERATION);
    assert.equal(item.database, DB);
    assert.equal(item.databaseUser, USER);
    assert.equal(item.journalSha256, JOURNAL_SHA);
    assert.equal(item.productionCutover, false);
  }

  assert.equal(verification.version, PREVIOUS);

  assert.equal(
    verification.originalReceiptSha256,
    RECEIPT_SHA
  );

  assert.equal(
    verification.verifiedManifestSha256,
    MANIFEST_SHA
  );

  assert.equal(
    verification.postgresTransactionStatus,
    "committed"
  );

  assert.equal(
    verification.classification,
    "MATCH_REGISTRATION_DELTA"
  );

  assert.equal(
    verification.credentialBindingVerified,
    true
  );

  assert.equal(verification.newBusinessCommits, 0);
  assert.equal(verification.journalCleared, false);
  assert.equal(verification.recoveryRequired, true);
  assert.equal(verification.usersJsonPresent, false);

  assert.equal(receipt.actualRegistrationCommitCount, 1);
  assert.equal(receipt.accountsAfter, 7);
  assert.equal(receipt.resultManifestSha256, MANIFEST_SHA);

  pass("PINNED_RECOVERY_VERIFICATION_RECEIPT");


  /* Verify all original registration artifacts. */

  phase = "ORIGINAL_EVIDENCE_CHAIN";

  assert.deepEqual(
    Object.keys(receipt.evidenceHashes).sort(),
    [...ORIGINAL_FILES].sort()
  );

  for (const name of ORIGINAL_FILES) {
    assert.equal(
      fh(name),
      receipt.evidenceHashes[name]
    );
  }

  const markerSha = rh(MARKER);

  assert.equal(
    markerSha,
    verification.controllerIdentitySha256
  );

  assert.equal(rh(JOURNAL), JOURNAL_SHA);

  const journal = JSON.parse(
    adapter.readPrivate(rp(JOURNAL))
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

  pass("ORIGINAL_EVIDENCE_AND_JOURNAL_VERIFIED");


  /* Validate saved registration delta and baseline. */

  const before = read("registration-baseline.json");
  const after = read("registration-after.json");
  const intent = read("registration-intent.json");

  reg.assertFresh(before);

  assert.equal(
    reg.baselineDigest(before),
    receipt.baselineSha256
  );

  assert.equal(
    reg.baselineDigest(after),
    receipt.afterSha256
  );

  assert.equal(
    verification.savedAfterSha256,
    receipt.afterSha256
  );

  assert.equal(
    hash(JSON.stringify(after.snapshot.manifest)),
    MANIFEST_SHA
  );

  assert.deepEqual(
    verification.manifest,
    after.snapshot.manifest
  );

  assert.deepEqual(
    receipt.writerTransaction,
    verification.writerTransaction
  );

  assert.equal(
    reg.classify({ before, after, intent }),
    "MATCH_REGISTRATION_DELTA"
  );

  pass("SAVED_REGISTRATION_DELTA_REVERIFIED");


  /* Transition must be entirely unused. */

  phase = "TRANSITION_INVENTORY";

  const initialEvidence = [
    ...ORIGINAL_FILES,
    RECEIPT,
    VERIFICATION
  ];

  assert.deepEqual(
    fs.readdirSync(DIRECTORY).sort(),
    [...initialEvidence].sort()
  );

  assert.deepEqual(
    fs.readdirSync(runtime).sort(),
    [MARKER, JOURNAL].sort()
  );

  for (const name of [
    INTENT,
    PRESERVED,
    ARCHIVE,
    AUTHORIZATION,
    RELEASE,
    FINAL
  ]) {
    absent(ep(name));
  }

  absent(rp(PENDING));

  pass("TRANSITION_ARTIFACTS_ABSENT");

  assert.throws(
    () => gate.assertClear(),
    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/
  );

  pass("INITIAL_STRICT_GATE_BLOCKED");

  function verifyOriginalEvidence() {
    parent.guard();

    sameIdentity(
      runtimeStat,
      parent.verifyRuntimeDirectory()
    );

    sameIdentity(
      evidenceStat,
      adapter.privateDirectory(DIRECTORY)
    );

    assert.equal(rh(MARKER), markerSha);
    assert.equal(fh(RECEIPT), RECEIPT_SHA);
    assert.equal(fh(VERIFICATION), VERIFICATION_SHA);

    for (const name of ORIGINAL_FILES) {
      assert.equal(
        fh(name),
        receipt.evidenceHashes[name]
      );
    }

    return true;
  }

  function inventory(runtimeNames, extraNames) {
    verifyOriginalEvidence();

    assert.deepEqual(
      fs.readdirSync(runtime).sort(),
      [...runtimeNames].sort()
    );

    assert.deepEqual(
      fs.readdirSync(DIRECTORY).sort(),
      [...initialEvidence, ...extraNames].sort()
    );

    return true;
  }

  return {
    adapter,
    reg,
    parent,
    zero,
    gate,
    runtime,
    receipt,
    verification,
    before,
    after,
    intent,
    markerSha,
    ep,
    rp,
    fh,
    rh,
    verifyOriginalEvidence,
    inventory
  };
}


/* ==========================================
   CONTROLLED GATE TRANSITION
========================================== */

async function transition(raw, context) {
  const {
    adapter,
    reg,
    parent,
    zero,
    gate,
    receipt,
    before,
    after,
    intent,
    markerSha,
    ep,
    rp,
    fh,
    rh,
    inventory
  } = context;

  phase = "STRICT_DATABASE_TARGET";

  const { loaded } = zero.loadWiring();

  const src = loaded.contracts.bridge.src;

  const url = zero.financialUrl(raw, src);

  const { Client } = require("pg");

  const db = new Client({
    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    application_name:
      "LSP-V22-Registration-Gate-Transition",

    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
    lock_timeout: 3000,
    idle_in_transaction_session_timeout: 60000
  });

  let connected = false;
  let poisoned = false;
  let pid;

  let intentSha;
  let pendingSha;
  let authorizationSha;
  let finalSha;

  db.on("error", () => {
    poisoned = true;
  });

  async function verifyLocks() {
    parent.guard();
    zero.guard();

    assert.equal(poisoned, false);

    const identity = await db.query(`
      SELECT
        pg_backend_pid() AS pid,
        current_database() AS db,
        current_user AS username,
        session_user AS session_role,
        current_setting(
          'default_transaction_read_only'
        ) AS ro,
        current_setting('fsync') AS fsync
    `);

    assert.deepEqual(identity.rows[0], {
      pid,
      db: DB,
      username: USER,
      session_role: USER,
      ro: "on",
      fsync: "on"
    });

    const q = await db.query(`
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

    assert.equal(q.rows[0].n, 2);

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
  }

  async function verifyXid() {
    const q = await db.query(
      "SELECT pg_xact_status($1::xid8) AS status",
      [receipt.writerTransaction.xid]
    );

    assert.equal(
      q.rows[0].status,
      "committed"
    );
  }

  async function verifyLive() {
    await verifyLocks();
    await verifyXid();

    const live =
      await reg.captureRegistration(db, UID);

    assert.equal(
      reg.classify({
        before,
        after: live,
        intent
      }),
      "MATCH_REGISTRATION_DELTA"
    );

    assert.equal(
      hash(JSON.stringify(live.snapshot.manifest)),
      MANIFEST_SHA
    );

    assert.deepEqual(
      live.parts,
      after.parts
    );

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

    assert.equal(live.snapshot.usersPresent, false);

    assert.ok(
      live.snapshot.dbTimeMs >=
      after.snapshot.dbTimeMs
    );

    const state = await src.h.snapshot(db);

    assert.equal(state.wallets.length, 7);
    assert.equal(state.ops.length, 28);
    assert.equal(state.ledger.length, 35);
    assert.equal(state.holds.length, 5);

    src.h.reconcile(state);

    await verifyLocks();
    await verifyXid();

    return reg.baselineDigest(live);
  }

  function assertArchived() {
    absent(rp(JOURNAL));

    assert.equal(fh(PRESERVED), JOURNAL_SHA);
    assert.equal(fh(ARCHIVE), JOURNAL_SHA);

    assert.equal(fh(INTENT), intentSha);
  }

  try {
    phase = "ACQUIRE_RECOVERY_LOCKS";

    await db.connect();
    connected = true;

    await src.h.verifyConnection(db);

    const main = await db.query(
      "SELECT pg_try_advisory_lock(" +
      "$1::bigint) AS ok," +
      "pg_backend_pid() AS pid",
      [LOCK]
    );

    assert.equal(main.rows[0].ok, true);
    pid = main.rows[0].pid;

    const secondary = await db.query(
      "SELECT pg_try_advisory_lock(" +
      "$1::int,$2::int) AS ok",
      [LOCK, FENCE]
    );

    assert.equal(
      secondary.rows[0].ok,
      true
    );

    await verifyLocks();
    await verifyXid();

    inventory(
      [MARKER, JOURNAL],
      []
    );

    pass("RECOVERY_LOCKS_AND_COMMITTED_XID");


    /* ======================================
       FRESH PRE-TRANSITION SQL SNAPSHOT
    ====================================== */

    phase = "VERIFY_LIVE_BASELINE";

    const liveBeforeSha = await verifyLive();

    inventory(
      [MARKER, JOURNAL],
      []
    );

    assert.equal(rh(JOURNAL), JOURNAL_SHA);

    pass("LIVE_SEVEN_ACCOUNT_BASELINE_REVERIFIED");


    /* ======================================
       PRESERVE BYTE-EXACT JOURNAL COPY
       BEFORE ANY GATE TRANSITION
    ====================================== */

    phase = "DURABLE_TRANSITION_INTENT";

    const journalBytes =
      adapter.readPrivate(rp(JOURNAL));

    assert.equal(
      hash(journalBytes),
      JOURNAL_SHA
    );

    writeBytesExclusive(
      ep(PRESERVED),
      journalBytes
    );

    assert.equal(
      fh(PRESERVED),
      JOURNAL_SHA
    );

    parent.writeExclusive(ep(INTENT), {
      version: VERSION,
      operationId: OPERATION,
      uid: UID,
      database: DB,
      databaseUser: USER,

      registrationReceiptSha256: RECEIPT_SHA,
      recoveryVerificationSha256: VERIFICATION_SHA,
      controllerIdentitySha256: markerSha,
      journalSha256: JOURNAL_SHA,

      preservedJournalSha256: fh(PRESERVED),
      manifestSha256: MANIFEST_SHA,
      liveSnapshotSha256: liveBeforeSha,

      writerTransaction: receipt.writerTransaction,
      recoveryBackendPid: pid,

      state: "ARCHIVE_AUTHORIZED",

      productionCutover: false
    });

    intentSha = fh(INTENT);


    /*
     * This marker keeps the strict persistent
     * gate closed after the journal is moved.
     */

    parent.writeExclusive(rp(PENDING), {
      version: VERSION,
      operationId: OPERATION,
      transitionIntentSha256: intentSha,
      journalSha256: JOURNAL_SHA,
      manifestSha256: MANIFEST_SHA,

      state: "TRANSITION_PENDING"
    });

    pendingSha = rh(PENDING);

    await verifyLocks();
    await verifyXid();

    inventory(
      [MARKER, JOURNAL, PENDING],
      [PRESERVED, INTENT]
    );

    assert.equal(rh(JOURNAL), JOURNAL_SHA);
    assert.equal(rh(PENDING), pendingSha);
    assert.equal(fh(INTENT), intentSha);
    assert.equal(fh(PRESERVED), JOURNAL_SHA);

    pass("TRANSITION_INTENT_AND_PENDING_FENCE_DURABLE");


    /* ======================================
       ARCHIVE ORIGINAL JOURNAL
       NO UNLINK AND NO OVERWRITE
    ====================================== */

    phase = "ATOMIC_JOURNAL_ARCHIVE";

    archiveFile(
      rp(JOURNAL),
      ep(ARCHIVE)
    );

    journalMoved = true;

    assertArchived();

    inventory(
      [MARKER, PENDING],
      [PRESERVED, INTENT, ARCHIVE]
    );

    pass("ORIGINAL_JOURNAL_ARCHIVED_BYTE_EXACT");


    /*
     * The original journal has moved.
     * Strict gate must still reject mutation
     * because the pending marker remains.
     */

    assert.throws(
      () => gate.assertClear(),
      /UNRESOLVED_RECOVERY_ARTIFACTS/
    );

    assert.equal(rh(PENDING), pendingSha);

    pass("STRICT_GATE_BLOCKED_WHILE_RELEASE_PENDING");


    /* ======================================
       INDEPENDENT POST-ARCHIVE VERIFICATION
    ====================================== */

    phase = "POST_ARCHIVE_SQL_VERIFICATION";

    const liveAfterSha = await verifyLive();

    assertArchived();

    inventory(
      [MARKER, PENDING],
      [PRESERVED, INTENT, ARCHIVE]
    );

    assert.equal(rh(PENDING), pendingSha);

    assert.throws(
      () => gate.assertClear(),
      /UNRESOLVED_RECOVERY_ARTIFACTS/
    );

    pass("POST_ARCHIVE_DATABASE_BASELINE_UNCHANGED");


    /* ======================================
       DURABLE GATE RELEASE AUTHORIZATION
    ====================================== */

    phase = "DURABLE_RELEASE_AUTHORIZATION";

    parent.writeExclusive(ep(AUTHORIZATION), {
      version: VERSION,
      operationId: OPERATION,
      uid: UID,
      database: DB,

      registrationReceiptSha256: RECEIPT_SHA,
      recoveryVerificationSha256: VERIFICATION_SHA,
      controllerIdentitySha256: markerSha,

      transitionIntentSha256: intentSha,
      pendingMarkerSha256: pendingSha,

      archivedJournalSha256: fh(ARCHIVE),
      preservedJournalSha256: fh(PRESERVED),

      manifestSha256: MANIFEST_SHA,
      liveSnapshotSha256: liveAfterSha,

      postgresTransactionStatus: "committed",

      newBusinessCommits: 0,
      state: "GATE_RELEASE_AUTHORIZED",
      productionCutover: false
    });

    authorizationSha = fh(AUTHORIZATION);

    await verifyLocks();
    await verifyXid();

    inventory(
      [MARKER, PENDING],
      [
        PRESERVED,
        INTENT,
        ARCHIVE,
        AUTHORIZATION
      ]
    );

    assertArchived();

    assert.equal(rh(PENDING), pendingSha);

    assert.equal(
      fh(AUTHORIZATION),
      authorizationSha
    );

    pass("GATE_RELEASE_AUTHORIZATION_DURABLE");


    /* ======================================
       ARCHIVE PENDING MARKER

       Do not delete the transition marker.
    ====================================== */

    phase = "RELEASE_STRICT_RECOVERY_GATE";

    archiveFile(
      rp(PENDING),
      ep(RELEASE)
    );

    pendingMoved = true;

    assert.equal(fh(RELEASE), pendingSha);

    inventory(
      [MARKER],
      [
        PRESERVED,
        INTENT,
        ARCHIVE,
        AUTHORIZATION,
        RELEASE
      ]
    );

    assertArchived();

    assert.equal(gate.assertClear(), true);

    await verifyLocks();
    await verifyXid();

    pass("STRICT_GATE_CLEAR_ALL_ARTIFACTS_RETAINED");


    /* ======================================
       FINAL PERSISTENT TRANSITION RECEIPT

       Future authentication controller must
       pin this receipt before mutation.
    ====================================== */

    phase = "FINAL_GATE_CLEAR_RECEIPT";

    parent.writeExclusive(ep(FINAL), {
      version: VERSION,
      operationId: OPERATION,
      uid: UID,
      database: DB,
      databaseUser: USER,

      registrationReceiptSha256: RECEIPT_SHA,
      recoveryVerificationSha256: VERIFICATION_SHA,
      controllerIdentitySha256: markerSha,

      transitionIntentSha256: intentSha,
      releaseAuthorizationSha256: authorizationSha,
      releaseMarkerSha256: fh(RELEASE),

      archivedJournalSha256: fh(ARCHIVE),
      preservedJournalSha256: fh(PRESERVED),

      manifestSha256: MANIFEST_SHA,
      liveSnapshotSha256: liveAfterSha,

      postgresTransactionStatus: "committed",
      writerTransaction: receipt.writerTransaction,

      accounts: 7,
      wallets: 7,
      operations: 28,
      ledger: 35,
      holds: 5,
      trustedDevices: 4,
      manifestTables: 28,

      usersJsonPresent: false,

      newBusinessCommits: 0,

      journalArchived: true,
      recoveryArtifactsDeleted: false,

      recoveryRequired: false,
      actualWriterEnabled: false,

      productionCutover: false,

      state: "REGISTRATION_RECOVERY_GATE_CLEAR"
    });

    finalReceiptWritten = true;
    finalSha = fh(FINAL);

    inventory(
      [MARKER],
      [
        PRESERVED,
        INTENT,
        ARCHIVE,
        AUTHORIZATION,
        RELEASE,
        FINAL
      ]
    );

    assertArchived();

    assert.equal(
      fh(AUTHORIZATION),
      authorizationSha
    );

    assert.equal(fh(RELEASE), pendingSha);
    assert.equal(fh(FINAL), finalSha);
    assert.equal(gate.assertClear(), true);

    await verifyLocks();

    pass("FINAL_GATE_CLEAR_RECEIPT_DURABLE");

    const unlockSecondary = await db.query(
      "SELECT pg_advisory_unlock(" +
      "$1::int,$2::int) AS ok",
      [LOCK, FENCE]
    );

    assert.equal(
      unlockSecondary.rows[0].ok,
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

  assert.equal(checks.length, 14);

  console.log(JSON.stringify({
    version: VERSION,

    passed: checks.length,
    expected: 14,

    database: DB,
    uid: UID,
    operationId: OPERATION,

    evidenceDirectory: DIRECTORY,

    registrationReceiptSha256: RECEIPT_SHA,

    recoveryVerificationSha256: VERIFICATION_SHA,

    gateClearReceiptSha256: finalSha,

    transitionIntentSha256: intentSha,

    releaseAuthorizationSha256: authorizationSha,

    archivedJournalSha256: JOURNAL_SHA,

    verifiedManifestSha256: MANIFEST_SHA,

    postgresTransactionStatus: "committed",

    accounts: 7,
    wallets: 7,
    operations: 28,
    ledger: 35,
    holds: 5,
    trustedDevices: 4,
    manifestTables: 28,

    usersJsonPresent: false,

    newBusinessCommits: 0,

    journalArchived: true,
    recoveryArtifactsDeleted: false,

    actualJournalArmed: false,
    actualJournalCleared: true,

    strictRecoveryGateClear: true,
    recoveryRequired: false,

    actualWriterEnabled: false,
    productionCutover: false,

    status:
      "PASS_CONTROLLED_REGISTRATION_GATE_TRANSITION"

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
    "--transition"
  ].includes(mode));

  if (mode === "--check") {
    assert.equal(process.argv.length, 3);
    assert.equal(raw, undefined);
  } else {
    assert.equal(process.argv.length, 4);

    assert.equal(
      process.argv[3],
      "CONFIRM_REGISTRATION_ARCHIVE"
    );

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
      journalArchived: false,

      newBusinessCommits: 0,

      recoveryArtifactsDeleted: false,

      productionCutover: false,

      status:
        "PASS_REGISTRATION_GATE_TRANSITION_PREFLIGHT"

    }, null, 2));

    return;
  }

  await transition(raw, context);
}

main().catch(error => {
  console.error(
    "[REGISTRATION TRANSITION FAILED]",

    JSON.stringify({
      phase,

      code: error.code || error.name,

      passed: checks.length,

      journalMoved,
      pendingMoved,
      finalReceiptWritten,

      automaticRetry: false,

      productionCutover: false,

      status:
        "STOP_AND_INSPECT_GATE_TRANSITION"

    }, null, 2)
  );

  process.exitCode = 1;
});
