
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1C.0

   APPLICATION BRIDGE SOURCE
   UNKNOWN COMMIT RECOVERY GUARD

   NO APPLICATION BOOT
   NO DATABASE CONNECTION
   NO PRODUCTION SOURCE CHANGES
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const vm = require("node:vm");
const net = require("node:net");

const VERSION = "V22.0D.3B.7D.1C.0";

const PIN = Object.freeze({

  hardening:
    "3fac96b597bfa30b228bf29db24fae89a301543079dac23d1e1f0d59f2b1e96d",

  reader:
    "5040b68295b41a21629c0e76b715fd38f6e0f68c3383da51311d536b462d044a",

  writer:
    "f35ee24f65fc5f1143865a6a5ea373d8b3df39cdcf63c684bee00bf307f6d788",

  application:
    "4f7546908e8ee2ad580fdad2380d96f53e628e78ebfa89c93b69ae0a8d600907",

  writerAllowlist:
    "b1e0936cfdb2476ae99810670568aca32e87509f6837597d7540f591561a5620",

  readerAllowlist:
    "d924a6272d5335fa939ffc1e98f158f43edb01c03b2f4663f006086dcbddd9c7"

});

const checks = [];

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

function pass(name) {

  checks.push(name);

  console.log("[BRIDGE CHECK]", name, "PASS");

}

function guard() {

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
    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD",
    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_ENV:" + key
    );

  }

}

/* ==========================================
   EXACT SOURCE PATCHING
========================================== */

function once(source, pattern, replacement) {

  assert.ok(pattern instanceof RegExp);

  assert.equal(pattern.global, true);

  const matches = [...source.matchAll(pattern)];

  assert.equal(

    matches.length,

    1,

    "SOURCE_PATTERN_MISMATCH:" +
      pattern.source

  );

  return source.replace(
    pattern,
    () => replacement
  );

}

function section(source, start, end) {

  const a = source.indexOf(start);

  assert.ok(
    a >= 0,
    "SECTION_START_MISSING:" + start
  );

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(
    b > a,
    "SECTION_END_MISSING:" + end
  );

  return source.slice(a, b);

}

function patchSection(
  source,
  start,
  end,
  transform
) {

  const original = section(
    source,
    start,
    end
  );

  assert.equal(

    source.split(original).length - 1,

    1,

    "SECTION_NOT_UNIQUE"

  );

  return source.replace(

    original,

    () => transform(original)

  );

}

/* ==========================================
   APPLICATION RECONCILIATION LATCH

   No automatic reset.
   No authority fallback.
   Process-local state only.
========================================== */

const LATCH = `

let lspGiftPkReconciliationRequired = false;

function lspGiftPkRecoveryBlocked(error = null) {

  if (

    error?.code === "COMMIT_OUTCOME_UNKNOWN" ||

    error?.code ===
      "GIFT_PK_RECONCILIATION_REQUIRED"

  ) {

    if (!lspGiftPkReconciliationRequired) {

      lspGiftPkReconciliationRequired = true;

      console.error(
        "[GIFT PK SAFETY]",
        "STOP_AND_RECONCILE_BEFORE_RETRY"
      );

    }

  }

  return lspGiftPkReconciliationRequired;

}

function lspAssertGiftPkRecoveryReady() {

  if (lspGiftPkRecoveryBlocked()) {

    throw Object.assign(

      new Error(
        "GIFT_PK_RECONCILIATION_REQUIRED"
      ),

      {
        code: "GIFT_PK_RECONCILIATION_REQUIRED"
      }

    );

  }

}

`;

/* ==========================================
   APPLICATION OVERLAY
========================================== */

function patchApplication(original) {

  assert.equal(

    hash(original),

    PIN.application,

    "GENERATED_APPLICATION_CHANGED"

  );

  let s = original;

  /* Preserve existing transaction routing. */

  s = once(

    s,

    /async function lspRunSqlTransfer\(work\) \{/g,

    LATCH + `

async function lspRunSqlTransfer(work) {

  lspAssertGiftPkRecoveryReady();

`

  );

  /*
   * Record an unknown transaction outcome
   * before returning the error to callers.
   */

  s = patchSection(

    s,

    "async function lspRunSqlTransfer(work)",

    "async function lspReadSqlTransferProjection(",

    code => once(

      code,

      /return await work\(\s*getRuntimeTransferService\(\)\s*\);\s*\} finally \{/g,

      `return await work(
      getRuntimeTransferService()
    );

  } catch (error) {

    lspGiftPkRecoveryBlocked(error);

    throw error;

  } finally {`

    )

  );

  /* ======================================
     PK OPEN / REMATCH

     Keep opening reservation on unknown.
     Do not cancel an unconfirmed round.
  ====================================== */

  s = patchSection(

    s,

    "async function lspStartSqlPkRound(",

    "async function lspRefreshSqlPkScores(",

    code => {

      let p = code;

      p = once(

        p,

        /if \(!lspPkSqlRuntimeReady\(\)\) \{/g,

        `if (lspGiftPkRecoveryBlocked()) {
    return false;
  }

  if (!lspPkSqlRuntimeReady()) {`

      );

      p = once(

        p,

        /if \(!attempted\) \{/g,

        `if (lspGiftPkRecoveryBlocked(error)) {

      // Keep reservations until reconciliation.
      // Do not issue a compensating transaction.

      token.reconciliationRequired = true;

      return false;

    }

    if (!attempted) {`

      );

      p = once(

        p,

        /async function cancelOpening\(\) \{/g,

        `async function cancelOpening() {

        if (lspGiftPkRecoveryBlocked()) {

          token.reconciliationRequired = true;

          return;

        }`

      );

      p = once(

        p,

        /if \(error\.code === "PK_ROUND_NOT_FOUND"\) \{/g,

        `if (lspGiftPkRecoveryBlocked(error)) {

            token.reconciliationRequired = true;

            return;

          }

          if (error.code === "PK_ROUND_NOT_FOUND") {`

      );

      return p;

    }

  );

  /* ======================================
     PK SETTLEMENT

     Never schedule another settlement
     after an unknown COMMIT.
  ====================================== */

  s = patchSection(

    s,

    "async function lspFinalizeSqlPkMatch(",

    "function pkPublicState(",

    code => {

      let p = code;

      p = once(

        p,

        /if \(reason !== "timeout"\) \{/g,

        `if (lspGiftPkRecoveryBlocked()) {

    clearTimeout(match.timer);

    match.timer = null;

    match.sqlReconciliationRequired = true;

    return false;

  }

  if (reason !== "timeout") {`

      );

      p = once(

        p,

        /match\.timer = setTimeout\(\s*\(\) => void lspFinalizeSqlPkMatch\(/g,

        `if (lspGiftPkRecoveryBlocked(error)) {

        clearTimeout(match.timer);

        match.timer = null;

        match.sqlReconciliationRequired = true;

        return false;

      }

      match.timer = setTimeout(

        () => void lspFinalizeSqlPkMatch(`

      );

      return p;

    }

  );

  /* ======================================
     LIVE GIFT ACK

     Unknown COMMIT is not a normal
     client retry condition.
  ====================================== */

  s = patchSection(

    s,

    "async function lspSendSqlGift(",

    "function lspSqlTransferEnabled(",

    code => {

      let p = code;

      p = once(

        p,

        /if \(\s*lspGiftInFlight\.has\(uid\) \|\|/g,

        `if (lspGiftPkRecoveryBlocked()) {

    return ack({

      ok: false,

      error: "GIFT_PK_RECONCILIATION_REQUIRED",

      retryWithSameRequestId: false,

      reconciliationRequired: true

    });

  }

  if (
    lspGiftInFlight.has(uid) ||`

      );

      p = once(

        p,

        /return fail\(\s*error\.code === "REQUEST_PAYLOAD_CONFLICT"/g,

        `if (lspGiftPkRecoveryBlocked(error)) {

      return ack({

        ok: false,

        error: "GIFT_PK_RECONCILIATION_REQUIRED",

        retryWithSameRequestId: false,

        reconciliationRequired: true

      });

    }

    return fail(
      error.code === "REQUEST_PAYLOAD_CONFLICT"`

      );

      return p;

    }

  );

  /*
   * Source is compiled for syntax only.
   * Never execute the generated application.
   */

  vm.compileFunction(s, [

    "require",
    "module",
    "__filename",
    "__dirname"

  ]);

  return s;

}

/* ==========================================
   VERIFIED PROVIDER SOURCE CHAIN
========================================== */

function loadBridge() {

  const raw = fs.readFileSync(

    "lsp-render-gift-pk-provider-hardening-lab.js"

  );

  assert.ok(raw.length > 0);

  assert.equal(hash(raw), PIN.hardening);

  const hardening = require(

    "./lsp-render-gift-pk-provider-hardening-lab"

  );

  const providers =
    hardening.loadProviders();

  assert.deepEqual(

    providers.fingerprints,

    {

      reader: PIN.reader,

      writer: PIN.writer

    }

  );

  const src =
    providers.writer.loadSources();

  assert.equal(
    hash(src.application),
    PIN.application
  );

  assert.equal(
    src.readQueries.fingerprint,
    PIN.readerAllowlist
  );

  assert.equal(src.queries.read.size, 11);
  assert.equal(src.queries.write.size, 5);

  const pk = require(
    "./lsp-render-pk-repository-lab"
  );

  assert.equal(

    pk.allowlistHash(src.queries),

    PIN.writerAllowlist

  );

  const application =
    patchApplication(src.application);

  return Object.freeze({

    providers,

    src,

    application,

    applicationSha256:
      hash(application)

  });

}

/* ==========================================
   RECOVERY LATCH REGRESSION

   Execute only the isolated helper and
   transaction dispatcher from the overlay.

   No application, session or SQL pool.
========================================== */

async function testDispatcher(application) {

  const code = section(

    application,

    "let lspGiftPkReconciliationRequired = false;",

    "async function lspReadSqlTransferProjection("

  );

  function fixture() {

    let calls = 0;

    const logs = [];

    const ctx = vm.createContext({

      lspLife: {
        state: "ready"
      },

      lspDeletionRunning: false,

      lspDeletionAsyncInFlight: 0,

      getRuntimeTransferService() {

        calls++;

        return Object.freeze({});

      },

      console: {

        error(...args) {

          logs.push(args);

        }

      }

    });

    vm.runInContext(

      code + `

globalThis.testRun = lspRunSqlTransfer;

globalThis.testBlocked =
  lspGiftPkRecoveryBlocked;

`,

      ctx

    );

    return {

      ctx,

      logs,

      calls: () => calls

    };

  }

  const first = fixture();

  assert.equal(

    await first.ctx.testRun(
      async () => "ok"
    ),

    "ok"

  );

  assert.equal(first.calls(), 1);

  assert.equal(

    first.ctx.lspDeletionAsyncInFlight,

    0

  );

  pass("NORMAL_TRANSACTION_DISPATCH");

  /* Ordinary rejection must not poison. */

  await assert.rejects(

    () => first.ctx.testRun(async () => {

      throw Object.assign(

        new Error("INSUFFICIENT_BALANCE"),

        { code: "INSUFFICIENT_BALANCE" }

      );

    }),

    { code: "INSUFFICIENT_BALANCE" }

  );

  assert.equal(

    first.ctx.testBlocked(),

    false

  );

  assert.equal(

    first.ctx.lspDeletionAsyncInFlight,

    0

  );

  pass("ORDINARY_ERROR_DOES_NOT_LATCH");

  /* Unknown outcome permanently latches. */

  await assert.rejects(

    () => first.ctx.testRun(async () => {

      throw Object.assign(

        new Error("COMMIT_OUTCOME_UNKNOWN"),

        { code: "COMMIT_OUTCOME_UNKNOWN" }

      );

    }),

    { code: "COMMIT_OUTCOME_UNKNOWN" }

  );

  assert.equal(
    first.ctx.testBlocked(),
    true
  );

  assert.equal(
    first.ctx.lspDeletionAsyncInFlight,
    0
  );

  assert.equal(first.logs.length, 1);

  pass("UNKNOWN_COMMIT_LATCHED");

  const oldCalls = first.calls();

  let workCalls = 0;

  await assert.rejects(

    () => first.ctx.testRun(async () => {

      workCalls++;

    }),

    { code: "GIFT_PK_RECONCILIATION_REQUIRED" }

  );

  assert.equal(workCalls, 0);

  assert.equal(first.calls(), oldCalls);

  pass("LATCH_BLOCKS_NEW_TRANSACTION_DISPATCH");

  assert.equal(

    first.ctx.testBlocked({
      code: "INSUFFICIENT_BALANCE"
    }),

    true

  );

  assert.equal(first.logs.length, 1);

  pass("LATCH_CANNOT_RESET_ON_NORMAL_ERROR");

  const second = fixture();

  await assert.rejects(

    () => second.ctx.testRun(async () => {

      throw Object.assign(

        new Error(
          "GIFT_PK_RECONCILIATION_REQUIRED"
        ),

        {
          code:
            "GIFT_PK_RECONCILIATION_REQUIRED"
        }

      );

    }),

    {
      code:
        "GIFT_PK_RECONCILIATION_REQUIRED"
    }

  );

  assert.equal(

    second.ctx.testBlocked(),

    true

  );

  pass("POISONED_PROVIDER_LATCH_PROPAGATION");

}

/* ==========================================
   VERIFY SOURCE ROUTING INVARIANTS
========================================== */

function testSource(bridge) {

  const old = bridge.src.application;
  const s = bridge.application;

  assert.equal(

    section(

      s,

      "function getRuntimeTransferService()",

      'const fs = require("fs")'

    ),

    section(

      old,

      "function getRuntimeTransferService()",

      'const fs = require("fs")'

    )

  );

  pass("PRODUCTION_PROVIDER_GUARD_UNCHANGED");

  function transferRoute(code) {

    return section(

      code,

      "function lspSqlTransferEnabled()",

      "/* Track asynchronous transaction work */"

    );

  }

  assert.equal(

    transferRoute(s),

    transferRoute(old)

  );

  pass("SQL_AUTHORITY_ROUTING_UNCHANGED");

  const open = section(

    s,

    "async function lspStartSqlPkRound(",

    "async function lspRefreshSqlPkScores("

  );

  const openCatch = open.indexOf(

    "if (lspGiftPkRecoveryBlocked(error))"

  );

  assert.ok(openCatch >= 0);

  assert.ok(

    openCatch <
    open.indexOf("if (!attempted)")

  );

  assert.match(

    open,

    /token\.reconciliationRequired = true;\s*return false;/

  );

  pass("UNKNOWN_PK_OPEN_STOPS_COMPENSATION");

  const cancel = section(

    open,

    "async function cancelOpening()",

    "void cancelOpening();"

  );

  assert.ok(

    cancel.indexOf(
      "if (lspGiftPkRecoveryBlocked())"
    ) <

    cancel.indexOf(
      "await lspFinishSqlPkRound("
    )

  );

  const cancelCatch = cancel.indexOf(

    "if (lspGiftPkRecoveryBlocked(error))"

  );

  assert.ok(cancelCatch >= 0);

  assert.ok(

    cancelCatch <
      cancel.indexOf("setTimeout(")

  );

  pass("PK_OPEN_CANCELLATION_RETRY_GUARDED");

  const settle = section(

    s,

    "async function lspFinalizeSqlPkMatch(",

    "function pkPublicState("

  );

  const stop = settle.indexOf(

    "if (lspGiftPkRecoveryBlocked(error))"

  );

  assert.ok(stop >= 0);

  assert.ok(

    stop <
      settle.indexOf(
        "match.timer = setTimeout("
      )

  );

  assert.match(

    settle,

    /match\.sqlReconciliationRequired = true;\s*return false;/

  );

  pass("UNKNOWN_PK_SETTLEMENT_RETRY_GUARDED");

  const gift = section(

    s,

    "async function lspSendSqlGift(",

    "function lspSqlTransferEnabled("

  );

  assert.equal(

    (
      gift.match(
        /retryWithSameRequestId: false/g
      ) || []
    ).length,

    2

  );

  assert.equal(

    (
      gift.match(
        /reconciliationRequired: true/g
      ) || []
    ).length,

    2

  );

  pass("UNKNOWN_GIFT_ACK_RETRY_DISABLED");

  /*
   * Keep startup recovery unchanged.
   * The future boot controller must
   * enforce a clean recovery baseline.
   */

  const recover = code => section(

    code,

    "async function lspRecoverSqlPkRounds()",

    "const lspPkOpening = new Map()"

  );

  assert.equal(

    recover(s),

    recover(old)

  );

  pass("STARTUP_RECOVERY_SOURCE_PRESERVED");

}

/* ==========================================
   OFFLINE ENTRYPOINT
========================================== */

async function main() {

  assert.equal(
    process.argv[2],
    "--check"
  );

  guard();

  pass("ISOLATED_OFFLINE_ENVIRONMENT");

  const connectBefore =
    net.Socket.prototype.connect;

  const listenBefore =
    net.Server.prototype.listen;

  let networkAttempts = 0;

  try {

    net.Socket.prototype.connect =
      function () {

        networkAttempts++;

        throw Error(
          "BRIDGE_NETWORK_DENIED"
        );

      };

    net.Server.prototype.listen =
      function () {

        networkAttempts++;

        throw Error(
          "BRIDGE_LISTENER_DENIED"
        );

      };

    const bridge = loadBridge();

    pass("HARDENED_PROVIDERS_PINNED");

    pass("ORIGINAL_SQL_SCOPES_PRESERVED");

    pass("APPLICATION_OVERLAY_SYNTAX");

    await testDispatcher(
      bridge.application
    );

    testSource(bridge);

    assert.equal(networkAttempts, 0);

    pass("NO_NETWORK_OR_APPLICATION_BOOT");

    console.log(

      "\n[GIFT PK APPLICATION BRIDGE REPORT]",

      JSON.stringify({

        version: VERSION,

        checksPassed: checks.length,

        originalApplicationSha256:
          PIN.application,

        patchedApplicationSha256:
          bridge.applicationSha256,

        hardenedReaderSha256:
          PIN.reader,

        hardenedWriterSha256:
          PIN.writer,

        readerSqlTemplates: 9,

        writerSqlReadTemplates: 11,

        writerSqlWriteTemplates: 5,

        transactionDispatcherRegression:
          true,

        applicationRecoveryLatch: true,

        recoveryLatchPersistent: false,

        pkOpenRetrySourceGuarded: true,

        pkSettlementRetrySourceGuarded:
          true,

        giftRetryAckSourceGuarded: true,

        productionProviderGuardPreserved:
          true,

        applicationStarted: false,

        databaseConnected: false,

        actualSocketIntegration: false,

        networkAttempts,

        financialMutationCount: 0,

        authMutationCount: 0,

        productionCutover: false,

        status:
          "PASS_GIFT_PK_APPLICATION_BRIDGE_SOURCE"

      }, null, 2)

    );

  } finally {

    net.Socket.prototype.connect =
      connectBefore;

    net.Server.prototype.listen =
      listenBefore;

  }

}

module.exports = Object.freeze({

  loadBridge,

  patchApplication

});

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[GIFT PK APPLICATION BRIDGE FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}
