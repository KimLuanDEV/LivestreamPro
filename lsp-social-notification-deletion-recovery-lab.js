"use strict";

/* ==========================================
   LSP SOCIAL NOTIFICATION CENTER
   V1.0G.4B — ACCOUNT DELETION & PRIVACY LAB
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  path.join(__dirname, "server.js"),
  "utf8"
);

const engine = require(
  "./account-deletion-engine"
);

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-notification-deletion-")
);

const file = name => path.join(tempDir, name);

const originalOpen = fs.openSync;
const originalFsync = fs.fsyncSync;
const originalClose = fs.closeSync;

const DIRECTORY_FD = -10001;

/* ==========================================
   WINDOWS DIRECTORY FSYNC ADAPTER
========================================== */

if (process.platform === "win32") {

  fs.openSync = function(filename, flags, ...args) {

    if (
      flags === "r" &&
      typeof filename === "string" &&
      fs.existsSync(filename) &&
      fs.statSync(filename).isDirectory()
    ) {

      const resolved = path.resolve(filename);

      if (
        resolved === tempDir ||
        resolved.startsWith(tempDir + path.sep)
      ) {
        return DIRECTORY_FD;
      }

    }

    return originalOpen.call(
      fs, filename, flags, ...args
    );

  };

  fs.fsyncSync = function(fd) {

    if (fd === DIRECTORY_FD) return;

    return originalFsync.call(fs, fd);

  };

  fs.closeSync = function(fd) {

    if (fd === DIRECTORY_FD) return;

    return originalClose.call(fs, fd);

  };

  console.log(
    "[LAB] Windows directory fsync simulated"
  );

}

/* ==========================================
   EXTRACT REAL NOTIFICATION VALIDATORS
========================================== */

function extractFunction(name) {

  const start = source.indexOf(
    "function " + name + "("
  );

  if (start < 0) {

    throw new Error(
      "FUNCTION_NOT_FOUND: " + name
    );

  }

  for (let end = start; end < source.length; end++) {

    if (source[end] !== "}") continue;

    const candidate = source.slice(
      start,
      end + 1
    );

    try {

      new vm.Script(
        "(" + candidate + "\n)"
      );

      return candidate;

    } catch {}

  }

  throw new Error(
    "EXTRACT_FAILED: " + name
  );

}

const context = vm.createContext({

  SOCIAL_NOTIFICATION_MAX: 200,

  SOCIAL_NOTIFICATION_TYPES: new Set([

    "new-post",
    "post-like",
    "post-comment",
    "comment-like",
    "comment-reply",
    "reply-like",
    "reply-child",
    "reply-child-like",
    "post-gift"

  ])

});

for (const name of [

  "lspNotificationValidId",
  "lspValidateNotificationRecord",
  "lspValidateNotificationDatabase"

]) {

  vm.runInContext(
    extractFunction(name),
    context
  );

  console.log("[EXTRACT PASS] " + name);

}

/* ==========================================
   TEST DATABASE
========================================== */

function write(name, data) {

  fs.writeFileSync(
    file(name),
    JSON.stringify(data, null, 2),
    "utf8"
  );

}

function read(name) {

  return JSON.parse(
    fs.readFileSync(file(name), "utf8")
  );

}

const requestName =

  "account-deletion-requests/" +

  crypto.createHash("sha256")
    .update("Alice")
    .digest("hex") +

  ".json";

let cacheEvents;
let commitCalls;
let afterCommitCalls;

function notification(
  actorUid,
  postId,
  overrides = {}
) {

  return {

    id: crypto.randomUUID(),
    key: crypto.randomUUID(),

    type: "post-like",

    actorUid,
    postId,

    targetId: "",
    amount: 0,

    time: Date.now(),
    readAt: 0,

    ...overrides

  };

}

function reset() {

  for (const name of fs.readdirSync(tempDir)) {

    fs.rmSync(file(name), {

      recursive: true,
      force: true

    });

  }

  fs.mkdirSync(
    file("account-deletion-requests")
  );

  cacheEvents = [];
  commitCalls = 0;
  afterCommitCalls = 0;

  write("users.json", {

    Alice: {

      role: "user",

      profile: {

        name: "Alice",
        accountBlocked: true

      }

    },

    Bob: {

      role: "user",

      profile: {

        name: "Bob",
        coins: 5000,

        friends: ["Alice", "Carol"]

      }

    },

    Carol: {

      role: "user",

      profile: {

        name: "Carol",
        coins: 8000

      }

    }

  });

  write("social_posts.json", [

    {

      id: "alice-post",
      uid: "Alice",
      likes: [],
      comments: []

    },

    {

      id: "bob-post",
      uid: "Bob",

      likes: ["Alice", "Carol"],

      comments: [

        {

          id: "alice-comment",
          uid: "Alice",
          text: "Alice comment",
          likes: [],
          replies: []

        }

      ]

    },

    {

      id: "carol-post",
      uid: "Carol",
      likes: [],
      comments: []

    }

  ]);

  write("social_notifications.json", {

    version: 1,

    users: {

      Alice: [

        notification("Bob", "alice-post")

      ],

      Bob: [

        notification("Alice", "bob-post"),

        notification("Carol", "alice-post"),

        notification("Carol", "bob-post")

      ],

      Carol: [

        notification("Bob", "carol-post")

      ]

    }

  });

  write("inbox.json", {});
  write("wheel8_user_history.json", {});

  write("withdraw_requests.json", []);
  write("market_booths.json", {});
  write("lsp_pg_orders.json", {});

  write(requestName, {

    uid: "Alice",

    requestId: crypto.randomUUID(),

    status: "pending",
    stage: "ready",
    engineState: "queued",

    coreWriteReady: false

  });

}

function run(overrides = {}) {

  engine(

    tempDir,

    () => [],

    {

      uid: "Alice",

      validateNotifications(db) {

        return context
          .lspValidateNotificationDatabase(db);

      },

      commitUsers(users) {

        commitCalls++;

        write("users.json", users);

      },

      onCacheWritten(name, data) {

        cacheEvents.push({

          name,
          data: structuredClone(data)

        });

      },

      afterCommit() {

        afterCommitCalls++;

      },

      ...overrides

    }

  );

}

function notifications() {

  return read(
    "social_notifications.json"
  ).users;

}

let passed = 0;
let failed = 0;

function test(name, handler) {

  reset();

  try {

    handler();

    passed++;

    console.log("[PASS] " + name);

  } catch (error) {

    failed++;

    console.log(

      "[FAIL] " + name +
      " — " + error.message

    );

  }

}

/* ==========================================
   GROUP 1 — NOTIFICATION PRIVACY
========================================== */

console.log(
  "\n===== NOTIFICATION PRIVACY ====="
);

test("DELETED_RECIPIENT_BUCKET_REMOVED", () => {

  run();

  assert.equal(
    Object.hasOwn(notifications(), "Alice"),
    false
  );

});

test("DELETED_ACTOR_REFERENCES_REMOVED", () => {

  run();

  for (const items of Object.values(notifications())) {

    assert.ok(
      items.every(n => n.actorUid !== "Alice")
    );

  }

});

test("DELETED_POST_REFERENCES_REMOVED", () => {

  run();

  for (const items of Object.values(notifications())) {

    assert.ok(
      items.every(n => n.postId !== "alice-post")
    );

  }

});

test("UNRELATED_NOTIFICATION_PRESERVED", () => {

  const before = notifications().Carol;

  run();

  assert.deepEqual(
    notifications().Carol,
    before
  );

});

test("MIXED_RECIPIENT_BUCKET_FILTERED", () => {

  run();

  const items = notifications().Bob;

  assert.equal(items.length, 1);

  assert.equal(items[0].actorUid, "Carol");

  assert.equal(items[0].postId, "bob-post");

});

test("EMPTY_BUCKET_REMOVED", () => {

  const db = read("social_notifications.json");

  db.users.Carol = [

    notification("Alice", "carol-post")

  ];

  write("social_notifications.json", db);

  run();

  assert.equal(
    Object.hasOwn(notifications(), "Carol"),
    false
  );

});

test("READ_STATE_PRESERVED", () => {

  const db = read("social_notifications.json");

  const item = db.users.Carol[0];

  item.readAt = item.time + 1000;

  write("social_notifications.json", db);

  run();

  assert.deepEqual(
    notifications().Carol[0],
    item
  );

});

test("NOTIFICATION_SCHEMA_PRESERVED", () => {

  run();

  assert.doesNotThrow(() => {

    context.lspValidateNotificationDatabase(

      read("social_notifications.json")

    );

  });

});

/* ==========================================
   GROUP 2 — ACCOUNT DATA INTEGRITY
========================================== */

console.log(
  "\n===== ACCOUNT DATA INTEGRITY ====="
);

test("ACCOUNT_REMOVED_FROM_USERS", () => {

  run();

  assert.equal(
    Object.hasOwn(read("users.json"), "Alice"),
    false
  );

});

test("OTHER_ACCOUNT_BALANCES_PRESERVED", () => {

  run();

  const users = read("users.json");

  assert.equal(users.Bob.profile.coins, 5000);

  assert.equal(users.Carol.profile.coins, 8000);

});

test("DELETED_ACCOUNT_POST_REMOVED", () => {

  run();

  assert.ok(

    read("social_posts.json").every(

      post => post.uid !== "Alice"

    )

  );

});

test("UNRELATED_POSTS_PRESERVED", () => {

  run();

  assert.deepEqual(

    read("social_posts.json").map(p => p.id),

    ["bob-post", "carol-post"]

  );

});

test("DELETED_ACCOUNT_LIKES_REMOVED", () => {

  run();

  const post = read("social_posts.json")
    .find(p => p.id === "bob-post");

  assert.deepEqual(post.likes, ["Carol"]);

});

test("DELETED_ACCOUNT_COMMENT_REMOVED", () => {

  run();

  const post = read("social_posts.json")
    .find(p => p.id === "bob-post");

  assert.equal(post.comments.length, 0);

});

test("FRIEND_REFERENCE_REMOVED", () => {

  run();

  assert.deepEqual(

    read("users.json").Bob.profile.friends,

    ["Carol"]

  );

});

/* ==========================================
   GROUP 3 — CACHE & COMMIT ORDER
========================================== */

console.log(
  "\n===== CACHE AND COMMIT ORDER ====="
);

test("NOTIFICATION_CACHE_UPDATED", () => {

  run();

  const event = cacheEvents.find(

    item => item.name === "socialNotifications"

  );

  assert.ok(event);

  assert.equal(

    JSON.stringify(event.data),

    JSON.stringify(
      read("social_notifications.json")
    )

  );

});

test("NOTIFICATION_CACHE_UPDATED_BEFORE_SOCIAL", () => {

  run();

  const names = cacheEvents.map(
    event => event.name
  );

  assert.ok(

    names.indexOf("socialNotifications") >= 0

  );

  assert.ok(

    names.indexOf("socialNotifications") <

    names.indexOf("social")

  );

});

test("NOTIFICATION_PURGED_BEFORE_USER_COMMIT", () => {

  run({

    commitUsers(users) {

      assert.equal(

        Object.hasOwn(notifications(), "Alice"),

        false

      );

      assert.equal(

        read(requestName).coreWriteReady,

        true

      );

      assert.ok(

        Object.hasOwn(read("users.json"), "Alice")

      );

      commitCalls++;

      write("users.json", users);

    }

  });

  assert.equal(commitCalls, 1);

});

test("AFTER_COMMIT_EXECUTED_ONCE", () => {

  run();

  assert.equal(afterCommitCalls, 1);

});

test("REQUEST_MARKED_LOCAL_DONE", () => {

  run();

  const record = read(requestName);

  assert.equal(record.engineState, "local_done");

  assert.equal(record.coreWriteReady, true);

  assert.equal(record.engineError, null);

});

test("COMPLETED_DELETION_NOT_REPEATED", () => {

  run();

  run();

  assert.equal(commitCalls, 1);

  assert.equal(afterCommitCalls, 1);

});

/* ==========================================
   GROUP 4 — VALIDATION & PROTECTION
========================================== */

console.log(
  "\n===== VALIDATION AND PROTECTION ====="
);

test("LEGACY_MISSING_NOTIFICATION_FILE", () => {

  fs.unlinkSync(
    file("social_notifications.json")
  );

  run();

  assert.equal(

    Object.hasOwn(read("users.json"), "Alice"),

    false

  );

  assert.equal(

    fs.existsSync(
      file("social_notifications.json")
    ),

    false

  );

});

test("CORRUPTED_NOTIFICATION_BLOCKS_DELETION", () => {

  const broken = '{"version":1,"users":';

  fs.writeFileSync(

    file("social_notifications.json"),

    broken,

    "utf8"

  );

  assert.throws(() => run());

  assert.equal(commitCalls, 0);

  assert.ok(

    Object.hasOwn(read("users.json"), "Alice")

  );

  assert.equal(

    fs.readFileSync(
      file("social_notifications.json"),
      "utf8"
    ),

    broken

  );

});

test("INVALID_NOTIFICATION_VERSION_REJECTED", () => {

  const db = read("social_notifications.json");

  db.version = 999;

  write("social_notifications.json", db);

  assert.throws(() => run());

  assert.equal(commitCalls, 0);

});

test("MISSING_VALIDATOR_REJECTED", () => {

  assert.throws(

    () => run({

      validateNotifications: undefined

    }),

    /NOTIFICATION_VALIDATOR_REQUIRED/

  );

  assert.equal(commitCalls, 0);

});

test("UNLOCKED_ACCOUNT_PROTECTED", () => {

  const users = read("users.json");

  users.Alice.profile.accountBlocked = false;

  write("users.json", users);

  assert.throws(() => run());

  assert.equal(commitCalls, 0);

});

test("ADMIN_ACCOUNT_PROTECTED", () => {

  const users = read("users.json");

  users.Alice.role = "admin";

  write("users.json", users);

  assert.throws(() => run());

  assert.equal(commitCalls, 0);

});

/* ==========================================
   GROUP 5 — TOMBSTONE PROTECTION
========================================== */

console.log(
  "\n===== TOMBSTONE PROTECTION ====="
);

test("DELETED_UID_TOMBSTONE_CREATED", () => {

  run();

  const tombstones = engine.loadTombstones(
    tempDir
  );

  assert.ok(tombstones.has("Alice"));

});

test("OTHER_UID_NOT_TOMBSTONED", () => {

  run();

  const tombstones = engine.loadTombstones(
    tempDir
  );

  assert.equal(tombstones.has("Bob"), false);

  assert.equal(tombstones.has("Carol"), false);

});

test("RESTORED_DELETED_UID_REJECTED", () => {

  run();

  const users = read("users.json");

  users.Alice = {

    profile: {

      name: "Restored Alice"

    }

  };

  write("users.json", users);

  assert.throws(

    () => engine.loadTombstones(tempDir),

    /Deleted UID found/

  );

});


/* ==========================================
   V1.0G.4D.1
   ACCOUNT DELETION FAILURE & RECOVERY
========================================== */

console.log(
  "\n===== DELETION FAILURE & RECOVERY ====="
);

/* ==========================================
   TEST 1 — FAILURE BEFORE USER COMMIT
========================================== */

test("USER_COMMIT_FAILURE_PRESERVES_ACCOUNT", () => {

  assert.throws(() => {

    run({

      commitUsers() {

        throw new Error(
          "LAB_USER_COMMIT_FAILURE"
        );

      }

    });

  });

  assert.ok(

    Object.hasOwn(
      read("users.json"),
      "Alice"
    )

  );

  assert.equal(
    afterCommitCalls,
    0
  );

  assert.equal(

    read(requestName).engineState,

    "purging"

  );

});

/* ==========================================
   TEST 2 — RECOVERY MARKER
========================================== */

test("CORE_WRITE_READY_AFTER_COMMIT_FAILURE", () => {

  assert.throws(() => {

    run({

      commitUsers() {

        throw new Error(
          "LAB_COMMIT_FAILURE"
        );

      }

    });

  });

  const record = read(requestName);

  assert.equal(
    record.coreWriteReady,
    true
  );

  assert.equal(
    record.engineState,
    "purging"
  );

});

/* ==========================================
   TEST 3 — RETRY AFTER COMMIT FAILURE
========================================== */

test("RETRY_AFTER_USER_COMMIT_FAILURE", () => {

  assert.throws(() => {

    run({

      commitUsers() {

        throw new Error(
          "LAB_FIRST_COMMIT_FAILURE"
        );

      }

    });

  });

  run();

  assert.equal(

    Object.hasOwn(
      read("users.json"),
      "Alice"
    ),

    false

  );

  assert.equal(

    read(requestName).engineState,

    "local_done"

  );

});

/* ==========================================
   TEST 4 — UNRELATED BALANCES
========================================== */

test("BALANCES_PRESERVED_AFTER_RECOVERY", () => {

  assert.throws(() => {

    run({

      commitUsers() {

        throw new Error(
          "LAB_COMMIT_FAILURE"
        );

      }

    });

  });

  run();

  const users = read("users.json");

  assert.equal(
    users.Bob.profile.coins,
    5000
  );

  assert.equal(
    users.Carol.profile.coins,
    8000
  );

});

/* ==========================================
   TEST 5 — NOTIFICATION IDEMPOTENCY
========================================== */

test("NOTIFICATION_PURGE_IDEMPOTENT_ON_RETRY", () => {

  assert.throws(() => {

    run({

      commitUsers() {

        throw new Error(
          "LAB_COMMIT_FAILURE"
        );

      }

    });

  });

  const before = read(
    "social_notifications.json"
  );

  run();

  assert.deepEqual(

    read("social_notifications.json"),

    before

  );

});

/* ==========================================
   TEST 6 — SOCIAL IDEMPOTENCY
========================================== */

test("SOCIAL_PURGE_IDEMPOTENT_ON_RETRY", () => {

  assert.throws(() => {

    run({

      commitUsers() {

        throw new Error(
          "LAB_COMMIT_FAILURE"
        );

      }

    });

  });

  const before = read(
    "social_posts.json"
  );

  run();

  assert.deepEqual(

    read("social_posts.json"),

    before

  );

});

/* ==========================================
   TEST 7 — FAILURE AFTER USER COMMIT
========================================== */

test("AFTER_COMMIT_FAILURE_RECOVERABLE", () => {

  assert.throws(() => {

    run({

      afterCommit() {

        throw new Error(
          "LAB_AFTER_COMMIT_FAILURE"
        );

      }

    });

  });

  assert.equal(

    Object.hasOwn(
      read("users.json"),
      "Alice"
    ),

    false

  );

  const record = read(requestName);

  assert.equal(
    record.coreWriteReady,
    true
  );

  assert.equal(
    record.engineState,
    "purging"
  );

});

/* ==========================================
   TEST 8 — RECOVER COMPLETED USER WRITE
========================================== */

test("RECOVER_AFTER_USER_ALREADY_REMOVED", () => {

  assert.throws(() => {

    run({

      afterCommit() {

        throw new Error(
          "LAB_AFTER_COMMIT_FAILURE"
        );

      }

    });

  });

  const before = commitCalls;

  run();

  assert.equal(
    commitCalls,
    before
  );

  assert.equal(

    read(requestName).engineState,

    "local_done"

  );

});

/* ==========================================
   TEST 9 — NO DUPLICATE USER COMMIT
========================================== */

test("RECOVERY_PREVENTS_DUPLICATE_USER_COMMIT", () => {

  assert.throws(() => {

    run({

      afterCommit() {

        throw new Error(
          "LAB_AFTER_COMMIT_FAILURE"
        );

      }

    });

  });

  run();

  run();

  assert.equal(commitCalls, 1);

  assert.equal(afterCommitCalls, 1);

});

/* ==========================================
   TEST 10 — TOMBSTONE AFTER RECOVERY
========================================== */

test("TOMBSTONE_PRESENT_AFTER_RECOVERY", () => {

  assert.throws(() => {

    run({

      afterCommit() {

        throw new Error(
          "LAB_AFTER_COMMIT_FAILURE"
        );

      }

    });

  });

  run();

  const tombstones = engine.loadTombstones(
    tempDir
  );

  assert.ok(
    tombstones.has("Alice")
  );

});

/* ==========================================
   TEST 11 — CORRUPTED DATA REPAIR
========================================== */

test("RETRY_AFTER_NOTIFICATION_JSON_REPAIR", () => {

  const original = read(
    "social_notifications.json"
  );

  fs.writeFileSync(

    file("social_notifications.json"),

    '{"version":1,"users":',

    "utf8"

  );

  assert.throws(() => run());

  assert.equal(commitCalls, 0);

  write(
    "social_notifications.json",
    original
  );

  run();

  assert.equal(commitCalls, 1);

  assert.equal(

    Object.hasOwn(
      notifications(),
      "Alice"
    ),

    false

  );

});

/* ==========================================
   TEST 12 — INVALID RECOVERY STATE
========================================== */

test("MISSING_ACCOUNT_WITHOUT_CORE_READY_REJECTED", () => {

  const users = read("users.json");

  delete users.Alice;

  write("users.json", users);

  const record = read(requestName);

  record.engineState = "purging";

  record.coreWriteReady = false;

  write(requestName, record);

  assert.throws(() => run());

  assert.equal(commitCalls, 0);

  assert.equal(afterCommitCalls, 0);

  assert.notEqual(

    read(requestName).engineState,

    "local_done"

  );

});



/* ==========================================
   FINAL REPORT
========================================== */

fs.openSync = originalOpen;
fs.fsyncSync = originalFsync;
fs.closeSync = originalClose;

fs.rmSync(tempDir, {

  recursive: true,

  force: true

});

console.log("\n===== LAB FINAL REPORT =====");

console.log("PASSED=" + passed);

console.log("FAILED=" + failed);

console.log(

  "TOTAL=" + passed + "/" + (passed + failed)

);

console.log("TEMPORARY_DATABASE_REMOVED=true");

console.log("PRODUCTION_SERVER_STARTED=false");

console.log("PRODUCTION_DATA_MODIFIED=false");

if (failed) {

  process.exitCode = 1;

}