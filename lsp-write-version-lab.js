
"use strict";

/* ==========================================
   LSP STORAGE ENGINE V1.3A.1
   WRITE VERSION LAB
   SYNTHETIC DATA ONLY
========================================== */

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const assert = require("node:assert/strict");



/* LSP GLOBAL GUARD LAB MODE V1 */

const observeMode =
  process.argv.includes("--observe");

process.env.LSP_WRITE_VERSION_OBSERVE = "true";

process.env.LSP_WRITE_VERSION_ENFORCE_PILOT =
  observeMode ? "false" : "true";

process.env.LSP_USERS_CACHE_ENABLED = "true";
process.env.LSP_STORAGE_AUDIT_ENABLED = "true";



const version =
  require("./lsp-write-version");

const cache =
  require("./lsp-users-cache");

const audit =
  require("./lsp-storage-audit");

const source = fs.readFileSync(
  path.join(__dirname, "server.js"),
  "utf8"
);

function section(a, b) {

  const i = source.indexOf(a);

  const j = source.indexOf(
    b,
    i + a.length
  );

  assert.ok(
    i >= 0 && j > i,
    "SOURCE_ANCHOR_MISSING"
  );

  return source.slice(i, j);

}

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-version-lab-")
);

const file = path.join(dir, "users.json");

/* ==========================================
   STORAGE LAB V1.3A.3
   WINDOWS & LINUX COMPATIBILITY
   SYNTHETIC DATA ONLY
========================================== */

const labFs = Object.create(fs);

if (process.platform === "win32") {

  const fakeDirFd = Symbol("LAB_DIRECTORY_FD");

  labFs.openSync = (filename, ...args) => {

    if (
      typeof filename === "string" &&
      path.resolve(filename) === path.resolve(dir)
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

let passed = 0;

function test(name, fn) {

  fn();

  passed++;

  console.log("[PASS]", name);

}


try {

  const ctx = vm.createContext({

    fs: disk,
    path,
    crypto,
    console,

    USERS_FILE: file,

    DEFAULT_AVATAR:
      "/icons/icon-192.png",

    LEGACY_DEFAULT_AVATAR:
      "/assets/default-cover.png",

    lspUsersCache: cache,

    lspStorageAudit: audit,

    lspWriteVersion: version,

    lspDeletionTombstones: new Set(),

    securityAuth: {
      syncAccounts() {},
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
    ),

    ctx

  );

  const {

    loadUsers: load,

    loadUsersReadOnly: read,

    saveUsers: save

  } = ctx;

  function replace(n) {

    fs.writeFileSync(

      file + ".new",

      JSON.stringify({

        alice: {
          profile: {
            coins: n
          }
        }

      })

    );

    fs.renameSync(
      file + ".new",
      file
    );

  }

  replace(100);


if (observeMode) {


  /* TEST 01 */

  test("FRESH_WRITE", () => {

    const d = load();

    d.alice.profile.coins = 110;

    save(d);

    assert.equal(
      version.getStats().fresh,
      1
    );

    assert.equal(
      read().alice.profile.coins,
      110
    );

  });


  /* TEST 02 */

  test("STALE_WRITE_DETECTED_OBSERVE", () => {

    const a = load();

    const b = load();

    a.alice.profile.coins = 120;

    save(a);

    b.alice.profile.name = "Stale";

    save(b);

    assert.equal(
      version.getStats().stale,
      1
    );

    // Observe mode detects but does not block.

    assert.equal(
      read().alice.profile.coins,
      110
    );

  });


  /* TEST 03 */

  test("REPEATED_SAVE_REBINDS_VERSION", () => {

    const d = load();

    const n = version.getStats().fresh;

    save(d);

    save(d);

    assert.equal(
      version.getStats().fresh,
      n + 2
    );

  });


  /* TEST 04 */

  test("EXTERNAL_RENAME_DETECTED", () => {

    const d = load();

    const n = version.getStats().stale;

    replace(150);

    save(d);

    assert.equal(
      version.getStats().stale,
      n + 1
    );

  });


  /* TEST 05 */

  test("UNTRACKED_WRITE_DETECTED", () => {

    save({

      alice: {

        profile: {
          coins: 160
        }

      }

    });

    assert.equal(
      version.getStats().untracked,
      1
    );

  });


  /* TEST 06 */

  test("FAILED_RENAME_NO_COMMIT", () => {

    const d = load();

    d.alice.profile.coins = 999;

    const n = version.getStats().commits;

    disk.renameSync = () => {

      throw Error("LAB_RENAME_FAIL");

    };

    try {

      assert.throws(

        () => save(d),

        /LAB_RENAME_FAIL/

      );

    } finally {

      delete disk.renameSync;

    }

    assert.equal(
      version.getStats().commits,
      n
    );

    assert.equal(
      version.getStats().failures,
      1
    );

    assert.equal(
      read().alice.profile.coins,
      160
    );

  });


  /* TEST 07 */

  test("POST_RENAME_FAILURE_DETECTED", () => {

    const d = load();

    d.alice.profile.coins = 170;

    let n = 0;

    disk.fsyncSync = fd => {

      if (++n === 2) {

        throw Error("LAB_FSYNC_FAIL");

      }

      labFs.fsyncSync(fd);

    };

    try {

      assert.throws(

        () => save(d),

        /LAB_FSYNC_FAIL/

      );

    } finally {

      delete disk.fsyncSync;

    }

    assert.equal(
      read().alice.profile.coins,
      170
    );

    const s = version.getStats().stale;

    save(d);

    assert.equal(
      version.getStats().stale,
      s + 1
    );

  });


  /* TEST 08 */

  test("READ_ONLY_WRITE_STILL_REJECTED", () => {

    assert.throws(

      () => save(read()),

      /READ_ONLY_SNAPSHOT_WRITE_REJECTED/

    );

  });


  /* TEST 09 */

  test("MISSING_FILE_DETECTED", () => {

    const d = load();

    fs.unlinkSync(file);

    const n = version.getStats().unavailable;

    save(d);

    assert.equal(
      version.getStats().unavailable,
      n + 1
    );

  });


} else {


/* ==========================================
   V1.3A.2 - PROTECTED WRITE TESTS
========================================== */

function blocked(fn, kind) {

  const before =
    version.getStats().blocked;

  assert.throws(

    fn,

    error =>
      error.code === "LSP_WRITE_VERSION_CONFLICT" &&
      error.kind === kind

  );

  assert.equal(

    version.getStats().blocked,

    before + 1

  );

}


/* TEST 10 */

test("PILOT_FRESH_WRITE", () => {

  replace(200);

  const d = load();

  d.alice.profile.coins = 210;

  save(d, true);

  assert.equal(
    read().alice.profile.coins,
    210
  );

});


/* TEST 11 */

test("PILOT_STALE_WRITE_BLOCKED", () => {

  const a = load();
  const b = load();

  a.alice.profile.coins = 220;

  save(a, true);

  b.alice.profile.name = "Stale";

  blocked(
    () => save(b, true),
    "stale"
  );

  assert.equal(
    read().alice.profile.coins,
    220
  );

});


/* TEST 12 */

test("PILOT_UNTRACKED_BLOCKED", () => {

  blocked(

    () => save({

      alice: {
        profile: {
          coins: 999
        }
      }

    }, true),

    "untracked"

  );

  assert.equal(
    read().alice.profile.coins,
    220
  );

});


/* TEST 13 */

test("PILOT_MISSING_FILE_BLOCKED", () => {

  const d = load();

  fs.unlinkSync(file);

  blocked(
    () => save(d, true),
    "unavailable"
  );

  assert.equal(
    fs.existsSync(file),
    false
  );

  replace(230);

});


/* TEST 14 */

test("PILOT_EXTERNAL_CHANGE_BLOCKED", () => {

  const d = load();

  replace(240);

  blocked(
    () => save(d, true),
    "stale"
  );

  assert.equal(
    read().alice.profile.coins,
    240
  );

});


/* TEST 15 */

test("PILOT_POST_RENAME_RETRY_BLOCKED", () => {

  const d = load();

  d.alice.profile.coins = 250;

  let n = 0;

  disk.fsyncSync = fd => {

    if (++n === 2) {

      throw Error(
        "LAB_FSYNC_FAIL"
      );

    }

    labFs.fsyncSync(fd);

  };

  try {

    assert.throws(

      () => save(d, true),

      /LAB_FSYNC_FAIL/

    );

  } finally {

    delete disk.fsyncSync;

  }

  assert.equal(
    read().alice.profile.coins,
    250
  );

  blocked(
    () => save(d, true),
    "stale"
  );

  assert.equal(
    read().alice.profile.coins,
    250
  );

});


/* TEST 16 */

test("PILOT_READ_ONLY_REJECTED", () => {

  assert.throws(

    () => save(read(), true),

    /READ_ONLY_SNAPSHOT_WRITE_REJECTED/

  );

  assert.equal(
    read().alice.profile.coins,
    250
  );

});


/* TEST 17 */

test("PILOT_STATS_RECONCILIATION", () => {

  const s = version.getStats();

  assert.equal(
    s.protectedAttempts,
    8
  );

  assert.equal(
    s.blocked,
    5
  );

  assert.equal(

    s.fresh +
    s.stale +
    s.untracked +
    s.unavailable,

    s.commits +
    s.failures +
    s.blocked

  );

});



/* ==========================================
   V1.3A.4E.2E
   DTP JOURNAL BARRIER TESTS
========================================== */

test("JOURNAL_STALE_LEGACY_BLOCKED", () => {

  replace(1000);

  const old = load();
  const fresh = load();

  fresh.alice.profile.coins = 900;

  fresh.alice.dtpPendingRound = {
    key: "round-a"
  };

  save(fresh, true, true);

  old.alice.profile.name = "Old";

  blocked(() => save(old), "stale");

  assert.equal(
    read().alice.profile.coins,
    900
  );

  assert.equal(
    read().alice.dtpPendingRound.key,
    "round-a"
  );

});


test("JOURNAL_FRESH_LEGACY_ALLOWED", () => {

  const d = load();

  d.alice.profile.name = "New";

  save(d);

  assert.equal(
    read().alice.profile.name,
    "New"
  );

  assert.equal(
    read().alice.dtpPendingRound.key,
    "round-a"
  );

});


test("JOURNAL_SETTLEMENT_REPLAY_BLOCKED", () => {

  const old = load();
  const settled = load();

  settled.alice.profile.coins = 1200;

  delete settled.alice.dtpPendingRound;

  settled.alice.dtpLastSettlement = {
    key: "round-a"
  };

  save(settled, true, true);

  blocked(() => save(old), "stale");

  assert.equal(
    read().alice.profile.coins,
    1200
  );

  assert.equal(
    read().alice.dtpPendingRound,
    undefined
  );

});


test("JOURNAL_REFUND_REPLAY_BLOCKED", () => {

  const bet = load();

  bet.alice.profile.coins = 1100;

  bet.alice.dtpPendingRound = {
    key: "round-b"
  };

  save(bet, true, true);

  const old = load();
  const refund = load();

  refund.alice.profile.coins = 1200;

  delete refund.alice.dtpPendingRound;

  refund.alice.dtpLastRecovery = {
    key: "round-b"
  };

  save(refund, true, true);

  blocked(() => save(old), "stale");

  assert.equal(
    read().alice.profile.coins,
    1200
  );

  assert.equal(
    read().alice.dtpPendingRound,
    undefined
  );

});


test("JOURNAL_FAILED_RENAME_FRESH_ALLOWED", () => {

  const old = load();
  const d = load();

  d.alice.profile.coins = 1100;

  disk.renameSync = () => {

    throw new Error(
      "LAB_JOURNAL_RENAME_FAIL"
    );

  };

  try {

    assert.throws(
      () => save(d, true, true),
      /LAB_JOURNAL_RENAME_FAIL/
    );

  } finally {

    delete disk.renameSync;

  }

  old.alice.profile.name =
    "Fresh after failure";

  save(old);

  assert.equal(
    read().alice.profile.coins,
    1200
  );

});


test("JOURNAL_POST_RENAME_BLOCKED", () => {

  const old = load();
  const d = load();

  d.alice.profile.coins = 1100;

  d.alice.dtpPendingRound = {
    key: "round-c"
  };

  let calls = 0;

  disk.fsyncSync = fd => {

    if (++calls === 2) {

      throw new Error(
        "LAB_JOURNAL_FSYNC_FAIL"
      );

    }

    fs.fsyncSync(fd);

  };

  try {

    assert.throws(
      () => save(d, true, true),
      /LAB_JOURNAL_FSYNC_FAIL/
    );

  } finally {

    delete disk.fsyncSync;

  }

  blocked(() => save(old), "stale");

  assert.equal(
    read().alice.profile.coins,
    1100
  );

  assert.equal(
    read().alice.dtpPendingRound.key,
    "round-c"
  );

});


test("JOURNAL_UNTRACKED_LEGACY_BLOCKED", () => {

  const d = load();

  const copy =
    JSON.parse(JSON.stringify(d));

  blocked(() => save(copy), "untracked");

  assert.equal(
    read().alice.profile.coins,
    1100
  );

});


test("JOURNAL_STATS_RECONCILIATION", () => {

  const s = version.getStats();

  assert.equal(
    s.journalBarriers,
    6
  );

  assert.equal(
    s.journalProtected,
    6
  );

  assert.equal(
    s.journalBlocked,
    5
  );

  assert.equal(

    s.fresh +
    s.stale +
    s.untracked +
    s.unavailable,

    s.commits +
    s.failures +
    s.blocked

  );

});


}

/* LSP GLOBAL GUARD LAB ACCEPTANCE V1 */

const expected = observeMode ? 9 : 16;

assert.equal(
  passed,
  expected,
  "LAB_TEST_COUNT_MISMATCH"
);

console.log(
  "LAB_MODE=" +
  (observeMode ? "OBSERVE" : "GLOBAL_ENFORCEMENT")
);

console.log("PASSED=" + passed);
console.log("FAILED=0");
console.log("TOTAL=" + expected);
console.log("PRODUCTION_WRITES=0");

console.log(
  `[LSP VERSION LAB] ${passed}/${expected} PASS`
);



} finally {

  fs.rmSync(dir, {

    recursive: true,

    force: true

  });

}
