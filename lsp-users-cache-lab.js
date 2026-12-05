
"use strict";

/* ==========================================
   LIVESTREAM PRO STORAGE ENGINE V1.2C
   CACHE CONSISTENCY & INTEGRITY LAB

   Synthetic data only.
   Never loads production server runtime.
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const { spawnSync } =
  require("node:child_process");

const serverFile = path.resolve(
  process.argv[2] || "server.js"
);

const root = path.dirname(serverFile);

const source = fs.readFileSync(
  serverFile,
  "utf8"
);

process.env.LSP_USERS_CACHE_ENABLED = "true";
process.env.LSP_STORAGE_AUDIT_ENABLED = "true";
process.env.LSP_WRITE_VERSION_OBSERVE = "false";
process.env.LSP_WRITE_VERSION_ENFORCE_PILOT = "false";
const cachePath = path.join(
  root,
  "lsp-users-cache.js"
);

const cache = require(cachePath);

const audit = require(
  path.join(root, "lsp-storage-audit.js")
);

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-cache-lab-")
);

const USERS_FILE =
  path.join(dir, "users.json");

/* ==========================================
   STORAGE LAB - WINDOWS DIRECTORY FSYNC
   SYNTHETIC DATA ONLY
========================================== */

const labFs = Object.create(fs);

if (process.platform === "win32") {

  const fakeDirFd = Symbol("LAB_DIRECTORY_FD");

  labFs.openSync = (filename, ...args) => {

    if (

      typeof filename === "string" &&

      path.resolve(filename) === path.resolve(dir) &&

      args[0] === "r"

    ) {

      return fakeDirFd;

    }

    return fs.openSync(filename, ...args);

  };


  labFs.fsyncSync = fd => {

    if (fd === fakeDirFd) return;

    return fs.fsyncSync(fd);

  };


  labFs.closeSync = fd => {

    if (fd === fakeDirFd) return;

    return fs.closeSync(fd);

  };


  console.log(

    "[LSP LAB] Windows directory fsync simulated"

  );

}

const disk = Object.create(labFs);

const tombstones = new Set();

let authSyncs = 0;
let passed = 0;


/* ==========================================
   LAB HELPERS
========================================== */

function section(start, end) {

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(
    a >= 0 && b > a,
    "SOURCE_ANCHOR_MISSING"
  );

  return source.slice(a, b);

}

function test(name, fn) {

  fn();

  passed++;

  console.log("[PASS]", name);

}

function replace(data) {

  const tmp = USERS_FILE + ".external";

  fs.writeFileSync(
    tmp,
    JSON.stringify(data)
  );

  fs.renameSync(tmp, USERS_FILE);

}


/* ==========================================
   ISOLATED SERVER STORAGE LAB
========================================== */

try {

  const ctx = vm.createContext({

    fs: disk,
    path,
    crypto,
    USERS_FILE,
    console,

    DEFAULT_AVATAR:
      "/icons/icon-192.png",

    LEGACY_DEFAULT_AVATAR:
      "/assets/default-cover.png",

    lspUsersCache: cache,

    lspStorageAudit: audit,

    lspWriteVersion:
    require("./lsp-write-version"),

    lspDeletionTombstones: tombstones,

    securityAuth: {

      syncAccounts() {
        authSyncs++;
      },

      invalidateCache() {}

    }

  });

  vm.runInContext(

    section(
      "function lspDeletionGuardUserSave(db) {",
      "const MAX_VIEWERS"
    ) +

    section(
      "function loadUsers() {",
      "function saveLinkedGiftUsers(db) {"
    ) +

    section(
      "function pgAtomicSave(filename, data) {",
      "function pgVerifySecret("
    ),

    ctx

  );

  const {

    loadUsers,

    loadUsersReadOnly: read,

    saveUsers: save,

    pgAtomicSave

  } = ctx;

  replace({

    alice: {
      profile: {
        coins: 100,
        name: "Alice"
      }
    },

    bob: {
      profile: {
        coins: 50
      }
    }

  });

  let old;


  /* ========================================
     TEST 01 - CACHE HIT
  ======================================== */

  test("READ_CACHE_AND_HIT", () => {

    old = read();

    assert.equal(
      old.alice.profile.coins,
      100
    );

    assert.equal(read(), old);

    assert.equal(
      cache.getStats().hits,
      1
    );

  });


  /* ========================================
     TEST 02 - DEEP FREEZE
  ======================================== */

  test("DEEP_FREEZE", () => {

    assert.ok(
      Object.isFrozen(old.alice.profile)
    );

    assert.throws(() => {

      old.alice.profile.coins = 999;

    }, TypeError);

  });


  /* ========================================
     TEST 03 - MUTABLE READ ISOLATION
  ======================================== */

  test("MUTABLE_READ_ISOLATED", () => {

    const db = loadUsers();

    db.alice.profile.coins = 77;

    assert.equal(
      read().alice.profile.coins,
      100
    );

  });


  /* ========================================
     TEST 04 - SNAPSHOT WRITE GUARD
  ======================================== */

  test("DIRECT_SNAPSHOT_SAVE_REJECTED", () => {

    assert.throws(
      () => save(old),
      /READ_ONLY_SNAPSHOT_WRITE_REJECTED/
    );

  });


  /* ========================================
     TEST 05 - WALLET COMMIT
  ======================================== */

  test("WALLET_COMMIT_AND_INVALIDATION", () => {

    const db = loadUsers();

    db.alice.profile.coins += 25;

    save(db);

    assert.equal(
      cache.getStats().cached,
      false
    );

    assert.equal(
      read().alice.profile.coins,
      125
    );

    assert.equal(
      old.alice.profile.coins,
      100
    );

    assert.equal(authSyncs, 1);

  });


  /* ========================================
     TEST 06 - OLD SNAPSHOT PROTECTION
  ======================================== */

  test("OLD_SNAPSHOT_STILL_REJECTED", () => {

    assert.throws(
      () => save(old),
      /READ_ONLY_SNAPSHOT_WRITE_REJECTED/
    );

  });


  /* ========================================
     TEST 07 - PROFILE & BLOCK STATE
  ======================================== */

  test("PROFILE_AND_BLOCK_REFRESH", () => {

    const db = loadUsers();

    db.alice.profile.name = "New";

    db.alice.profile.accountBlocked = true;

    save(db);

    assert.equal(
      read().alice.profile.name,
      "New"
    );

    assert.equal(
      read().alice.profile.accountBlocked,
      true
    );

  });


  /* ========================================
     TEST 08 - ACCOUNT DELETION
  ======================================== */

  test("DELETE_AND_TOMBSTONE_GUARD", () => {

    const db = loadUsers();

    const stale = loadUsers();

    delete db.bob;

    save(db);

    tombstones.add("bob");

    assert.equal(
      read().bob,
      undefined
    );

    assert.throws(
      () => save(stale),
      /DELETED_UID_WRITE_REJECTED/
    );

    assert.equal(
      read().bob,
      undefined
    );

  });


  /* ========================================
     TEST 09 - PAYMENT STORAGE
  ======================================== */

  test("PAYMENT_SAVE_USES_WRAPPER", () => {

    const db = loadUsers();

    db.alice.profile.coins = 150;

    pgAtomicSave(USERS_FILE, db);

    assert.equal(
      read().alice.profile.coins,
      150
    );

  });


  /* ========================================
     TEST 10 - RENAME FAILURE
  ======================================== */

  test("RENAME_FAILURE_INVALIDATES", () => {

    const db = loadUsers();

    db.alice.profile.coins = 999;

    disk.renameSync = () => {

      throw Error("LAB_RENAME_FAIL");

    };

    try {

      assert.throws(
        () => save(db),
        /LAB_RENAME_FAIL/
      );

    } finally {

      delete disk.renameSync;

    }

    assert.equal(
      cache.getStats().cached,
      false
    );

    assert.equal(
      read().alice.profile.coins,
      150
    );

    assert.deepEqual(
      fs.readdirSync(dir),
      ["users.json"]
    );

  });


  /* ========================================
     TEST 11 - DIRECTORY FSYNC FAILURE
  ======================================== */

  test("DIRECTORY_FSYNC_FAILURE_AFTER_RENAME", () => {

    const db = loadUsers();

    db.alice.profile.coins = 175;

    let n = 0;

    disk.fsyncSync = fd => {

      if (++n === 2) {

        throw Error("LAB_DIR_FSYNC_FAIL");

      }

      labFs.fsyncSync(fd);

    };

    try {

      assert.throws(
        () => save(db),
        /LAB_DIR_FSYNC_FAIL/
      );

    } finally {

      delete disk.fsyncSync;

    }

    assert.equal(
      cache.getStats().cached,
      false
    );

    assert.equal(
      read().alice.profile.coins,
      175
    );

  });


  /* ========================================
     TEST 12 - EXTERNAL FILE REPLACEMENT
  ======================================== */

  test("EXTERNAL_RENAME_DETECTED", () => {

    replace({
      alice: {
        profile: {
          coins: 200
        }
      }
    });

    assert.equal(
      read().alice.profile.coins,
      200
    );

  });


  /* ========================================
     TEST 13 - CORRUPTED JSON
  ======================================== */

  test("CORRUPT_JSON_NO_STALE_CACHE", () => {

    fs.writeFileSync(
      USERS_FILE,
      "{invalid"
    );

    assert.throws(() => read());

    assert.equal(
      cache.getStats().cached,
      false
    );

  });


  /* ========================================
     TEST 14 - MISSING FILE
  ======================================== */

  test("MISSING_FILE_NO_STALE_CACHE", () => {

    replace({
      alice: {
        profile: {
          coins: 200
        }
      }
    });

    read();

    fs.unlinkSync(USERS_FILE);

    assert.equal(
      read().alice,
      undefined
    );

    assert.equal(
      cache.getStats().cached,
      false
    );

  });


  /* ========================================
     TEST 15 - PROCESS RESTART
  ======================================== */

  test("RESTART_CACHE_FROM_DISK", () => {

    replace({
      alice: {
        profile: {
          coins: 250
        }
      }
    });

    const child = spawnSync(

      process.execPath,

      [
        "-e",
        `
        const assert =
          require("node:assert/strict");

        const fs =
          require("node:fs");

        const c =
          require(process.argv[1]);

        const file = process.argv[2];

        assert.equal(
          c.getStats().cached,
          false
        );

        assert.equal(

          c.read(
            file,
            () => JSON.parse(
              fs.readFileSync(file, "utf8")
            )
          ).alice.profile.coins,

          250

        );
        `,

        cachePath,
        USERS_FILE

      ],

      {
        encoding: "utf8"
      }

    );

    assert.equal(
      child.status,
      0,
      child.stderr
    );

  });


  /* ========================================
     TEST 16 - CACHE DISABLED
  ======================================== */

  test("CACHE_DISABLED_FALLBACK", () => {

    const child = spawnSync(

      process.execPath,

      [

        "-e",

        `
        const assert =
          require("node:assert/strict");

        const c =
          require(process.argv[1]);

        let n = 0;

        const load = () => ({
          n: ++n
        });

        assert.equal(
          c.read("unused", load).n,
          1
        );

        assert.equal(
          c.read("unused", load).n,
          2
        );
        `,

        cachePath

      ],

      {

        env: {

          ...process.env,

          LSP_USERS_CACHE_ENABLED:
            "false"

        },

        encoding: "utf8"

      }

    );

    assert.equal(
      child.status,
      0,
      child.stderr
    );

  });


  /* ========================================
     KNOWN LEGACY WRITE GAP
     SYNTHETIC DATA ONLY
  ======================================== */

  const first = loadUsers();
  const second = loadUsers();

  first.alice.profile.coins = 260;

  save(first);

  second.alice.profile.name = "Stale";

  save(second);

  assert.equal(
    read().alice.profile.coins,
    250
  );

  console.log(
    "[GAP] STALE_MUTABLE_WRITE_CAN_OVERWRITE_NEW_BALANCE"
  );

  console.log(
    `[LSP CACHE LAB] ${passed}/16 PASS (1 known write gap)`
  );


} finally {

  // Clean up synthetic files only.

  fs.rmSync(dir, {

    recursive: true,
    force: true

  });

}
