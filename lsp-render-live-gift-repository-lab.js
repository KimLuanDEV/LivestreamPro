"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7B.0

   LIVE GIFT REPOSITORY PREFLIGHT

   VERIFIED AUTHORIZATION RUNTIME
   GIFT-ONLY SQL ALLOWLIST

   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");
const net = require("node:net");

const VERSION = "V22.0D.3B.7B.0";

const AUTH_FILE =
  "lsp-render-live-gift-pk-authorization-lab.js";

const NOTICE_FILE =
  "lsp-render-agent-notification-lab.js";

const DB = "lsp_financial_v22";

const USER = "lsp_restore_user";

const PIN = Object.freeze({

  authorization:
    "fc9fea7f045d12e03fff23485a10e7ead5b79c464ad180530f5ea28186508ee3",

  notification:
    "7312fb9bee323756d7892afa2071b063a3412a9cd10c55d250dc1128bec41694",

  runtime:
    "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d",

  gift:
    "0f8f674ad61db73af30bf4201da42976550e95669fd511496971c5e8c1084d38",

  pkOpen:
    "1f798ee10253535fa6cb270fa0ec33fc3ce9177b92882b74bffb1f6179261e72",

  pkSettlement:
    "995086f759be0d8c47b41cd5c378625b14bc31e18ef73b4824036fadcab965a4"

});

const checks = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const norm = value =>
  value.trim().replace(/\s+/g, " ");

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

/* ==========================================
   PINNED SOURCE LOADER
========================================== */

function pinned(file, expected) {

  const raw = fs.readFileSync(

    path.join(__dirname, file)

  );

  assert.equal(

    hash(raw),

    expected,

    "SOURCE_CHANGED:" + file

  );

  return raw.toString("utf8");

}

function section(s, a, b) {

  const i = s.indexOf(a);

  const j = s.indexOf(
    b,
    i + a.length
  );

  assert.ok(

    i >= 0 &&

    j > i &&

    s.indexOf(a, i + a.length) === -1,

    "SECTION_MISMATCH:" + a

  );

  return s.slice(i, j);

}

function compile(file, code) {

  const filename = path.join(
    __dirname,
    file
  );

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = module.paths.slice();

  m._compile(code, filename);

  m.loaded = true;

  return m.exports;

}

/* ==========================================
   LOAD VERIFIED AUTHORIZATION RUNTIME

   Network is blocked during source loading.
   Restore the transport only after loading.

   Never invoke previous main() or tests.
========================================== */

function loadSources() {

  pinned(
    AUTH_FILE,
    PIN.authorization
  );

  const notice = pinned(

    NOTICE_FILE,

    PIN.notification

  );

  const connectBefore =
    net.Socket.prototype.connect;

  try {

    net.Socket.prototype.connect =
      function () {

        throw Error(
          "REPOSITORY_PREFLIGHT_NETWORK_DENIED"
        );

      };

    const auth = require(

      "./lsp-render-live-gift-pk-authorization-lab"

    );

    const generated = auth.loadSources();

    const runtime = auth.patchRuntime(
      generated.runtime
    );

    assert.equal(

      hash(runtime),

      PIN.runtime

    );

    assert.equal(

      hash(auth.giftSection(runtime)),

      PIN.gift

    );

    assert.equal(

      hash(auth.pkSection(runtime)),

      PIN.pkOpen

    );

    assert.equal(

      hash(auth.settlementSection(runtime)),

      PIN.pkSettlement

    );

    /* Reuse proven observer and safety helpers.
       No previous business operation is invoked. */

    const previous = compile(

      NOTICE_FILE,

      notice + `

module.exports.repositoryHelpers = {

  h,

  previous

};

`

    ).repositoryHelpers;

    assert.ok(previous);

    return {

      runtime,

      auth,

      h: previous.h,

      previous: previous.previous

    };

  } finally {

    net.Socket.prototype.connect =
      connectBefore;

  }

}

/* ==========================================
   EXACT GIFT SQL ALLOWLIST

   Deliberately exclude:
   - Payment
   - Transfer
   - Withdrawal
   - Admin Topup
   - Holds
   - PK Round Open / Settlement

   autoPk must remain false for this stage.
========================================== */

function querySets(runtime, auth) {

  const parts = [

    section(

      runtime,

      "async function runTransaction(",

      "function transaction(pool, work)"

    ),

    section(

      runtime,

      "async function lockRequest(",

      "async function readHold("

    ),

    auth.giftSection(runtime)

  ];

  const read = new Set();
  const write = new Set();

  const templates = [

    ...parts.join("\n").matchAll(

      /client\.query\(\s*`([\s\S]*?)`/g

    )

  ].map(x => x[1]);

  assert.ok(templates.length > 0);

  function add(sql) {

    const q = norm(sql);

    assert.ok(

      !q.includes(";"),

      "MULTI_STATEMENT_SQL_DENIED"

    );

    assert.ok(

      !q.includes("${"),

      "UNRESOLVED_SQL_TEMPLATE"

    );

    assert.ok(

      !/\blsp_runtime\.holds\b/.test(q),

      "GIFT_HOLD_ACCESS_DENIED"

    );

    if (/^SELECT\b/i.test(q)) {

      read.add(q);

      return;

    }

    assert.ok(

      q.startsWith(

        "INSERT INTO lsp_runtime.operations"

      ) ||

      q.startsWith(

        "INSERT INTO lsp_runtime.ledger"

      ) ||

      q.startsWith(

        "UPDATE lsp_runtime.wallets"

      ),

      "UNSAFE_GIFT_WRITE_TEMPLATE"

    );

    write.add(q);

  }

  for (const sql of templates) {

    if (sql.includes("${entry.asset}")) {

      for (const asset of [

        "coins",

        "coin_sent",

        "coin_received"

      ]) {

        add(

          sql.replaceAll(

            "${entry.asset}",

            asset

          )

        );

      }

    } else {

      add(sql);

    }

  }

  assert.equal(

    write.size,

    5,

    "UNEXPECTED_GIFT_WRITE_SCOPE"

  );

  const walletUpdates = [

    ...write

  ].filter(

    q => q.startsWith(
      "UPDATE lsp_runtime.wallets"
    )

  );

  assert.equal(walletUpdates.length, 3);

  for (const asset of [

    "coins",

    "coin_sent",

    "coin_received"

  ]) {

    assert.ok(

      walletUpdates.some(

        q => q.includes(

          "SET " + asset + " = $2"

        )

      ),

      "MISSING_GIFT_ASSET:" + asset

    );

  }

  assert.ok(

    !walletUpdates.some(

      q => q.includes("coin_deposit")

    ),

    "GIFT_DEPOSIT_MUTATION_DENIED"

  );

  return { read, write };

}

/* ==========================================
   LOAD ACTUAL REPOSITORY CORE

   Export existing functions in RAM.
   No new repository transaction logic.
========================================== */

function loadCore(runtime) {

  const source = runtime + `

module.exports = Object.freeze({

  ...module.exports,

  createRepositoryCore,

  runTransaction

});

`;

  vm.compileFunction(source, [

    "require",

    "module",

    "__filename",

    "__dirname"

  ]);

  const core = compile(

    "lsp-runtime-transaction.js",

    source

  );

  assert.equal(

    typeof core.createRepositoryCore,

    "function"

  );

  assert.equal(

    typeof core.runTransaction,

    "function"

  );

  return core;

}

/* ==========================================
   SOURCE-ONLY PREFLIGHT
========================================== */

async function preflight() {

  const src = loadSources();

  pass("PINNED_AUTHORIZATION_RUNTIME");

  assert.equal(

    src.auth.sqlTemplates(src.runtime).length,

    41

  );

  pass("FULL_RUNTIME_SQL_INVENTORY");

  const queries = querySets(

    src.runtime,

    src.auth

  );

  pass("GIFT_ONLY_SQL_ALLOWLIST");

  const core = loadCore(src.runtime);

  pass("ACTUAL_REPOSITORY_CORE_COMPILES");

  /* Confirm repository initialization itself
     cannot open a connection. */

  let transactionCalls = 0;

  const repo = core.createRepositoryCore(

    null,

    {

      requireLiveGiftAuthorization: true,

      productionPkEnabled: false,

      labPkEnabled: false,

      labGameEnabled: false,

      validateUid() {

        throw Error(
          "PREFLIGHT_UID_ACCESS_DENIED"
        );

      },

      validateActor() {

        throw Error(
          "PREFLIGHT_ACTOR_ACCESS_DENIED"
        );

      },

      run() {

        transactionCalls++;

        throw Error(
          "PREFLIGHT_TRANSACTION_DENIED"
        );

      }

    }

  );

  assert.equal(

    typeof repo.sendLiveGift,

    "function"

  );

  assert.equal(transactionCalls, 0);

  pass("REPOSITORY_INITIALIZATION_NO_TRANSACTION");

  /* Verify the same safety helpers used
     by previous successful financial labs. */

  for (const name of [

    "guard",

    "verifyConnection",

    "snapshot",

    "reconcile",

    "legacyJsonSnapshot"

  ]) {

    assert.equal(

      typeof src.h[name],

      "function",

      "MISSING_PREVIOUS_HELPER:" + name

    );

  }

  assert.equal(

    typeof src.previous.validateUrl,

    "function"

  );

  pass("VERIFIED_DATABASE_SAFETY_HELPERS");

  /* Missing auth must fail before reaching
     transaction transport or UID validation. */

  await assert.rejects(

    () => repo.sendLiveGift({}),

    { code: "GIFT_AUTHORIZATION_REQUIRED" }

  );

  assert.equal(transactionCalls, 0);

  pass("UNAUTHORIZED_REPOSITORY_ENTRY_BLOCKED");

  console.log(

    "\n[GIFT READ SQL ALLOWLIST]"

  );

  for (const q of [...queries.read].sort()) {

    console.log("[READ]", q);

  }

  console.log(

    "\n[GIFT WRITE SQL ALLOWLIST]"

  );

  for (const q of [...queries.write].sort()) {

    console.log("[WRITE]", q);

  }

  return {

    ...src,

    core,

    queries

  };

}

/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  assert.equal(

    process.argv[2],

    "--check"

  );

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY || "JSON",

    "JSON"

  );

  assert.notEqual(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "true"

  );

  for (const name of [

    "RESTORE_URL",

    "LAB_SQL_URL",

    "LSP_DATABASE_URL",

    "DATABASE_URL",

    "LSP_RUNTIME_WRITER_PASSWORD",

    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(

      process.env[name],

      undefined,

      "UNSAFE_ENV:" + name

    );

  }

  const connectBefore =
    net.Socket.prototype.connect;

  let src;

  try {

    net.Socket.prototype.connect =
      function () {

        throw Error(
          "GIFT_PREFLIGHT_NETWORK_DENIED"
        );

      };

    src = await preflight();

  } finally {

    net.Socket.prototype.connect =
      connectBefore;

  }

  assert.equal(

    net.Socket.prototype.connect,

    connectBefore

  );

  pass("SOURCE_NETWORK_GUARD_RESTORED");

  assert.equal(checks.length, 8);

  const allowlist = {

    read: [...src.queries.read].sort(),

    write: [...src.queries.write].sort()

  };

  console.log(

    "\n[GIFT SQL ALLOWLIST SHA256]",

    hash(JSON.stringify(allowlist))

  );

  console.log(

    "[GIFT REPOSITORY PREFLIGHT REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      database: DB,

      databaseUser: USER,

      runtimeSha256: hash(src.runtime),

      sqlReadTemplates: src.queries.read.size,

      sqlWriteTemplates: src.queries.write.size,

      autoPkEnabled: false,

      databaseConnected: false,

      financialMutationCount: 0,

      applicationStarted: false,

      productionCutover: false,

      status: "PASS_LIVE_GIFT_REPOSITORY_PREFLIGHT"

    }, null, 2)

  );

}

module.exports = {

  VERSION,

  DB,

  USER,

  PIN,

  loadSources,

  querySets,

  loadCore,

  preflight

};

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[GIFT REPOSITORY PREFLIGHT FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}