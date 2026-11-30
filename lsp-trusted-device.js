"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.4C.1

   TRUSTED DEVICE DIGEST REHEARSAL

   NO RAW TOKEN STORAGE IN NEW TABLE
   NO PERSISTENT SCHEMA
   NO SESSION CUTOVER
========================================== */

const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  readSource,
  readStaging,
  reconcile
} = require("./lsp-auth-repository");


const VERSION = "V3.0I.4C.3";

const MIGRATION_LOCK_ID = 303001;
const BACKUP_LOCK_ID = 303007;

const MAX_TOKENS = 10000;

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

/* ==========================================
   BASELINE REVISION
   AUTH DELTA SYNCHRONIZATION V3.0I.4C.3C
========================================== */

const BASELINE =

  require("./lsp-migration-baseline")

    .getBaseline(16);
/* ==========================================
   HELPERS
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

function digestToken(token) {

  /*
     Current server generates
     randomBytes(24).toString("hex").

     Do not trim or lowercase a token.
     Exact token identity is required.
  */

  ensure(
    typeof token === "string" &&
    /^[a-f0-9]{48}$/.test(token),

    "INVALID_LEGACY_TOKEN_FORMAT"
  );

  return crypto
    .createHash("sha256")
    .update(token, "utf8")
    .digest("hex");
}


function parseExpiration(value) {

  ensure(

    typeof value === "number" ||

    (
      typeof value === "string" &&
      /^[0-9]+$/.test(value)
    ),

    "INVALID_TOKEN_EXPIRATION"

  );

  const expires = Number(value);

  ensure(

    Number.isSafeInteger(expires) &&
    expires > 0,

    "INVALID_TOKEN_EXPIRATION"

  );

  return expires;

}


function deviceKey(uid, digest) {

  return JSON.stringify([
    uid,
    digest
  ]);

}


/* ==========================================
   TRUSTED DEVICE PROJECTION

   Raw token values are never included
   in returned database records.
========================================== */

function projectDevices(accounts) {

  const devices = new Map();

  for (const [uid, account] of accounts) {

    if (!Object.hasOwn(
      account.auth,
      "trusted"
    )) {
      continue;
    }

    const trusted = account.auth.trusted;

    ensure(

      trusted !== null &&
      typeof trusted === "object" &&
      !Array.isArray(trusted),

      "INVALID_TRUSTED_CONTAINER"

    );

    for (const [token, expires]
      of Object.entries(trusted)) {

      const digest = digestToken(token);

      const key = deviceKey(uid, digest);

      ensure(

        !devices.has(key),

        "DUPLICATE_DEVICE_DIGEST"

      );

      devices.set(key, {

        uid,

        token_digest: digest,

        expires_at_ms: String(
          parseExpiration(expires)
        ),

        revoked_at_ms: null

      });

      ensure(

        devices.size <= MAX_TOKENS,

        "TRUSTED_DEVICE_LIMIT_EXCEEDED"

      );

    }

  }

  return devices;

}


/* ==========================================
   TEMPORARY TRUSTED DEVICE SCHEMA
========================================== */

async function createTemporaryTable(client) {

  await client.query(`

    CREATE TEMP TABLE lsp_trusted_rehearsal (

      uid TEXT COLLATE "C" NOT NULL,

      token_digest TEXT COLLATE "C" NOT NULL,

      expires_at_ms BIGINT NOT NULL,

      revoked_at_ms BIGINT,

      PRIMARY KEY (uid, token_digest),

      CONSTRAINT trusted_uid_valid
        CHECK (
          char_length(uid) BETWEEN 1 AND 256
        ),

      CONSTRAINT trusted_digest_valid
        CHECK (
          token_digest ~ '^[a-f0-9]{64}$'
        ),

      CONSTRAINT trusted_expiration_valid
        CHECK (
          expires_at_ms BETWEEN
            1 AND 9007199254740991
        ),

      CONSTRAINT trusted_revocation_valid
        CHECK (
          revoked_at_ms IS NULL OR
          revoked_at_ms BETWEEN
            1 AND 9007199254740991
        )

    ) ON COMMIT DROP

  `);

  pass("TEMP_TRUSTED_DEVICE_SCHEMA");

}


/* ==========================================
   DIGEST-ONLY IMPORT
========================================== */

async function insertDevices(client, rows) {

  const result = await client.query(`

    INSERT INTO pg_temp.lsp_trusted_rehearsal (

      uid,

      token_digest,

      expires_at_ms,

      revoked_at_ms

    )

    SELECT

      uid,

      token_digest,

      expires_at_ms,

      revoked_at_ms

    FROM jsonb_to_recordset($1::jsonb)

    AS item (

      uid TEXT,

      token_digest TEXT,

      expires_at_ms BIGINT,

      revoked_at_ms BIGINT

    )

  `, [
    JSON.stringify(rows)
  ]);

  return result.rowCount;

}


async function readDevices(client) {

  const result = await client.query(`

    SELECT

      uid,

      token_digest,

      expires_at_ms::text,

      revoked_at_ms::text

    FROM pg_temp.lsp_trusted_rehearsal

    LIMIT $1

  `, [
    MAX_TOKENS + 1
  ]);

  ensure(

    result.rows.length <= MAX_TOKENS,

    "TRUSTED_DEVICE_READ_LIMIT"

  );

  const devices = new Map();

  for (const row of result.rows) {

    const key = deviceKey(
      row.uid,
      row.token_digest
    );

    ensure(
      !devices.has(key),
      "DUPLICATE_STORED_DEVICE"
    );

    devices.set(key, row);

  }

  return devices;

}


/* ==========================================
   SYNTHETIC LOOKUP

   Not a production authentication method.
   Does not grant access or create sessions.
========================================== */

async function testLookup(
  client,
  uid,
  token,
  now
) {

  const result = await client.query(`

    SELECT EXISTS (

      SELECT 1

      FROM pg_temp.lsp_trusted_rehearsal

      WHERE uid = $1

        AND token_digest = $2

        AND expires_at_ms > $3::bigint

        AND revoked_at_ms IS NULL

    ) AS usable

  `, [

    uid,

    digestToken(token),

    String(now)

  ]);

  return result.rows[0].usable;

}


/* ==========================================
   REAL SQL CONSTRAINT AND TOKEN TESTS
========================================== */

async function testDevices(client, accounts) {

  const uid =
    "LSP_TEST_" + crypto.randomUUID();

  ensure(
    !accounts.has(uid),
    "SYNTHETIC_UID_COLLISION"
  );

  const token = crypto
    .randomBytes(24)
    .toString("hex");

  const other = crypto
    .randomBytes(24)
    .toString("hex");

  const now = Date.now();

  const fixture = {

    uid,

    token_digest: digestToken(token),

    expires_at_ms: String(now + 60000),

    revoked_at_ms: null

  };

  let tests = 0;


  function checked(name) {

    tests++;
    pass(name);

  }


  async function rejectRow(
    name,
    row,
    expectedCode
  ) {

    await client.query(
      "SAVEPOINT device_negative_test"
    );

    let code = null;

    try {

      await insertDevices(
        client,
        [row]
      );

    } catch (error) {

      code = error.code;

    } finally {

      await client.query(
        "ROLLBACK TO SAVEPOINT device_negative_test"
      );

      await client.query(
        "RELEASE SAVEPOINT device_negative_test"
      );

    }

    ensure(
      code === expectedCode,
      name + "_FAILED"
    );

    checked(name);

  }


  await client.query(
    "SAVEPOINT device_fixture"
  );

  try {

    await insertDevices(
      client,
      [fixture]
    );


    ensure(

      await testLookup(
        client,
        uid,
        token,
        now
      ),

      "VALID_TOKEN_LOOKUP_FAILED"

    );

    checked("VALID_DIGEST_LOOKUP");


    ensure(

      !(await testLookup(
        client,
        uid,
        other,
        now
      )),

      "WRONG_TOKEN_ACCEPTED"

    );

    checked("WRONG_TOKEN_REJECTED");


    ensure(

      !(await testLookup(
        client,
        uid + "_OTHER",
        token,
        now
      )),

      "CROSS_ACCOUNT_TOKEN_ACCEPTED"

    );

    checked("CROSS_ACCOUNT_TOKEN_REJECTED");


    ensure(

      !(await testLookup(
        client,
        uid,
        token,
        now + 60000
      )),

      "EXPIRED_TOKEN_ACCEPTED"

    );

    checked("EXPIRATION_BOUNDARY_REJECTED");


    await rejectRow(

      "DUPLICATE_DEVICE_REJECTED",

      fixture,

      "23505"

    );


    await rejectRow(

      "RAW_TOKEN_STORAGE_REJECTED",

      {
        ...fixture,

        token_digest: token
      },

      "23514"

    );


    await rejectRow(

      "INVALID_DIGEST_REJECTED",

      {
        ...fixture,

        token_digest: "invalid"
      },

      "23514"

    );


    await rejectRow(

      "INVALID_EXPIRATION_REJECTED",

      {
        ...fixture,

        token_digest: digestToken(other),

        expires_at_ms: "0"
      },

      "23514"

    );


    await rejectRow(

      "EXPIRATION_OVERFLOW_REJECTED",

      {
        ...fixture,

        token_digest: digestToken(other),

        expires_at_ms:
          "9007199254740992"
      },

      "23514"

    );


    await rejectRow(

      "INVALID_REVOCATION_REJECTED",

      {
        ...fixture,

        token_digest: digestToken(other),

        revoked_at_ms: "-1"
      },

      "23514"

    );


    await rejectRow(

      "EMPTY_UID_REJECTED",

      {
        ...fixture,

        uid: ""
      },

      "23514"

    );


    /* Revoke only the synthetic token */

    const revoked = await client.query(`

      UPDATE pg_temp.lsp_trusted_rehearsal

      SET revoked_at_ms = $3::bigint

      WHERE uid = $1

        AND token_digest = $2

        AND revoked_at_ms IS NULL

    `, [

      uid,

      fixture.token_digest,

      String(now)

    ]);

    ensure(
      revoked.rowCount === 1,
      "TOKEN_REVOCATION_FAILED"
    );

    ensure(

      !(await testLookup(
        client,
        uid,
        token,
        now
      )),

      "REVOKED_TOKEN_ACCEPTED"

    );

    checked("REVOKED_TOKEN_REJECTED");


  } finally {

    await client.query(
      "ROLLBACK TO SAVEPOINT device_fixture"
    );

    await client.query(
      "RELEASE SAVEPOINT device_fixture"
    );

  }

  return tests;

}


/* ==========================================
   DATABASE REHEARSAL
========================================== */

async function rehearsal() {

  const source = readSource();

  const expected = projectDevices(
    source.accounts
  );

  const now = Date.now();

  pass("LEGACY_TRUSTED_DEVICE_SOURCE");

  await db.healthCheck();

  const client = await db
    .getPool()
    .connect();

  let transaction = false;

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ WRITE"

    );

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL lock_timeout = '3s'"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );


    /* Existing 16-table baseline */

    const integrity = await backup
      .fingerprint(client, 3);

    ensure(

      integrity.tables.length === 16 &&

      integrity.databaseFingerprint ===
        BASELINE,

      "TRUSTED_REHEARSAL_BASELINE_MISMATCH"

    );

    pass("MANIFEST_V3_BASELINE");


    const staging = await readStaging(
      client
    );

    ensure(

      reconcile(
        source.accounts,
        staging
      ).matched,

      "TRUSTED_SOURCE_STAGING_MISMATCH"

    );

    pass("LEGACY_STAGING_AUTH_MATCH");


    const stagingDevices =
      projectDevices(staging);

    ensure(

      reconcile(
        expected,
        stagingDevices
      ).matched,

      "TRUSTED_DIGEST_PROJECTION_MISMATCH"

    );

    pass("EXACT_DIGEST_PROJECTION");


    await createTemporaryTable(client);


    const imported = await insertDevices(

      client,

      [...expected.values()]

    );

    ensure(

      imported === expected.size,

      "TRUSTED_IMPORT_COUNT_MISMATCH"

    );

    pass("DIGEST_ONLY_IMPORT");


    const actual = await readDevices(client);

    const comparison = reconcile(

      expected,

      actual

    );

    ensure(

      comparison.matched,

      "TRUSTED_RECONCILIATION_FAILED"

    );

    pass("EXACT_TRUSTED_DEVICE_RECONCILIATION");


    /*
       Temporary tables cannot have a foreign
       key referencing a permanent table.

       Check references explicitly here.
       Persistent FK is added in I.4C.3.
    */

    const coverage = await client.query(`

      SELECT

        (

          SELECT COUNT(*)::integer

          FROM pg_temp.lsp_trusted_rehearsal t

          LEFT JOIN lsp_accounts.credentials c

            ON c.uid = t.uid

          WHERE c.uid IS NULL

        ) AS orphan_tokens,

        (

          SELECT COUNT(*)::integer

          FROM pg_temp.lsp_trusted_rehearsal d

          JOIN lsp_deletion_stage.tombstones t

            ON t.uid_hash = encode(

              pg_catalog.sha256(
                convert_to(d.uid, 'UTF8')
              ),

              'hex'

            )

        ) AS tombstone_conflicts

    `);

    ensure(

      coverage.rows[0].orphan_tokens === 0,

      "ORPHAN_TRUSTED_DEVICE"

    );

    pass("CREDENTIAL_REFERENCE_COVERAGE");


    ensure(

      coverage.rows[0].tombstone_conflicts === 0,

      "TRUSTED_DEVICE_TOMBSTONE_CONFLICT"

    );

    pass("TRUSTED_DEVICE_TOMBSTONE_GUARD");


    const tests = await testDevices(

      client,

      source.accounts

    );


    const afterTests = await readDevices(
      client
    );

    ensure(

      reconcile(expected, afterTests).matched,

      "SYNTHETIC_DEVICE_DATA_REMAINED"

    );

    pass("SYNTHETIC_DEVICE_ROLLBACK");


    /* Independent expiration count */

    const inventory = await client.query(`

      SELECT

        COUNT(*)::integer AS total,

        COUNT(*) FILTER (

          WHERE expires_at_ms > $1::bigint

        )::integer AS unexpired,

        COUNT(*) FILTER (

          WHERE expires_at_ms <= $1::bigint

        )::integer AS expired,

        COUNT(DISTINCT uid)::integer
          AS token_owners

      FROM pg_temp.lsp_trusted_rehearsal

    `, [
      String(now)
    ]);

    const totals = inventory.rows[0];

    const expectedUnexpired =
      [...expected.values()].filter(

        row =>
          Number(row.expires_at_ms) > now

      ).length;

    ensure(

      totals.total === expected.size &&

      totals.unexpired ===
        expectedUnexpired &&

      totals.expired ===
        expected.size - expectedUnexpired,

      "TOKEN_EXPIRATION_RECONCILIATION_FAILED"

    );

    pass("TOKEN_EXPIRATION_RECONCILIATION");


    ensure(

      readSource().digest === source.digest,

      "TRUSTED_SOURCE_CHANGED"

    );

    pass("TRUSTED_SOURCE_STABILITY");


    /* Never commit rehearsal data */

    await client.query("ROLLBACK");

    transaction = false;

    pass("TRUSTED_REHEARSAL_ROLLED_BACK");


    const cleanup = await client.query(`

      SELECT

        to_regclass(

          'pg_temp.lsp_trusted_rehearsal'

        ) IS NULL AS temp_removed,

        to_regclass(

          'lsp_accounts.trusted_devices'

        ) IS NULL AS persistent_absent

    `);

    ensure(

      cleanup.rows[0].temp_removed &&

      cleanup.rows[0].persistent_absent,

      "TRUSTED_REHEARSAL_CLEANUP_FAILED"

    );

    pass("TRUSTED_REHEARSAL_CLEANUP");


    ensure(

      readSource().digest === source.digest,

      "TRUSTED_SOURCE_CHANGED_AFTER_ROLLBACK"

    );


    console.log(
      "\n[TRUSTED DEVICE REHEARSAL REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      mode: "TEMPORARY_REHEARSAL",

      sourceAccounts: source.accounts.size,

      tokenOwners: totals.token_owners,

      legacyTokens: expected.size,

      temporaryDigestRecords: imported,

      unexpiredTokens: totals.unexpired,

      expiredTokens: totals.expired,

      comparison,

      sqlTestsPassed: tests,

      orphanTokens: 0,

      tombstoneConflicts: 0,

      rawTokensCopiedToTemporaryTable: false,

      existingTokensRevoked: 0,

      legacyExpirationPreserved: true,

      sourceStable: true,

      rehearsalRolledBack: true,

      temporaryTableRemoved: true,

      persistentTableCreated: false,

      databaseFingerprint:
        integrity.databaseFingerprint,

      protectedTables: 16,

      backupManifestVersion: 3,

      sessionMigrationPerformed: false,

      runtimeAuthenticationChanged: false,

      jsonFilesModified: false,

      productionCutover: false,

      status:
        "PASS_TRUSTED_DEVICE_REHEARSAL"

    }, null, 2));


  } catch (error) {

    if (transaction) {

      try {
        await client.query("ROLLBACK");
      } catch {
        // Discard connection below.
      }

    }

    throw error;

  } finally {

    client.release(true);

  }

}


"use strict";

/* ==========================================
   PERSISTENT TRUSTED DEVICE REPOSITORY
   V3.0I.4C.3

   ATOMIC IMPORT
   DIGEST ONLY
   NO OVERWRITE
   NO RUNTIME CUTOVER
========================================== */


/* ==========================================
   MIGRATION LOCKS
========================================== */

async function acquireDeviceLocks(client) {
  for (const lockId of [
    MIGRATION_LOCK_ID,
    BACKUP_LOCK_ID
  ]) {
    const result = await client.query(`
      SELECT pg_try_advisory_xact_lock(
        $1::bigint
      ) AS locked
    `, [lockId]);

    ensure(
      result.rows[0].locked === true,
      "TRUSTED_MIGRATION_LOCK_BUSY"
    );
  }

  pass("TRUSTED_MIGRATION_LOCK");
  pass("BACKUP_SCHEDULER_COORDINATION");
}


/* ==========================================
   MANIFEST V4 SUPPORT
========================================== */

function verifyManifestV4Support() {
  ensure(
    typeof backup.manifestTables === "function" &&
    typeof backup.fingerprintPrefix === "function" &&
    backup.validManifestPair(4, 17) &&
    backup.manifestTables(4).length === 17 &&
    backup.manifestTables(4)[16][0] ===
      "lsp_accounts.trusted_devices",

    "BACKUP_MANIFEST_V4_REQUIRED"
  );

  pass("BACKUP_MANIFEST_V4_SUPPORT");
}


/* ==========================================
   CREATE PERSISTENT TABLE
========================================== */

async function createPersistentTable(client) {
  await client.query(`

    CREATE TABLE lsp_accounts.trusted_devices (

      LIKE pg_temp.lsp_trusted_rehearsal
      INCLUDING ALL

    );

    ALTER TABLE lsp_accounts.trusted_devices

      ADD CONSTRAINT trusted_credentials_fk

      FOREIGN KEY (uid)

      REFERENCES lsp_accounts.credentials(uid)

      ON DELETE RESTRICT;

    REVOKE ALL

      ON TABLE lsp_accounts.trusted_devices

      FROM PUBLIC;

  `);

  pass("PERSISTENT_TRUSTED_SCHEMA_CREATED");
}


/* ==========================================
   DIGEST-ONLY PERSISTENT IMPORT
========================================== */

async function importPersistentDevices(client) {
  const result = await client.query(`

    INSERT INTO lsp_accounts.trusted_devices (

      uid,
      token_digest,
      expires_at_ms,
      revoked_at_ms

    )

    SELECT

      uid,
      token_digest,
      expires_at_ms,
      revoked_at_ms

    FROM pg_temp.lsp_trusted_rehearsal

  `);

  pass("PERSISTENT_DIGEST_IMPORT");

  return result.rowCount;
}


/* ==========================================
   PERSISTENT DEVICE READER
========================================== */

async function readPersistentDevices(client) {
  const result = await client.query(`

    SELECT

      uid,

      token_digest,

      expires_at_ms::text,

      revoked_at_ms::text

    FROM lsp_accounts.trusted_devices

    ORDER BY

      uid COLLATE "C",

      token_digest COLLATE "C"

    LIMIT $1

  `, [MAX_TOKENS + 1]);

  ensure(
    result.rows.length <= MAX_TOKENS,
    "PERSISTENT_DEVICE_LIMIT"
  );

  const devices = new Map();

  for (const row of result.rows) {
    ensure(
      typeof row.uid === "string" &&
      row.uid.length > 0 &&
      /^[a-f0-9]{64}$/.test(row.token_digest),

      "INVALID_PERSISTENT_DEVICE_RECORD"
    );

    const key = deviceKey(
      row.uid,
      row.token_digest
    );

    ensure(
      !devices.has(key),
      "DUPLICATE_PERSISTENT_DEVICE"
    );

    devices.set(key, row);
  }

  return devices;
}


/* ==========================================
   VERIFY COLUMN STRUCTURE
========================================== */

async function verifyDeviceStructure(
  client,
  compareTemporary = false
) {
  const columns = await client.query(`

    SELECT

      a.attname AS name,

      pg_catalog.format_type(
        a.atttypid,
        a.atttypmod
      ) AS type,

      a.attnotnull AS required,

      col.collname AS collation

    FROM pg_catalog.pg_attribute a

    LEFT JOIN pg_catalog.pg_collation col
      ON col.oid = a.attcollation

    WHERE a.attrelid =
      'lsp_accounts.trusted_devices'::regclass

      AND a.attnum > 0
      AND NOT a.attisdropped

    ORDER BY a.attnum

  `);

  const expected = [
    {
      name: "uid",
      type: "text",
      required: true,
      collation: "C"
    },
    {
      name: "token_digest",
      type: "text",
      required: true,
      collation: "C"
    },
    {
      name: "expires_at_ms",
      type: "bigint",
      required: true,
      collation: null
    },
    {
      name: "revoked_at_ms",
      type: "bigint",
      required: false,
      collation: null
    }
  ];

  ensure(
    JSON.stringify(columns.rows) ===
      JSON.stringify(expected),

    "TRUSTED_COLUMN_STRUCTURE_MISMATCH"
  );

  pass("PERSISTENT_TRUSTED_COLUMNS");


  /* ======================================
     VERIFY CONSTRAINTS
  ====================================== */

  const constraints = await client.query(`

    SELECT

      conname AS name,

      contype AS type,

      convalidated AS validated,

      pg_get_constraintdef(oid)
        AS definition

    FROM pg_catalog.pg_constraint

    WHERE conrelid =
      'lsp_accounts.trusted_devices'::regclass

      AND contype IN ('c', 'p', 'f')

    ORDER BY conname COLLATE "C"

  `);

  const expectedChecks = [
    "trusted_uid_valid",
    "trusted_digest_valid",
    "trusted_expiration_valid",
    "trusted_revocation_valid"
  ].sort();

  const actualChecks = constraints.rows
    .filter(row => row.type === "c")
    .map(row => row.name)
    .sort();

  ensure(
    JSON.stringify(actualChecks) ===
      JSON.stringify(expectedChecks) &&

    constraints.rows.length === 6 &&

    constraints.rows.every(
      row => row.validated === true
    ),

    "TRUSTED_CONSTRAINT_INVENTORY_MISMATCH"
  );

  pass("PERSISTENT_TRUSTED_CONSTRAINTS");


  /* Compare exact copied CHECK definitions */

  if (compareTemporary) {
    const temporary = await client.query(`

      SELECT

        conname AS name,

        pg_get_constraintdef(oid)
          AS definition

      FROM pg_catalog.pg_constraint

      WHERE conrelid =
        'pg_temp.lsp_trusted_rehearsal'::regclass

        AND contype = 'c'

      ORDER BY conname COLLATE "C"

    `);

    const copied = constraints.rows
      .filter(row => row.type === "c")
      .map(row => ({
        name: row.name,
        definition: row.definition
      }));

    ensure(
      JSON.stringify(copied) ===
        JSON.stringify(temporary.rows),

      "TRUSTED_CONSTRAINT_COPY_MISMATCH"
    );

    pass("EXACT_TRUSTED_CONSTRAINT_COPY");
  }


  /* ======================================
     PRIMARY KEY
  ====================================== */

  const primary = constraints.rows.filter(
    row => row.type === "p"
  );

  ensure(
    primary.length === 1 &&
    primary[0].definition ===
      "PRIMARY KEY (uid, token_digest)",

    "TRUSTED_PRIMARY_KEY_MISMATCH"
  );

  pass("TRUSTED_COMPOSITE_PRIMARY_KEY");


  /* ======================================
     FOREIGN KEY
  ====================================== */

  const foreign = await client.query(`

    SELECT COUNT(*)::integer AS valid_keys

    FROM pg_catalog.pg_constraint

    WHERE conrelid =
      'lsp_accounts.trusted_devices'::regclass

      AND confrelid =
        'lsp_accounts.credentials'::regclass

      AND conname = 'trusted_credentials_fk'

      AND contype = 'f'

      AND convalidated

      AND NOT condeferrable

      AND confdeltype = 'r'

      AND conkey = ARRAY[1]::smallint[]

      AND confkey = ARRAY[1]::smallint[]

  `);

  ensure(
    foreign.rows[0].valid_keys === 1,
    "TRUSTED_FOREIGN_KEY_INVALID"
  );

  pass("TRUSTED_CREDENTIAL_FOREIGN_KEY");


  /* ======================================
     PUBLIC ACCESS RESTRICTION
  ====================================== */

  const privileges = await client.query(`

    SELECT

      EXISTS (

        SELECT 1

        FROM pg_catalog.pg_class c

        CROSS JOIN LATERAL aclexplode(
          COALESCE(
            c.relacl,
            acldefault('r', c.relowner)
          )
        ) acl

        WHERE c.oid =
          'lsp_accounts.trusted_devices'::regclass

          AND acl.grantee = 0

      ) AS public_table_access,

      EXISTS (

        SELECT 1

        FROM pg_catalog.pg_attribute a

        CROSS JOIN LATERAL
          aclexplode(a.attacl) acl

        WHERE a.attrelid =
          'lsp_accounts.trusted_devices'::regclass

          AND a.attnum > 0

          AND NOT a.attisdropped

          AND acl.grantee = 0

      ) AS public_column_access

  `);

  ensure(
    privileges.rows[0].public_table_access === false &&
    privileges.rows[0].public_column_access === false,

    "TRUSTED_PUBLIC_ACCESS_DETECTED"
  );

  pass("TRUSTED_PUBLIC_ACCESS_RESTRICTED");
}


/* ==========================================
   VERIFY REFERENTIAL INTEGRITY
========================================== */

async function verifyDeviceCoverage(client) {
  const result = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::integer

        FROM lsp_accounts.trusted_devices d

        LEFT JOIN lsp_accounts.credentials c
          ON c.uid = d.uid

        WHERE c.uid IS NULL

      ) AS orphan_tokens,

      (

        SELECT COUNT(*)::integer

        FROM lsp_accounts.trusted_devices d

        JOIN lsp_deletion_stage.tombstones t

          ON t.uid_hash = encode(

            pg_catalog.sha256(
              convert_to(d.uid, 'UTF8')
            ),

            'hex'

          )

      ) AS tombstone_conflicts,

      (

        SELECT COUNT(*)::integer

        FROM lsp_accounts.trusted_devices

        WHERE token_digest !~ '^[a-f0-9]{64}$'

      ) AS invalid_digests

  `);

  const row = result.rows[0];

  ensure(
    row.orphan_tokens === 0,
    "PERSISTENT_ORPHAN_TRUSTED_DEVICE"
  );

  pass("PERSISTENT_CREDENTIAL_REFERENCE");

  ensure(
    row.tombstone_conflicts === 0,
    "PERSISTENT_TRUSTED_TOMBSTONE_CONFLICT"
  );

  pass("PERSISTENT_TRUSTED_TOMBSTONE_GUARD");

  ensure(
    row.invalid_digests === 0,
    "PERSISTENT_INVALID_TOKEN_DIGEST"
  );

  pass("PERSISTENT_DIGEST_FORMAT");
}


/* ==========================================
   FOREIGN KEY NEGATIVE TEST
========================================== */

async function testDeviceForeignKey(client) {
  const uid =
    "LSP_DEVICE_FK_" + crypto.randomUUID();

  const digest = crypto
    .randomBytes(32)
    .toString("hex");

  let errorCode = null;
  let constraintName = null;

  await client.query(
    "SAVEPOINT trusted_fk_test"
  );

  try {
    await client.query(`

      INSERT INTO lsp_accounts.trusted_devices (

        uid,
        token_digest,
        expires_at_ms,
        revoked_at_ms

      )

      VALUES (
        $1,
        $2,
        $3::bigint,
        NULL
      )

    `, [
      uid,
      digest,
      String(Date.now() + 60000)
    ]);

  } catch (error) {
    errorCode = error.code;
    constraintName = error.constraint;

  } finally {
    await client.query(
      "ROLLBACK TO SAVEPOINT trusted_fk_test"
    );

    await client.query(
      "RELEASE SAVEPOINT trusted_fk_test"
    );
  }

  ensure(
    errorCode === "23503" &&
    constraintName === "trusted_credentials_fk",

    "TRUSTED_FOREIGN_KEY_TEST_FAILED"
  );

  pass("ORPHAN_TRUSTED_DEVICE_REJECTED");
}


/* ==========================================
   PERSISTENT TRUSTED DEVICE MIGRATION
========================================== */

async function runPersistent(mode) {
  const initialize = mode === "--init";

  verifyManifestV4Support();

  const source = readSource();

  const expected = projectDevices(
    source.accounts
  );

  pass("LEGACY_TRUSTED_DEVICE_SOURCE");

  await db.healthCheck();

  const client = await db
    .getPool()
    .connect();

  let transaction = false;
  let commitAttempted = false;

  let imported = 0;
  let created = false;
  let sqlTestsPassed = 0;

  try {
    await client.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ " +

      (initialize
        ? "READ WRITE"
        : "READ ONLY")

    );

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL lock_timeout = '3s'"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    if (initialize) {
      await acquireDeviceLocks(client);
    }


    /* ======================================
       RECONCILE LEGACY AND STAGING
    ====================================== */

    const staging = await readStaging(client);

    ensure(
      reconcile(
        source.accounts,
        staging
      ).matched,

      "TRUSTED_SOURCE_STAGING_MISMATCH"
    );

    pass("LEGACY_STAGING_AUTH_MATCH");

    ensure(
      reconcile(
        expected,
        projectDevices(staging)
      ).matched,

      "TRUSTED_DIGEST_PROJECTION_MISMATCH"
    );

    pass("EXACT_DIGEST_PROJECTION");


    /* ======================================
       CHECK EXISTING PERSISTENT TABLE
    ====================================== */

    const inventory = await client.query(`

      SELECT to_regclass(
        'lsp_accounts.trusted_devices'
      ) IS NOT NULL AS exists

    `);

    const exists = inventory.rows[0].exists;

    if (!exists) {
      ensure(
        initialize,
        "PERSISTENT_TRUSTED_TABLE_MISSING"
      );

      const before = await backup.fingerprint(
        client,
        3
      );

      ensure(
        before.databaseFingerprint === BASELINE,
        "PRE_MIGRATION_16_TABLE_BASELINE_MISMATCH"
      );

      pass("PRE_MIGRATION_16_TABLE_BASELINE");


      /* Reuse previously tested temporary table */

      await createTemporaryTable(client);

      const temporaryCount = await insertDevices(
        client,
        [...expected.values()]
      );

      ensure(
        temporaryCount === expected.size,
        "TEMP_TRUSTED_IMPORT_COUNT_MISMATCH"
      );

      const temporary = await readDevices(client);

      ensure(
        reconcile(
          expected,
          temporary
        ).matched,

        "TEMP_TRUSTED_DATA_MISMATCH"
      );

      pass("TEMP_TRUSTED_RECONCILIATION");


      /* Repeat SQL tests */

      sqlTestsPassed = await testDevices(
        client,
        source.accounts
      );

      ensure(
        sqlTestsPassed === 12,
        "TRUSTED_SQL_TEST_COUNT_MISMATCH"
      );


      /* Create persistent table */

      await createPersistentTable(client);

      created = true;

      imported = await importPersistentDevices(
        client
      );

      ensure(
        imported === expected.size,
        "PERSISTENT_TRUSTED_IMPORT_COUNT_MISMATCH"
      );

      await verifyDeviceStructure(client, true);

      await testDeviceForeignKey(client);

    } else {
      pass("EXISTING_PERSISTENT_TRUSTED_TABLE");

      await verifyDeviceStructure(client);
    }


    /* ======================================
       EXACT PERSISTENT RECONCILIATION
    ====================================== */

    const actual = await readPersistentDevices(
      client
    );

    const comparison = reconcile(
      expected,
      actual
    );

    ensure(
      comparison.matched,
      "PERSISTENT_TRUSTED_DATA_MISMATCH"
    );

    pass("EXACT_PERSISTENT_TRUSTED_MATCH");

    await verifyDeviceCoverage(client);


    /* ======================================
       MANIFEST V4 FINGERPRINT
    ====================================== */

 const integrity =
  await backup.fingerprintPrefix(client, 4);


  ensure(

  integrity.tables.length === 17 &&

  backup.validManifestPair(

    integrity.inventoryManifestVersion,

    integrity.inventoryTablesVerified

  ) &&

  integrity.inventoryManifestVersion >= 4,

  "TRUSTED_SCOPED_MANIFEST_INVALID"

);

pass("TRUSTED_SCOPED_FINGERPRINT_17_TABLES");


    ensure(
      integrity.tables.length === 17,
      "MANIFEST_V4_TABLE_COUNT_MISMATCH"
    );

    const previousFingerprint = crypto
      .createHash("sha256")
      .update(
        JSON.stringify(
          integrity.tables.slice(0, 16)
        )
      )
      .digest("hex");

    ensure(
      previousFingerprint === BASELINE,
      "LEGACY_16_TABLE_FINGERPRINT_CHANGED"
    );

    pass("LEGACY_16_TABLES_PRESERVED");

    const deviceDigest = integrity.tables.find(
      item => item.name ===
        "lsp_accounts.trusted_devices"
    );

    ensure(
      deviceDigest &&
      deviceDigest.records === expected.size &&
      /^[a-f0-9]{64}$/.test(deviceDigest.digest),

      "TRUSTED_DEVICE_DIGEST_INVALID"
    );

    pass("TRUSTED_DEVICE_TABLE_FINGERPRINT");

    pass("MANIFEST_V4_DATABASE_FINGERPRINT");


    /* ======================================
       EXPIRATION INVENTORY
    ====================================== */

    const now = Date.now();

    const totals = await client.query(`

      SELECT

        COUNT(*)::integer AS total,

        COUNT(DISTINCT uid)::integer
          AS token_owners,

        COUNT(*) FILTER (

          WHERE expires_at_ms > $1::bigint

        )::integer AS unexpired,

        COUNT(*) FILTER (

          WHERE expires_at_ms <= $1::bigint

        )::integer AS expired,

        COUNT(*) FILTER (

          WHERE revoked_at_ms IS NOT NULL

        )::integer AS revoked

      FROM lsp_accounts.trusted_devices

    `, [String(now)]);

    const tokenStats = totals.rows[0];

    const expectedUnexpired = [
      ...expected.values()
    ].filter(row =>
      Number(row.expires_at_ms) > now
    ).length;

    ensure(
      tokenStats.total === expected.size &&
      tokenStats.unexpired === expectedUnexpired &&
      tokenStats.expired ===
        expected.size - expectedUnexpired &&
      tokenStats.revoked === 0,

      "PERSISTENT_EXPIRATION_MISMATCH"
    );

    pass("PERSISTENT_EXPIRATION_RECONCILIATION");


    /* ======================================
       SOURCE STABILITY
    ====================================== */

    ensure(
      readSource().digest === source.digest,
      "TRUSTED_SOURCE_CHANGED_BEFORE_COMMIT"
    );

    pass("TRUSTED_SOURCE_STABILITY");


    /* ======================================
       COMMIT
    ====================================== */

    commitAttempted = true;

    await client.query("COMMIT");

    transaction = false;

    pass("TRUSTED_TRANSACTION_COMMITTED");

    const sourceStable =
      readSource().digest === source.digest;

    const status = sourceStable

      ? "PASS_PERSISTENT_TRUSTED_DEVICES"

      : "SOURCE_CHANGED_REAUDIT_REQUIRED";

    if (!sourceStable) {
      process.exitCode = 2;
    }

    console.log(
      "\n[PERSISTENT TRUSTED DEVICE REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      repositoryMode: "CANDIDATE_ONLY",

      authoritativeSource: "users.json",

      schema: "lsp_accounts",

      table: "trusted_devices",

      sourceAccounts: source.accounts.size,

      tokenOwners: tokenStats.token_owners,

      legacyTokens: expected.size,

      persistentDigestRecords: actual.size,

      imported,

      persistentTableCreated: created,

      unexpiredTokens: tokenStats.unexpired,

      expiredTokens: tokenStats.expired,

      revokedTokens: tokenStats.revoked,

      comparison,

      sqlTestsPassed,

      exactConstraintCopyVerified: created,

      foreignKeyNegativeTestPassed: created,

      publicAccessRestricted: true,

      orphanTokens: 0,

      tombstoneConflicts: 0,

      trustedDeviceFingerprint:
        deviceDigest.digest,

      legacy16Fingerprint:
        previousFingerprint,

      databaseFingerprint:
        integrity.databaseFingerprint,

      manifestVersion: 4,

      inventoryManifestVersion:
  integrity.inventoryManifestVersion,

inventoryTablesVerified:
  integrity.inventoryTablesVerified,

fullDatabaseFingerprint:
  integrity.fullDatabaseFingerprint,
  
      tablesVerified: 17,

      rawTokensCopiedToPersistentTable: false,

      existingTokensOverwritten: false,

      legacyExpirationPreserved: true,

      sourceStable,

      stagingDataModified: false,

      jsonFilesModified: false,

      sessionMigrationPerformed: false,

      runtimeAuthenticationChanged: false,

      offsiteBackupVerified: false,

      restoreVerified: false,

      productionCutoverReady: false,

      productionCutover: false,

      status

    }, null, 2));

  } catch (error) {
    if (transaction) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // Connection discarded below.
      }
    }

    if (commitAttempted) {
      console.error(
        "[TRUSTED DEVICE] COMMIT_ATTEMPTED_REVERIFY_REQUIRED"
      );
    }

    throw error;

  } finally {
    client.release(true);
  }
}


/* ==========================================
   JAVASCRIPT SELF TEST
========================================== */

function selfTest() {

  const token = "a".repeat(48);

  const digest = digestToken(token);

  assert.match(
    digest,
    /^[a-f0-9]{64}$/
  );

  assert.equal(
    digest,
    digestToken(token)
  );

  pass("DETERMINISTIC_SHA256_DIGEST");


  assert.notEqual(

    digest,

    digestToken("b".repeat(48))

  );

  pass("DISTINCT_TOKEN_DIGEST");


  assert.throws(

    () => digestToken("invalid"),

    /INVALID_LEGACY_TOKEN_FORMAT/

  );

  pass("TOKEN_FORMAT_VALIDATION");


  assert.equal(
    parseExpiration("1000"),
    1000
  );

  assert.throws(
    () => parseExpiration(true)
  );

  assert.throws(
    () => parseExpiration(MAX_SAFE + 1)
  );

  pass("EXPIRATION_VALIDATION");


  const accounts = new Map([

    ["TEST_USER", {

      auth: {

        trusted: {

          [token]: 999999999999

        }

      }

    }]

  ]);

  const records = projectDevices(accounts);

  assert.equal(records.size, 1);

  const row = records.values().next().value;

  assert.equal(row.token_digest, digest);

  assert.equal(
    row.expires_at_ms,
    "999999999999"
  );

  assert.equal(row.revoked_at_ms, null);

  assert.ok(
    !JSON.stringify(row).includes(token)
  );

  pass("RAW_TOKEN_EXCLUSION");


  console.log(
    "[TRUSTED DEVICE TEST] ALL 5 TESTS PASS"
  );

}


/* ==========================================
   SAFE CLI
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

} else if (

  mode === "--init" ||

  mode === "--verify"

) {

  await runPersistent(mode);

} else {

  throw new Error(
    "INVALID_TRUSTED_DEVICE_COMMAND"
  );

}

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error?.code ||
      error?.message ||
      "TRUSTED_DEVICE_FAILED"

    );

    console.error(

      "[TRUSTED DEVICE] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)

        ? code

        : "TRUSTED_DEVICE_FAILED"

    );

  } finally {

    await db.close();

    console.log(
      "[LSP DATABASE] POOL CLOSED"
    );

  }

}


if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(
      "[TRUSTED DEVICE] FATAL_ERROR"
    );

  });

}