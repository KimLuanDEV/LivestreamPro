"use strict";

/* ==========================================
   LIVESTREAM PRO ACCOUNT REGISTRATION

   V3.0I.4C.3G.4D.10B.21D.2
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const { Pool } = require("pg");

const db = require("./lsp-database");

const VERSION = "V3.0I.4C.3G.4D.10B.21D.2";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";

const DATABASE = "livestreampro";

const ROLE = "lsp_account_creator_v1";

const FUNCTION =
  "lsp_accounts.register_account_v1" +
  "(text,text,text,text)";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   SAFE REGISTRATION INPUT
========================================== */

function validateUid(uid) {

  ensure(

    typeof uid === "string" &&

    uid.length >= 1 &&

    uid.length <= 128 &&

    uid.trim() === uid &&

    !/[\u0000-\u001f\u007f]/.test(uid) &&

    uid !== "prototype" &&

    !Object.hasOwn(Object.prototype, uid),

    "ACCOUNT_INVALID_UID"

  );

}


function validateHash(hash) {

  ensure(

    typeof hash === "string" &&

    /^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/
      .test(hash),

    "ACCOUNT_INVALID_HASH"

  );

}


/* ==========================================
   VERIFY PRODUCTION TARGET
========================================== */

function verifyTarget() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname === HOST &&

    decodeURIComponent(
      url.pathname.slice(1)
    ) === DATABASE &&

    (!url.port || url.port === "5432"),

    "UNSAFE_ACCOUNT_DATABASE_TARGET"

  );

}


async function verifyConnection(
  client,
  expectedRole = null
) {

  const result = await client.query(`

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

  const row = result.rows[0];

  ensure(

    row.db === DATABASE &&

    row.fsync === "on" &&

    row.tls === true &&

    (
      expectedRole === null ||
      row.username === expectedRole
    ),

    "UNSAFE_ACCOUNT_CONNECTION"

  );

}


/* ==========================================
   MAINTENANCE INSTALLATION
========================================== */

async function install() {

  verifyTarget();

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(
    authority.jsonAuthoritative,
    true
  );

  assert.equal(
    authority.runtimeWriterEnabled,
    false
  );

  for (const key of [

    "LSP_PROFILE_SQL_READ_ENABLED",

    "LSP_PROFILE_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED"

  ]) {

    assert.notEqual(
      process.env[key],
      "true"
    );

  }

  const guard = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {
      signal: AbortSignal.timeout(5000)
    }

  );

  assert.equal(guard.ok, true);

  assert.equal(

    (await guard.json()).mode,

    "WALLET_MIGRATION_EXCLUSIVE"

  );

  pass("MAINTENANCE_GUARD");


  const sql = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-account-registration.sql"
    ),

    "utf8"

  );

  const client = await db.getPool().connect();

  let discard = false;
  let commitAttempted = false;

  try {

    await client.query("BEGIN");

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    await verifyConnection(client);

    pass("PRODUCTION_DATABASE_TARGET");


    /* Coordinate with migration and backup */

    for (const lockId of [303001, 303007]) {

      const lock = await client.query(`

        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked

      `, [lockId]);

      ensure(

        lock.rows[0].locked === true,

        "ACCOUNT_MIGRATION_LOCK_BUSY"

      );

    }


    /* Refuse duplicate installation */

    const existing = await client.query(`

      SELECT

        EXISTS (

          SELECT 1
          FROM pg_roles
          WHERE rolname = $1

        ) AS role_exists,

        to_regprocedure($2)
          IS NOT NULL AS function_exists

    `, [ROLE, FUNCTION]);

    ensure(

      !existing.rows[0].role_exists &&

      !existing.rows[0].function_exists,

      "ACCOUNT_CREATOR_ALREADY_INSTALLED"

    );


    /* Install actual Production DDL */

    await client.query(sql);

    pass("ACCOUNT_REGISTRATION_FUNCTION_INSTALLED");


    /* ======================================
       VERIFY RESTRICTED SERVICE ROLE
    ====================================== */

    const role = await client.query(`

      SELECT

        rolcanlogin,

        rolsuper,

        rolcreatedb,

        rolcreaterole,

        rolinherit,

        rolreplication,

        rolbypassrls

      FROM pg_roles

      WHERE rolname = $1

    `, [ROLE]);

    assert.equal(role.rowCount, 1);

    assert.ok(

      Object.values(role.rows[0])
        .every(value => value === false)

    );

    pass("RESTRICTED_ACCOUNT_CREATOR");


    const memberships = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM pg_auth_members m

      JOIN pg_roles r ON r.oid = m.member

      WHERE r.rolname = $1

    `, [ROLE]);

    assert.equal(
      memberships.rows[0].total,
      0
    );


    /* ======================================
       DENY DIRECT PROJECT TABLE ACCESS
    ====================================== */

    const grants = await client.query(`

      SELECT n.nspname, c.relname

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid = c.relnamespace

      WHERE left(n.nspname, 4) = 'lsp_'

        AND c.relkind IN (
          'r', 'p', 'v', 'f', 'm'
        )

        AND (

          has_table_privilege(

            $1,
            c.oid,

            'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'

          )

          OR has_any_column_privilege(

            $1,
            c.oid,

            'SELECT,INSERT,UPDATE,REFERENCES'

          )

        )

    `, [ROLE]);

    assert.equal(grants.rowCount, 0);

    pass("DIRECT_PROJECT_TABLE_ACCESS_DENIED");


    /* ======================================
       VERIFY FUNCTION EXECUTION
    ====================================== */

    const permission = await client.query(`

      SELECT

        has_function_privilege(

          $1,
          $2,
          'EXECUTE'

        ) AS allowed,

        EXISTS (

          SELECT 1

          FROM pg_proc p

          CROSS JOIN LATERAL aclexplode(

            COALESCE(

              p.proacl,

              acldefault('f', p.proowner)

            )

          ) acl

          WHERE p.oid = to_regprocedure($2)

            AND acl.grantee = 0

            AND acl.privilege_type = 'EXECUTE'

        ) AS public_access

    `, [ROLE, FUNCTION]);

    assert.equal(
      permission.rows[0].allowed,
      true
    );

    assert.equal(
      permission.rows[0].public_access,
      false
    );

    pass("RESTRICTED_FUNCTION_EXECUTION");


    const schemas = await client.query(`

      SELECT nspname

      FROM pg_namespace

      WHERE left(nspname, 4) = 'lsp_'

        AND has_schema_privilege(

          $1,
          oid,
          'CREATE'

        )

    `, [ROLE]);

    assert.equal(schemas.rowCount, 0);

    pass("PROJECT_SCHEMA_CREATE_DENIED");


    commitAttempted = true;

    await client.query("COMMIT");

    pass("ACCOUNT_REGISTRATION_DDL_COMMITTED");


    console.log(JSON.stringify({

      version: VERSION,

      registrationFunctionInstalled: true,

      restrictedCreatorRole: true,

      creatorLoginEnabled: false,

      directTableAccess: false,

      additionalTables: 0,

      accountsCreated: 0,

      existingWalletsModified: false,

      productionRegistrationEnabled: false,

      status: "PASS_ATOMIC_ACCOUNT_REGISTRATION_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      discard = true;

      throw Object.assign(

        new Error("ACCOUNT_INSTALL_COMMIT_UNKNOWN"),

        {
          code: "ACCOUNT_INSTALL_COMMIT_UNKNOWN"
        }

      );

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
   PRODUCTION REGISTRATION SERVICE
========================================== */

function createRegistrationService() {

  let pool = null;


  function assertAuthority() {

    const authority =
      require("./lsp-wallet-authority").status();

    ensure(

      process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED
        === "true" &&

      process.env.LSP_PROFILE_SQL_READ_ENABLED
        === "true" &&

      process.env.LSP_PROFILE_SQL_WRITER_ENABLED
        === "true" &&

      authority.sqlAuthoritative === true &&

      authority.runtimeWriterEnabled === true &&

      authority.cutoverReady === true,

      "ACCOUNT_SQL_REGISTRATION_DISABLED"

    );

  }


  /* ========================================
     DEDICATED ACCOUNT CREATOR POOL
  ======================================== */

  function getPool() {

    if (pool) return pool;

    verifyTarget();

    const password =
      process.env.LSP_ACCOUNT_CREATOR_PASSWORD;

    ensure(

      typeof password === "string" &&

      /^[\x21-\x7e]{32,128}$/.test(password),

      "INVALID_ACCOUNT_CREATOR_PASSWORD"

    );

    pool = new Pool({

      host: HOST,

      port: 5432,

      database: DATABASE,

      user: ROLE,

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

        "LSP-Production-Account-Creator"

    });

    pool.on("error", () => {

      console.error(
        "[ACCOUNT CREATOR] IDLE_CONNECTION_ERROR"
      );

    });

    return pool;

  }


  /* ========================================
     ATOMIC ACCOUNT REGISTRATION
  ======================================== */

async function registerAccount({

  uid,

  passwordHash,

  securityHash,

  assertAuthorized

}) {

  ensure(

    typeof assertAuthorized === "function",

    "ACCOUNT_AUTHORIZATION_REQUIRED"

  );

    assertAuthority();

    validateUid(uid);

    validateHash(passwordHash);

    validateHash(securityHash);

    const authVersion = crypto

      .randomBytes(32)

      .toString("hex");


    const client = await getPool().connect();

    let discard = false;
    let commitAttempted = false;

    try {

      await client.query("BEGIN");

      await client.query(
        "SET LOCAL synchronous_commit = on"
      );

await verifyConnection(client, ROLE);

assertAuthority();

ensure(

  assertAuthorized() === true,

  "ACCOUNT_AUTHORIZATION_DENIED"

);

      /* ====================================
         CALL RESTRICTED SQL FUNCTION
      ==================================== */

      const result = await client.query(`

        SELECT

          lsp_accounts.register_account_v1(

            $1::text,

            $2::text,

            $3::text,

            $4::text

          ) AS result

      `, [

        uid,

        passwordHash,

        securityHash,

        authVersion

      ]);

      const account = result.rows[0]?.result;

      ensure(

        result.rowCount === 1 &&

        account?.ok === true &&

        account?.created === true &&

        account.uid === uid,

        "INVALID_ACCOUNT_REGISTRATION_RESULT"

      );


      /* Confirm durable commit */

  commitAttempted = true;

const committed = await client.query("COMMIT");

ensure(

  committed.command === "COMMIT",

  "ACCOUNT_COMMIT_NOT_CONFIRMED"

);


      return Object.freeze({

        ok: true,

        uid,

        created: true

      });

    } catch (error) {

      if (commitAttempted) {

        discard = true;

        throw Object.assign(

          new Error("ACCOUNT_COMMIT_OUTCOME_UNKNOWN"),

          {
            code: "ACCOUNT_COMMIT_OUTCOME_UNKNOWN"
          }

        );

      }

      try {

        await client.query("ROLLBACK");

      } catch {

        discard = true;

      }


      /* Duplicate account protection */

      if (error?.code === "23505") {

        throw Object.assign(

          new Error("ACCOUNT_ALREADY_EXISTS"),

          {
            code: "ACCOUNT_ALREADY_EXISTS"
          }

        );

      }

      if (

        error?.code === "P0001" &&

        /^ACCOUNT_[A-Z0-9_]{1,64}$/.test(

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

      client.release(discard);

    }

  }


  async function close() {

    if (!pool) return;

    await pool.end();

    pool = null;

  }


  function stats() {

    return {

      enabled:

        process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED

          === "true",

      poolCreated: pool !== null

    };

  }


  return Object.freeze({

    registerAccount,

    close,

    stats

  });

}


/* ==========================================
   EXPORT
========================================== */

module.exports = Object.freeze({

  VERSION,

  validateUid,

  createRegistrationService

});


/* ==========================================
   INSTALL COMMAND
========================================== */

if (require.main === module) {

  if (process.argv[2] !== "--install") {

    console.error(

      "Usage: node lsp-account-registration.js --install"

    );

    process.exitCode = 1;

  } else {

    install()

      .catch(error => {

        process.exitCode = 1;

        console.error(

          "[ACCOUNT REGISTRATION INSTALL] FAILED",

          error.code || error.name

        );

      })

      .finally(async () => {

        await db.close();

      });

  }

}

