"use strict";

/* ==========================================
   LIVESTREAM PRO
   ADMIN RECEIPT MIGRATION V21F.4

   Preserve opening balances.
   Never replay financial mutations.
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const authority = require("./lsp-wallet-authority");

const USERS_FILE =
  "/opt/render/project/data/users.json";

const IMPORT_TYPE = "legacy.admin.receipt";

const UUID =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

const TYPES = [

  {
    field: "lspAdminTopupReceipts",
    scope: "topup:admin",
    type: "topup.admin",
    status: "credited"
  },

  {
    field: "lspAdminDeductionReceipts",
    scope: "deduction:admin",
    type: "wallet.admin.deduction",
    status: "debited"
  }

];

function ensure(ok, code) {

  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }

}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

function sha(data) {

  return crypto
    .createHash("sha256")
    .update(data)
    .digest("hex");

}

function validUid(uid) {

  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    uid.trim() === uid &&
    !/[\u0000-\u001f\u007f]/.test(uid)
  );

}

function validBalance(value) {

  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );

}


/* ==========================================
   EXCLUSIVE MAINTENANCE GUARD
========================================== */

async function verifyMaintenance() {

  const status = authority.status();

  ensure(
    status.jsonAuthoritative === true &&
    status.sqlAuthoritative === false &&
    status.runtimeWriterEnabled === false &&
    status.cutoverReady === false,
    "UNSAFE_WALLET_AUTHORITY"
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
    "LSP_WHEEL8_ARCHIVE_READ_ENABLED",
    "LSP_ADMIN_RECEIPTS_SQL_READY"

  ];

  for (const flag of flags) {

    ensure(
      (process.env[flag] ?? "false") === "false",
      "UNSAFE_AUTHORITY_FLAG:" + flag
    );

  }


  /* ==========================================
   MANIFEST COMPATIBILITY GUARD
   V22.0C.2A.2.2
========================================== */

const currentManifest =
  backup.CURRENT_MANIFEST;

const minimumManifest =
  backup.minimumManifest();

ensure(

  Number.isSafeInteger(currentManifest) &&

  Number.isSafeInteger(minimumManifest) &&

  currentManifest >= 10 &&

  minimumManifest >= 1 &&

  minimumManifest <= 10 &&

  minimumManifest <= currentManifest &&

  backup.manifestTables(9).length === 27 &&

  backup.validManifestPair(9, 27) &&

  backup.manifestTables(10).length === 28 &&

  backup.validManifestPair(10, 28) &&

  backup.validManifestPair(
    currentManifest,
    backup.manifestTables(currentManifest).length
  ),

  "MANIFEST_COMPATIBILITY_REQUIRED"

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
   READ LEGACY RECEIPTS
========================================== */

function readSource() {

  const raw = fs.readFileSync(USERS_FILE);

  const sourceSha256 = sha(raw);

  const users = JSON.parse(raw.toString("utf8"));

  ensure(
    users &&
    typeof users === "object" &&
    !Array.isArray(users),
    "INVALID_USERS_SOURCE"
  );

  const records = new Map();

  const counts = {
    topup: 0,
    deduction: 0
  };

  for (const [actorUid, user] of Object.entries(users)) {

    ensure(
      validUid(actorUid) && user?.profile,
      "INVALID_SOURCE_ACCOUNT"
    );

    for (const config of TYPES) {

      const receipts = user[config.field] ?? {};

      ensure(
        receipts &&
        typeof receipts === "object" &&
        !Array.isArray(receipts),
        "INVALID_LEGACY_RECEIPT_STORE"
      );

      for (const [id, receipt] of Object.entries(receipts)) {

        ensure(

          UUID.test(id) &&

          receipt?.requestId === id &&

          validUid(receipt.targetUid) &&

          Number.isSafeInteger(receipt.amount) &&

          receipt.amount > 0 &&

          /^[a-f0-9]{64}$/.test(
            receipt.payloadHash || ""
          ) &&

          validBalance(receipt.coinsAfter) &&

          Number.isSafeInteger(receipt.createdAt) &&

          receipt.createdAt > 0,

          "INVALID_LEGACY_ADMIN_RECEIPT"

        );

        if (config.status === "debited") {

          ensure(

            validBalance(receipt.coinsBefore) &&

            receipt.coinsBefore - receipt.amount ===
              receipt.coinsAfter,

            "DEDUCTION_RECEIPT_BALANCE_MISMATCH"

          );

        }

        const key = config.scope + ":" + id;

        ensure(
          !records.has(key),
          "DUPLICATE_ADMIN_REQUEST_ID"
        );

        records.set(key, {

          scope: config.scope,

          originalType: config.type,

          status: config.status,

          actorUid,

          targetUid: receipt.targetUid,

          requestId: id,

          amount: String(receipt.amount),

          payloadHash: receipt.payloadHash,

          coinsAfter: receipt.coinsAfter,

          createdAt: receipt.createdAt

        });

        if (config.status === "credited") {
          counts.topup++;
        } else {
          counts.deduction++;
        }

      }

    }

  }


  /* ======================================
     CROSS-CHECK EXISTING ADMIN LOGS
  ====================================== */

  let matchedLogs = 0;

  for (const [uid, user] of Object.entries(users)) {

    const logs = user.profile.adminLogs ?? [];

    ensure(
      Array.isArray(logs),
      "INVALID_ADMIN_LOGS"
    );

    for (const log of logs) {

      if (
        !log?.requestId ||
        !["topup", "withdraw"].includes(log.type)
      ) {
        continue;
      }

      const config =
        log.type === "topup"
          ? TYPES[0]
          : TYPES[1];

      const id = String(log.requestId).toLowerCase();

      const record = records.get(
        config.scope + ":" + id
      );

      ensure(
        record &&
        record.actorUid === log.by &&
        record.targetUid === uid &&
        record.amount === String(log.amount),
        "ADMIN_LOG_RECEIPT_MISSING_OR_MISMATCHED"
      );

      const expectedHash = sha(
        JSON.stringify([
          config.type,
          record.actorUid,
          uid,
          id,
          record.amount,
          log.note ?? ""
        ])
      );

      ensure(
        expectedHash === record.payloadHash,
        "ADMIN_LOG_PAYLOAD_HASH_MISMATCH"
      );

      matchedLogs++;

    }

  }

  return {

    users,

    sourceSha256,

    records,

    counts,

    matchedLogs

  };

}


/* ==========================================
   VERIFY WALLET OPENING BALANCES
========================================== */

async function verifyWallets(client, users) {

  const result = await client.query(`

    SELECT

      uid,

      coins::text,

      coin_received::text,

      coin_deposit::text,

      coin_sent::text

    FROM lsp_runtime.wallets

    ORDER BY uid COLLATE "C"

  `);

  ensure(
    result.rowCount === Object.keys(users).length,
    "WALLET_ACCOUNT_COUNT_MISMATCH"
  );

  let checkedFields = 0;

  const fields = [

    ["coins", "coins"],
    ["coinReceived", "coin_received"],
    ["coinDeposit", "coin_deposit"],
    ["coinSent", "coin_sent"]

  ];

  for (const row of result.rows) {

    ensure(
      Object.hasOwn(users, row.uid),
      "SQL_WALLET_SOURCE_MISSING"
    );

    const profile = users[row.uid].profile;

    for (const [legacy, sql] of fields) {

      const amount = profile[legacy] ?? 0;

      ensure(

        validBalance(amount) &&

        String(amount) === row[sql],

        "OPENING_WALLET_BALANCE_MISMATCH"

      );

      checkedFields++;

    }

  }

  return checkedFields;

}


/* ==========================================
   VERIFY BACKUP BEFORE MIGRATION
========================================== */

function verifyBackup(before) {

  backup.prepareDirectory(false);

  const state = JSON.parse(

    fs.readFileSync(

      path.join(
        backup.BACKUP_DIR,
        "scheduler-state.json"
      ),

      "utf8"

    )

  );

  const latest = state.lastBackup;

  ensure(

    state.consecutiveFailures === 0 &&

    latest?.manifestVersion === 9 &&

    latest.tablesVerified === 27 &&

    backup.BACKUP_PATTERN.test(latest.filename) &&

    latest.databaseFingerprint ===
      before.databaseFingerprint,

    "CURRENT_V9_BACKUP_REQUIRED"

  );

  const remote = state.receipts?.[latest.filename];

  ensure(

    remote?.sha256 === latest.sha256 &&

    remote.manifestVersion === 9 &&

    remote.tablesVerified === 27 &&

    remote.encryptedBytes === latest.encryptedBytes &&

    remote.databaseFingerprint ===
      latest.databaseFingerprint,

    "OFFSITE_BACKUP_RECEIPT_MISMATCH"

  );

  const age = Date.now() - Date.parse(
    latest.verifiedAt
  );

  ensure(
    Number.isFinite(age) &&
    age >= 0 &&
    age <= 7200000,
    "CURRENT_V9_BACKUP_TOO_OLD"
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
      backup.sha256(encrypted) === latest.sha256,
      "BACKUP_SHA256_MISMATCH"
    );

    const metadata = backup.verifyEncrypted(
      encrypted,
      key
    );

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
   VERIFY PREVIOUS IMPORT
========================================== */

function verifyImported(row, record) {

  const receipt = row.receipt;

  ensure(

    row.operation_type === IMPORT_TYPE &&

    row.payload_sha256 === record.payloadHash &&

    receipt?.operationId === row.operation_id &&

    receipt.requestId === record.requestId &&

    receipt.actorUid === record.actorUid &&

    receipt.targetUid === record.targetUid &&

    receipt.amount === record.amount &&

    receipt.status === record.status &&

    receipt.originalOperationType ===
      record.originalType &&

    receipt.createdAt === record.createdAt &&

    receipt.coinsAfter === record.coinsAfter &&

    receipt.legacyImported === true &&

    Array.isArray(receipt.entries) &&

    receipt.entries.length === 0,

    "IMPORTED_RECEIPT_CONFLICT"

  );

}


/* ==========================================
   MAIN MIGRATION
========================================== */

async function main() {

  const mode = process.argv[2];

  ensure(
    ["--audit", "--apply"].includes(mode),
    "INVALID_MIGRATION_MODE"
  );

  const apply = mode === "--apply";

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&

    url.pathname === "/livestreampro" &&

    (!url.port || url.port === "5432"),

    "UNSAFE_DATABASE_TARGET"

  );

  await verifyMaintenance();

  pass("EXCLUSIVE_MAINTENANCE");

  const source = readSource();

  pass("LEGACY_RECEIPTS_VALIDATED");

  const client = await db.getPool().connect();

  let commitAttempted = false;

  try {

    await client.query(

      apply

        ? "BEGIN"

        : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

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
      "SET LOCAL synchronous_commit = on"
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

    if (apply) {

      for (const id of [303001, 303007]) {

        const lock = await client.query(`

          SELECT pg_try_advisory_xact_lock(
            $1::bigint
          ) AS locked

        `, [id]);

        ensure(
          lock.rows[0].locked === true,
          "MIGRATION_LOCK_BUSY"
        );

      }

      const tables = backup.manifestTables(9)
        .map(([name]) => name);

      await client.query(

        "LOCK TABLE " +

        tables.join(", ") +

        " IN SHARE ROW EXCLUSIVE MODE"

      );

    }

    const before = await backup.fingerprint(
      client,
      9
    );

    const walletFields = await verifyWallets(
      client,
      source.users
    );

    pass("ALL_WALLET_BALANCES_MATCH");

    const financial = await client.query(`

      SELECT

        (
          SELECT COUNT(*)::integer
          FROM lsp_runtime.ledger
        ) AS ledger,

        (
          SELECT COUNT(*)::integer
          FROM lsp_runtime.holds
        ) AS holds

    `);

    ensure(

      financial.rows[0].ledger === 0 &&

      financial.rows[0].holds === 0,

      "RUNTIME_FINANCIAL_ACTIVITY_ALREADY_EXISTS"

    );


    /* ======================================
       CHECK EXISTING OPERATIONS
    ====================================== */

    const existing = await client.query(`

      SELECT

        operation_id::text,

        actor_scope,

        request_id,

        operation_type,

        payload_sha256,

        receipt

      FROM lsp_runtime.operations

    `);

    const imported = new Set();

    for (const row of existing.rows) {

      const key =
        row.actor_scope + ":" + row.request_id;

      const record = source.records.get(key);

      ensure(
        record,
        "UNEXPECTED_EXISTING_RUNTIME_OPERATION"
      );

      verifyImported(row, record);

      imported.add(key);

    }

    const pending = [

      ...source.records.entries()

    ].filter(([key]) => !imported.has(key));

    let inserted = 0;
    let previousBackup = null;


    /* ======================================
       IMPORT ONLY MISSING RECEIPTS
    ====================================== */

    if (apply && pending.length > 0) {

      previousBackup = verifyBackup(before);

      pass("CURRENT_V9_BACKUP_VERIFIED");

      for (const [, record] of pending) {

        const operationId = crypto.randomUUID();

        const receipt = {

          operationId,

          requestId: record.requestId,

          operationType: IMPORT_TYPE,

          originalOperationType:
            record.originalType,

          actorUid: record.actorUid,

          targetUid: record.targetUid,

          amount: record.amount,

          coinsAfter: record.coinsAfter,

          status: record.status,

          createdAt: record.createdAt,

          legacyImported: true,

          openingBalanceIncluded: true,

          entries: []

        };

        const result = await client.query(`

          INSERT INTO lsp_runtime.operations (

            operation_id,

            actor_scope,

            request_id,

            operation_type,

            payload_sha256,

            receipt

          )

          VALUES ($1,$2,$3,$4,$5,$6::jsonb)

          RETURNING

            operation_id::text,

            operation_type,

            payload_sha256,

            receipt

        `, [

          operationId,

          record.scope,

          record.requestId,

          IMPORT_TYPE,

          record.payloadHash,

          JSON.stringify(receipt)

        ]);

        ensure(
          result.rowCount === 1,
          "RECEIPT_INSERT_FAILED"
        );

        verifyImported(result.rows[0], record);

        inserted++;

      }

    }


    /* ======================================
       VERIFY DATABASE PRESERVATION
    ====================================== */

    const after = await backup.fingerprint(
      client,
      9
    );

    for (let i = 0; i < before.tables.length; i++) {

      const old = before.tables[i];

      const current = after.tables[i];

      if (old.name === "lsp_runtime.operations") {

        assert.equal(
          current.records,
          old.records + inserted
        );

        continue;

      }

      assert.deepEqual(current, old);

    }

    pass("WALLETS_LEDGER_AND_OTHER_TABLES_PRESERVED");

    ensure(

      sha(fs.readFileSync(USERS_FILE)) ===
        source.sourceSha256,

      "LEGACY_SOURCE_CHANGED"

    );

    await verifyMaintenance();

    if (apply) {

      ensure(

        imported.size + inserted ===
          source.records.size,

        "ADMIN_RECEIPT_COUNT_MISMATCH"

      );

      commitAttempted = true;

      const commit = await client.query("COMMIT");

      ensure(
        commit.command === "COMMIT",
        "COMMIT_NOT_CONFIRMED"
      );

    } else {

      await client.query("ROLLBACK");

    }

    console.log(JSON.stringify({

      version: "V21F.4",

      mode,

      accounts: Object.keys(source.users).length,

      walletFieldsChecked: walletFields,

      sourceReceipts: source.records.size,

      topupReceipts: source.counts.topup,

      deductionReceipts: source.counts.deduction,

      matchedAdminLogs: source.matchedLogs,

      alreadyImported: imported.size,

      pendingBeforeImport: pending.length,

      imported: inserted,

      sourceSha256: source.sourceSha256,

      previousBackup,

      databaseFingerprint:
        after.databaseFingerprint,

      walletModified: false,

      ledgerModified: false,

      productionCutover: false,

      status: apply

        ? "PASS_ADMIN_RECEIPT_MIGRATION"

        : "PASS_ADMIN_RECEIPT_AUDIT"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      throw new Error(
        "ADMIN_RECEIPT_COMMIT_OUTCOME_UNKNOWN"
      );

    }

    try {

      await client.query("ROLLBACK");

    } catch {}

    throw error;

  } finally {

    client.release(true);

  }

}

if (require.main === module) {

  main()

    .catch(error => {

      console.error(
        "[ADMIN RECEIPT MIGRATION]",
        error.code || error.message
      );

      process.exitCode = 1;

    })

    .finally(async () => {

      await db.close();

    });

}

module.exports = Object.freeze({

  verifyMaintenance,

  verifyBackup,

  verifyWallets,

  readSource

});