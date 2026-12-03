"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7A

   LIVE GIFT & PK SOURCE AUDIT

   NO DATABASE CONNECTION
   NO FINANCIAL MUTATION
   NO APPLICATION BOOT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");
const net = require("node:net");

const VERSION = "V22.0D.3B.7A";

const checks = [];
const findings = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

function finding(name, status) {

  findings.push({ name, status });

  console.log("[AUDIT]", name, status);

}

/* ==========================================
   BLOCK ALL NETWORK CONNECTIONS
========================================== */

net.Socket.prototype.connect = function () {

  throw new Error(
    "SOURCE_AUDIT_NETWORK_DENIED"
  );

};

/* ==========================================
   VERIFIED RAW SOURCE FINGERPRINTS
========================================== */

const RAW_PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-runtime-transaction.js":
    "e0cdf91b163ff61b4f454782377611afec98c6bc2be22fce795bacc882189014",

  "lsp-pk-runtime.js":
    "22889ce0d02c5010974ec5d682c3cbf4f5efb60c3d21c5c5bd3715fe71a5897b",

  "lsp-render-admin-topup-source-lab.js":
    "91f3442d747db3494b8132d65447ff5f2b1a389bda8baa9431beac5e352ac57e",

  "lsp-render-agent-http-realtime-lab.js":
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7",

  "lsp-render-agent-notification-lab.js":
    "7312fb9bee323756d7892afa2071b063a3412a9cd10c55d250dc1128bec41694"

});

/* ==========================================
   VERIFIED GENERATED SOURCE FINGERPRINTS
========================================== */

const GENERATED_PIN = Object.freeze({

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  application:
    "4f7546908e8ee2ad580fdad2380d96f53e628e78ebfa89c93b69ae0a8d600907",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b",

  content:
    "e0ebb11cf0b38b5c1dc6db71f2eaebc9c4001a1a335076f16454a2a890ff0641",

  boot:
    "afd04ea2a270ecc893e82688013f2032676d768ece7ed805f5b7f244cf2b6160"

});

/* ==========================================
   STRICT SOURCE HELPERS
========================================== */

function syntax(source) {

  vm.compileFunction(source, [

    "require",
    "module",
    "__filename",
    "__dirname"

  ]);

}

function section(source, start, end) {

  const i = source.indexOf(start);

  const j = source.indexOf(
    end,
    i + start.length
  );

  assert.ok(

    i >= 0 &&

    j > i &&

    source.indexOf(
      start,
      i + start.length
    ) === -1,

    "SECTION_MISMATCH:" + start

  );

  return source.slice(i, j);

}

function requireMarkers(source, markers) {

  for (const marker of markers) {

    assert.ok(

      source.includes(marker),

      "SOURCE_MARKER_MISSING:" + marker

    );

  }

}

function compile(file, source) {

  const filename = path.join(
    __dirname,
    file
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = module.paths.slice();

  m._compile(source, filename);

  m.loaded = true;

  return m.exports;

}

/* ==========================================
   RAW SOURCE VERIFICATION
========================================== */

function verifyRawSources() {

  const output = {};

  for (const [file, expected] of
    Object.entries(RAW_PIN)) {

    const raw = fs.readFileSync(

      path.join(__dirname, file)

    );

    assert.equal(

      hash(raw),

      expected,

      "RAW_SOURCE_CHANGED:" + file

    );

    const source = raw.toString("utf8");

    syntax(source);

    output[file] = source;

    pass("RAW_SOURCE:" + file);

  }

  return output;

}

/* ==========================================
   REUSE VERIFIED NOTIFICATION SOURCE CHAIN

   Export source generators in RAM only.
   Never invoke openParent or runTests.
========================================== */

function loadGeneratedSources(raw) {

  const file =
    "lsp-render-agent-notification-lab.js";

  const source = raw[file] + `

module.exports.auditSources = function () {

  return {

    account: base.accountSource(),

    application: applicationSource(),

    runtime: src.runtime,

    content: contentSource(),

    boot: bootSource()

  };

};

`;

  const previous = compile(file, source);

  assert.equal(

    typeof previous.auditSources,

    "function"

  );

  const generated = previous.auditSources();

  for (const [name, expected] of
    Object.entries(GENERATED_PIN)) {

    assert.equal(

      hash(generated[name]),

      expected,

      "GENERATED_SOURCE_CHANGED:" + name

    );

    syntax(generated[name]);

    pass("GENERATED_SOURCE:" + name);

    console.log(

      "[SOURCE SHA256]",

      name,

      hash(generated[name])

    );

  }

  return generated;

}

/* ==========================================
   LIVE GIFT TRANSACTION AUDIT
========================================== */

function auditGift(runtime) {

  const gift = section(

    runtime,

    "async function sendLiveGift(input)",

    "function validateInvoice(invoice)"

  );

  requireMarkers(gift, [

    "requireLiveGiftAuthorization",

    "GIFT_AUTHORIZATION_REQUIRED",

    "GIFT_AUTHORIZATION_DENIED",

    "SELF_GIFT_NOT_ALLOWED",

    "[1, 5, 10, 20, 50]",

    "INVALID_GIFT_REQUEST_ID",

    "const scope = \"gift:user:\"",

    "const type = \"gift.live.send\"",

    "await lockRequest(",

    "await lockWallets(",

    "await insertOperation(",

    "await applyMutation(",

    "legacy.live.gift.archive",

    "REQUEST_PAYLOAD_CONFLICT"

  ]);

  pass("LIVE_GIFT_TRANSACTION_STRUCTURE");

  /* Verify all three wallet mutations. */

  const entries = section(

    gift,

    "const entries = [",

    "const receipt = {"

  );

  requireMarkers(entries, [

    '"coins"',

    '"coin_sent"',

    '"coin_received"',

    "-value",

    "value"

  ]);

  assert.equal(

    [...entries.matchAll(
      /planMutation\s*\(/g
    )].length,

    3

  );

  pass("THREE_ATOMIC_GIFT_MUTATIONS");

  /* Current receipt replay. */

  if (
    /if\s*\(existing\)\s*return existing;/
      .test(gift)
  ) {

    finding(

      "LIVE_GIFT_REPLAY_AUTHORIZATION",

      "PATCH_REQUIRED"

    );

  } else {

    finding(

      "LIVE_GIFT_REPLAY_AUTHORIZATION",

      "MANUAL_REVIEW_REQUIRED"

    );

  }

  /* Historical receipt replay. */

  const historical = section(

    gift,

    "if (previous.length) {",

    "/* Resolve round only for a new transaction */"

  );

  finding(

    "HISTORICAL_GIFT_REPLAY_AUTHORIZATION",

    historical.includes("await assertAuthorized()")

      ? "RECHECK_PRESENT_REVIEW_REQUIRED"

      : "PATCH_REQUIRED"

  );

  console.log(

    "[GIFT SECTION SHA256]",

    hash(gift)

  );

}

/* ==========================================
   PK TRANSACTION & RECOVERY AUDIT
========================================== */

function auditPk(runtime, pkRuntime) {

  const open = section(

    runtime,

    "async function openPkRound(input)",

    "async function verifyPkGift(client, input)"

  );

  requireMarkers(open, [

    "productionPkEnabled",

    "PK_AUTHORIZATION_REQUIRED",

    "PK_AUTHORIZATION_DENIED",

    "await lockPkParticipants(",

    "await assertPkParticipantsFree(",

    "await lockWallets(",

    "await pkDatabaseNow(",

    "await insertOperation("

  ]);

  const settlement = section(

    runtime,

    "async function finishPkRound(roundId, reason)",

    "async function listUnsettledPkRounds("

  );

  requireMarkers(settlement, [

    "await lockPkRound(",

    "await readPkRound(",

    "await calculatePkScores(",

    "PK_ROUND_STILL_PLAYING",

    "pk.round.settle",

    "winnerRoom",

    "entries: []"

  ]);

  requireMarkers(pkRuntime, [

    "repo.openPkRound(",

    "repo.getPkRound(",

    "repo.settlePkRound(",

    "repo.cancelPkRound(",

    "repo.listUnsettledPkRounds(",

    "PK_SCORE_OVERFLOW",

    '"server_restart"'

  ]);

  pass("PK_REPOSITORY_SETTLEMENT_STRUCTURE");

  if (
    /if\s*\(previous\)\s*return previous;/
      .test(open)
  ) {

    finding(

      "PK_OPEN_REPLAY_AUTHORIZATION",

      "PATCH_REQUIRED"

    );

  } else {

    finding(

      "PK_OPEN_REPLAY_AUTHORIZATION",

      "MANUAL_REVIEW_REQUIRED"

    );

  }

  console.log(

    "[PK OPEN SECTION SHA256]",

    hash(open)

  );

  console.log(

    "[PK SETTLEMENT SECTION SHA256]",

    hash(settlement)

  );

}

/* ==========================================
   APPLICATION AUTHORITY AUDIT
========================================== */

function auditApplication(application) {

  requireMarkers(application, [

    'socket.on("sfu:gift:send",',

    'socket.on("virtual-live:gift:send",',

    'socket.on("sfu:pk:invite",',

    'socket.on("sfu:pk:respond",',

    'socket.on("sfu:pk:stop",',

    "function lspVerifiedSocketIdentity(",

    "async function lspSendSqlGift(",

    "async function lspReadSqlGiftAccounts(",

    "async function lspOpenSqlPkRound(",

    "function lspPkSqlRuntimeReady(",

    "autoPk: true",

    "LSP_PK_SQL_RUNTIME_ENABLED"

  ]);

  pass("ACTUAL_APPLICATION_GIFT_PK_ROUTERS");

  requireMarkers(application, [

    "async function lspRecoverSqlPkRounds(",

    "await lspRecoverSqlPkRounds();",

    "function lspEmitSqlCoinUpdate(",

    "async function lspRefreshSqlPkScores(",

    "async function lspGetSfuGiftStats(",

    "getSfuGiftSummary(",

    "retryWithSameRequestId: true"

  ]);

  pass("APPLICATION_RECOVERY_AND_WALLET_SYNC");

}

/* ==========================================
   SOURCE AUDIT ENTRYPOINT
========================================== */

function main() {

  assert.equal(process.argv[2], "--check");

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY || "JSON",

    "JSON"

  );

  assert.notEqual(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "true"

  );

  const raw = verifyRawSources();

  const generated = loadGeneratedSources(raw);

  auditGift(generated.runtime);

  auditPk(

    generated.runtime,

    raw["lsp-pk-runtime.js"]

  );

  auditApplication(generated.application);

  console.log(

    "\n[LIVE GIFT PK SOURCE AUDIT REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      findings,

      sourceFilesChanged: false,

      databaseConnected: false,

      financialMutationCount: 0,

      applicationStarted: false,

      productionCutover: false,

      status: "PASS_LIVE_GIFT_PK_SOURCE_AUDIT"

    }, null, 2)

  );

}

try {

  main();

} catch (error) {

  console.error(

    "[SOURCE AUDIT FAILED]",

    error.code || error.name,

    error.message

  );

  process.exitCode = 1;

}