"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const policy = require("./lsp-pg-manifest-v9");
const authority = require("./lsp-wallet-authority");

const SIGNATURE =
  "lsp_runtime.write_inbox_item_v1(text,text,text,text,bigint,bigint,text,jsonb)";

const MARKER = "/* LSP_MESSAGE_CONTROL_V1 */";

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   EXCLUSIVE MAINTENANCE
========================================== */

async function verifyMaintenance() {

  const state = authority.status();

  ensure(
    state.jsonAuthoritative === true &&
    state.sqlAuthoritative === false &&
    state.runtimeWriterEnabled === false &&
    state.cutoverReady === false &&
    process.env.LSP_WALLET_AUTHORITY === "JSON",
    "UNSAFE_MESSAGE_CONTROL_AUTHORITY"
  );

  const flags = [

    "LSP_RUNTIME_WRITER_ENABLED",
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

  ];

  for (const flag of flags) {

    ensure(
      (process.env[flag] ?? "false") === "false",
      "MESSAGE_CONTROL_AUTHORITY_ENABLED"
    );

  }

  ensure(
    backup.CURRENT_MANIFEST === 9 &&
    backup.minimumManifest() === 9 &&
    backup.manifestTables(9).length === 27,
    "MESSAGE_CONTROL_MANIFEST_NOT_READY"
  );

  const response = await fetch(

    "http://127.0.0.1:" +
    (process.env.PORT || 10000) +
    "/__lsp_wallet_migration_guard",

    {
      redirect: "error",
      signal: AbortSignal.timeout(5000)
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
   VERIFIED V9 BACKUP
========================================== */

function verifyBackup(before) {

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
      "INVALID_BACKUP_STATE"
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
    latest?.manifestVersion === 9 &&
    latest.tablesVerified === 27 &&
    backup.BACKUP_PATTERN.test(latest.filename) &&

    latest.databaseFingerprint ===
      before.databaseFingerprint,

    "VERIFIED_V9_BACKUP_REQUIRED"

  );

  const receipt =
    state.receipts?.[latest.filename];

  ensure(

    receipt?.manifestVersion === 9 &&
    receipt.tablesVerified === 27 &&
    receipt.sha256 === latest.sha256 &&
    receipt.encryptedBytes === latest.encryptedBytes &&
    receipt.databaseFingerprint ===
      latest.databaseFingerprint,

    "V9_OFFSITE_RECEIPT_MISMATCH"

  );

  const age =
    Date.now() - Date.parse(latest.verifiedAt);

  ensure(
    Number.isFinite(age) &&
    age >= 0 &&
    age <= 7200000,
    "V9_BACKUP_TOO_OLD"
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
      "V9_BACKUP_HASH_MISMATCH"
    );

    const metadata =
      backup.verifyEncrypted(encrypted, key);

    assert.equal(
      backup.readManifestVersion(metadata),
      9
    );

    assert.deepEqual(
      metadata.tableDigests,
      before.tables
    );

  } finally {

    encrypted.fill(0);
    key.fill(0);

  }

  return latest.filename;

}


/* ==========================================
   READ EXISTING FUNCTION
========================================== */

async function readFunction(client) {

  const result = await client.query(`

    SELECT

      pg_get_functiondef(p.oid) AS definition,

      p.proowner::text AS owner,

      p.proacl::text AS acl,

      p.prosecdef,

      p.proconfig

    FROM pg_proc p

    WHERE p.oid = to_regprocedure($1)

  `, [SIGNATURE]);

  ensure(
    result.rowCount === 1,
    "INBOX_FUNCTION_NOT_FOUND"
  );

  return result.rows[0];

}


/* ==========================================
   ATOMIC FUNCTION UPGRADE
========================================== */

async function main() {

  ensure(
    process.argv[2] === "--install",
    "INVALID_INSTALL_MODE"
  );

  const target = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(
    target.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&
    target.pathname === "/livestreampro" &&
    (!target.port || target.port === "5432"),
    "UNSAFE_MESSAGE_DATABASE_TARGET"
  );

  await verifyMaintenance();

  pass("MESSAGE_CONTROL_MAINTENANCE");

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

    for (const id of [303001, 303007]) {

      const result = await client.query(`

        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked

      `, [id]);

      ensure(
        result.rows[0].locked === true,
        "MESSAGE_CONTROL_LOCK_BUSY"
      );

    }

    const tables =
      backup.manifestTables(9)
        .map(([name]) => name);

    await client.query(

      "LOCK TABLE " +

      tables.join(", ") +

      " IN SHARE MODE"

    );

    const before =
      await backup.fingerprint(client, 9);

    const backupFilename = verifyBackup(before);

    pass("MESSAGE_CONTROL_BACKUP_VERIFIED");

    const original = await readFunction(client);

    await policy.assertContentProtection(client);

    ensure(
      !original.definition.includes(MARKER),
      "MESSAGE_CONTROL_ALREADY_INSTALLED"
    );

    const anchor = "IF p_actor IS NULL";

    ensure(

      original.definition.split(anchor).length === 2 &&

      original.definition.includes(
        "IF current_database() <> 'livestreampro'"
      ),

      "INBOX_FUNCTION_SOURCE_UNEXPECTED"

    );

    const extension = fs.readFileSync(

      path.join(
        __dirname,
        "lsp-inbox-control-extension.sql"
      ),

      "utf8"

    );

    ensure(
      extension.startsWith(MARKER) &&
      extension.includes("revoke_message") &&
      extension.includes("seen_message"),
      "INVALID_MESSAGE_EXTENSION"
    );


    const patched = original.definition.replace(

      anchor,

      () => extension + "\n\n  " + anchor

    );

    await client.query(patched);

    pass("MESSAGE_CONTROL_FUNCTION_UPDATED");

    const updated = await readFunction(client);

    ensure(
      updated.definition.includes(MARKER),
      "MESSAGE_CONTROL_INSTALL_MISSING"
    );

    assert.deepEqual(

      {
        owner: updated.owner,
        acl: updated.acl,
        prosecdef: updated.prosecdef,
        proconfig: updated.proconfig
      },

      {
        owner: original.owner,
        acl: original.acl,
        prosecdef: original.prosecdef,
        proconfig: original.proconfig
      }

    );

    await policy.assertContentProtection(client);

    pass("CONTENT_WRITER_PERMISSIONS_PRESERVED");

    const after =
      await backup.fingerprint(client, 9);

    assert.deepEqual(after, before);

    pass("ALL_27_TABLES_PRESERVED");

    await verifyMaintenance();

    commitAttempted = true;

    const commit = await client.query("COMMIT");

    ensure(
      commit.command === "COMMIT",
      "MESSAGE_CONTROL_COMMIT_NOT_CONFIRMED"
    );

    transaction = false;

    console.log(JSON.stringify({

      version: "V21E.6C.2D",

      manifestVersion: 9,

      tablesPreserved: 27,

      actionsAdded: [
        "revoke_message",
        "seen_message"
      ],

      previousBackup: backupFilename,

      databaseFingerprint:
        after.databaseFingerprint,

      functionSha256:
        backup.sha256(
          Buffer.from(updated.definition)
        ),

      existingDataModified: false,

      writerEnabled: false,

      productionCutover: false,

      status: "PASS_MESSAGE_CONTROL_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {
      throw new Error(
        "MESSAGE_CONTROL_COMMIT_OUTCOME_UNKNOWN"
      );
    }

    if (transaction) {

      try {

        await client.query("ROLLBACK");

        pass("MESSAGE_CONTROL_INSTALL_ROLLED_BACK");

      } catch {

        console.error(
          "MESSAGE_CONTROL_ROLLBACK_NOT_CONFIRMED"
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
      "[MESSAGE CONTROL]",
      error.code || error.message
    );

    process.exitCode = 1;

  })

  .finally(async () => {

    await db.close();

  });