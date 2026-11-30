"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.6

   PRODUCTION RUNTIME SCHEMA COMMIT

   EXCLUSIVE MAINTENANCE ONLY
   NO APPLICATION RUNTIME ACTIVATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const backup = require("./lsp-pg-backup");
const policy = require("./lsp-pg-manifest-v6");
const registry = require("./lsp-migration-baseline");
const schema = require("./lsp-runtime-schema");
const db = require("./lsp-database");

const VERSION = "V3.0I.4C.3G.4D.10B.6";

const APPROVAL =
  "APPROVE_PRODUCTION_RUNTIME_SCHEMA_V6";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";
const DATABASE = "livestreampro";

const DATA_DIR = "/opt/render/project/data";

const JOURNAL = path.join(
  DATA_DIR,
  "runtime-schema-v6-commit-journal.json"
);

const BASELINE_V5 =
  policy.OPENING_BASELINE.historicalFingerprint;

const BASELINE_V6 =
  policy.OPENING_BASELINE.databaseFingerprint;

const SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";


/* ==========================================
   PIN VERIFIED PRECOMMIT BACKUP
========================================== */

const PRECOMMIT_BACKUP = Object.freeze({

  filename:
    "lsp-pg-2026-11-30T18-36-01-513Z-222515a97b08d23bbbd14d1fb5bf0345.lspenc",

  sha256:
    "8306b3f078803dbfc11ef21a04ac3bc065c1078c144ad8da128a2b689af29463",

  encryptedBytes: 5089797,

  manifestVersion: 5,

  tablesVerified: 18,

  databaseFingerprint: BASELINE_V5

});


function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);
    error.code = code;

    throw error;

  }

}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   PRODUCTION CONFIGURATION GUARD
========================================== */

function validateEnvironment() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname === HOST &&

    decodeURIComponent(url.pathname.slice(1)) ===
      DATABASE,

    "INVALID_PRODUCTION_TARGET"

  );

  assert.equal(backup.CURRENT_MANIFEST, 6);

  assert.equal(

    registry.ACTIVE_REVISION,

    "GAME_RECONCILIATION"

  );

  assert.equal(

    registry.getBaseline(18),

    BASELINE_V5

  );

  ensure(

    [5, 6].includes(backup.minimumManifest()),

    "INVALID_REQUIRED_MANIFEST"

  );

}


/* ==========================================
   VERIFY EXISTING PRODUCTION BACKUP

   LOCAL + CLOUDFLARE R2
   NO NEW UPLOAD
========================================== */

function verifyPrecommitBackup() {

  let output;

  try {

    output = execFileSync(

      process.execPath,

      [

        path.join(
          __dirname,
          "lsp-pg-offsite-backup.js"
        ),

        "--verify",

        PRECOMMIT_BACKUP.filename

      ],

      {

        cwd: __dirname,

        encoding: "utf8",

        timeout: 240000,

        maxBuffer: 2 * 1024 * 1024,

        killSignal: "SIGKILL"

      }

    );

  } catch {

    throw new Error(
      "PRECOMMIT_OFFSITE_BACKUP_VERIFY_FAILED"
    );

  }

  const marker =
    "[POSTGRESQL OFFSITE BACKUP REPORT]";

  const start = output.lastIndexOf(marker);

  ensure(

    start >= 0,

    "PRECOMMIT_BACKUP_REPORT_MISSING"

  );

  const body = output
    .slice(start + marker.length)
    .trim();

  const end = body.indexOf("\n[LSP DATABASE");

  ensure(

    end >= 0,

    "PRECOMMIT_BACKUP_REPORT_INCOMPLETE"

  );

  const report = JSON.parse(
    body.slice(0, end).trim()
  );

  ensure(

    report.status === "PASS_OFFSITE_BACKUP" &&

    report.filename === PRECOMMIT_BACKUP.filename &&

    report.localSha256 === PRECOMMIT_BACKUP.sha256 &&

    report.remoteSha256 === PRECOMMIT_BACKUP.sha256 &&

    report.encryptedBytes ===
      PRECOMMIT_BACKUP.encryptedBytes &&

    report.databaseFingerprint === BASELINE_V5 &&

    report.manifestVersion === 5 &&

    report.tablesVerified === 18 &&

    report.endToEndIntegrity === true &&

    report.remoteArchiveVerified === true &&

    report.remoteEncryptionVerified === true &&

    report.byteComparisonPassed === true,

    "PRECOMMIT_BACKUP_INTEGRITY_FAILED"

  );

  pass("PINNED_PRODUCTION_V5_BACKUP_VERIFIED");
  pass("PRECOMMIT_R2_EXACT_BYTES_VERIFIED");

}


/* ==========================================
   DURABLE COMMIT INTENT JOURNAL

   NEVER OVERWRITE EXISTING JOURNAL
========================================== */

function assertJournalAbsent() {

  try {

    fs.lstatSync(JOURNAL);

    ensure(false, "COMMIT_JOURNAL_ALREADY_EXISTS");

  } catch (error) {

    if (error.code !== "ENOENT") {
      throw error;
    }

  }

}

function writeJournal(record) {

  const raw = Buffer.from(

    JSON.stringify(record, null, 2) + "\n",

    "utf8"

  );

  ensure(

    raw.length <= 65536,

    "COMMIT_JOURNAL_TOO_LARGE"

  );

  const fd = fs.openSync(

    JOURNAL,

    "wx",

    0o600

  );

  try {

    fs.writeFileSync(fd, raw);

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  const dir = fs.openSync(DATA_DIR, "r");

  try {

    fs.fsyncSync(dir);

  } finally {

    fs.closeSync(dir);

  }

  const digest = backup.sha256(raw);

  const check = readJournal();

  assert.equal(check.digest, digest);

  assert.deepEqual(check.record, record);

  pass("DURABLE_COMMIT_INTENT_JOURNAL");

  return digest;

}


function readJournal() {

  const fd = fs.openSync(

    JOURNAL,

    fs.constants.O_RDONLY |
      (fs.constants.O_NOFOLLOW || 0)

  );

  try {

    const stat = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(

      stat.isFile() &&

      (stat.mode & 0o077n) === 0n &&

      stat.size > 0n &&

      stat.size <= 65536n,

      "INVALID_COMMIT_JOURNAL"

    );

    const raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(JOURNAL, {
      bigint: true
    });

    ensure(

      ["dev", "ino", "size", "mtimeNs", "ctimeNs"]

        .every(field =>

          stat[field] === after[field] &&

          after[field] === current[field]

        ),

      "COMMIT_JOURNAL_CHANGED"

    );

    return {

      record: JSON.parse(raw.toString("utf8")),

      digest: backup.sha256(raw)

    };

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   TRANSACTION CONFIGURATION
========================================== */

async function configureTransaction(client) {

  await client.query(

    "SET LOCAL TIME ZONE 'UTC'"

  );

  await client.query(

    "SET LOCAL statement_timeout = '60s'"

  );

  await client.query(

    "SET LOCAL lock_timeout = '5s'"

  );

  await client.query(

    "SET LOCAL idle_in_transaction_session_timeout = '120s'"

  );

}


/* ==========================================
   VALIDATE JOURNAL
========================================== */

function validateJournal(record) {

  assert.equal(record.version, VERSION);

  assert.equal(record.approval, APPROVAL);

  assert.equal(record.targetDatabase, DATABASE);

  assert.equal(

    record.classification,

    "runtime_schema_opening_migration"

  );

  assert.equal(record.sourceSha256, SOURCE_SHA);

  assert.equal(

    record.before.databaseFingerprint,

    BASELINE_V5

  );

  assert.equal(

    record.after.databaseFingerprint,

    BASELINE_V6

  );

  assert.equal(record.before.tables.length, 18);

  assert.equal(record.after.tables.length, 22);

  assert.equal(

    backup.sha256(

      JSON.stringify(record.before.tables)

    ),

    BASELINE_V5

  );

  assert.equal(

    backup.sha256(

      JSON.stringify(record.after.tables)

    ),

    BASELINE_V6

  );

  assert.deepEqual(

    record.before.tables,

    record.after.tables.slice(0, 18)

  );

  assert.deepEqual(

    record.precommitBackup,

    PRECOMMIT_BACKUP

  );

  assert.equal(record.runtimeActivated, false);

  assert.equal(record.productionCutover, false);

}


/* ==========================================
   INDEPENDENT POSTCOMMIT VERIFICATION

   READ ONLY
========================================== */

async function verifyCommitted() {

  const pid = await schema.maintenanceGuard();

  assert.equal(

    schema.sourceFingerprint(),

    SOURCE_SHA

  );

  const journal = readJournal();

  validateJournal(journal.record);

  const client = await db.getPool().connect();

  let full;

  try {

    await schema.verifyIdentity(client);

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    await configureTransaction(client);

    const inventory =

      await backup.selectBackupManifest(client);

    ensure(

      inventory === 6,

      "RUNTIME_SCHEMA_NOT_COMMITTED"

    );

    full = await schema.verifyOpening(client);

    assert.deepEqual(

      full.tables,

      journal.record.after.tables

    );

    assert.equal(

      full.databaseFingerprint,

      BASELINE_V6

    );

    const historical = await backup.fingerprintPrefix(

      client,

      5

    );

    assert.equal(

      historical.databaseFingerprint,

      BASELINE_V5

    );

    assert.equal(

      historical.inventoryTablesVerified,

      22

    );

    assert.deepEqual(

      historical.tables,

      journal.record.before.tables

    );

    await client.query("ROLLBACK");

  } finally {

    client.release(true);

  }

  assert.equal(

    schema.sourceFingerprint(),

    SOURCE_SHA

  );

  assert.equal(

    await schema.maintenanceGuard(),

    pid

  );

  pass("INDEPENDENT_PRODUCTION_V6_VERIFIED");

  pass("HISTORICAL_V5_PREFIX_PRESERVED");

  pass("AUTHORITATIVE_JSON_UNCHANGED");

  console.log(
    "\n[PRODUCTION RUNTIME SCHEMA COMMIT REPORT]"
  );

  console.log(JSON.stringify({

    version: VERSION,

    targetDatabase: DATABASE,

    journalFile: JOURNAL,

    journalSha256: journal.digest,

    manifestVersion: 6,

    tablesVerified: full.tables.length,

    historicalTables: 18,

    runtimeTables: 4,

    runtimeWallets: 47,

    walletMismatches: 0,

    beforeFingerprint: BASELINE_V5,

    afterFingerprint:
      full.databaseFingerprint,

    runtimeTableDigests:
      full.tables.slice(18),

    sourceSha256: SOURCE_SHA,

    precommitBackup: PRECOMMIT_BACKUP,

    historicalBaselinesPreserved: true,

    independentCommitVerified: true,

    runtimeSchemaCommitted: true,

    runtimeFinancialTransactions: 0,

    publicAccessRestricted: true,

    completeProcessVerification: false,

    runtimeWriterRoleProvisioned: false,

    runtimeRepositoryIntegrated: false,

    runtimeWalletAuthorityActivated: false,

    minimumRequiredManifest:
      backup.minimumManifest(),

    jsonFilesModified: false,

    historicalFinancialEvidenceStatus:
      "INCOMPLETE",

    productionCutover: false,

    status:

      "PASS_PRODUCTION_RUNTIME_SCHEMA_COMMIT"

  }, null, 2));

}


/* ==========================================
   PRODUCTION SCHEMA COMMIT
========================================== */

async function commitSchema() {

  assert.equal(backup.minimumManifest(), 5);

  assertJournalAbsent();

  const pid = await schema.maintenanceGuard();

  const sourceBefore =
    schema.sourceFingerprint();

  assert.equal(sourceBefore, SOURCE_SHA);

  pass("EXCLUSIVE_MAINTENANCE_VERIFIED");

  pass("AUTHORITATIVE_JSON_BASELINE_VERIFIED");

  verifyPrecommitBackup();

  const client = await db.getPool().connect();

  let commitAttempted = false;

  try {

    await schema.verifyIdentity(client);

    await client.query(

      "BEGIN ISOLATION LEVEL READ COMMITTED"

    );

    await configureTransaction(client);

    await client.query(

      "SET LOCAL synchronous_commit = on"

    );

    await schema.lockMigration(client);

    assertJournalAbsent();

    const before =

      await schema.verifyHistorical(client);

    pass("PRODUCTION_V5_BASELINE_VERIFIED");

    await schema.createRuntimeSchema(client);

    await schema.seedRuntimeWallets(client);

    const after =

      await schema.verifyOpening(client);

    assert.deepEqual(

      after.tables.slice(0, 18),

      before.tables

    );

    assert.equal(

      after.databaseFingerprint,

      BASELINE_V6

    );

    assert.equal(

      schema.sourceFingerprint(),

      sourceBefore

    );

    assert.equal(

      await schema.maintenanceGuard(),

      pid

    );

    const record = {

      version: VERSION,

      requestId: "runtime-schema-v6-opening",

      approval: APPROVAL,

      classification:

        "runtime_schema_opening_migration",

      targetDatabase: DATABASE,

      createdAt: new Date().toISOString(),

      sourceSha256: sourceBefore,

      before,

      after,

      precommitBackup: PRECOMMIT_BACKUP,

      runtimeActivated: false,

      productionCutover: false

    };

    validateJournal(record);

    const digest = writeJournal(record);

    console.log(

      "[COMMIT JOURNAL SHA256]",

      digest

    );

    assert.equal(

      schema.sourceFingerprint(),

      sourceBefore

    );

    assert.equal(

      await schema.maintenanceGuard(),

      pid

    );

    commitAttempted = true;

    await client.query("COMMIT");

    pass("PRODUCTION_RUNTIME_SCHEMA_COMMITTED");

  } catch (error) {

    if (!commitAttempted) {

      await client.query("ROLLBACK")

        .catch(() => {});

    } else {

      console.error(

        "[WARNING] COMMIT_OUTCOME_REQUIRES_VERIFICATION"

      );

    }

    throw error;

  } finally {

    client.release(true);

  }

  await verifyCommitted();

}


/* ==========================================
   CLI
========================================== */

async function main() {

  validateEnvironment();

  try {

    if (

      process.argv.length === 4 &&

      process.argv[2] === "--commit" &&

      process.argv[3] === APPROVAL

    ) {

      await commitSchema();

      return;

    }

    if (

      process.argv.length === 3 &&

      process.argv[2] === "--verify"

    ) {

      await verifyCommitted();

      return;

    }

    throw new Error("INVALID_MODE_OR_APPROVAL");

  } finally {

    await db.close();

  }

}

main().catch(error => {

  process.exitCode = 1;

  console.error(

    "[RUNTIME SCHEMA COMMIT] FAILED",

    error.code || error.message || "UNKNOWN"

  );

});
