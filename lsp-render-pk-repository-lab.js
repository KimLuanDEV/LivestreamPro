"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7C.0

   PERSISTENT PK REPOSITORY PREFLIGHT

   VERIFIED GIFT RUNTIME
   SCOPED PK SQL ALLOWLIST

   NO DATABASE CONNECTION
   NO FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const net = require("node:net");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.7C.0";

const PIN = Object.freeze({

  giftRepository:
    "b014443258d01181eca78605447501ee1694670a16f8f4384fd5e47d3ee7d7a9",

  giftCommit:
    "ec4612485265b29e92b32773a243f861e499246b6dbd04385c19579f5d349c02",

  runtime:
    "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d",

  giftAllowlist:
    "4d11d9d8ea8f0b5bc8ee0b2184b87b7a93f66518b066b44a191243991a52de0f",

  pkOpen:
    "1f798ee10253535fa6cb270fa0ec33fc3ce9177b92882b74bffb1f6179261e72",

  pkSettlement:
    "995086f759be0d8c47b41cd5c378625b14bc31e18ef73b4824036fadcab965a4",

  pkAdapter:
    "22889ce0d02c5010974ec5d682c3cbf4f5efb60c3d21c5c5bd3715fe71a5897b"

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

  return s.slice(i,j);

}

function allowlistHash(queries) {

  return hash(

    JSON.stringify({

      read: [...queries.read].sort(),

      write: [...queries.write].sort()

    })

  );

}

/* ==========================================
   VERIFIED GIFT SOURCE CHAIN

   Reuse repository source loader only.
   Never import the Real COMMIT entrypoint.
========================================== */

function loadSources() {

  pinned(

    "lsp-render-live-gift-repository-lab.js",

    PIN.giftRepository

  );

  pinned(

    "lsp-render-live-gift-repository-commit-lab.js",

    PIN.giftCommit

  );

  pinned(

    "lsp-pk-runtime.js",

    PIN.pkAdapter

  );

  const base = require(

    "./lsp-render-live-gift-repository-lab"

  );

  const src = base.loadSources();

  assert.equal(

    hash(src.runtime),

    PIN.runtime

  );

  assert.equal(

    hash(src.auth.pkSection(src.runtime)),

    PIN.pkOpen

  );

  assert.equal(

    hash(
      src.auth.settlementSection(src.runtime)
    ),

    PIN.pkSettlement

  );

  const giftQueries = base.querySets(

    src.runtime,

    src.auth

  );

  assert.equal(

    allowlistHash(giftQueries),

    PIN.giftAllowlist

  );

  return {

    ...src,

    giftQueries,

    core: base.loadCore(src.runtime),

    pkAdapter: require("./lsp-pk-runtime")

  };

}

/* ==========================================
   PK SQL SCOPE

   Extract only existing PK implementation.

   Preserve the five verified Gift writes.
   No new SQL write template is permitted.
========================================== */

function querySets(src) {

  const pk = section(

    src.runtime,

    "function assertPkLabEnabled()",

    "async function getWallet(uid)"

  );

  const read = new Set(
    src.giftQueries.read
  );

  const write = new Set(
    src.giftQueries.write
  );

  const extra = new Set();

  const templates = [

    ...pk.matchAll(

      /client\.query\(\s*`([\s\S]*?)`/g

    )

  ].map(x => norm(x[1]));

  assert.ok(templates.length > 0);

  for(const q of templates) {

    assert.ok(

      q.startsWith("SELECT "),

      "UNEXPECTED_PK_WRITE_TEMPLATE"

    );

    assert.ok(!q.includes(";"));

    assert.ok(!q.includes("${"));

    assert.ok(

      !/\blsp_runtime\.holds\b/.test(q),

      "PK_HOLD_ACCESS_DENIED"

    );

    if(!read.has(q)) {

      extra.add(q);

    }

    read.add(q);

  }

  assert.equal(

    extra.size,

    6,

    "UNEXPECTED_PK_READ_SCOPE"

  );

  assert.equal(read.size,11);

  assert.equal(write.size,5);

  assert.deepEqual(

    [...write].sort(),

    [...src.giftQueries.write].sort()

  );

  return {read,write,extra};

}

/* ==========================================
   VERIFY PK REPOSITORY SOURCE INVARIANTS
========================================== */

function auditRuntime(src) {

  const open = src.auth.pkSection(
    src.runtime
  );

  const settle = src.auth.settlementSection(
    src.runtime
  );

  const scores = section(

    src.runtime,

    "async function calculatePkScores(",

    "async function getPkRound("

  );

  const verify = section(

    src.runtime,

    "async function verifyPkGift(",

    "async function calculatePkScores("

  );

  const gift = src.auth.giftSection(
    src.runtime
  );

  assert.ok(

    open.includes("entries: []") &&

    !open.includes("applyMutation(")

  );

  pass("PK_OPEN_NO_WALLET_MUTATION");

  assert.ok(

    settle.includes("entries: []") &&

    !settle.includes("applyMutation(")

  );

  pass("PK_SETTLEMENT_NO_WALLET_MUTATION");

  for(const marker of [

    "SUM(",

    "receipt->>'amount'",

    "operation_type = 'gift.live.send'",

    "receipt->>'source' = 'sfu'",

    "receipt->>'pkRoundId' = $1",

    "GROUP BY receipt->>'roomId'"

  ]) {

    assert.ok(

      scores.includes(marker),

      "PK_SCORE_MARKER_MISSING:" + marker

    );

  }

  pass("PK_SCORE_FROM_COMMITTED_GIFTS");

  for(const marker of [

    "PK_ROUND_ALREADY_SETTLED",

    "PK_GIFT_PARTICIPANT_MISMATCH",

    "round.hosts[index] === input.toUid",

    "round.sessions[index] === input.liveSession",

    "now >= round.startAt",

    "now < round.endAt",

    "PK_ROUND_EXPIRED"

  ]) {

    assert.ok(

      verify.includes(marker),

      "PK_GIFT_MARKER_MISSING:" + marker

    );

  }

  pass("PK_GIFT_ROOM_SESSION_TIME_GUARDS");

  for(const marker of [

    "await lockPkParticipants(",

    "await findActivePkForGift(",

    "await lockPkRound(",

    "await verifyPkGift(",

    "PK_SCORE_OVERFLOW"

  ]) {

    assert.ok(

      gift.includes(marker),

      "PK_AUTO_GIFT_MARKER_MISSING:" + marker

    );

  }

  pass("AUTO_PK_GIFT_ROUTING");

  assert.ok(

    settle.includes(

      'reason !== "timeout" ||'

    ) &&

    settle.includes(

      "now >= round.endAt"

    ) &&

    settle.includes(

      "PK_ROUND_STILL_PLAYING"

    )

  );

  pass("DATABASE_CLOCK_SETTLEMENT_GUARD");

}

/* ==========================================
   VERIFY PK POLICY AND REPOSITORY API

   No transaction transport is available.
========================================== */

async function verifyPolicy(src) {

  let transactionCalls = 0;

  const policy = {

    requireLiveGiftAuthorization:true,

    labPkEnabled:false,

    labGameEnabled:false,

    validateUid() {

      throw Error("PREFLIGHT_UID_DENIED");

    },

    validateActor() {

      throw Error("PREFLIGHT_ACTOR_DENIED");

    },

    run() {

      transactionCalls++;

      throw Error(

        "PREFLIGHT_TRANSACTION_DENIED"

      );

    }

  };

  const disabled = src.core.createRepositoryCore(

    null,

    {

      ...policy,

      productionPkEnabled:false

    }

  );

  await assert.rejects(

    ()=>disabled.openPkRound({}),

    {code:"PK_RUNTIME_NOT_ACTIVATED"}

  );

  assert.equal(transactionCalls,0);

  pass("PK_DISABLED_POLICY_FAIL_CLOSED");

  const enabled = src.core.createRepositoryCore(

    null,

    {

      ...policy,

      productionPkEnabled:true

    }

  );

  for(const method of [

    "openPkRound",

    "getPkRound",

    "settlePkRound",

    "cancelPkRound",

    "listUnsettledPkRounds",

    "sendLiveGift"

  ]) {

    assert.equal(

      typeof enabled[method],

      "function"

    );

  }

  await assert.rejects(

    ()=>enabled.openPkRound({}),

    {code:"PK_AUTHORIZATION_REQUIRED"}

  );

  assert.equal(transactionCalls,0);

  pass("PK_OPEN_AUTHORIZATION_REQUIRED");

  const pk = src.pkAdapter.createPkRuntime(
    enabled
  );

  for(const method of [

    "open",

    "state",

    "finish",

    "listUnsettled",

    "recoverOrphan"

  ]) {

    assert.equal(

      typeof pk[method],

      "function"

    );

  }

  assert.equal(transactionCalls,0);

  pass("ACTUAL_PK_RUNTIME_ADAPTER");

}

/* ==========================================
   PREFLIGHT
========================================== */

async function preflight() {

  const src = loadSources();

  pass("VERIFIED_GIFT_AND_PK_SOURCE_CHAIN");

  vm.compileFunction(src.runtime,[

    "require",

    "module",

    "__filename",

    "__dirname"

  ]);

  pass("PK_RUNTIME_SYNTAX");

  const queries = querySets(src);

  pass("PK_ONLY_READ_SCOPE");

  pass("GIFT_WRITE_ALLOWLIST_UNCHANGED");

  auditRuntime(src);

  await verifyPolicy(src);

  return {

    ...src,

    queries

  };

}

async function main() {

  assert.equal(process.argv[2],"--check");

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY || "JSON",

    "JSON"

  );

  assert.notEqual(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "true"

  );

  for(const key of [

    "RESTORE_URL",

    "LAB_SQL_URL",

    "LSP_DATABASE_URL",

    "DATABASE_URL",

    "LSP_RUNTIME_WRITER_PASSWORD",

    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(

      process.env[key],

      undefined,

      "UNSAFE_ENV:" + key

    );

  }

  const originalConnect =
    net.Socket.prototype.connect;

  let src;

  try {

    net.Socket.prototype.connect =

      function () {

        throw Error(

          "PK_PREFLIGHT_NETWORK_DENIED"

        );

      };

    src = await preflight();

  } finally {

    net.Socket.prototype.connect =
      originalConnect;

  }

  pass("SOURCE_NETWORK_GUARD_RESTORED");

  assert.equal(checks.length,14);

  console.log(

    "\n[PK ADDITIONAL READ SQL]"

  );

  for(const q of [...src.queries.extra].sort()) {

    console.log("[PK READ]",q);

  }

  console.log(

    "[PK SQL ALLOWLIST SHA256]",

    allowlistHash(src.queries)

  );

  console.log(

    "\n[PK REPOSITORY PREFLIGHT REPORT]",

    JSON.stringify({

      version:VERSION,

      checksPassed:checks.length,

      sqlReadTemplates:src.queries.read.size,

      additionalPkReadTemplates:
        src.queries.extra.size,

      sqlWriteTemplates:src.queries.write.size,

      additionalWriteTemplates:0,

      databaseConnected:false,

      financialMutationCount:0,

      applicationStarted:false,

      productionCutover:false,

      status:"PASS_PK_REPOSITORY_PREFLIGHT"

    },null,2)

  );

}

module.exports = {

  VERSION,

  PIN,

  loadSources,

  querySets,

  allowlistHash,

  preflight

};

if(require.main === module) {

  main().catch(error=>{

    console.error(

      "[PK PREFLIGHT FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode=1;

  });

}