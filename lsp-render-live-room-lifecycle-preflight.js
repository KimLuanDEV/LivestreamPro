
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.1

   ACTUAL LIVE ROOM LIFECYCLE PREFLIGHT

   OFFLINE SOURCE INSPECTION ONLY

   NO DATABASE CONNECTION
   NO APPLICATION BOOT
   NO BUSINESS MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const net = require("node:net");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.1";

const COMPOSITION =
  "lsp-render-live-room-runtime-composition-lab.js";

const WIRING =
  "lsp-render-gift-pk-controller-wiring-lab.js";

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-account-reader.js":
    "ffbef809c33ded0788ef3012cda7b3882330ef2e867165b45b30a1772698f9c9",

  "lsp-profile-authority.js":
    "69fe9f84792566c6bfb50db7972210b2945fa0a9afbb29a07a906b1f89d363df",

  "lsp-render-live-room-baseline-lab.js":
    "67080a1172ad906b0c2b64a22f0e1c2d191ba362318f973868dfa16b39798587",

  "lsp-render-live-room-account-adapter-lab.js":
    "17ef2ed06f880414c1d5517f1b49cf32db250fe9d996cdfd1a24050fe6740af3",

  "lsp-render-live-room-readonly-provider-lab.js":
    "18b0dc8743c923a83d3280c51dd29948ee0ce517bda42af110cd8c309e21bf79",

  "lsp-render-live-room-socket-integration-lab.js":
    "9328b778c00df30d7b77e7e240753d04770b7264d7d808be0bb95f5c43a49beb",

  [COMPOSITION]:
    "9898790691785e778e8b5e7df3185fa2490bda7402db226cade508d6418a9428",

  [WIRING]:
    "d088eac9c7b8543dd27529d4754ff9546b9a917a7534f25d3ff2589cb71afcb1"

});

const APPLICATION_PIN =
  "7324c712d3f4514341837f41fd856381eee8c4fe45cc31c829826a66662c9da1";

const checks = [];

let phase = "START";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[LIVE LIFECYCLE PREFLIGHT]",
    name,
    "PASS"
  );

}

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

/* ==========================================
   ISOLATED WORKER GUARD
========================================== */

function verifyEnvironment() {

  phase = "ENVIRONMENT";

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

    ensure(
      process.env[key] === value,
      "UNSAFE_ENVIRONMENT:" + key
    );

  }

  ensure(
    process.cwd() === "/opt/render/project/src",
    "UNSAFE_WORKING_DIRECTORY"
  );

  for (const key of Object.keys(process.env)) {

    ensure(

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

  pass("ISOLATED_WORKER_ENVIRONMENT");

}

/* ==========================================
   SOURCE FINGERPRINTS
========================================== */

function pinned(name) {

  const bytes = fs.readFileSync(
    path.join(__dirname, name)
  );

  const actual = hash(bytes);

  if (actual !== PIN[name]) {

    console.error(JSON.stringify({

      source: name,
      expectedSha256: PIN[name],
      actualSha256: actual

    }, null, 2));

    throw new Error("SOURCE_PIN_CHANGED");

  }

  return bytes.toString("utf8");

}

function verifySources() {

  phase = "SOURCE_PINS";

  for (const name of Object.keys(PIN)) {

    pinned(name);

    console.log(
      "[SOURCE PIN]",
      name,
      "MATCH"
    );

  }

  pass("PINNED_SOURCE_INVENTORY");

}

/* ==========================================
   OFFLINE NETWORK DENIAL

   Dedicated process only.
   Never reuse this process for SQL.
========================================== */

function denyNetwork() {

  phase = "OFFLINE_NETWORK";

  function denied() {

    throw Object.assign(
      new Error("LIFECYCLE_OFFLINE_NETWORK_DENIED"),
      { code: "LIFECYCLE_OFFLINE_NETWORK_DENIED" }
    );

  }

  net.Socket.prototype.connect = denied;

  net.Server.prototype.listen = denied;

  assert.throws(
    () => net.Socket.prototype.connect(),
    /LIFECYCLE_OFFLINE_NETWORK_DENIED/
  );

  assert.throws(
    () => net.Server.prototype.listen(),
    /LIFECYCLE_OFFLINE_NETWORK_DENIED/
  );

  pass("OFFLINE_NETWORK_DENIAL");

}

/* ==========================================
   EXACT SOURCE SECTION
========================================== */

function section(source, start, end) {

  ensure(
    source.split(start).length === 2,
    "SECTION_START_NOT_UNIQUE"
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  ensure(
    b > a,
    "SECTION_END_NOT_FOUND"
  );

  return source.slice(a, b);

}

function disconnectSection(source) {

  const marker =
    "VERIFIED VIEWER CLEANUP V1.6";

  ensure(
    source.split(marker).length === 2,
    "DISCONNECT_MARKER_NOT_UNIQUE"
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

  ensure(
    start >= 0 && end > middle,
    "DISCONNECT_SECTION_NOT_FOUND"
  );

  const result =
    source.slice(start, end + 4);

  ensure(
    result.includes(
      "VERIFIED HOST CLEANUP V1.6"
    ),
    "HOST_CLEANUP_SECTION_MISSING"
  );

  return result;

}

/* ==========================================
   ACTUAL HANDLER INVENTORY
========================================== */

function extractHandlers(source) {

  return {

    hostReconnect: section(

      source,

      'socket.on("host-reconnect", (data = {}, ack) => {',

      'socket.on("host-profile-update"'

    ),

    hostProfileUpdate: section(

      source,

      'socket.on("host-profile-update", ({ roomId, level }) => {',

      'socket.on("profile-update"'

    ),

    roomGenerateId: section(

      source,

      'socket.on("room-generate-id", async (_, cb) => {',

      'socket.on(\n  "private-room:unlock",'

    ),

    privateRoomUnlock: section(

      source,

      'socket.on(\n  "private-room:unlock",',

      'socket.on("room-check"'

    ),

    roomCheck: section(

      source,

      'socket.on("room-check", async (data, cb) => {',

      'socket.on("lobby-get"'

    ),

    liveStart: section(

      source,

      'socket.on("live-start", ({ roomId }) => {',

      'socket.on("live-stop"'

    ),

    liveStop: section(

      source,

      'socket.on("live-stop", ({ roomId }) => {',

      'socket.on("join-room"'

    ),

    joinRoom: section(

      source,

      'socket.on("join-room", async (data = {}) => {',

      'socket.on(\n  "sfu:camera-facing",'

    ),

    disconnect: disconnectSection(source)

  };

}

/* ==========================================
   ACCOUNT & ROOM SUPPORT FUNCTIONS
========================================== */

function extractDependencies(source) {

  return {

    liveJoinAuthority: section(

      source,

      "async function lspReadLiveJoinAccount(",

      'socket.on("room-generate-id"'

    ),

    roomFactory: section(

      source,

      "function getRoom(roomId) {",

      "const SFU_URL ="

    ),

    roomIdGenerator: section(

      source,

      "function cleanupAutoRoomReservations() {",

      "/* AUTOMATIC CLEANUP */"

    ),

    roomAccess: section(

      source,

      "function canAccessLiveRoomById(",

      "function canAccessFriendLiveRoom("

    ),

    verifiedIdentity: section(

      source,

      "function lspVerifiedSocketIdentity(",

      "function getVerifiedTransferUid("

    ),

    privateRoomAccess: section(

      source,

      "function hasPrivateRoomAccess(",

      "function getRoom("

    ),

    accountLockGuard: section(

      source,

      "function blockIfLocked(socket) {",

      'if(socket.data.uid?.startsWith("guest_"))'

    ),

    liveStateStorage: section(

      source,

      "function loadLiveState() {",

      "function loadSocial("

    ),

    roomClose: section(

      source,

      'function closeRoom(roomId, reason = "host_left") {',

      "const TRANSFER_SECURITY_LIMIT ="

    )

  };

}

/* ==========================================
   SOURCE FINGERPRINT REPORT
========================================== */

function inventory(raw, composed) {

  ensure(
    Object.keys(raw).length ===
      Object.keys(composed).length,
    "INVENTORY_SIZE_MISMATCH"
  );

  return Object.entries(composed).map(
    ([name, source]) => {

      // Compile only. Do not execute.

      vm.compileFunction(source);

      return {

        name,

        sha256: hash(source),

        rawSha256: hash(raw[name]),

        identicalToServer:
          raw[name] === source,

        bytes:
          Buffer.byteLength(source),

        lines:
          source.split("\n").length

      };

    }
  );

}

/* ==========================================
   STATIC DEPENDENCY INSPECTION

   Inventory observations only.
   Not runtime security test results.
========================================== */

function inspect(handlers, dependencies) {

  const host = handlers.hostProfileUpdate;

  const join = handlers.joinRoom;

  const reconnect = handlers.hostReconnect;

  const stop = handlers.liveStop;

  const close = dependencies.roomClose;

  const account = dependencies.liveJoinAuthority;

  return {

    hostProfileAcceptsClientLevel:
      /\bNumber\s*\(\s*level\s*\)/.test(host),

    hostProfileCallsRoomFactory:
      /\bgetRoom\s*\(/.test(host),

    hostProfileReadsVerifiedIdentity:
      /\blspVerifiedSocketIdentity\s*\(/.test(host),

    joinReadsVerifiedAccount:
      /\blspReadLiveJoinAccount\s*\(\s*true\s*\)/.test(join),

    joinChecksRoomReservation:
      /\bverifyAutoRoomId\s*\(/.test(join),

    joinChecksPrivateRoom:
      /\bcanSocketAccessPrivateRoom\s*\(/.test(join),

    accountReadsDisplayProfile:
      /\blspProfileProvider\.get\s*\(/.test(account),

    accountReadsSqlDirectory:
      /\breadDirectory\s*\(/.test(account),

    accountReadsOwnWallet:
      /\breadOwnWallet\s*\(/.test(account),

    accountContainsLegacyBranch:
      /\bloadUsers\s*\(/.test(account),

    reconnectReadsVerifiedIdentity:
      /\blspVerifiedSocketIdentity\s*\(/.test(reconnect),

    liveStopReadsLiveState:
      /\bloadLiveState\s*\(/.test(stop),

    liveStopWritesLiveState:
      /\bsaveLiveState\s*\(/.test(stop),

    closeRoomReadsLiveState:
      /\bloadLiveState\s*\(/.test(close),

    closeRoomWritesLiveState:
      /\bsaveLiveState\s*\(/.test(close),

    closeRoomCallsNotification:
      /\bpushNotify\s*\(/.test(close),

    disconnectHasReleaseTimer:
      /\bROOM_RELEASE_DELAY\b/.test(
        handlers.disconnect
      ),

    disconnectChecksRoomReplacement:
      handlers.disconnect.includes(
        "rooms.get(roomId) !== room"
      )

  };

}

/* ==========================================
   MAIN OFFLINE PREFLIGHT
========================================== */

function main() {

  assert.equal(process.argv.length, 3);

  assert.equal(process.argv[2], "--check");

  verifyEnvironment();

  verifySources();

  denyNetwork();

  phase = "ACTUAL_APPLICATION_COMPOSITION";

  const composition =
    require("./" + COMPOSITION);

  const wiring =
    require("./" + WIRING);

  const loaded =
    wiring.loadFoundation();

  const application =
    composition.compose(
      loaded.contracts.bridge.application
    );

  ensure(
    hash(application) === APPLICATION_PIN,
    "COMPOSED_APPLICATION_PIN_CHANGED"
  );

  pass("COMPOSED_APPLICATION_FINGERPRINT");

  phase = "ACTUAL_HANDLER_EXTRACTION";

  const raw = pinned("server.js");

  const rawHandlers =
    extractHandlers(raw);

  const actualHandlers =
    extractHandlers(application);

  const handlers =
    inventory(rawHandlers, actualHandlers);

  assert.equal(handlers.length, 9);

  pass("LIFECYCLE_HANDLER_COMPILATION");

  phase = "DEPENDENCY_EXTRACTION";

  const rawDependencies =
    extractDependencies(raw);

  const actualDependencies =
    extractDependencies(application);

  const dependencies =
    inventory(
      rawDependencies,
      actualDependencies
    );

  assert.equal(dependencies.length, 9);

  pass("LIFECYCLE_DEPENDENCY_COMPILATION");

  const findings = inspect(
    actualHandlers,
    actualDependencies
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_LIVE_LIFECYCLE_SOURCE_PREFLIGHT",

    applicationSha256:
      hash(application),

    handlers,

    dependencies,

    findings,

    passed: checks.length,

    expected: 6,

    sourceFilesVerified:
      Object.keys(PIN).length,

    databaseConnected: false,

    fullApplicationBoot: false,

    actualSocketIntegration: false,

    actualWriterEnabled: false,

    productionSourceModified: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

  assert.equal(checks.length, 6);

}

try {

  main();

} catch (error) {

  console.error(JSON.stringify({

    version: VERSION,

    status: "LIFECYCLE_PREFLIGHT_STOPPED",

    phase,

    code: error.code || error.name

  }, null, 2));

  process.exitCode = 1;

}
