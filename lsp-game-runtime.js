"use strict";

/* ==========================================
   LIVESTREAM PRO GAME RUNTIME ENGINE

   V3.0I.4C.3G.4D.10B.18

   PERSISTENT ROUND
   ATOMIC RESERVE
   ORPHAN ROUND RECOVERY

   RECOVERY LAB ONLY
========================================== */

const crypto = require("node:crypto");

const VERSION = "V3.0I.4C.3G.4D.10B.19";

const GAMES = new Set([
  "wheel8",
  "dtp",
  "time-race"
]);

// Temporary bound for atomic lab cancellation.
const MAX_LAB_HOLDS = 100;

function ensure(ok, code) {
  if (!ok) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}

function validateUuid(id) {
  ensure(
    typeof id === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(id),
    "INVALID_GAME_REQUEST_ID"
  );
}

function roundScope(id) {
  return "game:round:" + id;
}


/* ==========================================
   SHARED TRANSACTION DEPENDENCIES
========================================== */

function createGameRuntime(deps) {

  const {
    run,
    sha,
    validateUid,
    parseAmount,
    lockRequest,
    lockWallets,
    planMutation,
    insertOperation,
applyMutation,
recoveryOnly = false,
productionDtp = false,
runRead = null
} = deps;

/* ==========================================
   PRODUCTION DTP POLICY V21F.10D.1
========================================== */

ensure(
  !(recoveryOnly && productionDtp),
  "GAME_RUNTIME_MODE_CONFLICT"
);

const allowedSelections = productionDtp

  ? ["dragon", "tiger", "phoenix"]

  : ["lab-a", "lab-b"];

const settlementRule = productionDtp

  ? "dtp-fixed-v1"

  : "synthetic-fixed-v1";

const resultDomain = productionDtp

  ? "game.dtp.result.v1"

  : "game.lab.result.v1";

const payoutMultiplier = productionDtp
  ? 3n
  : 2n;


  /* ========================================
     DATABASE CLOCK
  ======================================== */

  async function databaseNow(client) {

    const result = await client.query(`
      SELECT FLOOR(
        EXTRACT(EPOCH FROM clock_timestamp()) * 1000
      )::bigint::text AS now
    `);

    return Number(result.rows[0].now);

  }


  /* ========================================
     ADVISORY LOCKS
  ======================================== */

  async function lockKey(client, key) {

    await client.query(`
      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )
    `, [JSON.stringify(key)]);

  }

  function lockRound(client, roundId) {

    return lockKey(client, [
      roundScope(roundId),
      "open"
    ]);

  }


  /* ========================================
     READ PERSISTENT ROUND
  ======================================== */
async function readRound(client, roundId) {

  const result = await client.query(`
    SELECT
      request_id,
      operation_type,
      receipt

    FROM lsp_runtime.operations

    WHERE actor_scope = $1

      AND request_id IN (
        'open',
        'result',
        'settle',
        'cancel'
      )

  `, [roundScope(roundId)]);

  function find(id, type) {

    const row = result.rows.find(
      item => item.request_id === id
    );

    if (!row) return null;

    ensure(
      row.operation_type === type &&
      row.receipt.roundId === roundId,
      "GAME_ROUND_INTEGRITY_ERROR"
    );

    return row.receipt;

  }

  const opened = find(
    "open",
    "game.round.open"
  );

  const recorded = find(
    "result",
    "game.round.result"
  );

  const settled = find(
    "settle",
    "game.round.settle"
  );

  const cancelled = find(
    "cancel",
    "game.round.cancel"
  );

  ensure(opened, "GAME_ROUND_NOT_FOUND");


  if (productionDtp) {

  ensure(

    opened.game === "dtp" &&

    opened.runtimeRule === settlementRule &&

    typeof opened.settlementCommitment === "string",

    "INVALID_DTP_PRODUCTION_ROUND"

  );

} else if (!recoveryOnly) {

  ensure(

    opened.runtimeRule !== "dtp-fixed-v1",

    "PRODUCTION_ROUND_NOT_ALLOWED_IN_LAB"

  );

}



  ensure(
    !(settled && cancelled) &&
    !(recorded && cancelled) &&
    (!settled || recorded),
    "GAME_TERMINAL_STATE_CONFLICT"
  );

  return {

    opened,

    recorded,

    settled,

    cancelled

  };

}
  /* ========================================
     READ ROUND HOLDS
  ======================================== */

  async function readHolds(client, roundId) {

    const result = await client.query(`
      SELECT
        h.uid,
        h.hold_id,
        h.asset,
        h.amount::text AS amount,
        h.status,
        o.receipt

      FROM lsp_runtime.holds h

      JOIN lsp_runtime.operations o
        ON o.operation_id =
          h.created_operation_id

      WHERE o.operation_type = 'game.bet.reserve'

        AND o.receipt->>'roundId' = $1

      ORDER BY
        h.uid COLLATE "C",
        h.hold_id COLLATE "C"

      LIMIT $2

    `, [roundId, MAX_LAB_HOLDS + 1]);

    ensure(
      result.rowCount <= MAX_LAB_HOLDS,
      "GAME_LAB_HOLD_LIMIT_EXCEEDED"
    );

    for (const hold of result.rows) {

      ensure(
        hold.asset === "coins" &&
        hold.receipt.uid === hold.uid &&
        hold.receipt.roundId === roundId &&
        hold.receipt.holdId === hold.hold_id &&
        hold.receipt.amount === hold.amount,
        "GAME_HOLD_INTEGRITY_ERROR"
      );

    }

    return result.rows;

  }


  /* ========================================
     OPEN ROUND
  ======================================== */

  async function openRound(input) {

const {
  roundId,
  game,
  bettingMs,
  roundMs,
  settlementCommitment = null
} = input;

ensure(
  settlementCommitment === null ||
  (
    typeof settlementCommitment === "string" &&
    /^[a-f0-9]{64}$/.test(settlementCommitment)
  ),
  "INVALID_GAME_RESULT_COMMITMENT"
);

    validateUuid(roundId);

    ensure(
      GAMES.has(game),
      "INVALID_GAME"
    );

    ensure(
      Number.isSafeInteger(bettingMs) &&
      Number.isSafeInteger(roundMs) &&
      bettingMs >= 1000 &&
      bettingMs <= roundMs &&
      roundMs <= 3600000,
      "INVALID_GAME_DURATION"
    );


    /* DTP PRODUCTION ROUND POLICY */

if (productionDtp) {

  ensure(

    game === "dtp" &&

    bettingMs === 30000 &&

    roundMs === 35000 &&

    typeof settlementCommitment === "string" &&

    /^[a-f0-9]{64}$/.test(settlementCommitment),

    "INVALID_DTP_ROUND_POLICY"

  );

}


    const scope = roundScope(roundId);
    const type = "game.round.open";

    const hash = sha(JSON.stringify([
      type,
      roundId,
      game,
     bettingMs,
roundMs,

...(settlementCommitment === null
  ? []
  : [settlementCommitment])
    ]));

    return run(async client => {

      // One unfinished round per game.
      await lockKey(client, [
        "game-runtime",
        game
      ]);

      const previous = await lockRequest(
        client,
        scope,
        "open",
        hash
      );

      if (previous) return previous;

      const active = await client.query(`
        SELECT o.operation_id

        FROM lsp_runtime.operations o

        WHERE o.operation_type = 'game.round.open'

          AND o.receipt->>'game' = $1

          AND NOT EXISTS (
            SELECT 1
            FROM lsp_runtime.operations t
            WHERE t.actor_scope = o.actor_scope
              AND t.request_id IN ('cancel', 'settle')
          )

        LIMIT 1

      `, [game]);

      ensure(
        active.rowCount === 0,
        "GAME_PREVIOUS_ROUND_UNFINISHED"
      );

 const startAt = await databaseNow(client);

let roundNumber = null;

if (productionDtp) {

  const DAY = 86400000;
  const OFFSET = 25200000;

  const dayStart =
    Math.floor((startAt + OFFSET) / DAY)
      * DAY - OFFSET;

  const result = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM lsp_runtime.operations

    WHERE operation_type = 'game.round.open'

      AND receipt->>'game' = 'dtp'

      AND receipt->>'runtimeRule' = 'dtp-fixed-v1'

      AND (receipt->>'startAt')::bigint >= $1

      AND (receipt->>'startAt')::bigint < $2

  `, [dayStart, dayStart + DAY]);

  roundNumber = result.rows[0].total + 1;

}

const operationId = crypto.randomUUID();

      const receipt = {
        operationId,
        roundId,
        game,
        startAt,
        betEndAt: startAt + bettingMs,
        endAt: startAt + roundMs,
    status: "open",

settlementCommitment,

...(productionDtp
  ? {
      runtimeRule: settlementRule,
      roundNumber
    }
  : {}
),

entries: []
      };

      await insertOperation(
        client,
        operationId,
        scope,
        "open",
        type,
        hash,
        receipt
      );

      return {
        reused: false,
        receipt
      };

    });

  }


  /* ========================================
     ATOMIC BET RESERVATION

     Selection is lab metadata only.
     Actual game rules are not integrated.
  ======================================== */

async function reserveBet(input) {

  const {
    uid,
    roundId,
    requestId,
    selection,
    amount,
    assertAuthorized
  } = input;

  if (productionDtp) {

    ensure(

      typeof assertAuthorized === "function",

      "DTP_AUTHORIZATION_REQUIRED"

    );

    ensure(

      allowedSelections.includes(selection),

      "INVALID_DTP_SELECTION"

    );

  }

    validateUid(uid);
    validateUuid(roundId);
    validateUuid(requestId);

    ensure(
      typeof selection === "string" &&
      /^[a-zA-Z0-9_-]{1,32}$/.test(selection),
      "INVALID_GAME_SELECTION"
    );

    const value = parseAmount(amount);

    const scope = "game:bet:" + uid;
    const type = "game.bet.reserve";

    const hash = sha(JSON.stringify([
      type,
      uid,
      roundId,
      requestId,
      selection,
      amount
    ]));

return run(async client => {

  async function authorized() {

    if (!productionDtp) return;

    ensure(

      await assertAuthorized(client, uid) === true,

      "DTP_AUTHORIZATION_DENIED"

    );

  }

  if (productionDtp) {

    // Same order as Production Recovery.

    await lockRound(client, roundId);

    await client.query(`

      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )

    `, ["lsp-account-lifecycle:" + uid]);

    await authorized();

  }

  const previous = await lockRequest(

    client,
    scope,
    requestId,
    hash

  );

  if (previous) {

    if (productionDtp) {

      ensure(

        previous.receipt.game === "dtp" &&

        previous.receipt.runtimeRule === settlementRule &&

        previous.receipt.uid === uid &&

        previous.receipt.roundId === roundId,

        "DTP_REPLAY_INTEGRITY_ERROR"

      );

      await authorized();

    }

    return previous;

  }

  if (!productionDtp) {

    await lockRound(client, roundId);

  }

      const state = await readRound(
        client,
        roundId
      );

      ensure(
        !state.cancelled,
        "GAME_ROUND_CANCELLED"
      );


      ensure(
  !state.recorded && !state.settled,
  "GAME_ROUND_ALREADY_RESOLVED"
);

/* IMMUTABLE GAME SELECTION POLICY */

if (productionDtp || state.opened.settlementCommitment) {

  ensure(

    allowedSelections.includes(selection),

    "INVALID_GAME_SELECTION_FOR_ROUND"

  );

}


      const holds = await readHolds(
        client,
        roundId
      );

ensure(

  holds.length < MAX_LAB_HOLDS,

  productionDtp

    ? "DTP_ROUND_CAPACITY"

    : "GAME_LAB_HOLD_LIMIT_EXCEEDED"

);

      const wallets = await lockWallets(
        client,
        [uid]
      );

      const now = await databaseNow(client);

      ensure(
        now >= state.opened.startAt &&
        now < state.opened.betEndAt,
        "GAME_BETTING_CLOSED"
      );

      const operationId = crypto.randomUUID();

      const holdId = "game-" + sha(
        JSON.stringify([uid, requestId])
      );

      const entry = planMutation(
        wallets.get(uid),
        "coins",
        -value
      );

      const receipt = {
        operationId,
        roundId,
        requestId,
        holdId,
        uid,
        game: state.opened.game,
        selection,
        amount,
 acceptedAt: now,

status: "reserved",

...(productionDtp
  ? { runtimeRule: settlementRule }
  : {}
),

entries: [entry]
      };

      await insertOperation(
        client,
        operationId,
        scope,
        requestId,
        type,
        hash,
        receipt
      );

      await client.query(`
        INSERT INTO lsp_runtime.holds (
          uid,
          hold_id,
          asset,
          amount,
          status,
          created_operation_id
        )

        VALUES (
          $1,$2,'coins',
          $3,'reserved',$4
        )

      `, [
        uid,
        holdId,
        amount,
        operationId
      ]);

await applyMutation(
  client,
  operationId,
  entry
);

await authorized();

return {
  reused: false,
  receipt
};

    });

  }


  /* ========================================
     GET AUTHORITATIVE ROUND STATE
  ======================================== */


  /* ==========================================
   IMMUTABLE GAME RESULT V1.0

   SYNTHETIC RECOVERY LAB ONLY
========================================== */

async function recordRoundResult(input) {

  const {
    roundId,
    winningSelection,
    nonce
  } = input;

  validateUuid(roundId);

ensure(

  allowedSelections.includes(winningSelection),

  "INVALID_GAME_RESULT"

);

  ensure(
    typeof nonce === "string" &&
    /^[a-f0-9]{64}$/.test(nonce),
    "INVALID_GAME_RESULT_NONCE"
  );

const commitment = sha(JSON.stringify([
  resultDomain,
  roundId,
  winningSelection,
  nonce
]));

  return run(async client => {

    await lockRound(client, roundId);

    const state = await readRound(
      client,
      roundId
    );

    ensure(
      !state.cancelled,
      "GAME_ROUND_CANCELLED"
    );

    ensure(
      typeof state.opened.settlementCommitment
        === "string",
      "GAME_RESULT_COMMITMENT_MISSING"
    );

    ensure(
      commitment ===
        state.opened.settlementCommitment,
      "GAME_RESULT_COMMITMENT_MISMATCH"
    );

    if (state.recorded) {

      ensure(
        state.recorded.winningSelection ===
          winningSelection &&
        state.recorded.nonce === nonce,
        "GAME_RESULT_CONFLICT"
      );

      return {
        reused: true,
        receipt: state.recorded
      };

    }

    const now = await databaseNow(client);

    ensure(
      now >= state.opened.endAt,
      "GAME_ROUND_STILL_RUNNING"
    );

    const operationId = crypto.randomUUID();

    const receipt = {

      operationId,

      roundId,

      game: state.opened.game,

      winningSelection,

      nonce,

      commitment,

      rule: settlementRule,

      recordedAt: now,

      status: "result_recorded",

      entries: []

    };

    await insertOperation(
      client,
      operationId,
      roundScope(roundId),
      "result",
      "game.round.result",
      commitment,
      receipt
    );

    return {
      reused: false,
      receipt
    };

  });

}

/* ==========================================
   ATOMIC GAME SETTLEMENT V1.0

   FIXED SYNTHETIC TEST RULE ONLY
========================================== */

async function settleRound(roundId) {

  validateUuid(roundId);

  return run(async client => {

    await lockRound(client, roundId);

    const state = await readRound(
      client,
      roundId
    );

    ensure(
      !state.cancelled,
      "GAME_ROUND_CANCELLED"
    );

    ensure(
      state.recorded,
      "GAME_RESULT_NOT_RECORDED"
    );

    if (state.settled) {

      return {
        reused: true,
        receipt: state.settled
      };

    }

    const recorded = state.recorded;

ensure(

  recorded.rule === settlementRule &&

  allowedSelections.includes(
    recorded.winningSelection
  ),

  "INVALID_GAME_SETTLEMENT_RULE"

);

const commitment = sha(JSON.stringify([
  resultDomain,
  roundId,
  recorded.winningSelection,
  recorded.nonce
]));

    ensure(
      commitment === recorded.commitment &&
      commitment ===
        state.opened.settlementCommitment,
      "GAME_RESULT_INTEGRITY_ERROR"
    );


    /* ======================================
       VERIFY ALL RESERVED HOLDS
    ====================================== */

    const holds = await readHolds(
      client,
      roundId
    );

ensure(

  holds.every(hold =>

    hold.status === "reserved" &&

    allowedSelections.includes(
      hold.receipt.selection
    ) &&

    (

      !productionDtp ||

      hold.receipt.runtimeRule === settlementRule

    )

  ),

  "GAME_ROUND_RECONCILIATION_REQUIRED"

);

if (productionDtp) {

  await verifyRecoveryReservations(

    client,
    roundId,
    state.opened.game,
    holds

  );

}


    /* Verify each reservation has a debit */

    const audit = await client.query(`

      SELECT

        COUNT(*)::integer AS total,

        COUNT(*) FILTER (
          WHERE EXISTS (

            SELECT 1

            FROM lsp_runtime.ledger l

            WHERE l.operation_id =
              o.operation_id

              AND l.uid = o.receipt->>'uid'

              AND l.asset = 'coins'

              AND l.delta::text =
                ('-' || (o.receipt->>'amount'))

          )
        )::integer AS backed

      FROM lsp_runtime.operations o

      WHERE o.operation_type =
        'game.bet.reserve'

        AND o.receipt->>'roundId' = $1

    `, [roundId]);

    ensure(
      audit.rows[0].total === holds.length &&
      audit.rows[0].backed === holds.length,
      "GAME_RESERVATION_LEDGER_MISMATCH"
    );


    /* ======================================
       CALCULATE SYNTHETIC SETTLEMENT
    ====================================== */

    const payouts = new Map();

    const settlements = [];

    let totalReserved = 0n;
    let totalPayout = 0n;

    for (const hold of holds) {

      validateUid(hold.uid);

      const amount = parseAmount(hold.amount);

      const matched =
        hold.receipt.selection ===
          recorded.winningSelection;

const payout = matched
  ? amount * payoutMultiplier
  : 0n;

      totalReserved += amount;
      totalPayout += payout;

      if (payout > 0n) {

        payouts.set(
          hold.uid,
          (payouts.get(hold.uid) || 0n) +
            payout
        );

      }

settlements.push({

  uid: hold.uid,

  holdId: hold.hold_id,

  amount: amount.toString(),

  payout: payout.toString(),

  ...(productionDtp
    ? { selection: hold.receipt.selection }
    : {}
  )

});
    }


    /* ======================================
       LOCK WALLETS IN DETERMINISTIC ORDER
    ====================================== */


    /* DTP SETTLEMENT LIFECYCLE PROTECTION */

if (productionDtp) {

  const participants = [...new Set(

    holds.map(hold => hold.uid)

  )].sort((a, b) =>

    Buffer.compare(
      Buffer.from(a),
      Buffer.from(b)
    )

  );

  for (const uid of participants) {

    await client.query(`

      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )

    `, ["lsp-account-lifecycle:" + uid]);

  }

}



    const uids = [...payouts.keys()].sort();

    const wallets = uids.length

      ? await lockWallets(client, uids)

      : new Map();

    const entries = uids.map(uid =>

      planMutation(
        wallets.get(uid),
        "coins",
        payouts.get(uid)
      )

    );


    /* ======================================
       WRITE SINGLE SETTLEMENT RECEIPT
    ====================================== */

    const operationId = crypto.randomUUID();

    const receipt = {

      operationId,

      roundId,

      game: state.opened.game,

      resultOperationId:
        recorded.operationId,

status: "settled",

rule: recorded.rule,

...(productionDtp
  ? {

      roundNumber: state.opened.roundNumber,

      winner: recorded.winningSelection

    }
  : {}
),

      totalReserved:
        totalReserved.toString(),

      totalPayout:
        totalPayout.toString(),

      finalizedHolds: holds.length,

      settlements,

      settledAt: await databaseNow(client),

      entries

    };

    await insertOperation(
      client,
      operationId,
      roundScope(roundId),
      "settle",
      "game.round.settle",
      sha(JSON.stringify([
        "game.round.settle",
        roundId,
        recorded.operationId
      ])),
      receipt
    );


    /* Wallet and ledger mutations */

    for (const entry of entries) {

      await applyMutation(
        client,
        operationId,
        entry
      );

    }


    /* ======================================
       FINALIZE ALL RESERVED HOLDS
    ====================================== */

    for (const hold of holds) {

      const update = await client.query(`

        UPDATE lsp_runtime.holds

        SET

          status = 'finalized',

          terminal_operation_id = $3,

          updated_at = clock_timestamp()

        WHERE uid = $1

          AND hold_id = $2

          AND status = 'reserved'

      `, [
        hold.uid,
        hold.hold_id,
        operationId
      ]);

      ensure(
        update.rowCount === 1,
        "GAME_HOLD_FINALIZATION_FAILED"
      );

    }

    return {

      reused: false,

      receipt

    };

  });

}



  async function getRound(roundId) {

    validateUuid(roundId);

    return run(async client => {

      await lockRound(client, roundId);

      const state = await readRound(
        client,
        roundId
      );

      const holds = await readHolds(
        client,
        roundId
      );

      const now = await databaseNow(client);

const status =

  state.settled
    ? "settled"

    : state.cancelled
      ? "cancelled"

      : state.recorded
        ? "result_recorded"

        : now >= state.opened.endAt
          ? "expired"

          : now >= state.opened.betEndAt
            ? "locked"

            : "open";

      const reserved = holds.filter(
        hold => hold.status === "reserved"
      );

      const reservedCoins = reserved.reduce(
        (sum, hold) =>
          sum + BigInt(hold.amount),
        0n
      );

      return {
        ...state.opened,
        status,
        betCount: holds.length,
        reservedCount: reserved.length,
        reservedCoins: reservedCoins.toString(),
        result: state.recorded,

settlement: state.settled,

cancellation: state.cancelled
      };

    });

  }


  /* ========================================
     DISCOVER UNFINISHED ROUNDS
  ======================================== */


  /* ==========================================
   DTP PERSISTENT ROUND RECOVERY V21F.10D.2
========================================== */

/* ==========================================
   DTP SQL STATE PROJECTION V21F.10D.3
========================================== */


/* ==========================================
   DTP SQL HISTORY V21F.10D.4
========================================== */


/* ==========================================
   DTP ATOMIC SNAPSHOT V21F.10D.5
========================================== */

function dtpRead(snapshotClient, work) {

  return snapshotClient

    ? work(snapshotClient)

    : run(work);

}

async function getDtpSnapshot(uid) {

  ensure(

    productionDtp &&
    typeof runRead === "function",

    "DTP_SNAPSHOT_NOT_READY"

  );

  validateUid(uid);

  return runRead(async client => {

    const id =
      await findUnfinishedDtp(client);

    const round = id

      ? await getDtpView(id, uid, client)

      : null;

    const wallet = await client.query(`

      SELECT coins::text, revision::text

      FROM lsp_runtime.wallets

      WHERE uid = $1

    `, [uid]);

    ensure(

      wallet.rowCount === 1,

      "WALLET_NOT_FOUND"

    );

    const { coins, revision } =
      wallet.rows[0];

    ensure(

      Number.isSafeInteger(Number(coins)) &&

      Number(coins) >= 0 &&

      /^[0-9]+$/.test(revision),

      "DTP_WALLET_INTEGRITY_ERROR"

    );

    const history =
      await getDtpHistory(null, client);

    const [latestResult = null] =
      await getDtpHistory(uid, client, true);

    return {

      round,

      coins: Number(coins),

      revision,

      history: history.map(row => row.winner),

      latestResult

    };

  });

}


async function getDtpHistory(
  uid = null,
  snapshotClient = null,
  latestOnly = false
) {

  ensure(
    productionDtp,
    "DTP_RUNTIME_REQUIRED"
  );

  if (uid !== null) validateUid(uid);

 return dtpRead(snapshotClient, async client => {

    const now = await databaseNow(client);

    const DAY = 86400000;
    const OFFSET = 25200000;

    const today =
      Math.floor((now + OFFSET) / DAY)
        * DAY - OFFSET;

    const result = await client.query(`

      SELECT

        o.receipt->>'roundId' AS id,

        o.receipt->>'roundNumber' AS number,

        o.receipt->>'winner' AS winner,

        o.receipt->>'settledAt' AS ts,

        COALESCE((

          SELECT jsonb_agg(s.item)

          FROM jsonb_array_elements(
            o.receipt->'settlements'
          ) AS s(item)

          WHERE s.item->>'uid' = $1::text

        ), '[]'::jsonb) AS mine

      FROM lsp_runtime.operations o

      WHERE o.operation_type =
        'game.round.settle'

      AND o.receipt->>'game' = 'dtp'

      AND o.receipt->>'rule' = 'dtp-fixed-v1'

      AND (

$1::text IS NULL

OR $4::boolean

OR (
          (o.receipt->>'settledAt')::bigint >= $2

          AND EXISTS (

            SELECT 1

            FROM jsonb_array_elements(
              o.receipt->'settlements'
            ) AS s(item)

            WHERE s.item->>'uid' = $1

          )

        )

      )

      ORDER BY

        (o.receipt->>'settledAt')::bigint DESC,

        o.operation_id DESC

      LIMIT $3

    `, [

      uid,

      today,

   latestOnly ? 1 : uid === null ? 8 : 30,

latestOnly

    ]);

    return result.rows.map(row => {

      const record = {

        roundId: row.id,

        round: Number(row.number),

        ts: Number(row.ts),

        winner: row.winner,

        dragon: 0,

        tiger: 0,

        phoenix: 0,

        win: 0

      };

      validateUuid(record.roundId);

      ensure(

        allowedSelections.includes(row.winner) &&

        Number.isSafeInteger(record.round) &&

        record.round > 0 &&

        Number.isSafeInteger(record.ts),

        "DTP_HISTORY_INTEGRITY_ERROR"

      );

      for (const item of row.mine) {

        const side = item.selection;

        ensure(

          item.uid === uid &&

          allowedSelections.includes(side),

          "DTP_HISTORY_SELECTION_ERROR"

        );

        const amount = Number(
          parseAmount(item.amount)
        );

        ensure(

          Number.isSafeInteger(amount),

          "DTP_HISTORY_AMOUNT_ERROR"

        );

        const payout = BigInt(item.payout);

        ensure(

          payout === (

            side === row.winner

              ? BigInt(amount) * 3n

              : 0n

          ),

          "DTP_HISTORY_PAYOUT_ERROR"

        );

        record[side] += amount;

        record.win += Number(payout);

      }

      for (const key of [
        "dragon",
        "tiger",
        "phoenix",
        "win"
      ]) {

        ensure(

          Number.isSafeInteger(record[key]),

          "DTP_HISTORY_OVERFLOW"

        );

      }

      return record;

    });

  });

}



async function getDtpView(
  roundId,
  uid,
  snapshotClient = null
) {

  ensure(
    productionDtp,
    "DTP_RUNTIME_REQUIRED"
  );

  validateUuid(roundId);
  validateUid(uid);

return dtpRead(snapshotClient, async client => {

  if (!snapshotClient) {

    await lockRound(client, roundId);

  }

    const state = await readRound(
      client,
      roundId
    );

    if (
      state.settled ||
      state.cancelled ||
      state.recorded
    ) {
      return null;
    }

    const holds = await readHolds(
      client,
      roundId
    );

    const pool = {
      dragon: 0,
      tiger: 0,
      phoenix: 0
    };

    const mine = {
      dragon: 0,
      tiger: 0,
      phoenix: 0
    };

    for (const hold of holds) {

      const side = hold.receipt.selection;
      const amount = Number(hold.amount);

      ensure(

        hold.status === "reserved" &&

        allowedSelections.includes(side) &&

        hold.receipt.runtimeRule === settlementRule &&

        Number.isSafeInteger(amount) &&

        amount > 0,

        "DTP_VIEW_INTEGRITY_ERROR"

      );

      pool[side] += amount;

      if (hold.uid === uid) {
        mine[side] += amount;
      }

      ensure(
        Number.isSafeInteger(pool[side]) &&
        Number.isSafeInteger(mine[side]),
        "DTP_VIEW_OVERFLOW"
      );

    }

    const now = await databaseNow(client);

return {

  roundId,

  roundNumber: state.opened.roundNumber,

  startAt: state.opened.startAt,

      betEndAt: state.opened.betEndAt,

      endAt: state.opened.endAt,

      serverTime: now,

      commitment:
        state.opened.settlementCommitment,

      bettingOpen:
        now >= state.opened.startAt &&
        now < state.opened.betEndAt,

      remainingMs: Math.max(
        0,
        state.opened.endAt - now
      ),

      pool,

      mine

    };

  });

}


async function findUnfinishedDtp(
  snapshotClient = null
) {

  ensure(
    productionDtp,
    "DTP_RUNTIME_REQUIRED"
  );

return dtpRead(snapshotClient, async client => {

    const result = await client.query(`

      SELECT o.receipt

      FROM lsp_runtime.operations o

      WHERE o.operation_type = 'game.round.open'

        AND o.receipt->>'game' = 'dtp'

        AND NOT EXISTS (

          SELECT 1

          FROM lsp_runtime.operations t

          WHERE t.actor_scope = o.actor_scope

            AND t.operation_type IN (
              'game.round.settle',
              'game.round.cancel'
            )

            AND t.receipt->>'roundId' =
                o.receipt->>'roundId'

        )

      ORDER BY o.created_at

      LIMIT 2

    `);

    ensure(
      result.rowCount <= 1,
      "MULTIPLE_UNFINISHED_DTP_ROUNDS"
    );

    if (!result.rowCount) {
      return null;
    }

    const round = result.rows[0].receipt;

    ensure(
      round.runtimeRule === "dtp-fixed-v1",
      "DTP_RUNTIME_RULE_MISMATCH"
    );

    validateUuid(round.roundId);

    return round.roundId;

  });

}


  async function listUnfinished(limit = 100) {



    ensure(
      Number.isSafeInteger(limit) &&
      limit >= 1 &&
      limit <= 500,
      "INVALID_GAME_RECOVERY_LIMIT"
    );

    return run(async client => {

      const result = await client.query(`
        SELECT o.receipt

        FROM lsp_runtime.operations o

        WHERE o.operation_type = 'game.round.open'

          AND NOT EXISTS (
            SELECT 1
            FROM lsp_runtime.operations t
            WHERE t.actor_scope = o.actor_scope
              AND t.request_id IN ('cancel', 'settle')
          )

        ORDER BY
          o.created_at,
          o.operation_id

        LIMIT $1

      `, [limit]);

      return result.rows.map(
        row => row.receipt
      );

    });

  }


  /* ========================================
     ATOMIC ROUND CANCELLATION

     Explicitly abandoned lab rounds only.
     Refund original reserved amounts.
  ======================================== */

  /* ==========================================
   GAME RECOVERY FINANCIAL INTEGRITY
   V21F.10C.2
========================================== */

async function verifyRecoveryReservations(
  client,
  roundId,
  game,
  holds
) {

  const result = await client.query(`

    SELECT

      COUNT(*)::integer AS total,

      COUNT(*) FILTER (

        WHERE o.receipt->>'game' = $2

        AND o.receipt->>'status' = 'reserved'

        AND o.actor_scope =
          'game:bet:' || (o.receipt->>'uid')

        AND o.request_id =
          o.receipt->>'requestId'

        AND (

          SELECT COUNT(*)

          FROM lsp_runtime.holds h

          WHERE h.created_operation_id =
                o.operation_id

        ) = 1

        AND EXISTS (

          SELECT 1

          FROM lsp_runtime.holds h

          WHERE h.created_operation_id =
                o.operation_id

            AND h.uid = o.receipt->>'uid'

            AND h.hold_id =
                o.receipt->>'holdId'

            AND h.asset = 'coins'

            AND h.status = 'reserved'

            AND h.terminal_operation_id IS NULL

            AND h.amount::text =
                o.receipt->>'amount'

        )

        AND (

          SELECT COUNT(*)

          FROM lsp_runtime.ledger l

          WHERE l.operation_id =
                o.operation_id

        ) = 1

        AND EXISTS (

          SELECT 1

          FROM lsp_runtime.ledger l

          WHERE l.operation_id =
                o.operation_id

            AND l.uid = o.receipt->>'uid'

            AND l.asset = 'coins'

            AND l.delta::text =
                '-' || (o.receipt->>'amount')

        )

      )::integer AS verified

    FROM lsp_runtime.operations o

    WHERE o.operation_type =
      'game.bet.reserve'

      AND o.receipt->>'roundId' = $1

  `, [roundId, game]);

  const row = result.rows[0];

  ensure(

    row.total === holds.length &&

    row.verified === holds.length,

    "GAME_RECOVERY_RESERVATION_MISMATCH"

  );

}


async function cancelRound(
  roundId,
  reason,
  assertAuthorized
) {

  validateUuid(roundId);

  if (recoveryOnly) {

    ensure(

      reason ===
        "server_restart_unrecoverable",

      "PRODUCTION_CANCEL_REASON_DENIED"

    );

    ensure(

      typeof assertAuthorized === "function",

      "GAME_RECOVERY_AUTHORIZATION_REQUIRED"

    );

  }

    ensure(
      [
        "lab_abort",
        "server_restart_unrecoverable"
      ].includes(reason),
      "INVALID_GAME_CANCEL_REASON"
    );

    return run(async client => {

      await lockRound(client, roundId);

      const state = await readRound(
        client,
        roundId
      );

if (state.cancelled) {

  if (recoveryOnly) {

    const participants = [...new Set(

      state.cancelled.holds.map(
        hold => hold.uid
      )

    )];

    ensure(

      await assertAuthorized({

        roundId,

        game: state.opened.game,

        participants,

        reason,

        phase: "replay"

      }) === true,

      "GAME_RECOVERY_AUTHORIZATION_DENIED"

    );

  }

  return {
    reused: true,
    receipt: state.cancelled
  };

}

      /* Never refund a resolved round */

ensure(

  !state.recorded &&
  !state.settled,

  "GAME_RESULT_ALREADY_RECORDED"

);


/* PRODUCTION RECOVERY TIME GUARD */

if (recoveryOnly) {

  const now = await databaseNow(client);

  ensure(

    now >= state.opened.endAt,

    "GAME_ROUND_STILL_RUNNING"

  );

}




      const holds = await readHolds(
        client,
        roundId
      );

      // This version only supports rounds
      // with reservations and no settlement.

      ensure(
        holds.every(
          hold => hold.status === "reserved"
        ),
        "GAME_ROUND_RECONCILIATION_REQUIRED"
      );



if (recoveryOnly) {

  await verifyRecoveryReservations(

    client,

    roundId,

    state.opened.game,

    holds

  );

}

      const totals = new Map();

      for (const hold of holds) {

        validateUid(hold.uid);

        totals.set(
          hold.uid,
          (totals.get(hold.uid) || 0n) +
            parseAmount(hold.amount)
        );

      }

const uids = [...totals.keys()].sort(

  (a, b) => Buffer.compare(
    Buffer.from(a),
    Buffer.from(b)
  )

);

async function recoveryAuthorized(phase) {

  if (!recoveryOnly) return;

  ensure(

    await assertAuthorized({

      roundId,

      game: state.opened.game,

      participants: [...uids],

      reason,

      phase

    }) === true,

    "GAME_RECOVERY_AUTHORIZATION_DENIED"

  );

}

if (recoveryOnly) {

  for (const uid of uids) {

    await client.query(`

      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )

    `, ["lsp-account-lifecycle:" + uid]);

  }

  await recoveryAuthorized("before");

}

const wallets = uids.length
  ? await lockWallets(client, uids)
  : new Map();

      // One aggregate refund ledger per user.

      const entries = uids.map(uid =>

        planMutation(
          wallets.get(uid),
          "coins",
          totals.get(uid)
        )

      );

      const operationId = crypto.randomUUID();

      const totalRefunded = [...totals.values()]
        .reduce(
          (sum, value) => sum + value,
          0n
        );

      const receipt = {
        operationId,
        roundId,
        game: state.opened.game,
        status: "cancelled",
        reason,
        cancelledAt: await databaseNow(client),
        refundedHolds: holds.length,
        refundedCoins: totalRefunded.toString(),
        holds: holds.map(hold => ({
          uid: hold.uid,
          holdId: hold.hold_id,
          amount: hold.amount
        })),
        entries
      };

      await insertOperation(
        client,
        operationId,
        roundScope(roundId),
        "cancel",
        "game.round.cancel",
        sha(JSON.stringify([
          "game.round.cancel",
          roundId,
          reason
        ])),
        receipt
      );

      for (const entry of entries) {

        await applyMutation(
          client,
          operationId,
          entry
        );

      }

      for (const hold of holds) {

        const update = await client.query(`
          UPDATE lsp_runtime.holds

          SET
            status = 'released',
            terminal_operation_id = $3,
            updated_at = clock_timestamp()

          WHERE uid = $1
            AND hold_id = $2
            AND status = 'reserved'

        `, [
          hold.uid,
          hold.hold_id,
          operationId
        ]);

        ensure(
          update.rowCount === 1,
          "GAME_HOLD_RELEASE_FAILED"
        );

      }

await recoveryAuthorized("before_commit");

return {
  reused: false,
  receipt
};

    });

  }


/* PRODUCTION RECOVERY CAPABILITY */

if (recoveryOnly) {

  return Object.freeze({

    cancelRound

  });

}



/* PRODUCTION DTP CAPABILITIES */

if (productionDtp) {

  return Object.freeze({

    openRound,

    reserveBet,

    recordRoundResult,

    settleRound,

    getRound,

findUnfinishedDtp,

getDtpView,

getDtpHistory,

getDtpSnapshot


  });

}


/* ORIGINAL LAB CAPABILITIES */

return Object.freeze({

  openRound,

  reserveBet,

  recordRoundResult,

  settleRound,

  getRound,

  listUnfinished,

  cancelRound

});

}

/* ==========================================
   PRODUCTION GAME RECOVERY READER
   V21F.10C.1 — READ ONLY
========================================== */

function createGameRecoveryReader({ run }) {

  ensure(
    typeof run === "function",
    "GAME_READ_TRANSACTION_REQUIRED"
  );


  /* FINANCIAL LINK RECONCILIATION V21F.10E.3 */

async function inspectFinancialLinks(client, game = null) {

  ensure(
    game === null || GAMES.has(game),
    "INVALID_GAME"
  );

  const result = await client.query(`
    WITH rounds AS (
      SELECT operation_id, actor_scope, receipt
      FROM lsp_runtime.operations
      WHERE operation_type = 'game.round.open'
        AND ($1::text IS NULL OR receipt->>'game' = $1)
    ),
    reservations AS (
      SELECT operation_id, actor_scope, request_id, receipt
      FROM lsp_runtime.operations
      WHERE operation_type = 'game.bet.reserve'
        AND ($1::text IS NULL OR receipt->>'game' = $1)
    ),
    terminals AS (
      SELECT operation_id, actor_scope, request_id,
             operation_type, receipt
      FROM lsp_runtime.operations
      WHERE operation_type IN (
        'game.round.settle', 'game.round.cancel'
      )
    )
    SELECT
      (SELECT COUNT(*)::integer
       FROM rounds r
       WHERE NOT EXISTS (
         SELECT 1 FROM terminals t
         WHERE t.actor_scope = r.actor_scope
           AND t.receipt->>'roundId' = r.receipt->>'roundId'
           AND t.receipt->>'game' = r.receipt->>'game'
       )) AS open_rounds,

      (SELECT COUNT(*)::integer
       FROM reservations b
       JOIN lsp_runtime.holds h
         ON h.created_operation_id = b.operation_id
       WHERE h.status = 'reserved'
      ) AS pending_holds,

      (SELECT COUNT(*)::integer
       FROM reservations b
       WHERE (SELECT COUNT(*) FROM lsp_runtime.holds h
              WHERE h.created_operation_id = b.operation_id) <> 1
          OR NOT EXISTS (
            SELECT 1 FROM lsp_runtime.holds h
            WHERE h.created_operation_id = b.operation_id
              AND h.uid = b.receipt->>'uid'
              AND h.hold_id = b.receipt->>'holdId'
              AND h.asset = 'coins'
              AND h.amount::text = b.receipt->>'amount'
              AND h.amount > 0
              AND (
                (h.status = 'reserved'
                 AND h.terminal_operation_id IS NULL
                 AND NOT EXISTS (
                   SELECT 1 FROM terminals t
                   WHERE t.actor_scope =
                     'game:round:' || (b.receipt->>'roundId')
                 ))
                OR EXISTS (
                  SELECT 1 FROM terminals t
                  WHERE t.operation_id = h.terminal_operation_id
                    AND t.actor_scope =
                      'game:round:' || (b.receipt->>'roundId')
                    AND t.receipt->>'roundId' = b.receipt->>'roundId'
                    AND t.receipt->>'game' = b.receipt->>'game'
                    AND (
                      (h.status = 'finalized'
                       AND t.request_id = 'settle'
                       AND t.operation_type = 'game.round.settle')
                      OR
                      (h.status = 'released'
                       AND t.request_id = 'cancel'
                       AND t.operation_type = 'game.round.cancel')
                    )
                )
              )
          )) AS invalid_hold_links,

      (SELECT COUNT(*)::integer
       FROM reservations b
       WHERE (SELECT COUNT(*) FROM lsp_runtime.ledger l
              WHERE l.operation_id = b.operation_id) <> 1
          OR NOT EXISTS (
            SELECT 1 FROM lsp_runtime.ledger l
            WHERE l.operation_id = b.operation_id
              AND l.uid = b.receipt->>'uid'
              AND l.asset = 'coins'
              AND l.delta::text = '-' || (b.receipt->>'amount')
          )) AS invalid_debit_links,

      (SELECT COUNT(*)::integer
       FROM reservations b
       WHERE b.actor_scope IS DISTINCT FROM
               'game:bet:' || (b.receipt->>'uid')
          OR b.request_id IS DISTINCT FROM b.receipt->>'requestId'
          OR NOT EXISTS (
            SELECT 1 FROM rounds r
            WHERE r.actor_scope =
                    'game:round:' || (b.receipt->>'roundId')
              AND r.receipt->>'roundId' = b.receipt->>'roundId'
              AND r.receipt->>'game' = b.receipt->>'game'
          )) AS invalid_round_links

  `, [game]);

  const row = result.rows[0];

  const keys = [
    "open_rounds",
    "pending_holds",
    "invalid_hold_links",
    "invalid_debit_links",
    "invalid_round_links"
  ];

  ensure(
    result.rowCount === 1 &&
    keys.every(k =>
      Number.isSafeInteger(row?.[k]) &&
      row[k] >= 0
    ),
    "INVALID_GAME_FINANCIAL_REPORT"
  );

  return Object.fromEntries(
    keys.map(k => [k, row[k]])
  );

}

async function inspectWheel8() {

  return run(async client => {

    const report =
      await inspectFinancialLinks(client, "wheel8");

    return Object.freeze({
      game: "wheel8",
      ...report,
      ready: Object.values(report).every(n => n === 0)
    });

  });

}


  async function inspect() {

    return run(async client => {

      const result = await client.query(`

        WITH rounds AS (

          SELECT actor_scope, receipt
          FROM lsp_runtime.operations
          WHERE operation_type = 'game.round.open'

        ),

        terminals AS (

          SELECT actor_scope, receipt, operation_type
          FROM lsp_runtime.operations

          WHERE operation_type IN (
            'game.round.settle',
            'game.round.cancel'
          )

        ),

        reservations AS (

          SELECT operation_id, receipt
          FROM lsp_runtime.operations

          WHERE operation_type = 'game.bet.reserve'

        )

        SELECT

          (
            SELECT COUNT(*)::integer
            FROM rounds r

            WHERE NOT EXISTS (

              SELECT 1
              FROM terminals t

              WHERE t.actor_scope = r.actor_scope

                AND t.receipt->>'roundId' =
                    r.receipt->>'roundId'

            )

          ) AS unfinished_rounds,

          (
            SELECT COUNT(*)::integer

            FROM lsp_runtime.holds h

            JOIN reservations b

              ON b.operation_id =
                 h.created_operation_id

            WHERE h.status = 'reserved'

          ) AS reserved_game_holds,

          (
            SELECT COUNT(*)::integer
            FROM reservations b

            WHERE NOT EXISTS (

              SELECT 1
              FROM rounds r

              WHERE r.receipt->>'roundId' =
                    b.receipt->>'roundId'

                AND r.receipt->>'game' =
                    b.receipt->>'game'

            )

            OR NOT EXISTS (

              SELECT 1
              FROM lsp_runtime.holds h

              WHERE h.created_operation_id =
                    b.operation_id

                AND h.uid = b.receipt->>'uid'

                AND h.hold_id =
                    b.receipt->>'holdId'

                AND h.asset = 'coins'

                AND h.amount::text =
                    b.receipt->>'amount'

            )

            OR NOT EXISTS (

              SELECT 1
              FROM lsp_runtime.ledger l

              WHERE l.operation_id =
                    b.operation_id

                AND l.uid = b.receipt->>'uid'

                AND l.asset = 'coins'

                AND l.delta::text =
                    '-' || (b.receipt->>'amount')

            )

          ) AS invalid_reservations,

          (
            SELECT COUNT(*)::integer
            FROM terminals t

            WHERE NOT EXISTS (

              SELECT 1
              FROM rounds r

              WHERE r.actor_scope = t.actor_scope

                AND r.receipt->>'roundId' =
                    t.receipt->>'roundId'

                AND r.receipt->>'game' =
                    t.receipt->>'game'

            )

          ) AS orphan_terminals,

          (
            SELECT COUNT(*)::integer

            FROM (

              SELECT actor_scope
              FROM terminals

              GROUP BY actor_scope

              HAVING COUNT(*) > 1

            ) duplicates

          ) AS conflicting_terminals

      `);

const row = {

  ...result.rows[0],

  ...await inspectFinancialLinks(client)

};

const ready =
  Object.values(row).every(
    value => value === 0
  );

      return Object.freeze({

        ...row,

        ready

      });

    });

  }

  async function assertClear() {

    const report = await inspect();

    ensure(
      report.ready,
      "GAME_RECOVERY_REQUIRED"
    );

    return report;

  }

return Object.freeze({

  inspect,

  inspectWheel8,

  assertClear

});

}

module.exports = Object.freeze({

  VERSION,

  createGameRuntime,

  createGameRecoveryReader

});