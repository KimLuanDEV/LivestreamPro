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
      ["create", "edit", "interact", "delete"]
        .includes(action),
      "CONTENT_INVALID_MUTATION"
    );

    ensure(

      action === "create"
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

  stats,

  close

});

}

module.exports = Object.freeze({
  VERSION,
  createContentWriter
});