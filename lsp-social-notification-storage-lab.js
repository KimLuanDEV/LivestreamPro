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

  "lspMarkAllSocialNotificationsRead"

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

  lspEmitSocialNotificationChanged:
    () => 0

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
  "===== SOCIAL NOTIFICATION STORAGE LAB ====="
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
    "[LSP NOTIFICATION STORAGE LAB] PASS"
  );

}