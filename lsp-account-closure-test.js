"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcrypt");

const runtime =
  require("./lsp-runtime-transaction");

const closure =
  require("./lsp-account-closure");

const pass = name =>
  console.log("[CHECK]", name, "PASS");


async function main() {

  assert.notEqual(

    process.env.LSP_ACCOUNT_CLOSURE_SQL_ENABLED,

    "true"

  );

  await assert.rejects(

    closure.closeProductionAccount(),

    {
      code: "PRODUCTION_ACCOUNT_CLOSURE_NOT_READY"
    }

  );

  pass("PRODUCTION_CLOSURE_DISABLED");


  const pool = runtime.createLabPool();

  let client;

  let active = false;

  let discard = false;


  const uid =

    "runtime-v6-" +

    crypto.randomBytes(16).toString("hex");

  const authVersion =

    crypto.randomBytes(32).toString("hex");

  const closureId = crypto.randomUUID();

  const hash = await bcrypt.hash(

    crypto.randomBytes(32).toString("hex"),

    10

  );


  try {

    client = await pool.connect();

    await client.query("BEGIN");

    active = true;

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );


    const identity = await client.query(`

      SELECT

        current_database() AS db,

        session_user AS username

    `);

    assert.deepEqual(

      identity.rows[0],

      {

        db: "lsp_recovery_lab_v1",

        username: "lsp_restore_user"

      }

    );

    pass("ISOLATED_LAB_TARGET");


/* ==========================================
   LAB AUTHENTICATION SCHEMA FIX
   V21D.6A.1

   CREATE MISSING TABLES INSIDE TRANSACTION
   AUTOMATIC ROLLBACK AFTER TEST
========================================== */

await client.query(`

  CREATE SCHEMA IF NOT EXISTS lsp_deletion_stage;


  /* ======================================
     CREDENTIALS TABLE
  ====================================== */

  CREATE TABLE lsp_accounts.credentials (

    uid text COLLATE "C" PRIMARY KEY,

    credential_data jsonb NOT NULL,

    authorization_data jsonb NOT NULL,


    CONSTRAINT credentials_profile_fk

      FOREIGN KEY (uid)

      REFERENCES lsp_accounts.profiles(uid)

      ON DELETE RESTRICT,


    CONSTRAINT valid_credential_uid

      CHECK (

        char_length(uid) BETWEEN 1 AND 256

      ),


    CONSTRAINT credential_object

      CHECK (

        jsonb_typeof(credential_data) = 'object'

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

          ARRAY['account','profile']::text[]

        ) = '{}'::jsonb

        AND

        (

          (authorization_data->'account') -

          ARRAY['role','roles']::text[]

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

  );


  /* ======================================
     TRUSTED DEVICES TABLE
  ====================================== */

  CREATE TABLE lsp_accounts.trusted_devices (

    uid text COLLATE "C" NOT NULL,

    token_digest text COLLATE "C" NOT NULL,

    expires_at_ms bigint NOT NULL,

    revoked_at_ms bigint,


    PRIMARY KEY (

      uid,

      token_digest

    ),


    CONSTRAINT trusted_credentials_fk

      FOREIGN KEY (uid)

      REFERENCES lsp_accounts.credentials(uid)

      ON DELETE RESTRICT,


    CONSTRAINT trusted_digest_valid

      CHECK (

        token_digest ~ '^[a-f0-9]{64}$'

      ),


    CONSTRAINT trusted_uid_valid

      CHECK (

        char_length(uid) BETWEEN 1 AND 256

      ),


    CONSTRAINT trusted_expiration_valid

      CHECK (

        expires_at_ms BETWEEN

          1 AND 9007199254740991

      ),


    CONSTRAINT trusted_revocation_valid

      CHECK (

        revoked_at_ms IS NULL

        OR

        revoked_at_ms BETWEEN

          1 AND 9007199254740991

      )

  );


  /* ======================================
     TOMBSTONE REGISTRY
  ====================================== */

  CREATE TABLE lsp_deletion_stage.tombstones (

    uid_hash text COLLATE "C" PRIMARY KEY,

    imported_at timestamptz NOT NULL

      DEFAULT now(),


    CONSTRAINT tombstones_uid_hash_check

      CHECK (

        uid_hash ~ '^[a-f0-9]{64}$'

      )

  );


  REVOKE ALL ON TABLE

    lsp_accounts.credentials,

    lsp_accounts.trusted_devices,

    lsp_deletion_stage.tombstones

  FROM PUBLIC;

`);

pass("LAB_AUTHENTICATION_SCHEMA_READY");

    const existing = await client.query(`

      SELECT

        to_regclass('lsp_accounts.closures')

          IS NOT NULL AS present

    `);

    assert.equal(

      existing.rows[0].present,

      false

    );


    /* Install candidate DDL inside transaction */

    await client.query(

      fs.readFileSync(

        path.join(

          __dirname,

          "lsp-account-closure-v7.sql"

        ),

        "utf8"

      )

    );

    pass("CLOSURE_REGISTRY_CREATED");


    /* ======================================
       SYNTHETIC ACCOUNT
    ====================================== */

    await client.query(`

      INSERT INTO lsp_accounts.profiles (

        uid, profile_data

      )

      VALUES ($1, $2::jsonb)

    `, [

      uid,

      JSON.stringify({

        uid,

        name: "Closure Test",

        bio: "Synthetic profile",

        avatar: "/icons/icon-192.png",

        cover: "",

        level: 1,

        exp: 0

      })

    ]);


    await client.query(`

      INSERT INTO lsp_accounts.credentials (

        uid,

        credential_data,

        authorization_data

      )

      VALUES ($1, $2::jsonb, $3::jsonb)

    `, [

      uid,

      JSON.stringify({

        password: hash,

        securityCode: hash,

        authVersion

      }),

      JSON.stringify({

        account: {

          role: "user",

          roles: []

        },

        profile: {

          accountBlocked: true

        }

      })

    ]);


    await client.query(`

      INSERT INTO lsp_runtime.wallets (

        uid,

        opening_coins,

        opening_received,

        opening_deposit,

        opening_sent,

        coins,

        coin_received,

        coin_deposit,

        coin_sent,

        revision

      )

      VALUES ($1,0,0,0,0,0,0,0,0,0)

    `, [uid]);


    await client.query(`

      INSERT INTO lsp_accounts.trusted_devices (

        uid,

        token_digest,

        expires_at_ms,

        revoked_at_ms

      )

      VALUES ($1,$2,$3,NULL)

    `, [

      uid,

      crypto.randomBytes(32).toString("hex"),

      Date.now() + 86400000

    ]);

    pass("SYNTHETIC_ACCOUNT_CREATED");


    /* Capture wallet before closure */

    const before = await client.query(`

      SELECT *

      FROM lsp_runtime.wallets

      WHERE uid = $1

    `, [uid]);


    /* ======================================
       EXECUTE ACTUAL CLOSURE FUNCTION
    ====================================== */

    const result = await closure.closeLabAccount(

      client,

      {

        uid,

        closureId,

        expectedVersion: authVersion

      }

    );

    assert.equal(result.closed, true);

    assert.equal(result.reused, false);

    pass("ATOMIC_ACCOUNT_CLOSURE");


    /* ======================================
       VERIFY SANITIZED PROFILE
    ====================================== */

    const profile = await client.query(`

      SELECT profile_data

      FROM lsp_accounts.profiles

      WHERE uid = $1

    `, [uid]);

    assert.deepEqual(

      profile.rows[0].profile_data,

      {

        uid,

        name: "Deleted account",

        avatar: "/icons/icon-192.png",

        cover: "",

        bio: ""

      }

    );

    pass("PERSONAL_PROFILE_SANITIZED");


    /* ======================================
       VERIFY CREDENTIAL REPLACEMENT
    ====================================== */

    const credentials = await client.query(`

      SELECT

        credential_data,

        authorization_data

      FROM lsp_accounts.credentials

      WHERE uid = $1

    `, [uid]);

    const account = credentials.rows[0];

    assert.notEqual(

      account.credential_data.password,

      hash

    );

    assert.notEqual(

      account.credential_data.securityCode,

      hash

    );

    assert.notEqual(

      account.credential_data.authVersion,

      authVersion

    );

    assert.equal(

      account.authorization_data.profile
        .accountBlocked,

      true

    );

    pass("CREDENTIALS_AND_SESSIONS_REVOKED");


    const devices = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM lsp_accounts.trusted_devices

      WHERE uid = $1

    `, [uid]);

    assert.equal(devices.rows[0].total, 0);

    pass("TRUSTED_DEVICES_REMOVED");


    /* ======================================
       WALLET MUST REMAIN IDENTICAL
    ====================================== */

    const after = await client.query(`

      SELECT *

      FROM lsp_runtime.wallets

      WHERE uid = $1

    `, [uid]);

    assert.deepEqual(after.rows, before.rows);

    pass("WALLET_UNCHANGED");


    /* ======================================
       CLOSURE REPLAY
    ====================================== */

    const replay = await closure.closeLabAccount(

      client,

      {

        uid,

        closureId,

        expectedVersion: authVersion

      }

    );

    assert.equal(replay.reused, true);

    pass("CLOSURE_IDEMPOTENCY");


    /* ======================================
       CLOSED ACCOUNT WRITE GUARDS
    ====================================== */

    async function rejectWrite(sql, code) {

      await client.query("SAVEPOINT guard_test");

      let failure;

      try {

        await client.query(sql, [uid]);

      } catch (error) {

        failure = error;

      }

      await client.query(

        "ROLLBACK TO SAVEPOINT guard_test"

      );

      await client.query(

        "RELEASE SAVEPOINT guard_test"

      );

      assert.equal(failure?.message, code);

    }


    await rejectWrite(`

      UPDATE lsp_runtime.wallets

      SET coins = coins

      WHERE uid = $1

    `, "ACCOUNT_PERMANENTLY_CLOSED");

    pass("CLOSED_WALLET_WRITE_DENIED");


    await rejectWrite(`

      UPDATE lsp_accounts.credentials

      SET authorization_data = jsonb_set(

        authorization_data,

        '{profile,accountBlocked}',

        'false'::jsonb

      )

      WHERE uid = $1

    `, "ACCOUNT_PERMANENTLY_CLOSED");

    pass("CLOSED_ACCOUNT_UNLOCK_DENIED");


    await rejectWrite(`

      UPDATE lsp_accounts.profiles

      SET profile_data = profile_data

      WHERE uid = $1

    `, "ACCOUNT_PERMANENTLY_CLOSED");

    pass("CLOSED_PROFILE_WRITE_DENIED");


    await rejectWrite(`

      DELETE FROM lsp_accounts.closures

      WHERE uid = $1

    `, "CLOSURE_REGISTRY_IMMUTABLE");

    pass("CLOSURE_REGISTRY_DELETE_DENIED");


    /* ======================================
       ROLLBACK ALL LAB DATA AND DDL
    ====================================== */

    const rolledBack = await client.query(

      "ROLLBACK"

    );

    assert.equal(rolledBack.command, "ROLLBACK");

    active = false;


    const final = await client.query(`

      SELECT

        to_regclass('lsp_accounts.closures')

          IS NULL AS registry_removed,

        NOT EXISTS (

          SELECT 1

          FROM lsp_accounts.profiles

          WHERE uid = $1

        ) AS synthetic_removed

    `, [uid]);

    assert.deepEqual(

      final.rows[0],

      {

        registry_removed: true,

        synthetic_removed: true

      }

    );

    pass("LAB_TRANSACTION_ROLLED_BACK");


/* ==========================================
   VERIFY AUTHENTICATION SCHEMA CLEANUP
========================================== */

const schemaCleanup = await client.query(`

  SELECT

    to_regclass(
      'lsp_accounts.credentials'
    ) IS NULL AS credentials_removed,

    to_regclass(
      'lsp_accounts.trusted_devices'
    ) IS NULL AS trusted_devices_removed,

    to_regclass(
      'lsp_deletion_stage.tombstones'
    ) IS NULL AS tombstones_removed,

    (

      SELECT COUNT(*)::integer

      FROM pg_tables

      WHERE left(schemaname, 4) = 'lsp_'

    ) AS remaining_tables

`);

assert.deepEqual(

  schemaCleanup.rows[0],

  {

    credentials_removed: true,

    trusted_devices_removed: true,

    tombstones_removed: true,

    remaining_tables: 5

  }

);

pass("LAB_AUTHENTICATION_SCHEMA_ROLLED_BACK");

pass("ORIGINAL_LAB_INVENTORY_PRESERVED");

    console.log(JSON.stringify({

      version: closure.VERSION,

      proposedManifestVersion: 7,

      proposedTableCount: 23,

      closureTransactionVerified: true,

      syntheticAccountsClosed: 1,

      walletPreserved: true,

      permanentWriteProtectionVerified: true,

      closureIdempotencyVerified: true,

      laboratoryRollbackVerified: true,

      productionDataModified: false,

      productionSchemaModified: false,

      productionManifestChanged: false,

      productionClosureEnabled: false,

      status:

        "PASS_ATOMIC_ACCOUNT_CLOSURE_LAB"

    }, null, 2));


  } finally {

    if (client) {

      if (active) {

        try {

          await client.query("ROLLBACK");

        } catch {

          discard = true;

        }

      }

      client.release(discard);

    }

    await pool.end();

  }

}


main().catch(error => {

  process.exitCode = 1;

console.error(

  "[CLOSURE LAB] FAILED",

  {

    code: error.code || error.name,

    message: error.message,

    schema: error.schema || null,

    table: error.table || null,

    constraint: error.constraint || null

  }

);

});