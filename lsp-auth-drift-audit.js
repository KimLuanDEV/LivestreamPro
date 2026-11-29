"use strict";

/* ==========================================
   LIVESTREAM PRO V3.0I.4C.3A
   AUTHENTICATION DRIFT AUDIT

   READ ONLY
   NO SECRET LOGGING
   NO AUTOMATIC REPAIR
========================================== */

const { isDeepStrictEqual } = require("node:util");

const db = require("./lsp-database");

const {
  readSource,
  readStaging,
  projectCredential,
  reconcile
} = require("./lsp-auth-repository");

const VERSION = "V3.0I.4C.3A";

const AUTH_FIELDS = [
  "password",
  "securityCode",
  "trusted",
  "authVersion",
  "securityCodeChangedAt"
];

function ensure(condition, code) {
  if (!condition) {
    throw new Error(code);
  }
}

function changed(a, b, field) {
  return (
    Object.hasOwn(a, field) !==
      Object.hasOwn(b, field) ||
    !isDeepStrictEqual(a[field], b[field])
  );
}

function tokens(account) {
  const auth = account.auth;

  if (!Object.hasOwn(auth, "trusted")) {
    return new Map();
  }

  ensure(
    auth.trusted !== null &&
    typeof auth.trusted === "object" &&
    !Array.isArray(auth.trusted),
    "INVALID_TRUSTED_CONTAINER"
  );

  return new Map(
    Object.entries(auth.trusted)
  );
}

function credentials(accounts) {
  return new Map(
    [...accounts].map(([uid, account]) => [
      uid,
      projectCredential(account)
    ])
  );
}

/* ==========================================
   DRIFT ANALYSIS
========================================== */

function analyze(source, staging) {
  const report = {
    sourceAccounts: source.size,
    stagingAccounts: staging.size,

    accountsAdded: 0,
    accountsRemoved: 0,

    accountsWithAuthChanges: 0,
    accountsWithRoleChanges: 0,
    accountsWithStatusChanges: 0,

    fields: Object.fromEntries(
      AUTH_FIELDS.map(field => [field, 0])
    ),

    trustedDevices: {
      sourceTotal: 0,
      stagingTotal: 0,
      addedToSource: 0,
      removedFromSource: 0,
      expirationChanged: 0,
      unchanged: 0
    }
  };

  const devices = report.trustedDevices;

  for (const account of source.values()) {
    devices.sourceTotal += tokens(account).size;
  }

  for (const account of staging.values()) {
    devices.stagingTotal += tokens(account).size;
  }

  for (const [uid, current] of source) {
    const previous = staging.get(uid);
    const currentTokens = tokens(current);

    if (!previous) {
      report.accountsAdded++;
      devices.addedToSource += currentTokens.size;
      continue;
    }

    let authChanged = false;

    for (const field of AUTH_FIELDS) {
      if (changed(current.auth, previous.auth, field)) {
        report.fields[field]++;
        authChanged = true;
      }
    }

    if (authChanged) {
      report.accountsWithAuthChanges++;
    }

    if (!isDeepStrictEqual(
      current.roles,
      previous.roles
    )) {
      report.accountsWithRoleChanges++;
    }

    if (!isDeepStrictEqual(
      current.status,
      previous.status
    )) {
      report.accountsWithStatusChanges++;
    }

    const previousTokens = tokens(previous);

    for (const [token, expires] of currentTokens) {
      if (!previousTokens.has(token)) {
        devices.addedToSource++;

      } else if (!isDeepStrictEqual(
        expires,
        previousTokens.get(token)
      )) {
        devices.expirationChanged++;

      } else {
        devices.unchanged++;
      }
    }

    for (const token of previousTokens.keys()) {
      if (!currentTokens.has(token)) {
        devices.removedFromSource++;
      }
    }
  }

  for (const [uid, previous] of staging) {
    if (!source.has(uid)) {
      report.accountsRemoved++;
      devices.removedFromSource += tokens(previous).size;
    }
  }

  ensure(
    devices.sourceTotal ===
      devices.unchanged +
      devices.expirationChanged +
      devices.addedToSource,

    "SOURCE_TOKEN_COUNT_MISMATCH"
  );

  ensure(
    devices.stagingTotal ===
      devices.unchanged +
      devices.expirationChanged +
      devices.removedFromSource,

    "STAGING_TOKEN_COUNT_MISMATCH"
  );

  report.trustedOnlyDrift =
    report.accountsAdded === 0 &&
    report.accountsRemoved === 0 &&
    report.accountsWithRoleChanges === 0 &&
    report.accountsWithStatusChanges === 0 &&

    AUTH_FIELDS
      .filter(field => field !== "trusted")
      .every(field => report.fields[field] === 0) &&

    report.fields.trusted > 0;

  return report;
}

/* ==========================================
   READ ONLY POSTGRESQL AUDIT
========================================== */

async function main() {
  console.log(
    "[LSP AUTH DRIFT " + VERSION + "] START"
  );

  let client;
  let transaction = false;

  try {
    ensure(
      typeof readSource === "function" &&
      typeof readStaging === "function" &&
      typeof projectCredential === "function" &&
      typeof reconcile === "function",

      "AUTH_REPOSITORY_EXPORTS_MISSING"
    );

    const source = readSource();

    client = await db.getPool().connect();

    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '15s'"
    );

    const staging = await readStaging(client);

    const result = await client.query(`
      SELECT
        uid,
        credential_data,
        authorization_data
      FROM lsp_accounts.credentials
      ORDER BY uid COLLATE "C"
      LIMIT 5001
    `);

    ensure(
      result.rows.length <= 5000,
      "CREDENTIAL_LIMIT_EXCEEDED"
    );

    const candidate = new Map(
      result.rows.map(row => [
        row.uid,
        {
          credential_data: row.credential_data,
          authorization_data: row.authorization_data
        }
      ])
    );

    const drift = analyze(
      source.accounts,
      staging
    );

    const sourceCandidateComparison = reconcile(
      credentials(source.accounts),
      candidate
    );

    const stagingCandidateComparison = reconcile(
      credentials(staging),
      candidate
    );

    await client.query("ROLLBACK");

    transaction = false;

    const sourceStable =
      readSource().digest === source.digest;

    console.log("\n[AUTH DRIFT DIAGNOSTIC REPORT]");

    console.log(JSON.stringify({
      version: VERSION,

      authoritativeSource: "users.json",

      mode: "READ_ONLY",

      drift,

      sourceCandidateComparison,

      stagingCandidateComparison,

      sourceStable,

      safeForTrustedOnlyReconciliation:
        sourceStable &&
        drift.trustedOnlyDrift &&
        sourceCandidateComparison.matched &&
        stagingCandidateComparison.matched,

      credentialValuesLogged: false,
      rawTokensLogged: false,

      databaseRowsModified: false,
      jsonFilesModified: false,

      automaticRepairPerformed: false,
      productionCutover: false,

      status: sourceStable
        ? "PASS_DRIFT_DIAGNOSTICS"
        : "SOURCE_CHANGED_REAUDIT_REQUIRED"

    }, null, 2));

    if (!sourceStable) {
      process.exitCode = 2;
    }

  } catch (error) {
    process.exitCode = 1;

    const code = String(
      error?.code ||
      error?.message ||
      "AUTH_DRIFT_AUDIT_FAILED"
    );

    console.error(
      "[AUTH DRIFT] FAILED",
      /^[A-Z0-9_]{1,100}$/.test(code)
        ? code
        : "AUTH_DRIFT_AUDIT_FAILED"
    );

  } finally {
    if (client) {
      if (transaction) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Discard connection.
        }
      }

      client.release(true);
    }

    await db.close();

    console.log("[LSP DATABASE] POOL CLOSED");
  }
}

main().catch(() => {
  process.exitCode = 1;
  console.error("[AUTH DRIFT] FATAL_ERROR");
});