"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3E

   CONTROLLED PROFILE DELTA REHEARSAL

   AUTHORITATIVE SOURCE: USERS.JSON
   ALLOWED: BIO / LEVEL / EXP

   ROLLBACK ONLY
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");

const {
  isDeepStrictEqual: equal,
  TextDecoder
} = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const VERSION = "V3.0I.4C.3F";

const registry = require(
  "./lsp-migration-baseline"
);

const APPROVAL = registry.PROFILE_APPROVAL;

const USERS_FILE =
  "/opt/render/project/data/users.json";

const BASELINE = APPROVAL.before;

const PROFILE_FIELDS = [
  "uid",
  "name",
  "avatar",
  "cover",
  "bio",
  "level",
  "exp",
  "verified",
  "showTopName"
];

const ALLOWED_FIELDS = [
  "bio",
  "level",
  "exp"
];

const MAX_ACCOUNTS = 5000;
const MAX_BYTES = 16 * 1024 * 1024;

const MIGRATION_LOCK_ID = 303001;
const BACKUP_LOCK_ID = 303007;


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

function sha256(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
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

function omit(object, fields) {
  return Object.fromEntries(
    Object.entries(object)
      .filter(([key]) => !fields.includes(key))
  );
}

function changed(a, b, field) {
  return (
    Object.hasOwn(a, field) !==
      Object.hasOwn(b, field) ||

    !equal(a[field], b[field])
  );
}

function sameStat(a, b) {
  return [
    "dev",
    "ino",
    "size",
    "mtimeNs",
    "ctimeNs"
  ].every(key => a[key] === b[key]);
}


/* ==========================================
   AUTHORITATIVE PROFILE SOURCE
========================================== */

function readSource() {
  const fd = fs.openSync(
    USERS_FILE,
    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW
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

      "INVALID_PROFILE_SOURCE_FILE"
    );

    raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(
      USERS_FILE,
      { bigint: true }
    );

    ensure(
      sameStat(before, after) &&
      sameStat(after, current) &&
      raw.length === Number(before.size),

      "PROFILE_SOURCE_CHANGED_DURING_READ"
    );

    const digest = sha256(raw);

    const parsed = JSON.parse(
      new TextDecoder("utf-8", {
        fatal: true
      }).decode(raw)
    );

    ensure(
      isObject(parsed),
      "INVALID_USERS_OBJECT"
    );

    const entries = Object.entries(parsed);

    ensure(
      entries.length <= MAX_ACCOUNTS,
      "PROFILE_SOURCE_LIMIT"
    );

    const profiles = new Map();

    for (const [uid, account] of entries) {
      ensure(
        uid.length > 0 &&
        isObject(account) &&
        isObject(account.profile) &&
        account.profile.uid === uid,

        "INVALID_PROFILE_ACCOUNT"
      );

      profiles.set(
        uid,
        pick(
          account.profile,
          PROFILE_FIELDS
        )
      );
    }

    return {
      digest,
      profiles
    };

  } finally {
    if (raw) {
      raw.fill(0);
    }

    fs.closeSync(fd);
  }
}


/* ==========================================
   READ STAGING AND CANDIDATE
========================================== */

async function readProfiles(client) {
  const stagingResult = await client.query(`

    SELECT
      uid,
      profile_data

    FROM lsp_migration.accounts

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);

  const candidateResult = await client.query(`

    SELECT
      uid,
      profile_data

    FROM lsp_accounts.profiles

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);

  const staging = new Map();
  const candidate = new Map();

  for (const result of [
    stagingResult,
    candidateResult
  ]) {
    ensure(
      result.rows.length <= MAX_ACCOUNTS,
      "DATABASE_PROFILE_LIMIT"
    );
  }

  for (const row of stagingResult.rows) {
    ensure(
      !staging.has(row.uid) &&
      isObject(row.profile_data) &&
      row.profile_data.uid === row.uid,

      "INVALID_STAGING_PROFILE"
    );

    staging.set(
      row.uid,
      pick(row.profile_data, PROFILE_FIELDS)
    );
  }

  for (const row of candidateResult.rows) {
    ensure(
      !candidate.has(row.uid) &&
      isObject(row.profile_data) &&
      row.profile_data.uid === row.uid,

      "INVALID_CANDIDATE_PROFILE"
    );

    candidate.set(
      row.uid,
      row.profile_data
    );
  }

  return {
    staging,
    candidate
  };
}


/* ==========================================
   EXACT RECONCILIATION
========================================== */

function compare(source, target) {
  let missing = 0;
  let extra = 0;
  let mismatched = 0;

  for (const [uid, profile] of source) {
    if (!target.has(uid)) {
      missing++;

    } else if (!equal(
      profile,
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
   CONTROLLED PROFILE UPDATE PLAN
========================================== */

function buildPlan(source, staging) {
  ensure(
    source.size === 47 &&
    staging.size === 47,

    "PROFILE_INVENTORY_CHANGED"
  );

  const updates = [];

  const fields = {
    bio: 0,
    level: 0,
    exp: 0
  };

  for (const [uid, current] of source) {
    const previous = staging.get(uid);

    ensure(
      previous,
      "PROFILE_UID_MISSING"
    );

    ensure(
      equal(
        omit(current, ALLOWED_FIELDS),
        omit(previous, ALLOWED_FIELDS)
      ),

      "UNAPPROVED_PROFILE_DRIFT"
    );

    const changedFields =
      ALLOWED_FIELDS.filter(field =>
        changed(current, previous, field)
      );

    if (changedFields.length === 0) {
      continue;
    }

    for (const field of changedFields) {
      fields[field]++;

      if (!Object.hasOwn(current, field)) {
        continue;
      }

      if (field === "bio") {
        ensure(
          typeof current[field] === "string" ||
          current[field] === null,

          "INVALID_PROFILE_BIO"
        );

      } else {
        ensure(
          Number.isSafeInteger(current[field]) &&
          current[field] >= 0,

          "INVALID_PROFILE_PROGRESS"
        );
      }
    }

    updates.push({
      uid,

      patch: pick(
        current,
        ALLOWED_FIELDS
      )
    });
  }

  /* Approved incident scope */

  ensure(
    updates.length === 3 &&
    equal(fields, {
      bio: 1,
      level: 1,
      exp: 1
    }),

    "PROFILE_DRIFT_SCOPE_CHANGED"
  );

  return {
    updates,
    fields
  };
}


/* ==========================================
   MIGRATION COORDINATION
========================================== */

/* ==========================================
   GLOBAL MIGRATION WRITE PROTECTION
========================================== */

async function acquireLocks(client) {

  const tables = backup
    .manifestTables(4)
    .map(item => item[0]);

  ensure(

    tables.length === 17 &&

    new Set(tables).size === 17 &&

    tables.every(name =>
      /^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$/
        .test(name)
    ),

    "INVALID_MIGRATION_TABLE_INVENTORY"

  );


  /*
   * Acquire table locks before fingerprint reads.
   * Block concurrent writes during migration.
   */

  const identifiers = tables.map(name =>

    name.split(".")
      .map(part => '"' + part + '"')
      .join(".")

  );


  await client.query(`

    LOCK TABLE

      ${identifiers.join(", ")}

    IN SHARE ROW EXCLUSIVE MODE

  `);

  pass("GLOBAL_17_TABLE_WRITE_LOCKS");


  /* Coordinate with other migration modules */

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

      "PROFILE_DELTA_LOCK_BUSY"

    );

  }

  pass("PROFILE_MIGRATION_LOCKS");

}

/* ==========================================
   PROTECT ALL NON-DELTA ACCOUNT FIELDS
========================================== */

async function protectedFingerprint(client) {
  const result = await client.query(`

    SELECT

      (
        SELECT encode(

          pg_catalog.sha256(

            convert_to(

              COALESCE(

                jsonb_agg(

                  (to_jsonb(a) - 'profile_data')

                  || jsonb_build_object(

                    'profile_data',

                    a.profile_data -
                    ARRAY[
                      'bio',
                      'level',
                      'exp'
                    ]::text[]

                  )

                  ORDER BY a.uid COLLATE "C"

                ),

                '[]'::jsonb

              )::text,

              'UTF8'

            )

          ),

          'hex'

        )

        FROM lsp_migration.accounts a

      ) AS staging_protected,


      (
        SELECT encode(

          pg_catalog.sha256(

            convert_to(

              COALESCE(

                jsonb_agg(

                  (to_jsonb(p) - 'profile_data')

                  || jsonb_build_object(

                    'profile_data',

                    p.profile_data -
                    ARRAY[
                      'bio',
                      'level',
                      'exp'
                    ]::text[]

                  )

                  ORDER BY p.uid COLLATE "C"

                ),

                '[]'::jsonb

              )::text,

              'UTF8'

            )

          ),

          'hex'

        )

        FROM lsp_accounts.profiles p

      ) AS candidate_protected

  `);

  return result.rows[0];
}


/* ==========================================
   TOMBSTONE GUARD
========================================== */

async function verifyTombstones(client) {
  const result = await client.query(`

    SELECT COUNT(*)::integer AS conflicts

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
    result.rows[0].conflicts === 0,

    "PROFILE_TOMBSTONE_CONFLICT"
  );

  pass("PROFILE_TOMBSTONE_GUARD");
}


/* ==========================================
   UPDATE ONLY APPROVED PROFILE FIELDS
========================================== */

async function updateProfiles(client, updates) {
  let stagingUpdated = 0;
  let candidateUpdated = 0;

  for (const item of updates) {
    const parameters = [
      item.uid,
      JSON.stringify(item.patch)
    ];

    const staging = await client.query(`

      UPDATE lsp_migration.accounts

      SET profile_data = (

        profile_data -
        ARRAY[
          'bio',
          'level',
          'exp'
        ]::text[]

      ) || $2::jsonb

      WHERE uid = $1

    `, parameters);

    ensure(
      staging.rowCount === 1,
      "STAGING_PROFILE_UPDATE_FAILED"
    );

    stagingUpdated++;

    const candidate = await client.query(`

      UPDATE lsp_accounts.profiles

      SET profile_data = (

        profile_data -
        ARRAY[
          'bio',
          'level',
          'exp'
        ]::text[]

      ) || $2::jsonb

      WHERE uid = $1

    `, parameters);

    ensure(
      candidate.rowCount === 1,
      "CANDIDATE_PROFILE_UPDATE_FAILED"
    );

    candidateUpdated++;
  }

  ensure(
    stagingUpdated === 3 &&
    candidateUpdated === 3,

    "PROFILE_UPDATE_COUNT_MISMATCH"
  );

  pass("CONTROLLED_PROFILE_DELTA_APPLIED");

  return {
    stagingUpdated,
    candidateUpdated
  };
}


/* ==========================================
   PROTECT OTHER 15 TABLES
========================================== */

function verifyOtherTables(before, after) {
  const allowed = new Set([
    "lsp_migration.accounts",
    "lsp_accounts.profiles"
  ]);

  ensure(
    before.tables.length === 17 &&
    after.tables.length === 17,

    "PROFILE_TABLE_INVENTORY_CHANGED"
  );

  let changedTables = 0;

  for (let i = 0; i < 17; i++) {
    const previous = before.tables[i];
    const current = after.tables[i];

    ensure(
      previous.name === current.name &&
      previous.records === current.records,

      "PROFILE_TABLE_STRUCTURE_CHANGED"
    );

    if (!equal(previous, current)) {
      ensure(
        allowed.has(previous.name),

        "UNAPPROVED_DATABASE_TABLE_CHANGE"
      );

      changedTables++;
    }
  }

  ensure(
    changedTables === 2,

    "PROFILE_CHANGED_TABLE_COUNT_INVALID"
  );

  pass("OTHER_15_TABLES_UNCHANGED");
}


/* ==========================================
   PROFILE DELTA REHEARSAL
========================================== */

async function main() {
  console.log(
    "[LSP PROFILE DELTA " + VERSION + "] START"
  );

const mode = process.argv[2];

const apply = mode === "--apply";

let client;
let transaction = false;

let commitAttempted = false;
let committed = false;

console.log("[MODE]", mode);

try {

  ensure(

    mode === "--rehearse" || apply,

    "INVALID_PROFILE_DELTA_MODE"

  );

  if (apply) {

    ensure(

      process.argv[3] ===
        APPROVAL.sourceSnapshotSha256 &&

      process.argv[4] ===
        APPROVAL.after,

      "PROFILE_REHEARSAL_APPROVAL_REQUIRED"

    );

    ensure(

      registry.ACTIVE_REVISION ===
        APPROVAL.beforeRevision,

      "INVALID_PRE_MIGRATION_REVISION"

    );

  }

    ensure(
      backup.minimumManifest() === 4,

      "REQUIRED_MANIFEST_MUST_BE_4"
    );

   const source = readSource();

if (apply) {

  ensure(

    source.digest ===
      APPROVAL.sourceSnapshotSha256,

    "PROFILE_SOURCE_CHANGED_SINCE_REHEARSAL"

  );

  pass("APPROVED_SOURCE_SNAPSHOT");

}

pass("AUTHORITATIVE_PROFILE_SOURCE");

    await db.healthCheck();

    client = await db
      .getPool()
      .connect();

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

    await acquireLocks(client);

    const before = await backup.fingerprint(
      client,
      4
    );

    ensure(
      before.tables.length === 17 &&
      before.databaseFingerprint === BASELINE,

      "PROFILE_DELTA_BASELINE_MISMATCH"
    );

    pass("ORIGINAL_17_TABLE_BASELINE");

    const existing = await readProfiles(
      client
    );

    ensure(
      compare(
        existing.staging,
        existing.candidate
      ).matched,

      "EXISTING_PROFILE_CANDIDATE_DRIFT"
    );

    pass("ORIGINAL_STAGING_CANDIDATE_MATCH");

    const plan = buildPlan(
      source.profiles,
      existing.staging
    );

    pass("APPROVED_PROFILE_DRIFT_SCOPE");

    await verifyTombstones(client);

    const protectedBefore =
      await protectedFingerprint(client);

    const counts = await updateProfiles(
      client,
      plan.updates
    );

    const updated = await readProfiles(
      client
    );

    const stagingComparison = compare(
      source.profiles,
      updated.staging
    );

    const candidateComparison = compare(
      source.profiles,
      updated.candidate
    );

    ensure(
      stagingComparison.matched,

      "POST_SYNC_STAGING_PROFILE_MISMATCH"
    );

    pass("EXACT_POST_SYNC_STAGING_MATCH");

    ensure(
      candidateComparison.matched,

      "POST_SYNC_CANDIDATE_PROFILE_MISMATCH"
    );

    pass("EXACT_POST_SYNC_CANDIDATE_MATCH");

    const protectedAfter =
      await protectedFingerprint(client);

    ensure(
      equal(
        protectedBefore,
        protectedAfter
      ),

      "PROTECTED_PROFILE_DATA_CHANGED"
    );

    pass("PROTECTED_ACCOUNT_FIELDS_UNCHANGED");

    await verifyTombstones(client);

    const after = await backup.fingerprint(
      client,
      4
    );

    verifyOtherTables(before, after);

    const proposedBaselines = {};

    for (const count of [14, 15, 16, 17]) {
      proposedBaselines[
        "tables" + count
      ] = sha256(
        JSON.stringify(
          after.tables.slice(0, count)
        )
      );
    }

    ensure(
      proposedBaselines.tables17 ===
        after.databaseFingerprint,

      "PROFILE_FINGERPRINT_MISMATCH"
    );

    pass("PROPOSED_PROFILE_BASELINES");


if (apply) {

  const approvedBaselines =

    registry.REVISIONS[
      APPROVAL.afterRevision
    ];

  ensure(

    equal(
      proposedBaselines,
      approvedBaselines
    ),

    "PROFILE_APPROVED_BASELINE_MISMATCH"

  );

  ensure(

    after.databaseFingerprint ===
      APPROVAL.after,

    "PROFILE_APPROVED_FINGERPRINT_MISMATCH"

  );

  pass(
    "APPROVED_REHEARSAL_FINGERPRINT_MATCH"
  );

}

    ensure(
      readSource().digest === source.digest,

      "PROFILE_SOURCE_CHANGED"
    );

    pass("PROFILE_SOURCE_STABILITY");


/* ==========================================
   CONTROLLED TRANSACTION FINALIZATION
========================================== */

if (apply) {

  commitAttempted = true;

  await client.query("COMMIT");

  committed = true;
  transaction = false;

  pass(
    "PROFILE_DELTA_TRANSACTION_COMMITTED"
  );

} else {

  await client.query("ROLLBACK");

  transaction = false;

  pass(
    "PROFILE_REHEARSAL_ROLLED_BACK"
  );

}


    /* Independent database verification */

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    transaction = true;

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const persisted = await backup.fingerprint(
      client,
      4
    );

ensure(

  persisted.databaseFingerprint ===

    (apply
      ? APPROVAL.after
      : BASELINE),

  "PROFILE_PERSISTED_STATE_MISMATCH"

);

    await client.query("ROLLBACK");

    transaction = false;

    pass("PERSISTED_DATABASE_STATE_VERIFIED");

    ensure(
      readSource().digest === source.digest,

      "PROFILE_SOURCE_CHANGED_AFTER_FINALIZATION"
    );

console.log(

  apply

    ? "\n[PROFILE DELTA SYNC REPORT]"

    : "\n[PROFILE DELTA REHEARSAL REPORT]"

);
    console.log(JSON.stringify({

      version: VERSION,

      mode: apply
  ? "APPLY"
  : "REHEARSAL_ONLY",

      authoritativeSource: "users.json",

      sourceAccounts: source.profiles.size,

      affectedAccounts: plan.updates.length,

      changedFields: plan.fields,

      stagingRowsUpdated:
        counts.stagingUpdated,

      candidateRowsUpdated:
        counts.candidateUpdated,

      stagingComparison,

      candidateComparison,

      sourceSnapshotSha256:
        source.digest,

      oldDatabaseFingerprint:
        BASELINE,

      proposedBaselines,

      persistedDatabaseFingerprint:
        persisted.databaseFingerprint,

      other15TablesUnchanged: true,

      protectedAccountFieldsUnchanged: true,

      walletDataModified: false,

      credentialDataModified: false,

      trustedDeviceDataModified: false,

      socialDataModified: false,

      tombstoneConflicts: 0,

      sourceStable: true,

 rehearsalRolledBack: !apply,

synchronizationCommitted: committed,

databaseRowsModified: committed,

baselineRevision:

  committed

    ? APPROVAL.afterRevision

    : APPROVAL.beforeRevision,

baselineActivationRequired: committed,

      jsonFilesModified: false,

      productionCutover: false,

      status:

  committed

    ? "PASS_PROFILE_DELTA_SYNC"

    : "PASS_PROFILE_DELTA_REHEARSAL"

    }, null, 2));

  } catch (error) {
    process.exitCode = 1;

    if (commitAttempted) {

  console.error(

    committed

      ? "[PROFILE DELTA] COMMITTED_REVERIFY_REQUIRED"

      : "[PROFILE DELTA] COMMIT_OUTCOME_UNKNOWN"

  );

}

    const code = String(
      error?.code ||
      error?.message ||
      "PROFILE_DELTA_FAILED"
    );

    console.error(
      "[PROFILE DELTA] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "PROFILE_DELTA_FAILED"
    );

  } finally {
    if (client) {
      if (transaction) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Discard connection below.
        }
      }

      client.release(true);
    }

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
      "[PROFILE DELTA] FATAL_ERROR"
    );
  });
}