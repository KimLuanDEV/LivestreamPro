"use strict";

/* ==========================================
   LIVESTREAM PRO RUNTIME TRANSACTION ENGINE
   V3.0I.4C.3G.4D.10B.8

   MANIFEST V6 REPOSITORY
   ISOLATED LAB ONLY
========================================== */

const crypto = require("node:crypto");
const { Pool } = require("pg");

const VERSION = "V3.0I.4C.3G.4D.10B.8";

const LAB = "lsp_recovery_lab_v1";

const HOST = "dpg-dc654a0u01pc73b8oirg-a";

const MAX = 9007199254740991n;

const ASSETS = Object.freeze([

  "coins",
  "coin_received",
  "coin_deposit",
  "coin_sent"

]);

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);
    error.code = code;

    throw error;

  }

}

function sha(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}


/* ==========================================
   INPUT VALIDATION
========================================== */

function validateUid(uid) {

  ensure(

    typeof uid === "string" &&

    /^runtime-v6-[a-f0-9]{32}$/.test(uid),

    "SYNTHETIC_UID_REQUIRED"

  );

}

function validateRequestId(id) {

  ensure(

    typeof id === "string" &&

    /^[a-z0-9-]{1,128}$/.test(id),

    "INVALID_REQUEST_ID"

  );

}

function parseAmount(value) {

  ensure(

    typeof value === "string" &&

    /^[1-9][0-9]{0,15}$/.test(value),

    "INVALID_AMOUNT"

  );

  const amount = BigInt(value);

  ensure(

    amount > 0n && amount <= MAX,

    "AMOUNT_OUT_OF_RANGE"

  );

  return amount;

}


/* ==========================================
   ISOLATED CONNECTION POOL
========================================== */

function createLabPool() {

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.RESTORE_URL
  );

  ensure(

    target.hostname === HOST &&

    target.hostname !== production.hostname &&

    decodeURIComponent(target.username) ===
      "lsp_restore_user",

    "UNSAFE_DATABASE_TARGET"

  );

  const pool = new Pool({

    host: HOST,
    port: 5432,
    database: LAB,

    user: "lsp_restore_user",

    password:
      decodeURIComponent(target.password),

    ssl: {
      rejectUnauthorized: false
    },

    max: 4,

    connectionTimeoutMillis: 5000,

    idleTimeoutMillis: 30000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout: 30000,

    application_name:
      "LSP-Runtime-Transaction-V6-Lab"

  });

  pool.on("error", () => {

    console.error(
      "[RUNTIME LAB] IDLE_POOL_CONNECTION_ERROR"
    );

  });

  return pool;

}


/* ==========================================
   ATOMIC TRANSACTION WRAPPER
========================================== */

async function transaction(pool, work) {

  const client = await pool.connect();

  let commitAttempted = false;
  let discard = false;

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL READ COMMITTED"
    );

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const row = identity.rows[0];

    ensure(

      row.db === LAB &&

      row.username === "lsp_restore_user" &&

      row.fsync === "on" &&

      row.tls === true,

      "UNSAFE_TRANSACTION_TARGET"

    );

    const result = await work(client);

    commitAttempted = true;

    await client.query("COMMIT");

    return result;

  } catch (error) {

    if (commitAttempted) {

      discard = true;

      const unknown = new Error(
        "COMMIT_OUTCOME_UNKNOWN"
      );

      unknown.code = "COMMIT_OUTCOME_UNKNOWN";

      throw unknown;

    }

    try {

      await client.query("ROLLBACK");

    } catch {

      discard = true;

    }

    throw error;

  } finally {

    client.release(discard);

  }

}


/* ==========================================
   REQUEST IDEMPOTENCY GUARD
========================================== */

async function lockRequest(
  client,
  scope,
  requestId,
  payloadHash
) {

  const lockKey = JSON.stringify([
    scope,
    requestId
  ]);

  await client.query(`

    SELECT pg_advisory_xact_lock(

      hashtextextended($1, 0)

    )

  `, [lockKey]);

  const result = await client.query(`

    SELECT payload_sha256, receipt

    FROM lsp_runtime.operations

    WHERE actor_scope = $1

    AND request_id = $2

  `, [scope, requestId]);

  if (!result.rowCount) {

    return null;

  }

  const previous = result.rows[0];

  ensure(

    previous.payload_sha256 === payloadHash,

    "REQUEST_PAYLOAD_CONFLICT"

  );

  return {

    reused: true,

    receipt: previous.receipt

  };

}


/* ==========================================
   DETERMINISTIC WALLET LOCK ORDER
========================================== */

async function lockWallets(client, uids) {

  const unique = [...new Set(uids)];

  unique.forEach(validateUid);

  const result = await client.query(`

    SELECT

      uid,

      coins::text,

      coin_received::text,

      coin_deposit::text,

      coin_sent::text,

      revision::text

    FROM lsp_runtime.wallets

    WHERE uid = ANY($1::text[])

    ORDER BY uid COLLATE "C"

    FOR UPDATE

  `, [unique]);

  ensure(

    result.rowCount === unique.length,

    "WALLET_NOT_FOUND"

  );

  return new Map(

    result.rows.map(row => [row.uid, row])

  );

}


/* ==========================================
   PLAN WALLET MUTATION
========================================== */

function planMutation(wallet, asset, delta) {

  ensure(

    ASSETS.includes(asset),

    "INVALID_WALLET_ASSET"

  );

  const before = BigInt(wallet[asset]);

  const after = before + delta;

  const revision = BigInt(wallet.revision) + 1n;

  ensure(after >= 0n, "INSUFFICIENT_BALANCE");

  ensure(

    after <= MAX && revision <= MAX,

    "WALLET_OVERFLOW"

  );

  const entry = {

    uid: wallet.uid,

    asset,

    delta: delta.toString(),

    balanceBefore: before.toString(),

    balanceAfter: after.toString(),

    revision: revision.toString()

  };

  wallet[asset] = after.toString();

  wallet.revision = revision.toString();

  return entry;

}


/* ==========================================
   IMMUTABLE OPERATION RECEIPT
========================================== */

async function insertOperation(
  client,
  operationId,
  scope,
  requestId,
  operationType,
  payloadHash,
  receipt
) {

  await client.query(`

    INSERT INTO lsp_runtime.operations (

      operation_id,
      actor_scope,
      request_id,
      operation_type,
      payload_sha256,
      receipt

    )

    VALUES ($1,$2,$3,$4,$5,$6::jsonb)

  `, [

    operationId,
    scope,
    requestId,
    operationType,
    payloadHash,
    JSON.stringify(receipt)

  ]);

}


/* ==========================================
   APPLY WALLET + LEDGER
========================================== */

async function applyMutation(
  client,
  operationId,
  entry
) {

  ensure(

    ASSETS.includes(entry.asset),

    "INVALID_WALLET_ASSET"

  );

  const previousRevision =

    (BigInt(entry.revision) - 1n).toString();

  const update = await client.query(`

    UPDATE lsp_runtime.wallets

    SET

      ${entry.asset} = $2,

      revision = $3

    WHERE uid = $1

    AND revision = $4

    AND ${entry.asset} = $5

  `, [

    entry.uid,

    entry.balanceAfter,

    entry.revision,

    previousRevision,

    entry.balanceBefore

  ]);

  ensure(

    update.rowCount === 1,

    "WALLET_REVISION_CONFLICT"

  );

  await client.query(`

    INSERT INTO lsp_runtime.ledger (

      uid,
      revision,
      operation_id,
      asset,
      delta,
      balance_before,
      balance_after

    )

    VALUES ($1,$2,$3,$4,$5,$6,$7)

  `, [

    entry.uid,

    entry.revision,

    operationId,

    entry.asset,

    entry.delta,

    entry.balanceBefore,

    entry.balanceAfter

  ]);

}


/* ==========================================
   READ TRANSFER HOLD
========================================== */

async function readHold(
  client,
  uid,
  holdId,
  lock = false
) {

  const result = await client.query(`

    SELECT

      h.uid,

      h.hold_id,

      h.asset,

      h.amount::text,

      h.status,

      h.created_operation_id,

      o.operation_type,

      o.receipt

    FROM lsp_runtime.holds h

    JOIN lsp_runtime.operations o

      ON o.operation_id =
        h.created_operation_id

    WHERE h.uid = $1

    AND h.hold_id = $2

    ${lock ? "FOR UPDATE OF h" : ""}

  `, [uid, holdId]);

  ensure(

    result.rowCount === 1,

    "TRANSFER_HOLD_NOT_FOUND"

  );

  const hold = result.rows[0];

  ensure(

    hold.asset === "coins" &&

    hold.operation_type === "transfer.request" &&

    hold.receipt.fromUid === uid &&

    hold.receipt.holdId === holdId &&

    hold.receipt.amount === hold.amount &&

    hold.receipt.status === "pending",

    "INVALID_TRANSFER_HOLD"

  );

  validateUid(hold.receipt.toUid);

  ensure(

    hold.receipt.toUid !== uid,

    "INVALID_TRANSFER_RECIPIENT"

  );

  return hold;

}


/* ==========================================
   TRANSACTION REPOSITORY
========================================== */

function createRepository(pool) {

  /* ======================================
     READ CURRENT WALLET
  ====================================== */

  async function getWallet(uid) {

    validateUid(uid);

    return transaction(pool, async client => {

      const result = await client.query(`

        SELECT

          uid,

          coins::text,

          coin_received::text,

          coin_deposit::text,

          coin_sent::text,

          revision::text

        FROM lsp_runtime.wallets

        WHERE uid = $1

      `, [uid]);

      ensure(

        result.rowCount === 1,

        "WALLET_NOT_FOUND"

      );

      return result.rows[0];

    });

  }


  /* ======================================
     CREATE TRANSFER REQUEST

     RESERVE SENDER BALANCE
  ====================================== */

  async function requestTransfer(input) {

    const {

      fromUid,
      toUid,
      requestId,
      amount

    } = input;

    validateUid(fromUid);
    validateUid(toUid);

    validateRequestId(requestId);

    ensure(

      fromUid !== toUid,

      "SELF_TRANSFER_NOT_ALLOWED"

    );

    const value = parseAmount(amount);

    const scope = "user:" + fromUid;

    const type = "transfer.request";

    const payloadHash = sha(JSON.stringify([

      type,
      fromUid,
      toUid,
      requestId,
      amount

    ]));

    return transaction(pool, async client => {

      const existing = await lockRequest(

        client,
        scope,
        requestId,
        payloadHash

      );

      if (existing) return existing;

      const wallets = await lockWallets(

        client,

        [fromUid, toUid]

      );

      const sender = wallets.get(fromUid);

      const operationId = crypto.randomUUID();

      const entry = planMutation(

        sender,

        "coins",

        -value

      );

      const receipt = {

        operationId,

        requestId,

        holdId: requestId,

        fromUid,

        toUid,

        amount,

        status: "pending",

        entries: [entry]

      };

      await insertOperation(

        client,

        operationId,

        scope,

        requestId,

        type,

        payloadHash,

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

        VALUES ($1,$2,'coins',$3,'reserved',$4)

      `, [

        fromUid,

        requestId,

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


  /* ======================================
     APPROVE OR REJECT TRANSFER

     AUTHORIZATION MUST BE IMPLEMENTED
     BY THE FUTURE SERVER INTEGRATION
  ====================================== */

  async function decideTransfer(input) {

    const {

      actorUid,
      fromUid,
      holdId,
      requestId,
      action

    } = input;

    /*
     * Only a synthetic lab administrator
     * is accepted by this version.
     */

    ensure(

      actorUid === "runtime-lab-admin",

      "LAB_ADMIN_REQUIRED"

    );

    validateUid(fromUid);
    validateRequestId(holdId);
    validateRequestId(requestId);

    ensure(

      ["approve", "reject"].includes(action),

      "INVALID_TRANSFER_ACTION"

    );

    const scope = "admin:" + actorUid;

    const type = "transfer." + action;

    const payloadHash = sha(JSON.stringify([

      type,

      actorUid,

      fromUid,

      holdId,

      requestId

    ]));

    return transaction(pool, async client => {

      const existing = await lockRequest(

        client,

        scope,

        requestId,

        payloadHash

      );

      if (existing) return existing;

      const initial = await readHold(

        client,

        fromUid,

        holdId

      );

      const toUid = initial.receipt.toUid;

      const wallets = await lockWallets(

        client,

        [fromUid, toUid]

      );

      const hold = await readHold(

        client,

        fromUid,

        holdId,

        true

      );

      ensure(

        hold.created_operation_id ===

          initial.created_operation_id &&

        hold.receipt.toUid === toUid,

        "TRANSFER_HOLD_CHANGED"

      );

      ensure(

        hold.status === "reserved",

        "HOLD_ALREADY_TERMINAL"

      );

      const value = parseAmount(hold.amount);

      const sender = wallets.get(fromUid);

      const recipient = wallets.get(toUid);

      const operationId = crypto.randomUUID();

      const entries = [];

      let holdStatus;
      let transferStatus;

      if (action === "approve") {

        entries.push(

          planMutation(

            sender,

            "coin_sent",

            value

          )

        );

        entries.push(

          planMutation(

            recipient,

            "coins",

            value

          )

        );

        holdStatus = "finalized";

        transferStatus = "approved";

      } else {

        entries.push(

          planMutation(

            sender,

            "coins",

            value

          )

        );

        holdStatus = "released";

        transferStatus = "rejected";

      }

      const receipt = {

        operationId,

        requestId,

        holdId,

        fromUid,

        toUid,

        amount: hold.amount,

        status: transferStatus,

        entries

      };

      await insertOperation(

        client,

        operationId,

        scope,

        requestId,

        type,

        payloadHash,

        receipt

      );

      for (const entry of entries) {

        await applyMutation(

          client,

          operationId,

          entry

        );

      }

      const update = await client.query(`

        UPDATE lsp_runtime.holds

        SET

          status = $3,

          terminal_operation_id = $4,

          updated_at = clock_timestamp()

        WHERE uid = $1

        AND hold_id = $2

        AND status = 'reserved'

      `, [

        fromUid,

        holdId,

        holdStatus,

        operationId

      ]);

      ensure(

        update.rowCount === 1,

        "HOLD_TRANSITION_FAILED"

      );

      return {

        reused: false,

        receipt

      };

    });

  }

  return Object.freeze({

    getWallet,

    requestTransfer,

    decideTransfer

  });

}


module.exports = Object.freeze({

  VERSION,

  createLabPool,

  transaction,

  createRepository

});