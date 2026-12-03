
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3A

   ACTUAL HOST SOCKET LIFECYCLE

   ROOM GENERATION
   HOST JOIN
   HOST PROFILE
   LIVE START

   LOOPBACK ONLY
   READ-ONLY POSTGRESQL
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");
const http = require("node:http");
const net = require("node:net");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3A";

const HOST_LAB =
  "lsp-render-live-room-host-profile-lab.js";

/*
 * Lock this generated fingerprint
 * after the first offline preflight.
 */

const LIFECYCLE_SOURCE_PIN =
  "ec1f90f9bc0397840e8c011f572ffd388ba2e0160eef52da086f619c39226a1e";

const PIN = Object.freeze({

  [HOST_LAB]:
    "ff60559ab31a498de73978474f4bf5cd93c3740a67262abcfa065d0cc809d610",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  hostProgram:
    "a6fb1e7769a862746f53b4e7cd65686dd830aeadea8fdabf4ad2dbf3aec52724",

  roomGenerate:
    "ab0003ca7a8313e644d4afb284199e446d39c2a02dcc930769644f5a4589d61d",

  roomGenerator:
    "43ded7e2e5e70618bdebf906f83aac5763b9c0c635da1e0dfcb7be4358994002",

  roomFactory:
    "335ffa15045bf91723a725b730bd3ff8cb88c730e89ee3a67b632a3ac3aaf228",

  join:
    "9e7d4db59339d2bf74ea51bc864970ac25c8960f1e5dd02a0f43482505597159",

  start:
    "88aec0265d1371a67b22d8da95fae1f90521b026ab68a1c0caf64c01a1b04e33",

  roomHelpers:
    "094ddacb4461c0c86442aceb669e874de37aa1d308700da7762797007c7dabc0",

  safeName:
    "d6c0dcf4c60a6125b2a525cba4aeb87e1d88f7e474a564a6da42565d2d1c1ff7",

  blockGuard:
    "94355ddfb9f263826012445d2b6e048d1f14bf70bef0aa8e0181312d924c725a"

});

const originalNetwork = Object.freeze({

  connect: net.Socket.prototype.connect,

  listen: net.Server.prototype.listen

});

const checks = [];

let phase = "START";

let program = null;

let programSha = null;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[HOST SOCKET LIFECYCLE]",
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

  const occurrences =
    source.split(before).length - 1;

  if (occurrences !== 1) {

    console.error(JSON.stringify({

      status: "HOST_LIFECYCLE_ANCHOR_MISMATCH",

      phase,

      anchorSha256: hash(before),

      anchorBytes:
        Buffer.byteLength(before),

      expectedOccurrences: 1,

      actualOccurrences: occurrences

    }, null, 2));

    throw Object.assign(

      new Error("OVERLAY_ANCHOR_CHANGED"),

      {
        code: "OVERLAY_ANCHOR_CHANGED"
      }

    );

  }

  return source.replace(

    before,

    () => after

  );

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

  assert.ok(b > a);

  const result = source.slice(a, b);

  assert.equal(
    hash(result),
    PIN[name],
    "SECTION_FINGERPRINT_CHANGED:" + name
  );

  return result;

}

function verifyNetwork() {

  assert.equal(
    net.Socket.prototype.connect,
    originalNetwork.connect
  );

  assert.equal(
    net.Server.prototype.listen,
    originalNetwork.listen
  );

}

/* ==========================================
   SOURCE PREPARATION
========================================== */

function prepareLifecycle(hostProgram) {

  phase = "LIFECYCLE_SOURCE";

  assert.equal(
    hash(hostProgram),
    PIN.hostProgram
  );

  const source = pinned("server.js");

  const generate = section(

    source,
    "roomGenerate",

    'socket.on("room-generate-id", async (_, cb) => {',

    'socket.on(\n  "private-room:unlock",'

  );

  const generator = section(

    source,
    "roomGenerator",

    "function cleanupAutoRoomReservations() {",

    "/* AUTOMATIC CLEANUP */"

  );

  const factory = section(

    source,
    "roomFactory",

    "function getRoom(roomId) {",

    "const SFU_URL ="

  );

  const helpers = section(

    source,
    "roomHelpers",

    "function normRoomId(",

    "function getRoom("

  );

  const safeName = section(

    source,
    "safeName",

    "function safeName(",

    "function roomGiftTop("

  );

  const blockGuard = section(

    source,
    "blockGuard",

    "function blockIfLocked(socket) {",

    'if(socket.data.uid?.startsWith("guest_"))'

  );

  const join = section(

    source,
    "join",

    'socket.on("join-room", async (data = {}) => {',

    'socket.on(\n  "sfu:camera-facing",'

  );

  let start = section(

    source,
    "start",

    'socket.on("live-start", ({ roomId }) => {',

    'socket.on("live-stop"'

  );

  /*
   * Existing-room-only guard.
   * Never create a room through live-start.
   */

  start = once(

    start,

    `socket.on("live-start", ({ roomId }) => {
  if (!roomId) return;

  const room = getRoom(roomId);
  if (!room) return;`,

    `socket.on("live-start", (data = {}) => {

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
    lspVerifiedSocketIdentity(socket);

  if (

    !identity ||

    !socket.connected ||

    socket.data.uid !== identity.uid ||

    room.ownerUid !== identity.uid ||

    socket.data.roomId !== roomId ||

    socket.data.role !== "broadcaster" ||

    !socket.rooms.has(roomId) ||

    lspLife.state !== "ready" ||

    LSP_MAINTENANCE ||

    lspDeletionRunning ||

    !lspSqlAccountReady() ||

    !lspSocialRuntimeReady()

  ) {

    socket.emit("room-error", {
      reason: "unauthorized_host"
    });

    return;

  }`

  );

  program = once(

    hostProgram,

    "return lspReadLiveJoinAccount;",

    [

      helpers,
      factory,
      generator,
      safeName,
      blockGuard,
      generate,
      join,
      start,

      "return lspReadLiveJoinAccount;"

    ].join("\n")

  );

  vm.compileFunction(program);

  programSha = hash(program);

  console.log(

    "[HOST LIFECYCLE GENERATED SOURCE SHA256]",

    programSha

  );

  if (LIFECYCLE_SOURCE_PIN !== null) {

    assert.equal(
      programSha,
      LIFECYCLE_SOURCE_PIN
    );

    console.log(
      "[HOST LIFECYCLE GENERATED PIN] VERIFIED"
    );

  }

  if (process.argv[2] === "--baseline") {

    assert.ok(
      LIFECYCLE_SOURCE_PIN,
      "LIFECYCLE_SOURCE_PIN_REQUIRED"
    );

  }

  require.resolve("socket.io");

  require.resolve("socket.io-client");

  verifyNetwork();

}

/* ==========================================
   CLIENT EVENT HELPER
========================================== */

function waitEvent(socket, names, action) {

  return new Promise((resolve, reject) => {

    const handlers = new Map();

    function cleanup() {

      clearTimeout(timer);

      for (const [name, handler] of handlers) {

        socket.off(name, handler);

      }

    }

    const timer = setTimeout(() => {

      cleanup();

      reject(new Error("LIFECYCLE_EVENT_TIMEOUT"));

    }, 5000);

    for (const name of names) {

      const handler = data => {

        cleanup();

        resolve({ name, data });

      };

      handlers.set(name, handler);

      socket.once(name, handler);

    }

    try {

      action();

    } catch (error) {

      cleanup();

      reject(error);

    }

  });

}

/* ==========================================
   ACTUAL SOCKET TRANSPORT
========================================== */

async function runLifecycle({

  sessions,
  reader,
  profiles,
  social,
  publicProfiles,
  accounts

}) {

  phase = "ACTUAL_SOCKET_RUNTIME";

  verifyNetwork();

  assert.equal(
    hash(program),
    LIFECYCLE_SOURCE_PIN
  );

  const { Server } = require("socket.io");

  const { io: connect } =
    require("socket.io-client");

  await sessions.refresh();

  await social.refresh();

  const uids = [...accounts.keys()];

  assert.equal(uids.length, 7);

  assert.ok(uids.every(

    uid => /^runtime-v6-[a-f0-9]{32}$/
      .test(uid)

  ));

  const activeUids = uids.filter(

    uid => sessions.get(uid)?.blocked === false

  );

  assert.ok(activeUids.length >= 2);

  const hostUid = activeUids[0];

  const otherUid = activeUids[1];

  const rooms = new Map();

  const reservations = new Map();

  const tickets = new Map();

  const identities = new WeakMap();

  const clients = new Set();

  const tombstones = new Set();

  const pending = new Set();

  const coinUpdateUids = [];

  const unexpected = [];

  let jsonReads = 0;

  let directoryReads = 0;

  let walletReads = 0;

  let lobbyUpdates = 0;

  function forbidden() {

    unexpected.push("OUT_OF_SCOPE_DEPENDENCY");

    throw new Error(
      "OUT_OF_SCOPE_DEPENDENCY"
    );

  }

  function ready() {

    return (

      sessions.stats().ready === true &&

      profiles.stats().ready === true &&

      social.stats().ready === true

    );

  }

  const server = http.createServer(

    (_req, res) => {

      res.writeHead(404);

      res.end();

    }

  );

  const io = new Server(server, {

    serveClient: false,

    transports: ["websocket"],

    allowRequest(req, callback) {

      callback(

        null,

        req.socket.remoteAddress ===
          "127.0.0.1"

      );

    }

  });

  /* ========================================
     SYNTHETIC TEST IDENTITY BINDING

     Real SQL account state.
     Not production authentication.
  ======================================== */

  io.use((socket, next) => {

    const ticket =
      socket.handshake.auth?.ticket;

    const grant = tickets.get(ticket);

    if (!grant) {

      return next(
        new Error("LAB_TICKET_REQUIRED")
      );

    }

    tickets.delete(ticket);

    const account =
      sessions.get(grant.uid);

    if (!account || account.blocked) {

      return next(
        new Error("LAB_ACCOUNT_UNAVAILABLE")
      );

    }

    const identity = Object.freeze({

      uid: grant.uid,

      sessionId: crypto.randomUUID(),

      authVersion: account.authVersion

    });

    identities.set(socket, identity);

    grant.serverSocket = socket;

    Object.assign(socket.data, {

      authenticated: true,

      uid: identity.uid,

      sessionId: identity.sessionId,

      role: "user",

      accountRole: "user"

    });

    next();

  });

  io.on("connection", socket => {

    const deps = {

      socket,

      rooms,

      io,

      crypto,

      autoRoomReservations: reservations,

      AUTO_ROOM_ID_TTL: 60000,

      lspLife: {
        state: "ready"
      },

      LSP_MAINTENANCE: false,

      lspDeletionRunning: false,

      lspDeletionTombstones: tombstones,

      lspSqlAuthMutationPending: pending,

      lspLoginDeletionBlocked:

        uid => tombstones.has(uid),

      lspGameHistorySqlRequested:
        () => true,

      lspSocialSqlRequested:
        () => true,

      lspSqlAccountReady: ready,

      lspSocialRuntimeReady: ready,

      lspProfileProvider: profiles,

      securityAuth: {

        getSocketIdentity(s) {

          const identity = identities.get(s);

          if (!identity || !s.connected) {

            return null;

          }

          const account =
            sessions.get(identity.uid);

          if (

            !account ||

            account.blocked ||

            account.authVersion !==
              identity.authVersion

          ) return null;

          return identity;

        }

      },

      async lspReadSqlGiftAccounts(requested) {

        const result = new Map();

        for (const uid of requested) {

          const account = sessions.get(uid);

          if (account && !account.blocked) {

            result.set(uid, {

              auth_version:
                account.authVersion

            });

          }

        }

        return result;

      },

      getSqlAccountReader() {

        return {

          async readDirectory() {

            directoryReads++;

            return reader.readDirectory();

          },

          async readOwnWallet(uid, version) {

            walletReads++;

            return reader.readOwnWallet(
              uid,
              version
            );

          }

        };

      },

      loadUsers() {

        jsonReads++;

        throw new Error(
          "USERS_JSON_ACCESS_DENIED"
        );

      },

      emitCoinUpdate(uid) {

        coinUpdateUids.push(uid);

      },

      emitViewerCount() {},

      emitLobbyUpdate() {

        lobbyUpdates++;

      },

      /*
       * Viewer access belongs to the next
       * dedicated lifecycle/access suite.
       *
       * Any unexpected invocation fails.
       */

      canAccessLiveRoomById: forbidden,

      rejectFriendLiveAccess: forbidden,

      canSocketAccessPrivateRoom: forbidden,

      rejectPrivateRoomAccess: forbidden,

      clampInt: forbidden

    };

    const register = vm.compileFunction(

      program,

      Object.keys(deps)

    );

    register(...Object.values(deps));

  });

  let endpoint;

  async function openClient(uid) {

    const grant = { uid };

    const ticket = crypto.randomUUID();

    tickets.set(ticket, grant);

    const client = connect(endpoint, {

      autoConnect: false,

      forceNew: true,

      reconnection: false,

      transports: ["websocket"],

      auth: { ticket },

      timeout: 5000

    });

    clients.add(client);

    const result = await waitEvent(

      client,

      ["connect", "connect_error"],

      () => client.connect()

    );

    assert.equal(result.name, "connect");

    assert.ok(grant.serverSocket);

    return {

      client,

      serverSocket: grant.serverSocket

    };

  }

  async function generate(client) {

    return client.timeout(5000).emitWithAck(

      "room-generate-id",

      {}

    );

  }

  async function join(client, roomId, spoof = {}) {

    return waitEvent(

      client,

      ["room-viewers", "room-error"],

      () => client.emit("join-room", {

        roomId,

        role: "broadcaster",

        ...spoof

      })

    );

  }

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(

        0,

        "127.0.0.1",

        resolve

      );

    });

    const address = server.address();

    assert.equal(

      address.address,

      "127.0.0.1"

    );

    endpoint =
      "http://127.0.0.1:" + address.port;

    const host = await openClient(hostUid);

    const other = await openClient(otherUid);

    assert.ok(
      host.client.connected &&
      other.client.connected
    );

    /* ======================================
       CHECK 01 — SERVER ROOM RESERVATION
    ====================================== */

    phase = "ROOM_GENERATION";

    const first = await generate(host.client);

    assert.equal(first.ok, true);

    assert.match(
      first.roomId,
      /^[0-9]{6}$/
    );

    const roomId = first.roomId;

    assert.equal(

      reservations.get(roomId)?.uid,

      hostUid

    );

    const repeated = await generate(host.client);

    assert.equal(repeated.ok, true);

    assert.equal(repeated.roomId, roomId);

    assert.equal(rooms.size, 0);

    pass("ACTUAL_SOCKET_ROOM_RESERVATION");

    /* ======================================
       CHECK 02 — RESERVATION OWNERSHIP
    ====================================== */

    phase = "RESERVATION_OWNERSHIP";

    const stolen = await join(

      other.client,

      roomId,

      { uid: hostUid }

    );

    assert.equal(stolen.name, "room-error");

    assert.equal(

      stolen.data.reason,

      "invalid_room_id"

    );

    assert.equal(rooms.size, 0);

    assert.equal(

      reservations.get(roomId)?.uid,

      hostUid

    );

    pass("FOREIGN_RESERVATION_DENIED");

    /* ======================================
       CHECK 03 — ACTUAL SQL HOST JOIN
    ====================================== */

    phase = "SQL_HOST_JOIN";

    const expectedWallet =
      await reader.readOwnWallet(

        hostUid,

        sessions.get(hostUid).authVersion

      );

    assert.ok(expectedWallet);

    const joined = await join(

      host.client,

      roomId,

      {

        uid: otherUid,

        level: 999999,

        coins: 999999999,

        name: "Spoofed Host"

      }

    );

    assert.equal(joined.name, "room-viewers");

    const room = rooms.get(roomId);

    assert.ok(room);

    assert.equal(room.ownerUid, hostUid);

    assert.equal(

      room.broadcasterId,

      host.serverSocket.id

    );

    assert.equal(

      room.hostProfile.uid,

      hostUid

    );

    assert.equal(

      room.hostProfile.level,

      publicProfiles.get(hostUid).level

    );

    assert.equal(

      room.hostProfile.name,

      String(

        profiles.get(hostUid).name || "Host"

      ).trim().slice(0, 20)

    );

    assert.equal(

      host.serverSocket.data.coins,

      expectedWallet.coins

    );

    assert.ok(
      host.serverSocket.rooms.has(roomId)
    );

    assert.equal(

      reservations.has(roomId),

      false

    );

    assert.ok(
      coinUpdateUids.includes(hostUid)
    );

    pass("ACTUAL_SOCKET_SQL_HOST_JOIN");

    /* ======================================
       CHECK 04 — ACTIVE HOST PROTECTION
    ====================================== */

    phase = "ACTIVE_HOST_PROTECTION";

    const duplicate =
      await openClient(hostUid);

    const denied = await join(

      duplicate.client,

      roomId

    );

    assert.equal(denied.name, "room-error");

    assert.equal(

      room.broadcasterId,

      host.serverSocket.id

    );

    assert.equal(

      duplicate.serverSocket.rooms.has(roomId),

      false

    );

    pass("SECOND_HOST_CONNECTION_DENIED");

    /* ======================================
       CHECK 05 — HOST PROFILE TRANSPORT
    ====================================== */

    phase = "HOST_PROFILE_TRANSPORT";

    const profileEvent = await waitEvent(

      host.client,

      ["host-profile-sync"],

      () => host.client.emit(

        "host-profile-update",

        {

          roomId,

          uid: otherUid,

          level: 999999,

          coins: 999999999

        }

      )

    );

    assert.equal(

      profileEvent.data.uid,

      hostUid

    );

    assert.equal(

      profileEvent.data.level,

      publicProfiles.get(hostUid).level

    );

    assert.equal(

      Object.hasOwn(
        profileEvent.data,
        "coins"
      ),

      false

    );

    pass("ACTUAL_HOST_PROFILE_SYNC");

    /* ======================================
       CHECK 06 — LIVE START ACCESS
    ====================================== */

    phase = "LIVE_START_ACCESS";

    const beforeRooms = rooms.size;

    let missing = "000000";

    while (rooms.has(missing)) {

      missing += "0";

    }

    const nonexistent = await waitEvent(

      other.client,

      ["room-error"],

      () => other.client.emit(

        "live-start",

        { roomId: missing }

      )

    );

    assert.equal(

      nonexistent.data.reason,

      "room_not_found"

    );

    assert.equal(rooms.size, beforeRooms);

    const unauthorized = await waitEvent(

      other.client,

      ["room-error"],

      () => other.client.emit(

        "live-start",

        { roomId }

      )

    );

    assert.equal(

      unauthorized.data.reason,

      "unauthorized_host"

    );

    assert.equal(room.liveStartTs, null);

    pass("UNAUTHORIZED_LIVE_START_DENIED");

    /* ======================================
       CHECK 07 — LIVE START IDEMPOTENCY
    ====================================== */

    phase = "LIVE_START_IDEMPOTENCY";

    const started = await waitEvent(

      host.client,

      ["sfu:chat:live-state"],

      () => host.client.emit(

        "live-start",

        { roomId }

      )

    );

    assert.equal(started.data.live, true);

    assert.ok(

      Number.isSafeInteger(room.liveStartTs)

    );

    const originalStart = room.liveStartTs;

    const policyId = room.sfuPolicyMessageId;

    assert.ok(policyId);

    assert.equal(room.sfuComments.length, 1);

    const repeatedStart = await waitEvent(

      host.client,

      ["sfu:chat:live-state"],

      () => host.client.emit(

        "live-start",

        { roomId }

      )

    );

    assert.equal(repeatedStart.data.live, true);

    assert.equal(room.liveStartTs, originalStart);

    assert.equal(room.sfuPolicyMessageId, policyId);

    assert.equal(room.sfuComments.length, 1);

    pass("ACTUAL_LIVE_START_IDEMPOTENCY");

    /* ======================================
       CHECK 08 — REVOKED HOST IDENTITY
    ====================================== */

    phase = "REVOKED_HOST_IDENTITY";

    identities.delete(host.serverSocket);

    const revoked = await waitEvent(

      host.client,

      ["room-error"],

      () => host.client.emit(

        "live-start",

        { roomId }

      )

    );

    assert.equal(

      revoked.data.reason,

      "unauthorized_host"

    );

    assert.equal(room.liveStartTs, originalStart);

    pass("REVOKED_HOST_START_DENIED");

    /* ======================================
       CHECK 09 — ZERO JSON ACCESS
    ====================================== */

    phase = "ZERO_JSON_DEPENDENCY";

    assert.equal(jsonReads, 0);

    assert.equal(unexpected.length, 0);

    assert.ok(directoryReads > 0);

    assert.ok(walletReads > 0);

    assert.ok(lobbyUpdates > 0);

    assert.equal(rooms.size, 1);

    pass("HOST_LIFECYCLE_ZERO_JSON_ACCESS");

    console.log(JSON.stringify({

      actualSocketTransport: true,

      actualSqlProviders: true,

      syntheticIdentityBinding: true,

      roomGenerationVerified: true,

      hostJoinVerified: true,

      hostProfileTransportVerified: true,

      liveStartVerified: true,

      directoryReads,

      walletReads,

      jsonReads,

      unexpectedDependencies:
        unexpected.length,

      reconnectTested: false,

      disconnectCleanupTested: false,

      liveStopTested: false

    }, null, 2));

  } finally {

    for (const client of clients) {

      client.disconnect();

    }

    await new Promise(resolve => {

      io.close(resolve);

    });

    tickets.clear();

    reservations.clear();

    rooms.clear();

    assert.equal(server.listening, false);

    verifyNetwork();

  }

}

/* ==========================================
   FINAL REPORT

   Only after inherited reconciliation.
========================================== */

function finishLifecycle() {

  const offline = process.argv[2] === "--check";

  if (offline) {

    assert.ok(program);

    pass("PINNED_LIFECYCLE_SOURCE_COMPOSITION");

  }

  assert.equal(

    checks.length,

    offline ? 1 : 9

  );

  console.log(JSON.stringify({

    version: VERSION,

    status: offline

      ? "PASS_HOST_LIFECYCLE_PREFLIGHT"

      : "PASS_ACTUAL_HOST_SOCKET_LIFECYCLE",

    passed: checks.length,

    expected: offline ? 1 : 9,

    generatedSourceSha256: programSha,

    actualSocketTransport: !offline,

    actualSqlProviders: !offline,

    syntheticIdentityBinding: true,

    manifestUnchanged:
      offline ? null : true,

    evidenceUnchanged:
      offline ? null : true,

    providerTransactionRolledBack:
      offline ? null : true,

    fullApplicationBoot: false,

    actualWriterEnabled: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}

/* ==========================================
   INHERITED HOST PROFILE LAB OVERLAY
========================================== */

function main() {

  assert.equal(process.argv.length, 3);

  assert.ok(

    ["--check", "--baseline"]
      .includes(process.argv[2])

  );

  assert.equal(

    process.env.RENDER_SERVICE_NAME,

    "lsp-application-lab-v22"

  );

  assert.equal(

    process.env.RENDER_SERVICE_TYPE,

    "worker"

  );

  assert.equal(

    process.env.RENDER_GIT_BRANCH,

    "lsp-application-lab-v22"

  );

  assert.equal(

    process.env.LSP_APPLICATION_LAB,

    "V22_RENDER_ISOLATED"

  );

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY,

    "JSON"

  );

  assert.equal(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "false"

  );

  assert.equal(

    process.env.LSP_PG_REQUIRED_MANIFEST,

    "10"

  );

  let source = pinned(HOST_LAB);

  source = once(

    source,

    "  prepareProgram();",

    `  prepareProgram();
  module.prepareLifecycle(program);`

  );

  source = once(

    source,

    "return await runHostProfileTests(args);",

    `await runHostProfileTests(args);
        return await module.runLifecycle(args);`

  );

  source = once(

    source,

    "m.finishHostProfileLab = finish;",

    `m.finishHostProfileLab = () => {
      finish();
      module.finishLifecycle();
    };`

  );

  new vm.Script(Module.wrap(source));

  const filename =

    path.join(__dirname, HOST_LAB);

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.prepareLifecycle = prepareLifecycle;

  m.runLifecycle = async args => {

    try {

      return await runLifecycle(args);

    } catch (error) {

      console.error(JSON.stringify({

        status: "HOST_LIFECYCLE_STOPPED",

        phase,

        completedChecks: checks,

        automaticRetryAllowed: false,

        evidenceMustBePreserved: true

      }, null, 2));

      throw error;

    }

  };

  m.finishLifecycle = finishLifecycle;

  m._compile(source, filename);

}

try {

  main();

} catch {

  console.error(JSON.stringify({

    version: VERSION,

    status: "HOST_LIFECYCLE_PREFLIGHT_STOPPED",

    phase,

    completedChecks: checks,

    automaticRetryAllowed: false,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

}
