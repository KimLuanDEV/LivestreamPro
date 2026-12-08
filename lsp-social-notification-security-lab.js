"use strict";

/* ==========================================
   LIVESTREAM PRO
   SOCIAL NOTIFICATION STORAGE LAB V1.0G.1

   Isolated test environment.
   No production server startup.
   No production database access.
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const SERVER_FILE = path.join(
  __dirname,
  "server.js"
);

const source = fs.readFileSync(
  SERVER_FILE,
  "utf8"
);

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-notification-lab-")
);

const notificationFile = path.join(
  tempDir,
  "social_notifications.json"
);

const DAY = 24 * 60 * 60 * 1000;

let clock = Date.now();

let users;
let lpPosts;

const tombstones = new Set();

let failWrite = false;
let writeCount = 0;

let passed = 0;
let failed = 0;


/* ==========================================
   EXTRACT REAL SERVER FUNCTIONS
========================================== */

/* ==========================================
   FUNCTION EXTRACTION ENGINE V1.1
   SYNTAX VERIFIED EXTRACTION
========================================== */

function extractFunction(name) {

  const marker = "function " + name + "(";

  const start = source.indexOf(marker);

  if (start < 0) {

    throw new Error(
      "FUNCTION_NOT_FOUND: " + name
    );

  }

  let cursor = start + marker.length;

  while (cursor < source.length) {

    const end = source.indexOf("}", cursor);

    if (end < 0) {

      break;

    }

    const candidate = source.slice(
      start,
      end + 1
    );

    try {

      /*
        Compile only.

        Do not execute the extracted
        function during validation.
      */

      new vm.Script(

        "(" + candidate + "\n)",

        {

          filename:
            "extract-" + name + ".js"

        }

      );

      console.log(

        "[EXTRACT PASS] " +

        name +

        " (" +

        candidate.length +

        " chars)"

      );

      return candidate;

    } catch (error) {

      if (!(error instanceof SyntaxError)) {

        throw error;

      }

      /*
        Function is not complete yet.
        Continue to the next closing brace.
      */

      cursor = end + 1;

    }

  }

  throw new Error(

    "FUNCTION_EXTRACTION_FAILED: " +

    name

  );

}

const functionNames = [

  "timeRaceSaveJsonAtomic",

  "getPost",

  "canViewSocialPost",

  "lspNotificationValidId",

  "lspValidateNotificationRecord",

  "lspValidateNotificationDatabase",

  "lspLoadSocialNotifications",

  "lspSaveSocialNotifications",

  "lspCloneSocialNotifications",

  "lspTrimSocialNotifications",

  "lspGetSocialNotifications",

  "lspGetSocialNotificationUnread",

  "lspCleanupSocialNotifications",

  "lspCreateSocialNotifications",

  "lspCreateSocialNotification",

  "lspMarkSocialNotificationRead",

  "lspMarkAllSocialNotificationsRead",

"lspNotificationAccountAllowed",

"lspNotificationSocketUid",

"lspNotificationUsersBlocked",

"lspNotificationReferenceValid",
"lspCanReadSocialNotification",

"lspBuildSocialNotificationSnapshot",

"lspRegisterSocialNotificationSocket",

"lspEmitSocialNotificationChanged",

"lspEmitCreatedSocialNotifications"

];


/* ==========================================
   ISOLATED FILESYSTEM ADAPTER
========================================== */

function safePath(filename) {

  const resolved = path.resolve(filename);

  if (

    resolved !== tempDir &&

    !resolved.startsWith(
      tempDir + path.sep
    )

  ) {

    throw new Error(
      "LAB_PATH_ESCAPE_BLOCKED"
    );

  }

  return resolved;

}


/* ===== WINDOWS DIRECTORY FSYNC SIMULATION ===== */

const LAB_DIRECTORY_FD = -10001;

const labFS = {

  readFileSync(filename, ...args) {

    return fs.readFileSync(
      safePath(filename),
      ...args
    );

  },

openSync(filename, ...args) {

  const resolved = safePath(filename);

  if (

    process.platform === "win32" &&

    args[0] === "r" &&

    fs.existsSync(resolved) &&

    fs.statSync(resolved).isDirectory()

  ) {

    return LAB_DIRECTORY_FD;

  }

  return fs.openSync(

    resolved,

    ...args

  );

},

  writeFileSync(fd, ...args) {

    if (failWrite) {

      throw new Error(
        "LAB_SIMULATED_WRITE_FAILURE"
      );

    }

    writeCount++;

    return fs.writeFileSync(
      fd,
      ...args
    );

  },

fsyncSync(fd) {

  if (fd === LAB_DIRECTORY_FD) {

    return;

  }

  return fs.fsyncSync(fd);

},

closeSync(fd) {

  if (fd === LAB_DIRECTORY_FD) {

    return;

  }

  return fs.closeSync(fd);

},

  renameSync(from, to) {

    return fs.renameSync(

      safePath(from),

      safePath(to)

    );

  },

  unlinkSync(filename) {

    return fs.unlinkSync(
      safePath(filename)
    );

  }

};


/* ==========================================
   CONTROLLED LAB CLOCK
========================================== */

class LabDate extends Date {

  static now() {
    return clock;
  }

}


/* ==========================================
   BUILD SANDBOX
========================================== */


/* ==========================================
   SOCIAL NOTIFICATION SECURITY LAB
   SOCKET.IO SIMULATOR
========================================== */

const labSockets = new Map();

let socketSequence = 0;

function makeSocket(uid, authenticated = true) {

  const handlers = new Map();

  const emitted = [];

  const socket = {

    id: "lab-socket-" + (++socketSequence),

    connected: true,

    data: {

      uid,

      authenticated

    },

    handlers,

    emitted,

    on(event, handler) {

      handlers.set(event, handler);

    },

    emit(event, ...args) {

      emitted.push({

        event,

        args

      });

    }

  };

  labSockets.set(socket.id, socket);

  return socket;

}


function registerSocket(uid, authenticated = true) {

  const socket = makeSocket(

    uid,

    authenticated

  );

  context.lspRegisterSocialNotificationSocket(

    socket

  );

  return socket;

}


function request(socket, event, payload = {}) {

  const handler = socket.handlers.get(event);

  assert.equal(

    typeof handler,

    "function",

    "Missing socket handler: " + event

  );

  let response;

  let ackCount = 0;

  handler(payload, result => {

    response = result;

    ackCount++;

  });

  assert.equal(

    ackCount,

    1,

    "Expected exactly one ACK"

  );

  return response;

}


function assertRejected(response, error) {

  assert.equal(response?.ok, false);

  assert.equal(response?.error, error);

}


function countRealtime(socket) {

  return socket.emitted.filter(

    item =>

      item.event === "lp-notification-changed"

  ).length;

}


const context = vm.createContext({

  fs: labFS,

  path,

  crypto,

  console,

  Date: LabDate,

  SOCIAL_NOTIFICATION_FILE:
    notificationFile,

  SOCIAL_NOTIFICATION_MAX: 200,

  SOCIAL_NOTIFICATION_TTL:
    30 * DAY,

  SOCIAL_NOTIFICATION_TYPES:
    new Set([

      "new-post",
      "post-like",
      "post-comment",
      "comment-like",
      "comment-reply",
      "reply-like",
      "reply-child",
      "reply-child-like",
      "post-gift"

    ]),

  lspSocialNotificationCache: null,

  lspDeletionTombstones: tombstones,

  loadUsersReadOnly: () => users,

normalizeAvatar: value =>

  value || "/icons/icon-192.png",


lspInboxSockets: uid =>

  Array.from(labSockets.values())

    .filter(socket =>

      socket.connected &&

      socket.data.authenticated === true &&

      socket.data.uid === uid

    ),


lspSocialReject: (

  socket,

  event,

  error,

  ack

) => {

  if (typeof ack === "function") {

    ack({

      ok: false,

      event,

      error

    });

  }

}

});


Object.defineProperty(

  context,

  "lpPosts",

  {

    get() {
      return lpPosts;
    }

  }

);


vm.runInContext(

  functionNames
    .map(extractFunction)
    .join("\n\n"),

  context,

  {

    filename:
      "notification-storage-extracted.js",

    timeout: 5000

  }

);


/* ==========================================
   TEST FIXTURES
========================================== */

function makeUser(name, friends = []) {

  return {

    role: "user",

    profile: {

      name,

      friends,

      friendRequests: [],

      blockedUsers: [],

      accountBlocked: false

    }

  };

}


function reset() {

  labSockets.clear();

socketSequence = 0;

  fs.rmSync(

    notificationFile,

    { force: true }

  );

  context.lspSocialNotificationCache = null;

  tombstones.clear();

  failWrite = false;

  writeCount = 0;

  clock = Date.now();

  users = {

    Alice: makeUser(
      "Alice",
      ["Bob", "Carol"]
    ),

    Bob: makeUser(
      "Bob",
      ["Alice", "Carol"]
    ),

    Carol: makeUser(
      "Carol",
      ["Alice", "Bob"]
    ),

    Stranger: makeUser(
      "Stranger"
    )

  };

  lpPosts = [

    {

      id: "post-1",

      uid: "Alice",

      text: "LAB POST",

      likes: [],

      comments: []

    }

  ];

}


function create(

  uid = "Alice",

  overrides = {}

) {

  return context.lspCreateSocialNotification(

    uid,

    {

      type: "post-like",

      actorUid: "Bob",

      postId: "post-1",

      ...overrides

    }

  );

}


function list(uid = "Alice") {

  return context.lspGetSocialNotifications(
    uid
  );

}


function readDisk() {

  return JSON.parse(

    fs.readFileSync(
      notificationFile,
      "utf8"
    )

  );

}


function clearCache() {

  context.lspSocialNotificationCache = null;

}


function test(name, handler) {

  try {

    reset();

    handler();

    passed++;

    console.log("[PASS] " + name);

  } catch (error) {

    failed++;

    console.error(

      "[FAIL] " + name,

      error.message

    );

  }

}


/* ==========================================
   START TESTS
========================================== */

console.log(
  "===== SOCIAL NOTIFICATION SECURITY LAB ====="
);

console.log(
  "[LAB] Extracted functions: " +
  functionNames.length
);

console.log(
  "[LAB] Temporary database: " +
  notificationFile
);

if (process.platform === "win32") {

  console.log(
    "[LAB] Windows directory fsync simulated"
  );

}


try {

  /* ========================================
     GROUP A - DATABASE INTEGRITY
  ======================================== */

  test("EMPTY_DATABASE_INITIALIZATION", () => {

    const db =
      context.lspLoadSocialNotifications();

    assert.equal(db.version, 1);

    assert.equal(
      Object.keys(db.users).length,
      0
    );

  });


  test("CORRUPTED_JSON_REJECTED", () => {

    fs.writeFileSync(
      notificationFile,
      "{ broken json"
    );

    assert.throws(() => {

      context.lspLoadSocialNotifications();

    });

  });


  test("INVALID_DATABASE_VERSION", () => {

    assert.throws(() => {

      context.lspValidateNotificationDatabase({

        version: 99,

        users: {}

      });

    });

  });


  test("INVALID_NOTIFICATION_TYPE", () => {

    create();

    const db = readDisk();

    db.users.Alice[0].type =
      "invalid-type";

    assert.throws(() => {

      context.lspValidateNotificationDatabase(db);

    });

  });


  test("DUPLICATE_NOTIFICATION_ID", () => {

    create();

    const db = readDisk();

    db.users.Alice.push({

      ...db.users.Alice[0],

      key: "different-key"

    });

    assert.throws(() => {

      context.lspValidateNotificationDatabase(db);

    });

  });


  test("DUPLICATE_NOTIFICATION_KEY", () => {

    create();

    const db = readDisk();

    db.users.Alice.push({

      ...db.users.Alice[0],

      id: crypto.randomUUID()

    });

    assert.throws(() => {

      context.lspValidateNotificationDatabase(db);

    });

  });


  /* ========================================
     GROUP B - NOTIFICATION CREATION
  ======================================== */

  test("VALID_NOTIFICATION_CREATION", () => {

    assert.ok(create());

    assert.equal(list().length, 1);

    assert.equal(
      list()[0].actorUid,
      "Bob"
    );

  });


  test("SELF_NOTIFICATION_REJECTED", () => {

    assert.equal(

      create("Bob"),

      null

    );

  });


  test("UNKNOWN_RECIPIENT_REJECTED", () => {

    assert.equal(

      create("UnknownUser"),

      null

    );

  });


  test("BLOCKED_ACCOUNT_REJECTED", () => {

    users.Alice.profile.accountBlocked = true;

    assert.equal(create(), null);

  });


  test("DELETED_ACCOUNT_REJECTED", () => {

    tombstones.add("Alice");

    assert.equal(create(), null);

  });


  test("POST_LIKE_DEDUPLICATION", () => {

    assert.ok(create());

    assert.equal(create(), null);

    assert.equal(list().length, 1);

    assert.equal(writeCount, 1);

  });


  test("UNIQUE_COMMENT_ACTIONS", () => {

    for (const id of ["comment-1", "comment-2"]) {

      assert.ok(create("Alice", {

        type: "post-comment",

        targetId: id,

        actionId: id

      }));

    }

    assert.equal(list().length, 2);

  });


  test("GIFT_REQUEST_DEDUPLICATION", () => {

    const data = {

      type: "post-gift",

      actionId: "gift-request-1",

      amount: 100

    };

    assert.ok(create("Alice", data));

    assert.equal(

      create("Alice", data),

      null

    );

    assert.equal(list().length, 1);

  });


  test("ALL_NINE_NOTIFICATION_TYPES", () => {

    const types = [

      "new-post",
      "post-like",
      "post-comment",
      "comment-like",
      "comment-reply",
      "reply-like",
      "reply-child",
      "reply-child-like",
      "post-gift"

    ];

    for (const type of types) {

      assert.ok(

        create("Alice", {

          type,

          targetId: "target-" + type,

          actionId: "action-" + type,

          amount: type === "post-gift"
            ? 100
            : 0

        }),

        type

      );

    }

    assert.equal(list().length, 9);

  });


  /* ========================================
     GROUP C - STORAGE AND PERSISTENCE
  ======================================== */

  test("MAX_200_NOTIFICATIONS", () => {

    for (let i = 0; i < 205; i++) {

      clock++;

      create("Alice", {

        type: "post-comment",

        actionId: "comment-" + i,

        targetId: "comment-" + i

      });

    }

    assert.equal(list().length, 200);

    assert.equal(

      readDisk().users.Alice.length,

      200

    );

    assert.equal(

      list()[0].targetId,

      "comment-204"

    );

    assert.equal(

      list()[199].targetId,

      "comment-5"

    );

  });


  test("NEWEST_NOTIFICATION_FIRST", () => {

    create();

    clock += 1000;

    create("Alice", {

      type: "post-comment",

      actionId: "new-comment",

      targetId: "new-comment"

    });

    assert.equal(

      list()[0].type,

      "post-comment"

    );

  });


  test("TTL_30_DAY_CLEANUP", () => {

    create();

    clock += 31 * DAY;

    assert.equal(list().length, 0);

    assert.equal(

      context.lspCleanupSocialNotifications(),

      1

    );

    assert.equal(

      Object.keys(readDisk().users).length,

      0

    );

  });


  test("RECIPIENT_DATA_ISOLATION", () => {

    create("Alice");

    create("Carol");

    assert.equal(list("Alice").length, 1);

    assert.equal(list("Carol").length, 1);

    assert.equal(list("Bob").length, 0);

    assert.notEqual(

      list("Alice")[0].id,

      list("Carol")[0].id

    );

  });


  test("ATOMIC_BATCH_WRITE", () => {

    const result =

      context.lspCreateSocialNotifications(

        ["Alice", "Carol", "Alice"],

        {

          type: "post-like",

          actorUid: "Bob",

          postId: "post-1"

        }

      );

    assert.equal(result.length, 2);

    assert.equal(writeCount, 1);

    assert.equal(

      fs.readdirSync(tempDir)

        .filter(name => name.endsWith(".tmp"))

        .length,

      0

    );

    assert.equal(

      Object.keys(readDisk().users).length,

      2

    );

  });


  test("PERSISTENCE_AFTER_CACHE_RESET", () => {

    create();

    const id = list()[0].id;

    clearCache();

    assert.equal(list().length, 1);

    assert.equal(list()[0].id, id);

  });


  test("WRITE_FAILURE_CACHE_SAFETY", () => {

    create();

    const before = fs.readFileSync(

      notificationFile,

      "utf8"

    );

    failWrite = true;

    assert.throws(() => {

      create("Alice", {

        type: "post-comment",

        actionId: "failed-comment",

        targetId: "failed-comment"

      });

    });

    failWrite = false;

    assert.equal(

      fs.readFileSync(

        notificationFile,

        "utf8"

      ),

      before

    );

    assert.equal(list().length, 1);

    assert.equal(

      fs.readdirSync(tempDir)

        .filter(name => name.endsWith(".tmp"))

        .length,

      0

    );

  });


  /* ========================================
     GROUP D - READ STATE
  ======================================== */

  test("UNREAD_COUNT_ACCURACY", () => {

    create();

    create("Alice", {

      type: "post-comment",

      actionId: "comment-1"

    });

    assert.equal(

      context.lspGetSocialNotificationUnread(
        "Alice"
      ),

      2

    );

  });


  test("SINGLE_NOTIFICATION_READ", () => {

    create();

    assert.equal(

      context.lspMarkSocialNotificationRead(

        "Alice",

        list()[0].id

      ),

      true

    );

    assert.equal(

      context.lspGetSocialNotificationUnread(
        "Alice"
      ),

      0

    );

    assert.ok(list()[0].readAt > 0);

  });


  test("MARK_ALL_NOTIFICATIONS_READ", () => {

    create();

    create("Alice", {

      type: "post-comment",

      actionId: "comment-1"

    });

    assert.equal(

      context.lspMarkAllSocialNotificationsRead(
        "Alice"
      ),

      2

    );

    assert.equal(

      context.lspGetSocialNotificationUnread(
        "Alice"
      ),

      0

    );

  });


  test("READ_TIMESTAMP_IDEMPOTENCY", () => {

    create();

    const id = list()[0].id;

    context.lspMarkSocialNotificationRead(
      "Alice",
      id
    );

    const first = list()[0].readAt;

    const previousWrites = writeCount;

    clock += 5000;

    context.lspMarkSocialNotificationRead(
      "Alice",
      id
    );

    assert.equal(list()[0].readAt, first);

    assert.equal(writeCount, previousWrites);

  });


  test("CROSS_UID_READ_REJECTED", () => {

    create("Alice");

    const id = list("Alice")[0].id;

    assert.equal(

      context.lspMarkSocialNotificationRead(

        "Carol",

        id

      ),

      false

    );

    assert.equal(

      list("Alice")[0].readAt,

      0

    );

  });


  test("READ_STATE_PERSISTENCE", () => {

    create();

    const id = list()[0].id;

    context.lspMarkSocialNotificationRead(

      "Alice",

      id

    );

    const readAt = list()[0].readAt;

    clearCache();

    assert.equal(

      list()[0].readAt,

      readAt

    );

    assert.equal(

      context.lspGetSocialNotificationUnread(
        "Alice"
      ),

      0

    );

  });


  /* ==========================================
   GROUP E - AUTHENTICATION
========================================== */

test("AUTHENTICATED_REQUEST", () => {

  create();

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.ok, true);

  assert.equal(result.items.length, 1);

  assert.equal(result.unread, 1);

});


test("UNAUTHENTICATED_REQUEST_REJECTED", () => {

  const socket = registerSocket(

    "Alice",

    false

  );

  assertRejected(

    request(socket, "lp-notification-request"),

    "AUTH_REQUIRED"

  );

});


test("DISCONNECTED_SOCKET_REJECTED", () => {

  const socket = registerSocket("Alice");

  socket.connected = false;

  assertRejected(

    request(socket, "lp-notification-request"),

    "AUTH_REQUIRED"

  );

});


test("UNKNOWN_ACCOUNT_REJECTED", () => {

  const socket = registerSocket("Unknown");

  assertRejected(

    request(socket, "lp-notification-request"),

    "AUTH_REQUIRED"

  );

});


test("BLOCKED_ACCOUNT_REQUEST_REJECTED", () => {

  users.Alice.profile.accountBlocked = true;

  const socket = registerSocket("Alice");

  assertRejected(

    request(socket, "lp-notification-request"),

    "AUTH_REQUIRED"

  );

});


test("DELETED_ACCOUNT_REQUEST_REJECTED", () => {

  tombstones.add("Alice");

  const socket = registerSocket("Alice");

  assertRejected(

    request(socket, "lp-notification-request"),

    "AUTH_REQUIRED"

  );

});


/* ==========================================
   GROUP F - PAYLOAD SECURITY
========================================== */

test("FORGED_UID_REJECTED", () => {

  const socket = registerSocket("Carol");

  assertRejected(

    request(

      socket,

      "lp-notification-request",

      { uid: "Alice" }

    ),

    "INVALID_NOTIFICATION_PAYLOAD"

  );

});


test("FORGED_POST_ID_REJECTED", () => {

  const socket = registerSocket("Carol");

  assertRejected(

    request(

      socket,

      "lp-notification-open",

      {

        notificationId: "fake-id",

        postId: "post-1"

      }

    ),

    "INVALID_NOTIFICATION_ID"

  );

});


test("INVALID_ARRAY_PAYLOAD_REJECTED", () => {

  const socket = registerSocket("Alice");

  assertRejected(

    request(

      socket,

      "lp-notification-request",

      []

    ),

    "INVALID_NOTIFICATION_PAYLOAD"

  );

});


test("EMPTY_NOTIFICATION_ID_REJECTED", () => {

  const socket = registerSocket("Alice");

  assertRejected(

    request(

      socket,

      "lp-notification-read",

      { notificationId: "" }

    ),

    "INVALID_NOTIFICATION_ID"

  );

});


test("OVERSIZED_NOTIFICATION_ID_REJECTED", () => {

  const socket = registerSocket("Alice");

  assertRejected(

    request(

      socket,

      "lp-notification-open",

      { notificationId: "x".repeat(257) }

    ),

    "INVALID_NOTIFICATION_ID"

  );

});


test("NO_ACK_REQUEST_IGNORED", () => {

  create();

  const socket = registerSocket("Alice");

  const handler = socket.handlers.get(

    "lp-notification-read"

  );

  handler({

    notificationId: list()[0].id

  });

  assert.equal(list()[0].readAt, 0);

});


/* ==========================================
   GROUP G - ACCOUNT ISOLATION
========================================== */

test("CROSS_ACCOUNT_LIST_ISOLATION", () => {

  create("Alice");

  const socket = registerSocket("Carol");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.ok, true);

  assert.equal(result.items.length, 0);

});


test("CROSS_ACCOUNT_READ_REJECTED", () => {

  create("Alice");

  const socket = registerSocket("Carol");

  assertRejected(

    request(

      socket,

      "lp-notification-read",

      { notificationId: list("Alice")[0].id }

    ),

    "NOTIFICATION_NOT_FOUND"

  );

  assert.equal(list("Alice")[0].readAt, 0);

});


test("CROSS_ACCOUNT_OPEN_REJECTED", () => {

  create("Alice");

  const socket = registerSocket("Carol");

  assertRejected(

    request(

      socket,

      "lp-notification-open",

      { notificationId: list("Alice")[0].id }

    ),

    "NOTIFICATION_NOT_FOUND"

  );

});


test("CROSS_ACCOUNT_MARK_ALL_ISOLATION", () => {

  create("Alice");

  create("Carol");

  const socket = registerSocket("Carol");

  const result = request(

    socket,

    "lp-notification-read-all"

  );

  assert.equal(result.ok, true);

  assert.equal(result.unread, 0);

  assert.equal(list("Alice")[0].readAt, 0);

  assert.ok(list("Carol")[0].readAt > 0);

});


/* ==========================================
   GROUP H - PRIVACY PROTECTION
========================================== */

test("RECIPIENT_BLOCKS_ACTOR", () => {

  create();

  users.Alice.profile.blockedUsers = ["Bob"];

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 0);

  assert.equal(result.unread, 0);

});


test("ACTOR_BLOCKS_RECIPIENT", () => {

  create();

  users.Bob.profile.blockedUsers = ["Alice"];

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 0);

});


test("DELETED_ACTOR_HIDDEN", () => {

  create();

  delete users.Bob;

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 0);

});


test("BLOCKED_ACTOR_HIDDEN", () => {

  create();

  users.Bob.profile.accountBlocked = true;

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 0);

});


test("DELETED_POST_HIDDEN", () => {

  create();

  lpPosts.length = 0;

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 0);

});


test("FRIENDSHIP_REVOKED_HIDDEN", () => {

  create("Carol");

  users.Alice.profile.friends = ["Bob"];

  users.Carol.profile.friends = ["Bob"];

  users.Alice.profile.friendRequests = [];

  const socket = registerSocket("Carol");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 0);

});


test("BLOCKED_NOTIFICATION_OPEN_REJECTED", () => {

  create();

  const id = list()[0].id;

  users.Bob.profile.blockedUsers = ["Alice"];

  const socket = registerSocket("Alice");

  assertRejected(

    request(

      socket,

      "lp-notification-open",

      { notificationId: id }

    ),

    "NOTIFICATION_NOT_FOUND"

  );

  assert.equal(list()[0].readAt, 0);

});


test("DELETED_POST_OPEN_REJECTED", () => {

  create();

  const id = list()[0].id;

  lpPosts.length = 0;

  const socket = registerSocket("Alice");

  assertRejected(

    request(

      socket,

      "lp-notification-open",

      { notificationId: id }

    ),

    "NOTIFICATION_NOT_FOUND"

  );

});


test("PRIVATE_STORAGE_KEY_NOT_EXPOSED", () => {

  create();

  const socket = registerSocket("Alice");

  const result = request(

    socket,

    "lp-notification-request"

  );

  assert.equal(result.items.length, 1);

  assert.equal(

    Object.hasOwn(result.items[0], "key"),

    false

  );

});


/* ==========================================
   GROUP I - REALTIME DISPATCH
========================================== */

test("REALTIME_VERIFIED_RECIPIENT_ONLY", () => {

  const alice = makeSocket("Alice");

  const bob = makeSocket("Bob");

  context.lspEmitSocialNotificationChanged(

    "Alice"

  );

  assert.equal(countRealtime(alice), 1);

  assert.equal(countRealtime(bob), 0);

});


test("REALTIME_UNAUTHENTICATED_EXCLUDED", () => {

  const socket = makeSocket("Alice", false);

  context.lspEmitSocialNotificationChanged(

    "Alice"

  );

  assert.equal(countRealtime(socket), 0);

});


test("REALTIME_DISCONNECTED_EXCLUDED", () => {

  const socket = makeSocket("Alice");

  socket.connected = false;

  context.lspEmitSocialNotificationChanged(

    "Alice"

  );

  assert.equal(countRealtime(socket), 0);

});


test("REALTIME_MULTIPLE_VERIFIED_SOCKETS", () => {

  const first = makeSocket("Alice");

  const second = makeSocket("Alice");

  context.lspEmitSocialNotificationChanged(

    "Alice"

  );

  assert.equal(countRealtime(first), 1);

  assert.equal(countRealtime(second), 1);

});


test("REALTIME_NO_PRIVATE_PAYLOAD", () => {

  const socket = makeSocket("Alice");

  context.lspEmitSocialNotificationChanged(

    "Alice"

  );

  assert.equal(countRealtime(socket), 1);

  assert.equal(socket.emitted[0].args.length, 0);

});


test("REALTIME_BATCH_RECIPIENT_DEDUP", () => {

  const alice = makeSocket("Alice");

  const carol = makeSocket("Carol");

  context.lspEmitCreatedSocialNotifications([

    { uid: "Alice" },

    { uid: "Alice" },

    { uid: "Carol" }

  ]);

  assert.equal(countRealtime(alice), 1);

  assert.equal(countRealtime(carol), 1);

});


test("REALTIME_BLOCKED_ACCOUNT_EXCLUDED", () => {

  const socket = makeSocket("Alice");

  users.Alice.profile.accountBlocked = true;

  context.lspEmitSocialNotificationChanged(

    "Alice"

  );

  assert.equal(countRealtime(socket), 0);

});


test("REALTIME_READ_STATE_SYNC", () => {

  create();

  const first = registerSocket("Alice");

  const second = registerSocket("Alice");

  const result = request(

    first,

    "lp-notification-read",

    { notificationId: list()[0].id }

  );

  assert.equal(result.ok, true);

  assert.equal(result.unread, 0);

  assert.equal(countRealtime(first), 1);

  assert.equal(countRealtime(second), 1);

  const snapshot = request(

    second,

    "lp-notification-request"

  );

  assert.equal(snapshot.unread, 0);

});


/* ==========================================
   GROUP J - RATE LIMIT PROTECTION
========================================== */

test("REQUEST_RATE_LIMIT", () => {

  const socket = registerSocket("Alice");

  for (let i = 0; i < 30; i++) {

    assert.equal(

      request(socket, "lp-notification-request").ok,

      true

    );

  }

  assertRejected(

    request(socket, "lp-notification-request"),

    "NOTIFICATION_RATE_LIMIT"

  );

});


test("MARK_ALL_RATE_LIMIT", () => {

  const socket = registerSocket("Alice");

  for (let i = 0; i < 5; i++) {

    assert.equal(

      request(socket, "lp-notification-read-all").ok,

      true

    );

  }

  assertRejected(

    request(socket, "lp-notification-read-all"),

    "NOTIFICATION_RATE_LIMIT"

  );

});


test("RATE_LIMIT_WINDOW_RECOVERY", () => {

  const socket = registerSocket("Alice");

  for (let i = 0; i < 30; i++) {

    request(socket, "lp-notification-request");

  }

  assertRejected(

    request(socket, "lp-notification-request"),

    "NOTIFICATION_RATE_LIMIT"

  );

  clock += 10001;

  assert.equal(

    request(socket, "lp-notification-request").ok,

    true

  );

});


} finally {

  fs.rmSync(

    tempDir,

    {

      recursive: true,

      force: true

    }

  );

}


/* ==========================================
   FINAL REPORT
========================================== */

console.log("");

console.log(
  "===== LAB FINAL REPORT ====="
);

console.log("PASSED=" + passed);

console.log("FAILED=" + failed);

console.log(

  "TOTAL=" +

  passed +

  "/" +

  (passed + failed)

);

console.log(
  "[LAB] Temporary database removed"
);

console.log(
  "[LAB] Production server not started"
);

if (failed > 0) {

  process.exitCode = 1;

} else {

  console.log(
    "[LSP NOTIFICATION SECURITY LAB] PASS"
  );

}