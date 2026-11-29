/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0E.2B

   SETTLEMENT INTEGRITY
   PERSISTENT DECISION RECOVERY

   SYNTHETIC TEST ONLY
========================================== */

"use strict";

const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const db = require("./lsp-database");

const VERSION = "V3.0E.2B";
const MAX = 9007199254740991n;

const schema =
  "lsp_settlement_test_" +
  crypto.randomBytes(8).toString("hex");

const S = `"${schema}"`;

let schemaCreated = false;


/* ==========================================
   VALIDATION
========================================== */

function ensure(condition, code) {

  if (!condition) {

    const error = new Error(code);
    error.code = code;

    throw error;

  }

}


/* ==========================================
   TRANSACTION MANAGER
========================================== */

async function tx(handler) {

  const client = await db.getPool().connect();

  let active = false;
  let broken = null;

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL READ COMMITTED"
    );

    active = true;

    const result = await handler(client);

    await client.query("COMMIT");

    active = false;

    return result;

  } catch (error) {

    if (active) {

      try {

        await client.query("ROLLBACK");

      } catch (rollbackError) {

        broken = rollbackError;

      }

    } else {

      broken = error;

    }

    throw error;

  } finally {

    client.release(broken || undefined);

  }

}


/* ==========================================
   ISOLATED TEST SCHEMA
========================================== */

async function setup() {

  ensure(
    /^lsp_settlement_test_[a-f0-9]{16}$/
      .test(schema),
    "UNSAFE_SCHEMA"
  );

  await db.query(`CREATE SCHEMA ${S}`);

  schemaCreated = true;

  await tx(async client => {

    await client.query(`

      REVOKE ALL ON SCHEMA ${S}
        FROM PUBLIC;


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
          CHECK (version >= 0)

      );


      CREATE TABLE ${S}.rounds
      (

        round_id TEXT PRIMARY KEY,

        uid TEXT NOT NULL
          REFERENCES ${S}.wallets(uid),

        amount BIGINT NOT NULL
          CHECK (
            amount BETWEEN
            1 AND 9007199254740991
          ),

        status TEXT NOT NULL DEFAULT 'open',

        decision TEXT,

        decided_at TIMESTAMPTZ,

        finalized_at TIMESTAMPTZ,

        CHECK (
          decision IN ('complete', 'refund')
          OR decision IS NULL
        ),

        CHECK (

          (
            status = 'open'
            AND decision IS NULL
            AND decided_at IS NULL
            AND finalized_at IS NULL
          )

          OR

          (
            status = 'decided'
            AND decision IS NOT NULL
            AND decided_at IS NOT NULL
            AND finalized_at IS NULL
          )

          OR

          (
            status = 'finalized'
            AND decision IS NOT NULL
            AND decided_at IS NOT NULL
            AND finalized_at IS NOT NULL
          )

        )

      );


      CREATE TABLE ${S}.ledger
      (

        round_id TEXT NOT NULL
          REFERENCES ${S}.rounds(round_id),

        uid TEXT NOT NULL
          REFERENCES ${S}.wallets(uid),

        kind TEXT NOT NULL
          CHECK (
            kind IN ('hold', 'complete', 'refund')
          ),

        version BIGINT NOT NULL
          CHECK (version > 0),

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

        PRIMARY KEY (round_id, kind),

        UNIQUE (uid, version),

        CHECK (
          balance_after - balance_before = delta
        ),

        CHECK (

          (kind = 'hold' AND delta < 0)

          OR

          (
            kind IN ('complete', 'refund')
            AND delta > 0
          )

        )

      );


      /* Only one final ledger entry per round */

      CREATE UNIQUE INDEX
        settlement_final_once_idx

      ON ${S}.ledger(round_id)

      WHERE kind IN ('complete', 'refund');


      CREATE INDEX settlement_recovery_idx

      ON ${S}.rounds(decided_at)

      WHERE status = 'decided';


      REVOKE ALL ON ALL TABLES
        IN SCHEMA ${S}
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

        ('TEST_CLEARING', 0, 0);

    `);

  });

  console.log(
    "[TEST] ISOLATED_SCHEMA PASS"
  );

}


/* ==========================================
   ATOMIC WALLET + LEDGER UPDATE
========================================== */

async function postEntry(
  client,
  roundId,
  uid,
  kind,
  delta
) {

  const locked = await client.query(`

    SELECT coins

    FROM ${S}.wallets

    WHERE uid = $1

    FOR UPDATE

  `, [uid]);

  ensure(
    locked.rowCount === 1,
    "WALLET_NOT_FOUND"
  );

  const before = BigInt(
    locked.rows[0].coins
  );

  const after = before + delta;

  ensure(
    after >= 0n,
    "INSUFFICIENT_BALANCE"
  );

  ensure(
    after <= MAX,
    "BALANCE_OVERFLOW"
  );


  const updated = await client.query(`

    UPDATE ${S}.wallets

    SET
      coins = $2::bigint,
      version = version + 1

    WHERE uid = $1

    RETURNING version

  `, [uid, after.toString()]);


  await client.query(`

    INSERT INTO ${S}.ledger
    (

      round_id,

      uid,

      kind,

      version,

      delta,

      balance_before,

      balance_after

    )

    VALUES
    (
      $1, $2, $3,
      $4::bigint,
      $5::bigint,
      $6::bigint,
      $7::bigint
    )

  `, [

    roundId,

    uid,

    kind,

    updated.rows[0].version,

    delta.toString(),

    before.toString(),

    after.toString()

  ]);

  return after.toString();

}


/* ==========================================
   CREATE SYNTHETIC RESERVATION
========================================== */

async function createHold(
  roundId,
  uid,
  amount
) {

  ensure(

    ["TEST_A", "TEST_B"].includes(uid),

    "SYNTHETIC_ACCOUNT_REQUIRED"

  );

  ensure(

    typeof amount === "bigint" &&
    amount > 0n &&
    amount <= MAX,

    "INVALID_AMOUNT"

  );

  return tx(async client => {

    await client.query(`

      INSERT INTO ${S}.rounds
      (
        round_id,
        uid,
        amount
      )

      VALUES ($1, $2, $3::bigint)

    `, [

      roundId,

      uid,

      amount.toString()

    ]);


    await postEntry(

      client,

      roundId,

      uid,

      "hold",

      -amount

    );

  });

}


/* ==========================================
   LOCK PERSISTENT ROUND
========================================== */

async function lockRound(client, roundId) {

  const result = await client.query(`

    SELECT *

    FROM ${S}.rounds

    WHERE round_id = $1

    FOR UPDATE

  `, [roundId]);

  ensure(
    result.rowCount === 1,
    "ROUND_NOT_FOUND"
  );

  return result.rows[0];

}


/* ==========================================
   STORE IMMUTABLE DECISION

   The decision cannot be changed by
   subsequent calls through this engine.
========================================== */

async function decide(roundId, decision) {

  ensure(

    ["complete", "refund"].includes(decision),

    "INVALID_DECISION"

  );

  return tx(async client => {

    const round = await lockRound(
      client,
      roundId
    );


    if (round.decision !== null) {

      ensure(

        round.decision === decision,

        "DECISION_CONFLICT"

      );

      return {

        duplicate: true,

        decision: round.decision,

        status: round.status

      };

    }


    const updated = await client.query(`

      UPDATE ${S}.rounds

      SET

        status = 'decided',

        decision = $2,

        decided_at = NOW()

      WHERE round_id = $1

        AND status = 'open'

        AND decision IS NULL

    `, [roundId, decision]);


    ensure(

      updated.rowCount === 1,

      "DECISION_STATE_CONFLICT"

    );

    return {

      duplicate: false,

      decision,

      status: "decided"

    };

  });

}


/* ==========================================
   FINALIZE PERSISTED DECISION

   Recovery never creates a new decision.
========================================== */

async function finalize(
  roundId,
  injectFailure = false
) {

  return tx(async client => {

    const round = await lockRound(
      client,
      roundId
    );


    if (round.status === "finalized") {

      return {

        duplicate: true,

        decision: round.decision

      };

    }


    ensure(

      round.status === "decided" &&

      round.decision !== null,

      "DECISION_REQUIRED"

    );


    /* Confirm the durable original debit */

    const held = await client.query(`

      SELECT uid, delta

      FROM ${S}.ledger

      WHERE round_id = $1

        AND kind = 'hold'

    `, [roundId]);


    ensure(

      held.rowCount === 1 &&

      held.rows[0].uid === round.uid &&

      BigInt(held.rows[0].delta) ===

        -BigInt(round.amount),

      "ORIGINAL_HOLD_MISMATCH"

    );


    /*
      Synthetic completion sends reserved
      funds to a test clearing wallet.

      Not real game payout logic.
    */

    const target =

      round.decision === "refund"

        ? round.uid

        : "TEST_CLEARING";


    await postEntry(

      client,

      roundId,

      target,

      round.decision,

      BigInt(round.amount)

    );


    /* Force rollback for testing */

    ensure(

      !injectFailure,

      "SIMULATED_SETTLEMENT_FAILURE"

    );


    const updated = await client.query(`

      UPDATE ${S}.rounds

      SET

        status = 'finalized',

        finalized_at = NOW()

      WHERE round_id = $1

        AND status = 'decided'

    `, [roundId]);


    ensure(

      updated.rowCount === 1,

      "FINALIZATION_CONFLICT"

    );


    return {

      duplicate: false,

      decision: round.decision

    };

  });

}


/* ==========================================
   PERSISTENT RECOVERY SCAN
========================================== */

async function recoverPending() {

  const result = await db.query(`

    SELECT round_id

    FROM ${S}.rounds

    WHERE status = 'decided'

    ORDER BY

      decided_at,

      round_id

    LIMIT 100

  `);


  let processed = 0;

  for (const row of result.rows) {

    const result = await finalize(

      row.round_id

    );

    if (!result.duplicate) {

      processed++;

    }

  }

  return processed;

}


/* ==========================================
   READ TEST STATE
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


async function roundState(roundId) {

  const result = await db.query(`

    SELECT status, decision

    FROM ${S}.rounds

    WHERE round_id = $1

  `, [roundId]);

  return result.rows[0];

}


/* ==========================================
   CONCURRENT EXECUTION HELPER
========================================== */

async function concurrent(jobs) {

  const results = await Promise.allSettled(
    jobs
  );

  return results;

}


function requireSuccess(results) {

  return results.map(item => {

    if (item.status === "rejected") {

      throw item.reason;

    }

    return item.value;

  });

}


/* ==========================================
   FULL RECONCILIATION
========================================== */

async function reconcile() {

  /* Wallet balances vs ledger */

  const walletCheck = await db.query(`

    SELECT COUNT(*)::integer AS errors

    FROM ${S}.wallets w

    LEFT JOIN
    (

      SELECT

        uid,

        SUM(delta) AS total_delta,

        COUNT(*) AS entries

      FROM ${S}.ledger

      GROUP BY uid

    ) l ON l.uid = w.uid

    WHERE

      w.coins::numeric <>

        w.opening_balance::numeric +

        COALESCE(l.total_delta, 0)

      OR

      w.version <>

        COALESCE(l.entries, 0)

  `);

  assert.equal(
    walletCheck.rows[0].errors,
    0
  );


  /* Verify complete ledger sequence */

  const chain = await db.query(`

    WITH ordered AS
    (

      SELECT

        l.*,

        w.opening_balance,

        ROW_NUMBER() OVER
        (
          PARTITION BY l.uid
          ORDER BY l.version
        ) AS expected_version,

        LAG(l.balance_after) OVER
        (
          PARTITION BY l.uid
          ORDER BY l.version
        ) AS previous_balance

      FROM ${S}.ledger l

      JOIN ${S}.wallets w

        ON w.uid = l.uid

    )

    SELECT COUNT(*)::integer AS errors

    FROM ordered

    WHERE

      version <> expected_version

      OR

      balance_before <>

        COALESCE(

          previous_balance,

          opening_balance

        )

  `);

  assert.equal(chain.rows[0].errors, 0);


  /* Verify hold + final entry */

  const settlements = await db.query(`

    SELECT COUNT(*)::integer AS errors

    FROM ${S}.rounds r

    LEFT JOIN ${S}.ledger h

      ON h.round_id = r.round_id

      AND h.kind = 'hold'

    LEFT JOIN ${S}.ledger f

      ON f.round_id = r.round_id

      AND f.kind IN ('complete', 'refund')

    WHERE

      h.delta IS DISTINCT FROM -r.amount

      OR

      h.uid IS DISTINCT FROM r.uid

      OR

      (

        r.status = 'finalized'

        AND

        (

          f.kind IS DISTINCT FROM r.decision

          OR

          f.delta IS DISTINCT FROM r.amount

          OR

          f.uid IS DISTINCT FROM

            CASE

              WHEN r.decision = 'refund'

                THEN r.uid

              ELSE 'TEST_CLEARING'

            END

        )

      )

      OR

      (

        r.status <> 'finalized'

        AND f.kind IS NOT NULL

      )

  `);

  assert.equal(
    settlements.rows[0].errors,
    0
  );


  /* Supply conservation */

  const result = await db.query(`

    SELECT

      (

        SELECT SUM(opening_balance)::text

        FROM ${S}.wallets

      ) AS opening_total,

      (

        SELECT SUM(coins)::text

        FROM ${S}.wallets

      ) AS wallet_total,

      (

        SELECT COALESCE(SUM(amount), 0)::text

        FROM ${S}.rounds

        WHERE status <> 'finalized'

      ) AS pending_total,

      (

        SELECT COUNT(*)::integer

        FROM ${S}.rounds

        WHERE status = 'finalized'

      ) AS finalized_rounds,

      (

        SELECT COUNT(*)::integer

        FROM ${S}.rounds

        WHERE status = 'decided'

      ) AS pending_decisions,

      (

        SELECT COUNT(*)::integer

        FROM ${S}.ledger

      ) AS ledger_entries

  `);


  const report = result.rows[0];

  assert.equal(

    BigInt(report.wallet_total) +

    BigInt(report.pending_total),

    BigInt(report.opening_total)

  );


  console.log(
    "[TEST] WALLET_RECONCILIATION PASS"
  );

  console.log(
    "[TEST] FULL_LEDGER_CHAIN PASS"
  );

  console.log(
    "[TEST] SETTLEMENT_RECONCILIATION PASS"
  );

  console.log(
    "[TEST] SUPPLY_CONSERVATION PASS"
  );

  return report;

}


/* ==========================================
   RUN TESTS
========================================== */

async function runTests() {

  /* Create isolated synthetic holds */

  await createHold(
    "ROUND_001",
    "TEST_A",
    300n
  );

  await createHold(
    "ROUND_002",
    "TEST_B",
    200n
  );

  await createHold(
    "ROUND_003",
    "TEST_A",
    100n
  );


  assert.equal(
    await balance("TEST_A"),
    "600"
  );

  assert.equal(
    await balance("TEST_B"),
    "300"
  );

  console.log(
    "[TEST] DURABLE_HOLDS PASS"
  );


  /* TEST 01 - Missing decision */

  await assert.rejects(

    finalize("ROUND_003"),

    error =>
      error.code === "DECISION_REQUIRED"

  );

  console.log(
    "[TEST] UNDECIDED_ROUND_PROTECTION PASS"
  );


  /* TEST 02 - Persist decision */

  await decide(

    "ROUND_001",

    "complete"

  );


  await decide(

    "ROUND_002",

    "refund"

  );

  console.log(
    "[TEST] PERSISTENT_DECISION PASS"
  );


  /* TEST 03 - Conflicting decision */

  await assert.rejects(

    decide("ROUND_001", "refund"),

    error =>
      error.code === "DECISION_CONFLICT"

  );

  await assert.rejects(

    decide("ROUND_002", "complete"),

    error =>
      error.code === "DECISION_CONFLICT"

  );

  console.log(
    "[TEST] DECISION_CONFLICT_PROTECTION PASS"
  );


  /* TEST 04 - Concurrent decision replay */

  const decisions = requireSuccess(

    await concurrent(

      Array.from(

        { length: 6 },

        () => decide(

          "ROUND_001",

          "complete"

        )

      )

    )

  );

  assert.ok(

    decisions.every(
      item => item.duplicate === true
    )

  );

  console.log(
    "[TEST] CONCURRENT_DECISION_REPLAY PASS"
  );


  /* TEST 05 - Close and reopen connection pool */

  await db.close();

  await db.healthCheck();


  assert.deepEqual(

    await roundState("ROUND_001"),

    {

      status: "decided",

      decision: "complete"

    }

  );

  assert.deepEqual(

    await roundState("ROUND_002"),

    {

      status: "decided",

      decision: "refund"

    }

  );

  console.log(
    "[TEST] CONNECTION_REOPEN_PERSISTENCE PASS"
  );


  /* TEST 06 - Forced failure before commit */

  await assert.rejects(

    finalize("ROUND_001", true),

    error =>

      error.code ===

      "SIMULATED_SETTLEMENT_FAILURE"

  );

  assert.equal(

    await balance("TEST_CLEARING"),

    "0"

  );


  assert.deepEqual(

    await roundState("ROUND_001"),

    {

      status: "decided",

      decision: "complete"

    }

  );

  console.log(
    "[TEST] SETTLEMENT_ROLLBACK PASS"
  );


  /* TEST 07 - Concurrent recovery workers */

  const recovery = requireSuccess(

    await concurrent(

      Array.from(

        { length: 4 },

        () => recoverPending()

      )

    )

  );


  assert.equal(

    recovery.reduce(
      (sum, value) => sum + value,
      0
    ),

    2

  );


  assert.equal(
    await balance("TEST_A"),
    "600"
  );

  assert.equal(
    await balance("TEST_B"),
    "500"
  );

  assert.equal(
    await balance("TEST_CLEARING"),
    "300"
  );

  console.log(
    "[TEST] CONCURRENT_RECOVERY PASS"
  );


  /* TEST 08 - Replay finalized requests */

  const replay = requireSuccess(

    await concurrent(

      Array.from(

        { length: 8 },

        (_, i) => finalize(

          i % 2 === 0

            ? "ROUND_001"

            : "ROUND_002"

        )

      )

    )

  );


  assert.ok(

    replay.every(
      item => item.duplicate === true
    )

  );

  console.log(
    "[TEST] FINALIZATION_REPLAY_PROTECTION PASS"
  );


  /* TEST 09 - No second recovery */

  assert.equal(

    await recoverPending(),

    0

  );

  console.log(
    "[TEST] RECOVERY_IDEMPOTENCY PASS"
  );


  /* TEST 10 - Undecided round remains open */

  assert.deepEqual(

    await roundState("ROUND_003"),

    {

      status: "open",

      decision: null

    }

  );

  console.log(
    "[TEST] OPEN_ROUND_PRESERVED PASS"
  );


  /* FINAL VERIFICATION */

  const report = await reconcile();


  assert.equal(report.opening_total, "1500");

  assert.equal(report.wallet_total, "1400");

  assert.equal(report.pending_total, "100");

  assert.equal(report.finalized_rounds, 2);

  assert.equal(report.pending_decisions, 0);

  assert.equal(report.ledger_entries, 5);


  console.log(
    "\n[SETTLEMENT TEST REPORT]"
  );

  console.log(

    JSON.stringify({

      version: VERSION,

      ...report,

      decisionIntegrity: true,

      duplicateProtection: true,

      recoveryIntegrity: true,

      productionCutover: false,

      status: "PASS"

    }, null, 2)

  );

}


/* ==========================================
   SAFE CLEANUP
========================================== */

async function cleanup() {

  if (!schemaCreated) return;

  ensure(

    /^lsp_settlement_test_[a-f0-9]{16}$/

      .test(schema),

    "UNSAFE_CLEANUP"

  );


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

    "\n[LSP DATABASE V3.0E.2B] TEST START"

  );

  console.log(

    "[MODE] ISOLATED_SYNTHETIC_TEST"

  );

  console.log("[TEST_SCHEMA]", schema);


  try {

    await db.healthCheck();

    ensure(

      db.getPool().options.max >= 2,

      "POOL_REQUIRES_TWO_CONNECTIONS"

    );


    await setup();

    await runTests();

    passed = true;


  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error.code ||

      error.name ||

      "TEST_FAILED"

    );

    console.error(

      "[LSP DATABASE V3.0E.2B] FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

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
        "[DATABASE] POOL_CLOSE_FAILED"
      );

    }

  }


  if (passed) {

    console.log(

      "[LSP DATABASE V3.0E.2B] ALL TESTS PASS"

    );

    console.log(

      "[LSP DATABASE V3.0E.2B] PRODUCTION DATA NOT MODIFIED"

    );

  }

}

main();