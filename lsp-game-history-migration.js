"use strict";

/* ==========================================
   GAME HISTORY ARCHIVE V21F.10A
   NO WALLET MUTATION
   NO REWARD REPLAY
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

const VERSION = "V21F.10A";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const BEFORE =
  "92c40c60fc5b46f952da88a0d529d9a3db120521cd8ccb6549394e5bd2d6579d";

const TYPE = "legacy.game.history.archive";
const REQUEST = "game-history-v1";

function ensure(ok, code) {
  if (!ok) throw new Error(code);
}

function sha(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function history(value) {

  const list = value ?? [];

  ensure(
    Array.isArray(list),
    "INVALID_GAME_HISTORY"
  );

  for (const row of list) {

    ensure(
      row &&
      typeof row === "object" &&
      !Array.isArray(row) &&
      Number.isSafeInteger(row.ts) &&
      row.ts > 0,
      "INVALID_GAME_HISTORY_RECORD"
    );

  }

  return list;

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

  const records = new Map();

  const counts = {
    accounts: 47,
    dtpAccounts: 0,
    dtpRecords: 0,
    timeRaceAccounts: 0,
    timeRaceRecords: 0,
    pendingDoubleOffers: 0
  };

  let pendingDoubleProfit = 0n;

  for (const [uid, user] of
    Object.entries(source.users)) {

    const dtpHistory = history(user.dtpHistory);

    const timeRaceHistory =
      history(user.timeRaceHistory);

    if (dtpHistory.length) counts.dtpAccounts++;

    if (timeRaceHistory.length) {
      counts.timeRaceAccounts++;
    }

    counts.dtpRecords += dtpHistory.length;
    counts.timeRaceRecords += timeRaceHistory.length;

    const offer = user.wheel8DoubleOffer;

    if (offer?.status === "pending") {

      ensure(
        Number.isSafeInteger(offer.profit) &&
        offer.profit > 0,
        "INVALID_PENDING_DOUBLE_REWARD"
      );

      counts.pendingDoubleOffers++;

      pendingDoubleProfit += BigInt(offer.profit);

    }

    const data = {
      ownerUid: uid,
      dtpHistory,
      timeRaceHistory
    };

    records.set("archive:game-history:" + uid, {

      data,

      hash: sha(JSON.stringify(data))

    });

  }

  console.log("[CHECK] GAME_HISTORY_SOURCE PASS");

  const client = await db.getPool().connect();

  let commitAttempted = false;

  try {

    await client.query("BEGIN");

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL synchronous_commit = on"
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

    const tables = backup
      .manifestTables(9)
      .map(([name]) => name);

    await client.query(

      "LOCK TABLE " +
      tables.join(", ") +
      " IN SHARE ROW EXCLUSIVE MODE"

    );

    const before =
      await backup.fingerprint(client, 9);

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

         OR actor_scope LIKE 'archive:game-history:%'

    `, [TYPE]);

    const imported = new Set();

    for (const row of existing.rows) {

      const record = records.get(row.actor_scope);

      ensure(

        record &&
        !imported.has(row.actor_scope) &&
        row.request_id === REQUEST &&
        row.operation_type === TYPE &&
        row.payload_sha256 === record.hash,

        "GAME_HISTORY_ARCHIVE_CONFLICT"

      );

      assert.deepEqual(

        row.receipt,

        makeReceipt(record, row.operation_id)

      );

      imported.add(row.actor_scope);

    }

    ensure(

      imported.size === 0 ||
      imported.size === records.size,

      "PARTIAL_GAME_HISTORY_ARCHIVE"

    );

    let inserted = 0;
    let previousBackup = null;

    if (!imported.size) {

      ensure(

        before.databaseFingerprint === BEFORE,

        "UNEXPECTED_DATABASE_FINGERPRINT"

      );

      previousBackup = await verifyBackup(before);

      for (const [scope, record] of records) {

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
          "GAME_HISTORY_INSERT_FAILED"
        );

        assert.deepEqual(
          result.rows[0].receipt,
          receipt
        );

        inserted++;

      }

    }

    const after =
      await backup.fingerprint(client, 9);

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
      sha(fs.readFileSync(USERS_FILE)) === SOURCE_SHA,
      "SOURCE_CHANGED_DURING_MIGRATION"
    );

    await verifyMaintenance();

    commitAttempted = true;

    const commit = await client.query("COMMIT");

    ensure(
      commit.command === "COMMIT",
      "COMMIT_NOT_CONFIRMED"
    );

    console.log(JSON.stringify({

      version: VERSION,

      ...counts,

      pendingDoubleProfit:
        pendingDoubleProfit.toString(),

      insertedArchives: inserted,

      alreadyImported: imported.size,

      previousBackup,

      databaseFingerprint:
        after.databaseFingerprint,

      walletModified: false,
      ledgerModified: false,
      stagingModified: false,

      productionCutover: false,

      gameRuntimeReady: false,

      status: "PASS_GAME_HISTORY_MIGRATION"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {
      throw new Error(
        "GAME_HISTORY_COMMIT_OUTCOME_UNKNOWN"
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
      "[GAME HISTORY MIGRATION]",
      error.code || error.message
    );

    process.exitCode = 1;

  })
  .finally(() => db.close());