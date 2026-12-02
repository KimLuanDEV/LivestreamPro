"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V22.0C.2B.1

   CROSS-COMPONENT DATA INTEGRATION

   ISOLATED RECOVERY DATABASE
   READ ONLY
   NO FINANCIAL MUTATIONS
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { Client } = require("pg");

const VERSION = "V22.0C.2B.1";

const LAB = Object.freeze({

  host: "dpg-dc654a0u01pc73b8oirg-a",

  database: "lsp_restore_manifest_v10",

  user: "lsp_restore_user",

  port: 5432

});

const EXPECTED_ACCOUNTS = 47;

const results = [];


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

  results.push(name);

  console.log("[CHECK]", name, "PASS");

}

function sha(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}


/* ==========================================
   STRICT DATABASE TARGET
========================================== */

function getConfig() {

  ensure(

    process.env.LSP_DATABASE_URL &&
    process.env.RESTORE_URL,

    "DATABASE_ENVIRONMENT_REQUIRED"

  );

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.RESTORE_URL
  );

  ensure(

    production.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&

    production.pathname ===
      "/livestreampro" &&

    target.hostname === LAB.host &&

    target.hostname !==
      production.hostname &&

    decodeURIComponent(target.pathname)
      === "/" + LAB.database &&

    decodeURIComponent(target.username)
      === LAB.user &&

    ["postgres:", "postgresql:"]
      .includes(target.protocol) &&

    !!target.password &&

    (!target.port ||
      target.port === String(LAB.port)) &&

    !target.search &&

    !target.hash,

    "UNSAFE_INTEGRATION_TARGET"

  );

  return {

    host: LAB.host,

    database: LAB.database,

    user: LAB.user,

    port: LAB.port,

    password:
      decodeURIComponent(target.password),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 30000,

    lock_timeout: 5000,

    options:
      "-c default_transaction_read_only=on",

    application_name:
      "LSP-Cross-Component-Integration"

  };

}


/* ==========================================
   READ ONLY IDENTITY
========================================== */

async function verifyIdentity(client) {

  const result = await client.query(`

    SELECT

      current_database() AS database,

      current_user AS role,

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

    result.rows[0],

    {

      database: LAB.database,

      role: LAB.user,

      session_role: LAB.user,

      read_only: "on",

      tls: true

    }

  );

  pass("ISOLATED_READ_ONLY_DATABASE");

}


/* ==========================================
   ACCOUNT + AUTH + WALLET + SOCIAL

   Verify matching UID sets across
   all primary account components.
========================================== */

async function verifyAccountIntegration(client) {

  const result = await client.query(`

    SELECT

      p.uid,

      p.uid IS NOT NULL
        AS profile_present,

      c.uid IS NOT NULL
        AS credential_present,

      w.uid IS NOT NULL
        AS wallet_present,

      r.uid IS NOT NULL
        AS relationship_present

    FROM lsp_accounts.profiles p

    LEFT JOIN lsp_accounts.credentials c

      ON c.uid = p.uid

    LEFT JOIN lsp_runtime.wallets w

      ON w.uid = p.uid

    LEFT JOIN lsp_runtime.relationships r

      ON r.uid = p.uid

    ORDER BY p.uid COLLATE "C"

  `);

  assert.equal(

    result.rowCount,

    EXPECTED_ACCOUNTS,

    "PROFILE_ACCOUNT_COUNT_MISMATCH"

  );

  assert.equal(

    new Set(
      result.rows.map(row => row.uid)
    ).size,

    EXPECTED_ACCOUNTS,

    "DUPLICATE_ACCOUNT_IDENTITY"

  );

  pass("PROFILE_IDENTITY_UNIQUE");

  ensure(

    result.rows.every(row =>

      row.profile_present &&

      row.credential_present

    ),

    "ACCOUNT_AUTH_LINK_MISMATCH"

  );

  pass("ACCOUNT_AUTH_INTEGRATION");

  ensure(

    result.rows.every(
      row => row.wallet_present
    ),

    "ACCOUNT_WALLET_LINK_MISMATCH"

  );

  pass("ACCOUNT_WALLET_INTEGRATION");

  ensure(

    result.rows.every(
      row => row.relationship_present
    ),

    "ACCOUNT_SOCIAL_LINK_MISMATCH"

  );

  pass("ACCOUNT_SOCIAL_INTEGRATION");

  return result.rows.map(
    row => row.uid
  );

}


/* ==========================================
   REVERSE LINK VALIDATION

   Detect records without parent accounts.
========================================== */

async function verifyReverseLinks(client) {

  const result = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::int

        FROM lsp_accounts.credentials c

        LEFT JOIN lsp_accounts.profiles p
          ON p.uid = c.uid

        WHERE p.uid IS NULL

      ) AS orphan_credentials,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.wallets w

        LEFT JOIN lsp_accounts.profiles p
          ON p.uid = w.uid

        WHERE p.uid IS NULL

      ) AS orphan_wallets,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.relationships r

        LEFT JOIN lsp_accounts.profiles p
          ON p.uid = r.uid

        WHERE p.uid IS NULL

      ) AS orphan_relationships

  `);

  const report = result.rows[0];

  console.log(
    "[REVERSE LINK INVENTORY]",
    report
  );

  ensure(

    Object.values(report).every(
      value => value === 0
    ),

    "ORPHAN_ACCOUNT_COMPONENTS"

  );

  pass("NO_ORPHAN_ACCOUNT_COMPONENTS");

  return report;

}


/* ==========================================
   CONTENT + ACCOUNT INTEGRATION
========================================== */

async function verifyContentIntegration(client) {

  const result = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.posts

      ) AS posts,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.inbox_owners

      ) AS inbox_owners,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.inbox_items

      ) AS inbox_items,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.posts s

        LEFT JOIN lsp_accounts.profiles p

          ON p.uid = s.owner_uid

        WHERE p.uid IS NULL

      ) AS orphan_posts,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.inbox_owners i

        LEFT JOIN lsp_accounts.profiles p

          ON p.uid = i.uid

        WHERE p.uid IS NULL

      ) AS orphan_inbox_owners,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.inbox_items i

        LEFT JOIN lsp_runtime.inbox_owners o

          ON o.uid = i.uid

        WHERE o.uid IS NULL

      ) AS orphan_inbox_items

  `);

  const report = result.rows[0];

  ensure(

    report.orphan_posts === 0 &&

    report.orphan_inbox_owners === 0 &&

    report.orphan_inbox_items === 0,

    "CONTENT_ACCOUNT_LINK_MISMATCH"

  );

  pass("ACCOUNT_POST_INTEGRATION");

  pass("ACCOUNT_INBOX_INTEGRATION");

  return report;

}


/* ==========================================
   FINANCIAL HISTORY + ACCOUNT IDENTITY

   Verify that archived hashed account IDs
   correspond to the restored accounts.
========================================== */

async function verifyFinancialIntegration(
  client,
  uids
) {

  const result = await client.query(`

    SELECT

      operation_type,

      payload_sha256,

      receipt

    FROM lsp_runtime.operations

    WHERE actor_scope =
      'archive:financial-requests'

      AND request_id =
        'financial-requests-v1'

  `);

  ensure(

    result.rowCount === 1,

    "FINANCIAL_ARCHIVE_REQUIRED"

  );

  const row = result.rows[0];

  const receipt = row.receipt;

  ensure(

    row.operation_type ===
      "legacy.financial.requests.archive" &&

    receipt?.legacyImported === true &&

    receipt.openingBalanceIncluded === true &&

    receipt.accounts === uids.length &&

    Array.isArray(receipt.records) &&

    receipt.records.length ===
      uids.length &&

    Array.isArray(receipt.entries) &&

    receipt.entries.length === 0,

    "INVALID_FINANCIAL_ARCHIVE"

  );

  assert.equal(

    sha(JSON.stringify(receipt.records)),

    row.payload_sha256,

    "FINANCIAL_ARCHIVE_HASH_MISMATCH"

  );

  pass("FINANCIAL_ARCHIVE_AUTHENTICATED");

  const expectedHashes = new Set(

    uids.map(uid => sha(uid))

  );

  const observedHashes = new Set();

  let conversionAccounts = 0;

  let conversionRecords = 0;

  let withdrawals = 0;

  for (const record of receipt.records) {

    ensure(

      Array.isArray(record) &&

      record.length === 3 &&

      typeof record[0] === "string" &&

      Array.isArray(record[1]) &&

      Array.isArray(record[2]),

      "INVALID_ARCHIVE_ACCOUNT_RECORD"

    );

    const [

      uidHash,

      conversions,

      withdrawalHistory

    ] = record;

    ensure(

      expectedHashes.has(uidHash) &&

      !observedHashes.has(uidHash),

      "FINANCIAL_ACCOUNT_IDENTITY_MISMATCH"

    );

    observedHashes.add(uidHash);

    if (conversions.length > 0) {

      conversionAccounts++;

    }

    conversionRecords += conversions.length;

    withdrawals += withdrawalHistory.length;

  }

  assert.equal(

    observedHashes.size,

    EXPECTED_ACCOUNTS,

    "FINANCIAL_ACCOUNT_COVERAGE_MISMATCH"

  );

  pass("FINANCIAL_ACCOUNT_IDENTITY_INTEGRATION");

  assert.equal(conversionAccounts, 7);

  assert.equal(conversionRecords, 17);

  assert.equal(withdrawals, 4);

  pass("HISTORICAL_CONVERSION_COVERAGE");

  pass("HISTORICAL_WITHDRAWAL_COVERAGE");

  return {

    accounts: observedHashes.size,

    conversionAccounts,

    conversionRecords,

    withdrawals

  };

}


/* ==========================================
   MAIN INTEGRATION ENGINE
========================================== */

async function main() {

  await require(

    "./lsp-admin-receipt-migration"

  ).verifyMaintenance();

  pass("PRODUCTION_MAINTENANCE");

  const client = new Client(

    getConfig()

  );

  try {

    await client.connect();

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    await verifyIdentity(client);

    const uids =

      await verifyAccountIntegration(client);

    const reverseLinks =

      await verifyReverseLinks(client);

    const content =

      await verifyContentIntegration(client);

    const financial =

      await verifyFinancialIntegration(

        client,

        uids

      );

    await client.query("ROLLBACK");

    await require(

      "./lsp-admin-receipt-migration"

    ).verifyMaintenance();

    pass("PRODUCTION_MAINTENANCE_PRESERVED");

    console.log(

      "\n[CROSS-COMPONENT INTEGRATION REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      targetDatabase: LAB.database,

      mode: "read-only-integration",

      accountsVerified: uids.length,

      checksPassed: results.length,

      reverseLinks,

      content,

      financial,

      databaseModified: false,

      productionDatabaseModified: false,

      financialMutationsExecuted: false,

      productionCutover: false,

      status:

        "PASS_CROSS_COMPONENT_DATA_INTEGRATION"

    }, null, 2));

  } catch(error) {

    await client.query("ROLLBACK")
      .catch(() => {});

    throw error;

  } finally {

    await client.end().catch(() => {});

  }

}

main().catch(error => {

  console.error(

    "[INTEGRATION FAIL]",

    error.code || error.name

  );

  process.exitCode = 1;

});