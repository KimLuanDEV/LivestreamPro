"use strict";

/* ==========================================
   RUNTIME TRANSACTION ENGINE
   MANIFEST V6 INTEGRATION TEST

   SYNTHETIC ACCOUNTS ONLY
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const runtime = require("./lsp-runtime-transaction");

const schema = require("./lsp-runtime-schema");

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}

function syntheticUid() {

  return "runtime-v6-" +

    crypto.randomBytes(16).toString("hex");

}


/* ==========================================
   CREATE EXACT V6 SCHEMA IN RECOVERY LAB
========================================== */

async function initialize(pool, sender, recipient) {

  await runtime.transaction(pool, async client => {

    /*
     * Minimal synthetic profile fixture.
     * Does not copy real account data.
     */

    await client.query(`

      CREATE SCHEMA lsp_accounts;

      REVOKE ALL ON SCHEMA lsp_accounts

      FROM PUBLIC;

      CREATE TABLE lsp_accounts.profiles (

        uid TEXT PRIMARY KEY

      );

      REVOKE ALL ON lsp_accounts.profiles

      FROM PUBLIC;

    `);

    await schema.createRuntimeSchema(client);

    for (const [uid, amount] of [

      [sender, 1000],

      [recipient, 200]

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

      `, [uid, amount]);

    }

  });

  pass("EXACT_V6_RUNTIME_SCHEMA_CREATED");

  pass("SYNTHETIC_WALLETS_CREATED");

}


/* ==========================================
   INDEPENDENT LEDGER RECONCILIATION
========================================== */

async function reconcile(pool) {

  return runtime.transaction(

    pool,

    async client => {

      const wallets = (await client.query(`

        SELECT *

        FROM lsp_runtime.wallets

        ORDER BY uid COLLATE "C"

      `)).rows;

      const operations = (await client.query(`

        SELECT *

        FROM lsp_runtime.operations

      `)).rows;

      const ledger = (await client.query(`

        SELECT *

        FROM lsp_runtime.ledger

        ORDER BY uid COLLATE "C", revision

      `)).rows;

      const holds = (await client.query(`

        SELECT *

        FROM lsp_runtime.holds

      `)).rows;

      const opening = {

        coins: "opening_coins",

        coin_received: "opening_received",

        coin_deposit: "opening_deposit",

        coin_sent: "opening_sent"

      };

      assert.equal(wallets.length, 2);

      const reconstructed = new Map();

      for (const wallet of wallets) {

        const values = {};

        for (const [asset, field] of

          Object.entries(opening)

        ) {

          values[asset] = BigInt(wallet[field]);

        }

        let revision = 0n;

        for (const row of ledger.filter(

          item => item.uid === wallet.uid

        )) {

          revision++;

          assert.equal(

            BigInt(row.revision),

            revision

          );

          assert.equal(

            values[row.asset],

            BigInt(row.balance_before)

          );

          values[row.asset] += BigInt(row.delta);

          assert.equal(

            values[row.asset],

            BigInt(row.balance_after)

          );

        }

        assert.equal(

          revision,

          BigInt(wallet.revision)

        );

        for (const asset of Object.keys(opening)) {

          assert.equal(

            values[asset],

            BigInt(wallet[asset])

          );

        }

        reconstructed.set(wallet.uid, values);

      }

      /*
       * Every receipt must match its
       * corresponding ledger records.
       */

      const operationMap = new Map(

        operations.map(op => [

          op.operation_id,

          op

        ])

      );

      for (const op of operations) {

        const records = ledger.filter(

          row =>

            row.operation_id === op.operation_id

        );

        assert.equal(

          records.length,

          op.receipt.entries.length

        );

        assert.ok(records.length > 0);

        for (const entry of op.receipt.entries) {

          const row = records.find(

            item =>

              item.uid === entry.uid &&

              item.asset === entry.asset

          );

          assert.ok(row);

          assert.equal(row.delta, entry.delta);

          assert.equal(

            row.balance_before,

            entry.balanceBefore

          );

          assert.equal(

            row.balance_after,

            entry.balanceAfter

          );

          assert.equal(

            row.revision,

            entry.revision

          );

        }

      }

      /*
       * Transfer hold lifecycle integrity.
       */

      for (const hold of holds) {

        const created = operationMap.get(

          hold.created_operation_id

        );

        assert.ok(created);

        assert.equal(

          created.operation_type,

          "transfer.request"

        );

        assert.equal(

          created.receipt.amount,

          hold.amount

        );

        assert.equal(

          created.receipt.fromUid,

          hold.uid

        );

        assert.equal(

          created.receipt.holdId,

          hold.hold_id

        );

        const reserveEntries = created.receipt.entries;

        assert.equal(reserveEntries.length, 1);

        assert.equal(reserveEntries[0].uid, hold.uid);

        assert.equal(reserveEntries[0].asset, "coins");

        assert.equal(

          BigInt(reserveEntries[0].delta),

          -BigInt(hold.amount)

        );

        if (hold.status === "reserved") {

          assert.equal(

            hold.terminal_operation_id,

            null

          );

          continue;

        }

        const terminal = operationMap.get(

          hold.terminal_operation_id

        );

        assert.ok(terminal);

        assert.equal(

          terminal.receipt.fromUid,

          hold.uid

        );

        assert.equal(

          terminal.receipt.toUid,

          created.receipt.toUid

        );

        assert.equal(

          terminal.receipt.holdId,

          hold.hold_id

        );

        assert.equal(

          terminal.receipt.amount,

          hold.amount

        );

        const entries = terminal.receipt.entries;

        if (hold.status === "released") {

          assert.equal(

            terminal.operation_type,

            "transfer.reject"

          );

          assert.equal(entries.length, 1);

          assert.equal(entries[0].uid, hold.uid);

          assert.equal(entries[0].asset, "coins");

          assert.equal(

            entries[0].delta,

            hold.amount

          );

        } else {

          assert.equal(hold.status, "finalized");

          assert.equal(

            terminal.operation_type,

            "transfer.approve"

          );

          assert.equal(entries.length, 2);

          assert.ok(entries.some(e =>

            e.uid === hold.uid &&

            e.asset === "coin_sent" &&

            e.delta === hold.amount

          ));

          assert.ok(entries.some(e =>

            e.uid === created.receipt.toUid &&

            e.asset === "coins" &&

            e.delta === hold.amount

          ));

        }

      }

      const reserved = holds

        .filter(h => h.status === "reserved")

        .reduce(

          (sum, h) => sum + BigInt(h.amount),

          0n

        );

      const totalCoins = wallets.reduce(

        (sum, w) => sum + BigInt(w.coins),

        0n

      );

      assert.equal(

        totalCoins + reserved,

        1200n

      );

      pass("ALL_RUNTIME_LEDGER_CHAINS");

      pass("OPERATION_RECEIPT_RECONCILIATION");

      pass("TRANSFER_HOLD_STATE_RECONCILIATION");

      pass("TRANSFER_VALUE_CONSERVATION");

      return {

        wallets: wallets.length,

        operations: operations.length,

        ledger: ledger.length,

        holds: holds.length,

        totalCoins: totalCoins.toString(),

        reservedCoins: reserved.toString()

      };

    }

  );

}


/* ==========================================
   INTEGRATION TEST
========================================== */

async function main() {

  assert.equal(process.argv[2], "--test");

  const pool = runtime.createLabPool();

  try {

    const sender = syntheticUid();

    const recipient = syntheticUid();

    await initialize(pool, sender, recipient);

    const repo = runtime.createRepository(pool);

    const request = (id, amount) =>

      repo.requestTransfer({

        fromUid: sender,

        toUid: recipient,

        requestId: id,

        amount

      });

    const decide = (id, holdId, action) =>

      repo.decideTransfer({

        actorUid: "runtime-lab-admin",

        fromUid: sender,

        requestId: id,

        holdId,

        action

      });


    /* TEST 1: Duplicate transfer request */

    const duplicates = await Promise.all([

      request("transfer-a", "300"),

      request("transfer-a", "300")

    ]);

    assert.equal(

      duplicates.filter(x => !x.reused).length,

      1

    );

    assert.deepEqual(

      duplicates[0].receipt,

      duplicates[1].receipt

    );

    assert.equal(

      (await repo.getWallet(sender)).coins,

      "700"

    );

    assert.equal(

      (await repo.getWallet(recipient)).coins,

      "200"

    );

    pass("DUPLICATE_TRANSFER_RESERVE_PREVENTED");


    /* TEST 2: Payload mismatch */

    await assert.rejects(

      request("transfer-a", "301"),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    pass("TRANSFER_PAYLOAD_CONFLICT_REJECTED");


    /* TEST 3: Concurrent approval */

    const approvals = await Promise.all([

      decide("approve-a", "transfer-a", "approve"),

      decide("approve-a", "transfer-a", "approve")

    ]);

    assert.equal(

      approvals.filter(x => !x.reused).length,

      1

    );

    assert.deepEqual(

      approvals[0].receipt,

      approvals[1].receipt

    );

    assert.equal(

      (await repo.getWallet(recipient)).coins,

      "500"

    );

    assert.equal(

      (await repo.getWallet(sender)).coin_sent,

      "300"

    );

    pass("DUPLICATE_TRANSFER_APPROVAL_PREVENTED");


    /* TEST 4: Terminal state protection */

    await assert.rejects(

      decide(

        "invalid-reject-a",

        "transfer-a",

        "reject"

      ),

      { code: "HOLD_ALREADY_TERMINAL" }

    );

    const replay = await request(

      "transfer-a",

      "300"

    );

    assert.equal(replay.reused, true);

    assert.deepEqual(

      replay.receipt,

      duplicates[0].receipt

    );

    pass("TERMINAL_TRANSFER_NOT_REOPENED");

    pass("ORIGINAL_TRANSFER_RECEIPT_PRESERVED");


    /* TEST 5: Reject and refund */

    await request("transfer-b", "200");

    const refunds = await Promise.all([

      decide("reject-b", "transfer-b", "reject"),

      decide("reject-b", "transfer-b", "reject")

    ]);

    assert.equal(

      refunds.filter(x => !x.reused).length,

      1

    );

    assert.equal(

      (await repo.getWallet(sender)).coins,

      "700"

    );

    pass("DUPLICATE_TRANSFER_REFUND_PREVENTED");


    /* TEST 6: Concurrent overspending */

    const competing = await Promise.allSettled([

      request("transfer-c", "500"),

      request("transfer-d", "500")

    ]);

    const accepted = competing.filter(

      x => x.status === "fulfilled"

    );

    const denied = competing.filter(

      x => x.status === "rejected"

    );

    assert.equal(accepted.length, 1);

    assert.equal(denied.length, 1);

    assert.equal(

      denied[0].reason.code,

      "INSUFFICIENT_BALANCE"

    );

    assert.equal(

      (await repo.getWallet(sender)).coins,

      "200"

    );

    await decide(

      "release-overspend",

      accepted[0].value.receipt.holdId,

      "reject"

    );

    pass("CONCURRENT_TRANSFER_OVERSPEND_PREVENTED");


    /* TEST 7: Approve vs reject race */

    await request("transfer-e", "100");

    const race = await Promise.allSettled([

      decide("approve-e", "transfer-e", "approve"),

      decide("reject-e", "transfer-e", "reject")

    ]);

    const winner = race.filter(

      x => x.status === "fulfilled"

    );

    const loser = race.filter(

      x => x.status === "rejected"

    );

    assert.equal(winner.length, 1);

    assert.equal(loser.length, 1);

    assert.equal(

      loser[0].reason.code,

      "HOLD_ALREADY_TERMINAL"

    );

    pass("APPROVE_REJECT_RACE_PROTECTED");


    /* TEST 8: Final balance reconciliation */

    const approved =

      winner[0].value.receipt.status ===

        "approved";

    const finalSender = await repo.getWallet(sender);

    const finalRecipient = await repo.getWallet(

      recipient

    );

    assert.equal(

      finalSender.coins,

      approved ? "600" : "700"

    );

    assert.equal(

      finalRecipient.coins,

      approved ? "600" : "500"

    );

    assert.equal(

      finalSender.coin_sent,

      approved ? "400" : "300"

    );

    for (const wallet of [

      finalSender,

      finalRecipient

    ]) {

      assert.equal(wallet.coin_received, "500");

      assert.equal(wallet.coin_deposit, "2000");

    }

    assert.equal(finalRecipient.coin_sent, "0");

    pass("ALL_WALLET_ASSETS_ISOLATED");


    const integrity = await reconcile(pool);

    assert.equal(integrity.operations, 8);

    assert.equal(integrity.holds, 4);

    assert.equal(

      integrity.ledger,

      approved ? 10 : 9

    );

    assert.equal(integrity.reservedCoins, "0");

    assert.equal(integrity.totalCoins, "1200");


    console.log(

      "\n[RUNTIME TRANSACTION ENGINE REPORT]"

    );

    console.log(JSON.stringify({

      version: runtime.VERSION,

      targetDatabase: "lsp_recovery_lab_v1",

      manifestCompatible: 6,

      syntheticAccounts: 2,

      initialTotalCoins: "1200",

      finalTotalCoins: integrity.totalCoins,

      reservedCoins: integrity.reservedCoins,

      operationRecords: integrity.operations,

      ledgerRecords: integrity.ledger,

      holdRecords: integrity.holds,

      terminalRaceWinner:

        winner[0].value.receipt.status,

      duplicateDebitsApplied: 0,

      duplicateCreditsApplied: 0,

      ledgerChainsVerified: true,

      receiptReconciliationVerified: true,

      transferConservationVerified: true,

      assetIsolationVerified: true,

      actualProductionSchemaUsed: false,

      productionDataModified: false,

      productionCutover: false,

      status:

        "PASS_RUNTIME_TRANSACTION_ENGINE_V1"

    }, null, 2));

  } finally {

    await pool.end();

  }

}

main().catch(error => {

  process.exitCode = 1;

  console.error(

    "[RUNTIME TRANSACTION TEST] FAILED",

    error.code || error.name || "UNKNOWN"

  );

});