
"use strict";

/* ==========================================
   LIVESTREAM PRO PRIVATE CHAT V2.1B
   SECURITY & STORAGE LAB

   - Extract actual production functions
   - No production server startup
   - No production database access
   - In-memory test fixtures
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const serverFile = path.resolve(
  process.argv[2] || "server.js"
);

const source = fs.readFileSync(
  serverFile,
  "utf8"
);

console.log(
  "[PRIVATE CHAT LAB] SERVER:",
  serverFile
);

/* ==========================================
   SOURCE EXTRACTION
========================================== */

function extractBetween(start, end) {

  const from = source.indexOf(start);

  if (from === -1) {
    throw new Error(
      "SOURCE_START_NOT_FOUND: " + start
    );
  }

  const to = source.indexOf(
    end,
    from + start.length
  );

  if (to === -1) {
    throw new Error(
      "SOURCE_END_NOT_FOUND: " + end
    );
  }

  return source.slice(from, to);
}

const inboxEngine = extractBetween(

  "function lspInboxList(uid) {",

  "function lspInboxStoreMessage(message) {"

);

const payloadEngine = extractBetween(

  "function lspIsSocketObjectPayload(payload) {",

  "/* =========================================="

);

const rateLimitEngine = extractBetween(

  "const LSP_CHAT_LIKE_RATE_WINDOW = 60000;",

  "/* ==========================================\n" +
  "   LIVESTREAM PRO SERVER HARDENING V1.0C"

);

const reactionEngine = extractBetween(

  'socket.on("chat-message-like",',

  'socket.on("revoke-message",'

);


const revocationEngine = extractBetween(

  'socket.on("revoke-message",',

  'socket.on("user-block",'

);



/* ==========================================
   TEST FIXTURES
========================================== */

function createLab() {

  const A = "USER_A";
  const B = "USER_B";
  const C = "USER_C";

  const messageId = "MESSAGE_001";

  const original = {
    id: messageId,
    from: A,
    to: B,
    text: "Private chat test",
    time: Date.now(),
    seen: false,
    revoked: false,
    likes: [],
    replyTo: null
  };

  const users = {

    [A]: {
      role: "user",
      profile: {
        name: "User A",
        friends: [B],
        blockedUsers: [],
        accountBlocked: false
      }
    },

    [B]: {
      role: "user",
      profile: {
        name: "User B",
        friends: [A],
        blockedUsers: [],
        accountBlocked: false
      }
    },

    [C]: {
      role: "user",
      profile: {
        name: "User C",
        friends: [],
        blockedUsers: [],
        accountBlocked: false
      }
    }

  };

  const userInbox = new Map([

    [A, [structuredClone(original)]],

    [B, [structuredClone(original)]],

    [C, []]

  ]);

  const tombstones = new Set();

  const handlers = new Map();

  const events = [];

  const errors = [];

  const activeUsers = new Map();

  const sockets = new Map();

  let writes = 0;

  let failStorage = false;

  let locked = false;

  let now = Date.now();

  let persisted = JSON.stringify(
    Object.fromEntries(userInbox)
  );

  function createSocket(uid, id) {

    const target = {

      id,

      connected: true,

      data: {
        uid,
        authenticated: true
      },

      emit(event, payload) {

        events.push({
          uid,
          socketId: id,
          event,
          payload: structuredClone(payload)
        });

      },

      on(event, handler) {

        handlers.set(event, handler);

      }

    };

    sockets.set(id, target);

    if (!activeUsers.has(uid)) {

      activeUsers.set(uid, new Set());

    }

    activeUsers.get(uid).add(id);

    return target;
  }

  const socket = createSocket(A, "SOCKET_A");

  createSocket(B, "SOCKET_B");

  createSocket(C, "SOCKET_C");

  const context = vm.createContext({

    socket,

    userInbox,

    activeUsers,

    io: {
      sockets: {
        sockets
      }
    },

    lspDeletionTombstones: tombstones,

    loadUsersReadOnly() {
      return users;
    },

    blockIfLocked() {
      return locked;
    },

    saveInbox(db) {

      if (failStorage) {

        throw new Error(
          "SIMULATED_STORAGE_FAILURE"
        );

      }

      persisted = JSON.stringify(db);

      writes++;

    },

    Date: {
      now: () => now
    },

    console: {

      log() {},

      warn(...args) {
        errors.push(args);
      },

      error(...args) {
        errors.push(args);
      }

    }

  });

  vm.runInContext(

    inboxEngine +
    "\n" +
    payloadEngine +
    "\n" +
    rateLimitEngine +
    "\n" +
    reactionEngine +
    "\n" +
    revocationEngine,

    context,

    {
      filename: "private-chat-extracted.js",
      timeout: 2000
    }

  );

  const handler = handlers.get(
    "chat-message-like"
  );

  assert.equal(
    typeof handler,
    "function",
    "Reaction handler missing"
  );



  /* ==========================================
     PRIVATE CHAT V2.1C.2B
     INDEPENDENT SOCKET HANDLER LAB
  ========================================== */

  function requestFromSocket(target, payload) {

    let registeredHandler = null;

    const originalOn = target.on;

    target.on = (event, callback) => {

      if (event === "chat-message-like") {

        registeredHandler = callback;

      }

    };

    try {

      context.lspLabTargetSocket = target;

      vm.runInContext(

        "(function(socket) {\n" +

        reactionEngine +

        "\n})(lspLabTargetSocket);",

        context,

        {
          timeout: 2000
        }

      );

    } finally {

      target.on = originalOn;

      delete context.lspLabTargetSocket;

    }

    assert.equal(

      typeof registeredHandler,

      "function"

    );

    let response;

    registeredHandler(payload, result => {

      response = structuredClone(result);

    });

    assert.ok(response, "Missing socket ACK");

    return response;

  }



  function request(uid, payload) {

    socket.data.uid = uid;

    let response;

    handler(payload, result => {

      response = structuredClone(result);

    });

    assert.ok(
      response,
      "Missing server ACK"
    );

    return response;
  }

  function react(
    uid = A,
    peer = B,
    liked = true,
    msgId = messageId
  ) {

    return request(uid, {
      peer,
      msgId,
      liked
    });

  }

  
  /* ==========================================
     PRIVATE CHAT V2.1C.3B
     REVOCATION TEST REQUEST
  ========================================== */

  function revoke(

    uid = A,

    payload = {

      msgId: messageId,

      to: B

    }

  ) {

    const handler = handlers.get(
      "revoke-message"
    );

    assert.equal(

      typeof handler,

      "function"

    );

    socket.data.uid = uid;

    let response;

    handler(payload, result => {

      response = structuredClone(result);

    });

    assert.ok(

      response,

      "Missing revocation ACK"

    );

    return response;

  }



  function validateReply(

    fromUid = A,

    to = B,

    replyTo = messageId,

    newMessageId = "MESSAGE_REPLY_001"

  ) {

    return structuredClone(

      context.lspValidatePrivateChatReply(

        fromUid,

        to,

        replyTo,

        newMessageId

      )

    );

  }


  function record(uid) {

    return userInbox.get(uid)[0];

  }

  function snapshot() {

    return JSON.stringify(
      Object.fromEntries(userInbox)
    );

  }

  return {

    A,
    B,
    C,
    messageId,

    users,
    userInbox,
    socket,
    sockets,
    events,
    errors,
    tombstones,

    request,
    requestFromSocket,
    react,
    revoke,
    validateReply,
    record,
    snapshot,

    createSocket,

    writes: () => writes,

    persisted: () => persisted,

    failStorage(value) {
      failStorage = value;
    },

    lock(value) {
      locked = value;
    },

    advanceTime(ms) {
      now += ms;
    }

  };

}

/* ==========================================
   TEST RUNNER
========================================== */

let passed = 0;
let failed = 0;

function test(name, callback) {

  try {

    const lab = createLab();

    callback(lab);

    passed++;

    console.log("[PASS]", name);

  } catch (error) {

    failed++;

    console.error("[FAIL]", name);

    console.error(
      error.stack || error.message
    );

  }

}

function expectError(result, code) {

  assert.equal(result.ok, false);

  assert.equal(result.error, code);

}

/* ==========================================
   REACTION FUNCTIONAL TESTS
========================================== */

test("VALID_MESSAGE_LIKE", l => {

  const result = l.react();

  assert.equal(result.ok, true);

  assert.deepEqual(
    result.likes,
    [l.A]
  );

  assert.equal(l.writes(), 1);

});

test("VALID_MESSAGE_UNLIKE", l => {

  l.react();

  const result = l.react(
    l.A, l.B, false
  );

  assert.equal(result.ok, true);

  assert.deepEqual(result.likes, []);

  assert.equal(l.writes(), 2);

});

test("DUPLICATE_LIKE_NO_WRITE", l => {

  l.react();

  const before = l.writes();

  assert.equal(l.react().ok, true);

  assert.equal(l.writes(), before);

});

test("DUPLICATE_UNLIKE_NO_WRITE", l => {

  const before = l.writes();

  assert.equal(
    l.react(l.A, l.B, false).ok,
    true
  );

  assert.equal(l.writes(), before);

});

test("BOTH_USERS_LIKE", l => {

  l.react(l.A, l.B, true);

  const result = l.react(
    l.B, l.A, true
  );

  assert.deepEqual(
    result.likes.sort(),
    [l.A, l.B].sort()
  );

});

test("ONE_HEART_PER_USER", l => {

  l.react();

  l.react();

  l.react();

  assert.deepEqual(
    Array.from(l.record(l.A).likes),
    [l.A]
  );

});

/* ==========================================
   ACCESS SECURITY TESTS
========================================== */

test("FOREIGN_MESSAGE_REJECTED", l => {

  l.users[l.C].profile.friends.push(l.A);

  l.users[l.A].profile.friends.push(l.C);

  expectError(

    l.react(l.C, l.A, true),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});

test("UNAUTHENTICATED_REJECTED", l => {

  l.socket.data.authenticated = false;

  expectError(
    l.react(),
    "UNAUTHORIZED"
  );

  assert.equal(l.writes(), 0);

});

test("LOCKED_ACCOUNT_REJECTED", l => {

  l.lock(true);

  expectError(
    l.react(),
    "UNAUTHORIZED"
  );

});

test("INVALID_PAYLOAD_REJECTED", l => {

  for (const payload of [

    null,
    undefined,
    [],
    "invalid",
    123,
    {},
    {
      peer: l.B,
      msgId: l.messageId,
      liked: "true"
    }

  ]) {

    expectError(

      l.request(l.A, payload),

      "INVALID_PAYLOAD"

    );

  }

  assert.equal(l.writes(), 0);

});

test("INVALID_UID_REJECTED", l => {

  for (const peer of [

    "",
    l.A,
    123,
    "X".repeat(129)

  ]) {

    expectError(

      l.react(l.A, peer, true),

      "INVALID_PAYLOAD"

    );

  }

});

test("UNKNOWN_ACCOUNT_REJECTED", l => {

  expectError(

    l.react(l.A, "UNKNOWN_USER", true),

    "ACCOUNT_UNAVAILABLE"

  );

});

test("BLOCKED_USER_REJECTED", l => {

  l.users[l.A].profile.blockedUsers = [
    l.B
  ];

  expectError(
    l.react(),
    "BLOCKED"
  );

});

test("REVERSE_BLOCK_REJECTED", l => {

  l.users[l.B].profile.blockedUsers = [
    l.A
  ];

  expectError(
    l.react(),
    "BLOCKED"
  );

});

test("NON_FRIEND_REJECTED", l => {

  l.users[l.B].profile.friends = [];

  expectError(
    l.react(),
    "FRIENDS_ONLY"
  );

});

test("REVOKED_MESSAGE_REJECTED", l => {

  l.record(l.A).revoked = true;

  l.record(l.B).revoked = true;

  expectError(
    l.react(),
    "MESSAGE_REVOKED"
  );

  assert.equal(l.writes(), 0);

});

test("DELETED_ACCOUNT_REJECTED", l => {

  l.tombstones.add(l.B);

  expectError(
    l.react(),
    "ACCOUNT_UNAVAILABLE"
  );

});

test("DUPLICATE_MESSAGE_ID_REJECTED", l => {

  l.userInbox.get(l.A).push(
    structuredClone(l.record(l.A))
  );

  expectError(
    l.react(),
    "MESSAGE_NOT_FOUND"
  );

});

/* ==========================================
   STORAGE INTEGRITY TESTS
========================================== */

test("BOTH_INBOX_COPIES_SYNC", l => {

  l.react();

  assert.deepEqual(

    Array.from(l.record(l.A).likes),

    Array.from(l.record(l.B).likes)

  );

  assert.equal(
    l.snapshot(),
    l.persisted()
  );

});

test("INCONSISTENT_COPIES_RECOVERY", l => {

  l.record(l.A).likes = [l.A];

  l.record(l.B).likes = [];

  assert.equal(l.react().ok, true);

  assert.deepEqual(

    Array.from(l.record(l.B).likes),

    [l.A]

  );

  assert.equal(l.writes(), 1);

});

test("STORAGE_FAILURE_ROLLBACK", l => {

  const before = l.snapshot();

  const diskBefore = l.persisted();

  l.failStorage(true);

  expectError(
    l.react(),
    "LIKE_FAILED"
  );

  assert.equal(l.snapshot(), before);

  assert.equal(l.persisted(), diskBefore);

  assert.equal(l.writes(), 0);

  assert.equal(l.events.length, 0);

});

test("STORAGE_RETRY_AFTER_FAILURE", l => {

  l.failStorage(true);

  expectError(
    l.react(),
    "LIKE_FAILED"
  );

  l.failStorage(false);

  assert.equal(l.react().ok, true);

  assert.equal(l.writes(), 1);

  assert.equal(
    l.snapshot(),
    l.persisted()
  );

});

test("LEGACY_MESSAGE_COMPATIBILITY", l => {

  delete l.record(l.A).likes;

  delete l.record(l.B).likes;

  assert.equal(l.react().ok, true);

  assert.deepEqual(

    Array.from(l.record(l.A).likes),

    [l.A]

  );

  assert.deepEqual(

    Array.from(l.record(l.B).likes),

    [l.A]

  );

});

test("LEGACY_FIELD_ROLLBACK", l => {

  delete l.record(l.A).likes;

  delete l.record(l.B).likes;

  l.failStorage(true);

  expectError(
    l.react(),
    "LIKE_FAILED"
  );

  assert.equal(

    Object.hasOwn(
      l.record(l.A),
      "likes"
    ),

    false

  );

  assert.equal(

    Object.hasOwn(
      l.record(l.B),
      "likes"
    ),

    false

  );

});

/* ==========================================
   REALTIME DELIVERY TESTS
========================================== */

test("REALTIME_PARTICIPANTS_ONLY", l => {

  l.react();

  const recipients = l.events

    .filter(e =>

      e.event === "chat-message-like-update"

    )

    .map(e => e.uid)

    .sort();

  assert.deepEqual(

    recipients,

    [l.A, l.B].sort()

  );

});

test("MULTI_DEVICE_REALTIME_DELIVERY", l => {

  l.createSocket(l.A, "SOCKET_A_2");

  l.createSocket(l.B, "SOCKET_B_2");

  l.react();

  assert.equal(l.events.length, 4);

});

test("UNAUTHENTICATED_SOCKET_NO_DELIVERY", l => {

  const extra = l.createSocket(
    l.B,
    "SOCKET_B_UNAUTH"
  );

  extra.data.authenticated = false;

  l.react();

  assert.equal(l.events.length, 2);

  assert.equal(

    l.events.some(e =>

      e.socketId === "SOCKET_B_UNAUTH"

    ),

    false

  );

});

test("DISCONNECTED_SOCKET_NO_DELIVERY", l => {

  const extra = l.createSocket(
    l.B,
    "SOCKET_B_OFFLINE"
  );

  extra.connected = false;

  l.react();

  assert.equal(l.events.length, 2);

});

/* ==========================================
   RATE LIMIT TESTS
========================================== */

test("RATE_LIMIT_PROTECTION", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  expectError(
    l.react(),
    "RATE_LIMIT"
  );

  assert.equal(l.writes(), 1);

});

test("RATE_LIMIT_WINDOW_RESET", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  expectError(
    l.react(),
    "RATE_LIMIT"
  );

  l.advanceTime(60001);

  assert.equal(l.react().ok, true);

});


/* ==========================================
   PRIVATE CHAT V2.1C.1
   GLOBAL UID RATE LIMIT LAB
========================================== */

test("GLOBAL_UID_RATE_LIMIT", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(
      l.react(l.A, l.B, true).ok,
      true
    );

  }

  expectError(

    l.react(l.A, l.B, false),

    "RATE_LIMIT"

  );

});


test("INDEPENDENT_UID_RATE_LIMIT", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(
      l.react(l.A, l.B, true).ok,
      true
    );

  }

  expectError(

    l.react(l.A, l.B, true),

    "RATE_LIMIT"

  );

  assert.equal(

    l.react(l.B, l.A, true).ok,

    true

  );

});


test("RATE_LIMIT_SHARED_ACROSS_PEERS", l => {

  l.users[l.A].profile.friends.push(l.C);

  l.users[l.C].profile.friends.push(l.A);

  for (let i = 0; i < 60; i++) {

    assert.equal(
      l.react(l.A, l.B, true).ok,
      true
    );

  }

  expectError(

    l.react(l.A, l.C, true),

    "RATE_LIMIT"

  );

});


test("RATE_LIMIT_REJECTION_NO_WRITE", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  const before = l.snapshot();

  const writes = l.writes();

  const events = l.events.length;

  expectError(

    l.react(l.A, l.B, false),

    "RATE_LIMIT"

  );

  assert.equal(l.snapshot(), before);

  assert.equal(l.writes(), writes);

  assert.equal(l.events.length, events);

});


test("GLOBAL_UID_RATE_WINDOW_RECOVERY", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  expectError(

    l.react(l.A, l.B, false),

    "RATE_LIMIT"

  );

  l.advanceTime(60001);

  const result = l.react(
    l.A,
    l.B,
    false
  );

  assert.equal(result.ok, true);

  assert.deepEqual(result.likes, []);

});



/* ==========================================
   PRIVATE CHAT V2.1C.2
   SERVER REACTION REVISION LAB
========================================== */

test("REACTION_INITIAL_VERSION", l => {

  const result = l.react();

  assert.equal(result.ok, true);

  assert.equal(result.likesVersion, 1);

  assert.equal(l.record(l.A).likesVersion, 1);

  assert.equal(l.record(l.B).likesVersion, 1);

});


test("REACTION_VERSION_MONOTONIC", l => {

  const first = l.react(
    l.A, l.B, true
  );

  const second = l.react(
    l.A, l.B, false
  );

  const third = l.react(
    l.B, l.A, true
  );

  assert.equal(first.likesVersion, 1);

  assert.equal(second.likesVersion, 2);

  assert.equal(third.likesVersion, 3);

});


test("DUPLICATE_REACTION_SAME_VERSION", l => {

  const first = l.react();

  const writes = l.writes();

  const second = l.react();

  assert.equal(

    first.likesVersion,

    second.likesVersion

  );

  assert.equal(l.writes(), writes);

});


test("REACTION_VERSION_BOTH_COPIES", l => {

  l.react();

  l.react(l.B, l.A, true);

  assert.equal(

    l.record(l.A).likesVersion,

    l.record(l.B).likesVersion

  );

  assert.equal(

    l.record(l.A).likesVersion,

    2

  );

});


test("NEWEST_COPY_WINS", l => {

  l.record(l.A).likes = [];

  l.record(l.A).likesVersion = 2;

  l.record(l.B).likes = [l.B];

  l.record(l.B).likesVersion = 5;

  const result = l.react(
    l.A, l.B, true
  );

  assert.equal(result.ok, true);

  assert.equal(result.likesVersion, 6);

  assert.deepEqual(

    result.likes.sort(),

    [l.A, l.B].sort()

  );

});


test("STALE_COPY_REPAIR", l => {

  l.record(l.A).likes = [l.A];

  l.record(l.A).likesVersion = 5;

  l.record(l.B).likes = [];

  l.record(l.B).likesVersion = 2;

  const result = l.react();

  assert.equal(result.ok, true);

  assert.equal(result.likesVersion, 5);

  assert.equal(l.record(l.B).likesVersion, 5);

  assert.deepEqual(

    Array.from(l.record(l.B).likes),

    [l.A]

  );

});


test("CONFLICTING_REVISION_REPAIR", l => {

  l.record(l.A).likes = [l.A];

  l.record(l.A).likesVersion = 5;

  l.record(l.B).likes = [];

  l.record(l.B).likesVersion = 5;

  const result = l.react();

  assert.equal(result.ok, true);

  assert.equal(result.likesVersion, 6);

  assert.equal(l.record(l.B).likesVersion, 6);

});


test("REVOKED_COPY_PRIORITY", l => {

  l.record(l.B).revoked = true;

  const before = l.snapshot();

  expectError(

    l.react(),

    "MESSAGE_REVOKED"

  );

  assert.equal(l.snapshot(), before);

  assert.equal(l.writes(), 0);

  assert.equal(l.events.length, 0);

});


test("REACTION_VERSION_STORAGE_ROLLBACK", l => {

  l.react();

  const before = l.snapshot();

  const persisted = l.persisted();

  l.failStorage(true);

  expectError(

    l.react(l.A, l.B, false),

    "LIKE_FAILED"

  );

  assert.equal(l.snapshot(), before);

  assert.equal(l.persisted(), persisted);

  assert.equal(l.record(l.A).likesVersion, 1);

  assert.equal(l.record(l.B).likesVersion, 1);

});


test("REACTION_VERSION_REALTIME_PAYLOAD", l => {

  const result = l.react();

  assert.equal(result.likesVersion, 1);

  assert.equal(l.events.length, 2);

  for (const event of l.events) {

    assert.equal(

      event.payload.likesVersion,

      result.likesVersion

    );

  }

});


test("REACTION_VERSION_EXHAUSTION", l => {

  l.record(l.A).likesVersion =
    Number.MAX_SAFE_INTEGER;

  l.record(l.B).likesVersion =
    Number.MAX_SAFE_INTEGER;

  expectError(

    l.react(),

    "LIKE_VERSION_EXHAUSTED"

  );

  assert.equal(l.writes(), 0);

  assert.equal(l.events.length, 0);

});


test("DUPLICATE_PEER_COPY_REJECTED", l => {

  l.userInbox.get(l.B).push(

    structuredClone(l.record(l.B))

  );

  expectError(

    l.react(),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});


/* ==========================================
   PRIVATE CHAT V2.1C.2B
   MULTI-SOCKET SECURITY LAB
========================================== */

test("MULTI_SOCKET_SHARED_UID_LIMIT", l => {

  const second = l.createSocket(
    l.A,
    "SOCKET_A_SECOND"
  );

  for (let i = 0; i < 30; i++) {

    assert.equal(l.react().ok, true);

  }

  const payload = {
    peer: l.B,
    msgId: l.messageId,
    liked: true
  };

  for (let i = 0; i < 30; i++) {

    assert.equal(

      l.requestFromSocket(
        second,
        payload
      ).ok,

      true

    );

  }

  expectError(

    l.requestFromSocket(second, payload),

    "RATE_LIMIT"

  );

  expectError(

    l.react(),

    "RATE_LIMIT"

  );

  assert.equal(l.writes(), 1);

});


test("RECONNECT_CANNOT_RESET_UID_LIMIT", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  l.socket.connected = false;

  const replacement = l.createSocket(

    l.A,

    "SOCKET_A_RECONNECTED"

  );

  expectError(

    l.requestFromSocket(replacement, {

      peer: l.B,

      msgId: l.messageId,

      liked: false

    }),

    "RATE_LIMIT"

  );

  assert.equal(l.writes(), 1);

});


test("INDEPENDENT_SOCKET_UID_ISOLATION", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  const second = l.sockets.get(
    "SOCKET_B"
  );

  const result = l.requestFromSocket(

    second,

    {
      peer: l.A,
      msgId: l.messageId,
      liked: true
    }

  );

  assert.equal(result.ok, true);

  assert.equal(result.likesVersion, 2);

  assert.deepEqual(

    result.likes.sort(),

    [l.A, l.B].sort()

  );

});


test("MULTI_DEVICE_REVISION_SEQUENCE", l => {

  const second = l.createSocket(

    l.A,

    "SOCKET_A_SECOND"

  );

  const first = l.react();

  const next = l.requestFromSocket(

    second,

    {
      peer: l.B,
      msgId: l.messageId,
      liked: false
    }

  );

  const last = l.react();

  assert.equal(first.likesVersion, 1);

  assert.equal(next.likesVersion, 2);

  assert.equal(last.likesVersion, 3);

  assert.equal(l.record(l.A).likesVersion, 3);

  assert.equal(l.record(l.B).likesVersion, 3);

  assert.equal(l.writes(), 3);

});


test("MULTI_SOCKET_WINDOW_RECOVERY", l => {

  for (let i = 0; i < 60; i++) {

    assert.equal(l.react().ok, true);

  }

  const second = l.createSocket(

    l.A,

    "SOCKET_A_SECOND"

  );

  const payload = {
    peer: l.B,
    msgId: l.messageId,
    liked: false
  };

  expectError(

    l.requestFromSocket(second, payload),

    "RATE_LIMIT"

  );

  l.advanceTime(60001);

  const result = l.requestFromSocket(

    second,

    payload

  );

  assert.equal(result.ok, true);

  assert.equal(result.likesVersion, 2);

  assert.deepEqual(result.likes, []);

});


/* ==========================================
   PRIVATE CHAT V2.1C.3A
   REPLY TARGET SECURITY LAB
========================================== */

test("VALID_REPLY_TO_OWN_MESSAGE", l => {

  const result = l.validateReply();

  assert.equal(result.ok, true);

  assert.equal(result.replyTo, l.messageId);

});


test("VALID_REPLY_TO_PEER_MESSAGE", l => {

  const result = l.validateReply(

    l.B,

    l.A,

    l.messageId

  );

  assert.equal(result.ok, true);

  assert.equal(result.replyTo, l.messageId);

});


test("NORMAL_MESSAGE_WITHOUT_REPLY", l => {

  const result = l.validateReply(

    l.A,

    l.B,

    null

  );

  assert.equal(result.ok, true);

  assert.equal(result.replyTo, null);

});


test("INVALID_REPLY_PAYLOAD", l => {

  for (const value of [

    "",

    123,

    true,

    [],

    {},

    "X".repeat(129)

  ]) {

    expectError(

      l.validateReply(l.A, l.B, value),

      "INVALID_REPLY"

    );

  }

});


test("SELF_REFERENCE_REPLY_REJECTED", l => {

  expectError(

    l.validateReply(

      l.A,

      l.B,

      l.messageId,

      l.messageId

    ),

    "INVALID_REPLY"

  );

});


test("UNKNOWN_REPLY_TARGET_REJECTED", l => {

  expectError(

    l.validateReply(

      l.A,

      l.B,

      "UNKNOWN_MESSAGE"

    ),

    "REPLY_UNAVAILABLE"

  );

});


test("FOREIGN_REPLY_TARGET_REJECTED", l => {

  expectError(

    l.validateReply(

      l.C,

      l.A,

      l.messageId

    ),

    "REPLY_UNAVAILABLE"

  );

});


test("WRONG_CONVERSATION_REPLY_REJECTED", l => {

  expectError(

    l.validateReply(

      l.A,

      l.C,

      l.messageId

    ),

    "REPLY_UNAVAILABLE"

  );

});


test("REVOKED_REPLY_TARGET_REJECTED", l => {

  l.record(l.A).revoked = true;

  l.record(l.B).revoked = true;

  expectError(

    l.validateReply(),

    "REPLY_UNAVAILABLE"

  );

});


test("REVOKED_PEER_COPY_PRIORITY", l => {

  l.record(l.B).revoked = true;

  expectError(

    l.validateReply(),

    "REPLY_UNAVAILABLE"

  );

});


test("LEGACY_REVOKED_TEXT_PRIORITY", l => {

  l.record(l.B).text = "__REVOKED__";

  expectError(

    l.validateReply(),

    "REPLY_UNAVAILABLE"

  );

});


test("DUPLICATE_REPLY_TARGET_REJECTED", l => {

  l.userInbox.get(l.A).push(

    structuredClone(l.record(l.A))

  );

  expectError(

    l.validateReply(),

    "REPLY_UNAVAILABLE"

  );

});


test("DUPLICATE_PEER_REPLY_COPY_REJECTED", l => {

  l.userInbox.get(l.B).push(

    structuredClone(l.record(l.B))

  );

  expectError(

    l.validateReply(),

    "REPLY_UNAVAILABLE"

  );

});


test("REPLY_VALIDATION_NO_DATABASE_WRITE", l => {

  const before = l.snapshot();

  const persisted = l.persisted();

  assert.equal(

    l.validateReply().ok,

    true

  );

  assert.equal(l.snapshot(), before);

  assert.equal(l.persisted(), persisted);

  assert.equal(l.writes(), 0);

  assert.equal(l.events.length, 0);

});


test("REPLY_AFTER_REACTION_COMPATIBILITY", l => {

  l.react();

  l.react(l.B, l.A, true);

  const before = l.snapshot();

  const writes = l.writes();

  const result = l.validateReply();

  assert.equal(result.ok, true);

  assert.equal(result.replyTo, l.messageId);

  assert.equal(l.snapshot(), before);

  assert.equal(l.writes(), writes);

  assert.equal(l.record(l.A).likesVersion, 2);

});



/* ==========================================
   PRIVATE CHAT V2.1C.3B
   REVOCATION SECURITY LAB
========================================== */

test("VALID_OWNER_REVOCATION", l => {

  const result = l.revoke();

  assert.equal(result.ok, true);

  assert.equal(l.record(l.A).revoked, true);

  assert.equal(l.record(l.B).revoked, true);

  assert.equal(

    l.record(l.A).text,

    "__REVOKED__"

  );

  assert.equal(

    l.record(l.B).text,

    "__REVOKED__"

  );

  assert.equal(l.writes(), 1);

});


test("PEER_CANNOT_REVOKE_MESSAGE", l => {

  expectError(

    l.revoke(l.B, {

      msgId: l.messageId,

      to: l.A

    }),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});


test("FOREIGN_USER_CANNOT_REVOKE", l => {

  expectError(

    l.revoke(l.C, {

      msgId: l.messageId,

      to: l.B

    }),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});


test("UNAUTHENTICATED_REVOCATION_REJECTED", l => {

  l.socket.data.authenticated = false;

  expectError(

    l.revoke(),

    "UNAUTHORIZED"

  );

  assert.equal(l.writes(), 0);

});


test("LOCKED_REVOCATION_REJECTED", l => {

  l.lock(true);

  expectError(

    l.revoke(),

    "UNAUTHORIZED"

  );

  assert.equal(l.writes(), 0);

});


test("INVALID_REVOCATION_PAYLOAD", l => {

  for (const payload of [

    null,

    [],

    123,

    "invalid",

    {},

    { msgId: "" },

    { msgId: true },

    { msgId: -1 },

    { msgId: {} },

    { msgId: "X".repeat(129) },

    { msgId: l.messageId, to: 123 },

    { msgId: l.messageId, to: "" },

    { msgId: l.messageId, to: l.A }

  ]) {

    expectError(

      l.revoke(l.A, payload),

      "INVALID_PAYLOAD"

    );

  }

  assert.equal(l.writes(), 0);

  assert.equal(l.events.length, 0);

});


test("UNKNOWN_REVOCATION_TARGET", l => {

  expectError(

    l.revoke(l.A, {

      msgId: "UNKNOWN_MESSAGE",

      to: l.B

    }),

    "MESSAGE_NOT_FOUND"

  );

});


test("WRONG_PEER_REVOCATION_REJECTED", l => {

  expectError(

    l.revoke(l.A, {

      msgId: l.messageId,

      to: l.C

    }),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});


test("DUPLICATE_OWNER_COPY_REVOCATION", l => {

  l.userInbox.get(l.A).push(

    structuredClone(l.record(l.A))

  );

  expectError(

    l.revoke(),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});


test("DUPLICATE_PEER_COPY_REVOCATION", l => {

  l.userInbox.get(l.B).push(

    structuredClone(l.record(l.B))

  );

  expectError(

    l.revoke(),

    "MESSAGE_NOT_FOUND"

  );

  assert.equal(l.writes(), 0);

});


test("DUPLICATE_REVOCATION_NO_WRITE", l => {

  assert.equal(l.revoke().ok, true);

  const before = l.snapshot();

  const writes = l.writes();

  assert.equal(l.revoke().ok, true);

  assert.equal(l.snapshot(), before);

  assert.equal(l.writes(), writes);

});


test("REVOCATION_CLEARS_LIKES_AND_REPLY", l => {

  l.react();

  l.react(l.B, l.A, true);

  l.record(l.A).replyTo = "OLD_MESSAGE";

  l.record(l.B).replyTo = "OLD_MESSAGE";

  assert.equal(l.revoke().ok, true);

  for (const uid of [l.A, l.B]) {

    const message = l.record(uid);

    assert.equal(message.revoked, true);

    assert.deepEqual(

      Array.from(message.likes),

      []

    );

    assert.equal(message.replyTo, null);

  }

});


test("REVOCATION_STORAGE_ROLLBACK", l => {

  l.react();

  const before = l.snapshot();

  const persisted = l.persisted();

  const writes = l.writes();

  const events = l.events.length;

  l.failStorage(true);

  expectError(

    l.revoke(),

    "REVOKE_FAILED"

  );

  assert.equal(l.snapshot(), before);

  assert.equal(l.persisted(), persisted);

  assert.equal(l.writes(), writes);

  assert.equal(l.events.length, events);

});


test("REVOCATION_RETRY_AFTER_FAILURE", l => {

  l.failStorage(true);

  expectError(

    l.revoke(),

    "REVOKE_FAILED"

  );

  l.failStorage(false);

  assert.equal(l.revoke().ok, true);

  assert.equal(l.writes(), 1);

  assert.equal(l.snapshot(), l.persisted());

});


test("REVOCATION_PARTICIPANTS_ONLY", l => {

  assert.equal(l.revoke().ok, true);

  const recipients = l.events

    .filter(e =>

      e.event === "revoke-message"

    )

    .map(e => e.uid)

    .sort();

  assert.deepEqual(

    recipients,

    [l.A, l.B].sort()

  );

});


test("REVOCATION_MULTI_DEVICE_DELIVERY", l => {

  l.createSocket(

    l.A,

    "SOCKET_A_SECOND"

  );

  l.createSocket(

    l.B,

    "SOCKET_B_SECOND"

  );

  assert.equal(l.revoke().ok, true);

  assert.equal(l.events.length, 4);

  assert.equal(

    l.events.some(e => e.uid === l.C),

    false

  );

});


test("REVOCATION_BLOCKS_FUTURE_REACTION", l => {

  assert.equal(l.revoke().ok, true);

  const before = l.snapshot();

  expectError(

    l.react(),

    "MESSAGE_REVOKED"

  );

  expectError(

    l.react(l.B, l.A, true),

    "MESSAGE_REVOKED"

  );

  assert.equal(l.snapshot(), before);

});


test("REVOCATION_BLOCKS_FUTURE_REPLY", l => {

  assert.equal(l.revoke().ok, true);

  expectError(

    l.validateReply(),

    "REPLY_UNAVAILABLE"

  );

  expectError(

    l.validateReply(l.B, l.A),

    "REPLY_UNAVAILABLE"

  );

});


test("PARTIAL_REVOCATION_COPY_REPAIR", l => {

  l.record(l.A).revoked = true;

  l.record(l.A).text = "__REVOKED__";

  l.record(l.B).revoked = false;

  l.record(l.B).likes = [l.B];

  assert.equal(l.revoke().ok, true);

  assert.equal(l.record(l.B).revoked, true);

  assert.equal(

    l.record(l.B).text,

    "__REVOKED__"

  );

  assert.deepEqual(

    Array.from(l.record(l.B).likes),

    []

  );

  assert.equal(l.writes(), 1);

});


test("DELETED_OWNER_REVOCATION_REJECTED", l => {

  l.tombstones.add(l.A);

  expectError(

    l.revoke(),

    "ACCOUNT_UNAVAILABLE"

  );

  assert.equal(l.writes(), 0);

  assert.equal(l.events.length, 0);

});


/* ==========================================
   FINAL REPORT
========================================== */

const total = passed + failed;

console.log("");

console.log(
  "===== PRIVATE CHAT V2.1B LAB ====="
);

console.log("PASSED=" + passed);

console.log("FAILED=" + failed);

console.log(
  "TOTAL=" + passed + "/" + total
);

if (failed > 0) {

  console.error(
    "[FAILED] PRIVATE_CHAT_SECURITY_LAB"
  );

  process.exitCode = 1;

} else {

  console.log(
    "[SUCCESS] PRIVATE_CHAT_SECURITY_LAB"
  );

}
