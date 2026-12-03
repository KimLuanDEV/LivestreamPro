
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.0

   ACTUAL GIFT & PK SOCKET INTEGRATION
   SOURCE, BOOT, AUTHORITY & TRANSPORT AUDIT

   NO DATABASE CONNECTION
   NO APPLICATION BOOT
   NO FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const net = require("node:net");

const VERSION = "V22.0D.3B.7D.0";

const checks = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  checks.push(name);

  console.log(
    "[CHECK]",
    name,
    "PASS"
  );

}

/* ==========================================
   VERIFIED SOURCE FINGERPRINTS
========================================== */

const RAW = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-runtime-transaction.js":
    "e0cdf91b163ff61b4f454782377611afec98c6bc2be22fce795bacc882189014",

  "lsp-pk-runtime.js":
    "22889ce0d02c5010974ec5d682c3cbf4f5efb60c3d21c5c5bd3715fe71a5897b",

  "lsp-render-agent-http-realtime-lab.js":
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7",

  "lsp-render-agent-notification-lab.js":
    "7312fb9bee323756d7892afa2071b063a3412a9cd10c55d250dc1128bec41694",

  "lsp-render-live-gift-pk-source-lab.js":
    "b17447076bbd52c38e5e8741510e0d429eec39a24730f0030d7b8e04d8c3776e",

  "lsp-render-live-gift-pk-authorization-lab.js":
    "fc9fea7f045d12e03fff23485a10e7ead5b79c464ad180530f5ea28186508ee3",

  "lsp-render-live-gift-repository-lab.js":
    "b014443258d01181eca78605447501ee1694670a16f8f4384fd5e47d3ee7d7a9",

  "lsp-render-live-gift-repository-commit-lab.js":
    "ec4612485265b29e92b32773a243f861e499246b6dbd04385c19579f5d349c02",

  "lsp-render-pk-repository-lab.js":
    "bb8a8325d1d9a9af46b67d2844c8236e6f9c0ecff4b5e66d5c7f63bd8ff0e74c",

  "lsp-render-pk-repository-commit-lab.js":
    "c82e903344419fb40c22bbe21e5a9e783d6fd79100c1784e1ab06aee0a70a055"

});

const GENERATED = Object.freeze({

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  application:
    "4f7546908e8ee2ad580fdad2380d96f53e628e78ebfa89c93b69ae0a8d600907",

  content:
    "e0ebb11cf0b38b5c1dc6db71f2eaebc9c4001a1a335076f16454a2a890ff0641",

  boot:
    "afd04ea2a270ecc893e82688013f2032676d768ece7ed805f5b7f244cf2b6160",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b"

});

const PATCHED_RUNTIME =
  "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d";

const SQL_ALLOWLIST =
  "b1e0936cfdb2476ae99810670568aca32e87509f6837597d7540f591561a5620";

/* ==========================================
   STRICT SOURCE HELPERS
========================================== */

function syntax(source) {

  assert.ok(
    typeof source === "string" &&
    source.trim().length > 0,
    "EMPTY_SOURCE"
  );

  vm.compileFunction(source, [

    "require",
    "module",
    "__filename",
    "__dirname"

  ]);

}

function markers(source, values) {

  for (const value of values) {

    assert.ok(
      source.includes(value),
      "SOURCE_MARKER_MISSING:" + value
    );

  }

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

/* ==========================================
   ISOLATED WORKER GUARD
========================================== */

function guard() {

  assert.equal(
    process.argv[2],
    "--check"
  );

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker"
  );

  assert.equal(
    process.env.LSP_WALLET_AUTHORITY,
    "JSON"
  );

  assert.equal(
    process.env.LSP_RUNTIME_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  for (const key of [

    "RESTORE_URL",
    "LAB_SQL_URL",
    "LSP_DATABASE_URL",
    "DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD",
    "SEPAY_PG_SECRET_KEY",
    "SEPAY_PG_IPN_SECRET"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_ENV:" + key
    );

  }

  assert.equal(

    process.env.LAB_ADMIN_TOPUP_REPO_SHA,

    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803"

  );

  assert.equal(

    process.env.LAB_AGENT_HTTP_SHA,

    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a"

  );

  assert.equal(

    process.env.LAB_AGENT_REALTIME_SHA,

    RAW["lsp-render-agent-http-realtime-lab.js"]

  );

  pass("ISOLATED_WORKER_ENVIRONMENT");

}

/* ==========================================
   NO NETWORK DURING SOURCE AUDIT
========================================== */

function denyNetwork() {

  net.Socket.prototype.connect = function () {

    throw Error(
      "GIFT_PK_SOCKET_SOURCE_NETWORK_DENIED"
    );

  };

}

/* ==========================================
   RAW SOURCE VERIFICATION
========================================== */

function loadRawSources() {

  const result = {};

  for (const [file, expected] of
    Object.entries(RAW)) {

    const raw = fs.readFileSync(
      path.join(__dirname, file)
    );

    assert.ok(
      raw.length > 0,
      "EMPTY_FILE:" + file
    );

    assert.equal(
      hash(raw),
      expected,
      "RAW_SOURCE_CHANGED:" + file
    );

    result[file] = raw.toString("utf8");

    syntax(result[file]);

    pass("RAW_SOURCE:" + file);

  }

  return result;

}

/* ==========================================
   REUSE VERIFIED GENERATED SOURCE LOADER

   Never invoke previous main().
   Never execute previous COMMIT checkpoint.
========================================== */

function loadGeneratedSources() {

  const auth = require(
    "./lsp-render-live-gift-pk-authorization-lab"
  );

  const generated = auth.loadSources();

  denyNetwork();

  for (const [name, expected] of
    Object.entries(GENERATED)) {

    assert.equal(
      hash(generated[name]),
      expected,
      "GENERATED_SOURCE_CHANGED:" + name
    );

    syntax(generated[name]);

    pass("GENERATED_SOURCE:" + name);

  }

  const runtime = auth.patchRuntime(
    generated.runtime
  );

  assert.equal(
    hash(runtime),
    PATCHED_RUNTIME,
    "PATCHED_RUNTIME_CHANGED"
  );

  syntax(runtime);

  pass("AUTHORIZATION_PATCHED_RUNTIME");

  return {

    ...generated,

    originalRuntime: generated.runtime,

    runtime,

    auth

  };

}

/* ==========================================
   PRESERVE VERIFIED SQL ALLOWLIST
========================================== */

function auditAllowlist(src) {

  const gift = require(
    "./lsp-render-live-gift-repository-lab"
  );

  const pk = require(
    "./lsp-render-pk-repository-lab"
  );

  const giftQueries = gift.querySets(
    src.runtime,
    src.auth
  );

  const queries = pk.querySets({

    runtime: src.runtime,

    giftQueries

  });

  assert.equal(queries.read.size, 11);
  assert.equal(queries.write.size, 5);

  assert.equal(
    pk.allowlistHash(queries),
    SQL_ALLOWLIST,
    "PK_SQL_ALLOWLIST_CHANGED"
  );

  pass("VERIFIED_PK_SQL_SCOPE_11_READ_5_WRITE");

  return queries;

}

/* ==========================================
   ACTUAL BOOT SOURCE AUDIT
========================================== */

function auditBoot(src) {

  markers(src.boot, [

    'require("./lsp-render-agent-notification-lab")',

    'require.resolve("./lsp-render-agent-notification-lab")',

    "LAB_AGENT_REALTIME_SHA",

    "LAB_NOTICE_AGENT_UID",

    "NOTICE_AND_AUTH_REAL_COMMIT_COUNTS_VERIFIED"

  ]);

  pass("VERIFIED_PREVIOUS_BOOT_CHAIN");

  /*
   * The previous boot is intentionally NOT
   * executed. Its parent preparation belongs
   * to the completed notification checkpoint.
   */

  return {

    oldNotificationBootReusableAsSource: true,

    oldNotificationBootExecutableForNewStage: false

  };

}

/* ==========================================
   SQL AUTHORITY AUDIT
========================================== */

function auditAuthority(raw, src) {

  const server = raw["server.js"];

  const provider = section(

    server,

    "function getRuntimeTransferService() {",

    'const fs = require("fs");'

  );

  markers(provider, [

    'status.authority !== "POSTGRESQL"',

    "status.sqlAuthoritative !== true",

    "status.runtimeWriterEnabled !== true",

    "status.cutoverReady !== true",

    ".createProductionRepository()",

    ".createPkRuntime(repository)"

  ]);

  pass("PRODUCTION_PROVIDER_GUARD_PRESERVED");

  const pkReady = section(

    server,

    "function lspPkSqlRuntimeReady() {",

    "async function lspStartSqlPkRound("

  );

  markers(pkReady, [

    "lspSqlTransferEnabled()",

    "lspSqlAccountReady()",

    "lspSqlLifecycleReady()",

    'process.env.LSP_PK_SQL_RUNTIME_ENABLED === "true"'

  ]);

  pass("PK_AUTHORITY_DEPENDENCIES");

  markers(src.application, [

    "module.labReady()",

    "module.labFinancial()",

    "function lspVerifiedSocketIdentity("

  ]);

  pass("EXISTING_APPLICATION_LAB_BRIDGE");

}

/* ==========================================
   VERIFIED SOCKET IDENTITY
========================================== */

function auditIdentity(src) {

  markers(src.application, [

    "securityAuth.getSocketIdentity(socket)",

    "lspDeletionTombstones.has(identity.uid)",

    "lspSqlAuthMutationPending.has(identity.uid)",

    "socket.handshake.headers.cookie"

  ]);

  pass("VERIFIED_COOKIE_SOCKET_IDENTITY");

}

/* ==========================================
   ACTUAL LIVE ROOM TRANSPORT
========================================== */

function auditLiveRooms(src) {

  markers(src.application, [

    'socket.on("room-generate-id",',

    'socket.on("room-check",',

    'socket.on("join-room",',

    'socket.on("live-start",',

    'socket.on("live-stop",',

    'socket.on("host-stream-ready",',

    'socket.on("sfu:join-ack",',

    "function getAuthorizedSfuChatRoom(",

    "function pkHost("

  ]);

  pass("ACTUAL_LIVE_ROOM_SOCKET_HANDLERS");

}

/* ==========================================
   ACTUAL GIFT HANDLER
========================================== */

function auditGift(src) {

  const server = src.application;

  markers(server, [

    'socket.on("sfu:gift:send",',

    'socket.on("virtual-live:gift:send",',

    'socket.on("sfu:gift:balance",',

    'socket.on("sfu:supporters:get",',

    "async function lspSendSqlGift(",

    "async function lspReadSqlGiftAccounts(",

    "autoPk: true",

    "retryWithSameRequestId: true",

    "assertAuthorized: authorized"

  ]);

  pass("ACTUAL_SQL_GIFT_SOCKET_ROUTER");

}

/* ==========================================
   ACTUAL PK HANDLERS
========================================== */

function auditPk(src) {

  markers(src.application, [

    'socket.on("sfu:pk:invite",',

    'socket.on("sfu:pk:respond",',

    'socket.on("sfu:pk:state",',

    'socket.on("sfu:pk:stop",',

    'socket.on("sfu:pk:rematch-invite",',

    'socket.on("sfu:pk:rematch-respond",',

    "async function lspOpenSqlPkRound(",

    "async function lspStartSqlPkRound(",

    "async function lspRefreshSqlPkScores(",

    "async function lspFinalizeSqlPkMatch("

  ]);

  pass("ACTUAL_PERSISTENT_PK_SOCKET_ROUTER");

  markers(src.application, [

    'const PK_DURATION = 180000;',

    '"sfu:pk:score"',

    '"sfu:pk:round-ended"',

    "async function lspRecoverSqlPkRounds(",

    "await lspRecoverSqlPkRounds();",

    "repository.listUnsettledPkRounds("

  ]);

  pass("PK_SCORE_SETTLEMENT_RECOVERY_SOURCE");

}

/* ==========================================
   REUSE ACTUAL ENGINE.IO POLLING TRANSPORT
========================================== */

function auditTransport(raw) {

  const source =
    raw["lsp-render-agent-notification-lab.js"];

  const transport = section(

    source,

    "function createTransport(baseUrl, origin) {",

    "async function runTests(ctx, {"

  );

  markers(transport, [

    '"127.0.0.1"',

    'new URL("/socket.io/", baseUrl)',

    'url.searchParams.set("EIO", "4")',

    'url.searchParams.set("transport", "polling")',

    "Cookie: client.cookie",

    "async function connect(cookie = null)",

    "async function emit(client, event, payload)",

    "async function ack(client, event, payload)",

    "async function close()",

    "return { connect, emit, ack, close };"

  ]);

  syntax(transport);

  pass("VERIFIED_REAL_ENGINE_IO_TRANSPORT");

  return hash(transport);

}

/* ==========================================
   SOURCE AUDIT ENTRYPOINT
========================================== */

function main() {

  guard();

  denyNetwork();

  const raw = loadRawSources();

  const src = loadGeneratedSources();

  const queries = auditAllowlist(src);

  const boot = auditBoot(src);

  auditAuthority(raw, src);

  auditIdentity(src);

  auditLiveRooms(src);

  auditGift(src);

  auditPk(src);

  const transportSha = auditTransport(raw);

  console.log(
    "[TRANSPORT SOURCE SHA256]",
    transportSha
  );

  const report = {

    version: VERSION,

    checksPassed: checks.length,

    rawSourcesVerified: Object.keys(RAW).length,

    generatedSourcesVerified:
      Object.keys(GENERATED).length,

    patchedRuntimeVerified: true,

    sqlReadTemplates: queries.read.size,

    sqlWriteTemplates: queries.write.size,

    sqlAllowlistSha256:
      SQL_ALLOWLIST,

    transportSha256: transportSha,

    ...boot,

    actualSocketTransportSourceVerified: true,

    actualSocketIntegrationVerified: false,

    applicationStarted: false,

    databaseConnected: false,

    financialMutationCount: 0,

    authMutationCount: 0,

    previousCommitCheckpointExecuted: false,

    sourceFilesChanged: false,

    productionCutover: false,

    status:
      "PASS_GIFT_PK_SOCKET_SOURCE_PREFLIGHT"

  };

  assert.equal(checks.length, 28);

  console.log(
    "\n[GIFT PK SOCKET SOURCE REPORT]",
    JSON.stringify(report, null, 2)
  );

}

try {

  main();

} catch (error) {

  console.error(
    "[GIFT PK SOCKET SOURCE FAILED]",
    error.code || error.name,
    error.message
  );

  process.exitCode = 1;

}
