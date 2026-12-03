
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4C.4

   INDEPENDENT PERSISTENT AUTH RECOVERY

   CROSS-DEPLOYMENT EVIDENCE VERIFICATION
   COMMITTED POSTGRESQL XID
   EXACT TRUSTED DEVICE DELTA
   STRICT RECOVERY GATE REMAINS BLOCKED

   READ ONLY DATABASE
   NO AUTH MUTATION
   NO JOURNAL CLEAR
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4C.4";

const PREVIOUS_VERSION =
  "V22.0D.3B.7D.2B.2C.4C.3";

const COMMIT =
  "lsp-render-auth-actual-commit-lab.js";

const COMMIT_SHA =
  "7b3175317f933fed1473c85ca0b3b70fef6eeb02752e9cc140574e5a48e2c255";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const ROOT = "/var/lsp-recovery";

const ACTUAL = path.join(
  ROOT,
  "actual-parent-v22"
);

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const UID =
  "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

const OPERATION_ID =
  "c3abf33c-a0a5-47fe-882a-84f862950208";

const XID = "13018";

const DIRECTORY = path.join(

  ROOT,

  "actual-auth-commit-" + OPERATION_ID

);

const BEFORE_MANIFEST_SHA =
  "86bc0e86239d5c0562c864a90cf739b1706cb0a8dd93bf66a608a6a0092a29b9";

const AFTER_MANIFEST_SHA =
  "c94a0f2086c4261b74fa9d7b9d7ef60fe8571c95ab6e7ea2fdf94403ac47e17c";

const RECEIPT_SHA =
  "93523d820f34306eac6b028e1fcf7053d88478818ffb2d0a16ddef62745d7a9e";

const JOURNAL_SHA =
  "5ac292f0c9c6e53eb5e90a48ac813d524e51c14008d2fe29d8dc32c3d33890b4";

const BINDING_RECEIPT_SHA =
  "2abb44cf3506e79767a5ee0d731fa52d6f37a7d74f24321dd66e04c68b1bedec";

const TABLE =
  "lsp_accounts.trusted_devices";

const COMMIT_RECEIPT =
  "auth-commit-receipt.json";

const RECOVERY_RECEIPT =
  "auth-recovery-verification.json";

const COMMIT_HOST =
  "srv-dc85nb6q1p3s73cmvh50-5d5bbc9d8f-b4h52";

const NAMES = Object.freeze([

  "baseline.json",

  "auth-mutation-intent.json",

  "transaction-binding.json",

  "auth-journal-preserved.json",

  "journal-binding.json",

  "auth-commit-attempt.json",

  "after-snapshot.json"

]);

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const json = value =>
  JSON.stringify(value);

const hex = value =>
  typeof value === "string" &&
  /^[a-f0-9]{64}$/.test(value);

const checks = [];

let phase = "START";


function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[AUTH ACTUAL RECOVERY]",
    name,
    "PASS"
  );

}


/* ==========================================
   LOAD PINNED COMMIT CONTROLLER

   Only expose verification helpers.
   Never execute its main or actual().
========================================== */

function loadCommitHelpers() {

  const filename = path.join(
    __dirname, COMMIT
  );

  const bytes = fs.readFileSync(filename);

  assert.equal(

    hash(bytes),

    COMMIT_SHA,

    "COMMIT_SOURCE_CHANGED"

  );

  let source = bytes.toString("utf8");

  const mark = "\nmain().catch(error => {";

  assert.equal(
    source.split(mark).length,
    2
  );

  source = source.replace(

    mark,

    "\nif (require.main === module) main().catch(error => {"

  );

  source += `

module.exports = Object.freeze({

  loadControllers,

  verifyEvidence

});

`;

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   PRIVATE FILE READER
========================================== */

function readRecord(api, directory, name) {

  const raw = api.privateRead(
    directory, name
  );

  return Object.freeze({

    raw,

    sha256: hash(raw),

    value: JSON.parse(
      raw.toString("utf8")
    )

  });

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
    "UNEXPECTED_RECOVERY_ARTIFACT"
  );

}


/* ==========================================
   STRICT BLOCKED RECOVERY GATE

   A pending journal is mandatory.

   Never use the clear-gate preflight
   from the commit controller.
========================================== */

function createBlockedGate(api, parent, gate) {

  const original =
    parent.verifyRuntimeDirectory();

  function verify() {

    api.labGuard(parent);

    const current =
      parent.verifyRuntimeDirectory();

    assert.equal(current.dev, original.dev);

    assert.equal(current.ino, original.ino);

    assert.deepEqual(

      fs.readdirSync(ACTUAL).sort(),

      [
        "controller-identity.json",
        JOURNAL
      ].sort()

    );

    const journal = readRecord(

      api,

      ACTUAL,

      JOURNAL

    );

    assert.equal(
      journal.sha256,
      JOURNAL_SHA
    );

    const j = journal.value;

    assert.equal(j.database, DB);
    assert.equal(j.databaseUser, USER);
    assert.equal(j.lock, LOCK);
    assert.equal(j.stage, "auth");

    assert.equal(
      j.operationId,
      OPERATION_ID
    );

    assert.equal(

      j.state,

      "RECONCILIATION_REQUIRED"

    );

    /*
     * Require the expected journal denial,
     * not an arbitrary unrelated error.
     */

    assert.throws(

      () => gate.assertClear(),

      error =>

        error.code ===

          "GIFT_PK_PARENT_RECONCILIATION_REQUIRED"

    );

    return journal;

  }

  return Object.freeze({ verify });

}


/* ==========================================
   VERIFY ACTUAL COMMIT EVIDENCE
========================================== */

function verifyCommitEvidence({

  api,
  classifier,
  blocked,
  prior

}) {

  const liveJournal = blocked.verify();

  const original =
    api.privateDirectory(DIRECTORY);

  assert.equal(

    original.dev,

    fs.statSync(ACTUAL).dev

  );

  assert.deepEqual(

    fs.readdirSync(DIRECTORY).sort(),

    [
      ...NAMES,
      COMMIT_RECEIPT
    ].sort()

  );

  const receipt = readRecord(

    api,

    DIRECTORY,

    COMMIT_RECEIPT

  );

  assert.equal(
    receipt.sha256,
    RECEIPT_SHA
  );

  const r = receipt.value;

  assert.equal(
    r.version,
    PREVIOUS_VERSION
  );

  assert.equal(
    r.mode,
    "ACTUAL_AUTH_COMMIT"
  );

  assert.equal(r.uid, UID);

  assert.equal(
    r.operationId,
    OPERATION_ID
  );

  assert.equal(
    r.evidenceDirectory,
    DIRECTORY
  );

  assert.equal(
    r.postgresXid,
    XID
  );

  assert.equal(

    r.postgresTransactionStatus,

    "committed"

  );

  assert.equal(

    r.classification,

    "MATCH_COMMIT_DELTA"

  );

  assert.equal(
    r.previousReceiptSha256,
    BINDING_RECEIPT_SHA
  );

  assert.equal(
    r.previousManifestSha256,
    BEFORE_MANIFEST_SHA
  );

  assert.equal(
    r.manifestSha256,
    AFTER_MANIFEST_SHA
  );

  assert.equal(
    r.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(r.trustedDevicesBefore, 4);
  assert.equal(r.trustedDevicesAfter, 5);
  assert.equal(r.mutationCalls, 1);
  assert.equal(r.newBusinessCommits, 1);

  assert.equal(r.actualJournalArmed, true);
  assert.equal(r.recoveryRequired, true);
  assert.equal(r.productionWriterEnabled, false);
  assert.equal(r.recoveryArtifactsDeleted, false);
  assert.equal(r.productionCutover, false);


  /* Exact evidence inventory */

  assert.deepEqual(

    Object.keys(r.evidenceHashes).sort(),

    [...NAMES].sort()

  );

  const records = {};

  for (const name of NAMES) {

    const record = readRecord(

      api,

      DIRECTORY,

      name

    );

    assert.ok(
      hex(r.evidenceHashes[name])
    );

    assert.equal(

      record.sha256,

      r.evidenceHashes[name]

    );

    records[name] = record;

  }

  const b =
    records["baseline.json"].value;

  const i =
    records["auth-mutation-intent.json"].value;

  const t =
    records["transaction-binding.json"].value;

  const j =
    records["journal-binding.json"].value;

  const attempt =
    records["auth-commit-attempt.json"].value;

  const a =
    records["after-snapshot.json"].value;

  const preserved =
    records["auth-journal-preserved.json"];


  /* Verify receipt links */

  assert.equal(

    r.baselineFileSha,

    records["baseline.json"].sha256

  );

  assert.equal(

    r.intentSha,

    records["auth-mutation-intent.json"].sha256

  );

  assert.equal(

    r.bindingSha,

    records["transaction-binding.json"].sha256

  );

  assert.equal(

    r.afterSha,

    records["after-snapshot.json"].sha256

  );

  assert.equal(
    preserved.sha256,
    JOURNAL_SHA
  );

  assert.ok(

    preserved.raw.equals(
      liveJournal.raw
    )

  );


  /* ======================================
     IMMUTABLE AUTHORIZATION SCOPE
  ====================================== */

  const params = api.scope(

    i.params,

    prior.authVersion

  );

  assert.equal(params[0], UID);
  assert.equal(params[1], "issue_device");
  assert.equal(params[6], null);

  assert.ok(

    !prior.previousDigests.includes(
      params[5]
    )

  );

  assert.equal(
    i.version,
    PREVIOUS_VERSION
  );

  assert.equal(
    i.mode,
    "ACTUAL_AUTH_COMMIT"
  );

  assert.equal(i.stage, "auth");
  assert.equal(i.uid, UID);
  assert.equal(i.action, "issue_device");

  assert.equal(
    i.previousXid,
    "13000"
  );

  assert.equal(

    i.baselineSha256,

    classifier.baselineDigest(b)

  );

  assert.equal(
    i.baselineFileSha,
    r.baselineFileSha
  );

  assert.equal(
    i.manifestSha256,
    BEFORE_MANIFEST_SHA
  );

  assert.equal(
    i.previousReceiptSha256,
    BINDING_RECEIPT_SHA
  );


  /* ======================================
     ACTUAL TRANSACTION AND JOURNAL BINDING
  ====================================== */

  for (const item of [
    i, t, j, attempt
  ]) {

    assert.equal(
      item.version,
      PREVIOUS_VERSION
    );

    assert.equal(
      item.operationId,
      OPERATION_ID
    );

  }

  const paramsSha =
    hash(json(params));

  assert.equal(t.paramsSha256, paramsSha);

  assert.equal(
    attempt.paramsSha256,
    paramsSha
  );

  assert.equal(
    t.baselineFileSha,
    r.baselineFileSha
  );

  assert.equal(
    t.intentSha,
    r.intentSha
  );

  assert.equal(
    j.baselineFileSha,
    r.baselineFileSha
  );

  assert.equal(j.intentSha, r.intentSha);
  assert.equal(j.bindingSha, r.bindingSha);

  assert.equal(
    j.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(j.xid, XID);

  assert.equal(
    attempt.journalSha256,
    JOURNAL_SHA
  );

  assert.equal(
    attempt.intentSha,
    r.intentSha
  );

  assert.equal(
    attempt.bindingSha,
    r.bindingSha
  );

  assert.equal(
    attempt.mutationCalls,
    1
  );

  assert.deepEqual(
    t.identity,
    r.identity
  );

  assert.deepEqual(
    attempt.identity,
    r.identity
  );

  assert.equal(t.lock, LOCK);
  assert.equal(t.fence, FENCE);

  const identity = r.identity;

  assert.equal(identity.xid, XID);
  assert.equal(identity.db, DB);
  assert.equal(identity.username, USER);
  assert.equal(identity.session_username, USER);

  assert.equal(identity.ro, "off");
  assert.equal(identity.fsync, "on");

  assert.equal(
    identity.synchronous_commit,
    "on"
  );

  assert.equal(identity.standby, false);
  assert.equal(identity.tls, true);

  assert.ok(
    Number.isSafeInteger(identity.pid) &&
    identity.pid > 0
  );

  assert.notEqual(
    identity.pid,
    t.parentPid
  );


  /* ======================================
     BASELINE AND COMMITTED DELTA
  ====================================== */

  assert.equal(

    hash(json(b.manifest)),

    BEFORE_MANIFEST_SHA

  );

  assert.equal(

    hash(json(a.manifest)),

    AFTER_MANIFEST_SHA

  );

  assert.equal(
    Object.keys(b.manifest).length,
    28
  );

  assert.equal(
    Object.keys(a.manifest).length,
    28
  );

  assert.equal(b.devices.length, 4);
  assert.equal(a.devices.length, 5);

  assert.equal(b.manifest[TABLE].count, 4);
  assert.equal(a.manifest[TABLE].count, 5);

  assert.equal(b.usersPresent, false);
  assert.equal(a.usersPresent, false);

  assert.equal(
    b.usersSha256,
    a.usersSha256
  );

  assert.deepEqual(
    b.manifest,
    prior.baseline.manifest
  );

  assert.deepEqual(
    b.devices,
    prior.baseline.devices
  );

  assert.deepEqual(
    b.triggers,
    prior.baseline.triggers
  );

  assert.deepEqual(
    a.triggers,
    b.triggers
  );

  assert.equal(

    classifier.classify({

      before: b,

      after: a,

      intent: i

    }),

    "MATCH_COMMIT_DELTA"

  );

  const newRows = a.devices

    .map(raw => JSON.parse(raw))

    .filter(row =>

      row.uid === UID &&

      row.token_digest === params[5]

    );

  assert.equal(newRows.length, 1);

  assert.equal(
    newRows[0].revoked_at_ms,
    null
  );

  assert.ok(

    Number.isSafeInteger(
      attempt.expectedExpiration
    )

  );

  assert.equal(

    Number(newRows[0].expires_at_ms),

    attempt.expectedExpiration

  );

  const allHashes = Object.freeze({

    ...r.evidenceHashes,

    [COMMIT_RECEIPT]:
      RECEIPT_SHA

  });


  /* Recheck directory and file stability */

  function recheck() {

    blocked.verify();

    const current =
      api.privateDirectory(DIRECTORY);

    assert.equal(
      original.dev,
      current.dev
    );

    assert.equal(
      original.ino,
      current.ino
    );

    for (const [name, expected] of

      Object.entries(allHashes)

    ) {

      const currentRecord =
        readRecord(
          api, DIRECTORY, name
        );

      assert.equal(

        currentRecord.sha256,

        expected

      );

    }

    return true;

  }

  recheck();

  return Object.freeze({

    before: b,

    after: a,

    intent: i,

    params,

    identity,

    expectedExpiration:
      attempt.expectedExpiration,

    evidenceHashes: allHashes,

    recheck

  });

}


/* ==========================================
   OFFLINE PREFLIGHT

   Do not invoke the previous controller's
   clear-gate preflight.
========================================== */

function preflight(report) {

  phase = "SOURCE_AND_EVIDENCE";

  const mark = name => {

    if (report) pass(name);

  };

  const commit =
    loadCommitHelpers();

  const {
    api,
    binding
  } = commit.loadControllers();

  /*
   * Revalidate original pinned sources.
   */

  for (const name of [

    "server.js",

    "lsp-auth-runtime.js",

    "lsp-auth-writer.js",

    "lsp-auth-writer.sql",

    "lsp-render-gift-pk-parent-recovery-lab.js",

    "lsp-render-gift-pk-zero-boot-lab.js",

    "lsp-render-auth-persistent-gate-lab.js",

    "lsp-render-auth-independent-observer-lab.js",

    "lsp-render-auth-reconciliation-lab.js",

    "lsp-render-auth-transaction-binding-lab.js",

    "lsp-render-auth-parent-gate-wiring-lab.js",

    "lsp-render-auth-mutation-authorization-lab.js",

    "lsp-render-registration-gate-transition-lab.js",

    "lsp-render-registration-recovery-lab.js",

    "lsp-render-registration-commit-lab.js",

    "lsp-render-registration-writer-lab.js",

    "lsp-render-registration-reconciliation-lab.js"

  ]) {

    api.pinned(name);

  }

  const parent = api.helpers(

    "lsp-render-gift-pk-parent-recovery-lab.js",

    [

      "guard",

      "writeExclusive",

      "verifyRuntimeDirectory",

      "createRuntimeGate",

      "RUNTIME_DIR"

    ]

  );

  api.labGuard(parent);

  assert.equal(
    parent.RUNTIME_DIR,
    ACTUAL
  );

  mark("PINNED_COMMIT_AND_AUTH_SOURCE_CHAIN");


  const classifier = require(

    "./lsp-render-auth-reconciliation-lab"

  );

  classifier.verifySources();

  const gateApi = require(

    "./lsp-render-auth-persistent-gate-lab"

  );

  gateApi.verifyRehearsal(classifier);

  const prior = commit.verifyEvidence(

    api,

    binding

  );

  mark("PREVIOUS_AUTH_REHEARSAL_CHAIN_VERIFIED");


  const gate =
    gateApi.createPersistentGate(parent);

  const blocked =
    createBlockedGate(api, parent, gate);

  blocked.verify();

  mark("EXACT_ACTUAL_JOURNAL_AND_BLOCKED_GATE");


  const evidence = verifyCommitEvidence({

    api,

    classifier,

    blocked,

    prior

  });

  mark("ACTUAL_COMMIT_EVIDENCE_HASH_CHAIN");

  assert.equal(
    evidence.identity.xid,
    XID
  );

  assert.equal(
    evidence.intent.operationId,
    OPERATION_ID
  );

  mark("PERSISTENT_XID_AND_AUTH_SCOPE_BOUND");


  assert.equal(

    classifier.classify({

      before: evidence.before,

      after: evidence.after,

      intent: evidence.intent

    }),

    "MATCH_COMMIT_DELTA"

  );

  mark("SAVED_EXACT_COMMIT_DELTA_REVERIFIED");


  absent(

    path.join(
      DIRECTORY,
      RECOVERY_RECEIPT
    )

  );

  evidence.recheck();

  mark("RECOVERY_RECEIPT_ABSENT_EVIDENCE_STABLE");

  return {

    api,

    parent,

    classifier,

    blocked,

    evidence

  };

}


/* ==========================================
   INDEPENDENT LIVE RECOVERY

   Read-only connection.
   No auth writer.
   No SQL mutation.
========================================== */

async function actual(raw, context) {

  const {

    api,

    parent,

    classifier,

    blocked,

    evidence

  } = context;

  phase = "STRICT_RECOVERY_URL";

  const zero = api.helpers(

    "lsp-render-gift-pk-zero-boot-lab.js",

    [
      "guard",
      "loadWiring",
      "financialUrl"
    ]

  );

  const observerApi = api.helpers(

    "lsp-render-auth-independent-observer-lab.js",

    ["capture"]

  );

  const { loaded } =
    zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  const url = zero.financialUrl(

    raw,

    src

  );

  const target = new URL(url);

  assert.equal(
    target.pathname,
    "/" + DB
  );

  assert.equal(

    decodeURIComponent(
      target.username
    ),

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
      "LSP-V22-AuthIndependentRecovery"

  });

  let poisoned = false;

  let pid;

  let recoveryReceiptSha256;
  let verifiedSnapshotSha256;

  db.on("error", () => {

    poisoned = true;

  });


  async function verifyQuiescence() {

    assert.equal(poisoned, false);

    blocked.verify();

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

    `, [

      LOCK,

      FENCE,

      pid

    ]);

    assert.equal(
      locks.rows[0].parent_lock,
      1
    );

    assert.equal(
      locks.rows[0].secondary_lock,
      1
    );

    evidence.recheck();

  }


  async function verifyXid() {

    const result = await db.query(

      "SELECT pg_xact_status($1::xid8) AS status",

      [XID]

    );

    assert.equal(
      result.rowCount,
      1
    );

    assert.equal(

      result.rows[0].status,

      "committed",

      "XID_NOT_CONFIRMED_COMMITTED"

    );

  }


  try {

    phase = "READ_ONLY_CONNECTION";

    api.labGuard(parent);

    blocked.verify();

    await db.connect();

    await src.h.verifyConnection(db);

    const connection = await db.query(`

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

    const identity = connection.rows[0];

    assert.equal(identity.db, DB);
    assert.equal(identity.username, USER);
    assert.equal(identity.session_username, USER);

    assert.equal(identity.ro, "on");
    assert.equal(identity.default_ro, "on");
    assert.equal(identity.fsync, "on");
    assert.equal(identity.standby, false);
    assert.equal(identity.tls, true);

    pid = identity.pid;

    /*
     * Prove that recovery is running
     * in a different deployment.
     */

    assert.notEqual(

      os.hostname(),

      COMMIT_HOST,

      "NEW_DEPLOYMENT_REQUIRED"

    );

    pass("INDEPENDENT_READ_ONLY_DEPLOYMENT");


    /* ======================================
       EXCLUSIVE RECOVERY FENCES

       No writer exists in this checkpoint.
       Both session locks stay with observer.
    ====================================== */

    phase = "RECOVERY_FENCES";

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

    await verifyQuiescence();

    pass("EXCLUSIVE_RECOVERY_FENCES_AND_QUIESCENCE");


    /* ======================================
       INDEPENDENT COMMITTED XID
    ====================================== */

    phase = "COMMITTED_XID";

    await verifyXid();

    pass("PERSISTENT_XID_13018_COMMITTED");


    /* ======================================
       LIVE DATABASE SNAPSHOT
    ====================================== */

    phase = "LIVE_COMMITTED_SNAPSHOT";

    const live = await observerApi.capture(
      db
    );

    assert.equal(

      hash(json(live.manifest)),

      AFTER_MANIFEST_SHA

    );

    assert.deepEqual(

      live.manifest,

      evidence.after.manifest

    );

    assert.deepEqual(

      live.devices,

      evidence.after.devices

    );

    assert.deepEqual(

      live.triggers,

      evidence.after.triggers

    );

    assert.equal(live.usersPresent, false);

    assert.equal(

      live.usersSha256,

      evidence.after.usersSha256

    );

    assert.ok(

      live.dbTimeMs >=
      evidence.after.dbTimeMs

    );

    pass("LIVE_28_TABLE_COMMITTED_MANIFEST_MATCH");


    /* ======================================
       EXACT TRUSTED DEVICE DELTA
    ====================================== */

    phase = "LIVE_AUTH_DELTA";

    assert.equal(

      classifier.classify({

        before: evidence.before,

        after: live,

        intent: evidence.intent

      }),

      "MATCH_COMMIT_DELTA"

    );

    assert.equal(
      live.devices.length,
      5
    );

    assert.equal(
      live.manifest[TABLE].count,
      5
    );

    const rows = live.devices

      .map(raw => JSON.parse(raw))

      .filter(row =>

        row.uid === UID &&

        row.token_digest ===
          evidence.params[5]

      );

    assert.equal(rows.length, 1);

    assert.equal(
      rows[0].revoked_at_ms,
      null
    );

    assert.equal(

      Number(rows[0].expires_at_ms),

      evidence.expectedExpiration

    );

    verifiedSnapshotSha256 =
      hash(json(live));

    await verifyQuiescence();

    await verifyXid();

    pass("EXACT_ONE_DEVICE_DELTA_27_TABLES_PROTECTED");


    /* ======================================
       DURABLE RECOVERY VERIFICATION RECEIPT

       The actual journal stays untouched.
    ====================================== */

    phase = "DURABLE_RECOVERY_RECEIPT";

    const receiptFile = path.join(

      DIRECTORY,

      RECOVERY_RECEIPT

    );

    absent(receiptFile);

    const receipt = {

      version: VERSION,

      mode:
        "INDEPENDENT_PERSISTENT_AUTH_RECOVERY",

      operationId:
        OPERATION_ID,

      uid: UID,

      database: DB,

      databaseUser: USER,

      evidenceDirectory:
        DIRECTORY,

      postgresXid:
        XID,

      postgresTransactionStatus:
        "committed",

      classification:
        "MATCH_COMMIT_DELTA",

      previousCommitReceiptSha256:
        RECEIPT_SHA,

      journalSha256:
        JOURNAL_SHA,

      previousManifestSha256:
        BEFORE_MANIFEST_SHA,

      verifiedManifestSha256:
        AFTER_MANIFEST_SHA,

      verifiedSnapshotSha256,

      evidenceHashes:
        evidence.evidenceHashes,

      accounts: 7,

      wallets: 7,

      operations: 28,

      ledger: 35,

      holds: 5,

      trustedDevices: 5,

      manifestTables: 28,

      recoveryHost:
        os.hostname(),

      previousCommitHost:
        COMMIT_HOST,

      recoveryPid:
        pid,

      verifiedAt:
        new Date().toISOString(),

      independentRecoveryVerified:
        true,

      usersJsonPresent:
        false,

      databaseReadOnly:
        true,

      actualJournalArmed:
        true,

      recoveryRequired:
        true,

      gateReleaseAuthorized:
        false,

      actualWriterEnabled:
        false,

      recoveryArtifactsDeleted:
        false,

      newBusinessCommits:
        0,

      productionCutover:
        false

    };

    parent.writeExclusive(

      receiptFile,

      receipt

    );

    api.syncDirectory(DIRECTORY);

    const saved = readRecord(

      api,

      DIRECTORY,

      RECOVERY_RECEIPT

    );

    assert.deepEqual(

      saved.value,

      receipt

    );

    recoveryReceiptSha256 =
      saved.sha256;

    await verifyQuiescence();

    assert.deepEqual(

      fs.readdirSync(DIRECTORY).sort(),

      [

        ...NAMES,

        COMMIT_RECEIPT,

        RECOVERY_RECEIPT

      ].sort()

    );

    assert.equal(

      readRecord(

        api,

        DIRECTORY,

        RECOVERY_RECEIPT

      ).sha256,

      recoveryReceiptSha256

    );

    blocked.verify();

    pass("RECOVERY_RECEIPT_DURABLE_GATE_STILL_BLOCKED");


    /* ======================================
       RELEASE RECOVERY LOCKS
    ====================================== */

    phase = "RELEASE_RECOVERY_LOCKS";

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

  blocked.verify();

  evidence.recheck();

  assert.equal(

    readRecord(

      api,

      DIRECTORY,

      RECOVERY_RECEIPT

    ).sha256,

    recoveryReceiptSha256

  );

  assert.equal(checks.length, 6);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 6,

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
      AFTER_MANIFEST_SHA,

    evidenceDirectory:
      DIRECTORY,

    commitReceiptSha256:
      RECEIPT_SHA,

    journalSha256:
      JOURNAL_SHA,

    recoveryReceiptSha256,

    verifiedSnapshotSha256,

    independentRecoveryVerified: true,

    databaseConnected: true,

    databaseReadOnly: true,

    actualJournalArmed: true,

    recoveryRequired: true,

    gateReleaseAuthorized: false,

    actualWriterEnabled: false,

    recoveryArtifactsDeleted: false,

    usersJsonPresent: false,

    newBusinessCommits: 0,

    productionCutover: false,

    status:

      "PASS_INDEPENDENT_AUTH_RECOVERY_GATE_BLOCKED"

  }, null, 2));

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--verify"].includes(mode)

  );

  assert.equal(
    process.argv.length,
    3
  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  if (mode === "--check") {

    assert.equal(raw, undefined);

    preflight(true);

    assert.equal(checks.length, 7);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 7,

      databaseConnected: false,

      actualJournalArmed: true,

      recoveryRequired: true,

      gateReleaseAuthorized: false,

      actualWriterEnabled: false,

      newBusinessCommits: 0,

      productionCutover: false,

      status:

        "PASS_AUTH_RECOVERY_PREFLIGHT"

    }, null, 2));

    return;

  }

  assert.ok(

    typeof raw === "string" &&

    raw.length > 0

  );

  const context =
    preflight(false);

  await actual(raw, context);

}


main().catch(error => {

  /*
   * Never print credentials, SQL URL,
   * trusted token or assertion payload.
   */

  console.error(JSON.stringify({

    version: VERSION,

    status:
      "AUTH_PERSISTENT_RECOVERY_STOPPED",

    phase,

    code:

      /^[A-Z][A-Z0-9_]{0,80}$/.test(
        error?.code || ""
      )

        ? error.code

        : "CHECK_FAILED",

    actualJournalMustBePreserved: true,

    automaticMutationRetryAllowed: false,

    gateReleaseAuthorized: false,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

});
