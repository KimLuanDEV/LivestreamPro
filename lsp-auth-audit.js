"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.4A

   AUTHENTICATION DATA INTEGRITY AUDIT

   READ ONLY
   NO SECRET LOGGING
   NO AUTOMATIC REPAIR
   NO PRODUCTION CUTOVER
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const {
  TextDecoder,
  isDeepStrictEqual
} = require("node:util");

const db = require("./lsp-database");

const VERSION = "V3.0I.4A";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MAX_BYTES = 16 * 1024 * 1024;
const MAX_ACCOUNTS = 5000;

const AUTH_FIELDS = [
  "password",
  "securityCode",
  "trusted",
  "authVersion",
  "securityCodeChangedAt"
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
   STABLE JSON SOURCE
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

      "INVALID_AUTH_SOURCE_FILE"
    );

    raw = Buffer.alloc(Number(before.size));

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
        "AUTH_SOURCE_READ_INCOMPLETE"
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

      "AUTH_SOURCE_CHANGED_DURING_READ"
    );

    const users = JSON.parse(
      new TextDecoder("utf-8", {
        fatal: true
      }).decode(raw)
    );

    ensure(
      isObject(users),
      "INVALID_AUTH_SOURCE"
    );

    return {
      accounts: projectAccounts(users),
      digest: sha256(raw)
    };

  } finally {
    raw?.fill(0);
    fs.closeSync(fd);
  }
}


/* ==========================================
   AUTHENTICATION DATA PROJECTION
========================================== */

function projectAccounts(users) {
  const entries = Object.entries(users);

  ensure(
    entries.length > 0 &&
    entries.length <= MAX_ACCOUNTS,

    "AUTH_ACCOUNT_LIMIT_EXCEEDED"
  );

  const result = new Map();

  for (const [uid, account] of entries) {
    ensure(
      isObject(account) &&
      isObject(account.profile) &&
      account.profile.uid === uid,

      "INVALID_AUTH_ACCOUNT"
    );

    result.set(uid, {
      auth: pick(account, AUTH_FIELDS),
      roles: pick(account, ROLE_FIELDS),
      status: pick(
        account.profile,
        STATUS_FIELDS
      )
    });
  }

  return result;
}


/* ==========================================
   CREDENTIAL FORMAT AUDIT

   Never validate actual user passwords.
========================================== */

function inspectAccounts(accounts) {
  const result = {
    accounts: accounts.size,

    validPasswordHashes: 0,
    invalidPasswordHashes: 0,

    validSecurityCodeHashes: 0,
    invalidSecurityCodeHashes: 0,

    explicitAuthVersions: 0,
    legacyAuthVersions: 0,
    invalidAuthVersions: 0,

    blockedAccounts: 0,
    nonBooleanBlockedFields: 0,

    accountsWithTrustedDevices: 0,
    invalidTrustedContainers: 0,

    trustedTokens: 0,
    activeTrustedTokens: 0,
    expiredTrustedTokens: 0,
    invalidTrustedRecords: 0,

    roleRepresentationDifferences: 0
  };

  const now = Date.now();

  for (const account of accounts.values()) {
    const {
      auth,
      roles,
      status
    } = account;

    if (isBcryptHash(auth.password)) {
      result.validPasswordHashes++;
    } else {
      result.invalidPasswordHashes++;
    }

    if (isBcryptHash(auth.securityCode)) {
      result.validSecurityCodeHashes++;
    } else {
      result.invalidSecurityCodeHashes++;
    }

    if (!auth.authVersion) {
      result.legacyAuthVersions++;
    } else if (
      typeof auth.authVersion === "string"
    ) {
      result.explicitAuthVersions++;
    } else {
      result.invalidAuthVersions++;
    }

    if (status.accountBlocked) {
      result.blockedAccounts++;
    }

    if (
      Object.hasOwn(status, "accountBlocked") &&
      typeof status.accountBlocked !== "boolean"
    ) {
      result.nonBooleanBlockedFields++;
    }

    /*
       Compare two role representations.

       Do not automatically choose one
       or elevate any account.
    */

    if (
      Object.hasOwn(status, "role") &&
      (roles.role || "user") !==
        (status.role || "user")
    ) {
      result.roleRepresentationDifferences++;
    }

    if (!Object.hasOwn(auth, "trusted")) {
      continue;
    }

    if (!isObject(auth.trusted)) {
      result.invalidTrustedContainers++;
      continue;
    }

    const tokens = Object.entries(auth.trusted);

    if (tokens.length > 0) {
      result.accountsWithTrustedDevices++;
    }

    for (const [token, expiresAt] of tokens) {
      result.trustedTokens++;

      const expiration = Number(expiresAt);

      if (
        token.length < 32 ||
        !Number.isSafeInteger(expiration) ||
        expiration <= 0
      ) {
        result.invalidTrustedRecords++;
        continue;
      }

      if (expiration > now) {
        result.activeTrustedTokens++;
      } else {
        result.expiredTrustedTokens++;
      }
    }
  }

  return result;
}


/* ==========================================
   EXACT AUTH RECONCILIATION
========================================== */

function compareAccounts(source, target) {
  const result = {
    sourceAccounts: source.size,
    postgresAccounts: target.size,

    compared: 0,
    missing: 0,
    extra: 0,
    mismatchedAccounts: 0,

    credentialMismatches: 0,
    roleMismatches: 0,
    statusMismatches: 0,

    fieldMismatches: Object.fromEntries(
      AUTH_FIELDS.map(field => [field, 0])
    )
  };

  for (const [uid, local] of source) {
    const remote = target.get(uid);

    if (!remote) {
      result.missing++;
      continue;
    }

    result.compared++;

    let different = false;

    if (!isDeepStrictEqual(
      local.auth,
      remote.auth
    )) {
      result.credentialMismatches++;
      different = true;
    }

    for (const field of AUTH_FIELDS) {
      if (
        !isDeepStrictEqual(
          local.auth[field],
          remote.auth[field]
        ) ||
        Object.hasOwn(local.auth, field) !==
          Object.hasOwn(remote.auth, field)
      ) {
        result.fieldMismatches[field]++;
      }
    }

    if (!isDeepStrictEqual(
      local.roles,
      remote.roles
    )) {
      result.roleMismatches++;
      different = true;
    }

    if (!isDeepStrictEqual(
      local.status,
      remote.status
    )) {
      result.statusMismatches++;
      different = true;
    }

    if (different) {
      result.mismatchedAccounts++;
    }
  }

  for (const uid of target.keys()) {
    if (!source.has(uid)) {
      result.extra++;
    }
  }

  result.matched =
    result.missing === 0 &&
    result.extra === 0 &&
    result.mismatchedAccounts === 0;

  return result;
}


/* ==========================================
   POSTGRESQL READ ONLY AUDIT
========================================== */

async function audit() {
  const source = readSource();

  pass("LEGACY_AUTH_SOURCE");

  await db.healthCheck();

  const client =
    await db.getPool().connect();

  let transaction = false;

  try {
    await client.query(
      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"
    );

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '15s'"
    );

    const settings = await client.query(`

      SELECT
        current_setting(
          'transaction_read_only'
        ) AS read_only,

        current_setting(
          'transaction_isolation'
        ) AS isolation

    `);

    ensure(
      settings.rows[0].read_only === "on" &&
      settings.rows[0].isolation ===
        "repeatable read",

      "UNSAFE_AUTH_AUDIT_TRANSACTION"
    );

    pass("AUTH_READ_ONLY_TRANSACTION");


    const rows = await client.query(`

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
      rows.rows.length <= MAX_ACCOUNTS,
      "AUTH_POSTGRES_LIMIT_EXCEEDED"
    );

    const target = new Map();

    for (const row of rows.rows) {
      ensure(
        isObject(row.auth) &&
        isObject(row.roles) &&
        isObject(row.status) &&
        !target.has(row.uid),

        "INVALID_POSTGRES_AUTH_RECORD"
      );

      target.set(row.uid, {
        auth: row.auth,
        roles: row.roles,
        status: row.status
      });
    }

    const inventory = inspectAccounts(
      source.accounts
    );

    const comparison = compareAccounts(
      source.accounts,
      target
    );


    /* Check candidate profiles and staging */

    const coverage = await client.query(`

      SELECT COUNT(*)::integer AS mismatches

      FROM lsp_migration.accounts a

      FULL JOIN lsp_accounts.profiles p
        ON p.uid = a.uid

      WHERE a.uid IS NULL
         OR p.uid IS NULL

    `);


    /* Anti-resurrection check */

    const tombstoneRows = await client.query(`

      SELECT uid_hash

      FROM lsp_deletion_stage.tombstones

      LIMIT $1

    `, [MAX_ACCOUNTS + 1]);

    ensure(
      tombstoneRows.rows.length <= MAX_ACCOUNTS,
      "AUTH_TOMBSTONE_LIMIT"
    );

    const tombstones = new Set();

    for (const row of tombstoneRows.rows) {
      ensure(
        /^[a-f0-9]{64}$/.test(row.uid_hash),
        "INVALID_AUTH_TOMBSTONE"
      );

      tombstones.add(row.uid_hash);
    }

    let sourceConflicts = 0;
    let postgresConflicts = 0;

    for (const uid of source.accounts.keys()) {
      if (tombstones.has(sha256(uid))) {
        sourceConflicts++;
      }
    }

    for (const uid of target.keys()) {
      if (tombstones.has(sha256(uid))) {
        postgresConflicts++;
      }
    }


    await client.query("COMMIT");

    transaction = false;

    const sourceStable =
      readSource().digest === source.digest;

    const warnings = [
      "invalidPasswordHashes",
      "invalidSecurityCodeHashes",
      "invalidAuthVersions",
      "nonBooleanBlockedFields",
      "invalidTrustedContainers",
      "invalidTrustedRecords",
      "roleRepresentationDifferences"
    ].filter(field => inventory[field] > 0);

    const matched =
      comparison.matched &&
      coverage.rows[0].mismatches === 0 &&
      sourceConflicts === 0 &&
      postgresConflicts === 0;

    let status;

    if (!sourceStable) {
      status = "INCONCLUSIVE_SOURCE_CHANGED";

    } else if (!matched) {
      status = "AUTH_INTEGRITY_REVIEW_REQUIRED";

    } else if (warnings.length > 0) {
      status = "AUTH_FORMAT_REVIEW_REQUIRED";

    } else {
      status = "PASS_AUTH_AUDIT";
    }

    console.log("\n[AUTH INTEGRITY REPORT]");

    console.log(JSON.stringify({
      version: VERSION,

      mode: "READ_ONLY",

      authoritativeSource: "users.json",

      inventory,
      comparison,

      candidateProfileMismatches:
        coverage.rows[0].mismatches,

      tombstones: {
        total: tombstones.size,
        sourceConflicts,
        postgresConflicts
      },

      sourceStable,
      warnings,

      credentialFormatAuditOnly: true,

      actualPasswordsTested: false,
      sessionCompatibilityVerified: false,
      authorizationPolicyVerified: false,

      authenticationSourceChanged: false,
      databaseRowsModified: false,
      jsonFilesModified: false,

      productionCutover: false,

      status

    }, null, 2));

    if (status !== "PASS_AUTH_AUDIT") {
      process.exitCode = 2;
    }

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
   SYNTHETIC SELF TEST
========================================== */

function selfTest() {
  const hash =
    "$2b$10$" + "A".repeat(53);

  const uid = "TEST_AUTH";

  const fixture = {
    [uid]: {
      password: hash,
      securityCode: hash,
      authVersion: "synthetic-version",
      role: "user",

      trusted: {
        ["a".repeat(48)]:
          Date.now() + 600000,

        ["b".repeat(48)]:
          Date.now() - 600000
      },

      profile: {
        uid,
        accountBlocked: false
      }
    }
  };

  const source = projectAccounts(fixture);

  function target() {
    return structuredClone(source);
  }

  assert.equal(isBcryptHash(hash), true);
  assert.equal(isBcryptHash("plaintext"), false);

  pass("BCRYPT_FORMAT_VALIDATION");


  assert.equal(
    compareAccounts(source, target()).matched,
    true
  );

  pass("IDENTICAL_AUTH_SNAPSHOT");


  let changed = target();

  changed.get(uid).auth.password = "changed";

  assert.equal(
    compareAccounts(source, changed)
      .fieldMismatches.password,
    1
  );

  pass("PASSWORD_DRIFT_DETECTION");


  changed = target();

  changed.get(uid).auth.securityCode =
    "changed";

  assert.equal(
    compareAccounts(source, changed)
      .fieldMismatches.securityCode,
    1
  );

  pass("SECURITY_CODE_DRIFT_DETECTION");


  changed = target();

  changed.get(uid).auth.trusted = {};

  assert.equal(
    compareAccounts(source, changed)
      .fieldMismatches.trusted,
    1
  );

  pass("TRUSTED_DEVICE_DRIFT_DETECTION");


  changed = target();

  changed.get(uid).auth.authVersion =
    "revoked";

  assert.equal(
    compareAccounts(source, changed)
      .fieldMismatches.authVersion,
    1
  );

  pass("AUTH_VERSION_DRIFT_DETECTION");


  changed = target();

  changed.get(uid).roles.role = "admin";

  assert.equal(
    compareAccounts(source, changed)
      .roleMismatches,
    1
  );

  pass("ROLE_ESCALATION_DETECTION");


  changed = target();

  changed.get(uid).status.accountBlocked =
    true;

  assert.equal(
    compareAccounts(source, changed)
      .statusMismatches,
    1
  );

  pass("BLOCK_STATE_DRIFT_DETECTION");


  assert.equal(
    compareAccounts(source, new Map()).missing,
    1
  );

  assert.equal(
    compareAccounts(new Map(), source).extra,
    1
  );

  pass("ACCOUNT_INVENTORY_PROTECTION");


  const info = inspectAccounts(source);

  assert.equal(info.activeTrustedTokens, 1);
  assert.equal(info.expiredTrustedTokens, 1);

  pass("TRUSTED_DEVICE_EXPIRATION");


  changed = target();

  delete changed.get(uid).auth.authVersion;

  assert.equal(
    inspectAccounts(changed).legacyAuthVersions,
    1
  );

  pass("LEGACY_AUTH_VERSION_SUPPORT");


  console.log(
    "[AUTH AUDIT TEST] ALL 11 TESTS PASS"
  );
}


/* ==========================================
   CLI ENTRY POINT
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

    } else if (mode === "--audit") {
      await audit();

    } else {
      throw new Error("INVALID_AUTH_COMMAND");
    }

  } catch (error) {
    process.exitCode = 1;

    const code = String(
      error?.code ||
      error?.message ||
      "AUTH_AUDIT_FAILED"
    );

    console.error(
      "[AUTH AUDIT] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)
        ? code
        : "AUTH_AUDIT_FAILED"
    );

  } finally {
    await db.close();
    console.log("[LSP DATABASE] POOL CLOSED");
  }
}

if (require.main === module) {
  main().catch(() => {
    process.exitCode = 1;
    console.error("[AUTH AUDIT] FATAL_ERROR");
  });
}