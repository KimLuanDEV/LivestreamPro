"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.2

   TRANSACTION REPOSITORY CANDIDATE

   ISOLATED LAB ONLY
   NO PRODUCTION WRITES
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { Pool } = require("pg");

const VERSION = "V3.0I.4C.3G.4D.10B.2";

const DATABASE = "lsp_recovery_lab_v1";

const HOST =
  "dpg-dc654a0u01pc73b8oirg-a";

const MAX = 9007199254740991n;

const ASSETS = Object.freeze([
  "coins",
  "coin_received"
]);

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}

function sha(value) {

  return crypto

    .createHash("sha256")

    .update(value)

    .digest("hex");

}


/* ==========================================
   ISOLATED CONNECTION POOL
========================================== */

function createLabPool() {

  const production = new URL(

    process.env.LSP_DATABASE_URL

  );

  const target = new URL(

    process.env.RESTORE_URL

  );

  ensure(

    target.hostname === HOST &&

    target.hostname !== production.hostname &&

    decodeURIComponent(target.username) ===
      "lsp_restore_user",

    "UNSAFE_LAB_CONFIGURATION"

  );

  const pool = new Pool({

    host: HOST,

    port: 5432,

    database: DATABASE,

    user: "lsp_restore_user",

    password:
      decodeURIComponent(target.password),

    ssl: {

      rejectUnauthorized: false

    },

    max: 4,

    idleTimeoutMillis: 30000,

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout:
      30000,

    application_name:
      "LSP-Transaction-Repository-Lab"

  });

  pool.on("error", () => {

    console.error(
      "[LAB POOL] IDLE_CONNECTION_ERROR"
    );

  });

  return pool;

}


/* ==========================================
   ATOMIC TRANSACTION
========================================== */

async function transaction(pool, work) {

  const client = await pool.connect();

  let commitAttempted = false;

  let discard = false;

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL READ COMMITTED"

    );

    await client.query(

      "SET LOCAL synchronous_commit = on"

    );

    const identity = await client.query(`

      SELECT

        current_database() AS database,

        current_user AS username,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const row = identity.rows[0];

    ensure(

      row.database === DATABASE &&

      row.username === "lsp_restore_user" &&

      row.fsync === "on" &&

      row.tls === true,

      "UNSAFE_TRANSACTION_TARGET"

    );

    const result = await work(client);

    commitAttempted = true;

    await client.query("COMMIT");

    return result;

  } catch (error) {

    if (commitAttempted) {

      discard = true;

      const unknown = new Error(

        "COMMIT_OUTCOME_UNKNOWN"

      );

      unknown.code = "COMMIT_OUTCOME_UNKNOWN";

      throw unknown;

    }

    try {

      await client.query("ROLLBACK");

    } catch {

      discard = true;

    }

    throw error;

  } finally {

    client.release(discard);

  }

}


/* ==========================================
   RUNTIME CANDIDATE SCHEMA

   FIRST INSTALL ONLY
========================================== */

async function createSchema(pool) {

  await transaction(pool, async client => {

    await client.query(`

      CREATE SCHEMA runtime_candidate_v1;

      REVOKE ALL
      ON SCHEMA runtime_candidate_v1
      FROM PUBLIC;


      CREATE TABLE runtime_candidate_v1.wallets (

        uid TEXT PRIMARY KEY

          CHECK (
            uid ~ '^repo-v1-[a-f0-9]{32}$'
          ),

        coins BIGINT NOT NULL DEFAULT 0

          CHECK (
            coins BETWEEN 0 AND 9007199254740991
          ),

        coin_received BIGINT NOT NULL DEFAULT 0

          CHECK (
            coin_received BETWEEN 0
            AND 9007199254740991
          ),

        coin_deposit BIGINT NOT NULL DEFAULT 0

          CHECK (
            coin_deposit BETWEEN 0
            AND 9007199254740991
          ),

        coin_sent BIGINT NOT NULL DEFAULT 0

          CHECK (
            coin_sent BETWEEN 0
            AND 9007199254740991
          ),

        revision BIGINT NOT NULL DEFAULT 0

          CHECK (
            revision BETWEEN 0
            AND 9007199254740991
          )

      );


      CREATE TABLE runtime_candidate_v1.holds (

        uid TEXT NOT NULL

          REFERENCES runtime_candidate_v1.wallets(uid),

        hold_id TEXT NOT NULL,

        asset TEXT NOT NULL

          CHECK (
            asset IN ('coins', 'coin_received')
          ),

        amount BIGINT NOT NULL

          CHECK (
            amount BETWEEN 1 AND 9007199254740991
          ),

        status TEXT NOT NULL

          CHECK (

            status IN (

              'reserved',

              'released',

              'finalized'

            )

          ),

        created_at TIMESTAMPTZ NOT NULL
          DEFAULT clock_timestamp(),

        updated_at TIMESTAMPTZ NOT NULL
          DEFAULT clock_timestamp(),

        PRIMARY KEY(uid, hold_id),

        CHECK (
          hold_id ~ '^[a-z0-9-]{1,80}$'
        )

      );


      CREATE TABLE runtime_candidate_v1.operations (

        uid TEXT NOT NULL,

        request_id TEXT NOT NULL,

        hold_id TEXT NOT NULL,

        action TEXT NOT NULL

          CHECK (

            action IN (

              'reserve',

              'release',

              'finalize'

            )

          ),

        payload_sha256 TEXT NOT NULL

          CHECK (
            payload_sha256 ~ '^[a-f0-9]{64}$'
          ),

        receipt JSONB NOT NULL

          CHECK (
            jsonb_typeof(receipt) = 'object'
          ),

        created_at TIMESTAMPTZ NOT NULL
          DEFAULT clock_timestamp(),

        PRIMARY KEY(uid, request_id),

        UNIQUE(uid, request_id, action),

        FOREIGN KEY(uid, hold_id)

          REFERENCES runtime_candidate_v1.holds(

            uid, hold_id

          ),

        CHECK (
          request_id ~ '^[a-z0-9-]{1,80}$'
        )

      );


      CREATE TABLE runtime_candidate_v1.ledger (

        uid TEXT NOT NULL,

        revision BIGINT NOT NULL

          CHECK (
            revision BETWEEN 1
            AND 9007199254740991
          ),

        request_id TEXT NOT NULL,

        action TEXT NOT NULL,

        asset TEXT NOT NULL

          CHECK (
            asset IN ('coins', 'coin_received')
          ),

        delta BIGINT NOT NULL,

        balance_before BIGINT NOT NULL

          CHECK (
            balance_before BETWEEN 0
            AND 9007199254740991
          ),

        balance_after BIGINT NOT NULL

          CHECK (
            balance_after BETWEEN 0
            AND 9007199254740991
          ),

        created_at TIMESTAMPTZ NOT NULL
          DEFAULT clock_timestamp(),

        PRIMARY KEY(uid, revision),

        UNIQUE(uid, request_id),

        FOREIGN KEY(uid, request_id, action)

          REFERENCES runtime_candidate_v1.operations(

            uid, request_id, action

          ),

        CHECK (

          balance_after - balance_before = delta

        ),

        CHECK (

          (action = 'reserve' AND delta < 0)

          OR

          (action = 'release' AND delta > 0)

          OR

          (action = 'finalize' AND delta = 0)

        )

      );


      CREATE INDEX runtime_candidate_pending_holds

      ON runtime_candidate_v1.holds(uid, created_at)

      WHERE status = 'reserved';


      REVOKE ALL

      ON ALL TABLES IN SCHEMA runtime_candidate_v1

      FROM PUBLIC;

    `);

  });

  pass("RUNTIME_CANDIDATE_SCHEMA_CREATED");

}


/* ==========================================
   REQUEST VALIDATION
========================================== */

function validateUid(uid) {

  ensure(

    typeof uid === "string" &&

    /^repo-v1-[a-f0-9]{32}$/.test(uid),

    "SYNTHETIC_UID_REQUIRED"

  );

}

function validateId(id) {

  ensure(

    typeof id === "string" &&

    /^[a-z0-9-]{1,80}$/.test(id),

    "INVALID_REQUEST_ID"

  );

}

function parseAmount(value) {

  ensure(

    typeof value === "string" &&

    /^[1-9][0-9]{0,15}$/.test(value),

    "INVALID_AMOUNT"

  );

  const amount = BigInt(value);

  ensure(

    amount > 0n &&

    amount <= MAX,

    "AMOUNT_OUT_OF_RANGE"

  );

  return amount;

}


/* ==========================================
   LOCK WALLET BEFORE ALL OPERATIONS
========================================== */

async function lockWallet(client, uid) {

  const result = await client.query(`

    SELECT

      coins::text,

      coin_received::text,

      coin_deposit::text,

      coin_sent::text,

      revision::text

    FROM runtime_candidate_v1.wallets

    WHERE uid = $1

    FOR UPDATE

  `, [uid]);

  ensure(

    result.rowCount === 1,

    "WALLET_NOT_FOUND"

  );

  return result.rows[0];

}


/* ==========================================
   TRANSACTION REPOSITORY
========================================== */

function createRepository(pool) {

  async function execute(input) {

    const {

      uid,

      requestId,

      action,

      holdId,

      asset = null,

      amount = null

    } = input;

    validateUid(uid);

    validateId(requestId);

    validateId(holdId);

    ensure(

      ["reserve", "release", "finalize"]
        .includes(action),

      "INVALID_ACTION"

    );

    if (action === "reserve") {

      ensure(

        ASSETS.includes(asset) &&

        requestId === holdId,

        "INVALID_RESERVE_REQUEST"

      );

      parseAmount(amount);

    } else {

      ensure(

        asset === null &&

        amount === null &&

        requestId !== holdId,

        "INVALID_TERMINAL_REQUEST"

      );

    }

    /*
     * Same request ID must always carry
     * the same operation payload.
     */

    const payloadHash = sha(

      JSON.stringify([

        action,

        uid,

        requestId,

        holdId,

        asset,

        amount

      ])

    );

    return transaction(pool, async client => {

      const wallet = await lockWallet(

        client,

        uid

      );


      /* ====================================
         IMMUTABLE OPERATION RECEIPT
      ==================================== */

      const existing = await client.query(`

        SELECT

          payload_sha256,

          receipt

        FROM runtime_candidate_v1.operations

        WHERE uid = $1

        AND request_id = $2

      `, [uid, requestId]);

      if (existing.rowCount) {

        const old = existing.rows[0];

        ensure(

          old.payload_sha256 === payloadHash,

          "REQUEST_PAYLOAD_CONFLICT"

        );

        return {

          reused: true,

          receipt: old.receipt

        };

      }


      /* ====================================
         LOAD OR CREATE HOLD
      ==================================== */

      let selectedAsset;

      let value;

      let status;

      let delta;

      if (action === "reserve") {

        selectedAsset = asset;

        value = parseAmount(amount);

        delta = -value;

        status = "reserved";

        ensure(

          BigInt(wallet[selectedAsset]) >= value,

          "INSUFFICIENT_BALANCE"

        );

        await client.query(`

          INSERT INTO runtime_candidate_v1.holds (

            uid, hold_id, asset, amount, status

          )

          VALUES ($1, $2, $3, $4, 'reserved')

        `, [

          uid,

          holdId,

          selectedAsset,

          value.toString()

        ]);

      } else {

        const result = await client.query(`

          SELECT

            asset,

            amount::text,

            status

          FROM runtime_candidate_v1.holds

          WHERE uid = $1

          AND hold_id = $2

          FOR UPDATE

        `, [uid, holdId]);

        ensure(

          result.rowCount === 1,

          "HOLD_NOT_FOUND"

        );

        const hold = result.rows[0];

        ensure(

          hold.status === "reserved",

          "HOLD_ALREADY_TERMINAL"

        );

        selectedAsset = hold.asset;

        value = parseAmount(hold.amount);

        delta = action === "release"

          ? value

          : 0n;

        status = action === "release"

          ? "released"

          : "finalized";

        const updated = await client.query(`

          UPDATE runtime_candidate_v1.holds

          SET

            status = $3,

            updated_at = clock_timestamp()

          WHERE uid = $1

          AND hold_id = $2

          AND status = 'reserved'

        `, [uid, holdId, status]);

        ensure(

          updated.rowCount === 1,

          "HOLD_TRANSITION_FAILED"

        );

      }


      /* ====================================
         CALCULATE EXACT INTEGER BALANCE
      ==================================== */

      ensure(

        ASSETS.includes(selectedAsset),

        "INVALID_WALLET_ASSET"

      );

      const before = BigInt(

        wallet[selectedAsset]

      );

      const after = before + delta;

      const revision =

        BigInt(wallet.revision) + 1n;

      ensure(

        after >= 0n &&

        after <= MAX &&

        revision <= MAX,

        "WALLET_RANGE_ERROR"

      );


      /* ====================================
         UPDATE WALLET

         Identifier comes from fixed allowlist.
      ==================================== */

      const update = await client.query(`

        UPDATE runtime_candidate_v1.wallets

        SET

          ${selectedAsset} = $2,

          revision = $3

        WHERE uid = $1

      `, [

        uid,

        after.toString(),

        revision.toString()

      ]);

      ensure(

        update.rowCount === 1,

        "WALLET_UPDATE_FAILED"

      );


      /* ====================================
         STORE IMMUTABLE RECEIPT
      ==================================== */

      const receipt = {

        requestId,

        holdId,

        action,

        asset: selectedAsset,

        amount: value.toString(),

        status,

        balance: after.toString(),

        revision: revision.toString()

      };

      await client.query(`

        INSERT INTO runtime_candidate_v1.operations (

          uid,

          request_id,

          hold_id,

          action,

          payload_sha256,

          receipt

        )

        VALUES ($1, $2, $3, $4, $5, $6::jsonb)

      `, [

        uid,

        requestId,

        holdId,

        action,

        payloadHash,

        JSON.stringify(receipt)

      ]);


      /* ====================================
         STORE LEDGER IN SAME TRANSACTION
      ==================================== */

      await client.query(`

        INSERT INTO runtime_candidate_v1.ledger (

          uid,

          revision,

          request_id,

          action,

          asset,

          delta,

          balance_before,

          balance_after

        )

        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)

      `, [

        uid,

        revision.toString(),

        requestId,

        action,

        selectedAsset,

        delta.toString(),

        before.toString(),

        after.toString()

      ]);

      return {

        reused: false,

        receipt

      };

    });

  }


  /* ======================================
     PUBLIC REPOSITORY METHODS

     INTERNAL LAB USE ONLY
  ====================================== */

  return Object.freeze({

    reserve(uid, requestId, asset, amount) {

      return execute({

        uid,

        requestId,

        holdId: requestId,

        action: "reserve",

        asset,

        amount

      });

    },

    release(uid, requestId, holdId) {

      return execute({

        uid,

        requestId,

        holdId,

        action: "release"

      });

    },

    finalize(uid, requestId, holdId) {

      return execute({

        uid,

        requestId,

        holdId,

        action: "finalize"

      });

    }

  });

}


/* ==========================================
   INDEPENDENT LAB STATE READER
========================================== */

async function inspect(pool, uid) {

  validateUid(uid);

  return transaction(pool, async client => {

    const wallet = await lockWallet(

      client,

      uid

    );

    const holds = await client.query(`

      SELECT

        hold_id,

        asset,

        amount::text,

        status

      FROM runtime_candidate_v1.holds

      WHERE uid = $1

      ORDER BY hold_id COLLATE "C"

    `, [uid]);

    const ledger = await client.query(`

      SELECT

        revision::text,

        request_id,

        action,

        asset,

        delta::text,

        balance_before::text,

        balance_after::text

      FROM runtime_candidate_v1.ledger

      WHERE uid = $1

      ORDER BY

        runtime_candidate_v1.ledger.revision

    `, [uid]);

    const operations = await client.query(`

      SELECT

        request_id,

        hold_id,

        action,

        receipt

      FROM runtime_candidate_v1.operations

      WHERE uid = $1

      ORDER BY request_id COLLATE "C"

    `, [uid]);

    return {

      wallet,

      holds: holds.rows,

      ledger: ledger.rows,

      operations: operations.rows

    };

  });

}


/* ==========================================
   VERIFY COMPLETE LEDGER CHAINS
========================================== */

function reconcile(state) {

  const balances = {

    coins: 1000n,

    coin_received: 500n

  };

  let revision = 0n;

  const operations = new Map(

    state.operations.map(op => [

      op.request_id,

      op

    ])

  );

  const holds = new Map(

    state.holds.map(hold => [

      hold.hold_id,

      hold

    ])

  );

  const transitions = new Map();

  for (const row of state.ledger) {

    revision++;

    assert.equal(

      BigInt(row.revision),

      revision

    );

    const op = operations.get(

      row.request_id

    );

    assert.ok(op);

    const hold = holds.get(op.hold_id);

    assert.ok(hold);

    assert.equal(row.action, op.action);

    assert.equal(row.asset, hold.asset);

    assert.equal(

      BigInt(row.balance_before),

      balances[row.asset]

    );

    balances[row.asset] += BigInt(

      row.delta

    );

    assert.equal(

      balances[row.asset],

      BigInt(row.balance_after)

    );

    const amount = BigInt(hold.amount);

    if (row.action === "reserve") {

      assert.equal(row.request_id, hold.hold_id);

      assert.equal(BigInt(row.delta), -amount);

      assert.ok(!transitions.has(hold.hold_id));

      transitions.set(hold.hold_id, "reserved");

    } else {

      assert.equal(

        transitions.get(hold.hold_id),

        "reserved"

      );

      assert.equal(

        BigInt(row.delta),

        row.action === "release"
          ? amount
          : 0n

      );

      transitions.set(

        hold.hold_id,

        row.action === "release"
          ? "released"
          : "finalized"

      );

    }

    assert.deepEqual(op.receipt, {

      requestId: row.request_id,

      holdId: hold.hold_id,

      action: row.action,

      asset: row.asset,

      amount: hold.amount,

      status: transitions.get(hold.hold_id),

      balance: row.balance_after,

      revision: row.revision

    });

  }

  assert.equal(

    state.operations.length,

    state.ledger.length

  );

  assert.equal(

    BigInt(state.wallet.revision),

    revision

  );

  assert.equal(

    BigInt(state.wallet.coins),

    balances.coins

  );

  assert.equal(

    BigInt(state.wallet.coin_received),

    balances.coin_received

  );

  for (const hold of state.holds) {

    assert.equal(

      transitions.get(hold.hold_id),

      hold.status

    );

  }

  pass("COMPLETE_REVISION_LEDGER_CHAIN");

  pass("IMMUTABLE_RECEIPT_RECONCILIATION");

  pass("HOLD_STATE_TRANSITION_RECONCILIATION");

}


/* ==========================================
   REPOSITORY INTEGRATION TEST
========================================== */

async function main() {

  ensure(

    process.argv.length === 3 &&

    process.argv[2] === "--test",

    "INVALID_MODE"

  );

  const pool = createLabPool();

  try {

    await createSchema(pool);

    const repository = createRepository(pool);

    const uid = "repo-v1-" +

      crypto.randomBytes(16).toString("hex");

    await transaction(pool, async client => {

      await client.query(`

        INSERT INTO runtime_candidate_v1.wallets (

          uid,

          coins,

          coin_received,

          coin_deposit,

          coin_sent

        )

        VALUES ($1, 1000, 500, 2000, 100)

      `, [uid]);

    });

    pass("SYNTHETIC_DUAL_BALANCE_WALLET");


    /* TEST 1: Concurrent duplicate reserve */

    const duplicates = await Promise.all([

      repository.reserve(

        uid, "hold-a", "coins", "300"

      ),

      repository.reserve(

        uid, "hold-a", "coins", "300"

      )

    ]);

    assert.equal(

      duplicates.filter(x => !x.reused).length,

      1

    );

    assert.deepEqual(

      duplicates[0].receipt,

      duplicates[1].receipt

    );

    const originalReceipt = duplicates[0].receipt;

    pass("CONCURRENT_RESERVE_IDEMPOTENCY");


    /* TEST 2: Reject conflicting payload */

    await assert.rejects(

      repository.reserve(

        uid, "hold-a", "coins", "301"

      ),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    await assert.rejects(

      repository.reserve(

        uid, "hold-a", "coin_received", "300"

      ),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    pass("PAYLOAD_AND_ASSET_CONFLICT_REJECTED");


    /* TEST 3: Concurrent release */

    const releases = await Promise.all([

      repository.release(

        uid, "release-a", "hold-a"

      ),

      repository.release(

        uid, "release-a", "hold-a"

      )

    ]);

    assert.equal(

      releases.filter(x => !x.reused).length,

      1

    );

    assert.deepEqual(

      releases[0].receipt,

      releases[1].receipt

    );

    pass("CONCURRENT_RELEASE_IDEMPOTENCY");


    /* TEST 4: Original receipt must not change */

    const originalRetry = await repository.reserve(

      uid, "hold-a", "coins", "300"

    );

    assert.equal(originalRetry.reused, true);

    assert.deepEqual(

      originalRetry.receipt,

      originalReceipt

    );

    pass("ORIGINAL_RECEIPT_PRESERVED");


    /* TEST 5: Separate received balance */

    await repository.reserve(

      uid, "hold-b", "coin_received", "100"

    );

    let state = await inspect(pool, uid);

    assert.equal(state.wallet.coins, "1000");

    assert.equal(state.wallet.coin_received, "400");

    pass("WALLET_ASSET_ISOLATION");


    /* TEST 6: Finalize without another debit */

    const finalized = await repository.finalize(

      uid, "finalize-b", "hold-b"

    );

    assert.equal(

      finalized.receipt.status,

      "finalized"

    );

    const finalizedRetry = await repository.finalize(

      uid, "finalize-b", "hold-b"

    );

    assert.equal(finalizedRetry.reused, true);

    assert.deepEqual(

      finalizedRetry.receipt,

      finalized.receipt

    );

    await assert.rejects(

      repository.release(

        uid, "invalid-release-b", "hold-b"

      ),

      { code: "HOLD_ALREADY_TERMINAL" }

    );

    pass("FINALIZED_HOLD_PROTECTION");


    /* TEST 7: Concurrent overspending */

    const competing = await Promise.allSettled([

      repository.reserve(

        uid, "hold-c", "coins", "700"

      ),

      repository.reserve(

        uid, "hold-d", "coins", "700"

      )

    ]);

    const successful = competing.filter(

      x => x.status === "fulfilled"

    );

    const rejected = competing.filter(

      x => x.status === "rejected"

    );

    assert.equal(successful.length, 1);

    assert.equal(rejected.length, 1);

    assert.equal(

      rejected[0].reason.code,

      "INSUFFICIENT_BALANCE"

    );

    pass("CONCURRENT_OVERSPEND_PREVENTED");

    const winningHold =

      successful[0].value.receipt.holdId;

    await repository.release(

      uid,

      "release-final",

      winningHold

    );


    /* TEST 8: Exact final reconciliation */

    state = await inspect(pool, uid);

    reconcile(state);

    assert.equal(state.wallet.coins, "1000");

    assert.equal(state.wallet.coin_received, "400");

    assert.equal(state.wallet.coin_deposit, "2000");

    assert.equal(state.wallet.coin_sent, "100");

    assert.equal(state.wallet.revision, "6");

    assert.equal(state.holds.length, 3);

    assert.equal(state.operations.length, 6);

    assert.equal(state.ledger.length, 6);

    assert.equal(

      state.holds.filter(

        h => h.status === "reserved"

      ).length,

      0

    );

    assert.equal(

      state.holds.filter(

        h => h.status === "released"

      ).length,

      2

    );

    assert.equal(

      state.holds.filter(

        h => h.status === "finalized"

      ).length,

      1

    );

    pass("FINAL_DUAL_BALANCE_RECONCILIATION");

    pass("DEPOSIT_AND_SENT_COUNTERS_PRESERVED");


    console.log(

      "\n[TRANSACTION REPOSITORY REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      targetDatabase: DATABASE,

      schema: "runtime_candidate_v1",

      syntheticAccounts: 1,

      candidateTables: 4,

      wallet: state.wallet,

      holdRecords: state.holds.length,

      pendingHolds: 0,

      releasedHolds: 2,

      finalizedHolds: 1,

      operationRecords:
        state.operations.length,

      ledgerRecords:
        state.ledger.length,

      ledgerChainVerified: true,

      immutableReceiptsVerified: true,

      assetIsolationVerified: true,

      duplicateDebitPrevented: true,

      duplicateCreditPrevented: true,

      overspendPrevented: true,

      terminalStateProtected: true,

      productionSchemaModified: false,

      productionDataModified: false,

      jsonFilesModified: false,

      runtimeIntegrated: false,

      productionCutover: false,

      status:

        "PASS_TRANSACTION_REPOSITORY_CANDIDATE"

    }, null, 2));

  } finally {

    await pool.end();

  }

}

if (require.main === module) {

  main().catch(error => {

    process.exitCode = 1;

    console.error(

      "[TRANSACTION REPOSITORY] FAILED",

      error.code || error.name || "UNKNOWN"

    );

  });

}