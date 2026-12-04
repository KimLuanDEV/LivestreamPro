"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.3

   EXPLICIT POSITIVE RECEIPT COMPLETION

   ACTUAL SOCKET.IO
   ACTUAL POSTGRESQL COMMIT
   READ-ONLY UNKNOWN RECONCILIATION

   NO AUTOMATIC RETRY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const ROOT = "/opt/render/project/src";

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.3";

const BRIDGE =
  "lsp-render-live-room-close-sql-bridge-lab.js";

const RECEIPT =
  "lsp-render-live-room-notification-receipt-lab.js";

const PIN = Object.freeze({

  bridge:
    "4ab960fc87e6b911f7a6590f1a94ea6d7f0ff601b4d81c113835e690d36b66ce",

  receiptOverlay:
    "f75d09aa61640741ac8396c1cd6f278dc699bf7564c6ffdb3ea49d7c7eaef36e",

  closeProgram:
    "0ad9d92e4c173a401ef59d5c39f560c0640a8becc8dddab02abcc8ef30cb8e64",

  harness:
    "d5b6541bb75ecc914298659fba22bf7ec18a87c51cc604984c1c8d26307f110f"

});

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

let parent = null;
let receipt = null;

/* ==========================================
   01 - LOCKED SOURCE TRANSFORMS
========================================== */

function once(s, a, b) {

  assert.equal(
    s.split(a).length,
    2,
    "ANCHOR_CHANGED:" + sha(a)
  );

  return s.replace(a, () => b);

}

function cut(s, a, b, replacement) {

  assert.equal(s.split(a).length, 2);
  assert.equal(s.split(b).length, 2);

  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);

  assert.ok(j > i);

  return s.slice(0, i) +
    replacement +
    s.slice(j);

}

function compile(name, source, extra = {}) {

  const filename = path.join(ROOT, name);

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = Module._nodeModulePaths(ROOT);

  Object.assign(m, extra);

  m._compile(source, filename);

  return m;

}

/* ==========================================
   02 - EXPLICIT UNKNOWN COMPLETION

   A read-only recovery capability.
   Never exposed through Socket.IO events.
========================================== */

function extendClose(program) {

  assert.equal(sha(program), PIN.closeProgram);

  let s = program;

  s = once(

    s,

    "    resolve: resolveClose",

    `    resolve: resolveClose,
    resolveNotice: resolveNotice`

  );

  s = once(

    s,

    "async function finishCloseAsync() {",

    "async function finishCloseAsync(recover = false) {"

  );

  s = cut(

    s,

    "      const result = await lspCloseNotice({",

    "    if (afterPersistence !== null) afterPersistence();",

    `      let result;

      const authority = () =>
        lspLife.state === "ready" &&
        !LSP_MAINTENANCE &&
        !lspDeletionRunning &&
        !lspDeletionTombstones.has(attempt.ownerUid) &&
        !lspSqlAuthMutationPending.has(attempt.ownerUid) &&
        lspSqlAccountReady() &&
        lspSocialRuntimeReady();

      if (recover) {

        const saved = attempt.notificationIntent;

        if (!saved || !authority()) {
          deny("LIVE_CLOSE_RECEIPT_AUTHORITY_DENIED");
        }

        const verifyBinding = () => {

          const bound = lspCloseStore.readCloseIntent(
            proof.operationId,
            proof.revision
          );

          const keys = [
            "roomId",
            "ownerUid",
            "liveStartTs",
            "closeTime",
            "operationId",
            "oldRevision",
            "revision"
          ];

          if (!keys.every(k => bound[k] === saved[k]) ||
              bound.roomId !== roomId ||
              bound.ownerUid !== attempt.ownerUid ||
              bound.liveStartTs !== attempt.liveStartTs ||
              bound.closeTime !== attempt.closeTime) {

            deny("LIVE_CLOSE_RECEIPT_BINDING_CONFLICT");

          }

        };

        verifyBinding();

        /*
         * Trusted independent reader.
         * No Content Writer invocation.
         */

        const observed =
          await lspReadCloseReceipt(saved);

        if (!current() ||
            !authority() ||
            room.lspCloseFailure !== attempt.failure) {

          deny("LIVE_CLOSE_NOTICE_GENERATION_CHANGED");

        }

        verifyBinding();

        const r = observed?.receipt;
        const item = observed?.inbox;

        const sameIntent = other => {

          if (!other ||
              Object.keys(other).length !==
              Object.keys(saved).length) return false;

          if (!Object.keys(saved).every(k =>
            k === "payload" || other[k] === saved[k]
          )) return false;

          const p = other.payload;

          return p &&
            Object.keys(p).length ===
              Object.keys(saved.payload).length &&
            Object.keys(saved.payload).every(k =>
              p[k] === saved.payload[k]
            );

        };

        if (r?.status !== "COMMITTED" ||
            !sameIntent(r.intent) ||
            typeof r.itemKey !== "string" ||
            !/^-?\\d+$/.test(r.itemKey) ||
            item?.status !== "PRESENT_MATCH" ||
            item.itemKey !== r.itemKey) {

          deny("LIVE_CLOSE_RECEIPT_UNCONFIRMED");

        }

        result = Object.freeze({

          stage: "COMMITTED",
          requestId: saved.requestId,
          itemKey: r.itemKey,
          recovered: true,
          replayed: false,
          emitted: false,
          delivery: "SUPPRESSED"

        });

      } else {

        result = await lspCloseNotice({

          roomId,
          room,
          attempt,
          proof,
          isCurrent: current

        });

        attempt.notificationResult = result;

        /*
         * Recovery is permitted only before any
         * post-notification side effect starts.
         */

        attempt.noticeRecoveryEligible =
          result?.stage === "UNCONFIRMED" &&
          result.code === "CONTENT_COMMIT_OUTCOME_UNKNOWN";

      }

      if (result?.stage !== "COMMITTED") {

        deny(
          result?.code ||
          "LIVE_CLOSE_NOTIFICATION_UNCONFIRMED"
        );

      }

      if (!current()) {
        deny("LIVE_CLOSE_NOTICE_GENERATION_CHANGED");
      }

      /*
       * Consume recovery authority before invoking
       * any remaining close side effect.
       *
       * A subsequent side-effect failure is not
       * eligible for notification recovery.
       */

      attempt.noticeRecoveryEligible = false;
      attempt.notificationResult = result;

      if (recover) {

        room.lspCloseFailure = null;
        attempt.failure = null;

      }

`

  );

  s = once(

    s,

    "  function resolveClose({ action, operationId, observedRevision }) {",

    `  function resolveNotice(request) {

    const deny = code => {
      throw Object.assign(new Error(code), { code });
    };

    const proof = room.lspClosePersistenceProof;
    const saved = attempt.notificationIntent;

    if (attempt.stage !== "BLOCKED" ||
        attempt.noticeRecoveryEligible !== true ||
        !attempt.failure ||
        room.lspCloseFailure !== attempt.failure ||
        attempt.notificationResult?.code !==
          "CONTENT_COMMIT_OUTCOME_UNKNOWN" ||
        lspCloseAttempts.get(room) !== attempt ||
        !proof || !saved) {

      deny("LIVE_CLOSE_NOTICE_NOT_RECONCILABLE");

    }

    if (request?.operationId !== proof.operationId ||
        request?.operationId !== saved.operationId ||
        request?.requestId !== saved.requestId ||
        request?.observedRevision !== proof.revision ||
        request?.observedRevision !== saved.revision) {

      deny("LIVE_CLOSE_RECEIPT_REQUEST_MISMATCH");

    }

    if (rooms.get(roomId) !== room ||
        room.lspLifecycleClosing !== true ||
        room.ownerUid !== attempt.ownerUid ||
        room.hostProfile?.uid !== attempt.ownerUid ||
        room.liveStartTs !== attempt.liveStartTs ||
        room.broadcasterId !== attempt.broadcasterId ||
        lspCloseAdmissions.get(roomId) !== attempt.admission) {

      deny("LIVE_CLOSE_NOTICE_GENERATION_CHANGED");

    }

    /*
     * Synchronous stage fence.
     * Concurrent recovery cannot enter twice.
     */

    attempt.stage = "FINISHING";
    attempt.completion = finishCloseAsync(true);

    return attempt.completion;

  }

  function resolveClose({ action, operationId, observedRevision }) {`

  );

  vm.compileFunction(s);

  console.log(
    "[RECEIPT COMPLETION PROGRAM SHA256]",
    sha(s)
  );

  return s;

}

/* ==========================================
   03 - ADD READ-ONLY HARNESS CAPABILITY
========================================== */

function extendHarness(s) {

  assert.equal(sha(s), PIN.harness);

  s = once(

    s,

    "        lspCloseNotice,\n",

    `        lspCloseNotice,

        lspReadCloseReceipt: intent =>
          module.bridge.readCommitted(intent),

`

  );

  new vm.Script(Module.wrap(s));

  console.log(
    "[RECEIPT COMPLETION HARNESS SHA256]",
    sha(s)
  );

  return s;

}

/* ==========================================
   04 - REUSE LOCKED BRIDGE BUILDERS
========================================== */

function loadParent() {

  const raw = fs.readFileSync(
    path.join(ROOT, BRIDGE)
  );

  assert.equal(sha(raw), PIN.bridge);

  let s = raw.toString("utf8");

  const entry =
    '\nif (process.argv[2] === "--capture") {';

  assert.equal(s.split(entry).length, 2);

  s = s.slice(0, s.indexOf(entry));

  s = once(

    s,

    "  const m = compile(ASYNC, s);",

    `  s = module.extendHarness(s);

  const m = compile(ASYNC, s);`

  );

  s = once(

    s,

    "stop: buildCloseProgram(programs.stop)",

    "stop: module.extendClose(buildCloseProgram(programs.stop))"

  );

  s += `

module.exports = {
  capturePrograms,
  loadBinding,
  buildHarness,
  buildReceiptSource,
  evidencePath: () => evidenceDir
};

`;

  return compile(BRIDGE, s, {

    extendClose,
    extendHarness

  });

}

/* ==========================================
   05 - RECEIPT BASELINE 6 -> 7

   Preserve every previous receipt.
   No DDL.
   No deletion.
   No inherited test execution.
========================================== */

function extendReceipt(s) {

  assert.equal(sha(s), PIN.receiptOverlay);

  s = once(

    s,

    "beforeInbox.items.length, 4",

    "beforeInbox.items.length, 6"

  );

  s = cut(

    s,

    "    const oldReceipts = await receiptRows();",

    "    const operationScope = new Set();",

    `    const oldReceipts = await receiptRows();

    assert.equal(oldReceipts.length, 6);

    assert.equal(
      oldReceipts.filter(r => r.stage === "PREPARED").length,
      2
    );

    assert.equal(
      oldReceipts.filter(r => r.stage === "COMMITTED").length,
      4
    );

    const original = {

      "e2200000-0000-4000-8000-000000000004":
        "COMMITTED",

      "e2200000-0000-4000-8000-000000000005":
        "PREPARED",

      "e2200000-0000-4000-8000-000000000006":
        "COMMITTED"

    };

    for (const [id, stage] of Object.entries(original)) {

      assert.equal(
        oldReceipts.find(r => r.operation_id === id)?.stage,
        stage
      );

    }

    for (const r of oldReceipts) {

      assert.ok(validUid(r.intent.ownerUid));

      assert.equal(
        r.operation_id,
        r.intent.operationId
      );

      assert.equal(
        r.request_id,
        r.intent.requestId
      );

      assert.match(
        r.request_id,
        /^notify-[a-f0-9]{64}$/
      );

      const item = beforeInbox.items.find(x =>
        x.uid === r.intent.ownerUid &&
        x.request_id === r.request_id
      );

      if (r.stage === "PREPARED") {

        assert.equal(r.item_key, null);
        assert.equal(item, undefined);

      } else {

        assert.match(r.item_key, /^-?\\d+$/);

        if (r.operation_id ===
            "e2200000-0000-4000-8000-000000000004") {

          assert.equal(item, undefined);

        } else {

          assert.ok(item);

          assert.equal(
            String(item.item_key),
            r.item_key
          );

        }

      }

    }

    console.log("[SIX EXISTING RECEIPTS] VERIFIED");

`

  );

  s = cut(

    s,

    "    const result = await module.runBridge({",

    "  } finally {\n\n    if (writerConnected) {",

    `    phase = "EXPLICIT_RECEIPT_COMPLETION";

    async function readCommitted(intent) {

      /*
       * UNKNOWN has poisoned the writer.
       * Close it before any recovery read.
       */

      assert.equal(poisoned, true);
      assert.equal(busy, false);
      assert.equal(allowed, null);

      await pool.end();

      assert.equal(writerConnected, false);
      assert.equal(readerConnected, true);

      await verifyLock();

      return inspectBound(intent);

    }

    const result = await module.runCompletion({

      uid,
      authVersion,
      append: appendBound,
      readCommitted,
      receiptRows,
      pass

    });

    assert.equal(actualNewCommits, 1);
    assert.equal(intentCommits, 1);
    assert.equal(rolledBack, 0);
    assert.equal(replayCommits, 0);
    assert.equal(controlCommits, 0);
    assert.equal(operationScope.size, 1);

    assert.equal(poisoned, true);
    assert.equal(writerConnected, false);
    assert.equal(busy, false);
    assert.equal(allowed, null);

    phase = "FINAL_COMPLETION_INTEGRITY";

    await verifyLock();

    const after = await snapshot(reader);
    const afterInbox = await inbox(reader);

    for (const name of Object.keys(before)) {

      if (name !== "lsp_runtime.inbox_items" &&
          name !== "lsp_runtime.inbox_owners") {

        assert.deepEqual(
          after[name],
          before[name],
          "PROTECTED_TABLE_CHANGED:" + name
        );

      }

    }

    assert.equal(afterInbox.items.length, 7);

    for (const item of beforeInbox.items) {

      assert.deepEqual(

        afterInbox.items.find(x =>
          x.uid === item.uid &&
          String(x.item_key) === String(item.item_key)
        ),

        item

      );

    }

    const added = afterInbox.items.filter(x =>
      x.uid === uid &&
      x.request_id === result.intent.requestId
    );

    assert.equal(added.length, 1);

    assert.deepEqual(
      added[0].payload,
      notificationPayload(result.intent)
    );

    assert.deepEqual(

      afterInbox.owners.filter(x => x.uid !== uid),

      beforeInbox.owners.filter(x => x.uid !== uid)

    );

    const oldOwner = beforeInbox.owners.find(
      x => x.uid === uid
    );

    const newOwner = afterInbox.owners.find(
      x => x.uid === uid
    );

    assert.ok(newOwner);

    assert.equal(

      BigInt(newOwner.revision),

      BigInt(oldOwner?.revision || "0") + 1n

    );

    const finalReceipts = await receiptRows();

    assert.equal(finalReceipts.length, 7);

    for (const r of oldReceipts) {

      assert.deepEqual(

        finalReceipts.find(
          x => x.operation_id === r.operation_id
        ),

        r

      );

    }

    assert.equal(

      finalReceipts.filter(
        x => x.stage === "PREPARED"
      ).length,

      2

    );

    assert.equal(

      finalReceipts.filter(
        x => x.stage === "COMMITTED"
      ).length,

      5

    );

    const newReceipt = await readReceipt(
      reader,
      result.intent
    );

    assert.equal(newReceipt.status, "COMMITTED");

    assert.equal(
      newReceipt.itemKey,
      String(added[0].item_key)
    );

    assert.equal(

      sha(await inherited.originalSql(reader)),

      SQL_FUNCTION_PIN

    );

    pass("COMPLETION_PROTECTED_DATABASE_INTEGRITY");

    assert.equal(checks.length, 4);

    console.log(JSON.stringify({

      version: "${VERSION}",

      status:
        "PASS_EXPLICIT_POSITIVE_RECEIPT_COMPLETION",

      passed: checks.length,

      newIntegrationChecks: checks.length,

      newPreflightChecks: 0,

      inheritedRegressionCountedAgain: false,

      actualNewBusinessCommits: actualNewCommits,

      actualReceiptPrepareCommits: intentCommits,

      actualRollbackTransactions: rolledBack,

      actualSyntheticInboxControlCommits: 0,

      actualSocketTransport: true,

      actualPostgresqlCommit: true,

      actualLostAck: true,

      independentReceiptReadback: true,

      poisonedWriterClosed: true,

      explicitUnknownCompletionVerified: true,

      concurrentRecoveryDenied: true,

      automaticReplay: false,

      secondNotificationAppend: false,

      oldReceiptsPreserved: true,

      existingInboxItemsPreserved: true,

      inboxItems: 7,

      receiptInventory: {
        total: 7,
        prepared: 2,
        committed: 5
      },

      projectTables: 28,

      syntheticAccounts: 7,

      processCrashRestartVerified: false,

      productionReceiptSchemaInstalled: false,

      productionSqlFunctionModified: false,

      productionCutover: false

    }, null, 2));

`

  );

  new vm.Script(Module.wrap(s));

  console.log(
    "[COMPLETION RECEIPT OVERLAY SHA256]",
    sha(s)
  );

  return s;

}

/* ==========================================
   06 - NEW ACTUAL COMPLETION SUITE

   One new SQL COMMIT.
   No additional mutation after lost ACK.
========================================== */

async function runCompletion(harness, bridge) {

  const h = harness.exports;

  let readCalls = 0;
  let conflict = false;
  let completedIntent = null;

  harness.bridge = {

    ...bridge,

    async readCommitted(intent) {

      readCalls++;

      const actual =
        await bridge.readCommitted(intent);

      assert.equal(
        actual.receipt.status,
        "COMMITTED"
      );

      assert.equal(
        actual.inbox.status,
        "PRESENT_MATCH"
      );

      /*
       * Synthetic readback corruption only.
       * Database evidence is never modified.
       */

      if (conflict) {

        return {

          ...actual,

          receipt: {

            ...actual.receipt,

            itemKey:
              actual.receipt.itemKey + "0"

          }

        };

      }

      return actual;

    }

  };

  await h.runCase(

    "ACTUAL_POSITIVE_RECEIPT_COMPLETION",

    {

      holdNotice: true,

      loseAck: true

    },

    async c => {

      await c.stop();

      const a = h.assertWaitingForNotice(c);

      const intent = a.notificationIntent;

      const request = Object.freeze({

        operationId: intent.operationId,

        requestId: intent.requestId,

        observedRevision: intent.revision

      });

      c.notice.release();

      assert.equal(await a.completion, false);

      await c.flush();

      function fenced() {

        assert.equal(a.stage, "BLOCKED");

        assert.equal(
          c.room.lspLifecycleClosing,
          true
        );

        assert.equal(
          c.rooms.get(c.roomId),
          c.room
        );

        assert.equal(c.notice.calls, 1);
        assert.equal(c.notice.emits, 0);

        assert.equal(c.delayedDeletes.length, 0);

        assert.equal(
          c.eventCount("room-closed"),
          0
        );

        assert.equal(
          c.eventCount("live-ended-stats"),
          0
        );

        assert.equal(
          c.trace.includes("effect:pk"),
          false
        );

        assert.equal(
          c.trace.includes("effect:voice"),
          false
        );

      }

      fenced();

      assert.equal(

        a.notificationResult.code,

        "CONTENT_COMMIT_OUTCOME_UNKNOWN"

      );

      const before =
        await bridge.receiptRows();

      const offset = c.trace.length;

      /* 01 - Reject wrong proof and generation. */

      assert.throws(

        () => a.resolveNotice({

          ...request,

          requestId: "notify-" + "0".repeat(64)

        }),

        {
          code: "LIVE_CLOSE_RECEIPT_REQUEST_MISMATCH"
        }

      );

      assert.throws(

        () => a.resolveNotice({

          ...request,

          observedRevision: "0".repeat(64)

        }),

        {
          code: "LIVE_CLOSE_RECEIPT_REQUEST_MISMATCH"
        }

      );

      const start = c.room.liveStartTs;

      try {

        c.room.liveStartTs = start + 1;

        assert.throws(

          () => a.resolveNotice(request),

          {
            code: "LIVE_CLOSE_NOTICE_GENERATION_CHANGED"
          }

        );

      } finally {

        c.room.liveStartTs = start;

      }

      assert.equal(readCalls, 0);

      fenced();

      bridge.pass(
        "WRONG_RECEIPT_PROOF_AND_GENERATION_DENIED"
      );

      /* 02 - Non-matching receipt remains fenced. */

      conflict = true;

      assert.equal(
        await a.resolveNotice(request),
        false
      );

      conflict = false;

      assert.equal(readCalls, 1);

      await c.flush();

      fenced();

      assert.equal(

        c.room.lspCloseFailure.code,

        "LIVE_CLOSE_RECEIPT_UNCONFIRMED"

      );

      assert.deepEqual(
        await bridge.receiptRows(),
        before
      );

      bridge.pass(
        "CONFLICTING_READBACK_RETAINS_ROOM_FENCE"
      );

      /*
       * 03 - Explicit positive readback.
       * This is a second read, NOT a second write.
       */

      const completion =
        a.resolveNotice(request);

      assert.throws(

        () => a.resolveNotice(request),

        {
          code: "LIVE_CLOSE_NOTICE_NOT_RECONCILABLE"
        }

      );

      assert.equal(
        await completion,
        true
      );

      assert.equal(readCalls, 2);

      await h.assertFinished(c);

      h.noStorageReplay(c, offset);

      assert.equal(
        a.notificationResult.stage,
        "COMMITTED"
      );

      assert.equal(
        a.notificationResult.recovered,
        true
      );

      assert.equal(
        a.noticeRecoveryEligible,
        false
      );

      assert.equal(c.notice.calls, 1);
      assert.equal(c.notice.emits, 0);

      assert.throws(

        () => a.resolveNotice(request),

        {
          code: "LIVE_CLOSE_NOTICE_NOT_RECONCILABLE"
        }

      );

      c.delayedDeletes[0]();

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

      assert.deepEqual(
        await bridge.receiptRows(),
        before
      );

      completedIntent = intent;

      bridge.pass(
        "POSITIVE_RECEIPT_COMPLETES_ROOM_EXACTLY_ONCE"
      );

    }

  );

  assert.ok(completedIntent);

  return {
    intent: completedIntent
  };

}

/* ==========================================
   07 - STRICT MAIN
========================================== */

async function main() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);
  assert.equal(process.argv.length, 3);

  const mode = process.argv[2];

  assert.ok(
    ["--preflight", "--check"].includes(mode)
  );

  const env = {

    RENDER_SERVICE_NAME:
      "lsp-application-lab-v22",

    RENDER_SERVICE_TYPE:
      "worker",

    RENDER_GIT_BRANCH:
      "lsp-application-lab-v22",

    LSP_APPLICATION_LAB:
      "V22_RENDER_ISOLATED",

    LSP_WALLET_AUTHORITY: "JSON",

    LSP_RUNTIME_WRITER_ENABLED: "false",

    LSP_PG_REQUIRED_MANIFEST: "10",

    LAB_ADMIN_TOPUP_REPO_SHA:
      "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

    LAB_AGENT_HTTP_SHA:
      "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

    LAB_AGENT_REALTIME_SHA:
      "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

  };

  for (const [k, v] of Object.entries(env)) {

    assert.equal(process.env[k], v, k);

  }

  const allowed = new Set([

    ...Object.keys(env),

    "PATH",
    "HOME",
    "RENDER",
    "RENDER_SERVICE_ID",
    "RENDER_EXTERNAL_URL"

  ]);

  if (mode === "--check") {

    allowed.add("RESTORE_URL");

    assert.ok(process.env.RESTORE_URL);

  }

  for (const k of Object.keys(process.env)) {

    assert.ok(allowed.has(k), "UNSAFE_ENV:" + k);

  }

  console.log("[STRICT COMPLETION GATE] PASS");

  parent = loadParent();

  const b = parent.exports;

  const programs = b.capturePrograms();

  const binding = b.loadBinding();

  const harness =
    b.buildHarness(programs, binding);

  const source =
    extendReceipt(b.buildReceiptSource());

  if (mode === "--preflight") {

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_RECEIPT_COMPLETION_SOURCE_PREFLIGHT",

      sourceOverlaysVerified: true,

      databaseConnections: 0,

      inheritedRuntimeSuiteExecuted: false,

      newIntegrationChecks: 0,

      actualNewBusinessCommits: 0,

      productionCutover: false

    }, null, 2));

    return;

  }

  receipt = compile(RECEIPT, source);

  receipt.exports.gate();

  receipt.runCompletion =
    bridge => runCompletion(harness, bridge);

  await receipt.exports.main();

}

main().catch(error => {

  console.error(

    "[5C.3B.3 FAIL]",

    error.code || error.name

  );

  if (receipt) {

    console.error(

      "[OBSERVED MUTATION COUNTS]",

      JSON.stringify(receipt.exports.report())

    );

  }

  console.error(
    "[DO NOT RESET OR RERUN AFTER COMMIT]"
  );

  process.exitCode = 1;

}).finally(() => {

  if (parent) {

    console.log(

      "[JOURNAL EVIDENCE RETAINED]",

      parent.exports.evidencePath()

    );

  }

});
