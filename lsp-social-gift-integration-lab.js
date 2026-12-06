
"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

process.env.LSP_WRITE_VERSION_ENFORCE_PILOT = "true";

const version = require("./lsp-write-version");

const server = fs.readFileSync(
  process.argv[2] || "server.js",
  "utf8"
);

const backup = fs.readFileSync(
  process.argv[3] || "security-database.js",
  "utf8"
);

function fn(src, name) {

  const a = src.indexOf(
    "function " + name + "("
  );

  assert.ok(a >= 0, name);

  let b = a;

  while (
    (b = src.indexOf("\n}", b + 1)) >= 0
  ) {

    const part = src.slice(a, b + 2);

    try {

      new vm.Script(part);

      return part;

    } catch {}
  }

  throw Error("Cannot extract " + name);
}

const a = server.indexOf(
  "const LSP_SOCIAL_GIFT_FILE ="
);

const b = server.indexOf(
  "function lspSocialGiftApply(",
  a
);

const end = server.indexOf("\n}", b);

assert.ok(
  a >= 0 && b > a && end > b
);

const engine = server.slice(a, end + 2);

const now = Date.now();

const request = {

  postId: "p1",

  fromUid: "buyer",

  toUid: "seller",

  giftId: "rose",

  coin: 10,

  requestId:
    now + ":" + crypto.randomUUID()
};

const actor = {
  data: {
    uid: "buyer",
    authenticated: true
  }
};

let total = 0;
let pass = 0;

function test(name, body) {

  total++;

  const dir = fs.mkdtempSync(
    path.join(
      os.tmpdir(),
      "lsp-social-c3-"
    )
  );

  try {

    body(dir);

    pass++;

    console.log("[PASS]", name);

  } catch (e) {

    process.exitCode = 1;

    console.error(
      "[FAIL]",
      name,
      e.message
    );

  } finally {

    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  }
}

function init(dir) {

  fs.writeFileSync(

    path.join(dir, "users.json"),

    JSON.stringify({

      buyer: {
        profile: {
          coins: 100,
          coinSent: 0
        }
      },

      seller: {
        profile: {
          coinReceived: 0
        }
      }
    })
  );

  fs.writeFileSync(

    path.join(dir, "social_posts.json"),

    JSON.stringify([
      {
        id: "p1",
        uid: "seller"
      }
    ])
  );
}

function context(dir, phase = "") {

  const users =
    path.join(dir, "users.json");

  const social =
    path.join(dir, "social_posts.json");

  const journal =
    path.join(
      dir,
      "social_gift_tx_pending.json"
    );

  const DIR_FD = -12345;

  const disk = {

    ...fs,

    openSync(file, flags, ...rest) {

      if (
        process.platform === "win32" &&
        file === dir &&
        flags === "r"
      ) {
        return DIR_FD;
      }

      return fs.openSync(
        file, flags, ...rest
      );
    },

    fsyncSync(fd) {

      if (fd !== DIR_FD) {
        return fs.fsyncSync(fd);
      }
    },

    closeSync(fd) {

      if (fd !== DIR_FD) {
        return fs.closeSync(fd);
      }
    },

    renameSync(from, to) {

      if (
        (phase === "wallet" && to === users) ||
        (phase === "social" && to === social)
      ) {

        throw Error(
          "INJECTED_RENAME_FAILURE"
        );
      }

      fs.renameSync(from, to);

      if (
        phase === "social_after" &&
        to === social
      ) {

        throw Error(
          "INJECTED_POST_RENAME_FAILURE"
        );
      }
    }
  };

  const c = vm.createContext({

    fs: disk,
    path,
    crypto,

    USERS_FILE: users,
    SOCIAL_FILE: social,

    console: {
      log() {},
      error() {}
    },

    process: {
      exit() {
        throw Error("SIMULATED_STOP");
      }
    },

    lspDeletionTombstones: new Set(),

    lspStorageAudit: {

      measure: (_kind, run, ...args) =>
        run(...args)
    },

    lspUsersCache: {

      isSnapshot: () => false,

      invalidate() {}
    },

    lspWriteVersion: version,

    securityAuth: {

      syncAccounts() {},

      invalidateCache() {}
    },

    DEFAULT_AVATAR: "avatar.png",

    LEGACY_DEFAULT_AVATAR: "old/",

    canViewSocialPost: () => true,

    getPost: id => vm.runInContext(
      "lpPosts",
      c
    ).find(p => p.id === id)
  });

  const names = [

    "lspMarketObjectRecord",
    "lspMarketReadJson",
    "lspMarketHash",
    "lspSocialId",
    "lspMarketInputInt",
    "lspMarketStoredInt",
    "lspProfileAdvance",
    "timeRaceSaveJsonAtomic",
    "loadSocial",
    "lspSocialRestoreCommitted",
    "lspSocialReplaceCommitted",
    "loadUsers",
    "lspLoadUsersRaw",
    "saveUsers",
    "lspSaveUsersRaw",
    "lspDeletionGuardUserSave"

  ];

  vm.runInContext([

    ...names.map(n => fn(server, n)),

    "const lpPosts = loadSocial();",

    "let lspSocialCommittedJson = JSON.stringify(lpPosts);",

    engine

  ].join("\n"), c);

  return {

    c,
    journal,
    users,
    social,

    apply: () => c.lspSocialGiftApply(
      actor,
      request,
      now
    ),

    recover: () =>
      c.lspSocialGiftRecoverPending()
  };
}

function snapshot(dir, disk = fs) {

  const c = vm.createContext({

    fs: disk,
    path,
    crypto,
    Buffer,
    Date,

    DATA_DIR: dir,

    MAX_SOURCE_BYTES:
      64 * 1024 * 1024,

    stats: {
      integrityFailures: 0
    }
  });

  function constant(name, close) {

    const a = backup.indexOf(
      "const " + name + " ="
    );

    assert.ok(a >= 0, name);

    const b = backup.indexOf(close, a);

    assert.ok(b > a, name);

    return backup.slice(
      a,
      b + close.length
    );
  }

  vm.runInContext([

    constant("REQUIRED_FILES", "];"),

    constant("BACKUP_FILES", "];"),

    constant("ARRAY_FILES", "]);"),

    ...[
      "checksum",
      "getVietnamDay",
      "validateJSON",
      "assertMarketBackupReady",
      "captureSnapshot"
    ].map(n => fn(backup, n))

  ].join("\n"), c);

  return c.captureSnapshot();
}

function check(dir) {

  const users = JSON.parse(
    fs.readFileSync(
      path.join(dir, "users.json"),
      "utf8"
    )
  );

  const posts = JSON.parse(
    fs.readFileSync(
      path.join(dir, "social_posts.json"),
      "utf8"
    )
  );

  assert.equal(
    users.buyer.profile.coins,
    90
  );

  assert.equal(
    users.buyer.profile.coinSent,
    10
  );

  assert.equal(
    users.seller.profile.coinReceived,
    10
  );

  assert.equal(
    posts[0].gifts.total,
    10
  );

  assert.equal(
    posts[0].gifts.byUser.buyer,
    10
  );

  assert.equal(
    users.buyer.lspSocialGiftReceipts[
      request.requestId
    ].cost,
    10
  );

  assert.equal(

    fs.existsSync(
      path.join(
        dir,
        "social_gift_tx_pending.json"
      )
    ),

    false
  );
}

test(
  "REAL_DISK_COMMIT_AND_RESTART_REPLAY",
  dir => {

    init(dir);

    assert.equal(
      context(dir).apply().ok,
      true
    );

    const after = context(dir);

    after.recover();

    assert.equal(
      after.apply().replayed,
      true
    );

    check(dir);
  }
);

for (const phase of [

  "wallet",
  "social",
  "social_after"

]) {

  test(
    "REAL_DISK_RECOVERY_" +
      phase.toUpperCase(),

    dir => {

      init(dir);

      const before = context(dir, phase);

      assert.throws(
        () => before.apply(),
        /SIMULATED_STOP/
      );

      assert.equal(
        fs.existsSync(before.journal),
        true
      );

      assert.throws(
        () => snapshot(dir),
        /SOCIAL_GIFT_BACKUP_PENDING_TRANSACTION/
      );

      const after = context(dir);

      after.recover();

      const r = after.apply();

      assert.equal(r.ok, true);

      assert.equal(
        r.replayed,
        phase !== "wallet"
      );

      check(dir);
    }
  );
}

test(
  "BACKUP_CLEAN_SNAPSHOT_WITH_RECEIPT",

  dir => {

    init(dir);

    context(dir).apply();

    const snap = snapshot(dir);

    const item = name => JSON.parse(

      Buffer.from(

        snap.files.find(
          f => f.name === name
        ).content,

        "base64"

      ).toString("utf8")
    );

    assert.equal(

      item("users.json")
        .buyer
        .lspSocialGiftReceipts[
          request.requestId
        ].cost,

      10
    );

    assert.equal(
      item("social_posts.json")[0]
        .gifts.total,

      10
    );

    assert.ok(

      !snap.files.some(

        f => f.name ===
          "social_gift_tx_pending.json"
      )
    );
  }
);

for (const [file, code] of [

  [
    "market_tx_pending.json",
    "MARKET_BACKUP_PENDING_TRANSACTION"
  ],

  [
    "social_gift_tx_pending.json",
    "SOCIAL_GIFT_BACKUP_PENDING_TRANSACTION"
  ]

]) {

  test("BACKUP_BLOCK_" + file, dir => {

    init(dir);

    fs.writeFileSync(
      path.join(dir, file),
      "corrupt"
    );

    assert.throws(
      () => snapshot(dir),
      new RegExp(code)
    );
  });
}

test("BACKUP_RECHECK_AFTER_READ", dir => {

  init(dir);

  const disk = {

    ...fs,

    readFileSync(file, ...args) {

      const result = fs.readFileSync(
        file,
        ...args
      );

      if (
        file === path.join(dir, "users.json")
      ) {

        fs.writeFileSync(

          path.join(
            dir,
            "social_gift_tx_pending.json"
          ),

          "{}"
        );
      }

      return result;
    }
  };

  assert.throws(

    () => snapshot(dir, disk),

    /SOCIAL_GIFT_BACKUP_PENDING_TRANSACTION/
  );
});

test(
  "BACKUP_STAT_ERROR_FAIL_CLOSED",

  dir => {

    init(dir);

    const disk = {

      ...fs,

      lstatSync(file, ...args) {

        if (
          file.endsWith(
            "social_gift_tx_pending.json"
          )
        ) {

          throw Object.assign(

            Error("INJECTED_EACCES"),

            { code: "EACCES" }
          );
        }

        return fs.lstatSync(
          file,
          ...args
        );
      }
    };

    assert.throws(
      () => snapshot(dir, disk),
      /INJECTED_EACCES/
    );
  }
);

test(
  "GIFT_BARRIER_BLOCKS_STALE_WALLET",

  dir => {

    init(dir);

    const h = context(dir);

    const stale = h.c.loadUsers();

    h.apply();

    assert.throws(

      () => h.c.saveUsers(stale),

      /LSP_WRITE_VERSION_CONFLICT/
    );

    check(dir);
  }
);

test(
  "RECOVERY_CORRUPT_JOURNAL_FAIL_CLOSED",

  dir => {

    init(dir);

    const h = context(dir);

    fs.writeFileSync(h.journal, "{");

    assert.throws(
      () => h.recover()
    );

    assert.equal(
      fs.existsSync(h.journal),
      true
    );

    assert.equal(

      JSON.parse(
        fs.readFileSync(h.users, "utf8")
      ).buyer.profile.coins,

      100
    );
  }
);

test(
  "RECOVERY_CONFLICT_FAIL_CLOSED",

  dir => {

    init(dir);

    const h = context(dir, "social");

    assert.throws(
      () => h.apply(),
      /SIMULATED_STOP/
    );

    fs.writeFileSync(

      h.social,

      JSON.stringify([
        {
          id: "different",
          uid: "seller"
        }
      ])
    );

    const after = context(dir);

    assert.throws(

      () => after.recover(),

      /SOCIAL_GIFT_SOCIAL_CONFLICT/
    );

    assert.equal(
      fs.existsSync(h.journal),
      true
    );

    assert.equal(

      JSON.parse(
        fs.readFileSync(h.social, "utf8")
      )[0].id,

      "different"
    );
  }
);

console.log(
  "TOTAL=" + pass + "/" + total
);

if (process.platform === "win32") {

  console.log(

    "[NOTE] Windows directory fsync simulated; production Linux must run this LAB too."

  );
}
