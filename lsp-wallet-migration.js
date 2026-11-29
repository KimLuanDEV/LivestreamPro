/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0D.1

   WALLET & LEDGER FOUNDATION

   STAGING ONLY
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");

const VERSION = "V3.0D.1";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MAX_BALANCE = 9007199254740991n;


/* ==========================================
   VALIDATION
========================================== */

function ensure(condition, code) {

  if (!condition) {

    throw new Error(code);

  }

}


function hash(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}


/* ==========================================
   CREATE WALLET SCHEMA
========================================== */

async function createSchema(client) {

  await client.query(`

    CREATE SCHEMA IF NOT EXISTS
      lsp_wallet_stage;

    REVOKE ALL ON SCHEMA
      lsp_wallet_stage FROM PUBLIC;

    CREATE TABLE IF NOT EXISTS
      lsp_wallet_stage.wallets
    (

      uid TEXT PRIMARY KEY

        REFERENCES lsp_migration.accounts(uid)
        ON DELETE RESTRICT,

      coins BIGINT NOT NULL

        CHECK (
          coins BETWEEN 0 AND 9007199254740991
        ),

      coin_deposit BIGINT NOT NULL

        CHECK (
          coin_deposit BETWEEN 0 AND 9007199254740991
        ),

      coin_sent BIGINT NOT NULL

        CHECK (
          coin_sent BETWEEN 0 AND 9007199254740991
        ),

      coin_received BIGINT NOT NULL

        CHECK (
          coin_received BETWEEN 0 AND 9007199254740991
        ),

      updated_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW()

    );


    CREATE TABLE IF NOT EXISTS
      lsp_wallet_stage.ledger
    (

      uid TEXT NOT NULL

        REFERENCES lsp_wallet_stage.wallets(uid)
        ON DELETE RESTRICT,

      request_id TEXT NOT NULL,

      kind TEXT NOT NULL,

      delta BIGINT NOT NULL,

      balance_before BIGINT NOT NULL

        CHECK (
          balance_before BETWEEN
            0 AND 9007199254740991
        ),

      balance_after BIGINT NOT NULL

        CHECK (
          balance_after BETWEEN
            0 AND 9007199254740991
        ),

      created_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW(),

      PRIMARY KEY (uid, request_id),

      CHECK (
        balance_after - balance_before = delta
      ),

      CHECK (

        (
          kind = 'opening'
          AND request_id = 'opening-v3'
          AND balance_before = 0
          AND delta >= 0
        )

        OR

        (
          kind = 'adjustment'
          AND request_id <> 'opening-v3'
          AND delta <> 0
        )

      )

    );


    CREATE INDEX IF NOT EXISTS
      lsp_wallet_ledger_time_idx

    ON lsp_wallet_stage.ledger
      (uid, created_at DESC);


    REVOKE ALL ON TABLE

      lsp_wallet_stage.wallets,

      lsp_wallet_stage.ledger

    FROM PUBLIC;

  `);

}


/* ==========================================
   VERIFY V3.0C SOURCE SNAPSHOT
========================================== */

async function verifySource(client, raw) {

  const result = await client.query(`

    WITH source AS (

      SELECT
        key AS uid,
        value AS account

      FROM jsonb_each($1::jsonb)

    ),

    target AS (

      SELECT

        uid,

        auth_data ||

        jsonb_build_object(
          'profile',
          profile_data
        ) ||

        extra_data AS account

      FROM lsp_migration.accounts

    )

    SELECT COUNT(*)::integer AS mismatches

    FROM source s

    FULL JOIN target t
      ON s.uid = t.uid

    WHERE

      s.account IS DISTINCT FROM t.account

  `, [raw]);

  ensure(

    result.rows[0].mismatches === 0,

    "V3C_SOURCE_MISMATCH"

  );

}


/* ==========================================
   IMPORT OPENING BALANCES
========================================== */

async function importWallets(client) {

  const existing = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM lsp_wallet_stage.wallets

  `);

  if (existing.rows[0].total > 0) {

    console.log(
      "[IMPORT] EXISTING_WALLETS_VERIFY"
    );

    return 0;

  }


  const wallets = await client.query(`

    INSERT INTO lsp_wallet_stage.wallets
    (

      uid,

      coins,

      coin_deposit,

      coin_sent,

      coin_received

    )

    SELECT

      uid,

      (profile_data->>'coins')::bigint,

      (profile_data->>'coinDeposit')::bigint,

      (profile_data->>'coinSent')::bigint,

      (profile_data->>'coinReceived')::bigint

    FROM lsp_migration.accounts

  `);


  ensure(

    wallets.rowCount > 0,

    "EMPTY_WALLET_IMPORT"

  );


  const ledger = await client.query(`

    INSERT INTO lsp_wallet_stage.ledger
    (

      uid,

      request_id,

      kind,

      delta,

      balance_before,

      balance_after

    )

    SELECT

      uid,

      'opening-v3',

      'opening',

      coins,

      0,

      coins

    FROM lsp_wallet_stage.wallets

  `);


  ensure(

    wallets.rowCount === ledger.rowCount,

    "OPENING_LEDGER_COUNT_MISMATCH"

  );


  return wallets.rowCount;

}


/* ==========================================
   WALLET RECONCILIATION
   Verify every UID and financial field.
========================================== */

async function reconcile(client) {

  const comparison = await client.query(`

    SELECT COUNT(*)::integer AS mismatches

    FROM lsp_migration.accounts a

    FULL JOIN lsp_wallet_stage.wallets w

      ON a.uid = w.uid

    WHERE

      a.uid IS NULL

      OR w.uid IS NULL

      OR w.coins IS DISTINCT FROM

        (a.profile_data->>'coins')::bigint

      OR w.coin_deposit IS DISTINCT FROM

        (a.profile_data->>'coinDeposit')::bigint

      OR w.coin_sent IS DISTINCT FROM

        (a.profile_data->>'coinSent')::bigint

      OR w.coin_received IS DISTINCT FROM

        (a.profile_data->>'coinReceived')::bigint

  `);


  ensure(

    comparison.rows[0].mismatches === 0,

    "WALLET_RECONCILIATION_FAILED"

  );


  /* VERIFY OPENING LEDGER */

  const ledgerCheck = await client.query(`

    SELECT COUNT(*)::integer AS mismatches

    FROM lsp_wallet_stage.wallets w

    LEFT JOIN lsp_wallet_stage.ledger l

      ON l.uid = w.uid

      AND l.request_id = 'opening-v3'

    WHERE

      l.uid IS NULL

      OR l.kind <> 'opening'

      OR l.balance_before <> 0

      OR l.balance_after <> w.coins

      OR l.delta <> w.coins

  `);


  ensure(

    ledgerCheck.rows[0].mismatches === 0,

    "LEDGER_RECONCILIATION_FAILED"

  );


  /* BUILD SUMMARY */

  const totals = await client.query(`

    SELECT

      COUNT(*)::integer AS wallets,

      COALESCE(SUM(coins), 0)::text
        AS coins,

      COALESCE(SUM(coin_deposit), 0)::text
        AS "coinDeposit",

      COALESCE(SUM(coin_sent), 0)::text
        AS "coinSent",

      COALESCE(SUM(coin_received), 0)::text
        AS "coinReceived",

      (
        SELECT COUNT(*)::integer
        FROM lsp_wallet_stage.ledger
      ) AS ledger_entries,

      (
        SELECT COALESCE(SUM(delta), 0)::text
        FROM lsp_wallet_stage.ledger
      ) AS ledger_total

    FROM lsp_wallet_stage.wallets

  `);


  const report = totals.rows[0];


  ensure(

    report.wallets > 0,

    "EMPTY_WALLET_DATABASE"

  );


  ensure(

    report.wallets === report.ledger_entries,

    "UNEXPECTED_LEDGER_ENTRIES"

  );


  ensure(

    report.coins === report.ledger_total,

    "LEDGER_TOTAL_MISMATCH"

  );


  return {

    wallets: report.wallets,

    ledgerEntries: report.ledger_entries,

    coins: report.coins,

    coinDeposit: report.coinDeposit,

    coinSent: report.coinSent,

    coinReceived: report.coinReceived,

    ledgerTotal: report.ledger_total,

    mismatches: 0

  };

}


/* ==========================================
   TEST TRANSACTION ENGINE

   TEMPORARY TABLES ONLY

   This function cannot access production
   wallets or staging wallet balances.
========================================== */

async function testAdjustment(
  client,
  uid,
  requestId,
  delta
) {

  ensure(

    typeof requestId === "string" &&

    /^[a-zA-Z0-9_-]{1,128}$/.test(requestId) &&

    requestId !== "opening-v3",

    "INVALID_REQUEST_ID"

  );


  ensure(

    typeof delta === "bigint" &&

    delta !== 0n &&

    delta >= -MAX_BALANCE &&

    delta <= MAX_BALANCE,

    "INVALID_DELTA"

  );


  /* LOCK WALLET ROW */

  const locked = await client.query(`

    SELECT coins

    FROM pg_temp.wallets

    WHERE uid = $1

    FOR UPDATE

  `, [uid]);


  ensure(

    locked.rowCount === 1,

    "WALLET_NOT_FOUND"

  );


  /* IDEMPOTENCY CHECK */

  const previous = await client.query(`

    SELECT

      kind,

      delta,

      balance_after

    FROM pg_temp.ledger

    WHERE uid = $1

      AND request_id = $2

  `, [uid, requestId]);


  if (previous.rowCount > 0) {

    const record = previous.rows[0];

    ensure(

      record.kind === "adjustment" &&

      BigInt(record.delta) === delta,

      "REQUEST_ID_CONFLICT"

    );

    return {

      duplicate: true,

      transactionBalance:
        record.balance_after

    };

  }


  /* VALIDATE BALANCE */

  const before =
    BigInt(locked.rows[0].coins);

  const after = before + delta;


  ensure(

    after >= 0n,

    "INSUFFICIENT_BALANCE"

  );


  ensure(

    after <= MAX_BALANCE,

    "BALANCE_LIMIT_EXCEEDED"

  );


  /* UPDATE WALLET */

  await client.query(`

    UPDATE pg_temp.wallets

    SET

      coins = $2::bigint,

      updated_at = NOW()

    WHERE uid = $1

  `, [

    uid,

    after.toString()

  ]);


  /* CREATE LEDGER RECORD */

  await client.query(`

    INSERT INTO pg_temp.ledger

    (

      uid,

      request_id,

      kind,

      delta,

      balance_before,

      balance_after

    )

    VALUES

    (

      $1,

      $2,

      'adjustment',

      $3::bigint,

      $4::bigint,

      $5::bigint

    )

  `, [

    uid,

    requestId,

    delta.toString(),

    before.toString(),

    after.toString()

  ]);


  return {

    duplicate: false,

    transactionBalance:
      after.toString()

  };

}


/* ==========================================
   ISOLATED TRANSACTION TESTS
========================================== */

async function runTests(client) {

  await client.query(`

    CREATE TEMP TABLE wallets

    (

      LIKE lsp_wallet_stage.wallets

      INCLUDING ALL

    )

    ON COMMIT DROP;


    CREATE TEMP TABLE ledger

    (

      LIKE lsp_wallet_stage.ledger

      INCLUDING ALL

    )

    ON COMMIT DROP;

  `);


  const uid = "LSP_TEST_ACCOUNT";


  /* SYNTHETIC WALLET ONLY */

  await client.query(`

    INSERT INTO pg_temp.wallets

    (

      uid,

      coins,

      coin_deposit,

      coin_sent,

      coin_received

    )

    VALUES ($1, 1000, 0, 0, 0)

  `, [uid]);


  await client.query(`

    INSERT INTO pg_temp.ledger

    (

      uid,

      request_id,

      kind,

      delta,

      balance_before,

      balance_after

    )

    VALUES

    ($1, 'opening-v3', 'opening', 1000, 0, 1000)

  `, [uid]);


  console.log(
    "[TEST] ISOLATED_WALLET PASS"
  );


  /* TEST 01 - CREDIT */

  const credit = await testAdjustment(

    client,

    uid,

    "test-credit-001",

    500n

  );

  assert.equal(
    credit.transactionBalance,
    "1500"
  );

  console.log(
    "[TEST] CREDIT PASS"
  );


  /* TEST 02 - DEBIT */

  const debit = await testAdjustment(

    client,

    uid,

    "test-debit-001",

    -300n

  );

  assert.equal(
    debit.transactionBalance,
    "1200"
  );

  console.log(
    "[TEST] DEBIT PASS"
  );


  /* TEST 03 - DUPLICATE REQUEST */

  const duplicate = await testAdjustment(

    client,

    uid,

    "test-credit-001",

    500n

  );

  assert.equal(
    duplicate.duplicate,
    true
  );

  assert.equal(
    duplicate.transactionBalance,
    "1500"
  );

  console.log(
    "[TEST] DUPLICATE_REQUEST PASS"
  );


  /* TEST 04 - REQUEST CONFLICT */

  await assert.rejects(

    testAdjustment(

      client,

      uid,

      "test-credit-001",

      900n

    ),

    /REQUEST_ID_CONFLICT/

  );

  console.log(
    "[TEST] REQUEST_CONFLICT PASS"
  );


  /* TEST 05 - INSUFFICIENT BALANCE */

  await assert.rejects(

    testAdjustment(

      client,

      uid,

      "test-insufficient-001",

      -5000n

    ),

    /INSUFFICIENT_BALANCE/

  );

  console.log(
    "[TEST] NEGATIVE_BALANCE_PROTECTION PASS"
  );


  /* TEST 06 - BALANCE OVERFLOW */

  await assert.rejects(

    testAdjustment(

      client,

      uid,

      "test-overflow-001",

      MAX_BALANCE

    ),

    /BALANCE_LIMIT_EXCEEDED/

  );

  console.log(
    "[TEST] BALANCE_OVERFLOW_PROTECTION PASS"
  );


  /* TEST 07 - LEDGER RECONCILIATION */

  const result = await client.query(`

    SELECT

      (
        SELECT coins
        FROM pg_temp.wallets
        WHERE uid = $1
      )::text AS balance,

      (
        SELECT SUM(delta)
        FROM pg_temp.ledger
        WHERE uid = $1
      )::text AS ledger_balance,

      (
        SELECT COUNT(*)::integer
        FROM pg_temp.ledger
        WHERE uid = $1
      ) AS entries

  `, [uid]);


  const row = result.rows[0];

  assert.equal(row.balance, "1200");

  assert.equal(row.ledger_balance, "1200");

  assert.equal(row.entries, 3);


  console.log(
    "[TEST] LEDGER_RECONCILIATION PASS"
  );


  console.log(

    "[TEST REPORT]",

    row

  );

}


/* ==========================================
   MAIN ENGINE
========================================== */

async function run(mode) {

  console.log(
    "\n[LSP DATABASE V3.0D.1] START"
  );

  console.log("[MODE]", mode);


  await db.healthCheck();


  const client =
    await db.getPool().connect();

  let active = false;

  let broken = null;


  try {

    await client.query(

      mode === "--verify"

        ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

        : "BEGIN"

    );

    active = true;


    /* ISOLATED TEST MODE */

    if (mode === "--test") {

      await runTests(client);

      await client.query("ROLLBACK");

      active = false;

      console.log(
        "[TEST] TEST_DATA_ROLLBACK PASS"
      );

      console.log(
        "[LSP DATABASE V3.0D.1] ALL TESTS PASS"
      );

      return;

    }


    /* SNAPSHOT VALIDATION */

    if (mode === "--init") {

      await client.query(

        "SELECT pg_advisory_xact_lock($1)",

        [303001]

      );

    }


    const raw = fs.readFileSync(
      USERS_FILE,
      "utf8"
    );

    const sourceHash = hash(raw);


    await verifySource(client, raw);

    console.log(
      "[V3C_SOURCE_VERIFICATION] PASS"
    );


    let imported = 0;


    if (mode === "--init") {

      await createSchema(client);

      console.log(
        "[WALLET_SCHEMA] PASS"
      );


      imported =
        await importWallets(client);

      console.log(

        "[WALLET_IMPORT] PASS",

        imported

      );

    }


    const report = await reconcile(client);


    console.log(
      "[WALLET_RECONCILIATION] PASS"
    );

    console.log(
      "[OPENING_LEDGER] PASS"
    );


    ensure(

      hash(
        fs.readFileSync(USERS_FILE, "utf8")
      ) === sourceHash,

      "SOURCE_CHANGED_RETRY_REQUIRED"

    );


    await client.query("COMMIT");

    active = false;


    const sourceStillMatches =

      hash(
        fs.readFileSync(USERS_FILE, "utf8")
      ) === sourceHash;


    console.log(

      JSON.stringify({

        version: VERSION,

        imported,

        ...report,

        sourceStillMatches,

        productionCutover: false,

        status: sourceStillMatches

          ? "PASS"

          : "SNAPSHOT_STALE"

      }, null, 2)

    );


    if (!sourceStillMatches) {

      process.exitCode = 2;

      console.log(
        "[LSP DATABASE V3.0D.1] SNAPSHOT_STALE"
      );

      return;

    }


    console.log(
      "[LSP DATABASE V3.0D.1] ALL CHECKS PASS"
    );

    console.log(
      "[LSP DATABASE V3.0D.1] JSON NOT MODIFIED"
    );


  } catch (error) {

    if (active) {

      try {

        await client.query("ROLLBACK");

        console.log(
          "[TRANSACTION] ROLLBACK SUCCESS"
        );

      } catch (rollbackError) {

        broken = rollbackError;

        console.error(
          "[TRANSACTION] ROLLBACK_FAILED"
        );

      }

    }

    throw error;

  } finally {

    client.release(
      broken || undefined
    );

  }

}


/* ==========================================
   SAFE EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];


  if (

    !["--init", "--verify", "--test"]
      .includes(mode)

  ) {

    console.log(
      "Usage: node lsp-wallet-migration.js --init"
    );

    console.log(
      "Usage: node lsp-wallet-migration.js --verify"
    );

    console.log(
      "Usage: node lsp-wallet-migration.js --test"
    );

    process.exitCode = 1;

    return;

  }


  try {

    await run(mode);

  } catch (error) {

    const code = String(

      error.code ||

      error.message ||

      "WALLET_MIGRATION_ERROR"

    );

    console.error(

      "[LSP DATABASE V3.0D.1] FAILED",

      /^[A-Z0-9_]{1,64}$/.test(code)

        ? code

        : "WALLET_MIGRATION_ERROR"

    );

    process.exitCode = 1;

  } finally {

    try {

      await db.close();

      console.log(
        "[LSP DATABASE] POOL CLOSED"
      );

    } catch {

      process.exitCode = 1;

      console.error(
        "[LSP DATABASE] POOL_CLOSE_FAILED"
      );

    }

  }

}

main();