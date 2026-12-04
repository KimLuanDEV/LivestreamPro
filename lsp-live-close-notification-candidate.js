"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.2A

   STABLE CLOSE NOTIFICATION INTENT
   EXPLICIT COMMIT CONFIRMATION
   NO AUTOMATIC RETRY
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

const rev = /^[a-f0-9]{64}$/;

const validId = x =>

  typeof x === "string" &&
  x.length > 0 &&
  x.length <= 128 &&
  x.trim() === x &&
  !/[\x00-\x1f\x7f]/.test(x);

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

/* ==========================================
   TRUSTED NOTIFICATION CONTROLLER

   Dependencies must be supplied by
   the trusted server lifecycle controller.

   No direct client access.
========================================== */

function createController({

  isCurrent,
  getAccount,
  append,
  emit

}) {

  const entries = new Map();

  /* ========================================
     STABLE NOTIFICATION INTENT
  ======================================== */

  function prepare({

    roomId,
    ownerUid,
    liveStartTs,
    closeTime,
    operationId,
    oldRevision,
    revision

  }) {

    if (

      !validId(roomId) ||
      !validId(ownerUid) ||

      !Number.isSafeInteger(liveStartTs) ||
      liveStartTs <= 0 ||

      !Number.isSafeInteger(closeTime) ||
      closeTime < liveStartTs ||

      typeof operationId !== "string" ||
      !uuid.test(operationId) ||

      typeof oldRevision !== "string" ||
      !rev.test(oldRevision) ||

      typeof revision !== "string" ||
      !rev.test(revision) ||

      oldRevision === revision

    ) {

      deny("NOTICE_INVALID_CLOSE_PROOF");

    }

    const eventId =

      "live-close-v1-" +

      sha(JSON.stringify([

        roomId,

        ownerUid,

        liveStartTs,

        operationId

      ]));

    const payload = Object.freeze({

      type: "system",

      text:
        "Your livestream room has been closed",

      time: closeTime

    });

    /*
     * Identical request ID algorithm
     * to the actual Content Writer.
     */

    const requestId =

      "notify-" +

      sha(JSON.stringify([

        ownerUid,

        ownerUid,

        payload.type,

        eventId

      ]));

    const intent = Object.freeze({

      roomId,

      ownerUid,

      liveStartTs,

      closeTime,

      operationId,

      oldRevision,

      revision,

      eventId,

      requestId,

      payload

    });

    const prior = entries.get(operationId);

    if (prior) {

      if (

        JSON.stringify(prior.intent) !==
        JSON.stringify(intent)

      ) {

        deny("NOTICE_INTENT_CONFLICT");

      }

      return prior.intent;

    }

    entries.set(operationId, {

      intent,

      stage: "PREPARED",

      promise: null

    });

    return intent;

  }

  /* ========================================
     SINGLE FLIGHT COMMIT CONTROLLER
  ======================================== */

  function submit(intent) {

    const entry =
      entries.get(intent?.operationId);

    if (!entry || entry.intent !== intent) {

      deny("NOTICE_INTENT_NOT_REGISTERED");

    }

    /*
     * Concurrent callers share one result.
     *
     * Existing UNKNOWN outcomes must not
     * trigger another SQL mutation.
     */

    if (entry.promise) {

      return entry.promise;

    }

    entry.promise = Promise.resolve()
      .then(async () => {

        const finish = (stage, extra = {}) => {

          entry.stage = stage;

          return Object.freeze({

            stage,

            requestId: intent.requestId,

            ...extra

          });

        };

        const safeAccount = () => {

          try {

            return getAccount(intent.ownerUid);

          } catch {

            return null;

          }

        };

        const actor = safeAccount();

        const authVersion =
          actor?.authVersion;

        const authorized = () => {

          try {

            const current = safeAccount();

            return (

              isCurrent(intent) === true &&

              current?.blocked === false &&

              current.authVersion === authVersion

            );

          } catch {

            return false;

          }

        };

        if (

          actor?.blocked !== false ||

          typeof authVersion !== "string" ||

          authVersion.length < 1 ||

          authVersion.length > 256 ||

          !authorized()

        ) {

          return finish("BLOCKED", {

            code: "NOTICE_AUTHORITY_DENIED"

          });

        }

        entry.stage = "IN_FLIGHT";

        let result;

        try {

          result = await append({

            actorUid: intent.ownerUid,

            targetUid: intent.ownerUid,

            authVersion,

            eventId: intent.eventId,

            payload: intent.payload,

            assertAuthorized: authorized

          });

        } catch (e) {

          return finish("UNCONFIRMED", {

            code:

              e?.code ===
                "CONTENT_COMMIT_OUTCOME_UNKNOWN"

                ? e.code

                : "NOTICE_WRITE_UNCONFIRMED"

          });

        }

        /* ==================================
           VERIFY ACTUAL COMMIT PROOF
        ================================== */

        if (

          result?.committed !== true ||

          result.ok !== true ||

          result.requestId !== intent.requestId ||

          typeof result.itemKey !== "string" ||

          !/^-?\d+$/.test(result.itemKey) ||

          typeof result.replayed !== "boolean"

        ) {

          return finish("UNCONFIRMED", {

            code: "NOTICE_COMMIT_PROOF_INVALID"

          });

        }

        entry.stage = "COMMITTED";

        let emitted = false;

        let delivery = "SUPPRESSED";

        /*
         * COMMIT and event delivery are
         * separate outcomes.
         *
         * Never reissue a database write
         * because an event failed.
         */

        if (!result.replayed && authorized()) {

          try {

            await emit(
              intent.ownerUid,
              "inbox-new"
            );

            emitted = true;

            delivery = "EMIT_INVOKED";

          } catch {

            delivery = "EMIT_UNCONFIRMED";

          }

        }

        return finish("COMMITTED", {

          itemKey: result.itemKey,

          replayed: result.replayed,

          emitted,

          delivery

        });

      });

    return entry.promise;

  }

  return Object.freeze({

    prepare,

    submit,

    stage: id => entries.get(id)?.stage

  });

}

module.exports = Object.freeze({

  createController

});
