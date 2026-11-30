"use strict";


const backup = require("./lsp-pg-backup");
/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.3A

   PERSISTENT COUNTER STORAGE REHEARSAL

   NO INDEPENDENT COMMIT
   FINANCIAL APPROVAL NOT GRANTED
========================================== */

const VERSION = "V3.0I.4C.3G.3A";

const TABLE =
  "lsp_wallet_stage.counter_audit";

const APPROVED_SOURCE =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const APPROVED_PLAN =
  "52beac6141444fcb26b0fd426b31065eda6bf436d3487e629e5f37ed42136e3f";

const APPROVED_BASELINE =
  "1760a60483dcf8875453acc6ab629b61c7b6b8daf89b2e1ffa72e400968b2221";

const REQUEST_ID =
  "migration-reconcile-v3-profile-delta";


/* ==========================================
   HELPERS
========================================== */

function ensure(condition, code) {
  if (!condition) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

async function assertTableAbsent(client) {

  const result = await client.query(`
    SELECT to_regclass($1) IS NULL AS absent
  `, [TABLE]);

  ensure(
    result.rows[0].absent === true,
    "COUNTER_AUDIT_TABLE_ALREADY_EXISTS"
  );
}


/* ==========================================
   PLAN IDENTITY GUARD

   Rehearsal approval only.
   Not financial commit authorization.
========================================== */

function validatePlan(context) {

  ensure(
    context.sourceHash === APPROVED_SOURCE,
    "COUNTER_SOURCE_HASH_MISMATCH"
  );

  ensure(
    context.planHash === APPROVED_PLAN,
    "COUNTER_PLAN_HASH_MISMATCH"
  );

  ensure(
    context.baseline === APPROVED_BASELINE,
    "COUNTER_BASELINE_MISMATCH"
  );

  ensure(
    context.mode === "REHEARSAL_ONLY",
    "COUNTER_REHEARSAL_ONLY"
  );

  pass("COUNTER_APPROVED_PLAN_IDENTITY");
}


/* ==========================================
   CREATE PERSISTENT TABLE STRUCTURE

   Must run inside caller's transaction.
   Caller must rollback.
========================================== */

async function createTable(client) {

  await assertTableAbsent(client);

  await client.query(`

    CREATE TABLE lsp_wallet_stage.counter_audit (

      uid TEXT COLLATE "C" NOT NULL,

      request_id TEXT COLLATE "C" NOT NULL,

      field TEXT NOT NULL,

      before_value BIGINT NOT NULL,

      after_value BIGINT NOT NULL,

      delta BIGINT NOT NULL,

      source_sha256 TEXT NOT NULL,

      plan_sha256 TEXT NOT NULL,

      baseline_sha256 TEXT NOT NULL,

      classification TEXT NOT NULL,

      evidence_status TEXT NOT NULL,

      created_at TIMESTAMPTZ NOT NULL
        DEFAULT transaction_timestamp(),


      CONSTRAINT counter_audit_pk

        PRIMARY KEY (
          uid,
          request_id,
          field
        ),


      CONSTRAINT counter_audit_wallet_fk

        FOREIGN KEY (uid)

        REFERENCES lsp_wallet_stage.wallets(uid)

        ON DELETE RESTRICT,


      CONSTRAINT counter_audit_uid_valid

        CHECK (
          char_length(uid) BETWEEN 1 AND 256
        ),


      CONSTRAINT counter_audit_request_valid

        CHECK (
          char_length(request_id)
            BETWEEN 1 AND 128
        ),


      CONSTRAINT counter_audit_field_valid

        CHECK (
          field IN (
            'coinDeposit',
            'coinSent',
            'coinReceived'
          )
        ),


      CONSTRAINT counter_audit_before_valid

        CHECK (
          before_value BETWEEN
            0 AND 9007199254740991
        ),


      CONSTRAINT counter_audit_after_valid

        CHECK (
          after_value BETWEEN
            0 AND 9007199254740991
        ),


      CONSTRAINT counter_audit_delta_valid

        CHECK (
          delta <> 0 AND
          after_value - before_value = delta
        ),


      CONSTRAINT counter_audit_hashes_valid

        CHECK (

          source_sha256 ~ '^[a-f0-9]{64}$'

          AND

          plan_sha256 ~ '^[a-f0-9]{64}$'

          AND

          baseline_sha256 ~ '^[a-f0-9]{64}$'

        ),


      CONSTRAINT counter_audit_classification_valid

        CHECK (
          classification =
            'legacy_snapshot_reconciliation'
        ),


      CONSTRAINT counter_audit_evidence_valid

        CHECK (
          evidence_status IN (
            'incomplete',
            'verified'
          )
        )

    )

  `);

  await client.query(`
    REVOKE ALL
    ON TABLE lsp_wallet_stage.counter_audit
    FROM PUBLIC
  `);

  pass("PERSISTENT_COUNTER_SCHEMA_CREATED");
}


/* ==========================================
   COPY VERIFIED TEMPORARY AUDIT RECORDS
========================================== */

async function importCounters(client, context) {

  const result = await client.query(`

    INSERT INTO lsp_wallet_stage.counter_audit (

      uid,
      request_id,
      field,
      before_value,
      after_value,
      delta,
      source_sha256,
      plan_sha256,
      baseline_sha256,
      classification,
      evidence_status

    )

    SELECT

      uid,
      $1,
      field,
      before_value,
      after_value,
      delta,
      $2,
      $3,
      $4,
      'legacy_snapshot_reconciliation',
      'incomplete'

    FROM pg_temp.lsp_wallet_counter_rehearsal

  `, [

    REQUEST_ID,

    context.sourceHash,

    context.planHash,

    context.baseline

  ]);

  ensure(
    result.rowCount === 4,
    "PERSISTENT_COUNTER_IMPORT_COUNT"
  );

  pass("PERSISTENT_COUNTER_IMPORT");
}


/* ==========================================
   EXACT DATA AND METADATA VERIFICATION
========================================== */

async function verifyRecords(client, context) {

  const result = await client.query(`

    WITH expected AS (

      SELECT
        uid,
        field,
        before_value,
        after_value,
        delta

      FROM pg_temp.lsp_wallet_counter_rehearsal

    ),

    actual AS (

      SELECT
        uid,
        field,
        before_value,
        after_value,
        delta

      FROM lsp_wallet_stage.counter_audit

    ),

    missing AS (

      SELECT * FROM expected

      EXCEPT ALL

      SELECT * FROM actual

    ),

    extra AS (

      SELECT * FROM actual

      EXCEPT ALL

      SELECT * FROM expected

    )

    SELECT

      (SELECT COUNT(*)::integer FROM actual)
        AS records,

      (SELECT COUNT(*)::integer FROM missing)
        AS missing,

      (SELECT COUNT(*)::integer FROM extra)
        AS extra,

      (

        SELECT COUNT(*)::integer

        FROM lsp_wallet_stage.counter_audit

        WHERE

          request_id <> $1

          OR source_sha256 <> $2

          OR plan_sha256 <> $3

          OR baseline_sha256 <> $4

          OR classification <>
            'legacy_snapshot_reconciliation'

          OR evidence_status <> 'incomplete'

      ) AS metadata_mismatches

  `, [

    REQUEST_ID,

    context.sourceHash,

    context.planHash,

    context.baseline

  ]);

  const row = result.rows[0];

  ensure(

    row.records === 4 &&

    row.missing === 0 &&

    row.extra === 0 &&

    row.metadata_mismatches === 0,

    "PERSISTENT_COUNTER_RECONCILIATION_FAILED"
  );

  pass("EXACT_PERSISTENT_COUNTER_MATCH");

  const totals = await client.query(`

    SELECT

      field,

      SUM(delta)::text AS total

    FROM lsp_wallet_stage.counter_audit

    GROUP BY field

  `);

  const values = Object.fromEntries(
    totals.rows.map(row => [
      row.field,
      row.total
    ])
  );

  ensure(

    Object.keys(values).length === 2 &&

    values.coinSent === "108300" &&

    values.coinReceived === "200",

    "PERSISTENT_COUNTER_TOTAL_MISMATCH"
  );

  pass("PERSISTENT_COUNTER_TOTALS");

  return values;
}


/* ==========================================
   STRUCTURE AND ACCESS VALIDATION
========================================== */

async function verifyStructure(client) {

  const result = await client.query(`

    SELECT

      c.relpersistence = 'p'
        AS persistent_structure,

      NOT EXISTS (

        SELECT 1

        FROM aclexplode(

          COALESCE(
            c.relacl,
            acldefault('r', c.relowner)
          )

        ) AS permission

        WHERE permission.grantee = 0

      ) AS public_restricted

    FROM pg_class c

    WHERE c.oid =

      'lsp_wallet_stage.counter_audit'::regclass

  `);

  ensure(

    result.rows.length === 1 &&

    result.rows[0].persistent_structure &&

    result.rows[0].public_restricted,

    "COUNTER_TABLE_STRUCTURE_INVALID"
  );

  pass("COUNTER_PERSISTENT_STRUCTURE");

  pass("COUNTER_PUBLIC_ACCESS_RESTRICTED");
}


/* ==========================================
   NEGATIVE SQL TESTS

   Each test uses its own savepoint.
========================================== */

async function expectFailure(
  client,
  name,
  sql,
  expectedCode
) {

  await client.query(
    "SAVEPOINT counter_negative_test"
  );

  let actualCode = null;

  try {

    await client.query(sql);

  } catch (error) {

    actualCode = error.code;

  } finally {

    await client.query(
      "ROLLBACK TO SAVEPOINT counter_negative_test"
    );

    await client.query(
      "RELEASE SAVEPOINT counter_negative_test"
    );
  }

  ensure(
    actualCode === expectedCode,
    name + "_FAILED"
  );

  pass(name);
}

async function testConstraints(client) {

  await expectFailure(

    client,

    "COUNTER_DUPLICATE_BLOCKED",

    `INSERT INTO lsp_wallet_stage.counter_audit
     SELECT *
     FROM lsp_wallet_stage.counter_audit
     LIMIT 1`,

    "23505"

  );


  await expectFailure(

    client,

    "COUNTER_COINS_FIELD_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit
     SET field = 'coins'`,

    "23514"

  );


  await expectFailure(

    client,

    "COUNTER_ZERO_DELTA_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit
     SET delta = 0`,

    "23514"

  );


  await expectFailure(

    client,

    "COUNTER_INVALID_ARITHMETIC_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit
     SET delta = delta + 1`,

    "23514"

  );


  await expectFailure(

    client,

    "COUNTER_NEGATIVE_BALANCE_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit
     SET before_value = -1`,

    "23514"

  );


  await expectFailure(

    client,

    "COUNTER_OVERFLOW_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit
     SET after_value = 9007199254740992`,

    "23514"

  );


  await expectFailure(

    client,

    "COUNTER_INVALID_HASH_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit
     SET plan_sha256 = 'invalid'`,

    "23514"

  );


  const missingUid = await client.query(`

    SELECT NOT EXISTS (

      SELECT 1

      FROM lsp_wallet_stage.wallets

      WHERE uid = '__lsp_counter_test_missing__'

    ) AS absent

  `);

  ensure(
    missingUid.rows[0].absent === true,
    "COUNTER_TEST_UID_COLLISION"
  );


  await expectFailure(

    client,

    "COUNTER_ORPHAN_WALLET_BLOCKED",

    `UPDATE lsp_wallet_stage.counter_audit

     SET uid = '__lsp_counter_test_missing__'

     WHERE ctid = (

       SELECT ctid

       FROM lsp_wallet_stage.counter_audit

       LIMIT 1

     )`,

    "23503"

  );

  return 8;
}


/* ==========================================
   PUBLIC REHEARSAL ENTRY POINT
========================================== */

async function rehearse(client, context) {

  validatePlan(context);

  ensure(

  backup.CURRENT_MANIFEST === 5,

  "MANIFEST_V5_SUPPORT_REQUIRED"

);

const manifestV4Before =

  await backup.fingerprint(
    client,
    4
  );

ensure(

  manifestV4Before.tables.length === 17,

  "INVALID_PRE_COUNTER_INVENTORY"

);

pass("MANIFEST_V4_PREFIX_CAPTURED");


  /*
   * SAVEPOINT requires an existing transaction.
   * It also isolates all DDL and test writes.
   */

  await client.query(
    "SAVEPOINT persistent_counter_rehearsal"
  );

  let report;

  try {

    await createTable(client);

    await importCounters(client, context);

    await verifyStructure(client);

    await verifyRecords(client, context);

    const testsPassed =
      await testConstraints(client);

    const totals =
      await verifyRecords(client, context);


      /* ==========================================
   MANIFEST V5 LIVE TRANSACTION TEST
========================================== */

const selectedManifest =

  await backup.selectBackupManifest(client);

ensure(

  selectedManifest === 5,

  "COUNTER_MANIFEST_V5_SELECTION_FAILED"

);

pass("MANIFEST_V5_AUTOMATIC_SELECTION");


const manifestV5 =

  await backup.fingerprint(
    client,
    5
  );


ensure(

  manifestV5.tables.length === 18,

  "MANIFEST_V5_TABLE_COUNT_INVALID"

);

pass("MANIFEST_V5_INVENTORY_18");


ensure(

  JSON.stringify(
    manifestV5.tables.slice(0, 17)
  ) ===

  JSON.stringify(
    manifestV4Before.tables
  ),

  "MANIFEST_V4_PREFIX_CHANGED"

);

pass("MANIFEST_V4_PREFIX_PRESERVED");


const counterDigest =
  manifestV5.tables[17];


ensure(

  counterDigest.name ===
    "lsp_wallet_stage.counter_audit" &&

  counterDigest.records === 4 &&

  /^[a-f0-9]{64}$/.test(
    counterDigest.digest
  ),

  "MANIFEST_V5_COUNTER_DIGEST_INVALID"

);

pass("MANIFEST_V5_COUNTER_DIGEST");


const scopedV4 =

  await backup.fingerprintPrefix(
    client,
    4
  );


ensure(

  scopedV4.databaseFingerprint ===

    manifestV4Before.databaseFingerprint,

  "MANIFEST_V4_SCOPED_FINGERPRINT_CHANGED"

);

pass("MANIFEST_V4_SCOPED_FINGERPRINT");


    report = {

      manifestV5FingerprintVerified: true,

manifestV5TablesVerified:
  manifestV5.tables.length,

manifestV5TrialFingerprint:
  manifestV5.databaseFingerprint,

counterTableFingerprint:
  counterDigest.digest,

manifestV4PrefixPreserved: true,


      version: VERSION,

      table: TABLE,

      recordsVerified: 4,

      testsPassed,

      totals,

      sourceHash: context.sourceHash,

      planHash: context.planHash,

      persistentStructureVerified: true,

      publicAccessRestricted: true,

      evidenceStatus: "INCOMPLETE",

      financialCauseVerified: false,

      financialApprovalGranted: false,

      commitAllowed: false,

      manifestV5Required: true

      

    };

  } finally {

    await client.query(
      "ROLLBACK TO SAVEPOINT persistent_counter_rehearsal"
    );

    await client.query(
      "RELEASE SAVEPOINT persistent_counter_rehearsal"
    );
  }

  await assertTableAbsent(client);

  pass("PERSISTENT_COUNTER_SCHEMA_ROLLED_BACK");


  const restoredManifest =

  await backup.selectBackupManifest(client);

ensure(

  restoredManifest === 4,

  "MANIFEST_V4_RESTORATION_FAILED"

);

const restoredFingerprint =

  await backup.fingerprint(
    client,
    4
  );

ensure(

  restoredFingerprint.databaseFingerprint ===

    manifestV4Before.databaseFingerprint,

  "MANIFEST_ROLLBACK_FINGERPRINT_MISMATCH"

);

pass("MANIFEST_V4_RESTORED_AFTER_ROLLBACK");


  return {

    ...report,

    persistentTableCreated: false,

    schemaRolledBack: true,

    status: "PASS_COUNTER_STORAGE_REHEARSAL"

  };
}

module.exports = Object.freeze({

  VERSION,

  rehearse,

  assertTableAbsent,

  createTable,

  verifyStructure

});

if (require.main === module) {

  console.error(

    "[COUNTER AUDIT] Run through " +

    "lsp-wallet-delta-sync.js --rehearse"

  );

  process.exitCode = 1;
}