"use strict";

/* ==========================================
   LIVESTREAM PRO MARKET ARCHIVE
   V21F.8A

   Immutable historical snapshot.
   No wallet mutation.
   No escrow replay.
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

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MARKET_FILE =
  "/opt/render/project/data/market_booths.json";

const SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const BEFORE =
  "433271d1480603f2ef0bc64c22d7152cd7297f3c0b9ec039865d7b9182053b7e";

const TYPE = "legacy.market.archive";

const SCOPE = "archive:market";

const REQUEST = "market-snapshot-v1";

function sha(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}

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

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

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

  /* ======================================
     READ MARKET SNAPSHOT
  ====================================== */

  const raw = fs.readFileSync(MARKET_FILE);

  const marketSha256 = sha(raw);

  const market = JSON.parse(raw);

  ensure(
    object(market),
    "INVALID_MARKET_SNAPSHOT"
  );

  const usedTrials = [];

  for (const [uid, user] of Object.entries(source.users)) {

    const used = user.profile?.hasUsedTrial;

    ensure(

      used === undefined ||

      typeof used === "boolean",

      "INVALID_TRIAL_STATE"

    );

    if (used === true) {
      usedTrials.push(uid);
    }

  }

  usedTrials.sort();

  /* ======================================
     MARKET INVENTORY
  ====================================== */

  const counts = {

    boothSlots: Object.keys(market).length,

    occupiedBooths: 0,

    products: 0,

    orders: 0,

    unresolvedOrders: 0,

    expiredBooths: 0,

    terminalOrdersWithEscrow: 0,

    invalidOrderEscrows: 0,

    missingOrderAccounts: 0,

    duplicateOrderIds: 0,

    usedTrials: usedTrials.length

  };

  let activeEscrow = 0n;

  const statuses = Object.create(null);
  const orderIds = new Set();

  const now = Date.now();

  for (const [id, booth] of Object.entries(market)) {

    if (booth === null) continue;

    ensure(

      object(booth) &&

      String(booth.boothId) === id &&

      typeof booth.ownerUid === "string" &&

      Array.isArray(booth.products ?? []) &&

      Array.isArray(booth.orders ?? []),

      "INVALID_BOOTH_STRUCTURE"

    );

    counts.occupiedBooths++;

    if (booth.expireAt <= now) {
      counts.expiredBooths++;
    }

    counts.products +=
      (booth.products ?? []).length;

    for (const order of booth.orders ?? []) {

      ensure(

        object(order) &&

        typeof order.id === "string" &&

        order.id.length > 0 &&

        typeof order.status === "string",

        "INVALID_ORDER_STRUCTURE"

      );

      counts.orders++;

      if (orderIds.has(order.id)) {
        counts.duplicateOrderIds++;
      }

      orderIds.add(order.id);

      statuses[order.status] =
        (statuses[order.status] || 0) + 1;

      const terminal = [
        "done",
        "cancelled",
        "refunded"
      ].includes(order.status);

      if (

        !Object.hasOwn(
          source.users,
          order.buyerUid
        ) ||

        !Object.hasOwn(
          source.users,
          booth.ownerUid
        )

      ) {
        counts.missingOrderAccounts++;
      }

      if (!terminal) {
        counts.unresolvedOrders++;
      }

      const escrow = order.escrow;

      if (
        !Number.isSafeInteger(escrow) ||
        escrow < 0
      ) {

        counts.invalidOrderEscrows++;

        continue;

      }

      if (terminal) {

        if (escrow > 0) {
          counts.terminalOrdersWithEscrow++;
        }

      } else {

        activeEscrow += BigInt(escrow);

        if (
          !Number.isSafeInteger(order.totalPrice) ||
          escrow !== order.totalPrice
        ) {
          counts.invalidOrderEscrows++;
        }

      }

    }

  }

  console.log(
    "[CHECK] MARKET_SOURCE_SNAPSHOT_VALIDATED PASS"
  );

  const data = {

    usersSha256: SOURCE_SHA,

    marketSha256,

    market,

    usedTrials

  };

  const payloadHash =
    sha(JSON.stringify(data));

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

    const tables = backup.manifestTables(9)
      .map(([name]) => name);

    await client.query(

      "LOCK TABLE " +

      tables.join(", ") +

      " IN SHARE ROW EXCLUSIVE MODE"

    );

    const before =
      await backup.fingerprint(client, 9);

    await verifyWallets(
      client,
      source.users
    );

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

    function receipt(operationId) {

      return {

        operationId,

        operationType: TYPE,

        requestId: REQUEST,

        legacyImported: true,

        openingBalanceIncluded: true,

        ...data,

        entries: []

      };

    }

    const previous = await client.query(`

      SELECT

        operation_id::text,

        actor_scope,

        request_id,

        operation_type,

        payload_sha256,

        receipt

      FROM lsp_runtime.operations

      WHERE actor_scope = $1
         OR operation_type = $2

    `, [SCOPE, TYPE]);

    ensure(

      previous.rowCount <= 1,

      "DUPLICATE_MARKET_ARCHIVE"

    );

    let inserted = 0;
    let previousBackup = null;

    if (previous.rowCount === 1) {

      const row = previous.rows[0];

      ensure(

        row.actor_scope === SCOPE &&

        row.request_id === REQUEST &&

        row.operation_type === TYPE &&

        row.payload_sha256 === payloadHash,

        "MARKET_ARCHIVE_CONFLICT"

      );

      assert.deepEqual(

        row.receipt,

        receipt(row.operation_id)

      );

    } else {

      ensure(

        before.databaseFingerprint === BEFORE,

        "UNEXPECTED_DATABASE_FINGERPRINT"

      );

      previousBackup =
        await verifyBackup(before);

      const operationId =
        crypto.randomUUID();

      const expected =
        receipt(operationId);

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

        SCOPE,

        REQUEST,

        TYPE,

        payloadHash,

        JSON.stringify(expected)

      ]);

      ensure(

        result.rowCount === 1,

        "MARKET_ARCHIVE_INSERT_FAILED"

      );

      assert.deepEqual(
        result.rows[0].receipt,
        expected
      );

      inserted = 1;

    }

    /* VERIFY ALL PROTECTED TABLES */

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

      sha(fs.readFileSync(MARKET_FILE)) ===
        marketSha256 &&

      sha(fs.readFileSync(USERS_FILE)) ===
        SOURCE_SHA,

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

      version: "V21F.8A",

      accounts: 47,

      ...counts,

      orderStatuses: statuses,

      activeEscrow: activeEscrow.toString(),

      marketSha256,

      insertedArchives: inserted,

      previousBackup,

      databaseFingerprint:
        after.databaseFingerprint,

      walletModified: false,

      ledgerModified: false,

      stagingModified: false,

      productionCutover: false,

      marketRuntimeReady: false,

      status: "PASS_MARKET_ARCHIVE_MIGRATION"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      throw new Error(
        "MARKET_ARCHIVE_COMMIT_OUTCOME_UNKNOWN"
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
      "[MARKET ARCHIVE]",
      error.code || error.message
    );

    process.exitCode = 1;

  })

  .finally(() => db.close());