"use strict";

/* ==========================================
   LIVESTREAM PRO WHEEL8 RECONCILIATION

   V3.0I.4C.3G.4D.10B.21B.2

   PRODUCTION DATABASE - READ ONLY
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const database = require("./lsp-database");

const adapter = require(
  "./lsp-wheel8-read-adapter"
);

const authority = require(
  "./lsp-wallet-authority"
);

const VERSION = adapter.VERSION;

const DATA_DIR =
  "/opt/render/project/data";

const EXPECTED_HASHES = Object.freeze({

  "users.json":
    "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4",

  "wheel8_user_history.json":
    "9835cd93fff3f22cb1686ab1fe00153c1f71bdc9c9fb286e97300cb788cddcf9",

  "wheel8_history.json":
    "311c2b1ef2b8b5b895d66483d0378196379d022fec9175a7c225cf7c1c161561",

  "wheel8_round_count.json":
    "61f69137854b43aa5df9a260cb3b08cba355b94ba9cad9c455881ccd7ee45085"

});

const ASSETS = Object.freeze([

  ["coins", "coins", "opening_coins"],

  [
    "coinReceived",
    "coin_received",
    "opening_received"
  ],

  [
    "coinSent",
    "coin_sent",
    "opening_sent"
  ],

  [
    "coinDeposit",
    "coin_deposit",
    "opening_deposit"
  ]

]);

const pass = name =>

  console.log("[CHECK]", name, "PASS");

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}

function hash(raw) {

  return crypto.createHash("sha256")
    .update(raw)
    .digest("hex");

}


/* ==========================================
   EXCLUSIVE MAINTENANCE GUARD
========================================== */

async function verifyMaintenance() {

  const status = authority.status();

  ensure(

    status.authority === "JSON" &&

    status.jsonAuthoritative === true &&

    status.sqlAuthoritative === false &&

    status.runtimeWriterEnabled === false,

    "UNSAFE_WALLET_AUTHORITY"

  );

  const port =
    Number(process.env.PORT || 10000);

  const response = await fetch(

    "http://127.0.0.1:" +

    port +

    "/__lsp_wallet_migration_guard",

    {
      signal: AbortSignal.timeout(5000)
    }

  );

  ensure(
    response.ok,
    "MAINTENANCE_GUARD_UNAVAILABLE"
  );

  const guard = await response.json();

  ensure(

    guard.mode ===
      "WALLET_MIGRATION_EXCLUSIVE" &&

    Number.isSafeInteger(guard.pid) &&

    guard.pid > 0,

    "EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

  const url = new URL(
    process.env.LSP_DATABASE_URL || ""
  );

  ensure(

    url.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&

    url.pathname === "/livestreampro",

    "UNEXPECTED_PRODUCTION_DATABASE"

  );

  pass("EXCLUSIVE_MAINTENANCE_GUARD");

}


/* ==========================================
   READ PINNED LOCAL BASELINE
========================================== */

function readSources() {

  const files = new Map();

  for (const [name, expected] of
    Object.entries(EXPECTED_HASHES)) {

    const raw = fs.readFileSync(
      path.join(DATA_DIR, name)
    );

    const checksum = hash(raw);

    ensure(

      checksum === expected,

      "SOURCE_BASELINE_CHANGED:" + name

    );

    files.set(name, {

      sha256: checksum,

      bytes: raw.length,

      data: JSON.parse(
        raw.toString("utf8")
      )

    });

  }

  return files;

}


/* ==========================================
   VERIFY ALL FOUR WALLET ASSETS
========================================== */

function reconcileWallets(users, wallets) {

  const sqlMap = new Map(
    wallets.map(row => [row.uid, row])
  );

  const totals = {

    coins: 0n,

    coinReceived: 0n,

    coinSent: 0n,

    coinDeposit: 0n

  };

  ensure(
    Object.keys(users).length === wallets.length,
    "WALLET_ACCOUNT_COUNT_MISMATCH"
  );

  ensure(
    sqlMap.size === wallets.length,
    "DUPLICATE_SQL_WALLET"
  );

  let mismatches = 0;

  let comparedFields = 0;

  for (const [uid, user] of
    Object.entries(users)) {

    const row = sqlMap.get(uid);

    if (!row || !user?.profile) {

      mismatches++;

      continue;

    }

    if (row.revision !== "0") {

      mismatches++;

    }

    for (const [
      jsonField,
      sqlField,
      openingField
    ] of ASSETS) {

      const value =
        user.profile[jsonField] ?? 0;

      ensure(

        Number.isSafeInteger(value) &&

        value >= 0,

        "INVALID_SOURCE_WALLET_VALUE"

      );

      const expected = String(value);

      comparedFields++;

      totals[jsonField] += BigInt(value);

      if (

        row[sqlField] !== expected ||

        row[openingField] !== expected

      ) {

        mismatches++;

      }

    }

  }

  ensure(
    mismatches === 0,
    "RUNTIME_WALLET_MISMATCH"
  );

  return {

    accounts: wallets.length,

    comparedFields,

    mismatches,

    totals: Object.fromEntries(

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
   VERIFY LEGACY DOUBLE REWARDS
========================================== */

function reconcileDoubleOffers(users) {

  let completed = 0;
  let pending = 0;
  let invalid = 0;

  for (const user of Object.values(users)) {

    const offer = user.wheel8DoubleOffer;

    if (offer == null) continue;

    if (offer.status === "completed") {

      completed++;

    } else if (offer.status === "pending") {

      pending++;

    } else {

      invalid++;

    }

  }

  ensure(
    pending === 0,
    "UNRESOLVED_DOUBLE_REWARD"
  );

  ensure(
    invalid === 0,
    "INVALID_DOUBLE_REWARD"
  );

  return {

    completed,

    pending,

    invalid

  };

}


/* ==========================================
   MAIN RECONCILIATION
========================================== */

async function main() {

  await verifyMaintenance();

  const local = readSources();

  pass("SOURCE_BASELINE_VERIFIED");

  const users = local.get("users.json").data;

  const pool = database.getPool();

  const client = await pool.connect();

  let report;
  let discard = false;

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_setting(
          'transaction_read_only'
        ) AS read_only,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS encrypted

    `);

    ensure(

      identity.rows[0].db ===
        "livestreampro" &&

      identity.rows[0].read_only === "on" &&

      identity.rows[0].encrypted === true,

      "UNSAFE_DATABASE_CONNECTION"

    );

    pass("READ_ONLY_SQL_TRANSACTION");


    /* ======================================
       WALLET RECONCILIATION
    ====================================== */

    const reader =
      adapter.createWheel8ReadAdapter(client);

    const wallets =
      await reader.readWallets();

    const walletReport =
      reconcileWallets(users, wallets);

    ensure(
      walletReport.accounts === 47,
      "UNEXPECTED_ACCOUNT_BASELINE"
    );

    pass("ALL_WALLET_ASSETS_RECONCILED");


    /* ======================================
       VERIFY RUNTIME OPENING STATE
    ====================================== */

    const inventory = await client.query(`

      SELECT

        (
          SELECT COUNT(*)::text
          FROM lsp_runtime.operations
        ) AS operations,

        (
          SELECT COUNT(*)::text
          FROM lsp_runtime.ledger
        ) AS ledger,

        (
          SELECT COUNT(*)::text
          FROM lsp_runtime.holds
        ) AS holds

    `);

    const runtimeState = inventory.rows[0];

    ensure(

      runtimeState.operations === "0" &&

      runtimeState.ledger === "0" &&

      runtimeState.holds === "0",

      "RUNTIME_OPENING_STATE_CHANGED"

    );

    pass("RUNTIME_OPENING_STATE_VERIFIED");


    /* ======================================
       ARCHIVE BYTE RECONCILIATION
    ====================================== */

    const archive = await reader.readArchive();

    const fileReport = [];

    for (const name of adapter.HISTORY_FILES) {

      const disk = local.get(name);

      const sql = archive.get(name);

      ensure(

        sql.bytes === disk.bytes &&

        sql.sha256 === disk.sha256,

        "ARCHIVE_SOURCE_MISMATCH:" + name

      );

      assert.deepEqual(
        sql.data,
        disk.data
      );

      fileReport.push({

        name,

        bytes: sql.bytes,

        sha256: sql.sha256,

        matched: true

      });

    }

    pass("ALL_WHEEL8_ARCHIVE_FILES_MATCHED");


    /* ======================================
       VERIFY SQL USER HISTORY READER
    ====================================== */

    const legacyHistory = local.get(
      "wheel8_user_history.json"
    ).data;

    let historyUsers = 0;
    let historyRecords = 0;

    for (const [uid, expected] of
      Object.entries(legacyHistory)) {

      const actual =
        await reader.readUserHistory(uid);

      assert.deepEqual(actual, expected);

      historyUsers++;

      historyRecords += actual.length;

    }

    pass("SQL_USER_HISTORY_READER_VERIFIED");


    /* ======================================
       VERIFY ROUND HISTORY AND COUNTER
    ====================================== */

    const roundHistory =
      await reader.readRoundHistory();

    assert.deepEqual(

      roundHistory,

      local.get("wheel8_history.json").data

    );

    const roundCounter =
      await reader.readRoundCounter();

    assert.deepEqual(

      roundCounter,

      local.get(
        "wheel8_round_count.json"
      ).data

    );

    pass("SQL_ROUND_HISTORY_READER_VERIFIED");


    /* ======================================
       DOUBLE REWARD BASELINE
    ====================================== */

    const doubleOffers =
      reconcileDoubleOffers(users);

    pass("NO_UNRESOLVED_DOUBLE_REWARD");


    /* ======================================
       SOURCE STABILITY RECHECK
    ====================================== */

    readSources();

    pass("SOURCE_FILES_UNCHANGED");

    await client.query("COMMIT");

    report = {

      version: VERSION,

      snapshotId: adapter.SNAPSHOT_ID,

      wallet: walletReport,

      runtimeState,

      doubleOffers,

      historyUsers,

      historyRecords,

      roundHistoryRecords:
        roundHistory.length,

      roundCounter,

      archiveFilesMatched:
        fileReport.length,

      archiveFiles: fileReport,

      sourcesUnchanged: true,

      databaseModified: false,

      activeRamRoundVerified: false,

      liveSqlRuntimeIntegrated: false,

      cutoverReady: false,

      status:
        "PASS_WHEEL8_SQL_RECONCILIATION_V1"

    };

  } catch (error) {

    try {

      await client.query("ROLLBACK");

    } catch {

      discard = true;

    }

    throw error;

  } finally {

    client.release(discard);

  }

  console.log(
    JSON.stringify(report, null, 2)
  );

}

main()

  .catch(error => {

    process.exitCode = 1;

    console.error(

      "[WHEEL8 RECONCILIATION] FAILED",

      error.code || error.name

    );

  })

  .finally(async () => {

    await database.close();

  });