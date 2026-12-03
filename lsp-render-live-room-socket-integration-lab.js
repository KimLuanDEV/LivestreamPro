"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3A

   ACTUAL SOCKET.IO VIEWER INTEGRATION
   POSTGRESQL READ-ONLY PROVIDERS

   LOOPBACK ONLY
   NO FULL APPLICATION BOOT
   NO PRODUCTION WRITER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");
const http = require("node:http");


const net = require("node:net");

const { spawnSync } =
  require("node:child_process");

const SOCKET_SOURCE_PIN =
  "0606cedfef0e5ea7330d763c4900978a60be62ba704f0af707e8ff244a214eb8";

const originalNetwork = Object.freeze({

  connect: net.Socket.prototype.connect,

  listen: net.Server.prototype.listen

});


const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3A";

const PROVIDER =
  "lsp-render-live-room-readonly-provider-lab.js";

const COMPOSITION =
  "lsp-render-live-room-runtime-composition-lab.js";

const WIRING =
  "lsp-render-gift-pk-controller-wiring-lab.js";

const PIN = Object.freeze({

  [PROVIDER]:
    "18b0dc8743c923a83d3280c51dd29948ee0ce517bda42af110cd8c309e21bf79",

  [COMPOSITION]:
    "9898790691785e778e8b5e7df3185fa2490bda7402db226cade508d6418a9428",

  [WIRING]:
    "d088eac9c7b8543dd27529d4754ff9546b9a917a7534f25d3ff2589cb71afcb1",

  application:
    "7324c712d3f4514341837f41fd856381eee8c4fe45cc31c829826a66662c9da1",

  viewer:
    "5e29ef5f1589ce8a28e6a45fbccb97ea7381ace5c6cf5669338e1b5ace892796"

});

const checks = [];

let sourceProgram = null;

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");


function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[LIVE ROOM SOCKET]",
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

      status: "OVERLAY_ANCHOR_MISMATCH",

      anchor: before,

      expectedOccurrences: 1,

      actualOccurrences: occurrences

    }, null, 2));

    throw Object.assign(

      new Error("OVERLAY_ANCHOR_CHANGED"),

      { code: "OVERLAY_ANCHOR_CHANGED" }

    );

  }

  return source.replace(
    before,
    () => after
  );

}

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2,
    "SECTION_NOT_UNIQUE:" + start
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}


/* ==========================================
   ACTUAL COMPOSED APPLICATION SOURCE
========================================== */

function prepareSocketSource() {

  pinned(COMPOSITION);
  pinned(WIRING);

  const composition = require(
    "./" + COMPOSITION
  );

  const wiring = require(
    "./" + WIRING
  );

  const loaded = wiring.loadFoundation();

  const application = composition.compose(
    loaded.contracts.bridge.application
  );

  assert.equal(
    hash(application),
    PIN.application
  );

  const viewer = section(

    application,

    'socket.on("viewer-join", async (data = {}) => {',

    'socket.on("viewer-mini-mode"'

  );

  assert.equal(hash(viewer), PIN.viewer);

  const parts = [

    [
      "async function lspReadLiveJoinAccount(",
      'socket.on("room-generate-id"'
    ],

    [
      "function canAccessLiveRoomById(",
      "function canAccessFriendLiveRoom("
    ],

    [
      "function lspVerifiedSocketIdentity(",
      "function getVerifiedTransferUid("
    ],

    [
      "async function lspGameHistoryAccountValid(",
      "async function lspReadSqlGameHistory("
    ],

    [
      "function lspGetSqlSocialAccount(",
      "function lspCanViewSqlSocialPost("
    ],

    [
      "function normRoomId(",
      "function getRoom("
    ],

    [
      "function safeName(",
      "function roomGiftTop("
    ],

    [
      "function normalizeAvatar(",
      "const LSP_IMAGE_TYPES"
    ],

    [
      "function rejectFriendLiveAccess(",
      "function getLobbyList("
    ],

    [
      "function emitFullViewerList(",
      "function emitViewerCount("
    ]

  ];

  sourceProgram =

    parts.map(

      ([start, end]) =>
        section(application, start, end)

    ).join("\n") +

    "\n" +

    viewer;

  /*
   * Syntax compilation only.
   * No server.js execution.
   */

  vm.compileFunction(sourceProgram);

/* ==========================================
   DEFER SOCKET TRANSPORT MODULE LOADING
   UNTIL POSTGRESQL BASELINE IS VERIFIED
========================================== */

for (const name of [

  "socket.io",

  "socket.io-client"

]) {

  const resolved = require.resolve(name);

  assert.equal(
    typeof resolved,
    "string"
  );

  console.log(

    "[SOCKET DEPENDENCY RESOLVED]",

    name,

    "PASS"

  );

}

  console.log(
    "[SOCKET SOURCE SHA256]",
    hash(sourceProgram)
  );

}


/* ==========================================
   OFFLINE SOURCE PROCESS ISOLATION

   Do not load inherited offline controllers
   inside the PostgreSQL parent process.
========================================== */

function assertParentNetworkRestored() {

  assert.equal(

    net.Socket.prototype.connect,

    originalNetwork.connect,

    "PARENT_SOCKET_CONNECT_CHANGED"

  );

  assert.equal(

    net.Server.prototype.listen,

    originalNetwork.listen,

    "PARENT_SERVER_LISTEN_CHANGED"

  );

}


function prepareSocketLab() {

  assertParentNetworkRestored();

  const childEnv = {

    ...process.env

  };

  /*
   * Remove connection credentials from
   * the offline child environment.
   */

  for (const key of Object.keys(childEnv)) {

    if (

      /(?:DATABASE_URL|SQL_URL|RESTORE_URL)$/i
        .test(key) ||

      /PASSWORD|SECRET|TOKEN|API_KEY/i
        .test(key)

    ) {

      delete childEnv[key];

    }

  }

  delete childEnv.LSP_GIFT_PK_LAB_WRITER_ENABLED;

  delete childEnv.NODE_OPTIONS;

  delete childEnv.PGPASSFILE;
  delete childEnv.PGSERVICE;
  delete childEnv.PGSERVICEFILE;

  const child = spawnSync(

    process.execPath,

    [

      __filename,

      "--socket-source-only"

    ],

    {

      cwd: __dirname,

      env: childEnv,

      encoding: "utf8",

      timeout: 120000,

      maxBuffer: 16 * 1024 * 1024,

      windowsHide: true

    }

  );

  if (

    child.error ||

    child.signal ||

    child.status !== 0

  ) {

    console.error(JSON.stringify({

      status: "OFFLINE_SOURCE_CHILD_FAILED",

      exitCode: child.status,

      signal: child.signal || null,

      code: child.error?.code || null

    }, null, 2));

    throw new Error(
      "OFFLINE_SOURCE_CHILD_FAILED"
    );

  }

  const marker = "[SOCKET SOURCE PAYLOAD] ";

  const payloads = String(child.stdout || "")

    .split(/\r?\n/)

    .filter(line => line.startsWith(marker));

  assert.equal(

    payloads.length,

    1,

    "INVALID_SOCKET_SOURCE_CHILD_PAYLOAD"

  );

  const payload = JSON.parse(

    payloads[0].slice(marker.length)

  );

  assert.equal(

    payload.sha256,

    SOCKET_SOURCE_PIN

  );

  assert.equal(

    typeof payload.sourceBase64,

    "string"

  );

  const bytes = Buffer.from(

    payload.sourceBase64,

    "base64"

  );

  assert.ok(

    bytes.length > 0 &&

    bytes.length <= 4 * 1024 * 1024

  );

  assert.equal(

    hash(bytes),

    SOCKET_SOURCE_PIN,

    "CHILD_SOCKET_SOURCE_CHANGED"

  );

  sourceProgram = bytes.toString("utf8");

  vm.compileFunction(sourceProgram);

  assertParentNetworkRestored();

  console.log(

    "[OFFLINE SOURCE CHILD] PASS"

  );

  console.log(

    "[SOCKET SOURCE SHA256]",

    hash(sourceProgram)

  );

  console.log(

    "[PARENT NETWORK RESTORATION] PASS"

  );

}


/* ==========================================
   CHILD ENTRYPOINT

   Source compilation only.
   No PostgreSQL or application startup.
========================================== */

function runSocketSourceChild() {

  for (const key of [

    "RESTORE_URL",

    "LAB_SQL_URL",

    "LSP_DATABASE_URL",

    "DATABASE_URL",

    "LSP_RUNTIME_WRITER_PASSWORD",

    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(

      process.env[key],

      undefined,

      "OFFLINE_CHILD_SECRET_DENIED"

    );

  }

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

  /*
   * Network remains denied for this child.
   * No restoration is needed before exit.
   */

  function offlineDenied() {

    throw new Error(
      "SOCKET_SOURCE_CHILD_NETWORK_DENIED"
    );

  }

  net.Socket.prototype.connect =
    offlineDenied;

  net.Server.prototype.listen =
    offlineDenied;

  /*
   * Existing source loaders use --check
   * for their offline contracts.
   */

  process.argv[2] = "--check";

  prepareSocketSource();

  assert.equal(

    hash(sourceProgram),

    SOCKET_SOURCE_PIN

  );

  console.log(

    "[SOCKET SOURCE PAYLOAD] " +

    JSON.stringify({

      sha256: hash(sourceProgram),

      sourceBase64: Buffer.from(

        sourceProgram,

        "utf8"

      ).toString("base64")

    })

  );

}

/* ==========================================
   CLIENT EVENT WAITING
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

      reject(new Error("SOCKET_EVENT_TIMEOUT"));

    }, 2200);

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
   ACTUAL SOCKET.IO + SQL PROVIDERS
========================================== */

async function runSocketIntegration({

  sessions,
  reader,
  profiles,
  social,
  publicProfiles,
  accounts

}) {

  assert.ok(sourceProgram);

  assertParentNetworkRestored();

assert.equal(

  hash(sourceProgram),

  SOCKET_SOURCE_PIN

);

console.log(

  "[SOCKET RUNTIME NETWORK GUARD] PASS"

);

  const { Server } = require("socket.io");

  const { io: connect } =
    require("socket.io-client");

  const uids = [...accounts.keys()];

  const viewerUid =
    "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

  assert.ok(accounts.has(viewerUid));

  assert.ok(uids.every(

    uid => /^runtime-v6-[a-f0-9]{32}$/
      .test(uid)

  ));

  await sessions.refresh();
  await social.refresh();

  const hostUid = uids.find(uid => {

    if (uid === viewerUid) return false;

    const account = sessions.get(uid);

    const relation = social.getRelationship(
      viewerUid,
      uid
    );

    return (

      account?.blocked === false &&

      relation &&

      !relation.blockedByViewer &&

      !relation.blockedByTarget

    );

  });

  assert.ok(
    hostUid,
    "NO_ELIGIBLE_SYNTHETIC_HOST"
  );

  const ROOM_ID = "912345";

  const rooms = new Map();

  const identities = new WeakMap();

  const tickets = new Map();

  const clients = new Set();

  const authPending = new Set();

  const tombstones = new Set();

  let jsonReads = 0;
  let walletReads = 0;
  let afterWallet = null;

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

        req.socket.remoteAddress === "127.0.0.1"

      );

    }

  });

  /*
   * Scoped readiness for this extracted
   * handler only, not the production app.
   */

  function readReady() {

    return (

      sessions.stats().ready === true &&

      profiles.stats().ready === true &&

      social.stats().ready === true

    );

  }

  const profileProjection = Object.freeze({

    get(uid) {

      const profile = profiles.get(uid);

      const directory = publicProfiles.get(uid);

      const account = sessions.get(uid);

      if (

        !profile ||
        !directory ||
        !account ||
        account.blocked

      ) return null;

      return Object.freeze({

        ...profile,

        level: directory.level,

        verified: directory.verified,

        accountBlocked: account.blocked

      });

    }

  });

  const accountReader = Object.freeze({

    async readOwnWallet(uid, authVersion) {

      walletReads++;

      const result = await reader.readOwnWallet(

        uid,

        authVersion

      );

      if (afterWallet) {

        await afterWallet();

      }

      return result;

    }

  });

  /*
   * Test-only handshake ticket.
   * No real password, cookie or trusted token.
   */

  io.use((socket, next) => {

    const ticket = socket.handshake.auth?.ticket;

    const grant = tickets.get(ticket);

    if (!grant) {

      return next(
        new Error("LAB_TICKET_REQUIRED")
      );

    }

    tickets.delete(ticket);

    grant.serverSocket = socket;

    if (grant.authenticated) {

      identities.set(socket, grant.identity);

      Object.assign(socket.data, {

        authenticated: true,

        uid: grant.identity.uid,

        sessionId: grant.identity.sessionId,

        accountRole: "user",

        role: "user"

      });

    } else {

      socket.data.authenticated = false;

      socket.data.role = "guest";

    }

    next();

  });

  io.on("connection", socket => {

    const dependencies = {

      socket,
      rooms,
      io,

      MAX_VIEWERS: 2,

      DEFAULT_AVATAR: "/icons/icon-192.png",

      LEGACY_DEFAULT_AVATAR:
        "/assets/default-cover.png",

      R2_PUBLIC_URL: "",

      lspLife: {
        state: "ready"
      },

      LSP_MAINTENANCE: false,

      lspDeletionRunning: false,

      lspDeletionTombstones: tombstones,

      lspSqlAuthMutationPending: authPending,

      lspLoginDeletionBlocked:
        uid => tombstones.has(uid),

      lspValidLoginUid:
        uid => uids.includes(uid),

      lspGameHistorySqlRequested:
        () => true,

      lspSocialSqlRequested:
        () => true,

      lspSqlAccountReady: readReady,

      lspSocialRuntimeReady: readReady,

      lspProfileProvider: profileProjection,

      lspSqlSessionProvider: sessions,

      lspRelationshipProvider: social,

      securityAuth: {

        getSocketIdentity(s) {

          const identity = identities.get(s);

          if (!identity) return null;

          const latest = sessions.get(identity.uid);

          if (

            !latest ||
            latest.blocked ||
            latest.authVersion !== identity.authVersion

          ) return null;

          return identity;

        }

      },

      getSqlAccountReader:
        () => accountReader,

      /*
       * Adapt the account-validity dependency
       * to the verified session snapshot.
       * No Gift PK reader is invoked here.
       */

      async lspReadSqlGiftAccounts(requested) {

        const result = new Map();

        for (const uid of requested) {

          const account = sessions.get(uid);

          if (account && !account.blocked) {

            result.set(uid, {

              auth_version: account.authVersion

            });

          }

        }

        return result;

      },

      loadUsers() {

        jsonReads++;

        throw new Error(
          "USERS_JSON_ACCESS_DENIED"
        );

      },

      /*
       * Unrelated notification side effects
       * remain disabled in this scoped lab.
       */

      emitViewerCount() {},

      scheduleLobbyUpdate() {}

    };

    const register = vm.compileFunction(

      sourceProgram,

      Object.keys(dependencies)

    );

    register(
      ...Object.values(dependencies)
    );

  });


  /* ========================================
     ISOLATED TEST CASE EXECUTION
  ======================================== */

  async function exercise(mode, expectedEvent) {

    await sessions.refresh();
    await social.refresh();

    assert.equal(readReady(), true);

    const account = sessions.get(viewerUid);

    assert.equal(account.blocked, false);

    const wallet = await reader.readOwnWallet(

      viewerUid,

      account.authVersion

    );

    assert.ok(wallet);

    const profile =
      publicProfiles.get(viewerUid);

    const identity = Object.freeze({

      uid: viewerUid,

      sessionId: crypto.randomUUID(),

      authVersion: account.authVersion

    });

    const room = {

      ownerUid: hostUid,

      broadcasterId: "synthetic-host-socket",

      liveStartTs: Date.now(),

      streamReady: true,

      viewers: new Set(),

      viewerProfiles: new Map(),

      kickedViewers: new Set(),

      giftByUser: new Map(),

      privateAccess: new Map(),

      passwordHash: null

    };

    rooms.clear();

    rooms.set(ROOM_ID, room);

    const grant = {

      identity,

      authenticated: mode !== "unverified",

      serverSocket: null

    };

    const ticket =
      crypto.randomBytes(32).toString("hex");

    tickets.set(ticket, grant);

    const client = connect(

      "http://127.0.0.1:" +
        server.address().port,

      {

        auth: { ticket },

        transports: ["websocket"],

        autoConnect: false,

        reconnection: false,

        forceNew: true,

        timeout: 1800

      }

    );

    clients.add(client);

    try {

      const connected = await waitEvent(

        client,

        ["connect", "connect_error"],

        () => client.connect()

      );

      assert.equal(
        connected.name,
        "connect"
      );

      const s = grant.serverSocket;

      assert.ok(s?.connected);

      const beforeProfile = s.data.profile;

      if (

        mode === "private-denied" ||

        mode === "private-allowed"

      ) {

        room.passwordHash =
          "synthetic-private-fixture";

        if (mode === "private-allowed") {

          room.privateAccess.set(

            identity.sessionId,

            viewerUid

          );

        }

      }

      if (mode === "kicked") {

        room.kickedViewers.add(viewerUid);

      }

      if (mode === "capacity") {

        room.viewerProfiles.set("fixture-a", {});
        room.viewerProfiles.set("fixture-b", {});

      }

      if (mode === "room-replaced") {

        afterWallet = () => {

          rooms.set(
            ROOM_ID,
            { ...room }
          );

        };

      }

      if (mode === "session-changed") {

        afterWallet = () => {

          identities.set(s, {

            ...identity,

            sessionId: crypto.randomUUID()

          });

        };

      }

      const beforeReads = walletReads;

      const response = await waitEvent(

        client,

        [

          "viewer-list",

          "room-error",

          "room-full",

          "wait-host-stream",

          "sfu:viewer:kicked"

        ],

        () => client.emit("viewer-join", {

          roomId: ROOM_ID,

          profile: {

            uid: "forged-uid",

            name: "Forged Profile",

            level: 999999,

            coins: 999999999

          }

        })

      );

      assert.equal(
        response.name,
        expectedEvent
      );

      if (expectedEvent === "viewer-list") {

        const viewer =
          room.viewerProfiles.get(viewerUid);

        assert.ok(viewer);

        assert.equal(
          viewer.socketId,
          s.id
        );

        assert.equal(
          viewer.level,
          profile.level
        );

        assert.equal(
          viewer.coins,
          wallet.coins
        );

        assert.equal(

          viewer.name,

          String(

            profiles.get(viewerUid).name ||
            "Anonymous"

          ).trim().slice(0, 20)

        );

        assert.equal(

          room.viewerProfiles.has("forged-uid"),

          false

        );

        assert.equal(
          s.rooms.has(ROOM_ID),
          true
        );

        assert.equal(
          room.viewers.has(s.id),
          true
        );

        assert.equal(
          s.data.role,
          "viewer"
        );

        assert.equal(
          s.data.accountRole,
          "user"
        );

      } else {

        assert.equal(

          room.viewerProfiles.has(viewerUid),

          false

        );

        assert.equal(
          s.rooms.has(ROOM_ID),
          false
        );

        assert.equal(

          s.data.profile,

          beforeProfile

        );

        if (mode === "private-denied") {

          assert.equal(

            response.data.reason,

            "room_password_required"

          );

        }

      }

      assert.equal(

        walletReads - beforeReads,

        mode === "unverified" ? 0 : 1

      );

      assert.equal(

        s.data.lspLiveJoinPending === true,

        false

      );

      assert.equal(jsonReads, 0);

    } finally {

      afterWallet = null;

      client.disconnect();

      clients.delete(client);

      grant.serverSocket?.disconnect(true);

      tickets.delete(ticket);

    }

  }


  /* ========================================
     LOOPBACK TRANSPORT TEST SUITE
  ======================================== */

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(

        0,

        "127.0.0.1",

        resolve

      );

    });

    assert.equal(

      server.address().address,

      "127.0.0.1"

    );

    await exercise(
      "verified",
      "viewer-list"
    );

    pass("ACTUAL_SOCKET_SQL_VIEWER_PROJECTION");


    await exercise(
      "unverified",
      "room-error"
    );

    pass("ACTUAL_SOCKET_UNVERIFIED_DENIED");


    await exercise(
      "private-denied",
      "room-error"
    );

    await exercise(
      "private-allowed",
      "viewer-list"
    );

    pass("ACTUAL_SOCKET_PRIVATE_ROOM_ACCESS");


    await exercise(
      "kicked",
      "sfu:viewer:kicked"
    );

    await exercise(
      "capacity",
      "room-full"
    );

    pass("ACTUAL_SOCKET_KICK_AND_CAPACITY");


    await exercise(
      "room-replaced",
      "room-error"
    );

    pass("ACTUAL_SOCKET_ROOM_REPLACEMENT_DENIED");


    await exercise(
      "session-changed",
      "room-error"
    );

    pass("ACTUAL_SOCKET_SESSION_CHANGE_DENIED");

    assert.equal(checks.length, 6);

    assert.equal(jsonReads, 0);

    console.log(JSON.stringify({

      transport: "Socket.IO websocket",

      bindAddress: "127.0.0.1",

      actualSqlProviders: true,

      walletReads,

      jsonReads,

      sqlLevelProjection: true,

      syntheticIdentityBinding: true,

      fullApplicationBoot: false

    }, null, 2));

  } finally {

    for (const client of clients) {

      client.disconnect();

    }

    tickets.clear();

    rooms.clear();

    await new Promise(resolve => {

      io.close(resolve);

    });

  }

}


/* ==========================================
   FINAL REPORT

   Runs only after inherited manifest
   and evidence checks have passed.
========================================== */

function finishSocketLab() {

  const offline = process.argv[2] === "--check";

  if (offline) {

    assert.ok(sourceProgram);

    pass("PINNED_SOCKET_TRANSPORT_CONTRACT");

  }

  assert.equal(

    checks.length,

    offline ? 1 : 6

  );

  console.log(JSON.stringify({

    version: VERSION,

    status: offline

      ? "PASS_LIVE_ROOM_SOCKET_PREFLIGHT"

      : "PASS_ACTUAL_LIVE_ROOM_SOCKET_INTEGRATION",

    passed: checks.length,

    expected: offline ? 1 : 6,

    socketTransportTested: !offline,

    actualSqlProvidersTested: !offline,

    manifestUnchanged:
      offline ? null : true,

    evidenceUnchanged:
      offline ? null : true,

    fullApplicationBoot: false,

    productionSourceModified: false,

    actualWriterEnabled: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}


/* ==========================================
   PINNED PROVIDER OVERLAY

   Execute inside the inherited read-only
   provider transaction and recovery fences.
========================================== */

function start() {

  assert.equal(process.argv.length, 3);

  assert.ok(

    ["--check", "--baseline"]
      .includes(process.argv[2])

  );

  let source = pinned(PROVIDER);

  source = once(

    source,

    "  verifyInherited();",

    `  verifyInherited();

  module.prepareSocketLab();`

  );

  source = once(

    source,

    "    social.invalidate();",

    `    await module.runSocketIntegration({

      sessions,
      reader,
      profiles,
      social,
      publicProfiles,
      accounts

    });

    social.invalidate();`

  );

source = once(

  source,

  "\nmain().catch(error => {",

  `\nmain()
    .then(() => module.finishSocketLab())
    .catch(error => {`

);
  new vm.Script(Module.wrap(source));

  const filename =
    path.join(__dirname, PROVIDER);

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.prepareSocketLab = prepareSocketLab;

  m.runSocketIntegration = runSocketIntegration;

  m.finishSocketLab = finishSocketLab;

  m._compile(source, filename);

}


try {

  if (

    process.argv[2] ===

    "--socket-source-only"

  ) {

    runSocketSourceChild();

  } else {

    start();

  }

} catch (error) {

  console.error(

    "[LIVE ROOM SOCKET STOPPED]",

    error.code || error.name

  );

  process.exitCode = 1;

}