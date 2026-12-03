
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B

   HOST RECONNECT
   DISCONNECT CLEANUP
   LIVE STOP
   ROOM CLOSE SAFETY

   PHASE 1 — OFFLINE SOURCE COMPOSITION

   NO DATABASE CONNECTION
   NO PRODUCTION WRITER
   NO BUSINESS COMMIT
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B";

const LIFECYCLE =
  "lsp-render-live-room-host-lifecycle-lab.js";

/*
 * Lock after the first offline discovery.
 * Never enable actual integration before locking.
 */

const GENERATED_SOURCE_PIN =
  "dbdc517cdbc0165451512f2d4e7bfc91f6dbe9bd17bc12dacb53a2fa93db294b";

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  [LIFECYCLE]:
    "8a5ca7d08b8c84d91cdbfc2688e41cdc82478a0d3d779ec61e9f25d069b21915",

  inheritedProgram:
    "ec1f90f9bc0397840e8c011f572ffd388ba2e0160eef52da086f619c39226a1e",

  hostReconnect:
    "a78edfabb2c781c94c2cb863931288a645aa32cfcc9ab88bb55aa47231cbac3c",

  liveStop:
    "5c4d34d2781f6f83ef8e4f34e7f2add2a0236f74468b5b7240053b5878f93141",

  disconnect:
    "a1eb24986e25c663434b9fb1d1b5428324e5b75c775e26e43a17f9ecf7cf030b",

  roomClose:
    "fb84465e1a5fb7b1a2bfe9b2691d3b4f7af75e85cfea30dcd4714b591f7cabe5",

  liveStateStorage:
    "821d0ce181210d9d36babdf544a37f4e9e6fa8a3816e9ce189769a6b1eabdbfa",

  verifiedIdentity:
    "c983e6a75b8be8c89974e1efb5ea08756b45d95795ae83f373d0ed17f0449e75",

  roomGiftTop:
    "bcafd1feee1e3e4094d4bd4a82293593ef0b34cbb5dd15df9c7e3b16fce44872"

});

let phase = "START";

let candidate = null;
let candidateSha = null;
let reported = false;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

/* ==========================================
   STRICT OFFLINE ENVIRONMENT
========================================== */

function verifyEnvironment() {

  assert.equal(process.argv.length, 3);

  assert.equal(
    process.argv[2],
    "--check",
    "OFFLINE_MODE_ONLY"
  );

  assert.equal(
    process.cwd(),
    "/opt/render/project/src"
  );

  const expected = {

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

  };

  for (const [key, value] of
    Object.entries(expected)) {

    assert.equal(
      process.env[key],
      value,
      "UNSAFE_ENVIRONMENT:" + key
    );

  }

  for (const key of Object.keys(process.env)) {

    assert.ok(

      !/(DATABASE_URL|SQL_URL|RESTORE_URL)$/i
        .test(key) &&

      !/PASSWORD|SECRET|TOKEN|API_KEY/i
        .test(key) &&

      !/^PG/i.test(key) &&

      key !== "NODE_OPTIONS" &&

      key !== "LSP_GIFT_PK_LAB_WRITER_ENABLED",

      "OFFLINE_ENVIRONMENT_SECRET_DENIED"

    );

  }

}

/* ==========================================
   EXACT SOURCE FINGERPRINTS
========================================== */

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

function verifySection(name, source) {

  const actual = hash(source);

  assert.equal(
    actual,
    PIN[name],
    "SECTION_PIN_CHANGED:" + name
  );

  console.log(
    "[HOST RECOVERY SECTION]",
    name,
    "MATCH"
  );

  return source;

}

function section(source, name, start, end) {

  assert.equal(

    source.split(start).length,
    2,
    "SECTION_START_NOT_UNIQUE:" + name

  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(
    b > a,
    "SECTION_END_NOT_FOUND:" + name
  );

  return verifySection(
    name,
    source.slice(a, b)
  );

}

function once(source, before, after) {

  const count =
    source.split(before).length - 1;

  if (count !== 1) {

    console.error(JSON.stringify({

      status: "HOST_RECOVERY_ANCHOR_MISMATCH",

      phase,

      anchorSha256: hash(before),

      expectedOccurrences: 1,

      actualOccurrences: count

    }, null, 2));

    throw new Error("OVERLAY_ANCHOR_CHANGED");

  }

  return source.replace(
    before,
    () => after
  );

}

/* ==========================================
   EXACT DISCONNECT SECTION
========================================== */

function extractDisconnect(source) {

  const marker =
    "VERIFIED VIEWER CLEANUP V1.6";

  assert.equal(
    source.split(marker).length,
    2
  );

  const middle = source.indexOf(marker);

  const start = source.lastIndexOf(

    'socket.on("disconnect", () => {',

    middle

  );

  const end = source.indexOf(
    "\n});",
    middle
  );

  assert.ok(
    start >= 0 && end > middle
  );

  const result =
    source.slice(start, end + 4);

  assert.ok(

    result.includes(
      "VERIFIED HOST CLEANUP V1.6"
    )

  );

  return verifySection(
    "disconnect",
    result
  );

}

/* ==========================================
   PREPARE CANDIDATE SOURCE
========================================== */

function prepareCandidate(inheritedProgram) {

  phase = "PINNED_INHERITED_PROGRAM";

  assert.equal(
    hash(inheritedProgram),
    PIN.inheritedProgram
  );

  const source = pinned("server.js");

  let reconnect = section(

    source,
    "hostReconnect",

    'socket.on("host-reconnect", (data = {}, ack) => {',

    'socket.on("host-profile-update"'

  );

  let stop = section(

    source,
    "liveStop",

    'socket.on("live-stop", ({ roomId }) => {',

    'socket.on("join-room"'

  );

  let close = section(

    source,
    "roomClose",

    'function closeRoom(roomId, reason = "host_left") {',

    "const TRANSFER_SECURITY_LIMIT ="

  );

  let disconnect =
    extractDisconnect(source);

  const giftTop = section(

    source,
    "roomGiftTop",

    "function roomGiftTop(",

    "function normRoomId("

  );

  /*
   * Inspect storage implementation.
   *
   * Do not execute or include filesystem
   * storage in the read-only runtime.
   */

  section(

    source,
    "liveStateStorage",

    "function loadLiveState() {",

    "function loadSocial("

  );

  section(

    source,
    "verifiedIdentity",

    "function lspVerifiedSocketIdentity(",

    "function getVerifiedTransferUid("

  );

  /* ========================================
     VERIFIED HOST IDENTITY FENCE
  ======================================== */

  phase = "VERIFIED_HOST_IDENTITY";

  const authority = `

function lspLifecycleHostIdentity(
  socket,
  room
) {

  const identity =
    lspVerifiedSocketIdentity(socket);

  if (

    !identity ||

    !socket.connected ||

    socket.data.authenticated !== true ||

    socket.data.uid !== identity.uid ||

    !room ||

    room.lspLifecycleClosing === true ||

    room.ownerUid !== identity.uid ||

    room.hostProfile?.uid !== identity.uid ||

    lspLife.state !== "ready" ||

    LSP_MAINTENANCE ||

    lspDeletionRunning ||

    !lspSqlAccountReady() ||

    !lspSocialRuntimeReady()

  ) return null;

  return identity;

}

`;

  /* ========================================
     HOST RECONNECT
  ======================================== */

  phase = "HOST_RECONNECT_OVERLAY";

  reconnect = once(

    reconnect,

    `  if (!room || !room.liveStartTs) {`,

    `  if (
    !room ||
    room.lspLifecycleClosing === true ||
    !room.liveStartTs
  ) {`

  );

  reconnect = once(

    reconnect,

    `  const uid = socket.data.uid;

  if (
    !socket.data.authenticated ||
    !uid ||
    String(room.ownerUid) !== String(uid)
  ) {`,

    `  const identity =
    lspLifecycleHostIdentity(socket, room);

  if (

    !identity ||

    (
      socket.data.roomId &&
      socket.data.roomId !== roomId
    ) ||

    room.viewers.has(socket.id)

  ) {`

  );

  /* ========================================
     LIVE STOP

     Existing-room-only.
     Never create a room during stop.
  ======================================== */

  phase = "LIVE_STOP_OVERLAY";

  stop = once(

    stop,

    `socket.on("live-stop", ({ roomId }) => {
  if (!roomId) return;
  const room = getRoom(roomId);
  if (room.broadcasterId !== socket.id) return;`,

    `socket.on("live-stop", (data = {}) => {

  const roomId = normRoomId(data?.roomId);

  if (!roomId) return;

  const room = rooms.get(roomId);

  if (!room) {

    socket.emit("room-error", {
      reason: "room_not_found"
    });

    return;

  }

  const identity =
    lspLifecycleHostIdentity(socket, room);

  if (

    !identity ||

    room.broadcasterId !== socket.id ||

    socket.data.roomId !== roomId ||

    socket.data.role !== "broadcaster" ||

    !socket.rooms.has(roomId)

  ) {

    socket.emit("room-error", {
      reason: "unauthorized_host"
    });

    return;

  }`

  );

  /*
   * closeRoom owns live state deletion.
   * Remove duplicate storage mutation.
   *
   * PK and notification remain separate
   * dependency boundaries.
   */

  stop = once(

    stop,

    `const state = loadLiveState();
delete state[roomId];
saveLiveState(state);

  closeRoom(roomId, "host_stop");`,

    `  closeRoom(roomId, "host_stop");`

  );

  /* ========================================
     CLOSE ROOM SAFETY

     Fence the same room object before
     side effects or delayed deletion.
  ======================================== */

  phase = "ROOM_CLOSE_OVERLAY";

  close = once(

    close,

    `  if (!room) return;


// Cancel any pending room release.`,

    `  if (
    !room ||
    room.lspLifecycleClosing === true
  ) return;

  room.lspLifecycleClosing = true;


// Cancel any pending room release.`

  );

  close = once(

    close,

    `if (rooms.get(roomId) === room) {`,

    `if (
    rooms.get(roomId) === room &&
    room.lspLifecycleClosing === true
  ) {`

  );

  /* ========================================
     DISCONNECT TIMER GENERATION FENCE
  ======================================== */

  phase = "DISCONNECT_OVERLAY";

  disconnect = once(

    disconnect,

    `  room.releaseTimer = setTimeout(() => {`,

    `  const releaseTimer = setTimeout(() => {`

  );

  disconnect = once(

    disconnect,

    `    if (rooms.get(roomId) !== room) {`,

    `    if (

      rooms.get(roomId) !== room ||

      room.releaseTimer !== releaseTimer ||

      room.lspLifecycleClosing === true

    ) {`

  );

  disconnect = once(

    disconnect,

    `  }, ROOM_RELEASE_DELAY);`,

    `  }, ROOM_RELEASE_DELAY);

  room.releaseTimer = releaseTimer;`

  );

  /* ========================================
     PREVENT SAME-OBJECT ROOM REUSE

     Inherited join and live-start source
     remain pinned before overlay.
  ======================================== */

  phase = "INHERITED_ROOM_FENCES";

  let program = inheritedProgram;

  program = once(

    program,

    `  const room = getRoom(roomId);

  /* FRIENDS ONLY - ROOM ACCESS CONTROL */`,

    `  if (
    rooms.get(roomId)?.lspLifecycleClosing === true
  ) {

    socket.emit("room-error", {
      reason: "room_closing"
    });

    return;

  }

  const room = getRoom(roomId);

  /* FRIENDS ONLY - ROOM ACCESS CONTROL */`

  );

  program = once(

    program,

    `    socket.data.role !== "broadcaster" ||

    !socket.rooms.has(roomId) ||`,

    `    socket.data.role !== "broadcaster" ||

    room.lspLifecycleClosing === true ||

    !socket.rooms.has(roomId) ||`

  );

  /* ========================================
     COMPOSE ACTUAL HANDLER CANDIDATE
  ======================================== */

  phase = "FINAL_SOURCE_COMPOSITION";

  candidate = once(

    program,

    "return lspReadLiveJoinAccount;",

    [

      authority,

      giftTop,

      close,

      reconnect,

      stop,

      disconnect,

      "return lspReadLiveJoinAccount;"

    ].join("\n")

  );

  /*
   * Syntax verification only.
   * Do not execute generated handlers.
   */

  vm.compileFunction(candidate);

  candidateSha = hash(candidate);

  if (GENERATED_SOURCE_PIN !== null) {

    assert.match(
      GENERATED_SOURCE_PIN,
      /^[a-f0-9]{64}$/
    );

    assert.equal(

      candidateSha,

      GENERATED_SOURCE_PIN,

      "GENERATED_SOURCE_PIN_CHANGED"

    );

  }

  console.log(

    "[HOST RECOVERY GENERATED SOURCE SHA256]",

    candidateSha

  );

}

/* ==========================================
   FINAL OFFLINE REPORT

   Called only after inherited preflight.
========================================== */

function finishCandidate() {

  phase = "OFFLINE_FINAL_REPORT";

  assert.ok(candidate);

  assert.equal(
    hash(candidate),
    candidateSha
  );

  const locked =
    GENERATED_SOURCE_PIN !== null;

  console.log(JSON.stringify({

    version: VERSION,

    status: locked

      ? "PASS_HOST_RECOVERY_SOURCE_PREFLIGHT"

      : "HOST_RECOVERY_SOURCE_DISCOVERED",

    generatedSourceSha256:
      candidateSha,

    generatedSourceLocked:
      locked,

    sourceSectionsVerified: 7,

    inheritedLifecycleProgramVerified: true,

    newPreflightChecks:
      locked ? 1 : 0,

    inheritedChecksCountedAgain: false,

    actualSocketTransport: false,

    actualSqlProvidersExecuted: false,

    reconnectRuntimeVerified: false,

    disconnectRuntimeVerified: false,

    liveStopRuntimeVerified: false,

    liveStatePersistenceVerified: false,

    notificationIntegrationVerified: false,

    pkIntegrationVerified: false,

    databaseConnected: false,

    fullApplicationBoot: false,

    actualWriterEnabled: false,

    newBusinessCommits: 0,

    productionSourceModified: false,

    productionCutover: false

  }, null, 2));

  reported = true;

}

/* ==========================================
   INHERITED 3B.3A OFFLINE CONTROLLER

   Never execute --baseline here.
   Never modify inherited source files.
========================================== */

function main() {

  phase = "ENVIRONMENT";

  verifyEnvironment();

  phase = "INHERITED_CONTROLLER";

  let source = pinned(LIFECYCLE);

  source = once(

    source,

    "  programSha = hash(program);",

    `  programSha = hash(program);

  module.prepareCandidate(program);`

  );

  source = once(

    source,

    "  m.finishLifecycle = finishLifecycle;",

    `  m.finishLifecycle = () => {

    finishLifecycle();

    module.finishCandidate();

  };`

  );

  new vm.Script(Module.wrap(source));

  const filename =
    path.join(__dirname, LIFECYCLE);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.prepareCandidate = prepareCandidate;

  m.finishCandidate = finishCandidate;

  m._compile(source, filename);

}

process.once("beforeExit", () => {

  if (!reported) {

    console.error(JSON.stringify({

      status: "HOST_RECOVERY_PREFLIGHT_INCOMPLETE",

      phase,

      automaticRetryAllowed: false,

      productionCutover: false

    }, null, 2));

    process.exitCode = 1;

  }

});

try {

  main();

} catch {

  console.error(JSON.stringify({

    version: VERSION,

    status: "HOST_RECOVERY_PREFLIGHT_STOPPED",

    phase,

    automaticRetryAllowed: false,

    evidenceMustBePreserved: true,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

}
