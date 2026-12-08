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
"lspRunSocialNotificationCleanup",
"lspStartSocialNotificationCleanup"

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
   V1.0G.4A — CLEANUP SCHEDULER FIXTURES
========================================== */

let cleanupEvents = [];
let cleanupIntervals = [];
let cleanupUnrefCount = 0;
let cleanupEmitFailure = false;

function labCleanupEmit(uid) {

  cleanupEvents.push(uid);

  if (cleanupEmitFailure) {

    throw new Error(
      "LAB_REALTIME_FAILURE"
    );

  }

  return 1;

}

function labCleanupInterval(handler, delay) {

  const timer = {

    handler,

    delay,

    unref() {

      cleanupUnrefCount++;

      return this;

    }

  };

  cleanupIntervals.push(timer);

  return timer;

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

lspEmitSocialNotificationChanged: labCleanupEmit,

SOCIAL_NOTIFICATION_CLEANUP_INTERVAL:
  60 * 60 * 1000,

lspSocialNotificationCleanupTimer: null,

lspDeletionRunning: false,

lspDeletionAsyncInFlight: 0,

setInterval: labCleanupInterval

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


   /* ===== RESET CLEANUP FIXTURES ===== */

  cleanupEvents = [];
  cleanupIntervals = [];

  cleanupUnrefCount = 0;
  cleanupEmitFailure = false;

  context.lspSocialNotificationCleanupTimer = null;

  context.lspDeletionRunning = false;

  context.lspDeletionAsyncInFlight = 0;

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



/* ==========================================
   V1.0G.4A
   CLEANUP & RETENTION ADVANCED LAB
========================================== */

const CLEANUP_DAY =
  24 * 60 * 60 * 1000;

const CLEANUP_TTL =
  30 * CLEANUP_DAY;

function runCleanup() {

  return context
    .lspCleanupSocialNotifications();

}

function runScheduledCleanup() {

  return context
    .lspRunSocialNotificationCleanup();

}

function startCleanupScheduler() {

  return context
    .lspStartSocialNotificationCleanup();

}

function seedCleanupDatabase(entries) {

  const db = {

    version: 1,

    users: entries

  };

  context.lspValidateNotificationDatabase(db);

  fs.writeFileSync(

    notificationFile,

    JSON.stringify(db, null, 2),

    "utf8"

  );

  clearCache();

}

function cleanupRecord(overrides = {}) {

  return {

    id: crypto.randomUUID(),

    key: crypto.randomUUID(),

    type: "post-like",

    actorUid: "Bob",

    postId: "post-1",

    targetId: "",

    amount: 0,

    time: clock,

    readAt: 0,

    ...overrides

  };

}

console.log(
  "\n===== G.4A — RETENTION BOUNDARY ====="
);

/* ===== TEST 1 ===== */

test("RETENTION_EXACT_30_DAYS", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL

      })

    ]

  });

  assert.equal(runCleanup(), 0);

  assert.equal(list().length, 1);

});

/* ===== TEST 2 ===== */

test("RETENTION_30_DAYS_PLUS_1MS", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  assert.equal(runCleanup(), 1);

  assert.equal(list().length, 0);

});

/* ===== TEST 3 ===== */

test("READ_NOTIFICATION_ALSO_EXPIRES", () => {

  const oldTime =
    clock - CLEANUP_TTL - 1;

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: oldTime,

        readAt: oldTime + 1000

      })

    ]

  });

  assert.equal(runCleanup(), 1);

});

/* ===== TEST 4 ===== */

test("RECENT_READ_NOTIFICATION_PRESERVED", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - 1000,

        readAt: clock

      })

    ]

  });

  assert.equal(runCleanup(), 0);

  assert.equal(list().length, 1);

  assert.equal(list()[0].readAt, clock);

});

/* ===== TEST 5 ===== */

test("RECENT_UNREAD_NOTIFICATION_PRESERVED", () => {

  create();

  assert.equal(runCleanup(), 0);

  assert.equal(list().length, 1);

  assert.equal(list()[0].readAt, 0);

});

/* ==========================================
   ACCOUNT REFERENCE CLEANUP
========================================== */

console.log(
  "\n===== G.4A — ACCOUNT REFERENCES ====="
);

/* ===== TEST 6 ===== */

test("MISSING_RECIPIENT_REMOVED", () => {

  seedCleanupDatabase({

    MissingUser: [

      cleanupRecord()

    ]

  });

  assert.equal(runCleanup(), 1);

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "MissingUser"
    ),

    false

  );

});

/* ===== TEST 7 ===== */

test("MISSING_ACTOR_REMOVED", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        actorUid: "MissingActor"

      })

    ]

  });

  assert.equal(runCleanup(), 1);

  assert.equal(list().length, 0);

});

/* ===== TEST 8 ===== */

test("TOMBSTONED_RECIPIENT_REMOVED", () => {

  create();

  context.lspDeletionTombstones.add(
    "Alice"
  );

  assert.equal(runCleanup(), 1);

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ===== TEST 9 ===== */

test("TOMBSTONED_ACTOR_REMOVED", () => {

  create();

  context.lspDeletionTombstones.add(
    "Bob"
  );

  assert.equal(runCleanup(), 1);

  assert.equal(list().length, 0);

});

/* ===== TEST 10 ===== */

test("EMPTY_RECIPIENT_BUCKET_REMOVED", () => {

  seedCleanupDatabase({

    Alice: []

  });

  assert.equal(runCleanup(), 0);

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ===== TEST 11 ===== */

test("UNRELATED_ACCOUNT_DATA_PRESERVED", () => {

  const keep = cleanupRecord({

    actorUid: "Alice"

  });

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ],

    Carol: [keep]

  });

  assert.equal(runCleanup(), 1);

  assert.equal(

    JSON.stringify(readDisk().users.Carol),

    JSON.stringify([keep])

  );

});

/* ===== TEST 12 ===== */

test("BLOCKED_ACTOR_RETAINED_BY_POLICY", () => {

  create();

  users.Bob.profile.accountBlocked = true;

  assert.equal(runCleanup(), 0);

  assert.equal(list().length, 1);

});

/* ==========================================
   ATOMIC STORAGE & REALTIME
========================================== */

console.log(
  "\n===== G.4A — ATOMIC STORAGE ====="
);

/* ===== TEST 13 ===== */

test("CLEANUP_NO_CHANGE_NO_WRITE", () => {

  create();

  const before = writeCount;

  assert.equal(runCleanup(), 0);

  assert.equal(writeCount, before);

});

/* ===== TEST 14 ===== */

test("CLEANUP_BATCH_SINGLE_WRITE", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ],

    Carol: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 2

      })

    ]

  });

  const before = writeCount;

  assert.equal(runCleanup(), 2);

  assert.equal(writeCount - before, 1);

});

/* ===== TEST 15 ===== */

test("CLEANUP_PERSISTENCE_AFTER_CACHE_RESET", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord(),

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  assert.equal(runCleanup(), 1);

  clearCache();

  assert.equal(list().length, 1);

  assert.equal(

    readDisk().users.Alice.length,

    1

  );

});

/* ===== TEST 16 ===== */

test("CLEANUP_WRITE_FAILURE_DISK_PRESERVED", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  const before = fs.readFileSync(

    notificationFile,

    "utf8"

  );

  failWrite = true;

  try {

    assert.throws(

      () => runCleanup(),

      /LAB_SIMULATED_WRITE_FAILURE/

    );

  } finally {

    failWrite = false;

  }

  assert.equal(

    fs.readFileSync(
      notificationFile,
      "utf8"
    ),

    before

  );

  assert.equal(cleanupEvents.length, 0);

});

/* ===== TEST 17 ===== */

test("CLEANUP_RETRY_AFTER_WRITE_FAILURE", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  failWrite = true;

  try {

    assert.throws(
      () => runCleanup()
    );

  } finally {

    failWrite = false;

  }

  assert.equal(runCleanup(), 1);

  assert.equal(list().length, 0);

});

/* ===== TEST 18 ===== */

test("CLEANUP_REALTIME_ONCE_PER_UID", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      }),

      cleanupRecord({

        time: clock - CLEANUP_TTL - 2

      })

    ]

  });

  assert.equal(runCleanup(), 2);

  assert.equal(cleanupEvents.length, 1);

  assert.equal(cleanupEvents[0], "Alice");

});

/* ===== TEST 19 ===== */

test("CLEANUP_NO_EVENT_FOR_UNCHANGED_UID", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ],

    Carol: [

      cleanupRecord()

    ]

  });

  assert.equal(runCleanup(), 1);

  assert.equal(

    cleanupEvents.includes("Alice"),

    true

  );

  assert.equal(

    cleanupEvents.includes("Carol"),

    false

  );

});

/* ===== TEST 20 ===== */

test("REALTIME_FAILURE_DOES_NOT_ROLLBACK", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  cleanupEmitFailure = true;

  assert.equal(runCleanup(), 1);

  assert.equal(list().length, 0);

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ==========================================
   AUTOMATIC CLEANUP SCHEDULER
========================================== */

console.log(
  "\n===== G.4A — CLEANUP SCHEDULER ====="
);

/* ===== TEST 21 ===== */

test("STARTUP_CLEANUP_EXECUTES", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  startCleanupScheduler();

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ===== TEST 22 ===== */

test("SCHEDULER_INTERVAL_60_MINUTES", () => {

  startCleanupScheduler();

  assert.equal(cleanupIntervals.length, 1);

  assert.equal(

    cleanupIntervals[0].delay,

    3600000

  );

});

/* ===== TEST 23 ===== */

test("SCHEDULER_UNREF_ENABLED", () => {

  startCleanupScheduler();

  assert.equal(cleanupUnrefCount, 1);

});

/* ===== TEST 24 ===== */

test("DUPLICATE_SCHEDULER_PREVENTED", () => {

  startCleanupScheduler();

  startCleanupScheduler();

  startCleanupScheduler();

  assert.equal(cleanupIntervals.length, 1);

  assert.equal(cleanupUnrefCount, 1);

});

/* ===== TEST 25 ===== */

test("SCHEDULER_SKIPS_ACTIVE_DELETION", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  context.lspDeletionRunning = true;

  runScheduledCleanup();

  assert.equal(

    readDisk().users.Alice.length,

    1

  );

  assert.equal(cleanupEvents.length, 0);

});

/* ===== TEST 26 ===== */

test("SCHEDULER_SKIPS_ASYNC_DELETION", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  context.lspDeletionAsyncInFlight = 1;

  runScheduledCleanup();

  assert.equal(

    readDisk().users.Alice.length,

    1

  );

});

/* ===== TEST 27 ===== */

test("SCHEDULER_RESUMES_AFTER_DELETION", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  context.lspDeletionRunning = true;

  runScheduledCleanup();

  context.lspDeletionRunning = false;

  runScheduledCleanup();

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ===== TEST 28 ===== */

test("PERIODIC_CALLBACK_EXECUTES_CLEANUP", () => {

  create();

  startCleanupScheduler();

  assert.equal(list().length, 1);

  clock += CLEANUP_TTL + 1;

  cleanupIntervals[0].handler();

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ===== TEST 29 ===== */

test("SCHEDULER_HANDLES_WRITE_FAILURE", () => {

  seedCleanupDatabase({

    Alice: [

      cleanupRecord({

        time: clock - CLEANUP_TTL - 1

      })

    ]

  });

  failWrite = true;

  try {

    assert.doesNotThrow(

      () => runScheduledCleanup()

    );

  } finally {

    failWrite = false;

  }

  assert.equal(

    readDisk().users.Alice.length,

    1

  );

  runScheduledCleanup();

  assert.equal(

    Object.hasOwn(
      readDisk().users,
      "Alice"
    ),

    false

  );

});

/* ===== TEST 30 ===== */

test("SCHEDULER_CORRUPTED_JSON_PRESERVED", () => {

  const corrupted =
    '{"version":1,"users":';

  fs.writeFileSync(

    notificationFile,

    corrupted,

    "utf8"

  );

  clearCache();

  assert.doesNotThrow(

    () => runScheduledCleanup()

  );

  assert.equal(

    fs.readFileSync(
      notificationFile,
      "utf8"
    ),

    corrupted

  );

  assert.equal(cleanupEvents.length, 0);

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