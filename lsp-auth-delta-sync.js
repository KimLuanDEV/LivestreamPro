"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3B

   CONTROLLED AUTHENTICATION DELTA SYNC

   SOURCE: USERS.JSON
   ALLOWED: TRUSTED + AUTH VERSION

   REHEARSAL / ATOMIC APPLY
   NO ACCOUNT OVERWRITE
   NO RUNTIME CUTOVER
========================================== */

const crypto = require("node:crypto");

const {
  isDeepStrictEqual
} = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  readSource,
  readStaging,
  projectCredential,
  reconcile
} = require("./lsp-auth-repository");

const VERSION = "V3.0I.4C.3B";

const MIGRATION_LOCK_ID = 303001;
const BACKUP_LOCK_ID = 303007;

const OLD_BASELINE =
  "0646c39662049b9b18c464a8f04939f07d0b6dcdd77cc9edb17fe73d2e34a9b1";

const ALLOWED_FIELDS = [
  "trusted",
  "authVersion"
];

const MAX_ACCOUNTS = 5000;
const MAX_TOKENS = 10000;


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

function changed(a, b, field) {
  return (
    Object.hasOwn(a, field) !==
      Object.hasOwn(b, field) ||

    !isDeepStrictEqual(a[field], b[field])
  );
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

function projectCredentials(accounts) {
  return new Map(
    [...accounts].map(([uid, account]) => [
      uid,
      projectCredential(account)
    ])
  );
}


/* ==========================================
   TRUSTED TOKEN VALIDATION
========================================== */

function tokenMap(account) {

  if (!Object.hasOwn(account.auth, "trusted")) {
    return new Map();
  }

  const trusted = account.auth.trusted;

  ensure(
    trusted !== null &&
    typeof trusted === "object" &&
    !Array.isArray(trusted),

    "INVALID_TRUSTED_CONTAINER"
  );

  const result = new Map();

  for (const [token, expires]
    of Object.entries(trusted)) {

    ensure(
      /^[a-f0-9]{48}$/.test(token),

      "INVALID_TRUSTED_TOKEN_FORMAT"
    );

    ensure(
      typeof expires === "number" ||

      (
        typeof expires === "string" &&
        /^[0-9]+$/.test(expires)
      ),

      "INVALID_TOKEN_EXPIRATION"
    );

    ensure(
      Number.isSafeInteger(Number(expires)) &&
      Number(expires) > 0,

      "INVALID_TOKEN_EXPIRATION"
    );

    result.set(token, expires);
  }

  ensure(
    result.size <= MAX_TOKENS,
    "TOKEN_LIMIT_EXCEEDED"
  );

  return result;
}


/* ==========================================
   CONTROLLED DELTA PLAN
========================================== */

function buildPlan(source, staging) {

  ensure(
    source.size === staging.size,

    "ACCOUNT_INVENTORY_CHANGED"
  );

  const updates = [];

  const summary = {
    accounts: source.size,
    affectedAccounts: 0,
    trustedChangedAccounts: 0,
    authVersionChangedAccounts: 0,

    sourceTokens: 0,
    stagingTokens: 0,
    addedTokens: 0,
    removedTokens: 0,
    expirationChanged: 0,
    unchangedTokens: 0
  };

  for (const [uid, current] of source) {

    const previous = staging.get(uid);

    ensure(
      previous,
      "ACCOUNT_INVENTORY_CHANGED"
    );


    /* Disallow password/security changes */

    ensure(

      isDeepStrictEqual(

        omit(current.auth, ALLOWED_FIELDS),

        omit(previous.auth, ALLOWED_FIELDS)

      ),

      "UNAPPROVED_CREDENTIAL_DRIFT"

    );


    /* Disallow role and status changes */

    ensure(

      isDeepStrictEqual(
        current.roles,
        previous.roles
      ) &&

      isDeepStrictEqual(
        current.status,
        previous.status
      ),

      "UNAPPROVED_AUTHORIZATION_DRIFT"

    );


    const trustedChanged = changed(
      current.auth,
      previous.auth,
      "trusted"
    );

    const versionChanged = changed(
      current.auth,
      previous.auth,
      "authVersion"
    );

    if (versionChanged) {

      ensure(

        !Object.hasOwn(
          current.auth,
          "authVersion"
        ) ||

        (
          typeof current.auth.authVersion ===
            "string" &&

          current.auth.authVersion.length > 0
        ),

        "INVALID_NEW_AUTH_VERSION"

      );

      summary.authVersionChangedAccounts++;
    }

    if (trustedChanged) {
      summary.trustedChangedAccounts++;
    }


    /* Build exact token delta */

    const currentTokens = tokenMap(current);
    const previousTokens = tokenMap(previous);

    summary.sourceTokens += currentTokens.size;
    summary.stagingTokens += previousTokens.size;

    for (const [token, expires] of currentTokens) {

      if (!previousTokens.has(token)) {

        summary.addedTokens++;

      } else if (!isDeepStrictEqual(
        expires,
        previousTokens.get(token)
      )) {

        summary.expirationChanged++;

      } else {

        summary.unchangedTokens++;

      }
    }

    for (const token of previousTokens.keys()) {

      if (!currentTokens.has(token)) {
        summary.removedTokens++;
      }

    }


    /* Only approved accounts enter update plan */

    if (trustedChanged || versionChanged) {

      updates.push({

        uid,

        trustedChanged,

        versionChanged,

        authPatch: pick(
          current.auth,
          ALLOWED_FIELDS
        ),

        versionPatch: pick(
          current.auth,
          ["authVersion"]
        )

      });

      summary.affectedAccounts++;
    }
  }


  ensure(
    summary.sourceTokens <= MAX_TOKENS &&
    summary.stagingTokens <= MAX_TOKENS,

    "GLOBAL_TOKEN_LIMIT_EXCEEDED"
  );

  ensure(

    summary.sourceTokens ===
      summary.unchangedTokens +
      summary.expirationChanged +
      summary.addedTokens &&

    summary.stagingTokens ===
      summary.unchangedTokens +
      summary.expirationChanged +
      summary.removedTokens,

    "TOKEN_DELTA_RECONCILIATION_FAILED"

  );


  /* ======================================
     APPROVED INCIDENT SCOPE

     Stop if a new change has occurred.
  ====================================== */

  ensure(

    isDeepStrictEqual(summary, {

      accounts: 47,

      affectedAccounts: 8,

      trustedChangedAccounts: 7,

      authVersionChangedAccounts: 3,

      sourceTokens: 461,

      stagingTokens: 458,

      addedTokens: 13,

      removedTokens: 10,

      expirationChanged: 0,

      unchangedTokens: 448

    }),

    "AUTH_DRIFT_SCOPE_CHANGED"

  );

  return {
    updates,
    summary
  };
}


/* ==========================================
   READ CREDENTIAL CANDIDATE
========================================== */

async function readCandidate(client) {

  const result = await client.query(`

    SELECT

      uid,

      credential_data,

      authorization_data

    FROM lsp_accounts.credentials

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);

  ensure(
    result.rows.length <= MAX_ACCOUNTS,
    "CREDENTIAL_LIMIT_EXCEEDED"
  );

  const candidate = new Map();

  for (const row of result.rows) {

    ensure(
      !candidate.has(row.uid),
      "DUPLICATE_CREDENTIAL_UID"
    );

    candidate.set(row.uid, {

      credential_data: row.credential_data,

      authorization_data: row.authorization_data

    });
  }

  return candidate;
}


/* ==========================================
   MIGRATION AND BACKUP COORDINATION
========================================== */

async function acquireLocks(client) {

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

      "AUTH_DELTA_LOCK_BUSY"
    );
  }

  pass("MIGRATION_AND_BACKUP_LOCKS");
}


/* ==========================================
   PROTECT NON-AUTHENTICATION DATA

   Hash all columns outside the allowed
   authentication data columns.
========================================== */

async function protectedDataFingerprint(client) {

  const result = await client.query(`

    SELECT

      (

        SELECT encode(

          pg_catalog.sha256(

            convert_to(

              COALESCE(

                jsonb_agg(

                  to_jsonb(a) - 'auth_data'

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

                  to_jsonb(c) - 'credential_data'

                  ORDER BY c.uid COLLATE "C"

                ),

                '[]'::jsonb

              )::text,

              'UTF8'

            )

          ),

          'hex'

        )

        FROM lsp_accounts.credentials c

      ) AS credentials_protected

  `);

  return result.rows[0];
}


/* ==========================================
   ACCOUNT DELETION GUARD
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

    "AUTH_DELTA_TOMBSTONE_CONFLICT"
  );

  pass("AUTH_DELTA_TOMBSTONE_GUARD");
}


/* ==========================================
   APPLY APPROVED DELTA

   Replace exact current values.
   Do not merge old trusted tokens.
========================================== */

async function applyDelta(client, updates) {

  let stagingUpdated = 0;
  let credentialsUpdated = 0;

  for (const item of updates) {

    const staging = await client.query(`

      UPDATE lsp_migration.accounts

      SET auth_data =

        (

          auth_data -

          ARRAY[
            'trusted',
            'authVersion'
          ]::text[]

        ) || $2::jsonb

      WHERE uid = $1

    `, [

      item.uid,

      JSON.stringify(item.authPatch)

    ]);

    ensure(
      staging.rowCount === 1,

      "STAGING_AUTH_UPDATE_FAILED"
    );

    stagingUpdated++;


    /* Update candidate only if AuthVersion changed */

    if (item.versionChanged) {

      const credential = await client.query(`

        UPDATE lsp_accounts.credentials

        SET credential_data =

          (credential_data - 'authVersion')

          || $2::jsonb

        WHERE uid = $1

      `, [

        item.uid,

        JSON.stringify(item.versionPatch)

      ]);

      ensure(
        credential.rowCount === 1,

        "CANDIDATE_AUTH_VERSION_UPDATE_FAILED"
      );

      credentialsUpdated++;
    }
  }

  ensure(

    stagingUpdated === 8 &&

    credentialsUpdated === 3,

    "AUTH_UPDATE_COUNT_MISMATCH"

  );

  pass("CONTROLLED_AUTH_DELTA_APPLIED");

  return {
    stagingUpdated,
    credentialsUpdated
  };
}


/* ==========================================
   PROTECT ALL OTHER DATABASE TABLES
========================================== */

function verifyUnchangedTables(before, after) {

  const allowed = new Set([

    "lsp_migration.accounts",

    "lsp_accounts.credentials"

  ]);

  ensure(
    before.tables.length === 16 &&
    after.tables.length === 16,

    "AUTH_DELTA_TABLE_COUNT_CHANGED"
  );

  for (let i = 0; i < before.tables.length; i++) {

    const oldTable = before.tables[i];

    const newTable = after.tables[i];

    ensure(

      oldTable.name === newTable.name &&

      oldTable.records === newTable.records,

      "AUTH_DELTA_INVENTORY_CHANGED"

    );

    if (!allowed.has(oldTable.name)) {

      ensure(

        isDeepStrictEqual(oldTable, newTable),

        "UNAPPROVED_TABLE_CHANGE"

      );
    }
  }

  pass("OTHER_14_TABLES_UNCHANGED");
}


/* ==========================================
   MAIN TRANSACTION
========================================== */

async function main() {

  const mode = process.argv[2];

  const apply = mode === "--apply";

  const approvedSourceHash = process.argv[3];

  const approvedDatabaseHash = process.argv[4];

  let client;

  let transaction = false;

  let commitAttempted = false;


  console.log(
    "[LSP AUTH DELTA " + VERSION + "] START"
  );

  console.log("[MODE]", mode);

  try {

    ensure(
      apply || mode === "--rehearse",

      "INVALID_AUTH_DELTA_COMMAND"
    );

    ensure(

      backup.minimumManifest() === 3,

      "REQUIRED_MANIFEST_MUST_BE_3"

    );


    if (apply) {

      ensure(

        /^[a-f0-9]{64}$/.test(
          approvedSourceHash || ""
        ) &&

        /^[a-f0-9]{64}$/.test(
          approvedDatabaseHash || ""
        ),

        "REHEARSAL_APPROVAL_REQUIRED"

      );

    }


    /* Read authoritative source */

    const source = readSource();

    if (apply) {

      ensure(

        source.digest === approvedSourceHash,

        "SOURCE_CHANGED_SINCE_REHEARSAL"

      );

    }

    pass("AUTHORITATIVE_JSON_SOURCE");


    await db.healthCheck();

    client = await db.getPool().connect();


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


    /* Ensure expected baseline */

    const before = await backup.fingerprint(
      client,
      3
    );

    ensure(

      before.tables.length === 16 &&

      before.databaseFingerprint === OLD_BASELINE,

      "AUTH_DELTA_BASELINE_MISMATCH"

    );

    pass("ORIGINAL_16_TABLE_BASELINE");


    const staging = await readStaging(client);

    const candidate = await readCandidate(client);


    ensure(

      reconcile(

        projectCredentials(staging),

        candidate

      ).matched,

      "EXISTING_CREDENTIAL_CANDIDATE_DRIFT"

    );

    pass("ORIGINAL_STAGING_CANDIDATE_MATCH");


    /* Rebuild approved change plan */

    const plan = buildPlan(

      source.accounts,

      staging

    );

    pass("APPROVED_AUTH_DRIFT_SCOPE");


    await verifyTombstones(client);


    const protectedBefore =
      await protectedDataFingerprint(client);


    /* ======================================
       UPDATE WITHIN TRANSACTION
    ====================================== */

    const counts = await applyDelta(

      client,

      plan.updates

    );


    /* Re-read all authentication data */

    const updatedStaging =
      await readStaging(client);

    const updatedCandidate =
      await readCandidate(client);


    const authComparison = reconcile(

      source.accounts,

      updatedStaging

    );

    ensure(
      authComparison.matched,

      "POST_SYNC_AUTH_RECONCILIATION_FAILED"
    );

    pass("EXACT_POST_SYNC_AUTH_MATCH");


    const candidateComparison = reconcile(

      projectCredentials(source.accounts),

      updatedCandidate

    );

    ensure(
      candidateComparison.matched,

      "POST_SYNC_CREDENTIAL_RECONCILIATION_FAILED"
    );

    pass("EXACT_POST_SYNC_CREDENTIAL_MATCH");


    const protectedAfter =
      await protectedDataFingerprint(client);

    ensure(

      isDeepStrictEqual(

        protectedBefore,

        protectedAfter

      ),

      "PROTECTED_ACCOUNT_DATA_CHANGED"

    );

    pass("PROTECTED_ACCOUNT_FIELDS_UNCHANGED");


    await verifyTombstones(client);


    /* ======================================
       NEW DATABASE FINGERPRINT
    ====================================== */

    const after = await backup.fingerprint(
      client,
      3
    );

    verifyUnchangedTables(before, after);


    const newBaseline15 = sha256(

      JSON.stringify(
        after.tables.slice(0, 15)
      )

    );

    const newBaseline16 =
      after.databaseFingerprint;


    ensure(

      /^[a-f0-9]{64}$/.test(newBaseline16) &&

      newBaseline16 !== OLD_BASELINE,

      "INVALID_NEW_BASELINE"

    );

    pass("NEW_DATABASE_FINGERPRINT");


    if (apply) {

      ensure(

        newBaseline16 === approvedDatabaseHash,

        "DATABASE_CHANGED_SINCE_REHEARSAL"

      );

      pass("APPROVED_REHEARSAL_FINGERPRINT_MATCH");

    }


    ensure(

      readSource().digest === source.digest,

      "JSON_SOURCE_CHANGED_BEFORE_FINALIZATION"

    );

    pass("SOURCE_STABILITY");


    /* ======================================
       FINALIZE
    ====================================== */

    if (apply) {

      commitAttempted = true;

      await client.query("COMMIT");

      pass("AUTH_DELTA_TRANSACTION_COMMITTED");

    } else {

      await client.query("ROLLBACK");

      pass("AUTH_DELTA_REHEARSAL_ROLLED_BACK");

    }

    transaction = false;


    /* ======================================
       INDEPENDENT PERSISTED STATE CHECK
    ====================================== */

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

      3

    );

    ensure(

      persisted.databaseFingerprint ===

        (apply
          ? newBaseline16
          : OLD_BASELINE),

      "PERSISTED_DATABASE_FINGERPRINT_MISMATCH"

    );

    await client.query("ROLLBACK");

    transaction = false;

    pass("PERSISTED_DATABASE_STATE_VERIFIED");


    const sourceStable =
      readSource().digest === source.digest;

    if (!sourceStable) {
      process.exitCode = 2;
    }


    /* ======================================
       SAFE REPORT

       Never print tokens or credential values.
    ====================================== */

    console.log(
      "\n[AUTH DELTA SYNC REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      authoritativeSource: "users.json",

      approvedDrift: plan.summary,

      stagingRowsUpdated: counts.stagingUpdated,

      credentialRowsUpdated:
        counts.credentialsUpdated,

      authComparison,

      candidateComparison,

      sourceSnapshotSha256: source.digest,

      oldDatabaseFingerprint: OLD_BASELINE,

      proposedBaseline15: newBaseline15,

      proposedBaseline16: newBaseline16,

      persistedDatabaseFingerprint:
        persisted.databaseFingerprint,

      other14TablesUnchanged: true,

      protectedAccountFieldsUnchanged: true,

      removedLegacyTokensRestored: 0,

      tombstoneConflicts: 0,

      sourceStable,

      rehearsalRolledBack: !apply,

      synchronizationCommitted: apply,

      databaseRowsModified: apply,

      jsonFilesModified: false,

      rawTokensLogged: false,

      runtimeAuthenticationChanged: false,

      productionCutover: false,

      status: !sourceStable

        ? "SOURCE_CHANGED_REAUDIT_REQUIRED"

        : apply

          ? "PASS_AUTH_DELTA_SYNC"

          : "PASS_AUTH_DELTA_REHEARSAL"

    }, null, 2));


  } catch (error) {

    process.exitCode = 1;

    if (commitAttempted) {

      console.error(

        "[AUTH DELTA] COMMIT_ATTEMPTED_REVERIFY_REQUIRED"

      );

    }

    const code = String(
      error?.code || "AUTH_DELTA_FAILED"
    );

    console.error(

      "[AUTH DELTA] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "AUTH_DELTA_FAILED"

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
      "[AUTH DELTA] FATAL_ERROR"
    );

  });

}