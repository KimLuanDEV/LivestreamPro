"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.1

   REAL PROCESS CRASH RECOVERY LAB

   SYNTHETIC DATA ONLY
   NO PRODUCTION WRITES
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { fork } = require("node:child_process");
const { Client } = require("pg");

const VERSION = "V3.0I.4C.3G.4D.10B.1";

const LAB = "lsp_recovery_lab_v1";

const RESTORE_HOST =
  "dpg-dc654a0u01pc73b8oirg-a";

const REQUEST_ID = "crash-recovery-request";

const PHASES = [

  "after-state",

  "after-wallet",

  "after-ledger",

  "after-commit"

];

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


/* ==========================================
   STRICT ISOLATED DATABASE CONFIGURATION
========================================== */

function getConfig() {

  const production = new URL(

    process.env.LSP_DATABASE_URL

  );

  const target = new URL(

    process.env.RESTORE_URL

  );

  ensure(

    target.hostname === RESTORE_HOST &&

    target.hostname !== production.hostname &&

    decodeURIComponent(target.username) ===

      "lsp_restore_user",

    "UNSAFE_RECOVERY_LAB_TARGET"

  );

  return {

    host: RESTORE_HOST,

    port: 5432,

    database: LAB,

    user: "lsp_restore_user",

    password:

      decodeURIComponent(target.password),

    ssl: {

      rejectUnauthorized: false

    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 10000,

    idle_in_transaction_session_timeout: 30000,

    application_name:

      "LSP-Crash-Recovery-Lab"

  };

}

async function connect() {

  const client = new Client(getConfig());

  try {

    await client.connect();

    const result = await client.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const row = result.rows[0];

    ensure(

      row.db === LAB &&

      row.username === "lsp_restore_user" &&

      row.fsync === "on" &&

      row.tls === true,

      "LAB_DATABASE_IDENTITY_FAILED"

    );

    return client;

  } catch (error) {

    await client.end().catch(() => {});

    throw error;

  }

}


/* ==========================================
   ATOMIC TRANSACTION WRAPPER
========================================== */

async function transaction(work) {

  const client = await connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL READ COMMITTED"

    );

    await client.query(

      "SET LOCAL synchronous_commit = on"

    );

    const result = await work(client);

    await client.query("COMMIT");

    return result;

  } catch (error) {

    await client.query("ROLLBACK")

      .catch(() => {});

    throw error;

  } finally {

    await client.end();

  }

}


/* ==========================================
   SYNTHETIC ACCOUNT GUARD
========================================== */

function validateUid(uid) {

  ensure(

    typeof uid === "string" &&

    /^crash-v2-[a-f0-9]{32}$/.test(uid),

    "SYNTHETIC_ACCOUNT_REQUIRED"

  );

}

async function lockWallet(client, uid) {

  const result = await client.query(`

    SELECT coins::text

    FROM recovery_lab.wallets

    WHERE uid = $1

    FOR UPDATE

  `, [uid]);

  ensure(

    result.rowCount === 1,

    "LAB_WALLET_NOT_FOUND"

  );

  return BigInt(result.rows[0].coins);

}


/* ==========================================
   PERSISTENT TRANSACTION STATE ENGINE
========================================== */

async function mutate(

  uid,

  operation,

  amount = 300,

  checkpoint = async () => {}

) {

  validateUid(uid);

  ensure(

    ["reserve", "release"].includes(operation),

    "INVALID_OPERATION"

  );

  ensure(

    Number.isSafeInteger(amount) &&

    amount > 0,

    "INVALID_AMOUNT"

  );

  const result = await transaction(

    async client => {

      /* Always lock wallet first */

      const before = await lockWallet(

        client,

        uid

      );

      const existing = await client.query(`

        SELECT amount::text, status

        FROM recovery_lab.requests

        WHERE uid = $1

        AND request_id = $2

      `, [uid, REQUEST_ID]);

      const request = existing.rows[0];

      let value;

      let delta;

      let after;


      /* ====================================
         RESERVE
      ==================================== */

      if (operation === "reserve") {

        value = BigInt(amount);

        if (request) {

          ensure(

            BigInt(request.amount) === value,

            "REQUEST_PAYLOAD_CONFLICT"

          );

          return {

            reused: true,

            status: request.status

          };

        }

        ensure(

          before >= value,

          "INSUFFICIENT_BALANCE"

        );

        delta = -value;

        after = before + delta;

        await client.query(`

          INSERT INTO recovery_lab.requests

            (uid, request_id, amount, status)

          VALUES ($1, $2, $3, 'reserved')

        `, [

          uid,

          REQUEST_ID,

          value.toString()

        ]);

      } else {

        /* ==================================
           RELEASE
        ================================== */

        ensure(

          request,

          "REQUEST_NOT_FOUND"

        );

        if (request.status === "released") {

          return {

            reused: true,

            status: "released"

          };

        }

        ensure(

          request.status === "reserved",

          "INVALID_REQUEST_STATE"

        );

        value = BigInt(request.amount);

        delta = value;

        after = before + delta;

        ensure(

          after <= 9007199254740991n,

          "BALANCE_OVERFLOW"

        );

        await client.query(`

          UPDATE recovery_lab.requests

          SET status = 'released'

          WHERE uid = $1

          AND request_id = $2

        `, [uid, REQUEST_ID]);

      }


      /* CRASH POINT 1 */

      await checkpoint("after-state");


      /* UPDATE WALLET */

      const updated = await client.query(`

        UPDATE recovery_lab.wallets

        SET coins = $2

        WHERE uid = $1

      `, [

        uid,

        after.toString()

      ]);

      ensure(

        updated.rowCount === 1,

        "WALLET_UPDATE_FAILED"

      );


      /* CRASH POINT 2 */

      await checkpoint("after-wallet");


      /* INSERT LEDGER */

      await client.query(`

        INSERT INTO recovery_lab.ledger (

          uid,

          request_id,

          event,

          delta,

          balance_before,

          balance_after

        )

        VALUES ($1, $2, $3, $4, $5, $6)

      `, [

        uid,

        REQUEST_ID,

        operation,

        delta.toString(),

        before.toString(),

        after.toString()

      ]);


      /* CRASH POINT 3 */

      await checkpoint("after-ledger");


      return {

        reused: false,

        status:

          operation === "reserve"

            ? "reserved"

            : "released"

      };

    }

  );


  /* CRASH POINT 4

     COMMIT already completed.

     No application acknowledgement yet.
  */

  await checkpoint("after-commit");

  return result;

}


/* ==========================================
   INDEPENDENT STATE VERIFICATION
========================================== */

async function readState(uid) {

  return transaction(async client => {

    /*
     * Lock wallet first.
     * Wait for interrupted transaction
     * to release its database locks.
     */

    const coins = await lockWallet(

      client,

      uid

    );

    const requests = await client.query(`

      SELECT

        request_id,

        amount::text,

        status

      FROM recovery_lab.requests

      WHERE uid = $1

      ORDER BY request_id COLLATE "C"

    `, [uid]);

    const ledger = await client.query(`

      SELECT

        request_id,

        event,

        delta::text,

        balance_before::text,

        balance_after::text

      FROM recovery_lab.ledger

      WHERE uid = $1

      ORDER BY

        request_id COLLATE "C",

        event COLLATE "C"

    `, [uid]);

    return {

      balance: coins.toString(),

      requests: requests.rows,

      ledger: ledger.rows

    };

  });

}

function expectedState(stage) {

  if (stage === "initial") {

    return {

      balance: "1000",

      requests: [],

      ledger: []

    };

  }

  const released = stage === "released";

  const reserveRow = {

    request_id: REQUEST_ID,

    event: "reserve",

    delta: "-300",

    balance_before: "1000",

    balance_after: "700"

  };

  const releaseRow = {

    request_id: REQUEST_ID,

    event: "release",

    delta: "300",

    balance_before: "700",

    balance_after: "1000"

  };

  return {

    balance: released ? "1000" : "700",

    requests: [{

      request_id: REQUEST_ID,

      amount: "300",

      status:

        released ? "released" : "reserved"

    }],

    ledger: released

      ? [releaseRow, reserveRow]

      : [reserveRow]

  };

}

async function verifyState(uid, stage) {

  assert.deepEqual(

    await readState(uid),

    expectedState(stage)

  );

}


/* ==========================================
   CHILD PROCESS CRASH WORKER
========================================== */

async function childMain() {

  const [, , , uid, operation, phase] =

    process.argv;

  ensure(

    process.argv.length === 6 &&

    typeof process.send === "function" &&

    PHASES.includes(phase),

    "INVALID_CRASH_WORKER"

  );

  validateUid(uid);

  await mutate(

    uid,

    operation,

    300,

    async currentPhase => {

      if (currentPhase !== phase) {

        return;

      }

      /*
       * Signal the parent that the exact
       * database checkpoint was reached.
       */

      await new Promise((resolve, reject) => {

        process.send({

          type: "checkpoint",

          phase: currentPhase

        }, error => {

          if (error) reject(error);

          else resolve();

        });

      });

      /*
       * Keep process paused until the
       * parent forcibly terminates it.
       */

      await new Promise(() => {

        setInterval(() => {}, 1000);

      });

    }

  );

  throw new Error(

    "EXPECTED_CRASH_POINT_NOT_REACHED"

  );

}


/* ==========================================
   REAL SIGKILL PROCESS INTERRUPTION
========================================== */

function crashAt(uid, operation, phase) {

  validateUid(uid);

  return new Promise((resolve, reject) => {

    const child = fork(

      __filename,

      [

        "--child",

        uid,

        operation,

        phase

      ],

      {

        execArgv: [],

        stdio: [

          "ignore",

          "ignore",

          "ignore",

          "ipc"

        ]

      }

    );

    let reached = false;

    let timedOut = false;

    let childError = null;

    const timeout = setTimeout(() => {

      timedOut = true;

      child.kill("SIGKILL");

    }, 30000);

    child.on("message", message => {

      if (

        !reached &&

        message?.type === "checkpoint" &&

        message.phase === phase

      ) {

        reached = true;

        /*
         * Only kill this synthetic child.
         * Never kill server.js or PostgreSQL.
         */

        child.kill("SIGKILL");

      }

    });

    child.once("error", error => {

      childError = error;

    });

    child.once("close", (code, signal) => {

      clearTimeout(timeout);

      if (

        !timedOut &&

        !childError &&

        reached &&

        code === null &&

        signal === "SIGKILL"

      ) {

        resolve();

      } else {

        reject(new Error(

          "CRASH_CHECKPOINT_FAILED_" +

          operation + "_" + phase

        ));

      }

    });

  });

}


/* ==========================================
   MAIN CRASH RECOVERY TEST SUITE
========================================== */

async function main() {

  ensure(

    process.argv.length === 3 &&

    process.argv[2] === "--test",

    "INVALID_MODE"

  );

  const original = await readState(

    "synthetic-account"

  );

  ensure(

    original.balance === "400" &&

    original.requests.length === 3 &&

    original.ledger.length === 4,

    "PREVIOUS_RECOVERY_LAB_MISMATCH"

  );

  pass("PREVIOUS_RECOVERY_LAB_PRESERVED");

  const uid =

    "crash-v2-" +

    crypto.randomBytes(16).toString("hex");

  await transaction(async client => {

    await client.query(`

      INSERT INTO recovery_lab.wallets

        (uid, coins)

      VALUES ($1, 1000)

    `, [uid]);

  });

  await verifyState(uid, "initial");

  pass("NEW_SYNTHETIC_WALLET");


  /* ======================================
     RESERVE: CRASH BEFORE COMMIT
  ====================================== */

  for (const phase of PHASES.slice(0, 3)) {

    await crashAt(

      uid,

      "reserve",

      phase

    );

    await verifyState(uid, "initial");

    pass(

      "RESERVE_CRASH_" +

      phase.toUpperCase().replace(/-/g, "_")

    );

  }


  /* RESERVE: CRASH AFTER COMMIT */

  await crashAt(

    uid,

    "reserve",

    "after-commit"

  );

  await verifyState(uid, "reserved");

  pass("RESERVE_CRASH_AFTER_COMMIT");


  /* Retry same committed request */

  const reserveRetry = await mutate(

    uid,

    "reserve",

    300

  );

  assert.deepEqual(reserveRetry, {

    reused: true,

    status: "reserved"

  });

  await verifyState(uid, "reserved");

  pass("RESERVE_RETRY_NO_DUPLICATE_DEBIT");


  /* Reject conflicting request payload */

  await assert.rejects(

    mutate(uid, "reserve", 301),

    {

      code: "REQUEST_PAYLOAD_CONFLICT"

    }

  );

  await verifyState(uid, "reserved");

  pass("CONFLICTING_RETRY_REJECTED");


  /* ======================================
     RELEASE: CRASH BEFORE COMMIT
  ====================================== */

  for (const phase of PHASES.slice(0, 3)) {

    await crashAt(

      uid,

      "release",

      phase

    );

    await verifyState(uid, "reserved");

    pass(

      "RELEASE_CRASH_" +

      phase.toUpperCase().replace(/-/g, "_")

    );

  }


  /* RELEASE: CRASH AFTER COMMIT */

  await crashAt(

    uid,

    "release",

    "after-commit"

  );

  await verifyState(uid, "released");

  pass("RELEASE_CRASH_AFTER_COMMIT");


  /* Retry release */

  const releaseRetry = await mutate(

    uid,

    "release"

  );

  assert.deepEqual(releaseRetry, {

    reused: true,

    status: "released"

  });

  await verifyState(uid, "released");

  pass("RELEASE_RETRY_NO_DUPLICATE_CREDIT");


  /* Retry original reserve after release */

  const terminalRetry = await mutate(

    uid,

    "reserve",

    300

  );

  assert.deepEqual(terminalRetry, {

    reused: true,

    status: "released"

  });

  await verifyState(uid, "released");

  pass("TERMINAL_REQUEST_NOT_REOPENED");


  /* Verify original test remains unchanged */

  assert.deepEqual(

    await readState("synthetic-account"),

    original

  );

  pass("ORIGINAL_LAB_DATA_UNCHANGED");

  const final = await readState(uid);

  const ledgerDelta = final.ledger.reduce(

    (sum, item) => sum + BigInt(item.delta),

    0n

  );

  assert.equal(

    1000n + ledgerDelta,

    BigInt(final.balance)

  );

  pass("FINAL_CRASH_LEDGER_RECONCILIATION");


  console.log(

    "\n[REAL PROCESS CRASH RECOVERY REPORT]"

  );

  console.log(JSON.stringify({

    version: VERSION,

    targetDatabase: LAB,

    syntheticAccount: uid,

    initialBalance: "1000",

    finalBalance: final.balance,

    requestRecords: final.requests.length,

    ledgerRecords: final.ledger.length,

    ledgerDelta: ledgerDelta.toString(),

    actualChildProcessKills: 8,

    precommitRollbackTests: 6,

    postcommitRecoveryTests: 2,

    duplicateDebitsApplied: 0,

    duplicateCreditsApplied: 0,

    realProcessCrashTested: true,

    committedRetryVerified: true,

    terminalRequestProtected: true,

    originalLabDataPreserved: true,

    databaseServerCrashTested: false,

    gameSettlementTested: false,

    productionDataModified: false,

    productionSchemaModified: false,

    jsonFilesModified: false,

    productionCutover: false,

    status:

      "PASS_REAL_PROCESS_CRASH_RECOVERY"

  }, null, 2));

}


const worker = process.argv[2] === "--child";

(worker ? childMain() : main())

.catch(error => {

  process.exitCode = 1;

  console.error(

    "[CRASH RECOVERY LAB] FAILED",

    String(error.code || error.message || "UNKNOWN")

      .replace(/[^a-zA-Z0-9_-]/g, "_")

      .slice(0, 100)

  );

  if (worker && process.connected) {

    process.disconnect();

  }

});