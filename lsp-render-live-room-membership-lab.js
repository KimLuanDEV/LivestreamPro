
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.4B

   SOCKET MEMBERSHIP CLEANUP
   CLOSING ROOM JOIN FENCE
   ROOM ID REUSE ISOLATION

   ACTUAL SOCKET.IO TRANSPORT
   READ-ONLY POSTGRESQL
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.4B";

const LIVE_STOP =
  "lsp-render-live-room-live-stop-lab.js";

/*
 * Discovery first.
 * Lock this value after offline verification.
 */

const CANDIDATE_PIN =
  "73745314620c3bcf15034a860ea3c7172a3d909acafcd9e40939d627bf7297f0";

const PIN = Object.freeze({

  [LIVE_STOP]:
    "7105a528ea9da81682cb3bceaf69621172c4bec814793ab58a17bc017b7ff2bb",

  recoveryProgram:
    "dbdc517cdbc0165451512f2d4e7bfc91f6dbe9bd17bc12dacb53a2fa93db294b",

  liveStopProgram:
    "d96581e7f15c4d29c94c0cb3afd4cfccf48f13dfaea0e522bea55b3234a14836"

});

const checks = [];

let phase = "START";
let stopCandidate = null;
let joinCandidate = null;
let candidateSha = null;
let completed = false;
let readerDelta = null;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[ROOM MEMBERSHIP]",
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
   MEMBERSHIP CLEANUP CANDIDATE

   Scope: local Socket.IO adapter.

   Preserve:
   - socket connection
   - authenticated account identity
   - unrelated room memberships
========================================== */

function prepareMembership(recovery, stopSource) {

  phase = "MEMBERSHIP_SOURCE_PREPARATION";

  assert.equal(
    hash(recovery),
    PIN.recoveryProgram
  );

  assert.equal(
    hash(stopSource),
    PIN.liveStopProgram
  );

  const anchor =

    '  io.to(roomId).emit("room-closed", { reason });';

  stopCandidate = once(

    stopSource,

    anchor,

    anchor + `

  /* ========================================
     LIVE ROOM MEMBERSHIP CLEANUP
     V22.0D.3B.3B.4B

     Local Socket.IO adapter.
  ======================================== */

  const memberIds = new Set(

    io.sockets.adapter.rooms.get(roomId) || []

  );

  if (room.broadcasterId) {

    memberIds.add(room.broadcasterId);

  }

  for (const id of room.viewers) {

    memberIds.add(id);

  }

  for (const profile of
    safeMap(room.viewerProfiles).values()) {

    if (typeof profile?.socketId === "string") {

      memberIds.add(profile.socketId);

    }

  }

  for (const id of memberIds) {

    const member = io.sockets.sockets.get(id);

    if (!member) continue;

    member.leave(roomId);

    /*
     * Never modify another live-room pointer.
     */

    if (member.data.roomId !== roomId) {

      continue;

    }

    delete member.data.roomId;

    /*
     * Restore the server-managed account role.
     * Never promote from a live-room role.
     */

    if (

      member.data.role === "broadcaster" ||

      member.data.role === "viewer"

    ) {

      const accountRole = member.data.accountRole;

      member.data.role = [

        "user",
        "admin",
        "agent",
        "guest"

      ].includes(accountRole)

        ? accountRole

        : "guest";

    }

    if (

      member.role === "broadcaster" ||

      member.role === "viewer"

    ) {

      delete member.role;

    }

  }
`

  );

  /*
   * Reuse the locked recovery program's
   * closing-room join and live-start fences.
   *
   * Exclude the other recovery handlers.
   */

  const marker =
    "function lspLifecycleHostIdentity(";

  assert.equal(
    recovery.split(marker).length,
    2
  );

  joinCandidate =

    recovery.slice(
      0,
      recovery.indexOf(marker)
    ) +

    "\nreturn lspReadLiveJoinAccount;";

  vm.compileFunction(stopCandidate);

  vm.compileFunction(joinCandidate);

  candidateSha = hash(

    JSON.stringify([

      stopCandidate,

      joinCandidate

    ])

  );

  console.log(

    "[MEMBERSHIP STOP SOURCE SHA256]",

    hash(stopCandidate)

  );

  console.log(

    "[MEMBERSHIP JOIN SOURCE SHA256]",

    hash(joinCandidate)

  );

  console.log(

    "[MEMBERSHIP GENERATED SHA256]",

    candidateSha

  );

  if (CANDIDATE_PIN !== null) {

    assert.match(
      CANDIDATE_PIN,
      /^[a-f0-9]{64}$/
    );

    assert.equal(

      candidateSha,

      CANDIDATE_PIN,

      "MEMBERSHIP_GENERATED_PIN_CHANGED"

    );

    console.log(

      "[MEMBERSHIP GENERATED PIN] VERIFIED"

    );

  }

}

/* ==========================================
   REGISTER PINNED CLOSING-JOIN FENCES

   Replace handlers on dedicated Lab sockets
   only. Preserve host-reconnect.
========================================== */

function registerFencedJoin(connection, depsMap) {

  const socket = connection.serverSocket;

  const deps = depsMap.get(socket);

  assert.ok(deps);

  assert.equal(
    deps.socket,
    socket
  );

  const events = [

    "host-profile-update",

    "room-generate-id",

    "join-room",

    "live-start"

  ];

  const reconnectHandlers =

    socket.listeners("host-reconnect");

  assert.equal(
    reconnectHandlers.length,
    1
  );

  const register = vm.compileFunction(

    joinCandidate,

    Object.keys(deps)

  );

  for (const name of events) {

    const listeners =
      socket.listeners(name);

    assert.equal(
      listeners.length,
      1,
      "UNEXPECTED_HANDLER_COUNT:" + name
    );

    socket.off(
      name,
      listeners[0]
    );

  }

  register(
    ...Object.values(deps)
  );

  for (const name of events) {

    assert.equal(

      socket.listeners(name).length,

      1,

      "FENCED_HANDLER_COUNT:" + name

    );

  }

  assert.deepEqual(

    socket.listeners("host-reconnect"),

    reconnectHandlers

  );

}

/* ==========================================
   ACTUAL MEMBERSHIP INTEGRATION
========================================== */

async function runMembership({

  other,
  hostUid,
  room,
  roomId,
  rooms,
  io,
  openClient,
  waitEvent,
  metrics,
  registerStop,
  delayedDeletes,
  depsMap

}) {

  phase = "MEMBERSHIP_RUNTIME";

  assert.ok(CANDIDATE_PIN);

  assert.equal(

    hash(JSON.stringify([

      stopCandidate,

      joinCandidate

    ])),

    CANDIDATE_PIN

  );

  assert.equal(
    rooms.size,
    0
  );

  const viewerUid =
    other.serverSocket.data.uid;

  assert.notEqual(
    viewerUid,
    hostUid
  );

  const originalMetrics =
    metrics();

  /*
   * Fresh, synthetic room generation.
   * Reuse actual SQL-projected host profile.
   */

  assert.equal(
    room.hostProfile?.uid,
    hostUid
  );

  const fixture = {

    ...room,

    ownerUid: hostUid,

    hostProfile: {
      ...room.hostProfile
    },

    lspLifecycleClosing: false,

    broadcasterId: null,

    liveStartTs: Date.now(),

    pendingRelease: true,

    streamReady: false,

    releaseTimer: null,

    viewers: new Set(),

    viewerProfiles: new Map(),

    giftTotal: 0,

    giftByUser: new Map()

  };

  rooms.set(roomId, fixture);

  let replacement = null;

  const unrelatedRoom =
    "lab-unrelated-" + crypto.randomUUID();

  const testEvent =
    "lab:room-generation-isolation";

  const barrierEvent =
    "lab:membership-barrier";

  const spies = [];

  try {

    const host =
      await openClient(hostUid);

    const viewer =
      await openClient(viewerUid);

    const duplicate =
      await openClient(hostUid);

    const stray =
      await openClient(viewerUid);

    registerFencedJoin(host, depsMap);

    registerFencedJoin(viewer, depsMap);

    registerFencedJoin(duplicate, depsMap);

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

      fixture.broadcasterId,

      host.serverSocket.id

    );

    /*
     * Controlled viewer memberships.
     * Not actual viewer authorization.
     */

    await viewer.serverSocket.join(roomId);

    viewer.serverSocket.data.roomId =
      roomId;

    viewer.serverSocket.data.role =
      "viewer";

    viewer.serverSocket.role =
      "viewer";

    host.serverSocket.role =
      "broadcaster";

    fixture.viewers.add(
      viewer.serverSocket.id
    );

    fixture.viewerProfiles.set(

      viewerUid,

      {

        uid: viewerUid,

        socketId:
          viewer.serverSocket.id,

        name: "Lab Viewer"

      }

    );

    /*
     * Adapter-only stale member.
     * This socket is absent from the RAM
     * viewer registry.
     */

    await stray.serverSocket.join(roomId);

    await stray.serverSocket.join(
      unrelatedRoom
    );

    stray.serverSocket.data.roomId =
      unrelatedRoom;

    stray.serverSocket.data.role =
      "viewer";

    stray.serverSocket.role =
      "viewer";

    await viewer.serverSocket.join(
      unrelatedRoom
    );

    const membersBefore =

      io.sockets.adapter.rooms.get(roomId);

    assert.equal(
      membersBefore.size,
      3
    );

    assert.equal(

      fixture.viewers.has(stray.serverSocket.id),

      false

    );

    const connections = [
      host,
      viewer,
      stray
    ];

    const identities = connections.map(c => ({

      uid:
        c.serverSocket.data.uid,

      sessionId:
        c.serverSocket.data.sessionId,

      authenticated:
        c.serverSocket.data.authenticated,

      accountRole:
        c.serverSocket.data.accountRole

    }));

    const closeRoom = registerStop(

      host,

      stopCandidate

    );

    const beforeStop =
      metrics();

    const deletionCount =
      delayedDeletes.length;

    /* ======================================
       CHECK 01 — ACTUAL CLOSE EVENT
       AND MEMBERSHIP REMOVAL
    ====================================== */

    phase = "ACTUAL_MEMBERSHIP_CLOSE";

    const events = await Promise.all([

      waitEvent(

        host.client,

        ["room-closed"],

        () => {}

      ),

      waitEvent(

        viewer.client,

        ["room-closed"],

        () => {}

      ),

      waitEvent(

        stray.client,

        ["room-closed"],

        () => host.client.emit(

          "live-stop",

          { roomId }

        )

      )

    ]);

    for (const event of events) {

      assert.equal(
        event.data.reason,
        "host_stop"
      );

    }

    assert.equal(

      fixture.lspLifecycleClosing,

      true

    );

    assert.equal(
      fixture.liveStartTs,
      null
    );

    assert.equal(
      fixture.broadcasterId,
      null
    );

    assert.equal(
      fixture.viewers.size,
      0
    );

    assert.equal(
      fixture.viewerProfiles.size,
      0
    );

    assert.equal(

      io.sockets.adapter.rooms
        .get(roomId)?.size || 0,

      0

    );

    for (const connection of connections) {

      assert.equal(

        connection.serverSocket.rooms
          .has(roomId),

        false

      );

      assert.equal(

        connection.serverSocket.connected,

        true

      );

    }

    pass("ACTUAL_CLOSE_EVICTS_ALL_ROOM_MEMBERS");

    /* ======================================
       CHECK 02 — IDENTITY / ROLE PRESERVATION
    ====================================== */

    phase = "ACCOUNT_ROLE_PRESERVATION";

    for (let i = 0; i < connections.length; i++) {

      const socket =
        connections[i].serverSocket;

      assert.deepEqual({

        uid:
          socket.data.uid,

        sessionId:
          socket.data.sessionId,

        authenticated:
          socket.data.authenticated,

        accountRole:
          socket.data.accountRole

      }, identities[i]);

      assert.equal(

        socket.rooms.has(socket.id),

        true

      );

    }

    for (const connection of [host, viewer]) {

      const socket =
        connection.serverSocket;

      assert.equal(

        Object.hasOwn(socket.data, "roomId"),

        false

      );

      assert.equal(

        socket.data.role,

        socket.data.accountRole

      );

      assert.equal(

        Object.hasOwn(socket, "role"),

        false

      );

    }

    pass("ACCOUNT_IDENTITY_AND_ROLE_PRESERVED");

    /* ======================================
       CHECK 03 — UNRELATED ROOM PROTECTION
    ====================================== */

    phase = "UNRELATED_ROOM_PROTECTION";

    assert.equal(

      viewer.serverSocket.rooms
        .has(unrelatedRoom),

      true

    );

    assert.equal(

      stray.serverSocket.rooms
        .has(unrelatedRoom),

      true

    );

    assert.equal(

      stray.serverSocket.data.roomId,

      unrelatedRoom

    );

    assert.equal(

      stray.serverSocket.data.role,

      "viewer"

    );

    assert.equal(

      stray.serverSocket.role,

      "viewer"

    );

    assert.equal(

      io.sockets.adapter.rooms
        .get(unrelatedRoom).size,

      2

    );

    pass("UNRELATED_ROOM_MEMBERSHIP_PRESERVED");

    /* ======================================
       CHECK 04 — CLOSE REPLAY SAFETY
    ====================================== */

    phase = "MEMBERSHIP_CLOSE_REPLAY";

    assert.equal(

      delayedDeletes.length,

      deletionCount + 1

    );

    closeRoom(
      roomId,
      "host_stop"
    );

    assert.equal(

      delayedDeletes.length,

      deletionCount + 1

    );

    assert.equal(

      io.sockets.adapter.rooms
        .get(unrelatedRoom).size,

      2

    );

    const afterStop =
      metrics();

    assert.equal(

      afterStop.directoryReads,

      beforeStop.directoryReads

    );

    assert.equal(

      afterStop.walletReads,

      beforeStop.walletReads

    );

    pass("MEMBERSHIP_CLOSE_REPLAY_AND_ZERO_READ_DELTA");

    /* ======================================
       CHECK 05 — ACTUAL CLOSING ROOM JOIN
    ====================================== */

    phase = "CLOSING_ROOM_JOIN_FENCE";

    async function expectJoinDenied(connection, role) {

      const event = await waitEvent(

        connection.client,

        ["room-error", "room-viewers"],

        () => connection.client.emit(

          "join-room",

          { roomId, role }

        )

      );

      assert.equal(
        event.name,
        "room-error"
      );

      assert.equal(

        connection.serverSocket.rooms
          .has(roomId),

        false

      );

      assert.equal(

        rooms.get(roomId),

        fixture

      );

      assert.equal(
        fixture.broadcasterId,
        null
      );

      assert.equal(
        fixture.viewers.size,
        0
      );

    }

    await expectJoinDenied(

      duplicate,

      "broadcaster"

    );

    await expectJoinDenied(

      viewer,

      "viewer"

    );

    assert.equal(

      io.sockets.adapter.rooms
        .get(roomId)?.size || 0,

      0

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

    pass("CLOSING_ROOM_JOIN_AND_RECONNECT_DENIED");

    /* ======================================
       CHECK 06 — DELETED ROOM NO REUSE

       A new reservation is required.
    ====================================== */

    phase = "DELETED_ROOM_NO_RESERVATION";

    const deletion =
      delayedDeletes[deletionCount];

    assert.equal(
      deletion.delay,
      1000
    );

    deletion.callback();

    assert.equal(

      rooms.has(roomId),

      false

    );

    const denied = await waitEvent(

      host.client,

      ["room-error", "room-viewers"],

      () => host.client.emit(

        "join-room",

        {

          roomId,

          role: "broadcaster"

        }

      )

    );

    assert.equal(
      denied.name,
      "room-error"
    );

    assert.equal(

      denied.data.reason,

      "invalid_room_id"

    );

    assert.equal(
      rooms.has(roomId),
      false
    );

    assert.equal(

      host.serverSocket.rooms.has(roomId),

      false

    );

    pass("DELETED_ROOM_REUSE_WITHOUT_RESERVATION_DENIED");

    /* ======================================
       CHECK 07 — ROOM GENERATION ISOLATION

       New room object with the same ID.

       Controlled room fixture.
       Actual transport broadcast.
    ====================================== */

    phase = "ROOM_GENERATION_ISOLATION";

    replacement = {

      ...fixture,

      lspLifecycleClosing: false,

      broadcasterId: null,

      liveStartTs: Date.now(),

      pendingRelease: true,

      streamReady: false,

      releaseTimer: null,

      viewers: new Set(),

      viewerProfiles: new Map()

    };

    rooms.set(
      roomId,
      replacement
    );

    /*
     * Replay old deletion callback.
     */

    deletion.callback();

    assert.equal(

      rooms.get(roomId),

      replacement

    );

    const newHost =
      await openClient(hostUid);

    const newResume = await newHost.client

      .timeout(5000)

      .emitWithAck(

        "host-reconnect",

        { roomId }

      );

    assert.equal(
      newResume.ok,
      true
    );

    const leaked = [];

    for (const connection of connections) {

      const listener = data => {

        leaked.push(data);

      };

      connection.client.on(
        testEvent,
        listener
      );

      spies.push({
        connection,
        listener
      });

    }

    const marker =
      crypto.randomUUID();

    const delivered = await waitEvent(

      newHost.client,

      [testEvent],

      () => io.to(roomId).emit(

        testEvent,

        { marker }

      )

    );

    assert.equal(

      delivered.data.marker,

      marker

    );

    /*
     * Same-transport ordering barriers.
     *
     * A previous broadcast to an old
     * connection would arrive before
     * its subsequent direct barrier.
     */

    await Promise.all(

      connections.map(connection =>

        waitEvent(

          connection.client,

          [barrierEvent],

          () => connection.serverSocket.emit(

            barrierEvent,

            { marker }

          )

        )

      )

    );

    assert.equal(
      leaked.length,
      0
    );

    assert.equal(

      io.sockets.adapter.rooms
        .get(roomId).size,

      1

    );

    assert.equal(

      io.sockets.adapter.rooms
        .get(roomId)
        .has(newHost.serverSocket.id),

      true

    );

    pass("REUSED_ROOM_ID_NO_OLD_SOCKET_BROADCAST");

    /* ======================================
       CHECK 08 — FINAL ZERO JSON
    ====================================== */

    phase = "MEMBERSHIP_FINAL_ZERO_JSON";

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

    readerDelta = {

      directory:

        after.directoryReads -
        originalMetrics.directoryReads,

      wallet:

        after.walletReads -
        originalMetrics.walletReads

    };

    assert.ok(
      readerDelta.directory >= 0
    );

    assert.ok(
      readerDelta.wallet >= 0
    );

    assert.equal(

      rooms.get(roomId),

      replacement

    );

    pass("MEMBERSHIP_ZERO_JSON_ACCESS");

  } finally {

    for (const { connection, listener } of spies) {

      connection.client.off(
        testEvent,
        listener
      );

    }

    /*
     * Only remove Lab-owned fixtures.
     * Inherited controller closes all
     * actual client connections.
     */

    const current =
      rooms.get(roomId);

    if (

      current === fixture ||

      current === replacement

    ) {

      rooms.delete(roomId);

    }

  }

}

/* ==========================================
   FINAL RECONCILIATION
========================================== */

function finishMembership() {

  phase = "FINAL_RECONCILIATION";

  assert.equal(checks.length, 8);

  assert.equal(
    process.exitCode || 0,
    0
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_ROOM_MEMBERSHIP_CLEANUP",

    passed: checks.length,

    expected: 8,

    generatedSourceSha256:
      candidateSha,

    generatedSourceLocked:
      true,

    inheritedRegressionCountedAgain:
      false,

    actualSocketTransport:
      true,

    actualSqlProviders:
      true,

    syntheticIdentityBinding:
      true,

    actualMembershipCleanupVerified:
      true,

    socketConnectionsPreserved:
      true,

    accountIdentityPreserved:
      true,

    accountRolePreserved:
      true,

    unrelatedRoomPreserved:
      true,

    closingRoomJoinVerified:
      true,

    deletedRoomReservationRequired:
      true,

    reusedRoomBroadcastIsolation:
      true,

    oldSocketBroadcastLeaks:
      0,

    actualViewerAuthorizationVerified:
      false,

    replacementRoomFixture:
      true,

    localSocketAdapterOnly:
      true,

    distributedAdapterVerified:
      false,

    closeDirectoryReadDelta:
      0,

    closeWalletReadDelta:
      0,

    totalSuiteReaderDelta:
      readerDelta,

    jsonReads:
      0,

    unexpectedDependencies:
      0,

    actualPersistenceVerified:
      false,

    actualNotificationWriterVerified:
      false,

    actualPkSettlementVerified:
      false,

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
   PINNED LIVE-STOP CONTROLLER OVERLAY

   Keep 4A historical regression unchanged.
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

  if (mode === "--baseline") {

    assert.match(

      CANDIDATE_PIN || "",

      /^[a-f0-9]{64}$/,

      "MEMBERSHIP_CANDIDATE_PIN_REQUIRED"

    );

  }

  phase = "PINNED_LIVE_STOP_CONTROLLER";

  let source = pinned(LIVE_STOP);

  source = once(

    source,

    "  vm.compileFunction(stopSource);",

    `  vm.compileFunction(stopSource);

  module.prepareMembership(recovery, stopSource);`

  );

  source = once(

    source,

    "  function registerStop(connection) {",

    "  function registerStop(connection, program = stopSource) {"

  );

  source = once(

    source,

    `      stopSource,

      Object.keys(deps)`,

    `      program,

      Object.keys(deps)`

  );

  source = once(

    source,

    '    pass("LIVE_STOP_ZERO_JSON_AND_READER_DELTA");',

    `    pass("LIVE_STOP_ZERO_JSON_AND_READER_DELTA");

    await module.runMembership({

      other,
      hostUid,
      room,
      roomId,
      rooms,
      io,
      openClient,
      waitEvent,
      metrics,
      registerStop,
      delayedDeletes,
      depsMap: capturedDeps

    });`

  );

  source = once(

    source,

    "  m.finishLiveStop =\n    finishLiveStop;",

    `  m.finishLiveStop = () => {

    finishLiveStop();

    module.finishMembership();

  };`

  );

  new vm.Script(
    Module.wrap(source)
  );

  const filename =
    path.join(__dirname, LIVE_STOP);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.prepareMembership =
    prepareMembership;

  m.runMembership = async args => {

    try {

      return await runMembership(args);

    } catch (error) {

      console.error(JSON.stringify({

        status:
          "ROOM_MEMBERSHIP_RUNTIME_STOPPED",

        phase,

        completedChecks:
          checks,

        code:

          /^[A-Z][A-Z0-9_]{0,100}$/
            .test(error?.code || "")

            ? error.code

            : "MEMBERSHIP_CHECK_FAILED",

        automaticRetryAllowed:
          false,

        evidenceMustBePreserved:
          true

      }, null, 2));

      throw error;

    }

  };

  m.finishMembership =
    finishMembership;

  m._compile(source, filename);

  if (mode === "--check") {

    assert.equal(
      process.exitCode || 0,
      0
    );

    assert.ok(
      stopCandidate && joinCandidate
    );

    console.log(JSON.stringify({

      version: VERSION,

      status:

        CANDIDATE_PIN

          ? "PASS_MEMBERSHIP_SOURCE_PREFLIGHT"

          : "MEMBERSHIP_SOURCE_DISCOVERED",

      generatedSourceSha256:
        candidateSha,

      generatedSourceLocked:
        CANDIDATE_PIN !== null,

      newPreflightChecks:
        CANDIDATE_PIN ? 1 : 0,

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
        "ROOM_MEMBERSHIP_LAB_INCOMPLETE",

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
      "ROOM_MEMBERSHIP_LAB_STOPPED",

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
