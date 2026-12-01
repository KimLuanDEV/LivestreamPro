"use strict";

/* ==========================================
   LIVESTREAM PRO PK RUNTIME ADAPTER

   V3.0I.4C.3G.4D.10B.17
========================================== */

function createPkRuntime(repo) {

  function project(round) {

    const scores = (
      round.scores || ["0", "0"]
    ).map(Number);

    if (
      scores.length !== 2 ||
      scores.some(n =>
        !Number.isSafeInteger(n) || n < 0
      )
    ) {

      throw Object.assign(
        new Error("PK_SCORE_OVERFLOW"),
        { code: "PK_SCORE_OVERFLOW" }
      );

    }

    return {

      roundId: round.roundId,

      rooms: [...round.rooms],

      hosts: [...round.hosts],

      sessions: [...round.sessions],

      scores,

      endAt: round.endAt,

      phase: round.status,

      winnerRoom:
        round.winnerRoom ?? null,

      reason:
        round.reason ?? null

    };

  }


  return Object.freeze({

    /* Open persistent round */

    async open(input) {

      await repo.openPkRound(input);

      return project(
        await repo.getPkRound(input.roundId)
      );

    },


    /* Read authoritative score */

    async state(roundId) {

      return project(
        await repo.getPkRound(roundId)
      );

    },


    /* Finish or cancel a round */

    async finish(
      roundId,
      reason = "timeout"
    ) {

      const result = reason === "timeout"

        ? await repo.settlePkRound(roundId)

        : await repo.cancelPkRound(
            roundId,
            reason
          );

      return {

        ...project(result.receipt),

        reused: result.reused

      };

    },


    /* Locate rounds requiring recovery */

    listUnsettled(limit = 100) {

      return repo.listUnsettledPkRounds(
        limit
      );

    },


    /* Recover a confirmed orphaned round */

    async recoverOrphan(roundId) {

      const result =
        await repo.cancelPkRound(
          roundId,
          "server_restart"
        );

      return {

        ...project(result.receipt),

        reused: result.reused

      };

    }

  });

}

module.exports = Object.freeze({

  createPkRuntime

});