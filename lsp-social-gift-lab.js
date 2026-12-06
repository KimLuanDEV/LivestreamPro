
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  process.argv[2] || "server.js",
  "utf8"
);

const start = source.indexOf(
  "const LSP_SOCIAL_GIFT_FILE ="
);

const end = source.indexOf(
  "function lspSocialGiftApply(",
  start
);

const tail = source.indexOf("\n}", end);

assert.ok(
  start >= 0 && end > start && tail > end
);

const engine = source.slice(start, tail + 2);

function extract(name) {

  const a = source.indexOf(
    "function " + name + "("
  );

  const b = source.indexOf("\n}", a);

  assert.ok(a >= 0 && b > a, name);

  return source.slice(a, b + 2);
}

let total = 0;
let passed = 0;

function test(name, fn) {

  total++;

  try {

    fn();

    passed++;

    console.log("[PASS]", name);

  } catch (e) {

    process.exitCode = 1;

    console.error("[FAIL]", name, e.message);
  }
}

const clone = structuredClone;
const now = Date.now();

const request = {
  postId: "post1",
  fromUid: "buyer",
  toUid: "seller",
  giftId: "rose",
  coin: 10,
  requestId: now + ":" + crypto.randomUUID()
};

function harness() {

  let users = {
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
  };

  let social = [
    { id: "post1", uid: "seller" }
  ];

  let journal = null;
  let phase = "";
  let writes = 0;

  const c = vm.createContext({

    path,
    crypto,
    structuredClone,
    lspDeletionTombstones: new Set(),

    console: {
      log() {},
      error() {}
    },

    SOCIAL_FILE: "/data/social_posts.json",
    USERS_FILE: "/data/users.json",

    fs: {

      unlinkSync() {
        journal = null;
      },

      openSync() {
        return 1;
      },

      fsyncSync() {},
      closeSync() {}
    },

    process: {
      exit() {
        throw new Error("STOP");
      }
    },

    loadUsers: () => clone(users),
    loadSocial: () => clone(social),

    saveUsers(db) {

      if (phase === "wallet") {
        throw new Error("wallet failed");
      }

      users = clone(db);
      writes++;
    },

    timeRaceSaveJsonAtomic(file, data) {

      if (
        file.endsWith(
          "social_gift_tx_pending.json"
        )
      ) {

        if (phase === "journal") {
          throw new Error("journal failed");
        }

        journal = clone(data);

      } else {

        if (phase === "social") {
          throw new Error("social failed");
        }

        social = clone(data);

        if (phase === "social_after") {
          throw new Error("social fsync failed");
        }
      }
    },

    lspMarketReadJson(file) {

      return clone(
        file.endsWith("users.json")
          ? users
          : journal
      );
    },

    canViewSocialPost: () => true,

    getPost(id) {

      return vm.runInContext(
        "lpPosts", c
      ).find(p => p.id === id);
    }
  });

  vm.runInContext([

    "const lpPosts = loadSocial();",
    "let lspSocialCommittedJson = JSON.stringify(lpPosts);",

    extract("lspSocialId"),
    extract("lspMarketObjectRecord"),
    extract("lspMarketHash"),
    extract("lspMarketInputInt"),
    extract("lspMarketStoredInt"),
    extract("lspProfileAdvance"),
    extract("lspSocialRestoreCommitted"),
    extract("lspSocialReplaceCommitted"),

    engine

  ].join("\n"), c);

  return {

    apply: (p = request) =>
      c.lspSocialGiftApply(
        {
          data: {
            uid: "buyer",
            authenticated: true
          }
        },
        p,
        now
      ),

    recover: () =>
      c.lspSocialGiftRecoverPending(),

    setPhase: p => phase = p,

    state: () => clone({
      users,
      social,
      journal,
      writes
    })
  };
}

function checkCommitted(h) {

  const s = h.state();

  assert.equal(
    s.users.buyer.profile.coins,
    90
  );

  assert.equal(
    s.users.seller.profile.coinReceived,
    10
  );

  assert.equal(
    s.social[0].gifts.total,
    10
  );

  assert.equal(s.journal, null);
  assert.equal(s.writes, 1);
}

test("GIFT_COMMIT", () => {

  const h = harness();

  assert.equal(h.apply().ok, true);

  checkCommitted(h);
});

test("REPLAY_NO_DOUBLE_DEBIT", () => {

  const h = harness();

  h.apply();

  assert.equal(
    h.apply().replayed,
    true
  );

  checkCommitted(h);
});

test("REQUEST_CONFLICT", () => {

  const h = harness();

  h.apply();

  assert.equal(
    h.apply({
      ...request,
      coin: 20
    }).error,
    "REQUEST_CONFLICT"
  );

  checkCommitted(h);
});

for (const [name, p, error] of [

  [
    "PRICE",
    { ...request, coin: 1 },
    "INVALID_GIFT_PRICE"
  ],

  [
    "UNKNOWN_GIFT",
    { ...request, giftId: "unknown" },
    "INVALID_GIFT_PRICE"
  ],

  [
    "NO_ID",
    { ...request, requestId: undefined },
    "INVALID_REQUEST_ID"
  ],

  [
    "SELF_GIFT",
    { ...request, toUid: "buyer" },
    "INVALID_ACCOUNT"
  ],

  [
    "WRONG_TARGET",
    { ...request, toUid: "other" },
    "GIFT_TARGET_UNAVAILABLE"
  ],

  [
    "EXPIRED",
    {
      ...request,
      requestId:
        (now - 8 * 86400000) +
        ":" +
        crypto.randomUUID()
    },
    "REQUEST_EXPIRED"
  ],

  [
    "INSUFFICIENT",
    {
      ...request,
      giftId: "dragon",
      coin: 20000
    },
    "NOT_ENOUGH_COIN"
  ]

]) {

  test("REJECT_" + name, () => {

    const h = harness();

    assert.equal(
      h.apply(p).error,
      error
    );

    assert.equal(h.state().writes, 0);
  });
}

for (const phase of [
  "journal",
  "wallet",
  "social",
  "social_after"
]) {

  test(
    "RECOVER_" + phase.toUpperCase(),
    () => {

      const h = harness();

      h.setPhase(phase);

      assert.throws(
        () => h.apply(),
        /STOP/
      );

      h.setPhase("");

      h.recover();

      if (
        phase === "journal" ||
        phase === "wallet"
      ) {

        assert.equal(
          h.state().users.buyer.profile.coins,
          100
        );

        assert.equal(
          h.apply().ok,
          true
        );

      } else {

        assert.equal(
          h.apply().replayed,
          true
        );
      }

      checkCommitted(h);
    }
  );
}

console.log(
  "TOTAL=" + passed + "/" + total
);
