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

const CLOSURE_MODE =
  process.argv[2] === "--closure";

const TRANSACTION_MODE =
  process.argv[2] === "--transactions";

const VERSION = TRANSACTION_MODE

  ? "V22.0C.2B.3B"

  : CLOSURE_MODE

    ? "V22.0C.2B.2B.2"

    : "V22.0C.2B.2B.1";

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
   PERMANENT ACCOUNT CLOSURE INTEGRATION
   V22.0C.2B.2B.2

   SYNTHETIC ACCOUNT ONLY
   TRANSACTION LOCAL FUNCTION
   MANDATORY ROLLBACK
========================================== */

async function installLabClosureFunction(client) {

  const fs = require("node:fs");
  const path = require("node:path");

  await verifyIdentity(client);

  const source = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-account-closure-v7.sql"
    ),

    "utf8"

  );

  /* Extract ONLY the existing closure function */

  const matches = [

    ...source.matchAll(

      /CREATE FUNCTION lsp_accounts\.close_account_lab_v1\s*\([\s\S]*?\$function\$;/g

    )

  ];

  ensure(

    matches.length === 1,

    "CLOSURE_SOURCE_FUNCTION_REQUIRED"

  );

  const original = matches[0][0];

  const oldGuard =
    "current_database() <> 'lsp_recovery_lab_v1'";

  const newGuard =
    "current_database() <> 'lsp_integration_v22'";

  assert.equal(

    original.split(oldGuard).length,

    2,

    "UNKNOWN_CLOSURE_DATABASE_GUARD"

  );

  ensure(

    original.includes(
      "session_user <> 'lsp_restore_user'"
    ) &&

    original.includes(
      "^runtime-v6-[a-f0-9]{32}$"
    ),

    "CLOSURE_SYNTHETIC_PROTECTION_REQUIRED"

  );

  const signature =

    "lsp_accounts.close_account_lab_v1" +

    "(text,uuid,text,text,text,text)";

  const existing = await client.query(

    "SELECT to_regprocedure($1) IS NULL AS absent",

    [signature]

  );

  assert.equal(
    existing.rows[0].absent,
    true
  );

  /* Adapt ONLY the isolated database name */

  const definition = original.replace(

    oldGuard,

    newGuard

  );

  await client.query(definition);

  await client.query(

    "REVOKE ALL ON FUNCTION " +

    signature +

    " FROM PUBLIC"

  );

  const installed = await client.query(`

    SELECT

      p.prosecdef AS security_definer,

      pg_get_userbyid(p.proowner)
        AS owner,

      EXISTS (

        SELECT 1

        FROM aclexplode(

          COALESCE(

            p.proacl,

            acldefault('f', p.proowner)

          )

        ) a

        WHERE a.grantee = 0

          AND a.privilege_type = 'EXECUTE'

      ) AS public_execute

    FROM pg_proc p

    WHERE p.oid = to_regprocedure($1)

  `, [signature]);

  assert.equal(installed.rowCount, 1);

  assert.deepEqual(

    installed.rows[0],

    {

      security_definer: false,

      owner: LAB.user,

      public_execute: false

    }

  );

  pass("TEMPORARY_CLOSURE_FUNCTION_INSTALLED");

}


/* ==========================================
   READ CLOSURE STATE
========================================== */

async function inspectClosureState(client, uid) {

  const account = await inspectAccount(
    client,
    uid
  );

  const registry = await client.query(`

    SELECT

      closure_id::text,

      wallet_revision::text

    FROM lsp_accounts.closures

    WHERE uid = $1

  `, [uid]);

  const devices = await client.query(`

    SELECT

      COUNT(*)::int AS total,

      COUNT(*) FILTER (

        WHERE revoked_at_ms IS NULL

      )::int AS active

    FROM lsp_accounts.trusted_devices

    WHERE uid = $1

  `, [uid]);

  return {

    account,

    registry: registry.rows,

    devices: devices.rows[0]

  };

}


/* ==========================================
   PERMANENT CLOSURE TESTS
========================================== */

async function testPermanentClosure(
  client,
  uid,
  currentVersion,
  oldPassword,
  oldSecurityCode
) {

  ensure(

    CLOSURE_MODE === true &&

    /^runtime-v6-[a-f0-9]{32}$/.test(uid),

    "SYNTHETIC_CLOSURE_REQUIRED"

  );

  await verifyIdentity(client);

  await installLabClosureFunction(client);

  const closureId = crypto.randomUUID();

  const closureVersion = newVersion();

  const replacementPassword =
    await bcrypt.hash(
      crypto.randomBytes(32).toString("hex"),
      10
    );

  const replacementSecurity =
    await bcrypt.hash(
      crypto.randomBytes(32).toString("hex"),
      10
    );


  /* ======================================
     CALL EXISTING CLOSURE IMPLEMENTATION
  ====================================== */

  async function closeAccount(
    expectedVersion,
    requestId = closureId
  ) {

    const result = await client.query(`

      SELECT lsp_accounts.close_account_lab_v1(

        $1::text,

        $2::uuid,

        $3::text,

        $4::text,

        $5::text,

        $6::text

      ) AS result

    `, [

      uid,

      requestId,

      expectedVersion,

      replacementPassword,

      replacementSecurity,

      closureVersion

    ]);

    return result.rows[0]?.result;

  }

  function sqlError(message) {

    return error =>

      error.code === "P0001" &&

      error.message === message;

  }


  /* ======================================
     TEST 1 - REQUIRE ACCOUNT LOCK
  ====================================== */

  const before = await inspectClosureState(
    client,
    uid
  );

  assert.equal(before.registry.length, 0);

  await expectFailure(

    client,

    "UNLOCKED_ACCOUNT_CLOSURE_REJECTED",

    () => closeAccount(currentVersion),

    sqlError("CLOSURE_ACCOUNT_NOT_LOCKED")

  );

  assert.deepEqual(

    await inspectClosureState(client, uid),

    before

  );

  pass("REJECTED_CLOSURE_NO_MUTATION");


  /* ======================================
     TEST 2 - ISSUE SYNTHETIC TRUSTED DEVICE
  ====================================== */

  const digest = crypto

    .createHash("sha256")

    .update(crypto.randomBytes(32))

    .digest("hex");

  const issued = await client.query(`

    SELECT lsp_accounts.mutate_auth_v1(

      $1::text,

      'issue_device'::text,

      $2::text,

      NULL::text,

      NULL::text,

      $3::text,

      NULL::text

    ) AS result

  `, [

    uid,

    currentVersion,

    digest

  ]);

  assert.equal(
    issued.rows[0]?.result?.ok,
    true
  );

  const issuedState = await inspectClosureState(
    client,
    uid
  );

  assert.equal(issuedState.devices.total, 1);
  assert.equal(issuedState.devices.active, 1);

  assert.equal(

    issuedState.account.credential_data.authVersion,

    currentVersion

  );

  pass("TRUSTED_DEVICE_CREATED");


  /* ======================================
     TEST 3 - LOCK ACCOUNT & REVOKE DEVICE
  ====================================== */

  const lockedVersion = newVersion();

  const locked = await setBlocked(

    client,

    uid,

    true,

    currentVersion,

    lockedVersion

  );

  assert.equal(locked?.ok, true);
  assert.equal(locked.blocked, true);
  assert.equal(locked.authVersion, lockedVersion);

  const lockedState = await inspectClosureState(
    client,
    uid
  );

  assert.equal(lockedState.devices.total, 1);

  assert.equal(lockedState.devices.active, 0);

  pass("ACCOUNT_LOCK_REVOKES_TRUSTED_DEVICE");


  /* ======================================
     TEST 4 - REJECT STALE AUTH VERSION
  ====================================== */

  await expectFailure(

    client,

    "STALE_CLOSURE_VERSION_REJECTED",

    () => closeAccount(currentVersion),

    sqlError("CLOSURE_VERSION_CONFLICT")

  );


  /* ======================================
     TEST 5 - PROTECT NONZERO WALLET
  ====================================== */

  await client.query(
    "SAVEPOINT synthetic_balance"
  );

  try {

    /* Synthetic fixture only */

    const funded = await client.query(`

      UPDATE lsp_runtime.wallets

      SET

        opening_coins = 100,

        coins = 100

      WHERE uid = $1

        AND coins = 0

        AND revision = 0

    `, [uid]);

    assert.equal(funded.rowCount, 1);

    const fundedState =
      await inspectClosureState(client, uid);

    assert.equal(

      String(fundedState.account.wallet.coins),

      "100"

    );

    await expectFailure(

      client,

      "NONZERO_BALANCE_CLOSURE_REJECTED",

      () => closeAccount(lockedVersion),

      sqlError("CLOSURE_BALANCE_NOT_ZERO")

    );

    assert.deepEqual(

      await inspectClosureState(client, uid),

      fundedState

    );

    pass("NONZERO_WALLET_PRESERVED");

  } finally {

    await client.query(
      "ROLLBACK TO SAVEPOINT synthetic_balance"
    );

    await client.query(
      "RELEASE SAVEPOINT synthetic_balance"
    );

  }

  assert.deepEqual(

    await inspectClosureState(client, uid),

    lockedState

  );

  pass("SYNTHETIC_BALANCE_FIXTURE_ROLLED_BACK");


  /* ======================================
     TEST 6 - ATOMIC PERMANENT CLOSURE
  ====================================== */

  const outcome = await closeAccount(
    lockedVersion
  );

  assert.equal(outcome?.ok, true);

  assert.equal(outcome.uid, uid);

  assert.equal(outcome.closed, true);

  assert.equal(outcome.reused, false);

  pass("ATOMIC_PERMANENT_ACCOUNT_CLOSURE");


  /* ======================================
     TEST 7 - VERIFY CLOSED ACCOUNT STATE
  ====================================== */

  const closed = await inspectClosureState(
    client,
    uid
  );

  assert.equal(closed.registry.length, 1);

  assert.equal(

    closed.registry[0].closure_id,

    closureId

  );

  assert.equal(

    closed.registry[0].wallet_revision,

    String(closed.account.wallet.revision)

  );

  pass("PERMANENT_CLOSURE_REGISTRY_CREATED");

  assert.equal(

    closed.account.profile_data.name,

    "Deleted account"

  );

  assert.equal(
    closed.account.profile_data.bio,
    ""
  );

  assert.equal(
    closed.account.profile_data.cover,
    ""
  );

  pass("CLOSED_PROFILE_SANITIZED");

  assert.equal(

    closed.account.authorization_data
      .profile.accountBlocked,

    true

  );

  assert.equal(

    closed.account.credential_data.authVersion,

    closureVersion

  );

  assert.equal(

    closed.account.credential_data.password,

    replacementPassword

  );

  assert.equal(

    closed.account.credential_data.securityCode,

    replacementSecurity

  );

  assert.equal(

    await bcrypt.compare(

      oldPassword,

      closed.account.credential_data.password

    ),

    false

  );

  assert.equal(

    await bcrypt.compare(

      oldSecurityCode,

      closed.account.credential_data.securityCode

    ),

    false

  );

  pass("OLD_CREDENTIALS_AND_AUTH_VERSION_INVALIDATED");

  assert.equal(closed.devices.total, 0);
  assert.equal(closed.devices.active, 0);

  pass("ALL_TRUSTED_DEVICES_REMOVED");

  assert.deepEqual(

    closed.account.wallet,

    lockedState.account.wallet

  );

  pass("CLOSED_ACCOUNT_WALLET_PRESERVED");


  /* ======================================
     TEST 8 - IDEMPOTENT CLOSURE REQUEST
  ====================================== */

  const replay = await closeAccount(
    lockedVersion
  );

  assert.equal(replay?.ok, true);
  assert.equal(replay.closed, true);
  assert.equal(replay.reused, true);

  assert.deepEqual(

    await inspectClosureState(client, uid),

    closed

  );

  pass("IDEMPOTENT_CLOSURE_REPLAY");

  await expectFailure(

    client,

    "SECOND_CLOSURE_ID_REJECTED",

    () => closeAccount(

      lockedVersion,

      crypto.randomUUID()

    ),

    sqlError("CLOSURE_ALREADY_COMPLETED")

  );


  /* ======================================
     TEST 9 - PERMANENT WRITE PROTECTION
  ====================================== */

  await expectFailure(

    client,

    "CLOSED_PROFILE_WRITE_BLOCKED",

    () => client.query(`

      UPDATE lsp_accounts.profiles

      SET profile_data = profile_data

      WHERE uid = $1

    `, [uid]),

    sqlError("ACCOUNT_PERMANENTLY_CLOSED")

  );

  await expectFailure(

    client,

    "CLOSED_CREDENTIAL_WRITE_BLOCKED",

    () => client.query(`

      UPDATE lsp_accounts.credentials

      SET credential_data = credential_data

      WHERE uid = $1

    `, [uid]),

    sqlError("ACCOUNT_PERMANENTLY_CLOSED")

  );

  await expectFailure(

    client,

    "CLOSED_WALLET_WRITE_BLOCKED",

    () => client.query(`

      UPDATE lsp_runtime.wallets

      SET coins = coins

      WHERE uid = $1

    `, [uid]),

    sqlError("ACCOUNT_PERMANENTLY_CLOSED")

  );

  await expectFailure(

    client,

    "CLOSURE_REGISTRY_UPDATE_BLOCKED",

    () => client.query(`

      UPDATE lsp_accounts.closures

      SET wallet_revision = wallet_revision

      WHERE uid = $1

    `, [uid]),

    sqlError("CLOSURE_REGISTRY_IMMUTABLE")

  );

  await expectFailure(

    client,

    "CLOSURE_REGISTRY_DELETE_BLOCKED",

    () => client.query(`

      DELETE FROM lsp_accounts.closures

      WHERE uid = $1

    `, [uid]),

    sqlError("CLOSURE_REGISTRY_IMMUTABLE")

  );

  assert.deepEqual(

    await inspectClosureState(client, uid),

    closed

  );

  pass("PERMANENT_CLOSED_STATE_PRESERVED");


  /* ======================================
     TEST 10 - MANIFEST CLOSURE INTEGRITY
  ====================================== */

  await require(

    "./lsp-pg-manifest-v7"

  ).assertClosureIntegrity(client);

  pass("CLOSED_ACCOUNT_MANIFEST_INTEGRITY");

  return {

    closureVerified: true,

    nonzeroBalanceProtected: true,

    staleVersionRejected: true,

    credentialsInvalidated: true,

    trustedDevicesRemoved: true,

    idempotentClosureVerified: true,

    permanentWriteProtectionVerified: true,

    closureRegistryImmutable: true,

    walletPreserved: true

  };

}



/* ==========================================
   CROSS-COMPONENT TRANSACTION INTEGRATION
   V22.0C.2B.3B
========================================== */

async function testTransactionIntegration(
  client,
  senderUid,
  senderVersion
) {

  await verifyIdentity(client);

  const repository = require(
    "./lsp-runtime-transaction"
  ).createIntegrationRepository(client);

  const recipientUid = syntheticUid();

  const recipientVersion = newVersion();

  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(24).toString("hex"),
    10
  );

  const securityHash = await bcrypt.hash(
    crypto.randomBytes(24).toString("hex"),
    10
  );

  await registerAccount(

    client,
    recipientUid,
    passwordHash,
    securityHash,
    recipientVersion

  );

  pass("SYNTHETIC_TRANSFER_RECIPIENT_CREATED");

  /* Fund only the synthetic sender */

  const funded = await client.query(`

    UPDATE lsp_runtime.wallets

    SET

      opening_coins = 1000,

      coins = 1000

    WHERE uid = $1

      AND coins = 0

      AND revision = 0

  `, [senderUid]);

  assert.equal(funded.rowCount, 1);

  pass("SYNTHETIC_TRANSFER_BALANCE_CREATED");


  /* ======================================
     TEST AUTHORIZATION CALLBACK

     Read current account state from SQL.
     Never use a constant true callback.
  ====================================== */

  async function accountAllowed(
    uid,
    expectedVersion
  ) {

    const result = await client.query(`

      SELECT

        c.credential_data->>'authVersion'
          AS version,

        COALESCE(

          c.authorization_data
            ->'profile'
            ->'accountBlocked',

          'false'::jsonb

        ) = 'false'::jsonb
          AS active

      FROM lsp_accounts.credentials c

      JOIN lsp_accounts.profiles p

        ON p.uid = c.uid

      WHERE c.uid = $1

        AND NOT EXISTS (

          SELECT 1

          FROM lsp_accounts.closures x

          WHERE x.uid = c.uid

        )

        AND NOT EXISTS (

          SELECT 1

          FROM lsp_deletion_stage.tombstones t

          WHERE t.uid_hash = encode(

            sha256(
              convert_to(c.uid, 'UTF8')
            ),

            'hex'

          )

        )

    `, [uid]);

    return (

      result.rowCount === 1 &&

      result.rows[0].active === true &&

      result.rows[0].version === expectedVersion

    );

  }

  function authorization(version, targetVersion) {

    return async () =>

      await accountAllowed(
        senderUid,
        version
      ) &&

      await accountAllowed(
        recipientUid,
        targetVersion
      );

  }

  function requestId() {

    return "transfer-" +

      crypto.randomBytes(32).toString("hex");

  }


  /* ======================================
     FINANCIAL STATE SNAPSHOT
  ====================================== */

  async function snapshot() {

    const result = await client.query(`

      SELECT

        COALESCE((

          SELECT jsonb_agg(

            to_jsonb(w)
            ORDER BY w.uid COLLATE "C"

          )

          FROM lsp_runtime.wallets w

        ), '[]'::jsonb) AS wallets,

        COALESCE((

          SELECT jsonb_agg(

            to_jsonb(o)
            ORDER BY o.operation_id

          )

          FROM lsp_runtime.operations o

        ), '[]'::jsonb) AS operations,

        COALESCE((

          SELECT jsonb_agg(

            to_jsonb(h)
            ORDER BY h.uid, h.hold_id

          )

          FROM lsp_runtime.holds h

        ), '[]'::jsonb) AS holds,

        COALESCE((

          SELECT jsonb_agg(

            to_jsonb(l)
            ORDER BY to_jsonb(l)::text

          )

          FROM lsp_runtime.ledger l

        ), '[]'::jsonb) AS ledger

    `);

    return result.rows[0];

  }

  async function rejectWithoutMutation(
    name,
    action,
    expectedError
  ) {

    const before = await snapshot();

    await assert.rejects(

      action,

      error =>

        error.code === expectedError ||

        error.message === expectedError

    );

    assert.deepEqual(

      await snapshot(),

      before,

      name + "_FINANCIAL_MUTATION_DETECTED"

    );

    pass(name);

  }

  const input = {

    fromUid: senderUid,

    toUid: recipientUid,

    requestId: requestId(),

    amount: "100",

    assertAuthorized: authorization(

      senderVersion,

      recipientVersion

    )

  };


  /* ======================================
     TEST 1 - AUTHORIZATION REQUIRED
  ====================================== */

  await rejectWithoutMutation(

    "MISSING_TRANSFER_AUTHORIZATION_REJECTED",

    () => repository.requestTransfer({

      ...input,

      assertAuthorized: undefined

    }),

    "TRANSFER_AUTHORIZATION_REQUIRED"

  );


  /* ======================================
     TEST 2 - VALID TRANSFER REQUEST
  ====================================== */

  const result = await repository.requestTransfer(
    input
  );

  assert.equal(result.reused, false);

  assert.equal(
    result.receipt.status,
    "pending"
  );

  assert.equal(
    result.receipt.amount,
    "100"
  );

  const sender = await repository.getWallet(
    senderUid
  );

  const recipient = await repository.getWallet(
    recipientUid
  );

  assert.equal(
    String(sender.coins),
    "900"
  );

  assert.equal(
    String(recipient.coins),
    "0"
  );

  pass("AUTHORIZED_TRANSFER_RESERVED_BALANCE");

  const reserved = await snapshot();

  assert.equal(reserved.operations.length, 1);
  assert.equal(reserved.ledger.length, 1);
  assert.equal(reserved.holds.length, 1);

  assert.equal(
    reserved.holds[0].status,
    "reserved"
  );

  assert.equal(
    String(reserved.holds[0].amount),
    "100"
  );

  pass("TRANSFER_WALLET_LEDGER_HOLD_ATOMIC");


  /* ======================================
     TEST 3 - IDEMPOTENT REPLAY
  ====================================== */

  const replay = await repository.requestTransfer(
    input
  );

  assert.equal(replay.reused, true);

  assert.deepEqual(

    await snapshot(),

    reserved

  );

  pass("TRANSFER_REPLAY_NO_DOUBLE_DEDUCTION");


  /* ======================================
     TEST 4 - PAYLOAD CONFLICT
  ====================================== */

  await rejectWithoutMutation(

    "TRANSFER_PAYLOAD_CONFLICT_REJECTED",

    () => repository.requestTransfer({

      ...input,

      amount: "200"

    }),

    "REQUEST_PAYLOAD_CONFLICT"

  );


  /* ======================================
     TEST 5 - AUTHORIZATION CHANGES
     AFTER FINANCIAL MUTATION

     First authorization succeeds.
     Final authorization fails.

     Repository savepoint must undo
     wallet, operation, ledger and hold.
  ====================================== */

  let authorizationCalls = 0;

  await rejectWithoutMutation(

    "LATE_AUTHORIZATION_FAILURE_ROLLBACK",

    () => repository.requestTransfer({

      ...input,

      requestId: requestId(),

      assertAuthorized: async () => {

        authorizationCalls++;

        return (

          authorizationCalls === 1 &&

          await input.assertAuthorized()

        );

      }

    }),

    "TRANSFER_AUTHORIZATION_DENIED"

  );

  assert.equal(authorizationCalls, 2);

  pass("FINAL_TRANSFER_AUTHORIZATION_RECHECK");


  /* ======================================
     TEST 6 - BLOCKED SENDER
  ====================================== */

  const blockedVersion = newVersion();

  const blocked = await setBlocked(

    client,

    senderUid,

    true,

    senderVersion,

    blockedVersion

  );

  assert.equal(blocked?.blocked, true);

  await rejectWithoutMutation(

    "BLOCKED_SENDER_NEW_TRANSFER_REJECTED",

    () => repository.requestTransfer({

      ...input,

      requestId: requestId(),

      assertAuthorized: authorization(

        blockedVersion,

        recipientVersion

      )

    }),

    "TRANSFER_AUTHORIZATION_DENIED"

  );

  await rejectWithoutMutation(

    "BLOCKED_SENDER_REPLAY_REJECTED",

    () => repository.requestTransfer({

      ...input,

      assertAuthorized: authorization(

        blockedVersion,

        recipientVersion

      )

    }),

    "TRANSFER_AUTHORIZATION_DENIED"

  );


  /* ======================================
     TEST 7 - OLD AUTH VERSION
     AFTER ACCOUNT UNBLOCK
  ====================================== */

  const activeVersion = newVersion();

  const unblocked = await setBlocked(

    client,

    senderUid,

    false,

    blockedVersion,

    activeVersion

  );

  assert.equal(unblocked?.blocked, false);

  await rejectWithoutMutation(

    "STALE_SESSION_TRANSFER_REJECTED",

    () => repository.requestTransfer({

      ...input,

      requestId: requestId()

    }),

    "TRANSFER_AUTHORIZATION_DENIED"

  );


  /* ======================================
     TEST 8 - BLOCKED RECIPIENT
  ====================================== */

  const recipientBlockedVersion =
    newVersion();

  const targetBlocked = await setBlocked(

    client,

    recipientUid,

    true,

    recipientVersion,

    recipientBlockedVersion

  );

  assert.equal(targetBlocked?.blocked, true);

  await rejectWithoutMutation(

    "BLOCKED_RECIPIENT_TRANSFER_REJECTED",

    () => repository.requestTransfer({

      ...input,

      requestId: requestId(),

      assertAuthorized: authorization(

        activeVersion,

        recipientBlockedVersion

      )

    }),

    "TRANSFER_AUTHORIZATION_DENIED"

  );


  /* ======================================
     TEST 9 - VALID AUTH AFTER RECOVERY
  ====================================== */

  const recipientActiveVersion =
    newVersion();

  const targetActive = await setBlocked(

    client,

    recipientUid,

    false,

    recipientBlockedVersion,

    recipientActiveVersion

  );

  assert.equal(targetActive?.blocked, false);

  const validReplay =
    await repository.requestTransfer({

      ...input,

      assertAuthorized: authorization(

        activeVersion,

        recipientActiveVersion

      )

    });

  assert.equal(validReplay.reused, true);

  assert.deepEqual(

    await snapshot(),

    reserved

  );

  pass("TRANSFER_REPLAY_WITH_NEW_VALID_SESSION");


  /* ======================================
     FINAL FINANCIAL RECONCILIATION
  ====================================== */

  const final = await snapshot();

  const walletTotal = final.wallets.reduce(

    (sum, wallet) =>
      sum + BigInt(wallet.coins),

    0n

  );

  const heldTotal = final.holds

    .filter(hold => hold.status === "reserved")

    .reduce(

      (sum, hold) =>
        sum + BigInt(hold.amount),

      0n

    );

  assert.equal(
    walletTotal,
    900n
  );

  assert.equal(
    heldTotal,
    100n
  );

  assert.equal(
    walletTotal + heldTotal,
    1000n
  );

  assert.equal(final.operations.length, 1);
  assert.equal(final.ledger.length, 1);
  assert.equal(final.holds.length, 1);

  pass("TRANSFER_BALANCE_CONSERVATION");

  return {

    transactionIntegrationVerified: true,

    syntheticAccounts: 2,

    authorizationRequired: true,

    authorizedTransferVerified: true,

    duplicateDeductionPrevented: true,

    payloadConflictRejected: true,

    lateAuthorizationRollbackVerified: true,

    blockedSenderRejected: true,

    blockedRecipientRejected: true,

    staleSessionRejected: true,

    unauthorizedReplayRejected: true,

    walletTotal: walletTotal.toString(),

    heldTotal: heldTotal.toString(),

    conservedTotal:
      (walletTotal + heldTotal).toString(),

    operations: final.operations.length,

    ledgerEntries: final.ledger.length,

    holds: final.holds.length

  };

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

let closureReport = null;


let transactionReport = null;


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


    /* ==========================================
   OPTIONAL PERMANENT CLOSURE INTEGRATION
========================================== */

if (CLOSURE_MODE) {

  closureReport = await testPermanentClosure(

    client,

    uid,

    version4,

    password,

    securityCode

  );

}

/* ==========================================
   OPTIONAL TRANSACTION INTEGRATION
========================================== */

if (TRANSACTION_MODE) {

  transactionReport =
    await testTransactionIntegration(

      client,

      uid,

      version4

    );

}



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

      syntheticAccountsTested:
  TRANSACTION_MODE ? 2 : 1,

transactionMode: TRANSACTION_MODE,

transactionIntegration: transactionReport,


      closureMode: CLOSURE_MODE,

closure: closureReport,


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

status: TRANSACTION_MODE

  ? "PASS_CROSS_COMPONENT_TRANSACTION_INTEGRATION"

  : CLOSURE_MODE

    ? "PASS_SYNTHETIC_ACCOUNT_CLOSURE"

    : "PASS_SYNTHETIC_ACCOUNT_LIFECYCLE"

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