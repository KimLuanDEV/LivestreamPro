"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const root = __dirname;

const server = fs.readFileSync(
  path.join(root, "server.js"),
  "utf8"
).replace(/\r\n/g, "\n");

const lab = fs.readFileSync(
  path.join(root, "lsp-spirit-transaction-lab.js"),
  "utf8"
).replace(/\r\n/g, "\n");

const anchor = "/* TEST SUITE */";

assert.ok(lab.includes(anchor));


/* ==========================================
   ACTUAL SERVER SOURCE EXTRACTION
========================================== */

function extract(name) {

  const tag = "function " + name + "(";

  assert.equal(
    server.split(tag).length,
    2,
    name
  );

  const start = server.indexOf(tag);

  const end = server.indexOf(
    "\n}\n",
    start
  );

  assert.ok(end > start, name);

  return server.slice(start, end + 2);

}


const functions = [

  "wheel8ReadJournal",
  "wheel8RecoveryJournalHash",
  "wheel8RecoverInterruptedRounds",
  "wheel8ReadHistoryReceipts",
  "wheel8RecoverSettlementHistory",
  "wheel8ReadDoubleIntent",
  "wheel8RestorePendingDoubles",

  "dtpReadJournal",
  "dtpRecoverInterruptedRounds",

  "timeRaceJournalMatches",
  "timeRaceRecoverInterruptedRounds",

  "pgAtomicSave"

];


const extra = `

let wheel8RecoveryReady = false;
let wheel8RecoveryAttempt = null;
let wheel8PendingBetCheck = null;

const wheel8Round = { bets: [] };

const wheel8PendingDouble = new Map();

let dtpRecoveryReady = false;

let timeRaceRecoveryReady = false;
let timeRaceRecoveryRetryAt = 0;

` + functions.map(extract).join("\n");


/* ==========================================
   ISOLATED STORAGE HARNESS
========================================== */

let code = lab.slice(
  0,
  lab.indexOf(anchor)
);


function inject(old, next) {

  assert.equal(

    code.split(old).length,

    2,

    "LAB_ANCHOR_CHANGED"

  );

  code = code.replace(
    old,
    () => next
  );

}


inject(

  'storage + "\\n" + spirit,',

  'storage + "\\n" + spirit + "\\n" + extra,'

);


inject(

  "const res = {",

  "const res = { set() { return this; },"

);


const h = new Function(

  "require",

  "__dirname",

  "extra",

  code + `

return {

  reset,

  boot,

  call,

  read,

  u,

  file,

  dir,

  run: js => vm.runInContext(js, ctx),

  fail: value => { fault = value; },

  stats: () => version.getStats()

};

`

)(require, root, extra);


/* ==========================================
   CROSS-GAME IDENTITIES
========================================== */

const recover = {

  wheel8:
    "wheel8RecoverInterruptedRounds()",

  dtp:
    "dtpRecoverInterruptedRounds()",

  timeRace:
    "timeRaceRecoverInterruptedRounds()"

};


const amounts = {

  wheel8: 1000,

  dtp: 2000,

  timeRace: 3000

};


const scope = crypto.createHash("sha256")
  .update("u")
  .digest("hex");


/* ==========================================
   SYNTHETIC STORAGE FIXTURE
========================================== */

function seed(games = Object.keys(recover)) {

  h.reset();

  const db = h.read();

  const u = db.u;

  if (games.includes("wheel8")) {

    u.wheel8PendingRound = {

      roundKey: "w-r",

      roundId: 1,

      bets: [{

        id: "w-b",

        slot: 1,

        bet: 1000

      }]

    };

    u.wheel8LastBetCommit = {

      id: "w-b",

      roundKey: "w-r",

      roundId: 1,

      slot: 1,

      bet: 1000

    };

  }

  if (games.includes("dtp")) {

    u.dtpPendingRound = {

      key: "d-r",

      roundId: 2,

      bets: [{

        id: "d-b",

        side: "dragon",

        bet: 2000

      }]

    };

  }

  if (games.includes("timeRace")) {

    u.timeRacePendingRound = {

      roundKey: "t-r",

      roundId: 3,

      betId: "t-b",

      bet: 3000

    };

    u.timeRaceLastBetCommit = {

      id: "t-b",

      roundKey: "t-r",

      roundId: 3,

      bet: 3000

    };

  }

  fs.writeFileSync(

    h.file,

    JSON.stringify(db)

  );

  h.boot();

}


/* ==========================================
   SPIRIT PURCHASE & RECEIPT VERIFICATION
========================================== */

function buy() {

  const id = crypto.randomUUID();

  const body = {

    type: "dragon",

    requestId: id

  };

  const out = h.call("buy", body);

  assert.equal(out.status, 200);

  const r = out.result.purchaseReceipt;

  assert.equal(r.requestId, id);

  return {

    body,

    receipt: r

  };

}


function verifyReceipt(b) {

  const old = fs.readFileSync(
    h.file,
    "utf8"
  );

  const replay = h.call(

    "buy",

    b.body

  );

  assert.equal(

    replay.result.replayed,

    true

  );

  const found = h.call("receipts", {

    purchaseScope: scope,

    requests: [{

      kind: "purchase",

      requestId: b.body.requestId,

      type: "dragon"

    }]

  });

  assert.equal(

    found.result.results[0].status,

    "committed"

  );

  assert.equal(

    fs.readFileSync(h.file, "utf8"),

    old

  );

}


function refund(game) {

  assert.equal(

    h.run(recover[game]),

    true

  );

  assert.equal(

    h.u()[game + "PendingRound"],

    undefined

  );

  assert.equal(

    h.u()[game + "LastRecovery"].amount,

    amounts[game]

  );

}


let passed = 0;


function test(name, fn) {

  fn();

  passed++;

  console.log("[PASS]", name);

}


/* ==========================================
   CROSS-GAME REGRESSION SUITE
========================================== */

try {

  /* ========================================
     1–6. MIXED RECOVERY ORDER
  ======================================== */

  for (const order of [

    ["wheel8", "dtp", "timeRace"],

    ["wheel8", "timeRace", "dtp"],

    ["dtp", "wheel8", "timeRace"],

    ["dtp", "timeRace", "wheel8"],

    ["timeRace", "wheel8", "dtp"],

    ["timeRace", "dtp", "wheel8"]

  ]) {

    test(

      "MIXED_RECOVERY_" + order.join("_"),

      () => {

        seed();

        const b = buy();

        let expected = 90000;

        const careId = crypto.randomUUID();

        const care = h.call("care", {

          id: b.receipt.petId,

          action: "feed",

          requestId: careId

        });

        assert.equal(care.status, 200);

        const actionReceipt =
          h.u().spiritActionReceipts[careId];

        assert.ok(actionReceipt);

        const other = h.read().v;

        for (const game of order) {

          refund(game);

          expected += amounts[game];

          assert.equal(

            h.u().profile.coins,

            expected

          );

          verifyReceipt(b);

          assert.deepEqual(

            h.u().spiritActionReceipts[careId],

            actionReceipt

          );

        }

        const released = h.call("release", {

          id: b.receipt.petId

        });

        assert.equal(released.status, 200);

        assert.equal(

          h.u().spiritBeasts.length,

          0

        );

        assert.equal(

          Object.keys(h.u().spiritActionReceipts).length,

          2

        );

        h.boot();

        const snap = fs.readFileSync(
          h.file,
          "utf8"
        );

        for (const game of order) {

          assert.equal(

            h.run(recover[game]),

            true

          );

        }

        verifyReceipt(b);

        assert.equal(

          fs.readFileSync(h.file, "utf8"),

          snap

        );

        assert.deepEqual(

          h.read().v,

          other

        );

        assert.equal(

          h.u().profile.coins,

          96000

        );

      }

    );

  }


  /* ========================================
     7–12. RECOVERY WRITE FAILURE
  ======================================== */

  for (const game of Object.keys(recover)) {

    for (const boundary of [
      "before",
      "after"
    ]) {

      test(

        "RECOVERY_WRITE_FAILURE_" +
          game + "_" + boundary,

        () => {

          seed([game]);

          const b = buy();

          const snap = fs.readFileSync(
            h.file,
            "utf8"
          );

          h.fail(boundary);

          assert.equal(

            h.run(recover[game]),

            false

          );

          if (boundary === "before") {

            assert.equal(

              fs.readFileSync(h.file, "utf8"),

              snap

            );

          } else {

            assert.equal(

              h.u().profile.coins,

              90000 + amounts[game]

            );

            assert.equal(

              h.u()[game + "PendingRound"],

              undefined

            );

          }

          h.fail("");

          h.boot();

          refund(game);

          assert.equal(

            h.u().profile.coins,

            90000 + amounts[game]

          );

          verifyReceipt(b);

        }

      );

    }

  }


  /* ========================================
     13. STALE WALLET AFTER SPIRIT COMMIT
  ======================================== */

  test(

    "STALE_WALLET_SNAPSHOT_AFTER_SPIRIT_BLOCKED",

    () => {

      seed();

      h.run("var stale = loadUsers()");

      const b = buy();

      const snap = fs.readFileSync(
        h.file,
        "utf8"
      );

      assert.throws(

        () => h.run(
          "pgAtomicSave(USERS_FILE,stale)"
        ),

        e => e.code ===
          "LSP_WRITE_VERSION_CONFLICT"

      );

      assert.equal(

        fs.readFileSync(h.file, "utf8"),

        snap

      );

      verifyReceipt(b);

    }

  );


  /* ========================================
     14. CROSS-GAME JOURNAL BARRIER
  ======================================== */

  test(

    "STALE_LEGACY_SNAPSHOT_AFTER_OTHER_GAME_BLOCKED",

    () => {

      seed();

      const b = buy();

      h.run("var stale = loadUsers()");

      refund("dtp");

      const snap = fs.readFileSync(
        h.file,
        "utf8"
      );

      assert.throws(

        () => h.run("saveUsers(stale)"),

        e => e.code ===
          "LSP_WRITE_VERSION_CONFLICT"

      );

      assert.equal(

        fs.readFileSync(h.file, "utf8"),

        snap

      );

      verifyReceipt(b);

    }

  );


  /* ========================================
     15. FRESH WALLET WRITE
  ======================================== */

  test(

    "FRESH_WALLET_CREDIT_PRESERVES_JOURNALS_AND_RECEIPT",

    () => {

      seed();

      const b = buy();

      const before = h.u();

      h.run(

        "var fresh=loadUsers();" +

        "fresh.u.profile.coins+=500;" +

        "pgAtomicSave(USERS_FILE,fresh)"

      );

      assert.equal(

        h.u().profile.coins,

        90500

      );

      for (const g of Object.keys(recover)) {

        assert.deepEqual(

          h.u()[g + "PendingRound"],

          before[g + "PendingRound"]

        );

      }

      verifyReceipt(b);

      for (const g of Object.keys(recover)) {

        refund(g);

      }

      assert.equal(

        h.u().profile.coins,

        96500

      );

      verifyReceipt(b);

    }

  );


  /* ========================================
     16. RAM CACHE INVALIDATION
  ======================================== */

  test(

    "RAM_CACHE_REFRESH_AFTER_CROSS_GAME_COMMIT",

    () => {

      seed(["wheel8"]);

      const old = h.run(

        "loadUsersReadOnly().u.profile.coins"

      );

      const b = buy();

      assert.equal(old, 100000);

      assert.equal(

        h.run("loadUsersReadOnly().u.profile.coins"),

        90000

      );

      refund("wheel8");

      assert.equal(

        h.run("loadUsersReadOnly().u.profile.coins"),

        91000

      );

      verifyReceipt(b);

    }

  );


  /* ========================================
     17–19. CORRUPT JOURNAL ISOLATION
  ======================================== */

  for (const game of Object.keys(recover)) {

    test(

      "CORRUPT_JOURNAL_FAIL_CLOSED_" + game,

      () => {

        seed([game]);

        const b = buy();

        const db = h.read();

        db.u[game + "PendingRound"] = {

          invalid: true

        };

        fs.writeFileSync(

          h.file,

          JSON.stringify(db)

        );

        h.boot();

        const snap = fs.readFileSync(
          h.file,
          "utf8"
        );

        assert.equal(

          h.run(recover[game]),

          false

        );

        assert.equal(

          fs.readFileSync(h.file, "utf8"),

          snap

        );

        verifyReceipt(b);

      }

    );

  }


  /* ========================================
     20. PILOT DISABLED FAIL CLOSED
  ======================================== */

  test(

    "ALL_GAMES_PILOT_DISABLED_NO_WRITE",

    () => {

      seed();

      h.boot(false);

      const snap = fs.readFileSync(
        h.file,
        "utf8"
      );

      for (const game of Object.keys(recover)) {

        assert.equal(

          h.run(recover[game]),

          false

        );

      }

      assert.equal(

        h.call("buy", {

          type: "dragon"

        }).status,

        503

      );

      assert.equal(

        fs.readFileSync(h.file, "utf8"),

        snap

      );

    }

  );


  console.log(

    "[LSP CROSS-GAME RECOVERY LAB] " +

    passed +

    "/20 PASS"

  );


} finally {

  fs.rmSync(h.dir, {

    recursive: true,

    force: true

  });

}