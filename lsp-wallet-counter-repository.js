"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.3C

   PERSISTENT WALLET COUNTER REPOSITORY

   SCHEMA INITIALIZATION ONLY
   NO WALLET SYNCHRONIZATION
   NO FINANCIAL RECORD IMPORT
========================================== */

const crypto = require("node:crypto");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const registry = require("./lsp-migration-baseline");
const counterAudit = require("./lsp-wallet-counter-audit");

const {
  readSource
} = require("./lsp-wallet-drift-audit");

const VERSION = "V3.0I.4C.3G.3C";

const TABLE =
  "lsp_wallet_stage.counter_audit";

const SOURCE_HASH =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const BASELINE =
  registry.getBaseline(17, "PROFILE_DELTA");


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

function sha256(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}

function verifySource() {

  const source = readSource();

  ensure(
    source.digest === SOURCE_HASH &&
    source.accounts.size === 47,

    "SOURCE_SNAPSHOT_CHANGED"
  );

}


/* ==========================================
   MIGRATION AND BACKUP COORDINATION
========================================== */

async function acquireLocks(client) {

  const names = backup.manifestTables(4)
    .map(item => item[0]);

  ensure(

    names.length === 17 &&

    new Set(names).size === 17 &&

    names.every(name =>
      /^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$/
        .test(name)
    ),

    "INVALID_TABLE_INVENTORY"

  );

  const identifiers = names.map(name =>

    name.split(".")
      .map(part => '"' + part + '"')
      .join(".")

  );

  await client.query(`

    LOCK TABLE ${identifiers.join(", ")}

    IN SHARE ROW EXCLUSIVE MODE

  `);

  for (const id of [303001, 303007]) {

    const result = await client.query(`

      SELECT pg_try_advisory_xact_lock(
        $1::bigint
      ) AS locked

    `, [id]);

    ensure(

      result.rows[0].locked === true,

      "COUNTER_REPOSITORY_LOCK_BUSY"

    );
  }

  pass("GLOBAL_17_TABLE_WRITE_LOCKS");

}


/* ==========================================
   VERIFY COUNTER TABLE COLUMNS
========================================== */

async function verifySchema(client) {

  await counterAudit.verifyStructure(client);

  const columns = await client.query(`

    SELECT

      a.attname AS name,

      format_type(
        a.atttypid,
        a.atttypmod
      ) AS type,

      a.attnotnull AS required,

      pg_get_expr(
        d.adbin,
        d.adrelid
      ) AS default_expression

    FROM pg_attribute a

    LEFT JOIN pg_attrdef d

      ON d.adrelid = a.attrelid

      AND d.adnum = a.attnum

    WHERE a.attrelid =

      'lsp_wallet_stage.counter_audit'::regclass

      AND a.attnum > 0

      AND NOT a.attisdropped

    ORDER BY a.attnum

  `);

  const expected = [

    ["uid", "text"],

    ["request_id", "text"],

    ["field", "text"],

    ["before_value", "bigint"],

    ["after_value", "bigint"],

    ["delta", "bigint"],

    ["source_sha256", "text"],

    ["plan_sha256", "text"],

    ["baseline_sha256", "text"],

    ["classification", "text"],

    ["evidence_status", "text"],

    ["created_at", "timestamp with time zone"]

  ];

  ensure(

    columns.rows.length === expected.length &&

    columns.rows.every((row, index) =>

      row.name === expected[index][0] &&

      row.type === expected[index][1] &&

      row.required === true &&

      (
        row.name === "created_at"

          ? row.default_expression ===
            "transaction_timestamp()"

          : row.default_expression === null
      )

    ),

    "COUNTER_COLUMN_STRUCTURE_MISMATCH"

  );

  pass("COUNTER_12_COLUMNS_VERIFIED");


  /* ========================================
     CONSTRAINT INVENTORY
  ======================================== */

  const constraints = await client.query(`

    SELECT

      conname AS name,

      contype AS type,

      convalidated AS validated,

      pg_get_constraintdef(oid)
        AS definition

    FROM pg_constraint

    WHERE conrelid =

      'lsp_wallet_stage.counter_audit'::regclass

      AND contype IN ('p', 'f', 'c')

    ORDER BY conname COLLATE "C"

  `);

  const expectedConstraints = {

    counter_audit_pk: "p",

    counter_audit_wallet_fk: "f",

    counter_audit_uid_valid: "c",

    counter_audit_request_valid: "c",

    counter_audit_field_valid: "c",

    counter_audit_before_valid: "c",

    counter_audit_after_valid: "c",

    counter_audit_delta_valid: "c",

    counter_audit_hashes_valid: "c",

    counter_audit_classification_valid: "c",

    counter_audit_evidence_valid: "c"

  };

  ensure(

    constraints.rows.length === 11 &&

    constraints.rows.every(row =>

      Object.hasOwn(
        expectedConstraints,
        row.name
      ) &&

      expectedConstraints[row.name] ===
        row.type &&

      row.validated === true

    ),

    "COUNTER_CONSTRAINT_INVENTORY_MISMATCH"

  );

  pass("COUNTER_11_CONSTRAINTS_VERIFIED");


  /* ========================================
     PRIMARY AND FOREIGN KEY VERIFICATION
  ======================================== */

  const keys = await client.query(`

    SELECT

      conname AS name,

      ARRAY(

        SELECT a.attname::text

        FROM unnest(conkey)
          WITH ORDINALITY AS k(num, pos)

        JOIN pg_attribute a

          ON a.attrelid = conrelid

          AND a.attnum = k.num

        ORDER BY k.pos

      ) AS key_columns,

      CASE WHEN contype = 'f'

        THEN confrelid =
          'lsp_wallet_stage.wallets'::regclass

        ELSE NULL

      END AS wallet_reference,

      CASE WHEN contype = 'f'

        THEN ARRAY(

          SELECT a.attname::text

          FROM unnest(confkey)
            WITH ORDINALITY AS k(num, pos)

          JOIN pg_attribute a

            ON a.attrelid = confrelid

            AND a.attnum = k.num

          ORDER BY k.pos

        )

        ELSE NULL

      END AS referenced_columns,

      confdeltype AS delete_action

    FROM pg_constraint

    WHERE conrelid =

      'lsp_wallet_stage.counter_audit'::regclass

      AND contype IN ('p', 'f')

  `);

  const primary = keys.rows.find(
    row => row.name === "counter_audit_pk"
  );

  const foreign = keys.rows.find(
    row => row.name === "counter_audit_wallet_fk"
  );

  ensure(

    keys.rows.length === 2 &&

    primary &&

    JSON.stringify(primary.key_columns) ===

      JSON.stringify([
        "uid",
        "request_id",
        "field"
      ]),

    "COUNTER_PRIMARY_KEY_MISMATCH"

  );

  ensure(

    foreign &&

    foreign.wallet_reference === true &&

    foreign.delete_action === "r" &&

    JSON.stringify(foreign.key_columns) ===
      JSON.stringify(["uid"]) &&

    JSON.stringify(foreign.referenced_columns) ===
      JSON.stringify(["uid"]),

    "COUNTER_FOREIGN_KEY_MISMATCH"

  );

  pass("COUNTER_PRIMARY_KEY_VERIFIED");

  pass("COUNTER_WALLET_FOREIGN_KEY_VERIFIED");


  const triggers = await client.query(`

    SELECT COUNT(*)::integer AS count

    FROM pg_trigger

    WHERE tgrelid =

      'lsp_wallet_stage.counter_audit'::regclass

      AND NOT tgisinternal

  `);

  ensure(

    triggers.rows[0].count === 0,

    "UNREVIEWED_COUNTER_TRIGGERS"

  );

  pass("COUNTER_TRIGGER_GUARD");

  return sha256(

    JSON.stringify({

      columns: columns.rows,

      constraints: constraints.rows

    })

  );

}


/* ==========================================
   VERIFY MANIFEST V5 AND EMPTY REPOSITORY
========================================== */

async function verifyState(client) {

  const selected =

    await backup.selectBackupManifest(client);

  ensure(

    selected === 5,

    "MANIFEST_V5_NOT_SELECTED"

  );

  const integrity =

    await backup.fingerprint(client, 5);

  ensure(

    integrity.tables.length === 18,

    "COUNTER_MANIFEST_INVENTORY_MISMATCH"

  );

  const legacyFingerprint = sha256(

    JSON.stringify(
      integrity.tables.slice(0, 17)
    )

  );

  ensure(

    legacyFingerprint === BASELINE,

    "ORIGINAL_17_TABLES_CHANGED"

  );

  pass("ORIGINAL_17_TABLES_PRESERVED");


  const counter = integrity.tables[17];

  ensure(

    counter.name === TABLE &&

    counter.records === 0 &&

    /^[a-f0-9]{64}$/.test(counter.digest),

    "COUNTER_REPOSITORY_NOT_EMPTY"

  );

  pass("EMPTY_COUNTER_REPOSITORY_VERIFIED");


  const counts = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer

        FROM lsp_wallet_stage.wallets
      ) AS wallets,

      (
        SELECT COUNT(*)::integer

        FROM lsp_wallet_stage.ledger

        WHERE kind = 'opening'
      ) AS opening_records,

      (
        SELECT COUNT(*)::integer

        FROM lsp_wallet_stage.ledger

        WHERE kind <> 'opening'
      ) AS adjustment_records,

      (
        SELECT SUM(coins)::text

        FROM lsp_wallet_stage.wallets
      ) AS coins

  `);

  const row = counts.rows[0];

  ensure(

    row.wallets === 47 &&

    row.opening_records === 47 &&

    row.adjustment_records === 0 &&

    row.coins === "20769501",

    "UNEXPECTED_FINANCIAL_STATE"

  );

  pass("ORIGINAL_WALLET_AND_LEDGER_PRESERVED");


  const schemaFingerprint =
    await verifySchema(client);

  return {

    databaseFingerprint:
      integrity.databaseFingerprint,

    legacy17Fingerprint:
      legacyFingerprint,

    counterTableFingerprint:
      counter.digest,

    schemaFingerprint,

    tablesVerified: 18,

    counterRecords: counter.records,

    walletRecords: row.wallets,

    openingLedgerRecords:
      row.opening_records,

    adjustmentLedgerRecords:
      row.adjustment_records,

    coins: row.coins

  };

}


/* ==========================================
   TRANSACTION CONFIGURATION
========================================== */

async function configureTransaction(client) {

  await client.query(
    "SET LOCAL statement_timeout = '30s'"
  );

  await client.query(
    "SET LOCAL lock_timeout = '3s'"
  );

  await client.query(
    "SET LOCAL TIME ZONE 'UTC'"
  );

}


/* ==========================================
   MAIN
========================================== */

async function main() {

  const mode = process.argv[2];

  const initialize = mode === "--init";

  let client;

  let transaction = false;

  let commitAttempted = false;

  let committed = false;

  console.log(

    "[LSP COUNTER REPOSITORY " +
    VERSION + "] START"

  );

  console.log("[MODE]", mode);

  try {

    ensure(

      initialize || mode === "--verify",

      "INVALID_COUNTER_REPOSITORY_MODE"

    );

    ensure(

      backup.CURRENT_MANIFEST === 5 &&

      backup.manifestTables(5).length === 18,

      "MANIFEST_V5_SUPPORT_REQUIRED"

    );

    ensure(

      registry.ACTIVE_REVISION ===
        "PROFILE_DELTA",

      "UNEXPECTED_BASELINE_REVISION"

    );

    if (initialize) {

      ensure(

        backup.minimumManifest() === 4,

        "INITIALIZATION_REQUIRES_MANIFEST_V4"

      );

      ensure(

        process.argv[3] ===
          "CREATE_EMPTY_COUNTER_REPOSITORY",

        "SCHEMA_INITIALIZATION_APPROVAL_REQUIRED"

      );

    }

    verifySource();

    pass("APPROVED_SOURCE_SNAPSHOT");

    await db.healthCheck();

    client = await db
      .getPool()
      .connect();

    await client.query(

      initialize

        ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ WRITE"

        : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    transaction = true;

    await configureTransaction(client);


    if (initialize) {

      await acquireLocks(client);

      await counterAudit.assertTableAbsent(
        client
      );

      const before =

        await backup.fingerprint(client, 4);

      ensure(

        before.tables.length === 17 &&

        before.databaseFingerprint ===
          BASELINE,

        "PRE_INITIALIZATION_BASELINE_MISMATCH"

      );

      pass("ORIGINAL_MANIFEST_V4_BASELINE");


      /* Create schema only. No INSERT. */

      await counterAudit.createTable(
        client
      );

    }


    const result = await verifyState(client);

    verifySource();

    pass("COUNTER_SOURCE_STABILITY");


    if (initialize) {

      commitAttempted = true;

      await client.query("COMMIT");

      committed = true;

      transaction = false;

      pass("COUNTER_SCHEMA_COMMITTED");


      /* Independently verify committed state. */

      await client.query(

        "BEGIN ISOLATION LEVEL " +
        "REPEATABLE READ READ ONLY"

      );

      transaction = true;

      await configureTransaction(client);

      const persisted =

        await verifyState(client);

      ensure(

        JSON.stringify(persisted) ===
          JSON.stringify(result),

        "PERSISTED_COUNTER_STATE_MISMATCH"

      );

      pass("PERSISTENT_COUNTER_STATE_VERIFIED");

    }


    await client.query("ROLLBACK");

    transaction = false;

    verifySource();


    console.log(

      "\n[PERSISTENT COUNTER REPOSITORY REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      table: TABLE,

      manifestVersion: 5,

      ...result,

      sourceSnapshotSha256: SOURCE_HASH,

      sourceStable: true,

      persistentTableCreated: committed,

      persistentTableExists: true,

      original17TablesPreserved: true,

      financialRecordsImported: 0,

      walletModified: false,

      ledgerModified: false,

      jsonFilesModified: false,

      financialApprovalGranted: false,

      financialCommitAllowed: false,

      offsiteBackupVerified: false,

      restoreVerified: false,

      productionCutover: false,

      status: "PASS_EMPTY_COUNTER_REPOSITORY"

    }, null, 2));


  } catch (error) {

    process.exitCode = 1;

    if (commitAttempted) {

      console.error(

        committed

          ? "[COUNTER] COMMITTED_REVERIFY_REQUIRED"

          : "[COUNTER] COMMIT_OUTCOME_UNKNOWN"

      );

    }

    const code = String(

      error?.code ||

      error?.message ||

      "COUNTER_REPOSITORY_FAILED"

    );

    console.error(

      "[COUNTER REPOSITORY] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "COUNTER_REPOSITORY_FAILED"

    );

  } finally {

    if (client) {

      if (transaction) {

        try {

          await client.query("ROLLBACK");

        } catch {}

      }

      client.release(true);

    }

    await db.close();

    console.log(
      "[LSP DATABASE] POOL CLOSED"
    );

  }

}



module.exports = Object.freeze({
  VERSION,
  verifySchema
});


if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(
      "[COUNTER REPOSITORY] FATAL_ERROR"
    );

  });

}