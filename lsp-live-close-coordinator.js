"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5F.3B.4A

   LIVE CLOSE SQL RECEIPT COORDINATOR

   RESTRICTED WRITER
   INDEPENDENT OBSERVER
   NO AUTOMATIC RETRY
   NO PREMATURE FENCE RELEASE
========================================== */

const {
  isDeepStrictEqual
} = require("node:util");

const {
  createController
} = require("./lsp-live-close-notification-candidate");

const DATABASE = "livestreampro";

const HOST_PREFIX =
  "dpg-dc60omt6e07s73cdusbg-a";

const WRITER =
  "lsp_live_close_writer_v1";

const OBSERVER =
  "lsp_live_close_observer_v1";

function fail(code) {

  return Object.assign(
    new Error(code),
    { code }
  );

}

function ensure(ok, code) {

  if (!ok) throw fail(code);

}

/* ==========================================
   01 - RECEIPT RESULT VALIDATION
========================================== */

function verifyResult(result, intent, stage) {

  ensure(

    result?.ok === true &&

    result.stage === stage &&

    result.operationId === intent.operationId &&

    result.requestId === intent.requestId,

    "LIVE_CLOSE_SQL_RESULT_INVALID"

  );

  if (stage === "COMMITTED") {

    ensure(

      result.replayed === false &&

      typeof result.itemKey === "string" &&

      /^-?[0-9]+$/.test(result.itemKey),

      "LIVE_CLOSE_SQL_COMMIT_PROOF_INVALID"

    );

  }

  return result;

}

/* ==========================================
   02 - RESTRICTED SQL RECEIPT TRANSPORT

   Explicit configuration only.
   No automatic environment fallback.
========================================== */

function createReceiptTransport({

  host,

  writerPassword,

  observerPassword,

  ca,

  isRuntimeReady = () => false

} = {}) {

  ensure(

    typeof host === "string" &&

    (

      host === HOST_PREFIX ||

      (
        host.startsWith(HOST_PREFIX + ".") &&
        /^[a-z0-9.-]+\.render\.com$/.test(host)
      )

    ) &&

    typeof writerPassword === "string" &&

    writerPassword.length >= 32 &&

    typeof observerPassword === "string" &&

    observerPassword.length >= 32 &&

    writerPassword !== observerPassword &&

    typeof isRuntimeReady === "function",

    "LIVE_CLOSE_UNSAFE_SQL_CONFIG"

  );

  function assertReady() {

    ensure(

      isRuntimeReady() === true,

      "LIVE_CLOSE_RUNTIME_NOT_READY"

    );

  }

  /* Every operation uses its own connection. */

  async function transaction(

    role,

    readOnly,

    execute

  ) {

    assertReady();

    const { Client } = require("pg");

    const ssl = {

      rejectUnauthorized: true,

      servername: host,

      minVersion: "TLSv1.2"

    };

    if (ca !== undefined) {
      ssl.ca = ca;
    }

    const client = new Client({

      host,

      port: 5432,

      database: DATABASE,

      user: role,

      password:

        role === WRITER
          ? writerPassword
          : observerPassword,

      ssl,

      connectionTimeoutMillis: 5000,

      statement_timeout: 10000,

      lock_timeout: 3000,

      idle_in_transaction_session_timeout: 10000,

      application_name: "LSP-Live-Close-V1"

    });

    let began = false;

    let commitAttempted = false;

    try {

      await client.connect();

      ensure(

        client.connection.stream.encrypted === true &&

        client.connection.stream.authorized === true,

        "LIVE_CLOSE_TLS_NOT_VERIFIED"

      );

      await client.query(

        readOnly

          ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

          : "BEGIN"

      );

      began = true;

      if (!readOnly) {

        await client.query(

          "SET LOCAL synchronous_commit = on"

        );

      }

      const identity = await client.query(`

        SELECT

          current_database() AS db,

          current_user AS username,

          current_setting('fsync') AS fsync,

          current_setting(
            'transaction_read_only'
          ) AS read_only,

          current_setting(
            'synchronous_commit'
          ) AS synchronous_commit

      `);

      const row = identity.rows[0];

      ensure(

        row?.db === DATABASE &&

        row.username === role &&

        row.fsync === "on" &&

        row.read_only === (
          readOnly ? "on" : "off"
        ) &&

        (
          readOnly ||
          row.synchronous_commit === "on"
        ),

        "LIVE_CLOSE_UNSAFE_SQL_CONNECTION"

      );

      assertReady();

      const result = await execute(client);

      assertReady();

      if (readOnly) {

        await client.query("ROLLBACK");

        began = false;

        return result;

      }

      commitAttempted = true;

      const committed =
        await client.query("COMMIT");

      ensure(

        committed.command === "COMMIT",

        "LIVE_CLOSE_SQL_COMMIT_UNCONFIRMED"

      );

      began = false;

      return Object.freeze({

        ...result,

        committed: true

      });

    } catch (error) {

      if (commitAttempted) {

        // Never retry an uncertain COMMIT.

        throw fail(
          "LIVE_CLOSE_SQL_COMMIT_OUTCOME_UNKNOWN"
        );

      }

      if (began) {

        try {

          await client.query("ROLLBACK");

        } catch {

          throw fail(
            "LIVE_CLOSE_SQL_ROLLBACK_UNCONFIRMED"
          );

        }

      }

      throw error;

    } finally {

      // Never reuse a connection with unknown state.

      try {

        await client.end();

      } catch {}

    }

  }

  async function prepare(intent, authVersion) {

    return transaction(

      WRITER,

      false,

      async client => {

        const r = await client.query(`

          SELECT lsp_runtime.prepare_live_close_v1(

            $1::jsonb,

            $2::text

          ) AS result

        `, [

          JSON.stringify(intent),

          authVersion

        ]);

        ensure(

          r.rowCount === 1,

          "LIVE_CLOSE_PREPARE_RESULT_MISSING"

        );

        return verifyResult(

          r.rows[0].result,

          intent,

          "PREPARED"

        );

      }

    );

  }

  async function commit(intent, authVersion) {

    return transaction(

      WRITER,

      false,

      async client => {

        const r = await client.query(`

          SELECT lsp_runtime.commit_live_close_v1(

            $1::jsonb,

            $2::text

          ) AS result

        `, [

          JSON.stringify(intent),

          authVersion

        ]);

        ensure(

          r.rowCount === 1,

          "LIVE_CLOSE_COMMIT_RESULT_MISSING"

        );

        return verifyResult(

          r.rows[0].result,

          intent,

          "COMMITTED"

        );

      }

    );

  }

  async function observe(intent) {

    return transaction(

      OBSERVER,

      true,

      async client => {

        const r = await client.query(`

          SELECT lsp_runtime.read_live_close_v1(

            $1::uuid,

            $2::text

          ) AS result

        `, [

          intent.operationId,

          intent.requestId

        ]);

        ensure(

          r.rowCount === 1 &&

          r.rows[0].result !== null,

          "LIVE_CLOSE_RECEIPT_NOT_FOUND"

        );

        return r.rows[0].result;

      }

    );

  }

  return Object.freeze({

    prepare,

    commit,

    observe

  });

}

/* ==========================================
   03 - TRUSTED LIFECYCLE COORDINATOR

   All dependencies supplied by server.
   Never expose this API directly to clients.
========================================== */

function createLiveCloseCoordinator({

  generationStore,

  transport,

  authorizeClose,

  isCurrent,

  getAccount,

  isRuntimeReady = () => false

} = {}) {

  ensure(

    typeof generationStore?.close === "function" &&

    typeof generationStore?.isFenced === "function" &&

    typeof transport?.prepare === "function" &&

    typeof transport?.commit === "function" &&

    typeof transport?.observe === "function" &&

    typeof authorizeClose === "function" &&

    typeof isCurrent === "function" &&

    typeof getAccount === "function" &&

    typeof isRuntimeReady === "function",

    "LIVE_CLOSE_INVALID_DEPENDENCIES"

  );

  const operations = new Map();

  function assertReady() {

    ensure(

      isRuntimeReady() === true,

      "LIVE_CLOSE_RUNTIME_NOT_READY"

    );

  }

  async function accountVersion(g) {

    const account =
      await getAccount(g.ownerUid);

    ensure(

      account?.blocked === false &&

      typeof account.authVersion === "string" &&

      account.authVersion.length >= 1 &&

      account.authVersion.length <= 256,

      "LIVE_CLOSE_ACCOUNT_UNAVAILABLE"

    );

    return account.authVersion;

  }

  async function execute(g, context, entry) {

    let intent = null;

    let phase = "AUTHORIZATION";

    try {

      assertReady();

      ensure(

        await authorizeClose(g, context) === true &&

        isCurrent(g) === true,

        "LIVE_CLOSE_AUTHORIZATION_DENIED"

      );

      const authVersion =
        await accountVersion(g);

      assertReady();

      ensure(

        await authorizeClose(g, context) === true &&

        isCurrent(g) === true,

        "LIVE_CLOSE_GENERATION_CHANGED"

      );

      /* Durable close intent before SQL mutation. */

      phase = "PERSISTENCE";

      const closeTime = Date.now();

      const proof = generationStore.close(

        g,

        closeTime

      );

      ensure(

        generationStore.isFenced(g.roomId) === true,

        "LIVE_CLOSE_FENCE_MISSING"

      );

      /*
       * Reuse the existing notification controller
       * for exact stable intent construction only.
       *
       * Never call submit(): this path uses
       * the dedicated SQL receipt functions.
       */

      const builder = createController({

        isCurrent: () => false,

        getAccount: () => null,

        append: () => {
          throw fail(
            "LIVE_CLOSE_LEGACY_APPEND_FORBIDDEN"
          );
        },

        emit: () => {
          throw fail(
            "LIVE_CLOSE_PREMATURE_EMIT_FORBIDDEN"
          );
        }

      });

      intent = builder.prepare(proof);

      entry.operationId =
        intent.operationId;

      entry.requestId =
        intent.requestId;

      /* Durable PREPARED transaction. */

      phase = "SQL_PREPARE";

      assertReady();

      ensure(

        isCurrent(g) === true &&

        await accountVersion(g) === authVersion,

        "LIVE_CLOSE_AUTH_VERSION_CHANGED"

      );

      const prepared =

        await transport.prepare(

          intent,

          authVersion

        );

      verifyResult(
        prepared,
        intent,
        "PREPARED"
      );

      ensure(

        prepared.committed === true,

        "LIVE_CLOSE_PREPARE_UNCONFIRMED"

      );

      /* Atomic inbox + receipt transaction. */

      phase = "SQL_COMMIT";

      assertReady();

      ensure(

        isCurrent(g) === true &&

        await accountVersion(g) === authVersion,

        "LIVE_CLOSE_AUTH_VERSION_CHANGED"

      );

      const committed =

        await transport.commit(

          intent,

          authVersion

        );

      verifyResult(

        committed,

        intent,

        "COMMITTED"

      );

      ensure(

        committed.committed === true,

        "LIVE_CLOSE_COMMIT_UNCONFIRMED"

      );

      /* Fresh connection: verify durable receipt. */

      phase = "SQL_READBACK";

      const receipt =
        await transport.observe(intent);

      ensure(

        receipt?.stage === "COMMITTED" &&

        receipt.operationId ===
          intent.operationId &&

        receipt.requestId ===
          intent.requestId &&

        receipt.itemKey ===
          committed.itemKey &&

        typeof receipt.committedAt === "string" &&

        Number.isFinite(
          Date.parse(receipt.committedAt)
        ) &&

        isDeepStrictEqual(
          receipt.intent,
          intent
        ),

        "LIVE_CLOSE_RECEIPT_PROOF_MISMATCH"

      );

      ensure(

        generationStore.isFenced(g.roomId) === true,

        "LIVE_CLOSE_FENCE_MISSING"

      );

      entry.stage =
        "SQL_RECEIPT_VERIFIED_FENCED";

      /*
       * SQL completion is not room completion.
       *
       * No DONE marker.
       * No Socket.IO emit.
       * No PK settlement.
       * No fence release.
       */

      return Object.freeze({

        status: entry.stage,

        intent,

        itemKey: receipt.itemKey,

        receiptVerified: true,

        roomFenced: true,

        completionConfirmed: false,

        automaticReplay: false

      });

    } catch (error) {

      entry.stage =
        "CLOSE_UNCONFIRMED";

      // No durable close was attempted in AUTHORIZATION.
      // Permit a later explicit, independently authorized request.
      // Never evict after persistence or an uncertain SQL outcome.
      if (
        phase === "AUTHORIZATION" &&
        generationStore.isFenced(g.roomId) === false &&
        operations.get(g.roomId) === entry
      ) {
        operations.delete(g.roomId);
      }

      return Object.freeze({

        status: entry.stage,

        phase,

        code:
          /^[A-Z0-9_]{1,80}$/.test(
            error?.code || ""
          )

            ? error.code

            : "LIVE_CLOSE_UNCONFIRMED",

        operationId:
          intent?.operationId || null,

        requestId:
          intent?.requestId || null,

        roomFenced:
          generationStore.isFenced(g.roomId),

        completionConfirmed: false,

        automaticReplay: false

      });

    }

  }

  /* ========================================
     04 - SINGLE-FLIGHT SERVER ENTRYPOINT
  ======================================== */

  function close(input, context) {

    assertReady();

    ensure(

      typeof input?.roomId === "string" &&

      typeof input?.ownerUid === "string" &&

      Number.isSafeInteger(input?.liveStartTs) &&

      input.liveStartTs > 0,

      "LIVE_CLOSE_INVALID_GENERATION"

    );

    const g = Object.freeze({

      roomId: input.roomId,

      ownerUid: input.ownerUid,

      liveStartTs: input.liveStartTs

    });

    const key = JSON.stringify(g);

    const prior = operations.get(g.roomId);

    if (prior) {

      ensure(

        prior.key === key,

        "LIVE_CLOSE_GENERATION_CONFLICT"

      );

      return prior.promise;

    }

    const entry = {

      key,

      stage: "IN_FLIGHT",

      operationId: null,

      requestId: null,

      promise: null

    };

    operations.set(g.roomId, entry);

    entry.promise = Promise.resolve()

      .then(() => execute(

        g,

        context,

        entry

      ));

    return entry.promise;

  }

  function status(roomId) {

    const entry = operations.get(roomId);

    if (!entry) return null;

    return Object.freeze({

      stage: entry.stage,

      operationId: entry.operationId,

      requestId: entry.requestId

    });

  }

  return Object.freeze({

    close,

    status

  });

}

module.exports = Object.freeze({

  createReceiptTransport,

  createLiveCloseCoordinator

});