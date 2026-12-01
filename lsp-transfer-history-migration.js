"use strict";

/* ==========================================
   LIVESTREAM PRO
   TRANSFER HISTORY MIGRATION V21F.6A.2

   Historical archive only.
   No financial transaction replay.
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");
const { isDeepStrictEqual: equal } = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  verifyMaintenance,
  verifyBackup,
  verifyWallets,
  readSource
} = require("./lsp-admin-receipt-migration");

const USERS_FILE =
  "/opt/render/project/data/users.json";

const SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const BEFORE_FINGERPRINT =
  "db9d702f1baa7180a3649be51ae56bae456431c9b91e99dc334e1b35a5a5da72";

const TYPE = "legacy.transfer.archive";
const REQUEST = "transfer-history-v1";

function ensure(ok, code) {
  if (!ok) throw new Error(code);
}

function sha(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

async function main() {

  ensure(
    process.argv[2] === "--apply",
    "INVALID_MIGRATION_MODE"
  );

  const url = new URL(process.env.LSP_DATABASE_URL);

  ensure(
    url.hostname === "dpg-dc60omt6e07s73cdusbg-a" &&
    url.pathname === "/livestreampro" &&
    (!url.port || url.port === "5432"),
    "UNSAFE_DATABASE_TARGET"
  );

  await verifyMaintenance();

  pass("EXCLUSIVE_MAINTENANCE");

  const source = readSource();

  ensure(
    source.sourceSha256 === SOURCE_SHA &&
    Object.keys(source.users).length === 47,
    "SOURCE_SNAPSHOT_CHANGED"
  );

  const archives = new Map();

  let historyCount = 0;
  let requestCount = 0;

  for (const [uid, user] of Object.entries(source.users)) {

    const history = user.transferHistory ?? [];
    const requests = user.transferRequests ?? [];

    ensure(
      Array.isArray(history) &&
      Array.isArray(requests),
      "INVALID_TRANSFER_HISTORY"
    );

    for (const row of history) {

      ensure(
        row &&
        typeof row === "object" &&
        ["send", "receive"].includes(row.type) &&
        Number.isSafeInteger(row.amount) &&
        row.amount > 0 &&
        (row.status == null || row.status === "approved"),
        "INVALID_HISTORICAL_TRANSFER"
      );

    }

    for (const row of requests) {

      ensure(
        row &&
        typeof row.id === "string" &&
        row.id.length > 0 &&
        row.fromUid === uid &&
        Number.isSafeInteger(row.amount) &&
        row.amount > 0 &&
        ["approved", "rejected"].includes(row.status),
        "INVALID_OR_PENDING_TRANSFER"
      );

    }

    ensure(
      new Set(requests.map(row => row.id)).size === requests.length,
      "DUPLICATE_TRANSFER_REQUEST"
    );

    historyCount += history.length;
    requestCount += requests.length;

    if (!history.length && !requests.length) continue;

    const scope = "archive:transfer:" + uid;

    archives.set(scope, {

      uid,

      transferHistory: history,

      transferRequests: requests,

      hash: sha(JSON.stringify([
        uid,
        history,
        requests
      ]))

    });

  }

  ensure(
    archives.size === 4 &&
    historyCount === 12 &&
    requestCount === 6,
    "UNEXPECTED_TRANSFER_ARCHIVE_INVENTORY"
  );

  pass("LEGACY_TRANSFER_SOURCE_VALIDATED");

  const client = await db.getPool().connect();

  let commitAttempted = false;

  try {

    await client.query("BEGIN");
    await client.query("SET LOCAL TIME ZONE 'UTC'");
    await client.query("SET LOCAL synchronous_commit = on");
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '60s'");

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

    ensure(
      identity.rows[0]?.db === "livestreampro" &&
      identity.rows[0]?.fsync === "on" &&
      identity.rows[0]?.tls === true,
      "UNSAFE_DATABASE_CONNECTION"
    );

    for (const id of [303001, 303007]) {

      const result = await client.query(`
        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked
      `, [id]);

      ensure(
        result.rows[0]?.locked === true,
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

    const before = await backup.fingerprint(client, 9);

    const walletFields = await verifyWallets(
      client,
      source.users
    );

    pass("ALL_WALLET_BALANCES_MATCH");

    const financial = await client.query(`
      SELECT
        (SELECT COUNT(*)::integer
         FROM lsp_runtime.ledger) AS ledger,

        (SELECT COUNT(*)::integer
         FROM lsp_runtime.holds) AS holds
    `);

    ensure(
      financial.rows[0].ledger === 0 &&
      financial.rows[0].holds === 0,
      "RUNTIME_FINANCIAL_ACTIVITY_EXISTS"
    );

    /* ======================================
       VERIFY STAGING REMAINS UNCHANGED
    ====================================== */

    const staging = await client.query(`
      SELECT
        uid,
        extra_data->'transferHistory' AS history,
        extra_data->'transferRequests' AS requests
      FROM lsp_migration.accounts
    `);

    ensure(
      staging.rowCount === 47,
      "STAGING_ACCOUNT_COUNT_CHANGED"
    );

    for (const row of staging.rows) {

      ensure(
        Object.hasOwn(source.users, row.uid) &&
        equal(row.history ?? [], []) &&
        equal(row.requests ?? [], []),
        "STAGING_TRANSFER_DATA_CHANGED"
      );

    }

    /* ======================================
       CHECK EXISTING ARCHIVE RECEIPTS
    ====================================== */

    function makeReceipt(record, operationId) {

      return {

        operationId,

        operationType: TYPE,

        requestId: REQUEST,

        ownerUid: record.uid,

        sourceSha256: SOURCE_SHA,

        openingBalanceIncluded: true,

        legacyImported: true,

        transferHistory: record.transferHistory,

        transferRequests: record.transferRequests,

        entries: []

      };

    }

    const existing = await client.query(`
      SELECT
        operation_id::text,
        actor_scope,
        request_id,
        operation_type,
        payload_sha256,
        receipt
      FROM lsp_runtime.operations
      WHERE operation_type = $1
         OR actor_scope LIKE 'archive:transfer:%'
    `, [TYPE]);

    const imported = new Set();

    for (const row of existing.rows) {

      const record = archives.get(row.actor_scope);

      ensure(
        record &&
        row.request_id === REQUEST &&
        row.operation_type === TYPE &&
        row.payload_sha256 === record.hash &&
        equal(
          row.receipt,
          makeReceipt(record, row.operation_id)
        ),
        "TRANSFER_ARCHIVE_CONFLICT"
      );

      imported.add(row.actor_scope);

    }

    ensure(
      imported.size === 0 ||
      imported.size === archives.size,
      "PARTIAL_ARCHIVE_REQUIRES_REVIEW"
    );

    let inserted = 0;
    let previousBackup = null;

    /* ======================================
       IMPORT ARCHIVE ONLY
    ====================================== */

    if (imported.size === 0) {

      ensure(
        before.databaseFingerprint === BEFORE_FINGERPRINT,
        "UNEXPECTED_DATABASE_FINGERPRINT"
      );

      previousBackup = verifyBackup(before);

      pass("CURRENT_V9_BACKUP_VERIFIED");

      for (const [scope, record] of archives) {

        const operationId = crypto.randomUUID();

        const receipt = makeReceipt(
          record,
          operationId
        );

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
          RETURNING receipt
        `, [
          operationId,
          scope,
          REQUEST,
          TYPE,
          record.hash,
          JSON.stringify(receipt)
        ]);

        ensure(
          result.rowCount === 1 &&
          equal(result.rows[0].receipt, receipt),
          "TRANSFER_ARCHIVE_INSERT_FAILED"
        );

        inserted++;

      }

    }

    /* ======================================
       VERIFY ARCHIVE COVERAGE
    ====================================== */

    const verified = await client.query(`
      SELECT

        COUNT(*)::integer AS archives,

        COALESCE(SUM(
          jsonb_array_length(
            receipt->'transferHistory'
          )
        ), 0)::integer AS history,

        COALESCE(SUM(
          jsonb_array_length(
            receipt->'transferRequests'
          )
        ), 0)::integer AS requests

      FROM lsp_runtime.operations

      WHERE operation_type = $1
    `, [TYPE]);

    ensure(
      equal(verified.rows[0], {
        archives: 4,
        history: 12,
        requests: 6
      }),
      "TRANSFER_ARCHIVE_COUNT_MISMATCH"
    );

    pass("ALL_TRANSFER_RECORDS_PRESERVED");

    /* ======================================
       VERIFY ALL OTHER TABLES UNCHANGED
    ====================================== */

    const after = await backup.fingerprint(client, 9);

    ensure(
      before.tables.length === after.tables.length,
      "TABLE_INVENTORY_CHANGED"
    );

    for (let i = 0; i < before.tables.length; i++) {

      const old = before.tables[i];
      const current = after.tables[i];

      if (old.name === "lsp_runtime.operations") {

        ensure(
          current.name === old.name &&
          current.records === old.records + inserted,
          "OPERATION_COUNT_MISMATCH"
        );

      } else {

        ensure(
          equal(current, old),
          "UNEXPECTED_TABLE_CHANGE:" + old.name
        );

      }

    }

    ensure(
      sha(fs.readFileSync(USERS_FILE)) === SOURCE_SHA,
      "LEGACY_SOURCE_CHANGED"
    );

    await verifyMaintenance();

    pass("WALLETS_LEDGER_AND_STAGING_PRESERVED");

    commitAttempted = true;

    const commit = await client.query("COMMIT");

    ensure(
      commit.command === "COMMIT",
      "COMMIT_NOT_CONFIRMED"
    );

    console.log(JSON.stringify({

      version: "V21F.6A.2",

      accounts: 47,

      walletFieldsChecked: walletFields,

      archiveAccounts: 4,

      historyRecords: 12,

      requestRecords: 6,

      totalRecords: 18,

      insertedArchives: inserted,

      alreadyImported: imported.size,

      pending: 0,

      previousBackup,

      databaseFingerprint: after.databaseFingerprint,

      stagingModified: false,

      walletModified: false,

      ledgerModified: false,

      productionCutover: false,

      status: "PASS_TRANSFER_ARCHIVE_MIGRATION"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {
      throw new Error(
        "TRANSFER_ARCHIVE_COMMIT_OUTCOME_UNKNOWN"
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

main()
  .catch(error => {
    console.error(
      "[TRANSFER ARCHIVE]",
      error.code || error.message
    );
    process.exitCode = 1;
  })
  .finally(() => db.close());