"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const policy =
  require("./lsp-pg-manifest-v9");

const authority =
  require("./lsp-wallet-authority");

const DATA_DIR =
  "/opt/render/project/data";

const VERSION = "V21E.6B";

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
   AUTHORITY & MAINTENANCE PROTECTION
========================================== */

async function verifyMaintenance() {

  const state = authority.status();

  ensure(

    state.jsonAuthoritative === true &&

    state.sqlAuthoritative === false &&

    state.runtimeWriterEnabled === false &&

    state.cutoverReady === false &&

    process.env.LSP_WALLET_AUTHORITY === "JSON" &&

    process.env.LSP_RUNTIME_WRITER_ENABLED === "false",

    "CONTENT_UNSAFE_WALLET_AUTHORITY"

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
    "LSP_CONTENT_SQL_ENABLED",
    "LSP_WHEEL8_ARCHIVE_READ_ENABLED"

  ]) {

    ensure(

      (process.env[key] ?? "false") === "false",

      "CONTENT_SQL_AUTHORITY_MUST_BE_DISABLED"

    );

  }

  ensure(

    backup.CURRENT_MANIFEST === 9 &&

    backup.minimumManifest() === 8 &&

    backup.manifestTables(8).length === 24 &&

    backup.manifestTables(9).length === 27,

    "MANIFEST_V9_ENGINE_NOT_READY"

  );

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

    response.ok &&

    (await response.json()).mode ===
      "WALLET_MIGRATION_EXCLUSIVE",

    "EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

}


/* ==========================================
   VERIFY PRODUCTION CONNECTION TARGET
========================================== */

function verifyTarget() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&

    url.pathname === "/livestreampro" &&

    (!url.port || url.port === "5432"),

    "UNSAFE_CONTENT_DATABASE_TARGET"

  );

}


/* ==========================================
   VERIFIED PRE-INSTALL MANIFEST V8 BACKUP
========================================== */

function readVerifiedBackup() {

  backup.prepareDirectory(false);

  const fd = fs.openSync(

    path.join(

      backup.BACKUP_DIR,

      "scheduler-state.json"

    ),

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

    latest?.manifestVersion === 8 &&

    latest.tablesVerified === 24 &&

    backup.BACKUP_PATTERN.test(latest.filename),

    "VERIFIED_V8_BACKUP_REQUIRED"

  );

  const receipt =
    state.receipts?.[latest.filename];

  ensure(

    receipt?.manifestVersion === 8 &&

    receipt.tablesVerified === 24 &&

    receipt.sha256 === latest.sha256 &&

    receipt.databaseFingerprint ===
      latest.databaseFingerprint &&

    receipt.encryptedBytes === latest.encryptedBytes,

    "V8_OFFSITE_RECEIPT_MISMATCH"

  );

  const age =

    Date.now() -

    Date.parse(latest.verifiedAt);

  ensure(

    Number.isFinite(age) &&

    age >= 0 &&

    age <= 2 * 60 * 60 * 1000,

    "V8_BACKUP_TOO_OLD"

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

      "V8_BACKUP_HASH_MISMATCH"

    );

    const metadata =
      backup.verifyEncrypted(encrypted, key);

    ensure(

      backup.readManifestVersion(metadata) === 8 &&

      metadata.tablesVerified === 24 &&

      metadata.databaseFingerprint ===
        latest.databaseFingerprint,

      "V8_BACKUP_METADATA_MISMATCH"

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
   LEGACY CONTENT SOURCE
========================================== */

function readSource() {

  const postBytes = fs.readFileSync(

    path.join(
      DATA_DIR,
      "social_posts.json"
    )

  );

  const inboxBytes = fs.readFileSync(

    path.join(
      DATA_DIR,
      "inbox.json"
    )

  );

  const posts = JSON.parse(
    postBytes.toString("utf8")
  );

  const inbox = JSON.parse(
    inboxBytes.toString("utf8")
  );

  ensure(

    Array.isArray(posts) &&

    inbox &&

    typeof inbox === "object" &&

    !Array.isArray(inbox),

    "CONTENT_INVALID_SOURCE"

  );

  return {

    posts,

    inbox,

    postsDigest: backup.sha256(postBytes),

    inboxDigest: backup.sha256(inboxBytes)

  };

}


/* ==========================================
   EXACT CONTENT RECONCILIATION
========================================== */

async function verifyImportedContent(client, source) {

  const posts = await client.query(`

    SELECT

      payload,

      revision::text,

      deleted_at

    FROM lsp_runtime.posts

    ORDER BY sort_key DESC

  `);

  ensure(

    isDeepStrictEqual(

      posts.rows.map(row => row.payload),

      source.posts

    ),

    "CONTENT_POST_IMPORT_MISMATCH"

  );

  ensure(

    posts.rows.every(row =>

      row.revision === "0" &&

      row.deleted_at === null

    ),

    "CONTENT_INVALID_POST_BASELINE"

  );


  const owners = await client.query(`

    SELECT uid, revision::text

    FROM lsp_runtime.inbox_owners

  `);

  const items = await client.query(`

    SELECT

      uid,

      payload,

      revision::text,

      request_id

    FROM lsp_runtime.inbox_items

    ORDER BY

      uid COLLATE "C",

      item_key DESC

  `);

  const inbox = Object.create(null);

  for (const owner of owners.rows) {

    ensure(

      owner.revision === "0",

      "CONTENT_INVALID_OWNER_BASELINE"

    );

    inbox[owner.uid] = [];

  }

  for (const item of items.rows) {

    ensure(

      Object.hasOwn(inbox, item.uid) &&

      item.revision === "0" &&

      item.request_id === null,

      "CONTENT_INVALID_ITEM_BASELINE"

    );

    inbox[item.uid].push(item.payload);

  }

  ensure(

    isDeepStrictEqual(

      Object.fromEntries(Object.entries(inbox)),

      source.inbox

    ),

    "CONTENT_INBOX_IMPORT_MISMATCH"

  );

  return {

    posts: posts.rowCount,

    inboxOwners: owners.rowCount,

    inboxItems: items.rowCount,

    mismatches: 0

  };

}


/* ==========================================
   MANIFEST V9 ATOMIC INSTALLATION
========================================== */

async function main() {

  ensure(

    process.argv[2] === "--install",

    "INVALID_CONTENT_INSTALL_MODE"

  );

  verifyTarget();

  await verifyMaintenance();

  pass("CONTENT_EXCLUSIVE_MAINTENANCE");

  pass("MANIFEST_V9_ENGINE_READY");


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

    pass("CONTENT_PRODUCTION_TARGET");


    /* Coordinate migration and backup jobs */

    for (const id of [303001, 303007]) {

      const lock = await client.query(`

        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked

      `, [id]);

      ensure(

        lock.rows[0].locked === true,

        "CONTENT_INSTALL_LOCK_BUSY"

      );

    }

    pass("CONTENT_MIGRATION_LOCKS");


    /* Prevent writes to existing project tables */

    const tables =

      backup.manifestTables(8)

        .map(([name]) => name);

    await client.query(

      "LOCK TABLE " +

      tables.join(", ") +

      " IN SHARE MODE"

    );


    const saved = readVerifiedBackup();

    ensure(

      await backup.selectBackupManifest(client) === 8,

      "CONTENT_INSTALL_REQUIRES_V8"

    );

    const before =

      await backup.fingerprint(client, 8);

    assert.deepEqual(

      before.tables,

      saved.metadata.tableDigests

    );

    ensure(

      before.databaseFingerprint ===

        saved.metadata.databaseFingerprint,

      "CONTENT_V8_BACKUP_BASELINE_MISMATCH"

    );

    pass("VERIFIED_V8_BACKUP_BASELINE");


    const source = readSource();


    /* Install three tables and two functions */

    await client.query(

      fs.readFileSync(

        path.join(

          __dirname,

          "lsp-content-runtime-production.sql"

        ),

        "utf8"

      )

    );

    pass("CONTENT_RUNTIME_SCHEMA_CREATED");


    const imported =

      await verifyImportedContent(client, source);

    pass("CONTENT_IMPORT_EXACT_COVERAGE");


    ensure(

      await backup.selectBackupManifest(client) === 9,

      "MANIFEST_V9_INVENTORY_MISMATCH"

    );

    const after =

      await backup.fingerprint(client, 9);

    assert.deepEqual(

      after.tables.slice(0, 24),

      before.tables

    );

    pass("ALL_24_EXISTING_TABLES_PRESERVED");


    const content =

      await policy.assertContentIntegrity(client);

    ensure(

      content.posts === imported.posts &&

      content.inbox_owners === imported.inboxOwners &&

      content.inbox_items === imported.inboxItems,

      "CONTENT_IMPORT_COUNT_MISMATCH"

    );


    /* Final legacy source verification */

    const latest = readSource();

    ensure(

      latest.postsDigest === source.postsDigest &&

      latest.inboxDigest === source.inboxDigest,

      "CONTENT_SOURCE_CHANGED_DURING_INSTALL"

    );

    await verifyMaintenance();

    pass("CONTENT_FINAL_SOURCE_GUARD");


    /* Atomic commit */

    commitAttempted = true;

    const committed =
      await client.query("COMMIT");

    ensure(

      committed.command === "COMMIT",

      "CONTENT_COMMIT_NOT_CONFIRMED"

    );

    transaction = false;

    pass("MANIFEST_V9_ATOMIC_COMMIT");


    console.log(JSON.stringify({

      version: VERSION,

      previousManifest: 8,

      currentManifest: 9,

      previousTables: 24,

      currentTables: 27,

      imported,

      content,

      preservedExistingTables: 24,

      databaseFingerprint:
        after.databaseFingerprint,

      verifiedPreInstallBackup:
        saved.filename,

      legacySourceModified: false,

      existingWalletDataModified: false,

      existingAccountDataModified: false,

      contentWriterEnabled: false,

      productionSchemaModified: true,

      productionCutover: false,

      status: "PASS_MANIFEST_V9_CONTENT_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      throw Object.assign(

        new Error("CONTENT_COMMIT_OUTCOME_UNKNOWN"),

        {
          code: "CONTENT_COMMIT_OUTCOME_UNKNOWN"
        }

      );

    }

    if (transaction) {

      try {

        await client.query("ROLLBACK");

        pass("CONTENT_INSTALL_ROLLED_BACK");

      } catch {

        console.error(
          "[CONTENT INSTALL] ROLLBACK_NOT_CONFIRMED"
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

      "[CONTENT INSTALL] FAILED",

      error.code || error.name

    );

    process.exitCode = 1;

  })

  .finally(async () => {

    await db.close();

  });