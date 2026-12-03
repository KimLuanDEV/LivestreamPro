
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1B.2

   RESTRICTED WRITER TRANSPORT REGRESSION

   ACTUAL REPOSITORY CORE
   ACTUAL RESTRICTED WRITER
   IN-MEMORY TEST TRANSPORT ONLY

   NO DATABASE CONNECTION
   NO AUTHENTICATED SESSION
   NO REAL BUSINESS COMMIT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const net = require("node:net");

const VERSION = "V22.0D.3B.7D.1B.2";

const WRITER_SHA =
  "e2d4cfa33b47d3f4de5edfd847ee22c91e7c18b7e5af265ac1a333fbbc18c40b";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const A = "runtime-v6-" + "a".repeat(32);
const B = "runtime-v6-" + "b".repeat(32);
const C = "runtime-v6-" + "c".repeat(32);

const ROOM_B = "lab-regression-b";
const ROOM_C = "lab-regression-c";

const ROUND_1 =
  "a707d201-0000-4000-8000-000000000001";

const ROUND_2 =
  "a707d202-0000-4000-8000-000000000002";

const ROUND_3 =
  "a707d203-0000-4000-8000-000000000003";

const checks = [];

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const clone = x => structuredClone(x);

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

function requestId(n) {

  return (
    "a707d210-0000-4000-8000-" +
    String(n).padStart(12, "0")
  );

}

/* ==========================================
   OFFLINE ENVIRONMENT GUARD
========================================== */

function guard() {

  assert.equal(process.argv[2], "--check");

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker"
  );

  assert.equal(
    process.env.LSP_WALLET_AUTHORITY,
    "JSON"
  );

  assert.equal(
    process.env.LSP_RUNTIME_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  for (const key of [

    "RESTORE_URL",
    "LAB_SQL_URL",
    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD",
    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_ENV:" + key
    );

  }

}

/* ==========================================
   NO NETWORK / NO APPLICATION LISTENER
========================================== */

let networkAttempts = 0;

function blockNetwork() {

  net.Socket.prototype.connect =
    function () {

      networkAttempts++;

      deny("REGRESSION_NETWORK_DENIED");

    };

  net.Server.prototype.listen =
    function () {

      networkAttempts++;

      deny("REGRESSION_LISTEN_DENIED");

    };

}

/* ==========================================
   VERIFIED WRITER SOURCE
========================================== */

function loadSources() {

  const raw = fs.readFileSync(

    "lsp-render-gift-pk-writer-lab.js"

  );

  assert.ok(raw.length > 0);

  assert.equal(

    hash(raw),

    WRITER_SHA,

    "WRITER_SOURCE_CHANGED"

  );

  const writer = require(

    "./lsp-render-gift-pk-writer-lab"

  );

  const src = writer.loadSources();

  blockNetwork();

  assert.equal(src.queries.read.size, 11);
  assert.equal(src.queries.write.size, 5);

  return { writer, src };

}

/* ==========================================
   SYNTHETIC IN-MEMORY TRANSPORT

   This is not PostgreSQL.
   No SQL is sent outside this process.
========================================== */

function createTransport(src) {

  const makeWallet = (uid, coins) => ({

    uid,

    coins: String(coins),

    coin_received: "0",

    coin_sent: "0",

    coin_deposit: "0",

    revision: "0"

  });

  let state = {

    wallets: [

      makeWallet(A, 1000),

      makeWallet(B, 0),

      makeWallet(C, 0)

    ],

    ops: [],

    ledger: []

  };

  let now = 1800000000000;

  let unknownCommit = false;

  let memoryCommits = 0;

  let memoryRollbacks = 0;

  let connectionCount = 0;

  let activeConnections = 0;

  const executedRead = new Set();
  const executedWrite = new Set();

  const rows = list => ({

    rows: clone(list),

    rowCount: list.length

  });

  function result(command) {

    return {

      command,

      rows: [],

      rowCount: 0

    };

  }

  const pool = {

    async connect() {

      connectionCount++;

      activeConnections++;

      let tx = null;

      let released = false;

      return {

        async query(text, params = []) {

          assert.equal(released, false);

          const q = norm(text);

          /*
           * Fixture response for identity checks.
           * Does not establish a real DB identity.
           */

          if (
            q.startsWith(
              "SELECT current_database()"
            )
          ) {

            const identity = {

              db: DB,

              username: USER,

              fsync: "on",

              tls: true

            };

            if (q.includes("AS session_role")) {

              identity.session_role = USER;

            }

            if (q.includes("AS owner")) {

              identity.owner = USER;

            }

            if (src.queries.read.has(q)) {

              executedRead.add(q);

            }

            return rows([identity]);

          }

          if (

            q ===
            "BEGIN ISOLATION LEVEL READ COMMITTED"

          ) {

            assert.equal(tx, null);

            tx = clone(state);

            return result("BEGIN");

          }

          if (q === "ROLLBACK") {

            tx = null;

            memoryRollbacks++;

            return result("ROLLBACK");

          }

          assert.ok(tx, "NO_ACTIVE_MEMORY_TX");

          if (

            q ===
            "SET LOCAL synchronous_commit = on"

          ) {

            return result("SET");

          }

          if (q === "COMMIT") {

            state = tx;

            tx = null;

            memoryCommits++;

            if (unknownCommit) {

              unknownCommit = false;

              deny("SIMULATED_COMMIT_ACK_LOST");

            }

            return result("COMMIT");

          }

          assert.ok(

            src.queries.read.has(q) ||

            src.queries.write.has(q),

            "UNKNOWN_SQL_TEMPLATE:" + q

          );

          if (src.queries.read.has(q)) {

            executedRead.add(q);

          } else {

            executedWrite.add(q);

          }

          /* Advisory locks are fixture-only. */

          if (

            q.startsWith(
              "SELECT pg_advisory_xact_lock("
            )

          ) {

            return rows([]);

          }

          /* Database clock */

          if (q.startsWith("SELECT FLOOR(")) {

            return rows([{

              now: String(now)

            }]);

          }

          /* Idempotency receipt */

          if (

            q.startsWith(
              "SELECT payload_sha256, receipt"
            )

          ) {

            return rows(

              tx.ops.filter(op =>

                op.actor_scope === params[0] &&

                op.request_id === params[1]

              ).map(op => ({

                payload_sha256:
                  op.payload_sha256,

                receipt: op.receipt

              }))

            );

          }

          /* Historical gift archive */

          if (

            q.startsWith(
              "SELECT receipt FROM lsp_runtime.operations"
            )

          ) {

            assert.ok(

              params[0].startsWith(
                "archive:live-gift:"
              )

            );

            return rows([]);

          }

          /* Lock requested wallets */

          if (q.includes("FOR UPDATE")) {

            return rows(

              tx.wallets.filter(w =>

                params[0].includes(w.uid)

              )

            );

          }

          function unsettled() {

            return tx.ops.filter(op =>

              op.operation_type ===
                "pk.round.open" &&

              !tx.ops.some(other =>

                other.actor_scope ===
                  op.actor_scope &&

                other.request_id === "settle"

              )

            );

          }

          /* PK participant conflicts */

          if (

            q.startsWith("SELECT o.operation_id")

          ) {

            const found = unsettled().find(op =>

              op.receipt.hosts.some(
                uid => params[0].includes(uid)
              ) ||

              op.receipt.rooms.some(
                room => params[1].includes(room)
              )

            );

            return rows(

              found

                ? [{
                    operation_id:
                      found.operation_id
                  }]

                : []

            );

          }

          /* Resolve active PK for Gift */

          if (

            q.startsWith(
              "SELECT o.receipt->>'roundId' AS id"
            )

          ) {

            return rows(

              unsettled().filter(op =>

                op.receipt.rooms.includes(
                  params[0]
                ) &&

                op.receipt.endAt > now

              ).map(op => ({

                id: op.receipt.roundId

              }))

            );

          }

          /* Persistent PK state */

          if (

            q.startsWith(
              "SELECT request_id, receipt"
            )

          ) {

            return rows(

              tx.ops.filter(op =>

                op.actor_scope === params[0] &&

                ["open", "settle"]
                  .includes(op.request_id)

              ).map(op => ({

                request_id: op.request_id,

                receipt: op.receipt

              }))

            );

          }

          /* PK scores derived from Gift receipts */

          if (

            q.startsWith(
              "SELECT receipt->>'roomId' AS room_id"
            )

          ) {

            const totals = new Map();

            for (const op of tx.ops) {

              const r = op.receipt;

              if (

                op.operation_type !==
                  "gift.live.send" ||

                r.source !== "sfu" ||

                r.pkRoundId !== params[0]

              ) continue;

              totals.set(

                r.roomId,

                (totals.get(r.roomId) || 0n) +

                  BigInt(r.amount)

              );

            }

            return rows(

              [...totals].map(

                ([room_id, total]) => ({

                  room_id,

                  total: total.toString()

                })

              )

            );

          }

          /* Immutable operation */

          if (

            q.startsWith(
              "INSERT INTO lsp_runtime.operations"
            )

          ) {

            assert.equal(params.length, 6);

            assert.ok(

              !tx.ops.some(op =>

                op.actor_scope === params[1] &&

                op.request_id === params[2]

              )

            );

            tx.ops.push({

              operation_id: params[0],

              actor_scope: params[1],

              request_id: params[2],

              operation_type: params[3],

              payload_sha256: params[4],

              receipt: JSON.parse(params[5])

            });

            return {

              ...result("INSERT"),

              rowCount: 1

            };

          }

          /* Apply exact wallet revision */

          if (

            q.startsWith(
              "UPDATE lsp_runtime.wallets"
            )

          ) {

            const match = q.match(

              /SET (coins|coin_sent|coin_received) = \$2/

            );

            assert.ok(match);

            const asset = match[1];

            const wallet = tx.wallets.find(

              w => w.uid === params[0]

            );

            assert.ok(wallet);

            assert.equal(
              wallet.revision,
              params[3]
            );

            assert.equal(
              wallet[asset],
              params[4]
            );

            wallet[asset] = params[1];

            wallet.revision = params[2];

            return {

              ...result("UPDATE"),

              rowCount: 1

            };

          }

          /* Append exact ledger mutation */

          if (

            q.startsWith(
              "INSERT INTO lsp_runtime.ledger"
            )

          ) {

            assert.equal(params.length, 7);

            const [

              uid,

              revision,

              operationId,

              asset,

              delta,

              before,

              after

            ] = params;

            assert.equal(

              BigInt(before) + BigInt(delta),

              BigInt(after)

            );

            assert.ok(

              !tx.ledger.some(row =>

                row.uid === uid &&

                row.revision === revision

              )

            );

            tx.ledger.push({

              uid,

              revision,

              operationId,

              asset,

              delta,

              before,

              after

            });

            return {

              ...result("INSERT"),

              rowCount: 1

            };

          }

          deny(
            "UNIMPLEMENTED_FIXTURE_QUERY:" + q
          );

        },

        release() {

          assert.equal(released, false);

          released = true;

          activeConnections--;

          tx = null;

        }

      };

    }

  };

  return Object.freeze({

    pool,

    snapshot: () => clone(state),

    setNow(value) {

      now = value;

    },

    failNextCommitAck() {

      unknownCommit = true;

    },

    stats() {

      return {

        memoryCommits,

        memoryRollbacks,

        connectionCount,

        activeConnections,

        executedReadTemplates:
          executedRead.size,

        executedWriteTemplates:
          executedWrite.size

      };

    }

  });

}

/* ==========================================
   TEST INPUT CONTRACT

   Authorization callbacks here are only
   unit-test conditions, not sessions.
========================================== */

function gift(n, quantity = 1, extra = {}) {

  return {

    fromUid: A,

    toUid: B,

    requestId: requestId(n),

    source: "sfu",

    roomId: ROOM_B,

    liveSession: "1001",

    giftId: "rose",

    quantity,

    unitCost: "10",

    pkRoundId: null,

    autoPk: true,

    assertAuthorized: () => true,

    ...extra

  };

}

function openInput(roundId) {

  return {

    roundId,

    hosts: [B, C],

    rooms: [ROOM_B, ROOM_C],

    sessions: ["1001", "1002"],

    durationMs: 180000,

    assertAuthorized: () => true

  };

}

/* ==========================================
   OFFLINE REGRESSION
========================================== */

async function main() {

  guard();

  blockNetwork();

  pass("OFFLINE_ENVIRONMENT_GUARD");

  const { writer, src } = loadSources();

  pass("PINNED_WRITER_AND_RUNTIME");

  const transport = createTransport(src);

  /*
   * Enable only inside this offline process.
   * Physical network remains blocked.
   */

  process.env.LSP_GIFT_PK_LAB_WRITER_ENABLED =
    "true";

  let lockPresent = true;

  let lockChecks = 0;

  const provider = writer.createWriter({

    src,

    pool: transport.pool,

    enabled: true,

    permittedUids: [A, B, C],

    permittedRooms: [ROOM_B, ROOM_C],

    permittedRoundIds: [

      ROUND_1,

      ROUND_2,

      ROUND_3

    ],

    async verifyLock() {

      lockChecks++;

      assert.equal(
        lockPresent,
        true,
        "FIXTURE_PARENT_LOCK_MISSING"
      );

    }

  });

  try {

    /* 1. Single Gift */

    const single =
      await provider.sendLiveGift(gift(1));

    assert.equal(single.reused, false);

    assert.equal(single.receipt.amount, "10");

    assert.equal(single.receipt.pkRoundId, null);

    assert.equal(single.receipt.entries.length, 3);

    assert.equal(
      transport.snapshot().ledger.length,
      3
    );

    pass("SINGLE_GIFT_TRANSPORT");

    /* 2. Combo Gift */

    const combo =
      await provider.sendLiveGift(gift(2, 5));

    assert.equal(combo.receipt.amount, "50");

    assert.equal(combo.receipt.quantity, 5);

    assert.equal(
      transport.snapshot().ledger.length,
      6
    );

    pass("COMBO_GIFT_TRANSPORT");

    /* 3. Replay */

    let before = transport.snapshot();

    const replay =
      await provider.sendLiveGift(gift(2, 5));

    assert.equal(replay.reused, true);

    assert.deepEqual(
      replay.receipt,
      combo.receipt
    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("GIFT_REPLAY_NO_DUPLICATE_MUTATION");

    /* 4. Payload conflict */

    await assert.rejects(

      () => provider.sendLiveGift(
        gift(2, 10)
      ),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("GIFT_PAYLOAD_CONFLICT_ROLLBACK");

    /* 5. Authorization revoked after writes */

    let authCalls = 0;

    await assert.rejects(

      () => provider.sendLiveGift(

        gift(3, 1, {

          assertAuthorized: () =>
            ++authCalls === 1

        })

      ),

      { code: "GIFT_AUTHORIZATION_DENIED" }

    );

    assert.equal(authCalls, 2);

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("LATE_GIFT_AUTHORIZATION_ROLLBACK");

    /* 6. PK Open */

    const opened =
      await provider.openPkRound(
        openInput(ROUND_1)
      );

    assert.equal(opened.reused, false);

    assert.equal(
      opened.receipt.status,
      "playing"
    );

    assert.equal(

      opened.receipt.endAt -
      opened.receipt.startAt,

      180000

    );

    assert.deepEqual(
      opened.receipt.entries,
      []
    );

    pass("PERSISTENT_PK_OPEN_TRANSPORT");

    /* 7. PK Open replay */

    before = transport.snapshot();

    const openReplay =
      await provider.openPkRound(
        openInput(ROUND_1)
      );

    assert.equal(openReplay.reused, true);

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("PK_OPEN_REPLAY_UNCHANGED");

    /* 8. Participant conflict */

    await assert.rejects(

      () => provider.openPkRound(
        openInput(ROUND_2)
      ),

      { code: "PK_PARTICIPANT_BUSY" }

    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("PK_BUSY_PARTICIPANT_DENIED");

    /* 9. Auto PK Gift */

    const pkGiftB =
      await provider.sendLiveGift(gift(4));

    const pkGiftC =
      await provider.sendLiveGift(

        gift(5, 5, {

          toUid: C,

          roomId: ROOM_C,

          liveSession: "1002"

        })

      );

    assert.equal(

      pkGiftB.receipt.pkRoundId,

      ROUND_1

    );

    assert.equal(

      pkGiftC.receipt.pkRoundId,

      ROUND_1

    );

    assert.equal(pkGiftB.receipt.amount, "10");

    assert.equal(pkGiftC.receipt.amount, "50");

    pass("AUTO_PK_GIFT_TRANSPORT");

    /* 10. Early timeout forbidden */

    before = transport.snapshot();

    await assert.rejects(

      () => provider.settlePkRound(ROUND_1),

      { code: "PK_ROUND_STILL_PLAYING" }

    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("EARLY_PK_SETTLEMENT_DENIED");

    /* 11. Actual core timeout calculation */

    transport.setNow(opened.receipt.endAt);

    const finished =
      await provider.settlePkRound(ROUND_1);

    assert.equal(
      finished.receipt.status,
      "finished"
    );

    assert.equal(
      finished.receipt.reason,
      "timeout"
    );

    assert.deepEqual(
      finished.receipt.scores,
      ["10", "50"]
    );

    assert.equal(
      finished.receipt.winnerRoom,
      ROOM_C
    );

    pass("PK_TIMEOUT_SCORE_AND_WINNER");

    /* 12. Settlement replay */

    before = transport.snapshot();

    const settledReplay =
      await provider.settlePkRound(ROUND_1);

    assert.equal(settledReplay.reused, true);

    assert.deepEqual(
      settledReplay.receipt,
      finished.receipt
    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("PK_SETTLEMENT_REPLAY_UNCHANGED");

    /* 13. Cancellation before endAt */

    const second =
      await provider.openPkRound(
        openInput(ROUND_2)
      );

    assert.equal(
      second.receipt.status,
      "playing"
    );

    const cancelled =
      await provider.cancelPkRound(

        ROUND_2,

        "host_disconnected"

      );

    assert.equal(
      cancelled.receipt.status,
      "cancelled"
    );

    assert.equal(
      cancelled.receipt.reason,
      "host_disconnected"
    );

    assert.equal(
      cancelled.receipt.winnerRoom,
      null
    );

    assert.deepEqual(
      cancelled.receipt.entries,
      []
    );

    pass("PK_EARLY_CANCELLATION");

    /* 14. Cancellation after endAt */

    const third =
      await provider.openPkRound(
        openInput(ROUND_3)
      );

    transport.setNow(third.receipt.endAt);

    const expired =
      await provider.cancelPkRound(

        ROUND_3,

        "host_disconnected"

      );

    assert.equal(
      expired.receipt.status,
      "finished"
    );

    assert.equal(
      expired.receipt.reason,
      "timeout"
    );

    assert.equal(
      expired.receipt.winnerRoom,
      null
    );

    pass("EXPIRED_PK_CANCEL_RESOLVES_TIMEOUT");

    /* 15. Lost parent lock */

    before = transport.snapshot();

    const oldConnections =
      transport.stats().connectionCount;

    lockPresent = false;

    await assert.rejects(

      () => provider.sendLiveGift(gift(6)),

      /FIXTURE_PARENT_LOCK_MISSING/

    );

    assert.equal(

      transport.stats().connectionCount,

      oldConnections

    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    lockPresent = true;

    pass("PARENT_LOCK_LOST_BLOCKS_CONNECTION");

    /* 16. Independent memory reconciliation */

    const snapshot = transport.snapshot();

    assert.equal(snapshot.ops.length, 10);

    assert.equal(snapshot.ledger.length, 12);

    const a = snapshot.wallets.find(
      w => w.uid === A
    );

    const b = snapshot.wallets.find(
      w => w.uid === B
    );

    const c = snapshot.wallets.find(
      w => w.uid === C
    );

    assert.deepEqual(

      [a.coins, a.coin_sent, a.revision],

      ["880", "120", "8"]

    );

    assert.deepEqual(

      [b.coins, b.coin_received, b.revision],

      ["0", "70", "3"]

    );

    assert.deepEqual(

      [c.coins, c.coin_received, c.revision],

      ["0", "50", "1"]

    );

    assert.equal(

      provider.status().businessCommits,

      10

    );

    pass("INDEPENDENT_MEMORY_LEDGER_RECONCILIATION");

    /* 17. COMMIT outcome unknown */

    transport.failNextCommitAck();

    await assert.rejects(

      () => provider.sendLiveGift(gift(7)),

      { code: "COMMIT_OUTCOME_UNKNOWN" }

    );

    assert.equal(
      provider.status().poisoned,
      true
    );

    /*
     * Simulated COMMIT happened, but ACK
     * was lost. Do not count it as confirmed.
     */

    assert.equal(

      transport.snapshot().ops.length,

      snapshot.ops.length + 1

    );

    assert.equal(

      provider.status().businessCommits,

      10

    );

    pass("UNKNOWN_COMMIT_POISONS_WRITER");

    /* 18. No automatic retry after unknown */

    const connections =
      transport.stats().connectionCount;

    before = transport.snapshot();

    await assert.rejects(

      () => provider.sendLiveGift(gift(7)),

      { code: "GIFT_PK_RECONCILIATION_REQUIRED" }

    );

    assert.equal(

      transport.stats().connectionCount,

      connections

    );

    assert.deepEqual(
      transport.snapshot(),
      before
    );

    pass("UNKNOWN_COMMIT_RETRY_BLOCKED");

    assert.equal(
      provider.status().activeTransactions,
      0
    );

    assert.equal(
      transport.stats().activeConnections,
      0
    );

    provider.close();

    assert.equal(networkAttempts, 0);

    assert.ok(lockChecks > 0);

    assert.equal(

      transport.stats().executedWriteTemplates,

      5

    );

    pass("TRANSPORT_CLOSED_AND_NETWORK_UNUSED");

    assert.equal(checks.length, 21);

    console.log(

      "\n[GIFT PK WRITER REGRESSION REPORT]",

      JSON.stringify({

        version: VERSION,

        checksPassed: checks.length,

        actualTransactionCore: true,

        actualRestrictedWriter: true,

        inMemoryTransport: true,

        databaseConnected: false,

        applicationStarted: false,

        authenticatedSessionsCreated: 0,

        networkAttempts,

        writerReadTemplates: 11,

        writerWriteTemplates: 5,

        ...transport.stats(),

        confirmedFixtureBusinessCommits: 10,

        simulatedUnknownCommit: 1,

        unknownCommitRetryBlocked: true,

        realBusinessCommitCount: 0,

        financialMutationCount: 0,

        authMutationCount: 0,

        productionCutover: false,

        status:
          "PASS_GIFT_PK_WRITER_TRANSPORT_REGRESSION"

      }, null, 2)

    );

  } finally {

    delete process.env
      .LSP_GIFT_PK_LAB_WRITER_ENABLED;

  }

}

main().catch(error => {

  console.error(

    "[GIFT PK WRITER REGRESSION FAILED]",

    error.code || error.name,

    error.message

  );

  process.exitCode = 1;

});
