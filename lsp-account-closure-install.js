"use strict";

/* ==========================================
   LIVESTREAM PRO MANIFEST V7

   V3.0I.4C.3G.4D.10B.21D.6B

   TRANSACTIONAL SCHEMA INSTALLATION
   PRESERVE EXISTING 22 TABLES
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const policy =
  require("./lsp-pg-manifest-v7");

const VERSION = policy.VERSION;

const pass = name =>
  console.log("[CHECK]", name, "PASS");


/* ==========================================
   VERIFY EXCLUSIVE MAINTENANCE
========================================== */

async function verifyMaintenance() {

  const authority = require(

    "./lsp-wallet-authority"

  ).status();

  assert.equal(
    authority.jsonAuthoritative,
    true
  );

  assert.equal(
    authority.sqlAuthoritative,
    false
  );

  assert.equal(
    authority.runtimeWriterEnabled,
    false
  );


  const flags = [

    "LSP_PROFILE_SQL_READ_ENABLED",

    "LSP_PROFILE_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",

    "LSP_AUTH_SQL_ENABLED",

    "LSP_AUTH_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED",

    "LSP_ACCOUNT_CLOSURE_SQL_ENABLED",

    "LSP_WHEEL8_ARCHIVE_READ_ENABLED"

  ];

  for (const flag of flags) {

    assert.notEqual(
      process.env[flag],
      "true"
    );

  }


  const response = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {

      signal: AbortSignal.timeout(5000)

    }

  );

  assert.equal(response.ok, true);

  assert.equal(

    (await response.json()).mode,

    "WALLET_MIGRATION_EXCLUSIVE"

  );

  pass("MAINTENANCE_GUARD");

}


/* ==========================================
   INSTALL MANIFEST V7
========================================== */

async function main() {

  assert.equal(
    process.argv[2],
    "--install"
  );

  await verifyMaintenance();


  assert.equal(
    backup.CURRENT_MANIFEST,
    7
  );

  assert.equal(
    backup.minimumManifest(),
    6
  );

  assert.equal(
    backup.manifestTables(6).length,
    22
  );

  assert.equal(
    backup.manifestTables(7).length,
    23
  );

  pass("MANIFEST_V7_BACKUP_SUPPORT");


  /* ========================================
     VERIFY PRODUCTION DATABASE TARGET
  ======================================== */

  const target = new URL(

    process.env.LSP_DATABASE_URL

  );

  assert.equal(

    target.hostname,

    "dpg-dc60omt6e07s73cdusbg-a"

  );

  assert.equal(

    target.pathname,

    "/livestreampro"

  );

  assert.ok(

    !target.port ||

    target.port === "5432"

  );


  const client =
    await db.getPool().connect();

  let active = false;

  let discard = false;

  let commitAttempted = false;


  try {

    await client.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ"

    );

    active = true;

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '60s'"
    );


    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    assert.deepEqual(

      identity.rows[0],

      {

        db: "livestreampro",

        fsync: "on",

        tls: true

      }

    );

    pass("PRODUCTION_DATABASE_TARGET");


    /* ======================================
       MIGRATION / BACKUP EXCLUSIVE LOCK
    ====================================== */

    for (const id of [303001, 303007]) {

      const lock = await client.query(`

        SELECT pg_try_advisory_xact_lock(

          $1::bigint

        ) AS locked

      `, [id]);

      assert.equal(
        lock.rows[0].locked,
        true
      );

    }

    pass("MIGRATION_BACKUP_LOCK");


    /* ======================================
       VERIFY EXACT MANIFEST V6
    ====================================== */

    const current =

      await backup.selectBackupManifest(client);

    assert.equal(current, 6);


    const before = await backup.fingerprint(

      client,

      6

    );

    assert.equal(before.tables.length, 22);

    pass("EXISTING_MANIFEST_V6_VERIFIED");


    /* ======================================
       INSTALL EMPTY CLOSURE REGISTRY
    ====================================== */

    const sql = fs.readFileSync(

      path.join(

        __dirname,

        "lsp-account-closure-production.sql"

      ),

      "utf8"

    );

    await client.query(sql);

    pass("CLOSURE_REGISTRY_INSTALLED");


    /* ======================================
       VERIFY MANIFEST V7 DETECTION
    ====================================== */

    const next =

      await backup.selectBackupManifest(client);

    assert.equal(next, 7);

    pass("MANIFEST_V7_DETECTED");


    /* ======================================
       VERIFY ORIGINAL 22 TABLES UNCHANGED
    ====================================== */

    const after = await backup.fingerprint(

      client,

      7

    );

    assert.equal(after.tables.length, 23);

    assert.deepEqual(

      after.tables.slice(0, 22),

      before.tables

    );

    pass("ORIGINAL_22_TABLES_UNCHANGED");


    const closureTable = after.tables[22];

    assert.equal(

      closureTable.name,

      "lsp_accounts.closures"

    );

    assert.equal(

      closureTable.records,

      0

    );

    pass("EMPTY_CLOSURE_REGISTRY");


    /* ======================================
       VERIFY PROTECTION OBJECTS
    ====================================== */

    const protection =

      await policy.assertRecoveryProtection(

        client

      );

    assert.equal(protection.valid, true);

    pass("RECOVERY_PROTECTION_VERIFIED");


    const integrity =

      await policy.assertClosureIntegrity(

        client

      );

    assert.equal(

      integrity.closed_accounts,

      0

    );

    assert.equal(

      integrity.integrityErrors,

      0

    );

    pass("CLOSURE_INTEGRITY_VERIFIED");


    /* ======================================
       PRODUCTION CLOSURE FUNCTION MUST
       REMAIN UNINSTALLED
    ====================================== */

    const closureFunctions =

      await client.query(`

        SELECT COUNT(*)::integer AS total

        FROM pg_proc p

        JOIN pg_namespace n

          ON n.oid = p.pronamespace

        WHERE n.nspname = 'lsp_accounts'

          AND left(p.proname, 14)
            = 'close_account_'

      `);

    assert.equal(

      closureFunctions.rows[0].total,

      0

    );

    pass("PRODUCTION_CLOSURE_EXECUTION_DISABLED");


    /* ======================================
       ATOMIC SCHEMA COMMIT
    ====================================== */

    commitAttempted = true;

    const committed =

      await client.query("COMMIT");

    assert.equal(

      committed.command,

      "COMMIT"

    );

    active = false;

    pass("MANIFEST_V7_SCHEMA_COMMITTED");


    console.log(JSON.stringify({

      version: VERSION,

      manifestVersion: 7,

      previousTables: 22,

      currentTables: 23,

      additionalTables: 1,

      existingTablesPreserved: true,

      previousFingerprint:
        before.databaseFingerprint,

      databaseFingerprint:
        after.databaseFingerprint,

      closedAccounts: 0,

      protection,

      integrity,

      accountDataModified: false,

      walletDataModified: false,

      ledgerModified: false,

      productionClosureEnabled: false,

      backupV7Verified: false,

      disasterRecoveryVerified: false,

      status:
        "PASS_MANIFEST_V7_SCHEMA_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      discard = true;

      throw Object.assign(

        new Error(
          "MANIFEST_V7_COMMIT_OUTCOME_UNKNOWN"
        ),

        {

          code:
            "MANIFEST_V7_COMMIT_OUTCOME_UNKNOWN"

        }

      );

    }

    if (active) {

      try {

        await client.query("ROLLBACK");

        active = false;

      } catch {

        discard = true;

      }

    }

    throw error;

  } finally {

    client.release(discard);

  }

}


main()

  .catch(error => {

    process.exitCode = 1;

    console.error(

      "[MANIFEST V7 INSTALL] FAILED",

      error.code || error.name

    );

  })

  .finally(async () => {

    await db.close();

  });