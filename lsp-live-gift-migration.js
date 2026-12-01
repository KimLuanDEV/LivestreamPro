"use strict";

/* ==========================================
   LIVESTREAM PRO
   LIVE GIFT ARCHIVE V21F.7A

   Historical migration only.
   Never replay financial transactions.
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  verifyMaintenance,
  verifyBackup,
  verifyWallets,
  readSource
} = require("./lsp-admin-receipt-migration");

const SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const BEFORE =
  "b7377778957f4df7d96f985c1a7601e5e3d5c1b1843be49b5de6785dc9ad2737";

const TYPE = "legacy.live.gift.archive";
const REQUEST = "live-gift-history-v1";

const sha = value => crypto
  .createHash("sha256")
  .update(value)
  .digest("hex");

function ensure(ok, code) {
  if (!ok) throw new Error(code);
}

function object(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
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

  const source = readSource();

  ensure(
    source.sourceSha256 === SOURCE_SHA &&
    Object.keys(source.users).length === 47,
    "SOURCE_SNAPSHOT_CHANGED"
  );

  const archives = new Map();

  const counts = {
    sfuReceipts: 0,
    linkedReceipts: 0,
    historyRecords: 0,
    dailySupporters: 0
  };

  for (const [uid, user] of Object.entries(source.users)) {

    const p = user.profile;

    const data = {

      lspSfuGiftReceipts:
        p.lspSfuGiftReceipts ?? {},

      linkedGiftReceipts:
        p.linkedGiftReceipts ?? {},

      liveGiftHistory:
        p.liveGiftHistory ?? [],

      sfuDailySupporters:
        p.sfuDailySupporters ?? null

    };

    ensure(
      object(data.lspSfuGiftReceipts) &&
      object(data.linkedGiftReceipts) &&
      Array.isArray(data.liveGiftHistory),
      "INVALID_LIVE_GIFT_ARCHIVE"
    );

    for (const store of [
      data.lspSfuGiftReceipts,
      data.linkedGiftReceipts
    ]) {

      for (const [id, row] of Object.entries(store)) {

        ensure(
          object(row) &&
          row.id === id &&
          row.fromUid === uid &&
          Number.isSafeInteger(row.amount) &&
          row.amount > 0,
          "INVALID_GIFT_RECEIPT"
        );

      }

    }

    ensure(
      data.liveGiftHistory.every(object),
      "INVALID_GIFT_HISTORY"
    );

    const daily = data.sfuDailySupporters;

    if (daily !== null) {

      ensure(
        object(daily) &&
        Number.isSafeInteger(daily.dayTs) &&
        Array.isArray(daily.entries) &&
        daily.entries.every(row =>
          object(row) &&
          typeof row.uid === "string" &&
          Number.isSafeInteger(row.amount) &&
          row.amount >= 0
        ),
        "INVALID_DAILY_SUPPORTERS"
      );

    }

    const sfu = Object.keys(
      data.lspSfuGiftReceipts
    ).length;

    const linked = Object.keys(
      data.linkedGiftReceipts
    ).length;

    counts.sfuReceipts += sfu;
    counts.linkedReceipts += linked;
    counts.historyRecords += data.liveGiftHistory.length;
    counts.dailySupporters += daily?.entries.length ?? 0;

    if (
      !sfu &&
      !linked &&
      !data.liveGiftHistory.length &&
      daily === null
    ) continue;

    archives.set("archive:live-gift:" + uid, {

      uid,

      data,

      hash: sha(JSON.stringify([uid, data]))

    });

  }

  console.log(
    "[CHECK] LIVE_GIFT_SOURCE_VALIDATED PASS"
  );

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
          SELECT ssl FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ), false) AS tls
    `);

    assert.deepEqual(identity.rows[0], {
      db: "livestreampro",
      fsync: "on",
      tls: true
    });

    for (const id of [303001, 303007]) {

      const lock = await client.query(`
        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked
      `, [id]);

      ensure(
        lock.rows[0].locked,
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

    await verifyWallets(client, source.users);

    const financial = await client.query(`
      SELECT
        (SELECT COUNT(*)::integer
         FROM lsp_runtime.ledger) AS ledger,

        (SELECT COUNT(*)::integer
         FROM lsp_runtime.holds) AS holds
    `);

    assert.deepEqual(financial.rows[0], {
      ledger: 0,
      holds: 0
    });

    function makeReceipt(record, operationId) {

      return {

        operationId,

        operationType: TYPE,

        requestId: REQUEST,

        ownerUid: record.uid,

        sourceSha256: SOURCE_SHA,

        legacyImported: true,

        openingBalanceIncluded: true,

        ...record.data,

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
         OR actor_scope LIKE 'archive:live-gift:%'
    `, [TYPE]);

    const imported = new Set();

    for (const row of existing.rows) {

      const record = archives.get(row.actor_scope);

      ensure(
        record &&
        row.operation_type === TYPE &&
        row.request_id === REQUEST &&
        row.payload_sha256 === record.hash,
        "LIVE_GIFT_ARCHIVE_CONFLICT"
      );

      assert.deepEqual(
        row.receipt,
        makeReceipt(record, row.operation_id)
      );

      imported.add(row.actor_scope);

    }

    ensure(
      imported.size === 0 ||
      imported.size === archives.size,
      "PARTIAL_GIFT_ARCHIVE_REQUIRES_REVIEW"
    );

    let inserted = 0;
    let previousBackup = null;

    if (!imported.size && archives.size) {

      ensure(
        before.databaseFingerprint === BEFORE,
        "UNEXPECTED_DATABASE_FINGERPRINT"
      );

      previousBackup = await verifyBackup(before);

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
          result.rowCount === 1,
          "GIFT_ARCHIVE_INSERT_FAILED"
        );

        assert.deepEqual(
          result.rows[0].receipt,
          receipt
        );

        inserted++;

      }

    }

    const after = await backup.fingerprint(client, 9);

    assert.equal(
      before.tables.length,
      after.tables.length
    );

    for (let i = 0; i < before.tables.length; i++) {

      const old = before.tables[i];
      const current = after.tables[i];

      if (old.name === "lsp_runtime.operations") {

        assert.equal(current.name, old.name);

        assert.equal(
          current.records,
          old.records + inserted
        );

      } else {

        assert.deepEqual(current, old);

      }

    }

    ensure(
      sha(fs.readFileSync(
        "/opt/render/project/data/users.json"
      )) === SOURCE_SHA,
      "LEGACY_SOURCE_CHANGED"
    );

    await verifyMaintenance();

    console.log(
      "[CHECK] WALLET_LEDGER_AND_STAGING_PRESERVED PASS"
    );

    commitAttempted = true;

    const commit = await client.query("COMMIT");

    ensure(
      commit.command === "COMMIT",
      "COMMIT_NOT_CONFIRMED"
    );

    console.log(JSON.stringify({

      version: "V21F.7A",

      accounts: 47,

      archiveAccounts: archives.size,

      ...counts,

      insertedArchives: inserted,

      alreadyImported: imported.size,

      previousBackup,

      databaseFingerprint:
        after.databaseFingerprint,

      walletModified: false,

      ledgerModified: false,

      productionCutover: false,

      status: "PASS_LIVE_GIFT_ARCHIVE_MIGRATION"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {
      throw new Error("GIFT_ARCHIVE_COMMIT_OUTCOME_UNKNOWN");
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
      "[LIVE GIFT ARCHIVE]",
      error.code || error.message
    );
    process.exitCode = 1;
  })
  .finally(() => db.close());