"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.21D.6C

   ISOLATED ACCOUNT DISASTER RECOVERY
   MANIFEST V7 - 23 TABLES
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const path = require("node:path");
const bcrypt = require("bcrypt");
const { Client } = require("pg");
const { spawnSync } = require("node:child_process");

const backup = require("./lsp-pg-backup");
const policy = require("./lsp-pg-manifest-v7");
const integrity = require("./lsp-runtime-read-integrity");

const VERSION = "V3.0I.4C.3G.4D.10B.21D.6C";

const HOST = "dpg-dc654a0u01pc73b8oirg-a";
const DATABASE = "lsp_restore_account_v7";
const USER = "lsp_restore_user";

const BASELINE = Object.freeze({

  filename:
    "lsp-pg-2026-12-01T10-45-02-181Z-c8f2e9d21001fbe39ee37f4ac91e27cc.lspenc",

  encryptedBytes: 5142568,

  sha256:
    "88cce8751677bbde889699fc56e490043086f6108407aab4f69ec675d783fd74",

  fingerprint:
    "b689dda134929d7c5b44fb1d077946ca8a9c0ae19f8db45f21a180f212618e41"

});

const pass = name =>
  console.log("[CHECK]", name, "PASS");

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

function randomVersion() {
  return crypto.randomBytes(32).toString("hex");
}


/* ==========================================
   ISOLATED DATABASE CONNECTION
========================================== */

function connectionConfig(database) {

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.RESTORE_URL
  );

  ensure(
    target.hostname === HOST &&
    target.hostname !== production.hostname &&
    decodeURIComponent(target.username) === USER &&
    (!target.port || target.port === "5432"),
    "UNSAFE_RESTORE_TARGET"
  );

  return {

    host: HOST,
    port: 5432,
    database,
    user: USER,

    password:
      decodeURIComponent(target.password),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 60000,

    application_name:
      "LSP-Isolated-Account-Recovery-V7"

  };

}

async function verifyIdentity(client, database) {

  const result = await client.query(`

    SELECT
      current_database() AS db,
      session_user AS username,

      current_setting('fsync') AS fsync,

      COALESCE((
        SELECT ssl
        FROM pg_stat_ssl
        WHERE pid = pg_backend_pid()
      ), false) AS tls

  `);

  assert.deepEqual(result.rows[0], {

    db: database,
    username: USER,
    fsync: "on",
    tls: true

  });

}


/* ==========================================
   CREATE SEPARATE RECOVERY DATABASE

   NEVER DROP EXISTING DATABASE
========================================== */

async function prepareDatabase() {

  const client = new Client(
    connectionConfig("lsp_recovery_lab_v1")
  );

  await client.connect();

  try {

    await verifyIdentity(
      client,
      "lsp_recovery_lab_v1"
    );

    const existing = await client.query(`

      SELECT datname

      FROM pg_database

      WHERE datname = $1

    `, [DATABASE]);

    if (!existing.rowCount) {

      await client.query(`

        CREATE DATABASE lsp_restore_account_v7

        OWNER lsp_restore_user

        TEMPLATE template0

      `);

      pass("ISOLATED_RECOVERY_DATABASE_CREATED");

    } else {

      console.log(
        "[RECOVERY] TARGET_DATABASE_ALREADY_EXISTS"
      );

    }

  } finally {

    await client.end();

  }

}


/* ==========================================
   REQUIRE EMPTY RECOVERY DATABASE
========================================== */

async function verifyEmptyTarget(client) {

  await verifyIdentity(client, DATABASE);

  const result = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM pg_namespace

        WHERE nspname NOT IN (
          'public',
          'information_schema'
        )

        AND left(nspname, 3) <> 'pg_'

      ) AS custom_schemas,

      (
        SELECT COUNT(*)::integer
        FROM pg_class c

        JOIN pg_namespace n
          ON n.oid = c.relnamespace

        WHERE n.nspname = 'public'

      ) AS public_objects,

      (
        SELECT COUNT(*)::integer
        FROM pg_proc p

        JOIN pg_namespace n
          ON n.oid = p.pronamespace

        WHERE n.nspname = 'public'

      ) AS public_functions,

      (
        SELECT COUNT(*)::integer
        FROM pg_stat_activity

        WHERE datname = current_database()
          AND pid <> pg_backend_pid()

      ) AS other_connections

  `);

  assert.deepEqual(result.rows[0], {

    custom_schemas: 0,
    public_objects: 0,
    public_functions: 0,
    other_connections: 0

  });

  pass("EMPTY_RECOVERY_TARGET_VERIFIED");

}


/* ==========================================
   RECONSTRUCT ACCOUNT ROLE PRIVILEGES

   LAB ONLY
========================================== */

const ROLE_GRANTS = [

  [
    "lsp_profile_writer_v1",
    "update_display_profile_v1(text,jsonb,jsonb)"
  ],

  [
    "lsp_account_creator_v1",
    "register_account_v1(text,text,text,text)"
  ],

  [
    "lsp_auth_writer_v1",
    "mutate_auth_v1(text,text,text,text,text,text,text)"
  ],

  [
    "lsp_account_lifecycle_v1",
    "set_account_block_v1(text,boolean,text,text)"
  ]

];

function roleRecoverySql() {

  const commands = ROLE_GRANTS.map(
    ([role, signature]) => `

      DO $role$
      BEGIN

        IF NOT EXISTS (

          SELECT 1 FROM pg_roles

          WHERE rolname = '${role}'

        ) THEN

          CREATE ROLE ${role}

            NOLOGIN
            NOSUPERUSER
            NOCREATEDB
            NOCREATEROLE
            NOINHERIT
            NOREPLICATION
            NOBYPASSRLS;

        END IF;

        IF EXISTS (

          SELECT 1 FROM pg_roles

          WHERE rolname = '${role}'

            AND (

              rolcanlogin OR rolsuper OR
              rolcreatedb OR rolcreaterole OR
              rolinherit OR rolreplication OR
              rolbypassrls

            )

        ) THEN

          RAISE EXCEPTION
            'UNSAFE_EXISTING_RECOVERY_ROLE';

        END IF;

      END;
      $role$;

      GRANT USAGE ON SCHEMA lsp_accounts
      TO ${role};

      GRANT EXECUTE ON FUNCTION
        lsp_accounts.${signature}
      TO ${role};

    `
  );

  return `

    /* Remove default PUBLIC access. */

    DO $security$
    DECLARE
      item record;
    BEGIN

      FOR item IN

        SELECT nspname
        FROM pg_namespace

        WHERE left(nspname, 4) = 'lsp_'

      LOOP

        EXECUTE format(

          'REVOKE ALL ON SCHEMA %I FROM PUBLIC',
          item.nspname

        );

        EXECUTE format(

          'REVOKE ALL ON ALL TABLES IN SCHEMA %I FROM PUBLIC',
          item.nspname

        );

        EXECUTE format(

          'REVOKE ALL ON ALL FUNCTIONS IN SCHEMA %I FROM PUBLIC',
          item.nspname

        );

        EXECUTE format(

          'REVOKE ALL ON ALL SEQUENCES IN SCHEMA %I FROM PUBLIC',
          item.nspname

        );

      END LOOP;

    END;
    $security$;

    ${commands.join("\n")}

  `;

}


/* ==========================================
   RESTORE ARCHIVE IN ONE TRANSACTION

   No plaintext files.
========================================== */

function restoreArchive(dump) {

  const config = connectionConfig(DATABASE);

  const toolEnv = {

    PATH: process.env.PATH || "",
    LANG: "C",
    LC_ALL: "C"

  };

  let script;
  let payload;

  try {

    const restore = spawnSync(

      "pg_restore",

      [
        "--no-owner",
        "--no-privileges",
        "--exit-on-error",
        "--file=-"
      ],

      {
        input: dump,
        env: toolEnv,
        maxBuffer: 64 * 1024 * 1024,
        timeout: 60000
      }

    );

    ensure(

      !restore.error &&
      restore.status === 0 &&
      Buffer.isBuffer(restore.stdout),

      "RESTORE_SQL_GENERATION_FAILED"

    );

    script = restore.stdout;


    const guard = Buffer.from(`

      DO $guard$
      BEGIN

        IF current_database()
             <> 'lsp_restore_account_v7'

          OR session_user
             <> 'lsp_restore_user'

        THEN

          RAISE EXCEPTION 'UNSAFE_RESTORE_TARGET';

        END IF;

        PERFORM pg_advisory_xact_lock(303701);

        IF EXISTS (

          SELECT 1 FROM pg_namespace

          WHERE left(nspname, 4) = 'lsp_'

        ) THEN

          RAISE EXCEPTION 'RESTORE_TARGET_NOT_EMPTY';

        END IF;

      END;
      $guard$;

      REVOKE CONNECT ON DATABASE
        lsp_restore_account_v7
      FROM PUBLIC;

    `);

    payload = Buffer.concat([

      guard,

      Buffer.from("\n"),

      script,

      Buffer.from("\n" + roleRecoverySql())

    ]);


    const result = spawnSync(

      "psql",

      [

        "-X",

        "--no-password",

        "--quiet",

        "--single-transaction",

        "--set=ON_ERROR_STOP=1",

        "--set=VERBOSITY=sqlstate",

        "--file=-"

      ],

      {

        input: payload,

        env: {

          ...toolEnv,

          PGHOST: config.host,
          PGPORT: "5432",
          PGDATABASE: DATABASE,
          PGUSER: USER,
          PGPASSWORD: config.password,

          PGSSLMODE: "require",
          PGCONNECT_TIMEOUT: "5",
          PGPASSFILE: "/dev/null"

        },

        maxBuffer: 2 * 1024 * 1024,

        timeout: 120000,

        encoding: "utf8"

      }

    );

    if (result.error || result.status !== 0) {

      const sqlstate = String(result.stderr || "")

        .match(/ERROR:\s+([0-9A-Z]{5})/);

      throw Object.assign(

        new Error("ISOLATED_RESTORE_FAILED"),

        {

          code: "ISOLATED_RESTORE_FAILED",

          sqlstate: sqlstate?.[1] || null

        }

      );

    }

    pass("ATOMIC_ARCHIVE_RESTORE");

    pass("ACCOUNT_ROLE_PRIVILEGES_RECONSTRUCTED");

  } finally {

    script?.fill(0);

    payload?.fill(0);

  }

}


/* ==========================================
   RESTORED ROLE ISOLATION
========================================== */

async function verifyRoles(client) {

  for (const [role, signature] of ROLE_GRANTS) {

    const result = await client.query(`

      SELECT

        NOT r.rolcanlogin AS no_login,

        has_schema_privilege(

          r.rolname,
          'lsp_accounts',
          'USAGE'

        ) AS schema_usage,

        has_function_privilege(

          r.rolname,
          to_regprocedure($2),
          'EXECUTE'

        ) AS allowed,

        NOT EXISTS (

          SELECT 1 FROM pg_namespace n

          WHERE left(n.nspname, 4) = 'lsp_'

            AND has_schema_privilege(

              r.rolname,
              n.oid,
              'CREATE'

            )

        ) AS no_create

      FROM pg_roles r

      WHERE r.rolname = $1

    `, [

      role,

      "lsp_accounts." + signature

    ]);

    assert.deepEqual(result.rows[0], {

      no_login: true,

      schema_usage: true,

      allowed: true,

      no_create: true

    });


    const functions = await client.query(`

      SELECT COUNT(*)::integer AS total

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

    `, [role]);

    assert.equal(
      functions.rows[0].total,
      1
    );

  }

  pass("RESTORED_RESTRICTED_ROLES_VERIFIED");

}


/* ==========================================
   VERIFY RESTORED DATA AND FINANCIAL STATE
========================================== */

async function verifyRestoredData(
  client,
  metadata
) {

  await client.query(
    "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
  );

  try {

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const detected =
      await backup.selectBackupManifest(client);

    assert.equal(detected, 7);

    const fingerprint = await backup.fingerprint(
      client,
      7
    );

    assert.deepEqual(

      fingerprint.tables,

      metadata.tableDigests

    );

    assert.equal(

      fingerprint.databaseFingerprint,

      BASELINE.fingerprint

    );

    pass("ALL_23_TABLE_DIGESTS_MATCH");


    await verifyRoles(client);

    const protection =
      await policy.assertRecoveryProtection(client);

    assert.equal(protection.valid, true);

    pass("RESTORED_ACCOUNT_FUNCTIONS_AND_TRIGGERS");


    const runtime =
      await integrity.auditRuntime(client);

    assert.equal(runtime.passed, true);

    assert.deepEqual(runtime.blockers, []);

    pass("RESTORED_FINANCIAL_INTEGRITY");

    await client.query("COMMIT");

    return runtime;

  } catch (error) {

    await client.query("ROLLBACK");

    throw error;

  }

}


/* ==========================================
   EXECUTE RESTORED ACCOUNT FUNCTIONS

   SYNTHETIC ACCOUNT ONLY
   ROLLBACK ALL TEST WRITES
========================================== */

async function testAccountFunctions(client) {

  const uid =

    "runtime-v6-" +

    crypto.randomBytes(16).toString("hex");

  const initialVersion = randomVersion();

  const passwordHash = await bcrypt.hash(
    randomVersion(),
    10
  );

  const securityHash = await bcrypt.hash(
    randomVersion(),
    10
  );

  const replacementHash = await bcrypt.hash(
    randomVersion(),
    10
  );

  const digest = randomVersion();

  await client.query("BEGIN");

  try {

    /* 1. REGISTER */

    const registered = await client.query(`

      SELECT lsp_accounts.register_account_v1(

        $1::text,
        $2::text,
        $3::text,
        $4::text

      ) AS result

    `, [

      uid,
      passwordHash,
      securityHash,
      initialVersion

    ]);

    assert.equal(
      registered.rows[0].result.ok,
      true
    );

    pass("RESTORED_REGISTRATION_EXECUTED");


    const walletBefore = await client.query(`

      SELECT *

      FROM lsp_runtime.wallets

      WHERE uid = $1

    `, [uid]);

    assert.equal(walletBefore.rowCount, 1);


    /* 2. PROFILE UPDATE */

    await client.query(`

      SELECT lsp_accounts.update_display_profile_v1(

        $1::text,
        $2::jsonb,
        $3::jsonb

      )

    `, [

      uid,

      JSON.stringify({
        name: "Recovery Test"
      }),

      JSON.stringify({
        name: "User"
      })

    ]);

    const profile = await client.query(`

      SELECT profile_data->>'name' AS name

      FROM lsp_accounts.profiles

      WHERE uid = $1

    `, [uid]);

    assert.equal(
      profile.rows[0].name,
      "Recovery Test"
    );

    pass("RESTORED_PROFILE_WRITER_EXECUTED");


    /* 3. TRUSTED DEVICE ISSUANCE */

    await client.query(`

      SELECT lsp_accounts.mutate_auth_v1(

        $1::text,
        'issue_device',
        $2::text,
        NULL,
        NULL,
        $3::text,
        NULL

      )

    `, [uid, initialVersion, digest]);

    const device = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM lsp_accounts.trusted_devices

      WHERE uid = $1

        AND token_digest = $2

        AND revoked_at_ms IS NULL

    `, [uid, digest]);

    assert.equal(device.rows[0].total, 1);

    pass("RESTORED_TRUSTED_DEVICE_ISSUED");


    /* 4. PASSWORD CHANGE AND REVOCATION */

    const nextVersion = randomVersion();

    await client.query(`

      SELECT lsp_accounts.mutate_auth_v1(

        $1::text,
        'change_password',
        $2::text,
        $3::text,
        $4::text,
        NULL,
        NULL

      )

    `, [

      uid,

      initialVersion,

      replacementHash,

      nextVersion

    ]);

    const revoked = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM lsp_accounts.trusted_devices

      WHERE uid = $1

        AND revoked_at_ms IS NULL

    `, [uid]);

    assert.equal(revoked.rows[0].total, 0);

    const credential = await client.query(`

      SELECT

        credential_data->>'password'
          AS password_hash,

        credential_data->>'authVersion'
          AS auth_version

      FROM lsp_accounts.credentials

      WHERE uid = $1

    `, [uid]);

    assert.ok(

      credential.rows[0].password_hash
        === replacementHash

    );

    assert.equal(

      credential.rows[0].auth_version,

      nextVersion

    );

    pass("RESTORED_CREDENTIAL_WRITER_EXECUTED");


    /* 5. ACCOUNT LOCK */

    const lockedVersion = randomVersion();

    const locked = await client.query(`

      SELECT lsp_accounts.set_account_block_v1(

        $1::text,
        true,
        $2::text,
        $3::text

      ) AS result

    `, [uid, nextVersion, lockedVersion]);

    assert.equal(
      locked.rows[0].result.blocked,
      true
    );

    pass("RESTORED_ACCOUNT_LOCK_EXECUTED");


    /* 6. ACCOUNT UNLOCK */

    const unlocked = await client.query(`

      SELECT lsp_accounts.set_account_block_v1(

        $1::text,
        false,
        $2::text,
        $3::text

      ) AS result

    `, [

      uid,

      lockedVersion,

      randomVersion()

    ]);

    assert.equal(
      unlocked.rows[0].result.blocked,
      false
    );

    pass("RESTORED_ACCOUNT_UNLOCK_EXECUTED");


    /* 7. VERIFY NO FINANCIAL SIDE EFFECT */

    const walletAfter = await client.query(`

      SELECT *

      FROM lsp_runtime.wallets

      WHERE uid = $1

    `, [uid]);

    assert.deepEqual(

      walletAfter.rows,

      walletBefore.rows

    );

    pass("ACCOUNT_FUNCTIONS_WALLET_UNCHANGED");

  } finally {

    await client.query("ROLLBACK");

  }

  const clean = await client.query(`

    SELECT NOT EXISTS (

      SELECT 1

      FROM lsp_accounts.profiles

      WHERE uid = $1

    ) AS removed

  `, [uid]);

  assert.equal(clean.rows[0].removed, true);

  pass("SYNTHETIC_RECOVERY_TEST_ROLLED_BACK");

}


/* ==========================================
   MAIN
========================================== */

async function main() {

  ensure(

    process.argv[2] === "--restore",

    "INVALID_RESTORE_MODE"

  );

  const authority = require(
    "./lsp-wallet-authority"
  ).status();

  assert.equal(
    authority.jsonAuthoritative,
    true
  );

  assert.equal(
    authority.runtimeWriterEnabled,
    false
  );

  assert.notEqual(

    process.env.LSP_ACCOUNT_CLOSURE_SQL_ENABLED,

    "true"

  );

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


  connectionConfig(DATABASE);

  pass("ISOLATED_DATABASE_TARGET");


  const encrypted = backup.readEncryptedFile(

    path.join(

      backup.BACKUP_DIR,

      BASELINE.filename

    )

  );

  assert.equal(

    encrypted.length,

    BASELINE.encryptedBytes

  );

  assert.equal(

    backup.sha256(encrypted),

    BASELINE.sha256

  );

  pass("PINNED_BACKUP_SHA256_VERIFIED");


  const key = backup.getKey();

  let restored;
  let client;

  try {

    backup.verifyEncrypted(encrypted, key);

    restored = backup.decryptBackup(
      encrypted,
      key
    );

    assert.equal(

      backup.readManifestVersion(
        restored.metadata
      ),

      7

    );

    assert.equal(

      restored.metadata.databaseFingerprint,

      BASELINE.fingerprint

    );

    assert.equal(

      restored.metadata.tablesVerified,

      23

    );

    pass("MANIFEST_V7_ARCHIVE_VERIFIED");


    await prepareDatabase();


    client = new Client(
      connectionConfig(DATABASE)
    );

    await client.connect();

    await verifyEmptyTarget(client);

    await client.end();

    client = null;


    restoreArchive(restored.dump);


    client = new Client(
      connectionConfig(DATABASE)
    );

    await client.connect();

    await verifyIdentity(client, DATABASE);


    const runtime = await verifyRestoredData(

      client,

      restored.metadata

    );


    await testAccountFunctions(client);


    /* Final fingerprint after test rollback */

    await verifyRestoredData(

      client,

      restored.metadata

    );

    pass("RECOVERY_BASELINE_PRESERVED");


    console.log(JSON.stringify({

      version: VERSION,

      manifestVersion: 7,

      restoredTables: 23,

      database: DATABASE,

      databaseFingerprint:
        BASELINE.fingerprint,

      wallets:
        runtime.inventory.wallets,

      closedAccounts:
        runtime.closure.closed_accounts,

      accountRolesVerified: 4,

      accountFunctionsExecuted: 4,

      financialIntegrityPassed: true,

      syntheticTestRolledBack: true,

      accountRecoveryVerified: true,

      productionDataModified: false,

      productionCutover: false,

      status:
        "PASS_MANIFEST_V7_ACCOUNT_RECOVERY"

    }, null, 2));

  } finally {

    restored?.plain?.fill(0);

    key.fill(0);

    encrypted.fill(0);

    if (client) {

      await client.end();

    }

  }

}


main().catch(error => {

  process.exitCode = 1;

  console.error(

    "[V7 ACCOUNT RECOVERY] FAILED",

    {

      code: error.code || error.name,

      sqlstate: error.sqlstate || null

    }

  );

});