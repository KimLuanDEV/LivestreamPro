"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.4B.2

   ACTUAL PROCESS CRASH AFTER SQL COMMIT

   ACTUAL SOCKET.IO
   ACTUAL POSTGRESQL COMMIT
   ACTUAL SIGKILL
   FRESH READ-ONLY OBSERVER

   NO AUTOMATIC REPLAY
   NO ROOM RELEASE
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const { spawnSync } =
  require("node:child_process");

const ROOT = "/opt/render/project/src";

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.4B.2";

const BRIDGE =
  "lsp-render-live-room-close-sql-bridge-lab.js";

const RECEIPT =
  "lsp-render-live-room-notification-receipt-lab.js";

const PIN = Object.freeze({

  [BRIDGE]:
    "4ab960fc87e6b911f7a6590f1a94ea6d7f0ff601b4d81c113835e690d36b66ce",

  [RECEIPT]:
    "24d40ad14f5b1aa238ec3e8b210cf4cff2a080af24f344544a02c841e8281a63",

  receiptOverlay:
    "f75d09aa61640741ac8396c1cd6f278dc699bf7564c6ffdb3ea49d7c7eaef36e"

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

const UUID =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

let phase = "START";
let runDir = null;

/* ==========================================
   01 - LOCKED RECEIPT INVENTORY
========================================== */

const OLD_RECEIPTS = Object.freeze({

  "69781068-8f96-4f10-b49f-03f5a3be4327":
    "PREPARED",

  "6e281a6e-5c1f-460f-a62a-fe1bf1f02e60":
    "COMMITTED",

  "b36576f4-b643-4d04-afc6-7e4172e3e66d":
    "COMMITTED",

  "e2200000-0000-4000-8000-000000000004":
    "COMMITTED",

  "e2200000-0000-4000-8000-000000000005":
    "PREPARED",

  "e2200000-0000-4000-8000-000000000006":
    "COMMITTED",

  "ee95fa20-e6ec-451d-8b7f-1655b2aa8804":
    "COMMITTED"

});

const DELETED =
  "e2200000-0000-4000-8000-000000000004";

/* ==========================================
   02 - STRICT ENVIRONMENT
========================================== */

function gate(mode) {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.ok([

    "--preflight",
    "--check",
    "--writer-child",
    "--observer-child"

  ].includes(mode));

  for (const [k, v] of Object.entries(ENV)) {

    assert.equal(
      process.env[k],
      v,
      "UNSAFE_ENV:" + k
    );

  }

  const allowed = new Set([

    ...Object.keys(ENV),

    "PATH",
    "HOME",
    "RENDER",
    "RENDER_SERVICE_ID",
    "RENDER_EXTERNAL_URL"

  ]);

  if (mode !== "--preflight") {

    allowed.add("RESTORE_URL");

    assert.ok(process.env.RESTORE_URL);

  }

  for (const k of Object.keys(process.env)) {

    assert.ok(
      allowed.has(k),
      "ENV_NOT_ALLOWED:" + k
    );

  }

  assert.equal(process.env.RENDER, "true");

  assert.ok(process.env.RENDER_SERVICE_ID);

  assert.equal(
    process.env.RENDER_EXTERNAL_URL || "",
    ""
  );

}

/* ==========================================
   03 - SOURCE TRANSFORMATION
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

  m.paths =
    Module._nodeModulePaths(ROOT);

  Object.assign(m, extra);

  m._compile(source, filename);

  return m;

}

/* ==========================================
   04 - LOAD LOCKED BRIDGE BUILDERS

   Never execute previous main().
========================================== */

function loadBridge() {

  const source = pinned(BRIDGE);

  const entry =
    '\nif (process.argv[2] === "--capture") {';

  assert.equal(
    source.split(entry).length,
    2
  );

  const code = source.slice(

    0,

    source.indexOf(entry)

  ) + `

module.exports = {

  capturePrograms,
  loadBinding,
  buildHarness,
  buildReceiptSource,

  evidencePath: () => evidenceDir

};

`;

  return compile(BRIDGE, code);

}

/* ==========================================
   05 - READ-ONLY HELPER LOADER
========================================== */

function loadReceiptHelpers() {

  const source = pinned(RECEIPT);

  const anchor =
    "\nmain().catch(error => {";

  assert.equal(
    source.split(anchor).length,
    2
  );

  const code = source.slice(

    0,

    source.indexOf(anchor)

  ) + `

module.exports = {

  gate,
  prepareSources,
  recoveryUrl,
  snapshot,
  inbox,
  observe,
  notificationPayload,
  validUid,
  SQL_FUNCTION_PIN,
  LOCK

};

`;

  return compile(
    RECEIPT,
    code
  ).exports;

}

/* ==========================================
   06 - PRIVATE EVIDENCE STORAGE
========================================== */

function privateDir(dir) {

  assert.equal(
    fs.realpathSync(dir),
    dir
  );

  const st = fs.lstatSync(dir);

  assert.ok(st.isDirectory());

  assert.equal(st.uid, process.getuid());

  assert.equal(st.mode & 0o077, 0);

}

function validateRunDir(dir) {

  const tmp =
    fs.realpathSync(os.tmpdir());

  assert.equal(
    path.dirname(dir),
    tmp
  );

  assert.match(

    path.basename(dir),

    /^lsp-close-sql-crash-[a-zA-Z0-9]+$/

  );

  privateDir(dir);

}

function syncDir(dir) {

  const fd = fs.openSync(

    dir,

    fs.constants.O_RDONLY |
    fs.constants.O_DIRECTORY |
    fs.constants.O_NOFOLLOW

  );

  try {

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}

function writeEvidence(dir, name, value) {

  validateRunDir(dir);

  assert.ok([

    "baseline.json",
    "commit-boundary.json"

  ].includes(name));

  const file = path.join(dir, name);

  const fd = fs.openSync(
    file,
    "wx",
    0o600
  );

  try {

    fs.writeFileSync(

      fd,

      JSON.stringify(value, null, 2)

    );

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  syncDir(dir);

}

function readEvidence(dir, name) {

  validateRunDir(dir);

  const file = path.join(dir, name);

  const fd = fs.openSync(

    file,

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW |
    fs.constants.O_NONBLOCK

  );

  try {

    const st = fs.fstatSync(fd);

    assert.ok(st.isFile());

    assert.equal(
      st.uid,
      process.getuid()
    );

    assert.equal(st.mode & 0o077, 0);

    assert.ok(st.size <= 1024 * 1024);

    return JSON.parse(

      fs.readFileSync(fd, "utf8")

    );

  } finally {

    fs.closeSync(fd);

  }

}

/* ==========================================
   07 - VERIFY EXACT PREVIOUS BASELINE
========================================== */

function validateBaseline(data) {

  const {
    before,
    beforeInbox,
    oldReceipts,
    uid
  } = data;

  assert.ok(validUid(uid));

  assert.equal(
    Object.keys(before).length,
    28
  );

  assert.equal(beforeInbox.items.length, 7);

  assert.ok(

    beforeInbox.items.every(
      x => validUid(x.uid)
    )

  );

  assert.equal(oldReceipts.length, 7);

  assert.deepEqual(

    Object.fromEntries(

      oldReceipts.map(
        r => [r.operation_id, r.stage]
      )

    ),

    OLD_RECEIPTS

  );

  for (const row of oldReceipts) {

    assert.ok(
      validUid(row.intent.ownerUid)
    );

    assert.equal(
      row.intent.operationId,
      row.operation_id
    );

    assert.equal(
      row.intent.requestId,
      row.request_id
    );

    assert.match(
      row.request_id,
      /^notify-[a-f0-9]{64}$/
    );

    const item = beforeInbox.items.find(x =>

      x.uid === row.intent.ownerUid &&

      x.request_id === row.request_id

    );

    if (row.stage === "PREPARED") {

      assert.equal(row.item_key, null);

      assert.equal(item, undefined);

    } else {

      assert.match(row.item_key, /^-?\d+$/);

      if (row.operation_id === DELETED) {

        assert.equal(item, undefined);

      } else {

        assert.ok(item);

        assert.equal(

          String(item.item_key),

          row.item_key

        );

      }

    }

  }

}

/* ==========================================
   08 - BUILD CRASH RECEIPT OVERLAY

   Retain actual SQL transaction adapter.
   No schema creation.
   No old test suite.
========================================== */

function buildCrashReceipt(source) {

  assert.equal(
    sha(source),
    PIN.receiptOverlay
  );

  let s = once(

    source,

    "beforeInbox.items.length, 4",

    "beforeInbox.items.length, 7"

  );

  s = cut(

    s,

    "    const oldReceipts = await receiptRows();",

    "    const operationScope = new Set();",

    `    const oldReceipts = await receiptRows();

    module.validateBaseline({

      before,
      beforeInbox,
      oldReceipts,
      uid

    });

    console.log("[SEVEN EXACT RECEIPTS] VERIFIED");

`

  );

  /*
   * Exact actual COMMIT boundary.
   *
   * Kill only after the real PostgreSQL COMMIT
   * and before returning to Content Writer.
   */

  s = once(

    s,

    '                deny("LAB_COMMIT_ACK_LOST");',

    `                assert.equal(actualNewCommits, 1);
                assert.equal(intentCommits, 1);
                assert.equal(replayCommits, 0);
                assert.equal(rolledBack, 0);
                assert.equal(controlCommits, 0);

                module.crashAfterCommit({

                  actualNewCommits,
                  intentCommits,
                  replayCommits,
                  rolledBack,
                  controlCommits

                });

                assert.fail("EXPECTED_SIGKILL");`

  );

  /*
   * Replace the previous test suite with
   * one new actual close operation.
   */

  s = cut(

    s,

    "    const result = await module.runBridge({",

    "  } finally {\n\n    if (writerConnected) {",

    `    await verifyLock();

    module.saveBaseline({

      before,
      beforeInbox,
      oldReceipts,
      uid

    });

    phase = "ACTUAL_SQL_COMMIT_CRASH";

    await module.runCrash({

      uid,
      authVersion,
      append: appendBound

    });

    assert.fail("CRASH_BOUNDARY_NOT_REACHED");

`

  );

  new vm.Script(Module.wrap(s));

  console.log(

    "[CRASH RECEIPT OVERLAY SHA256]",

    sha(s)

  );

  return s;

}

/* ==========================================
   09 - SOURCE PREFLIGHT
========================================== */

function prepare() {

  phase = "PINNED_BRIDGE_PREPARATION";

  const bridge = loadBridge();

  const b = bridge.exports;

  const programs =
    b.capturePrograms();

  const binding =
    b.loadBinding();

  const harness =
    b.buildHarness(programs, binding);

  const source =
    buildCrashReceipt(
      b.buildReceiptSource()
    );

  return {

    bridge,
    binding,
    harness,
    source

  };

}

/* ==========================================
   10 - ACTUAL WRITER CHILD

   Only this process may perform
   one synthetic notification append.
========================================== */

async function writerChild(dir) {

  validateRunDir(dir);

  /*
   * Retain inherited strict --check gate.
   */

  process.argv = [

    process.execPath,

    __filename,

    "--check"

  ];

  const p = prepare();

  let currentCase = null;
  let baselineWritten = false;

  const m = compile(

    RECEIPT,

    p.source,

    {

      validateBaseline,

      saveBaseline(data) {

        assert.equal(
          baselineWritten,
          false
        );

        validateBaseline(data);

        const journalRoot =
          p.bridge.exports.evidencePath();

        privateDir(journalRoot);

        writeEvidence(

          dir,

          "baseline.json",

          {

            version: VERSION,

            writerPid: process.pid,

            journalRoot,

            ...data

          }

        );

        baselineWritten = true;

        console.log(
          "[PRE-COMMIT BASELINE] DURABLE"
        );

      },

      crashAfterCommit(counts) {

        assert.equal(
          baselineWritten,
          true
        );

        assert.ok(currentCase);

        const c = currentCase;

        const a =
          p.harness.exports.getAttempt(c);

        assert.equal(a.stage, "FINISHING");

        assert.equal(
          c.room.lspLifecycleClosing,
          true
        );

        assert.equal(
          c.notice.calls,
          1
        );

        assert.equal(
          c.notice.commits,
          0
        );

        assert.equal(
          c.notice.emits,
          0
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
          c.trace.includes("effect:pk"),
          false
        );

        assert.equal(
          c.trace.includes("effect:voice"),
          false
        );

        /*
         * Evidence of the crash boundary only.
         *
         * Deliberately do not persist operation ID
         * or request ID in this marker.
         *
         * Observer must discover both from journal.
         */

        writeEvidence(

          dir,

          "commit-boundary.json",

          {

            writerPid: process.pid,

            boundary:
              "AFTER_SQL_COMMIT_BEFORE_WRITER_ACK",

            ...counts,

            notificationAcknowledged: false,

            remainingEffectsStarted: false,

            roomReleaseAllowed: false

          }

        );

        fs.writeSync(

          1,

          "[ACTUAL SQL COMMIT BEFORE ACK] VERIFIED\n"

        );

        fs.writeSync(

          1,

          "[ACTUAL WRITER SIGKILL]\n"

        );

        /*
         * Kill this dedicated lab child only.
         * Never signal a Render service PID.
         */

        process.kill(
          process.pid,
          "SIGKILL"
        );

        Atomics.wait(

          new Int32Array(
            new SharedArrayBuffer(4)
          ),

          0,
          0,
          10000

        );

        assert.fail("SIGKILL_NOT_DELIVERED");

      },

      async runCrash(bridge) {

        p.harness.bridge = bridge;

        const h = p.harness.exports;

        await h.runCase(

          "ACTUAL_SQL_CRASH_AFTER_COMMIT",

          {

            holdNotice: true,

            loseAck: true

          },

          async c => {

            currentCase = c;

            await c.stop();

            const a =
              h.assertWaitingForNotice(c);

            assert.equal(

              a.stage,

              "FINISHING"

            );

            assert.equal(

              c.notice.calls,

              1

            );

            assert.equal(

              c.delayedDeletes.length,

              0

            );

            console.log(

              "[ACTUAL SOCKET JOURNAL BOUND] VERIFIED"

            );

            c.notice.release();

            /*
             * Expected to be interrupted by SIGKILL.
             */

            await a.completion;

            assert.fail(
              "PROCESS_SURVIVED_SQL_COMMIT"
            );

          }

        );

      }

    }

  );

  m.exports.gate();

  await m.exports.main();

}

/* ==========================================
   11 - FRESH JOURNAL DISCOVERY

   No operation ID passed into observer.
========================================== */

function discoverIntent(baseline) {

  const root = baseline.journalRoot;

  assert.equal(

    path.dirname(root),

    fs.realpathSync(os.tmpdir())

  );

  assert.match(

    path.basename(root),

    /^lsp-close-sql-bridge-[a-zA-Z0-9]+$/

  );

  privateDir(root);

  const dir = path.join(root, "case-1");

  privateDir(dir);

  assert.deepEqual(

    fs.readdirSync(root).sort(),

    ["case-1"]

  );

  const files =
    fs.readdirSync(dir).sort();

  const archives = files.filter(name =>

    /^\.live-state-intent-[a-f0-9-]{36}-NEW\.json$/
      .test(name)

  );

  assert.equal(archives.length, 1);

  assert.deepEqual(

    files,

    [...archives, "live_state.json"].sort()

  );

  for (const name of files) {

    const st = fs.lstatSync(
      path.join(dir, name)
    );

    assert.ok(st.isFile());

    assert.equal(st.uid, process.getuid());

    assert.equal(st.mode & 0o077, 0);

  }

  const operationId = archives[0].match(

    /^\.live-state-intent-([a-f0-9-]{36})-NEW\.json$/

  )[1];

  assert.match(operationId, UUID);

  assert.equal(

    Object.hasOwn(
      OLD_RECEIPTS,
      operationId
    ),

    false

  );

  const binding =
    loadBridge().exports.loadBinding();

  const store = binding.createStore({

    fs,
    path,
    crypto,
    dir

  });

  assert.equal(

    store.inspectPending().status,

    "NO_PENDING"

  );

  const state = store.loadLiveState();

  const durable = store.readCloseIntent(

    operationId,

    state.revision

  );

  assert.equal(
    durable.ownerUid,
    baseline.uid
  );

  assert.deepEqual(

    state.state,

    {
      sentinel: {
        preserve: true
      }
    }

  );

  const controller =
    binding.createController({

      isCurrent: () => false,

      getAccount: () => null,

      append: () =>
        assert.fail("SQL_APPEND_FORBIDDEN"),

      emit: () =>
        assert.fail("EVENT_EMIT_FORBIDDEN")

    });

  return controller.prepare(durable);

}

/* ==========================================
   12 - ACTUAL FRESH READ-ONLY OBSERVER
========================================== */

async function observerChild(dir) {

  validateRunDir(dir);

  process.argv = [

    process.execPath,

    __filename,

    "--check"

  ];

  phase = "FRESH_PROCESS_DISCOVERY";

  const baseline = readEvidence(

    dir,

    "baseline.json"

  );

  const boundary = readEvidence(

    dir,

    "commit-boundary.json"

  );

  validateBaseline(baseline);

  assert.notEqual(

    process.pid,

    baseline.writerPid

  );

  assert.equal(

    baseline.writerPid,

    boundary.writerPid

  );

  assert.equal(

    boundary.boundary,

    "AFTER_SQL_COMMIT_BEFORE_WRITER_ACK"

  );

  assert.equal(
    boundary.actualNewCommits,
    1
  );

  assert.equal(boundary.intentCommits, 1);
  assert.equal(boundary.replayCommits, 0);
  assert.equal(boundary.rolledBack, 0);
  assert.equal(boundary.controlCommits, 0);

  assert.equal(
    boundary.notificationAcknowledged,
    false
  );

  assert.equal(
    boundary.remainingEffectsStarted,
    false
  );

  assert.equal(

    Object.hasOwn(boundary, "operationId"),

    false

  );

  const intent =
    discoverIntent(baseline);

  assert.deepEqual(

    discoverIntent(baseline),

    intent

  );

  console.log(

    "[FRESH JOURNAL IDENTITY] VERIFIED"

  );

  phase = "READ_ONLY_SQL_OBSERVER";

  const h = loadReceiptHelpers();

  h.gate();

  const inherited =
    h.prepareSources();

  const url =
    h.recoveryUrl(inherited);

  assert.equal(h.LOCK, 30302222);

  const { Client } = require("pg");

  const db = new Client({

    connectionString: url,

    ssl: {

      rejectUnauthorized: false

    },

    options:
      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout:
      30000,

    application_name:
      "LSP-Close-SQL-Crash-Observer"

  });

  let connected = false;
  let transaction = false;
  let fatal = false;

  db.on("error", () => {

    fatal = true;

  });

  try {

    await db.connect();

    connected = true;

    assert.equal(

      (await db.query(

        "SHOW default_transaction_read_only"

      )).rows[0].default_transaction_read_only,

      "on"

    );

    await inherited.h.verifyConnection(db);

    const identity = await db.query(`

      SELECT

        current_database() AS db,

        current_user AS role

    `);

    assert.deepEqual(

      identity.rows[0],

      {

        db: "lsp_financial_v22",

        role: "lsp_restore_user"

      }

    );

    const lock = await db.query(

      "SELECT pg_try_advisory_lock($1::bigint) AS locked",

      [h.LOCK]

    );

    assert.equal(

      lock.rows[0].locked,

      true

    );

    const peers = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname=current_database()

        AND backend_type='client backend'

        AND pid<>pg_backend_pid()

    `);

    assert.equal(peers.rows[0].n, 0);

    const acl = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_database d

      CROSS JOIN LATERAL aclexplode(

        COALESCE(

          d.datacl,

          acldefault('d',d.datdba)

        )

      ) a

      WHERE d.datname=current_database()

        AND a.grantee=0

    `);

    assert.equal(acl.rows[0].n, 0);

    await db.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    transaction = true;

    assert.equal(

      (await db.query(

        "SHOW transaction_read_only"

      )).rows[0].transaction_read_only,

      "on"

    );

    console.log(

      "[FRESH READ-ONLY CONNECTION] VERIFIED"

    );

    /* ======================================
       EXACT COMMITTED RECEIPT
    ====================================== */

    const receipts = (

      await db.query(`

        SELECT

          operation_id::text AS operation_id,

          request_id,

          intent,

          stage,

          item_key::text AS item_key

        FROM lab_close_notice_v22.receipts

        ORDER BY operation_id

      `)

    ).rows;

    assert.equal(receipts.length, 8);

    const matches = receipts.filter(r =>

      r.operation_id === intent.operationId ||

      r.request_id === intent.requestId

    );

    assert.equal(matches.length, 1);

    const receipt = matches[0];

    assert.equal(
      receipt.operation_id,
      intent.operationId
    );

    assert.equal(
      receipt.request_id,
      intent.requestId
    );

    assert.equal(receipt.stage, "COMMITTED");

    assert.deepEqual(receipt.intent, intent);

    assert.match(receipt.item_key, /^-?\d+$/);

    const proof =
      await h.observe(db, intent);

    assert.equal(
      proof.status,
      "PRESENT_MATCH"
    );

    assert.equal(
      proof.itemKey,
      receipt.item_key
    );

    console.log(

      "[POST-CRASH POSITIVE RECEIPT] VERIFIED"

    );

    /* ======================================
       ALL PREVIOUS RECEIPTS PRESERVED
    ====================================== */

    for (const old of baseline.oldReceipts) {

      assert.deepEqual(

        receipts.find(

          r => r.operation_id ===
            old.operation_id

        ),

        old

      );

    }

    assert.equal(

      receipts.filter(
        r => r.stage === "PREPARED"
      ).length,

      2

    );

    assert.equal(

      receipts.filter(
        r => r.stage === "COMMITTED"
      ).length,

      6

    );

    /* ======================================
       PROTECTED DATABASE INTEGRITY
    ====================================== */

    const after =
      await h.snapshot(db);

    const afterInbox =
      await h.inbox(db);

    assert.deepEqual(

      Object.keys(after).sort(),

      Object.keys(baseline.before).sort()

    );

    for (const name of Object.keys(
      baseline.before
    )) {

      if (

        name !== "lsp_runtime.inbox_items" &&

        name !== "lsp_runtime.inbox_owners"

      ) {

        assert.deepEqual(

          after[name],

          baseline.before[name],

          "PROTECTED_TABLE_CHANGED:" + name

        );

      }

    }

    assert.equal(afterInbox.items.length, 8);

    for (const old of baseline.beforeInbox.items) {

      assert.deepEqual(

        afterInbox.items.find(x =>

          x.uid === old.uid &&

          String(x.item_key) ===
            String(old.item_key)

        ),

        old

      );

    }

    const added = afterInbox.items.filter(x =>

      x.uid === intent.ownerUid &&

      x.request_id === intent.requestId

    );

    assert.equal(added.length, 1);

    assert.equal(

      String(added[0].item_key),

      receipt.item_key

    );

    assert.deepEqual(

      added[0].payload,

      h.notificationPayload(intent)

    );

    const uid = intent.ownerUid;

    assert.deepEqual(

      afterInbox.owners.filter(
        x => x.uid !== uid
      ),

      baseline.beforeInbox.owners.filter(
        x => x.uid !== uid
      )

    );

    const oldOwner =
      baseline.beforeInbox.owners.find(
        x => x.uid === uid
      );

    const newOwner =
      afterInbox.owners.find(
        x => x.uid === uid
      );

    assert.ok(newOwner);

    assert.equal(

      BigInt(newOwner.revision),

      BigInt(oldOwner?.revision || "0") + 1n

    );

    const accounts = await db.query(`

      SELECT uid

      FROM lsp_accounts.credentials

      ORDER BY uid

    `);

    assert.equal(accounts.rowCount, 7);

    assert.ok(

      accounts.rows.every(
        x => validUid(x.uid)
      )

    );

    assert.equal(

      sha(await inherited.originalSql(db)),

      h.SQL_FUNCTION_PIN

    );

    assert.deepEqual(

      discoverIntent(baseline),

      intent

    );

    assert.equal(fatal, false);

    await db.query("ROLLBACK");

    transaction = false;

    await db.end();

    connected = false;

    console.log(

      "[POST-CRASH PROTECTED INTEGRITY] VERIFIED"

    );

    /*
     * No durable DONE marker or room release.
     * Positive receipt is not proof that remaining
     * lifecycle side effects have completed.
     */

    console.log(

      "[OBSERVER_RESULT]" +

      JSON.stringify({

        status: "POSITIVE_COMMITTED_RECEIPT",

        writerPid: baseline.writerPid,

        observerPid: process.pid,

        operationId: intent.operationId,

        requestId: intent.requestId,

        itemKey: receipt.item_key,

        actualNewBusinessCommits: 1,

        actualReceiptPrepareCommits: 1,

        inboxItems: 8,

        receiptInventory: {

          total: 8,
          prepared: 2,
          committed: 6

        },

        projectTables: 28,

        syntheticAccounts: 7,

        databaseReadOnly: true,

        notificationAppendCalls: 0,

        roomReleaseAllowed: false,

        protectedIntegrityVerified: true

      })

    );

  } finally {

    if (connected) {

      if (transaction) {

        await db.query("ROLLBACK")
          .catch(() => {});

      }

      await db.end()
        .catch(() => {});

    }

  }

}

/* ==========================================
   13 - SUPERVISOR

   Child A dies.
   Child B starts afterward.
========================================== */

function invoke(mode, dir) {

  const child = spawnSync(

    process.execPath,

    [__filename, mode, dir],

    {

      cwd: ROOT,

      env: { ...process.env },

      encoding: "utf8",

      timeout: 120000,

      maxBuffer: 8 * 1024 * 1024

    }

  );

  if (child.stdout) {

    process.stdout.write(child.stdout);

  }

  assert.equal(

    child.error,

    undefined,

    "CHILD_PROCESS_TRANSPORT_FAILED"

  );

  return child;

}

function supervisor() {

  phase = "CREATE_PRIVATE_RUN";

  runDir = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-close-sql-crash-"

    )

  );

  validateRunDir(runDir);

  syncDir(path.dirname(runDir));

  console.log(

    "[CRASH RUN EVIDENCE]",

    runDir

  );

  phase = "ACTUAL_WRITER_CHILD";

  const writer = invoke(

    "--writer-child",

    runDir

  );

  assert.equal(writer.status, null);

  assert.equal(writer.signal, "SIGKILL");

  assert.ok(

    writer.stdout.includes(
      "[ACTUAL WRITER SIGKILL]"
    )

  );

  assert.ok(

    writer.stdout.includes(
      "[ACTUAL SQL COMMIT BEFORE ACK] VERIFIED"
    )

  );

  console.log(

    "[5C.3B.4B.2] ACTUAL_PROCESS_CRASH_AFTER_SQL_COMMIT PASS"

  );

  phase = "FRESH_OBSERVER_CHILD";

  const observer = invoke(

    "--observer-child",

    runDir

  );

  assert.equal(observer.status, 0);

  assert.equal(observer.signal, null);

  const lines = observer.stdout

    .split("\n")

    .filter(x =>
      x.startsWith("[OBSERVER_RESULT]")
    );

  assert.equal(lines.length, 1);

  const report = JSON.parse(

    lines[0].slice(
      "[OBSERVER_RESULT]".length
    )

  );

  assert.equal(

    report.status,

    "POSITIVE_COMMITTED_RECEIPT"

  );

  assert.equal(

    report.protectedIntegrityVerified,

    true

  );

  assert.equal(

    report.notificationAppendCalls,

    0

  );

  assert.equal(

    report.roomReleaseAllowed,

    false

  );

  console.log(

    "[5C.3B.4B.2] FRESH_PROCESS_JOURNAL_TO_SQL_RECEIPT PASS"

  );

  console.log(

    "[5C.3B.4B.2] POSITIVE_RECEIPT_NO_SECOND_APPEND PASS"

  );

  console.log(

    "[5C.3B.4B.2] POST_CRASH_DATABASE_INTEGRITY PASS"

  );

  console.log(JSON.stringify({

    ...report,

    version: VERSION,

    status:
      "PASS_ACTUAL_PROCESS_CRASH_AFTER_SQL_COMMIT",

    passed: 4,

    newIntegrationChecks: 4,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain: false,

    actualSigkillVerified: true,

    actualSocketTransport: true,

    actualSqlCommitBeforeCrash: true,

    actualCrashWithSqlCommitVerified: true,

    freshProcessReceiptVerified: true,

    operationIdRecoveredFromDisk: true,

    actualNewBusinessCommits: 1,

    actualReceiptPrepareCommits: 1,

    actualSyntheticInboxControlCommits: 0,

    automaticReplay: false,

    oldReceiptsPreserved: true,

    existingInboxItemsPreserved: true,

    durableCompletionMarkerVerified: false,

    actualSocketRestartCompletionVerified: false,

    productionReceiptSchemaInstalled: false,

    productionSqlFunctionModified: false,

    productionCutover: false

  }, null, 2));

}

/* ==========================================
   14 - ENTRYPOINT
========================================== */

async function main() {

  const [mode, dir] =
    process.argv.slice(2);

  gate(mode);

  if (mode === "--preflight") {

    assert.equal(process.argv.length, 3);

    const p = prepare();

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_SQL_CRASH_SOURCE_PREFLIGHT",

      sourceOverlaysVerified: true,

      receiptOverlaySha:
        sha(p.source),

      databaseConnections: 0,

      actualNewBusinessCommits: 0,

      inheritedRuntimeSuiteExecuted: false,

      newIntegrationChecks: 0,

      productionCutover: false

    }, null, 2));

    return;

  }

  if (mode === "--writer-child") {

    assert.equal(process.argv.length, 4);

    await writerChild(dir);

    return;

  }

  if (mode === "--observer-child") {

    assert.equal(process.argv.length, 4);

    await observerChild(dir);

    return;

  }

  assert.equal(mode, "--check");

  assert.equal(process.argv.length, 3);

  /*
   * Validate inherited authority before
   * starting the mutation child.
   */

  loadReceiptHelpers().gate();

  supervisor();

}

main().catch(error => {

  console.error(

    "[5C.3B.4B.2 FAIL]",

    phase,

    error.code || error.name

  );

  console.error(

    "[DO NOT RERUN WRITER AFTER POSSIBLE COMMIT]"

  );

  process.exitCode = 1;

}).finally(() => {

  if (runDir) {

    console.log(

      "[SQL CRASH EVIDENCE RETAINED]",

      runDir

    );

  }

});
