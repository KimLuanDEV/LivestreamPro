
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4C.5

   CONTROLLED AUTHENTICATION GATE TRANSITION

   PINNED RECOVERY RECEIPT
   EXCLUSIVE RECOVERY FENCES
   DURABLE RELEASE AUTHORIZATION
   BYTE-EXACT JOURNAL ARCHIVAL

   NO AUTH MUTATION
   NO AUTOMATIC RETRY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4C.5";

const RECOVERY_VERSION =
  "V22.0D.3B.7D.2B.2C.4C.4";

const SOURCE =
  "lsp-render-auth-actual-recovery-lab.js";

const SOURCE_SHA =
  "e83a29edb2ca644c29968d4b1f5f55272916d99aaaf0c654d2568f35526e73a4";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const UID =
  "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

const OPERATION_ID =
  "c3abf33c-a0a5-47fe-882a-84f862950208";

const XID = "13018";

const ROOT = "/var/lsp-recovery";

const ACTUAL = path.join(
  ROOT, "actual-parent-v22"
);

const DIRECTORY = path.join(
  ROOT,
  "actual-auth-commit-" + OPERATION_ID
);

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const PRESERVED =
  "auth-journal-preserved.json";

const ARCHIVED =
  "auth-journal-archived.json";

const RECOVERY_RECEIPT =
  "auth-recovery-verification.json";

const TRANSITION_INTENT =
  "auth-gate-transition-intent.json";

const RELEASE_AUTHORIZATION =
  "auth-gate-release-authorization.json";

const CLEAR_RECEIPT =
  "auth-gate-clear-receipt.json";

const MANIFEST_SHA =
  "c94a0f2086c4261b74fa9d7b9d7ef60fe8571c95ab6e7ea2fdf94403ac47e17c";

const OLD_MANIFEST_SHA =
  "86bc0e86239d5c0562c864a90cf739b1706cb0a8dd93bf66a608a6a0092a29b9";

const COMMIT_RECEIPT_SHA =
  "93523d820f34306eac6b028e1fcf7053d88478818ffb2d0a16ddef62745d7a9e";

const JOURNAL_SHA =
  "5ac292f0c9c6e53eb5e90a48ac813d524e51c14008d2fe29d8dc32c3d33890b4";

const RECOVERY_RECEIPT_SHA =
  "8818f618f06209b71118919d55c0ad5433b4082b18cd1cf815073333f97cfe9a";

const VERIFIED_SNAPSHOT_SHA =
  "c680af8659e7c06441580235be9741ec43ff19c3b988e007072e26a6780c5c33";

const RECOVERY_HOST =
  "srv-dc85nb6q1p3s73cmvh50-559f6b75c4-ngdcq";

const COMMIT_HOST =
  "srv-dc85nb6q1p3s73cmvh50-5d5bbc9d8f-b4h52";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const json = value =>
  JSON.stringify(value);

const checks = [];

let phase = "START";

let releaseAuthorized = false;
let journalArchived = false;
let gateCleared = false;


function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[AUTH GATE TRANSITION]",
    name,
    "PASS"
  );

}


function absent(file) {

  try {

    fs.lstatSync(file);

  } catch (error) {

    if (error.code === "ENOENT") {
      return true;
    }

    throw error;

  }

  throw new Error(
    "UNEXPECTED_EXISTING_ARTIFACT"
  );

}


function replaceOnce(source, before, after) {

  assert.equal(
    source.split(before).length,
    2,
    "RECOVERY_OVERLAY_ANCHOR_CHANGED"
  );

  return source.replace(
    before,
    () => after
  );

}


/* ==========================================
   PINNED RECOVERY OVERLAY

   Two controlled changes:

   1. Accept the existing recovery receipt.
   2. Require that receipt instead of
      requiring its absence.

   No source is modified on disk.
   No recovery entrypoint is executed.
========================================== */

function loadRecovery() {

  const filename = path.join(
    __dirname, SOURCE
  );

  const bytes = fs.readFileSync(filename);

  assert.equal(
    hash(bytes),
    SOURCE_SHA,
    "RECOVERY_SOURCE_CHANGED"
  );

  let source = bytes.toString("utf8");

  source = replaceOnce(

    source,

    `[
      ...NAMES,
      COMMIT_RECEIPT
    ].sort()`,

    `[
      ...NAMES,
      COMMIT_RECEIPT,
      RECOVERY_RECEIPT
    ].sort()`

  );

  source = replaceOnce(

    source,

    `  absent(

    path.join(
      DIRECTORY,
      RECOVERY_RECEIPT
    )

  );`,

    `  assert.equal(

    readRecord(
      api,
      DIRECTORY,
      RECOVERY_RECEIPT
    ).sha256,

    "${RECOVERY_RECEIPT_SHA}"

  );`

  );

  source = replaceOnce(

    source,

    "\nmain().catch(error => {",

    "\nif (require.main === module) main().catch(error => {"

  );

  source += `

module.exports = Object.freeze({

  preflight

});

`;

  new vm.Script(
    Module.wrap(source)
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   OFFLINE PERSISTENT PREFLIGHT
========================================== */

function preflight(report) {

  phase = "PINNED_RECOVERY_PREFLIGHT";

  const mark = name => {

    if (report) pass(name);

  };

  const recovery = loadRecovery();

  const context =
    recovery.preflight(false);

  const {
    api,
    parent,
    blocked,
    classifier,
    evidence
  } = context;

  mark("PINNED_RECOVERY_AND_COMMIT_CHAIN");


  /* Verify the exact recovery receipt */

  const bytes = api.privateRead(

    DIRECTORY,

    RECOVERY_RECEIPT

  );

  assert.equal(
    hash(bytes),
    RECOVERY_RECEIPT_SHA
  );

  const r = JSON.parse(
    bytes.toString("utf8")
  );

  assert.equal(
    r.version,
    RECOVERY_VERSION
  );

  assert.equal(

    r.mode,

    "INDEPENDENT_PERSISTENT_AUTH_RECOVERY"

  );

  assert.equal(r.database, DB);
  assert.equal(r.databaseUser, USER);
  assert.equal(r.uid, UID);
  assert.equal(r.operationId, OPERATION_ID);
  assert.equal(r.evidenceDirectory, DIRECTORY);
  assert.equal(r.postgresXid, XID);

  assert.equal(

    r.postgresTransactionStatus,

    "committed"

  );

  assert.equal(

    r.classification,

    "MATCH_COMMIT_DELTA"

  );

  assert.equal(

    r.previousCommitReceiptSha256,

    COMMIT_RECEIPT_SHA

  );

  assert.equal(
    r.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(

    r.previousManifestSha256,

    OLD_MANIFEST_SHA

  );

  assert.equal(

    r.verifiedManifestSha256,

    MANIFEST_SHA

  );

  assert.equal(

    r.verifiedSnapshotSha256,

    VERIFIED_SNAPSHOT_SHA

  );

  assert.equal(
    r.recoveryHost,
    RECOVERY_HOST
  );

  assert.equal(
    r.previousCommitHost,
    COMMIT_HOST
  );

  assert.notEqual(
    r.recoveryHost,
    r.previousCommitHost
  );

  assert.equal(r.accounts, 7);
  assert.equal(r.wallets, 7);
  assert.equal(r.operations, 28);
  assert.equal(r.ledger, 35);
  assert.equal(r.holds, 5);
  assert.equal(r.trustedDevices, 5);
  assert.equal(r.manifestTables, 28);

  assert.equal(
    r.independentRecoveryVerified,
    true
  );

  assert.equal(r.databaseReadOnly, true);
  assert.equal(r.actualJournalArmed, true);
  assert.equal(r.recoveryRequired, true);

  for (const key of [

    "usersJsonPresent",
    "gateReleaseAuthorized",
    "actualWriterEnabled",
    "recoveryArtifactsDeleted",
    "productionCutover"

  ]) {

    assert.equal(r[key], false);

  }

  assert.equal(r.newBusinessCommits, 0);

  mark("EXACT_PINNED_RECOVERY_RECEIPT");


  /* Verify original evidence hashes */

  assert.deepEqual(

    r.evidenceHashes,

    evidence.evidenceHashes

  );

  const originalHashes = Object.freeze({

    ...evidence.evidenceHashes,

    [RECOVERY_RECEIPT]:
      RECOVERY_RECEIPT_SHA

  });

  const directoryIdentity =
    api.privateDirectory(DIRECTORY);

  const controllerIdentity =
    parent.verifyRuntimeDirectory();

  assert.equal(

    directoryIdentity.dev,

    controllerIdentity.dev

  );

  function verifyOriginals() {

    api.labGuard(parent);

    const d =
      api.privateDirectory(DIRECTORY);

    const c =
      parent.verifyRuntimeDirectory();

    assert.equal(d.dev, directoryIdentity.dev);
    assert.equal(d.ino, directoryIdentity.ino);

    assert.equal(c.dev, controllerIdentity.dev);
    assert.equal(c.ino, controllerIdentity.ino);

    for (const [name, expected] of

      Object.entries(originalHashes)

    ) {

      assert.equal(

        hash(api.privateRead(
          DIRECTORY, name
        )),

        expected,

        "ORIGINAL_EVIDENCE_CHANGED"

      );

    }

    return true;

  }

  verifyOriginals();

  mark("ALL_ORIGINAL_EVIDENCE_PINNED");


  /* Never overwrite previous transition files */

  for (const name of [

    ARCHIVED,

    TRANSITION_INTENT,

    RELEASE_AUTHORIZATION,

    CLEAR_RECEIPT

  ]) {

    absent(path.join(DIRECTORY, name));

  }

  mark("NO_PREVIOUS_GATE_TRANSITION");


  const liveJournal = blocked.verify();

  const preserved = api.privateRead(

    DIRECTORY,

    PRESERVED

  );

  assert.equal(hash(preserved), JOURNAL_SHA);

  assert.ok(

    liveJournal.raw.equals(preserved)

  );

  verifyOriginals();

  mark("BLOCKED_GATE_AND_BYTE_EXACT_JOURNAL");

  return Object.freeze({

    ...context,

    originalHashes,

    verifyOriginals

  });

}


/* ==========================================
   ACTUAL CONTROLLED TRANSITION

   Database access remains read only.
========================================== */

async function actual(raw, context) {

  const {
    api,
    parent,
    blocked,
    classifier,
    evidence,
    originalHashes,
    verifyOriginals
  } = context;

  phase = "STRICT_DATABASE_TARGET";

  const zero = api.helpers(

    "lsp-render-gift-pk-zero-boot-lab.js",

    [
      "guard",
      "loadWiring",
      "financialUrl"
    ]

  );

  const observer = api.helpers(

    "lsp-render-auth-independent-observer-lab.js",

    ["capture"]

  );

  const { loaded } =
    zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  const url =
    zero.financialUrl(raw, src);

  const target = new URL(url);

  assert.equal(
    target.pathname,
    "/" + DB
  );

  assert.equal(

    decodeURIComponent(target.username),

    USER

  );

  const { Client } = require("pg");

  const db = new Client({

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout: 60000,

    application_name:
      "LSP-V22-AuthGateTransition"

  });

  let poisoned = false;
  let pid;

  let intentSha;
  let authorizationSha;
  let clearReceiptSha;

  let finalSnapshotSha;

  const addedHashes = new Map();

  db.on("error", () => {

    poisoned = true;

  });


  /* Exclusive filesystem writes */

  function write(name, value) {

    verifyOriginals();

    const file = path.join(
      DIRECTORY, name
    );

    absent(file);

    parent.writeExclusive(
      file, value
    );

    api.syncDirectory(DIRECTORY);

    const bytes = api.privateRead(
      DIRECTORY, name
    );

    assert.deepEqual(

      JSON.parse(bytes.toString("utf8")),

      value

    );

    const sha = hash(bytes);

    addedHashes.set(name, sha);

    return sha;

  }


  function verifyNewEvidence() {

    for (const [name, expected] of

      addedHashes.entries()

    ) {

      assert.equal(

        hash(api.privateRead(
          DIRECTORY, name
        )),

        expected

      );

    }

  }


  function verifyArchive() {

    const archived = api.privateRead(

      DIRECTORY,

      ARCHIVED

    );

    const preserved = api.privateRead(

      DIRECTORY,

      PRESERVED

    );

    assert.equal(hash(archived), JOURNAL_SHA);

    assert.equal(hash(preserved), JOURNAL_SHA);

    assert.ok(
      archived.equals(preserved)
    );

    absent(path.join(ACTUAL, JOURNAL));

    return true;

  }


  function verifyClearGate() {

    verifyOriginals();

    verifyArchive();

    assert.deepEqual(

      fs.readdirSync(ACTUAL).sort(),

      ["controller-identity.json"]

    );

    /*
     * Reopen the original strict gate.
     * No custom bypass or reset.
     */

    const gateApi = require(

      "./lsp-render-auth-persistent-gate-lab"

    );

    const freshGate =
      gateApi.createPersistentGate(parent);

    assert.equal(

      freshGate.assertClear(),

      true

    );

    api.strictGate(
      parent, freshGate
    );

    verifyNewEvidence();

    return true;

  }


  /* Database ownership and exclusive fences */

  async function verifyLocks() {

    assert.equal(poisoned, false);

    api.labGuard(parent);

    const connection = await db.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        pg_backend_pid() AS pid,

        current_setting(
          'transaction_read_only'
        ) AS ro

    `);

    const c = connection.rows[0];

    assert.equal(c.db, DB);
    assert.equal(c.username, USER);
    assert.equal(c.pid, pid);
    assert.equal(c.ro, "on");

    const peers = await db.query(`

      SELECT pid

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

      ORDER BY pid

    `);

    assert.deepEqual(

      peers.rows.map(row => row.pid),

      [pid]

    );

    const prepared = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database = current_database()

    `);

    assert.equal(
      prepared.rows[0].n,
      0
    );

    const locks = await db.query(`

      SELECT

        count(*) FILTER (

          WHERE classid = 0::oid

            AND objid = $1::oid

            AND objsubid = 1

        )::int AS parent_lock,

        count(*) FILTER (

          WHERE classid = $1::oid

            AND objid = $2::oid

            AND objsubid = 2

        )::int AS secondary_lock

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (

          SELECT oid

          FROM pg_database

          WHERE datname = current_database()

        )

        AND pid = $3

        AND mode = 'ExclusiveLock'

        AND granted

    `, [LOCK, FENCE, pid]);

    assert.equal(
      locks.rows[0].parent_lock,
      1
    );

    assert.equal(
      locks.rows[0].secondary_lock,
      1
    );

    verifyOriginals();
    verifyNewEvidence();

  }


  async function verifyXid() {

    const result = await db.query(

      "SELECT pg_xact_status($1::xid8) AS status",

      [XID]

    );

    assert.equal(result.rowCount, 1);

    assert.equal(

      result.rows[0].status,

      "committed"

    );

  }


  async function verifySnapshot() {

    const snapshot = await observer.capture(db);

    assert.equal(

      hash(json(snapshot.manifest)),

      MANIFEST_SHA

    );

    assert.deepEqual(

      snapshot.manifest,

      evidence.after.manifest

    );

    assert.deepEqual(

      snapshot.devices,

      evidence.after.devices

    );

    assert.deepEqual(

      snapshot.triggers,

      evidence.after.triggers

    );

    assert.equal(snapshot.usersPresent, false);

    assert.equal(

      snapshot.usersSha256,

      evidence.after.usersSha256

    );

    assert.ok(

      snapshot.dbTimeMs >=
      evidence.after.dbTimeMs

    );

    assert.equal(snapshot.devices.length, 5);

    assert.equal(

      classifier.classify({

        before: evidence.before,

        after: snapshot,

        intent: evidence.intent

      }),

      "MATCH_COMMIT_DELTA"

    );

    return snapshot;

  }


  try {

    /* ======================================
       READ-ONLY DEPLOYMENT
    ====================================== */

    phase = "READ_ONLY_DEPLOYMENT";

    blocked.verify();

    assert.notEqual(
      os.hostname(),
      RECOVERY_HOST
    );

    await db.connect();

    await src.h.verifyConnection(db);

    const result = await db.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        session_user AS session_username,

        pg_backend_pid() AS pid,

        current_setting(
          'transaction_read_only'
        ) AS ro,

        current_setting(
          'default_transaction_read_only'
        ) AS default_ro,

        current_setting('fsync') AS fsync,

        pg_is_in_recovery() AS standby,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const identity = result.rows[0];

    assert.equal(identity.db, DB);
    assert.equal(identity.username, USER);
    assert.equal(identity.session_username, USER);
    assert.equal(identity.ro, "on");
    assert.equal(identity.default_ro, "on");
    assert.equal(identity.fsync, "on");
    assert.equal(identity.standby, false);
    assert.equal(identity.tls, true);

    pid = identity.pid;

    pass("TRANSITION_READ_ONLY_DEPLOYMENT");


    /* ======================================
       EXCLUSIVE RECOVERY FENCES
    ====================================== */

    phase = "ACQUIRE_RECOVERY_FENCES";

    const parentLock = await db.query(

      "SELECT pg_try_advisory_lock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(
      parentLock.rows[0].ok,
      true
    );

    const secondaryLock = await db.query(

      `SELECT pg_try_advisory_lock(
        $1::int,$2::int
      ) AS ok`,

      [LOCK, FENCE]

    );

    assert.equal(
      secondaryLock.rows[0].ok,
      true
    );

    await verifyLocks();

    blocked.verify();

    pass("EXCLUSIVE_TRANSITION_FENCES");


    /* ======================================
       REVERIFY THE ORIGINAL COMMIT
    ====================================== */

    phase = "COMMITTED_XID";

    await verifyXid();

    pass("COMMITTED_XID_13018_REVERIFIED");

    phase = "PRE_TRANSITION_MANIFEST";

    const before = await verifySnapshot();

    const beforeSnapshotSha =
      hash(json(before));

    await verifyLocks();

    blocked.verify();

    pass("LIVE_COMMITTED_MANIFEST_EXACT");


    /* ======================================
       DURABLE TRANSITION INTENT
    ====================================== */

    phase = "DURABLE_TRANSITION_INTENT";

    const transitionId =
      crypto.randomUUID();

    intentSha = write(

      TRANSITION_INTENT,

      {

        version: VERSION,

        transitionId,

        operationId: OPERATION_ID,

        uid: UID,

        database: DB,

        postgresXid: XID,

        postgresTransactionStatus:
          "committed",

        classification:
          "MATCH_COMMIT_DELTA",

        manifestSha256:
          MANIFEST_SHA,

        snapshotSha256:
          beforeSnapshotSha,

        commitReceiptSha256:
          COMMIT_RECEIPT_SHA,

        recoveryReceiptSha256:
          RECOVERY_RECEIPT_SHA,

        journalSha256:
          JOURNAL_SHA,

        originalEvidenceHashes:
          originalHashes,

        archiveName:
          ARCHIVED,

        controllerPid:
          pid,

        parentLock:
          LOCK,

        secondaryFence:
          FENCE,

        databaseReadOnly:
          true,

        gateReleaseAuthorized:
          false,

        productionCutover:
          false

      }

    );

    await verifyLocks();

    blocked.verify();

    pass("TRANSITION_INTENT_DURABLE");


    /* ======================================
       DURABLE GATE RELEASE AUTHORIZATION
    ====================================== */

    phase = "DURABLE_RELEASE_AUTHORIZATION";

    await verifyXid();

    const lastBefore = await verifySnapshot();

    assert.deepEqual(

      lastBefore.manifest,

      before.manifest

    );

    await verifyLocks();

    blocked.verify();

    absent(path.join(
      DIRECTORY, ARCHIVED
    ));

    authorizationSha = write(

      RELEASE_AUTHORIZATION,

      {

        version: VERSION,

        transitionId,

        operationId:
          OPERATION_ID,

        postgresXid:
          XID,

        postgresTransactionStatus:
          "committed",

        transitionIntentSha256:
          intentSha,

        recoveryReceiptSha256:
          RECOVERY_RECEIPT_SHA,

        journalSha256:
          JOURNAL_SHA,

        manifestSha256:
          MANIFEST_SHA,

        verifiedSnapshotSha256:
          hash(json(lastBefore)),

        allowedAction:
          "ARCHIVE_EXACT_AUTH_JOURNAL_ONCE",

        archiveName:
          ARCHIVED,

        controllerPid:
          pid,

        gateReleaseAuthorized:
          true,

        mutationAuthorized:
          false,

        automaticRetryAllowed:
          false,

        productionCutover:
          false

      }

    );

    await verifyLocks();

    await verifyXid();

    blocked.verify();

    verifyNewEvidence();

    releaseAuthorized = true;

    pass("EXACT_GATE_RELEASE_AUTHORIZATION_DURABLE");


    /* ======================================
       ATOMIC SAME-FILESYSTEM ARCHIVAL

       Release authorization is durable
       BEFORE moving the actual journal.

       Never call unlink or rm.
       Never overwrite an existing archive.
    ====================================== */

    phase = "ATOMIC_JOURNAL_ARCHIVAL";

    assert.equal(releaseAuthorized, true);

    const sourceFile = path.join(
      ACTUAL, JOURNAL
    );

    const archiveFile = path.join(
      DIRECTORY, ARCHIVED
    );

    absent(archiveFile);

    const liveJournal = blocked.verify();

    const preserved = api.privateRead(

      DIRECTORY,

      PRESERVED

    );

    assert.ok(
      liveJournal.raw.equals(preserved)
    );

    assert.equal(
      liveJournal.sha256,
      JOURNAL_SHA
    );

    assert.equal(

      fs.statSync(ACTUAL).dev,

      fs.statSync(DIRECTORY).dev

    );

    /*
     * No asynchronous gap between
     * final archive check and rename.
     */

    fs.renameSync(
      sourceFile,
      archiveFile
    );

    journalArchived = true;

    /*
     * Persist rename on both directories.
     */

    api.syncDirectory(DIRECTORY);

    api.syncDirectory(ACTUAL);

    verifyArchive();

    assert.equal(
      verifyClearGate(),
      true
    );

    gateCleared = true;

    pass("BYTE_EXACT_ARCHIVAL_AND_STRICT_GATE_CLEAR");


    /* ======================================
       FINAL INDEPENDENT SNAPSHOT
    ====================================== */

    phase = "POST_TRANSITION_VERIFICATION";

    await verifyLocks();

    await verifyXid();

    const after = await verifySnapshot();

    assert.deepEqual(
      after.manifest,
      before.manifest
    );

    assert.deepEqual(
      after.devices,
      before.devices
    );

    assert.deepEqual(
      after.triggers,
      before.triggers
    );

    finalSnapshotSha =
      hash(json(after));

    verifyClearGate();

    const receipt = {

      version: VERSION,

      mode:
        "CONTROLLED_AUTH_GATE_TRANSITION",

      transitionId,

      operationId:
        OPERATION_ID,

      uid: UID,

      database: DB,

      databaseUser: USER,

      postgresXid:
        XID,

      postgresTransactionStatus:
        "committed",

      classification:
        "MATCH_COMMIT_DELTA",

      manifestSha256:
        MANIFEST_SHA,

      beforeSnapshotSha256:
        beforeSnapshotSha,

      afterSnapshotSha256:
        finalSnapshotSha,

      commitReceiptSha256:
        COMMIT_RECEIPT_SHA,

      recoveryReceiptSha256:
        RECOVERY_RECEIPT_SHA,

      transitionIntentSha256:
        intentSha,

      releaseAuthorizationSha256:
        authorizationSha,

      archivedJournalSha256:
        JOURNAL_SHA,

      preservedJournalSha256:
        JOURNAL_SHA,

      originalEvidenceHashes:
        originalHashes,

      evidenceDirectory:
        DIRECTORY,

      archiveName:
        ARCHIVED,

      transitionHost:
        os.hostname(),

      controllerPid:
        pid,

      accounts: 7,

      wallets: 7,

      operations: 28,

      ledger: 35,

      holds: 5,

      trustedDevices: 5,

      manifestTables: 28,

      databaseReadOnly: true,

      journalArchived: true,

      journalByteExact: true,

      actualJournalArmed: false,

      recoveryRequired: false,

      strictGateClear: true,

      actualWriterEnabled: false,

      recoveryArtifactsDeleted: false,

      usersJsonPresent: false,

      newBusinessCommits: 0,

      productionCutover: false

    };

    clearReceiptSha = write(

      CLEAR_RECEIPT,

      receipt

    );

    await verifyLocks();

    await verifyXid();

    verifyOriginals();

    verifyNewEvidence();

    verifyClearGate();

    assert.deepEqual(

      fs.readdirSync(DIRECTORY).sort(),

      [

        ...Object.keys(originalHashes),

        TRANSITION_INTENT,

        RELEASE_AUTHORIZATION,

        ARCHIVED,

        CLEAR_RECEIPT

      ].sort()

    );

    pass("FINAL_RECEIPT_AND_UNCHANGED_DATABASE");


    /* ======================================
       RELEASE BOTH RECOVERY FENCES
    ====================================== */

    phase = "RELEASE_TRANSITION_FENCES";

    const unlockSecondary = await db.query(

      `SELECT pg_advisory_unlock(
        $1::int,$2::int
      ) AS ok`,

      [LOCK, FENCE]

    );

    assert.equal(
      unlockSecondary.rows[0].ok,
      true
    );

    const unlockParent = await db.query(

      "SELECT pg_advisory_unlock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(
      unlockParent.rows[0].ok,
      true
    );

  } finally {

    await db.end();

  }

  verifyClearGate();

  assert.equal(checks.length, 8);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 8,

    database: DB,

    uid: UID,

    operationId:
      OPERATION_ID,

    postgresXid:
      XID,

    postgresTransactionStatus:
      "committed",

    accounts: 7,

    wallets: 7,

    operations: 28,

    ledger: 35,

    holds: 5,

    trustedDevices: 5,

    manifestTables: 28,

    manifestSha256:
      MANIFEST_SHA,

    evidenceDirectory:
      DIRECTORY,

    recoveryReceiptSha256:
      RECOVERY_RECEIPT_SHA,

    transitionIntentSha256:
      intentSha,

    releaseAuthorizationSha256:
      authorizationSha,

    gateClearReceiptSha256:
      clearReceiptSha,

    archivedJournalSha256:
      JOURNAL_SHA,

    preservedJournalSha256:
      JOURNAL_SHA,

    verifiedSnapshotSha256:
      finalSnapshotSha,

    journalArchived: true,

    journalByteExact: true,

    actualJournalArmed: false,

    recoveryRequired: false,

    strictGateClear: true,

    databaseConnected: true,

    databaseReadOnly: true,

    actualWriterEnabled: false,

    recoveryArtifactsDeleted: false,

    usersJsonPresent: false,

    newBusinessCommits: 0,

    productionCutover: false,

    status:
      "PASS_AUTH_CONTROLLED_GATE_TRANSITION"

  }, null, 2));

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--transition"].includes(mode)

  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  if (mode === "--check") {

    assert.equal(process.argv.length, 3);

    assert.equal(raw, undefined);

    preflight(true);

    assert.equal(checks.length, 5);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 5,

      databaseConnected: false,

      actualJournalArmed: true,

      recoveryRequired: true,

      gateReleaseAuthorized: false,

      actualWriterEnabled: false,

      newBusinessCommits: 0,

      productionCutover: false,

      status:
        "PASS_AUTH_GATE_TRANSITION_PREFLIGHT"

    }, null, 2));

    return;

  }

  assert.equal(process.argv.length, 4);

  assert.equal(

    process.argv[3],

    "CONFIRM_AUTH_GATE_RELEASE"

  );

  assert.ok(

    typeof raw === "string" &&

    raw.length > 0

  );

  const context = preflight(false);

  await actual(raw, context);

}


main().catch(error => {

  /*
   * Report progress without printing
   * database URL, credentials or tokens.
   *
   * Never automatically retry or
   * move the archived journal back.
   */

  console.error(JSON.stringify({

    version: VERSION,

    status:
      "AUTH_GATE_TRANSITION_STOPPED",

    phase,

    code:

      /^[A-Z][A-Z0-9_]{0,80}$/.test(
        error?.code || ""
      )

        ? error.code

        : "CHECK_FAILED",

    releaseAuthorized,

    journalArchived,

    gateCleared,

    evidenceMustBePreserved: true,

    automaticRetryAllowed: false,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

});
