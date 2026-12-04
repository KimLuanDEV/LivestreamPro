"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.5C.2A

   ACTUAL SQL DURABLE COMPLETION
   STRICT TLS RECOVERY LAB

   SINGLE NEW NOTIFICATION OPERATION
   NO AUTOMATIC REPLAY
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
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.5C.2A";

const SOCKET =
  "lsp-render-live-room-close-socket-completion-lab.js";

const BRIDGE =
  "lsp-render-live-room-close-sql-bridge-lab.js";

const RECEIPT =
  "lsp-render-live-room-notification-receipt-lab.js";

const HOST =
  "dpg-dc654a0u01pc73b8oirg-a";

const DATABASE = "lsp_financial_v22";
const ROLE = "lsp_restore_user";

const PIN = Object.freeze({

  [SOCKET]:
    "9e155c95d4f375a431063bc457607834617634cd3d20d752a839bb8624c70d51",

  [BRIDGE]:
    "4ab960fc87e6b911f7a6590f1a94ea6d7f0ff601b4d81c113835e690d36b66ce",

  [RECEIPT]:
    "24d40ad14f5b1aa238ec3e8b210cf4cff2a080af24f344544a02c841e8281a63",

  receiptOverlay:
    "f75d09aa61640741ac8396c1cd6f278dc699bf7564c6ffdb3ea49d7c7eaef36e",

  project:
    "0021421e087c3f3a84fab36e6def83f2f8334bf1199d0a888e2bc1787994ad10",

  inbox:
    "4eb9fd97862b256fa2a20fb096b3d5bc20966d231b100eb1f0aa543a03e47e82",

  receipts:
    "e5dfc8ee27a265406d2fd1e5bec759733a4cf70d1557d3f819391cdafa167549"

});

const ENV = Object.freeze({

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE: "worker",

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

});

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const digest = x =>
  sha(JSON.stringify(x));

let phase = "START";
let receiptModule = null;
let evidenceDir = null;
let externalHost = null;

/* ==========================================
   01 - ISOLATION
========================================== */

function gate(mode) {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.ok([
    "--preflight",
    "--check"
  ].includes(mode));

  for (const [k, v] of Object.entries(ENV)) {
    assert.equal(process.env[k], v, k);
  }

  const allowed = new Set([
    ...Object.keys(ENV),
    "PATH",
    "HOME",
    "RENDER",
    "RENDER_SERVICE_ID",
    "RENDER_EXTERNAL_URL"
  ]);

  assert.equal(process.env.RENDER, "true");
  assert.ok(process.env.RENDER_SERVICE_ID);

  assert.equal(
    process.env.RENDER_EXTERNAL_URL || "",
    ""
  );

  if (mode === "--check") {

    allowed.add("RESTORE_URL");
    allowed.add("EXTERNAL_INPUT");

    assert.ok(process.env.RESTORE_URL);
    assert.ok(process.env.EXTERNAL_INPUT);

  }

  for (const key of Object.keys(process.env)) {

    assert.ok(
      allowed.has(key),
      "UNSAFE_ENV:" + key
    );

  }

}

/* ==========================================
   02 - SOURCE TRANSFORMATION HELPERS
========================================== */

function pinned(name) {

  const raw = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(
    sha(raw),
    PIN[name],
    "SOURCE_CHANGED:" + name
  );

  return raw.toString("utf8");

}

function once(s, a, b) {

  assert.equal(
    s.split(a).length,
    2,
    "ANCHOR_CHANGED:" + sha(a)
  );

  return s.replace(a, () => b);

}

function prefix(s, anchor) {

  assert.equal(s.split(anchor).length, 2);

  return s.slice(
    0,
    s.indexOf(anchor)
  );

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
   03 - STRICT TLS ENDPOINT BINDING
========================================== */

function parseExternal() {

  const input =
    process.env.EXTERNAL_INPUT.trim();

  delete process.env.EXTERNAL_INPUT;

  const u = new URL(
    input.includes("://")
      ? input
      : "postgresql://" + input
  );

  assert.ok(
    ["postgres:", "postgresql:"]
      .includes(u.protocol)
  );

  assert.equal(
    u.hostname.split(".")[0],
    HOST
  );

  assert.match(
    u.hostname,
    /^[a-z0-9.-]+\.render\.com$/
  );

  assert.ok(!u.port || u.port === "5432");

  externalHost = u.hostname;

}

function sqlOptions(url) {

  const u = new URL(url);

  assert.ok(externalHost);

  assert.equal(u.hostname, HOST);

  assert.equal(
    u.pathname,
    "/" + DATABASE
  );

  assert.equal(
    decodeURIComponent(u.username),
    ROLE
  );

  assert.ok(u.password);
  assert.equal(u.search, "");
  assert.equal(u.hash, "");

  return {

    host: externalHost,
    port: 5432,
    database: DATABASE,
    user: ROLE,

    password:
      decodeURIComponent(u.password),

    ssl: {
      rejectUnauthorized: true,
      servername: externalHost,
      minVersion: "TLSv1.2"
    }

  };

}

function verifyTls(client) {

  const stream = client.connection.stream;

  assert.equal(stream.encrypted, true);
  assert.equal(stream.authorized, true);

}

/* ==========================================
   04 - EXACT DATABASE BASELINE
========================================== */

function verifyBaseline(before, inbox, receipts) {

  assert.equal(
    Object.keys(before).length,
    28
  );

  assert.equal(inbox.items.length, 8);
  assert.equal(receipts.length, 8);

  assert.equal(
    digest(before),
    PIN.project,
    "PROJECT_BASELINE_CHANGED"
  );

  assert.equal(
    digest(inbox),
    PIN.inbox,
    "INBOX_BASELINE_CHANGED"
  );

  assert.equal(
    digest(receipts),
    PIN.receipts,
    "RECEIPT_BASELINE_CHANGED"
  );

  console.log("[LOCKED DATABASE BASELINE] MATCH");

}

/* ==========================================
   05 - ACTUAL RECEIPT WRITER OVERLAY

   Preserve the inherited SQL allowlist.
   Preserve every existing receipt.
   No inherited test suite execution.
========================================== */

function buildReceiptSource() {

  const parent = compile(

    BRIDGE,

    prefix(
      pinned(BRIDGE),
      '\nif (process.argv[2] === "--capture") {'
    ) + `

module.exports.buildReceiptSource =
  buildReceiptSource;

`

  );

  let s =
    parent.exports.buildReceiptSource();

  assert.equal(
    sha(s),
    PIN.receiptOverlay
  );

  s = once(
    s,
    "beforeInbox.items.length, 4",
    "beforeInbox.items.length, 8"
  );

  /*
   * Replace connection configuration only.
   * Inherited URL validator stays unchanged.
   */

  s = once(

    s,

    `      connectionString: url,

      ssl: {
        rejectUnauthorized: false
      },`,

    `      ...module.sqlOptions(url),`

  );

  s = once(
    s,
    "    await reader.connect();",
    `    await reader.connect();
    module.verifyTls(reader);`
  );

  s = once(
    s,
    "    await writer.connect();",
    `    await writer.connect();
    module.verifyTls(writer);`
  );

  /*
   * Initial observer connection must
   * be read-only from startup.
   */

  s = once(

    s,

    `      application_name: name`,

    `      application_name: name,

      ...(name === "LSP-Close-Notice-Observer"
        ? {
            options:
              "-c default_transaction_read_only=on"
          }
        : {})`

  );

  /*
   * Check all three fingerprints before
   * opening the inherited writer.
   */

  s = once(

    s,

    '    phase = "WRITER_CONNECTION";',

    `    await verifyLock();

    const lockedReceipts = await reader.query(
      "SELECT operation_id::text AS operation_id, " +
      "request_id, intent, stage, " +
      "item_key::text AS item_key " +
      "FROM lab_close_notice_v22.receipts " +
      "ORDER BY operation_id"
    );

    module.verifyBaseline(
      before,
      beforeInbox,
      lockedReceipts.rows
    );

    phase = "WRITER_CONNECTION";`

  );

  /*
   * Retain the existing receiptRows helper.
   * Replace historical inventory assumptions.
   */

  s = cut(

    s,

    "    const oldReceipts = await receiptRows();",

    "    const operationScope = new Set();",

    `    const oldReceipts = await receiptRows();

    module.verifyBaseline(
      before,
      beforeInbox,
      oldReceipts
    );

`

  );

  /*
   * Permit exactly one operation.
   */

  s = once(

    s,

    "      operationScope.add(intent.operationId);",

    `      assert.equal(
        operationScope.size,
        0,
        "SINGLE_OPERATION_SCOPE_EXHAUSTED"
      );

      operationScope.add(intent.operationId);`

  );

  /*
   * Keep appendBound and inspectBound.
   * Replace the entire old test suite.
   */

  s = cut(

    s,

    "    const result = await module.runBridge({",

    "  } finally {\n\n    if (writerConnected) {",

    `    const result = await module.runCompletion({

      uid,
      authVersion,
      append: appendBound,
      inspect: inspectBound,
      receiptRows

    });

    assert.equal(actualNewCommits, 1);
    assert.equal(intentCommits, 1);
    assert.equal(replayCommits, 0);
    assert.equal(rolledBack, 0);
    assert.equal(controlCommits, 0);

    assert.equal(poisoned, false);
    assert.equal(busy, false);
    assert.equal(allowed, null);
    assert.equal(operationScope.size, 1);

    await pool.end();

    await verifyLock();

    const after = await snapshot(reader);
    const afterInbox = await inbox(reader);
    const finalReceipts = await receiptRows();

    module.verifyFinal({

      before,
      beforeInbox,
      oldReceipts,

      after,
      afterInbox,
      finalReceipts,

      intent: result.intent,
      uid

    });

    assert.equal(
      sha(await inherited.originalSql(reader)),
      SQL_FUNCTION_PIN
    );

    console.log(JSON.stringify({

      version: "${VERSION}",

      status:
        "PASS_ACTUAL_SQL_DURABLE_COMPLETION",

      actualNewBusinessCommits: actualNewCommits,
      actualReceiptPrepareCommits: intentCommits,

      actualReplayCommits: replayCommits,
      actualRollbackTransactions: rolledBack,

      actualSocketTransport: true,
      actualJournalV3: true,

      actualPostgresReceiptVerified: true,
      actualPostgresInboxVerified: true,

      sqlBoundDurableMarkerVerified: true,
      liveLabAdmissionSqlVerified: true,

      freshProcessSqlStartupVerified: false,
      actualSigkillCompletionVerified: false,

      syntheticPkAdapter: true,
      syntheticVoiceAdapter: true,

      projectTables: 28,
      syntheticAccounts: 7,
      inboxItems: afterInbox.items.length,

      receiptInventory: {

        total: finalReceipts.length,

        prepared: finalReceipts.filter(
          r => r.stage === "PREPARED"
        ).length,

        committed: finalReceipts.filter(
          r => r.stage === "COMMITTED"
        ).length

      },

      operationId: result.intent.operationId,
      requestId: result.intent.requestId,

      projectSnapshotSha256:
        module.digest(after),

      inboxSnapshotSha256:
        module.digest(afterInbox),

      receiptSnapshotSha256:
        module.digest(finalReceipts),

      automaticReplay: false,
      productionCutover: false,

      newIntegrationChecks: result.checks + 1,
      newPreflightChecks: 0,

      inheritedRegressionCountedAgain: false

    }, null, 2));

`

  );

  new vm.Script(Module.wrap(s));

  console.log(
    "[SQL DURABLE RECEIPT OVERLAY SHA256]",
    sha(s)
  );

  return s;

}

/* ==========================================
   06 - SOCKET COMPLETION OVERLAY
========================================== */

function buildSocketSource() {

  /*
   * Keep the actual 5B runtime functions.
   * Remove the old synthetic test suite
   * and its entrypoint.
   */

  let s = prefix(
    pinned(SOCKET),
    "async function suite(harness, marker, binding) {"
  );

  s = once(

    s,

    '"ACTUAL_SOCKET_LAB_SYNTHETIC_RECEIPT"',

    '"ACTUAL_SOCKET_LAB_POSTGRES_RECEIPT"'

  );

  /*
   * Require fresh SQL readback before
   * durable marker creation.
   */

  s = once(

    s,

    `      marker.writeNew(

        path.join(c.dir, "effect-proof.json"),`,

    `      await module.verifySql(
        intent,
        c.dir,
        marker
      );

      assert.equal(state.fenced, true);
      assert.equal(c.rooms.has(c.roomId), false);

      assert.equal(
        h.getAttempt(c),
        originalAttempt
      );

      assert.equal(
        c.admissions.get(c.roomId),
        originalAdmission
      );

      marker.writeNew(

        path.join(c.dir, "effect-proof.json"),`

  );

  /*
   * Admission probe must consult SQL
   * independently, not only local proof.
   */

  s = once(

    s,

    "    (request, ack) => {",

    "    async (request, ack) => {"

  );

  s = once(

    s,

    `          const observed = marker.inspectStartup(
            c.dir,
            binding
          );`,

    `          await module.verifySql(
            intent,
            c.dir,
            marker
          );

          assert.equal(state.fenced, false);
          assert.equal(c.rooms.has(c.roomId), false);
          assert.equal(state.completedIntent, intent);

          const observed = marker.inspectStartup(
            c.dir,
            binding
          );`

  );

  s += `

module.exports = {

  loadMarkerEngine,
  loadBridge,

  fixtureGuard,
  installProbe,
  probe,
  wrapRemoval,

  scope: SCOPE,

  setActive(value) {
    active = value;
  }

};

`;

  new vm.Script(Module.wrap(s));

  console.log(
    "[SQL SOCKET COMPLETION OVERLAY SHA256]",
    sha(s)
  );

  return s;

}

/* ==========================================
   07 - FINAL DATABASE INTEGRITY

   Exactly one new notification.
   Exactly one new receipt.
   All old rows preserved.
========================================== */

function verifyFinal(x) {

  const {

    before,
    beforeInbox,
    oldReceipts,

    after,
    afterInbox,
    finalReceipts,

    intent,
    uid

  } = x;

  assert.deepEqual(
    Object.keys(after),
    Object.keys(before)
  );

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
    9
  );

  assert.equal(
    finalReceipts.length,
    9
  );

  for (const old of oldReceipts) {

    assert.deepEqual(

      finalReceipts.find(
        r => r.operation_id === old.operation_id
      ),

      old

    );

  }

  for (const old of beforeInbox.items) {

    assert.deepEqual(

      afterInbox.items.find(r =>
        r.uid === old.uid &&
        String(r.item_key) === String(old.item_key)
      ),

      old

    );

  }

  const added = finalReceipts.find(
    r => r.operation_id === intent.operationId
  );

  assert.ok(added);

  assert.equal(added.stage, "COMMITTED");

  assert.equal(
    added.request_id,
    intent.requestId
  );

  assert.deepEqual(added.intent, intent);

  const matching = afterInbox.items.filter(
    r =>
      r.uid === uid &&
      r.request_id === intent.requestId
  );

  assert.equal(matching.length, 1);

  assert.equal(
    String(matching[0].item_key),
    added.item_key
  );

  assert.deepEqual(

    afterInbox.owners.filter(r => r.uid !== uid),

    beforeInbox.owners.filter(r => r.uid !== uid)

  );

  const oldOwner = beforeInbox.owners.find(
    r => r.uid === uid
  );

  const newOwner = afterInbox.owners.find(
    r => r.uid === uid
  );

  assert.ok(newOwner);

  assert.equal(

    BigInt(newOwner.revision),

    BigInt(oldOwner?.revision || "0") + 1n

  );

  assert.equal(
    finalReceipts.filter(
      r => r.stage === "PREPARED"
    ).length,
    2
  );

  assert.equal(
    finalReceipts.filter(
      r => r.stage === "COMMITTED"
    ).length,
    7
  );

  console.log(
    "[5C.2A]",
    "ACTUAL_SQL_PROTECTED_DATABASE_INTEGRITY",
    "PASS"
  );

}

/* ==========================================
   08 - NEW ACTUAL SQL COMPLETION CASE
========================================== */

async function runCompletion(
  socket,
  harness,
  marker,
  binding,
  sql
) {

  const h = harness.exports;

  let current = null;
  let completedIntent = null;

  const checks = [];

  function pass(name) {

    assert.ok(!checks.includes(name));

    checks.push(name);

    console.log("[5C.2A]", name, "PASS");

  }

  async function verifySql(intent, dir, engine) {

    assert.ok(current);

    assert.equal(dir, current.c.dir);

    const local = engine.readJson(
      path.join(dir, "receipt-proof.json")
    );

    const actual = await sql.inspect(intent);

    assert.equal(
      actual.receipt.status,
      "COMMITTED"
    );

    assert.equal(
      actual.inbox.status,
      "PRESENT_MATCH"
    );

    assert.deepEqual(
      actual.receipt.intent,
      intent
    );

    assert.equal(
      actual.receipt.itemKey,
      actual.inbox.itemKey
    );

    assert.deepEqual(actual, local);

    current.sqlReadbacks++;

    return actual;

  }

  socket.verifySql = verifySql;

  harness.bridge = {

    uid: sql.uid,

    authVersion: sql.authVersion,

    async append(args, intent, options) {

      assert.ok(current);

      assert.equal(current.submissions, 0);

      assert.deepEqual(

        marker.discover(
          current.c.dir,
          binding
        ),

        intent

      );

      assert.equal(
        args.assertAuthorized(),
        true
      );

      current.submissions++;

      /*
       * Actual SQL writer.
       * No synthetic commit result.
       */

      const result = await sql.append(
        args,
        intent,
        options
      );

      assert.equal(result.committed, true);
      assert.equal(result.replayed, false);

      const actual = await sql.inspect(intent);

      assert.equal(
        actual.receipt.status,
        "COMMITTED"
      );

      assert.equal(
        actual.inbox.status,
        "PRESENT_MATCH"
      );

      assert.deepEqual(
        actual.receipt.intent,
        intent
      );

      assert.equal(
        actual.receipt.itemKey,
        result.itemKey
      );

      assert.equal(
        actual.inbox.itemKey,
        result.itemKey
      );

      marker.writeNew(

        path.join(
          current.c.dir,
          "receipt-proof.json"
        ),

        actual

      );

      return result;

    }

  };

  harness.wrapRemoval = callback =>
    socket.exports.wrapRemoval(
      callback,
      h,
      marker,
      binding
    );

  await h.runCase(

    "ACTUAL_POSTGRES_DURABLE_COMPLETION",

    { holdNotice: true },

    async c => {

      socket.exports.fixtureGuard(c.dir);

      marker.writeNew(

        path.join(
          c.dir,
          "completion-scope.json"
        ),

        { scope: socket.exports.scope }

      );

      current = {

        c,
        binding,

        options: {},

        fenced: true,
        submissions: 0,
        removalCalls: 0,
        linkAttempts: 0,
        sqlReadbacks: 0,

        completedIntent: null,
        completionError: null

      };

      socket.exports.setActive(current);

      socket.exports.installProbe(
        current,
        marker,
        binding
      );

      function noMarker() {

        assert.equal(

          fs.existsSync(
            path.join(c.dir, "done.json")
          ),

          false

        );

      }

      try {

        const before = await sql.receiptRows();

        assert.equal(
          digest(before),
          PIN.receipts
        );

        await c.stop();

        const attempt =
          h.assertWaitingForNotice(c);

        const intent =
          attempt.notificationIntent;

        assert.deepEqual(

          marker.discover(c.dir, binding),

          intent

        );

        assert.equal(
          current.submissions,
          0
        );

        noMarker();

        assert.deepEqual(
          await sql.receiptRows(),
          before
        );

        await c.stop();

        assert.equal(c.notice.calls, 1);

        assert.equal(
          current.submissions,
          0
        );

        pass(
          "BOUND_SQL_OPERATION_NOT_SUBMITTED_BEFORE_RELEASE"
        );

        /*
         * Only one real business COMMIT.
         */

        c.notice.release();

        assert.equal(
          await attempt.completion,
          true
        );

        await h.assertFinished(c);

        assert.equal(
          current.submissions,
          1
        );

        const committed = await verifySql(
          intent,
          c.dir,
          marker
        );

        assert.equal(

          committed.receipt.itemKey,

          attempt.notificationResult.itemKey

        );

        pass(
          "ACTUAL_SQL_RECEIPT_AND_INBOX_MATCH_BOUND_INTENT"
        );

        noMarker();

        assert.equal(
          c.rooms.get(c.roomId),
          c.room
        );

        assert.equal(

          await socket.exports.probe(c, intent),

          false

        );

        pass(
          "ACTUAL_SQL_COMMIT_WITHOUT_REMOVAL_RETAINS_FENCE"
        );

        const beforeReadbacks =
          current.sqlReadbacks;

        const done =
          await c.delayedDeletes[0]();

        assert.equal(
          done.status,
          "DURABLE_DONE",
          JSON.stringify(done)
        );

        assert.equal(
          current.sqlReadbacks,
          beforeReadbacks + 1
        );

        assert.equal(
          current.removalCalls,
          1
        );

        assert.equal(
          current.linkAttempts,
          1
        );

        const saved = marker.readJson(
          path.join(c.dir, "done.json")
        );

        assert.equal(
          saved.operationId,
          intent.operationId
        );

        assert.equal(
          saved.notificationItemKey,
          committed.receipt.itemKey
        );

        assert.equal(
          c.rooms.has(c.roomId),
          false
        );

        pass(
          "ACTUAL_SQL_READBACK_PRECEDES_DURABLE_DONE"
        );

        const previousReadbacks =
          current.sqlReadbacks;

        assert.equal(

          await socket.exports.probe(c, intent),

          true

        );

        assert.equal(

          current.sqlReadbacks,

          previousReadbacks + 1

        );

        assert.equal(

          await socket.exports.probe(c, {
            ...intent,
            operationId: crypto.randomUUID()
          }),

          false

        );

        pass(
          "LAB_ADMISSION_REQUIRES_INDEPENDENT_SQL_READBACK"
        );

        const finalRows = await sql.receiptRows();

        assert.equal(

          (await c.delayedDeletes[0]()).status,

          "DUPLICATE_CALLBACK_DENIED"

        );

        await c.stop();

        assert.equal(
          current.submissions,
          1
        );

        assert.deepEqual(
          await sql.receiptRows(),
          finalRows
        );

        pass(
          "DUPLICATE_COMPLETION_NO_SECOND_SQL_MUTATION"
        );

        completedIntent = intent;

      } finally {

        socket.exports.setActive(null);

        current = null;

      }

    }

  );

  assert.equal(checks.length, 6);

  return {

    intent: completedIntent,

    checks: checks.length

  };

}

/* ==========================================
   09 - MAIN
========================================== */

async function main() {

  const [mode] = process.argv.slice(2);

  assert.equal(process.argv.length, 3);

  gate(mode);

  phase = "SOURCE_OVERLAYS";

  pinned(RECEIPT);

  const receiptSource =
    buildReceiptSource();

  const socketSource =
    buildSocketSource();

  const socket = compile(
    SOCKET,
    socketSource
  );

  const marker =
    socket.exports.loadMarkerEngine();

  const bridge =
    socket.exports.loadBridge();

  const programs =
    bridge.capturePrograms();

  const binding =
    bridge.loadBinding();

  const harness =
    bridge.buildHarness(
      programs,
      binding
    );

  evidenceDir =
    bridge.evidencePath();

  receiptModule = compile(

    RECEIPT,

    receiptSource,

    {

      sqlOptions,
      verifyTls,
      verifyBaseline,
      verifyFinal,
      digest

    }

  );

  if (mode === "--preflight") {

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_SQL_DURABLE_COMPLETION_PREFLIGHT",

      sourceOverlaysCompiled: true,
      actualRuntimeSuiteExecuted: false,

      databaseConnections: 0,
      actualNewBusinessCommits: 0,

      newIntegrationChecks: 0,
      newPreflightChecks: 1,

      productionCutover: false

    }, null, 2));

    return;

  }

  phase = "TLS_ENDPOINT";

  parseExternal();

  phase = "SQL_COMPLETION";

  receiptModule.runCompletion = sql =>
    runCompletion(
      socket,
      harness,
      marker,
      binding,
      sql
    );

  await receiptModule.exports.main();

}

main().catch(error => {

  console.error(

    "[5C.2A FAIL]",

    phase,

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

      "[SQL COMPLETION EVIDENCE RETAINED]",

      evidenceDir

    );

  }

});