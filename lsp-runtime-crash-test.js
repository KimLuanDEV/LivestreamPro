"use strict";

/* ==========================================
   LIVESTREAM PRO RUNTIME CRASH TEST

   V3.0I.4C.3G.4D.10B.9A

   REAL REPOSITORY CRASH RECOVERY
   SYNTHETIC DATA ONLY
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { fork } = require("node:child_process");

const runtime = require("./lsp-runtime-transaction");

const VERSION = "V3.0I.4C.3G.4D.10B.9A";

const PHASES = [
  "after-operation",
  "after-wallet",
  "after-ledger",
  "after-hold",
  "after-commit"
];

const ACTIONS = [
  "request",
  "approve",
  "reject"
];

const AMOUNT = "300";

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

function syntheticUid() {
  return "runtime-v6-" +
    crypto.randomBytes(16).toString("hex");
}


/* ==========================================
   CREATE ISOLATED TEST ACCOUNTS
========================================== */

async function createFixture(pool) {

  const fixture = {
    sender: syntheticUid(),
    recipient: syntheticUid(),

    holdId:
      "crash-" +
      crypto.randomBytes(16).toString("hex")
  };

  await runtime.transaction(pool, async client => {

    for (const [uid, balance] of [

      [fixture.sender, 1000],

      [fixture.recipient, 200]

    ]) {

      await client.query(`

        INSERT INTO lsp_accounts.profiles(uid)
        VALUES ($1)

      `, [uid]);

      await client.query(`

        INSERT INTO lsp_runtime.wallets (

          uid,

          opening_coins,
          opening_received,
          opening_deposit,
          opening_sent,

          coins,
          coin_received,
          coin_deposit,
          coin_sent,

          revision

        )

        VALUES (

          $1,

          $2,500,2000,0,

          $2,500,2000,0,

          0

        )

      `, [uid, balance]);

    }

  });

  return fixture;

}


/* ==========================================
   EXECUTE ORIGINAL REPOSITORY METHODS
========================================== */

function execute(repo, fixture, action) {

  if (action === "request") {

    return repo.requestTransfer({

      fromUid: fixture.sender,

      toUid: fixture.recipient,

      requestId: fixture.holdId,

      amount: AMOUNT

    });

  }

  assert.ok(["approve", "reject"].includes(action));

  return repo.decideTransfer({

    actorUid: "runtime-lab-admin",

    fromUid: fixture.sender,

    holdId: fixture.holdId,

    requestId: action + "-" + fixture.holdId,

    action

  });

}


/* ==========================================
   INDEPENDENT TRANSACTION STATE READER
========================================== */

async function readState(pool, fixture) {

  return runtime.transaction(pool, async client => {

    const uids = [

      fixture.sender,

      fixture.recipient

    ];

    /*
     * Wait for interrupted transactions
     * to finish releasing their row locks.
     */

    const wallets = await client.query(`

      SELECT *

      FROM lsp_runtime.wallets

      WHERE uid = ANY($1::text[])

      ORDER BY uid COLLATE "C"

      FOR UPDATE

    `, [uids]);

    assert.equal(wallets.rowCount, 2);

    const operations = await client.query(`

      SELECT *

      FROM lsp_runtime.operations

      WHERE receipt->>'fromUid' = $1

      ORDER BY operation_id

    `, [fixture.sender]);

    const holds = await client.query(`

      SELECT *

      FROM lsp_runtime.holds

      WHERE uid = $1

      ORDER BY hold_id COLLATE "C"

    `, [fixture.sender]);

    const ledger = await client.query(`

      SELECT *

      FROM lsp_runtime.ledger

      WHERE uid = ANY($1::text[])

      ORDER BY uid COLLATE "C", revision

    `, [uids]);

    return {

      wallets: wallets.rows,

      operations: operations.rows,

      holds: holds.rows,

      ledger: ledger.rows

    };

  });

}


/* ==========================================
   VERIFY EXPECTED FINANCIAL STATE
========================================== */

function verifyState(state, fixture, action) {

  const sender = state.wallets.find(

    row => row.uid === fixture.sender

  );

  const recipient = state.wallets.find(

    row => row.uid === fixture.recipient

  );

  assert.ok(sender && recipient);

  const expected = {

    initial: {
      sender: "1000",
      recipient: "200",
      sent: "0",
      operations: 0,
      ledger: 0,
      holds: 0,
      status: null
    },

    request: {
      sender: "700",
      recipient: "200",
      sent: "0",
      operations: 1,
      ledger: 1,
      holds: 1,
      status: "reserved"
    },

    approve: {
      sender: "700",
      recipient: "500",
      sent: "300",
      operations: 2,
      ledger: 3,
      holds: 1,
      status: "finalized"
    },

    reject: {
      sender: "1000",
      recipient: "200",
      sent: "0",
      operations: 2,
      ledger: 2,
      holds: 1,
      status: "released"
    }

  }[action];

  assert.ok(expected);

  assert.equal(sender.coins, expected.sender);

  assert.equal(recipient.coins, expected.recipient);

  assert.equal(sender.coin_sent, expected.sent);

  assert.equal(recipient.coin_sent, "0");

  for (const wallet of state.wallets) {

    assert.equal(wallet.coin_received, "500");

    assert.equal(wallet.coin_deposit, "2000");

  }

  assert.equal(
    state.operations.length,
    expected.operations
  );

  assert.equal(
    state.ledger.length,
    expected.ledger
  );

  assert.equal(
    state.holds.length,
    expected.holds
  );

  if (expected.holds) {

    assert.equal(
      state.holds[0].status,
      expected.status
    );

    assert.equal(state.holds[0].amount, AMOUNT);

    assert.equal(
      state.holds[0].hold_id,
      fixture.holdId
    );

  }


  /* Verify complete wallet revision chains */

  const assets = {

    coins: "opening_coins",

    coin_received: "opening_received",

    coin_deposit: "opening_deposit",

    coin_sent: "opening_sent"

  };

  for (const wallet of state.wallets) {

    const balances = {};

    for (const [asset, opening] of
      Object.entries(assets)) {

      balances[asset] = BigInt(wallet[opening]);

    }

    let revision = 0n;

    for (const row of state.ledger.filter(

      item => item.uid === wallet.uid

    )) {

      revision++;

      assert.equal(
        BigInt(row.revision),
        revision
      );

      assert.equal(
        balances[row.asset],
        BigInt(row.balance_before)
      );

      balances[row.asset] += BigInt(row.delta);

      assert.equal(
        balances[row.asset],
        BigInt(row.balance_after)
      );

    }

    assert.equal(
      BigInt(wallet.revision),
      revision
    );

    for (const asset of Object.keys(assets)) {

      assert.equal(
        balances[asset],
        BigInt(wallet[asset])
      );

    }

  }


  /* Verify immutable receipts */

  for (const op of state.operations) {

    const rows = state.ledger.filter(

      row => row.operation_id === op.operation_id

    );

    assert.equal(
      rows.length,
      op.receipt.entries.length
    );

    for (const entry of op.receipt.entries) {

      const row = rows.find(item =>

        item.uid === entry.uid &&

        item.asset === entry.asset

      );

      assert.ok(row);

      assert.equal(row.delta, entry.delta);

      assert.equal(row.revision, entry.revision);

      assert.equal(
        row.balance_before,
        entry.balanceBefore
      );

      assert.equal(
        row.balance_after,
        entry.balanceAfter
      );

    }

  }


  /* Transfer value conservation */

  const reserved = state.holds

    .filter(h => h.status === "reserved")

    .reduce(
      (sum, h) => sum + BigInt(h.amount),
      0n
    );

  assert.equal(

    BigInt(sender.coins) +

    BigInt(recipient.coins) +

    reserved,

    1200n

  );

}


/* ==========================================
   SQL CHECKPOINT DETECTION

   TEST PROCESS ONLY
========================================== */

function detectPhase(sql) {

  const normalized = String(sql)

    .trim()

    .replace(/\s+/g, " ")

    .toUpperCase();

  if (
    normalized.startsWith(
      "INSERT INTO LSP_RUNTIME.OPERATIONS"
    )
  ) {
    return "after-operation";
  }

  if (
    normalized.startsWith(
      "UPDATE LSP_RUNTIME.WALLETS"
    )
  ) {
    return "after-wallet";
  }

  if (
    normalized.startsWith(
      "INSERT INTO LSP_RUNTIME.LEDGER"
    )
  ) {
    return "after-ledger";
  }

  if (
    normalized.startsWith(
      "INSERT INTO LSP_RUNTIME.HOLDS"
    ) ||

    normalized.startsWith(
      "UPDATE LSP_RUNTIME.HOLDS"
    )
  ) {
    return "after-hold";
  }

  if (normalized === "COMMIT") {
    return "after-commit";
  }

  return null;

}


/* ==========================================
   CHILD PROCESS - CRASH INJECTION
========================================== */

async function childMain() {

  assert.equal(process.argv.length, 6);

  const fixture = JSON.parse(process.argv[3]);

  const action = process.argv[4];

  const targetPhase = process.argv[5];

  assert.ok(ACTIONS.includes(action));

  assert.ok(PHASES.includes(targetPhase));

  assert.equal(typeof process.send, "function");

  const pool = runtime.createLabPool();

  try {

    /*
     * Wrap the database connection used
     * by the real transaction repository.
     */

    const injectedPool = {

      async connect() {

        const client = await pool.connect();

        return {

          async query(...args) {

            const result = await client.query(
              ...args
            );

            const phase = detectPhase(args[0]);

            if (phase === targetPhase) {

              await new Promise((resolve, reject) => {

                process.send({

                  type: "checkpoint",

                  phase

                }, error => {

                  if (error) reject(error);

                  else resolve();

                });

              });

              /*
               * Wait for parent SIGKILL.
               * Do not commit, rollback or
               * return application acknowledgement.
               */

              await new Promise(() => {

                setInterval(() => {}, 1000);

              });

            }

            return result;

          },

          release(...args) {

            return client.release(...args);

          }

        };

      }

    };

    const repo = runtime.createRepository(
      injectedPool
    );

    await execute(repo, fixture, action);

    throw new Error(
      "EXPECTED_CRASH_CHECKPOINT_NOT_REACHED"
    );

  } finally {

    await pool.end();

  }

}


/* ==========================================
   PARENT PROCESS - REAL SIGKILL
========================================== */

function crashAt(fixture, action, phase) {

  return new Promise((resolve, reject) => {

    const child = fork(

      __filename,

      [
        "--child",

        JSON.stringify(fixture),

        action,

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

    const timer = setTimeout(() => {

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

        child.kill("SIGKILL");

      }

    });

    child.once("error", error => {

      childError = error;

    });

    child.once("close", (code, signal) => {

      clearTimeout(timer);

      if (

        reached &&

        !timedOut &&

        !childError &&

        code === null &&

        signal === "SIGKILL"

      ) {

        resolve();

      } else {

        reject(new Error(

          "CRASH_CHECKPOINT_FAILED_" +

          action + "_" + phase

        ));

      }

    });

  });

}


/* ==========================================
   EXECUTE ONE CRASH SCENARIO
========================================== */

async function runCase(pool, repo, action, phase) {

  const fixture = await createFixture(pool);

  let beforeAction = "initial";

  /*
   * Approve/reject require an existing
   * reserved transfer.
   */

  if (action !== "request") {

    await execute(repo, fixture, "request");

    beforeAction = "request";

  }

  const before = await readState(pool, fixture);

  verifyState(before, fixture, beforeAction);


  /* Force actual child process interruption */

  await crashAt(fixture, action, phase);

  const after = await readState(pool, fixture);


  if (phase === "after-commit") {

    /*
     * Committed transaction must survive.
     */

    verifyState(after, fixture, action);

    const retry = await execute(

      repo,

      fixture,

      action

    );

    assert.equal(retry.reused, true);

    const operation = after.operations.find(

      row =>

        row.operation_id ===

          retry.receipt.operationId

    );

    assert.ok(operation);

    assert.deepEqual(

      retry.receipt,

      operation.receipt

    );

    assert.deepEqual(

      await readState(pool, fixture),

      after

    );

  } else {

    /*
     * All uncommitted changes must rollback,
     * including timestamps and receipts.
     */

    assert.deepEqual(after, before);

    const retry = await execute(

      repo,

      fixture,

      action

    );

    assert.equal(retry.reused, false);

    const committed = await readState(

      pool,

      fixture

    );

    verifyState(committed, fixture, action);

    const duplicate = await execute(

      repo,

      fixture,

      action

    );

    assert.equal(duplicate.reused, true);

    assert.deepEqual(

      duplicate.receipt,

      retry.receipt

    );

    assert.deepEqual(

      await readState(pool, fixture),

      committed

    );

  }

  pass(

    action.toUpperCase() +

    "_" +

    phase.toUpperCase().replace(/-/g, "_")

  );

}


/* ==========================================
   MAIN CRASH TEST SUITE
========================================== */

async function main() {

  assert.equal(process.argv.length, 3);

  assert.equal(process.argv[2], "--test");

  assert.equal(

    runtime.VERSION,

    "V3.0I.4C.3G.4D.10B.8"

  );

  const pool = runtime.createLabPool();

  const repo = runtime.createRepository(pool);

  try {

    let completed = 0;

    for (const action of ACTIONS) {

      for (const phase of PHASES) {

        await runCase(

          pool,

          repo,

          action,

          phase

        );

        completed++;

      }

    }

    assert.equal(completed, 15);

    pass("ALL_CRASH_SCENARIOS_VERIFIED");

    pass("ALL_RETRY_RECEIPTS_VERIFIED");

    pass("ALL_WALLET_LEDGER_CHAINS_VERIFIED");

    pass("ALL_TRANSFER_VALUES_PRESERVED");

    console.log(

      "\n[RUNTIME CRASH PROTECTION REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      targetDatabase:
        "lsp_recovery_lab_v1",

      repositoryVersion:
        runtime.VERSION,

      crashScenarios: completed,

      syntheticAccounts: 30,

      actualChildProcessKills: 15,

      precommitRollbackTests: 12,

      postcommitRecoveryTests: 3,

      duplicateDebitsApplied: 0,

      duplicateCreditsApplied: 0,

      originalRepositoryModified: false,

      walletLedgerChainsVerified: true,

      transferConservationVerified: true,

      retryReceiptsVerified: true,

      databaseServerCrashTested: false,

      productionDataModified: false,

      productionCutover: false,

      status:

        "PASS_RUNTIME_TRANSACTION_CRASH_PROTECTION"

    }, null, 2));

  } finally {

    await pool.end();

  }

}

const child = process.argv[2] === "--child";

(child ? childMain() : main())

.catch(error => {

  process.exitCode = 1;

  console.error(

    "[RUNTIME CRASH TEST] FAILED",

    String(
      error.code ||
      error.message ||
      "UNKNOWN"
    )
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 120)

  );

  if (child && process.connected) {

    process.disconnect();

  }

});