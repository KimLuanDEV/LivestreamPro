"use strict";

/* ==========================================
   LIVESTREAM PRO DIAMOND TRANSFER ADAPTER

   V3.0I.4C.3G.4D.10B.10

   PERSISTENT REQUEST ID
   SQL TRANSFER LIFECYCLE
========================================== */

const crypto = require("node:crypto");

const VERSION = "V3.0I.4C.3G.4D.10B.10";

const MAX = Number.MAX_SAFE_INTEGER;

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}


/* ==========================================
   STABLE CLIENT REQUEST ID
========================================== */

function transferId(fromUid, requestId) {

  ensure(

    typeof fromUid === "string" &&

    fromUid.length > 0 &&

    fromUid.length <= 128,

    "INVALID_SENDER_UID"

  );

  ensure(

    typeof requestId === "string" &&

    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
      .test(requestId),

    "INVALID_TRANSFER_REQUEST_ID"

  );

  const digest = crypto

    .createHash("sha256")

    .update(JSON.stringify([

      "diamond-transfer-v1",

      fromUid,

      requestId.toLowerCase()

    ]))

    .digest("hex");

  return "transfer-" + digest;

}


/* ==========================================
   VALIDATE PERSISTENT TRANSFER ID
========================================== */

function validateTransferId(id) {

  ensure(

    typeof id === "string" &&

    /^transfer-[a-f0-9]{64}$/.test(id),

    "INVALID_TRANSFER_ID"

  );

}


/* ==========================================
   TRANSFER ADAPTER
========================================== */

function createAdapter(repo) {

  ensure(

    repo &&

    typeof repo.requestTransfer === "function" &&

    typeof repo.decideTransfer === "function" &&

    typeof repo.findTransfer === "function" &&

    typeof repo.listTransfers === "function",

    "INVALID_TRANSFER_REPOSITORY"

  );


  /* ======================================
     SUBMIT VERIFIED TRANSFER REQUEST
  ====================================== */

  async function submit(input) {

    const {

      fromUid,

      toUid,

      clientRequestId,

      amount

    } = input;

    ensure(

      typeof toUid === "string" &&

      toUid.length > 0 &&

      toUid !== fromUid,

      "INVALID_RECIPIENT"

    );

    ensure(

      Number.isSafeInteger(amount) &&

      amount > 0 &&

      amount <= MAX,

      "INVALID_TRANSFER_AMOUNT"

    );

    const id = transferId(

      fromUid,

      clientRequestId

    );

    const result = await repo.requestTransfer({

      fromUid,

      toUid,

      requestId: id,

      amount: String(amount)

    });

    /*
     * Read current state rather than
     * returning a potentially old receipt.
     *
     * A repeated request may already have
     * been approved or rejected.
     */

    const current = await repo.findTransfer(id);

    ensure(

      current &&

      current.fromUid === fromUid &&

      current.toUid === toUid &&

      current.amount === amount,

      "TRANSFER_STATE_UNAVAILABLE"

    );

    return {

      ok: true,

      id,

      status: current.status,

      reused: result.reused === true,

      request: current

    };

  }


  /* ======================================
     APPROVE OR REJECT

     actorUid must come from verified
     server-side authorization.
  ====================================== */

  async function decide(input) {

    const {

      actorUid,

      id,

      action

    } = input;

    validateTransferId(id);

    ensure(

      typeof actorUid === "string" &&
      actorUid.length > 0,

      "ADMIN_REQUIRED"

    );

    ensure(

      ["approve", "reject"].includes(action),

      "INVALID_TRANSFER_ACTION"

    );

    const current = await repo.findTransfer(id);

    ensure(

      current,

      "TRANSFER_HOLD_NOT_FOUND"

    );

    const result = await repo.decideTransfer({

      actorUid,

      fromUid: current.fromUid,

      holdId: id,

      requestId: "decision-" + id,

      action

    });

    const updated = await repo.findTransfer(id);

    ensure(

      updated &&

      updated.status === (

        action === "approve"

          ? "approved"

          : "rejected"

      ),

      "TRANSFER_STATE_UNAVAILABLE"

    );

    return {

      ok: true,

      id,

      status: updated.status,

      reused: result.reused === true,

      request: updated

    };

  }


  /* ======================================
     ADMIN TRANSFER REQUEST LIST
  ====================================== */

  async function listAdmin(limit = 100) {

    return repo.listTransfers({

      limit

    });

  }


  /* ======================================
     AUTO APPROVAL CANDIDATES
  ====================================== */

  async function listPending(
    beforeMs,
    limit = 50
  ) {

    return repo.listTransfers({

      pendingOnly: true,

      beforeMs,

      limit

    });

  }


  /* ======================================
     USER TRANSFER HISTORY
  ====================================== */

  async function listHistory(uid, limit = 100) {

    ensure(

      typeof uid === "string" &&
      uid.length > 0,

      "AUTHENTICATION_REQUIRED"

    );

    const result = await repo.listTransfers({

      uid,

      limit

    });

    return {

      hasMore: result.hasMore,

      history: result.items.map(row => ({

        id: row.id,

        type:
          row.fromUid === uid
            ? "send"
            : "receive",

        uid:
          row.fromUid === uid
            ? row.toUid
            : row.fromUid,

        amount: row.amount,

        status: row.status,

        time:
          row.processedAt ||
          row.createdAt,

        processedAt: row.processedAt,

        note: row.note || ""

      }))

    };

  }

  return Object.freeze({

    submit,

    decide,

    listAdmin,

    listPending,

    listHistory

  });

}


module.exports = Object.freeze({

  VERSION,

  transferId,

  createAdapter

});