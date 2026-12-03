
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.5B.3B.2
   ACTUAL HTTP PAYMENT CREATE & CREDIT

   SOURCE & SQL SCOPE PREFLIGHT
   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.5B.3B.2";

const PIN = Object.freeze({

  replay:
    "2b0a32105d4745e441f69fc1ddf575f348d57019204a2f86004287b9715af949",

  repository:
    "30455e4cb6ecb9d87545f22a6661823e5e3818c2169d46642c0134349c1202eb",

  completion:
    "260c960adfffd7eb325e85cc6c85a34317f5ed2c63b67e184b06454b347ad0d7",

  account:
    "2fed01effbc86a0290e44f6c1c7397294b1d80d27e0e82ee520625183c58f6a0",

  application:
    "c17b006b6eab498beac6a9d58dc5c6e440902aa9916642dc396b5ec75b5eb129",

  runtime:
    "d45e1143a2e4a695ed8690d0387e817d63c56d35cf77f1792f5e2b5e39db0810",

  boot:
    "eba7a7cc8cdd8651d9ae9dc81f071e6536fa95112b08e5c33c520f8401a45b32"

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const norm = value =>
  value.trim().replace(/\s+/g, " ");

const checks = [];

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

function pinned(file, sha) {

  const raw = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(raw),
    sha,
    "SOURCE_CHANGED:" + file
  );

  return raw.toString("utf8");

}


/* ==========================================
   STRICT SOURCE SECTION
========================================== */

function section(s, start, end) {

  const i = s.indexOf(start);
  const j = s.indexOf(end, i + start.length);

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(start, i + start.length) < 0,
    "SECTION_MISMATCH:" + start
  );

  return s.slice(i, j);

}


/* ==========================================
   VERIFIED PAYMENT-ONLY SQL ALLOWLIST

   Reuse the exact query extraction logic
   from the passed Payment Repository Lab.
========================================== */

function paymentQueries(runtime) {

  const source = pinned(
    "lsp-render-payment-repository-lab.js",
    PIN.repository
  );

  const code = section(
    source,
    "function section(s, a, b) {",
    "function preflight() {"
  );

  const build = vm.compileFunction(

    code + "\nreturn querySet;",

    ["assert", "norm"]

  );

  const querySet = build(assert, norm);

  return querySet(runtime);

}


/* ==========================================
   EXACT FINANCIAL WRITE SCOPE
========================================== */

function verifyPaymentQueries(runtime) {

  const allowed = paymentQueries(runtime);

  const writes = [...allowed].filter(
    sql => /^(INSERT|UPDATE)\b/i.test(sql)
  );

  const expected = [

    "INSERT INTO lsp_runtime.operations ( operation_id, actor_scope, request_id, operation_type, payload_sha256, receipt ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",

    "UPDATE lsp_runtime.wallets SET coins = $2, revision = $3 WHERE uid = $1 AND revision = $4 AND coins = $5",

    "UPDATE lsp_runtime.wallets SET coin_deposit = $2, revision = $3 WHERE uid = $1 AND revision = $4 AND coin_deposit = $5",

    "INSERT INTO lsp_runtime.ledger ( uid, revision, operation_id, asset, delta, balance_before, balance_after ) VALUES ($1,$2,$3,$4,$5,$6,$7)"

  ];

  assert.deepEqual(
    writes.slice().sort(),
    expected.slice().sort(),
    "PAYMENT_WRITE_SCOPE_CHANGED"
  );

  assert.equal(allowed.size, 12);

  assert.ok(
    [...allowed].every(sql =>
      /^(SELECT|INSERT INTO|UPDATE)\b/.test(sql)
    )
  );

  assert.ok(
    [...allowed].every(sql =>
      !/\blsp_runtime\.holds\b/.test(sql)
    )
  );

  pass("EXACT_12_PAYMENT_SQL_TEMPLATES");

  pass("EXACT_FOUR_PAYMENT_WRITE_TEMPLATES");

  pass("NO_HOLD_OR_UNRELATED_FINANCIAL_SQL");

  return allowed;

}


/* ==========================================
   MAIN SOURCE PREFLIGHT
========================================== */

function main() {

  assert.equal(
    process.argv[2],
    "--check",
    "SOURCE_PREFLIGHT_ONLY"
  );

  pinned(
    "lsp-render-payment-http-replay-lab.js",
    PIN.replay
  );

  pinned(
    "lsp-render-financial-completion-lab.js",
    PIN.completion
  );

  pinned(
    "lsp-render-payment-repository-lab.js",
    PIN.repository
  );

  pass("PREVIOUS_LAB_FINGERPRINTS_VERIFIED");

  const lab = require(
    "./lsp-render-payment-http-replay-lab"
  );

  lab.checkSources();

  pass("PINNED_SOURCE_CHAIN_VERIFIED");

  const sources = {

    account: lab.accountSource(),

    application: lab.applicationSource(),

    runtime: lab.runtimeSource(),

    boot: lab.bootSource()

  };

  for (const [name, code] of Object.entries(sources)) {

    assert.equal(
      hash(code),
      PIN[name],
      "GENERATED_SOURCE_CHANGED:" + name
    );

    vm.compileFunction(code, [

      "require",
      "module",
      "__filename",
      "__dirname"

    ]);

    pass(name.toUpperCase() + "_PIN_AND_SYNTAX");

  }

  const allowed =
    verifyPaymentQueries(sources.runtime);

  const create = section(

    sources.runtime,

    "async function createPaymentOrder(input)",

    "async function getPaymentOrder(invoice)"

  );

  const credit = section(

    sources.runtime,

    "async function creditPaymentOrder(input)",

    "async function requestWithdrawal(input)"

  );

  assert.ok(
    create.includes("lockFinancialActor(")
  );

  assert.ok(
    create.includes("await recheck();")
  );

  assert.ok(
    credit.includes("lockFinancialActor(")
  );

  assert.ok(
    credit.includes("await recheck();")
  );

  assert.ok(

    credit.indexOf("if (previous) return previous;") >= 0 &&

    credit.indexOf("if (previous) return previous;") <

    credit.indexOf("await lockWallets(")

  );

  pass("PAYMENT_AUTH_AND_REPLAY_GUARDS_VERIFIED");


  /* Existing replay permissions stay read-only. */

  const previous = lab.querySets();

  assert.ok(previous.write.size > 0);

  assert.ok(

    [...previous.write].every(sql =>

      sql.startsWith("SELECT ") &&

      !/\bFOR UPDATE\b/i.test(sql)

    )

  );

  pass("PREVIOUS_REPLAY_ALLOWLIST_UNCHANGED");


  /* Verify actual HTTP route inventory. */

  for (const route of [

    "/api/login",

    "/api/card-topup/create",

    "/api/card-topup/status/:id",

    "/api/card-topup/ipn",

    "/api/card-topup/return"

  ]) {

    assert.ok(
      sources.application.includes(
        '"' + route + '"'
      ),
      "MISSING_ROUTE:" + route
    );

  }

  pass("ACTUAL_HTTP_PAYMENT_ROUTES_VERIFIED");


  /* Verify account writer and login cookie paths. */

  assert.ok(

    sources.account.includes(
      "lsp_accounts.register_account_v1"
    )

  );

  assert.ok(

    sources.account.includes(
      "lsp_accounts.mutate_auth_v1"
    )

  );

  assert.ok(

    sources.account.includes(
      "FOREIGN_UID_BLOCKED"
    )

  );

  assert.ok(

    sources.application.includes(
      "loginAndIssueDevice"
    )

  );

  assert.ok(

    sources.application.includes(
      "lsp_spirit_sid="
    )

  );

  pass("REAL_SQL_LOGIN_AND_ACCOUNT_SCOPE_VERIFIED");


  /* Confirm the existing boot network guard. */

  assert.ok(

    sources.boot.includes(
      "LAB_OUTBOUND_NETWORK_BLOCKED"
    )

  );

  assert.ok(

    sources.boot.includes(
      "127.0.0.1"
    )

  );

  assert.ok(

    sources.boot.includes(
      "LAB_ONLY"
    )

  );

  pass("SYNTHETIC_PAYMENT_NETWORK_GUARD_VERIFIED");


  console.log(

    "\n[PAYMENT CREATE CREDIT PREFLIGHT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      paymentSqlTemplates: allowed.size,

      paymentWriteTemplates: 4,

      previousReplayReadOnly: true,

      accountRegistrationFunctionPresent: true,

      actualLoginPathPresent: true,

      actualPaymentRoutesPresent: true,

      databaseConnected: false,

      applicationStarted: false,

      registrationCommits: 0,

      authenticationCommits: 0,

      financialMutationCommits: 0,

      productionCutover: false,

      status:
        "PASS_PAYMENT_CREATE_CREDIT_SOURCE_PREFLIGHT"

    }, null, 2)

  );

}

module.exports = {

  paymentQueries,

  verifyPaymentQueries

};

if (require.main === module) {

  try {

    main();

  } catch (error) {

    console.error(

      "[PAYMENT CREATE CREDIT PREFLIGHT FAIL]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  }

}
