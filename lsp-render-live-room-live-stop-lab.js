
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.4A

   ACTUAL LIVE STOP
   ACTUAL CLOSE ROOM RAM LIFECYCLE
   DELAYED ROOM DELETION

   LOOPBACK SOCKET.IO
   READ-ONLY POSTGRESQL

   CONTROLLED SIDE-EFFECT BOUNDARIES
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.4A";

const DISCONNECT =
  "lsp-render-live-room-disconnect-lab.js";

const PIN = Object.freeze({

  [DISCONNECT]:
    "6512d17a7b988c25c30dc1f9cfb758aa81946ff4f5606bb78b9ccf7715ba09fa",

  recoveryProgram:
    "dbdc517cdbc0165451512f2d4e7bfc91f6dbe9bd17bc12dacb53a2fa93db294b",

  liveStopProgram:
    "d96581e7f15c4d29c94c0cb3afd4cfccf48f13dfaea0e522bea55b3234a14836"

});

const checks = [];

const capturedDeps = new WeakMap();

let phase = "START";
let stopSource = null;
let completed = false;
let staleMembershipObserved = null;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[LIVE STOP LIFECYCLE]",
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

/* ==========================================
   PREPARE PINNED ACTUAL SOURCE
========================================== */

function prepareLiveStop(recovery) {

  phase = "LIVE_STOP_SOURCE_PREPARATION";

  assert.equal(
    hash(recovery),
    PIN.recoveryProgram
  );

  const identity = section(

    recovery,

    "function lspVerifiedSocketIdentity(",

    "async function lspGameHistoryAccountValid("

  );

  const helpers = section(

    recovery,

    "function normRoomId(",

    "function getRoom("

  );

  const authority = section(

    recovery,

    "function lspLifecycleHostIdentity(",

    "function roomGiftTop("

  );

  const giftTop = section(

    recovery,

    "function roomGiftTop(",

    'function closeRoom(roomId, reason = "host_left") {'

  );

  const close = section(

    recovery,

    'function closeRoom(roomId, reason = "host_left") {',

    'socket.on("host-reconnect", (data = {}, ack) => {'

  );

  const stop = section(

    recovery,

    'socket.on("live-stop", (data = {}) => {',

    'socket.on("disconnect", () => {'

  );

  stopSource = [

    identity,
    helpers,
    authority,
    giftTop,
    close,
    stop,

    "return closeRoom;"

  ].join("\n\n");

  const actual = hash(stopSource);

  console.log(
    "[LIVE STOP GENERATED SHA256]",
    actual
  );

  assert.equal(

    actual,

    PIN.liveStopProgram,

    "LIVE_STOP_GENERATED_PIN_CHANGED"

  );

  vm.compileFunction(stopSource);

  console.log(
    "[LIVE STOP GENERATED PIN] VERIFIED"
  );

}

/* ==========================================
   CAPTURE INHERITED RUNTIME DEPENDENCIES

   Preserve actual SQL-backed identity
   and provider readiness capabilities.
========================================== */

function captureLiveStopDeps(deps) {

  assert.ok(deps.socket);

  assert.ok(
    !capturedDeps.has(deps.socket)
  );

  capturedDeps.set(
    deps.socket,
    deps
  );

}

/* ==========================================
   ACTUAL LIVE STOP AND CLOSE ROOM
========================================== */

async function runLiveStop({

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

  phase = "LIVE_STOP_RUNTIME";

  assert.equal(
    hash(stopSource),
    PIN.liveStopProgram
  );

  const before = metrics();

  const originalStart =
    room.liveStartTs;

  assert.ok(originalStart);

  assert.equal(
    room.broadcasterId,
    null
  );

  assert.equal(
    room.releaseTimer,
    null
  );

  /*
   * Controlled persistence boundary.
   * Never read or write live_state.json.
   */

  const sentinel = "__lab_sentinel__";

  let liveState = {

    [roomId]: {
      ownerUid: hostUid,
      liveStartTs: originalStart
    },

    [sentinel]: {
      preserve: true
    }

  };

  const calls = {

    pkFinish: [],

    pkInviteCleanup: [],

    notifications: [],

    voiceCleanup: [],

    storageReads: 0,

    storageWrites: 0,

    lobbyUpdates: 0,

    timerClears: []

  };

  const delayedDeletes = [];

  const registered = [];

  const pkFixture = Object.freeze({
    synthetic: true
  });

  const pkMatches = new Map([
    [roomId, pkFixture]
  ]);

  let releaseFixture = null;

  let host = null;
  let viewer = null;
  let duplicate = null;

  function snapshotCalls() {

    return {

      pkFinish: calls.pkFinish.length,

      pkInviteCleanup:
        calls.pkInviteCleanup.length,

      notifications:
        calls.notifications.length,

      voiceCleanup:
        calls.voiceCleanup.length,

      storageReads:
        calls.storageReads,

      storageWrites:
        calls.storageWrites,

      lobbyUpdates:
        calls.lobbyUpdates,

      timerClears:
        calls.timerClears.length,

      delayedDeletes:
        delayedDeletes.length

    };

  }

  /* ========================================
     REGISTER ACTUAL PINNED HANDLERS
  ======================================== */

  function registerStop(connection) {

    const socket =
      connection.serverSocket;

    const inherited =
      capturedDeps.get(socket);

    assert.ok(
      inherited,
      "INHERITED_DEPENDENCIES_NOT_CAPTURED"
    );

    assert.equal(
      inherited.rooms,
      rooms
    );

    assert.equal(
      inherited.io,
      io
    );

    const previous = new Set(
      socket.listeners("live-stop")
    );

    assert.equal(previous.size, 0);

    const deps = {

      socket,
      rooms,
      io,

      lspLife:
        inherited.lspLife,

      LSP_MAINTENANCE:
        inherited.LSP_MAINTENANCE,

      lspDeletionRunning:
        inherited.lspDeletionRunning,

      lspDeletionTombstones:
        inherited.lspDeletionTombstones,

      lspSqlAuthMutationPending:
        inherited.lspSqlAuthMutationPending,

      lspSqlAccountReady:
        inherited.lspSqlAccountReady,

      lspSocialRuntimeReady:
        inherited.lspSocialRuntimeReady,

      securityAuth:
        inherited.securityAuth,

      pkMatches,

      /*
       * Side-effect capability fixtures.
       * No actual financial settlement.
       */

      pkFinish(match, reason) {

        assert.equal(
          match,
          pkFixture
        );

        assert.equal(
          reason,
          "host_stopped"
        );

        calls.pkFinish.push({
          match,
          reason
        });

      },

      pkClearInvitesFor(id) {

        assert.equal(id, roomId);

        calls.pkInviteCleanup.push(id);

      },

      clearSfuVoiceRoom(id) {

        assert.equal(id, roomId);

        calls.voiceCleanup.push(id);

      },

      pushNotify(uid, payload) {

        assert.equal(uid, hostUid);

        assert.equal(
          payload.type,
          "system"
        );

        calls.notifications.push({
          uid,
          payload
        });

      },

      loadLiveState() {

        calls.storageReads++;

        return structuredClone(
          liveState
        );

      },

      saveLiveState(state) {

        calls.storageWrites++;

        liveState =
          structuredClone(state);

      },

      emitLobbyUpdate() {

        calls.lobbyUpdates++;

      },

      clearTimeout(timer) {

        calls.timerClears.push(timer);

        clearTimeout(timer);

      },

      /*
       * Controlled delayed-deletion adapter.
       * Validate the requested delay without
       * scheduling a natural one-second expiry.
       */

      setTimeout(callback, delay) {

        assert.equal(
          delay,
          1000
        );

        const record = {

          callback,
          delay

        };

        delayedDeletes.push(record);

        return record;

      }

    };

    const register = vm.compileFunction(

      stopSource,

      Object.keys(deps)

    );

    const closeRoom =
      register(...Object.values(deps));

    assert.equal(
      typeof closeRoom,
      "function"
    );

    const added = socket
      .listeners("live-stop")
      .filter(fn => !previous.has(fn));

    assert.equal(
      added.length,
      1
    );

    registered.push({

      socket,

      handler: added[0]

    });

    return closeRoom;

  }

  function expectStopError(
    connection,
    targetRoomId
  ) {

    return waitEvent(

      connection.client,

      ["room-error"],

      () => connection.client.emit(

        "live-stop",

        { roomId: targetRoomId }

      )

    );

  }

  try {

    /* ======================================
       PREPARE AN ACTUAL CONNECTED HOST

       Reuse the actual reconnect handler.
    ====================================== */

    phase = "PREPARE_ACTIVE_HOST";

    host = await openClient(hostUid);

    const resumed = await host.client

      .timeout(5000)

      .emitWithAck(

        "host-reconnect",

        { roomId }

      );

    assert.equal(
      resumed.ok,
      true
    );

    assert.equal(

      room.broadcasterId,

      host.serverSocket.id

    );

    assert.equal(
      room.liveStartTs,
      originalStart
    );

    const viewerUid =
      other.serverSocket.data.uid;

    assert.notEqual(
      viewerUid,
      hostUid
    );

    viewer =
      await openClient(viewerUid);

    duplicate =
      await openClient(hostUid);

    const closeRoom =
      registerStop(host);

    registerStop(viewer);

    registerStop(duplicate);

    /* ======================================
       CHECK 01 — MISSING ROOM
    ====================================== */

    phase = "MISSING_ROOM_STOP";

    {

      const previous =
        snapshotCalls();

      const size = rooms.size;

      let missing = "000000";

      while (rooms.has(missing)) {

        missing += "0";

      }

      const denied =

        await expectStopError(
          host,
          missing
        );

      assert.equal(

        denied.data.reason,

        "room_not_found"

      );

      assert.equal(
        rooms.size,
        size
      );

      assert.equal(
        rooms.has(missing),
        false
      );

      assert.deepEqual(

        snapshotCalls(),

        previous

      );

    }

    pass("MISSING_STOP_NO_ROOM_CREATION");

    /* ======================================
       CHECK 02 — UNAUTHORIZED STOP
    ====================================== */

    phase = "UNAUTHORIZED_LIVE_STOP";

    {

      const previous =
        snapshotCalls();

      for (const connection of [

        viewer,
        duplicate

      ]) {

        const denied =

          await expectStopError(
            connection,
            roomId
          );

        assert.equal(

          denied.data.reason,

          "unauthorized_host"

        );

      }

      assert.equal(

        room.broadcasterId,

        host.serverSocket.id

      );

      assert.equal(

        room.liveStartTs,

        originalStart

      );

      assert.deepEqual(

        snapshotCalls(),

        previous

      );

    }

    pass(
      "FOREIGN_AND_NON_BROADCASTER_STOP_DENIED"
    );

    /* ======================================
       CHECK 03 — AUTH MUTATION PENDING
    ====================================== */

    phase = "AUTH_PENDING_STOP";

    {

      const previous =
        snapshotCalls();

      const pending = capturedDeps
        .get(host.serverSocket)
        .lspSqlAuthMutationPending;

      assert.equal(
        pending.has(hostUid),
        false
      );

      pending.add(hostUid);

      try {

        const denied =

          await expectStopError(
            host,
            roomId
          );

        assert.equal(

          denied.data.reason,

          "unauthorized_host"

        );

      } finally {

        pending.delete(hostUid);

      }

      assert.equal(

        room.liveStartTs,

        originalStart

      );

      assert.deepEqual(

        snapshotCalls(),

        previous

      );

    }

    pass("AUTH_PENDING_STOP_DENIED");

    /* ======================================
       CONTROLLED ROOM DATA FIXTURES
    ====================================== */

    phase = "LIVE_STOP_FIXTURES";

    /*
     * Actual viewer transport membership.
     * Viewer authorization is out of scope.
     */

    await viewer.serverSocket.join(
      roomId
    );

    viewer.serverSocket.data.roomId =
      roomId;

    viewer.serverSocket.data.role =
      "viewer";

    room.viewers.add(
      viewer.serverSocket.id
    );

    room.viewerProfiles.set(

      viewerUid,

      {

        uid: viewerUid,

        socketId:
          viewer.serverSocket.id,

        name: "Lab Viewer"

      }

    );

    room.giftTotal = 1500;

    room.giftByUser = new Map([

      ["Lab Donor A", 1000],

      ["Lab Donor B", 500]

    ]);

    room.streamReady = true;

    /*
     * Native release handle fixture.
     * Verify clearTimeout is invoked.
     */

    releaseFixture = setTimeout(
      () => {},
      180000
    );

    releaseFixture.unref();

    room.releaseTimer =
      releaseFixture;

    /* ======================================
       CHECK 04 — ACTUAL LIVE STOP EVENTS
    ====================================== */

    phase = "ACTUAL_LIVE_STOP";

    const startCheck = Date.now();

    const [stats, chat, closed] =

      await Promise.all([

        waitEvent(

          host.client,

          ["live-ended-stats"],

          () => {}

        ),

        waitEvent(

          viewer.client,

          ["sfu:chat:live-state"],

          () => {}

        ),

        waitEvent(

          viewer.client,

          ["room-closed"],

          () => host.client.emit(

            "live-stop",

            { roomId }

          )

        )

      ]);

    assert.ok(

      stats.data.durationMs >=
        startCheck - originalStart

    );

    assert.ok(

      stats.data.durationMs <=
        Date.now() - originalStart

    );

    assert.equal(
      stats.data.viewers,
      1
    );

    assert.equal(
      stats.data.giftsCoins,
      1500
    );

    assert.deepEqual(

      stats.data.topDonors,

      [

        {
          name: "Lab Donor A",
          coins: 1000
        },

        {
          name: "Lab Donor B",
          coins: 500
        }

      ]

    );

    assert.equal(
      chat.data.roomId,
      roomId
    );

    assert.equal(
      chat.data.live,
      false
    );

    assert.equal(
      closed.data.reason,
      "host_stop"
    );

    pass("ACTUAL_LIVE_STOP_EVENTS_AND_STATS");

    /* ======================================
       CHECK 05 — ACTUAL CLOSE ROOM RAM
    ====================================== */

    phase = "CLOSE_ROOM_RAM_STATE";

    assert.equal(
      rooms.get(roomId),
      room
    );

    assert.equal(
      room.lspLifecycleClosing,
      true
    );

    assert.equal(
      room.broadcasterId,
      null
    );

    assert.equal(
      room.liveStartTs,
      null
    );

    assert.equal(
      room.releaseTimer,
      null
    );

    assert.equal(
      room.pendingRelease,
      false
    );

    assert.equal(
      room.streamReady,
      false
    );

    assert.equal(
      room.viewers.size,
      0
    );

    assert.equal(
      room.viewerProfiles.size,
      0
    );

    assert.equal(
      room.giftTotal,
      0
    );

    assert.equal(
      room.giftByUser.size,
      0
    );

    assert.equal(
      calls.pkFinish.length,
      1
    );

    assert.equal(
      calls.pkInviteCleanup.length,
      1
    );

    assert.equal(
      calls.notifications.length,
      1
    );

    assert.equal(
      calls.voiceCleanup.length,
      1
    );

    assert.equal(
      calls.storageReads,
      1
    );

    assert.equal(
      calls.storageWrites,
      1
    );

    assert.equal(
      calls.lobbyUpdates,
      2
    );

    assert.deepEqual(

      calls.timerClears,

      [releaseFixture]

    );

    assert.equal(

      Object.hasOwn(liveState, roomId),

      false

    );

    assert.deepEqual(

      liveState[sentinel],

      { preserve: true }

    );

    assert.equal(
      delayedDeletes.length,
      1
    );

    pass("CLOSE_ROOM_RAM_AND_BOUNDARY_ONCE");

    /* ======================================
       KNOWN MEMBERSHIP GAP

       Observe actual Socket.IO membership.
       Do not count this as a passing cleanup.
    ====================================== */

    staleMembershipObserved =

      host.serverSocket.rooms.has(roomId) ||

      viewer.serverSocket.rooms.has(roomId);

    console.log(JSON.stringify({

      status:
        "LIVE_STOP_MEMBERSHIP_OBSERVATION",

      hostStillInSocketRoom:

        host.serverSocket.rooms.has(roomId),

      viewerStillInSocketRoom:

        viewer.serverSocket.rooms.has(roomId),

      staleMembershipObserved,

      membershipCleanupVerified:
        false

    }, null, 2));

    /* ======================================
       CHECK 06 — REPEATED STOP AND CLOSE
    ====================================== */

    phase = "REPEATED_LIVE_STOP";

    {

      const previous =
        snapshotCalls();

      const denied =

        await expectStopError(
          host,
          roomId
        );

      assert.equal(

        denied.data.reason,

        "unauthorized_host"

      );

      /*
       * Direct repeated close must also
       * be harmless.
       */

      closeRoom(
        roomId,
        "host_stop"
      );

      const reconnect = await duplicate.client

        .timeout(5000)

        .emitWithAck(

          "host-reconnect",

          { roomId }

        );

      assert.equal(
        reconnect.ok,
        false
      );

      assert.equal(
        reconnect.code,
        "ROOM_ENDED"
      );

      assert.deepEqual(

        snapshotCalls(),

        previous

      );

      assert.equal(
        rooms.get(roomId),
        room
      );

    }

    pass(
      "REPEATED_STOP_AND_CLOSING_RECONNECT_DENIED"
    );

    /* ======================================
       CHECK 07 — VALID DELAYED DELETION
    ====================================== */

    phase = "DELAYED_ROOM_DELETION";

    assert.equal(

      delayedDeletes[0].delay,

      1000

    );

    delayedDeletes[0].callback();

    assert.equal(
      rooms.has(roomId),
      false
    );

    /*
     * Replayed callback must be harmless.
     */

    delayedDeletes[0].callback();

    assert.equal(
      rooms.has(roomId),
      false
    );

    pass("VALID_DELAYED_ROOM_DELETION");

    /* ======================================
       LAB-ONLY MEMBERSHIP CLEANUP

       Not part of actual closeRoom.
    ====================================== */

    await host.serverSocket.leave(
      roomId
    );

    await viewer.serverSocket.leave(
      roomId
    );

    delete host.serverSocket.data.roomId;

    delete viewer.serverSocket.data.roomId;

    /* ======================================
       CHECK 08 — REPLACEMENT PROTECTION
    ====================================== */

    phase = "DELAYED_ROOM_REPLACEMENT";

    const closingFixture = {

      ...room,

      lspLifecycleClosing: false,

      hostProfile: null,

      viewers: new Set(),

      viewerProfiles: new Map(),

      giftByUser: new Map(),

      releaseTimer: null

    };

    rooms.set(
      roomId,
      closingFixture
    );

    liveState[roomId] = {
      synthetic: true
    };

    /*
     * Actual closeRoom function,
     * controlled room fixture.
     */

    closeRoom(
      roomId,
      "host_timeout"
    );

    assert.equal(

      closingFixture.lspLifecycleClosing,

      true

    );

    assert.equal(
      delayedDeletes.length,
      2
    );

    const replacement = {

      ...closingFixture,

      lspLifecycleClosing: false,

      liveStartTs: Date.now(),

      broadcasterId:
        "replacement-fixture"

    };

    rooms.set(
      roomId,
      replacement
    );

    delayedDeletes[1].callback();

    assert.equal(

      rooms.get(roomId),

      replacement

    );

    assert.equal(

      replacement.broadcasterId,

      "replacement-fixture"

    );

    assert.equal(

      replacement.lspLifecycleClosing,

      false

    );

    /*
     * The older generation callback
     * must also preserve the replacement.
     */

    delayedDeletes[0].callback();

    assert.equal(

      rooms.get(roomId),

      replacement

    );

    rooms.delete(roomId);

    pass("DELAYED_ROOM_REPLACEMENT_PROTECTED");

    /* ======================================
       CHECK 09 — ZERO DELTA
    ====================================== */

    phase = "LIVE_STOP_ZERO_DELTA";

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
      calls.pkFinish.length,
      1
    );

    assert.equal(
      calls.notifications.length,
      1
    );

    assert.equal(
      calls.storageReads,
      2
    );

    assert.equal(
      calls.storageWrites,
      2
    );

    assert.equal(
      calls.voiceCleanup.length,
      2
    );

    assert.deepEqual(

      liveState,

      {

        [sentinel]: {
          preserve: true
        }

      }

    );

    assert.equal(
      rooms.size,
      0
    );

    pass("LIVE_STOP_ZERO_JSON_AND_READER_DELTA");

  } finally {

    if (releaseFixture) {

      clearTimeout(
        releaseFixture
      );

    }

    for (const entry of registered) {

      entry.socket.off(

        "live-stop",

        entry.handler

      );

    }

    pkMatches.clear();

    delayedDeletes.length = 0;

  }

}

/* ==========================================
   CAPABILITY BRIDGE THROUGH PINNED
   RECONNECT CONTROLLER

   No inherited file is modified on disk.
========================================== */

function patchReconnect(source) {

  phase = "RECONNECT_CAPABILITY_BRIDGE";

  const anchor =

    "  new vm.Script(Module.wrap(source));" +

    "\n\n  return source;";

  const before =

    "    register(...Object.values(deps));";

  const after = before +

    "\n    module.captureLiveStopDeps(deps);";

  const insertion = [

    "  source = once(",

    "    source,",

    "    " + JSON.stringify(before) + ",",

    "    " + JSON.stringify(after),

    "  );",

    "",

    anchor

  ].join("\n");

  source = once(

    source,

    anchor,

    insertion

  );

  source = once(

    source,

    "  m.finishReconnect = finishReconnect;",

    `  m.captureLiveStopDeps =
    module.captureLiveStopDeps;

  m.finishReconnect = finishReconnect;`

  );

  new vm.Script(
    Module.wrap(source)
  );

  return source;

}

/* ==========================================
   FINAL VERIFIED REPORT
========================================== */

function finishLiveStop() {

  phase = "LIVE_STOP_FINAL_RECONCILIATION";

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
      "PASS_ACTUAL_LIVE_STOP_RAM_LIFECYCLE",

    passed: checks.length,

    expected: 9,

    inheritedRegressionCountedAgain:
      false,

    generatedSourceSha256:
      PIN.liveStopProgram,

    actualSocketTransport:
      true,

    actualSqlProviders:
      true,

    syntheticIdentityBinding:
      true,

    actualLiveStopExecuted:
      true,

    actualCloseRoomExecuted:
      true,

    actualGiftStatsFunctionExecuted:
      true,

    repeatedCloseProtected:
      true,

    delayedRoomDeletionVerified:
      true,

    roomReplacementProtected:
      true,

    controlledDeletionTimer:
      true,

    naturalOneSecondExpiryTested:
      false,

    requestedDeletionDelayMs:
      1000,

    staleMembershipObserved,

    socketMembershipCleanupVerified:
      false,

    closingRoomJoinVerified:
      false,

    viewerMembershipFixture:
      true,

    actualViewerAuthorizationVerified:
      false,

    persistenceBoundaryVerified:
      true,

    notificationBoundaryVerified:
      true,

    pkDispatchBoundaryVerified:
      true,

    actualPersistenceVerified:
      false,

    actualNotificationWriterVerified:
      false,

    actualPkSettlementVerified:
      false,

    actualSfuVoiceCleanupVerified:
      false,

    timeoutToActualCloseIntegrationVerified:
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

    fullApplicationBoot:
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

/* ==========================================
   INHERITED DISCONNECT CONTROLLER OVERLAY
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

  phase = "PINNED_DISCONNECT_CONTROLLER";

  let source = pinned(DISCONNECT);

  source = once(

    source,

    "  let source = pinned(RECONNECT);",

    `  let source = pinned(RECONNECT);

  source = module.patchReconnect(source);`

  );

  source = once(

    source,

    "  vm.compileFunction(disconnectSource);",

    `  vm.compileFunction(disconnectSource);

  module.prepareLiveStop(recovery);`

  );

  source = once(

    source,

    '    pass("DISCONNECT_ZERO_JSON_AND_READER_DELTA");',

    `    pass("DISCONNECT_ZERO_JSON_AND_READER_DELTA");

    await module.runLiveStop({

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

  source = once(

    source,

    "  m._compile(source, filename);",

    `  m.captureLiveStopDeps =
    module.captureLiveStopDeps;

  m._compile(source, filename);`

  );

  source = once(

    source,

    "  m.finishDisconnect =\n    finishDisconnect;",

    `  m.finishDisconnect = () => {

    finishDisconnect();

    module.finishLiveStop();

  };`

  );

  new vm.Script(
    Module.wrap(source)
  );

  const filename =
    path.join(__dirname, DISCONNECT);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.patchReconnect =
    patchReconnect;

  m.captureLiveStopDeps =
    captureLiveStopDeps;

  m.prepareLiveStop =
    prepareLiveStop;

  m.runLiveStop = async args => {

    try {

      return await runLiveStop(args);

    } catch (error) {

      console.error(JSON.stringify({

        status:
          "LIVE_STOP_RUNTIME_STOPPED",

        phase,

        completedChecks:
          checks,

        code:

          /^[A-Z][A-Z0-9_]{0,100}$/
            .test(error?.code || "")

            ? error.code

            : "LIVE_STOP_CHECK_FAILED",

        automaticRetryAllowed:
          false,

        evidenceMustBePreserved:
          true

      }, null, 2));

      throw error;

    }

  };

  m.finishLiveStop =
    finishLiveStop;

  m._compile(source, filename);

  if (mode === "--check") {

    assert.equal(
      process.exitCode || 0,
      0
    );

    assert.ok(stopSource);

    assert.equal(

      hash(stopSource),

      PIN.liveStopProgram

    );

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_LIVE_STOP_SOURCE_PREFLIGHT",

      passed: 1,

      expected: 1,

      generatedSourceSha256:
        PIN.liveStopProgram,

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

    completed = true;

  }

}

process.once("beforeExit", () => {

  if (!completed) {

    console.error(JSON.stringify({

      version: VERSION,

      status:
        "LIVE_STOP_LAB_INCOMPLETE",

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
      "LIVE_STOP_LAB_STOPPED",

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
