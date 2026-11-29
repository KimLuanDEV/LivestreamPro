/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0C

   USER & AUTHENTICATION MIGRATION
   STAGING MODE ONLY

   - Preserve all account fields
   - Preserve password hashes
   - Preserve security code hashes
   - Preserve wallet balances
   - Atomic PostgreSQL import
   - Full data reconciliation
   - No modification to users.json
========================================== */

"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");

const db = require("./lsp-database");

const VERSION = "V3.0C";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const WALLET_FIELDS = [
  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"
];


/* ==========================================
   VALIDATION HELPERS
========================================== */

function requireCondition(condition, code) {

  if (!condition) {
    throw new Error(code);
  }

}


function isObject(value) {

  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );

}


function sha256(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}


/* ==========================================
   LOAD SOURCE SNAPSHOT
========================================== */

function readSource() {

  const before = fs.statSync(USERS_FILE);

  requireCondition(
    before.isFile(),
    "INVALID_USERS_FILE"
  );

  const raw = fs.readFileSync(
    USERS_FILE,
    "utf8"
  );

  const after = fs.statSync(USERS_FILE);

  requireCondition(

    before.size === after.size &&
    before.ino === after.ino &&
    before.mtimeMs === after.mtimeMs &&
    before.ctimeMs === after.ctimeMs,

    "SOURCE_CHANGED_DURING_READ"

  );

  const users = JSON.parse(raw);

  requireCondition(
    isObject(users),
    "INVALID_SOURCE_DATABASE"
  );

  return {

    raw,

    users,

    hash: sha256(raw)

  };

}


/* ==========================================
   SOURCE DATA VALIDATION
========================================== */

function validateSource(source) {

  const entries =
    Object.entries(source.users);

  requireCondition(
    entries.length > 0,
    "EMPTY_SOURCE_DATABASE"
  );

  const totals = Object.fromEntries(

    WALLET_FIELDS.map(field => [
      field,
      0n
    ])

  );

  let blocked = 0;

  let admins = 0;

  for (const [uid, user] of entries) {

    requireCondition(

      uid.length > 0 &&
      isObject(user) &&
      isObject(user.profile),

      "INVALID_ACCOUNT_STRUCTURE"

    );

    requireCondition(

      user.profile.uid === uid,

      "ACCOUNT_UID_MISMATCH"

    );

    requireCondition(

      typeof user.password === "string" &&
      user.password.length > 0,

      "MISSING_PASSWORD_HASH"

    );

    requireCondition(

      typeof user.securityCode === "string" &&
      user.securityCode.length > 0,

      "MISSING_SECURITY_CODE_HASH"

    );

    if (user.profile.accountBlocked === true) {

      blocked++;

    }

    if (

      user.role === "admin" ||

      (
        Array.isArray(user.roles) &&
        user.roles.includes("admin")
      )

    ) {

      admins++;

    }

    for (const field of WALLET_FIELDS) {

      const value = user.profile[field];

      requireCondition(

        Number.isSafeInteger(value) &&
        value >= 0,

        "INVALID_WALLET_VALUE"

      );

      totals[field] += BigInt(value);

    }

  }

  return {

    accounts: entries.length,

    blocked,

    admins,

    wallet: Object.fromEntries(

      Object.entries(totals).map(

        ([key, value]) => [
          key,
          value.toString()
        ]

      )

    )

  };

}


/* ==========================================
   CREATE PRIVATE MIGRATION SCHEMA
========================================== */

async function createSchema(client) {

  await client.query(`

    CREATE SCHEMA IF NOT EXISTS
      lsp_migration

  `);

  await client.query(`

    REVOKE ALL ON SCHEMA
      lsp_migration
    FROM PUBLIC

  `);

  await client.query(`

    CREATE TABLE IF NOT EXISTS
      lsp_migration.accounts
    (

      uid TEXT PRIMARY KEY,

      auth_data JSONB NOT NULL,

      profile_data JSONB NOT NULL,

      extra_data JSONB NOT NULL,

      imported_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW(),

      CHECK (
        jsonb_typeof(auth_data) = 'object'
      ),

      CHECK (
        jsonb_typeof(profile_data) = 'object'
      ),

      CHECK (
        jsonb_typeof(extra_data) = 'object'
      ),

      CHECK (
        auth_data ?& ARRAY[
          'password',
          'securityCode'
        ]
      ),

      CHECK (
        profile_data ? 'uid'
        AND profile_data->>'uid' IS NOT NULL
        AND profile_data->>'uid' = uid
      )

    )

  `);

  await client.query(`

    REVOKE ALL ON TABLE
      lsp_migration.accounts
    FROM PUBLIC

  `);

}


/* ==========================================
   IMPORT ACCOUNT SNAPSHOT

   Preserve optional fields exactly.
   Do not overwrite existing accounts.
========================================== */

async function importAccounts(
  client,
  source
) {

  const result = await client.query(`

    INSERT INTO lsp_migration.accounts
    (
      uid,
      auth_data,
      profile_data,
      extra_data
    )

    SELECT

      entry.key,

      (
        SELECT jsonb_object_agg(
          field.key,
          field.value
        )
        FROM jsonb_each(entry.value) AS field
        WHERE field.key IN (
          'password',
          'securityCode',
          'trusted',
          'authVersion',
          'securityCodeChangedAt'
        )
      ),

      entry.value->'profile',

      entry.value - ARRAY[
        'password',
        'securityCode',
        'trusted',
        'authVersion',
        'securityCodeChangedAt',
        'profile'
      ]::text[]

    FROM jsonb_each($1::jsonb) AS entry

  `, [source.raw]);

  return result.rowCount;

}


/* ==========================================
   FULL ACCOUNT RECONCILIATION
========================================== */

async function reconcile(client, source) {

  const result = await client.query(`

    WITH source_accounts AS (

      SELECT
        key AS uid,
        value AS account

      FROM jsonb_each($1::jsonb)

    ),

    target_accounts AS (

      SELECT

        uid,

        auth_data ||

        jsonb_build_object(
          'profile',
          profile_data
        ) ||

        extra_data AS account

      FROM lsp_migration.accounts

    ),

    differences AS (

      SELECT

        COALESCE(s.uid, t.uid) AS uid

      FROM source_accounts s

      FULL OUTER JOIN
        target_accounts t

      ON s.uid = t.uid

      WHERE
        s.account IS DISTINCT FROM t.account

    )

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM source_accounts
      ) AS source_count,

      (
        SELECT COUNT(*)::integer
        FROM target_accounts
      ) AS target_count,

      (
        SELECT COUNT(*)::integer
        FROM differences
      ) AS mismatch_count

  `, [source.raw]);

  const row = result.rows[0];

  return {

    sourceAccounts: row.source_count,

    targetAccounts: row.target_count,

    mismatches: row.mismatch_count

  };

}


/* ==========================================
   WALLET RECONCILIATION
========================================== */

async function reconcileWallet(client) {

  const result = await client.query(`

    SELECT

      COALESCE(
        SUM((profile_data->>'coins')::bigint),
        0
      )::text AS coins,

      COALESCE(
        SUM((profile_data->>'coinDeposit')::bigint),
        0
      )::text AS "coinDeposit",

      COALESCE(
        SUM((profile_data->>'coinSent')::bigint),
        0
      )::text AS "coinSent",

      COALESCE(
        SUM((profile_data->>'coinReceived')::bigint),
        0
      )::text AS "coinReceived"

    FROM lsp_migration.accounts

  `);

  return result.rows[0];

}


/* ==========================================
   VERIFY SOURCE HAS NOT CHANGED
========================================== */

function verifySourceUnchanged(source) {

  const current = fs.readFileSync(
    USERS_FILE,
    "utf8"
  );

  requireCondition(

    sha256(current) === source.hash,

    "SOURCE_CHANGED_RETRY_REQUIRED"

  );

}


/* ==========================================
   MIGRATION ENGINE
========================================== */

async function runMigration(mode) {

  console.log(
    "\n[LSP DATABASE V3.0C] START"
  );

  console.log(
    "[MODE]",
    mode === "--import"
      ? "STAGING_IMPORT"
      : "READ_ONLY_VERIFY"
  );

  const source = readSource();

  const summary = validateSource(source);

  console.log(

    "[SOURCE_VALIDATION] PASS",

    {
      accounts: summary.accounts,
      blocked: summary.blocked,
      admins: summary.admins
    }

  );

  const health = await db.healthCheck();

  requireCondition(
    health.ok === true,
    "DATABASE_UNAVAILABLE"
  );

  const client =
    await db.getPool().connect();

  let transactionActive = false;

  let broken = null;

  try {

    await client.query(

      mode === "--import"

        ? "BEGIN"

        : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    transactionActive = true;

    let imported = 0;

    if (mode === "--import") {

      /*
        Prevent two migration processes
        from importing simultaneously.
      */

      await client.query(

        "SELECT pg_advisory_xact_lock($1)",

        [303001]

      );

      await createSchema(client);

      console.log(
        "[SCHEMA] PASS"
      );

      const count = await client.query(`

        SELECT COUNT(*)::integer AS total

        FROM lsp_migration.accounts

      `);

      if (count.rows[0].total === 0) {

        imported = await importAccounts(
          client,
          source
        );

        requireCondition(

          imported === summary.accounts,

          "IMPORT_COUNT_MISMATCH"

        );

        console.log(

          "[ACCOUNT_IMPORT] PASS",

          imported

        );

      } else {

        /*
          Existing staging data must match
          source exactly. Never overwrite.
        */

        console.log(
          "[IMPORT] EXISTING_SNAPSHOT_VERIFY"
        );

      }

    }


    /* FULL ACCOUNT VERIFICATION */

    const reconciliation = await reconcile(
      client,
      source
    );

    requireCondition(

      reconciliation.sourceAccounts ===
        reconciliation.targetAccounts &&

      reconciliation.mismatches === 0,

      "ACCOUNT_RECONCILIATION_FAILED"

    );

    console.log(
      "[ACCOUNT_RECONCILIATION] PASS"
    );


    /* WALLET VERIFICATION */

    const targetWallet =
      await reconcileWallet(client);

    for (const field of WALLET_FIELDS) {

      requireCondition(

        targetWallet[field] ===
          summary.wallet[field],

        "WALLET_RECONCILIATION_FAILED"

      );

    }

    console.log(
      "[WALLET_RECONCILIATION] PASS"
    );


    /* SOURCE CONSISTENCY CHECK */

    verifySourceUnchanged(source);

    console.log(
      "[SOURCE_INTEGRITY] PASS"
    );


    /* COMMIT OR COMPLETE READ-ONLY CHECK */

    await client.query("COMMIT");

    transactionActive = false;

    const sourceStillMatches =

      sha256(
        fs.readFileSync(USERS_FILE, "utf8")
      ) === source.hash;

    const report = {

      version: VERSION,

      mode,

      imported,

      sourceAccounts:
        reconciliation.sourceAccounts,

      targetAccounts:
        reconciliation.targetAccounts,

      mismatches:
        reconciliation.mismatches,

      blocked: summary.blocked,

      admins: summary.admins,

      sourceWallet: summary.wallet,

      targetWallet,

      walletMatch: true,

      sourceStillMatches,

      productionCutover: false,

      status: sourceStillMatches
        ? "PASS"
        : "SNAPSHOT_STALE"

    };

    console.log(
      "\n[MIGRATION REPORT]"
    );

    console.log(
      JSON.stringify(report, null, 2)
    );

    if (!sourceStillMatches) {

      process.exitCode = 2;

      console.log(
        "[LSP DATABASE V3.0C] SNAPSHOT_STALE"
      );

      return;

    }

    console.log(
      "[LSP DATABASE V3.0C] ALL CHECKS PASS"
    );

    console.log(
      "[LSP DATABASE V3.0C] JSON NOT MODIFIED"
    );

  } catch (error) {

    if (transactionActive) {

      try {

        await client.query("ROLLBACK");

        console.log(
          "[TRANSACTION] ROLLBACK SUCCESS"
        );

      } catch (rollbackError) {

        broken = rollbackError;

        console.error(
          "[TRANSACTION] ROLLBACK_FAILED"
        );

      }

    }

    throw error;

  } finally {

    client.release(
      broken || undefined
    );

  }

}


/* ==========================================
   SAFE COMMAND EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

  if (
    !["--import", "--verify"].includes(mode)
  ) {

    console.log(
      "Usage: node lsp-user-migration.js --import"
    );

    console.log(
      "Usage: node lsp-user-migration.js --verify"
    );

    process.exitCode = 1;

    return;

  }

  try {

    await runMigration(mode);

  } catch (error) {

    const code = String(

      error.code ||
      error.message ||
      "MIGRATION_ERROR"

    );

    console.error(

      "[LSP DATABASE V3.0C] FAILED",

      /^[A-Z0-9_]{1,64}$/.test(code)

        ? code

        : "MIGRATION_ERROR"

    );

    process.exitCode = 1;

  } finally {

    try {

      await db.close();

      console.log(
        "[LSP DATABASE] POOL CLOSED"
      );

    } catch {

      process.exitCode = 1;

      console.error(
        "[LSP DATABASE] POOL_CLOSE_FAILED"
      );

    }

  }

}

main();