
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.3

   ACTUAL DISCONNECT CLEANUP
   RELEASE TIMER GENERATION SAFETY

   ACTUAL SOCKET.IO TRANSPORT
   READ-ONLY POSTGRESQL

   CONTROLLED TIMER CALLBACK EXECUTION
   CLOSE ROOM BOUNDARY FIXTURE

   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.3";

const RECONNECT =
  "lsp-render-live-room-host-reconnect-lab.js";

const PIN = Object.freeze({

  [RECONNECT]:
    "9066a1a9a2db8951e532275014ed4a07f91c27f7f3438d4406621ea8b7f564e0",

  recoveryProgram:
    "dbdc517cdbc0165451512f2d4e7bfc91f6dbe9bd17bc12dacb53a2fa93db294b",

  disconnectProgram:
    "469f58e036c01096d12f24e698ff93bd3ec6fbd676a6e595727fe56ce5f24b8a"

});

const RELEASE_DELAY = 180000;

const checks = [];

let phase = "START";
let disconnectSource = null;
let completed = false;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[DISCONNECT LIFECYCLE]",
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

/* ==========================================
   EXTRACT LOCKED DISCONNECT SECTION

   Recovery program has already passed
   the inherited offline child process.
========================================== */

function prepareDisconnect(recovery) {

  phase = "DISCONNECT_SOURCE_PREPARATION";

  assert.equal(
    hash(recovery),
    PIN.recoveryProgram
  );

  const marker =
    "VERIFIED VIEWER CLEANUP V1.6";

  assert.equal(
    recovery.split(marker).length,
    2
  );

  const middle = recovery.indexOf(marker);

  const start = recovery.lastIndexOf(

    'socket.on("disconnect", () => {',

    middle

  );

  const end = recovery.indexOf(
    "\n});",
    middle
  );

  assert.ok(
    start >= 0 && end > middle
  );

  disconnectSource =
    recovery.slice(start, end + 4);

  assert.ok(

    disconnectSource.includes(
      "VERIFIED HOST CLEANUP V1.6"
    )

  );

  const actual =
    hash(disconnectSource);

  console.log(

    "[DISCONNECT GENERATED SHA256]",

    actual

  );

  assert.equal(

    actual,

    PIN.disconnectProgram,

    "DISCONNECT_GENERATED_PIN_CHANGED"

  );

  vm.compileFunction(disconnectSource);

  console.log(
    "[DISCONNECT GENERATED PIN] VERIFIED"
  );

}

/* ==========================================
   ACTUAL DISCONNECT RUNTIME
========================================== */

async function runDisconnect({

  resume,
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

  phase = "DISCONNECT_RUNTIME";

  assert.equal(

    hash(disconnectSource),

    PIN.disconnectProgram

  );

  const before = metrics();

  const originalStart =
    room.liveStartTs;

  const originalProfile =
    room.hostProfile;

  const timers = new Map();

  const registered = [];

  const closeRequests = [];

  let naturalTimerFires = 0;
  let viewerCountCalls = 0;
  let viewerListCalls = 0;
  let scheduledLobbyCalls = 0;
  let disconnectLobbyCalls = 0;

  /*
   * Native Node timer handles.
   *
   * Preserve compatibility with the actual
   * host-reconnect clearTimeout() call.
   *
   * Capture callbacks separately to test
   * stale generations deterministically.
   */

  function scheduleRelease(callback, delay) {

    assert.equal(
      delay,
      RELEASE_DELAY
    );

    const timer = setTimeout(() => {

      naturalTimerFires++;

      callback();

    }, delay);

    timer.unref();

    timers.set(timer, {

      callback,

      delay

    });

    return timer;

  }

  function fireRelease(timer) {

    const record = timers.get(timer);

    assert.ok(
      record,
      "UNKNOWN_RELEASE_TIMER"
    );

    /*
     * Deterministic callback execution.
     * Not a claim of real 180-second expiry.
     */

    clearTimeout(timer);

    record.callback();

  }

  /*
   * Only the disconnect handler is added.
   *
   * Actual room closing, notifications,
   * PK and persistence remain out of scope.
   */

  function registerDisconnect(socket) {

    assert.ok(socket.connected);

    const previous = new Set(
      socket.listeners("disconnect")
    );

    const deps = {

      socket,

      rooms,

      io,

      ROOM_RELEASE_DELAY:
        RELEASE_DELAY,

      safeMap(m) {

        return m instanceof Map
          ? m
          : new Map();

      },

      emitViewerCount(id) {

        assert.equal(id, roomId);

        viewerCountCalls++;

      },

      emitFullViewerList(target) {

        assert.equal(target, room);

        viewerListCalls++;

      },

      scheduleLobbyUpdate() {

        scheduledLobbyCalls++;

      },

      emitLobbyUpdate() {

        disconnectLobbyCalls++;

      },

      setTimeout:
        scheduleRelease,

      clearTimeout,

      closeRoom(id, reason) {

        assert.equal(id, roomId);

        assert.equal(
          reason,
          "host_timeout"
        );

        closeRequests.push({

          roomId: id,

          reason,

          target: rooms.get(id)

        });

      }

    };

    const register = vm.compileFunction(

      disconnectSource,

      Object.keys(deps)

    );

    register(...Object.values(deps));

    const added = socket

      .listeners("disconnect")

      .filter(fn =>
        !previous.has(fn)
      );

    assert.equal(
      added.length,
      1
    );

    registered.push({

      socket,

      handler: added[0]

    });

  }

  async function disconnectClient(connection) {

    const id =
      connection.serverSocket.id;

    await waitEvent(

      connection.serverSocket,

      ["disconnect"],

      () => connection.client.disconnect()

    );

    assert.equal(

      io.sockets.sockets.has(id),

      false

    );

  }

  function unchangedRoom() {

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

  function assertPending(timer) {

    unchangedRoom();

    assert.equal(
      room.broadcasterId,
      null
    );

    assert.equal(
      room.pendingRelease,
      true
    );

    assert.equal(
      room.streamReady,
      false
    );

    assert.equal(
      room.releaseTimer,
      timer
    );

    assert.ok(
      timers.has(timer)
    );

    assert.equal(

      timers.get(timer).delay,

      RELEASE_DELAY

    );

  }

  try {

    assert.equal(

      room.broadcasterId,

      resume.serverSocket.id

    );

    assert.equal(
      room.releaseTimer,
      null
    );

    /* ======================================
       CONTROLLED VIEWER MEMBERSHIP FIXTURE

       Real socket, existing room.
       Not actual viewer authorization test.
    ====================================== */

    phase = "VIEWER_MEMBERSHIP_FIXTURE";

    const viewerUid =
      other.serverSocket.data.uid;

    const viewerId =
      other.serverSocket.id;

    assert.notEqual(
      viewerUid,
      hostUid
    );

    await other.serverSocket.join(roomId);

    other.serverSocket.data.roomId =
      roomId;

    other.serverSocket.data.role =
      "viewer";

    room.viewers.add(viewerId);

    room.viewerProfiles.set(

      viewerUid,

      {

        uid: viewerUid,

        socketId: viewerId,

        name: "Lab Viewer"

      }

    );

    registerDisconnect(
      other.serverSocket
    );

    registerDisconnect(
      resume.serverSocket
    );

    /* ======================================
       CHECK 01

       ACTUAL HOST DISCONNECT
       TEMPORARY OFFLINE EVENT
    ====================================== */

    phase = "ACTUAL_HOST_DISCONNECT";

    room.streamReady = true;

    const offlineEvent = waitEvent(

      other.client,

      ["host-temp-offline"],

      () => {}

    );

    await Promise.all([

      offlineEvent,

      disconnectClient(resume)

    ]);

    const timerA =
      room.releaseTimer;

    assertPending(timerA);

    assert.equal(
      closeRequests.length,
      0
    );

    assert.equal(
      disconnectLobbyCalls,
      1
    );

    assert.equal(
      room.viewers.has(viewerId),
      true
    );

    pass("ACTUAL_HOST_DISCONNECT_PENDING_RELEASE");

    /* ======================================
       CHECK 02

       RECONNECT FROM REAL DISCONNECT STATE
    ====================================== */

    phase = "RECONNECT_AFTER_DISCONNECT";

    const nextHost =
      await openClient(hostUid);

    registerDisconnect(
      nextHost.serverSocket
    );

    const onlineEvent = waitEvent(

      other.client,

      ["host-back-online"],

      () => {}

    );

    const [result] = await Promise.all([

      nextHost.client

        .timeout(5000)

        .emitWithAck(
          "host-reconnect",
          { roomId }
        ),

      onlineEvent

    ]);

    assert.equal(result.ok, true);

    assert.equal(

      result.liveStartTs,

      originalStart

    );

    assert.equal(

      room.broadcasterId,

      nextHost.serverSocket.id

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

      nextHost.serverSocket.rooms.has(
        roomId
      ),

      true

    );

    fireRelease(timerA);

    assert.equal(
      closeRequests.length,
      0
    );

    assert.equal(

      room.broadcasterId,

      nextHost.serverSocket.id

    );

    unchangedRoom();

    pass("ACTUAL_RECONNECT_CANCELS_PENDING_RELEASE");

    /* ======================================
       CHECK 03

       ACTUAL VIEWER DISCONNECT CLEANUP
    ====================================== */

    phase = "ACTUAL_VIEWER_DISCONNECT";

    await disconnectClient(other);

    assert.equal(

      room.viewers.has(viewerId),

      false

    );

    assert.equal(

      room.viewerProfiles.has(viewerUid),

      false

    );

    assert.equal(
      viewerCountCalls,
      1
    );

    assert.equal(
      viewerListCalls,
      1
    );

    assert.equal(
      scheduledLobbyCalls,
      1
    );

    assert.equal(

      room.broadcasterId,

      nextHost.serverSocket.id

    );

    assert.equal(
      room.releaseTimer,
      null
    );

    assert.equal(
      room.pendingRelease,
      false
    );

    unchangedRoom();

    pass("ACTUAL_VIEWER_DISCONNECT_CLEANUP");

    /* ======================================
       CHECK 04

       MISSING ROOM MUST NOT BE CREATED
    ====================================== */

    phase = "MISSING_ROOM_DISCONNECT";

    {

      const size =
        rooms.size;

      const timerCount =
        timers.size;

      let missing = "000000";

      while (rooms.has(missing)) {

        missing += "0";

      }

      const unrelated =
        await openClient(viewerUid);

      unrelated.serverSocket.data.roomId =
        missing;

      registerDisconnect(
        unrelated.serverSocket
      );

      await disconnectClient(unrelated);

      assert.equal(
        rooms.size,
        size
      );

      assert.equal(
        rooms.has(missing),
        false
      );

      assert.equal(
        timers.size,
        timerCount
      );

      unchangedRoom();

    }

    pass("MISSING_ROOM_DISCONNECT_NO_CREATION");

    /* ======================================
       CHECK 05

       STALE TIMER GENERATION PROTECTION

       Disconnect host again and create
       a new release timer.
    ====================================== */

    phase = "STALE_RELEASE_GENERATION";

    await disconnectClient(nextHost);

    const timerB =
      room.releaseTimer;

    assert.notEqual(
      timerB,
      timerA
    );

    assertPending(timerB);

    fireRelease(timerA);

    assertPending(timerB);

    assert.equal(
      closeRequests.length,
      0
    );

    pass("STALE_RELEASE_TIMER_GENERATION_DENIED");

    /* ======================================
       CHECK 06

       REPLACED ROOM OBJECT PROTECTION
    ====================================== */

    phase = "ROOM_REPLACEMENT_FENCE";

    {

      const replacement = {

        ...room,

        releaseTimer: null,

        pendingRelease: false,

        broadcasterId: "replacement-fixture"

      };

      rooms.set(
        roomId,
        replacement
      );

      try {

        fireRelease(timerB);

        assert.equal(

          rooms.get(roomId),

          replacement

        );

        assert.equal(

          replacement.broadcasterId,

          "replacement-fixture"

        );

        assert.equal(

          replacement.releaseTimer,

          null

        );

        assert.equal(

          closeRequests.length,

          0

        );

        assert.equal(

          room.releaseTimer,

          timerB

        );

      } finally {

        rooms.set(
          roomId,
          room
        );

      }

    }

    assertPending(timerB);

    pass("REPLACED_ROOM_RELEASE_TIMER_DENIED");

    /* ======================================
       CHECK 07

       CLOSING ROOM FENCE
    ====================================== */

    phase = "CLOSING_ROOM_TIMER_FENCE";

    {

      const hadClosing =
        Object.hasOwn(
          room,
          "lspLifecycleClosing"
        );

      const previousClosing =
        room.lspLifecycleClosing;

      room.lspLifecycleClosing = true;

      try {

        fireRelease(timerB);

        assert.equal(

          closeRequests.length,

          0

        );

        assert.equal(

          room.releaseTimer,

          timerB

        );

      } finally {

        if (hadClosing) {

          room.lspLifecycleClosing =
            previousClosing;

        } else {

          delete room.lspLifecycleClosing;

        }

      }

    }

    assertPending(timerB);

    pass("CLOSING_ROOM_RELEASE_TIMER_DENIED");

    /* ======================================
       CHECK 08

       VALID RELEASE CALLBACK

       Dispatch closeRoom exactly once.
       Do not execute actual closeRoom.
    ====================================== */

    phase = "VALID_TIMEOUT_DISPATCH";

    fireRelease(timerB);

    assert.equal(
      closeRequests.length,
      1
    );

    assert.deepEqual(

      closeRequests[0],

      {

        roomId,

        reason: "host_timeout",

        target: room

      }

    );

    assert.equal(
      room.releaseTimer,
      null
    );

    fireRelease(timerB);

    assert.equal(
      closeRequests.length,
      1
    );

    unchangedRoom();

    pass("VALID_HOST_TIMEOUT_DISPATCH_ONCE");

    /* ======================================
       CHECK 09

       DEPENDENCY AND READER RECONCILIATION
    ====================================== */

    phase = "DISCONNECT_ZERO_DELTA";

    {

      const after =
        metrics();

      assert.equal(
        after.jsonReads,
        0
      );

      assert.equal(
        after.unexpectedDependencies,
        0
      );

      assert.equal(

        after.directoryReads,

        before.directoryReads

      );

      assert.equal(

        after.walletReads,

        before.walletReads

      );

      assert.equal(
        timers.size,
        2
      );

      assert.equal(
        naturalTimerFires,
        0
      );

      assert.equal(
        disconnectLobbyCalls,
        2
      );

      assert.equal(
        rooms.size,
        1
      );

      assert.equal(
        closeRequests.length,
        1
      );

      unchangedRoom();

    }

    pass("DISCONNECT_ZERO_JSON_AND_READER_DELTA");

  } finally {

    for (const entry of registered) {

      entry.socket.off(

        "disconnect",

        entry.handler

      );

    }

    for (const timer of timers.keys()) {

      clearTimeout(timer);

    }

    if (
      timers.has(room.releaseTimer)
    ) {

      room.releaseTimer = null;

    }

  }

}

/* ==========================================
   FINAL REPORT

   Executed only after the inherited
   PostgreSQL reconciliation has passed.
========================================== */

function finishDisconnect() {

  phase = "FINAL_DISCONNECT_RECONCILIATION";

  assert.equal(
    checks.length,
    9
  );

  assert.equal(
    process.exitCode || 0,
    0
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_DISCONNECT_LIFECYCLE",

    passed: checks.length,

    expected: 9,

    inheritedRegressionCountedAgain:
      false,

    generatedSourceSha256:
      PIN.disconnectProgram,

    actualSocketTransport:
      true,

    actualSqlProviders:
      true,

    syntheticIdentityBinding:
      true,

    actualHostDisconnect:
      true,

    actualViewerDisconnect:
      true,

    viewerMembershipFixture:
      true,

    actualViewerAuthorizationVerified:
      false,

    reconnectFromActualDisconnect:
      true,

    pendingReleaseFixture:
      false,

    releaseDelayMs:
      RELEASE_DELAY,

    nativeTimerHandles:
      true,

    controlledTimerCallbackExecution:
      true,

    natural180SecondExpiryTested:
      false,

    releaseTimerReferenceCleared:
      true,

    staleGenerationProtected:
      true,

    roomReplacementProtected:
      true,

    closingRoomProtected:
      true,

    validCloseRequests:
      1,

    actualCloseRoomExecuted:
      false,

    actualLobbyImplementationVerified:
      false,

    liveStopVerified:
      false,

    persistenceVerified:
      false,

    notificationIntegrationVerified:
      false,

    pkIntegrationVerified:
      false,

    directoryReadDelta:
      0,

    walletReadDelta:
      0,

    jsonReads:
      0,

    unexpectedDependencies:
      0,

    manifestUnchanged:
      true,

    evidenceUnchanged:
      true,

    providerTransactionRolledBack:
      true,

    actualWriterEnabled:
      false,

    fullApplicationBoot:
      false,

    newBusinessCommits:
      0,

    productionCutover:
      false

  }, null, 2));

  completed = true;

}

/* ==========================================
   PINNED RECONNECT CONTROLLER OVERLAY

   Keep inherited source files unchanged.
========================================== */

function main() {

  assert.equal(
    process.argv.length,
    3
  );

  const mode =
    process.argv[2];

  assert.ok(

    ["--check", "--baseline"]
      .includes(mode)

  );

  phase = "PINNED_RECONNECT_CONTROLLER";

  let source = pinned(RECONNECT);

  /*
   * Existing reconnect controller already
   * verifies the complete recovery program.
   *
   * Prepare the disconnect section before
   * the inherited SQL runtime is started.
   */

  source = once(

    source,

    "  const authority = section(",

    `  module.prepareDisconnect(bundle.recovery);

  const authority = section(`

  );

  /*
   * Run after all nine inherited
   * reconnect checks have passed.
   */

  source = once(

    source,

    '  pass("RECONNECT_ZERO_JSON_AND_READER_DELTA");',

    `  pass("RECONNECT_ZERO_JSON_AND_READER_DELTA");

  await module.runDisconnect({

    resume,
    other,
    hostUid,
    room,
    roomId,
    rooms,
    io,
    openClient,
    waitEvent,
    metrics

  });`

  );

  /*
   * New final report only after
   * inherited final reconciliation.
   */

  source = once(

    source,

    "  m.finishReconnect = finishReconnect;",

    `  m.finishReconnect = () => {

    finishReconnect();

    module.finishDisconnect();

  };`

  );

  new vm.Script(
    Module.wrap(source)
  );

  const filename =
    path.join(__dirname, RECONNECT);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.prepareDisconnect =
    prepareDisconnect;

  m.runDisconnect = async args => {

    try {

      return await runDisconnect(args);

    } catch (error) {

      console.error(JSON.stringify({

        status:
          "DISCONNECT_RUNTIME_STOPPED",

        phase,

        completedChecks:
          checks,

        code:

          /^[A-Z][A-Z0-9_]{0,100}$/
            .test(error?.code || "")

            ? error.code

            : "DISCONNECT_CHECK_FAILED",

        automaticRetryAllowed:
          false,

        evidenceMustBePreserved:
          true

      }, null, 2));

      throw error;

    }

  };

  m.finishDisconnect =
    finishDisconnect;

  m._compile(source, filename);

  if (mode === "--check") {

    assert.equal(
      process.exitCode || 0,
      0
    );

    assert.ok(disconnectSource);

    assert.equal(

      hash(disconnectSource),

      PIN.disconnectProgram

    );

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_DISCONNECT_SOURCE_PREFLIGHT",

      passed: 1,

      expected: 1,

      generatedSourceSha256:
        PIN.disconnectProgram,

      generatedSourceLocked:
        true,

      inheritedRegressionCountedAgain:
        false,

      actualSocketTransport:
        false,

      databaseConnected:
        false,

      actualWriterEnabled:
        false,

      newBusinessCommits:
        0,

      productionCutover:
        false

    }, null, 2));

    completed = true;

  }

}

process.once("beforeExit", () => {

  if (!completed) {

    console.error(JSON.stringify({

      version: VERSION,

      status:
        "DISCONNECT_LAB_INCOMPLETE",

      phase,

      completedChecks:
        checks,

      automaticRetryAllowed:
        false,

      evidenceMustBePreserved:
        true,

      productionCutover:
        false

    }, null, 2));

    process.exitCode = 1;

  }

});

try {

  main();

} catch {

  console.error(JSON.stringify({

    version: VERSION,

    status:
      "DISCONNECT_LAB_STOPPED",

    phase,

    completedChecks:
      checks,

    automaticRetryAllowed:
      false,

    evidenceMustBePreserved:
      true,

    productionCutover:
      false

  }, null, 2));

  process.exitCode = 1;

}
