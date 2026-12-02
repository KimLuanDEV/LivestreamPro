"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V22.0C.2B.2B.1

   SYNTHETIC ACCOUNT LIFECYCLE

   ISOLATED LAB ONLY
   TRANSACTION ROLLBACK
   NO PRODUCTION MUTATIONS
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const bcrypt = require("bcrypt");

const { Client } = require("pg");
const backup = require("./lsp-pg-backup");

const VERSION = "V22.0C.2B.2B.1";

const LAB = Object.freeze({
  host: "dpg-dc654a0u01pc73b8oirg-a",
  database: "lsp_integration_v22",
  user: "lsp_restore_user",
  port: 5432
});

const checks = [];

const FUNCTIONS = [

  "lsp_accounts.register_account_v1(text,text,text,text)",

  "lsp_accounts.update_display_profile_v1(text,jsonb,jsonb)",

  "lsp_accounts.mutate_auth_v1(text,text,text,text,text,text,text)",

  "lsp_accounts.set_account_block_v1(text,boolean,text,text)"

];


/* ==========================================
   HELPERS
========================================== */

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(
      new Error(code),
      { code }
    );
  }
}

function pass(name) {
  checks.push(name);
  console.log("[CHECK]", name, "PASS");
}

function newVersion() {
  return crypto.randomBytes(32)
    .toString("hex");
}

function syntheticUid() {
  return "runtime-v6-" +
    crypto.randomBytes(16).toString("hex");
}


/* ==========================================
   STRICT TARGET PROTECTION
========================================== */

function getConfig() {

  ensure(
    process.env.RESTORE_URL &&
    process.env.LSP_DATABASE_URL,
    "DATABASE_ENV_REQUIRED"
  );

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.RESTORE_URL
  );

  ensure(

    production.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&

    production.pathname ===
      "/livestreampro" &&

    target.hostname === LAB.host &&

    target.hostname !==
      production.hostname &&

    target.pathname ===
      "/" + LAB.database &&

    decodeURIComponent(target.username)
      === LAB.user &&

    ["postgres:", "postgresql:"]
      .includes(target.protocol) &&

    (!target.port ||
      target.port === "5432") &&

    !!target.password &&

    !target.search &&
    !target.hash,

    "UNSAFE_INTEGRATION_TARGET"

  );

  return {

    host: LAB.host,
    port: LAB.port,
    database: LAB.database,
    user: LAB.user,

    password:
      decodeURIComponent(target.password),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,
    statement_timeout: 30000,
    lock_timeout: 5000,

    application_name:
      "LSP-Synthetic-Account-Integration"

  };

}


/* ==========================================
   DATABASE IDENTITY
========================================== */

async function verifyIdentity(client) {

  const result = await client.query(`

    SELECT

      current_database() AS database,

      current_user AS role,

      session_user AS session_role,

      pg_get_userbyid(datdba)
        AS database_owner,

      COALESCE((
        SELECT ssl
        FROM pg_stat_ssl
        WHERE pid = pg_backend_pid()
      ), false) AS tls

    FROM pg_database

    WHERE datname = current_database()

  `);

  assert.deepEqual(result.rows[0], {

    database: LAB.database,
    role: LAB.user,
    session_role: LAB.user,
    database_owner: LAB.user,
    tls: true

  });

}


/* ==========================================
   SCHEMA INVENTORY & EMPTY DATA GUARD
========================================== */

async function verifyEmptyLab(client) {

  const expected = backup.manifestTables(10)
    .map(item => item[0])
    .sort();

  const result = await client.query(`

    SELECT

      n.nspname || '.' || c.relname AS name

    FROM pg_class c

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname,3) <> 'pg_'

      AND n.nspname <> 'information_schema'

      AND c.relkind IN ('r','p','f','m')

    ORDER BY name

  `);

  assert.deepEqual(

    result.rows.map(row => row.name).sort(),

    expected

  );

  assert.equal(expected.length, 28);

  for (const table of expected) {

    ensure(

      /^lsp_[a-z0-9_]+\.[a-z0-9_]+$/
        .test(table),

      "UNSAFE_TABLE_NAME"

    );

    const count = await client.query(

      "SELECT COUNT(*)::int AS total FROM " +
      table

    );

    ensure(

      count.rows[0].total === 0,

      "INTEGRATION_LAB_NOT_EMPTY:" + table

    );

  }

}


/* ==========================================
   FUNCTION DEFINITIONS & ACL SNAPSHOT
========================================== */

async function snapshotFunctions(client) {

  const result = await client.query(`

    SELECT

      n.nspname AS schema,

      p.proname AS name,

      pg_get_function_identity_arguments(
        p.oid
      ) AS arguments,

      pg_get_functiondef(p.oid)
        AS definition,

      p.proacl::text AS acl,

      pg_get_userbyid(p.proowner)
        AS owner

    FROM pg_proc p

    JOIN pg_namespace n
      ON n.oid = p.pronamespace

    WHERE left(n.nspname,4) = 'lsp_'

    ORDER BY schema, name, arguments

  `);

  assert.equal(result.rowCount, 11);

  return result.rows;

}


/* ==========================================
   TEMPORARY LAB FUNCTION ADAPTER

   Replace only the explicit database
   comparison when present.

   All DDL remains inside a transaction
   and is rolled back after the test.
========================================== */

async function prepareLabFunctions(client) {

  let adapted = 0;

  for (const signature of FUNCTIONS) {

    await verifyIdentity(client);

    const result = await client.query(`

      SELECT

        pg_get_functiondef(p.oid)
          AS definition,

        pg_get_userbyid(p.proowner)
          AS owner,

        p.prosecdef AS security_definer,

        COALESCE(

          p.proconfig @> ARRAY[
            'search_path=pg_catalog, pg_temp'
          ]::text[],

          false

        ) AS safe_search_path

      FROM pg_proc p

      WHERE p.oid = to_regprocedure($1)

    `, [signature]);

    assert.equal(result.rowCount, 1);

    const fn = result.rows[0];

    assert.equal(fn.owner, LAB.user);
    assert.equal(fn.security_definer, true);
    assert.equal(fn.safe_search_path, true);

    const guard =
      /(?:pg_catalog\.)?current_database\s*\(\s*\)\s*(?:<>|!=|IS\s+DISTINCT\s+FROM)\s*'livestreampro'/gi;

    const matches = [
      ...fn.definition.matchAll(guard)
    ];

    if (matches.length === 0) {

      ensure(

        !fn.definition.includes(
          "'livestreampro'"
        ),

        "UNKNOWN_DATABASE_GUARD:" + signature

      );

      continue;

    }

    assert.equal(matches.length, 1);

    const definition = fn.definition.replace(

      guard,

      "pg_catalog.current_database() <> " +
      "'lsp_integration_v22'"

    );

    ensure(

      definition !== fn.definition,

      "LAB_FUNCTION_ADAPTATION_FAILED"

    );

    await client.query(definition);

    adapted++;

    console.log(
      "[LAB FUNCTION ADAPTED]",
      signature
    );

  }

  pass("TRANSACTION_LOCAL_FUNCTION_ADAPTER");

  return adapted;

}


/* ==========================================
   SYNTHETIC ACCOUNT REGISTRATION
========================================== */

async function registerAccount(
  client,
  uid,
  passwordHash,
  securityHash,
  version
) {

  ensure(

    /^runtime-v6-[a-f0-9]{32}$/.test(uid),

    "SYNTHETIC_UID_REQUIRED"

  );

  const result = await client.query(`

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
    version
  ]);

  const account = result.rows[0]?.result;

  ensure(

    account?.ok === true &&
    account.created === true &&
    account.uid === uid,

    "REGISTRATION_RESULT_INVALID"

  );

  return account;

}


/* ==========================================
   ACCOUNT COMPONENT SNAPSHOT
========================================== */

async function inspectAccount(client, uid) {

  const result = await client.query(`

    SELECT

      p.profile_data,

      c.credential_data,

      c.authorization_data,

      to_jsonb(w) AS wallet,

      to_jsonb(r) AS relationships

    FROM lsp_accounts.profiles p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    JOIN lsp_runtime.wallets w
      ON w.uid = p.uid

    JOIN lsp_runtime.relationships r
      ON r.uid = p.uid

    WHERE p.uid = $1

  `, [uid]);

  ensure(

    result.rowCount === 1,

    "ACCOUNT_COMPONENTS_INCOMPLETE"

  );

  return result.rows[0];

}


/* ==========================================
   EXPECTED FAILURE WITH SAVEPOINT
========================================== */

async function expectFailure(
  client,
  name,
  action,
  accepted
) {

  await client.query("SAVEPOINT expected_failure");

  let rejected = false;

  try {

    await action();

  } catch (error) {

    rejected = accepted(error);

  } finally {

    await client.query(

      "ROLLBACK TO SAVEPOINT expected_failure"

    );

    await client.query(

      "RELEASE SAVEPOINT expected_failure"

    );

  }

  ensure(rejected, name + "_NOT_REJECTED");

  pass(name);

}


/* ==========================================
   ACCOUNT LIFECYCLE MUTATION
========================================== */

async function setBlocked(
  client,
  uid,
  blocked,
  expected,
  next
) {

  const result = await client.query(`

    SELECT lsp_accounts.set_account_block_v1(

      $1::text,
      $2::boolean,
      $3::text,
      $4::text

    ) AS result

  `, [
    uid,
    blocked,
    expected,
    next
  ]);

  return result.rows[0]?.result;

}


/* ==========================================
   MAIN INTEGRATION TEST
========================================== */

async function main() {

  const maintenance = require(
    "./lsp-admin-receipt-migration"
  );

  await maintenance.verifyMaintenance();

  pass("PRODUCTION_MAINTENANCE");

  const client = new Client(getConfig());

  let transactionActive = false;
  let adaptedFunctions = 0;

  try {

    await client.connect();

    await verifyIdentity(client);

    pass("ISOLATED_SYNTHETIC_DATABASE");

    const lock = await client.query(`

      SELECT pg_try_advisory_lock(
        30302222::bigint
      ) AS locked

    `);

    ensure(
      lock.rows[0].locked === true,
      "INTEGRATION_LAB_BUSY"
    );

    await client.query("BEGIN");

    transactionActive = true;

    await verifyEmptyLab(client);

    pass("ALL_28_TABLES_EMPTY_BEFORE_TEST");

    const originalFunctions =
      await snapshotFunctions(client);

    adaptedFunctions =
      await prepareLabFunctions(client);


    /* ======================================
       TEST 1 - ATOMIC ACCOUNT REGISTRATION
    ====================================== */

    const uid = syntheticUid();

    const password = crypto
      .randomBytes(24).toString("hex");

    const securityCode = crypto
      .randomBytes(24).toString("hex");

    const passwordHash =
      await bcrypt.hash(password, 10);

    const securityHash =
      await bcrypt.hash(securityCode, 10);

    const version1 = newVersion();

    await registerAccount(

      client,
      uid,
      passwordHash,
      securityHash,
      version1

    );

    pass("ATOMIC_ACCOUNT_REGISTRATION");

    const initial =
      await inspectAccount(client, uid);

    assert.equal(
      initial.profile_data.uid,
      uid
    );

    assert.equal(
      initial.credential_data.authVersion,
      version1
    );

    pass("ACCOUNT_AUTH_INITIALIZATION");

    assert.equal(
      String(initial.wallet.coins),
      "0"
    );

    assert.equal(
      String(initial.wallet.coin_received),
      "0"
    );

    assert.equal(
      String(initial.wallet.revision),
      "0"
    );

    pass("ZERO_BALANCE_WALLET_INITIALIZATION");

    assert.equal(
      initial.relationships.uid,
      uid
    );

    for (const field of [
      "friends",
      "incoming_requests",
      "blocked_users"
    ]) {

      assert.deepEqual(
        initial.relationships[field],
        []
      );

    }

    pass("SOCIAL_RELATIONSHIP_INITIALIZATION");


    /* ======================================
       TEST 2 - DUPLICATE REGISTRATION
    ====================================== */

    await expectFailure(

      client,

      "DUPLICATE_REGISTRATION_REJECTED",

      () => registerAccount(

        client,
        uid,
        passwordHash,
        securityHash,
        newVersion()

      ),

      error =>

        error.code === "23505" ||

        (
          error.code === "P0001" &&
          error.message ===
            "ACCOUNT_ALREADY_EXISTS"
        )

    );

    assert.deepEqual(

      await inspectAccount(client, uid),

      initial

    );

    pass("DUPLICATE_REGISTRATION_NO_MUTATION");


    /* ======================================
       TEST 3 - CREDENTIAL VERIFICATION
    ====================================== */

    assert.equal(

      await bcrypt.compare(

        password,

        initial.credential_data.password

      ),

      true

    );

    assert.equal(

      await bcrypt.compare(

        securityCode,

        initial.credential_data.securityCode

      ),

      true

    );

    assert.equal(

      await bcrypt.compare(

        "incorrect-password",

        initial.credential_data.password

      ),

      false

    );

    pass("PASSWORD_HASH_VERIFICATION");

    pass("SECURITY_CODE_HASH_VERIFICATION");


    /* ======================================
       TEST 4 - PROFILE MUTATION
    ====================================== */

    const changes = {

      name: "Integration Test",

      bio: "Synthetic account V22"

    };

    const expected = {

      name: initial.profile_data.name ?? null,

      bio: initial.profile_data.bio ?? null

    };

    const update = await client.query(`

      SELECT lsp_accounts.update_display_profile_v1(

        $1::text,

        $2::jsonb,

        $3::jsonb

      ) AS result

    `, [
      uid,
      JSON.stringify(changes),
      JSON.stringify(expected)
    ]);

    ensure(

      update.rows[0]?.result?.changed === true,

      "PROFILE_MUTATION_FAILED"

    );

    const updated =
      await inspectAccount(client, uid);

    assert.equal(

      updated.profile_data.name,

      changes.name

    );

    assert.equal(

      updated.profile_data.bio,

      changes.bio

    );

    pass("PROFILE_MUTATION");

    assert.deepEqual(

      updated.wallet,

      initial.wallet

    );

    assert.deepEqual(

      updated.credential_data,

      initial.credential_data

    );

    assert.deepEqual(

      updated.authorization_data,

      initial.authorization_data

    );

    assert.deepEqual(

      updated.relationships,

      initial.relationships

    );

    pass("PROFILE_WALLET_AUTH_SOCIAL_ISOLATION");


    /* ======================================
       TEST 5 - AUTH VERSION ROTATION
    ====================================== */

    const version2 = newVersion();

    const auth = await client.query(`

      SELECT lsp_accounts.mutate_auth_v1(

        $1::text,

        'revoke_sessions'::text,

        $2::text,

        NULL::text,

        $3::text,

        NULL::text,

        NULL::text

      ) AS result

    `, [
      uid,
      version1,
      version2
    ]);

    ensure(

      auth.rows[0]?.result?.ok === true,

      "AUTH_VERSION_ROTATION_FAILED"

    );

    const rotated =
      await inspectAccount(client, uid);

    assert.equal(

      rotated.credential_data.authVersion,

      version2

    );

    assert.notEqual(version2, version1);

    pass("AUTH_SESSION_VERSION_ROTATION");


    /* ======================================
       TEST 6 - ACCOUNT BLOCK
    ====================================== */

    const version3 = newVersion();

    const blocked = await setBlocked(

      client,
      uid,
      true,
      version2,
      version3

    );

    ensure(

      blocked?.ok === true &&

      blocked.blocked === true &&

      blocked.changed === true &&

      blocked.sessionsRevoked === true &&

      blocked.authVersion === version3,

      "ACCOUNT_BLOCK_FAILED"

    );

    const blockedState =
      await inspectAccount(client, uid);

    assert.equal(

      blockedState.authorization_data
        .profile.accountBlocked,

      true

    );

    assert.equal(

      blockedState.credential_data.authVersion,

      version3

    );

    pass("ACCOUNT_BLOCK_AND_SESSION_REVOCATION");


    /* ======================================
       TEST 7 - STALE VERSION REJECTION
    ====================================== */

    await expectFailure(

      client,

      "STALE_AUTH_VERSION_REJECTED",

      () => setBlocked(

        client,
        uid,
        false,
        version2,
        newVersion()

      ),

      error =>

        error.code === "P0001" &&

        error.message ===
          "LIFECYCLE_VERSION_CONFLICT"

    );

    assert.deepEqual(

      await inspectAccount(client, uid),

      blockedState

    );

    pass("STALE_VERSION_NO_MUTATION");


    /* ======================================
       TEST 8 - ACCOUNT UNBLOCK
    ====================================== */

    const version4 = newVersion();

    const unblocked = await setBlocked(

      client,
      uid,
      false,
      version3,
      version4

    );

    ensure(

      unblocked?.ok === true &&

      unblocked.blocked === false &&

      unblocked.changed === true &&

      unblocked.authVersion === version4,

      "ACCOUNT_UNBLOCK_FAILED"

    );

    const final =
      await inspectAccount(client, uid);

    assert.equal(

      final.authorization_data
        .profile.accountBlocked,

      false

    );

    assert.equal(

      final.credential_data.authVersion,

      version4

    );

    ensure(

      ![
        version1,
        version2,
        version3
      ].includes(version4),

      "OLD_AUTH_VERSION_REUSED"

    );

    pass("ACCOUNT_UNBLOCK_NEW_AUTH_VERSION");


    /* ======================================
       TEST 9 - WALLET DATA PRESERVATION
    ====================================== */

    assert.deepEqual(

      final.wallet,

      initial.wallet

    );

    assert.deepEqual(

      final.relationships,

      initial.relationships

    );

    assert.deepEqual(

      final.profile_data,

      updated.profile_data

    );

    pass("WALLET_SOCIAL_PROFILE_PRESERVED");


    /* ======================================
       MANDATORY TRANSACTION ROLLBACK
    ====================================== */

    await client.query("ROLLBACK");

    transactionActive = false;

    pass("SYNTHETIC_TRANSACTION_ROLLED_BACK");

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    transactionActive = true;

    await verifyIdentity(client);

    await verifyEmptyLab(client);

    pass("ALL_28_TABLES_EMPTY_AFTER_TEST");

    const finalFunctions =
      await snapshotFunctions(client);

    assert.deepEqual(

      finalFunctions,

      originalFunctions

    );

    pass("ORIGINAL_FUNCTION_DEFINITIONS_RESTORED");

    await require(

      "./lsp-pg-manifest-v7"

    ).assertRecoveryProtection(client);

    await require(

      "./lsp-pg-manifest-v8"

    ).assertSocialProtection(client);

    await require(

      "./lsp-pg-manifest-v9"

    ).assertContentProtection(client);

    pass("RESTRICTED_ROLE_PROTECTION_PRESERVED");

    await client.query("ROLLBACK");

    transactionActive = false;

    await maintenance.verifyMaintenance();

    pass("PRODUCTION_MAINTENANCE_PRESERVED");


    /* ======================================
       FINAL REPORT
    ====================================== */

    console.log(JSON.stringify({

      version: VERSION,

      targetDatabase: LAB.database,

      checksPassed: checks.length,

      syntheticAccountsTested: 1,

      functionsTemporarilyAdapted:
        adaptedFunctions,

      registrationVerified: true,

      walletInitializationVerified: true,

      socialInitializationVerified: true,

      duplicateRegistrationBlocked: true,

      credentialHashesVerified: true,

      profileMutationVerified: true,

      authVersionRotationVerified: true,

      accountBlockVerified: true,

      accountUnblockVerified: true,

      staleVersionRejected: true,

      walletPreserved: true,

      transactionRolledBack: true,

      allTablesEmptyAfterTest: true,

      originalFunctionsRestored: true,

      productionWriterEnabled: false,

      productionDatabaseModified: false,

      productionCutover: false,

      status:

        "PASS_SYNTHETIC_ACCOUNT_LIFECYCLE"

    }, null, 2));

  } finally {

    if (transactionActive) {

      await client.query("ROLLBACK")
        .catch(() => {});

    }

    await client.end().catch(() => {});

  }

}

main().catch(error => {

  const safeMessage =

    /^[A-Z0-9_]{1,100}$/.test(
      error.message || ""
    )

      ? error.message

      : error.code || error.name;

  console.error(

    "[ACCOUNT INTEGRATION FAIL]",

    safeMessage

  );

  process.exitCode = 1;

});