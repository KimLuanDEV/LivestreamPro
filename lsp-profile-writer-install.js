"use strict";

/* ==========================================
   PROFILE WRITER INSTALLER V21C.3

   EXCLUSIVE MAINTENANCE ONLY
   TRANSACTIONAL DDL
   NO PROFILE DATA MODIFICATION
========================================== */

const fs = require("node:fs");

const path = require("node:path");

const assert = require("node:assert/strict");

const db = require("./lsp-database");

const ROLE = "lsp_profile_writer_v1";

const FUNCTION =

  "lsp_accounts.update_display_profile_v1" +

  "(text,jsonb,jsonb)";


function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   MAINTENANCE GUARD
========================================== */

async function verifyMaintenance() {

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

  assert.equal(

    process.env.LSP_PROFILE_SQL_READ_ENABLED,

    "false"

  );

  const response = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {

      signal: AbortSignal.timeout(5000)

    }

  );

  assert.equal(response.ok, true);

  assert.equal(

    (await response.json()).mode,

    "WALLET_MIGRATION_EXCLUSIVE"

  );

  pass("MAINTENANCE_GUARD");

}


/* ==========================================
   VERIFY RESTRICTED PRIVILEGES
========================================== */

async function verifyPrivileges(client) {

  const role = await client.query(`

    SELECT

      rolcanlogin,

      rolsuper,

      rolcreatedb,

      rolcreaterole,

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

  pass("RESTRICTED_PROFILE_ROLE");


  /* Check all project tables */

  const grants = await client.query(`

    SELECT

      n.nspname AS schema,

      c.relname AS relation

    FROM pg_class c

    JOIN pg_namespace n

      ON n.oid = c.relnamespace

    WHERE

      left(n.nspname, 4) = 'lsp_'

      AND c.relkind IN ('r', 'p', 'v', 'f')

      AND (

        has_table_privilege(

          $1,

          c.oid,

          'SELECT,INSERT,UPDATE,DELETE,TRUNCATE'

        )

        OR

        has_any_column_privilege(

          $1,

          c.oid,

          'SELECT,INSERT,UPDATE'

        )

      )

  `, [ROLE]);

  assert.equal(

    grants.rowCount,

    0,

    "UNEXPECTED_PROJECT_TABLE_PRIVILEGE"

  );

  pass("DIRECT_TABLE_ACCESS_DENIED");


  const execution = await client.query(`

    SELECT

      has_function_privilege(

        $1,

        $2,

        'EXECUTE'

      ) AS allowed

  `, [ROLE, FUNCTION]);

  assert.equal(

    execution.rows[0].allowed,

    true

  );

  pass("PROFILE_FUNCTION_EXECUTION_ALLOWED");


  const publicAccess = await client.query(`

    SELECT EXISTS (

      SELECT 1

      FROM pg_proc p

      CROSS JOIN LATERAL aclexplode(

        COALESCE(

          p.proacl,

          acldefault('f', p.proowner)

        )

      ) acl

      WHERE

        p.oid = to_regprocedure($1)

        AND acl.grantee = 0

        AND acl.privilege_type = 'EXECUTE'

    ) AS allowed

  `, [FUNCTION]);

  assert.equal(

    publicAccess.rows[0].allowed,

    false

  );

  pass("PUBLIC_FUNCTION_ACCESS_DENIED");

}


/* ==========================================
   INSTALLATION
========================================== */

async function main() {

  await verifyMaintenance();

  const sql = fs.readFileSync(

    path.join(

      __dirname,

      "lsp-profile-writer.sql"

    ),

    "utf8"

  );

  const client =

    await db.getPool().connect();

  let discard = false;

  try {

    await client.query("BEGIN");

    await client.query(

      "SET LOCAL lock_timeout = '5s'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );


    const identity = await client.query(`

      SELECT

        current_database() AS database,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const target = identity.rows[0];

    assert.equal(

      target.database,

      "livestreampro"

    );

    assert.equal(target.fsync, "on");

    assert.equal(target.tls, true);

    pass("PRODUCTION_DATABASE_TARGET");


    /* Refuse to overwrite existing role */

    const existing = await client.query(`

      SELECT EXISTS (

        SELECT 1

        FROM pg_roles

        WHERE rolname = $1

      ) AS role_exists,

      to_regprocedure($2)

        IS NOT NULL AS function_exists

    `, [ROLE, FUNCTION]);

    assert.equal(

      existing.rows[0].role_exists,

      false,

      "PROFILE_WRITER_ROLE_ALREADY_EXISTS"

    );

    assert.equal(

      existing.rows[0].function_exists,

      false,

      "PROFILE_WRITER_FUNCTION_ALREADY_EXISTS"

    );


    /* Install role and function */

    await client.query(sql);

    pass("PROFILE_WRITER_DDL_INSTALLED");


    await verifyPrivileges(client);


    await client.query("COMMIT");

    pass("DDL_TRANSACTION_COMMITTED");


    console.log(JSON.stringify({

      version:

        "V3.0I.4C.3G.4D.10B.21C.3",

      profileWriterRoleCreated: true,

      profileWriterFunctionCreated: true,

      restrictedPrivilegesVerified: true,

      directTableAccess: false,

      writerLoginEnabled: false,

      profileDataModified: false,

      walletModified: false,

      additionalTables: 0,

      profileAuthorityCutover: false,

      status:

        "PASS_RESTRICTED_PROFILE_WRITER_INSTALL"

    }, null, 2));

  } catch (error) {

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

      "[PROFILE WRITER INSTALL] FAILED",

      error.code || error.name,

      error.message

    );

  })

  .finally(async () => {

    await db.close();

  });