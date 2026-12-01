"use strict";

/* ==========================================
   LIVESTREAM PRO CONTENT WRITER
   V21E.6C.1
========================================== */

const { Pool } = require("pg");

const VERSION = "V21E.6C.1";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";
const DATABASE = "livestreampro";
const ROLE = "lsp_content_writer_v1";

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

function validId(value) {
  return (
    typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 128 &&
    value.trim() === value &&
    !/[\x00-\x1f\x7f]/.test(value)
  );
}

function validRevision(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function createContentWriter({
  isRuntimeReady = () => false
} = {}) {

  let pool = null;
  let active = 0;
  let closing = false;

  function assertAuthority() {

    const wallet =
      require("./lsp-wallet-authority").status();

    ensure(

      !closing &&

      process.env.LSP_CONTENT_SQL_ENABLED === "true" &&

      process.env.LSP_SOCIAL_SQL_ENABLED === "true" &&

      process.env.LSP_AUTH_SQL_ENABLED === "true" &&

      process.env.LSP_AUTH_SQL_WRITER_ENABLED === "true" &&

      Number(process.env.LSP_PG_REQUIRED_MANIFEST) >= 9 &&

      wallet.sqlAuthoritative === true &&

      wallet.runtimeWriterEnabled === true &&

      wallet.cutoverReady === true &&

      isRuntimeReady() === true,

      "CONTENT_SQL_WRITER_DISABLED"

    );

  }

  function getPool() {

    if (pool) return pool;

    const url = new URL(
      process.env.LSP_DATABASE_URL
    );

    ensure(
      url.hostname === HOST &&
      url.pathname === "/" + DATABASE &&
      (!url.port || url.port === "5432"),
      "CONTENT_UNSAFE_DATABASE_TARGET"
    );

    const password =
      process.env.LSP_CONTENT_WRITER_PASSWORD;

    ensure(
      typeof password === "string" &&
      /^[\x21-\x7e]{32,128}$/.test(password),
      "CONTENT_INVALID_WRITER_PASSWORD"
    );

    const ssl = {
      rejectUnauthorized: true
    };

    if (process.env.LSP_PG_CA_PEM) {
      ssl.ca = process.env.LSP_PG_CA_PEM
        .replace(/\\n/g, "\n");
    }

    pool = new Pool({
      host: HOST,
      port: 5432,
      database: DATABASE,
      user: ROLE,
      password,
      ssl,
      max: 2,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 10000,
      statement_timeout: 5000,
      lock_timeout: 3000,
      idle_in_transaction_session_timeout: 10000,
      application_name: "LSP-Content-Writer"
    });

    pool.on("error", () => {
      console.error("[CONTENT WRITER] IDLE_POOL_ERROR");
    });

    return pool;

  }

  /* ========================================
     VERIFIED TRANSACTION
  ======================================== */

  async function transaction(
    assertAuthorized,
    execute
  ) {

    assertAuthority();

    ensure(
      typeof assertAuthorized === "function" &&
      assertAuthorized() === true,
      "CONTENT_AUTHORIZATION_DENIED"
    );

    ensure(active < 2, "CONTENT_WRITER_BUSY");

    active++;

    let client;
    let began = false;
    let commitAttempted = false;
    let discard = false;

    try {

      client = await getPool().connect();

      await client.query("BEGIN");

      began = true;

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
        row?.db === DATABASE &&
        row.username === ROLE &&
        row.fsync === "on" &&
        row.tls === true,
        "CONTENT_UNSAFE_WRITER_CONNECTION"
      );

      assertAuthority();

      ensure(
        assertAuthorized() === true,
        "CONTENT_AUTHORIZATION_DENIED"
      );

      const result = await execute(client);

      assertAuthority();

      ensure(
        assertAuthorized() === true,
        "CONTENT_AUTHORIZATION_DENIED"
      );

      commitAttempted = true;

      const commit = await client.query("COMMIT");

      ensure(
        commit.command === "COMMIT",
        "CONTENT_COMMIT_NOT_CONFIRMED"
      );

      began = false;

      return Object.freeze({
        ...result,
        committed: true
      });

    } catch (error) {

      if (commitAttempted) {

        discard = true;

        throw Object.assign(
          new Error("CONTENT_COMMIT_OUTCOME_UNKNOWN"),
          { code: "CONTENT_COMMIT_OUTCOME_UNKNOWN" }
        );

      }

      if (client && began) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
      }

      if (
        error.code === "P0001" &&
        /^(CONTENT|INBOX)_[A-Z0-9_]+$/
          .test(error.message || "")
      ) {

        throw Object.assign(
          new Error(error.message),
          { code: error.message }
        );

      }

      throw error;

    } finally {

      try {
        client?.release(discard);
      } finally {
        active--;
      }

    }

  }

  /* ========================================
     POST MUTATION
     Payload must be generated by the server.
  ======================================== */

  async function writePost({
    actorUid,
    authVersion,
    action,
    postId,
    expectedRevision,
    payload,
    assertAuthorized
  }) {

    assertAuthority();

    ensure(
      validId(actorUid) &&
      validId(postId) &&
      typeof authVersion === "string" &&
      authVersion.length >= 1 &&
      authVersion.length <= 256 &&
[
  "create",
  "create_rewarded",
  "edit",
  "interact",
  "delete"
].includes(action),


      "CONTENT_INVALID_MUTATION"
    );

    ensure(

["create", "create_rewarded", "gift_post"].includes(action)

  ? expectedRevision === null

  : validRevision(expectedRevision),

      "CONTENT_INVALID_EXPECTED_REVISION"

    );

    ensure(

      action === "delete"
        ? payload === null
        : (
            payload &&
            typeof payload === "object" &&
            !Array.isArray(payload) &&
            payload.id === postId
          ),

      "CONTENT_INVALID_PAYLOAD"

    );

    const serialized = payload === null
      ? null
      : JSON.stringify(payload);

    ensure(
      serialized === null ||
      Buffer.byteLength(serialized) <= 4 * 1024 * 1024,
      "CONTENT_PAYLOAD_TOO_LARGE"
    );

    return transaction(
      assertAuthorized,

      async client => {

        const result = await client.query(`
          SELECT lsp_runtime.write_post_v1(
            $1::text,
            $2::text,
            $3::text,
            $4::text,
            $5::bigint,
            $6::jsonb
          ) AS result
        `, [
          actorUid,
          authVersion,
          action,
          postId,
          expectedRevision,
          serialized
        ]);

        const outcome = result.rows[0]?.result;

        ensure(
          result.rowCount === 1 &&
          outcome?.ok === true &&
          outcome.postId === postId &&
          typeof outcome.revision === "string" &&
          /^[0-9]+$/.test(outcome.revision) &&
          validRevision(Number(outcome.revision)),
          "CONTENT_INVALID_SQL_RESULT"
        );

        return outcome;

      }
    );

  }



  /* ==========================================
   ATOMIC MARK OWN INBOX SEEN
   V21E.6C.2A
========================================== */


/* ==========================================
   ATOMIC PRIVATE MESSAGE WRITER
   V21E.6C.2B
========================================== */


/* ==========================================
   ATOMIC MESSAGE CONTROL
   V21E.6C.2D
========================================== */

/* ==========================================
   SQL NOTIFICATION WRITER
   V21E.6C.3

   Trusted committed server events only.
========================================== */

/* ==========================================
   ATOMIC DAILY SOCIAL POST WRITER
   V21F.5B
========================================== */

/* ==========================================
   ATOMIC SOCIAL GIFT WRITER
   V21F.5D.2
========================================== */

async function sendPostGift({

  actorUid,
  authVersion,
  targetUid,
  postId,
  requestId,
  giftId,
  assertAuthorized

}) {

  assertAuthority();

  ensure(

    validId(actorUid) &&
    validId(targetUid) &&
    actorUid !== targetUid &&
    validId(postId) &&

    typeof requestId === "string" &&

    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(requestId) &&

    typeof giftId === "string" &&

    giftId.length >= 1 &&
    giftId.length <= 32,

    "CONTENT_INVALID_GIFT"

  );

  return writePost({

    actorUid,

    authVersion,

    action: "gift_post",

    postId,

    expectedRevision: null,

    payload: {
      id: postId,
      toUid: targetUid,
      requestId,
      giftId
    },

    assertAuthorized

  });

}


async function createRewardedPost({

  actorUid,
  authVersion,
requestId,
text,
images = [],
video = "",
assertAuthorized

}) {

  assertAuthority();

  ensure(

    validId(actorUid) &&

    typeof requestId === "string" &&

    /^[A-Za-z0-9_-]{16,128}$/.test(requestId) &&

typeof text === "string" &&

text.trim().length <= 500 &&

Array.isArray(images) &&

images.length <= 5 &&

images.every(url =>
  typeof url === "string" &&
  url.length >= 1 &&
  url.length <= 2048
) &&

typeof video === "string" &&

video.length <= 2048 &&

Boolean(text.trim() || images.length || video),

    "CONTENT_INVALID_REWARD_POST"

  );

  const postId = "post-" +

    require("node:crypto")

      .createHash("sha256")

      .update(JSON.stringify([
        actorUid,
        requestId
      ]))

      .digest("hex");

  return writePost({

    actorUid,

    authVersion,

    action: "create_rewarded",

    postId,

    expectedRevision: null,

    payload: {

      id: postId,

      uid: actorUid,

text: text.trim(),
images,
video

    },

    assertAuthorized

  });

}



async function appendNotification({

  actorUid,
  authVersion,
  targetUid,
  eventId,
  payload,
  assertAuthorized

}) {

  assertAuthority();

  const allowedTypes = new Set([

    "topup",
    "withdraw",
    "withdraw-request",
    "market-order",
    "market-booth",
    "reply-deleted",
    "comment-deleted",
    "post-deleted",
    "topup-waiting",
    "post-gift",
    "system"

  ]);

  ensure(

    validId(actorUid) &&

    validId(targetUid) &&

    typeof authVersion === "string" &&

    authVersion.length >= 1 &&

    authVersion.length <= 256 &&

    typeof eventId === "string" &&

    eventId.length >= 1 &&

    eventId.length <= 256 &&

    payload &&

    allowedTypes.has(payload.type) &&

    typeof payload.text === "string" &&

    payload.text.length <= 4000 &&

    Number.isSafeInteger(payload.time) &&

    payload.time > 0,

    "INBOX_INVALID_NOTIFICATION"

  );


  const requestId =

    "notify-" +

    require("node:crypto")

      .createHash("sha256")

      .update(JSON.stringify([

        actorUid,

        targetUid,

        payload.type,

        eventId

      ]))

      .digest("hex");


  const notification = {

    type: payload.type,

    text: payload.text,

    time: payload.time,

    read: false,

    seen: false,

    delivered: false

  };


  // Preserve supported metadata only.

  for (const key of [

    "amount",
    "boothId",
    "postId",
    "productId",
    "action"

  ]) {

    if (payload[key] !== undefined) {

      notification[key] = payload[key];

    }

  }

  if (payload.from !== undefined) {

    ensure(

      payload.from === actorUid,

      "INBOX_INVALID_NOTIFICATION_ACTOR"

    );

    notification.from = actorUid;

  }


  const serialized = JSON.stringify(
    notification
  );

  ensure(

    Buffer.byteLength(serialized) <= 16384,

    "INBOX_NOTIFICATION_TOO_LARGE"

  );


  return transaction(

    assertAuthorized,

    async client => {

      const result = await client.query(`

        SELECT lsp_runtime.write_inbox_item_v1(

          $1::text,

          $2::text,

          $3::text,

          'append'::text,

          NULL::bigint,

          NULL::bigint,

          $4::text,

          $5::jsonb

        ) AS result

      `, [

        actorUid,

        authVersion,

        targetUid,

        requestId,

        serialized

      ]);

      const outcome = result.rows[0]?.result;

      ensure(

        result.rowCount === 1 &&

        outcome?.ok === true &&

        typeof outcome.itemKey === "string" &&

        /^-?\d+$/.test(outcome.itemKey) &&

        typeof outcome.replayed === "boolean",

        "INBOX_NOTIFICATION_WRITE_FAILED"

      );

      return {

        ...outcome,

        requestId

      };

    }

  );

}


async function controlMessage({

  actorUid,
  authVersion,
  peer,
  msgId,
  action,
  assertAuthorized

}) {

  assertAuthority();

  ensure(

    validId(actorUid) &&
    validId(peer) &&
    validId(msgId) &&
    actorUid !== peer &&

    typeof authVersion === "string" &&
    authVersion.length >= 1 &&
    authVersion.length <= 256 &&

    ["revoke_message", "seen_message"]
      .includes(action),

    "INBOX_INVALID_CONTROL_REQUEST"

  );

  return transaction(

    assertAuthorized,

    async client => {

      const result = await client.query(`

        SELECT lsp_runtime.write_inbox_item_v1(

          $1::text,

          $2::text,

          $3::text,

          $4::text,

          NULL::bigint,

          NULL::bigint,

          $5::text,

          NULL::jsonb

        ) AS result

      `, [

        actorUid,

        authVersion,

        peer,

        action,

        msgId

      ]);

      const outcome = result.rows[0]?.result;

      const sender = action === "revoke_message"
        ? actorUid
        : peer;

      const receiver = action === "revoke_message"
        ? peer
        : actorUid;

      ensure(

        result.rowCount === 1 &&

        outcome?.ok === true &&

        outcome.msgId === msgId &&

        outcome.action === action &&

        outcome.from === sender &&

        outcome.to === receiver &&

        [1, 2].includes(outcome.copiesFound) &&

        Number.isInteger(outcome.changed) &&

        outcome.changed >= 0 &&

        outcome.changed <= outcome.copiesFound,

        "INBOX_INVALID_CONTROL_RESULT"

      );

      return outcome;

    }

  );

}



async function sendPrivateMessage({

  actorUid,
  authVersion,
  targetUid,
  requestId,
  text,
  assertAuthorized

}) {

  assertAuthority();

  ensure(

    validId(actorUid) &&
    validId(targetUid) &&
    actorUid !== targetUid &&

    typeof authVersion === "string" &&
    authVersion.length >= 1 &&
    authVersion.length <= 256 &&

    typeof requestId === "string" &&
    /^[A-Za-z0-9_-]{16,128}$/.test(requestId) &&

    typeof text === "string" &&
    text.trim().length >= 1 &&
    text.length <= 4000,

    "INBOX_INVALID_MESSAGE"

  );

  text = text.trim();

  // Media requires a separate ownership check.
  ensure(

    !/^\/(?:img|video|album|location)(?:\s|$)/i.test(text) &&

    text !== "__REVOKED__",

    "INBOX_MEDIA_RUNTIME_NOT_READY"

  );


  const crypto = require("node:crypto");

  const db = require("./lsp-database");

  const digest = crypto

    .createHash("sha256")

    .update(JSON.stringify([
      actorUid,
      requestId
    ]))

    .digest("hex");

  const messageId = "chat-" + digest;

  const storageRequestId = messageId;


  return transaction(

    assertAuthorized,

    async client => {

      /* ======================================
         ACCOUNT LIFECYCLE LOCKS
      ====================================== */

      const orderedUids = [
        actorUid,
        targetUid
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


      /* ======================================
         VERIFY CURRENT CHAT PERMISSION

         Trusted database reader.
         Lifecycle locks remain held by writer.
      ====================================== */

      const access = await db.query(`

        SELECT

          (

            COALESCE(

              NULLIF(
                a.credential_data->>'authVersion',
                ''
              ),

              'legacy'

            ) = $3

          ) AS version_matches,

          (

            NOT ($2 = ANY(ra.blocked_users))

            AND NOT ($1 = ANY(rb.blocked_users))

            AND (

              a.authorization_data
                ->'account'
                ->>'role' = 'admin'

              OR b.authorization_data
                ->'account'
                ->>'role' = 'admin'

              OR (

                $2 = ANY(ra.friends)

                AND $1 = ANY(rb.friends)

              )

            )

          ) AS allowed

        FROM lsp_accounts.credentials a

        JOIN lsp_runtime.relationships ra
          ON ra.uid = a.uid

        CROSS JOIN lsp_accounts.credentials b

        JOIN lsp_runtime.relationships rb
          ON rb.uid = b.uid

        WHERE a.uid = $1

          AND b.uid = $2

          AND COALESCE(

            a.authorization_data
              ->'profile'
              ->'accountBlocked',

            'false'::jsonb

          ) = 'false'::jsonb

          AND COALESCE(

            b.authorization_data
              ->'profile'
              ->'accountBlocked',

            'false'::jsonb

          ) = 'false'::jsonb

          AND NOT EXISTS (

            SELECT 1
            FROM lsp_accounts.closures c

            WHERE c.uid IN ($1, $2)

          )

          AND NOT EXISTS (

            SELECT 1
            FROM lsp_deletion_stage.tombstones t

            WHERE t.uid_hash IN (

              encode(
                sha256(convert_to($1, 'UTF8')),
                'hex'
              ),

              encode(
                sha256(convert_to($2, 'UTF8')),
                'hex'
              )

            )

          )

      `, [

        actorUid,
        targetUid,
        authVersion

      ]);

      ensure(

        access.rowCount === 1 &&

        access.rows[0].version_matches === true &&

        access.rows[0].allowed === true,

        "INBOX_CHAT_PERMISSION_DENIED"

      );


      /* ======================================
         REQUEST REPLAY PROTECTION
      ====================================== */

      const existing = await db.query(`

        SELECT uid, payload

        FROM lsp_runtime.inbox_items

        WHERE uid IN ($1, $2)

          AND request_id = $3

      `, [

        actorUid,
        targetUid,
        storageRequestId

      ]);

      if (existing.rowCount > 0) {

        ensure(

          existing.rowCount === 2 &&

          new Set(
            existing.rows.map(row => row.uid)
          ).size === 2 &&

          existing.rows.every(row =>

            row.payload?.id === messageId &&

            row.payload?.from === actorUid &&

            row.payload?.to === targetUid &&

            row.payload?.text === text &&

            row.payload?.revoked !== true

          ),

          "INBOX_REQUEST_CONFLICT"

        );

        const senderCopy = existing.rows.find(
          row => row.uid === actorUid
        );

        const receiverCopy = existing.rows.find(
          row => row.uid === targetUid
        );

        ensure(

          Number.isSafeInteger(
            senderCopy.payload.time
          ) &&

          senderCopy.payload.time ===
            receiverCopy.payload.time,

          "INBOX_MESSAGE_TIME_MISMATCH"

        );

        return {

          ok: true,

          message: senderCopy.payload,

          replayed: true

        };

      }


      /* ======================================
         SERVER-AUTHORITATIVE MESSAGE
      ====================================== */

      const message = {

        id: messageId,

        from: actorUid,

        to: targetUid,

        text,

        peer: actorUid,

        time: Date.now(),

        seen: false,

        delivered: false

      };


      /* ======================================
         INSERT BOTH INBOX COPIES

         One transaction, one COMMIT.
      ====================================== */

      for (const uid of orderedUids) {

        const payload = {

          ...message,

          seen: uid === actorUid

        };

        const result = await client.query(`

          SELECT lsp_runtime.write_inbox_item_v1(

            $1::text,

            $2::text,

            $3::text,

            'append'::text,

            NULL::bigint,

            NULL::bigint,

            $4::text,

            $5::jsonb

          ) AS result

        `, [

          actorUid,

          authVersion,

          uid,

          storageRequestId,

          JSON.stringify(payload)

        ]);

        const outcome = result.rows[0]?.result;

        ensure(

          result.rowCount === 1 &&

          outcome?.ok === true &&

          outcome.replayed === false &&

          typeof outcome.itemKey === "string" &&

          outcome.revision === "0",

          "INBOX_ATOMIC_APPEND_FAILED"

        );

      }


      return {

        ok: true,

        message: {

          ...message,

          seen: true

        },

        replayed: false

      };

    }

  );

}


async function markOwnInboxSeen({

  actorUid,

  authVersion,

  rows,

  assertAuthorized

}) {

  assertAuthority();

  ensure(

    validId(actorUid) &&

    typeof authVersion === "string" &&

    authVersion.length >= 1 &&

    authVersion.length <= 256 &&

    Array.isArray(rows) &&

    rows.length <= 500,

    "INBOX_INVALID_BATCH"

  );

  const items = [];

  const keys = new Set();

  for (const row of rows) {

    ensure(

      typeof row.itemKey === "string" &&

      /^-?\d{1,19}$/.test(row.itemKey) &&

      typeof row.revision === "string" &&

      /^\d{1,16}$/.test(row.revision) &&

      validRevision(Number(row.revision)) &&

      row.item &&

      typeof row.item === "object" &&

      !Array.isArray(row.item) &&

      !keys.has(row.itemKey),

      "INBOX_INVALID_ITEM"

    );

    const key = BigInt(row.itemKey);

    ensure(

      key >= -9223372036854775808n &&

      key <= 9223372036854775807n &&

      key.toString() === row.itemKey,

      "INBOX_INVALID_ITEM_KEY"

    );

    keys.add(row.itemKey);

    if (row.item.seen === true) continue;

    items.push({

      item_key: row.itemKey,

      revision: row.revision,

      payload: {

        ...row.item,

        seen: true

      }

    });

  }

  if (!items.length) {

    return {

      ok: true,

      changed: 0

    };

  }

  const serialized = JSON.stringify(items);

  ensure(

    Buffer.byteLength(serialized) <=
      4 * 1024 * 1024,

    "INBOX_BATCH_TOO_LARGE"

  );


  return transaction(

    assertAuthorized,

    async client => {

      const result = await client.query(`

        SELECT

          x.item_key,

          lsp_runtime.write_inbox_item_v1(

            $1::text,

            $2::text,

            $1::text,

            'update_flags'::text,

            x.item_key::bigint,

            x.revision::bigint,

            NULL::text,

            x.payload

          ) AS result

        FROM jsonb_to_recordset($3::jsonb)

        AS x(

          item_key text,

          revision text,

          payload jsonb

        )

      `, [

        actorUid,

        authVersion,

        serialized

      ]);

      ensure(

        result.rowCount === items.length &&

        result.rows.every(row =>

          row.result?.ok === true &&

          row.result.itemKey === row.item_key

        ),

        "INBOX_BATCH_RESULT_INVALID"

      );

      return {

        ok: true,

        changed: result.rowCount

      };

    }

  );

}



  function stats() {
    return {
      version: VERSION,
      poolCreated: pool !== null,
      activeTransactions: active
    };
  }

  async function close() {

    ensure(active === 0, "CONTENT_WRITER_ACTIVE");

    closing = true;

    if (pool) {
      await pool.end();
      pool = null;
    }

  }

return Object.freeze({

  writePost,

  markOwnInboxSeen,

  sendPrivateMessage,

controlMessage,

appendNotification,

createRewardedPost,

sendPostGift,

  stats,

  close

});

}

module.exports = Object.freeze({
  VERSION,
  createContentWriter
});