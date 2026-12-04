"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3B.1

   ACTUAL CLOSE ROOM PERSISTENCE
   ACTUAL SOCKET.IO TRANSPORT
   JOURNAL V3 OUTCOME ISOLATION

   SYNTHETIC IDENTITY AND SIDE EFFECTS
   NO DATABASE CONNECTION
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const http = require("node:http");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3A";

const ROOT = "/opt/render/project/src";

const COMPOSITION =
  "lsp-render-live-room-close-persistence-composition-lab.js";

const PIN = Object.freeze({

  reconciliation:
    "ff4d3b3fa448deb0517770b3c2655621b49b74fd58eb8609f56e8e3dd4b3b7f7",

  recoveryProgram:
    "c4f6b36e06a9c6431779fb8317e867b9a2bd1671cde1850a7545ebf9cc4f3133",

  recoveryCombined:
    "b3a8e17ea14e229a8bdf42f9532cef54a709d617d17794b2690cffd43194eea1",

  notification:
    "e608c005b218e499ad69f0273b7ba3d3d507e078fe856e89d712a942541b144d",

  notificationSql:
    "fa36bfa3a9420a4886ad1c60dfeb3dcf41be6cffed08963c903c644fee92c1bd",

  runtime:
    "3fc49bcf198838af307b6577b720479ec8dfc94617a8033d564ff83f273e4e52",

  recoveryClose:
    "cf570f409bcf21b0d3aa2d97f366a46f42cb2b9c7efb73edc700f58dd98fc6be",

  composition:
    "6a8da14eb117d6dc5a891f29a10cd8153c0e0e5382ae49131ad2373a7fbf4a0c",

  journal:
    "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5",

  stop:
    "a1134bc9d7171962be340cf3897d3dc8a88b3ae3e024400c349eba660f8629fe",

  join:
    "5258255634170796b00de8387e68ddb8c88330849ab2b4d6042af58b6b2ce697",

  combined:
    "d5718bd67998aa40ba6d96d8f9d7868f7044551d2c26161de5e9eb406e237705"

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

const sha = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const encode = value =>
  Buffer.from(JSON.stringify(value, null, 2));

const checks = [];

let phase = "START";
let temp = null;
let captured = null;
let createStore = null;

/* ==========================================
   STRICT RENDER ISOLATION
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  for (const [key, value] of
    Object.entries(ENV)) {

    assert.equal(
      process.env[key],
      value,
      "UNSAFE_ENV:" + key
    );

  }

  for (const key of Object.keys(process.env)) {

    assert.ok(

      Object.hasOwn(ENV, key) ||
      ["PATH", "HOME"].includes(key),

      "ENV_NOT_ALLOWED:" + key

    );

  }

  console.log("[RUNTIME ISOLATION GATE] PASS");

}

/* ==========================================
   LOAD LOCKED GENERATED PROGRAMS

   Capture only in memory.
   Never modify inherited files.
========================================== */



/* ==========================================
   5B.3B.2 - ROOM LIFECYCLE RECONCILIATION

   Explicit trusted recovery only.
   No client recovery event.
   No automatic mutation replay.
========================================== */

function composeRecovery(program) {

  assert.equal(sha(program), PIN.stop);

  const start =
    'function closeRoom(roomId, reason = "host_left", afterPersistence = null) {';

  const end =
    'socket.on("live-stop", (data = {}) => {';

  assert.equal(program.split(start).length, 2);
  assert.equal(program.split(end).length, 2);

  const a = program.indexOf(start);
  const b = program.indexOf(end, a + start.length);

  assert.ok(b > a);

  const original = program.slice(a, b);

  assert.equal(
    sha(original),
    "d4f0d8899ddc9476e03ce5dd433f0feafdaa2cbc12967ddadc3b0c1cc0775a6a"
  );

  let close = original;

  function replace(before, after) {

    assert.equal(
      close.split(before).length,
      2,
      "RECOVERY_ANCHOR_CHANGED"
    );

    close = close.replace(
      before,
      () => after
    );

  }

  /* 01 - Track a single close attempt. */

  replace(

    '  room.lspLifecycleClosing = true;\n\n  try {',

    `  room.lspLifecycleClosing = true;
  const attempt = {
    stage: "PERSISTING",
    admission: lspCloseAdmissions.get(roomId),
    ownerUid: room.ownerUid,
    liveStartTs: room.liveStartTs,
    broadcasterId: room.broadcasterId,
    resolve: resolveClose
  };
  lspCloseAttempts.set(room, attempt);

  try {`

  );

  /* 02 - Separate persistence and side effects. */

  replace(

    '    if (afterPersistence !== null) afterPersistence();',

    `    return finishClose();
  } catch (error) { return failClose(error); }

  function finishClose() {
    attempt.stage = "FINISHING";
    try {
    if (afterPersistence !== null) afterPersistence();`

  );

  /* 03 - Never resume a partially executed side effect. */

  replace(

    '    return true;\n  } catch (error) {\n    room.lspCloseFailure',

    `    attempt.stage = "DONE";
    return true;
    } catch (error) { return failClose(error); }
  }

  function failClose(error) {
    attempt.stage = attempt.stage === "PERSISTING" &&
      error.code === "LIVE_STATE_OUTCOME_UNKNOWN" ? "UNKNOWN" : "BLOCKED";
    room.lspCloseFailure`

  );

  /* 04 - Explicit OLD / NEW reconciliation. */

  replace(

    '    return false;\n  }\n}',

    `    attempt.failure = room.lspCloseFailure;
    return false;
  }

  function resolveClose({ action, operationId, observedRevision }) {
    const deny = code => { throw Object.assign(new Error(code), { code }); };
    if (lspCloseAttempts.get(room) !== attempt || attempt.stage !== "UNKNOWN" ||
        room.lspCloseFailure !== attempt.failure || room.lspClosePersistenceProof ||
        room.lspLifecycleClosing !== true) deny("LIVE_CLOSE_NOT_RECONCILABLE");
    const admission = attempt.admission;
    const failure = attempt.failure;
    if (!admission || lspCloseAdmissions.get(roomId) !== admission ||
        admission.room !== room || rooms.get(roomId) !== room ||
        room.ownerUid !== attempt.ownerUid || room.liveStartTs !== attempt.liveStartTs ||
        room.broadcasterId !== attempt.broadcasterId || admission.revision !== failure.oldRevision) {
      deny("LIVE_CLOSE_RECOVERY_GENERATION_CHANGED");
    }
    if (!["ABORT_OLD", "FINISH_NEW"].includes(action)) deny("LIVE_CLOSE_RECOVERY_ACTION_INVALID");
    const outcome = action === "ABORT_OLD" ? "OLD" : "NEW";
    if (!/^[a-f0-9-]{36}$/.test(operationId || "") || operationId !== failure.operationId ||
        observedRevision !== (outcome === "OLD" ? failure.oldRevision : failure.nextRevision)) {
      deny("LIVE_CLOSE_RECOVERY_PROOF_MISMATCH");
    }
    const identity = outcome === "OLD" ? lspVerifiedSocketIdentity(socket) : null;
    if (outcome === "OLD" && (reason !== "host_stop" || !socket.connected ||
        !identity || identity.uid !== room.ownerUid || room.hostProfile?.uid !== identity.uid ||
        socket.data.authenticated !== true || socket.data.uid !== identity.uid ||
        lspLife.state !== "ready" || LSP_MAINTENANCE || lspDeletionRunning ||
        !lspSqlAccountReady() || !lspSocialRuntimeReady() || room.broadcasterId !== socket.id ||
        socket.data.roomId !== roomId || socket.data.role !== "broadcaster" ||
        !socket.rooms.has(roomId) || room.releaseTimer !== null ||
        room.pendingRelease !== false || room.streamReady !== true)) {
      deny("LIVE_CLOSE_OLD_REOPEN_UNSAFE");
    }
    const pending = lspCloseStore.inspectPending();
    let proof;
    if (pending.status === "NO_PENDING") {
      proof = lspCloseStore.confirmArchived(operationId, observedRevision);
      if (proof.status !== "RECONCILED_ARCHIVED_" + outcome || proof.operationId !== operationId) {
        deny("LIVE_CLOSE_RECOVERY_PROOF_MISMATCH");
      }
    } else {
      const j = pending.intent;
      if (pending.status !== outcome || !j || j.id !== operationId || j.roomId !== roomId ||
          j.oldRevision !== failure.oldRevision || j.nextRevision !== failure.nextRevision ||
          pending.observedRevision !== observedRevision) deny("LIVE_CLOSE_RECOVERY_PROOF_MISMATCH");
      proof = lspCloseStore.reconcilePending(operationId, observedRevision);
      if (proof.status !== "RECONCILED_" + outcome) deny("LIVE_CLOSE_RECOVERY_PROOF_MISMATCH");
    }
    if (proof.revision !== observedRevision) deny("LIVE_CLOSE_RECOVERY_PROOF_MISMATCH");
    if (outcome === "OLD") {
      if (lspCloseStore.needsReconciliation()) deny("LIVE_CLOSE_OLD_STORAGE_FENCED");
      const current = lspCloseStore.loadLiveState();
      const entry = current.state[roomId];
      if (current.revision !== observedRevision || !entry || entry.ownerUid !== attempt.ownerUid ||
          entry.liveStartTs !== attempt.liveStartTs) deny("LIVE_CLOSE_RECOVERY_PROOF_MISMATCH");
    }
    room.lspCloseResolution = Object.freeze({ outcome, operationId, revision: proof.revision, priorFailure: failure });
    room.lspCloseFailure = null;
    if (outcome === "OLD") {
      attempt.stage = "ABORTED";
      lspCloseAdmissions.delete(roomId);
      room.lspLifecycleClosing = false;
      return { status: "ABORTED_OLD" };
    }
    room.lspClosePersistenceProof = Object.freeze({ operationId, oldRevision: failure.oldRevision, revision: proof.revision });
    return { status: finishClose() ? "FINISHED_NEW" : "NEW_SIDE_EFFECT_BLOCKED" };
  }
}`

  );

  /* Independently locked overlay. */

  assert.equal(

    sha(close),

    PIN.recoveryClose,

    "RECOVERY_CLOSE_SOURCE_PIN_CHANGED"

  );

  vm.compileFunction(close);

  const rebuilt =
    program.slice(0, a) +
    close +
    program.slice(b);

  vm.compileFunction(rebuilt);

  console.log(
    "[RECOVERY CLOSE OVERLAY PIN] MATCH"
  );

  console.log(
    "[RECOVERY PROGRAM SHA256]",
    sha(rebuilt)
  );

  return rebuilt;

}



/* ==========================================
   5C.3A - ASYNC NOTIFICATION COMPLETION

   Preserve Journal V3 and Recovery Close.

   Await confirmed notification outcome
   before remaining close side effects.

   No database connection.
========================================== */

let createNoticeController;

function prepareNotificationSources() {

  const sources = {

    "lsp-render-live-room-close-reconciliation-lab.js":
      PIN.reconciliation,

    "lsp-live-close-notification-candidate.js":
      PIN.notification,

    "lsp-render-live-room-notification-sql-lab.js":
      PIN.notificationSql

  };

  for (const [name, expected] of
    Object.entries(sources)) {

    assert.equal(

      sha(fs.readFileSync(
        path.join(ROOT, name)
      )),

      expected,

      "NOTIFICATION_SOURCE_CHANGED:" + name

    );

    console.log("[SOURCE PIN]", name, "MATCH");

  }

  createNoticeController = require(

    "./lsp-live-close-notification-candidate"

  ).createController;

  assert.equal(
    typeof createNoticeController,
    "function"
  );

}

function composeAsyncNotice(program) {

  assert.equal(
    sha(program),
    PIN.recoveryProgram
  );

  const start =
    'function closeRoom(roomId, reason = "host_left", afterPersistence = null) {';

  const end =
    'socket.on("live-stop", (data = {}) => {';

  assert.equal(program.split(start).length, 2);
  assert.equal(program.split(end).length, 2);

  const a = program.indexOf(start);

  const b = program.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  const original = program.slice(a, b);

  assert.equal(
    sha(original),
    PIN.recoveryClose
  );

  let close = original;

  function replace(before, after) {

    assert.equal(

      close.split(before).length,

      2,

      "ASYNC_NOTICE_ANCHOR_CHANGED"

    );

    close = close.replace(
      before,
      () => after
    );

  }

  /* ========================================
     01 - STABLE CLOSE ATTEMPT TIMESTAMP
  ======================================== */

  replace(

    '    stage: "PERSISTING",',

    `    stage: "PERSISTING",
    closeTime: Date.now(),`

  );

  /* ========================================
     02 - AWAIT NOTIFICATION COMMIT

     Preserve the synchronous storage boundary.
     Introduce an asynchronous completion phase.
  ======================================== */

  replace(

    `  function finishClose() {
    attempt.stage = "FINISHING";
    try {
    if (afterPersistence !== null) afterPersistence();`,

    `  function finishClose() {
    attempt.stage = "FINISHING";
    attempt.completion = finishCloseAsync();
    return attempt.completion;
  }

  async function finishCloseAsync() {
    try {
      const proof = room.lspClosePersistenceProof;

      const current = () =>
        lspCloseAttempts.get(room) === attempt &&
        attempt.stage === "FINISHING" &&
        rooms.get(roomId) === room &&
        room.lspLifecycleClosing === true &&
        room.lspClosePersistenceProof === proof &&
        room.ownerUid === attempt.ownerUid &&
        room.hostProfile?.uid === attempt.ownerUid &&
        room.liveStartTs === attempt.liveStartTs &&
        room.broadcasterId === attempt.broadcasterId &&
        lspCloseAdmissions.get(roomId) === attempt.admission;

      const deny = code => {
        throw Object.assign(new Error(code), { code });
      };

      if (!proof || !current()) {
        deny("LIVE_CLOSE_NOTICE_GENERATION_CHANGED");
      }

      const result = await lspCloseNotice({
        roomId,
        room,
        attempt,
        proof,
        isCurrent: current
      });

      attempt.notificationResult = result;

      if (result?.stage !== "COMMITTED") {
        deny(
          result?.code ||
          "LIVE_CLOSE_NOTIFICATION_UNCONFIRMED"
        );
      }

      /*
       * Recheck generation after the async boundary.
       * Never finish a replaced room.
       */

      if (!current()) {
        deny("LIVE_CLOSE_NOTICE_GENERATION_CHANGED");
      }

    if (afterPersistence !== null) afterPersistence();`

  );

  /* ========================================
     03 - REMOVE LEGACY FIRE-AND-FORGET NOTICE
  ======================================== */

  const noticeStart = "  // 🔔 notify host";

  const noticeEnd =
    "  // 🚨 báo cho toàn bộ viewer + guest";

  assert.equal(
    close.split(noticeStart).length,
    2
  );

  assert.equal(
    close.split(noticeEnd).length,
    2
  );

  const from = close.indexOf(noticeStart);

  const to = close.indexOf(noticeEnd, from);

  assert.ok(to > from);

  const legacyNotice = close.slice(from, to);

  assert.match(

    legacyNotice.trim(),

    /^\/\/ 🔔 notify host\s+if\s*\(room\.hostProfile\?\.uid\)\s*\{\s*pushNotify\(room\.hostProfile\.uid,\s*\{\s*type:\s*"system",\s*text:\s*"Your livestream room has been closed"\s*\}\);\s*\}$/

  );

  close =
    close.slice(0, from) +
    close.slice(to);

  /* ========================================
     04 - ASYNC RECOVERY CONTINUATION
  ======================================== */

  replace(

    '    return { status: finishClose() ? "FINISHED_NEW" : "NEW_SIDE_EFFECT_BLOCKED" };',

    `    return finishClose().then(ok => ({
      status: ok
        ? "FINISHED_NEW"
        : "NEW_SIDE_EFFECT_BLOCKED"
    }));`

  );

  assert.ok(
    !close.includes("pushNotify(")
  );

  assert.equal(
    close.split("await lspCloseNotice(").length,
    2
  );

  vm.compileFunction(close);

  const rebuilt =

    program.slice(0, a) +

    close +

    program.slice(b);

  vm.compileFunction(rebuilt);

  console.log(
    "[ASYNC NOTIFICATION COMPOSITION] SYNTAX PASS"
  );

  console.log(
    "[ASYNC CLOSE OVERLAY SHA256]",
    sha(close)
  );

  console.log(
    "[ASYNC CLOSE PROGRAM SHA256]",
    sha(rebuilt)
  );

  return rebuilt;

}




function prepareSources() {

  phase = "NOTIFICATION_SOURCE_PINS";

  prepareNotificationSources();

  phase = "LOCKED_SOURCE_CAPTURE";

  const filename =
    path.join(ROOT, COMPOSITION);

  const bytes = fs.readFileSync(filename);

  assert.equal(
    sha(bytes),
    PIN.composition,
    "COMPOSITION_SOURCE_CHANGED"
  );

  let source = bytes.toString("utf8");

  const anchor = "  completed = true;";

  assert.equal(
    source.split(anchor).length,
    2,
    "COMPOSITION_CAPTURE_ANCHOR_CHANGED"
  );

  source = source.replace(

    anchor,

    () => `  module.captureRuntime(journal, candidate);

  completed = true;`

  );

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(ROOT);

  m.captureRuntime = (journal, candidate) => {

    assert.equal(captured, null);

    assert.equal(sha(journal), PIN.journal);

    assert.equal(
      sha(candidate.stop),
      PIN.stop
    );

    assert.equal(
      sha(candidate.join),
      PIN.join
    );

    assert.equal(

      sha(JSON.stringify([
        candidate.stop,
        candidate.join
      ])),

      PIN.combined

    );

    captured = Object.freeze({
      journal,
      stop: candidate.stop,
      join: candidate.join
    });

  };

  m._compile(source, filename);

  assert.equal(process.exitCode || 0, 0);

  assert.ok(
    captured,
    "GENERATED_RUNTIME_NOT_CAPTURED"
  );

  const out = { exports: {} };

  vm.compileFunction(
    captured.journal,
    ["module"]
  )(out);

  createStore =
    out.exports.createJournalLiveStateV3;

  assert.equal(typeof createStore, "function");

  console.log("[FULL PROGRAM SOURCE PIN] MATCH");
  console.log("[COMBINED PROGRAM SOURCE PIN] MATCH");
  console.log("[JOURNAL V3 SOURCE PIN] MATCH");

    phase = "LIFECYCLE_RECONCILIATION_SOURCE";

  const recoveryProgram =
    composeRecovery(captured.stop);

  assert.equal(

    sha(JSON.stringify([
      recoveryProgram,
      captured.join
    ])),

    PIN.recoveryCombined,

    "RECOVERY_COMBINED_SOURCE_CHANGED"

  );

  console.log(
    "[RECOVERY FULL PROGRAM PIN] MATCH"
  );

  const asyncProgram =
    composeAsyncNotice(recoveryProgram);

  captured = Object.freeze({

    ...captured,

    stop: asyncProgram

  });

  console.log(

    "[ASYNC NOTIFICATION COMBINED SHA256]",

    sha(JSON.stringify([
      captured.stop,
      captured.join
    ]))

  );


}

/* ==========================================
   PRIVATE SYNTHETIC FILESYSTEM

   Actual disk I/O.
   Explicit fault injection at three boundaries.
========================================== */

function privateDir(dir) {

  assert.equal(
    fs.realpathSync(dir),
    dir
  );

  const info = fs.lstatSync(dir);

  assert.ok(info.isDirectory());

  assert.equal(info.uid, process.getuid());

  assert.equal(info.mode & 0o077, 0);

}

function makeStore(dir, fault, trace) {

  privateDir(dir);

  const file = path.join(dir, "live_state.json");

  const pending =
    path.join(dir, ".live-state-pending.json");

  const fds = new Set();

  let removed = false;
  let injected = false;
  let durable = false;

  function allowed(p) {

    assert.equal(typeof p, "string");

    if (p === dir || p === file || p === pending) {
      return;
    }

    assert.equal(path.dirname(p), dir);

    assert.match(

      path.basename(p),

      /^\.live-state-(?:[a-f0-9-]{36}\.tmp|intent-[a-f0-9-]{36}-(?:OLD|NEW)\.json)$/

    );

  }

  function hit(point) {

    if (fault !== point || injected) return;

    injected = true;

    trace.push("EIO:" + point);

    throw Object.assign(

      new Error("SYNTHETIC_STORAGE_EIO"),

      { code: "EIO" }

    );

  }

  function validFd(fd) {

    assert.ok(
      fds.has(fd),
      "FOREIGN_FILE_DESCRIPTOR"
    );

  }

  const cap = Object.freeze({

    constants: fs.constants,

    realpathSync(p) {

      allowed(p);
      return fs.realpathSync(p);

    },

    lstatSync(p) {

      allowed(p);
      return fs.lstatSync(p);

    },

    openSync(p, flags, mode) {

      allowed(p);

      if (flags === "wx") {

        assert.ok(

          p === pending ||
          /^\.live-state-[a-f0-9-]{36}\.tmp$/
            .test(path.basename(p))

        );

        assert.equal(mode, 0o600);

      } else {

        assert.equal(

          flags,

          fs.constants.O_RDONLY |
          fs.constants.O_NOFOLLOW |
          (
            p === dir
              ? fs.constants.O_DIRECTORY
              : fs.constants.O_NONBLOCK
          )

        );

      }

      const fd = fs.openSync(p, flags, mode);

      fds.add(fd);

      return fd;

    },

    fstatSync(fd) {

      validFd(fd);
      return fs.fstatSync(fd);

    },

    readFileSync(fd) {

      validFd(fd);
      return fs.readFileSync(fd);

    },

    writeFileSync(fd, bytes) {

      validFd(fd);

      trace.push("write");

      fs.writeFileSync(fd, bytes);

    },

    fsyncSync(fd) {

      validFd(fd);

      fs.fsyncSync(fd);

      if (
        removed &&
        fs.fstatSync(fd).isDirectory()
      ) {

        durable = true;

        trace.push("archive-finalized");

      }

    },

    closeSync(fd) {

      validFd(fd);

      fs.closeSync(fd);

      fds.delete(fd);

    },

    renameSync(a, b) {

      allowed(a);
      allowed(b);

      assert.equal(b, file);

      assert.match(
        path.basename(a),
        /^\.live-state-[a-f0-9-]{36}\.tmp$/
      );

      hit("before-state-rename");

      fs.renameSync(a, b);

      trace.push("state-renamed");

    },

    linkSync(a, b) {

      allowed(a);
      allowed(b);

      assert.equal(a, pending);

      assert.match(
        path.basename(b),
        /^\.live-state-intent-[a-f0-9-]{36}-(OLD|NEW)\.json$/
      );

      hit("before-archive-link");

      fs.linkSync(a, b);

      trace.push("archive-linked");

    },

    unlinkSync(p) {

      allowed(p);

      assert.equal(p, pending);

      fs.unlinkSync(p);

      removed = true;

      trace.push("pending-unlinked");

      hit("after-pending-unlink");

    }

  });

  const store = createStore({
    fs: cap,
    path,
    crypto,
    dir
  });

  return {

    store,

    file,

    pending,

    durable: () => durable,

    assertClosed() {

      assert.equal(fds.size, 0);

    }

  };

}

/* ==========================================
   ACTUAL LOOPBACK SOCKET.IO

   Synthetic trusted identity.
   No SQL account queries.
========================================== */

async function connect(io, port) {

  const { io: clientIo } =
    require("socket.io-client");

  let serverSocket;

  const onConnection = socket => {

    serverSocket = socket;

    socket.on("lab:barrier", ack => {
      ack(true);
    });

  };

  io.once("connection", onConnection);

  const client = clientIo(

    `http://127.0.0.1:${port}`,

    {

      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
      timeout: 4000,
      autoConnect: false

    }

  );

  try {

    await new Promise((resolve, reject) => {

      const timer = setTimeout(
        () => reject(new Error("CONNECT_TIMEOUT")),
        5000
      );

      client.once("connect", () => {

        clearTimeout(timer);
        resolve();

      });

      client.once("connect_error", error => {

        clearTimeout(timer);
        reject(error);

      });

      client.connect();

    });

    assert.ok(serverSocket);

    return { client, serverSocket };

  } catch (error) {

    client.disconnect();

    io.off("connection", onConnection);

    throw error;

  }

}

async function barrier(client) {

  assert.equal(

    await client.timeout(4000)
      .emitWithAck("lab:barrier"),

    true

  );

}

/* ==========================================
   SYNTHETIC ROOM CONTROLLER
========================================== */

async function runCase(name, options, test) {

  phase = name;

  assert.ok(!checks.includes(name));

  const dir = path.join(
    temp,
    "case-" + (checks.length + 1)
  );

  fs.mkdirSync(dir, { mode: 0o700 });

  const trace = [];
  const events = [];
  const delayedDeletes = [];

  const roomId = "lab-room";
  const ownerUid = "lab-host";
  const viewerUid = "lab-viewer";
  const start = 1700000000000;

  const old = encode({

    [roomId]: {
      ownerUid,
      liveStartTs: start
    },

    sentinel: {
      preserve: true
    }

  });

  const next = encode({
    sentinel: {
      preserve: true
    }
  });

  const file =
    path.join(dir, "live_state.json");

  fs.writeFileSync(
    file,
    old,
    { mode: 0o600, flag: "wx" }
  );

  const storage = makeStore(
    dir,
    options.fault,
    trace
  );

  const store = storage.store;

  const initialRevision =
    store.loadLiveState().revision;

  assert.equal(initialRevision, sha(old));

  const room = {

    ownerUid,

    hostProfile: {
      uid: ownerUid,
      name: "Lab Host"
    },

    liveStartTs: start,
    lspLifecycleClosing: false,

    broadcasterId: null,

    releaseTimer: null,
    pendingRelease: false,
    streamReady: true,

    viewers: new Set(),
    viewerProfiles: new Map(),

    giftTotal: 100,
    giftByUser: new Map([
      ["lab-donor", 100]
    ])

  };

  const rooms = new Map([[roomId, room]]);

    const attempts = new WeakMap();


  const admissions = new Map([

    [
      roomId,

      Object.freeze({

        room,
        ownerUid,
        liveStartTs: start,
        revision: initialRevision

      })

    ]

  ]);

  const { Server } = require("socket.io");

  const server = http.createServer();

  const io = new Server(server, {

    serveClient: false,

    transports: ["websocket"]

  });

  const clients = [];

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(0, "127.0.0.1", resolve);

    });

    const address = server.address();

    assert.equal(address.address, "127.0.0.1");

    const host = await connect(io, address.port);
    clients.push(host.client);

    const viewer = await connect(io, address.port);
    clients.push(viewer.client);

    const identities = new Map([

      [host.serverSocket, { uid: ownerUid }],

      [viewer.serverSocket, { uid: viewerUid }]

    ]);

    for (const [connection, uid, role] of [

      [host, ownerUid, "broadcaster"],

      [viewer, viewerUid, "viewer"]

    ]) {

      Object.assign(connection.serverSocket.data, {

        uid,

        authenticated: true,

        accountRole: "user",

        role,

        roomId

      });

      connection.serverSocket.role = role;

      await connection.serverSocket.join(roomId);

      for (const event of [

        "room-closed",

        "live-ended-stats",

        "sfu:chat:live-state",

        "room-error"

      ]) {

        connection.client.on(event, payload => {

          events.push({
            uid,
            event,
            payload
          });

        });

      }

    }

    room.broadcasterId = host.serverSocket.id;

    room.viewers.add(viewer.serverSocket.id);

    room.viewerProfiles.set(viewerUid, {
      socketId: viewer.serverSocket.id
    });

    const pk = Object.freeze({ synthetic: true });

    const pkMatches = new Map([[roomId, pk]]);

    function effect(name) {

      trace.push("effect:" + name);

      assert.ok(
        storage.durable(),
        "SIDE_EFFECT_BEFORE_DURABLE_PERSISTENCE"
      );

      assert.deepEqual(
        fs.readFileSync(file),
        next
      );

      if (options.failEffect === name) {

        throw Object.assign(

          new Error("LAB_SIDE_EFFECT_FAILURE"),

          { code: "LAB_SIDE_EFFECT_FAILURE" }

        );

      }

    }



    /* ======================================
       LOCKED NOTIFICATION CONTROLLER

       Actual controller logic.
       Synthetic SQL acknowledgement.

       Journal V3 and Socket.IO remain real.
    ====================================== */

    const notice = {

      calls: 0,

      commits: 0,

      emits: 0,

      release: null,

      intent: null

    };

    function lspCloseNotice({

      roomId: id,

      room: targetRoom,

      attempt,

      proof,

      isCurrent

    }) {

      assert.equal(id, roomId);

      assert.equal(targetRoom, room);

      assert.equal(
        attempts.get(room),
        attempt
      );

      assert.equal(
        room.lspClosePersistenceProof,
        proof
      );

      assert.equal(
        attempt.notificationIntent,
        undefined
      );

      const controller = createNoticeController({

        isCurrent,

        getAccount(uid) {

          assert.equal(uid, ownerUid);

          return {

            authVersion: "lab-auth-v1",

            blocked: false

          };

        },

        async append(args) {

          notice.calls++;

          effect("notification");

          assert.equal(

            args.actorUid,

            ownerUid

          );

          assert.equal(

            args.targetUid,

            ownerUid

          );

          assert.equal(

            args.eventId,

            notice.intent.eventId

          );

          assert.equal(

            args.payload,

            notice.intent.payload

          );

          assert.equal(

            args.assertAuthorized(),

            true

          );

          if (options.holdNotice) {

            await new Promise(resolve => {

              notice.release = resolve;

            });

          }

          if (options.noticeUnknown) {

            trace.push("notice:unknown");

            throw Object.assign(

              new Error(
                "CONTENT_COMMIT_OUTCOME_UNKNOWN"
              ),

              {
                code:
                  "CONTENT_COMMIT_OUTCOME_UNKNOWN"
              }

            );

          }

          if (

            !args.assertAuthorized() &&

            !options.commitDespiteChange

          ) {

            throw Object.assign(

              new Error("LAB_AUTHORITY_CHANGED"),

              { code: "LAB_AUTHORITY_CHANGED" }

            );

          }

          /*
           * Synthetic confirmed COMMIT result.
           * Never count this as an actual SQL COMMIT.
           */

          notice.commits++;

          trace.push("notice:commit-confirmed");

          return {

            ok: true,

            committed: true,

            requestId:
              notice.intent.requestId,

            itemKey: "101",

            replayed: false

          };

        },

        emit(uid, event) {

          assert.equal(uid, ownerUid);

          assert.equal(event, "inbox-new");

          assert.equal(notice.commits, 1);

          effect("inbox-new");

          notice.emits++;

        }

      });

      const intent = controller.prepare({

        roomId: id,

        ownerUid: attempt.ownerUid,

        liveStartTs: attempt.liveStartTs,

        closeTime: attempt.closeTime,

        operationId: proof.operationId,

        oldRevision: proof.oldRevision,

        revision: proof.revision

      });

      notice.intent = intent;

      attempt.notificationIntent = intent;

      return controller.submit(intent);

    }


    function register(connection) {

      const deps = {

        socket: connection.serverSocket,

        io,

        rooms,

        lspCloseStore: store,

        lspCloseAdmissions: admissions,

        lspCloseAttempts: attempts,

        lspCloseNotice,

        lspLife: { state: "ready" },

        LSP_MAINTENANCE: false,

        lspDeletionRunning: false,

        lspDeletionTombstones: new Set(),

        lspSqlAuthMutationPending: new Set(),

        lspSqlAccountReady: () => true,

        lspSocialRuntimeReady: () => true,

        securityAuth: {

          getSocketIdentity(socket) {

            return identities.get(socket) || null;

          }

        },

        pkMatches,

        pkFinish(match, reason) {

          assert.equal(match, pk);

          assert.equal(reason, "host_stopped");

          effect("pk");

        },

        pkClearInvitesFor(id) {

          assert.equal(id, roomId);

          effect("pk-invites");

        },

        clearSfuVoiceRoom(id) {

          assert.equal(id, roomId);

          effect("voice");

        },

        pushNotify() {

          assert.fail(
            "LEGACY_PUSH_NOTIFY_MUST_NOT_EXECUTE"
          );

        },

        emitLobbyUpdate() {

          effect("lobby");

        },

        clearTimeout(timer) {

          effect("clear-timer");

          clearTimeout(timer);

        },

        setTimeout(callback, delay) {

          assert.equal(delay, 1000);

          effect("schedule-delete");

          delayedDeletes.push(callback);

          return { synthetic: true };

        }

      };

      const compile = vm.compileFunction(

        captured.stop,

        Object.keys(deps)

      );

      const closeRoom =
        compile(...Object.values(deps));

      assert.equal(typeof closeRoom, "function");

      assert.equal(

        connection.serverSocket
          .listeners("live-stop").length,

        1

      );

      return closeRoom;

    }

    const closeRoom = register(host);

    register(viewer);

    async function flush() {

      await barrier(host.client);

      await barrier(viewer.client);

    }

    async function stop(connection = host) {

      connection.client.emit(
        "live-stop",
        { roomId }
      );

      await barrier(connection.client);

      await flush();

    }

    function eventCount(event) {

      return events.filter(
        item => item.event === event
      ).length;

    }

    function assertBlocked(code) {

      assert.equal(
        room.lspLifecycleClosing,
        true
      );

      assert.equal(
        room.lspCloseFailure?.code,
        code
      );

      assert.equal(rooms.get(roomId), room);

      assert.equal(delayedDeletes.length, 0);

      assert.equal(
        room.liveStartTs,
        start
      );

      assert.equal(
        room.broadcasterId,
        host.serverSocket.id
      );

      assert.ok(
        host.serverSocket.rooms.has(roomId)
      );

      assert.ok(
        viewer.serverSocket.rooms.has(roomId)
      );

      assert.equal(eventCount("room-closed"), 0);

      assert.equal(
        eventCount("live-ended-stats"),
        0
      );

      assert.ok(

        !trace.some(
          value => value.startsWith("effect:")
        )

      );

    }

    await test({

      dir,

      trace,
      events,

      store,
      storage,

      file,
      old,
      next,

      roomId,
      room,
      rooms,
         admissions,

      attempts,

      notice,

      host,
      viewer,
      io,

      closeRoom,
      stop,
      flush,

      eventCount,

      assertBlocked,

      delayedDeletes

    });

    storage.assertClosed();

    checks.push(name);

    console.log(
    "[5C.3A]",
      name,
      "PASS"
    );

  } finally {

    for (const client of clients) {
      client.disconnect();
    }

    await new Promise(resolve => {
      io.close(resolve);
    });

  }

}

/* ==========================================
   OUTCOME EVIDENCE HELPERS
========================================== */

function verifyUnknown(c, outcome) {

  c.assertBlocked("LIVE_STATE_OUTCOME_UNKNOWN");

  const failure = c.room.lspCloseFailure;

  assert.match(
    failure.operationId,
    /^[a-f0-9-]{36}$/
  );

  assert.equal(failure.oldRevision, sha(c.old));

  assert.equal(failure.nextRevision, sha(c.next));

  assert.equal(c.store.needsReconciliation(), true);

  const bytes = outcome === "OLD"
    ? c.old
    : c.next;

  assert.deepEqual(
    fs.readFileSync(c.file),
    bytes
  );

  return failure;

}

function noReplay(c, from) {

  assert.ok(

    !c.trace.slice(from).some(
      value =>

        value === "write" ||
        value === "state-renamed" ||
        value.startsWith("effect:")

    )

  );

}

/* ==========================================
   ACTUAL RUNTIME SUITE
========================================== */


/* ==========================================
   EXPLICIT TRUSTED RECOVERY TEST HELPERS
========================================== */

function getAttempt(c) {

  const attempt =
    c.attempts.get(c.room);

  assert.ok(attempt);

  return attempt;

}

function recoveryRequest(c, action) {

  const failure =
    c.room.lspCloseFailure;

  assert.ok(failure);

  return {

    action,

    operationId: failure.operationId,

    observedRevision:
      action === "ABORT_OLD"
        ? failure.oldRevision
        : failure.nextRevision

  };

}

function noStorageReplay(c, before) {

  assert.ok(

    !c.trace.slice(before).some(
      value =>
        value === "write" ||
        value === "state-renamed"
    )

  );

}

async function assertFinished(c) {

  await c.flush();

  assert.equal(
    getAttempt(c).stage,
    "DONE"
  );

  assert.equal(
    c.room.lspLifecycleClosing,
    true
  );

  assert.ok(
    c.room.lspClosePersistenceProof
  );

  assert.deepEqual(
    fs.readFileSync(c.file),
    c.next
  );

  assert.equal(
    c.eventCount("room-closed"),
    2
  );

  assert.equal(
    c.eventCount("live-ended-stats"),
    1
  );

  assert.equal(
    c.io.sockets.adapter.rooms.has(c.roomId),
    false
  );

  assert.equal(
    c.delayedDeletes.length,
    1
  );

  assert.equal(
    c.room.viewers.size,
    0
  );

  for (const connection of [c.host, c.viewer]) {

    assert.equal(
      connection.serverSocket.data.roomId,
      undefined
    );

    assert.equal(
      connection.serverSocket.data.role,
      "user"
    );

  }

  for (const effect of [
    "pk",
    "pk-invites",
    "voice",
    "notification"
  ]) {

    assert.equal(

      c.trace.filter(
        value => value === "effect:" + effect
      ).length,

      1

    );

  }

}

/* ==========================================
   5B.3B.2 ACTUAL RECONCILIATION SUITE
========================================== */


/* ==========================================
   5C.3A - ASYNC COMPLETION TEST SUITE
========================================== */

function assertWaitingForNotice(c) {

  const attempt = getAttempt(c);

  assert.equal(attempt.stage, "FINISHING");

  assert.equal(
    c.room.lspLifecycleClosing,
    true
  );

  assert.ok(c.room.lspClosePersistenceProof);

  assert.ok(attempt.notificationIntent);

  assert.equal(c.notice.calls, 1);

  assert.equal(c.notice.commits, 0);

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

  assert.ok(
    c.host.serverSocket.rooms.has(c.roomId)
  );

  assert.ok(
    c.viewer.serverSocket.rooms.has(c.roomId)
  );

  assert.equal(
    c.trace.includes("effect:pk"),
    false
  );

  assert.equal(
    c.trace.includes("effect:voice"),
    false
  );

  assert.deepEqual(

    fs.readFileSync(c.file),

    c.next

  );

  assert.equal(
    typeof c.notice.release,
    "function"
  );

  return attempt;

}

function assertNoticeOrder(c) {

  const finalized =
    c.trace.indexOf("archive-finalized");

  const submitted =
    c.trace.indexOf("effect:notification");

  const committed =
    c.trace.indexOf("notice:commit-confirmed");

  const pk =
    c.trace.indexOf("effect:pk");

  const voice =
    c.trace.indexOf("effect:voice");

  assert.ok(finalized >= 0);

  assert.ok(submitted > finalized);

  assert.ok(committed > submitted);

  assert.ok(voice > committed);

  if (pk >= 0) {

    assert.ok(pk > committed);

  }

}

async function suite() {

  /* ========================================
     01 - WAIT FOR CONFIRMED COMMIT
  ======================================== */

  await runCase(

    "ASYNC_COMMIT_FENCES_ROOM_COMPLETION",

    { holdNotice: true },

    async c => {

      await c.stop();

      const attempt =
        assertWaitingForNotice(c);

      const intent =
        attempt.notificationIntent;

      const before = [...c.trace];

      /*
       * Duplicate Socket.IO request.
       * No new persistence or notification.
       */

      await c.stop();

      assert.deepEqual(c.trace, before);

      assert.equal(c.notice.calls, 1);

      c.notice.release();

      assert.equal(
        await attempt.completion,
        true
      );

      await assertFinished(c);

      assertNoticeOrder(c);

      assert.equal(c.notice.commits, 1);
      assert.equal(c.notice.emits, 1);

      assert.equal(

        attempt.notificationResult.requestId,

        intent.requestId

      );

      c.delayedDeletes[0]();

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

    }

  );

  /* ========================================
     02 - UNKNOWN OUTCOME RETAINS ROOM FENCE
  ======================================== */

  await runCase(

    "UNKNOWN_NOTIFICATION_BLOCKS_CLOSE",

    { noticeUnknown: true },

    async c => {

      await c.stop();

      const attempt = getAttempt(c);

      assert.equal(
        await attempt.completion,
        false
      );

      assert.equal(attempt.stage, "BLOCKED");

      assert.equal(

        attempt.notificationResult.stage,

        "UNCONFIRMED"

      );

      assert.equal(

        c.room.lspCloseFailure.code,

        "CONTENT_COMMIT_OUTCOME_UNKNOWN"

      );

      assert.ok(
        attempt.notificationIntent.requestId
      );

      assert.equal(

        c.room.lspCloseFailure.operationId,

        c.room.lspClosePersistenceProof.operationId

      );

      assert.equal(
        c.room.lspLifecycleClosing,
        true
      );

      assert.equal(c.notice.calls, 1);

      assert.equal(c.notice.emits, 0);

      assert.equal(c.delayedDeletes.length, 0);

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

      const before = [...c.trace];

      await c.stop();

      assert.deepEqual(c.trace, before);

      assert.equal(c.notice.calls, 1);

      assert.equal(
        c.rooms.get(c.roomId),
        c.room
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        c.next
      );

    }

  );

  /* ========================================
     03 - STALE GENERATION AFTER AWAIT
  ======================================== */

  await runCase(

    "STALE_GENERATION_AFTER_COMMIT_DENIED",

    {

      holdNotice: true,

      commitDespiteChange: true

    },

    async c => {

      await c.stop();

      const attempt =
        assertWaitingForNotice(c);

      const replacement = {

        ...c.room,

        liveStartTs:
          c.room.liveStartTs + 1

      };

      c.rooms.set(c.roomId, replacement);

      c.notice.release();

      assert.equal(
        await attempt.completion,
        false
      );

      assert.equal(
        attempt.stage,
        "BLOCKED"
      );

      assert.equal(

        attempt.notificationResult.stage,

        "COMMITTED"

      );

      assert.equal(

        c.room.lspCloseFailure.code,

        "LIVE_CLOSE_NOTICE_GENERATION_CHANGED"

      );

      assert.equal(c.notice.commits, 1);

      assert.equal(c.notice.emits, 0);

      assert.equal(

        c.rooms.get(c.roomId),

        replacement

      );

      assert.equal(c.delayedDeletes.length, 0);

      assert.equal(
        c.eventCount("room-closed"),
        0
      );

      assert.equal(
        c.trace.includes("effect:pk"),
        false
      );

    }

  );

  /* ========================================
     04 - RECONCILED NEW WAITS FOR NOTICE
  ======================================== */

  await runCase(

    "RECONCILED_NEW_ASYNC_COMPLETION",

    {

      fault: "before-archive-link",

      holdNotice: true

    },

    async c => {

      await c.stop();

      const failure =
        verifyUnknown(c, "NEW");

      assert.equal(c.notice.calls, 0);

      const attempt = getAttempt(c);

      const request =
        recoveryRequest(c, "FINISH_NEW");

      const before = c.trace.length;

      const pending = attempt.resolve(request);

      assert.equal(
        typeof pending.then,
        "function"
      );

      await c.flush();

      assertWaitingForNotice(c);

      assert.equal(

        c.notice.intent.operationId,

        failure.operationId

      );

      assert.equal(
        c.store.needsReconciliation(),
        false
      );

      c.notice.release();

      assert.equal(

        (await pending).status,

        "FINISHED_NEW"

      );

      noStorageReplay(c, before);

      await assertFinished(c);

      assertNoticeOrder(c);

      assert.equal(c.notice.calls, 1);

      assert.throws(

        () => attempt.resolve(request),

        { code: "LIVE_CLOSE_NOT_RECONCILABLE" }

      );

    }

  );

  /* ========================================
     05 - OLD ABORT DOES NOT CREATE NOTICE
  ======================================== */

  await runCase(

    "OLD_ABORT_NO_NOTIFICATION",

    { fault: "before-state-rename" },

    async c => {

      await c.stop();

      const failure =
        verifyUnknown(c, "OLD");

      const attempt = getAttempt(c);

      assert.equal(c.notice.calls, 0);

      const result = attempt.resolve(

        recoveryRequest(c, "ABORT_OLD")

      );

      assert.equal(
        result.status,
        "ABORTED_OLD"
      );

      assert.equal(attempt.stage, "ABORTED");

      assert.equal(
        c.room.lspLifecycleClosing,
        false
      );

      assert.equal(c.notice.calls, 0);

      assert.equal(
        c.admissions.has(c.roomId),
        false
      );

      /*
       * Fresh explicit admission.
       * A new close attempt, not an old retry.
       */

      c.admissions.set(

        c.roomId,

        Object.freeze({

          room: c.room,

          ownerUid: c.room.ownerUid,

          liveStartTs: c.room.liveStartTs,

          revision:
            c.store.loadLiveState().revision

        })

      );

      await c.stop();

      assert.equal(

        await getAttempt(c).completion,

        true

      );

      await assertFinished(c);

      assert.equal(c.notice.calls, 1);

      assert.notEqual(

        c.notice.intent.operationId,

        failure.operationId

      );

    }

  );

  /* ========================================
     06 - FAILURE AFTER NOTICE COMMITTED
  ======================================== */

  await runCase(

    "POST_NOTICE_PK_FAILURE_NO_REPLAY",

    { failEffect: "pk" },

    async c => {

      await c.stop();

      const attempt = getAttempt(c);

      assert.equal(
        await attempt.completion,
        false
      );

      assert.equal(attempt.stage, "BLOCKED");

      assert.equal(

        attempt.notificationResult.stage,

        "COMMITTED"

      );

      assert.equal(

        c.room.lspCloseFailure.code,

        "LAB_SIDE_EFFECT_FAILURE"

      );

      assert.equal(c.notice.calls, 1);

      assert.equal(c.notice.commits, 1);

      assert.equal(c.notice.emits, 1);

      assert.ok(attempt.notificationIntent);

      assert.equal(c.delayedDeletes.length, 0);

      assert.equal(
        c.eventCount("room-closed"),
        0
      );

      const before = [...c.trace];

      await c.stop();

      assert.deepEqual(c.trace, before);

      assert.equal(c.notice.calls, 1);

      assert.equal(
        c.room.lspLifecycleClosing,
        true
      );

    }

  );

  /* ========================================
     07 - DIRECT CLOSE ASYNC CONTRACT
  ======================================== */

  await runCase(

    "DIRECT_CLOSE_RETURNS_COMPLETION_PROMISE",

    { holdNotice: true },

    async c => {

      const completion = c.closeRoom(

        c.roomId,

        "admin_closed"

      );

      assert.equal(
        typeof completion.then,
        "function"
      );

      await c.flush();

      const attempt =
        assertWaitingForNotice(c);

      assert.equal(
        completion,
        attempt.completion
      );

      c.notice.release();

      assert.equal(
        await completion,
        true
      );

      await c.flush();

      assert.equal(attempt.stage, "DONE");

      assert.equal(c.notice.calls, 1);

      assert.equal(c.notice.commits, 1);

      assert.equal(
        c.eventCount("room-closed"),
        2
      );

      assert.equal(
        c.trace.includes("effect:pk"),
        false
      );

      assert.equal(
        c.delayedDeletes.length,
        1
      );

      assertNoticeOrder(c);

    }

  );

  /* ========================================
     08 - ARCHIVED NEW ASYNC CONTINUATION
  ======================================== */

  await runCase(

    "ARCHIVED_NEW_NOTICE_STORAGE_FENCE_RETAINED",

    { fault: "after-pending-unlink" },

    async c => {

      await c.stop();

      verifyUnknown(c, "NEW");

      assert.equal(c.notice.calls, 0);

      const attempt = getAttempt(c);

      const before = c.trace.length;

      const result = await attempt.resolve(

        recoveryRequest(c, "FINISH_NEW")

      );

      assert.equal(
        result.status,
        "FINISHED_NEW"
      );

      noStorageReplay(c, before);

      await assertFinished(c);

      assertNoticeOrder(c);

      assert.equal(c.notice.calls, 1);

      assert.equal(

        c.store.needsReconciliation(),

        true

      );

      assert.throws(

        () => c.store.loadLiveState(),

        {
          code:
            "LIVE_STATE_RECONCILIATION_REQUIRED"
        }

      );

    }

  );

}

/* ==========================================
   MAIN CONTROLLER
========================================== */


async function main() {

  gate();

  phase = "PARENT_RUNTIME_PIN";

  assert.equal(

    sha(fs.readFileSync(

      path.join(

        ROOT,

        "lsp-render-live-room-close-persistence-runtime-lab.js"

      )

    )),

    PIN.runtime

  );

  console.log("[PARENT RUNTIME PIN] MATCH");

  prepareSources();

  phase = "PRIVATE_TEMP_STORAGE";

  temp = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-close-notice-async-"

    )

  );

  privateDir(temp);

  await suite();

  assert.equal(checks.length, 8);

  phase = "CLEANUP";

  fs.rmSync(temp, { recursive: true });

  temp = null;

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ASYNC_CLOSE_NOTIFICATION_BOUNDARY",

    passed: checks.length,

    expected: 8,

    newIntegrationChecks: 8,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain: false,

    parentRecoveryProgramSha256:
      PIN.recoveryProgram,

    notificationCandidateSha256:
      PIN.notification,

    generatedAsyncProgramSha256:
      sha(captured.stop),

    generatedAsyncCombinedSha256:
      sha(JSON.stringify([
        captured.stop,
        captured.join
      ])),

    parentRecoveryProgramLocked: true,

    notificationCandidateLocked: true,

    generatedAsyncProgramLocked: false,

    actualStorageRuntimeExecuted: true,

    actualSocketTransport: true,

    actualNotificationControllerExecuted: true,

    syntheticNotificationWriter: true,

    actualNotificationWriterExecuted: false,

    asyncCommitBoundaryVerified: true,

    notificationBeforeRemainingSideEffects: true,

    duplicateCloseFenced: true,

    staleGenerationAfterAwaitDenied: true,

    unknownNotificationBlocksClose: true,

    reconciledNewAsyncContinuation: true,

    oldAbortNoNotification: true,

    committedNotificationNotReplayed: true,

    directCloseAsyncContractVerified: true,

    actualAdminHttpRouteVerified: false,

    actualPkSettlement: false,

    durableReceiptAfterDeletionVerified: false,

    durableIntentRestartVerified: false,

    automaticReplay: false,

    temporaryStorageRemoved: true,

    databaseConnections: 0,

    newBusinessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

}


main().catch(error => {

  console.error(

    "[5C.3A FAIL]",

    phase,

    error.stack || error.message

  );

  if (temp) {

    console.error(

      "[SYNTHETIC EVIDENCE RETAINED]",

      temp

    );

  }

  process.exitCode = 1;

});
