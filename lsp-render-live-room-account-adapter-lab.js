"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2A

   LIVE ROOM SQL ACCOUNT ADAPTER
   OFFLINE SOURCE & BEHAVIOR VERIFICATION

   NO APPLICATION BOOT
   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const {
  execFileSync
} = require("node:child_process");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2A";

const BASELINE =
  "lsp-render-live-room-baseline-lab.js";

const PIN = Object.freeze({

  baseline:
    "67080a1172ad906b0c2b64a22f0e1c2d191ba362318f973868dfa16b39798587",

  server:
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  viewer:
    "5f28c32cbaecfe4d82f894c563240ddab51d0b15a846a58ce7a1c17f562954c2",

  accountHelper:
    "96461acc17f8719d70d26549a1154bef55a6e19d49d5f51b6f32bbe964236b24"

});

const START =
  'socket.on("viewer-join", ({ roomId, profile }) => {';

const PATCHED_START =
  'socket.on("viewer-join", async (data = {}) => {';

const END =
  'socket.on("viewer-mini-mode"';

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
    "[LIVE ROOM ADAPTER]",
    name,
    "PASS"
  );

}


function readPinned(name, expected) {

  const bytes = fs.readFileSync(
    path.join(__dirname, name)
  );

  assert.equal(
    hash(bytes),
    expected,
    "SOURCE_PIN_CHANGED"
  );

  return bytes.toString("utf8");

}


function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2,
    "SOURCE_START_NOT_UNIQUE"
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}


function replaceOnce(source, before, after) {

  assert.equal(
    source.split(before).length,
    2,
    "SOURCE_ANCHOR_CHANGED"
  );

  return source.replace(
    before,
    () => after
  );

}


/* ==========================================
   INHERITED BASELINE GUARD

   Offline only.
   Do not count inherited checks again.
========================================== */

function verifyBaseline() {

  phase = "INHERITED_BASELINE";

  readPinned(
    BASELINE,
    PIN.baseline
  );

  execFileSync(

    process.execPath,

    [
      path.join(__dirname, BASELINE),
      "--check"
    ],

    {
      cwd: __dirname,
      env: process.env,
      stdio: "inherit",
      timeout: 30000
    }

  );

}


/* ==========================================
   SQL VIEWER JOIN SOURCE OVERLAY

   SQL authority never falls back to JSON.
   Preserve original legacy behavior.
========================================== */

function patchApplication(source) {

  const original = section(
    source,
    START,
    END
  );

  assert.equal(
    hash(original),
    PIN.viewer,
    "VIEWER_HANDLER_CHANGED"
  );

  const legacyStart =
    original.indexOf("const verifiedUid");

  const commonStart =
    original.indexOf(
      "  roomId = normRoomId(roomId);"
    );

  assert.ok(legacyStart > 0);
  assert.ok(commonStart > legacyStart);

  let legacy = original.slice(
    legacyStart,
    commonStart
  );

  legacy = replaceOnce(

    legacy,

    "const db = loadUsers();",

    "db = loadUsers();"

  );

  let common =
    original.slice(commonStart);

  /*
   * SQL socket profile is assigned only
   * after the original access checks pass.
   */

  common = replaceOnce(

    common,

    "  socket.join(roomId);",

    `  socket.join(roomId);

  if (sql) {

    socket.data.profile = profile;

  }`

  );

  const patched = `

socket.on("viewer-join", async (data = {}) => {

  let { roomId, profile } = data || {};

  const sql =

    lspGameHistorySqlRequested() ||
    lspSocialSqlRequested();

  let db;

  if (sql) {

    /*
     * Never allow mixed authority to reach
     * the legacy room access helper.
     */

    const identity =
      lspVerifiedSocketIdentity(socket);

    const deny = () =>
      rejectFriendLiveAccess(socket);

    if (

      !identity ||

      !socket.connected ||

      socket.data.authenticated !== true ||

      socket.data.uid !== identity.uid ||

      socket.data.sessionId !== identity.sessionId ||

      !lspSocialSqlRequested() ||

      !lspSqlAccountReady() ||

      !lspSocialRuntimeReady() ||

      lspLife.state !== "ready" ||

      LSP_MAINTENANCE ||

      lspDeletionRunning

    ) {

      deny();

      return;

    }

    /*
     * Share the existing join-room latch.
     * Prevent concurrent account resolution.
     */

    if (socket.data.lspLiveJoinPending) {
      return;
    }

    if (

      typeof roomId !== "string" &&
      typeof roomId !== "number"

    ) {

      deny();

      return;

    }

    roomId = normRoomId(roomId);

    if (!roomId) return;

    const beforeRoom = rooms.get(roomId);

    if (!beforeRoom) {

      socket.emit("room-error", {

        reason: "room_not_found",

        message:
          "This livestream is no longer available."

      });

      return;

    }

    /*
     * Prevent broadcaster role downgrade
     * through the viewer registration event.
     */

    if (beforeRoom.broadcasterId === socket.id) {

      deny();

      return;

    }

    const before = {

      ownerUid: beforeRoom.ownerUid,

      liveStartTs: beforeRoom.liveStartTs,

      broadcasterId: beforeRoom.broadcasterId,

      socketRoomId: socket.data.roomId,

      socketRole: socket.data.role

    };

    socket.data.lspLiveJoinPending = true;

    try {

      const account =
        await lspReadLiveJoinAccount(true);

      const latest =
        lspVerifiedSocketIdentity(socket);

      const current =
        rooms.get(roomId);

      if (

        !account?.profile ||

        account.sql !== true ||

        account.uid !== identity.uid ||

        account.profile.accountBlocked ||

        !latest ||

        !socket.connected ||

        socket.data.authenticated !== true ||

        socket.data.uid !== identity.uid ||

        socket.data.sessionId !== identity.sessionId ||

        latest.uid !== identity.uid ||

        latest.sessionId !== identity.sessionId ||

        latest.authVersion !== identity.authVersion ||

        !lspSocialSqlRequested() ||

        !lspSqlAccountReady() ||

        !lspSocialRuntimeReady() ||

        lspLife.state !== "ready" ||

        LSP_MAINTENANCE ||

        lspDeletionRunning ||

        lspLoginDeletionBlocked(identity.uid) ||

        current !== beforeRoom ||

        current.ownerUid !== before.ownerUid ||

        current.liveStartTs !== before.liveStartTs ||

        current.broadcasterId !== before.broadcasterId ||

        socket.data.roomId !== before.socketRoomId ||

        socket.data.role !== before.socketRole

      ) {

        deny();

        return;

      }

      /*
       * Ignore all client profile fields.
       */

      profile = {

        ...account.profile,

        uid: identity.uid

      };

    } catch {

      deny();

      return;

    } finally {

      socket.data.lspLiveJoinPending = false;

    }

  } else {

    /* ORIGINAL LEGACY ACCOUNT RESOLUTION */

${legacy}

  }

${common}`;

  return replaceOnce(

    source,

    original,

    patched.trimStart()

  );

}


/* ==========================================
   ACTUAL SOURCE HELPERS

   Extract exact functions.
   No application startup.
========================================== */

function loadSources() {

  phase = "SOURCE_OVERLAY";

  const source = readPinned(
    "server.js",
    PIN.server
  );

  const accountHelper = section(

    source,

    "async function lspReadLiveJoinAccount(includeWallet = false)",

    'socket.on("room-generate-id"'

  );

  assert.equal(
    hash(accountHelper),
    PIN.accountHelper
  );

  const accessHelper = section(

    source,

    "function canAccessLiveRoomById(room, uid, db)",

    "function canAccessFriendLiveRoom("

  );

  const application =
    patchApplication(source);

  /*
   * Compile the full overlay for syntax.
   * Never execute the full application.
   */

  new vm.Script(
    Module.wrap(application)
  );

  const handler = section(

    application,

    PATCHED_START,

    END

  );

  const program = new vm.Script(

    accountHelper +
    "\n" +
    accessHelper +
    "\n" +
    handler,

    {
      filename:
        "isolated-live-room-adapter.vm.js"
    }

  );

  pass("PINNED_SOURCE_OVERLAY");

  return {

    program,

    applicationSha256:
      hash(application),

    handlerSha256:
      hash(handler)

  };

}


/* ==========================================
   SYNTHETIC SOCKET / ACCOUNT FIXTURE

   No real users.
   No actual SQL execution.
========================================== */

function fixture(program) {

  const state = {

    sql: true,
    social: true,

    ready: true,

    privateAllowed: true,

    blocked: false,

    wallet: {
      coins: "1250"
    },

    walletReads: 0,

    jsonReads: 0,

    legacyAllowed: false,

    identity: {

      uid: "viewer-test",

      sessionId: "session-test",

      authVersion: "1"

    }

  };

  const trustedProfile = {

    name: "Verified Viewer",

    avatar: "verified-avatar",

    level: 8,

    verified: true

  };

  const previousProfile = {
    name: "Previous Profile"
  };

  const events = [];

  const joins = [];

  const handlers = new Map();

  const room = {

    ownerUid: "host-test",

    broadcasterId: "host-socket",

    liveStartTs: 100,

    streamReady: true,

    viewers: new Set(),

    viewerProfiles: new Map(),

    kickedViewers: new Set(),

    giftByUser: new Map()

  };

  const rooms = new Map([
    ["123456", room]
  ]);

  const socket = {

    id: "viewer-socket",

    connected: true,

    data: {

      uid: state.identity.uid,

      sessionId: state.identity.sessionId,

      authenticated: true,

      role: "user",

      accountRole: "user",

      profile: previousProfile

    },

    on(name, handler) {

      handlers.set(name, handler);

    },

    emit(name, data) {

      events.push({ name, data });

    },

    join(id) {

      joins.push(id);

    }

  };

  const context = {

    socket,
    rooms,

    Map,
    Set,

    MAX_VIEWERS: 2,

    DEFAULT_AVATAR: "default-avatar",

    lspLife: {
      state: "ready"
    },

    LSP_MAINTENANCE: false,

    lspDeletionRunning: false,

    lspVerifiedSocketIdentity:
      () => state.identity,

    lspGameHistorySqlRequested:
      () => state.sql,

    lspSocialSqlRequested:
      () => state.social,

    lspSqlAccountReady:
      () => state.ready,

    lspSocialRuntimeReady:
      () => state.social && state.ready,

    lspGameHistoryAccountValid:
      async () => state.ready,

    lspLoginDeletionBlocked:
      () => false,

    lspProfileProvider: {

      get() {
        return trustedProfile;
      }

    },

    getSqlAccountReader() {

      return {

        async readOwnWallet(uid, authVersion) {

          assert.equal(uid, "viewer-test");

          assert.equal(authVersion, "1");

          state.walletReads++;

          if (state.onWalletRead) {

            await state.onWalletRead();

          }

          return state.wallet;

        }

      };

    },

    loadUsers() {

      state.jsonReads++;

      assert.equal(

        state.legacyAllowed,

        true,

        "UNEXPECTED_JSON_DEPENDENCY"

      );

      return {

        "viewer-test": {

          profile: {

            ...trustedProfile,

            coins: 1250

          }

        },

        "host-test": {

          profile: {
            name: "Host"
          }

        }

      };

    },

    lspGetSqlRelationship() {

      return {

        blockedByViewer: state.blocked,

        blockedByTarget: false

      };

    },

    normRoomId:
      value => String(value || "")
        .trim()
        .toLowerCase(),

    safeMap:
      value => value,

    safeName:
      value => String(value || "Viewer"),

    normalizeAvatar:
      value => String(value || ""),

    canSocketAccessPrivateRoom:
      () => state.privateAllowed,

    rejectFriendLiveAccess(s) {

      s.emit("room-error", {
        reason: "access_denied"
      });

    },

    rejectPrivateRoomAccess(s) {

      s.emit("room-error", {
        reason: "room_password_required"
      });

    },

    io: {

      to() {

        return {
          emit() {}
        };

      },

      sockets: {

        sockets: new Map()

      }

    },

    emitViewerCount() {},

    emitFullViewerList() {},

    scheduleLobbyUpdate() {}

  };

  program.runInNewContext(context);

  const handler =
    handlers.get("viewer-join");

  assert.equal(
    typeof handler,
    "function"
  );

  function join() {

    return handler({

      roomId: "123456",

      /*
       * Untrusted client payload.
       */

      profile: {

        uid: "forged-uid",

        name: "Forged Name",

        coins: 999999999,

        level: 999

      }

    });

  }

  function assertDenied() {

    assert.equal(joins.length, 0);

    assert.equal(

      socket.data.profile,

      previousProfile

    );

    assert.equal(

      socket.data.lspLiveJoinPending
        === true,

      false

    );

    assert.equal(state.jsonReads, 0);

  }

  return {

    state,

    room,

    rooms,

    socket,

    events,

    joins,

    join,

    assertDenied

  };

}


/* ==========================================
   OFFLINE BEHAVIOR CONTRACTS
========================================== */

async function testBehavior(program) {

  async function test(name, run) {

    phase = name;

    await run();

    pass(name);

  }


  await test("SQL_VERIFIED_PROFILE_AND_WALLET", async () => {

    const f = fixture(program);

    await f.join();

    assert.equal(f.joins.length, 1);

    assert.equal(f.state.jsonReads, 0);

    assert.equal(f.state.walletReads, 1);

    const viewer =
      f.room.viewerProfiles.get("viewer-test");

    assert.ok(viewer);

    assert.equal(
      viewer.name,
      "Verified Viewer"
    );

    assert.equal(viewer.level, 8);

    assert.equal(viewer.coins, 1250);

    assert.equal(
      f.socket.data.profile.uid,
      "viewer-test"
    );

    assert.equal(
      f.socket.data.accountRole,
      "user"
    );

    assert.equal(
      f.socket.data.role,
      "viewer"
    );

    assert.equal(
      f.room.viewerProfiles.has("forged-uid"),
      false
    );

  });


  await test("MIXED_AUTHORITY_AND_UNREADY_DENIED", async () => {

    for (const mode of ["mixed", "unready"]) {

      const f = fixture(program);

      if (mode === "mixed") {

        f.state.social = false;

      } else {

        f.state.ready = false;

      }

      await f.join();

      f.assertDenied();

      assert.equal(f.state.walletReads, 0);

    }

  });


  await test("UNVERIFIED_SOCKET_DENIED", async () => {

    const f = fixture(program);

    f.state.identity = null;

    await f.join();

    f.assertDenied();

    assert.equal(f.state.walletReads, 0);

  });


  await test("INVALID_WALLET_NO_JSON_FALLBACK", async () => {

    for (const wallet of [

      null,

      { coins: "-1" },

      { coins: "1.5" },

      { coins: "9007199254740992" }

    ]) {

      const f = fixture(program);

      f.state.wallet = wallet;

      await f.join();

      f.assertDenied();

      assert.equal(f.state.walletReads, 1);

    }

  });


  await test("SESSION_CHANGED_DURING_SQL_READ", async () => {

    const f = fixture(program);

    f.state.onWalletRead = () => {

      f.state.identity = {

        ...f.state.identity,

        sessionId: "changed-session"

      };

    };

    await f.join();

    f.assertDenied();

  });


  await test("ROOM_REPLACED_DURING_SQL_READ", async () => {

    const f = fixture(program);

    f.state.onWalletRead = () => {

      f.rooms.set(

        "123456",

        { ...f.room }

      );

    };

    await f.join();

    f.assertDenied();

  });


  await test("ROOM_ACCESS_PRIVATE_KICK_CAPACITY", async () => {

    for (const mode of [

      "blocked",

      "private",

      "kicked",

      "capacity"

    ]) {

      const f = fixture(program);

      if (mode === "blocked") {

        f.state.blocked = true;

      }

      if (mode === "private") {

        f.state.privateAllowed = false;

      }

      if (mode === "kicked") {

        f.room.kickedViewers.add(
          "viewer-test"
        );

      }

      if (mode === "capacity") {

        f.room.viewerProfiles.set(
          "existing-1", {}
        );

        f.room.viewerProfiles.set(
          "existing-2", {}
        );

      }

      await f.join();

      f.assertDenied();

      assert.equal(

        f.room.viewerProfiles.has(
          "viewer-test"
        ),

        false

      );

    }

  });


  await test("CONCURRENT_JOIN_SINGLE_FLIGHT", async () => {

    const f = fixture(program);

    let release;

    const waiting = new Promise(resolve => {

      release = resolve;

    });

    f.state.onWalletRead =
      () => waiting;

    const first = f.join();

    assert.equal(

      f.socket.data.lspLiveJoinPending,

      true

    );

    await f.join();

    release();

    await first;

    assert.equal(f.state.walletReads, 1);

    assert.equal(f.joins.length, 1);

    assert.equal(f.state.jsonReads, 0);

    assert.equal(

      f.socket.data.lspLiveJoinPending,

      false

    );

  });


  await test("BROADCASTER_ROLE_PROTECTED", async () => {

    const f = fixture(program);

    f.room.broadcasterId =
      f.socket.id;

    f.socket.data.role =
      "broadcaster";

    await f.join();

    f.assertDenied();

    assert.equal(

      f.socket.data.role,

      "broadcaster"

    );

  });


  await test("LEGACY_BRANCH_PRESERVED", async () => {

    const f = fixture(program);

    f.state.sql = false;

    f.state.social = false;

    /*
     * Synthetic legacy fixture only.
     * No actual users.json read.
     */

    f.state.legacyAllowed = true;

    await f.join();

    assert.equal(f.state.jsonReads, 1);

    assert.equal(f.state.walletReads, 0);

    assert.equal(f.joins.length, 1);

    assert.equal(

      f.room.viewerProfiles
        .get("viewer-test").coins,

      1250

    );

  });

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  assert.equal(process.argv.length, 3);

  assert.equal(process.argv[2], "--check");

  verifyBaseline();

  const loaded = loadSources();

  await testBehavior(
    loaded.program
  );

  assert.equal(checks.length, 11);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_LIVE_ROOM_SQL_ACCOUNT_ADAPTER_OFFLINE",

    passed: checks.length,

    expected: 11,

    applicationSha256:
      loaded.applicationSha256,

    viewerHandlerSha256:
      loaded.handlerSha256,

    existingAccountHelperReused: true,

    existingAccessHelperReused: true,

    sqlViewerJsonFallbackAllowed: false,

    legacyBranchPreserved: true,

    inheritedBaselineVerified: true,

    databaseConnected: false,

    applicationStarted: false,

    adapterInstalled: false,

    productionSourceModified: false,

    actualWriterEnabled: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}

module.exports = Object.freeze({

  patchApplication

});

if (require.main === module) {

  main().catch(error => {

    console.error(JSON.stringify({

      version: VERSION,

      status:
        "LIVE_ROOM_ADAPTER_STOPPED",

      phase,

      code:
        /^[A-Z][A-Z0-9_]{0,100}$/.test(
          error?.code || ""
        )
          ? error.code
          : "CHECK_FAILED",

      completedChecks: checks,

      automaticRetryAllowed: false,

      productionCutover: false

    }, null, 2));

    process.exitCode = 1;

  });

}