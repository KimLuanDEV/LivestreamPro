"use strict";

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  path.join(__dirname, "server.js"),
  "utf8"
).replace(/\r\n/g, "\n");

function section(a, b) {

  const i = source.indexOf(a);
  const j = source.indexOf(b, i + a.length);

  assert.ok(
    i >= 0 && j > i,
    "SOURCE_ANCHOR_MISSING"
  );

  return source.slice(i, j);

}

const storage = section(
  "function loadUsers() {",
  "/* ==========================================\n   LINKED LIVE - ATOMIC WALLET SAVE"
);

const spirit = section(
  "const SPIRIT_DAY =",
  "/* ==========================================\n   LIVESTREAM PRO - VIRTUAL LIVE SYSTEM"
);

/* SOURCE COVERAGE */

assert.equal(
  (
    spirit.match(/spiritCommitUsers\(db\);/g) || []
  ).length,
  6
);

assert.equal(
  (
    spirit.match(/saveUsers\(db, true, true\);/g) || []
  ).length,
  1
);

assert.ok(
  !spirit.includes("saveUsers(db, true);")
);

/* ISOLATED STORAGE */

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-spirit-")
);

const file = path.join(dir, "users.json");
const disk = Object.create(fs);

const H = 3600000;
const T = 1800000000000;

let now = T;
let fault = "";
let routes;
let timer;
let events;
let ctx;
let version;
let cache;
let passed = 0;

/* WINDOWS COMPATIBILITY */

const fakeFd = Symbol("directory");

disk.openSync = (p, ...args) =>
  process.platform === "win32" && p === dir
    ? fakeFd
    : fs.openSync(p, ...args);

disk.fsyncSync = fd => {
  if (fd !== fakeFd) fs.fsyncSync(fd);
};

disk.closeSync = fd => {
  if (fd !== fakeFd) fs.closeSync(fd);
};

/* FAULT INJECTION */

disk.renameSync = (a, b) => {

  if (fault === "before") {
    throw new Error("LAB_BEFORE_RENAME");
  }

  fs.renameSync(a, b);

  if (fault === "after") {
    throw new Error("LAB_AFTER_RENAME");
  }

};

class Clock extends Date {
  static now() {
    return now;
  }
}

/* ACTUAL SOURCE RUNTIME */

function boot(pilot = true) {

  process.env.LSP_WRITE_VERSION_ENFORCE_PILOT =
    String(pilot);

  process.env.LSP_WRITE_VERSION_OBSERVE = "true";
  process.env.LSP_USERS_CACHE_ENABLED = "true";

  for (const name of [
    "./lsp-write-version",
    "./lsp-users-cache"
  ]) {

    delete require.cache[require.resolve(name)];

  }

  version = require("./lsp-write-version");
  cache = require("./lsp-users-cache");

  routes = {};

  ctx = vm.createContext({

    fs: disk,
    path,
    crypto,
    Date: Clock,
    process,

    USERS_FILE: file,

    lspWriteVersion: version,
    lspUsersCache: cache,

    lspStorageAudit: {
      measure: (n, f, ...args) => f(...args)
    },

    lspDeletionGuardUserSave() {},

    securityAuth: {
      syncAccounts() {},
      invalidateCache() {}
    },

    DEFAULT_AVATAR: "default",
    LEGACY_DEFAULT_AVATAR: "legacy",

    app: {
      get: (p, m, h) => {
        routes[p] = h;
      },
      post: (p, m, h) => {
        routes[p] = h;
      }
    },

    spiritAuth() {},

    emitCoinUpdate: (uid, db) => {
      events.push([
        uid,
        db[uid].profile.coins
      ]);
    },

    setInterval: f => {
      timer = f;
    },

    console: {
      log() {},
      error() {}
    }

  });

  vm.runInContext(
    storage + "\n" + spirit,
    ctx,
    { filename: "server.js" }
  );

}

/* SYNTHETIC DATA */

function pet(extra = {}) {

  return {

    id: "p",
    type: "dragon",
    createdAt: T - 8 * H,

    lastFedAt: T - H,
    lastCleanAt: T - H,
    lastRestAt: T - H,

    nextRewardAt: T,

    rewardCycles: 0,
    totalEarned: 0,
    dead: false,

    careActions: {
      feed: 0,
      clean: 0,
      rest: 0
    },

    ...extra

  };

}

function reset(
  pets = [],
  coins = 100000,
  pilot = true
) {

  now = T;
  fault = "";
  events = [];

  fs.writeFileSync(

    file,

    JSON.stringify({

      u: {
        profile: {
          coins,
          avatar: "a"
        },
        spiritBeasts: pets
      },

      v: {
        profile: {
          coins: 100000,
          avatar: "a"
        },
        spiritBeasts: []
      }

    })

  );

  boot(pilot);

}

const read = () =>
  JSON.parse(fs.readFileSync(file, "utf8"));

const u = () => read().u;

function call(route, body = {}, uid = "u") {

  if (["buy", "care", "release"].includes(route)) {

    body = {

      requestId: crypto.randomUUID(),

      purchaseScope: crypto
        .createHash("sha256")
        .update(String(uid))
        .digest("hex"),

      ...body

    };

  }

  let status = 200;
  let result;

  const res = {

    status(n) {
      status = n;
      return this;
    },

    json(x) {
      result = x;
      return this;
    }

  };

  routes["/api/spirit/" + route](
    { spiritUid: uid, body },
    res
  );

  return {
    status,
    result
  };

}

function test(name, fn) {

  fn();

  passed++;

  console.log("[PASS]", name);

}

function conflict(error) {
  return error.code === "LSP_WRITE_VERSION_CONFLICT";
}

function buy() {
  return call("buy", { type: "dragon" });
}

/* TEST SUITE */

try {

  test("BUY_PROTECTED", () => {

    reset();

    assert.equal(buy().status, 200);
    assert.equal(u().profile.coins, 90000);
    assert.equal(u().spiritBeasts.length, 1);
    assert.equal(version.getStats().journalBarriers, 1);

  });

  test("STATE_REWARD_PROTECTED", () => {

    reset([pet()]);

    assert.equal(call("state").status, 200);
    assert.equal(u().profile.coins, 100130);
    assert.equal(version.getStats().journalBarriers, 1);

  });

  test("CARE_PROTECTED", () => {

    reset([pet({ nextRewardAt: T + H })]);

    assert.equal(
      call("care", {
        id: "p",
        action: "feed"
      }).status,
      200
    );

    assert.equal(u().spiritBeasts[0].lastFedAt, T);
    assert.equal(version.getStats().journalBarriers, 1);

  });

  test("RELEASE_PROTECTED", () => {

    reset([pet({ nextRewardAt: T + H })]);

    assert.equal(
      call("release", { id: "p" }, "v").status,
      404
    );

    assert.equal(
      call("release", { id: "p" }).status,
      200
    );

    assert.equal(u().spiritBeasts.length, 0);
    assert.equal(u().profile.coins, 100000);
    assert.equal(version.getStats().journalBarriers, 1);

  });

  test("TIMER_PROTECTED", () => {

    reset([pet()]);

    timer();

    assert.equal(u().profile.coins, 100130);
    assert.equal(version.getStats().journalBarriers, 1);

  });

  test("STALE_LEGACY_BLOCKED", () => {

    reset();

    const stale = ctx.loadUsers();

    assert.equal(buy().status, 200);

    stale.v.profile.coins++;

    assert.throws(
      () => ctx.saveUsers(stale),
      conflict
    );

    assert.equal(u().profile.coins, 90000);
    assert.equal(version.getStats().journalBlocked, 1);

  });

  test("FRESH_LEGACY_ALLOWED", () => {

    reset();

    buy();

    const fresh = ctx.loadUsers();

    fresh.v.profile.coins++;

    ctx.saveUsers(fresh);

    assert.equal(read().v.profile.coins, 100001);
    assert.equal(u().profile.coins, 90000);

  });

  test("UNTRACKED_BLOCKED", () => {

    reset();

    assert.throws(
      () => ctx.spiritCommitUsers(read()),
      conflict
    );

  });

  test("CACHE_SNAPSHOT_BLOCKED", () => {

    reset();

    const snapshot = ctx.loadUsersReadOnly();

    assert.throws(
      () => ctx.spiritCommitUsers(snapshot),
      /READ_ONLY_SNAPSHOT_WRITE_REJECTED/
    );

  });

  test("PILOT_DISABLED_FAIL_CLOSED", () => {

    reset([], 100000, false);

    assert.equal(buy().status, 503);
    assert.equal(u().profile.coins, 100000);
    assert.equal(events.length, 0);

  });

  test("INVALID_TYPE_NO_WRITE", () => {

    reset();

    for (const type of [
      "unknown",
      "constructor",
      "__proto__",
      ["dragon"],
      null
    ]) {

      assert.equal(
        call("buy", { type }).status,
        400
      );

    }

    assert.equal(version.getStats().commits, 0);
    assert.equal(u().profile.coins, 100000);

  });

  test("INVALID_BALANCE_NO_WRITE", () => {

    for (const coins of [
      null,
      "",
      -1,
      1.5,
      true,
      "bad",
      Number.MAX_SAFE_INTEGER + 1
    ]) {

      reset([], coins);

      assert.equal(buy().status, 503);
      assert.equal(version.getStats().commits, 0);
      assert.equal(u().profile.coins, coins);

    }

  });

  test("LEGACY_INTEGER_STRING", () => {

    reset([], "100000");

    assert.equal(buy().status, 200);
    assert.equal(u().profile.coins, 90000);

  });

  test("REWARD_OVERFLOW_NO_WRITE", () => {

    reset([pet()], Number.MAX_SAFE_INTEGER);

    assert.equal(call("state").status, 503);

    assert.equal(
      u().profile.coins,
      Number.MAX_SAFE_INTEGER
    );

    assert.equal(u().spiritBeasts[0].rewardCycles, 0);
    assert.equal(events.length, 0);

  });

  test("INSUFFICIENT_BALANCE", () => {

    reset([], 1);

    assert.equal(buy().status, 400);
    assert.equal(version.getStats().commits, 0);

  });

  test("TICK_AND_BUY_TWO_BARRIERS", () => {

    reset([pet()]);

    assert.equal(buy().status, 200);
    assert.equal(u().profile.coins, 90130);
    assert.equal(u().spiritBeasts.length, 2);
    assert.equal(version.getStats().journalBarriers, 2);

  });

  test("BEFORE_RENAME_FAILURE", () => {

    reset();

    fault = "before";

    assert.equal(buy().status, 500);
    assert.equal(u().profile.coins, 100000);
    assert.equal(u().spiritBeasts.length, 0);
    assert.equal(events.length, 0);

    fault = "";

    assert.equal(buy().status, 200);
    assert.equal(u().profile.coins, 90000);

  });

  test("AFTER_RENAME_STALE_BLOCKED", () => {

    reset();

    const stale = ctx.loadUsers();

    fault = "after";

    assert.equal(buy().status, 500);
    assert.equal(u().profile.coins, 90000);
    assert.equal(events.length, 0);

    fault = "";

    assert.throws(
      () => ctx.saveUsers(stale),
      conflict
    );

    boot();

    assert.equal(call("state").result.balance, 90000);
    assert.equal(u().spiritBeasts.length, 1);

  });

  test("REWARD_RESTART_NO_DUPLICATE", () => {

    reset([pet()]);

    timer();

    boot();

    timer();

    call("state");

    assert.equal(u().profile.coins, 100130);
    assert.equal(u().spiritBeasts[0].rewardCycles, 1);

  });

  test("CARE_COOLDOWN", () => {

    reset([pet({ nextRewardAt: T + H })]);

    assert.equal(
      call("care", {
        id: "p",
        action: "clean"
      }).status,
      200
    );

    assert.equal(
      call("care", {
        id: "p",
        action: "clean"
      }).result.code,
      "CARE_COOLDOWN"
    );

    assert.equal(version.getStats().commits, 1);

  });

  test("DEATH_NO_REWARD", () => {

    reset([
      pet({ lastFedAt: T - 8 * H })
    ]);

    timer();

    assert.equal(u().spiritBeasts.length, 0);
    assert.equal(u().profile.coins, 100000);

  });

  test("TICK_BEFORE_REJECTED_BUY", () => {

    reset([pet()], 0);

    assert.equal(buy().status, 400);
    assert.equal(u().profile.coins, 130);
    assert.equal(u().spiritBeasts[0].rewardCycles, 1);

  });


/* ==========================================
   V1.6C PURCHASE IDEMPOTENCY LAB
========================================== */

test("PURCHASE_RECEIPT_ATOMIC", () => {

  reset();

  const id = crypto.randomUUID();

  const out = call("buy", {
    type: "dragon",
    requestId: id
  });

  assert.equal(out.status, 200);

  const receipt =
    u().spiritPurchaseReceipts[id];

  assert.equal(receipt.requestId, id);

  assert.equal(
    receipt.petId,
    u().spiritBeasts[0].id
  );

  assert.equal(receipt.price, 10000);
  assert.equal(u().profile.coins, 90000);
  assert.equal(version.getStats().commits, 1);

});


test("PURCHASE_REPLAY_NO_DEBIT", () => {

  reset();

  const body = {
    type: "dragon",
    requestId: crypto.randomUUID()
  };

  const a = call("buy", body);
  const b = call("buy", body);

  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(b.result.replayed, true);

  assert.equal(
    b.result.purchaseReceipt.petId,
    a.result.purchaseReceipt.petId
  );

  assert.equal(u().profile.coins, 90000);
  assert.equal(u().spiritBeasts.length, 1);
  assert.equal(version.getStats().commits, 1);
  assert.equal(events.length, 1);

});


test("PURCHASE_REPLAY_TYPE_CONFLICT", () => {

  reset();

  const requestId = crypto.randomUUID();

  assert.equal(
    call("buy", {
      type: "dragon",
      requestId
    }).status,
    200
  );

  assert.equal(
    call("buy", {
      type: "fox",
      requestId
    }).status,
    409
  );

  assert.equal(u().profile.coins, 90000);
  assert.equal(version.getStats().commits, 1);

});


test("MISSING_OR_BAD_REQUEST_ID", () => {

  reset();

  for (const requestId of [
    undefined,
    null,
    "",
    "constructor",
    "bad"
  ]) {

    assert.equal(
      call("buy", {
        type: "dragon",
        requestId
      }).status,
      400
    );

  }

  assert.equal(u().profile.coins, 100000);
  assert.equal(version.getStats().commits, 0);

});


test("ACCOUNT_SCOPE_MISMATCH", () => {

  reset();

  const scope =
    call("state", {}, "u").result.purchaseScope;

  assert.equal(

    call("buy", {

      type: "dragon",

      requestId: crypto.randomUUID(),

      purchaseScope: scope

    }, "v").status,

    409

  );

  assert.equal(
    read().v.profile.coins,
    100000
  );

  assert.equal(version.getStats().commits, 0);

});


test("REQUEST_IDS_SCOPED_TO_ACCOUNT", () => {

  reset();

  const requestId = crypto.randomUUID();

  assert.equal(
    call("buy", {
      type: "dragon",
      requestId
    }, "u").status,
    200
  );

  assert.equal(
    call("buy", {
      type: "dragon",
      requestId
    }, "v").status,
    200
  );

  assert.equal(read().u.profile.coins, 90000);
  assert.equal(read().v.profile.coins, 90000);

});


test("NEW_REQUEST_ID_ALLOWS_NEW_PURCHASE", () => {

  reset();

  assert.equal(buy().status, 200);
  assert.equal(buy().status, 200);

  assert.equal(u().profile.coins, 80000);
  assert.equal(u().spiritBeasts.length, 2);

});


test("REPLAY_AFTER_RELEASE", () => {

  reset();

  const body = {
    type: "dragon",
    requestId: crypto.randomUUID()
  };

  const a = call("buy", body);

  assert.equal(

    call("release", {
      id: a.result.purchaseReceipt.petId
    }).status,

    200

  );

  boot();

  const b = call("buy", body);

  assert.equal(b.result.replayed, true);
  assert.equal(u().spiritBeasts.length, 0);
  assert.equal(u().profile.coins, 90000);

});


test("BEFORE_RENAME_SAME_ID_RETRY", () => {

  reset();

  const body = {
    type: "dragon",
    requestId: crypto.randomUUID()
  };

  fault = "before";

  assert.equal(call("buy", body).status, 500);

  assert.equal(
    u().spiritPurchaseReceipts,
    undefined
  );

  fault = "";

  boot();

  assert.equal(call("buy", body).status, 200);

  assert.equal(u().profile.coins, 90000);
  assert.equal(u().spiritBeasts.length, 1);

  assert.equal(
    call("buy", body).result.replayed,
    true
  );

});


test("AFTER_RENAME_SAME_ID_RESTART_REPLAY", () => {

  reset();

  const body = {
    type: "dragon",
    requestId: crypto.randomUUID()
  };

  fault = "after";

  assert.equal(call("buy", body).status, 500);

  assert.ok(
    u().spiritPurchaseReceipts[body.requestId]
  );

  assert.equal(events.length, 0);

  fault = "";

  boot();

  assert.equal(
    call("buy", body).result.replayed,
    true
  );

  assert.equal(u().profile.coins, 90000);
  assert.equal(u().spiritBeasts.length, 1);

  assert.equal(version.getStats().commits, 0);

});


test("REJECTED_HAS_NO_SUCCESS_RECEIPT", () => {

  reset([], 1);

  const requestId = crypto.randomUUID();

  const out = call("buy", {
    type: "dragon",
    requestId
  });

  assert.equal(out.status, 400);

  assert.equal(
    out.result.purchaseOutcome,
    "rejected"
  );

  assert.equal(
    out.result.requestId,
    requestId
  );

  assert.equal(
    u().spiritPurchaseReceipts,
    undefined
  );

  assert.equal(version.getStats().commits, 0);

});


test("CORRUPT_RECEIPT_FAIL_CLOSED", () => {

  reset();

  const body = {
    type: "dragon",
    requestId: crypto.randomUUID()
  };

  const db = ctx.loadUsers();

  db.u.spiritPurchaseReceipts = {
    [body.requestId]: null
  };

  ctx.saveUsers(db, true, true);

  assert.equal(call("buy", body).status, 500);

  assert.equal(u().profile.coins, 100000);
  assert.equal(u().spiritBeasts.length, 0);

});


test("PUBLIC_STATE_SCOPE_NO_RECEIPT_LEAK", () => {

  reset();

  const out = buy();

  const state = call("state");

  assert.equal(

    state.result.purchaseScope,

    out.result.purchaseScope

  );

  assert.notEqual(

    state.result.purchaseScope,

    call("state", {}, "v").result.purchaseScope

  );

  assert.equal(
    state.result.spiritPurchaseReceipts,
    undefined
  );

});




/* ==========================================
   V1.6D ACTION TRANSACTION LAB
========================================== */

function actionRequest(action = "feed", id = "p") {

  return {

    id,

    action,

    requestId: crypto.randomUUID()

  };

}


test("CARE_RECEIPT_ATOMIC_ALL_ACTIONS", () => {

  for (const [action, field] of [

    ["feed", "lastFedAt"],

    ["clean", "lastCleanAt"],

    ["rest", "lastRestAt"]

  ]) {

    reset([pet()]);

    const body = actionRequest(action);

    const out = call("care", body);

    assert.equal(out.status, 200);

    assert.equal(u().spiritBeasts[0][field], T);

    assert.equal(
      u().spiritBeasts[0].careActions[action],
      T
    );

    assert.equal(
      u().spiritActionReceipts[body.requestId].action,
      action
    );

    assert.equal(u().profile.coins, 100130);

    assert.equal(version.getStats().commits, 1);

    assert.equal(events.length, 1);

  }

});


test("CARE_REPLAY_AFTER_COOLDOWN_RESTART", () => {

  reset([pet({ nextRewardAt: T + 8 * H })]);

  const body = actionRequest();

  assert.equal(call("care", body).status, 200);

  now += 2 * H;

  boot();

  const out = call("care", body);

  assert.equal(out.status, 200);

  assert.equal(out.result.replayed, true);

  assert.equal(
    u().spiritBeasts[0].lastFedAt,
    T
  );

  assert.equal(version.getStats().commits, 0);

  assert.equal(
    call("care", actionRequest()).status,
    200
  );

  assert.equal(
    u().spiritBeasts[0].lastFedAt,
    now
  );

});


test("RELEASE_ATOMIC_REPLAY_RESTART", () => {

  reset([

    pet(),

    pet({
      id: "other",
      nextRewardAt: T + H
    })

  ]);

  const body = actionRequest("release");

  assert.equal(call("release", body).status, 200);

  assert.equal(u().profile.coins, 100130);

  assert.deepEqual(

    u().spiritBeasts.map(p => p.id),

    ["other"]

  );

  assert.equal(

    u().spiritActionReceipts[body.requestId].action,

    "release"

  );

  assert.equal(version.getStats().commits, 1);

  boot();

  assert.equal(
    call("release", body).result.replayed,
    true
  );

  assert.equal(version.getStats().commits, 0);

  assert.equal(u().profile.coins, 100130);

  assert.equal(events.length, 1);

});


test("ACTION_BEFORE_RENAME_ROLLBACK", () => {

  for (const route of ["care", "release"]) {

    reset([pet()]);

    const body = actionRequest(
      route === "care" ? "feed" : "release"
    );

    const before = fs.readFileSync(file, "utf8");

    fault = "before";

    assert.equal(call(route, body).status, 500);

    assert.equal(
      fs.readFileSync(file, "utf8"),
      before
    );

    assert.equal(events.length, 0);

    fault = "";

    boot();

    assert.equal(call(route, body).status, 200);

    assert.equal(u().profile.coins, 100130);

    assert.ok(
      u().spiritActionReceipts[body.requestId]
    );

  }

});


test("ACTION_AFTER_RENAME_RECOVERY", () => {

  for (const route of ["care", "release"]) {

    reset([pet()]);

    const body = actionRequest(
      route === "care" ? "feed" : "release"
    );

    fault = "after";

    assert.equal(call(route, body).status, 500);

    assert.equal(u().profile.coins, 100130);

    assert.ok(
      u().spiritActionReceipts[body.requestId]
    );

    assert.equal(events.length, 0);

    const snapshot = fs.readFileSync(file, "utf8");

    fault = "";

    boot();

    assert.equal(
      call(route, body).result.replayed,
      true
    );

    assert.equal(
      fs.readFileSync(file, "utf8"),
      snapshot
    );

    assert.equal(events.length, 0);

  }

});


test("ACTION_PAYLOAD_CONFLICT", () => {

  reset([pet(), pet({ id: "other" })]);

  const body = actionRequest();

  assert.equal(call("care", body).status, 200);

  const before = fs.readFileSync(file, "utf8");

  assert.equal(

    call("care", {
      ...body,
      action: "clean"
    }).status,

    409

  );

  assert.equal(

    call("care", {
      ...body,
      id: "other"
    }).status,

    409

  );

  assert.equal(
    call("release", body).status,
    409
  );

  assert.equal(
    fs.readFileSync(file, "utf8"),
    before
  );

});


test("ACTION_SCOPE_AND_ID_VALIDATION", () => {

  reset([pet()]);

  for (const route of ["care", "release"]) {

    const body = actionRequest();

    assert.equal(

      call(route, {
        ...body,
        requestId: undefined
      }).status,

      400

    );

    assert.equal(

      call(route, {
        ...body,
        id: ["p"]
      }).status,

      400

    );

    assert.equal(

      call(route, {
        ...body,
        purchaseScope: "wrong"
      }).status,

      409

    );

    assert.equal(
      call(route, body, "v").status,
      404
    );

  }

  assert.equal(version.getStats().commits, 0);

});


test("ACTION_REJECTION_NO_RECEIPT", () => {

  reset([pet({ nextRewardAt: T + H })]);

  assert.equal(
    call("care", actionRequest()).status,
    200
  );

  const body = actionRequest();

  const out = call("care", body);

  assert.equal(out.result.code, "CARE_COOLDOWN");

  assert.equal(
    out.result.actionOutcome,
    "rejected"
  );

  assert.equal(
    out.result.requestId,
    body.requestId
  );

  assert.equal(
    u().spiritActionReceipts[body.requestId],
    undefined
  );

  assert.equal(version.getStats().commits, 1);

});


test("ACTION_RECEIPT_SURVIVES_DEATH", () => {

  reset([pet({ nextRewardAt: T + 8 * H })]);

  const body = actionRequest();

  assert.equal(call("care", body).status, 200);

  now += 48 * H;

  timer();

  assert.equal(u().spiritBeasts.length, 0);

  boot();

  assert.equal(
    call("care", body).result.replayed,
    true
  );

  assert.equal(version.getStats().commits, 0);

});


test("ACTION_PROTECTION_AND_CORRUPTION", () => {

  reset([pet()], 100000, false);

  assert.equal(
    call("care", actionRequest()).status,
    503
  );

  assert.equal(
    call("release", actionRequest()).status,
    503
  );

  assert.equal(
    u().spiritActionReceipts,
    undefined
  );

  reset([pet()]);

  const db = ctx.loadUsers();

  db.u.spiritActionReceipts = [];

  ctx.spiritCommitUsers(db);

  const before = fs.readFileSync(file, "utf8");

  assert.equal(
    call("care", actionRequest()).status,
    500
  );

  assert.equal(
    call("release", actionRequest()).status,
    500
  );

  assert.equal(
    fs.readFileSync(file, "utf8"),
    before
  );

});


test("ACTION_STALE_WRITER_AND_NO_PUBLIC_LEAK", () => {

  reset([pet()]);

  const stale = ctx.loadUsers();

  assert.equal(
    call("care", actionRequest()).status,
    200
  );

  assert.throws(

    () => ctx.saveUsers(stale),

    conflict

  );

  assert.equal(

    call("state").result.spiritActionReceipts,

    undefined

  );

  assert.equal(

    call("state").result.actionReceipt,

    undefined

  );

});



console.log(
  `[LSP SPIRIT V1.6D LAB] ${passed}/46 PASS`
);

} finally {

  fs.rmSync(dir, {
    recursive: true,
    force: true
  });

}
