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

const VERSION = "V3.0I.4C.1";

const MAX_TOKENS = 10000;

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

const BASELINE =
  "0646c39662049b9b18c464a8f04939f07d0b6dcdd77cc9edb17fe73d2e34a9b1";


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