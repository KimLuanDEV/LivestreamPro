"use strict";

/* ==========================================
   LIVESTREAM PRO
   DTP ROUND SERVICE V21F.10D.2

   PERSISTENT ROUND
   IMMUTABLE RESULT
   RESTART RECOVERY
========================================== */

const crypto = require("node:crypto");

const RULE = "dtp-fixed-v1";
const DOMAIN = "game.dtp.result.v1";

const SIDES = [
  "dragon",
  "tiger",
  "phoenix"
];

function need(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

function createDtpRoundService(runtime, keyHex) {

  need(

    typeof keyHex === "string" &&
    /^[a-f0-9]{64}$/i.test(keyHex),

    "DTP_RESULT_KEY_REQUIRED"

  );

  const key = Buffer.from(keyHex, "hex");

  for (const name of [

    "findUnfinishedDtp",
    "openRound",
    "getRound",
    "recordRoundResult",
    "settleRound",
    "reserveBet"

  ]) {

    need(

      typeof runtime?.[name] === "function",

      "DTP_REPOSITORY_NOT_READY"

    );

  }

  /* ========================================
     DETERMINISTIC RESULT RECOVERY
  ======================================== */

  function derive(roundId) {

    need(

      typeof roundId === "string" &&

      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
        .test(roundId),

      "INVALID_DTP_ROUND_ID"

    );

    const nonce = crypto
      .createHmac("sha256", key)
      .update(JSON.stringify([
        "dtp-nonce-v1",
        roundId
      ]))
      .digest("hex");

    let n;

    for (let i = 0; ; i++) {

      n = crypto
        .createHmac("sha256", key)
        .update(JSON.stringify([
          "dtp-outcome-v1",
          roundId,
          i
        ]))
        .digest()
        .readUInt32BE(0);

      if (n < 4294967000) break;

    }

    const bucket = n % 1000;

    const winningSelection =

      bucket < 333

        ? "dragon"

        : bucket < 666

          ? "tiger"

          : "phoenix";

    const commitment = crypto
      .createHash("sha256")
      .update(JSON.stringify([

        DOMAIN,

        roundId,

        winningSelection,

        nonce

      ]))
      .digest("hex");

    return {

      nonce,

      winningSelection,

      commitment

    };

  }

  /* ========================================
     VERIFY EXISTING ROUND
  ======================================== */

  function verify(round) {

    need(

      round?.game === "dtp" &&

      round.runtimeRule === RULE,

      "DTP_ROUND_RULE_MISMATCH"

    );

    const result = derive(round.roundId);

    need(

      round.settlementCommitment ===
        result.commitment,

      "DTP_RESULT_RECOVERY_MISMATCH"

    );

    return result;

  }

  /* ========================================
     SAFE PUBLIC ROUND STATE

     Never expose result before settlement.
  ======================================== */

  function publicState(round) {

    return {

      roundId: round.roundId,

      startAt: round.startAt,

      betEndAt: round.betEndAt,

      endAt: round.endAt,

      status: round.status,

      commitment: round.settlementCommitment

    };

  }

  /* ========================================
     ROUND LIFECYCLE
  ======================================== */

  async function advanceOnce() {

    const id =
      await runtime.findUnfinishedDtp();

    /* OPEN NEW ROUND */

    if (!id) {

      const roundId = crypto.randomUUID();

      const { commitment } = derive(roundId);

      await runtime.openRound({

        roundId,

        game: "dtp",

        bettingMs: 30000,

        roundMs: 35000,

        settlementCommitment: commitment

      });

      const state =
        await runtime.getRound(roundId);

      verify(state);

      return {

        state: publicState(state),

        completed: null

      };

    }

    /* RECOVER PERSISTENT ROUND */

    const state = await runtime.getRound(id);

    const result = verify(state);

    if (

      state.status === "open" ||

      state.status === "locked"

    ) {

      return {

        state: publicState(state),

        completed: null

      };

    }

    /* COMPLETE EXPIRED ROUND */

    need(

      [

        "expired",

        "result_recorded",

        "settled"

      ].includes(state.status),

      "DTP_ROUND_RECOVERY_REQUIRED"

    );

    await runtime.recordRoundResult({

      roundId: id,

      winningSelection:
        result.winningSelection,

      nonce: result.nonce

    });

    const settled =
      await runtime.settleRound(id);

    return {

      state: null,

      completed: settled.receipt

    };

  }

  /* ========================================
     SINGLE FLIGHT ROUND WORKER
  ======================================== */


  /* ==========================================
   DTP STARTUP RECOVERY
========================================== */

async function recoverExisting() {

  const roundId =
    await runtime.findUnfinishedDtp();

  if (!roundId) return null;

  const deadline = performance.now() + 40000;

  let state;

  for (;;) {

    state = await runtime.getRound(roundId);

    verify(state);

    if (!["open", "locked"].includes(state.status)) {
      break;
    }

    need(
      performance.now() < deadline,
      "DTP_STARTUP_RECOVERY_TIMEOUT"
    );

    await require("node:timers/promises")
      .setTimeout(500);

  }

  const result = verify(state);

  need(
    [
      "expired",
      "result_recorded",
      "settled"
    ].includes(state.status),
    "DTP_STARTUP_ROUND_NOT_EXPIRED"
  );

  await runtime.recordRoundResult({

    roundId,

    winningSelection:
      result.winningSelection,

    nonce: result.nonce

  });

  return runtime.settleRound(roundId);

}

  let pending = null;

  function advance() {

    if (pending) return pending;

    pending = advanceOnce().finally(() => {

      pending = null;

    });

    return pending;

  }

  /* ========================================
     RESERVATION SERVICE
  ======================================== */

  async function reserve(input) {

    need(

      SIDES.includes(input.selection),

      "INVALID_DTP_SELECTION"

    );

    const state =
      await runtime.getRound(input.roundId);

    verify(state);

    return runtime.reserveBet(input);

  }

return Object.freeze({

  advance,

  reserve,

  recoverExisting

});
}

module.exports = Object.freeze({

  createDtpRoundService

});