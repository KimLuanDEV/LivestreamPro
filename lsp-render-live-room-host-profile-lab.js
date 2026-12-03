
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.2

   SQL HOST PROFILE AUTHORITY
   VERIFIED IDENTITY REVALIDATION

   ACTUAL POSTGRESQL READERS
   ISOLATED SOCKET HANDLER FIXTURES

   NO PRODUCTION WRITER
   NO PERSISTENT SOURCE MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");
const net = require("node:net");

const { spawnSync } =
  require("node:child_process");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.2";

const PREFLIGHT =
  "lsp-render-live-room-lifecycle-preflight.js";

const PROVIDER =
  "lsp-render-live-room-readonly-provider-lab.js";

  const HOST_PROFILE_SOURCE_PIN =
  "a6fb1e7769a862746f53b4e7cd65686dd830aeadea8fdabf4ad2dbf3aec52724";


const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  [PREFLIGHT]:
    "beaf6a81881039348f3130dac8ce5306e271cb769601628de840554354b330ea",

  [PROVIDER]:
    "18b0dc8743c923a83d3280c51dd29948ee0ce517bda42af110cd8c309e21bf79",

  authority:
    "96461acc17f8719d70d26549a1154bef55a6e19d49d5f51b6f32bbe964236b24",

  host:
    "24b967e9b86f05b152e5a6449ce9bf2cc21f323dea2cdf32da9d15d6ca344565",

  identity:
    "c983e6a75b8be8c89974e1efb5ea08756b45d95795ae83f373d0ed17f0449e75",

  accountValidity:
    "88cf2c9d73ef1641f68582805a21d035f8cbc05498973e11d87cfc058f2c3fbf"

});

const originalNetwork = Object.freeze({

  connect: net.Socket.prototype.connect,

  listen: net.Server.prototype.listen

});

const checks = [];

let program = null;
let programSha = null;
let phase = "START";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[HOST PROFILE AUTHORITY]",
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

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2,
    "SECTION_NOT_UNIQUE"
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}

function once(source, before, after) {

  assert.equal(
    source.split(before).length,
    2,
    "OVERLAY_ANCHOR_CHANGED"
  );

  return source.replace(
    before,
    () => after
  );

}

/* ==========================================
   VERIFY OFFLINE COMPOSED SOURCE

   Never import the offline controller
   into the PostgreSQL parent process.
========================================== */

function verifyComposition() {

  phase = "OFFLINE_COMPOSITION";

  pinned(PREFLIGHT);

  const keys = [

    "PATH",
    "HOME",

    "RENDER_SERVICE_NAME",
    "RENDER_SERVICE_TYPE",
    "RENDER_GIT_BRANCH",

    "LSP_APPLICATION_LAB",
    "LSP_WALLET_AUTHORITY",
    "LSP_RUNTIME_WRITER_ENABLED",
    "LSP_PG_REQUIRED_MANIFEST",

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

  const child = spawnSync(

    process.execPath,

    [
      path.join(__dirname, PREFLIGHT),
      "--check"
    ],

    {

      cwd: __dirname,

      env,

      encoding: "utf8",

      timeout: 120000,

      maxBuffer: 16 * 1024 * 1024

    }

  );

  assert.equal(
    !!child.error,
    false,
    "PREFLIGHT_CHILD_ERROR"
  );

  assert.equal(
    child.status,
    0,
    "PREFLIGHT_CHILD_FAILED"
  );

  assert.match(

    child.stdout,

    /"status": "PASS_LIVE_LIFECYCLE_SOURCE_PREFLIGHT"/

  );

  assert.match(

    child.stdout,

    /"passed": 6/

  );

  assert.match(

    child.stdout,

    /"applicationSha256": "7324c712d3f4514341837f41fd856381eee8c4fe45cc31c829826a66662c9da1"/

  );

  assert.equal(

    net.Socket.prototype.connect,

    originalNetwork.connect

  );

  assert.equal(

    net.Server.prototype.listen,

    originalNetwork.listen

  );

  console.log(
    "[INHERITED LIFECYCLE PREFLIGHT]",
    "VERIFIED"
  );

}

/* ==========================================
   ACTUAL SOURCE EXTRACTION
========================================== */

function prepareProgram() {

  phase = "PINNED_HOST_PROFILE_OVERLAY";

  const source = pinned("server.js");

  let authority = section(

    source,

    "async function lspReadLiveJoinAccount(",

    'socket.on("room-generate-id"'

  );

  const host = section(

    source,

    'socket.on("host-profile-update"',

    'socket.on("profile-update"'

  );

  const identity = section(

    source,

    "function lspVerifiedSocketIdentity(",

    "function getVerifiedTransferUid("

  );

  const accountValidity = section(

    source,

    "async function lspGameHistoryAccountValid(",

    "async function lspReadSqlGameHistory("

  );

  assert.equal(hash(authority), PIN.authority);

  assert.equal(hash(host), PIN.host);

  assert.equal(hash(identity), PIN.identity);

  assert.equal(
    hash(accountValidity),
    PIN.accountValidity
  );

  /* ========================================
     SQL DISPLAY + DIRECTORY PROJECTION

     Do not extend Profile Writer FIELDS.
     Do not derive level from wallet coins.
  ======================================== */

  authority = once(

    authority,

    `      profile = lspProfileProvider.get(uid);

      if (!profile) return null;`,

    `      const display =
        lspProfileProvider.get(uid);

      if (!display || display.uid !== uid) {
        return null;
      }

      const directory =
        await getSqlAccountReader().readDirectory();

      const directoryProfile =
        directory.find(item => item.uid === uid);

      if (
        !directoryProfile ||
        !Number.isSafeInteger(
          directoryProfile.level
        ) ||
        directoryProfile.level < 1 ||
        typeof directoryProfile.verified
          !== "boolean"
      ) return null;

      profile = {

        uid,

        name: display.name,

        bio: display.bio,

        avatar: display.avatar,

        cover: display.cover,

        level: directoryProfile.level,

        verified: directoryProfile.verified,

        accountBlocked: false

      };`

  );

  /* ========================================
     VERIFIED WALLET OWNERSHIP
  ======================================== */

  authority = once(

    authority,

    `  !wallet ||
  !(`,

    `  !wallet ||
  wallet.uid !== uid ||
  !(`

  );

  /* ========================================
     HOST PROFILE UPDATE

     SQL-ONLY CANDIDATE
     EXISTING ROOM ONLY
     VERIFIED HOST IDENTITY
     NO CLIENT LEVEL OR WALLET
  ======================================== */

  const replacement = `

let lspHostProfileRefreshPending = false;

socket.on(

  "host-profile-update",

  async (data = {}) => {

    if (lspHostProfileRefreshPending) {
      return;
    }

    if (typeof data?.roomId !== "string") {
      return;
    }

    const roomId =
      data.roomId.trim().toLowerCase();

    if (!roomId) return;

    const room = rooms.get(roomId);

    const identity =
      lspVerifiedSocketIdentity(socket);

    if (
      !identity ||
      !socket.connected ||
      socket.data.authenticated !== true ||
      socket.data.uid !== identity.uid ||
      socket.data.roomId !== roomId ||
      !socket.rooms.has(roomId) ||
      !room ||
      room.ownerUid !== identity.uid ||
      room.broadcasterId !== socket.id ||
      room.hostProfile?.uid !== identity.uid
    ) return;

    lspHostProfileRefreshPending = true;

    try {

      const account =
        await lspReadLiveJoinAccount(false);

      const latest =
        lspVerifiedSocketIdentity(socket);

      if (
        !account ||
        account.sql !== true ||
        account.uid !== identity.uid ||
        !account.profile ||
        !socket.connected ||
        socket.data.authenticated !== true ||
        socket.data.uid !== identity.uid ||
        socket.data.roomId !== roomId ||
        !socket.rooms.has(roomId) ||
        latest?.uid !== identity.uid ||
        latest.sessionId !== identity.sessionId ||
        latest.authVersion !== identity.authVersion ||
        rooms.get(roomId) !== room ||
        room.ownerUid !== identity.uid ||
        room.broadcasterId !== socket.id ||
        room.hostProfile?.uid !== identity.uid ||
        !lspSqlAccountReady() ||
        !lspSocialRuntimeReady()
      ) return;

      room.hostProfile = {

        uid: account.uid,

        name: String(
          account.profile.name || "Host"
        ).trim().slice(0, 20),

        avatar: account.profile.avatar || "",

        level: account.profile.level,

        ts: room.hostProfile.ts

      };

      io.to(roomId).emit(

        "host-profile-sync",

        room.hostProfile

      );

      emitLobbyUpdate();

    } finally {

      lspHostProfileRefreshPending = false;

    }

  }

);

`;

  program = [

    identity,

    accountValidity,

    authority,

    replacement,

    "return lspReadLiveJoinAccount;"

  ].join("\n");

  vm.compileFunction(program);

  programSha = hash(program);

  assert.equal(

    programSha,

    HOST_PROFILE_SOURCE_PIN,

    "HOST_PROFILE_GENERATED_SOURCE_CHANGED"

  );

  console.log(

    "[HOST PROFILE GENERATED SOURCE PIN]",

    "VERIFIED"

  );

  console.log(

    "[HOST PROFILE GENERATED SOURCE SHA256]",

    programSha

  );

}

/* ==========================================
   ACTUAL SQL PROVIDERS + HANDLER FIXTURES

   All queries use inherited read-only
   capability and exact SQL allowlist.
========================================== */

async function runHostProfileTests({

  sessions,
  reader,
  profiles,
  social,
  publicProfiles,
  accounts

}) {

  phase = "HOST_PROFILE_RUNTIME";

   assert.equal(

    programSha,

    HOST_PROFILE_SOURCE_PIN,

    "HOST_PROFILE_RUNTIME_PIN_CHANGED"

  );

  assert.equal(

    hash(program),

    HOST_PROFILE_SOURCE_PIN,

    "HOST_PROFILE_RUNTIME_SOURCE_CHANGED"

  );

  assert.equal(

    net.Socket.prototype.connect,

    originalNetwork.connect

  );

  assert.equal(

    net.Server.prototype.listen,

    originalNetwork.listen

  );

  assert.equal(accounts.size, 7);

  assert.equal(publicProfiles.size, 7);

  await sessions.refresh();

  const activeUids = [...accounts.keys()]
    .filter(uid =>

      sessions.get(uid)?.blocked === false

    );

  assert.ok(activeUids.length >= 2);

  const hostUid = activeUids[0];

  let directoryReads = 0;
  let walletReads = 0;
  let jsonReads = 0;

  /* ========================================
     ISOLATED SERVER-SIDE SOCKET FIXTURE
  ======================================== */

  function fixture(uid = hostUid) {

    const ROOM_ID = "912345";

    const account = sessions.get(uid);

    let identity = Object.freeze({

      uid,

      sessionId: crypto.randomUUID(),

      authVersion: account.authVersion

    });

    let directoryHook = null;
    let walletHook = null;

    const handlers = new Map();
    const tombstones = new Set();
    const authPending = new Set();

    const emitted = [];

    let lobbyUpdates = 0;

    const socket = {

      id: "isolated-host-socket",

      connected: true,

      rooms: new Set([ROOM_ID]),

      data: {

        authenticated: true,

        uid,

        roomId: ROOM_ID

      },

      on(event, handler) {

        assert.ok(!handlers.has(event));

        handlers.set(event, handler);

      }

    };

    const room = {

      ownerUid: uid,

      broadcasterId: socket.id,

      hostProfile: {

        uid,

        name: "Initial Host",

        avatar: "",

        level: 1,

        ts: Date.now()

      }

    };

    const rooms = new Map([
      [ROOM_ID, room]
    ]);

    const ready = () =>

      sessions.stats().ready === true &&

      profiles.stats().ready === true &&

      social.stats().ready === true;

    const deps = {

      socket,

      rooms,

      lspLife: { state: "ready" },

      LSP_MAINTENANCE: false,

      lspDeletionRunning: false,

      lspDeletionTombstones: tombstones,

      lspSqlAuthMutationPending: authPending,

      lspLoginDeletionBlocked:

        value => tombstones.has(value),

      lspSqlAccountReady: ready,

      lspSocialRuntimeReady: ready,

      lspGameHistorySqlRequested: () => true,

      lspSocialSqlRequested: () => true,

      // Use the actual, unmodified provider.

      lspProfileProvider: profiles,

      securityAuth: {

        getSocketIdentity(s) {

          if (
            s !== socket ||
            !s.connected ||
            !identity
          ) return null;

          const current =
            sessions.get(identity.uid);

          if (
            !current ||
            current.blocked ||
            current.authVersion !==
              identity.authVersion
          ) return null;

          return identity;

        }

      },

      // Same scoped identity adapter
      // used in checkpoint 3A.

      async lspReadSqlGiftAccounts(requested) {

        const result = new Map();

        for (const value of requested) {

          const current = sessions.get(value);

          if (current && !current.blocked) {

            result.set(value, {

              auth_version:
                current.authVersion

            });

          }

        }

        return result;

      },

      getSqlAccountReader() {

        return {

          async readDirectory() {

            directoryReads++;

            const rows =
              await reader.readDirectory();

            return directoryHook
              ? directoryHook(rows)
              : rows;

          },

          async readOwnWallet(value, version) {

            walletReads++;

            const result =
              await reader.readOwnWallet(
                value,
                version
              );

            return walletHook
              ? walletHook(result)
              : result;

          }

        };

      },

      loadUsers() {

        jsonReads++;

        throw new Error(
          "USERS_JSON_ACCESS_DENIED"
        );

      },

      io: {

        to(target) {

          assert.equal(target, ROOM_ID);

          return {

            emit(event, payload) {

              emitted.push({

                event,

                payload:
                  structuredClone(payload)

              });

            }

          };

        }

      },

      emitLobbyUpdate() {

        lobbyUpdates++;

      }

    };

    const compile = vm.compileFunction(

      program,

      Object.keys(deps)

    );

    const readAccount =
      compile(...Object.values(deps));

    assert.equal(handlers.size, 1);

    const handler =
      handlers.get("host-profile-update");

    assert.equal(typeof handler, "function");

    return {

      room,

      rooms,

      socket,

      ROOM_ID,

      emitted,

      tombstones,

      authPending,

      readAccount,

      lobbyUpdates: () => lobbyUpdates,

      update(data = {}) {

        return handler({

          roomId: ROOM_ID,

          ...data

        });

      },

      setDirectoryHook(fn) {

        directoryHook = fn;

      },

      setWalletHook(fn) {

        walletHook = fn;

      },

      revoke() {

        identity = null;

      },

      replaceSession() {

        identity = Object.freeze({

          ...identity,

          sessionId: crypto.randomUUID()

        });

      }

    };

  }

  /* ========================================
     CHECK 01 — ACTUAL ACCOUNT PROJECTION
  ======================================== */

  phase = "SQL_LEVEL_AUTHORITY";

  let projectedAccounts = 0;

  const beforeProjectionWalletReads =
    walletReads;

  for (const uid of activeUids) {

    const f = fixture(uid);

    const display = profiles.get(uid);

    assert.equal(

      Object.hasOwn(display, "level"),

      false

    );

    const actual = await f.readAccount(false);

    const expected = publicProfiles.get(uid);

    assert.equal(actual.uid, uid);

    assert.equal(actual.sql, true);

    assert.equal(

      actual.profile.level,

      expected.level

    );

    assert.equal(

      actual.profile.verified,

      expected.verified

    );

    assert.equal(

      actual.profile.name,

      display.name

    );

    assert.equal(

      Object.hasOwn(actual.profile, "coins"),

      false

    );

    projectedAccounts++;

  }

  assert.equal(

    projectedAccounts,

    activeUids.length

  );

  assert.equal(

    walletReads,

    beforeProjectionWalletReads

  );

  pass("ACTUAL_SQL_LEVEL_AUTHORITY");

  /* ========================================
     CHECK 02 — ACTUAL WALLET AUTHORITY
  ======================================== */

  phase = "VERIFIED_WALLET";

  {

    const f = fixture();

    const expected = await reader.readOwnWallet(

      hostUid,

      sessions.get(hostUid).authVersion

    );

    const actual = await f.readAccount(true);

    assert.ok(expected);

    assert.equal(actual.uid, hostUid);

    assert.equal(

      actual.profile.coins,

      expected.coins

    );

    assert.equal(

      actual.profile.level,

      publicProfiles.get(hostUid).level

    );

  }

  pass("SQL_LEVEL_AND_OWN_WALLET");

  /* ========================================
     CHECK 03 — CLIENT SPOOFING
  ======================================== */

  phase = "CLIENT_PAYLOAD_SPOOF";

  {

    const f = fixture();

    const beforeWalletReads = walletReads;

    await f.update({

      uid: activeUids[1],

      level: 999999,

      coins: 999999999,

      name: "Spoofed Host",

      avatar: "spoofed-avatar"

    });

    const expected = publicProfiles.get(hostUid);

    assert.equal(f.room.hostProfile.uid, hostUid);

    assert.equal(

      f.room.hostProfile.level,

      expected.level

    );

    assert.equal(

      f.room.hostProfile.name,

      String(

        profiles.get(hostUid).name || "Host"

      ).trim().slice(0, 20)

    );

    assert.equal(

      Object.hasOwn(f.room.hostProfile, "coins"),

      false

    );

    assert.equal(walletReads, beforeWalletReads);

    assert.equal(f.emitted.length, 1);

    assert.equal(

      f.emitted[0].event,

      "host-profile-sync"

    );

    assert.deepEqual(

      f.emitted[0].payload,

      f.room.hostProfile

    );

    assert.equal(f.lobbyUpdates(), 1);

  }

  pass("CLIENT_PROFILE_SPOOF_DENIED");

  /* ========================================
     CHECK 04 — EXISTING ROOM ONLY
  ======================================== */

  phase = "ROOM_OWNERSHIP";

  {

    const f = fixture();

    const original = f.room.hostProfile;

    const beforeDirectoryReads =
      directoryReads;

    f.room.ownerUid = activeUids[1];

    await f.update();

    f.room.ownerUid = hostUid;

    f.room.broadcasterId = "other-socket";

    await f.update();

    f.room.broadcasterId = f.socket.id;

    f.socket.rooms.delete(f.ROOM_ID);

    await f.update();

    f.socket.rooms.add(f.ROOM_ID);

    f.socket.data.roomId = "912346";

    f.socket.rooms.add("912346");

    await f.update({

      roomId: "912346"

    });

    assert.equal(f.rooms.size, 1);

    assert.equal(f.room.hostProfile, original);

    assert.equal(f.emitted.length, 0);

    assert.equal(f.lobbyUpdates(), 0);

    assert.equal(

      directoryReads,

      beforeDirectoryReads

    );

  }

  pass("UNAUTHORIZED_AND_MISSING_ROOM_DENIED");

  /* ========================================
     CHECK 05 — REVOKED SESSION
  ======================================== */

  phase = "SESSION_REVOKED_DURING_SQL";

  {

    const f = fixture();

    const original = f.room.hostProfile;

    f.setDirectoryHook(rows => {

      f.revoke();

      return rows;

    });

    await f.update();

    assert.equal(f.room.hostProfile, original);

    assert.equal(f.emitted.length, 0);

    assert.equal(f.lobbyUpdates(), 0);

  }

  pass("ASYNC_SESSION_REVOCATION_DENIED");

  /* ========================================
     CHECK 06 — CHANGED SESSION ID
  ======================================== */

  phase = "SESSION_REPLACED_DURING_SQL";

  {

    const f = fixture();

    const original = f.room.hostProfile;

    f.setDirectoryHook(rows => {

      f.replaceSession();

      return rows;

    });

    await f.update();

    assert.equal(f.room.hostProfile, original);

    assert.equal(f.emitted.length, 0);

  }

  pass("ASYNC_SESSION_REPLACEMENT_DENIED");

  /* ========================================
     CHECK 07 — ROOM REPLACEMENT RACE
  ======================================== */

  phase = "ROOM_REPLACED_DURING_SQL";

  {

    const f = fixture();

    const original = f.room.hostProfile;

    const replacement = {

      ...f.room,

      hostProfile: {

        ...f.room.hostProfile

      }

    };

    f.setDirectoryHook(rows => {

      f.rooms.set(

        f.ROOM_ID,

        replacement

      );

      return rows;

    });

    await f.update();

    assert.equal(f.room.hostProfile, original);

    assert.equal(

      f.rooms.get(f.ROOM_ID),

      replacement

    );

    assert.equal(

      replacement.hostProfile.level,

      original.level

    );

    assert.equal(f.emitted.length, 0);

    assert.equal(f.lobbyUpdates(), 0);

  }

  pass("ASYNC_ROOM_REPLACEMENT_DENIED");

  /* ========================================
     CHECK 08 — INVALID WALLET OWNER
  ======================================== */

  phase = "WALLET_OWNER_MISMATCH";

  {

    const f = fixture();

    f.setWalletHook(wallet => ({

      ...wallet,

      uid: activeUids[1]

    }));

    assert.equal(

      await f.readAccount(true),

      null

    );

  }

  pass("WRONG_WALLET_OWNER_DENIED");

  /* ========================================
     CHECK 09 — DIRECTORY FAIL CLOSED

     Missing row and simulated reader failure.
     Never fall back to users.json.
  ======================================== */

  phase = "DIRECTORY_FAIL_CLOSED";

  {

    const f = fixture();

    const original = f.room.hostProfile;

    f.setDirectoryHook(rows =>

      rows.filter(item => item.uid !== hostUid)

    );

    assert.equal(

      await f.readAccount(false),

      null

    );

    await f.update();

    f.setDirectoryHook(() => {

      throw new Error("LAB_DIRECTORY_FAILURE");

    });

    await f.update();

    assert.equal(f.room.hostProfile, original);

    assert.equal(f.emitted.length, 0);

    assert.equal(f.lobbyUpdates(), 0);

  }

  pass("SQL_DIRECTORY_FAILURE_CLOSED");

  /* ========================================
     CHECK 10 — AUTH MUTATION / TOMBSTONE
  ======================================== */

  phase = "ACCOUNT_AUTHORITY_FENCE";

  {

    const f = fixture();

    const original = f.room.hostProfile;

    const beforeDirectoryReads =
      directoryReads;

    f.authPending.add(hostUid);

    await f.update();

    f.authPending.delete(hostUid);

    f.tombstones.add(hostUid);

    await f.update();

    assert.equal(f.room.hostProfile, original);

    assert.equal(f.emitted.length, 0);

    assert.equal(

      directoryReads,

      beforeDirectoryReads

    );

  }

  pass("AUTH_PENDING_AND_TOMBSTONE_DENIED");

  /* ========================================
     CHECK 11 — ZERO JSON DEPENDENCY
  ======================================== */

  phase = "ZERO_JSON_ACCESS";

  assert.equal(jsonReads, 0);

  assert.ok(directoryReads > 0);

  assert.ok(walletReads > 0);

  pass("HOST_PROFILE_ZERO_JSON_ACCESS");

  assert.equal(checks.length, 11);

  console.log(JSON.stringify({

    hostProfileChecks: checks.length,

    projectedAccounts,

    directoryReads,

    walletReads,

    jsonReads,

    actualSqlProviders: true,

    syntheticSocketIdentity: true,

    actualSocketTransport: false,

    productionProfileWriterUsed: false,

    sourceSha256: programSha

  }, null, 2));

}

/* ==========================================
   FINAL REPORT

   Called only after inherited reconciliation.
========================================== */

function finish() {

  const offline = process.argv[2] === "--check";

  if (offline) {

    assert.ok(program);

    pass("PINNED_HOST_PROFILE_OVERLAY");

  }

  assert.equal(

    checks.length,

    offline ? 1 : 11

  );

  console.log(JSON.stringify({

    version: VERSION,

    status: offline

      ? "PASS_HOST_PROFILE_PREFLIGHT"

      : "PASS_SQL_HOST_PROFILE_AUTHORITY",

    passed: checks.length,

    expected: offline ? 1 : 11,

    generatedSourceSha256: programSha,

    databaseConnected: !offline,

    actualSqlProvidersTested: !offline,

    syntheticIdentityBinding: true,

    actualSocketTransport: false,

    manifestUnchanged:

      offline ? null : true,

    evidenceUnchanged:

      offline ? null : true,

    providerTransactionRolledBack:

      offline ? null : true,

    fullApplicationBoot: false,

    productionSourceModified: false,

    actualWriterEnabled: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}

/* ==========================================
   INHERITED PROVIDER OVERLAY

   Preserve existing baseline, recovery
   gates, SQL capability and transaction.
========================================== */

function start() {

  assert.equal(process.argv.length, 3);

  assert.ok(

    ["--check", "--baseline"]
      .includes(process.argv[2])

  );

  verifyComposition();

  prepareProgram();

  phase = "INHERITED_PROVIDER";

  let source = pinned(PROVIDER);

  source = once(

    source,

    "    social.invalidate();",

    `    await module.runHostProfileTests({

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
      .then(() => module.finishHostProfileLab())
      .catch(error => {`

  );

  new vm.Script(Module.wrap(source));

  const filename =
    path.join(__dirname, PROVIDER);

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.runHostProfileTests =
    async args => {

      try {

        return await runHostProfileTests(args);

      } catch (error) {

        console.error(JSON.stringify({

          status: "HOST_PROFILE_TEST_STOPPED",

          phase,

          completedChecks: checks,

          code:

            /^[A-Z][A-Z0-9_]{0,100}$/
              .test(error?.code || "")

              ? error.code

              : "HOST_PROFILE_CHECK_FAILED"

        }, null, 2));

        throw error;

      }

    };

  m.finishHostProfileLab = finish;

  m._compile(source, filename);

}

try {

  start();

} catch (error) {

  console.error(JSON.stringify({

    version: VERSION,

    status: "HOST_PROFILE_LAB_STOPPED",

    phase,

    completedChecks: checks,

    code:

      /^[A-Z][A-Z0-9_]{0,100}$/
        .test(error?.code || "")

        ? error.code

        : "HOST_PROFILE_CHECK_FAILED",

    automaticRetryAllowed: false,

    evidenceMustBePreserved: true,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

}
