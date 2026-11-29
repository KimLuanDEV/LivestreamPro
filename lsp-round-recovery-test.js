/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0E.2A

   PERSISTENT STATE
   CRASH-SAFE REFUND RECOVERY

   ISOLATED SYNTHETIC TEST ONLY
   NO PRODUCTION DATA MODIFICATION
========================================== */

"use strict";

const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");

const VERSION = "V3.0E.2A";

const MAX_BALANCE = 9007199254740991n;

const schema =
  "lsp_round_test_" +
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
   ATOMIC TRANSACTION HELPER
========================================== */

async function transaction(handler) {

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
   ISOLATED DATABASE SCHEMA
========================================== */

async function setup() {

  ensure(

    /^lsp_round_test_[a-f0-9]{16}$/.test(schema),

    "UNSAFE_TEST_SCHEMA"

  );

  await db.query(`

    CREATE SCHEMA ${S}

  `);

  schemaCreated = true;

  await db.query(`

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

      status TEXT NOT NULL

        CHECK (
          status IN ('open', 'cancelled')
        ),

      expires_at TIMESTAMPTZ NOT NULL,

      cancelled_at TIMESTAMPTZ,

      created_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW(),

      CHECK (

        (
          status = 'open'
          AND cancelled_at IS NULL
        )

        OR

        (
          status = 'cancelled'
          AND cancelled_at IS NOT NULL
        )

      )

    );


    CREATE TABLE ${S}.reservations
    (

      round_id TEXT NOT NULL

        REFERENCES ${S}.rounds(round_id),

      request_id TEXT NOT NULL,

      uid TEXT NOT NULL

        REFERENCES ${S}.wallets(uid),

      amount BIGINT NOT NULL

        CHECK (
          amount BETWEEN
          1 AND 9007199254740991
        ),

      status TEXT NOT NULL

        CHECK (
          status IN ('held', 'refunded')
        ),

      created_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW(),

      refunded_at TIMESTAMPTZ,

      PRIMARY KEY (
        round_id,
        request_id
      ),

      UNIQUE (
        round_id,
        request_id,
        uid
      ),

      CHECK (

        (
          status = 'held'
          AND refunded_at IS NULL
        )

        OR

        (
          status = 'refunded'
          AND refunded_at IS NOT NULL
        )

      )

    );


    CREATE TABLE ${S}.ledger
    (

      round_id TEXT NOT NULL,

      request_id TEXT NOT NULL,

      uid TEXT NOT NULL,

      kind TEXT NOT NULL

        CHECK (
          kind IN ('hold', 'refund')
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


      PRIMARY KEY (

        round_id,
        request_id,
        kind

      ),


      UNIQUE (uid, version),


      FOREIGN KEY (

        round_id,
        request_id,
        uid

      )

      REFERENCES ${S}.reservations
      (
        round_id,
        request_id,
        uid
      ),


      CHECK (

        balance_after -
        balance_before = delta

      ),


      CHECK (

        (
          kind = 'hold'
          AND delta < 0
        )

        OR

        (
          kind = 'refund'
          AND delta > 0
        )

      )

    );


    CREATE INDEX recovery_round_idx

      ON ${S}.rounds(expires_at)

      WHERE status = 'open';


    CREATE INDEX recovery_reservation_idx

      ON ${S}.reservations(round_id, uid)

      WHERE status = 'held';


    REVOKE ALL ON TABLE

      ${S}.wallets,
      ${S}.rounds,
      ${S}.reservations,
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

      ('TEST_B', 500, 500);


    INSERT INTO ${S}.rounds
    (
      round_id,
      status,
      expires_at
    )

    VALUES

      (
        'ROUND_001',
        'open',
        NOW() + INTERVAL '1 hour'
      ),

      (
        'ROUND_002',
        'open',
        NOW() + INTERVAL '1 hour'
      ),

      (
        'ROUND_003',
        'open',
        NOW() + INTERVAL '1 hour'
      );

  `);

  console.log(
    "[TEST] ISOLATED_SCHEMA PASS"
  );

}


/* ==========================================
   WALLET UPDATE WITH LEDGER
========================================== */

async function changeBalance(
  client,
  reservation,
  kind,
  delta
) {

  const locked = await client.query(`

    SELECT coins

    FROM ${S}.wallets

    WHERE uid = $1

    FOR UPDATE

  `, [reservation.uid]);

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
    after <= MAX_BALANCE,
    "BALANCE_LIMIT_EXCEEDED"
  );


  const updated = await client.query(`

    UPDATE ${S}.wallets

    SET

      coins = $2::bigint,

      version = version + 1

    WHERE uid = $1

    RETURNING version

  `, [

    reservation.uid,

    after.toString()

  ]);

  ensure(
    updated.rowCount === 1,
    "WALLET_UPDATE_FAILED"
  );


  await client.query(`

    INSERT INTO ${S}.ledger
    (

      round_id,

      request_id,

      uid,

      kind,

      version,

      delta,

      balance_before,

      balance_after

    )

    VALUES
    (
      $1, $2, $3, $4,
      $5::bigint,
      $6::bigint,
      $7::bigint,
      $8::bigint
    )

  `, [

    reservation.roundId,

    reservation.requestId,

    reservation.uid,

    kind,

    updated.rows[0].version,

    delta.toString(),

    before.toString(),

    after.toString()

  ]);

  return after.toString();

}


/* ==========================================
   PERSISTENT RESERVATION

   Must run inside a transaction.
========================================== */

async function reserveTx(client, data) {

  const {

    roundId,

    requestId,

    uid,

    amount

  } = data;

  ensure(

    typeof roundId === "string" &&

    /^[A-Za-z0-9_-]{1,128}$/.test(roundId),

    "INVALID_ROUND_ID"

  );

  ensure(

    typeof requestId === "string" &&

    /^[A-Za-z0-9_-]{1,128}$/.test(requestId),

    "INVALID_REQUEST_ID"

  );

  ensure(

    ["TEST_A", "TEST_B"].includes(uid),

    "SYNTHETIC_ACCOUNT_REQUIRED"

  );

  ensure(

    typeof amount === "bigint" &&

    amount > 0n &&

    amount <= MAX_BALANCE,

    "INVALID_AMOUNT"

  );


  /* LOCK ROUND FIRST */

  const round = await client.query(`

    SELECT status, expires_at

    FROM ${S}.rounds

    WHERE round_id = $1

    FOR UPDATE

  `, [roundId]);

  ensure(

    round.rowCount === 1,

    "ROUND_NOT_FOUND"

  );


  /* IDEMPOTENCY CHECK */

  const previous = await client.query(`

    SELECT uid, amount, status

    FROM ${S}.reservations

    WHERE round_id = $1

      AND request_id = $2

  `, [

    roundId,

    requestId

  ]);


  if (previous.rowCount > 0) {

    const item = previous.rows[0];

    ensure(

      item.uid === uid &&

      BigInt(item.amount) === amount,

      "REQUEST_ID_CONFLICT"

    );

    return {

      duplicate: true,

      status: item.status

    };

  }


  /* VERIFY ROUND IS STILL OPEN */

  const available = await client.query(`

    SELECT

      status = 'open'

      AND expires_at > clock_timestamp()

      AS available

    FROM ${S}.rounds

    WHERE round_id = $1

  `, [roundId]);

  ensure(

    available.rows[0]?.available === true,

    "ROUND_CLOSED"

  );


  /* STORE DURABLE RESERVATION */

  await client.query(`

    INSERT INTO ${S}.reservations
    (

      round_id,

      request_id,

      uid,

      amount,

      status

    )

    VALUES

    ($1, $2, $3, $4::bigint, 'held')

  `, [

    roundId,

    requestId,

    uid,

    amount.toString()

  ]);


  /* STORE BALANCE CHANGE IN SAME TX */

  const balance = await changeBalance(

    client,

    data,

    "hold",

    -amount

  );

  return {

    duplicate: false,

    status: "held",

    balance

  };

}


function reserve(data) {

  return transaction(

    client => reserveTx(client, data)

  );

}


/* ==========================================
   RECOVER EXPIRED SYNTHETIC ROUND

   Refund only durable reservations.

   failAfterFirst is TEST ONLY.
========================================== */

function recoverRound(
  roundId,
  failAfterFirst = false
) {

  return transaction(async client => {

    /* LOCK ROUND */

    const locked = await client.query(`

      SELECT status

      FROM ${S}.rounds

      WHERE round_id = $1

      FOR UPDATE

    `, [roundId]);

    ensure(

      locked.rowCount === 1,

      "ROUND_NOT_FOUND"

    );


    if (

      locked.rows[0].status === "cancelled"

    ) {

      return {

        duplicate: true,

        refunded: 0,

        status: "cancelled"

      };

    }


    /* CHECK EXPIRATION AFTER LOCK */

    const due = await client.query(`

      SELECT

        expires_at <= clock_timestamp()

        AS expired

      FROM ${S}.rounds

      WHERE round_id = $1

    `, [roundId]);


    if (!due.rows[0].expired) {

      return {

        duplicate: false,

        refunded: 0,

        status: "not_due"

      };

    }


    /* LOCK ALL AFFECTED WALLETS
       IN DETERMINISTIC ORDER */

    await client.query(`

      SELECT uid

      FROM ${S}.wallets

      WHERE uid IN
      (

        SELECT uid

        FROM ${S}.reservations

        WHERE round_id = $1

          AND status = 'held'

      )

      ORDER BY uid COLLATE "C"

      FOR UPDATE

    `, [roundId]);


    /* LOAD DURABLE RESERVATIONS */

    const pending = await client.query(`

      SELECT

        round_id,

        request_id,

        uid,

        amount

      FROM ${S}.reservations

      WHERE round_id = $1

        AND status = 'held'

      ORDER BY

        uid COLLATE "C",

        request_id COLLATE "C"

      FOR UPDATE

    `, [roundId]);

    let refunded = 0;


    for (const item of pending.rows) {

      const reservation = {

        roundId: item.round_id,

        requestId: item.request_id,

        uid: item.uid

      };


      /* REFUND WALLET */

      await changeBalance(

        client,

        reservation,

        "refund",

        BigInt(item.amount)

      );


      /* UPDATE RESERVATION STATUS */

      const updated = await client.query(`

        UPDATE ${S}.reservations

        SET

          status = 'refunded',

          refunded_at = NOW()

        WHERE round_id = $1

          AND request_id = $2

          AND status = 'held'

      `, [

        reservation.roundId,

        reservation.requestId

      ]);

      ensure(

        updated.rowCount === 1,

        "REFUND_STATE_CONFLICT"

      );

      refunded++;


      /* TEST ONLY: SIMULATED FAILURE */

      if (

        failAfterFirst &&

        refunded === 1

      ) {

        ensure(

          false,

          "SIMULATED_RECOVERY_FAILURE"

        );

      }

    }


    /* COMPLETE ROUND CANCELLATION */

    const completed = await client.query(`

      UPDATE ${S}.rounds

      SET

        status = 'cancelled',

        cancelled_at = NOW()

      WHERE round_id = $1

        AND status = 'open'

    `, [roundId]);

    ensure(

      completed.rowCount === 1,

      "ROUND_STATE_CONFLICT"

    );


    return {

      duplicate: false,

      refunded,

      status: "cancelled"

    };

  });

}


/* ==========================================
   BALANCE INSPECTION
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


async function concurrent(jobs) {

  const results = await Promise.allSettled(
    jobs
  );

  return results.map(item => {

    if (item.status === "rejected") {

      throw item.reason;

    }

    return item.value;

  });

}


/* ==========================================
   FULL DATA RECONCILIATION
========================================== */

async function reconcile() {

  /* VERIFY COMPLETE WALLET LEDGER CHAIN */

  const chain = await db.query(`

    WITH ordered AS
    (

      SELECT

        l.uid,

        l.version,

        l.balance_before,

        l.balance_after,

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

      OR balance_before <>

        COALESCE(
          previous_balance,
          opening_balance
        )

  `);

  assert.equal(chain.rows[0].errors, 0);


  /* VERIFY CURRENT WALLET STATE */

  const wallets = await db.query(`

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

    ) l

    ON l.uid = w.uid

    WHERE

      w.coins::numeric <>

        w.opening_balance::numeric +

        COALESCE(l.total_delta, 0)

      OR w.version <>

        COALESCE(l.entries, 0)

  `);

  assert.equal(wallets.rows[0].errors, 0);


  /* VERIFY EACH RESERVATION AND REFUND */

  const reservations = await db.query(`

    SELECT COUNT(*)::integer AS errors

    FROM ${S}.reservations r

    LEFT JOIN ${S}.ledger h

      ON h.round_id = r.round_id

      AND h.request_id = r.request_id

      AND h.kind = 'hold'

    LEFT JOIN ${S}.ledger f

      ON f.round_id = r.round_id

      AND f.request_id = r.request_id

      AND f.kind = 'refund'

    JOIN ${S}.rounds g

      ON g.round_id = r.round_id

    WHERE

      h.delta IS DISTINCT FROM -r.amount

      OR
      (
        r.status = 'refunded'

        AND f.delta IS DISTINCT FROM r.amount
      )

      OR
      (
        r.status = 'held'

        AND f.kind IS NOT NULL
      )

      OR
      (
        g.status = 'cancelled'

        AND r.status <> 'refunded'
      )

      OR
      (
        g.status = 'open'

        AND r.status <> 'held'
      )

  `);

  assert.equal(
    reservations.rows[0].errors,
    0
  );


  /* VERIFY SUPPLY CONSERVATION */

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

        FROM ${S}.reservations

        WHERE status = 'held'

      ) AS pending_total,

      (
        SELECT COUNT(*)::integer

        FROM ${S}.rounds

        WHERE status = 'cancelled'

      ) AS cancelled_rounds,

      (
        SELECT COUNT(*)::integer

        FROM ${S}.reservations

        WHERE status = 'refunded'

      ) AS refunded_reservations,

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
    "[TEST] LEDGER_CHAIN PASS"
  );

  console.log(
    "[TEST] RESERVATION_RECONCILIATION PASS"
  );

  console.log(
    "[TEST] SUPPLY_CONSERVATION PASS"
  );

  return report;

}


/* ==========================================
   CONCURRENT RECOVERY TESTS
========================================== */

async function runTests() {

  const requestA = {

    roundId: "ROUND_001",

    requestId: "hold-a-001",

    uid: "TEST_A",

    amount: 300n

  };


  /* TEST 01 - CONCURRENT DUPLICATES */

  const duplicates = await concurrent(

    Array.from(

      { length: 6 },

      () => reserve(requestA)

    )

  );

  assert.equal(

    duplicates.filter(

      item => !item.duplicate

    ).length,

    1

  );

  assert.equal(

    duplicates.filter(

      item => item.duplicate

    ).length,

    5

  );

  assert.equal(
    await balance("TEST_A"),
    "700"
  );

  console.log(
    "[TEST] DURABLE_RESERVATION PASS"
  );

  console.log(
    "[TEST] CONCURRENT_DUPLICATE PASS"
  );


  /* TEST 02 - REQUEST CONFLICT */

  await assert.rejects(

    reserve({

      ...requestA,

      amount: 999n

    }),

    error =>

      error.code === "REQUEST_ID_CONFLICT"

  );

  console.log(
    "[TEST] REQUEST_CONFLICT PASS"
  );


  /* SECOND SYNTHETIC ACCOUNT */

  await reserve({

    roundId: "ROUND_001",

    requestId: "hold-b-001",

    uid: "TEST_B",

    amount: 200n

  });


  /* UNEXPIRED ROUND */

  await reserve({

    roundId: "ROUND_002",

    requestId: "hold-a-002",

    uid: "TEST_A",

    amount: 100n

  });


  /* TEST 03 - INSUFFICIENT BALANCE */

  await assert.rejects(

    reserve({

      roundId: "ROUND_002",

      requestId: "insufficient-test",

      uid: "TEST_A",

      amount: 10000n

    }),

    error =>

      error.code === "INSUFFICIENT_BALANCE"

  );

  console.log(
    "[TEST] INSUFFICIENT_BALANCE PASS"
  );


  /* TEST 04 - CONNECTION LOSS BEFORE COMMIT */

  const lostClient =

    await db.getPool().connect();

  try {

    await lostClient.query("BEGIN");

    await reserveTx(lostClient, {

      roundId: "ROUND_003",

      requestId: "connection-loss-001",

      uid: "TEST_A",

      amount: 50n

    });

  } finally {

    // Destroy connection without COMMIT.

    lostClient.release(true);

  }


  const lostRecord = await db.query(`

    SELECT COUNT(*)::integer AS total

    FROM ${S}.reservations

    WHERE round_id = 'ROUND_003'

  `);

  assert.equal(
    lostRecord.rows[0].total,
    0
  );


  /* Synchronize with rollback completion */

  await db.query(`

    SELECT uid

    FROM ${S}.wallets

    WHERE uid = 'TEST_A'

    FOR UPDATE

  `);

  assert.equal(
    await balance("TEST_A"),
    "600"
  );

  assert.equal(
    await balance("TEST_B"),
    "300"
  );

  console.log(
    "[TEST] CONNECTION_LOSS_ROLLBACK PASS"
  );


  /* TEST 05 - DO NOT RECOVER ACTIVE ROUND */

  const notDue = await recoverRound(

    "ROUND_002"

  );

  assert.equal(
    notDue.status,
    "not_due"
  );

  assert.equal(
    notDue.refunded,
    0
  );

  console.log(
    "[TEST] ACTIVE_ROUND_PROTECTION PASS"
  );


  /* EXPIRE SYNTHETIC ROUND ONLY */

  await db.query(`

    UPDATE ${S}.rounds

    SET expires_at =

      NOW() - INTERVAL '1 second'

    WHERE round_id = 'ROUND_001'

  `);


  /* TEST 06 - ATOMIC REFUND ROLLBACK */

  await assert.rejects(

    recoverRound("ROUND_001", true),

    error =>

      error.code ===

      "SIMULATED_RECOVERY_FAILURE"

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
    "[TEST] PARTIAL_REFUND_ROLLBACK PASS"
  );


  /* TEST 07 - CONCURRENT RECOVERY */

  const recoveries = await concurrent(

    Array.from(

      { length: 4 },

      () => recoverRound("ROUND_001")

    )

  );

  assert.equal(

    recoveries.reduce(

      (sum, item) => sum + item.refunded,

      0

    ),

    2

  );

  assert.equal(

    recoveries.filter(

      item => item.duplicate

    ).length,

    3

  );

  assert.equal(
    await balance("TEST_A"),
    "900"
  );

  assert.equal(
    await balance("TEST_B"),
    "500"
  );

  console.log(
    "[TEST] CONCURRENT_RECOVERY PASS"
  );


  /* TEST 08 - RECOVERY REPLAY */

  const replay = await recoverRound(

    "ROUND_001"

  );

  assert.equal(replay.duplicate, true);

  assert.equal(replay.refunded, 0);

  console.log(
    "[TEST] REFUND_REPLAY_PROTECTION PASS"
  );


  /* TEST 09 - ORIGINAL REQUEST REPLAY */

  const oldRequest = await reserve(

    requestA

  );

  assert.equal(

    oldRequest.duplicate,

    true

  );

  assert.equal(

    oldRequest.status,

    "refunded"

  );

  console.log(
    "[TEST] POST_REFUND_REQUEST_REPLAY PASS"
  );


  /* TEST 10 - REJECT NEW CLOSED REQUEST */

  await assert.rejects(

    reserve({

      ...requestA,

      requestId: "closed-round-new-request"

    }),

    error => error.code === "ROUND_CLOSED"

  );

  console.log(
    "[TEST] CLOSED_ROUND_PROTECTION PASS"
  );


  /* FINAL VERIFICATION */

  const report = await reconcile();

  assert.equal(report.opening_total, "1500");

  assert.equal(report.wallet_total, "1400");

  assert.equal(report.pending_total, "100");

  assert.equal(report.cancelled_rounds, 1);

  assert.equal(report.refunded_reservations, 2);

  assert.equal(report.ledger_entries, 5);


  console.log(

    "\n[RECOVERY TEST REPORT]"

  );

  console.log(

    JSON.stringify({

      version: VERSION,

      ...report,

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

    /^lsp_round_test_[a-f0-9]{16}$/.test(schema),

    "UNSAFE_SCHEMA_CLEANUP"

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

    "\n[LSP DATABASE V3.0E.2A] TEST START"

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

      "[LSP DATABASE V3.0E.2A] FAILED",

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

      "[LSP DATABASE V3.0E.2A] ALL TESTS PASS"

    );

    console.log(

      "[LSP DATABASE V3.0E.2A] PRODUCTION DATA NOT MODIFIED"

    );

  }

}

main();