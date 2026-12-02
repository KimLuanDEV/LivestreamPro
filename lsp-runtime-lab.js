"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  process.argv[2] || "server.js",
  "utf8"
);

/* EXTRACT ACTUAL SERVER FUNCTIONS */

function extract(name) {

  const start = new RegExp(
    "^(?:async )?function " + name + "\\(",
    "m"
  ).exec(source);

  assert.ok(start, "MISSING_FUNCTION: " + name);

  const ends = /^}/gm;

  ends.lastIndex = start.index;

  for (let end; (end = ends.exec(source));) {

    const code = "(" +
      source.slice(start.index, end.index + 1) +
      ")";

    try {

      return new vm.Script(code, {
        filename: name + ".lab.js"
      });

    } catch (e) {

      if (!(e instanceof SyntaxError)) throw e;

    }

  }

  throw new Error("EXTRACT_FAILED: " + name);

}


const functions = [

  "lspValidLoginUid",
  "lspLoginRuntimeReady",
  "lspSqlAccountReadRequested",
  "lspSqlAccountReady",
  "lspSqlTransferEnabled",
  "lspGameHistorySqlRequested",
  "lspGameHistoryAccountValid",
  "lspSocialSqlRequested",
  "lspSocialRuntimeReady",
  "lspGetSqlSocialAccount",
  "lspGetSqlRelationship",
  "lspVerifiedSocketIdentity",
  "getSqlAccountReader",
  "normRoomId",
  "hasPrivateRoomAccess",
  "canSocketAccessPrivateRoom",
  "getAuthorizedSfuChatRoom",
  "canAccessLiveRoomById",
  "canAccessFriendLiveRoom",
  "canDiscoverFollowLiveRoom",
  "lspLobbySqlSelected",
  "getFriendLobbyList",
  "lspReadLiveJoinAccount",
  "lspReadSfuRoomAccounts",
  "lspAssertJsonReadAllowed"

];

const scripts = functions.map(
  name => [name, extract(name)]
);


/* ISOLATED SYNTHETIC FIXTURE */

function fixture() {

  const s = {

    identity: {
      uid: "lab-viewer",
      sessionId: "lab-session",
      authVersion: "lab-v1"
    },

    wallet: { coins: "1250" },

    authority: {
      authority: "POSTGRESQL",
      sqlAuthoritative: true,
      runtimeWriterEnabled: true,
      cutoverReady: true
    },

    relation: {
      friends: false,
      following: false,
      canDiscover: false,
      blockedByViewer: false,
      blockedByTarget: false
    },

    deleted: new Set(),

    jsonReads: 0,
    walletReads: 0,

    giftReadHook: null,
    walletReadHook: null

  };

  const accounts = new Map([

    ["lab-viewer", {
      uid: "lab-viewer",
      blocked: false,
      authVersion: "lab-v1",
      name: "Viewer"
    }],

    ["lab-host", {
      uid: "lab-host",
      blocked: false,
      authVersion: "lab-v1",
      name: "Host"
    }]

  ]);

  const socket = {

    id: "lab-socket",
    connected: true,

    data: {
      authenticated: true,
      uid: "lab-viewer",
      sessionId: "lab-session",
      roomId: "123456"
    },

    rooms: new Set(["123456"])

  };

  const room = {

    ownerUid: "lab-host",
    broadcasterId: "host-socket",
    liveStartTs: 1,

    viewers: new Set([socket.id]),

    viewerProfiles: new Map([
      ["lab-viewer", {
        socketId: socket.id
      }]
    ]),

    privateAccess: new Map(),
    kickedViewers: new Set()

  };

  /* MOCKED RUNTIME DEPENDENCIES */

  const c = vm.createContext({

    process: {
      env: {
        LSP_WALLET_AUTHORITY: "POSTGRESQL",
        LSP_AUTH_SQL_WRITER_ENABLED: "true",
        LSP_PG_REQUIRED_MANIFEST: "10",
        LSP_SOCIAL_SQL_ENABLED: "true"
      }
    },

    LSP_AUTH_SQL_ENABLED: true,
    LSP_PROFILE_SQL_READ_ENABLED: true,

    LSP_MAINTENANCE: false,

    lspLife: { state: "ready" },

    lspDeletionRunning: false,

    lspWalletAuthority: {
      status: () => s.authority
    },

    lspDeletionTombstones: s.deleted,

    lspSqlAuthMutationPending: new Set(),

    lspLoginDeletionBlocked:
      uid => s.deleted.has(uid),

    lspSqlSessionProvider: {
      get: uid => accounts.get(uid)
    },

    lspRelationshipProvider: {
      getRelationship: () => s.relation
    },

    lspProfileProvider: {
      get: uid => accounts.get(uid)
    },

    securityAuth: {
      getSocketIdentity: () => s.identity
    },

    socket,

    rooms: new Map([
      ["123456", room]
    ]),

    normalizeAvatar:
      value => value || "/lab-avatar.png",

    lspLifeLog: () => {},

    loadUsers: () => {

      s.jsonReads++;

      throw new Error("UNEXPECTED_JSON_READ");

    },

    lspReadSqlGiftAccounts: async ids => {

      if (s.giftReadHook) s.giftReadHook();

      return new Map(

        ids.filter(uid =>
          accounts.has(uid) &&
          !accounts.get(uid).blocked &&
          !s.deleted.has(uid)
        ).map(uid => [

          uid,

          {
            ...accounts.get(uid),

            auth_version:
              accounts.get(uid).authVersion
          }

        ])

      );

    },

    require: name => {

      assert.equal(
        name,
        "./lsp-account-reader"
      );

      return {

        readOwnWallet: async (uid, version) => {

          assert.equal(uid, "lab-viewer");
          assert.equal(version, "lab-v1");

          s.walletReads++;

          if (s.walletReadHook) {
            s.walletReadHook();
          }

          return s.wallet;

        }

      };

    }

  });

  for (const [name, script] of scripts) {

    c[name] = script.runInContext(c, {
      timeout: 1000
    });

  }

  return {
    c, s, socket, room, accounts,
    list: [{ roomId: "123456" }]
  };

}


/* RUNTIME COMPONENT TESTS */

const tests = {

  AUTHORITY_READY: ({c}) => {

    assert.equal(
      c.lspSqlAccountReady(),
      true
    );

  },

  AUTHORITY_LOCKED: ({c,s}) => {

    s.authority.cutoverReady = false;

    assert.equal(
      c.lspSqlAccountReady(),
      false
    );

  },

  JSON_GUARD: ({c}) => {

    assert.throws(
      () => c.lspAssertJsonReadAllowed(),
      /LEGACY_JSON_READ_BLOCKED/
    );

  },

  JOIN_WALLET: async ({c,s}) => {

    const result =
      await c.lspReadLiveJoinAccount(true);

    assert.equal(result?.profile.coins, 1250);
    assert.equal(s.walletReads, 1);

  },

  JOIN_INVALID_WALLET: async ({c,s}) => {

    for (const coins of [
      null, "", true, -1,
      "1.5", "9007199254740992"
    ]) {

      s.wallet = { coins };

      assert.equal(
        await c.lspReadLiveJoinAccount(true),
        null,
        "Invalid wallet accepted: " + String(coins)
      );

    }

  },

  JOIN_AUTH_CHANGED: async ({c,s}) => {

    s.walletReadHook = () => {

      s.identity = {
        ...s.identity,
        authVersion: "lab-v2"
      };

    };

    assert.equal(
      await c.lspReadLiveJoinAccount(true),
      null
    );

  },

  JOIN_BLOCKED: async ({c,accounts}) => {

    accounts.get("lab-viewer").blocked = true;

    assert.equal(
      await c.lspReadLiveJoinAccount(true),
      null
    );

  },

  JOIN_MAINTENANCE: async ({c}) => {

    c.LSP_MAINTENANCE = true;

    assert.equal(
      await c.lspReadLiveJoinAccount(true),
      null
    );

  },

  LOBBY_FOLLOW: ({c,s,socket,list}) => {

    s.relation.canDiscover = true;

    assert.equal(
      c.getFriendLobbyList(socket,list,null).length,
      1
    );

  },

  LOBBY_STRANGER: ({c,socket,list}) => {

    assert.equal(
      c.getFriendLobbyList(socket,list,null).length,
      0
    );

    socket.data.liveLobbyQuery = "123456";

    assert.equal(
      c.getFriendLobbyList(socket,list,null).length,
      1
    );

  },

  LOBBY_BLOCKED: ({c,s,socket,list}) => {

    s.relation.blockedByTarget = true;
    s.relation.canDiscover = true;

    socket.data.liveLobbyQuery = "123456";

    assert.equal(
      c.getFriendLobbyList(socket,list,null).length,
      0
    );

  },

  LOBBY_SQL_NOT_READY: ({c,s,socket,list}) => {

    s.authority.cutoverReady = false;

    assert.equal(
      c.getFriendLobbyList(socket,list,null).length,
      0
    );

  },

  SFU_MEMBER: async ({c}) => {

    const result =
      await c.lspReadSfuRoomAccounts("123456");

    assert.equal(result?.host.uid, "lab-host");

  },

  SFU_NONMEMBER: async ({c,room}) => {

    room.viewers.clear();

    assert.equal(
      await c.lspReadSfuRoomAccounts("123456"),
      null
    );

  },

  SFU_PRIVATE: async ({c,room}) => {

    room.passwordHash = "lab-only";

    assert.equal(
      await c.lspReadSfuRoomAccounts("123456"),
      null
    );

    room.privateAccess.set(
      "lab-session",
      "lab-viewer"
    );

    const result =
      await c.lspReadSfuRoomAccounts("123456");

    assert.equal(result?.actor.uid, "lab-viewer");

  },

  SFU_ROOM_CHANGED: async ({c,s,room}) => {

    s.giftReadHook = () => {
      room.liveStartTs++;
    };

    assert.equal(
      await c.lspReadSfuRoomAccounts("123456"),
      null
    );

  }

};


/* TEST RUNNER */

(async () => {

  let passed = 0;
  let failed = 0;
  let jsonReads = 0;

  for (const [name, test] of Object.entries(tests)) {

    const f = fixture();

    try {

      await test(f);

      assert.equal(
        f.s.jsonReads,
        0,
        "Unexpected JSON fallback"
      );

      passed++;

      console.log("[PASS]", name);

    } catch (e) {

      failed++;

      console.log("[FAIL]", name, e.message);

    }

    jsonReads += f.s.jsonReads;

  }

  console.log(JSON.stringify({

    version: "V22.0A",

    mode: "MOCKED_COMPONENT_LAB",

    passed,
    failed,
    jsonReads,

    productionCutover: false

  }, null, 2));

  if (failed || jsonReads) {

    process.exitCode = 1;

  }

})();