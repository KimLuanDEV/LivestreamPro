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

const VERSION = "V3.0I.4C.3G.4D.10B.18";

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
    applyMutation
  } = deps;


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
      SELECT request_id, operation_type, receipt
      FROM lsp_runtime.operations
      WHERE actor_scope = $1
        AND request_id IN ('open', 'cancel')
    `, [roundScope(roundId)]);

    const opened = result.rows.find(row =>
      row.request_id === "open" &&
      row.operation_type === "game.round.open"
    )?.receipt;

    const cancelled = result.rows.find(row =>
      row.request_id === "cancel" &&
      row.operation_type === "game.round.cancel"
    )?.receipt;

    ensure(
      opened && opened.roundId === roundId,
      "GAME_ROUND_NOT_FOUND"
    );

    return {
      opened,
      cancelled: cancelled || null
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
      roundMs
    } = input;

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

    const scope = roundScope(roundId);
    const type = "game.round.open";

    const hash = sha(JSON.stringify([
      type,
      roundId,
      game,
      bettingMs,
      roundMs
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
              AND t.request_id = 'cancel'
          )

        LIMIT 1

      `, [game]);

      ensure(
        active.rowCount === 0,
        "GAME_PREVIOUS_ROUND_UNFINISHED"
      );

      const startAt = await databaseNow(client);

      const operationId = crypto.randomUUID();

      const receipt = {
        operationId,
        roundId,
        game,
        startAt,
        betEndAt: startAt + bettingMs,
        endAt: startAt + roundMs,
        status: "open",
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
      amount
    } = input;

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

      const previous = await lockRequest(
        client,
        scope,
        requestId,
        hash
      );

      if (previous) return previous;

      await lockRound(client, roundId);

      const state = await readRound(
        client,
        roundId
      );

      ensure(
        !state.cancelled,
        "GAME_ROUND_CANCELLED"
      );

      const holds = await readHolds(
        client,
        roundId
      );

      ensure(
        holds.length < MAX_LAB_HOLDS,
        "GAME_LAB_HOLD_LIMIT_EXCEEDED"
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

      return {
        reused: false,
        receipt
      };

    });

  }


  /* ========================================
     GET AUTHORITATIVE ROUND STATE
  ======================================== */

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

      const status = state.cancelled
        ? "cancelled"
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
        cancellation: state.cancelled
      };

    });

  }


  /* ========================================
     DISCOVER UNFINISHED ROUNDS
  ======================================== */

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
              AND t.request_id = 'cancel'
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

  async function cancelRound(roundId, reason) {

    validateUuid(roundId);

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

        return {
          reused: true,
          receipt: state.cancelled
        };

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

      const totals = new Map();

      for (const hold of holds) {

        validateUid(hold.uid);

        totals.set(
          hold.uid,
          (totals.get(hold.uid) || 0n) +
            parseAmount(hold.amount)
        );

      }

      const uids = [...totals.keys()].sort();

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

      return {
        reused: false,
        receipt
      };

    });

  }


  return Object.freeze({

    openRound,

    reserveBet,

    getRound,

    listUnfinished,

    cancelRound

  });

}

module.exports = Object.freeze({
  VERSION,
  createGameRuntime
});