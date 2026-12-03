
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.2

   ACTUAL HOST RECONNECT INTEGRATION

   LOOPBACK SOCKET.IO
   READ-ONLY POSTGRESQL
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const { spawnSync } =
  require("node:child_process");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.2";

const RECOVERY =
  "lsp-render-live-room-host-recovery-lab.js";

const LIFECYCLE =
  "lsp-render-live-room-host-lifecycle-lab.js";

const PIN = Object.freeze({

  [RECOVERY]:
    "14c0daa5162b5c46d55444863f6cebd410135ada8282331aa2467318681c7404",

  [LIFECYCLE]:
    "8a5ca7d08b8c84d91cdbfc2688e41cdc82478a0d3d779ec61e9f25d069b21915",

  inheritedProgram:
    "ec1f90f9bc0397840e8c011f572ffd388ba2e0160eef52da086f619c39226a1e",

  recoveryProgram:
    "dbdc517cdbc0165451512f2d4e7bfc91f6dbe9bd17bc12dacb53a2fa93db294b",

  reconnectProgram:
    "f7b958ccadb6753f2dca73b2da4363bb767da9c342ea90abaead1ec92eed8da3"

});

const ENVIRONMENT = Object.freeze({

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
    "10"

});

const checks = [];

let phase = "START";
let reconnectSource = null;
let finished = false;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[HOST RECONNECT]",
    name,
    "PASS"
  );

}

function pinned(name) {

  const bytes = fs.readFileSync(
    path.join(__dirname, name)
  );

  assert.equal(
    hash(bytes),
    PIN[name],
    "SOURCE_PIN_CHANGED:" + name
  );

  return bytes.toString("utf8");

}

function once(source, before, after) {

  assert.equal(

    source.split(before).length,

    2,

    "OVERLAY_ANCHOR_CHANGED:" +
      hash(before)

  );

  return source.replace(
    before,
    () => after
  );

}

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b).trim();

}

function createModule(name) {

  const filename =
    path.join(__dirname, name);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  return m;

}

/* ==========================================
   STRICT WORKER ENVIRONMENT
========================================== */

function verifyEnvironment(mode) {

  assert.equal(
    process.cwd(),
    "/opt/render/project/src"
  );

  for (const [key, expected] of
    Object.entries(ENVIRONMENT)) {

    assert.equal(
      process.env[key],
      expected,
      "UNSAFE_ENVIRONMENT:" + key
    );

  }

  for (const key of Object.keys(process.env)) {

    if (
      mode === "--baseline" &&
      key === "RESTORE_URL"
    ) continue;

    assert.ok(

      !/(DATABASE_URL|SQL_URL|RESTORE_URL)$/i
        .test(key) &&

      !/PASSWORD|SECRET|TOKEN|API_KEY/i
        .test(key) &&

      !/^PG/i.test(key) &&

      key !== "NODE_OPTIONS" &&

      key !== "LSP_GIFT_PK_LAB_WRITER_ENABLED",

      "UNEXPECTED_ENVIRONMENT_CREDENTIAL"

    );

  }

  if (mode === "--baseline") {

    assert.ok(
      typeof process.env.RESTORE_URL === "string"
    );

    const input = new URL(
      process.env.RESTORE_URL
    );

    assert.equal(

      input.pathname,

      "/lsp_restore_test_v15",

      "RECOVERY_INPUT_DATABASE_CHANGED"

    );

  }

}

/* ==========================================
   DEDICATED OFFLINE CHILD

   Export only the already verified programs.
   Never perform PostgreSQL connection here.
========================================== */

function prepareChild() {

  phase = "OFFLINE_RECOVERY_EXPORT";

  process.argv[2] = "--check";

  let source = pinned(RECOVERY);

  source = once(

    source,

    "  candidateSha = hash(candidate);",

    `  candidateSha = hash(candidate);

  module.inheritedProgram = inheritedProgram;`

  );

  source = once(

    source,

    "  reported = true;",

    `  reported = true;

  console.log(

    "[RECONNECT_EXPORT] " +

    Buffer.from(JSON.stringify({

      inherited: module.inheritedProgram,

      recovery: candidate

    })).toString("base64")

  );`

  );

  new vm.Script(Module.wrap(source));

  const m = createModule(RECOVERY);

  m._compile(source, m.filename);

}

/* ==========================================
   PREPARE PINNED RECONNECT PROGRAM
========================================== */

function prepareReconnectSource() {

  phase = "OFFLINE_SOURCE_PREPARATION";

  const keys = [

    "PATH",
    "HOME",

    ...Object.keys(ENVIRONMENT),

    "LAB_ADMIN_TOPUP_REPO_SHA",
    "LAB_AGENT_HTTP_SHA",
    "LAB_AGENT_REALTIME_SHA"

  ];

  const env = {};

  for (const key of keys) {

    if (process.env[key] !== undefined) {

      env[key] = process.env[key];

    }

  }

  const result = spawnSync(

    process.execPath,

    [__filename, "--prepare"],

    {

      cwd: __dirname,

      env,

      encoding: "utf8",

      timeout: 180000,

      maxBuffer: 32 * 1024 * 1024

    }

  );

  assert.ok(
    !result.error,
    "OFFLINE_CHILD_ERROR"
  );

  assert.equal(
    result.status,
    0,
    "OFFLINE_CHILD_FAILED"
  );

  assert.match(

    result.stdout,

    /"status": "PASS_HOST_RECOVERY_SOURCE_PREFLIGHT"/

  );

  assert.match(

    result.stdout,

    /"generatedSourceLocked": true/

  );

  assert.match(

    result.stdout,

    /"databaseConnected": false/

  );

  const exports = result.stdout

    .split(/\r?\n/)

    .filter(line =>
      line.startsWith("[RECONNECT_EXPORT] ")
    );

  assert.equal(exports.length, 1);

  const bundle = JSON.parse(

    Buffer.from(

      exports[0].slice(
        "[RECONNECT_EXPORT] ".length
      ),

      "base64"

    ).toString("utf8")

  );

  assert.equal(
    hash(bundle.inherited),
    PIN.inheritedProgram
  );

  assert.equal(
    hash(bundle.recovery),
    PIN.recoveryProgram
  );

  const authority = section(

    bundle.recovery,

    "function lspLifecycleHostIdentity(",

    "function roomGiftTop("

  );

  const reconnect = section(

    bundle.recovery,

    'socket.on("host-reconnect", (data = {}, ack) => {',

    'socket.on("live-stop", (data = {}) => {'

  );

  /*
   * Only reconnect and its identity helper.
   * Do not register disconnect or live-stop.
   */

  reconnectSource = once(

    bundle.inherited,

    "return lspReadLiveJoinAccount;",

    [

      authority,

      reconnect,

      "return lspReadLiveJoinAccount;"

    ].join("\n")

  );

  vm.compileFunction(reconnectSource);

  const actual = hash(reconnectSource);

  console.log(

    "[HOST RECONNECT GENERATED SHA256]",

    actual

  );

  assert.equal(

    actual,

    PIN.reconnectProgram,

    "RECONNECT_GENERATED_PIN_CHANGED"

  );

  console.log(
    "[HOST RECONNECT GENERATED PIN] VERIFIED"
  );

  console.log(
    "[INHERITED RECOVERY PREFLIGHT] VERIFIED"
  );

}

/* ==========================================
   ACTUAL SOCKET RECONNECT TESTS
========================================== */

async function runReconnect({

  host,
  other,
  hostUid,
  room,
  roomId,
  rooms,
  io,
  openClient,
  waitEvent,
  metrics

}) {

  const initialMetrics = metrics();

  const originalStart = room.liveStartTs;

  const originalProfile = room.hostProfile;

  const resume =
    await openClient(hostUid);

  const reconnect = (client, data = {}) =>

    client.timeout(5000).emitWithAck(

      "host-reconnect",

      { roomId, ...data }

    );

  function unchanged() {

    assert.equal(
      rooms.get(roomId),
      room
    );

    assert.equal(
      room.liveStartTs,
      originalStart
    );

    assert.equal(
      room.hostProfile,
      originalProfile
    );

  }

  /* ========================================
     CHECK 01 — MISSING / ENDED ROOM
  ======================================== */

  phase = "RECONNECT_MISSING_ROOM";

  {

    const size = rooms.size;

    let missing = "000000";

    while (rooms.has(missing)) {

      missing += "0";

    }

    const result = await reconnect(

      resume.client,

      { roomId: missing }

    );

    assert.equal(result.ok, false);

    assert.equal(
      result.code,
      "ROOM_ENDED"
    );

    assert.equal(rooms.size, size);

    assert.equal(
      rooms.has(missing),
      false
    );

    try {

      room.liveStartTs = null;

      const ended = await reconnect(
        resume.client
      );

      assert.equal(ended.ok, false);

      assert.equal(
        ended.code,
        "ROOM_ENDED"
      );

    } finally {

      room.liveStartTs = originalStart;

    }

    unchanged();

  }

  pass("MISSING_AND_ENDED_ROOM_DENIED");

  /* ========================================
     CHECK 02 — FOREIGN HOST IDENTITY
  ======================================== */

  phase = "FOREIGN_RECONNECT";

  {

    const result = await reconnect(

      other.client,

      { uid: hostUid }

    );

    assert.equal(result.ok, false);

    assert.equal(
      result.code,
      "UNAUTHORIZED"
    );

    assert.equal(

      room.broadcasterId,

      host.serverSocket.id

    );

    assert.equal(

      other.serverSocket.rooms.has(roomId),

      false

    );

    unchanged();

  }

  pass("FOREIGN_HOST_RECONNECT_DENIED");

  /* ========================================
     CHECK 03 — ACTIVE HOST PROTECTION
  ======================================== */

  phase = "ACTIVE_HOST_PROTECTION";

  {

    const result = await reconnect(
      resume.client
    );

    assert.equal(result.ok, false);

    assert.equal(
      result.code,
      "HOST_ACTIVE"
    );

    assert.equal(

      room.broadcasterId,

      host.serverSocket.id

    );

    assert.equal(

      resume.serverSocket.rooms.has(roomId),

      false

    );

    unchanged();

  }

  pass("ACTIVE_HOST_REPLACEMENT_DENIED");

  /* ========================================
     CHECK 04 — REVOKED IDENTITY

     Inherited Check 08 has already removed
     this original host's identity binding.
  ======================================== */

  phase = "REVOKED_RECONNECT";

  {

    const result = await reconnect(
      host.client
    );

    assert.equal(result.ok, false);

    assert.equal(
      result.code,
      "UNAUTHORIZED"
    );

    assert.equal(

      room.broadcasterId,

      host.serverSocket.id

    );

    unchanged();

  }

  pass("REVOKED_HOST_RECONNECT_DENIED");

  /* ========================================
     CHECK 05 — ROOM CLOSING FENCE
  ======================================== */

  phase = "CLOSING_ROOM";

  {

    room.lspLifecycleClosing = true;

    try {

      const result = await reconnect(
        resume.client
      );

      assert.equal(result.ok, false);

      assert.equal(
        result.code,
        "ROOM_ENDED"
      );

    } finally {

      delete room.lspLifecycleClosing;

    }

    unchanged();

  }

  pass("CLOSING_ROOM_RECONNECT_DENIED");

  /* ========================================
     CHECK 06 — ROOM MEMBERSHIP CONFLICT
  ======================================== */

  phase = "MEMBERSHIP_CONFLICT";

  {

    let conflictingRoomId = "111111";

    while (
      conflictingRoomId === roomId ||
      rooms.has(conflictingRoomId)
    ) {

      conflictingRoomId += "1";

    }

    const data = resume.serverSocket.data;

    const hadRoomId =
      Object.hasOwn(data, "roomId");

    const previousRoomId = data.roomId;

    try {

      data.roomId = conflictingRoomId;

      const crossRoom = await reconnect(
        resume.client
      );

      assert.equal(crossRoom.ok, false);

      assert.equal(
        crossRoom.code,
        "UNAUTHORIZED"
      );

    } finally {

      if (hadRoomId) {

        data.roomId = previousRoomId;

      } else {

        delete data.roomId;

      }

    }

    assert.equal(

      room.viewers.has(resume.serverSocket.id),

      false

    );

    room.viewers.add(resume.serverSocket.id);

    try {

      const viewer = await reconnect(
        resume.client
      );

      assert.equal(viewer.ok, false);

      assert.equal(
        viewer.code,
        "UNAUTHORIZED"
      );

    } finally {

      room.viewers.delete(resume.serverSocket.id);

    }

    assert.equal(

      resume.serverSocket.rooms.has(roomId),

      false

    );

    unchanged();

  }

  pass("ROOM_MEMBERSHIP_CONFLICT_DENIED");

  /* ========================================
     CHECK 07 — ACTUAL HOST RECONNECT

     Actual transport disconnect.

     Pending release is explicitly seeded.
     The disconnect handler itself is NOT
     being verified by this checkpoint.
  ======================================== */

  phase = "ACTUAL_HOST_RECONNECT";

  {

    const oldSocketId =
      host.serverSocket.id;

    await waitEvent(

      host.serverSocket,

      ["disconnect"],

      () => host.client.disconnect()

    );

    assert.equal(

      io.sockets.sockets.has(oldSocketId),

      false

    );

    assert.equal(

      resume.serverSocket.connected,

      true

    );

    assert.equal(
      room.broadcasterId,
      oldSocketId
    );

    /*
     * Controlled RAM fixture.
     * No actual disconnect cleanup claim.
     */

    room.broadcasterId = null;

    room.pendingRelease = true;

    room.streamReady = true;

    assert.ok(!room.releaseTimer);

    const timer = setTimeout(() => {}, 60000);

    room.releaseTimer = timer;

    try {

      const resumedEvent = waitEvent(

        resume.client,

        ["host-resume"],

        () => {}

      );

      const [event, result] = await Promise.all([

        resumedEvent,

        reconnect(resume.client)

      ]);

      assert.equal(result.ok, true);

      assert.equal(result.roomId, roomId);

      assert.equal(

        result.liveStartTs,

        originalStart

      );

      assert.equal(

        event.data.liveStartTs,

        originalStart

      );

      assert.ok(
        Array.isArray(event.data.viewers)
      );

      assert.equal(

        room.broadcasterId,

        resume.serverSocket.id

      );

      assert.equal(
        room.pendingRelease,
        false
      );

      assert.equal(
        room.releaseTimer,
        null
      );

      assert.equal(
        room.streamReady,
        false
      );

      assert.equal(

        resume.serverSocket.data.roomId,

        roomId

      );

      assert.equal(

        resume.serverSocket.data.role,

        "broadcaster"

      );

      assert.equal(

        resume.serverSocket.rooms.has(roomId),

        true

      );

      unchanged();

    } finally {

      clearTimeout(timer);

      if (room.releaseTimer === timer) {

        room.releaseTimer = null;

      }

    }

  }

  pass("ACTUAL_HOST_RECONNECT");

  /* ========================================
     CHECK 08 — SAME-SOCKET RECONNECT
  ======================================== */

  phase = "SAME_SOCKET_RECONNECT";

  {

    room.streamReady = true;

    const result = await reconnect(
      resume.client
    );

    assert.equal(result.ok, true);

    assert.equal(
      result.liveStartTs,
      originalStart
    );

    assert.equal(
      room.streamReady,
      true
    );

    assert.equal(
      room.pendingRelease,
      false
    );

    assert.equal(
      room.broadcasterId,
      resume.serverSocket.id
    );

    unchanged();

  }

  pass("SAME_SOCKET_RECONNECT_IDEMPOTENCY");

  /* ========================================
     CHECK 09 — ZERO JSON / SQL READ DELTA
  ======================================== */

  phase = "RECONNECT_DEPENDENCY_BOUNDARY";

  {

    const after = metrics();

    assert.equal(after.jsonReads, 0);

    assert.equal(
      after.unexpectedDependencies,
      0
    );

    assert.equal(

      after.directoryReads,

      initialMetrics.directoryReads

    );

    assert.equal(

      after.walletReads,

      initialMetrics.walletReads

    );

    assert.equal(

      after.lobbyUpdates,

      initialMetrics.lobbyUpdates + 2

    );

    assert.equal(rooms.size, 1);

    unchanged();

  }

  pass("RECONNECT_ZERO_JSON_AND_READER_DELTA");

}

/* ==========================================
   PINNED INHERITED CONTROLLER OVERLAY
========================================== */

function prepareController() {

  phase = "RECONNECT_CONTROLLER_OVERLAY";

  let source = pinned(LIFECYCLE);

  source = once(

    source,

    `      program,

      Object.keys(deps)`,

    `      module.getReconnectProgram(program),

      Object.keys(deps)`

  );

  source = once(

    source,

    '    pass("HOST_LIFECYCLE_ZERO_JSON_ACCESS");',

    `    pass("HOST_LIFECYCLE_ZERO_JSON_ACCESS");

    await module.runReconnect({

      host,
      other,
      hostUid,
      room,
      roomId,
      rooms,
      io,
      openClient,
      waitEvent,

      metrics: () => ({

        jsonReads,

        directoryReads,

        walletReads,

        lobbyUpdates,

        unexpectedDependencies:
          unexpected.length

      })

    });`

  );

  source = once(

    source,

    "  m.finishLifecycle = finishLifecycle;",

    `  m.finishLifecycle = () => {

    finishLifecycle();

    module.finishReconnect();

  };`

  );

  new vm.Script(Module.wrap(source));

  return source;

}

/* ==========================================
   FINAL VERIFIED REPORT
========================================== */

function finishReconnect() {

  phase = "FINAL_RECONCILIATION";

  assert.equal(checks.length, 9);

  assert.equal(
    process.exitCode || 0,
    0
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_HOST_RECONNECT",

    passed: checks.length,

    expected: 9,

    inheritedRegressionCountedAgain:
      false,

    actualSocketTransport:
      true,

    actualSqlProviders:
      true,

    syntheticIdentityBinding:
      true,

    actualTransportDisconnect:
      true,

    hostReconnectVerified:
      true,

    sameSocketReconnectVerified:
      true,

    originalLiveStartPreserved:
      true,

    pendingReleaseFixture:
      true,

    releaseTimerReferenceCleared:
      true,

    releaseTimerCallbackVerified:
      false,

    disconnectCleanupVerified:
      false,

    liveStopVerified:
      false,

    persistenceVerified:
      false,

    notificationIntegrationVerified:
      false,

    pkIntegrationVerified:
      false,

    reconnectDirectoryReadDelta:
      0,

    reconnectWalletReadDelta:
      0,

    jsonReads:
      0,

    unexpectedDependencies:
      0,

    generatedSourceSha256:
      PIN.reconnectProgram,

    manifestUnchanged:
      true,

    evidenceUnchanged:
      true,

    providerTransactionRolledBack:
      true,

    fullApplicationBoot:
      false,

    actualWriterEnabled:
      false,

    newBusinessCommits:
      0,

    productionCutover:
      false

  }, null, 2));

  finished = true;

}

/* ==========================================
   ENTRYPOINT
========================================== */

function main() {

  assert.equal(process.argv.length, 3);

  const mode = process.argv[2];

  assert.ok(

    ["--prepare", "--check", "--baseline"]
      .includes(mode)

  );

  verifyEnvironment(mode);

  if (mode === "--prepare") {

    prepareChild();

    return;

  }

  prepareReconnectSource();

  const source = prepareController();

  if (mode === "--check") {

    console.log(JSON.stringify({

      version: VERSION,

      status: "PASS_HOST_RECONNECT_PREFLIGHT",

      passed: 1,

      expected: 1,

      generatedSourceSha256:
        PIN.reconnectProgram,

      generatedSourceLocked:
        true,

      inheritedRegressionCountedAgain:
        false,

      databaseConnected:
        false,

      actualSocketTransport:
        false,

      actualWriterEnabled:
        false,

      newBusinessCommits:
        0,

      productionCutover:
        false

    }, null, 2));

    finished = true;

    return;

  }

  phase = "ACTUAL_INHERITED_BASELINE";

  const m = createModule(LIFECYCLE);

  m.getReconnectProgram =
    inherited => {

      assert.equal(

        hash(inherited),

        PIN.inheritedProgram

      );

      assert.equal(

        hash(reconnectSource),

        PIN.reconnectProgram

      );

      return reconnectSource;

    };

  m.runReconnect = async args => {

    try {

      return await runReconnect(args);

    } catch (error) {

      console.error(JSON.stringify({

        status: "HOST_RECONNECT_TEST_STOPPED",

        phase,

        completedChecks: checks,

        code:

          /^[A-Z][A-Z0-9_]{0,100}$/
            .test(error?.code || "")

            ? error.code

            : "RECONNECT_CHECK_FAILED",

        automaticRetryAllowed: false

      }, null, 2));

      throw error;

    }

  };

  m.finishReconnect = finishReconnect;

  m._compile(source, m.filename);

}

if (process.argv[2] !== "--prepare") {

  process.once("beforeExit", () => {

    if (!finished) {

      console.error(JSON.stringify({

        version: VERSION,

        status:
          "HOST_RECONNECT_INCOMPLETE",

        phase,

        completedChecks: checks,

        automaticRetryAllowed: false,

        evidenceMustBePreserved: true,

        productionCutover: false

      }, null, 2));

      process.exitCode = 1;

    }

  });

}

try {

  main();

} catch {

  console.error(JSON.stringify({

    version: VERSION,

    status: "HOST_RECONNECT_LAB_STOPPED",

    phase,

    completedChecks: checks,

    automaticRetryAllowed: false,

    evidenceMustBePreserved: true,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

}
