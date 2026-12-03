"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.5B.2
   PAYMENT CREDIT & LIFECYCLE SAFETY

   IN-MEMORY PATCH ONLY
   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.5B.2";

const PIN = Object.freeze({

  runtime:
    "83a53db3621e000fed0381bfcbaf871e4866e6e49f698e164d80d1dbc3329ba0",

  application:
    "ef6ae699967b6f46aa0e4ceee6e8af6eb056f24ff084f0b5ac3bee47ccdb4994"

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");


/* ==========================================
   STRICT IN-MEMORY PATCH
========================================== */

function once(s, before, after) {

  assert.equal(
    s.split(before).length - 1,
    1,
    "PATCH_MISMATCH:" + before.slice(0, 100)
  );

  return s.replace(before, () => after);

}

function section(s, start, end, patch) {

  const i = s.indexOf(start);

  const j = s.indexOf(
    end,
    i + start.length
  );

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(start, i + start.length) < 0,
    "SECTION_MISMATCH:" + start
  );

  return (
    s.slice(0, i) +
    patch(s.slice(i, j)) +
    s.slice(j)
  );

}


/* ==========================================
   PAYMENT CREDIT LIFECYCLE LOCK

   Existing committed receipts remain
   replayable after account closure.

   New wallet credits require authorization.
========================================== */

function runtimePatch(s) {

  return section(

    s,

    "async function creditPaymentOrder(input)",

    "async function requestWithdrawal(input)",

    x => {

      x = once(

        x,

        "    validateUid(order.uid);",

        `    validateUid(order.uid);

    /* Serialize new payment credits
       against account lifecycle changes. */

    const recheck = await lockFinancialActor(
      client,
      order.uid,
      input
    );`

      );

      x = once(

        x,

        "    return {\n      reused: false,\n      receipt\n    };",

        `    /* Final authorization before COMMIT. */

    await recheck();

    return {
      reused: false,
      receipt
    };`

      );

      return x;

    }

  );

}


/* ==========================================
   VERIFIED SQL PAYMENT CALLBACK

   No browser session required.
   Original IPN secret validation preserved.
========================================== */

function applicationPatch(s) {

  return section(

    s,

    'app.post("/api/card-topup/ipn"',

    'app.get("/api/card-topup/return"',

    x => once(

      x,

      "        providerTransactionId\n      })",

      `        providerTransactionId,

        assertAuthorized: async (_client, uid) => {

          const ready = () => (

            uid === order.uid &&

            lspValidLoginUid(uid) &&

            lspSqlAccountReady() &&

            lspSqlTransferEnabled() &&

            lspLife.state === "ready" &&

            !lspDeletionRunning &&

            !lspLoginDeletionBlocked(uid) &&

            !lspSqlAuthMutationPending.has(uid)

          );

          if (!ready()) return false;

          const accounts =
            await lspReadAdminFinancialAccounts([uid]);

          const account = accounts.get(uid);

          return (

            account?.blocked === false &&

            ready()

          );

        }

      })`

    )

  );

}


/* ==========================================
   LOAD VERIFIED PAYMENT SOURCE CHAIN
========================================== */

function loadSources() {

  const payment =
    require("./lsp-render-payment-source-lab");

  const previous = payment.loadPrevious();

  const runtime = payment.runtimePatch(

    previous.runtimeSource()

  );

  const application = payment.applicationPatch(

    previous.applicationSource()

  );

  assert.equal(

    hash(runtime),

    PIN.runtime,

    "PREVIOUS_PAYMENT_RUNTIME_CHANGED"

  );

  assert.equal(

    hash(application),

    PIN.application,

    "PREVIOUS_PAYMENT_APPLICATION_CHANGED"

  );

  return {

    previous,

    runtime,

    application

  };

}


/* ==========================================
   COMPILE SOURCE WITHOUT EXECUTION
========================================== */

function checkSyntax(source) {

  vm.compileFunction(source, [

    "require",

    "module",

    "__filename",

    "__dirname"

  ]);

}


/* ==========================================
   SOURCE VERIFICATION
========================================== */

function check() {

  const checks = [];

  function pass(name) {

    checks.push(name);

    console.log("[CHECK]", name, "PASS");

  }

  const original = loadSources();

  pass("PREVIOUS_PAYMENT_FINGERPRINTS_VERIFIED");

  const runtime = runtimePatch(

    original.runtime

  );

  const application = applicationPatch(

    original.application

  );

  checkSyntax(runtime);

  pass("PAYMENT_CREDIT_RUNTIME_COMPILES");

  checkSyntax(application);

  pass("PAYMENT_IPN_APPLICATION_COMPILES");


  /* Verify authorization ordering. */

  const credit = runtime.slice(

    runtime.indexOf(
      "async function creditPaymentOrder(input)"
    ),

    runtime.indexOf(
      "async function requestWithdrawal(input)"
    )

  );

  const replayAt = credit.indexOf(

    "if (previous) return previous;"

  );

  const lockAt = credit.indexOf(

    "const recheck = await lockFinancialActor("

  );

  const walletAt = credit.indexOf(

    "const wallets = await lockWallets("

  );

  const mutationAt = credit.indexOf(

    "await applyMutation("

  );

  const recheckAt = credit.indexOf(

    "await recheck();"

  );

  assert.ok(

    replayAt >= 0 &&

    lockAt > replayAt &&

    walletAt > lockAt &&

    mutationAt > walletAt &&

    recheckAt > mutationAt,

    "PAYMENT_AUTHORIZATION_ORDER_INVALID"

  );

  pass("PAYMENT_LIFECYCLE_LOCK_BEFORE_WALLET");

  assert.equal(

    credit.split("await recheck();").length - 1,

    1

  );

  pass("PAYMENT_PRECOMMIT_RECHECK_PRESENT");

  assert.ok(

    replayAt < lockAt

  );

  pass("COMMITTED_PAYMENT_REPLAY_PRESERVED");


  /* Verify original callback validations. */

  const ipn = application.slice(

    application.indexOf(
      'app.post("/api/card-topup/ipn"'
    ),

    application.indexOf(
      'app.get("/api/card-topup/return"'
    )

  );

  for (const required of [

    "pgVerifySecret(",

    '"ORDER_PAID"',

    '"CAPTURED"',

    '"APPROVED"',

    '"PAYMENT"',

    'remoteOrder.order_currency === "VND"',

    'txn.transaction_currency === "VND"',

    "paidAmount === order.amountVnd",

    "providerTransactionId",

    "assertAuthorized: async (_client, uid)",

    "account?.blocked === false",

    "!lspLoginDeletionBlocked(uid)"

  ]) {

    assert.ok(

      ipn.includes(required),

      "IPN_VALIDATION_MISSING:" + required

    );

  }

  pass("IPN_VALIDATION_AND_ACCOUNT_GUARDS_PRESENT");


  /* Keep previously verified payment creation. */

  const creditStart =
    "async function creditPaymentOrder(input)";

  assert.equal(

    runtime.slice(0, runtime.indexOf(creditStart)),

    original.runtime.slice(
      0,
      original.runtime.indexOf(creditStart)
    )

  );

  const withdrawStart =
    "async function requestWithdrawal(input)";

  assert.equal(

    runtime.slice(
      runtime.indexOf(withdrawStart)
    ),

    original.runtime.slice(
      original.runtime.indexOf(withdrawStart)
    )

  );

  pass("PREVIOUS_FINANCIAL_RUNTIME_PRESERVED");


  /* No SQL allowlist expansion yet. */

  const q = original.previous.querySets();

  assert.equal(q.read.size, 7);

  assert.equal(q.write.size, 22);

  pass("PREVIOUS_SQL_ALLOWLIST_PRESERVED");


  console.log(

    "[PAYMENT CREDIT REPORT]",

    JSON.stringify({

      version: VERSION,

      checks: checks.length,

      sourceOnly: true,

      realSqlCommits: 0,

      databaseConnected: false,

      productionCutover: false,

      lifecycleLock: true,

      precommitAuthorization: true,

      committedReplayPreserved: true,

      runtimeFingerprint: hash(runtime),

      applicationFingerprint: hash(application),

      status: "PASS_PAYMENT_CREDIT_LIFECYCLE_SOURCE"

    }, null, 2)

  );

}


module.exports = Object.freeze({

  VERSION,

  PIN,

  loadSources,

  runtimePatch,

  applicationPatch

});


if (require.main === module) {

  assert.equal(

    process.argv[2],

    "--check",

    "SOURCE_CHECK_ONLY"

  );

  check();

}