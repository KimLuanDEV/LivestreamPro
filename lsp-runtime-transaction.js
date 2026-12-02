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

async function runTransaction(pool, work, target) {

  const client = await pool.connect();

  let commitAttempted = false;
  let discard = false;

  try {

await client.query(

  target.readOnly === true

    ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    : "BEGIN ISOLATION LEVEL READ COMMITTED"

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

    row.db === target.database &&

row.username === target.username &&

      row.fsync === "on" &&

      row.tls === true,

      "UNSAFE_TRANSACTION_TARGET"

    );

    const result = await work(client);

commitAttempted = true;

const commit = await client.query("COMMIT");

ensure(
  commit.command === "COMMIT",
  "TRANSACTION_COMMIT_NOT_CONFIRMED"
);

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
   ORIGINAL LAB TRANSACTION WRAPPER
========================================== */

function transaction(pool, work) {

  return runTransaction(pool, work, {

    database: LAB,

    username: "lsp_restore_user"

  });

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

async function lockWallets(
  client,
  uids,
  checkUid = validateUid
) {

  const unique = [...new Set(uids)];

  unique.forEach(checkUid);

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
  lock = false,
  checkUid = validateUid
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

  checkUid(hold.receipt.toUid);

  ensure(

    hold.receipt.toUid !== uid,

    "INVALID_TRANSFER_RECIPIENT"

  );

  return hold;

}


/* ==========================================
   TRANSACTION REPOSITORY
========================================== */
/* ==========================================
   SHARED TRANSACTION REPOSITORY
========================================== */

function createRepositoryCore(pool, policy) {

  const validateUid = policy.validateUid;


  /* FINANCIAL ACCOUNT AUTHORIZATION V22.0B.2 */

async function lockFinancialActor(client, uid, input) {

  const required =
    policy.requireTransferAuthorization === true;

  const check = input.assertAuthorized;

  if (!required && check === undefined) {
    return async () => {};
  }

  ensure(
    typeof check === "function",
    "FINANCIAL_AUTH_REQUIRED"
  );

  await client.query(`

    SELECT pg_advisory_xact_lock(
      hashtextextended($1, 0)
    )

  `, ["lsp-account-lifecycle:" + uid]);

  const recheck = async () => {

    ensure(
      await check(client, uid) === true,
      "FINANCIAL_AUTH_DENIED"
    );

  };

  await recheck();

  return recheck;

}




  const transaction = (_pool, work) =>
    policy.run(work);


  /* ==========================================
   MARKET TRANSACTION ENGINE V21F.8B
========================================== */

/* ==========================================
   SPIRIT BEAST RUNTIME V21F.9B
========================================== */

const spiritRuntime =

  policy.spiritRuntimeEnabled === true

    ? require("./lsp-spirit-runtime")
        .createSpiritRuntime({

          run: work => policy.run(work),

          sha,

          validateUid,

          lockRequest,

          lockWallets: (client, uids) =>

            lockWallets(
              client,
              uids,
              validateUid
            ),

          planMutation,

          insertOperation,

          applyMutation

        })

    : null;
    

const marketRuntime =

  policy.marketRuntimeEnabled === true

    ? require("./lsp-market-runtime")
        .createMarketRuntime({

          run: work => policy.run(work),

          sha,

          validateUid,

          lockRequest,

          lockWallets: (client, uids) =>

            lockWallets(
              client,
              uids,
              validateUid
            ),

          planMutation,

          insertOperation,

          applyMutation

        })

    : null;


/* ==========================================
   PRODUCTION GAME RECOVERY V21F.10C.1
========================================== */

const gameRecovery =

  policy.productionGameRecoveryEnabled === true

    ? require("./lsp-game-runtime")
        .createGameRecoveryReader({

          run: work => policy.run(
            work,
            { readOnly: true }
          )

        })

    : null;


    /* ==========================================
   PRODUCTION GAME RECOVERY WRITER
   V21F.10C.2
========================================== */

const gameRecoveryWriter =

  policy.productionGameRecoveryWriterEnabled === true

    ? require("./lsp-game-runtime")
        .createGameRuntime({

          recoveryOnly: true,

          run: work => policy.run(work),

          sha,

          validateUid,

          parseAmount,

          lockRequest,

          lockWallets: (client, uids) =>

            lockWallets(
              client,
              uids,
              validateUid
            ),

          planMutation,

          insertOperation,

          applyMutation

        })

    : null;




    /* ==========================================
   PRODUCTION DTP REPOSITORY V21F.10D.1
========================================== */

const dtpRuntime =

  policy.productionDtpEnabled === true

    ? require("./lsp-game-runtime")
        .createGameRuntime({

          productionDtp: true,

run: work => policy.run(work),

runRead: work => policy.run(
  work,
  { readOnly: true }
),

          sha,

          validateUid,

          parseAmount,

          lockRequest,

          lockWallets: (client, uids) =>

            lockWallets(
              client,
              uids,
              validateUid
            ),

          planMutation,

          insertOperation,

          applyMutation

        })

    : null;

/* ==========================================
   PERSISTENT GAME RUNTIME — LAB ONLY
========================================== */

const gameRuntime =

  policy.labGameEnabled === true

    ? require("./lsp-game-runtime")
        .createGameRuntime({

          run: work => policy.run(work),

          sha,

          validateUid,

          parseAmount,

          lockRequest,

          lockWallets: (client, uids) =>

            lockWallets(
              client,
              uids,
              validateUid
            ),

          planMutation,

          insertOperation,

          applyMutation

        })

    : null;

  /* ======================================
     READ CURRENT WALLET
  ====================================== */


  /* ==========================================
   PERSISTENT PK SETTLEMENT ENGINE V1.0

   V3.0I.4C.3G.4D.10B.16
========================================== */

function assertPkLabEnabled() {

  ensure(

    policy.labPkEnabled === true ||

    (
      policy.productionPkEnabled === true &&
      policy.requireLiveGiftAuthorization === true
    ),

    "PK_RUNTIME_NOT_ACTIVATED"

  );

}

function validatePkRoundId(id) {
  ensure(
    typeof id === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(id),
    "INVALID_PK_ROUND_ID"
  );
}

function pkScope(id) {
  return "pk:round:" + id;
}

/* Database clock is authoritative */

async function pkDatabaseNow(client) {
  const result = await client.query(`
    SELECT FLOOR(
      EXTRACT(EPOCH FROM clock_timestamp()) * 1000
    )::bigint::text AS now
  `);

  return Number(result.rows[0].now);
}

/* Same lock for open, gift and settlement */

async function lockPkRound(client, id) {
  await client.query(`
    SELECT pg_advisory_xact_lock(
      hashtextextended($1, 0)
    )
  `, [
    JSON.stringify([pkScope(id), "open"])
  ]);
}

async function readPkRound(client, id) {
  const result = await client.query(`
    SELECT request_id, receipt
    FROM lsp_runtime.operations
    WHERE actor_scope = $1
      AND request_id IN ('open', 'settle')
  `, [pkScope(id)]);

  const opened = result.rows.find(
    row => row.request_id === "open"
  )?.receipt;

  const settled = result.rows.find(
    row => row.request_id === "settle"
  )?.receipt;

  ensure(opened, "PK_ROUND_NOT_FOUND");

  return {
    opened,
    settled: settled || null
  };
}


/* ==========================================
   OPEN PERSISTENT PK ROUND
========================================== */

/* ==========================================
   PK PARTICIPANT LOCK V2.0
========================================== */

async function lockPkParticipants(client, hosts, rooms) {

  const keys = [...new Set([
    ...hosts.map(uid =>
      JSON.stringify(["pk-host-v2", uid])
    ),
    ...rooms.map(id =>
      JSON.stringify(["pk-room-v2", id])
    )
  ])].sort();

  for (const key of keys) {

    await client.query(`
      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )
    `, [key]);

  }

}

async function assertPkParticipantsFree(
  client, hosts, rooms
) {

  const found = await client.query(`

    SELECT o.operation_id
    FROM lsp_runtime.operations o

    WHERE o.operation_type = 'pk.round.open'

      AND (
        o.receipt->'hosts' ?| $1::text[]
        OR
        o.receipt->'rooms' ?| $2::text[]
      )

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_runtime.operations t
        WHERE t.actor_scope = o.actor_scope
          AND t.request_id = 'settle'
      )

    LIMIT 1

  `, [hosts, rooms]);

  ensure(
    found.rowCount === 0,
    "PK_PARTICIPANT_BUSY"
  );

}


async function openPkRound(input) {

  assertPkLabEnabled();

const {

  roundId,
  hosts,
  rooms,
  sessions,
  durationMs,
  assertAuthorized

} = input;

const production =
  policy.productionPkEnabled === true;

if (production) {

  ensure(
    typeof assertAuthorized === "function",
    "PK_AUTHORIZATION_REQUIRED"
  );

}

  validatePkRoundId(roundId);

  for (const items of [hosts, rooms, sessions]) {
    ensure(
      Array.isArray(items) && items.length === 2,
      "INVALID_PK_PARTICIPANTS"
    );
  }

  hosts.forEach(validateUid);

  ensure(
    hosts[0] !== hosts[1] &&
    rooms[0] !== rooms[1],
    "INVALID_PK_PARTICIPANTS"
  );

  ensure(
    rooms.every(room =>
      typeof room === "string" &&
      room.length > 0 &&
      room.length <= 128
    ),
    "INVALID_PK_ROOM"
  );

  ensure(
    sessions.every(session =>
      typeof session === "string" &&
      /^[0-9]{1,16}$/.test(session)
    ),
    "INVALID_PK_SESSION"
  );

  ensure(
    Number.isSafeInteger(durationMs) &&
    durationMs >= 1000 &&
    durationMs <= 3600000,
    "INVALID_PK_DURATION"
  );

  const type = "pk.round.open";
  const scope = pkScope(roundId);

  const payloadHash = sha(JSON.stringify([
    type,
    roundId,
    hosts,
    rooms,
    sessions,
    durationMs
  ]));

  return transaction(pool, async client => {

    /* ==========================================
   PK PRODUCTION LIFECYCLE GUARD
   V21F.7D.1
========================================== */

if (production) {

  const accounts = [...hosts].sort(
    (a, b) => Buffer.compare(
      Buffer.from(a),
      Buffer.from(b)
    )
  );

  for (const uid of accounts) {

    await client.query(`

      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )

    `, ["lsp-account-lifecycle:" + uid]);

  }

  ensure(
    await assertAuthorized() === true,
    "PK_AUTHORIZATION_DENIED"
  );

}


await lockPkParticipants(
  client,
  hosts,
  rooms
);

    const previous = await lockRequest(
      client,
      scope,
      "open",
      payloadHash
    );

    if (previous) return previous;


    await assertPkParticipantsFree(
  client,
  hosts,
  rooms
);

    await lockWallets(
      client,
      hosts,
      validateUid
    );

    const startAt = await pkDatabaseNow(client);

    const operationId = crypto.randomUUID();

    const receipt = {
      operationId,
      roundId,
      hosts,
      rooms,
      sessions,
      startAt,
      endAt: startAt + durationMs,
      status: "playing",
      entries: []
    };

    await insertOperation(
      client,
      operationId,
      scope,
      "open",
      type,
      payloadHash,
      receipt
    );

    if (production) {

  ensure(
    await assertAuthorized() === true,
    "PK_AUTHORIZATION_DENIED"
  );

}


    return {
      reused: false,
      receipt
    };

  });

}


/* ==========================================
   VERIFY GIFT BELONGS TO THIS PK ROUND

   Caller must already hold PK round lock.
========================================== */

async function verifyPkGift(client, input) {

  const state = await readPkRound(
    client,
    input.pkRoundId
  );

  ensure(
    !state.settled,
    "PK_ROUND_ALREADY_SETTLED"
  );

  const round = state.opened;

  const index = round.rooms.indexOf(
    input.roomId
  );

  ensure(
    index >= 0 &&
    round.hosts[index] === input.toUid &&
    round.sessions[index] === input.liveSession,
    "PK_GIFT_PARTICIPANT_MISMATCH"
  );

  const now = await pkDatabaseNow(client);

  ensure(
    now >= round.startAt &&
    now < round.endAt,
    "PK_ROUND_EXPIRED"
  );

  return now;

}


/* ==========================================
   CALCULATE SCORE FROM COMMITTED GIFTS
========================================== */

async function calculatePkScores(client, round) {

  const result = await client.query(`
    SELECT
      receipt->>'roomId' AS room_id,
      SUM(
        (receipt->>'amount')::numeric
      )::text AS total

    FROM lsp_runtime.operations

    WHERE operation_type = 'gift.live.send'

      AND receipt->>'source' = 'sfu'

      AND receipt->>'pkRoundId' = $1

    GROUP BY receipt->>'roomId'
  `, [round.roundId]);

  const scores = [0n, 0n];

  for (const row of result.rows) {

    const index = round.rooms.indexOf(
      row.room_id
    );

    ensure(
      index >= 0,
      "PK_SCORE_INTEGRITY_ERROR"
    );

    scores[index] = BigInt(row.total);

  }

  return scores;

}


/* ==========================================
   READ CURRENT OR FINAL PK RESULT
========================================== */

async function getPkRound(roundId) {

  assertPkLabEnabled();

  validatePkRoundId(roundId);

  return transaction(pool, async client => {

    await lockPkRound(client, roundId);

    const state = await readPkRound(
      client,
      roundId
    );

    if (state.settled) {
      return state.settled;
    }

    const scores = await calculatePkScores(
      client,
      state.opened
    );

    return {
      ...state.opened,
      scores: scores.map(String)
    };

  });

}


/* ==========================================
   ATOMIC PK ROUND SETTLEMENT
========================================== */

async function settlePkRound(roundId) {

  return finishPkRound(
    roundId,
    "timeout"
  );

}

async function cancelPkRound(roundId, reason) {

  ensure(
    [
      "host_stopped",
      "host_disconnected",
      "server_restart",
      "open_aborted"
    ].includes(reason),

    "INVALID_PK_CANCEL_REASON"
  );

  return finishPkRound(
    roundId,
    reason
  );

}

async function finishPkRound(roundId, reason) {

  assertPkLabEnabled();

  validatePkRoundId(roundId);

  return transaction(pool, async client => {

    await lockPkRound(client, roundId);

    const state = await readPkRound(
      client,
      roundId
    );

    if (state.settled) {

      return {
        reused: true,
        receipt: state.settled
      };

    }

    const round = state.opened;

    const now = await pkDatabaseNow(client);

ensure(
  reason !== "timeout" ||
  now >= round.endAt,

  "PK_ROUND_STILL_PLAYING"
);

const cancelled = now < round.endAt;

const finalReason = cancelled
  ? reason
  : "timeout";

    const scores = await calculatePkScores(
      client,
      round
    );

    const [a, b] = scores;

const winnerRoom =
  cancelled || a === b
    ? null
    : round.rooms[a > b ? 0 : 1];

    const operationId = crypto.randomUUID();

    const receipt = {
      operationId,
      roundId,
      hosts: round.hosts,
      rooms: round.rooms,
      sessions: round.sessions,
      startAt: round.startAt,
      endAt: round.endAt,
      settledAt: now,
      status: cancelled
  ? "cancelled"
  : "finished",

reason: finalReason,
      scores: scores.map(String),
      winnerRoom,
      entries: []
    };

    await insertOperation(
      client,
      operationId,
      pkScope(roundId),
      "settle",
      "pk.round.settle",
      sha(JSON.stringify([
        "pk.round.settle",
        roundId
      ])),
      receipt
    );

    return {
      reused: false,
      receipt
    };

  });

}


/* ==========================================
   PK SESSION RECOVERY REPOSITORY
========================================== */

async function listUnsettledPkRounds(
  limit = 100
) {

  assertPkLabEnabled();

  ensure(
    Number.isSafeInteger(limit) &&
    limit >= 1 &&
    limit <= 500,

    "INVALID_PK_RECOVERY_LIMIT"
  );

  return transaction(pool, async client => {

    const result = await client.query(`

      SELECT o.receipt

      FROM lsp_runtime.operations o

      WHERE o.operation_type = 'pk.round.open'

        AND NOT EXISTS (
          SELECT 1
          FROM lsp_runtime.operations t
          WHERE t.actor_scope = o.actor_scope
            AND t.request_id = 'settle'
        )

      ORDER BY o.created_at, o.operation_id

      LIMIT $1

    `, [limit]);

    return result.rows.map(
      row => row.receipt
    );

  });

}



async function findActivePkForGift(
  client,
  roomId
) {

  const result = await client.query(`

    SELECT
      o.receipt->>'roundId' AS id

    FROM lsp_runtime.operations o

    WHERE o.operation_type = 'pk.round.open'

      AND o.receipt->'rooms' ? $1::text

      AND (o.receipt->>'endAt')::bigint >
        FLOOR(
          EXTRACT(EPOCH FROM clock_timestamp()) * 1000
        )::bigint

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_runtime.operations t
        WHERE t.actor_scope = o.actor_scope
          AND t.request_id = 'settle'
      )

    LIMIT 2

  `, [roomId]);

  ensure(
    result.rowCount <= 1,
    "AMBIGUOUS_PK_ROUND"
  );

  return result.rows[0]?.id || null;

}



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
  amount,
  assertAuthorized

} = input;

const production =
  policy.requireTransferAuthorization === true;

if (production) {

  ensure(
    typeof assertAuthorized === "function",
    "TRANSFER_AUTHORIZATION_REQUIRED"
  );

  ensure(
    /^transfer-[a-f0-9]{64}$/.test(requestId),
    "INVALID_TRANSFER_REQUEST_ID"
  );

}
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

      /* ==========================================
   TRANSFER AUTHORITY & HISTORICAL REPLAY
   V21F.6B
========================================== */

if (production) {

  // Coordinate with password change,
  // security code change and account closure.

  const accounts = [fromUid, toUid].sort(
    (a, b) => Buffer.compare(
      Buffer.from(a),
      Buffer.from(b)
    )
  );

  for (const uid of accounts) {

    await client.query(`
      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )
    `, ["lsp-account-lifecycle:" + uid]);

  }

  ensure(
    await assertAuthorized() === true,
    "TRANSFER_AUTHORIZATION_DENIED"
  );

  /* Check migrated historical requests */

  const archive = await client.query(`

    SELECT receipt

    FROM lsp_runtime.operations

    WHERE actor_scope = $1

      AND request_id = 'transfer-history-v1'

      AND operation_type = 'legacy.transfer.archive'

  `, ["archive:transfer:" + fromUid]);

  ensure(
    archive.rowCount <= 1,
    "INVALID_TRANSFER_ARCHIVE"
  );

  if (archive.rowCount === 1) {

    const record = archive.rows[0].receipt;

    ensure(

      record.ownerUid === fromUid &&

      record.legacyImported === true &&

      record.openingBalanceIncluded === true &&

      Array.isArray(record.transferRequests),

      "INVALID_TRANSFER_ARCHIVE"

    );

    const matches =
      record.transferRequests.filter(
        item => item.id === requestId
      );

    ensure(
      matches.length <= 1,
      "DUPLICATE_ARCHIVED_TRANSFER"
    );

    if (matches.length === 1) {

      const previous = matches[0];

      ensure(

        previous.fromUid === fromUid &&

        previous.toUid === toUid &&

        String(previous.amount) === amount,

        "REQUEST_PAYLOAD_CONFLICT"

      );

      ensure(

        ["approved", "rejected"]
          .includes(previous.status),

        "INVALID_ARCHIVED_TRANSFER_STATUS"

      );

      return {

        reused: true,

        historical: true,

        receipt: {

          requestId,

          holdId: requestId,

          fromUid,

          toUid,

          amount,

          status: previous.status

        }

      };

    }

  }

}

      const existing = await lockRequest(

        client,
        scope,
        requestId,
        payloadHash

      );

      if (existing) return existing;

const wallets = await lockWallets(

  client,

  [fromUid, toUid],

  validateUid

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

      if (production) {

  ensure(
    await assertAuthorized() === true,
    "TRANSFER_AUTHORIZATION_DENIED"
  );

}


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

policy.validateActor(actorUid);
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

  holdId,

  false,

  validateUid

);

      const toUid = initial.receipt.toUid;

const wallets = await lockWallets(

  client,

  [fromUid, toUid],

  validateUid

);

const hold = await readHold(

  client,

  fromUid,

  holdId,

  true,

  validateUid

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



/* ==========================================
   LIVESTREAM GIFT TRANSACTION ENGINE V1.0

   SFU + LINKED LIVE
========================================== */

/* ==========================================
   DIAMOND CONVERSION ENGINE V1.0
========================================== */


/* ==========================================
   DURABLE SFU GIFT STATISTICS
========================================== */

async function getSfuGiftSummary(input) {

  const {
    hostUid,
    roomId,
    liveSession,
    dayTs
  } = input;

  validateUid(hostUid);

  ensure(
    typeof roomId === "string" &&
    roomId.length > 0 &&
    roomId.length <= 128 &&
    typeof liveSession === "string" &&
    /^[0-9]{1,16}$/.test(liveSession) &&
    Number.isSafeInteger(dayTs) &&
    dayTs >= 0,
    "INVALID_GIFT_SUMMARY_FILTER"
  );

  return transaction(pool, async client => {

    const result = await client.query(`

      WITH gifts AS (

        SELECT

          receipt->>'fromUid' AS uid,

          (receipt->>'amount')::numeric AS amount,

          (
            receipt->>'roomId' = $2
            AND receipt->>'liveSession' = $3
          ) AS in_room,

          (
            (receipt->>'createdAt')::bigint >= $4::bigint
            AND
            (receipt->>'createdAt')::bigint <
              $4::bigint + 86400000
          ) AS in_day

        FROM lsp_runtime.operations

        WHERE operation_type = 'gift.live.send'

        AND receipt->>'source' = 'sfu'

        AND receipt->>'toUid' = $1

      )

      SELECT

        uid,

        COALESCE(
          SUM(amount) FILTER (WHERE in_room),
          0
        )::text AS room_amount,

        COALESCE(
          SUM(amount) FILTER (WHERE in_day),
          0
        )::text AS daily_amount

      FROM gifts

      WHERE in_room OR in_day

      GROUP BY uid

    `, [
      hostUid,
      roomId,
      liveSession,
      dayTs
    ]);

    function safeAmount(value) {

      const n = Number(value);

      ensure(
        Number.isSafeInteger(n) && n >= 0,
        "GIFT_SUMMARY_OVERFLOW"
      );

      return n;

    }

    const room = [];
    const daily = [];

    for (const row of result.rows) {

      const roomAmount =
        safeAmount(row.room_amount);

      const dailyAmount =
        safeAmount(row.daily_amount);

      if (roomAmount > 0) {
        room.push({
          uid: row.uid,
          amount: roomAmount
        });
      }

      if (dailyAmount > 0) {
        daily.push({
          uid: row.uid,
          amount: dailyAmount
        });
      }

    }

    const totalCoins = room.reduce(
      (sum, row) => sum + BigInt(row.amount),
      0n
    );

    ensure(
      totalCoins <= MAX,
      "GIFT_SUMMARY_OVERFLOW"
    );

    return {
      dayTs,
      room,
      daily,
      totalCoins: Number(totalCoins)
    };

  });

}


async function convertDiamonds(input) {

  const { uid, amount, requestId } = input;

  validateUid(uid);

  ensure(
    typeof requestId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(requestId),
    "INVALID_CONVERSION_REQUEST_ID"
  );

  const value = parseAmount(amount);

  ensure(
    value <= 1000000000n,
    "INVALID_CONVERSION_AMOUNT"
  );

  const received = value * 75n / 100n;

  const fee = value - received;

  ensure(
    received > 0n,
    "INVALID_CONVERSION_AMOUNT"
  );

  const id = requestId.toLowerCase();
  const scope = "convert:user:" + uid;
  const type = "wallet.convert";

  const payloadHash = sha(JSON.stringify([
    type,
    uid,
    id,
    amount,
    75
  ]));

  return transaction(pool, async client => {

    const recheck =
  await lockFinancialActor(client, uid, input);



    const previous = await lockRequest(
      client, scope, id, payloadHash
    );

   if (previous) {

  await recheck();

  return previous;

}

    const wallets = await lockWallets(
      client,
      [uid],
      validateUid
    );

    const wallet = wallets.get(uid);

    const operationId = crypto.randomUUID();

    const entries = [
      planMutation(
        wallet,
        "coin_received",
        -value
      ),
      planMutation(
        wallet,
        "coins",
        received
      )
    ];

    const receipt = {
      operationId,
      requestId: id,
      uid,
      amount,
      received: received.toString(),
      fee: fee.toString(),
      conversionRate: 75,
      status: "completed",
      createdAt: Date.now(),
      entries
    };

    await insertOperation(
      client,
      operationId,
      scope,
      id,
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

await recheck();

return {
  reused: false,
  receipt
};

  });

}


async function sendLiveGift(input) {

  const {

    fromUid,

    toUid,

    requestId,

    source,

    roomId,

    giftId,

quantity,

unitCost,

liveSession = null,

pkRoundId = null,

autoPk = false,

assertAuthorized

} = input;

const production =
  policy.requireLiveGiftAuthorization === true;

if (production) {

  ensure(
    typeof assertAuthorized === "function",
    "GIFT_AUTHORIZATION_REQUIRED"
  );

}

  validateUid(fromUid);
  validateUid(toUid);

  ensure(

    fromUid !== toUid,

    "SELF_GIFT_NOT_ALLOWED"

  );

  ensure(

    typeof requestId === "string" &&

    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
      .test(requestId),

    "INVALID_GIFT_REQUEST_ID"

  );

  ensure(

    ["sfu", "linked-live"].includes(source),

    "INVALID_GIFT_SOURCE"

  );

  ensure(

    typeof roomId === "string" &&

    roomId.length > 0 &&

    roomId.length <= 128,

    "INVALID_GIFT_ROOM"

  );

  ensure(

    typeof giftId === "string" &&

    giftId.length > 0 &&

    giftId.length <= 128,

    "INVALID_GIFT_ID"

  );

  ensure(

    [1, 5, 10, 20, 50].includes(quantity),

    "INVALID_GIFT_QUANTITY"

  );


  ensure(
  liveSession === null ||
  (
    typeof liveSession === "string" &&
    /^[0-9]{1,16}$/.test(liveSession)
  ),
  "INVALID_GIFT_SESSION"
);




ensure(
  typeof autoPk === "boolean",
  "INVALID_PK_AUTO_MODE"
);

if (autoPk) {

  assertPkLabEnabled();

  ensure(
    source === "sfu" &&
    liveSession !== null &&
    pkRoundId === null,

    "INVALID_PK_AUTO_MODE"
  );

}

/* Optional PK round participation */

if (pkRoundId !== null) {

  assertPkLabEnabled();

  validatePkRoundId(pkRoundId);

  ensure(
    source === "sfu" &&
    liveSession !== null,
    "INVALID_PK_GIFT_SOURCE"
  );

}

  const price = parseAmount(unitCost);

  const value = price * BigInt(quantity);

  ensure(

    value <= Number.MAX_SAFE_INTEGER,

    "GIFT_AMOUNT_OVERFLOW"

  );

  const id = requestId.toLowerCase();

  const scope = "gift:user:" + fromUid;

  const type = "gift.live.send";

  const payloadHash = sha(

    JSON.stringify([

      type,

      fromUid,

      toUid,

      source,

      roomId,

      giftId,

quantity,

unitCost,

...(liveSession === null ? [] : [liveSession]),

...(pkRoundId === null
  ? []
  : [{ pkRoundId }]),

...(autoPk ? [{ autoPk: true }] : [])


    ])

  );

  return transaction(pool, async client => {


/* ==========================================
   LIVE GIFT ACCOUNT LIFECYCLE GUARD
========================================== */

if (production) {

  const accounts = [fromUid, toUid].sort(
    (a, b) => Buffer.compare(
      Buffer.from(a),
      Buffer.from(b)
    )
  );

  for (const uid of accounts) {

    await client.query(`
      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )
    `, ["lsp-account-lifecycle:" + uid]);

  }

  ensure(
    await assertAuthorized() === true,
    "GIFT_AUTHORIZATION_DENIED"
  );

}

    const existing = await lockRequest(

      client,

      scope,

      id,

      payloadHash

    );

if (existing) return existing;

/* ==========================================
   HISTORICAL LIVE GIFT REPLAY PROTECTION
   V21F.7B
========================================== */

if (production) {

  const archived = await client.query(`

    SELECT receipt

    FROM lsp_runtime.operations

    WHERE actor_scope = $1

      AND request_id = 'live-gift-history-v1'

      AND operation_type = 'legacy.live.gift.archive'

  `, ["archive:live-gift:" + fromUid]);

  ensure(
    archived.rowCount <= 1,
    "INVALID_GIFT_ARCHIVE"
  );

  if (archived.rowCount === 1) {

    const record = archived.rows[0].receipt;

    ensure(
      record.ownerUid === fromUid &&
      record.legacyImported === true &&
      record.openingBalanceIncluded === true &&
      Array.isArray(record.liveGiftHistory),
      "INVALID_GIFT_ARCHIVE"
    );

    const previous = [

      ...Object.values(
        record.lspSfuGiftReceipts || {}
      ),

      ...Object.values(
        record.linkedGiftReceipts || {}
      ),

      ...record.liveGiftHistory.filter(
        row => row.direction === "sent"
      )

    ].filter(row => row.id === id);

    if (previous.length) {

      for (const row of previous) {

        ensure(

          row.fromUid === fromUid &&

          row.toUid === toUid &&

          (row.source || "sfu") === source &&

          row.roomId === roomId &&

          row.giftId === giftId &&

          Number(row.quantity) === quantity &&

          String(row.amount) === value.toString() &&

          (
            row.liveSession == null ||
            row.liveSession === liveSession
          ),

          "REQUEST_PAYLOAD_CONFLICT"

        );

      }

      return {

        reused: true,

        historical: true,

        receipt: {

          requestId: id,

          fromUid,

          toUid,

          source,

          roomId,

          liveSession,

          giftId,

          quantity,

          unitCost,

          amount: value.toString(),

          status: "completed",

          createdAt: previous[0].ts

        }

      };

    }

  }

}

/* Resolve round only for a new transaction */

let effectivePkRoundId = pkRoundId;

if (autoPk) {

  await lockPkParticipants(
    client,
    [],
    [roomId]
  );

  effectivePkRoundId =
    await findActivePkForGift(
      client,
      roomId
    );

}

if (effectivePkRoundId !== null) {

  await lockPkRound(
    client,
    effectivePkRoundId
  );

}

    const wallets = await lockWallets(

      client,

      [fromUid, toUid],

      validateUid

    );

let pkAcceptedAt = null;

if (effectivePkRoundId !== null) {

  pkAcceptedAt = await verifyPkGift(
    client,
    {
      pkRoundId: effectivePkRoundId,
      roomId,
      toUid,
      liveSession
    }
  );

}



/* ==========================================
   PK SCORE OVERFLOW PROTECTION
========================================== */

if (effectivePkRoundId !== null) {

  const state = await readPkRound(
    client,
    effectivePkRoundId
  );

  const scores = await calculatePkScores(
    client,
    state.opened
  );

  const index =
    state.opened.rooms.indexOf(roomId);

  ensure(
    index >= 0,
    "PK_SCORE_INTEGRITY_ERROR"
  );

  ensure(

    scores[index] >= 0n &&

    scores[index] + value <= MAX,

    "PK_SCORE_OVERFLOW"

  );

}


    const sender = wallets.get(fromUid);

    const host = wallets.get(toUid);

    const operationId = crypto.randomUUID();

    /* THREE ATOMIC WALLET MUTATIONS */

    const entries = [

      planMutation(

        sender,

        "coins",

        -value

      ),

      planMutation(

        sender,

        "coin_sent",

        value

      ),

      planMutation(

        host,

        "coin_received",

        value

      )

    ];

    const receipt = {

      operationId,

      requestId: id,

      operationType: type,

      source,

      roomId,

      liveSession,

pkRoundId: effectivePkRoundId,

pkAcceptedAt,


      giftId,

      quantity,

      unitCost,

      amount: value.toString(),

      fromUid,

      toUid,

      status: "completed",

      createdAt: Date.now(),

      entries

    };

    await insertOperation(

      client,

      operationId,

      scope,

      id,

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


    if (production) {

  ensure(
    await assertAuthorized() === true,
    "GIFT_AUTHORIZATION_DENIED"
  );

}


    return {

      reused: false,

      receipt

    };

  });

}


  /* ==========================================
   SEPAY PAYMENT ORDER ENGINE V1.0
========================================== */

function validateInvoice(invoice) {

  ensure(
    typeof invoice === "string" &&
    /^LSP[A-F0-9]{20}$/.test(invoice),
    "INVALID_PAYMENT_INVOICE"
  );

}


/* ==========================================
   CREATE IMMUTABLE PAYMENT ORDER
========================================== */

async function createPaymentOrder(input) {

  const {
    invoice,
    uid,
    packageId,
    amountVnd,
    diamonds,
    method,
    mode
  } = input;

  validateInvoice(invoice);
  validateUid(uid);

  ensure(
    typeof packageId === "string" &&
    packageId.length > 0 &&
    packageId.length <= 128,
    "INVALID_PAYMENT_PACKAGE"
  );

  ensure(
    Number.isSafeInteger(amountVnd) &&
    amountVnd > 0,
    "INVALID_PAYMENT_AMOUNT"
  );

  ensure(
    Number.isSafeInteger(diamonds) &&
    diamonds > 0,
    "INVALID_PAYMENT_DIAMONDS"
  );

  ensure(
    method === "CARD" &&
    mode === "production",
    "INVALID_PAYMENT_MODE"
  );

  const scope = "payment:sepay:order";

  const type = "payment.order.create";

  const order = {
    invoice,
    uid,
    packageId,
    amountVnd,
    diamonds,
    method,
    mode
  };

  const payloadHash = sha(
    JSON.stringify([type, order])
  );

  return transaction(pool, async client => {

    const previous = await lockRequest(
      client,
      scope,
      invoice,
      payloadHash
    );

    if (previous) return previous;

    await lockWallets(
      client,
      [uid],
      validateUid
    );

    const operationId = crypto.randomUUID();

    const receipt = {
      operationId,
      ...order,
      status: "pending",
      createdAt: Date.now(),
      entries: []
    };

    await insertOperation(
      client,
      operationId,
      scope,
      invoice,
      type,
      payloadHash,
      receipt
    );

    return {
      reused: false,
      receipt
    };

  });

}


/* ==========================================
   READ PAYMENT ORDER AND SETTLEMENT
========================================== */

async function getPaymentOrder(invoice) {

  validateInvoice(invoice);

  return transaction(pool, async client => {

    const result = await client.query(`

      SELECT actor_scope, receipt

      FROM lsp_runtime.operations

      WHERE request_id = $1

      AND actor_scope IN (
        'payment:sepay:order',
        'payment:sepay:credit'
      )

    `, [invoice]);

    const order = result.rows.find(row =>
      row.actor_scope === "payment:sepay:order"
    )?.receipt;

    const credit = result.rows.find(row =>
      row.actor_scope === "payment:sepay:credit"
    )?.receipt;

    if (!order) {

      ensure(
        !credit,
        "PAYMENT_ORDER_INTEGRITY_ERROR"
      );

      return null;

    }

    return {
      ...order,
      status: credit ? "paid" : "pending",
      creditOperationId:
        credit?.operationId || null
    };

  });

}


/* ==========================================
   CREDIT VERIFIED PAYMENT

   Called only after trusted IPN validation.
========================================== */

async function creditPaymentOrder(input) {

  const {
    invoice,
    paidAmountVnd,
    providerTransactionId
  } = input;

  validateInvoice(invoice);

  ensure(
    Number.isSafeInteger(paidAmountVnd) &&
    paidAmountVnd > 0,
    "INVALID_PAYMENT_AMOUNT"
  );

  ensure(
    typeof providerTransactionId === "string" &&
    providerTransactionId.length > 0 &&
    providerTransactionId.length <= 128 &&
    providerTransactionId.trim() ===
      providerTransactionId,
    "INVALID_PROVIDER_TRANSACTION_ID"
  );

  const scope = "payment:sepay:credit";

  const type = "payment.sepay.credit";

  const payloadHash = sha(JSON.stringify([
    type,
    invoice,
    paidAmountVnd,
    providerTransactionId
  ]));

  return transaction(pool, async client => {

    const previous = await lockRequest(
      client,
      scope,
      invoice,
      payloadHash
    );

    if (previous) return previous;

    /* Read the trusted stored order */

    const orderResult = await client.query(`

      SELECT receipt

      FROM lsp_runtime.operations

      WHERE actor_scope = 'payment:sepay:order'

      AND request_id = $1

      AND operation_type = 'payment.order.create'

    `, [invoice]);

    ensure(
      orderResult.rowCount === 1,
      "PAYMENT_ORDER_NOT_FOUND"
    );

    const order = orderResult.rows[0].receipt;

    ensure(
      order.invoice === invoice &&
      order.mode === "production" &&
      order.method === "CARD" &&
      order.amountVnd === paidAmountVnd,
      "PAYMENT_ORDER_MISMATCH"
    );

    validateUid(order.uid);

    const value = parseAmount(
      String(order.diamonds)
    );

    /* One provider transaction cannot
       credit two different invoices */

    await client.query(`

      SELECT pg_advisory_xact_lock(
        hashtextextended($1, 0)
      )

    `, [
      JSON.stringify([
        "sepay-provider-transaction",
        providerTransactionId
      ])
    ]);

    const duplicateProvider =
      await client.query(`

        SELECT request_id

        FROM lsp_runtime.operations

        WHERE actor_scope =
          'payment:sepay:credit'

        AND receipt->>'providerTransactionId'
          = $1

        LIMIT 1

      `, [providerTransactionId]);

    ensure(
      duplicateProvider.rowCount === 0,
      "PROVIDER_TRANSACTION_ALREADY_USED"
    );

    const wallets = await lockWallets(
      client,
      [order.uid],
      validateUid
    );

    const wallet = wallets.get(order.uid);

    const operationId = crypto.randomUUID();

    const entries = [

      planMutation(
        wallet,
        "coins",
        value
      ),

      planMutation(
        wallet,
        "coin_deposit",
        value
      )

    ];

    const receipt = {
      operationId,
      invoice,
      uid: order.uid,
      amountVnd: paidAmountVnd,
      diamonds: order.diamonds,
      providerTransactionId,
      status: "paid",
      paidAt: Date.now(),
      entries
    };

    await insertOperation(
      client,
      operationId,
      scope,
      invoice,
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

    return {
      reused: false,
      receipt
    };

  });

}


/* ==========================================
   WITHDRAWAL TRANSACTION ENGINE V1.0
========================================== */

async function requestWithdrawal(input) {

  const {
    uid,
    requestId,
    amount,
    bank
  } = input;

  validateUid(uid);
  validateRequestId(requestId);

  const value = parseAmount(amount);

  ensure(
    value >= 5000n,
    "WITHDRAWAL_MINIMUM_5000"
  );

  ensure(
    typeof bank === "string" &&
    bank.trim().length > 0 &&
    Buffer.byteLength(bank, "utf8") <= 512 &&
    !/[\x00-\x1f\x7f]/.test(bank),
    "INVALID_WITHDRAWAL_BANK"
  );

  const holdId = "withdraw-" + sha(
    JSON.stringify([uid, requestId])
  );

  const scope = "withdraw:user:" + uid;

  const type = "withdraw.request";

  const payloadHash = sha(JSON.stringify([
    type,
    uid,
    requestId,
    amount,
    bank
  ]));

  return transaction(pool, async client => {

    const recheck =
  await lockFinancialActor(client, uid, input);


    const previous = await lockRequest(
      client,
      scope,
      requestId,
      payloadHash
    );

  if (previous) {

  await recheck();

  return previous;

}

    const wallets = await lockWallets(
      client,
      [uid],
      validateUid
    );

    /* One active withdrawal per account */

    const pending = await client.query(`

      SELECT h.hold_id

      FROM lsp_runtime.holds h

      JOIN lsp_runtime.operations o

        ON o.operation_id =
          h.created_operation_id

      WHERE h.uid = $1

      AND h.status = 'reserved'

      AND h.asset = 'coin_received'

      AND o.operation_type = 'withdraw.request'

      LIMIT 1

    `, [uid]);

    ensure(
      pending.rowCount === 0,
      "WITHDRAWAL_ALREADY_PENDING"
    );

    const wallet = wallets.get(uid);

    const operationId = crypto.randomUUID();

    const entry = planMutation(
      wallet,
      "coin_received",
      -value
    );

    const receipt = {
      operationId,
      requestId,
      holdId,
      uid,
      amount,
      bank,
      status: "pending",
      createdAt: Date.now(),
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

      VALUES (
        $1,$2,'coin_received',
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

await recheck();

return {
  reused: false,
  receipt
};
  });

}


/* ==========================================
   WITHDRAWAL STATE REPOSITORY V2.0
========================================== */

async function readWithdrawalRows(
  client,
  options = {}
) {

  const {
    uid = null,
    holdId = null,
    cutoff = null
  } = options;

  const result = await client.query(`

    SELECT

      h.hold_id AS id,

      h.uid,

      h.amount::text,

      o.receipt->>'bank' AS bank,

      o.receipt->>'requestId'
        AS "requestId",

      (o.receipt->>'createdAt')::bigint::text
        AS "createdAt",

      CASE

        WHEN h.status = 'finalized'
          THEN 'approved'

        WHEN h.status = 'released'
          THEN 'rejected'

        WHEN m.receipt->>'status' = 'processing'
          THEN 'processing'

        ELSE 'pending'

      END AS status,

      COALESCE(
        t.receipt->>'note',
        m.receipt->>'note',
        ''
      ) AS note,

      t.receipt->>'actorUid'
        AS "handledBy",

      t.receipt->>'handledAt'
        AS "handledAt",

      m.receipt->>'processingAt'
        AS "processingAt",

      COALESCE(
        (m.receipt->>'seq')::bigint,
        0
      )::text AS "metaSeq"

    FROM lsp_runtime.holds h

    JOIN lsp_runtime.operations o

      ON o.operation_id =
        h.created_operation_id

    LEFT JOIN lsp_runtime.operations t

      ON t.operation_id =
        h.terminal_operation_id

    LEFT JOIN LATERAL (

      SELECT receipt

      FROM lsp_runtime.operations

      WHERE actor_scope =
        'withdraw:meta:' || h.hold_id

      AND operation_type =
        'withdraw.meta'

      ORDER BY
        (receipt->>'seq')::bigint DESC

      LIMIT 1

    ) m ON true

    WHERE h.asset = 'coin_received'

      AND o.operation_type =
        'withdraw.request'

      AND (
        $1::text IS NULL OR h.uid = $1
      )

      AND (
        $2::text IS NULL OR h.hold_id = $2
      )

      AND (

        $3::bigint IS NULL

        OR h.status = 'reserved'

        OR COALESCE(
          (t.receipt->>'handledAt')::bigint,
          (o.receipt->>'createdAt')::bigint
        ) >= $3

      )

    ORDER BY

      h.created_at DESC,

      h.hold_id COLLATE "C"

  `, [
    uid,
    holdId,
    cutoff
  ]);

  return result.rows.map(row => ({

    ...row,

    amount: Number(row.amount),

    createdAt: Number(row.createdAt),

    handledAt:
      row.handledAt === null
        ? null
        : Number(row.handledAt),

    processingAt:
      row.processingAt === null
        ? null
        : Number(row.processingAt),

    metaSeq: Number(row.metaSeq)

  }));

}


async function listWithdrawals(options = {}) {

  if (options.uid != null) {
    validateUid(options.uid);
  }

  if (options.holdId != null) {

    ensure(
      /^withdraw-[a-f0-9]{64}$/
        .test(options.holdId),
      "INVALID_WITHDRAWAL_ID"
    );

  }

  if (options.cutoff != null) {

    ensure(
      Number.isSafeInteger(options.cutoff) &&
      options.cutoff >= 0,
      "INVALID_HISTORY_CUTOFF"
    );

  }

  return transaction(
    pool,
    client =>
      readWithdrawalRows(client, options)
  );

}


async function findWithdrawal(holdId) {

  const rows = await listWithdrawals({
    holdId
  });

  ensure(
    rows.length <= 1,
    "AMBIGUOUS_WITHDRAWAL_ID"
  );

  return rows[0] || null;

}


/* ==========================================
   PROCESSING AND NOTE EVENTS

   No wallet mutation.
   No ledger mutation.
========================================== */

async function updateWithdrawalMeta(input) {

  const {

    actorUid,

    uid,

    holdId,

    action,

    note = ""

  } = input;

  policy.validateActor(actorUid);

  validateUid(uid);

  ensure(
    /^withdraw-[a-f0-9]{64}$/.test(holdId),
    "INVALID_WITHDRAWAL_ID"
  );

  ensure(
    ["processing", "note"].includes(action),
    "INVALID_WITHDRAWAL_ACTION"
  );

  ensure(
    typeof note === "string" &&
    note.length <= 1000,
    "INVALID_WITHDRAWAL_NOTE"
  );

  return transaction(pool, async client => {

    /* Same lock order as terminal decisions */

    await lockWallets(
      client,
      [uid],
      validateUid
    );

    const locked = await client.query(`

      SELECT hold_id

      FROM lsp_runtime.holds

      WHERE uid = $1

      AND hold_id = $2

      FOR UPDATE

    `, [uid, holdId]);

    ensure(
      locked.rowCount === 1,
      "WITHDRAWAL_NOT_FOUND"
    );

    const rows = await readWithdrawalRows(
      client,
      { uid, holdId }
    );

    ensure(
      rows.length === 1,
      "WITHDRAWAL_NOT_FOUND"
    );

    const current = rows[0];

    ensure(
      ["pending", "processing"]
        .includes(current.status),
      "HOLD_ALREADY_TERMINAL"
    );

    const status =
      action === "processing"
        ? "processing"
        : current.status;

    const finalNote = note.trim() || (

      status === "processing"

        ? "Your withdrawal is being processed."

        : "Your withdrawal request is awaiting review."

    );

    if (
      current.status === status &&
      current.note === finalNote
    ) {

      return {
        reused: true,
        status,
        note: finalNote
      };

    }

    const seq = current.metaSeq + 1;

    ensure(
      Number.isSafeInteger(seq),
      "WITHDRAWAL_META_OVERFLOW"
    );

    const operationId = crypto.randomUUID();

    const requestId = "meta-" + seq;

    const scope = "withdraw:meta:" + holdId;

    const type = "withdraw.meta";

    const now = Date.now();

    const receipt = {

      operationId,

      actorUid,

      uid,

      holdId,

      action,

      seq,

      status,

      note: finalNote,

      processingAt:

        current.processingAt ||

        (status === "processing" ? now : null),

      updatedAt: now,

      entries: []

    };

    const payloadHash = sha(
      JSON.stringify(receipt)
    );

    await insertOperation(

      client,

      operationId,

      scope,

      requestId,

      type,

      payloadHash,

      receipt

    );

    return {

      reused: false,

      status,

      note: finalNote

    };

  });

}


/* ==========================================
   WITHDRAWAL TERMINAL DECISION
========================================== */

async function decideWithdrawal(input) {

  const {
    actorUid,
    uid,
    holdId,
    action,
    note = ""
  } = input;

  policy.validateActor(actorUid);

  validateUid(uid);

  ensure(
    typeof holdId === "string" &&
    /^withdraw-[a-f0-9]{64}$/.test(holdId),
    "INVALID_WITHDRAWAL_ID"
  );

  ensure(
    ["approve", "reject"].includes(action),
    "INVALID_WITHDRAWAL_ACTION"
  );

  ensure(
    typeof note === "string" &&
    note.length <= 1000,
    "INVALID_WITHDRAWAL_NOTE"
  );

  const scope = "withdraw:decision";

  const requestId = "decision-" + holdId;

  const type = "withdraw." + action;

  const payloadHash = sha(JSON.stringify([
    type,
    actorUid,
    uid,
    holdId,
    note
  ]));

  return transaction(pool, async client => {

    const previous = await lockRequest(
      client,
      scope,
      requestId,
      payloadHash
    );

    if (previous) return previous;

    const wallets = await lockWallets(
      client,
      [uid],
      validateUid
    );

    const result = await client.query(`

      SELECT

        h.*,

        o.operation_type,

        o.receipt

      FROM lsp_runtime.holds h

      JOIN lsp_runtime.operations o

        ON o.operation_id =
          h.created_operation_id

      WHERE h.uid = $1

      AND h.hold_id = $2

      FOR UPDATE OF h

    `, [uid, holdId]);

    ensure(
      result.rowCount === 1,
      "WITHDRAWAL_NOT_FOUND"
    );

    const hold = result.rows[0];

    ensure(
      hold.asset === "coin_received" &&
      hold.operation_type === "withdraw.request" &&
      hold.receipt.uid === uid &&
      hold.receipt.holdId === holdId &&
      hold.receipt.amount === String(hold.amount),
      "WITHDRAWAL_INTEGRITY_ERROR"
    );

    ensure(
      hold.status === "reserved",
      "HOLD_ALREADY_TERMINAL"
    );

    const operationId = crypto.randomUUID();

    const entries = [];

    if (action === "reject") {

      entries.push(
        planMutation(
          wallets.get(uid),
          "coin_received",
          parseAmount(String(hold.amount))
        )
      );

    }

    const receipt = {
      operationId,
      actorUid,
      uid,
      holdId,
      amount: String(hold.amount),
      status:
        action === "approve"
          ? "approved"
          : "rejected",
      note,
      handledAt: Date.now(),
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
      uid,
      holdId,
      action === "approve"
        ? "finalized"
        : "released",
      operationId
    ]);

    ensure(
      update.rowCount === 1,
      "WITHDRAWAL_TRANSITION_FAILED"
    );

    return {
      reused: false,
      receipt
    };

  });

}

  /* ==========================================
   ATOMIC ADMIN TOP-UP TRANSACTION V1.0
========================================== */


/* ==========================================
   ATOMIC ADMIN WALLET DEDUCTION
   V21F.1
========================================== */

async function debitAdminWallet(input) {

const {
  actorUid,
  targetUid,
  requestId,
  amount,
  note = "",
  assertAuthorized
} = input;

if (policy.requireAdminAuthorization === true) {

  ensure(
    typeof assertAuthorized === "function",
    "ADMIN_AUTHORIZATION_REQUIRED"
  );

}

  policy.validateActor(actorUid);

  validateUid(targetUid);

  ensure(
    typeof requestId === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
      .test(requestId),

    "INVALID_DEDUCTION_REQUEST_ID"
  );

  ensure(
    typeof note === "string" &&
    note.length <= 1000,

    "INVALID_DEDUCTION_NOTE"
  );

  const value = parseAmount(amount);

  ensure(
    value > 0n,
    "INVALID_DEDUCTION_AMOUNT"
  );

  const id = requestId.toLowerCase();

  const scope = "deduction:admin";

  const type = "wallet.admin.deduction";

  const payloadHash = sha(

    JSON.stringify([
      type,
      actorUid,
      targetUid,
      id,
      value.toString(),
      note
    ])

  );

  return transaction(pool, async client => {

    /* ==========================================
   ACCOUNT LIFECYCLE PROTECTION
========================================== */

if (policy.requireAdminAuthorization === true) {

  const orderedUids = [
    ...new Set([actorUid, targetUid])
  ].sort((a, b) =>

    Buffer.compare(
      Buffer.from(a),
      Buffer.from(b)
    )

  );

  for (const uid of orderedUids) {

    await client.query(`

      SELECT pg_advisory_xact_lock(

        hashtextextended(
          'lsp-account-lifecycle:' || $1::text,
          0
        )

      )

    `, [uid]);

  }

  ensure(
    await assertAuthorized() === true,
    "ADMIN_AUTHORIZATION_CHANGED"
  );

}


    /* ======================================
       REQUEST IDEMPOTENCY
    ====================================== */

    const existing = await lockRequest(
      client,
      scope,
      id,
      payloadHash
    );

    if (existing) {
      return existing;
    }

    /* ======================================
       LOCK TARGET WALLET
    ====================================== */

    const wallets = await lockWallets(
      client,
      [targetUid],
      validateUid
    );

    const wallet = wallets.get(targetUid);

    ensure(
      wallet,
      "WALLET_NOT_FOUND"
    );

    const operationId = crypto.randomUUID();

    /* ======================================
       DEDUCT SPENDABLE BALANCE ONLY

       Do not modify:
       coin_received
       coin_deposit
       coin_sent
    ====================================== */

    const entry = planMutation(
      wallet,
      "coins",
      -value
    );

    const receipt = {

      operationId,

      requestId: id,

      operationType: type,

      actorUid,

      targetUid,

      amount: value.toString(),

      note,

      status: "debited",

      createdAt: Date.now(),

      entries: [entry]

    };

    /* ======================================
       PERSIST OPERATION RECEIPT
    ====================================== */

    await insertOperation(
      client,
      operationId,
      scope,
      id,
      type,
      payloadHash,
      receipt
    );

    /* ======================================
       APPLY WALLET + LEDGER MUTATION
    ====================================== */
await applyMutation(
  client,
  operationId,
  entry
);

/* Verify authorization again before COMMIT */

if (policy.requireAdminAuthorization === true) {

  ensure(
    await assertAuthorized() === true,
    "ADMIN_AUTHORIZATION_CHANGED"
  );

}

return {

      reused: false,

      receipt

    };

  });

}



async function creditAdminTopup(input) {

const {
  actorUid,
  targetUid,
  requestId,
  amount,
  note = "",
  assertAuthorized
} = input;

  policy.validateActor(actorUid);

  validateUid(targetUid);

  ensure(

    typeof requestId === "string" &&

    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
      .test(requestId),

    "INVALID_TOPUP_REQUEST_ID"

  );

  ensure(

    typeof note === "string" &&

    note.length <= 1000,

    "INVALID_TOPUP_NOTE"

  );

  const value = parseAmount(amount);

  const id = requestId.toLowerCase();

  const scope = "topup:admin";

  const type = "topup.admin";

  const payloadHash = sha(

    JSON.stringify([

      type,

      actorUid,

      targetUid,

      id,

      amount,

      note

    ])

  );

  return transaction(pool, async client => {

    /* ==========================================
   ADMIN TOPUP AUTHORIZATION V21F.3
========================================== */

if (policy.requireAdminAuthorization === true) {

  ensure(
    typeof assertAuthorized === "function",
    "ADMIN_AUTHORIZATION_REQUIRED"
  );

  const orderedUids = [
    ...new Set([actorUid, targetUid])
  ].sort((a, b) =>
    Buffer.compare(Buffer.from(a), Buffer.from(b))
  );

  for (const uid of orderedUids) {

    await client.query(`
      SELECT pg_advisory_xact_lock(
        hashtextextended(
          'lsp-account-lifecycle:' || $1::text,
          0
        )
      )
    `, [uid]);

  }

  ensure(
    await assertAuthorized() === true,
    "ADMIN_AUTHORIZATION_CHANGED"
  );

}



    const existing = await lockRequest(

      client,

      scope,

      id,

      payloadHash

    );

    if (existing) return existing;

    const wallets = await lockWallets(

      client,

      [targetUid],

      validateUid

    );

    const wallet = wallets.get(targetUid);

    const operationId = crypto.randomUUID();

    const entries = [

      planMutation(

        wallet,

        "coins",

        value

      ),

      planMutation(

        wallet,

        "coin_deposit",

        value

      )

    ];

    const receipt = {

      operationId,

      requestId: id,

      operationType: type,

      actorUid,

      targetUid,

      amount,

      note,

      status: "credited",

      entries

    };

    await insertOperation(

      client,

      operationId,

      scope,

      id,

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

    if (policy.requireAdminAuthorization === true) {

  ensure(
    await assertAuthorized() === true,
    "ADMIN_AUTHORIZATION_CHANGED"
  );

}



    return {

      reused: false,

      receipt

    };

  });

}



/* ==========================================
   READ PERSISTENT TRANSFER REQUESTS
========================================== */

async function listTransfers(options = {}) {

  const {
    uid = null,
    holdId = null,
    pendingOnly = false,
    beforeMs = null,
    limit = 100
  } = options;

  if (uid !== null) {
    validateUid(uid);
  }

  if (holdId !== null) {
    validateRequestId(holdId);
  }

  ensure(
    typeof pendingOnly === "boolean",
    "INVALID_PENDING_FILTER"
  );

  ensure(
    beforeMs === null ||
    (
      Number.isSafeInteger(beforeMs) &&
      beforeMs > 0
    ),
    "INVALID_TIME_FILTER"
  );

  ensure(
    Number.isSafeInteger(limit) &&
    limit >= 1 &&
    limit <= 500,
    "INVALID_TRANSFER_LIMIT"
  );

  return transaction(pool, async client => {

    const result = await client.query(`

      SELECT

        h.hold_id AS id,

        h.uid AS "fromUid",

        o.receipt->>'toUid' AS "toUid",

        h.amount::text,

        CASE h.status

          WHEN 'reserved' THEN 'pending'

          WHEN 'finalized' THEN 'approved'

          WHEN 'released' THEN 'rejected'

        END AS status,

        FLOOR(
          EXTRACT(EPOCH FROM h.created_at) * 1000
        )::bigint::text AS "createdAt",

        CASE

          WHEN h.status = 'reserved'
            THEN NULL

          ELSE FLOOR(
            EXTRACT(EPOCH FROM h.updated_at) * 1000
          )::bigint::text

        END AS "processedAt",

        t.actor_scope AS "processedScope"

      FROM lsp_runtime.holds h

      JOIN lsp_runtime.operations o

        ON o.operation_id =
          h.created_operation_id

      LEFT JOIN lsp_runtime.operations t

        ON t.operation_id =
          h.terminal_operation_id

      WHERE

        o.operation_type = 'transfer.request'

        AND h.asset = 'coins'

        AND (

          $1::text IS NULL

          OR h.uid = $1

          OR (

            o.receipt->>'toUid' = $1

            AND h.status = 'finalized'

          )

        )

        AND (

          $2::text IS NULL

          OR h.hold_id = $2

        )

        AND (

          NOT $3::boolean

          OR h.status = 'reserved'

        )

        AND (

          $4::bigint IS NULL

          OR h.created_at <= to_timestamp(
            $4::double precision / 1000.0
          )

        )

      ORDER BY

        CASE WHEN $3::boolean
          THEN h.created_at
        END ASC,

        h.updated_at DESC,

        h.uid COLLATE "C",

        h.hold_id COLLATE "C"

      LIMIT $5

    `, [

      uid,

      holdId,

      pendingOnly,

      beforeMs,

      limit + 1

    ]);

    const items = result.rows
      .slice(0, limit)
      .map(row => {

        return {

          id: row.id,

          fromUid: row.fromUid,

          toUid: row.toUid,

          amount: Number(row.amount),

          status: row.status,

          createdAt: Number(row.createdAt),

          processedAt:
            row.processedAt === null
              ? null
              : Number(row.processedAt),

          processedBy:
            row.processedScope?.startsWith("admin:")
              ? row.processedScope.slice(6)
              : null,

          note: ""

        };

      });

    return {

      items,

      hasMore: result.rowCount > limit

    };

  });

}


/* ==========================================
   FIND EXACT TRANSFER ID
========================================== */

async function findTransfer(holdId) {

  validateRequestId(holdId);

  const result = await listTransfers({

    holdId,

    limit: 2

  });

  ensure(

    result.items.length <= 1 &&
    result.hasMore === false,

    "AMBIGUOUS_TRANSFER_ID"

  );

  return result.items[0] || null;

}


return Object.freeze({

  marketRuntime,

  spiritRuntime,

  openPkRound,

getPkRound,

settlePkRound,

cancelPkRound,

listUnsettledPkRounds,

getWallet,

gameRuntime,

gameRecovery,

gameRecoveryWriter,

dtpRuntime,

requestTransfer,

  decideTransfer,

  creditAdminTopup,

  debitAdminWallet,

  createPaymentOrder,

  getPaymentOrder,

  creditPaymentOrder,

  requestWithdrawal,

  decideWithdrawal,

  listWithdrawals,

  findWithdrawal,

  updateWithdrawalMeta,

  sendLiveGift,

  convertDiamonds,

  listTransfers,

  findTransfer,

  getSfuGiftSummary,

});
}


/* ==========================================
   ORIGINAL LAB REPOSITORY
========================================== */

function createRepository(pool) {

  return createRepositoryCore(pool, {

    labPkEnabled: true,

    labGameEnabled: true,

    validateUid,

    validateActor(actorUid) {

      ensure(

        actorUid === "runtime-lab-admin",

        "LAB_ADMIN_REQUIRED"

      );

    },

    run(work) {

      return transaction(pool, work);

    }

  });

}


/* ==========================================
   PRODUCTION TRANSACTION CONFIGURATION
========================================== */

const PRODUCTION_HOST =
  "dpg-dc60omt6e07s73cdusbg-a";

const PRODUCTION_DATABASE =
  "livestreampro";

const PRODUCTION_WRITER =
  "lsp_runtime_writer_v1";


/* ==========================================
   PRODUCTION WALLET AUTHORITY GUARD
========================================== */

function assertProductionAuthority() {

  const authority = require(
    "./lsp-wallet-authority"
  ).status();

  ensure(

    authority.authority === "POSTGRESQL" &&

    authority.sqlAuthoritative === true &&

    authority.runtimeWriterEnabled === true &&

    authority.cutoverReady === true,

    "PRODUCTION_WALLET_AUTHORITY_NOT_READY"

  );

}


/* ==========================================
   REAL ACCOUNT UID VALIDATION
========================================== */

function validateProductionUid(uid) {

  ensure(

    typeof uid === "string" &&

    uid.length >= 1 &&

    uid.length <= 128 &&

    uid.trim() === uid &&

    !/[\u0000-\u001f\u007f]/.test(uid),

    "INVALID_PRODUCTION_UID"

  );

}


/* ==========================================
   DEDICATED PRODUCTION WRITER POOL
========================================== */

function createProductionRepository() {

  assertProductionAuthority();

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname === PRODUCTION_HOST &&

    decodeURIComponent(url.pathname.slice(1))
      === PRODUCTION_DATABASE &&

    (!url.port || url.port === "5432"),

    "UNSAFE_PRODUCTION_TARGET"

  );

  const password =
    process.env.LSP_RUNTIME_WRITER_PASSWORD;

  ensure(

    typeof password === "string" &&

    /^[\x21-\x7e]{32,128}$/.test(password),

    "INVALID_WRITER_PASSWORD"

  );

  const pool = new Pool({

    host: PRODUCTION_HOST,

    port: 5432,

    database: PRODUCTION_DATABASE,

    user: PRODUCTION_WRITER,

    password,

    ssl: {
      rejectUnauthorized: false
    },

    max: 2,

    connectionTimeoutMillis: 3000,

    idleTimeoutMillis: 10000,

    statement_timeout: 5000,

    lock_timeout: 3000,

    idle_in_transaction_session_timeout: 10000,

    application_name:
      "LSP-Production-Transaction-Writer"

  });

  pool.on("error", () => {

    console.error(
      "[RUNTIME WRITER] IDLE_CONNECTION_ERROR"
    );

  });

const repo = createRepositoryCore(pool, {

requireTransferAuthorization: true,

requireAdminAuthorization: true,

requireLiveGiftAuthorization: true,

productionPkEnabled: true,

productionGameRecoveryEnabled: true,

productionGameRecoveryWriterEnabled: false,

productionDtpEnabled: false,

marketRuntimeEnabled: true,

spiritRuntimeEnabled: true,


  validateUid: validateProductionUid,

    validateActor(actorUid) {

      /*
       * Format validation only.
       * Actual administrator authorization
       * must be enforced by the server.
       */

      validateProductionUid(actorUid);

    },

run(work, options = {}) {

  assertProductionAuthority();

  return runTransaction(

    pool,

    work,

    {

      database: PRODUCTION_DATABASE,

      username: PRODUCTION_WRITER,

      readOnly: options.readOnly === true

    }

  );

}

  });

  return Object.freeze({

    ...repo,

    close() {

      return pool.end();

    }

  });

}


/* ==========================================
   CROSS-COMPONENT INTEGRATION REPOSITORY
   V22.0C.2B.3A

   SYNTHETIC INTEGRATION DATABASE ONLY

   NO PRODUCTION CONNECTION
   NO PRODUCTION AUTHORITY OVERRIDE
   NO INDEPENDENT COMMIT
========================================== */

function createIntegrationRepository(client) {

  const INTEGRATION_HOST =
    "dpg-dc654a0u01pc73b8oirg-a";

  const INTEGRATION_DATABASE =
    "lsp_integration_v22";

  const INTEGRATION_USER =
    "lsp_restore_user";

  let busy = false;

  function assertEnvironment() {

    ensure(

      process.env.LSP_INTEGRATION_LAB ===
        "V22_SYNTHETIC_ONLY",

      "INTEGRATION_LAB_REQUIRED"

    );

    const authority = require(
      "./lsp-wallet-authority"
    ).status();

    ensure(

      authority.jsonAuthoritative === true &&

      authority.sqlAuthoritative === false &&

      authority.runtimeWriterEnabled === false &&

      authority.cutoverReady === false,

      "UNSAFE_INTEGRATION_AUTHORITY"

    );

    const production = new URL(
      process.env.LSP_DATABASE_URL
    );

    const target = new URL(
      process.env.RESTORE_URL
    );

    ensure(

      production.hostname ===
        "dpg-dc60omt6e07s73cdusbg-a" &&

      production.pathname ===
        "/livestreampro" &&

      target.hostname === INTEGRATION_HOST &&

      target.hostname !== production.hostname &&

      target.pathname ===
        "/" + INTEGRATION_DATABASE &&

      decodeURIComponent(target.username) ===
        INTEGRATION_USER &&

      ["postgres:", "postgresql:"]
        .includes(target.protocol) &&

      (!target.port || target.port === "5432") &&

      !!target.password &&

      !target.search &&
      !target.hash &&

      client.host === INTEGRATION_HOST &&

      client.database === INTEGRATION_DATABASE &&

      client.user === INTEGRATION_USER,

      "UNSAFE_INTEGRATION_REPOSITORY_TARGET"

    );

  }

  function validateSyntheticUid(uid) {

    ensure(

      typeof uid === "string" &&

      /^runtime-v6-[a-f0-9]{32}$/.test(uid),

      "INTEGRATION_SYNTHETIC_UID_REQUIRED"

    );

  }

  assertEnvironment();

  const repository = createRepositoryCore(null, {

    requireTransferAuthorization: true,

    requireAdminAuthorization: true,

    requireLiveGiftAuthorization: true,

    validateUid: validateSyntheticUid,

    validateActor() {

      throw new Error(
        "INTEGRATION_ADMIN_OPERATION_DISABLED"
      );

    },

    async run(work) {

      assertEnvironment();

      ensure(
        !busy,
        "INTEGRATION_REPOSITORY_BUSY"
      );

      busy = true;

      let savepointCreated = false;

      try {

        const identity = await client.query(`

          SELECT

            current_database() AS db,

            current_user AS username,

            session_user AS session_role,

            current_setting('fsync') AS fsync,

            COALESCE((

              SELECT ssl
              FROM pg_stat_ssl
              WHERE pid = pg_backend_pid()

            ), false) AS tls

        `);

        const row = identity.rows[0];

        ensure(

          row.db === INTEGRATION_DATABASE &&

          row.username === INTEGRATION_USER &&

          row.session_role === INTEGRATION_USER &&

          row.fsync === "on" &&

          row.tls === true,

          "UNSAFE_INTEGRATION_CONNECTION"

        );

        /* Requires existing outer transaction */

        await client.query(
          "SAVEPOINT lsp_integration_operation"
        );

        savepointCreated = true;

        const result = await work(client);

        await client.query(
          "RELEASE SAVEPOINT lsp_integration_operation"
        );

        savepointCreated = false;

        return result;

      } catch(error) {

        if (savepointCreated) {

          await client.query(
            "ROLLBACK TO SAVEPOINT lsp_integration_operation"
          );

          await client.query(
            "RELEASE SAVEPOINT lsp_integration_operation"
          );

        }

        throw error;

      } finally {

        busy = false;

      }

    }

  });

  /* Only expose required integration methods */

  return Object.freeze({

    getWallet: repository.getWallet,

    requestTransfer: repository.requestTransfer

  });

}



/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = Object.freeze({

  VERSION,

  createLabPool,

  transaction,

  createRepository,

 createProductionRepository,

createIntegrationRepository

});