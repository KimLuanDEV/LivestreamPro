"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   5C.3B.2 - DURABLE CLOSE INTENT BINDING

   JOURNAL V3 RAM OVERLAY
   NO DATABASE CONNECTION
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.2";

const ROOT = "/opt/render/project/src";

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

/* ==========================================
   01 - LOCKED SOURCE REGISTRY
========================================== */

const PIN = {

  "lsp-live-state-journal-candidate.js":
    "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea",

  "lsp-render-live-room-persistence-journal-finalization-lab.js":
    "d25932e4b2dc906952dc36bda3b329a8c81eb67432ab67212d3c9127b3796b08",

  "lsp-live-close-notification-candidate.js":
    "e608c005b218e499ad69f0273b7ba3d3d507e078fe856e89d712a942541b144d"

};

function pinned(name) {

  assert.ok(Object.hasOwn(PIN, name));

  const raw = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(
    sha(raw),
    PIN[name],
    "SOURCE_CHANGED:" + name
  );

  return raw;

}

/* ==========================================
   02 - DURABLE BINDING OVERLAY

   Preserve actual Journal V3 implementation.
   All transformations in memory only.
========================================== */

function build() {

  const gen =
    "lsp-render-live-room-persistence-journal-finalization-lab.js";

  const m = { exports: {} };

  vm.compileFunction(
    pinned(gen).toString("utf8"),
    ["require", "module", "__dirname"]
  )(require, m, ROOT);

  let s = m.exports.buildCandidate(
    pinned("lsp-live-state-journal-candidate.js")
  );

  assert.equal(
    sha(s),
    "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5"
  );

  function once(a, b) {

    assert.equal(
      s.split(a).length,
      2,
      "ANCHOR_CHANGED:" + sha(a)
    );

    s = s.replace(a, () => b);

  }

  /* 01 - Validate bound journal metadata. */

  once(

    `  function readIntent(p = pending, sync = false) {
    const j = parse(read(p, sync));
    ensure(object(j) && Object.keys(j).sort().join(",") ===
      "id,nextRevision,oldRevision,roomId,version" && j.version === 1 &&`,

    `  const noticeId = x => typeof x === "string" && x.length > 0 &&
    x.length <= 128 && x.trim() === x && !/[\\x00-\\x1f\\x7f]/.test(x);
  function validClose(c) {
    return object(c) && Object.keys(c).sort().join(",") ===
      "closeTime,liveStartTs,ownerUid" && noticeId(c.ownerUid) &&
      Number.isSafeInteger(c.liveStartTs) && c.liveStartTs > 0 &&
      Number.isSafeInteger(c.closeTime) && c.closeTime >= c.liveStartTs;
  }
  function readIntent(p = pending, sync = false) {
    const j = parse(read(p, sync));
    ensure(object(j) && (
      (j.version === 1 && Object.keys(j).sort().join(",") ===
        "id,nextRevision,oldRevision,roomId,version") ||
      (j.version === 2 && Object.keys(j).sort().join(",") ===
        "close,id,nextRevision,oldRevision,roomId,version" &&
        validClose(j.close) && noticeId(j.roomId) &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(j.id))
    ) &&`

  );

  /* 02 - Require trusted close context. */

  once(
    "function removeRoom(roomId, expectedRevision) {",
    "function removeRoom(roomId, expectedRevision, close) {"
  );

  /* 03 - Bind persisted room generation. */

  once(

    "    delete current.state[roomId];",

    `    ensure(noticeId(roomId) && validClose(close) &&
      current.state[roomId].ownerUid === close.ownerUid &&
      current.state[roomId].liveStartTs === close.liveStartTs,
      "LIVE_CLOSE_INTENT_GENERATION_MISMATCH");
    const binding = { ownerUid: close.ownerUid,
      liveStartTs: close.liveStartTs, closeTime: close.closeTime };
    delete current.state[roomId];`

  );

  /* 04 - Persist metadata with original operation ID. */

  once(

    `    const j = { version: 1, id: crypto.randomUUID(), roomId,
      oldRevision: current.revision, nextRevision: sha(bytes) };`,

    `    const j = { version: 2, id: crypto.randomUUID(), roomId,
      oldRevision: current.revision, nextRevision: sha(bytes), close: binding };`

  );

  once(

    '    ensure(id(j.id), "LIVE_STATE_INVALID_OPERATION_ID");',

    '    ensure(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(j.id), "LIVE_STATE_INVALID_OPERATION_ID");'

  );

  /* 05 - Read only positively verified NEW intent. */

  once(

    `  return Object.freeze({ loadLiveState, removeRoom, inspectPending,
    reconcilePending, confirmArchived,`,

    `  function readCloseIntent(operationId, observedRevision) {
    const proof = confirmArchived(operationId, observedRevision);
    ensure(proof.status === "RECONCILED_ARCHIVED_NEW", "LIVE_CLOSE_NOT_NEW");
    const j = readIntent(archivePath(operationId, "NEW"), true);
    ensure(j.version === 2 && j.id === operationId &&
      j.nextRevision === observedRevision, "LIVE_CLOSE_BINDING_MISSING");
    return Object.freeze({ roomId: j.roomId, ownerUid: j.close.ownerUid,
      liveStartTs: j.close.liveStartTs, closeTime: j.close.closeTime,
      operationId: j.id, oldRevision: j.oldRevision, revision: j.nextRevision });
  }
  return Object.freeze({ loadLiveState, removeRoom, inspectPending,
    reconcilePending, confirmArchived, readCloseIntent,`

  );

  const out = { exports: {} };

  vm.compileFunction(
    s,
    ["module"]
  )(out);

  const c = { exports: {} };

  vm.compileFunction(

    pinned(
      "lsp-live-close-notification-candidate.js"
    ).toString("utf8"),

    ["require", "module"]

  )(require, c);

  return {

    createStore:
      out.exports.createJournalLiveStateV3,

    createController:
      c.exports.createController,

    overlaySha: sha(s)

  };

}

/* ==========================================
   03 - STRICT OFFLINE LAB
========================================== */

function main() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  const env = {

    RENDER_SERVICE_NAME:
      "lsp-application-lab-v22",

    RENDER_SERVICE_TYPE: "worker",

    RENDER_GIT_BRANCH:
      "lsp-application-lab-v22",

    LSP_APPLICATION_LAB:
      "V22_RENDER_ISOLATED",

    LSP_WALLET_AUTHORITY: "JSON",

    LSP_RUNTIME_WRITER_ENABLED: "false",

    LSP_PG_REQUIRED_MANIFEST: "10"

  };

  for (const [k, v] of Object.entries(env)) {

    assert.equal(process.env[k], v, k);

  }

  for (const k of Object.keys(process.env)) {

    assert.ok(

      Object.hasOwn(env, k) ||
      ["PATH", "HOME"].includes(k),

      k

    );

  }

  const {

    createStore,
    createController,
    overlaySha

  } = build();

  const root = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-close-binding-"

    )

  );

  const checks = [];

  const pass = name => {

    checks.push(name);

    console.log(
      "[5C.3B.2 BINDING]",
      name,
      "PASS"
    );

  };

  /* ========================================
     04 - SYNTHETIC ROOM GENERATION
  ======================================== */

  const roomId = "binding-room";

  const close = Object.freeze({

    ownerUid: "binding-host",

    liveStartTs: 1700000000000,

    closeTime: 1700000001000

  });

  const old = Buffer.from(JSON.stringify({

    [roomId]: {

      ownerUid: close.ownerUid,

      liveStartTs: close.liveStartTs

    },

    sentinel: {
      preserve: true
    }

  }, null, 2));

  const next = Buffer.from(JSON.stringify({

    sentinel: {
      preserve: true
    }

  }, null, 2));

  const oldRev = sha(old);
  const nextRev = sha(next);

  const error = () => {

    throw Object.assign(

      new Error("INJECTED_EIO"),

      { code: "EIO" }

    );

  };

  /* ========================================
     05 - PRIVATE STORAGE FAULT INJECTION
  ======================================== */

  function fixture(name, fault) {

    const dir = path.join(root, name);

    fs.mkdirSync(dir, { mode: 0o700 });

    const file = path.join(
      dir,
      "live_state.json"
    );

    const pending = path.join(
      dir,
      ".live-state-pending.json"
    );

    fs.writeFileSync(

      file,
      old,

      {
        flag: "wx",
        mode: 0o600
      }

    );

    let seen = null;
    let durable = false;

    const cap = {

      ...fs,

      fsyncSync(fd) {

        fs.fsyncSync(fd);

        if (

          fs.fstatSync(fd).isDirectory() &&
          fs.existsSync(pending)

        ) {

          durable = true;

        }

      },

      renameSync(a, b) {

        assert.equal(b, file);
        assert.equal(durable, true);

        seen = JSON.parse(

          fs.readFileSync(
            pending,
            "utf8"
          )

        );

        assert.deepEqual(seen.close, close);

        assert.equal(
          seen.nextRevision,
          nextRev
        );

        if (fault === "OLD") error();

        fs.renameSync(a, b);

      },

      linkSync(a, b) {

        if (fault === "NEW") error();

        fs.linkSync(a, b);

      },

      unlinkSync(p) {

        fs.unlinkSync(p);

        if (fault === "ARCHIVED") error();

      }

    };

    return {

      dir,
      file,
      pending,

      store: createStore({
        fs: cap,
        path,
        crypto,
        dir
      }),

      restart: () => createStore({
        fs,
        path,
        crypto,
        dir
      }),

      seen: () => seen

    };

  }

  /* Actual stable controller; no SQL submission. */

  function intent(data) {

    return createController({

      isCurrent: () => false,

      getAccount: () => null,

      append: () =>
        assert.fail("SQL_FORBIDDEN"),

      emit: () =>
        assert.fail("EMIT_FORBIDDEN")

    }).prepare(data);

  }

  function unknown(f) {

    let failure;

    try {

      f.store.removeRoom(
        roomId,
        oldRev,
        close
      );

    } catch (e) {

      failure = e;

    }

    assert.equal(

      failure?.code,

      "LIVE_STATE_OUTCOME_UNKNOWN"

    );

    return failure.operationId;

  }

  /* ========================================
     TEST 01 - DURABLE BEFORE STATE MUTATION
  ======================================== */

  const normal = fixture("normal");

  const p = normal.store.removeRoom(

    roomId,
    oldRev,
    close

  );

  assert.equal(p.status, "PERSISTED");

  assert.equal(
    normal.seen().id,
    p.operationId
  );

  assert.deepEqual(

    fs.readFileSync(normal.file),

    next

  );

  pass(
    "DURABLE_GENERATION_BOUND_BEFORE_STATE_RENAME"
  );

  /* ========================================
     TEST 02 - STABLE NOTIFICATION IDENTITY
  ======================================== */

  const data = normal.store.readCloseIntent(

    p.operationId,
    nextRev

  );

  assert.deepEqual(data, {

    roomId,

    ...close,

    operationId: p.operationId,

    oldRevision: oldRev,

    revision: nextRev

  });

  assert.deepEqual(

    intent(data),

    intent(

      normal.restart().readCloseIntent(
        p.operationId,
        nextRev
      )

    )

  );

  pass(
    "STABLE_EVENT_AND_REQUEST_ID_FROM_ARCHIVE"
  );

  /* ========================================
     TEST 03 - ROOM GENERATION MISMATCH
  ======================================== */

  const mismatch = fixture("mismatch");

  assert.throws(

    () => mismatch.store.removeRoom(

      roomId,
      oldRev,

      {
        ...close,
        ownerUid: "wrong"
      }

    ),

    {
      code: "LIVE_CLOSE_INTENT_GENERATION_MISMATCH"
    }

  );

  assert.equal(

    fs.existsSync(mismatch.pending),

    false

  );

  assert.deepEqual(

    fs.readFileSync(mismatch.file),

    old

  );

  pass(
    "STALE_GENERATION_DENIED_BEFORE_MUTATION"
  );

  /* ========================================
     TEST 04 - OLD OUTCOME
  ======================================== */

  const a = fixture("old", "OLD");

  const aid = unknown(a);

  const ar = a.restart();

  assert.equal(

    ar.inspectPending().status,

    "OLD"

  );

  assert.throws(

    () => ar.readCloseIntent(aid, oldRev),

    {
      code: "LIVE_STATE_RECONCILIATION_REQUIRED"
    }

  );

  assert.equal(

    ar.reconcilePending(aid, oldRev).status,

    "RECONCILED_OLD"

  );

  assert.throws(

    () => ar.readCloseIntent(aid, oldRev),

    {
      code: "LIVE_CLOSE_NOT_NEW"
    }

  );

  assert.deepEqual(

    fs.readFileSync(a.file),

    old

  );

  pass(
    "OLD_ARCHIVE_NEVER_ELIGIBLE_FOR_NOTICE"
  );

  /* ========================================
     TEST 05 - NEW PENDING OUTCOME
  ======================================== */

  const b = fixture("new", "NEW");

  const bid = unknown(b);

  const br = b.restart();

  assert.equal(

    br.inspectPending().status,

    "NEW"

  );

  assert.throws(

    () => br.readCloseIntent(bid, nextRev),

    {
      code: "LIVE_STATE_RECONCILIATION_REQUIRED"
    }

  );

  assert.equal(

    br.reconcilePending(bid, nextRev).status,

    "RECONCILED_NEW"

  );

  assert.deepEqual(

    br.readCloseIntent(bid, nextRev),

    {

      roomId,

      ...close,

      operationId: bid,

      oldRevision: oldRev,

      revision: nextRev

    }

  );

  pass(
    "NEW_PENDING_RECONCILIATION_RECOVERS_EXACT_BINDING"
  );

  /* ========================================
     TEST 06 - ARCHIVE ONLY OUTCOME
  ======================================== */

  const c = fixture(
    "archive",
    "ARCHIVED"
  );

  const cid = unknown(c);

  const cr = c.restart();

  assert.equal(

    cr.inspectPending().status,

    "NO_PENDING"

  );

  assert.deepEqual(

    cr.readCloseIntent(cid, nextRev),

    {

      roomId,

      ...close,

      operationId: cid,

      oldRevision: oldRev,

      revision: nextRev

    }

  );

  pass(
    "ARCHIVE_ONLY_OUTCOME_RECOVERS_CLOSE_TIME"
  );

  /* ========================================
     TEST 07 - WRONG REVISION DENIED
  ======================================== */

  assert.throws(

    () => cr.readCloseIntent(cid, oldRev),

    {
      code: "LIVE_STATE_RECONCILIATION_CONFLICT"
    }

  );

  pass(
    "WRONG_OBSERVED_REVISION_DENIED"
  );

  /* ========================================
     FINAL REPORT
  ======================================== */

  assert.equal(checks.length, 7);

  fs.rmSync(root, {
    recursive: true
  });

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_DURABLE_CLOSE_INTENT_BINDING",

    passed: checks.length,

    overlaySha,

    newIntegrationChecks: checks.length,

    newPreflightChecks: 0,

    actualNewBusinessCommits: 0,

    databaseConnections: 0,

    actualSocketBridge: false,

    actualSqlBridge: false,

    processCrashVerified: false,

    productionCutover: false

  }, null, 2));

}

if (require.main === module) {

  main();

}
