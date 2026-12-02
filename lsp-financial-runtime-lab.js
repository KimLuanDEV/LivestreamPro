"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const runtime = require(
  "./lsp-runtime-transaction"
);

const uuid = () => crypto.randomUUID();

const synthetic = () =>
  "runtime-v6-" +
  crypto.randomBytes(16).toString("hex");

const invoice = () =>
  "LSP" +
  crypto.randomBytes(10)
    .toString("hex")
    .toUpperCase();

let passed = 0;

function pass(name) {
  passed++;
  console.log("[PASS]", name);
}

async function main() {

  /* PRODUCTION PROTECTION */

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(
    authority.jsonAuthoritative,
    true
  );

  assert.equal(
    authority.runtimeWriterEnabled,
    false
  );

  await require("./lsp-admin-receipt-migration")
    .verifyMaintenance();

  const pool = runtime.createLabPool();

  const uid = synthetic();
  const target = synthetic();

  try {

    /* SYNTHETIC ACCOUNTS */

    await runtime.transaction(
      pool,
      async client => {

        for (const id of [uid, target]) {

          await client.query(`

            INSERT INTO lsp_accounts.profiles (
              uid,
              profile_data
            )

            VALUES ($1,$2::jsonb)

          `, [
            id,
            JSON.stringify({
              uid: id,
              name: "Synthetic",
              bio: "",
              avatar: "/icons/icon-192.png",
              cover: "/assets/default-cover-v2.jpg",
              level: 1,
              exp: 0,
              verified: false
            })
          ]);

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

              $1,1000,20000,0,0,

              1000,20000,0,0,0

            )

          `, [id]);

        }

      }
    );

    pass("SYNTHETIC_LAB_FIXTURE");

    const repo =
      runtime.createRepository(pool);

    async function balance(
      coins,
      received,
      deposit = "0"
    ) {

      const wallet =
        await repo.getWallet(uid);

      assert.equal(wallet.coins, coins);

      assert.equal(
        wallet.coin_received,
        received
      );

      assert.equal(
        wallet.coin_deposit,
        deposit
      );

      assert.equal(wallet.coin_sent, "0");

      return wallet;

    }

    /* CONCURRENT IDEMPOTENCY TEST */

    async function duplicate(fn, input) {

      const results = await Promise.all([
        fn(input),
        fn(input)
      ]);

      assert.equal(
        results.filter(
          x => x.reused === false
        ).length,
        1
      );

      assert.equal(
        results.filter(
          x => x.reused === true
        ).length,
        1
      );

      assert.equal(
        results[0].receipt.operationId,
        results[1].receipt.operationId
      );

      return results[0];

    }


    /* =====================================
       DIAMOND CONVERSION
    ===================================== */

    const conversion = {

      uid,

      requestId: uuid(),

      amount: "4000"

    };

    const converted = await duplicate(
      repo.convertDiamonds,
      conversion
    );

    assert.equal(
      converted.receipt.received,
      "3000"
    );

    assert.equal(
      converted.receipt.fee,
      "1000"
    );

    await balance("4000", "16000");

    pass("CONVERSION_CONCURRENT_REPLAY");


    /* SAME REQUEST - DIFFERENT AMOUNT */

    await assert.rejects(

      () => repo.convertDiamonds({

        ...conversion,

        amount: "5000"

      }),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    await balance("4000", "16000");

    pass("CONVERSION_PAYLOAD_CONFLICT");

    /* AUTHORIZATION ON HISTORICAL REPLAY */

await assert.rejects(

  () => repo.convertDiamonds({

    ...conversion,

    assertAuthorized: async () => false

  }),

  { code: "FINANCIAL_AUTH_DENIED" }

);

await balance("4000", "16000");

pass("CONVERSION_UNAUTHORIZED_REPLAY_BLOCKED");


/* AUTHORIZATION LOST BEFORE COMMIT */

let conversionChecks = 0;

await assert.rejects(

  () => repo.convertDiamonds({

    ...conversion,

    requestId: uuid(),

    assertAuthorized: async () =>
      ++conversionChecks === 1

  }),

  { code: "FINANCIAL_AUTH_DENIED" }

);

assert.equal(conversionChecks, 2);

await balance("4000", "16000");

pass("CONVERSION_AUTH_CHANGED_ROLLBACK");



    /* =====================================
       WITHDRAWAL
    ===================================== */

    const withdrawal = {

      uid,

      requestId: uuid(),

      amount: "5000",

      bank: "LAB_ONLY"

    };

    const reserved = await duplicate(
      repo.requestWithdrawal,
      withdrawal
    );

    const holdId = reserved.receipt.holdId;

    await balance("4000", "11000");

    assert.equal(

      (await repo.findWithdrawal(holdId))
        .status,

      "pending"

    );

    pass("WITHDRAWAL_CONCURRENT_REPLAY");


    /* SECOND PENDING REQUEST */

    await assert.rejects(

      () => repo.requestWithdrawal({

        ...withdrawal,

        requestId: uuid()

      }),

      { code: "WITHDRAWAL_ALREADY_PENDING" }

    );

    await balance("4000", "11000");

    pass("WITHDRAWAL_SECOND_HOLD_BLOCKED");


    /* REFUND EXACTLY ONCE */

    await duplicate(

      repo.decideWithdrawal,

      {

        actorUid: "runtime-lab-admin",

        uid,

        holdId,

        action: "reject",

        note: "LAB_ONLY"

      }

    );

    assert.equal(

      (await repo.findWithdrawal(holdId))
        .status,

      "rejected"

    );

    await balance("4000", "16000");

    pass("WITHDRAWAL_REFUND_ONCE");


    await assert.rejects(

  () => repo.requestWithdrawal({

    ...withdrawal,

    assertAuthorized: async () => false

  }),

  { code: "FINANCIAL_AUTH_DENIED" }

);

await balance("4000", "16000");

pass("WITHDRAWAL_UNAUTHORIZED_REPLAY_BLOCKED");


let withdrawalChecks = 0;

await assert.rejects(

  () => repo.requestWithdrawal({

    ...withdrawal,

    requestId: uuid(),

    assertAuthorized: async () =>
      ++withdrawalChecks === 1

  }),

  { code: "FINANCIAL_AUTH_DENIED" }

);

assert.equal(withdrawalChecks, 2);

await balance("4000", "16000");

pass("WITHDRAWAL_AUTH_CHANGED_ROLLBACK");



    /* =====================================
       SYNTHETIC PAYMENT
       NO EXTERNAL PAYMENT REQUEST
    ===================================== */

    const order = {

      invoice: invoice(),

      uid,

      packageId: "lab-only",

      amountVnd: 50000,

      diamonds: 500,

      method: "CARD",

      mode: "production"

    };

    await duplicate(
      repo.createPaymentOrder,
      order
    );

    assert.equal(

      (await repo.getPaymentOrder(order.invoice))
        .status,

      "pending"

    );

    const payment = {

      invoice: order.invoice,

      paidAmountVnd: 50000,

      providerTransactionId:
        "lab-" + uuid()

    };


    /* INCORRECT PAYMENT AMOUNT */

    await assert.rejects(

      () => repo.creditPaymentOrder({

        ...payment,

        paidAmountVnd: 1

      }),

      { code: "PAYMENT_ORDER_MISMATCH" }

    );

    await balance("4000", "16000");

    pass("PAYMENT_WRONG_AMOUNT_BLOCKED");


    /* DUPLICATE PAYMENT CALLBACK */

    await duplicate(
      repo.creditPaymentOrder,
      payment
    );

    await balance(
      "4500",
      "16000",
      "500"
    );

    assert.equal(

      (await repo.getPaymentOrder(order.invoice))
        .status,

      "paid"

    );

    pass("PAYMENT_CREDIT_ONCE");


    /* SAME BANK TRANSACTION - SECOND INVOICE */

    const secondOrder = {

      ...order,

      invoice: invoice()

    };

    await repo.createPaymentOrder(secondOrder);

    await assert.rejects(

      () => repo.creditPaymentOrder({

        ...payment,

        invoice: secondOrder.invoice

      }),

      { code: "PROVIDER_TRANSACTION_ALREADY_USED" }

    );

    await balance(
      "4500",
      "16000",
      "500"
    );

    pass("PAYMENT_PROVIDER_REPLAY_BLOCKED");


    /* =====================================
       DIAMOND TRANSFER
    ===================================== */

    const transfer = await duplicate(

      repo.requestTransfer,

      {

        fromUid: uid,

        toUid: target,

        amount: "1000",

        requestId: uuid()

      }

    );

    await balance(
      "3500",
      "16000",
      "500"
    );

    await duplicate(

      repo.decideTransfer,

      {

        actorUid: "runtime-lab-admin",

        fromUid: uid,

        holdId: transfer.receipt.holdId,

        requestId: uuid(),

        action: "reject"

      }

    );

    await balance(
      "4500",
      "16000",
      "500"
    );

    assert.equal(
      (await repo.getWallet(target)).coins,
      "1000"
    );

    pass("TRANSFER_REFUND_ONCE");


    /* =====================================
       FINAL LEDGER VERIFICATION
    ===================================== */

    await runtime.transaction(

      pool,

      async client => {

        const result = await client.query(`

          SELECT

            count(*)::int AS n,

            coalesce(
              sum(delta)
                FILTER (WHERE asset = 'coins'),
              0
            )::text AS coins,

            coalesce(
              sum(delta)
                FILTER (WHERE asset = 'coin_received'),
              0
            )::text AS received,

            coalesce(
              sum(delta)
                FILTER (WHERE asset = 'coin_deposit'),
              0
            )::text AS deposit

          FROM lsp_runtime.ledger

          WHERE uid = $1

        `, [uid]);

        const row = result.rows[0];

        assert.equal(row.n, 8);
        assert.equal(row.coins, "3500");
        assert.equal(row.received, "-4000");
        assert.equal(row.deposit, "500");

        const pending = await client.query(`

          SELECT count(*)::int AS n

          FROM lsp_runtime.holds

          WHERE uid = $1

            AND status = 'reserved'

        `, [uid]);

        assert.equal(
          pending.rows[0].n,
          0
        );

      }

    );

    pass("LEDGER_AND_HOLDS");


    console.log(JSON.stringify({

      version: "V22.0B",

      mode: "ISOLATED_REPOSITORY_LAB",

      passed,

      failed: 0,

      productionCutover: false

    }, null, 2));

  } finally {

    await pool.end();

  }

}

main().catch(error => {

  console.error(
    "[FAIL]",
    error.code || error.message
  );

  process.exitCode = 1;

});