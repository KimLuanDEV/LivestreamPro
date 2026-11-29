/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0D.2

   CONCURRENT WALLET TRANSACTION TEST

   SYNTHETIC ACCOUNTS ONLY
========================================== */

"use strict";

const crypto = require("node:crypto");

const assert = require("node:assert/strict");

const db = require("./lsp-database");

const atomic = require("./lsp-wallet-atomic");


const schema =

  "lsp_wallet_test_" +

  crypto.randomBytes(8).toString("hex");


const S = `"${schema}"`;

let schemaCreated = false;


/* ==========================================
   CREATE ISOLATED TEST DATABASE
========================================== */

async function setup() {

  await db.query(`

    CREATE SCHEMA ${S}

  `);

  schemaCreated = true;


  await db.query(`

    REVOKE ALL ON SCHEMA
      ${S} FROM PUBLIC;


    CREATE TABLE ${S}.wallets
    (

      uid TEXT PRIMARY KEY,

      opening_balance BIGINT NOT NULL

        CHECK (
          opening_balance BETWEEN
          0 AND 9007199254740991
        ),

      coins BIGINT NOT NULL

        CHECK (
          coins BETWEEN
          0 AND 9007199254740991
        ),

      version BIGINT NOT NULL DEFAULT 0

        CHECK (version >= 0),

      updated_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW()

    );


    CREATE TABLE ${S}.requests
    (

      request_id TEXT PRIMARY KEY,

      from_uid TEXT NOT NULL,

      to_uid TEXT NOT NULL,

      amount BIGINT NOT NULL

        CHECK (
          amount BETWEEN
          1 AND 9007199254740991
        ),

      result JSONB,

      created_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW(),

      CHECK (from_uid <> to_uid)

    );


    CREATE TABLE ${S}.ledger
    (

      request_id TEXT NOT NULL

        REFERENCES ${S}.requests(request_id),

      uid TEXT NOT NULL

        REFERENCES ${S}.wallets(uid),

      version BIGINT NOT NULL

        CHECK (version > 0),

      delta BIGINT NOT NULL

        CHECK (delta <> 0),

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

      PRIMARY KEY (request_id, uid),

      UNIQUE (uid, version),

      CHECK (
        balance_after - balance_before = delta
      ),

      /*
        TEST ONLY:
        Force a ledger insert failure
        after the wallet update.
      */

      CHECK (

        request_id <> 'rollback-test'

        OR delta < 0

      )

    );


    REVOKE ALL ON TABLE

      ${S}.wallets,

      ${S}.requests,

      ${S}.ledger

    FROM PUBLIC;


    INSERT INTO ${S}.wallets
    (
      uid,
      opening_balance,
      coins
    )

    VALUES

      ('TEST_A', 1000, 1000),

      ('TEST_B', 500, 500),

      ('TEST_C', 1000, 1000),

      ('TEST_D', 0, 0),

      ('TEST_E', 100, 100),

      ('TEST_F', 9007199254740991,
                 9007199254740991),

      ('TEST_G', 1000, 1000);

  `);


  console.log(
    "[TEST] ISOLATED_SCHEMA PASS"
  );

}


/* ==========================================
   READ SYNTHETIC WALLET
========================================== */

async function balance(uid) {

  const result = await db.query(`

    SELECT coins::text AS coins

    FROM ${S}.wallets

    WHERE uid = $1

  `, [uid]);

  assert.equal(result.rowCount, 1);

  return result.rows[0].coins;

}


/* ==========================================
   WAIT FOR ALL CONCURRENT JOBS

   Never clean up while queries are running.
========================================== */

async function concurrent(jobs) {

  const results =
    await Promise.allSettled(jobs);

  return results;

}


function checkSuccess(results) {

  for (const result of results) {

    if (result.status === "rejected") {

      throw result.reason;

    }

  }

  return results.map(item => item.value);

}


/* ==========================================
   FULL WALLET AND LEDGER RECONCILIATION
========================================== */

async function reconcile() {

  /* CHECK WALLET BALANCES */

  const walletCheck = await db.query(`

    SELECT COUNT(*)::integer AS mismatches

    FROM ${S}.wallets w

    LEFT JOIN

    (

      SELECT

        uid,

        SUM(delta) AS total_delta,

        COUNT(*) AS entry_count,

        MAX(version) AS last_version

      FROM ${S}.ledger

      GROUP BY uid

    ) l

    ON w.uid = l.uid

    WHERE

      w.coins::numeric <>

        w.opening_balance::numeric +

        COALESCE(l.total_delta, 0)

      OR w.version <>

        COALESCE(l.entry_count, 0)

      OR w.version <>

        COALESCE(l.last_version, 0)

  `);

  assert.equal(

    walletCheck.rows[0].mismatches,

    0

  );


  /* CHECK FULL LEDGER CHAIN */

  const chain = await db.query(`

    WITH ordered AS

    (

      SELECT

        l.uid,

        l.version,

        l.balance_before,

        l.balance_after,

        w.opening_balance,

        ROW_NUMBER() OVER (

          PARTITION BY l.uid

          ORDER BY l.version

        ) AS expected_version,

        LAG(l.balance_after) OVER (

          PARTITION BY l.uid

          ORDER BY l.version

        ) AS previous_balance

      FROM ${S}.ledger l

      JOIN ${S}.wallets w

        ON l.uid = w.uid

    )

    SELECT COUNT(*)::integer AS mismatches

    FROM ordered

    WHERE

      version <> expected_version

      OR balance_before <>

        COALESCE(
          previous_balance,
          opening_balance
        )

  `);

  assert.equal(

    chain.rows[0].mismatches,

    0

  );


  /* VERIFY EACH DOUBLE-ENTRY TRANSACTION */

  const entries = await db.query(`

    SELECT COUNT(*)::integer AS mismatches

    FROM

    (

      SELECT r.request_id

      FROM ${S}.requests r

      LEFT JOIN ${S}.ledger l

        ON r.request_id = l.request_id

      GROUP BY

        r.request_id,

        r.from_uid,

        r.to_uid,

        r.amount,

        r.result

      HAVING

        COUNT(l.uid) <> 2

        OR COALESCE(SUM(l.delta), 0) <> 0

        OR COUNT(*) FILTER (

          WHERE

            l.uid = r.from_uid

            AND l.delta = -r.amount

        ) <> 1

        OR COUNT(*) FILTER (

          WHERE

            l.uid = r.to_uid

            AND l.delta = r.amount

        ) <> 1

        OR r.result IS NULL

    ) invalid

  `);

  assert.equal(

    entries.rows[0].mismatches,

    0

  );


  /* TOTAL SUPPLY CONSERVATION */

  const totals = await db.query(`

    SELECT

      SUM(opening_balance)::text
        AS opening_total,

      SUM(coins)::text
        AS current_total,

      COUNT(*)::integer
        AS wallets,

      (

        SELECT COUNT(*)::integer

        FROM ${S}.requests

      ) AS transactions,

      (

        SELECT COUNT(*)::integer

        FROM ${S}.ledger

      ) AS ledger_entries

    FROM ${S}.wallets

  `);


  const report = totals.rows[0];

  assert.equal(

    report.opening_total,

    report.current_total

  );

  assert.equal(

    report.ledger_entries,

    report.transactions * 2

  );


  console.log(
    "[TEST] FULL_LEDGER_CHAIN PASS"
  );

  console.log(
    "[TEST] DOUBLE_ENTRY_RECONCILIATION PASS"
  );

  console.log(
    "[TEST] TOTAL_SUPPLY_CONSERVATION PASS"
  );


  return report;

}


/* ==========================================
   RUN ATOMIC TRANSACTION TESTS
========================================== */

async function runTests() {

  const engine = atomic.createEngine(

    db.getPool(),

    schema

  );


  /* ========================================
     TEST 01 - ATOMIC TRANSFER
  ======================================== */

  const original = {

    requestId: "transfer-001",

    fromUid: "TEST_A",

    toUid: "TEST_B",

    amount: 300n

  };


  const first = await engine.transfer(original);


  assert.equal(first.duplicate, false);

  assert.equal(first.senderBalance, "700");

  assert.equal(first.receiverBalance, "800");

  assert.equal(await balance("TEST_A"), "700");

  assert.equal(await balance("TEST_B"), "800");


  console.log(
    "[TEST] ATOMIC_TRANSFER PASS"
  );


  /* ========================================
     TEST 02 - CONCURRENT DUPLICATE REQUEST
  ======================================== */

  const duplicateRequest = {

    requestId: "concurrent-duplicate-001",

    fromUid: "TEST_A",

    toUid: "TEST_B",

    amount: 100n

  };


  const duplicateResults = checkSuccess(

    await concurrent(

      Array.from(

        { length: 12 },

        () => engine.transfer(duplicateRequest)

      )

    )

  );


  assert.equal(

    duplicateResults.filter(
      item => item.duplicate === false
    ).length,

    1

  );


  assert.equal(

    duplicateResults.filter(
      item => item.duplicate === true
    ).length,

    11

  );


  assert.equal(await balance("TEST_A"), "600");

  assert.equal(await balance("TEST_B"), "900");


  console.log(
    "[TEST] CONCURRENT_DUPLICATE_REQUEST PASS"
  );


  /* ========================================
     TEST 03 - REQUEST ID CONFLICT
  ======================================== */

  await assert.rejects(

    engine.transfer({

      ...original,

      amount: 999n

    }),

    error =>
      error.code === "REQUEST_ID_CONFLICT"

  );


  await assert.rejects(

    engine.transfer({

      ...original,

      toUid: "TEST_C"

    }),

    error =>
      error.code === "REQUEST_ID_CONFLICT"

  );


  console.log(
    "[TEST] REQUEST_ID_CONFLICT PASS"
  );


  /* ========================================
     TEST 04 - CONCURRENT DOUBLE SPENDING
  ======================================== */

  const spending = await concurrent(

    Array.from(

      { length: 8 },

      (_, index) => engine.transfer({

        requestId: `spending-${index}`,

        fromUid: "TEST_C",

        toUid: "TEST_D",

        amount: 300n

      })

    )

  );


  const accepted = spending.filter(

    item => item.status === "fulfilled"

  );


  const rejected = spending.filter(

    item => item.status === "rejected"

  );


  assert.equal(accepted.length, 3);

  assert.equal(rejected.length, 5);


  for (const item of rejected) {

    assert.equal(

      item.reason.code,

      "INSUFFICIENT_BALANCE"

    );

  }


  assert.equal(await balance("TEST_C"), "100");

  assert.equal(await balance("TEST_D"), "900");


  console.log(

    "[TEST] DOUBLE_SPENDING_PROTECTION PASS",

    {

      accepted: accepted.length,

      rejected: rejected.length

    }

  );


  /* ========================================
     TEST 05 - OPPOSITE DIRECTION TRANSFERS
  ======================================== */

  const opposite = await concurrent(

    Array.from(

      { length: 10 },

      (_, index) => engine.transfer({

        requestId: `opposite-${index}`,

        fromUid:

          index % 2 === 0

            ? "TEST_A"

            : "TEST_B",

        toUid:

          index % 2 === 0

            ? "TEST_B"

            : "TEST_A",

        amount: 25n

      })

    )

  );


  checkSuccess(opposite);


  assert.equal(await balance("TEST_A"), "600");

  assert.equal(await balance("TEST_B"), "900");


  console.log(

    "[TEST] OPPOSITE_DIRECTION_TRANSFER PASS"

  );


  /* ========================================
     TEST 06 - OVERFLOW PROTECTION
  ======================================== */

  await assert.rejects(

    engine.transfer({

      requestId: "overflow-test",

      fromUid: "TEST_E",

      toUid: "TEST_F",

      amount: 1n

    }),

    error =>
      error.code === "BALANCE_LIMIT_EXCEEDED"

  );


  assert.equal(await balance("TEST_E"), "100");

  assert.equal(

    await balance("TEST_F"),

    "9007199254740991"

  );


  console.log(
    "[TEST] OVERFLOW_PROTECTION PASS"
  );


  /* ========================================
     TEST 07 - FORCED SQL FAILURE

     Wallet UPDATE succeeds initially.
     Ledger INSERT fails.
     Both wallets must roll back.
  ======================================== */

  await assert.rejects(

    engine.transfer({

      requestId: "rollback-test",

      fromUid: "TEST_A",

      toUid: "TEST_B",

      amount: 100n

    }),

    error => error.code === "23514"

  );


  assert.equal(await balance("TEST_A"), "600");

  assert.equal(await balance("TEST_B"), "900");


  const rollbackRequest = await db.query(`

    SELECT COUNT(*)::integer AS total

    FROM ${S}.requests

    WHERE request_id = 'rollback-test'

  `);


  assert.equal(

    rollbackRequest.rows[0].total,

    0

  );


  console.log(

    "[TEST] ATOMIC_ROLLBACK_ON_SQL_ERROR PASS"

  );


  /* ========================================
     TEST 08 - CONNECTION LOST BEFORE COMMIT
  ======================================== */

  const lostClient =
    await db.getPool().connect();


  try {

    await lostClient.query("BEGIN");


    await lostClient.query(`

      UPDATE ${S}.wallets

      SET coins = 1

      WHERE uid = 'TEST_G'

    `);


    const inside = await lostClient.query(`

      SELECT coins::text AS coins

      FROM ${S}.wallets

      WHERE uid = 'TEST_G'

    `);


    assert.equal(

      inside.rows[0].coins,

      "1"

    );

  } finally {

    /*
      Destroy the connection without COMMIT
      or explicit ROLLBACK.
    */

    lostClient.release(true);

  }


  const recovered = await db.query(`

    SELECT coins::text AS coins

    FROM ${S}.wallets

    WHERE uid = 'TEST_G'

    FOR UPDATE

  `);


  assert.equal(

    recovered.rows[0].coins,

    "1000"

  );


  console.log(

    "[TEST] CONNECTION_LOSS_ROLLBACK PASS"

  );


  /* ========================================
     TEST 09 - REPLAY AFTER COMMIT

     The original result must be returned,
     even if current balances have changed.
  ======================================== */

  const replay = await engine.transfer(

    original

  );


  assert.equal(replay.duplicate, true);

  assert.equal(replay.senderBalance, "700");

  assert.equal(replay.receiverBalance, "800");


  assert.equal(await balance("TEST_A"), "600");

  assert.equal(await balance("TEST_B"), "900");


  console.log(

    "[TEST] POST_COMMIT_REPLAY PASS"

  );


  /* ========================================
     FINAL RECONCILIATION
  ======================================== */

  const report = await reconcile();


  assert.equal(report.wallets, 7);

  assert.equal(report.transactions, 15);

  assert.equal(report.ledger_entries, 30);


  console.log(

    "\n[TRANSACTION TEST REPORT]"

  );


  console.log(

    JSON.stringify({

      version: atomic.VERSION,

      ...report,

      duplicateProtection: true,

      doubleSpendingProtection: true,

      atomicRollback: true,

      productionCutover: false,

      status: "PASS"

    }, null, 2)

  );

}


/* ==========================================
   SAFE TEST CLEANUP
========================================== */

async function cleanup() {

  if (!schemaCreated) return;


  if (

    !/^lsp_wallet_test_[a-f0-9]{16}$/

      .test(schema)

  ) {

    throw new Error(
      "UNSAFE_CLEANUP_SCHEMA"
    );

  }


  /*
    Drop only the randomly generated
    synthetic test schema.
  */

  await db.query(`

    DROP SCHEMA ${S} CASCADE

  `);


  schemaCreated = false;


  console.log(

    "[TEST] SYNTHETIC_SCHEMA_CLEANUP PASS"

  );

}


/* ==========================================
   MAIN
========================================== */

async function main() {

  let passed = false;

  console.log(

    "\n[LSP DATABASE V3.0D.2] TEST START"

  );

  console.log(

    "[MODE] ISOLATED_SYNTHETIC_TEST"

  );

  console.log(

    "[TEST_SCHEMA]",

    schema

  );


  try {

    await db.healthCheck();

    await setup();

    await runTests();

    passed = true;

  } catch (error) {

    passed = false;

    process.exitCode = 1;


    const code = String(

      error.code ||

      error.name ||

      "TEST_FAILED"

    );


    console.error(

      "[LSP DATABASE V3.0D.2] FAILED",

      /^[A-Z0-9_]{1,64}$/.test(code)

        ? code

        : "TEST_FAILED"

    );

  } finally {

    try {

      await cleanup();

    } catch {

      passed = false;

      process.exitCode = 1;

      console.error(

        "[TEST] CLEANUP_FAILED",

        schema

      );

    }


    try {

      await db.close();

      console.log(

        "[LSP DATABASE] POOL CLOSED"

      );

    } catch {

      passed = false;

      process.exitCode = 1;

      console.error(

        "[LSP DATABASE] POOL_CLOSE_FAILED"

      );

    }

  }


  if (passed) {

    console.log(

      "[LSP DATABASE V3.0D.2] ALL TESTS PASS"

    );

    console.log(

      "[LSP DATABASE V3.0D.2] PRODUCTION DATA NOT MODIFIED"

    );

  }

}


main();