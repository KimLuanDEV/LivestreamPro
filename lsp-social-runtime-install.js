"use strict";

/* ==========================================
   LIVESTREAM PRO SOCIAL RUNTIME INSTALLER

   V21E.3 - MANIFEST V8
   23 EXISTING TABLES + 1 SOCIAL TABLE
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const db = require("./lsp-database");

const backup =
  require("./lsp-pg-backup");

const policy =
  require("./lsp-pg-manifest-v8");

const authority =
  require("./lsp-wallet-authority");

const VERSION = "V21E.3";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const SQL_FILE = path.join(

  __dirname,

  "lsp-social-runtime-production.sql"

);

const PRODUCTION_HOST =
  "dpg-dc60omt6e07s73cdusbg-a";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   AUTHORITY PROTECTION
========================================== */

function verifyAuthority() {

  const status = authority.status();

  ensure(

    status.jsonAuthoritative === true &&

    status.sqlAuthoritative === false &&

    status.runtimeWriterEnabled === false &&

    status.cutoverReady === false &&

    process.env.LSP_WALLET_AUTHORITY === "JSON" &&

    process.env.LSP_RUNTIME_WRITER_ENABLED === "false",

    "UNSAFE_WALLET_AUTHORITY"

  );

  for (const key of [

    "LSP_PROFILE_SQL_READ_ENABLED",

    "LSP_PROFILE_SQL_WRITER_ENABLED",

    "LSP_AUTH_SQL_ENABLED",

    "LSP_AUTH_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",

    "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED",

    "LSP_ACCOUNT_CLOSURE_SQL_ENABLED",

    "LSP_SOCIAL_SQL_ENABLED",

    "LSP_WHEEL8_ARCHIVE_READ_ENABLED"

  ]) {

    ensure(

      (process.env[key] ?? "false") === "false",

      "SQL_AUTHORITY_MUST_REMAIN_DISABLED"

    );

  }

  ensure(

    backup.CURRENT_MANIFEST === 8 &&

    backup.minimumManifest() === 7 &&

    backup.manifestTables(7).length === 23 &&

    backup.manifestTables(8).length === 24,

    "SOCIAL_BACKUP_ENGINE_NOT_READY"

  );

}


/* ==========================================
   EXCLUSIVE MAINTENANCE GUARD
========================================== */

async function verifyMaintenance() {

  verifyAuthority();

  const response = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {

      signal: AbortSignal.timeout(5000),

      redirect: "error"

    }

  );

  ensure(

    response.ok,

    "MAINTENANCE_GUARD_UNAVAILABLE"

  );

  const guard = await response.json();

  ensure(

    guard.mode === "WALLET_MIGRATION_EXCLUSIVE",

    "EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

}


/* ==========================================
   VERIFIED PRODUCTION TARGET
========================================== */

function verifyTarget() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname === PRODUCTION_HOST &&

    url.pathname === "/livestreampro" &&

    (!url.port || url.port === "5432"),

    "UNSAFE_SOCIAL_DATABASE_TARGET"

  );

}


/* ==========================================
   VERIFY PRE-INSTALL V7 BACKUP

   Scheduler receipt + encrypted local archive
========================================== */

function readVerifiedBackup() {

  backup.prepareDirectory(false);

  const stateFile = path.join(

    backup.BACKUP_DIR,

    "scheduler-state.json"

  );

  const fd = fs.openSync(

    stateFile,

    fs.constants.O_RDONLY |

    (fs.constants.O_NOFOLLOW || 0)

  );

  let state;

  try {

    const stat = fs.fstatSync(fd);

    ensure(

      stat.isFile() &&

      stat.size <= 4 * 1024 * 1024 &&

      (stat.mode & 0o077) === 0,

      "INVALID_BACKUP_STATE_FILE"

    );

    state = JSON.parse(
      fs.readFileSync(fd, "utf8")
    );

  } finally {

    fs.closeSync(fd);

  }

  const latest = state.lastBackup;

  ensure(

    state.version === "V3.0H.7" &&

    state.consecutiveFailures === 0 &&

    latest?.manifestVersion === 7 &&

    latest.tablesVerified === 23 &&

    backup.BACKUP_PATTERN.test(latest.filename),

    "VERIFIED_V7_BACKUP_REQUIRED"

  );

  const receipt =
    state.receipts?.[latest.filename];

  ensure(

    receipt?.manifestVersion === 7 &&

    receipt.tablesVerified === 23 &&

    receipt.sha256 === latest.sha256 &&

    receipt.databaseFingerprint ===
      latest.databaseFingerprint,

    "V7_OFFSITE_RECEIPT_MISMATCH"

  );

  const age =

    Date.now() -
    Date.parse(latest.verifiedAt);

  ensure(

    Number.isFinite(age) &&

    age >= 0 &&

    age <= 2 * 60 * 60 * 1000,

    "V7_BACKUP_TOO_OLD"

  );


  const encrypted = backup.readEncryptedFile(

    path.join(
      backup.BACKUP_DIR,
      latest.filename
    )

  );

  const key = backup.getKey();

  try {

    ensure(

      encrypted.length === latest.encryptedBytes &&

      backup.sha256(encrypted) === latest.sha256,

      "V7_BACKUP_HASH_MISMATCH"

    );

    const metadata =
      backup.verifyEncrypted(encrypted, key);

    ensure(

      backup.readManifestVersion(metadata) === 7 &&

      metadata.tablesVerified === 23 &&

      metadata.databaseFingerprint ===
        latest.databaseFingerprint,

      "V7_BACKUP_METADATA_MISMATCH"

    );

    return {

      filename: latest.filename,

      metadata

    };

  } finally {

    encrypted.fill(0);

    key.fill(0);

  }

}


/* ==========================================
   LEGACY SOCIAL BASELINE
========================================== */

function readLegacySource() {

  const raw = fs.readFileSync(USERS_FILE);

  const users = JSON.parse(
    raw.toString("utf8")
  );

  ensure(

    users &&

    typeof users === "object" &&

    !Array.isArray(users),

    "INVALID_LEGACY_ACCOUNT_SOURCE"

  );

  return {

    users,

    sha256: backup.sha256(raw)

  };

}


/* ==========================================
   VERIFY ALL RELATIONSHIPS AGAINST USERS.JSON

   Preserve array order and exact UID values.
========================================== */

async function verifyLegacyRelationships(
  client,
  users
) {

  const result = await client.query(`

    SELECT

      uid,

      friends,

      incoming_requests,

      blocked_users,

      revision::text

    FROM lsp_runtime.relationships

    ORDER BY uid COLLATE "C"

  `);

  const uids = Object.keys(users);

  ensure(

    result.rowCount === uids.length,

    "SOCIAL_ACCOUNT_COUNT_MISMATCH"

  );

  const records = new Map(

    result.rows.map(row => [
      row.uid,
      row
    ])

  );

  ensure(

    records.size === uids.length,

    "SOCIAL_DUPLICATE_ACCOUNT"

  );

  let checkedFields = 0;

  for (const uid of uids) {

    const profile = users[uid]?.profile;

    const row = records.get(uid);

    ensure(

      profile?.uid === uid &&

      row &&

      row.revision === "0",

      "SOCIAL_INVALID_OPENING_RECORD"

    );

    for (const [legacyField, sqlField] of [

      ["friends", "friends"],

      ["friendRequests", "incoming_requests"],

      ["blockedUsers", "blocked_users"]

    ]) {

      const expected =

        Object.hasOwn(profile, legacyField)

          ? profile[legacyField]

          : [];

      ensure(

        Array.isArray(expected) &&

        expected.every(value =>

          typeof value === "string" &&

          value.length > 0

        ) &&

        JSON.stringify(expected) ===

          JSON.stringify(row[sqlField]),

        "SOCIAL_LEGACY_RELATIONSHIP_MISMATCH"

      );

      checkedFields++;

    }

  }

  return {

    accounts: uids.length,

    checkedFields,

    mismatches: 0

  };

}


/* ==========================================
   MAIN INSTALLATION
========================================== */

async function main() {

  ensure(

    process.argv[2] === "--install",

    "INVALID_SOCIAL_INSTALL_MODE"

  );

  verifyTarget();

  await verifyMaintenance();

  pass("EXCLUSIVE_MAINTENANCE_GUARD");

  pass("MANIFEST_V8_ENGINE_READY");


  const client = await db.getPool().connect();

  let transaction = false;

  let commitAttempted = false;

  try {

    await client.query("BEGIN");

    transaction = true;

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

    await client.query(
      "SET LOCAL idle_in_transaction_session_timeout = '180s'"
    );


    /* Verify actual PostgreSQL connection */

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

    assert.deepEqual(identity.rows[0], {

      db: "livestreampro",

      fsync: "on",

      tls: true

    });

    pass("PRODUCTION_DATABASE_VERIFIED");


    /* Coordinate with migration and backup jobs */

    for (const id of [303001, 303007]) {

      const result = await client.query(`

        SELECT pg_try_advisory_xact_lock(

          $1::bigint

        ) AS locked

      `, [id]);

      ensure(

        result.rows[0].locked === true,

        "SOCIAL_INSTALL_LOCK_BUSY"

      );

    }

    pass("MIGRATION_AND_BACKUP_LOCKS");


    /* Prevent concurrent writes to existing tables */

    const existingTables =

      backup.manifestTables(7)

        .map(([name]) => name);

    await client.query(

      "LOCK TABLE " +

      existingTables.join(", ") +

      " IN SHARE MODE"

    );

    pass("EXISTING_TABLE_WRITE_PROTECTION");


    /* Verify backup before changing any schema */

    const savedBackup =
      readVerifiedBackup();

    pass("VERIFIED_V7_BACKUP_AVAILABLE");


    const current =

      await backup.selectBackupManifest(client);

    ensure(

      current === 7,

      "SOCIAL_INSTALL_REQUIRES_MANIFEST_V7"

    );


    const before = await backup.fingerprint(

      client,

      7

    );

    assert.deepEqual(

      before.tables,

      savedBackup.metadata.tableDigests

    );

    ensure(

      before.databaseFingerprint ===

        savedBackup.metadata.databaseFingerprint,

      "PRE_INSTALL_BACKUP_BASELINE_MISMATCH"

    );

    pass("V7_BACKUP_MATCHES_DATABASE");


    const legacy = readLegacySource();


    /* ======================================
       CREATE SOCIAL RUNTIME SCHEMA
    ====================================== */

    await client.query(

      fs.readFileSync(SQL_FILE, "utf8")

    );

    pass("SOCIAL_PRODUCTION_SCHEMA_CREATED");


    /* Require the new writer to remain NOLOGIN */

/* ==========================================
   POSTGRESQL 18 ROLE MEMBERSHIP GUARD
   V21E.3A
========================================== */

const role = await client.query(`

  SELECT

    r.rolcanlogin,

    NOT (

      r.rolsuper OR
      r.rolcreatedb OR
      r.rolcreaterole OR
      r.rolinherit OR
      r.rolreplication OR
      r.rolbypassrls

    ) AS restricted,

    NOT EXISTS (

      SELECT 1

      FROM pg_auth_members m

      WHERE m.member = r.oid

    ) AS no_parent_roles,

    NOT EXISTS (

      SELECT 1

      FROM pg_auth_members m

      WHERE m.roleid = r.oid

        AND (

          m.member = (

            SELECT oid

            FROM pg_roles

            WHERE rolname = current_user

          )

          AND m.grantor = 10::oid

          AND m.admin_option = true

          AND m.inherit_option = false

          AND m.set_option = false

        ) IS NOT TRUE

    ) AS no_unexpected_grantees

  FROM pg_roles r

  WHERE r.rolname = 'lsp_social_writer_v1'

`);

const writerRole = role.rows[0];

console.log(

  "[SOCIAL WRITER ROLE]",

  JSON.stringify(writerRole || {})

);

ensure(

  role.rowCount === 1 &&

  writerRole.rolcanlogin === false &&

  writerRole.restricted === true &&

  writerRole.no_parent_roles === true &&

  writerRole.no_unexpected_grantees === true,

  "SOCIAL_WRITER_ACTIVATED_UNEXPECTEDLY"

);

pass("SOCIAL_WRITER_NOLOGIN");

pass("SOCIAL_WRITER_MEMBERSHIP_VERIFIED");

    /* Exact reconciliation against current JSON */

    const comparison =

      await verifyLegacyRelationships(

        client,

        legacy.users

      );

    pass("LEGACY_SOCIAL_EXACT_COVERAGE");


    /* ======================================
       VALIDATE COMPLETE MANIFEST V8
    ====================================== */

    const detected =

      await backup.selectBackupManifest(client);

    ensure(

      detected === 8,

      "MANIFEST_V8_INVENTORY_MISMATCH"

    );


    /*
      fingerprint() checks:

      - Exact inventory of 24 tables
      - V7 Account Closure Integrity
      - V7 Account Recovery Protection
      - V8 Social Integrity
      - V8 Social Writer and Trigger Protection
    */

    const after =

      await backup.fingerprint(client, 8);

    assert.deepEqual(

      after.tables.slice(0, 23),

      before.tables

    );

    pass("ALL_23_EXISTING_TABLES_PRESERVED");


    ensure(

      after.tables[23].name ===

        "lsp_runtime.relationships" &&

      after.tables[23].records ===

        comparison.accounts,

      "SOCIAL_RUNTIME_FINGERPRINT_MISMATCH"

    );

    const social =

      await policy.assertSocialIntegrity(client);


    /* Recheck source and maintenance before commit */

    ensure(

      readLegacySource().sha256 === legacy.sha256,

      "LEGACY_SOURCE_CHANGED_DURING_INSTALL"

    );

    await verifyMaintenance();

    pass("FINAL_MAINTENANCE_AND_SOURCE_GUARD");


    /* ======================================
       ATOMIC COMMIT
    ====================================== */

    commitAttempted = true;

    const committed =

      await client.query("COMMIT");

    ensure(

      committed.command === "COMMIT",

      "SOCIAL_COMMIT_NOT_CONFIRMED"

    );

    transaction = false;

    pass("MANIFEST_V8_ATOMIC_COMMIT");


    console.log(JSON.stringify({

      version: VERSION,

      previousManifest: 7,

      currentManifest: 8,

      previousTables: 23,

      currentTables: 24,

      sourceAccounts: comparison.accounts,

      checkedRelationshipFields:
        comparison.checkedFields,

      relationshipMismatches: 0,

      social,

      preservedExistingTables: 23,

      previousDatabaseFingerprint:

        before.databaseFingerprint,

      databaseFingerprint:

        after.databaseFingerprint,

      verifiedPreInstallBackup:

        savedBackup.filename,

      legacySourceModified: false,

      existingWalletDataModified: false,

      existingAccountDataModified: false,

      productionSchemaModified: true,

      socialWriterEnabled: false,

      backupV8Verified: false,

      productionCutover: false,

      status:

        "PASS_MANIFEST_V8_SOCIAL_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      throw Object.assign(

        new Error(
          "SOCIAL_COMMIT_OUTCOME_UNKNOWN"
        ),

        {
          code: "SOCIAL_COMMIT_OUTCOME_UNKNOWN"
        }

      );

    }

    if (transaction) {

      try {

        await client.query("ROLLBACK");

        pass("SOCIAL_INSTALL_ROLLED_BACK");

      } catch {

        console.error(

          "[SOCIAL INSTALL] ROLLBACK_NOT_CONFIRMED"

        );

      }

    }

    throw error;

  } finally {

    client.release(true);

  }

}


main()

  .catch(error => {

    console.error(

      "[SOCIAL INSTALL] FAILED",

      error.code || error.name

    );

    process.exitCode = 1;

  })

  .finally(async () => {

    await db.close();

  });