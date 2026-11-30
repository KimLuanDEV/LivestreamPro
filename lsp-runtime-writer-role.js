"use strict";

/* ==========================================
   LIVESTREAM PRO RUNTIME WRITER

   V3.0I.4C.3G.4D.10B.9C

   LEAST PRIVILEGE DATABASE ROLE
   NOLOGIN UNTIL AUTHORITY CUTOVER
========================================== */

const assert = require("node:assert/strict");

const db = require("./lsp-database");
const schema = require("./lsp-runtime-schema");
const backup = require("./lsp-pg-backup");

const VERSION = "V3.0I.4C.3G.4D.10B.9C";

const ROLE = "lsp_runtime_writer_v1";

const DATABASE = "livestreampro";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";


/* ==========================================
   EXACT COLUMN PERMISSION POLICY
========================================== */

const POLICY = Object.freeze({

  "lsp_runtime.wallets": {

    insert: [],

    update: [
      "coins",
      "coin_received",
      "coin_deposit",
      "coin_sent",
      "revision"
    ]

  },

  "lsp_runtime.holds": {

    insert: [
      "uid",
      "hold_id",
      "asset",
      "amount",
      "status",
      "created_operation_id"
    ],

    update: [
      "status",
      "terminal_operation_id",
      "updated_at"
    ]

  },

  "lsp_runtime.operations": {

    insert: [
      "operation_id",
      "actor_scope",
      "request_id",
      "operation_type",
      "payload_sha256",
      "receipt"
    ],

    update: []

  },

  "lsp_runtime.ledger": {

    insert: [
      "uid",
      "revision",
      "operation_id",
      "asset",
      "delta",
      "balance_before",
      "balance_after"
    ],

    update: []

  }

});


function pass(name) {

  console.log("[CHECK]", name, "PASS");

}

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}


/* ==========================================
   STRICT PRODUCTION TARGET
========================================== */

function validateEnvironment() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  assert.equal(url.hostname, HOST);

  assert.equal(

    decodeURIComponent(url.pathname.slice(1)),

    DATABASE

  );

  assert.equal(backup.CURRENT_MANIFEST, 6);

  assert.equal(backup.minimumManifest(), 6);

  assert.equal(
    backup.manifestTables(6).length,
    22
  );

}


/* ==========================================
   CREATE RESTRICTED WRITER ROLE
========================================== */

async function createWriterRole(client) {

  const existing = await client.query(`

    SELECT EXISTS (

      SELECT 1

      FROM pg_roles

      WHERE rolname = $1

    ) AS found

  `, [ROLE]);

  ensure(

    !existing.rows[0].found,

    "WRITER_ROLE_ALREADY_EXISTS"

  );

  await client.query(`

    CREATE ROLE lsp_runtime_writer_v1

    NOLOGIN

    NOSUPERUSER

    NOCREATEDB

    NOCREATEROLE

    NOINHERIT

    NOREPLICATION

    NOBYPASSRLS

    CONNECTION LIMIT 3

  `);

  await client.query(`

    GRANT CONNECT ON DATABASE livestreampro

    TO lsp_runtime_writer_v1;


    GRANT USAGE ON SCHEMA lsp_runtime

    TO lsp_runtime_writer_v1;

  `);


  /* Apply only the declared permissions */

  for (const [table, policy] of
    Object.entries(POLICY)) {

    await client.query(`

      GRANT SELECT ON TABLE ${table}

      TO lsp_runtime_writer_v1

    `);

    if (policy.insert.length) {

      await client.query(`

        GRANT INSERT (${policy.insert.join(",")})

        ON TABLE ${table}

        TO lsp_runtime_writer_v1

      `);

    }

    if (policy.update.length) {

      await client.query(`

        GRANT UPDATE (${policy.update.join(",")})

        ON TABLE ${table}

        TO lsp_runtime_writer_v1

      `);

    }

  }

  pass("RESTRICTED_WRITER_ROLE_CREATED");

}


/* ==========================================
   VERIFY ROLE SECURITY
========================================== */

async function verifyRole(client) {

  const result = await client.query(`

    SELECT

      rolcanlogin,

      rolsuper,

      rolcreatedb,

      rolcreaterole,

      rolreplication,

      rolbypassrls,

      rolinherit,

      rolconnlimit,

      EXISTS (

        SELECT 1

        FROM pg_auth_members m

        WHERE m.member = r.oid

      ) AS has_memberships

    FROM pg_roles r

    WHERE rolname = $1

  `, [ROLE]);

  assert.equal(result.rowCount, 1);

  const role = result.rows[0];

  for (const field of [

    "rolcanlogin",

    "rolsuper",

    "rolcreatedb",

    "rolcreaterole",

    "rolreplication",

    "rolbypassrls",

    "rolinherit",

    "has_memberships"

  ]) {

    assert.equal(role[field], false, field);

  }

  assert.equal(role.rolconnlimit, 3);

  pass("WRITER_NOLOGIN_VERIFIED");

  pass("WRITER_ADMIN_PRIVILEGES_DENIED");

  pass("WRITER_ROLE_INHERITANCE_DENIED");

}


/* ==========================================
   VERIFY ALL 22 PROJECT TABLES
========================================== */

async function verifyTablePermissions(client) {

  const result = await client.query(`

    SELECT

      c.oid,

      n.nspname || '.' || c.relname AS name,

      pg_get_userbyid(c.relowner) = $1
        AS is_owner,

      has_table_privilege(
        $1, c.oid, 'SELECT'
      ) AS can_select,

      has_table_privilege(
        $1, c.oid, 'INSERT'
      ) AS full_insert,

      has_table_privilege(
        $1, c.oid, 'UPDATE'
      ) AS full_update,

      has_table_privilege(
        $1, c.oid, 'DELETE'
      ) AS can_delete,

      has_table_privilege(
        $1, c.oid, 'TRUNCATE'
      ) AS can_truncate,

      has_table_privilege(
        $1, c.oid, 'TRIGGER'
      ) AS can_trigger,

      has_table_privilege(
        $1, c.oid, 'MAINTAIN'
      ) AS can_maintain

    FROM pg_class c

    JOIN pg_namespace n

      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 4) = 'lsp_'

    AND c.relkind IN ('r','p','f','m')

    ORDER BY
  n.nspname COLLATE "C",
  c.relname COLLATE "C"

  `, [ROLE]);

  assert.equal(result.rowCount, 22);

  assert.deepEqual(

    result.rows.map(row => row.name).sort(),

    backup.manifestTables(6)
      .map(row => row[0])
      .sort()

  );

  for (const table of result.rows) {

    const runtime = Object.hasOwn(
      POLICY,
      table.name
    );

    const policy = runtime

      ? POLICY[table.name]

      : { insert: [], update: [] };

    assert.equal(table.is_owner, false);

    assert.equal(table.can_select, runtime);

    assert.equal(table.full_insert, false);

    assert.equal(table.full_update, false);

    assert.equal(table.can_delete, false);

    assert.equal(table.can_truncate, false);

    assert.equal(table.can_trigger, false);

    assert.equal(table.can_maintain, false);


    /* Verify effective permissions,
       including PUBLIC grants. */

    const columns = await client.query(`

      SELECT

        attname AS name,

        has_column_privilege(
          $1, attrelid, attnum, 'SELECT'
        ) AS readable,

        has_column_privilege(
          $1, attrelid, attnum, 'INSERT'
        ) AS insertable,

        has_column_privilege(
          $1, attrelid, attnum, 'UPDATE'
        ) AS updatable,

        has_column_privilege(
          $1, attrelid, attnum, 'REFERENCES'
        ) AS referenceable

      FROM pg_attribute

      WHERE attrelid = $2::oid

      AND attnum > 0

      AND NOT attisdropped

    `, [ROLE, table.oid]);

    for (const column of columns.rows) {

      assert.equal(
        column.readable,
        runtime
      );

      assert.equal(

        column.insertable,

        policy.insert.includes(column.name)

      );

      assert.equal(

        column.updatable,

        policy.update.includes(column.name)

      );

      assert.equal(
        column.referenceable,
        false
      );

    }

    for (const [permission, expected] of [

      ["insertable", policy.insert],

      ["updatable", policy.update]

    ]) {

      assert.deepEqual(

        columns.rows

          .filter(row => row[permission])

          .map(row => row.name)

          .sort(),

        [...expected].sort()

      );

    }

  }

  pass("ALL_22_TABLE_PERMISSIONS_VERIFIED");

  pass("HISTORICAL_18_TABLES_ACCESS_DENIED");

  pass("WALLET_OPENING_FIELDS_PROTECTED");

  pass("HOLD_UPDATE_COLUMNS_RESTRICTED");

  pass("OPERATIONS_UPDATE_DENIED");

  pass("LEDGER_UPDATE_DENIED");

  pass("DELETE_AND_TRUNCATE_DENIED");

}


/* ==========================================
   SCHEMA AND DATABASE PERMISSIONS
========================================== */

async function verifySchemaPermissions(client) {

  const result = await client.query(`

    SELECT

      has_schema_privilege(
        $1, 'lsp_runtime', 'USAGE'
      ) AS runtime_usage,

      has_schema_privilege(
        $1, 'lsp_runtime', 'CREATE'
      ) AS runtime_create,

      has_database_privilege(
        $1, current_database(), 'CONNECT'
      ) AS database_connect,

      has_database_privilege(
        $1, current_database(), 'CREATE'
      ) AS database_create

  `, [ROLE]);

  assert.deepEqual(result.rows[0], {

    runtime_usage: true,

    runtime_create: false,

    database_connect: true,

    database_create: false

  });

  pass("SCHEMA_CREATE_DENIED");

  pass("DATABASE_CREATE_DENIED");

}


async function verifyPermissions(client) {

  await verifyRole(client);

  await verifyTablePermissions(client);

  await verifySchemaPermissions(client);

}


/* ==========================================
   PROVISION DURING MAINTENANCE
========================================== */

async function provision(client) {

  const pid = await schema.maintenanceGuard();

  const source = schema.sourceFingerprint();

  await client.query("BEGIN");

  try {

    await client.query(`

      SET LOCAL TIME ZONE 'UTC';

      SET LOCAL statement_timeout = '60s';

      SET LOCAL lock_timeout = '5s';

      SET LOCAL synchronous_commit = on;

    `);

    await schema.lockMigration(client);

    await client.query(`

      LOCK TABLE

        lsp_runtime.wallets,

        lsp_runtime.holds,

        lsp_runtime.operations,

        lsp_runtime.ledger

      IN SHARE ROW EXCLUSIVE MODE

    `);

    const before = await schema.verifyOpening(
      client
    );

    await createWriterRole(client);

    await verifyPermissions(client);

    const after = await schema.verifyOpening(
      client
    );

    assert.deepEqual(after, before);

    assert.equal(

      schema.sourceFingerprint(),

      source

    );

    assert.equal(

      await schema.maintenanceGuard(),

      pid

    );

    await client.query("COMMIT");

    pass("WRITER_ROLE_COMMITTED");

  } catch (error) {

    await client.query("ROLLBACK")

      .catch(() => {});

    throw error;

  }

}


/* ==========================================
   INDEPENDENT POSTCOMMIT VERIFICATION
========================================== */

async function verifyCommitted() {

  const pid = await schema.maintenanceGuard();

  const source = schema.sourceFingerprint();

  const client = await db.getPool().connect();

  let integrity;

  try {

    await schema.verifyIdentity(client);

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '60s'"
    );

    await verifyPermissions(client);

    integrity = await schema.verifyOpening(
      client
    );

    await client.query("ROLLBACK");

  } finally {

    client.release(true);

  }

  assert.equal(

    schema.sourceFingerprint(),

    source

  );

  assert.equal(

    await schema.maintenanceGuard(),

    pid

  );

  pass("INDEPENDENT_WRITER_POLICY_VERIFIED");

  pass("PRODUCTION_WALLET_BASELINE_UNCHANGED");

  console.log(

    "\n[RUNTIME WRITER PERMISSION REPORT]"

  );

  console.log(JSON.stringify({

    version: VERSION,

    targetDatabase: DATABASE,

    writerRole: ROLE,

    tablesAudited: 22,

    runtimeTablesReadable: 4,

    historicalTablesAccessible: 0,

    walletUpdateColumns: 5,

    holdUpdateColumns: 3,

    operationsAppendOnlyPrivileges: true,

    ledgerAppendOnlyPrivileges: true,

    openingBalancesProtected: true,

    deleteDenied: true,

    truncateDenied: true,

    writerLoginEnabled: false,

    actualWriterLoginTested: false,

    permissionCatalogVerified: true,

    databaseFingerprint:
      integrity.databaseFingerprint,

    productionFinancialDataModified: false,

    runtimeWalletAuthorityActivated: false,

    productionCutover: false,

    status:
      "PASS_RESTRICTED_RUNTIME_WRITER_ROLE"

  }, null, 2));

}


/* ==========================================
   CLI
========================================== */

async function main() {

  validateEnvironment();

  const mode = process.argv[2];

  ensure(

    process.argv.length === 3 &&

    ["--provision", "--verify"].includes(mode),

    "INVALID_MODE"

  );

  try {

    if (mode === "--provision") {

      const client =
        await db.getPool().connect();

      try {

        await schema.verifyIdentity(client);

        await provision(client);

      } finally {

        client.release(true);

      }

    }

    await verifyCommitted();

  } finally {

    await db.close();

  }

}

if (require.main === module) {

  main().catch(error => {

    process.exitCode = 1;

console.error(
  "[RUNTIME WRITER ROLE] FAILED",
  JSON.stringify({
    code: error.code || error.name || "UNKNOWN",
    message: error.message,
    position: error.position || null
  })
);
  });

}