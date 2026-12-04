"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.2

   ACTUAL CLOSE ROOM SQL BRIDGE

   PINNED RAM OVERLAYS
   ACTUAL SOCKET.IO TRANSPORT
   ACTUAL POSTGRESQL COMMIT
   ATOMIC DURABLE RECEIPTS

   NO PRODUCTION CUTOVER
   NO AUTOMATIC RETRY
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");
const { spawnSync } = require("node:child_process");

const ROOT = "/opt/render/project/src";

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.2";

const ASYNC =
  "lsp-render-live-room-close-notification-async-lab.js";

const RECEIPT =
  "lsp-render-live-room-notification-receipt-lab.js";

const BINDING =
  "lsp-render-live-room-close-intent-binding-lab.js";

const PIN = Object.freeze({

  [ASYNC]:
    "1edd150f5d6913a4c7dedc20efe8d9587ab944024fdfc2422c9eaf1cf829cf1f",

  [RECEIPT]:
    "24d40ad14f5b1aa238ec3e8b210cf4cff2a080af24f344544a02c841e8281a63",

  [BINDING]:
    "ce1d233516e6ab5d34ade23426ee3f1495fcbe59e04fd981812364886cde56b1",

  journal:
    "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5",

  bindingOverlay:
    "0925e6d3ed4578a517510dc47a4d9707fd54e8078db893317982b5b915a83cbf",

  asyncProgram:
    "edfec483d20b62d3d1ccc9a1e4d9d836684d41b056978dc92ae336b54489c2ba",

  asyncCombined:
    "3fc2249327948e677ba1689a72596579aa23d929d1c55429339525a87b36c301"

});

const ENV = Object.freeze({

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE:
    "worker",

  RENDER_GIT_BRANCH:
    "lsp-application-lab-v22",

  LSP_APPLICATION_LAB:
    "V22_RENDER_ISOLATED",

  LSP_WALLET_AUTHORITY:
    "JSON",

  LSP_RUNTIME_WRITER_ENABLED:
    "false",

  LSP_PG_REQUIRED_MANIFEST:
    "10",

  LAB_ADMIN_TOPUP_REPO_SHA:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  LAB_AGENT_HTTP_SHA:
    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

  LAB_AGENT_REALTIME_SHA:
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

});

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

let evidenceDir = null;
let receiptModule = null;

/* ==========================================
   01 - STRICT SOURCE HELPERS
========================================== */

function pinned(name) {

  const bytes = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(
    sha(bytes),
    PIN[name],
    "SOURCE_CHANGED:" + name
  );

  return bytes.toString("utf8");

}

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

function withoutEntrypoint(s) {

  const anchor =
    "\nmain().catch(error => {";

  assert.equal(
    s.split(anchor).length,
    2
  );

  return s.slice(
    0,
    s.indexOf(anchor)
  );

}

function compile(name, source, extra = {}) {

  const filename = path.join(ROOT, name);

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(ROOT);

  Object.assign(m, extra);

  m._compile(source, filename);

  return m;

}

/* ==========================================
   02 - OFFLINE SOURCE CAPTURE CHILD

   No database credentials.
   No inherited runtime suite.
========================================== */

function captureChild() {

  process.argv[2] = "--check";

  const source =
    withoutEntrypoint(pinned(ASYNC)) + `

module.exports = {
  gate,
  prepareSources,
  capture: () => captured
};

`;

  const m = compile(ASYNC, source);

  m.exports.gate();

  m.exports.prepareSources();

  const captured = m.exports.capture();

  assert.equal(
    sha(captured.journal),
    PIN.journal
  );

  assert.equal(
    sha(captured.stop),
    PIN.asyncProgram
  );

  assert.equal(
    sha(JSON.stringify([
      captured.stop,
      captured.join
    ])),
    PIN.asyncCombined
  );

  console.log(

    "[BRIDGE_CAPTURE]" +

    Buffer.from(
      JSON.stringify(captured)
    ).toString("base64")

  );

}

function capturePrograms() {

  const env = {

    PATH: process.env.PATH,
    HOME: process.env.HOME

  };

  for (const [key, value] of
    Object.entries(ENV)) {

    assert.equal(process.env[key], value);

    env[key] = value;

  }

  const child = spawnSync(

    process.execPath,

    [__filename, "--capture"],

    {
      cwd: ROOT,
      env,
      encoding: "utf8",
      timeout: 60000,
      maxBuffer: 16 * 1024 * 1024
    }

  );

  assert.equal(
    child.status,
    0,
    "OFFLINE_SOURCE_CAPTURE_FAILED"
  );

  const lines = child.stdout
    .split("\n")
    .filter(x =>
      x.startsWith("[BRIDGE_CAPTURE]")
    );

  assert.equal(lines.length, 1);

  const data = JSON.parse(

    Buffer.from(

      lines[0].slice(
        "[BRIDGE_CAPTURE]".length
      ),

      "base64"

    ).toString("utf8")

  );

  assert.equal(sha(data.journal), PIN.journal);
  assert.equal(sha(data.stop), PIN.asyncProgram);

  assert.equal(

    sha(JSON.stringify([
      data.stop,
      data.join
    ])),

    PIN.asyncCombined

  );

  console.log(
    "[ACTUAL ASYNC PROGRAM PIN] MATCH"
  );

  return data;

}

/* ==========================================
   03 - LOCKED DURABLE BINDING
========================================== */

function loadBinding() {

  const source = pinned(BINDING) + `

module.exports.build = build;

`;

  const m = compile(BINDING, source);

  const binding = m.exports.build();

  assert.equal(
    binding.overlaySha,
    PIN.bindingOverlay
  );

  console.log(
    "[DURABLE BINDING OVERLAY PIN] MATCH"
  );

  return binding;

}

/* ==========================================
   04 - ACTUAL CLOSE PROGRAM OVERLAY

   Pass trusted close metadata into
   the real journal mutation.
========================================== */

function buildCloseProgram(program) {

  assert.equal(
    sha(program),
    PIN.asyncProgram
  );

  const patched = once(

    program,

    "const proof = lspCloseStore.removeRoom(roomId, admission.revision);",

    `const proof = lspCloseStore.removeRoom(
      roomId,
      admission.revision,
      {
        ownerUid: attempt.ownerUid,
        liveStartTs: attempt.liveStartTs,
        closeTime: attempt.closeTime
      }
    );`

  );

  vm.compileFunction(patched);

  console.log(
    "[GENERATED CLOSE SQL BRIDGE SHA256]",
    sha(patched)
  );

  return patched;

}

/* ==========================================
   05 - ACTUAL SOCKET HARNESS OVERLAY

   Remove synthetic SQL acknowledgement.
   Obtain notification intent from
   positively verified journal archive.
========================================== */

function buildHarness(programs, binding) {

  let s = withoutEntrypoint(
    pinned(ASYNC)
  );

  s = once(

    s,

    'const ownerUid = "lab-host";',

    "const ownerUid = module.bridge.uid;"

  );

  s = once(

    s,

    'authVersion: "lab-auth-v1",',

    "authVersion: module.bridge.authVersion,"

  );

  s = cut(

    s,

    "          if (options.noticeUnknown) {",

    "        },\n\n        emit(uid, event) {",

    `          const result =
            await module.bridge.append(
              args,
              notice.intent,
              options
            );

          assert.equal(result.committed, true);
          assert.equal(result.replayed, false);

          notice.commits++;

          trace.push("notice:commit-confirmed");

          return result;

`

  );

  s = cut(

    s,

    "      const intent = controller.prepare({",

    "      notice.intent = intent;",

    `      const durable = store.readCloseIntent(
        proof.operationId,
        proof.revision
      );

      assert.deepEqual(durable, {
        roomId: id,
        ownerUid: attempt.ownerUid,
        liveStartTs: attempt.liveStartTs,
        closeTime: attempt.closeTime,
        operationId: proof.operationId,
        oldRevision: proof.oldRevision,
        revision: proof.revision
      });

      const intent = controller.prepare(durable);

`

  );

  s += `

module.exports.initialize = function(input) {

  captured = input.programs;
  createStore = input.binding.createStore;
  createNoticeController =
    input.binding.createController;

  temp = input.temp;

  privateDir(temp);

};

module.exports.runCase = runCase;
module.exports.getAttempt = getAttempt;
module.exports.verifyUnknown = verifyUnknown;
module.exports.recoveryRequest = recoveryRequest;
module.exports.assertWaitingForNotice =
  assertWaitingForNotice;
module.exports.assertFinished = assertFinished;
module.exports.assertNoticeOrder = assertNoticeOrder;
module.exports.noStorageReplay = noStorageReplay;

`;

  const m = compile(ASYNC, s);

  evidenceDir = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-close-sql-bridge-"

    )

  );

  m.exports.initialize({

    programs: Object.freeze({

      ...programs,

      stop: buildCloseProgram(programs.stop)

    }),

    binding,

    temp: evidenceDir

  });

  console.log(
    "[SOCKET HARNESS OVERLAY SHA256]",
    sha(s)
  );

  return m;

}

/* ==========================================
   06 - RECEIPT ENGINE RAM OVERLAY

   Existing schema must be preserved.
   Reuse exact inherited SQL allowlist,
   transaction and receipt helpers.
========================================== */

function buildReceiptSource() {

  let s = withoutEntrypoint(
    pinned(RECEIPT)
  );

  s = once(

    s,

    "beforeInbox.items.length, 3",

    "beforeInbox.items.length, 4"

  );

  /* Remove old DDL and fixed operation IDs. */

  s = cut(

    s,

    '    phase = "DURABLE_RECEIPT_SCHEMA";',

    "    async function readReceipt(db, intent) {",

    `    phase = "EXISTING_RECEIPT_BASELINE";

    await verifyLock();

    async function receiptRows() {

      const result = await reader.query(
        "SELECT operation_id::text AS operation_id, " +
        "request_id, intent, stage, " +
        "item_key::text AS item_key " +
        "FROM lab_close_notice_v22.receipts " +
        "ORDER BY operation_id"
      );

      return result.rows;

    }

    const oldReceipts = await receiptRows();

    assert.equal(oldReceipts.length, 3);

    const expectedOld = {

      "e2200000-0000-4000-8000-000000000004":
        "COMMITTED",

      "e2200000-0000-4000-8000-000000000005":
        "PREPARED",

      "e2200000-0000-4000-8000-000000000006":
        "COMMITTED"

    };

    for (const row of oldReceipts) {

      assert.equal(
        row.stage,
        expectedOld[row.operation_id]
      );

      assert.match(
        row.request_id,
        /^notify-[a-f0-9]{64}$/
      );

      assert.equal(
        row.intent.operationId,
        row.operation_id
      );

      assert.equal(
        row.intent.requestId,
        row.request_id
      );

      assert.ok(validUid(row.intent.ownerUid));

      if (row.stage === "PREPARED") {

        assert.equal(row.item_key, null);

      } else {

        assert.match(row.item_key, /^-?\\d+$/);

      }

      const item = beforeInbox.items.find(
        x => x.uid === row.intent.ownerUid &&
          x.request_id === row.request_id
      );

      if (
        row.operation_id ===
        "e2200000-0000-4000-8000-000000000006"
      ) {

        assert.ok(item);

        assert.equal(
          String(item.item_key),
          row.item_key
        );

      } else {

        assert.equal(item, undefined);

      }

    }

    console.log(
      "[THREE OLD RECEIPTS] VERIFIED"
    );

    const operationScope = new Set();

`

  );

  /* Remove previous test suite completely. */

  s = cut(

    s,

    "    const input = {",

    "  } finally {\n\n    if (writerConnected) {",

    `    phase = "ACTUAL_SOCKET_SQL_BRIDGE";

    async function appendBound(args, intent, options) {

      labGuard();

      await verifyLock();

      assert.equal(allowed, null);
      assert.equal(busy, false);

      assert.equal(args.actorUid, uid);
      assert.equal(args.targetUid, uid);
      assert.equal(args.authVersion, authVersion);

      assert.equal(intent.ownerUid, uid);
      assert.equal(args.eventId, intent.eventId);

      assert.deepEqual(args.payload, intent.payload);

      assert.equal(args.assertAuthorized(), true);

      assert.match(
        intent.operationId,
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
      );

      assert.equal(
        operationScope.has(intent.operationId),
        false
      );

      assert.ok(
        !oldReceipts.some(
          r => r.operation_id === intent.operationId ||
               r.request_id === intent.requestId
        )
      );

      operationScope.add(intent.operationId);

      const scope = {

        intent,

        current: true,

        revokeBeforeCommit:
          options.revokeBeforeCommit === true,

        loseAck:
          options.loseAck === true

      };

      await prepareDurable(scope);

      assert.equal(
        args.assertAuthorized(),
        true
      );

      allowed = scope;

      try {

        const result =
          await content.appendNotification({

            ...args,

            assertAuthorized: () =>
              scope.current === true &&
              args.assertAuthorized() === true

          });

        const proof = await readReceipt(
          reader,
          intent
        );

        assert.equal(proof.status, "COMMITTED");

        assert.equal(
          proof.itemKey,
          result.itemKey
        );

        const observed = await observe(
          reader,
          intent
        );

        assert.equal(
          observed.status,
          "PRESENT_MATCH"
        );

        assert.equal(
          observed.itemKey,
          result.itemKey
        );

        return result;

      } finally {

        allowed = null;

      }

    }

    async function inspectBound(intent) {

      await verifyLock();

      return {

        receipt: await readReceipt(
          reader,
          intent
        ),

        inbox: await observe(
          reader,
          intent
        )

      };

    }

    const result = await module.runBridge({

      uid,
      authVersion,

      append: appendBound,

      inspect: inspectBound,

      receiptRows,

      pass

    });

    assert.equal(actualNewCommits, 2);
    assert.equal(intentCommits, 3);
    assert.equal(rolledBack, 1);
    assert.equal(replayCommits, 0);
    assert.equal(controlCommits, 0);
    assert.equal(poisoned, true);
    assert.equal(busy, false);
    assert.equal(allowed, null);
    assert.equal(operationScope.size, 3);

    /* Poisoned writer must not be reused. */

    await pool.end();

    phase = "FINAL_BRIDGE_INTEGRITY";

    await verifyLock();

    const after = await snapshot(reader);
    const afterInbox = await inbox(reader);

    for (const name of Object.keys(before)) {

      if (
        name !== "lsp_runtime.inbox_items" &&
        name !== "lsp_runtime.inbox_owners"
      ) {

        assert.deepEqual(
          after[name],
          before[name],
          "PROTECTED_TABLE_CHANGED:" + name
        );

      }

    }

    assert.equal(
      afterInbox.items.length,
      beforeInbox.items.length + 2
    );

    for (const item of beforeInbox.items) {

      assert.deepEqual(

        afterInbox.items.find(x =>
          x.uid === item.uid &&
          String(x.item_key) === String(item.item_key)
        ),

        item

      );

    }

    for (const intent of [
      result.normal,
      result.lost
    ]) {

      const items = afterInbox.items.filter(
        x => x.uid === uid &&
          x.request_id === intent.requestId
      );

      assert.equal(items.length, 1);

      assert.deepEqual(
        items[0].payload,
        notificationPayload(intent)
      );

    }

    assert.equal(

      afterInbox.items.filter(
        x => x.request_id ===
          result.rollback.requestId
      ).length,

      0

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

      BigInt(oldOwner?.revision || "0") + 2n

    );

    const finalReceipts = await receiptRows();

    assert.equal(finalReceipts.length, 6);

    for (const previous of oldReceipts) {

      assert.deepEqual(

        finalReceipts.find(
          x => x.operation_id ===
            previous.operation_id
        ),

        previous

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

      4

    );

    assert.equal(

      sha(await inherited.originalSql(reader)),

      SQL_FUNCTION_PIN

    );

    pass("ACTUAL_BRIDGE_PROTECTED_DATABASE_INTEGRITY");

    assert.equal(checks.length, 5);

    console.log(JSON.stringify({

      version: "${VERSION}",

      status:
        "PASS_ACTUAL_CLOSE_ROOM_SQL_BRIDGE",

      passed: checks.length,

      newIntegrationChecks: checks.length,

      newPreflightChecks: 0,

      inheritedRegressionCountedAgain: false,

      actualSocketTransport: true,

      actualJournalBinding: true,

      actualNotificationWriterExecuted: true,

      actualNewBusinessCommits: actualNewCommits,

      actualReceiptPrepareCommits: intentCommits,

      actualRollbackTransactions: rolledBack,

      actualSyntheticInboxControlCommits: 0,

      automaticReplay: false,

      oldReceiptsPreserved: true,

      existingInboxItemsPreserved: true,

      inboxItems: afterInbox.items.length,

      receiptInventory: {

        total: 6,
        prepared: 2,
        committed: 4

      },

      projectTables: 28,

      syntheticAccounts: 7,

      lostAckPositiveReceiptVerified: true,

      lostAckRoomCompletionBlocked: true,

      actualProcessCrashRestartVerified: false,

      explicitUnknownCompletionRecoveryVerified: false,

      productionReceiptSchemaInstalled: false,

      productionSqlFunctionModified: false,

      productionCutover: false

    }, null, 2));

`

  );

  s += `

module.exports = {

  gate,
  main,

  report: () => ({
    phase,
    actualNewCommits,
    intentCommits,
    rolledBack
  })

};

`;

  console.log(
    "[RECEIPT BRIDGE OVERLAY SHA256]",
    sha(s)
  );

  return s;

}

/* ==========================================
   07 - NEW ACTUAL BRIDGE TEST SUITE

   Never invoke inherited test suites.
========================================== */

async function runBridge(harness, bridge) {

  harness.bridge = bridge;

  const h = harness.exports;

  const result = {};

  function frozenRoom(c) {

    assert.equal(
      h.getAttempt(c).stage,
      "BLOCKED"
    );

    assert.equal(
      c.room.lspLifecycleClosing,
      true
    );

    assert.equal(
      c.rooms.get(c.roomId),
      c.room
    );

    assert.equal(
      c.delayedDeletes.length,
      0
    );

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

  /* ========================================
     01 - ACTUAL SOCKET + SQL COMMIT
  ======================================== */

  await h.runCase(

    "BOUND_ACTUAL_SOCKET_SQL_COMMIT",

    { holdNotice: true },

    async c => {

      const before =
        await bridge.receiptRows();

      await c.stop();

      const attempt =
        h.assertWaitingForNotice(c);

      const intent = attempt.notificationIntent;

      assert.deepEqual(

        c.store.readCloseIntent(
          intent.operationId,
          intent.revision
        ),

        {

          roomId: intent.roomId,

          ownerUid: intent.ownerUid,

          liveStartTs: intent.liveStartTs,

          closeTime: intent.closeTime,

          operationId: intent.operationId,

          oldRevision: intent.oldRevision,

          revision: intent.revision

        }

      );

      assert.deepEqual(
        await bridge.receiptRows(),
        before
      );

      await c.stop();

      assert.equal(c.notice.calls, 1);

      assert.equal(
        c.delayedDeletes.length,
        0
      );

      c.notice.release();

      assert.equal(
        await attempt.completion,
        true
      );

      await h.assertFinished(c);

      h.assertNoticeOrder(c);

      const proof =
        await bridge.inspect(intent);

      assert.equal(
        proof.receipt.status,
        "COMMITTED"
      );

      assert.equal(
        proof.inbox.status,
        "PRESENT_MATCH"
      );

      assert.equal(
        proof.receipt.itemKey,
        proof.inbox.itemKey
      );

      assert.equal(c.notice.calls, 1);
      assert.equal(c.notice.emits, 1);

      c.delayedDeletes[0]();

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

      result.normal = intent;

    }

  );

  bridge.pass(
    "ACTUAL_SOCKET_BOUND_INTENT_SQL_COMMIT_DONE"
  );

  /* ========================================
     02 - OLD JOURNAL OUTCOME
  ======================================== */

  await h.runCase(

    "BOUND_OLD_NO_SQL_MUTATION",

    { fault: "before-state-rename" },

    async c => {

      const before =
        await bridge.receiptRows();

      await c.stop();

      const failure =
        h.verifyUnknown(c, "OLD");

      const attempt =
        h.getAttempt(c);

      const pending =
        c.store.inspectPending();

      assert.equal(
        pending.intent.version,
        2
      );

      assert.equal(
        pending.intent.id,
        failure.operationId
      );

      assert.equal(
        pending.intent.close.closeTime,
        attempt.closeTime
      );

      const resolved = attempt.resolve(

        h.recoveryRequest(
          c,
          "ABORT_OLD"
        )

      );

      assert.equal(
        resolved.status,
        "ABORTED_OLD"
      );

      assert.equal(c.notice.calls, 0);

      assert.equal(
        c.room.lspLifecycleClosing,
        false
      );

      assert.deepEqual(
        await bridge.receiptRows(),
        before
      );

    }

  );

  bridge.pass(
    "BOUND_OLD_ARCHIVE_NO_SQL_PREPARATION"
  );

  /* ========================================
     03 - ACTUAL SQL ROLLBACK
  ======================================== */

  await h.runCase(

    "BOUND_ACTUAL_SQL_ROLLBACK",

    {

      holdNotice: true,

      revokeBeforeCommit: true

    },

    async c => {

      await c.stop();

      const attempt =
        h.assertWaitingForNotice(c);

      const intent =
        attempt.notificationIntent;

      c.notice.release();

      assert.equal(
        await attempt.completion,
        false
      );

      await c.flush();

      frozenRoom(c);

      assert.equal(
        attempt.notificationResult.stage,
        "UNCONFIRMED"
      );

      assert.equal(
        attempt.notificationResult.code,
        "NOTICE_WRITE_UNCONFIRMED"
      );

      const proof =
        await bridge.inspect(intent);

      assert.equal(

        proof.receipt.status,

        "PREPARED_NOT_COMMITTED"

      );

      assert.equal(

        proof.inbox.status,

        "MISSING_NOT_PROVEN"

      );

      await c.stop();

      assert.equal(c.notice.calls, 1);
      assert.equal(c.notice.emits, 0);

      frozenRoom(c);

      result.rollback = intent;

    }

  );

  bridge.pass(
    "ACTUAL_SQL_ROLLBACK_RETAINS_CLOSE_FENCE"
  );

  /* ========================================
     04 - NEW RECOVERY + LOST COMMIT ACK

     Must run last.
     Writer becomes poisoned after UNKNOWN.
  ======================================== */

  await h.runCase(

    "BOUND_NEW_RECOVERY_SQL_LOST_ACK",

    {

      fault: "before-archive-link",

      holdNotice: true,

      loseAck: true

    },

    async c => {

      const before =
        await bridge.receiptRows();

      await c.stop();

      const failure =
        h.verifyUnknown(c, "NEW");

      assert.equal(c.notice.calls, 0);

      assert.deepEqual(
        await bridge.receiptRows(),
        before
      );

      const attempt =
        h.getAttempt(c);

      const offset =
        c.trace.length;

      const recovery = attempt.resolve(

        h.recoveryRequest(
          c,
          "FINISH_NEW"
        )

      );

      await c.flush();

      h.assertWaitingForNotice(c);

      const intent =
        attempt.notificationIntent;

      assert.equal(
        intent.operationId,
        failure.operationId
      );

      assert.equal(
        intent.closeTime,
        attempt.closeTime
      );

      c.notice.release();

      assert.equal(

        (await recovery).status,

        "NEW_SIDE_EFFECT_BLOCKED"

      );

      await c.flush();

      h.noStorageReplay(c, offset);

      frozenRoom(c);

      assert.equal(

        attempt.notificationResult.code,

        "CONTENT_COMMIT_OUTCOME_UNKNOWN"

      );

      /*
       * Positive independent readback only.
       * Never submit another SQL mutation.
       */

      const proof =
        await bridge.inspect(intent);

      assert.equal(
        proof.receipt.status,
        "COMMITTED"
      );

      assert.equal(
        proof.inbox.status,
        "PRESENT_MATCH"
      );

      assert.equal(
        proof.receipt.itemKey,
        proof.inbox.itemKey
      );

      const receipts =
        await bridge.receiptRows();

      await c.stop();

      assert.equal(c.notice.calls, 1);
      assert.equal(c.notice.emits, 0);

      assert.deepEqual(
        await bridge.receiptRows(),
        receipts
      );

      frozenRoom(c);

      result.lost = intent;

    }

  );

  bridge.pass(
    "NEW_RECOVERY_LOST_ACK_POSITIVE_RECEIPT_NO_REPLAY"
  );

  return result;

}

/* ==========================================
   08 - MAIN CONTROLLER
========================================== */

async function main() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  receiptModule = compile(

    RECEIPT,

    buildReceiptSource()

  );

  receiptModule.exports.gate();

  console.log("[STRICT RECEIPT GATE] PASS");

  const programs =
    capturePrograms();

  const binding =
    loadBinding();

  const harness =
    buildHarness(programs, binding);

  receiptModule.runBridge =
    bridge => runBridge(harness, bridge);

  await receiptModule.exports.main();

}

if (process.argv[2] === "--capture") {

  captureChild();

} else {

  main().catch(error => {

    console.error(

      "[5C.3B.2 BRIDGE FAIL]",

      error.code || error.name

    );

    if (receiptModule) {

      console.error(

        "[OBSERVED MUTATION COUNTS]",

        JSON.stringify(
          receiptModule.exports.report()
        )

      );

    }

    console.error(
      "[DO NOT RESET OR RERUN AFTER COMMIT]"
    );

    process.exitCode = 1;

  }).finally(() => {

    if (evidenceDir) {

      console.log(

        "[SYNTHETIC JOURNAL EVIDENCE RETAINED]",

        evidenceDir

      );

    }

  });

}
