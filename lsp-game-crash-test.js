"use strict";

/* ==========================================
   LIVESTREAM PRO GAME CRASH PROTECTION

   V3.0I.4C.3G.4D.10B.20

   RECOVERY LAB ONLY
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { fork } = require("node:child_process");

const runtime = require(
  "./lsp-runtime-transaction"
);

const VERSION = "V3.0I.4C.3G.4D.10B.20";

const CHECKPOINTS = [

  "AFTER_OPERATION",

  "AFTER_WALLET",

  "AFTER_LEDGER",

  "AFTER_HOLD",

  "AFTER_COMMIT"

];

const sleep = ms =>
  new Promise(resolve =>
    setTimeout(resolve, ms)
  );

const uid = () =>
  "runtime-v6-" +
  crypto.randomBytes(16).toString("hex");

const sha = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");


/* ==========================================
   LAB IDENTITY GUARD
========================================== */

async function verifyLab(pool) {

  await runtime.transaction(
    pool,
    async client => {

      const result = await client.query(`
        SELECT current_database() AS db
      `);

      assert.equal(
        result.rows[0].db,
        "lsp_recovery_lab_v1"
      );

    }
  );

}


/* ==========================================
   CREATE SYNTHETIC ROUND
========================================== */

async function createFixture(pool, game) {

  const alice = uid();
  const bob = uid();

  await runtime.transaction(
    pool,
    async client => {

      for (const [id, coins] of [
        [alice, 1000],
        [bob, 500]
      ]) {

        await client.query(`
          INSERT INTO lsp_accounts.profiles(uid)
          VALUES ($1)
        `, [id]);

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
            $1,$2,0,0,0,
            $2,0,0,0,0
          )
        `, [id, coins]);

      }

    }
  );

  const roundId = crypto.randomUUID();

  const nonce = crypto.randomBytes(32)
    .toString("hex");

  const winningSelection = "lab-a";

  const settlementCommitment =
    sha(JSON.stringify([
      "game.lab.result.v1",
      roundId,
      winningSelection,
      nonce
    ]));

  await game.openRound({

    roundId,

    game: "time-race",

    bettingMs: 10000,

    roundMs: 11000,

    settlementCommitment

  });

  for (const [id, selection, amount] of [

    [alice, "lab-a", "100"],

    [alice, "lab-b", "200"],

    [bob, "lab-a", "50"]

  ]) {

    await game.reserveBet({

      uid: id,

      roundId,

      requestId: crypto.randomUUID(),

      selection,

      amount

    });

  }

  const deadline = Date.now() + 30000;

  while (true) {

    const state =
      await game.getRound(roundId);

    if (state.status === "expired") break;

    assert.ok(
      Date.now() < deadline,
      "Synthetic round deadline exceeded"
    );

    await sleep(250);

  }

  await game.recordRoundResult({

    roundId,

    winningSelection,

    nonce

  });

  return {

    roundId,

    alice,

    bob,

    uids: [alice, bob]

  };

}


/* ==========================================
   COMPLETE DATABASE SNAPSHOT
========================================== */

async function snapshot(pool, fixture) {

  return runtime.transaction(
    pool,
    async client => {

      // Wait for previous settlement lock
      // to be released after worker crash.

      await client.query(`

        SELECT pg_advisory_xact_lock(
          hashtextextended($1, 0)
        )

      `, [
        JSON.stringify([
          "game:round:" + fixture.roundId,
          "open"
        ])
      ]);

      const wallets = await client.query(`

        SELECT to_jsonb(w) AS data

        FROM lsp_runtime.wallets w

        WHERE w.uid = ANY($1::text[])

        ORDER BY w.uid COLLATE "C"

      `, [fixture.uids]);

      const holds = await client.query(`

        SELECT to_jsonb(h) AS data

        FROM lsp_runtime.holds h

        WHERE h.uid = ANY($1::text[])

        ORDER BY
          h.uid COLLATE "C",
          h.hold_id COLLATE "C"

      `, [fixture.uids]);

      const ledger = await client.query(`

        SELECT to_jsonb(l) AS data

        FROM lsp_runtime.ledger l

        WHERE l.uid = ANY($1::text[])

        ORDER BY
          l.uid COLLATE "C",
          l.revision

      `, [fixture.uids]);

      const operations = await client.query(`

        SELECT to_jsonb(o) AS data

        FROM lsp_runtime.operations o

        WHERE o.receipt->>'roundId' = $1

        ORDER BY o.operation_id

      `, [fixture.roundId]);

      return {

        wallets: wallets.rows.map(r => r.data),

        holds: holds.rows.map(r => r.data),

        ledger: ledger.rows.map(r => r.data),

        operations:
          operations.rows.map(r => r.data)

      };

    }
  );

}


/* ==========================================
   WORKER SQL CHECKPOINT DETECTOR
========================================== */

function detectCheckpoint(sql) {

  const normalized = sql
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

  if (
    normalized.startsWith(
      "insert into lsp_runtime.operations"
    )
  ) {
    return "AFTER_OPERATION";
  }

  if (
    normalized.startsWith(
      "update lsp_runtime.wallets"
    )
  ) {
    return "AFTER_WALLET";
  }

  if (
    normalized.startsWith(
      "insert into lsp_runtime.ledger"
    )
  ) {
    return "AFTER_LEDGER";
  }

  if (
    normalized.startsWith(
      "update lsp_runtime.holds"
    )
  ) {
    return "AFTER_HOLD";
  }

  if (normalized === "commit") {
    return "AFTER_COMMIT";
  }

  return null;

}


/* ==========================================
   ISOLATED CHILD PROCESS
========================================== */

async function worker(roundId, checkpoint) {

  assert.ok(
    CHECKPOINTS.includes(checkpoint)
  );

  assert.match(
    roundId,
    /^[a-f0-9-]{36}$/
  );

  assert.ok(
    typeof process.send === "function",
    "Worker requires IPC parent"
  );

  const pool = runtime.createLabPool();

  try {

    await verifyLab(pool);

    const originalConnect =
      pool.connect.bind(pool);

    pool.connect = async function (...args) {

      const client =
        await originalConnect(...args);

      const originalQuery =
        client.query.bind(client);

      client.query = async function (...queryArgs) {

        // Execute actual PostgreSQL query first.

        const result =
          await originalQuery(...queryArgs);

        const query = queryArgs[0];

        const sql =
          typeof query === "string"

            ? query

            : query?.text || "";

        if (
          detectCheckpoint(sql) === checkpoint
        ) {

          await new Promise((resolve, reject) => {

            process.send({

              type: "checkpoint",

              checkpoint,

              roundId

            }, error => {

              if (error) reject(error);
              else resolve();

            });

          });

          // Parent must SIGKILL this worker.
          // Never return to the Repository.

          await new Promise(() => {});

        }

        return result;

      };

      return client;

    };

    const repo =
      runtime.createRepository(pool);

    await repo.gameRuntime.settleRound(
      roundId
    );

    throw new Error(
      "EXPECTED_CRASH_CHECKPOINT_NOT_REACHED"
    );

  } finally {

    await pool.end();

  }

}


/* ==========================================
   KILL ONLY THE SYNTHETIC CHILD PROCESS
========================================== */

function crashAt(roundId, checkpoint) {

  return new Promise((resolve, reject) => {

    const child = fork(

      __filename,

      ["--worker", roundId, checkpoint],

      {

        stdio: [
          "ignore",
          "inherit",
          "inherit",
          "ipc"
        ]

      }

    );

    let reached = false;
    let timedOut = false;

    const timeout = setTimeout(() => {

      timedOut = true;

      child.kill("SIGKILL");

    }, 30000);

    child.on("message", message => {

      if (

        message?.type === "checkpoint" &&

        message.checkpoint === checkpoint &&

        message.roundId === roundId

      ) {

        reached = true;

        child.kill("SIGKILL");

      }

    });

    child.once("error", error => {

      clearTimeout(timeout);

      child.kill("SIGKILL");

      reject(error);

    });

    child.once("exit", (code, signal) => {

      clearTimeout(timeout);

      try {

        assert.equal(
          timedOut,
          false,
          "Worker checkpoint timed out"
        );

        assert.equal(
          reached,
          true,
          "Worker exited before checkpoint"
        );

        assert.equal(signal, "SIGKILL");

        resolve();

      } catch (error) {

        reject(error);

      }

    });

  });

}


/* ==========================================
   VERIFY FINAL BALANCES AND LEDGER
========================================== */

async function verifyFinal(
  pool,
  repo,
  fixture,
  receipt
) {

  const alice =
    await repo.getWallet(fixture.alice);

  const bob =
    await repo.getWallet(fixture.bob);

  assert.equal(alice.coins, "900");
  assert.equal(bob.coins, "550");

  assert.equal(alice.revision, "3");
  assert.equal(bob.revision, "2");

  const state =
    await repo.gameRuntime.getRound(
      fixture.roundId
    );

  assert.equal(state.status, "settled");
  assert.equal(state.reservedCount, 0);
  assert.equal(state.reservedCoins, "0");

  assert.equal(receipt.totalReserved, "350");
  assert.equal(receipt.totalPayout, "300");
  assert.equal(receipt.finalizedHolds, 3);

  const final = await snapshot(
    pool,
    fixture
  );

  assert.equal(final.wallets.length, 2);
  assert.equal(final.holds.length, 3);
  assert.equal(final.ledger.length, 5);

  assert.ok(

    final.holds.every(row =>

      row.status === "finalized" &&

      row.terminal_operation_id ===
        receipt.operationId

    )

  );

  const settlements = final.operations.filter(
    row =>
      row.operation_type ===
        "game.round.settle"
  );

  assert.equal(settlements.length, 1);

  assert.deepEqual(

    final.ledger
      .filter(row => row.uid === fixture.alice)
      .map(row => String(row.delta)),

    ["-100", "-200", "200"]

  );

  assert.deepEqual(

    final.ledger
      .filter(row => row.uid === fixture.bob)
      .map(row => String(row.delta)),

    ["-50", "100"]

  );

  return final;

}


/* ==========================================
   MAIN CRASH TEST
========================================== */

async function main() {

  const pool = runtime.createLabPool();

  let rollbackVerified = 0;
  let committedRecoveryVerified = 0;

  try {

    await verifyLab(pool);

    assert.equal(
      require("./lsp-wallet-authority")
        .status().jsonAuthoritative,
      true
    );

    const repo =
      runtime.createRepository(pool);

    const game = repo.gameRuntime;

    assert.ok(game);

    const unfinished =
      await game.listUnfinished(500);

    assert.equal(

      unfinished.length,

      0,

      "Unfinished lab rounds require review"

    );

    console.log("[CHECK] RECOVERY_LAB_GUARD PASS");

    for (const checkpoint of CHECKPOINTS) {

      const fixture =
        await createFixture(pool, game);

      const before = await snapshot(
        pool,
        fixture
      );

      assert.equal(before.ledger.length, 3);

      console.log(JSON.stringify({

        checkpoint,

        roundId: fixture.roundId,

        status: "CRASH_TEST_STARTED"

      }));

      await crashAt(
        fixture.roundId,
        checkpoint
      );

      const after = await snapshot(
        pool,
        fixture
      );

      if (checkpoint !== "AFTER_COMMIT") {

        // All precommit state must be identical.

        assert.deepEqual(after, before);

        const state = await game.getRound(
          fixture.roundId
        );

        assert.equal(
          state.status,
          "result_recorded"
        );

        assert.equal(
          state.reservedCoins,
          "350"
        );

        rollbackVerified++;

      } else {

        // Commit completed before the worker died.

        assert.equal(after.ledger.length, 5);

        const state = await game.getRound(
          fixture.roundId
        );

        assert.equal(
          state.status,
          "settled"
        );

        assert.equal(state.reservedCount, 0);

        committedRecoveryVerified++;

      }

      // Retry the same settlement after crash.

      const recovery = await game.settleRound(
        fixture.roundId
      );

      assert.equal(

        recovery.reused,

        checkpoint === "AFTER_COMMIT"

      );

      const final = await verifyFinal(

        pool,

        repo,

        fixture,

        recovery.receipt

      );

      // One more replay must change nothing.

      const replay = await game.settleRound(
        fixture.roundId
      );

      assert.equal(replay.reused, true);

      assert.deepEqual(
        replay.receipt,
        recovery.receipt
      );

      assert.deepEqual(

        await snapshot(pool, fixture),

        final

      );

      console.log(

        "[CHECK]",

        checkpoint,

        "PASS"

      );

    }

    console.log(JSON.stringify({

      version: VERSION,

      crashScenarios: CHECKPOINTS.length,

      precommitRollbacks:
        rollbackVerified,

      postcommitRecoveries:
        committedRecoveryVerified,

      duplicateSettlements: 0,

      pendingTestHolds: 0,

      productionDataModified: false,

      productionGameActivated: false,

      status:
        "PASS_GAME_SETTLEMENT_CRASH_PROTECTION_V1"

    }, null, 2));

  } finally {

    await pool.end();

  }

}


/* ==========================================
   CLI ENTRYPOINT
========================================== */

const mode = process.argv[2];

const task = mode === "--worker"

  ? worker(
      process.argv[3],
      process.argv[4]
    )

  : mode === "--test"

    ? main()

    : Promise.reject(
        new Error("Use --test")
      );

task.catch(error => {

  process.exitCode = 1;

  console.error(

    "[GAME CRASH TEST] FAILED",

    error.code || error.name,

    error.message

  );

});