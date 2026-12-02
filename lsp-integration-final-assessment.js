"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V22.0C.2B.5

   INTEGRATION FINAL ASSESSMENT

   PRODUCTION READ ONLY
   RECOVERY BASELINE READ ONLY
   SYNTHETIC LAB READ ONLY

   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const { Client } = require("pg");

const backup = require("./lsp-pg-backup");

const maintenance = require(
  "./lsp-admin-receipt-migration"
);

const VERSION = "V22.0C.2B.5";

const PRODUCTION_HOST =
  "dpg-dc60omt6e07s73cdusbg-a";

const RECOVERY_HOST =
  "dpg-dc654a0u01pc73b8oirg-a";

const RECOVERY_USER =
  "lsp_restore_user";

const PRODUCTION_DATABASE =
  "livestreampro";

const BASELINE_DATABASE =
  "lsp_restore_manifest_v10";

const LAB_DATABASE =
  "lsp_integration_v22";

const EXPECTED_FINGERPRINT =
  "f918fc5974db84ae7c30c8c6710096601b09815dfa7c4b71b643fbd21441d657";

const checks = [];

const clients = [];


/* ==========================================
   HELPERS
========================================== */

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   AUTHORITY GUARD
========================================== */

async function verifyAuthority() {

  await maintenance.verifyMaintenance();

  const authority = require(
    "./lsp-wallet-authority"
  ).status();

  ensure(

    authority.jsonAuthoritative === true &&

    authority.sqlAuthoritative === false &&

    authority.runtimeWriterEnabled === false &&

    authority.cutoverReady === false,

    "UNSAFE_PRODUCTION_AUTHORITY"

  );

}


/* ==========================================
   STRICT CONNECTION CONFIGURATION
========================================== */

function getConfigs() {

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const recovery = new URL(
    process.env.RESTORE_URL
  );

  ensure(

    production.hostname ===
      PRODUCTION_HOST &&

    production.pathname ===
      "/" + PRODUCTION_DATABASE &&

    recovery.hostname ===
      RECOVERY_HOST &&

    production.hostname !==
      recovery.hostname &&

    decodeURIComponent(recovery.username) ===
      RECOVERY_USER &&

    recovery.pathname ===
      "/" + LAB_DATABASE &&

    [production, recovery].every(url =>

      ["postgres:", "postgresql:"]
        .includes(url.protocol) &&

      (!url.port || url.port === "5432") &&

      !!url.username &&

      !!url.password

    ) &&

    !recovery.search &&

    !recovery.hash,

    "UNSAFE_ASSESSMENT_ENVIRONMENT"

  );

  function config(url, database) {

    return {

      host: url.hostname,

      port: 5432,

      database,

      user:
        decodeURIComponent(url.username),

      password:
        decodeURIComponent(url.password),

      ssl: {
        rejectUnauthorized: false
      },

      connectionTimeoutMillis: 5000,

      statement_timeout: 60000,

      lock_timeout: 5000,

      options:
        "-c default_transaction_read_only=on",

      application_name:
        "LSP-V22-Final-Assessment"

    };

  }

  return {

    production: config(
      production,
      PRODUCTION_DATABASE
    ),

    baseline: config(
      recovery,
      BASELINE_DATABASE
    ),

    lab: config(
      recovery,
      LAB_DATABASE
    )

  };

}


/* ==========================================
   OPEN VERIFIED READ-ONLY DATABASE
========================================== */

async function openReadOnly(
  config,
  lockId = null
) {

  const client = new Client(config);

  client.on("error", () => {});

  clients.push(client);

  await client.connect();

  if (lockId !== null) {

    const lock = await client.query(`

      SELECT pg_try_advisory_lock(
        $1::bigint
      ) AS locked

    `, [lockId]);

    ensure(

      lock.rows[0]?.locked === true,

      "ASSESSMENT_DATABASE_BUSY"

    );

  }

  await client.query(

    "BEGIN ISOLATION LEVEL " +
    "REPEATABLE READ READ ONLY"

  );

  await client.query(
    "SET LOCAL TIME ZONE 'UTC'"
  );

  const identity = await client.query(`

    SELECT

      current_database() AS database,

      current_user AS username,

      session_user AS session_role,

      current_setting(
        'transaction_read_only'
      ) AS read_only,

      COALESCE((

        SELECT ssl

        FROM pg_stat_ssl

        WHERE pid = pg_backend_pid()

      ), false) AS tls

  `);

  assert.deepEqual(

    identity.rows[0],

    {

      database: config.database,

      username: config.user,

      session_role: config.user,

      read_only: "on",

      tls: true

    }

  );

  return client;

}


/* ==========================================
   VERIFY TABLE INVENTORY
========================================== */

async function verifyTables(client) {

  const expected = backup
    .manifestTables(10)
    .map(item => item[0])
    .sort();

  const result = await client.query(`

    SELECT

      n.nspname || '.' || c.relname AS name,

      c.relkind AS kind

    FROM pg_class c

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 3) <> 'pg_'

      AND n.nspname <> 'information_schema'

      AND c.relkind IN ('r','p','f','m')

    ORDER BY name

  `);

  assert.equal(expected.length, 28);

  assert.deepEqual(

    result.rows.map(row => row.name).sort(),

    expected

  );

  ensure(

    result.rows.every(
      row => row.kind === "r"
    ),

    "UNEXPECTED_RELATION_TYPE"

  );

  return expected;

}


/* ==========================================
   VERIFY ACCOUNT & CONTENT SECURITY
========================================== */

async function verifySecurity(client) {

  await require(
    "./lsp-pg-manifest-v7"
  ).assertRecoveryProtection(client);

  await require(
    "./lsp-pg-manifest-v8"
  ).assertSocialProtection(client);

  await require(
    "./lsp-pg-manifest-v9"
  ).assertContentProtection(client);

}


/* ==========================================
   SYNTHETIC LAB MUST REMAIN EMPTY
========================================== */

async function verifyEmptyLab(client) {

  const tables = await verifyTables(client);

  for (const table of tables) {

    ensure(

      /^lsp_[a-z0-9_]+\.[a-z0-9_]+$/
        .test(table),

      "UNSAFE_TABLE_IDENTIFIER"

    );

    const result = await client.query(

      "SELECT COUNT(*)::int AS total FROM " +
      table

    );

    ensure(

      result.rows[0].total === 0,

      "SYNTHETIC_LAB_NOT_EMPTY:" + table

    );

  }

  return tables.length;

}


/* ==========================================
   FUNCTION DEFINITIONS & ACL SNAPSHOT
========================================== */

async function snapshotFunctions(client) {

  const result = await client.query(`

    SELECT

      n.nspname AS schema,

      p.proname AS name,

      pg_get_function_identity_arguments(
        p.oid
      ) AS arguments,

      pg_get_functiondef(p.oid)
        AS definition,

      pg_get_userbyid(p.proowner)
        AS owner,

      COALESCE((

        SELECT jsonb_agg(

          jsonb_build_array(

            a.grantor,

            a.grantee,

            a.privilege_type,

            a.is_grantable

          )

          ORDER BY

            a.grantor,

            a.grantee,

            a.privilege_type,

            a.is_grantable

        )

        FROM aclexplode(

          COALESCE(

            p.proacl,

            acldefault('f', p.proowner)

          )

        ) a

      ), '[]'::jsonb) AS acl

    FROM pg_proc p

    JOIN pg_namespace n
      ON n.oid = p.pronamespace

    WHERE left(n.nspname, 4) = 'lsp_'

    ORDER BY schema, name, arguments

  `);

  assert.equal(result.rowCount, 11);

  return result.rows;

}


/* ==========================================
   TRIGGER DEFINITION SNAPSHOT
========================================== */

async function snapshotTriggers(client) {

  const result = await client.query(`

    SELECT

      n.nspname AS schema,

      c.relname AS table_name,

      t.tgname AS trigger_name,

      t.tgenabled AS enabled,

      pg_get_triggerdef(t.oid)
        AS definition

    FROM pg_trigger t

    JOIN pg_class c
      ON c.oid = t.tgrelid

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 4) = 'lsp_'

      AND NOT t.tgisinternal

    ORDER BY

      schema,

      table_name,

      trigger_name

  `);

  ensure(

    result.rowCount > 0,

    "PROJECT_TRIGGERS_MISSING"

  );

  return result.rows;

}


/* ==========================================
   CHECK PUBLIC FUNCTION EXECUTE
========================================== */

async function verifyPublicAccess(client) {

  const result = await client.query(`

    SELECT COUNT(*)::int AS total

    FROM pg_proc p

    JOIN pg_namespace n
      ON n.oid = p.pronamespace

    WHERE left(n.nspname, 4) = 'lsp_'

      AND EXISTS (

        SELECT 1

        FROM aclexplode(

          COALESCE(

            p.proacl,

            acldefault('f', p.proowner)

          )

        ) a

        WHERE a.grantee = 0

          AND a.privilege_type = 'EXECUTE'

      )

  `);

  assert.equal(

    result.rows[0].total,

    0,

    "PUBLIC_FUNCTION_EXECUTE_DETECTED"

  );

}


/* ==========================================
   WALLET SUMMARY
========================================== */

async function walletSummary(client) {

  const result = await client.query(`

    SELECT

      COUNT(*)::int AS accounts,

      COALESCE(SUM(coins), 0)::text
        AS coins,

      COALESCE(SUM(coin_received), 0)::text
        AS coin_received,

      COALESCE(SUM(coin_sent), 0)::text
        AS coin_sent,

      COALESCE(SUM(coin_deposit), 0)::text
        AS coin_deposit,

      COUNT(*) FILTER (

        WHERE coins IS NULL

           OR coin_received IS NULL

           OR coin_sent IS NULL

           OR coin_deposit IS NULL

           OR coins < 0

           OR coin_received < 0

           OR coin_sent < 0

           OR coin_deposit < 0

      )::int AS invalid_wallets

    FROM lsp_runtime.wallets

  `);

  assert.equal(

    result.rows[0].invalid_wallets,

    0

  );

  return result.rows[0];

}


/* ==========================================
   MAIN ASSESSMENT
========================================== */

async function main() {

  await verifyAuthority();

  pass("PRODUCTION_MAINTENANCE_AND_AUTHORITY");

  ensure(

    backup.CURRENT_MANIFEST === 10 &&

    backup.manifestTables(10).length === 28 &&

    backup.validManifestPair(10, 28),

    "MANIFEST_V10_REQUIRED"

  );

  pass("MANIFEST_V10_ENGINE");

  const configs = getConfigs();


  /* ======================================
     RECOVERY BASELINE
  ====================================== */

  const baseline = await openReadOnly(

    configs.baseline,

    30301022

  );

  pass("RECOVERY_BASELINE_READ_ONLY");

  await verifyTables(baseline);

  pass("RECOVERY_BASELINE_28_TABLES");

  const baselineIntegrity =
    await backup.fingerprint(

      baseline,

      10

    );

  assert.equal(

    baselineIntegrity.databaseFingerprint,

    EXPECTED_FINGERPRINT,

    "RECOVERY_BASELINE_FINGERPRINT_CHANGED"

  );

  pass("RECOVERY_BASELINE_FINGERPRINT_MATCH");

  await verifySecurity(baseline);

  pass("RECOVERY_BASELINE_SECURITY");

  await verifyPublicAccess(baseline);

  const baselineWallets =
    await walletSummary(baseline);

  assert.equal(baselineWallets.accounts, 47);

  pass("RECOVERY_BASELINE_WALLET_INTEGRITY");

  const baselineFunctions =
    await snapshotFunctions(baseline);

  const baselineTriggers =
    await snapshotTriggers(baseline);


  /* ======================================
     SYNTHETIC INTEGRATION LAB
  ====================================== */

  const lab = await openReadOnly(

    configs.lab,

    30302222

  );

  pass("SYNTHETIC_LAB_READ_ONLY");

  const emptyTables =
    await verifyEmptyLab(lab);

  assert.equal(emptyTables, 28);

  pass("ALL_28_SYNTHETIC_TABLES_EMPTY");

  await verifySecurity(lab);

  pass("SYNTHETIC_LAB_SECURITY");

  assert.deepEqual(

    await snapshotFunctions(lab),

    baselineFunctions,

    "LAB_FUNCTION_DEFINITION_OR_ACL_MISMATCH"

  );

  pass("ALL_11_FUNCTIONS_AND_ACL_MATCH");

  assert.deepEqual(

    await snapshotTriggers(lab),

    baselineTriggers,

    "LAB_TRIGGER_DEFINITION_MISMATCH"

  );

  pass("ALL_PROJECT_TRIGGERS_MATCH");

  await verifyPublicAccess(lab);

  pass("NO_PUBLIC_FUNCTION_EXECUTE");


  /* ======================================
     PRODUCTION READ-ONLY ASSESSMENT
  ====================================== */

  const production = await openReadOnly(

    configs.production

  );

  pass("PRODUCTION_READ_ONLY_CONNECTION");

  await verifyTables(production);

  pass("PRODUCTION_28_TABLE_INVENTORY");

  const productionIntegrity =
    await backup.fingerprint(

      production,

      10

    );

  pass("PRODUCTION_MANIFEST_INTEGRITY");

  const productionWallets =
    await walletSummary(production);

  pass("PRODUCTION_WALLET_INTEGRITY");

  const fingerprintMatches =

    productionIntegrity.databaseFingerprint ===
      EXPECTED_FINGERPRINT;

  const walletMatches =

    JSON.stringify(productionWallets) ===
    JSON.stringify(baselineWallets);

  if (fingerprintMatches) {

    pass("PRODUCTION_RECOVERY_FINGERPRINT_MATCH");

  } else {

    console.warn(

      "[REVIEW] PRODUCTION_BASELINE_DIVERGENCE"

    );

  }

  if (walletMatches) {

    pass("PRODUCTION_RECOVERY_WALLET_MATCH");

  } else {

    console.warn(

      "[REVIEW] PRODUCTION_WALLET_DIVERGENCE"

    );

  }


  /* ======================================
     CLOSE ALL READ-ONLY TRANSACTIONS
  ====================================== */

  for (const client of clients) {

    await client.query("ROLLBACK");

  }

  await verifyAuthority();

  pass("PRODUCTION_AUTHORITY_PRESERVED");

  const assessmentPassed =

    fingerprintMatches &&

    walletMatches;


  /* ======================================
     FINAL REPORT
  ====================================== */

  console.log(

    "\n[INTEGRATION FINAL ASSESSMENT REPORT]"

  );

  console.log(JSON.stringify({

    version: VERSION,

    manifestVersion: 10,

    checksPassed: checks.length,

    production: {

      database: PRODUCTION_DATABASE,

      tablesVerified: 28,

      fingerprint:
        productionIntegrity.databaseFingerprint,

      wallets: productionWallets,

      readOnlyVerified: true

    },

    recoveryBaseline: {

      database: BASELINE_DATABASE,

      tablesVerified: 28,

      fingerprint:
        baselineIntegrity.databaseFingerprint,

      wallets: baselineWallets,

      securityVerified: true

    },

    syntheticLab: {

      database: LAB_DATABASE,

      emptyTables,

      functionsVerified: 11,

      triggersVerified:
        baselineTriggers.length,

      functionAclMatches: true,

      triggerDefinitionsMatch: true,

      publicExecuteFunctions: 0,

      securityVerified: true

    },

    productionBaselineFingerprintMatches:
      fingerprintMatches,

    productionBaselineWalletMatches:
      walletMatches,

    integrationAssessmentPassed:
      assessmentPassed,

    nextStage:
      assessmentPassed
        ? "V22.0D_APPLICATION_SMOKE_TEST"
        : "BASELINE_RECONCILIATION_REQUIRED",

    jsonAuthoritative: true,

    productionSqlWriterEnabled: false,

    productionDatabaseModified: false,

    recoveryDatabaseModified: false,

    syntheticDatabaseModified: false,

    productionCutover: false,

    status:

      assessmentPassed

        ? "PASS_INTEGRATION_FINAL_ASSESSMENT"

        : "REVIEW_INTEGRATION_BASELINE_DIVERGENCE"

  }, null, 2));

  if (!assessmentPassed) {

    process.exitCode = 1;

  }

}


/* ==========================================
   SAFE EXECUTION
========================================== */

(async () => {

  try {

    await main();

  } catch(error) {

    console.error(

      "[FINAL ASSESSMENT FAIL]",

      error.code || error.name

    );

    process.exitCode = 1;

  } finally {

    for (const client of clients) {

      await client.query("ROLLBACK")
        .catch(() => {});

      await client.end()
        .catch(() => {});

    }

  }

})();