"use strict";

/* ==========================================
   LIVESTREAM PRO WALLET READER

   V3.0I.4C.3G.4D.10B.9B

   DEDICATED READ-ONLY DATABASE ROLE
   BOUNDED RUNTIME SHADOW READ
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { Pool } = require("pg");

const VERSION = "V3.0I.4C.3G.4D.10B.9B";

const ROLE = "lsp_runtime_reader_v1";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";

const DATABASE = "livestreampro";

const FIELDS = [
  "uid",
  "coins",
  "coin_received",
  "coin_deposit",
  "coin_sent",
  "revision"
];

const SELECT_WALLET = `
  SELECT
    uid,
    coins::text,
    coin_received::text,
    coin_deposit::text,
    coin_sent::text,
    revision::text
  FROM lsp_runtime.wallets
`;

function ensure(ok, code) {
  if (!ok) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   CONNECTION CONFIGURATION
========================================== */

function getConfig() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  const password =
    process.env.LSP_RUNTIME_READER_PASSWORD;

  ensure(
    url.hostname === HOST &&
    decodeURIComponent(url.pathname.slice(1)) ===
      DATABASE &&
    (!url.port || url.port === "5432"),
    "INVALID_DATABASE_TARGET"
  );

  ensure(
    typeof password === "string" &&
    /^[\x21-\x7e]{32,128}$/.test(password),
    "INVALID_READER_PASSWORD"
  );

  return {
    host: HOST,
    port: 5432,
    database: DATABASE,
    user: ROLE,
    password,

    ssl: {
      rejectUnauthorized: false
    },

    max: 1,

    connectionTimeoutMillis: 2000,
    idleTimeoutMillis: 10000,

    statement_timeout: 1500,
    lock_timeout: 500,

    application_name:
      "LSP-Runtime-Wallet-Reader"
  };

}

function createPool() {

  const pool = new Pool(getConfig());

  pool.on("error", () => {

    console.error(
      "[WALLET READER] IDLE_CONNECTION_ERROR"
    );

  });

  return pool;

}


/* ==========================================
   SCRAM PASSWORD VERIFIER

   Never include plaintext passwords
   in SQL statements.
========================================== */

function createScramVerifier(password) {

  const iterations = 4096;
  const salt = crypto.randomBytes(16);

  const salted = crypto.pbkdf2Sync(
    password,
    salt,
    iterations,
    32,
    "sha256"
  );

  const clientKey = crypto
    .createHmac("sha256", salted)
    .update("Client Key")
    .digest();

  const storedKey = crypto
    .createHash("sha256")
    .update(clientKey)
    .digest();

  const serverKey = crypto
    .createHmac("sha256", salted)
    .update("Server Key")
    .digest();

  try {

    return (
      `SCRAM-SHA-256$${iterations}:` +
      salt.toString("base64") +
      "$" +
      storedKey.toString("base64") +
      ":" +
      serverKey.toString("base64")
    );

  } finally {

    salted.fill(0);
    clientKey.fill(0);
    storedKey.fill(0);
    serverKey.fill(0);
    salt.fill(0);

  }

}


/* ==========================================
   DEDICATED ROLE PERMISSION VERIFICATION
========================================== */

async function verifyPermissions(client) {

  const role = (await client.query(`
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
  `, [ROLE])).rows[0];

  assert.ok(role);

  assert.equal(role.rolcanlogin, true);
  assert.equal(role.rolsuper, false);
  assert.equal(role.rolcreatedb, false);
  assert.equal(role.rolcreaterole, false);
  assert.equal(role.rolreplication, false);
  assert.equal(role.rolbypassrls, false);
  assert.equal(role.rolinherit, false);
  assert.equal(role.rolconnlimit, 3);
  assert.equal(role.has_memberships, false);

  pass("RESTRICTED_READER_ROLE");


  /* No project-table write privileges */

  const tables = await client.query(`
    SELECT

      n.nspname || '.' || c.relname AS name,

      pg_get_userbyid(c.relowner) = $1
        AS is_owner,

      has_any_column_privilege(
        $1, c.oid, 'SELECT'
      ) AS readable,

      (
        has_table_privilege(
          $1,
          c.oid,
          'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN'
        )

        OR

        has_any_column_privilege(
          $1,
          c.oid,
          'INSERT,UPDATE,REFERENCES'
        )
      ) AS writable

    FROM pg_class c

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 4) = 'lsp_'
      AND c.relkind IN ('r','p','f','m')

    ORDER BY name
  `, [ROLE]);

  assert.equal(tables.rowCount, 22);

  for (const row of tables.rows) {

    assert.equal(row.is_owner, false);

    assert.equal(row.writable, false);

    assert.equal(
      row.readable,
      row.name === "lsp_runtime.wallets"
    );

  }

  pass("PROJECT_TABLE_WRITE_ACCESS_DENIED");
  pass("OTHER_21_TABLES_READ_ACCESS_DENIED");


  /* Exact allowed wallet columns */

  const columns = await client.query(`
    SELECT
      attname AS name,

      has_column_privilege(
        $1,
        attrelid,
        attnum,
        'SELECT'
      ) AS readable

    FROM pg_attribute

    WHERE attrelid =
      'lsp_runtime.wallets'::regclass

    AND attnum > 0
    AND NOT attisdropped
  `, [ROLE]);

  assert.deepEqual(

    columns.rows
      .filter(row => row.readable)
      .map(row => row.name)
      .sort(),

    [...FIELDS].sort()

  );

  const schemaAccess = (await client.query(`
    SELECT
      has_schema_privilege(
        $1, 'lsp_runtime', 'USAGE'
      ) AS can_use,

      has_schema_privilege(
        $1, 'lsp_runtime', 'CREATE'
      ) AS can_create,

      has_database_privilege(
        $1, current_database(), 'CREATE'
      ) AS can_create_schema
  `, [ROLE])).rows[0];

  assert.equal(schemaAccess.can_use, true);
  assert.equal(schemaAccess.can_create, false);
  assert.equal(schemaAccess.can_create_schema, false);

  pass("EXACT_WALLET_COLUMN_ACCESS");
  pass("RUNTIME_SCHEMA_CREATE_DENIED");

  return tables.rows;

}


/* ==========================================
   PROVISION NEW ROLE

   EXCLUSIVE MAINTENANCE ONLY
========================================== */

async function provision(client, schema) {

  const pid = await schema.maintenanceGuard();

  const { password } = getConfig();

  const verifier = createScramVerifier(password);

  ensure(
    /^[A-Za-z0-9+/=$:.-]+$/.test(verifier),
    "INVALID_SCRAM_VERIFIER"
  );

  await client.query("BEGIN");

  try {

    const lock = await client.query(`
      SELECT pg_try_advisory_xact_lock(
        303001::bigint
      ) AS locked
    `);

    assert.equal(lock.rows[0].locked, true);

    const existing = await client.query(`
      SELECT EXISTS (
        SELECT 1
        FROM pg_roles
        WHERE rolname = $1
      ) AS found
    `, [ROLE]);

    ensure(
      !existing.rows[0].found,
      "READER_ROLE_ALREADY_EXISTS"
    );

    await client.query(`
      CREATE ROLE lsp_runtime_reader_v1

      LOGIN

      NOSUPERUSER

      NOCREATEDB

      NOCREATEROLE

      NOINHERIT

      NOREPLICATION

      NOBYPASSRLS

      CONNECTION LIMIT 3

      PASSWORD '${verifier}'
    `);

    await client.query(`
      GRANT CONNECT ON DATABASE livestreampro
      TO lsp_runtime_reader_v1;

      GRANT USAGE ON SCHEMA lsp_runtime
      TO lsp_runtime_reader_v1;

      GRANT SELECT (
        uid,
        coins,
        coin_received,
        coin_deposit,
        coin_sent,
        revision
      )
      ON lsp_runtime.wallets
      TO lsp_runtime_reader_v1;

      ALTER ROLE lsp_runtime_reader_v1
      IN DATABASE livestreampro

      SET default_transaction_read_only = on;
    `);

    await verifyPermissions(client);

    assert.equal(
      await schema.maintenanceGuard(),
      pid
    );

    await client.query("COMMIT");

    pass("DEDICATED_READER_ROLE_COMMITTED");

  } catch (error) {

    await client.query("ROLLBACK")
      .catch(() => {});

    throw error;

  }

}


/* ==========================================
   INDEPENDENT READER CONNECTION TEST
========================================== */

async function verifyReader(admin, schema) {

  const pid = await schema.maintenanceGuard();

  const sourceBefore = schema.sourceFingerprint();

  await verifyPermissions(admin);

  const pool = createPool();

  try {

    const identity = (await pool.query(`
      SELECT
        current_database() AS database,
        current_user AS username,
        current_setting(
          'transaction_read_only'
        ) AS read_only,

        COALESCE((
          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ), false) AS tls
    `)).rows[0];

    assert.equal(identity.database, DATABASE);
    assert.equal(identity.username, ROLE);
    assert.equal(identity.read_only, "on");
    assert.equal(identity.tls, true);

    pass("INDEPENDENT_READER_LOGIN");
    pass("DEFAULT_READ_ONLY_TRANSACTION");


    /* Compare all 47 runtime wallets
       against the migration snapshot. */

    const actual = await pool.query(
      SELECT_WALLET +
      ' ORDER BY uid COLLATE "C"'
    );

    const expected = await admin.query(`
      SELECT
        uid,
        coins::text,
        coin_received::text,
        coin_deposit::text,
        coin_sent::text,
        '0'::text AS revision

      FROM lsp_wallet_stage.wallets

      ORDER BY uid COLLATE "C"
    `);

    assert.equal(actual.rowCount, 47);

    assert.deepEqual(
      actual.rows,
      expected.rows
    );

    pass("ALL_47_RUNTIME_WALLETS_READ");


    /* Verify private tables cannot be read */

    for (const table of [
      "lsp_runtime.ledger",
      "lsp_runtime.operations",
      "lsp_runtime.holds"
    ]) {

      await assert.rejects(
        pool.query(
          `SELECT 1 FROM ${table} LIMIT 1`
        ),
        { code: "42501" }
      );

    }

    pass("PRIVATE_RUNTIME_TABLE_READS_DENIED");

    assert.equal(
      schema.sourceFingerprint(),
      sourceBefore
    );

    assert.equal(
      await schema.maintenanceGuard(),
      pid
    );

    console.log(
      "\n[RUNTIME WALLET READER REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      targetDatabase: DATABASE,

      readerRole: ROLE,

      tablesAudited: 22,

      readableProjectTables: 1,

      allowedWalletColumns: FIELDS,

      writableProjectTables: 0,

      walletsVerified: actual.rowCount,

      walletMismatches: 0,

      independentLoginVerified: true,

      defaultReadOnlyVerified: true,

      ledgerReadDenied: true,

      productionFinancialDataModified: false,

      runtimeWalletAuthorityActivated: false,

      productionCutover: false,

      status:
        "PASS_RUNTIME_WALLET_READER"

    }, null, 2));

  } finally {

    await pool.end();

  }

}


/* ==========================================
   ASYNCHRONOUS WALLET READER
========================================== */

function createReader() {

  const pool = createPool();

  async function getWallet(uid) {

    ensure(
      typeof uid === "string" &&
      uid.length > 0 &&
      uid.length <= 256,
      "INVALID_UID"
    );

    const result = await pool.query(

      SELECT_WALLET + " WHERE uid = $1",

      [uid]

    );

    return result.rows[0] || null;

  }

  return Object.freeze({

    getWallet,

    close: () => pool.end()

  });

}


/* ==========================================
   RUNTIME WALLET SHADOW READ

   NO RESPONSE OVERRIDE
   NO WRITES
   NO UNBOUNDED QUEUE
========================================== */

function createShadow() {

  const reader = createReader();

  let active = false;

  let nextAt = 0;

  let closed = false;

  const counters = {
    checked: 0,
    matched: 0,
    mismatched: 0,
    missing: 0,
    errors: 0
  };

  const mapping = [
    ["coins", "coins"],
    ["coinSent", "coin_sent"],
    ["coinReceived", "coin_received"],
    ["coinDeposit", "coin_deposit"]
  ];

  function log() {

    console.log(
      "[LSP WALLET SHADOW]",
      JSON.stringify(counters)
    );

  }

  function observe(uid, profile) {

    if (
      closed ||
      active ||
      Date.now() < nextAt ||
      Math.random() >= 0.10
    ) {

      return;

    }

    const snapshot = {};

    for (const [jsonField, sqlField] of mapping) {

      const amount = Number(
        profile?.[jsonField] ?? 0
      );

      if (
        !Number.isSafeInteger(amount) ||
        amount < 0
      ) {

        return;

      }

      snapshot[sqlField] = String(amount);

    }

    active = true;

    nextAt = Date.now() + 2000;

    void reader.getWallet(uid)

      .then(wallet => {

        counters.checked++;

        if (!wallet) {

          counters.missing++;

        } else {

          const match = mapping.every(
            ([, field]) =>
              wallet[field] === snapshot[field]
          );

          if (match) {

            counters.matched++;

          } else {

            counters.mismatched++;

          }

        }

        if (
          counters.checked === 1 ||
          counters.checked % 20 === 0
        ) {

          log();

        }

      })

      .catch(() => {

        counters.errors++;

        nextAt = Date.now() + 60000;

        if (
          counters.errors === 1 ||
          counters.errors % 10 === 0
        ) {

          log();

        }

      })

      .finally(() => {

        active = false;

      });

  }

  return Object.freeze({

    observe,

    stats: () => ({ ...counters }),

    async close() {

      closed = true;

      await reader.close();

    }

  });

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = Object.freeze({

  VERSION,

  createReader,

  createShadow

});


/* ==========================================
   CLI - ADMINISTRATIVE SETUP
========================================== */

async function main() {

  const mode = process.argv[2];

  ensure(
    process.argv.length === 3 &&
    ["--provision", "--verify"].includes(mode),
    "INVALID_MODE"
  );

  getConfig();

  const db = require("./lsp-database");

  const schema = require("./lsp-runtime-schema");

  let client;

  try {

    client = await db.getPool().connect();

    await schema.verifyIdentity(client);

    if (mode === "--provision") {

      await provision(client, schema);

    }

    await verifyReader(client, schema);

  } finally {

    client?.release(true);

    await db.close();

  }

}

if (require.main === module) {

  main().catch(error => {

    process.exitCode = 1;

    console.error(

      "[RUNTIME WALLET READER] FAILED",

      error.code || error.name || "UNKNOWN"

    );

  });

}