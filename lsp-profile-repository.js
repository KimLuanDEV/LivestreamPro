/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.3A

   PRODUCTION PROFILE REPOSITORY
   ISOLATED CANDIDATE SCHEMA
   EXACT SOURCE RECONCILIATION

   NO AUTHENTICATION MIGRATION
   NO WALLET MIGRATION
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");

const {
  TextDecoder,
  isDeepStrictEqual
} = require("node:util");

const db = require("./lsp-database");

const VERSION = "V3.0I.3A";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MAX_SOURCE_BYTES = 16 * 1024 * 1024;
const MAX_ACCOUNTS = 5000;

const MIGRATION_LOCK_ID = 303001;

const PROFILE_FIELDS = Object.freeze([
  "uid",
  "name",
  "avatar",
  "cover",
  "bio",
  "level",
  "exp",
  "verified",
  "showTopName"
]);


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

function sha256(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function validateUid(uid) {
  ensure(
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 256 &&
    !uid.includes("\0"),
    "INVALID_PROFILE_UID"
  );
}


/* ==========================================
   PROFILE FIELD ALLOWLIST
========================================== */

function projectProfile(uid, profile) {
  validateUid(uid);

  ensure(
    isObject(profile) &&
    profile.uid === uid,
    "INVALID_PROFILE_SOURCE"
  );

  return Object.fromEntries(
    PROFILE_FIELDS
      .filter(field =>
        Object.hasOwn(profile, field)
      )
      .map(field => [
        field,
        structuredClone(profile[field])
      ])
  );
}


/* ==========================================
   DETERMINISTIC PROFILE FINGERPRINT
========================================== */

function canonical(value) {
  if (Array.isArray(value)) {
    return value.map(canonical);
  }

  if (isObject(value)) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [
          key,
          canonical(value[key])
        ])
    );
  }

  return value;
}

function fingerprint(profiles) {
  const rows = [...profiles.entries()]
    .sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0
    )
    .map(([uid, profile]) => ({
      uid,
      profile: canonical(profile)
    }));

  return sha256(
    JSON.stringify(rows)
  );
}


/* ==========================================
   STABLE LEGACY JSON SNAPSHOT
========================================== */

function sameStat(a, b) {
  return (
    a.dev === b.dev &&
    a.ino === b.ino &&
    a.size === b.size &&
    a.mtimeNs === b.mtimeNs &&
    a.ctimeNs === b.ctimeNs
  );
}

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
      before.size <=
        BigInt(MAX_SOURCE_BYTES),
      "INVALID_PROFILE_SOURCE_FILE"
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
        "PROFILE_SOURCE_READ_INCOMPLETE"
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
      "PROFILE_SOURCE_CHANGED"
    );

  } finally {
    fs.closeSync(fd);
  }

  try {
    const sourceHash = sha256(raw);

    const users = JSON.parse(
      new TextDecoder(
        "utf-8",
        { fatal: true }
      ).decode(raw)
    );

    ensure(
      isObject(users),
      "INVALID_USERS_DATABASE"
    );

    const entries = Object.entries(users);

    ensure(
      entries.length > 0 &&
      entries.length <= MAX_ACCOUNTS,
      "PROFILE_ACCOUNT_LIMIT_EXCEEDED"
    );

    const profiles = new Map();

    for (const [uid, account] of entries) {
      profiles.set(
        uid,
        projectProfile(
          uid,
          account?.profile
        )
      );
    }

    return {
      profiles,
      sourceHash
    };

  } finally {
    raw.fill(0);
  }
}


/* ==========================================
   EXACT PROFILE COMPARISON
========================================== */

function compareProfiles(source, target) {
  let missing = 0;
  let extra = 0;
  let mismatched = 0;

  for (const [uid, profile] of source) {
    if (!target.has(uid)) {
      missing++;
      continue;
    }

    if (
      !isDeepStrictEqual(
        profile,
        target.get(uid)
      )
    ) {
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
   READ EXISTING STAGING SNAPSHOT
========================================== */

async function readStaging(client) {
  const result = await client.query(`

    SELECT
      a.uid,

      COALESCE(

        (
          SELECT jsonb_object_agg(
            j.key,
            j.value
          )
          FROM jsonb_each(
            a.profile_data
          ) j

          WHERE j.key = ANY($1::text[])
        ),

        '{}'::jsonb

      ) AS profile

    FROM lsp_migration.accounts a

    ORDER BY a.uid COLLATE "C"

    LIMIT $2

  `, [
    PROFILE_FIELDS,
    MAX_ACCOUNTS + 1
  ]);

  ensure(
    result.rows.length <= MAX_ACCOUNTS,
    "STAGING_PROFILE_LIMIT_EXCEEDED"
  );

  return new Map(
    result.rows.map(row => [
      row.uid,
      projectProfile(
        row.uid,
        row.profile
      )
    ])
  );
}


/* ==========================================
   TOMBSTONE PROTECTION
========================================== */

async function verifyTombstones(
  client,
  profiles
) {
  const hashes = [...profiles.keys()]
    .map(uid => sha256(uid));

  const result = await client.query(`

    SELECT COUNT(*)::integer AS conflicts

    FROM lsp_deletion_stage.tombstones

    WHERE uid_hash = ANY($1::text[])

  `, [hashes]);

  ensure(
    result.rows[0].conflicts === 0,
    "PROFILE_TOMBSTONE_CONFLICT"
  );

  pass("PROFILE_TOMBSTONE_GUARD");
}


/* ==========================================
   CREATE ISOLATED CANDIDATE SCHEMA

   Only called on initial migration.
========================================== */

async function createSchema(client) {
  await client.query(`

    CREATE SCHEMA lsp_accounts;

    REVOKE ALL
    ON SCHEMA lsp_accounts
    FROM PUBLIC;

    CREATE TABLE lsp_accounts.profiles (

      uid TEXT COLLATE "C"
        PRIMARY KEY,

      profile_data JSONB
        NOT NULL,

      CONSTRAINT valid_profile_uid
        CHECK (
          char_length(uid)
            BETWEEN 1 AND 256
        ),

      CONSTRAINT valid_profile_object
        CHECK (
          jsonb_typeof(profile_data)
            = 'object'
        ),

      CONSTRAINT matching_profile_uid
        CHECK (
          profile_data ? 'uid'
          AND
          profile_data->'uid'
            = to_jsonb(uid)
        ),

      CONSTRAINT allowed_profile_fields
        CHECK (

          (

            profile_data -

            ARRAY[
              'uid',
              'name',
              'avatar',
              'cover',
              'bio',
              'level',
              'exp',
              'verified',
              'showTopName'
            ]::text[]

          ) = '{}'::jsonb

        )

    );

    REVOKE ALL
    ON TABLE lsp_accounts.profiles
    FROM PUBLIC;

  `);

  pass("ISOLATED_PROFILE_SCHEMA_CREATED");
}


/* ==========================================
   INITIAL PROFILE IMPORT

   No UPSERT.
   No overwrite of existing records.
========================================== */

async function importProfiles(
  client,
  profiles
) {
  const rows = [...profiles.entries()]
    .map(([uid, profile]) => ({
      uid,
      profile
    }));

  const result = await client.query(`

    INSERT INTO lsp_accounts.profiles (
      uid,
      profile_data
    )

    SELECT
      x.uid,
      x.profile

    FROM jsonb_to_recordset(
      $1::jsonb
    ) AS x (
      uid text,
      profile jsonb
    )

  `, [
    JSON.stringify(rows)
  ]);

  ensure(
    result.rowCount === profiles.size,
    "PROFILE_IMPORT_COUNT_MISMATCH"
  );

  pass("INITIAL_PROFILE_IMPORT");

  return result.rowCount;
}


/* ==========================================
   READ CANDIDATE PROFILES
========================================== */

async function readCandidate(client) {
  const result = await client.query(`

    SELECT
      uid,
      profile_data AS profile

    FROM lsp_accounts.profiles

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [
    MAX_ACCOUNTS + 1
  ]);

  ensure(
    result.rows.length <= MAX_ACCOUNTS,
    "CANDIDATE_PROFILE_LIMIT_EXCEEDED"
  );

  const profiles = new Map();

  for (const row of result.rows) {
    const projected = projectProfile(
      row.uid,
      row.profile
    );

    ensure(
      isDeepStrictEqual(
        projected,
        row.profile
      ),
      "UNEXPECTED_CANDIDATE_FIELDS"
    );

    profiles.set(
      row.uid,
      projected
    );
  }

  return profiles;
}


/* ==========================================
   PROFILE REPOSITORY API

   Internal candidate read only.
   Never use directly for authorization.
========================================== */

function createProfileRepository(
  database = db
) {
  async function getProfile(uid) {
    validateUid(uid);

    const result = await database.query(`

      SELECT
        uid,
        profile_data AS profile

      FROM lsp_accounts.profiles

      WHERE uid = $1

    `, [uid]);

    if (result.rows.length === 0) {
      return null;
    }

    return projectProfile(
      uid,
      result.rows[0].profile
    );
  }


  /*
     Match the legacy public profile contract.

     normalizeCover must be supplied
     by the application during integration.
  */

  async function getPublicProfile(
    uid,
    normalizeCover
  ) {
    ensure(
      typeof normalizeCover === "function",
      "PROFILE_NORMALIZER_REQUIRED"
    );

    const profile = await getProfile(uid);

    if (!profile) return null;

    let avatar = profile.avatar;

    if (
      !avatar ||
      (
        typeof avatar === "string" &&
        avatar.startsWith(
          "/assets/default-cover.png"
        )
      )
    ) {
      avatar = "/icons/icon-192.png";
    }

    return {
      uid,
      name: profile.name || "User",
      avatar: avatar || "",
      cover: normalizeCover(profile.cover),
      bio: profile.bio || "",
      level: profile.level || 1,
      verified: Boolean(profile.verified)
    };
  }

  return Object.freeze({
    getProfile,
    getPublicProfile
  });
}


/* ==========================================
   SAFE MIGRATION AND VERIFICATION
========================================== */

async function run(mode) {
  const source = readSource();

  pass("LEGACY_PROFILE_SOURCE");

  await db.healthCheck();

  const client = await db
    .getPool()
    .connect();

  let transaction = false;
  let broken = false;
  let commitAttempted = false;
  let imported = 0;

  function onError() {
    broken = true;
  }

  client.on("error", onError);

  try {
    await client.query(
      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ " +
      (
        mode === "--init"
          ? "READ WRITE"
          : "READ ONLY"
      )
    );

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '15s'"
    );


    if (mode === "--init") {
      const lock = await client.query(`

        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked

      `, [MIGRATION_LOCK_ID]);

      ensure(
        lock.rows[0].locked === true,
        "PROFILE_MIGRATION_LOCK_BUSY"
      );

      pass("PROFILE_MIGRATION_LOCK");
    }


    /* Check legacy against staging first */

    const staging = await readStaging(
      client
    );

    const stagingComparison =
      compareProfiles(
        source.profiles,
        staging
      );

    ensure(
      stagingComparison.matched,
      "LEGACY_STAGING_PROFILE_DRIFT"
    );

    pass("LEGACY_STAGING_PROFILE_MATCH");

    await verifyTombstones(
      client,
      source.profiles
    );


    /* Detect existing schema and table */

    const inventory = await client.query(`

      SELECT

        to_regnamespace(
          'lsp_accounts'
        ) IS NOT NULL AS schema_exists,

        to_regclass(
          'lsp_accounts.profiles'
        ) IS NOT NULL AS table_exists

    `);

    const exists = inventory.rows[0];

    if (!exists.table_exists) {
      ensure(
        mode === "--init",
        "PROFILE_SCHEMA_NOT_INITIALIZED"
      );

      ensure(
        !exists.schema_exists,
        "UNEXPECTED_EXISTING_ACCOUNT_SCHEMA"
      );

      await createSchema(client);

      imported = await importProfiles(
        client,
        source.profiles
      );

    } else {
      pass("EXISTING_PROFILE_TABLE");
    }


    /* Verify candidate against both sources */

    const candidate = await readCandidate(
      client
    );

    const legacyComparison =
      compareProfiles(
        source.profiles,
        candidate
      );

    const candidateComparison =
      compareProfiles(
        staging,
        candidate
      );

    ensure(
      legacyComparison.matched &&
      candidateComparison.matched,
      "CANDIDATE_PROFILE_DRIFT"
    );

    pass("CANDIDATE_LEGACY_MATCH");
    pass("CANDIDATE_STAGING_MATCH");


    const sourceFingerprint =
      fingerprint(source.profiles);

    const candidateFingerprint =
      fingerprint(candidate);

    ensure(
      sourceFingerprint ===
        candidateFingerprint,
      "PROFILE_FINGERPRINT_MISMATCH"
    );

    pass("PROFILE_FINGERPRINT");


    /* Check JSON again before commit */

    const latest = readSource();

    ensure(
      latest.sourceHash ===
        source.sourceHash,
      "PROFILE_SOURCE_CHANGED_BEFORE_COMMIT"
    );

    pass("JSON_SOURCE_STABILITY");

    commitAttempted = true;

    await client.query("COMMIT");

    transaction = false;

    pass("PROFILE_TRANSACTION_COMMITTED");


    /* ======================================
       CHECK SOURCE AFTER COMMIT
    ====================================== */

    const sourceStillMatches =
      readSource().sourceHash ===
      source.sourceHash;

    const status = sourceStillMatches
      ? "PASS_PROFILE_CANDIDATE"
      : "SOURCE_CHANGED_REAUDIT_REQUIRED";

    if (!sourceStillMatches) {
      process.exitCode = 2;
    }

    console.log(
      "\n[PRODUCTION PROFILE REPORT]"
    );

    console.log(
      JSON.stringify({
        version: VERSION,

        mode,

        schema: "lsp_accounts",

        table: "profiles",

        authoritativeSource:
          "users.json",

        repositoryMode:
          "CANDIDATE_ONLY",

        imported,

        sourceAccounts:
          source.profiles.size,

        stagingAccounts:
          staging.size,

        candidateAccounts:
          candidate.size,

        legacyComparison,

        candidateComparison,

        profileFingerprint:
          candidateFingerprint,

        sourceStillMatches,

        tombstoneConflicts: 0,

        authSecretsImported: false,

        walletImported: false,

        bankDetailsImported: false,

        stagingDataModified: false,

        jsonFilesModified: false,

        existingProfilesOverwritten: false,

        runtimeReadEnabled: false,

        backupCoverageVerified: false,

        productionCutoverReady: false,

        productionCutover: false,

        status

      }, null, 2)
    );

  } catch (error) {
    if (transaction && !broken) {
      try {
        await client.query("ROLLBACK");
      } catch {
        broken = true;
      }
    }

    if (commitAttempted) {
      console.error(
        "[PROFILE] COMMIT_ATTEMPTED_REVERIFY_REQUIRED"
      );
    }

    throw error;

  } finally {
    client.removeListener(
      "error",
      onError
    );

    client.release(
      broken ? true : undefined
    );
  }
}


/* ==========================================
   SYNTHETIC REPOSITORY TESTS
========================================== */

async function selfTest() {
  const uid = "TEST_PROFILE";

  const raw = {
    uid,
    name: "Synthetic User",
    avatar: "",
    bio: "Test",
    level: 5,
    verified: true,

    coins: 1000,

    coinReceived: 500,

    password: "SYNTHETIC_SECRET",

    securityCode: "SYNTHETIC_CODE",

    bank: {
      account: "SYNTHETIC"
    }
  };

  const projected = projectProfile(
    uid,
    raw
  );

  function check(name, value) {
    ensure(
      value,
      name + "_FAILED"
    );

    pass(name);
  }


  check(
    "PROFILE_ALLOWLIST",

    Object.keys(projected)
      .every(field =>
        PROFILE_FIELDS.includes(field)
      )
  );


  check(
    "AUTH_SECRET_EXCLUSION",

    !Object.hasOwn(
      projected,
      "password"
    ) &&

    !Object.hasOwn(
      projected,
      "securityCode"
    )
  );


  check(
    "WALLET_AND_BANK_EXCLUSION",

    !Object.hasOwn(projected, "coins") &&
    !Object.hasOwn(projected, "coinReceived") &&
    !Object.hasOwn(projected, "bank")
  );


  const source = new Map([
    [uid, projected]
  ]);

  const identical = structuredClone(
    source
  );

  check(
    "EXACT_PROFILE_MATCH",

    compareProfiles(
      source,
      identical
    ).matched
  );


  const drift = structuredClone(source);

  drift.get(uid).name = "Changed";

  check(
    "PROFILE_DRIFT_DETECTION",

    compareProfiles(
      source,
      drift
    ).mismatched === 1
  );


  check(
    "MISSING_PROFILE_DETECTION",

    compareProfiles(
      source,
      new Map()
    ).missing === 1
  );


  check(
    "EXTRA_PROFILE_DETECTION",

    compareProfiles(
      new Map(),
      source
    ).extra === 1
  );


  check(
    "DETERMINISTIC_FINGERPRINT",

    fingerprint(source) ===
      fingerprint(identical) &&

    fingerprint(source) !==
      fingerprint(drift)
  );


  let invalidUidRejected = false;

  try {
    projectProfile(
      "WRONG_UID",
      raw
    );
  } catch {
    invalidUidRejected = true;
  }

  check(
    "PROFILE_UID_PROTECTION",
    invalidUidRejected
  );


  let queries = 0;

  const repository =
    createProfileRepository({

      async query(sql, params) {
        queries++;

        ensure(
          sql.includes("WHERE uid = $1") &&
          params.length === 1,
          "UNSAFE_REPOSITORY_QUERY"
        );

        return {
          rows: params[0] === uid

            ? [{
                uid,
                profile: projected
              }]

            : []
        };
      }

    });


  const publicProfile =
    await repository.getPublicProfile(

      uid,

      cover =>
        cover ||
        "/assets/default-cover-v2.jpg"

    );

  check(
    "PUBLIC_PROFILE_CONTRACT",

    publicProfile.uid === uid &&

    publicProfile.name ===
      "Synthetic User" &&

    publicProfile.avatar ===
      "/icons/icon-192.png" &&

    publicProfile.cover ===
      "/assets/default-cover-v2.jpg" &&

    publicProfile.level === 5 &&

    publicProfile.verified === true &&

    !Object.hasOwn(
      publicProfile,
      "coins"
    )
  );


  const missing =
    await repository.getProfile(
      "MISSING_UID"
    );

  check(
    "REPOSITORY_MISSING_ACCOUNT",

    missing === null &&
    queries === 2
  );


  console.log(
    "[PROFILE TEST] ALL 11 TESTS PASS"
  );
}


/* ==========================================
   CLI ENTRY POINT
========================================== */

async function main() {
  const mode = process.argv[2];

  console.log(
    "\n[LSP DATABASE V3.0I.3A] START"
  );

  console.log("[MODE]", mode);

  try {
    if (mode === "--test") {
      await selfTest();

    } else if (
      mode === "--init" ||
      mode === "--verify"
    ) {
      await run(mode);

    } else {
      throw new Error(
        "INVALID_PROFILE_COMMAND"
      );
    }

  } catch (error) {
    process.exitCode = 1;

    const code = String(
      error?.code ||
      error?.message ||
      "PROFILE_REPOSITORY_FAILED"
    );

    console.error(
      "[LSP DATABASE V3.0I.3A] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)

        ? code

        : "PROFILE_REPOSITORY_FAILED"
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
  createProfileRepository,
  readSource,
  fingerprint,
  compareProfiles
};

if (require.main === module) {
  main().catch(() => {
    process.exitCode = 1;

    console.error(
      "[LSP DATABASE V3.0I.3A] FATAL_ERROR"
    );
  });
}