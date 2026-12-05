"use strict";

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const root = __dirname;

const src = fs.readFileSync(
  path.join(root, "server.js"), "utf8"
).replace(/\r\n/g, "\n");

const old = fs.readFileSync(
  path.join(root, "lsp-cross-game-recovery-lab.js"), "utf8"
).replace(/\r\n/g, "\n");


/* ==========================================
   ACTUAL SOURCE EXTRACTION
========================================== */

function fn(name) {
  const tag = "function " + name + "(";

  assert.equal(src.split(tag).length, 2, name);

  const i = src.indexOf(tag);

  for (
    let j = src.indexOf("\n}\n", i);
    j > i;
    j = src.indexOf("\n}\n", j + 3)
  ) {
    const code = src.slice(i, j + 2);

    try {
      new vm.Script(code);
      return code;
    } catch {}
  }

  throw Error("FUNCTION_ANCHOR_CHANGED: " + name);
}


function event(name, end) {
  const tag = 'socket.on("' + name + '",';

  assert.equal(src.split(tag).length, 2, name);

  const i = src.indexOf(tag);
  const j = src.indexOf(end, i);

  assert.ok(j > i, name);

  const s = src.slice(i, j);
  const k = s.lastIndexOf("\n})");

  assert.ok(k > 0, name);

  const code = s.slice(0, k + 3) + ";";

  new vm.Script(code);

  return code;
}


const funcs = [
  "wheel8AssertJournalMatches",
  "wheel8ApplyCommittedBet",
  "wheel8PublishBetState",
  "wheel8ResolvePendingBet",

  "dtpResolvePendingBet",

  "timeRaceOpenJournalMatches",
  "timeRaceStorageReady",
  "timeRaceResolvePendingBet",
  "timeRaceApplyCommittedBet",
  "timeRaceStopMarkerMatches",
  "timeRaceResolvePendingStop",
  "timeRaceApplyCommittedStop",

  "getTodayStartTsVN",
  "filterTimeRaceHistoryToday",

  "dtpCheckRoundJournals",

  "wheel8BuildSettlementTotals",
  "wheel8FreezeRoundHistory",
  "wheel8MakeHistoryReceipt",
  "wheel8CommitRoundWallets",

  "wheel8DoubleOfferId",
  "wheel8DoubleIntentRecord",
  "wheel8AssertDoubleIntent",
  "wheel8EnsureDoubleIntent",
  "wheel8DoubleCheckEntry",
  "wheel8PublishDouble",
  "wheel8ResolvePendingDouble",
  "settleWheel8Double",

  "timeRaceFinishCrash"
];


const slots = src.match(
  /const WHEEL8_SLOTS = \[[\s\S]*?\];/
)[0];


const timerStart = src.indexOf(
  "setInterval(() => {",
  src.indexOf("DTP SETTLEMENT PROTECTION")
);

const timerEnd = src.indexOf(
  "}, 35000);",
  timerStart
);

assert.ok(timerStart >= 0 && timerEnd > timerStart);

const dtpTimer =
  "const dtpSettleLab = " +
  src.slice(
    timerStart + "setInterval(".length,
    timerEnd + 1
  ) + ";";


/* ==========================================
   ISOLATED GAME RUNTIME
========================================== */

const extraDispatch = `

const ONE_DAY = 86400000;
const W8_DOUBLE_TIMEOUT = 60000;

const MAX_WHEEL8_HISTORY = 500;
const MAX_DTP_HISTORY = 8;
const MAX_TIME_RACE_HISTORY = 20;

Object.assign(wheel8Round, {
  id: 1,
  startAt: Date.now(),
  endAt: Date.now() + 35000,
  storageKey: null,
  userBets: {},
  slotPool: Array(8).fill(0)
});

let dtpRound = {
  id: 2,
  endAt: Date.now() + 35000,
  bets: [],
  secretResult: "dragon"
};

let dtpPendingBetCheck = null;
let timeRacePendingBet = null;
let timeRacePendingStop = null;

let timeRaceRound = {
  id: 3,
  betEndAt: Date.now() + 35000,
  bets: [],
  stopped: [],
  currentMultiplier: 1,
  crashPoint: 3,
  crashed: false
};

const betCooldown = new Map();
const handlers = {};
const messages = [];

const socket = {
  data: { uid: "u" },
  on: (n, f) => handlers[n] = f,
  emit: (...a) => messages.push(a)
};

const io = { emit() {} };

function emitToUser() {}
function emitWheel8Admin() {}
function getAdminWheel8Data() { return {}; }

function emitAdminDtpBets() {}
function getDtpPool() { return {}; }

function emitTimeRacePlayers() {}
function getTimeRaceBetList() { return []; }

let dtpHistory = [];
let timeRaceHistory = [];
let wheel8History = [];
let wheel8UserHistory = {};
let wheel8HistoryDayTs = null;

let dtpRoundDayTs = getTodayStartTsVN();
let dtpRoundCount = 2;

function saveDtpHistory() {}
function saveTimeRaceHistory() {}

function saveDtpRoundCount() {
  throw Error("LAB_STOP_NEXT_ROUND");
}

function loadWheel8UserHistory() {
  return JSON.parse(JSON.stringify(wheel8UserHistory));
}

function loadWheel8History() {
  return JSON.parse(JSON.stringify(wheel8History));
}

function saveWheel8UserHistory(x) {
  wheel8UserHistory = JSON.parse(JSON.stringify(x));
}

function saveWheel8History(x) {
  wheel8History = JSON.parse(JSON.stringify(x));
}

` + slots + "\n" +
funcs.map(fn).join("\n") + "\n" +
dtpTimer + "\n" + [

  event("wheel8-bet", "//=====DTP====="),

  event(
    "dtp-bet",
    'socket.emit("coin-update", { coins });'
  ),

  event(
    "time-race-bet",
    'socket.on("time-race-stop"'
  ),

  event(
    "time-race-stop",
    'socket.on("disconnect"'
  )

].join("\n");


/* ==========================================
   REUSE CROSS-GAME STORAGE HARNESS
========================================== */

let pre = old.slice(
  0,
  old.indexOf("const recover = {")
);

assert.ok(
  pre.includes("const extra =") &&
  pre.includes("let code = lab.slice(")
);

pre = pre
  .replace("const extra =", "let extra =")
  .replace(
    "let code = lab.slice(",
    "extra += extraDispatch;\nlet code = lab.slice("
  );

const h = new Function(
  "require",
  "__dirname",
  "extraDispatch",
  pre + "\nreturn h;"
)(require, root, extraDispatch);


const cases = [
  [
    "wheel8",
    "wheel8-bet",
    { slot: 1, bet: 1000 },
    "wheel8Round"
  ],
  [
    "dtp",
    "dtp-bet",
    { side: "dragon", bet: 1000 },
    "dtpRound"
  ],
  [
    "timeRace",
    "time-race-bet",
    { bet: 1000 },
    "timeRaceRound"
  ]
];


function dispatch(item) {
  h.run(
    "handlers[" + JSON.stringify(item[1]) + "](" +
    JSON.stringify(item[2]) + ")"
  );
}

function reset() {
  h.reset();
}

function buy() {
  const out = h.call("buy", { type: "dragon" });
  assert.equal(out.status, 200);
  return out.result.purchaseReceipt.requestId;
}

function receipt(id) {
  assert.ok(h.u().spiritPurchaseReceipts[id]);
}

function state(item) {
  return h.run(item[3] + ".bets.length");
}

let n = 0;

function test(name, f) {
  f();
  n++;
  console.log("[PASS]", name);
}


/* ==========================================
   FULL STORAGE DISPATCH TESTS
========================================== */

try {

  for (const item of cases) {

    const game = item[0];

    test("DISPATCH_COMMIT_" + game, () => {
      reset();

      const id = buy();

      dispatch(item);

      assert.equal(h.u().profile.coins, 89000);
      assert.equal(state(item), 1);
      assert.ok(h.u()[game + "PendingRound"]);

      receipt(id);
    });


    for (const fault of ["before", "after"]) {

      test(
        "DISPATCH_WRITE_FAILURE_" + game + "_" + fault,
        () => {
          reset();

          const id = buy();
          const snap = fs.readFileSync(h.file, "utf8");

          h.fail(fault);
          dispatch(item);
          h.fail("");

          if (fault === "before") {

            assert.equal(
              fs.readFileSync(h.file, "utf8"),
              snap
            );

            assert.equal(state(item), 0);

          } else {

            assert.equal(h.u().profile.coins, 89000);
            assert.equal(state(item), 1);
            assert.ok(h.u()[game + "PendingRound"]);

          }

          receipt(id);
        }
      );

    }


    test("DISPATCH_NO_IDENTITY_" + game, () => {
      reset();

      h.run("socket.data.uid=null");

      const snap = fs.readFileSync(h.file, "utf8");

      dispatch(item);

      assert.equal(
        fs.readFileSync(h.file, "utf8"),
        snap
      );
    });


    test("DISPATCH_INSUFFICIENT_BALANCE_" + game, () => {
      reset();

      h.run(
        "var low=loadUsers();" +
        "low.u.profile.coins=0;" +
        "saveUsers(low,true)"
      );

      const snap = fs.readFileSync(h.file, "utf8");

      dispatch(item);

      assert.equal(
        fs.readFileSync(h.file, "utf8"),
        snap
      );

      assert.equal(state(item), 0);
    });

  }


  /* MIXED DISPATCH */

  test("MIXED_ACTUAL_DISPATCH_SHARED_BALANCE", () => {
    reset();

    const id = buy();

    for (const item of cases) dispatch(item);

    assert.equal(h.u().profile.coins, 87000);

    for (const item of cases) {
      assert.ok(h.u()[item[0] + "PendingRound"]);
    }

    receipt(id);
  });


  /* TIME RACE STOP */

  test("TIME_RACE_STOP_ATOMIC_AND_REPLAY", () => {
    reset();

    const id = buy();

    dispatch(cases[2]);

    h.run('handlers["time-race-stop"]()');

    const snap = fs.readFileSync(h.file, "utf8");

    assert.equal(h.u().profile.coins, 90000);
    assert.equal(h.u().timeRacePendingRound, undefined);
    assert.equal(h.u().timeRaceHistory.length, 1);

    h.run('handlers["time-race-stop"]()');

    assert.equal(
      fs.readFileSync(h.file, "utf8"),
      snap
    );

    receipt(id);
  });


  for (const fault of ["before", "after"]) {

    test("TIME_RACE_STOP_WRITE_FAILURE_" + fault, () => {
      reset();

      const id = buy();

      dispatch(cases[2]);

      const snap = fs.readFileSync(h.file, "utf8");

      h.fail(fault);
      h.run('handlers["time-race-stop"]()');
      h.fail("");

      if (fault === "before") {
        assert.equal(
          fs.readFileSync(h.file, "utf8"),
          snap
        );

        h.run('handlers["time-race-stop"]()');
      }

      assert.equal(h.u().profile.coins, 90000);
      assert.equal(h.u().timeRaceHistory.length, 1);

      receipt(id);
    });

  }


  /* TIME RACE LOSS HISTORY */

  test("TIME_RACE_LOSS_HISTORY_NO_DUPLICATE", () => {
    reset();

    const id = buy();

    dispatch(cases[2]);

    h.run(
      "timeRaceRound.crashed=true;" +
      "timeRaceRound.crashAt=Date.now();" +
      "timeRaceFinishCrash(timeRaceRound)"
    );

    assert.equal(h.u().profile.coins, 89000);
    assert.equal(h.u().timeRacePendingRound, undefined);
    assert.equal(h.u().timeRaceHistory.length, 1);

    const snap = fs.readFileSync(h.file, "utf8");

    h.run("timeRaceFinishCrash(timeRaceRound)");

    assert.equal(
      fs.readFileSync(h.file, "utf8"),
      snap
    );

    receipt(id);
  });


  /* DTP SETTLEMENT */

  test("DTP_SETTLEMENT_NO_DUPLICATE", () => {
    reset();

    const id = buy();

    dispatch(cases[1]);

    h.run("dtpSettleLab()");

    assert.equal(h.u().profile.coins, 92000);
    assert.equal(h.u().dtpPendingRound, undefined);
    assert.equal(h.u().dtpHistory.length, 1);

    const snap = fs.readFileSync(h.file, "utf8");

    h.run("dtpSettleLab()");

    assert.equal(
      fs.readFileSync(h.file, "utf8"),
      snap
    );

    receipt(id);
  });


  /* WHEEL8 SETTLEMENT AND HISTORY */

  test("WHEEL8_SETTLEMENT_HISTORY_AND_KEEP_REPLAY", () => {
    reset();

    const id = buy();

    dispatch(cases[0]);

    h.run(`
      wheel8Round.finalStop = {
        winSlots: [1],
        multiplier: 5,
        specialEvent: false
      };

      wheel8Round.finalResult = {
        slot: 1,
        slots: [1],
        multiplier: 5,
        event: null,
        top: []
      };

      wheel8CommitRoundWallets(wheel8Round)
    `);

    assert.equal(h.u().profile.coins, 90000);
    assert.equal(h.u().wheel8PendingRound, undefined);
    assert.ok(h.u().wheel8PendingHistory);

    const closed = fs.readFileSync(h.file, "utf8");

    h.run("wheel8CommitRoundWallets(wheel8Round)");

    assert.equal(
      fs.readFileSync(h.file, "utf8"),
      closed
    );

    h.run("wheel8RecoverSettlementHistory(loadUsers())");

    assert.equal(h.u().wheel8PendingHistory, undefined);
    assert.equal(h.run("wheel8UserHistory.u.length"), 1);

    const offer = h.u().wheel8DoubleOffer.offerId;

    const keep =
      "settleWheel8Double('u','keep'," +
      JSON.stringify(offer) + ").ok";

    assert.equal(h.run(keep), true);

    const snap = fs.readFileSync(h.file, "utf8");

    assert.equal(h.run(keep), true);

    assert.equal(
      fs.readFileSync(h.file, "utf8"),
      snap
    );

    assert.equal(h.u().profile.coins, 94000);

    receipt(id);
  });


  /* SETTLEMENT FAILURE MATRIX */

  const wheelSettle = `
    wheel8Round.finalStop = {
      winSlots: [1],
      multiplier: 5,
      specialEvent: false
    };

    wheel8Round.finalResult = {
      slot: 1,
      slots: [1],
      multiplier: 5,
      event: null,
      top: []
    };

    wheel8CommitRoundWallets(wheel8Round)
  `;


  for (const [idx, settle, expected] of [

    [0, wheelSettle, 90000],

    [1, "dtpSettleLab()", 92000],

    [
      2,
      "timeRaceRound.crashed=true;" +
      "timeRaceRound.crashAt=Date.now();" +
      "timeRaceRound.crashRetryAt=0;" +
      "timeRaceFinishCrash(timeRaceRound)",
      89000
    ]

  ]) {

    for (const fault of ["before", "after"]) {

      test(
        "SETTLEMENT_WRITE_FAILURE_" +
        cases[idx][0] + "_" + fault,

        () => {
          reset();

          const id = buy();

          dispatch(cases[idx]);

          const snap = fs.readFileSync(h.file, "utf8");

          h.fail(fault);

          if (idx === 0) {
            assert.throws(() => h.run(settle));
          } else {
            h.run(settle);
          }

          h.fail("");

          if (fault === "before") {
            assert.equal(
              fs.readFileSync(h.file, "utf8"),
              snap
            );
          } else {
            assert.equal(h.u().profile.coins, expected);
          }

          h.run(settle);

          assert.equal(h.u().profile.coins, expected);

          assert.equal(
            h.u()[cases[idx][0] + "PendingRound"],
            undefined
          );

          const closed = fs.readFileSync(h.file, "utf8");

          h.run(settle);

          assert.equal(
            fs.readFileSync(h.file, "utf8"),
            closed
          );

          receipt(id);
        }
      );

    }

  }


  /* HISTORY CLOSURE AND KEEP FAILURE */

  for (const fault of ["before", "after"]) {

    test("WHEEL8_HISTORY_CLOSE_FAILURE_" + fault, () => {
      reset();

      const id = buy();

      dispatch(cases[0]);
      h.run(wheelSettle);

      h.fail(fault);

      assert.throws(() =>
        h.run("wheel8RecoverSettlementHistory(loadUsers())")
      );

      h.fail("");

      h.run("wheel8RecoverSettlementHistory(loadUsers())");

      assert.equal(h.u().wheel8PendingHistory, undefined);

      assert.equal(h.run("wheel8UserHistory.u.length"), 1);
      assert.equal(h.run("wheel8History.length"), 1);

      assert.equal(h.u().profile.coins, 90000);

      receipt(id);
    });


    test("WHEEL8_KEEP_WRITE_FAILURE_" + fault, () => {
      reset();

      const id = buy();

      dispatch(cases[0]);
      h.run(wheelSettle);

      h.run("wheel8RecoverSettlementHistory(loadUsers())");

      const offer = h.u().wheel8DoubleOffer.offerId;

      const keep =
        "settleWheel8Double('u','keep'," +
        JSON.stringify(offer) + ").ok";

      h.fail(fault);
      h.run(keep);
      h.fail("");

      assert.equal(h.run(keep), true);

      const snap = fs.readFileSync(h.file, "utf8");

      assert.equal(h.run(keep), true);

      assert.equal(
        fs.readFileSync(h.file, "utf8"),
        snap
      );

      assert.equal(h.u().profile.coins, 94000);

      receipt(id);
    });

  }


  console.log(
    "[LSP GAME DISPATCH LAB] " + n + "/32 PASS"
  );

} finally {

  fs.rmSync(h.dir, {
    recursive: true,
    force: true
  });

}