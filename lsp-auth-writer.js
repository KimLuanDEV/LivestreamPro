"use strict";

/* ==========================================
   LIVESTREAM PRO AUTH WRITER
   V3.0I.4C.3G.4D.10B.21D.4
========================================== */

const crypto = require("node:crypto");

const { Pool } = require("pg");

const authRuntime =
  require("./lsp-auth-runtime");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21D.4";

const HOST =
  "dpg-dc60omt6e07s73cdusbg-a";

const DATABASE = "livestreampro";

const ROLE = "lsp_auth_writer_v1";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


function createAuthWriter() {

  let pool = null;

  const pending = new Set();


  /* ========================================
     PRODUCTION AUTHORITY GUARD
  ======================================== */

  function assertAuthority() {

    const wallet =
      require("./lsp-wallet-authority").status();

    ensure(

      process.env.LSP_AUTH_SQL_ENABLED
        === "true" &&

      process.env.LSP_AUTH_SQL_WRITER_ENABLED
        === "true" &&

      wallet.sqlAuthoritative === true &&

      wallet.runtimeWriterEnabled === true &&

      wallet.cutoverReady === true,

      "AUTH_SQL_WRITER_DISABLED"

    );

  }


  /* ========================================
     DEDICATED WRITER CONNECTION POOL
  ======================================== */

  function getPool() {

    if (pool) return pool;

    const url = new URL(
      process.env.LSP_DATABASE_URL
    );

    ensure(

      url.hostname === HOST &&

      decodeURIComponent(
        url.pathname.slice(1)
      ) === DATABASE &&

      (!url.port || url.port === "5432"),

      "UNSAFE_AUTH_DATABASE_TARGET"

    );

    const password =
      process.env.LSP_AUTH_WRITER_PASSWORD;

    ensure(

      typeof password === "string" &&

      /^[\x21-\x7e]{32,128}$/.test(password),

      "INVALID_AUTH_WRITER_PASSWORD"

    );


    /* Require verified TLS certificate */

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

      application_name:

        "LSP-Production-Auth-Writer"

    });

    pool.on("error", () => {

      console.error(

        "[AUTH WRITER] IDLE_CONNECTION_ERROR"

      );

    });

    return pool;

  }


  /* ========================================
     ATOMIC AUTHENTICATION TRANSACTION
  ======================================== */

  async function execute({

    uid,

    action,

    expectedVersion,

    newHash = null,

    newVersion = null,

    newDigest = null,

    priorDigest = null,

    assertAuthorized

  }) {

    assertAuthority();

    ensure(

      typeof uid === "string" &&

      uid.length > 0 &&

      uid.length <= 128,

      "AUTH_INVALID_UID"

    );

    ensure(

      typeof assertAuthorized === "function",

      "AUTH_AUTHORIZATION_REQUIRED"

    );

    ensure(

      !pending.has(uid),

      "AUTH_UPDATE_BUSY"

    );

    pending.add(uid);

    let client;

    let discard = false;

    let commitAttempted = false;

    try {

      client = await getPool().connect();

      await client.query("BEGIN");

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

        row.db === DATABASE &&

        row.username === ROLE &&

        row.fsync === "on" &&

        row.tls === true,

        "UNSAFE_AUTH_WRITER_CONNECTION"

      );


      /* Final server authorization */

      assertAuthority();

      ensure(

        assertAuthorized() === true,

        "AUTH_AUTHORIZATION_DENIED"

      );


      const result = await client.query(`

        SELECT

          lsp_accounts.mutate_auth_v1(

            $1::text,

            $2::text,

            $3::text,

            $4::text,

            $5::text,

            $6::text,

            $7::text

          ) AS result

      `, [

        uid,

        action,

        expectedVersion,

        newHash,

        newVersion,

        newDigest,

        priorDigest

      ]);


      const outcome =
        result.rows[0]?.result;

      ensure(

        result.rowCount === 1 &&

        outcome?.ok === true &&

        outcome.uid === uid &&

        outcome.authVersion ===
          (newVersion ?? expectedVersion),

        "INVALID_AUTH_WRITER_RESULT"

      );


      if (action === "issue_device") {

        ensure(

          Number.isSafeInteger(
            outcome.expiresAt
          ) &&

          outcome.expiresAt > Date.now(),

          "INVALID_DEVICE_EXPIRATION"

        );

      } else {

        ensure(

          outcome.sessionsRevoked === true,

          "AUTH_REVOCATION_NOT_CONFIRMED"

        );

      }


      commitAttempted = true;

      const committed =
        await client.query("COMMIT");

      ensure(

        committed.command === "COMMIT",

        "AUTH_COMMIT_NOT_CONFIRMED"

      );

      return Object.freeze(outcome);

    } catch (error) {

      if (commitAttempted) {

        discard = true;

        throw Object.assign(

          new Error("AUTH_COMMIT_OUTCOME_UNKNOWN"),

          {
            code: "AUTH_COMMIT_OUTCOME_UNKNOWN"
          }

        );

      }

      if (client) {

        try {

          await client.query("ROLLBACK");

        } catch {

          discard = true;

        }

      }

      if (

        error?.code === "P0001" &&

        /^AUTH_[A-Z0-9_]{1,64}$/.test(

          error.message || ""

        )

      ) {

        throw Object.assign(

          new Error(error.message),

          { code: error.message }

        );

      }

      throw error;

    } finally {

      if (client) {

        client.release(discard);

      }

      pending.delete(uid);

    }

  }


  /* ========================================
     VERIFY LOGIN AND ISSUE TRUSTED DEVICE

     Raw token returned only after COMMIT.
  ======================================== */

  async function loginAndIssueDevice({

    uid,

    password,

    securityCode,

    trustedToken,

    assertAuthorized

  }) {

    assertAuthority();

    const verified = await authRuntime.verifyLogin({

      uid,

      password,

      securityCode,

      trustedToken

    });

    if (!verified.ok) {

      return { ok: false };

    }

    const priorDigest =

      verified.verifiedByTrustedDevice

        ? authRuntime.digestTrustedToken(
            trustedToken
          )

        : null;


    ensure(

      verified.verifiedBySecurityCode === true ||

      (
        verified.verifiedByTrustedDevice === true &&
        priorDigest !== null
      ),

      "AUTH_LOGIN_PROOF_REQUIRED"

    );


    const token = crypto

      .randomBytes(24)

      .toString("hex");


    const outcome = await execute({

      uid,

      action: "issue_device",

      expectedVersion:
        verified.authVersion,

      newDigest:
        authRuntime.digestTrustedToken(token),

      priorDigest,

      assertAuthorized

    });


    return Object.freeze({

      ok: true,

      uid,

      authVersion: outcome.authVersion,

      trustedToken: token,

      expiresAt: outcome.expiresAt

    });

  }


  /* ========================================
     VERIFIED CREDENTIAL MUTATION

     INTERNAL BACKEND ONLY

     Caller MUST verify current security code,
     session ownership / recovery authorization,
     rate limits and current authVersion.
  ======================================== */

  async function mutateVerifiedCredential({

    uid,

    action,

    expectedVersion,

    newHash = null,

    assertAuthorized

  }) {

    assertAuthority();

    ensure(

      [

        "change_password",

        "change_security_code",

        "revoke_sessions"

      ].includes(action),

      "AUTH_INVALID_ACTION"

    );


    if (action === "revoke_sessions") {

      ensure(

        newHash === null,

        "AUTH_UNEXPECTED_HASH"

      );

    } else {

      ensure(

        typeof newHash === "string" &&

        /^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/
          .test(newHash),

        "AUTH_INVALID_NEW_HASH"

      );

    }


    return execute({

      uid,

      action,

      expectedVersion,

      newHash,

      newVersion: crypto

        .randomBytes(32)

        .toString("hex"),

      assertAuthorized

    });

  }


  function stats() {

    return {

      version: VERSION,

      enabled:

        process.env.LSP_AUTH_SQL_WRITER_ENABLED

          === "true",

      poolCreated: pool !== null,

      activeUpdates: pending.size

    };

  }


  async function close() {

    if (!pool) return;

    await pool.end();

    pool = null;

  }


  return Object.freeze({

    loginAndIssueDevice,

    mutateVerifiedCredential,

    stats,

    close

  });

}


module.exports = Object.freeze({

  VERSION,

  createAuthWriter

});