"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.5B.1
   PAYMENT SOURCE HARDENING

   IN-MEMORY PATCH ONLY
   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.5B.1";

const PREVIOUS =
  "lsp-render-financial-completion-lab.js";

const PREVIOUS_SHA =
  "260c960adfffd7eb325e85cc6c85a34317f5ed2c63b67e184b06454b347ad0d7";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");


/* ==========================================
   STRICT SOURCE PATCHING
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
   PAYMENT ORDER TRANSACTION AUTHORIZATION
========================================== */

function runtimePatch(s) {

  return section(

    s,

    "async function createPaymentOrder(input)",

    "async function getPaymentOrder(invoice)",

    x => {

      x = once(

        x,

        "return transaction(pool, async client => {",

        `return transaction(pool, async client => {

    const recheck = await lockFinancialActor(
      client,
      uid,
      input
    );`

      );

      /* Historical replay still requires
         current account authorization. */

      x = once(

        x,

        "if (previous) return previous;",

        `if (previous) {

      await recheck();

      return previous;

    }`

      );

      /* Recheck immediately before
         returning to the transaction wrapper. */

      x = once(

        x,

        "    return {\n      reused: false,\n      receipt\n    };",

        `    await recheck();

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
   VERIFIED APPLICATION PAYMENT IDENTITY
========================================== */

function applicationPatch(s) {

  s = once(

    s,

    "const pgCreateAttempts = new Map();",

    `async function lspPrepareSqlPaymentOrder(req, uid) {

  const identity = req.auth;

  const denied = () => Object.assign(
    Error("PAYMENT_AUTHORIZATION_DENIED"),
    { code: "PAYMENT_AUTHORIZATION_DENIED" }
  );

  if (
    !identity ||
    identity.uid !== uid ||
    !identity.sessionId ||
    typeof identity.authVersion !== "string" ||
    !identity.authVersion ||
    !lspValidLoginUid(uid)
  ) {

    throw denied();

  }

  const sessionValid = () => {

    const latest = securityAuth.getIdentity(
      req.headers.cookie
    );

    return (

      lspSqlAccountReady() &&

      lspSqlTransferEnabled() &&

      lspLife.state === "ready" &&

      !LSP_MAINTENANCE &&

      !lspDeletionRunning &&

      !lspLoginDeletionBlocked(uid) &&

      !lspSqlAuthMutationPending.has(uid) &&

      isLspAllowedOrigin(req.get("origin") || "") &&

      latest?.uid === uid &&

      latest.sessionId === identity.sessionId &&

      latest.authVersion === identity.authVersion

    );

  };

  const authorized = async () => {

    if (!sessionValid()) return false;

    const accounts =
      await lspReadAdminFinancialAccounts([uid]);

    const account = accounts.get(uid);

    return (

      account?.blocked === false &&

      account.auth_version === identity.authVersion &&

      sessionValid()

    );

  };

  if (!await authorized()) {

    throw denied();

  }

  return authorized;

}


const pgCreateAttempts = new Map();`

  );

  return section(

    s,

    '    const uid = String(req.spiritUid || "");',

    'app.post("/api/card-topup/ipn"',

    x => {

      x = once(

        x,

        "if (lspSqlTransferEnabled()) {",

        `if (lspSqlTransferEnabled()) {

  const authorized =
    await lspPrepareSqlPaymentOrder(req, uid);`

      );

      x = once(

        x,

        "      mode: PG_MODE\n\n    })",

        `      mode: PG_MODE,

      assertAuthorized: authorized

    })`

      );

      return x;

    }

  );

}


/* ==========================================
   LOAD PREVIOUS VERIFIED SOURCE CHAIN
========================================== */

function loadPrevious() {

  const raw = fs.readFileSync(
    path.join(__dirname, PREVIOUS)
  );

  assert.equal(

    hash(raw),

    PREVIOUS_SHA,

    "COMPLETE_SETTLEMENT_SOURCE_CHANGED"

  );

  const lab = require("./" + PREVIOUS);

  lab.checkSources();

  return lab;

}


/* ==========================================
   COMPILE WITHOUT EXECUTING APPLICATION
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
   SOURCE-ONLY VERIFICATION
========================================== */

function check() {

  const passed = [];

  const pass = name => {

    passed.push(name);

    console.log("[CHECK]", name, "PASS");

  };

  const previous = loadPrevious();

  pass("PREVIOUS_SOURCE_CHAIN_VERIFIED");

  const originalRuntime =
    previous.runtimeSource();

  const originalApplication =
    previous.applicationSource();

  const runtime =
    runtimePatch(originalRuntime);

  const application =
    applicationPatch(originalApplication);

  checkSyntax(runtime);

  pass("PAYMENT_RUNTIME_SOURCE_COMPILES");

  checkSyntax(application);

  pass("PAYMENT_APPLICATION_SOURCE_COMPILES");

  const orderSection = runtime.slice(

    runtime.indexOf(
      "async function createPaymentOrder(input)"
    ),

    runtime.indexOf(
      "async function getPaymentOrder(invoice)"
    )

  );

  assert.equal(

    orderSection.split(
      "await recheck();"
    ).length - 1,

    2

  );

  assert.ok(

    orderSection.includes(
      "const recheck = await lockFinancialActor("
    )

  );

  pass("PAYMENT_ORDER_AUTHORIZATION_PATCH_PRESENT");

  const originalCredit = originalRuntime.slice(

    originalRuntime.indexOf(
      "async function creditPaymentOrder(input)"
    )

  );

  const patchedCredit = runtime.slice(

    runtime.indexOf(
      "async function creditPaymentOrder(input)"
    )

  );

  assert.equal(

    patchedCredit,

    originalCredit,

    "OUTSIDE_PAYMENT_ORDER_PATCH_SCOPE"

  );

  pass("PAYMENT_CREDIT_AND_LATER_RUNTIME_UNCHANGED");

  /* No extra SQL permissions at this stage. */

  const queries = previous.querySets();

  assert.equal(queries.read.size, 7);

  assert.equal(queries.write.size, 22);

  pass("PREVIOUS_SQL_ALLOWLIST_PRESERVED");

  /* Verify original checkpoint file remains intact. */

  assert.equal(

    hash(
      fs.readFileSync(
        path.join(__dirname, PREVIOUS)
      )
    ),

    PREVIOUS_SHA

  );

  pass("PREVIOUS_SETTLEMENT_FINGERPRINT_PRESERVED");

  console.log(

    "[PAYMENT SOURCE REPORT]",

    JSON.stringify({

      version: VERSION,

      checks: passed.length,

      sourceOnly: true,

      realSqlCommits: 0,

      databaseConnected: false,

      productionCutover: false,

      runtimeFingerprint: hash(runtime),

      applicationFingerprint: hash(application),

      status: "PASS_PAYMENT_ORDER_SOURCE_HARDENING"

    }, null, 2)

  );

}

module.exports = Object.freeze({

  VERSION,

  runtimePatch,

  applicationPatch,

  loadPrevious

});


if (require.main === module) {

  assert.equal(

    process.argv[2],

    "--check",

    "SOURCE_CHECK_ONLY"

  );

  check();

}