"use strict";

/* ==========================================
   AUTH WRITER INSTALLER V21D.4

   PRODUCTION DDL ONLY
   NO ACCOUNT DATA MODIFICATION
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const db = require("./lsp-database");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21D.4";

const ROLE = "lsp_auth_writer_v1";

const FUNCTION =
  "lsp_accounts.mutate_auth_v1" +
  "(text,text,text,text,text,text,text)";

const pass = name =>
  console.log("[CHECK]", name, "PASS");


async function main() {

  /* ========================================
     MAINTENANCE PROTECTION
  ======================================== */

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

    "LSP_AUTH_SQL_ENABLED",

    "LSP_AUTH_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",

    "LSP_PROFILE_SQL_READ_ENABLED",

    "LSP_PROFILE_SQL_WRITER_ENABLED"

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


  /* ========================================
     VERIFY DATABASE TARGET
  ======================================== */

  const target = new URL(
    process.env.LSP_DATABASE_URL
  );

  assert.equal(

    target.hostname,

    "dpg-dc60omt6e07s73cdusbg-a"

  );

  assert.equal(

    decodeURIComponent(
      target.pathname.slice(1)
    ),

    "livestreampro"

  );

  assert.ok(
    !target.port ||
    target.port === "5432"
  );


  const client =
    await db.getPool().connect();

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


    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    assert.deepEqual(
      identity.rows[0],
      {
        db: "livestreampro",
        fsync: "on",
        tls: true
      }
    );

    pass("PRODUCTION_DATABASE_TARGET");


    /* Coordinate with migration / backup */

    for (const id of [303001, 303007]) {

      const lock = await client.query(`

        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked

      `, [id]);

      assert.equal(
        lock.rows[0].locked,
        true
      );

    }


    /* ======================================
       REFUSE DUPLICATE INSTALLATION
    ====================================== */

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

    assert.equal(
      existing.rows[0].role_exists,
      false
    );

    assert.equal(
      existing.rows[0].function_exists,
      false
    );


    /* ======================================
       INSTALL AUTH WRITER DDL
    ====================================== */

    const sql = fs.readFileSync(

      path.join(
        __dirname,
        "lsp-auth-writer.sql"
      ),

      "utf8"

    );

    await client.query(sql);

    pass("AUTH_WRITER_FUNCTION_INSTALLED");


    /* ======================================
       RESTRICTED ROLE VERIFICATION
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


    const membership = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM pg_auth_members m

      JOIN pg_roles r ON r.oid = m.member

      WHERE r.rolname = $1

    `, [ROLE]);

    assert.equal(
      membership.rows[0].total,
      0
    );

    pass("RESTRICTED_AUTH_WRITER");


    /* ======================================
       DENY DIRECT TABLE ACCESS
    ====================================== */

    const tables = await client.query(`

      SELECT n.nspname, c.relname

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid = c.relnamespace

      WHERE left(n.nspname, 4) = 'lsp_'

      AND c.relkind IN (
        'r', 'p', 'v', 'm', 'f'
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

    assert.equal(tables.rowCount, 0);

    pass("DIRECT_PROJECT_TABLE_ACCESS_DENIED");


    /* ======================================
       FUNCTION PRIVILEGE ISOLATION
    ====================================== */

    const functions = await client.query(`

      SELECT

        p.oid::regprocedure::text AS name,

        p.oid = to_regprocedure($2)
          AS expected

      FROM pg_proc p

      JOIN pg_namespace n
        ON n.oid = p.pronamespace

      WHERE left(n.nspname, 4) = 'lsp_'

      AND has_schema_privilege(
        $1, n.oid, 'USAGE'
      )

      AND has_function_privilege(
        $1, p.oid, 'EXECUTE'
      )

    `, [ROLE, FUNCTION]);

    assert.equal(functions.rowCount, 1);

    assert.equal(
      functions.rows[0].expected,
      true
    );

    pass("AUTH_FUNCTION_PRIVILEGE_ISOLATED");


    /* ======================================
       VERIFY PUBLIC ACCESS DENIED
    ====================================== */

    const publicAccess =
      await client.query(`

        SELECT EXISTS (

          SELECT 1

          FROM pg_proc p

          CROSS JOIN LATERAL aclexplode(

            COALESCE(

              p.proacl,

              acldefault('f', p.proowner)

            )

          ) acl

          WHERE p.oid = to_regprocedure($1)

            AND acl.grantee = 0

            AND acl.privilege_type = 'EXECUTE'

        ) AS allowed

      `, [FUNCTION]);

    assert.equal(
      publicAccess.rows[0].allowed,
      false
    );

    pass("PUBLIC_FUNCTION_ACCESS_DENIED");


    /* ======================================
       SCHEMA CREATE PROTECTION
    ====================================== */

    const schemas = await client.query(`

      SELECT nspname

      FROM pg_namespace

      WHERE left(nspname, 4) = 'lsp_'

      AND has_schema_privilege(
        $1, oid, 'CREATE'
      )

    `, [ROLE]);

    assert.equal(schemas.rowCount, 0);

    pass("PROJECT_SCHEMA_CREATE_DENIED");


    /* ======================================
       COMMIT DDL
    ====================================== */

    commitAttempted = true;

    await client.query("COMMIT");

    pass("AUTH_WRITER_DDL_COMMITTED");


    console.log(JSON.stringify({

      version: VERSION,

      authWriterInstalled: true,

      restrictedRole: true,

      writerLoginEnabled: false,

      directTableAccess: false,

      additionalTables: 0,

      credentialsModified: 0,

      trustedDevicesModified: 0,

      walletModified: false,

      productionAuthWriterEnabled: false,

      status:
        "PASS_ATOMIC_AUTH_WRITER_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      discard = true;

      throw Object.assign(

        new Error("AUTH_DDL_COMMIT_UNKNOWN"),

        {
          code: "AUTH_DDL_COMMIT_UNKNOWN"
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


main()

  .catch(error => {

    process.exitCode = 1;

    console.error(

      "[AUTH WRITER INSTALL] FAILED",

      error.code || error.name

    );

  })

  .finally(async () => {

    await db.close();

  });