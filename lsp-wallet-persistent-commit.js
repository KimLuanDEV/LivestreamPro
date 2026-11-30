"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.3

   CONTROLLED PERSISTENT WALLET COMMIT

   AUTHORITATIVE SNAPSHOT RECONCILIATION
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const {
  execFileSync
} = require("node:child_process");

const {
  isDeepStrictEqual: equal
} = require("node:util");

const {
  S3Client,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const db = require("./lsp-database");

const backup = require("./lsp-pg-backup");

const wallet = require("./lsp-wallet-delta-sync");

const counter = require("./lsp-wallet-counter-audit");

const {
  readSource,
  readDatabase,
  verifyOpeningLedger,
  verifyTombstones
} = require("./lsp-wallet-drift-audit");


/* ==========================================
   PINNED FINANCIAL APPROVAL
========================================== */

const VERSION = "V3.0I.4C.3G.4D.3";

const APPROVAL =
  "APPROVE_AUTHORITATIVE_SNAPSHOT";

const REQUEST_ID =
  "migration-reconcile-v3-profile-delta";

const DATA_DIR =
  "/opt/render/project/data";

const SOURCE_HASH =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const PLAN_HASH =
  "52beac6141444fcb26b0fd426b31065eda6bf436d3487e629e5f37ed42136e3f";

const BASELINE =
  "29c3f08c34c1be248a5ef985abd67e8d647e7b80314223aea9886c9583f04101";

const JOURNAL = path.join(

  DATA_DIR,

  "wallet-migration-v3-commit-journal.json"

);

const PG_BACKUP = Object.freeze({

  filename:
    "lsp-pg-2026-11-30T12-33-27-153Z-cc416a1ed703e8604961e57ed6fb7a33.lspenc",

  sha256:
    "675ae0436fa4c0a90081950736d31986bd2ed51c7fd90da75279eca7d980e007",

  bytes: 2606636

});

const JSON_BACKUP = Object.freeze({

  filename:
    "hourly-2026-11-30T12-39-29-831Z.lspbak",

  sha256:
    "3b1876b5e0eb1418ffc9ec7284e4fcdd187c59c4ccb84bcb90ee79519a347e3e",

  bytes: 157903

});

const CRITICAL_FILES = [

  "users.json",

  "withdraw_requests.json",

  "social_posts.json",

  "wheel8_user_history.json"

];

let maintenancePid = null;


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

function serialize(value) {

  return JSON.stringify(

    value,

    (_, item) =>

      typeof item === "bigint"
        ? item.toString()
        : item,

    2

  );

}

function runNode(filename, args = []) {

  execFileSync(

    process.execPath,

    [
      path.join(__dirname, filename),
      ...args
    ],

    {

      stdio: "inherit",

      timeout: 120000,

      shell: false

    }

  );

}

function pinnedSource() {

  const source = readSource();

  ensure(

    source.digest === SOURCE_HASH &&

    source.accounts.size === 47,

    "SOURCE_CHANGED_REAUDIT_REQUIRED"

  );

  return source;

}


/* ==========================================
   DATABASE TARGET GUARD
========================================== */

function expectedDatabase() {

  const host =
    process.env.LSP_WALLET_EXPECTED_DB_HOST;

  const database =
    process.env.LSP_WALLET_EXPECTED_DB_NAME;

  ensure(

    host && database &&
    process.env.LSP_DATABASE_URL,

    "EXPECTED_DATABASE_IDENTITY_REQUIRED"

  );

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname === host &&

    decodeURIComponent(
      url.pathname.slice(1)
    ) === database &&

    !/^lsp_restore/i.test(database),

    "UNEXPECTED_DATABASE_TARGET"

  );

  return { host, database };

}

async function verifyDatabaseTarget(client) {

  const expected = expectedDatabase();

  const result = await client.query(`

    SELECT

      current_database() AS database,

      current_setting(
        'server_version_num'
      )::integer AS version,

      COALESCE(
        (
          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ),
        false
      ) AS tls

  `);

  const row = result.rows[0];

  ensure(

    row.database === expected.database &&

    Math.floor(row.version / 10000) === 18 &&

    row.tls === true,

    "CONNECTED_DATABASE_IDENTITY_MISMATCH"

  );

  pass("EXPECTED_DATABASE_TARGET");

}


/* ==========================================
   EXCLUSIVE MAINTENANCE GUARD
========================================== */

async function assertMaintenance() {

  const readOnlyVerification =
    process.argv[2] === "--verify";

  let restrictedProcesses = 0;

  ensure(

    process.env.LSP_WALLET_WRITERS_STOPPED ===
      "ALL_OTHER_WRITERS_STOPPED",

    "OPERATOR_WRITER_CONFIRMATION_REQUIRED"

  );

  ensure(

    process.platform === "linux" &&

    typeof process.getuid === "function",

    "LINUX_PROCESS_GUARD_REQUIRED"

  );

  const port = Number(
    process.env.PORT || 10000
  );

  const response = await fetch(

    "http://127.0.0.1:" +
    port +
    "/__lsp_wallet_migration_guard",

    {

      redirect: "error",

      signal: AbortSignal.timeout(3000)

    }

  );

  ensure(

    response.ok,

    "EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

  const guard = await response.json();

  ensure(

    guard.mode ===
      "WALLET_MIGRATION_EXCLUSIVE" &&

    Number.isSafeInteger(guard.pid) &&

    guard.pid > 0 &&

    guard.pid !== process.pid,

    "INVALID_MAINTENANCE_PROCESS"

  );

  const proc = "/proc/" + guard.pid;

  const args = fs.readFileSync(

    proc + "/cmdline",

    "utf8"

  ).split("\0").filter(Boolean);

  const cwd = fs.readlinkSync(
    proc + "/cwd"
  );

  ensure(

    args.length === 2 &&

    path.resolve(cwd, args[1]) ===

      path.join(
        __dirname,
        "lsp-wallet-maintenance.js"
      ),

    "UNEXPECTED_MAINTENANCE_COMMAND"

  );

  if (maintenancePid === null) {

    maintenancePid = guard.pid;

  }

  ensure(

    maintenancePid === guard.pid,

    "MAINTENANCE_PROCESS_RESTARTED"

  );


  /* Detect other same-user Node processes. */

  const ownUid = process.getuid();

  const allowed = new Set([

    process.pid,

    maintenancePid

  ]);

  for (const name of fs.readdirSync("/proc")) {

    if (!/^[0-9]+$/.test(name)) continue;

    const pid = Number(name);

    if (allowed.has(pid)) continue;

    const base = "/proc/" + pid;

    try {

      const stat = fs.statSync(base);

      if (stat.uid !== ownUid) continue;

      const executable =
        fs.readlinkSync(base + "/exe");

      const executableName =
        path.basename(executable);

      ensure(

        !/^node(?:js)?(?: \(deleted\))?$/
          .test(executableName),

        "OTHER_NODE_PROCESS_ACTIVE"

      );

} catch (error) {

  /* Process exited during inspection */

  if (

    error.code === "ENOENT" ||

    error.code === "ESRCH"

  ) {

    continue;

  }


  /* ======================================
     RESTRICTED PROCESS COMPATIBILITY

     READ-ONLY VERIFICATION ONLY
     NEVER BYPASS FINANCIAL COMMIT GUARD
  ====================================== */

  if (

    readOnlyVerification &&

    error.syscall === "readlink" &&

    (
      error.code === "EACCES" ||
      error.code === "EPERM"
    )

  ) {

    let processName = "";

    try {

      processName = fs.readFileSync(

        base + "/comm",

        "utf8"

      ).trim();

    } catch {

      throw error;

    }

    if (processName === "portdetectorv2") {

      restrictedProcesses++;

      console.warn(

        "[GUARD] RESTRICTED_PROCESS_READ_ONLY",

        JSON.stringify({

          pid,

          processName,

          reason: error.code,

          executableVerified: false,

          writePermissionGranted: false

        })

      );

      continue;

    }

  }


  /* Unknown processes remain blocked */

  throw error;

}

  }

pass("EXCLUSIVE_MAINTENANCE_PROCESS");

if (restrictedProcesses === 0) {

  pass("NO_OTHER_LOCAL_NODE_PROCESS");

} else {

  console.warn(

    "[GUARD] LOCAL_PROCESS_SCAN_PARTIAL_READ_ONLY",

    JSON.stringify({

      restrictedProcesses,

      otherNodeProcessesDetected: 0,

      completeProcessVerification: false,

      verificationOnly: true,

      financialCommitAllowed: false

    })

  );

}
}


/* ==========================================
   VERIFY CRITICAL SOURCE FILES
========================================== */

function readBoundedFile(filename) {

  const fd = fs.openSync(

    filename,

    fs.constants.O_RDONLY |

    fs.constants.O_NOFOLLOW

  );

  try {

    const before = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(

      before.isFile() &&

      before.size > 0n &&

      before.size <= 67108864n,

      "UNSAFE_SOURCE_FILE"

    );

    const bytes = fs.readFileSync(fd);

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(filename, {
      bigint: true
    });

    const fields = [

      "dev",

      "ino",

      "size",

      "mtimeNs",

      "ctimeNs"

    ];

    ensure(

      fields.every(key =>

        before[key] === after[key] &&

        after[key] === current[key]

      ) &&

      bytes.length === Number(before.size),

      "SOURCE_FILE_CHANGED_DURING_READ"

    );

    return bytes;

  } finally {

    fs.closeSync(fd);

  }

}

function fileHash(filename) {

  const bytes = readBoundedFile(filename);

  try {

    return sha256(bytes);

  } finally {

    bytes.fill(0);

  }

}

function verifySourceFiles(hashes) {

  pinnedSource();

  for (const name of CRITICAL_FILES) {

    ensure(

      fileHash(
        path.join(DATA_DIR, name)
      ) === hashes[name],

      "CRITICAL_SOURCE_FILE_CHANGED"

    );

  }

  ensure(

    !fs.existsSync(

      path.join(
        DATA_DIR,
        "lsp_pg_orders.json"
      )

    ),

    "NEW_PAYMENT_ORDER_FILE_REVIEW_REQUIRED"

  );

  pass("CRITICAL_JSON_SOURCE_STABILITY");

}


/* ==========================================
   DOWNLOAD PINNED JSON BACKUP FROM R2
========================================== */

async function downloadJsonBackup() {

  const env = process.env;

  ensure(

    env.LSP_R2_BACKUP_ENABLED === "true" &&

    /^[a-f0-9]{32}$/i.test(
      env.LSP_R2_BACKUP_ACCOUNT_ID || ""
    ) &&

    env.LSP_R2_BACKUP_BUCKET &&

    env.LSP_R2_BACKUP_ACCESS_KEY_ID &&

    env.LSP_R2_BACKUP_SECRET_ACCESS_KEY,

    "R2_CONFIGURATION_INVALID"

  );

  const client = new S3Client({

    region: "auto",

    endpoint:

      "https://" +

      env.LSP_R2_BACKUP_ACCOUNT_ID +

      ".r2.cloudflarestorage.com",

    credentials: {

      accessKeyId:
        env.LSP_R2_BACKUP_ACCESS_KEY_ID,

      secretAccessKey:
        env.LSP_R2_BACKUP_SECRET_ACCESS_KEY

    },

    forcePathStyle: true,

    maxAttempts: 2,

    requestChecksumCalculation:
      "WHEN_REQUIRED",

    responseChecksumValidation:
      "WHEN_REQUIRED"

  });

  const signal = AbortSignal.timeout(30000);

  let body;
  let abortBody;

  try {

    const result = await client.send(

      new GetObjectCommand({

        Bucket: env.LSP_R2_BACKUP_BUCKET,

        Key:

          "livestreampro/database/" +

          JSON_BACKUP.filename

      }),

      { abortSignal: signal }

    );

    body = result.Body;

    abortBody = () => body?.destroy?.();

    signal.addEventListener(

      "abort",

      abortBody,

      { once: true }

    );

    signal.throwIfAborted();

    ensure(

      result.ContentLength ===
        JSON_BACKUP.bytes &&

      result.Metadata?.sha256 ===
        JSON_BACKUP.sha256,

      "JSON_REMOTE_METADATA_MISMATCH"

    );

    const chunks = [];

    let total = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

      total += chunk.length;

      ensure(

        total <= JSON_BACKUP.bytes,

        "JSON_REMOTE_DOWNLOAD_LIMIT"

      );

      chunks.push(Buffer.from(chunk));

    }

    signal.throwIfAborted();

    const bytes = Buffer.concat(
      chunks,
      total
    );

    ensure(

      bytes.length === JSON_BACKUP.bytes &&

      sha256(bytes) === JSON_BACKUP.sha256,

      "JSON_REMOTE_BACKUP_HASH_MISMATCH"

    );

    pass("PINNED_JSON_R2_BACKUP_VERIFIED");

    return bytes;

  } finally {

    if (abortBody) {

      signal.removeEventListener(
        "abort",
        abortBody
      );

    }

    body?.destroy?.();

    client.destroy();

  }

}


/* ==========================================
   VERIFY BOTH PRE-COMMIT BACKUPS
========================================== */

async function verifyBackups() {

  const pgPath = path.join(

    backup.BACKUP_DIR,

    PG_BACKUP.filename

  );

  const pgBytes = readBoundedFile(pgPath);

  ensure(

    pgBytes.length === PG_BACKUP.bytes &&

    sha256(pgBytes) === PG_BACKUP.sha256,

    "PINNED_PG_BACKUP_HASH_MISMATCH"

  );

  pass("PINNED_POSTGRESQL_BACKUP");

  runNode(

    "lsp-pg-offsite-backup.js",

    ["--verify", PG_BACKUP.filename]

  );

  pass("POSTGRESQL_OFFSITE_REVERIFIED");


  const remote = await downloadJsonBackup();

  const temp = fs.mkdtempSync(

    "/dev/shm/lsp-wallet-precommit-"

  );

  fs.chmodSync(temp, 0o700);

  try {

    const archive = path.join(
      temp,
      "source.lspbak"
    );

    const restored = path.join(
      temp,
      "restored"
    );

    fs.writeFileSync(

      archive,

      remote,

      { flag: "wx", mode: 0o600 }

    );

    runNode(

      "security-database.js",

      ["extract", archive, restored]

    );

    const hashes = {};

    for (const name of CRITICAL_FILES) {

      hashes[name] = fileHash(

        path.join(restored, name)

      );

      ensure(

        hashes[name] === fileHash(

          path.join(DATA_DIR, name)

        ),

        "RESTORED_CRITICAL_FILE_MISMATCH"

      );

      pass("RECOVERED_FILE_" + name);

    }

    ensure(

      hashes["users.json"] === SOURCE_HASH,

      "RESTORED_USERS_SNAPSHOT_MISMATCH"

    );

    verifySourceFiles(hashes);

    pass("JSON_R2_RECOVERY_REVERIFIED");

    return hashes;

  } finally {

    fs.rmSync(temp, {

      recursive: true,

      force: true

    });

  }

}


/* ==========================================
   SESSION ADVISORY LOCKS

   Acquire before starting transaction.
========================================== */

async function acquireSessionLocks(client) {

  for (const id of [303001, 303007]) {

    const result = await client.query(`

      SELECT pg_try_advisory_lock(
        $1::bigint
      ) AS locked

    `, [id]);

    ensure(

      result.rows[0].locked === true,

      "MIGRATION_OR_BACKUP_LOCK_BUSY"

    );

  }

  pass("MIGRATION_BACKUP_SESSION_LOCKS");

}


/* ==========================================
   DURABLE PRE-COMMIT JOURNAL
========================================== */

function fingerprintRecord(result) {

  return {

    databaseFingerprint:
      result.databaseFingerprint,

    tables: result.tables

  };

}

function saveJournal(journal) {

  const fd = fs.openSync(

    JOURNAL,

    fs.constants.O_WRONLY |

    fs.constants.O_CREAT |

    fs.constants.O_EXCL |

    fs.constants.O_NOFOLLOW,

    0o600

  );

  try {

    fs.writeFileSync(
      fd,
      serialize(journal),
      "utf8"
    );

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

  pass("DURABLE_PRECOMMIT_JOURNAL");

  console.log(

    "[JOURNAL SHA256]",

    fileHash(JOURNAL)

  );

}

function loadJournal() {

  const stat = fs.lstatSync(JOURNAL);

  ensure(

    stat.isFile() &&

    !stat.isSymbolicLink() &&

    (stat.mode & 0o077) === 0 &&

    stat.size <= 1024 * 1024,

    "UNSAFE_COMMIT_JOURNAL"

  );

  const journal = JSON.parse(

    fs.readFileSync(JOURNAL, "utf8")

  );

  ensure(

    journal.version === VERSION &&

    journal.requestId === REQUEST_ID &&

    journal.sourceHash === SOURCE_HASH &&

    journal.planHash === PLAN_HASH &&

    journal.before?.databaseFingerprint ===
      BASELINE,

    "COMMIT_JOURNAL_IDENTITY_MISMATCH"

  );

  for (const state of [

    journal.before,

    journal.after

  ]) {

    ensure(

      Array.isArray(state.tables) &&

      state.tables.length === 18 &&

      sha256(

        JSON.stringify(state.tables)

      ) === state.databaseFingerprint,

      "COMMIT_JOURNAL_DIGEST_MISMATCH"

    );

  }

  wallet.verifyOtherTables(

    journal.before,

    journal.after

  );

  return journal;

}


/* ==========================================
   POST-COMMIT INDEPENDENT VERIFICATION
========================================== */

async function verifyCommitted(
  client,
  journal
) {

  await client.query(

    "BEGIN ISOLATION LEVEL " +

    "REPEATABLE READ READ ONLY"

  );

  try {

    await wallet.configureTransaction(
      client
    );

    const actual =

      await backup.fingerprint(client, 5);

    if (

      actual.databaseFingerprint ===

        journal.before.databaseFingerprint &&

      equal(actual.tables, journal.before.tables)

    ) {

      throw new Error(

        "COMMIT_NOT_APPLIED_DO_NOT_RETRY"

      );

    }

    ensure(

      actual.databaseFingerprint ===

        journal.after.databaseFingerprint &&

      equal(actual.tables, journal.after.tables),

      "COMMIT_STATE_UNKNOWN_REVIEW_REQUIRED"

    );

    pass("COMMITTED_18_TABLE_FINGERPRINT");

    wallet.verifyOtherTables(

      journal.before,

      actual

    );

    const source = pinnedSource();

    const totals = await wallet.verifyWallets(

      client,

      source

    );

    await wallet.verifyCounterSchema(client);

    await verifyTombstones(client);

    ensure(

      equal(

        await wallet.protectedFingerprint(
          client
        ),

        journal.protectedFingerprint

      ),

      "COMMITTED_PROTECTED_DATA_MISMATCH"

    );

    verifySourceFiles(journal.sourceFiles);

    await assertMaintenance();

    return {

      manifestVersion: 5,

      tablesVerified: 18,

      databaseFingerprint:
        actual.databaseFingerprint,

      sourceSnapshotSha256: SOURCE_HASH,

      adjustmentPlanSha256: PLAN_HASH,

      walletsVerified: 47,

      openingLedgerRecords: 47,

      adjustmentLedgerRecords: 3,

      counterAuditRecords: 4,

      financialTotals: totals,

      other14TablesUnchanged: true,

      openingLedgerPreserved: true,

      sourceStable: true,

      historicalEvidenceStatus: "INCOMPLETE",

      financialCauseVerified: false,

      transactionCoverageComplete: false,

      synchronizationCommitted: true,

      jsonFilesModified: false,

      postCommitBackupVerified: false,

      postCommitRestoreVerified: false,

      productionCutover: false,

      status: "PASS_PERSISTENT_WALLET_COMMIT"

    };

  } finally {

    await client.query("ROLLBACK");

  }

}


/* ==========================================
   CONTROLLED COMMIT ENGINE
========================================== */

async function main() {

  const mode = process.argv[2];

  let client;

  let transaction = false;

  let commitAttempted = false;

  let commitAcknowledged = false;

  try {

    ensure(

      [
        "--preflight",
        "--commit",
        "--verify"
      ].includes(mode),

      "INVALID_COMMIT_ENGINE_MODE"

    );

    ensure(

      backup.CURRENT_MANIFEST === 5 &&

      backup.minimumManifest() === 5,

      "MANIFEST_V5_REQUIRED"

    );

    if (mode === "--commit") {

      ensure(

        process.argv[3] === APPROVAL,

        "EXPLICIT_FINANCIAL_APPROVAL_REQUIRED"

      );

    }

    expectedDatabase();

    await assertMaintenance();


    /* Verify-only path never writes rows. */

    if (mode === "--verify") {

      const journal = loadJournal();

      client = await db.getPool().connect();

      await acquireSessionLocks(client);

      await verifyDatabaseTarget(client);

      const result = await verifyCommitted(

        client,

        journal

      );

      console.log(serialize({

        version: VERSION,

        mode,

        ...result

      }));

      return;

    }


    /* Never reapply after a previous attempt. */

    ensure(

      !fs.existsSync(JOURNAL),

      "PREVIOUS_COMMIT_ATTEMPT_EXISTS"

    );

    pinnedSource();

    pass("PINNED_FINANCIAL_SOURCE");


    /* ======================================
       PRE-COMMIT BACKUP VERIFICATION
    ====================================== */

    const sourceFiles = await verifyBackups();

    runNode(

      "lsp-tombstone-integrity.js",

      ["--verify"]

    );

    await assertMaintenance();

    verifySourceFiles(sourceFiles);


    /* ======================================
       BEGIN CONTROLLED TRANSACTION
    ====================================== */

    client = await db.getPool().connect();

    await acquireSessionLocks(client);

    await verifyDatabaseTarget(client);

    await client.query(

      mode === "--preflight"

        ? "BEGIN ISOLATION LEVEL " +
          "REPEATABLE READ READ ONLY"

        : "BEGIN ISOLATION LEVEL " +
          "REPEATABLE READ READ WRITE"

    );

    transaction = true;

    await wallet.configureTransaction(
      client
    );

    if (mode === "--commit") {

      await wallet.acquireLocks(client);

    }

    const before =

      await backup.fingerprint(client, 5);

    ensure(

      before.tables.length === 18 &&

      before.databaseFingerprint === BASELINE,

      "PRECOMMIT_DATABASE_BASELINE_CHANGED"

    );

    pass("PINNED_18_TABLE_BASELINE");

    await wallet.verifyWriteGuards(client);

    await wallet.verifyCounterSchema(client);

    await counter.assertTableEmpty(client);

    const source = pinnedSource();

    const pg = await readDatabase(client);

    verifyOpeningLedger(source, pg);

    await verifyTombstones(client);

    const approved = wallet.buildPlan(

      source,

      pg

    );

    const planHash = wallet.fingerprintPlan(

      approved.plan

    );

    ensure(

      approved.plan.length === 4 &&

      planHash === PLAN_HASH,

      "APPROVED_FINANCIAL_PLAN_CHANGED"

    );

    pass("EXACT_APPROVED_PLAN_HASH");


    /* ======================================
       PREFLIGHT STOPS WITHOUT WRITING
    ====================================== */

    if (mode === "--preflight") {

      verifySourceFiles(sourceFiles);

      await assertMaintenance();

      await client.query("ROLLBACK");

      transaction = false;

      console.log(serialize({

        version: VERSION,

        mode,

        sourceSnapshotSha256: SOURCE_HASH,

        adjustmentPlanSha256: PLAN_HASH,

        databaseFingerprint: BASELINE,

        wallets: 47,

        affectedWallets: 4,

        backupVerified: true,

        localMaintenanceVerified: true,

        databaseRowsModified: false,

        synchronizationCommitted: false,

        productionCutover: false,

        status: "PASS_CONTROLLED_COMMIT_PREFLIGHT"

      }));

      return;

    }


    /* ======================================
       APPLY EXACT APPROVED WALLET PLAN
    ====================================== */

    const protectedBefore =

      await wallet.protectedFingerprint(
        client
      );

    await wallet.createCounterAudit(client);

    const counts = await wallet.updateWallets(

      client,

      approved.plan

    );

    const counterResult =

      await counter.applyApprovedCounters(

        client,

        {

          mode: "APPROVED_SNAPSHOT_COMMIT",

          approval: APPROVAL,

          sourceHash: SOURCE_HASH,

          planHash: PLAN_HASH,

          baseline: BASELINE

        }

      );

    const totals = await wallet.verifyWallets(

      client,

      source

    );

    const ledger = await wallet.verifyLedger(

      client,

      source,

      approved.plan

    );

    await wallet.verifyCounters(

      client,

      approved.plan

    );

    ensure(

      counterResult.records === 4 &&

      equal(

        protectedBefore,

        await wallet.protectedFingerprint(
          client
        )

      ),

      "PROTECTED_FINANCIAL_DATA_CHANGED"

    );

    pass("ORIGINAL_PROTECTED_DATA_PRESERVED");

    await verifyTombstones(client);

    await wallet.verifyCounterSchema(client);

    const after =

      await backup.fingerprint(client, 5);

    wallet.verifyOtherTables(before, after);

    pass("ATOMIC_FINANCIAL_TRANSACTION_VERIFIED");


    /* ======================================
       WRITE RECOVERY JOURNAL BEFORE COMMIT
    ====================================== */

    verifySourceFiles(sourceFiles);

    await assertMaintenance();

    const journal = {

      version: VERSION,

      requestId: REQUEST_ID,

      createdAt: new Date().toISOString(),

      approval: APPROVAL,

      sourceHash: SOURCE_HASH,

      planHash: PLAN_HASH,

      sourceFiles,

      before: fingerprintRecord(before),

      after: fingerprintRecord(after),

      protectedFingerprint:
        protectedBefore,

      pgBackup: PG_BACKUP,

      jsonBackup: JSON_BACKUP,

      evidenceStatus: "incomplete",

      financialCauseVerified: false

    };

    saveJournal(journal);


    /* Final gates immediately before COMMIT */

    await assertMaintenance();

    verifySourceFiles(sourceFiles);

    console.log(

      "[COMMIT EXPECTED FINGERPRINT]",

      after.databaseFingerprint

    );

    commitAttempted = true;


    /* ======================================
       THE ONLY PERMANENT FINANCIAL COMMIT
    ====================================== */

    const result = await client.query(
      "COMMIT"
    );

    transaction = false;

    ensure(

      result.command === "COMMIT",

      "COMMIT_ACKNOWLEDGEMENT_INVALID"

    );

    commitAcknowledged = true;

    pass("ATOMIC_WALLET_COMMIT_ACKNOWLEDGED");


    /* ======================================
       VERIFY COMMITTED DATA
    ====================================== */

    const persisted = await verifyCommitted(

      client,

      loadJournal()

    );

    console.log(

      "\n[PERSISTENT WALLET COMMIT REPORT]"

    );

    console.log(serialize({

      version: VERSION,

      mode,

      counts,

      ledger,

      counterAudit: counterResult,

      verifiedBeforeCommit: totals,

      ...persisted

    }));

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error?.code ||

      error?.message ||

      "WALLET_COMMIT_FAILED"

    );

    console.error(

      "[WALLET COMMIT] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "WALLET_COMMIT_FAILED"

    );

    if (commitAttempted) {

      console.error(

        commitAcknowledged

          ? "[COMMIT] COMMITTED_REVERIFY_REQUIRED"

          : "[COMMIT] OUTCOME_UNKNOWN"

      );

      console.error(

        "[COMMIT] RUN --verify; DO NOT RETRY"

      );

    }

  } finally {

    if (client) {

      if (transaction) {

        try {

          await client.query("ROLLBACK");

        } catch {

          console.error(

            "[COMMIT] ROLLBACK_UNCONFIRMED"

          );

        }

      }

      // Destroy connection and release
      // all session-level advisory locks.

      client.release(true);

    }

    await db.close();

  }

}

main().catch(() => {

  process.exitCode = 1;

  console.error(

    "[WALLET COMMIT] FATAL_ERROR"

  );

});