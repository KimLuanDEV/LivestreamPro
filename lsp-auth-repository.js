"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.4B.1

   CREDENTIAL REPOSITORY
   TEMPORARY SCHEMA REHEARSAL
   CONSTRAINT VALIDATION
   EXACT AUTHENTICATION RECONCILIATION

   NO PERSISTENT TABLE
   NO AUTHENTICATION CUTOVER
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const {
  TextDecoder,
  isDeepStrictEqual
} = require("node:util");

const db = require("./lsp-database");

const VERSION = "V3.0I.4B.1";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MAX_BYTES = 16 * 1024 * 1024;
const MAX_ACCOUNTS = 5000;

const CREDENTIAL_FIELDS = [
  "password",
  "securityCode",
  "authVersion",
  "securityCodeChangedAt"
];

const AUTH_FIELDS = [
  ...CREDENTIAL_FIELDS,
  "trusted"
];

const ROLE_FIELDS = [
  "role",
  "roles"
];

const STATUS_FIELDS = [
  "role",
  "roles",
  "accountBlocked",
  "blockedAt"
];


/* ==========================================
   SAFE HELPERS
========================================== */

function ensure(condition, code) {
  if (!condition) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function pick(object, fields) {
  return Object.fromEntries(
    fields
      .filter(key => Object.hasOwn(object, key))
      .map(key => [key, object[key]])
  );
}

function sha256(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function isBcryptHash(value) {
  return typeof value === "string" &&
    /^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$/
      .test(value);
}

function sameStat(a, b) {
  return a.dev === b.dev &&
    a.ino === b.ino &&
    a.size === b.size &&
    a.mtimeNs === b.mtimeNs &&
    a.ctimeNs === b.ctimeNs;
}


/* ==========================================
   LEGACY ACCOUNT PROJECTION
========================================== */

function projectAccount(uid, account) {

  ensure(
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 256 &&
    !uid.includes("\0") &&
    isObject(account) &&
    isObject(account.profile) &&
    account.profile.uid === uid,

    "INVALID_CREDENTIAL_ACCOUNT"
  );

  ensure(
    isBcryptHash(account.password) &&
    isBcryptHash(account.securityCode),

    "INVALID_CREDENTIAL_HASH_FORMAT"
  );

  return {

    auth: pick(account, AUTH_FIELDS),

    roles: pick(account, ROLE_FIELDS),

    status: pick(
      account.profile,
      STATUS_FIELDS
    )

  };
}


/* ==========================================
   PRODUCTION CREDENTIAL PROJECTION

   Raw trusted tokens are excluded.
   Preserve missing legacy fields.
========================================== */

function projectCredential(account) {

  return {

    credential_data: pick(
      account.auth,
      CREDENTIAL_FIELDS
    ),

    authorization_data: {

      account: structuredClone(
        account.roles
      ),

      profile: structuredClone(
        account.status
      )

    }

  };

}


/* ==========================================
   STABLE SOURCE READER
========================================== */

function readSource() {

  const fd = fs.openSync(
    USERS_FILE,

    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)
  );

  let raw;

  try {

    const before = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(
      before.isFile() &&
      before.size > 0n &&
      before.size <= BigInt(MAX_BYTES),

      "INVALID_CREDENTIAL_SOURCE"
    );

    raw = Buffer.alloc(
      Number(before.size)
    );

    let offset = 0;

    while (offset < raw.length) {

      const count = fs.readSync(
        fd,
        raw,
        offset,
        raw.length - offset,
        offset
      );

      ensure(
        count > 0,
        "CREDENTIAL_SOURCE_INCOMPLETE"
      );

      offset += count;
    }

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(
      USERS_FILE,
      { bigint: true }
    );

    ensure(
      sameStat(before, after) &&
      sameStat(after, current),

      "CREDENTIAL_SOURCE_CHANGED"
    );

    const users = JSON.parse(
      new TextDecoder("utf-8", {
        fatal: true
      }).decode(raw)
    );

    ensure(
      isObject(users),
      "INVALID_CREDENTIAL_DATABASE"
    );

    const entries = Object.entries(users);

    ensure(
      entries.length > 0 &&
      entries.length <= MAX_ACCOUNTS,

      "CREDENTIAL_ACCOUNT_LIMIT"
    );

    const accounts = new Map();

    for (const [uid, account] of entries) {

      accounts.set(
        uid,
        projectAccount(uid, account)
      );

    }

    return {
      accounts,
      digest: sha256(raw)
    };

  } finally {

    raw?.fill(0);
    fs.closeSync(fd);

  }

}


/* ==========================================
   EXACT MAP COMPARISON
========================================== */

function reconcile(source, target) {

  let missing = 0;
  let extra = 0;
  let mismatched = 0;

  for (const [uid, account] of source) {

    if (!target.has(uid)) {
      missing++;
      continue;
    }

    if (!isDeepStrictEqual(
      account,
      target.get(uid)
    )) {
      mismatched++;
    }

  }

  for (const uid of target.keys()) {

    if (!source.has(uid)) {
      extra++;
    }

  }

  return {

    sourceCount: source.size,

    targetCount: target.size,

    missing,
    extra,
    mismatched,

    matched:
      missing === 0 &&
      extra === 0 &&
      mismatched === 0

  };

}


/* ==========================================
   READ AUTHENTICATION STAGING DATA
========================================== */

async function readStaging(client) {

  const result = await client.query(`

    SELECT

      uid,

      auth_data AS auth,

      COALESCE(

        (
          SELECT jsonb_object_agg(
            j.key, j.value
          )

          FROM jsonb_each(extra_data) j

          WHERE j.key = ANY($1::text[])
        ),

        '{}'::jsonb

      ) AS roles,

      COALESCE(

        (
          SELECT jsonb_object_agg(
            j.key, j.value
          )

          FROM jsonb_each(profile_data) j

          WHERE j.key = ANY($2::text[])
        ),

        '{}'::jsonb

      ) AS status

    FROM lsp_migration.accounts

    ORDER BY uid COLLATE "C"

    LIMIT $3

  `, [
    ROLE_FIELDS,
    STATUS_FIELDS,
    MAX_ACCOUNTS + 1
  ]);

  ensure(
    result.rows.length <= MAX_ACCOUNTS,
    "STAGING_AUTH_LIMIT"
  );

  const accounts = new Map();

  for (const row of result.rows) {

    ensure(

      !accounts.has(row.uid) &&

      isObject(row.auth) &&

      isObject(row.roles) &&

      isObject(row.status),

      "INVALID_STAGING_AUTH_RECORD"

    );

    accounts.set(row.uid, {

      auth: row.auth,

      roles: row.roles,

      status: row.status

    });

  }

  return accounts;

}


/* ==========================================
   TEMPORARY CREDENTIAL SCHEMA

   Only exists inside this connection.
   No persistent project table.
========================================== */

async function createTemporarySchema(client) {

  await client.query(`

    CREATE TEMP TABLE lsp_credentials_rehearsal (

      uid TEXT COLLATE "C"
        PRIMARY KEY,

      credential_data JSONB
        NOT NULL,

      authorization_data JSONB
        NOT NULL,


      CONSTRAINT valid_credential_uid
        CHECK (

          char_length(uid)
            BETWEEN 1 AND 256

        ),


      CONSTRAINT credential_object
        CHECK (

          jsonb_typeof(credential_data)
            = 'object'

        ),


      CONSTRAINT credential_allowlist
        CHECK (

          (

            credential_data -

            ARRAY[
              'password',
              'securityCode',
              'authVersion',
              'securityCodeChangedAt'
            ]::text[]

          ) = '{}'::jsonb

        ),


      CONSTRAINT password_hash_format
        CHECK (

          (

            jsonb_typeof(
              credential_data->'password'
            ) = 'string'

            AND

            credential_data->>'password'
              ~ '^[$]2[aby][$](0[4-9]|[12][0-9]|3[01])[$][./A-Za-z0-9]{53}$'

          ) IS TRUE

        ),


      CONSTRAINT security_hash_format
        CHECK (

          (

            jsonb_typeof(
              credential_data->'securityCode'
            ) = 'string'

            AND

            credential_data->>'securityCode'
              ~ '^[$]2[aby][$](0[4-9]|[12][0-9]|3[01])[$][./A-Za-z0-9]{53}$'

          ) IS TRUE

        ),


      CONSTRAINT authorization_object
        CHECK (

          (

            jsonb_typeof(authorization_data)
              = 'object'

            AND

            jsonb_typeof(
              authorization_data->'account'
            ) = 'object'

            AND

            jsonb_typeof(
              authorization_data->'profile'
            ) = 'object'

          ) IS TRUE

        ),


      CONSTRAINT authorization_allowlist
        CHECK (

          (

            authorization_data -

            ARRAY[
              'account',
              'profile'
            ]::text[]

          ) = '{}'::jsonb

          AND

          (

            (authorization_data->'account') -

            ARRAY[
              'role',
              'roles'
            ]::text[]

          ) = '{}'::jsonb

          AND

          (

            (authorization_data->'profile') -

            ARRAY[
              'role',
              'roles',
              'accountBlocked',
              'blockedAt'
            ]::text[]

          ) = '{}'::jsonb

        )

    ) ON COMMIT DROP

  `);

  pass("TEMPORARY_CREDENTIAL_SCHEMA");

}


/* ==========================================
   IMPORT FROM STAGING INTO TEMP TABLE

   No raw trusted tokens copied.
   No credential values in SQL arguments.
========================================== */

async function importTemporary(client) {

  const result = await client.query(`

    INSERT INTO pg_temp.lsp_credentials_rehearsal (

      uid,

      credential_data,

      authorization_data

    )

    SELECT

      a.uid,

      a.auth_data - 'trusted',

      jsonb_build_object(

        'account',

        COALESCE(

          (
            SELECT jsonb_object_agg(
              j.key, j.value
            )

            FROM jsonb_each(a.extra_data) j

            WHERE j.key = ANY($1::text[])
          ),

          '{}'::jsonb

        ),

        'profile',

        COALESCE(

          (
            SELECT jsonb_object_agg(
              j.key, j.value
            )

            FROM jsonb_each(a.profile_data) j

            WHERE j.key = ANY($2::text[])
          ),

          '{}'::jsonb

        )

      )

    FROM lsp_migration.accounts a

  `, [
    ROLE_FIELDS,
    STATUS_FIELDS
  ]);

  return result.rowCount;

}


/* ==========================================
   DATABASE CONSTRAINT NEGATIVE TESTS

   Synthetic records only.
   Each attempt uses a savepoint.
========================================== */

async function testConstraints(client) {

  const hash =
    "$2b$10$" + "A".repeat(53);

  const uid =
    "LSP_TEST_" + crypto.randomUUID();

  const valid = {

    password: hash,

    securityCode: hash

  };

  const authorization = {

    account: {},

    profile: {}

  };


  async function insert(
    id,
    credential,
    authz = authorization
  ) {

    await client.query(`

      INSERT INTO
        pg_temp.lsp_credentials_rehearsal (

          uid,

          credential_data,

          authorization_data

        )

      VALUES (
        $1,
        $2::jsonb,
        $3::jsonb
      )

    `, [
      id,
      JSON.stringify(credential),
      JSON.stringify(authz)
    ]);

  }


  async function expectRejected(
    name,
    action,
    expectedCode
  ) {

    await client.query(
      "SAVEPOINT credential_test"
    );

    let errorCode = null;

    try {

      await action();

    } catch (error) {

      errorCode = error.code;

    } finally {

      await client.query(
        "ROLLBACK TO SAVEPOINT credential_test"
      );

      await client.query(
        "RELEASE SAVEPOINT credential_test"
      );

    }

    ensure(
      errorCode === expectedCode,

      name + "_FAILED"
    );

    pass(name);

  }


  await client.query(
    "SAVEPOINT synthetic_fixture"
  );


  try {

    await insert(uid, valid);

    pass("VALID_CREDENTIAL_ACCEPTED");


    await expectRejected(

      "DUPLICATE_UID_REJECTED",

      () => insert(uid, valid),

      "23505"

    );


    await expectRejected(

      "PLAINTEXT_PASSWORD_REJECTED",

      () => insert(uid + "_1", {
        ...valid,
        password: "plaintext"
      }),

      "23514"

    );


    await expectRejected(

      "INVALID_SECURITY_HASH_REJECTED",

      () => insert(uid + "_2", {
        ...valid,
        securityCode: "invalid"
      }),

      "23514"

    );


    await expectRejected(

      "MISSING_PASSWORD_REJECTED",

      () => insert(uid + "_3", {
        securityCode: hash
      }),

      "23514"

    );


    await expectRejected(

      "NULL_PASSWORD_REJECTED",

      () => insert(uid + "_4", {
        ...valid,
        password: null
      }),

      "23514"

    );


    await expectRejected(

      "RAW_TRUSTED_TOKEN_REJECTED",

      () => insert(uid + "_5", {
        ...valid,
        trusted: {}
      }),

      "23514"

    );


    await expectRejected(

      "WALLET_FIELD_REJECTED",

      () => insert(uid + "_6", {
        ...valid,
        coins: 1000
      }),

      "23514"

    );


    await expectRejected(

      "INVALID_UID_REJECTED",

      () => insert("", valid),

      "23514"

    );


    await expectRejected(

      "UNEXPECTED_AUTHORIZATION_FIELD_REJECTED",

      () => insert(uid + "_7", valid, {
        ...authorization,
        unknownField: true
      }),

      "23514"

    );


    await expectRejected(

      "MISSING_AUTHORIZATION_OBJECT_REJECTED",

      () => insert(uid + "_8", valid, {
        account: {}
      }),

      "23514"

    );

  } finally {

    await client.query(
      "ROLLBACK TO SAVEPOINT synthetic_fixture"
    );

    await client.query(
      "RELEASE SAVEPOINT synthetic_fixture"
    );

  }

}


/* ==========================================
   TEMPORARY REPOSITORY READ
========================================== */

async function readTemporary(client) {

  const result = await client.query(`

    SELECT

      uid,

      credential_data,

      authorization_data

    FROM pg_temp.lsp_credentials_rehearsal

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);

  ensure(
    result.rows.length <= MAX_ACCOUNTS,
    "TEMP_CREDENTIAL_LIMIT"
  );

  return new Map(

    result.rows.map(row => [

      row.uid,

      {

        credential_data:
          row.credential_data,

        authorization_data:
          row.authorization_data

      }

    ])

  );

}


/* ==========================================
   AUTHENTICATION MIGRATION REHEARSAL
========================================== */

async function rehearsal() {

  const source = readSource();

  pass("LEGACY_CREDENTIAL_SOURCE");

  await db.healthCheck();

  const client =
    await db.getPool().connect();

  let transaction = false;

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ WRITE"

    );

    transaction = true;

    await client.query(

      "SET LOCAL statement_timeout = '15s'"

    );


    /* ======================================
       CHECK PERSISTENT TABLE DOES NOT EXIST
    ====================================== */

    const existing = await client.query(`

      SELECT

        to_regclass(
          'lsp_accounts.credentials'
        ) IS NOT NULL AS exists

    `);

    ensure(

      existing.rows[0].exists === false,

      "PERSISTENT_CREDENTIAL_TABLE_EXISTS"

    );

    pass("PERSISTENT_SCHEMA_UNCHANGED");


    /* ======================================
       EXACT LEGACY / STAGING COMPARISON
    ====================================== */

    const staging = await readStaging(
      client
    );

    const authComparison = reconcile(

      source.accounts,

      staging

    );

    ensure(

      authComparison.matched,

      "AUTH_SOURCE_STAGING_DRIFT"

    );

    pass("EXACT_AUTH_SOURCE_MATCH");


    /* ======================================
       PROFILE COVERAGE AND TOMBSTONES
    ====================================== */

    const coverage = await client.query(`

      SELECT COUNT(*)::integer AS errors

      FROM lsp_migration.accounts a

      FULL JOIN lsp_accounts.profiles p

        ON p.uid = a.uid

      WHERE a.uid IS NULL
         OR p.uid IS NULL

    `);

    ensure(

      coverage.rows[0].errors === 0,

      "AUTH_PROFILE_COVERAGE_MISMATCH"

    );

    pass("CREDENTIAL_PROFILE_COVERAGE");


    const tombstones = await client.query(`

      SELECT COUNT(*)::integer AS errors

      FROM lsp_migration.accounts a

      JOIN lsp_deletion_stage.tombstones t

        ON t.uid_hash = encode(

          pg_catalog.sha256(
            convert_to(a.uid, 'UTF8')
          ),

          'hex'

        )

    `);

    ensure(

      tombstones.rows[0].errors === 0,

      "AUTH_TOMBSTONE_CONFLICT"

    );

    pass("CREDENTIAL_TOMBSTONE_GUARD");


    /* ======================================
       CREATE AND POPULATE TEMP TABLE
    ====================================== */

    await createTemporarySchema(
      client
    );

    const imported = await importTemporary(
      client
    );

    ensure(

      imported === source.accounts.size,

      "TEMP_CREDENTIAL_IMPORT_COUNT"

    );

    pass("TEMP_CREDENTIAL_IMPORT");


    /* ======================================
       VERIFY DATA BEFORE TESTING
    ====================================== */

    const expected = new Map();

    for (const [uid, account]
      of source.accounts) {

      expected.set(

        uid,

        projectCredential(account)

      );

    }

    const candidate = await readTemporary(
      client
    );

    const comparison = reconcile(

      expected,

      candidate

    );

    ensure(

      comparison.matched,

      "TEMP_CREDENTIAL_DATA_MISMATCH"

    );

    pass("EXACT_CREDENTIAL_RECONCILIATION");


    /* ======================================
       TEST REAL SQL CONSTRAINTS
    ====================================== */

    await testConstraints(client);


    /* ======================================
       VERIFY TEST DATA WAS ROLLED BACK
    ====================================== */

    const afterTests = await readTemporary(
      client
    );

    ensure(

      reconcile(expected, afterTests).matched,

      "CONSTRAINT_TEST_DATA_REMAINED"

    );

    pass("SYNTHETIC_DATA_ROLLBACK");


    /* ======================================
       CHECK EXCLUDED FIELDS
    ====================================== */

    const excluded = await client.query(`

      SELECT COUNT(*)::integer AS errors

      FROM pg_temp.lsp_credentials_rehearsal

      WHERE credential_data ?| ARRAY[

        'trusted',

        'coins',

        'coinReceived',

        'bank'

      ]::text[]

    `);

    ensure(

      excluded.rows[0].errors === 0,

      "FORBIDDEN_CREDENTIAL_FIELD"

    );

    pass("SENSITIVE_FIELD_ISOLATION");


    /* ======================================
       SOURCE STABILITY
    ====================================== */

    ensure(

      readSource().digest === source.digest,

      "AUTH_SOURCE_CHANGED_DURING_REHEARSAL"

    );

    pass("AUTH_SOURCE_STABILITY");


    /* ======================================
       ROLLBACK ENTIRE REHEARSAL

       No COMMIT is executed.
    ====================================== */

    await client.query("ROLLBACK");

    transaction = false;

    pass("REHEARSAL_TRANSACTION_ROLLED_BACK");


    const final = await client.query(`

      SELECT

        to_regclass(
          'pg_temp.lsp_credentials_rehearsal'
        ) IS NULL AS temp_removed,

        to_regclass(
          'lsp_accounts.credentials'
        ) IS NULL AS persistent_absent

    `);

    ensure(

      final.rows[0].temp_removed === true &&

      final.rows[0].persistent_absent === true,

      "REHEARSAL_CLEANUP_FAILED"

    );

    pass("TEMP_SCHEMA_CLEANUP");

    const sourceStable =
      readSource().digest === source.digest;

    ensure(

      sourceStable,

      "AUTH_SOURCE_CHANGED_AFTER_REHEARSAL"

    );


    console.log(

      "\n[CREDENTIAL REHEARSAL REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      mode: "TEMPORARY_REHEARSAL",

      authoritativeSource: "users.json",

      sourceAccounts:
        source.accounts.size,

      stagingAccounts:
        staging.size,

      temporaryCredentials:
        imported,

      authComparison,

      credentialComparison:
        comparison,

      sqlConstraintTests: 11,

      tombstoneConflicts: 0,

      rawTrustedTokensCopied: false,

      sourceStable,

      rehearsalRolledBack: true,

      temporarySchemaRemoved: true,

      persistentCredentialTableCreated: false,

      stagingDataModified: false,

      jsonFilesModified: false,

      authenticationSourceChanged: false,

      backupManifestUpgradeRequired: true,

      productionCutoverReady: false,

      productionCutover: false,

      status:
        "PASS_CREDENTIAL_REHEARSAL"

    }, null, 2));


  } catch (error) {

    if (transaction) {

      try {

        await client.query("ROLLBACK");

      } catch {

        // Connection discarded below.

      }

    }

    throw error;

  } finally {

    client.release(true);

  }

}


/* ==========================================
   SYNTHETIC SELF TEST
========================================== */

function selfTest() {

  const uid = "TEST_AUTH";

  const hash =
    "$2b$10$" + "A".repeat(53);

  const raw = {

    password: hash,

    securityCode: hash,

    trusted: {

      ["a".repeat(48)]: 9999999999999

    },

    role: "user",

    profile: {

      uid,

      accountBlocked: false,

      coins: 1000,

      bank: {

        account: "synthetic"

      }

    }

  };


  const account = projectAccount(
    uid,
    raw
  );

  const credential = projectCredential(
    account
  );


  assert.equal(

    credential.credential_data.password,

    hash

  );

  assert.equal(

    credential.credential_data.securityCode,

    hash

  );

  pass("CREDENTIAL_HASH_PRESERVATION");


  assert.equal(

    Object.hasOwn(
      credential.credential_data,
      "trusted"
    ),

    false

  );

  pass("TRUSTED_TOKEN_EXCLUSION");


  assert.equal(

    Object.hasOwn(
      credential.credential_data,
      "authVersion"
    ),

    false

  );

  pass("LEGACY_AUTH_VERSION_PRESERVATION");


  assert.equal(

    credential.authorization_data
      .account.role,

    "user"

  );

  pass("ROLE_PRESERVATION");


  assert.equal(

    credential.authorization_data
      .profile.accountBlocked,

    false

  );

  pass("BLOCK_STATE_PRESERVATION");


  assert.equal(

    Object.hasOwn(
      credential.authorization_data.profile,
      "coins"
    ),

    false

  );

  assert.equal(

    Object.hasOwn(
      credential.authorization_data.profile,
      "bank"
    ),

    false

  );

  pass("WALLET_BANK_EXCLUSION");


  const a = new Map([
    [uid, credential]
  ]);

  const b = structuredClone(a);

  assert.equal(
    reconcile(a, b).matched,
    true
  );

  pass("EXACT_CREDENTIAL_COMPARISON");


  b.get(uid)
    .authorization_data.account.role =
      "admin";

  assert.equal(
    reconcile(a, b).mismatched,
    1
  );

  pass("AUTHORIZATION_DRIFT_DETECTION");


  console.log(

    "[CREDENTIAL TEST] ALL 8 TESTS PASS"

  );

}


/* ==========================================
   SAFE CLI ENTRY POINT
========================================== */

async function main() {

  const mode = process.argv[2];

  console.log(
    "\n[LSP DATABASE " + VERSION + "] START"
  );

  console.log("[MODE]", mode);

  try {

    if (mode === "--test") {

      selfTest();

    } else if (mode === "--rehearse") {

      await rehearsal();

    } else {

      throw new Error(
        "INVALID_CREDENTIAL_COMMAND"
      );

    }

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error?.code ||

      error?.message ||

      "CREDENTIAL_REHEARSAL_FAILED"

    );

    console.error(

      "[CREDENTIAL REPOSITORY] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)

        ? code

        : "CREDENTIAL_REHEARSAL_FAILED"

    );

  } finally {

    await db.close();

    console.log(
      "[LSP DATABASE] POOL CLOSED"
    );

  }

}

module.exports = {

  VERSION,

  projectCredential,

  reconcile

};

if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(

      "[CREDENTIAL REPOSITORY] FATAL_ERROR"

    );

  });

}