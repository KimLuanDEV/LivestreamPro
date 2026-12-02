/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.7

   AUTOMATIC POSTGRESQL BACKUP SCHEDULER
   DISTRIBUTED ADVISORY LOCK
   PENDING BACKUP RECOVERY
   SAFE LOCAL RETENTION
   PERSISTENT MONITORING
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const { execFile } = require("node:child_process");
const { promisify } = require("node:util");

const execFileAsync = promisify(execFile);

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const VERSION = "V3.0H.7";

const BACKUP_DIR = backup.BACKUP_DIR;

const STATE_FILE = path.join(
  BACKUP_DIR,
  "scheduler-state.json"
);

const LOCK_ID = 303007;

const INTERVAL_MS = 60 * 60 * 1000;
const RETRY_MS = 5 * 60 * 1000;
const START_DELAY_MS = 30000;

const RETENTION_MS = 48 * 60 * 60 * 1000;

const MIN_LOCAL_BACKUPS = 3;
const MAX_PENDING_PER_RUN = 3;
const MAX_PRUNE_PER_RUN = 3;

const MIN_FREE_BYTES =
  128n * 1024n * 1024n;

const MAX_STATE_BYTES =
  4 * 1024 * 1024;

let schedulerStarted = false;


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

function now() {

  return new Date().toISOString();

}

function errorCode(error) {

  const code = String(

    error?.code ||
    error?.message ||
    "BACKUP_SCHEDULER_ERROR"

  );

  return /^[A-Z0-9_]{1,64}$/.test(code)

    ? code

    : "BACKUP_SCHEDULER_ERROR";

}

function isHash(value) {

  return typeof value === "string" &&
    /^[a-f0-9]{64}$/.test(value);

}


/* ==========================================
   PERSISTENT SCHEDULER STATE
========================================== */

function defaultState() {

  return {

    version: VERSION,

    runs: 0,

    successfulRuns: 0,

    failedRuns: 0,

    consecutiveFailures: 0,

    lastAttemptAt: null,

    lastSuccessAt: null,

    lastFailureAt: null,

    lastError: null,

    lastBackup: null,

    receipts: {}

  };

}


function loadState() {

  let fd;

  try {

    fd = fs.openSync(

      STATE_FILE,

      fs.constants.O_RDONLY |
      (fs.constants.O_NOFOLLOW || 0)

    );

  } catch (error) {

    if (error.code === "ENOENT") {

      return defaultState();

    }

    throw error;

  }

  try {

    const stat = fs.fstatSync(fd);

    ensure(

      stat.isFile() &&
      stat.size <= MAX_STATE_BYTES &&
      (stat.mode & 0o077) === 0,

      "INVALID_SCHEDULER_STATE_FILE"

    );

    const state = JSON.parse(

      fs.readFileSync(fd, "utf8")

    );

    ensure(

      state &&
      state.version === VERSION &&
      state.receipts &&
      typeof state.receipts === "object" &&
      !Array.isArray(state.receipts),

      "INVALID_SCHEDULER_STATE"

    );

    for (const field of [

      "runs",
      "successfulRuns",
      "failedRuns",
      "consecutiveFailures"

    ]) {

      ensure(

        Number.isSafeInteger(state[field]) &&
        state[field] >= 0,

        "INVALID_SCHEDULER_COUNTER"

      );

    }

    for (const [filename, receipt]
      of Object.entries(state.receipts)) {

      ensure(

        backup.BACKUP_PATTERN.test(filename) &&
        receipt &&
        isHash(receipt.sha256) &&
isHash(receipt.databaseFingerprint) &&


(

  (

    receipt.manifestVersion === undefined &&

    receipt.tablesVerified === undefined

  ) ||

  backup.validManifestPair(

    receipt.manifestVersion,

    receipt.tablesVerified

  )

) &&



Number.isFinite(

          Date.parse(receipt.verifiedAt)
        ),

        "INVALID_BACKUP_RECEIPT"

      );

    }

    return state;

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   DURABLE STATE SAVE
========================================== */

function syncDirectory() {

  const fd = fs.openSync(
    BACKUP_DIR,
    "r"
  );

  try {

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}


function saveState(state) {

  const content = Buffer.from(

    JSON.stringify(state, null, 2),

    "utf8"

  );

  ensure(

    content.length <= MAX_STATE_BYTES,

    "SCHEDULER_STATE_TOO_LARGE"

  );

  const temp =

    STATE_FILE + "." +

    crypto.randomUUID() + ".tmp";

  let fd;
  let created = false;

  try {

    fd = fs.openSync(
      temp,
      "wx",
      0o600
    );

    created = true;

    fs.writeFileSync(fd, content);

    fs.fsyncSync(fd);

    fs.closeSync(fd);

    fd = undefined;

    fs.renameSync(temp, STATE_FILE);

    created = false;

    syncDirectory();

  } finally {

    if (fd !== undefined) {

      fs.closeSync(fd);

    }

    if (created) {

      try {

        fs.unlinkSync(temp);

      } catch (error) {

        if (error.code !== "ENOENT") {

          throw error;

        }

      }

    }

  }

}


/* ==========================================
   LOCAL BACKUP INVENTORY
========================================== */

function listBackups() {

  backup.prepareDirectory(false);

  const entries = fs.readdirSync(

    BACKUP_DIR,

    { withFileTypes: true }

  );

  const files = [];

  for (const entry of entries) {

    if (

      !backup.BACKUP_PATTERN.test(
        entry.name
      )

    ) {

      continue;

    }

    ensure(

      entry.isFile() &&
      !entry.isSymbolicLink(),

      "UNSAFE_BACKUP_ENTRY"

    );

    const filename = path.join(

      BACKUP_DIR,
      entry.name

    );

    const stat = fs.lstatSync(filename);

    ensure(

      stat.isFile() &&
      !stat.isSymbolicLink() &&
      (stat.mode & 0o077) === 0 &&
      stat.size > 0 &&
      stat.size <=
        backup.MAX_ENCRYPTED_BYTES,

      "INVALID_LOCAL_BACKUP"

    );

    files.push({

      filename: entry.name,

      bytes: stat.size,

      mtimeMs: stat.mtimeMs,

      ctimeMs: stat.ctimeMs,

      ino: stat.ino,

      dev: stat.dev

    });

  }

  files.sort(

    (a, b) =>

      a.mtimeMs - b.mtimeMs ||

      a.filename.localeCompare(
        b.filename
      )

  );

  return files;

}


/* ==========================================
   SAFE CHILD PROCESS EXECUTION

   Existing verified backup engines.
========================================== */

async function runEngine(
  script,
  args,
  marker,
  signal
) {

  let result;

  try {

    result = await execFileAsync(

      process.execPath,

      [
        path.join(__dirname, script),
        ...args
      ],

      {

        cwd: __dirname,

        encoding: "utf8",

        timeout: 240000,

        maxBuffer: 2 * 1024 * 1024,

        killSignal: "SIGKILL",

        windowsHide: true,

        signal

      }

    );

  } catch (error) {

    const output = String(
      error.stderr || ""
    );

    const match = output.match(

      /FAILED\s+([A-Z0-9_]{1,64})/

    );

    console.error(

      "[BACKUP CHILD FAILED]",

      script,

      match?.[1] || errorCode(error)

    );

/* ==========================================
   CHILD ERROR PROPAGATION V3.0H.7A
========================================== */

const childCode =
  match?.[1] || errorCode(error);

if (childCode === "R2_OBJECT_MISSING") {

  const missing = new Error(
    "R2_OBJECT_MISSING"
  );

  missing.code =
    "R2_OBJECT_MISSING";

  throw missing;

}

const diagnosticLine = output

  .split(/\r?\n/)

  .find(line =>

    line.startsWith(
      "[OFFSITE ERROR DETAILS]"
    )

  );

if (diagnosticLine) {

  console.error(
    diagnosticLine.slice(0, 500)
  );

}

const failure = new Error(
  "BACKUP_CHILD_FAILED"
);

failure.code = "BACKUP_CHILD_FAILED";

throw failure;

  }

  const output = result.stdout;

  const start = output.lastIndexOf(
    marker
  );

  ensure(

    start >= 0,

    "ENGINE_REPORT_MISSING"

  );

  const body = output
    .slice(start + marker.length)
    .trim();

  const end = body.indexOf(
    "\n[LSP DATABASE"
  );

  ensure(

    end >= 0,

    "ENGINE_REPORT_INCOMPLETE"

  );

  const report = JSON.parse(

    body.slice(0, end).trim()

  );

  return report;

}


/* ==========================================
   CREATE ENCRYPTED LOCAL BACKUP
========================================== */

async function createLocalBackup(signal) {

  const stat = fs.statfsSync(

    BACKUP_DIR,

    { bigint: true }

  );

  const freeBytes =
    stat.bavail * stat.bsize;

  ensure(

    freeBytes >= MIN_FREE_BYTES,

    "BACKUP_DISK_SPACE_LOW"

  );

  const report = await runEngine(

    "lsp-pg-backup.js",

    ["--create"],

    "[POSTGRESQL BACKUP REPORT]",

    signal

  );

  ensure(

    report.status ===
      "PASS_LOCAL_BACKUP" &&

    report.backupCreated === true &&

    report.archiveVerified === true &&

    report.encryptionVerified === true &&

    backup.BACKUP_PATTERN.test(
      report.filename
    ) &&

isHash(report.encryptedSha256) &&

isHash(report.databaseFingerprint) &&

backup.validManifestPair(

  report.manifestVersion,

  report.tablesVerified

) &&

report.manifestVersion >=
  backup.minimumManifest(),

"LOCAL_BACKUP_REPORT_INVALID"

  );

  pass("SCHEDULED_LOCAL_BACKUP");

  return report;

}


/* ==========================================
   UPLOAD OR VERIFY OFFSITE BACKUP
========================================== */

async function verifyOffsite(
  filename,
  mode,
  signal
) {

  ensure(

    backup.BACKUP_PATTERN.test(filename),

    "INVALID_BACKUP_FILENAME"

  );

  const report = await runEngine(

    "lsp-pg-offsite-backup.js",

    [mode, filename],

    "[POSTGRESQL OFFSITE BACKUP REPORT]",

    signal

  );

  ensure(

    report.filename === filename &&

    report.status ===
      "PASS_OFFSITE_BACKUP" &&

    report.endToEndIntegrity === true &&

    report.remoteDownloadVerified === true &&

    report.remoteArchiveVerified === true &&

    report.remoteEncryptionVerified === true &&

    report.byteComparisonPassed === true &&

    report.localSha256 ===
      report.remoteSha256 &&

    isHash(report.remoteSha256) &&

isHash(report.databaseFingerprint) &&

backup.validManifestPair(

  report.manifestVersion,

  report.tablesVerified

),

"OFFSITE_REPORT_INVALID"

  );

  return report;

}


function recordReceipt(state, report) {

  state.receipts[report.filename] = {

   sha256: report.remoteSha256,

manifestVersion:
  report.manifestVersion,

tablesVerified:
  report.tablesVerified,

    databaseFingerprint:
      report.databaseFingerprint,

    encryptedBytes:
      report.encryptedBytes,

    verifiedAt: now()

  };

  saveState(state);

}


/* ==========================================
   PENDING BACKUP RECOVERY
========================================== */

/* ==========================================
   SMART PENDING BACKUP RECOVERY V3.0H.7A

   VERIFY FIRST
   UPLOAD ONLY IF OBJECT IS MISSING
   NEVER OVERWRITE EXISTING BACKUP
========================================== */

async function recoverPending(
  state,
  signal,
  assertLock
) {

  const files = listBackups();

  const pending = files.filter(

    file => !Object.hasOwn(

      state.receipts,

      file.filename

    )

  );


  console.log(

    "[RECOVERY] PENDING_BACKUPS",

    pending.length

  );


  let recovered = 0;

  let verifiedExisting = 0;

  let uploadedMissing = 0;


  for (const file of pending.slice(

    0,

    MAX_PENDING_PER_RUN

  )) {

    await assertLock();

    let report;


    /* ======================================
       STEP 1 - VERIFY EXISTING R2 OBJECT
    ====================================== */

    console.log(

      "[RECOVERY] VERIFY_FIRST",

      file.filename

    );


    try {

      report = await verifyOffsite(

        file.filename,

        "--verify",

        signal

      );

      verifiedExisting++;

      console.log(

        "[RECOVERY] EXISTING_REMOTE_VERIFIED",

        file.filename

      );


    } catch (error) {


      /* ====================================
         STEP 2 - CONFIRMED MISSING OBJECT
      ==================================== */

      if (

        errorCode(error) !==
          "R2_OBJECT_MISSING"

      ) {

        console.error(

          "[RECOVERY] VERIFICATION_FAILED",

          errorCode(error)

        );

        throw error;

      }


      console.log(

        "[RECOVERY] REMOTE_OBJECT_MISSING",

        file.filename

      );


      await assertLock();


      /* ====================================
         STEP 3 - CONDITIONAL UPLOAD
      ==================================== */

      report = await verifyOffsite(

        file.filename,

        "--upload",

        signal

      );

      uploadedMissing++;

      console.log(

        "[RECOVERY] MISSING_REMOTE_RECOVERED",

        file.filename

      );

    }


    /* ======================================
       STEP 4 - SAVE VERIFIED RECEIPT
    ====================================== */

    await assertLock();

    recordReceipt(state, report);

    recovered++;

    console.log(

      "[RECOVERY] VERIFIED",

      file.filename

    );

  }


  console.log(

    "[RECOVERY] SUMMARY",

    JSON.stringify({

      pending: pending.length,

      recovered,

      verifiedExisting,

      uploadedMissing,

      remaining:

        pending.length - recovered

    })

  );


  ensure(

    pending.length <=
      MAX_PENDING_PER_RUN,

    "PENDING_BACKLOG_REMAINS"

  );


  return recovered;

}

/* ==========================================
   SAFE LOCAL RETENTION

   DISABLED BY DEFAULT

   Never delete R2 objects.
========================================== */

async function pruneLocalBackups(
  state,
  signal,
  assertLock
) {

  if (

    process.env
      .LSP_PG_BACKUP_PRUNE_ENABLED !==
        "true"

  ) {

    console.log(

      "[RETENTION] LOCAL_PRUNE_DISABLED"

    );

    return 0;

  }

  const files = listBackups();

  const protectedFiles = new Set(

    files.slice(-MIN_LOCAL_BACKUPS)

      .map(file => file.filename)

  );

  let removed = 0;

  for (const file of files) {

    if (
      removed >= MAX_PRUNE_PER_RUN
    ) break;

    if (

      protectedFiles.has(file.filename) ||

      Date.now() - file.mtimeMs <
        RETENTION_MS ||

      !Object.hasOwn(

        state.receipts,

        file.filename

      )

    ) {

      continue;

    }

    const newerVerified = files.filter(

      other =>

        other.mtimeMs > file.mtimeMs &&

        Object.hasOwn(

          state.receipts,

          other.filename

        )

    ).length;

    if (
      newerVerified < MIN_LOCAL_BACKUPS
    ) continue;


    /* Revalidate R2 before deleting local */

    await assertLock();

    const remote = await verifyOffsite(

      file.filename,

      "--verify",

      signal

    );

    ensure(

      remote.remoteSha256 ===

        state.receipts[
          file.filename
        ].sha256,

      "RETENTION_RECEIPT_MISMATCH"

    );

    await assertLock();

    const localPath = path.join(

      BACKUP_DIR,

      file.filename

    );

    const current = fs.lstatSync(
      localPath
    );

    ensure(

      current.isFile() &&

      !current.isSymbolicLink() &&

      current.dev === file.dev &&

      current.ino === file.ino &&

      current.size === file.bytes &&

      current.mtimeMs === file.mtimeMs &&

      current.ctimeMs === file.ctimeMs,

      "RETENTION_FILE_CHANGED"

    );

    fs.unlinkSync(localPath);

    syncDirectory();

    delete state.receipts[
      file.filename
    ];

    saveState(state);

    removed++;

    console.log(

      "[RETENTION] VERIFIED_LOCAL_REMOVED",

      file.filename

    );

  }

  return removed;

}


/* ==========================================
   DISTRIBUTED SCHEDULER LOCK
========================================== */

async function withBackupLock(handler) {

  await db.healthCheck();

  const client = await db
    .getPool()
    .connect();

  const controller =
    new AbortController();

  let locked = false;
  let lost = false;

  let heartbeat;
  let heartbeatJob = null;

  function onLost() {

    lost = true;

    controller.abort();

  }

  client.on("error", onLost);

  async function assertLock() {

    ensure(

      locked && !lost,

      "BACKUP_LOCK_LOST"

    );

    try {

      await client.query("SELECT 1");

    } catch (error) {

      onLost();

      throw error;

    }

    ensure(

      !lost,

      "BACKUP_LOCK_LOST"

    );

  }

  try {

    const result = await client.query(`

      SELECT pg_try_advisory_lock(

        $1::bigint

      ) AS locked

    `, [LOCK_ID]);

    locked = result.rows[0].locked;

    if (!locked) {

      console.log(

        "[SCHEDULER] LOCK_BUSY"

      );

      return {
        skipped: true
      };

    }

    pass("DISTRIBUTED_BACKUP_LOCK");


    heartbeat = setInterval(() => {

      if (
        lost || heartbeatJob
      ) return;

      heartbeatJob = client.query(
        "SELECT 1"
      )

        .catch(onLost)

        .finally(() => {

          heartbeatJob = null;

        });

    }, 10000);

    heartbeat.unref();

    return await handler(

      controller.signal,

      assertLock

    );

  } finally {

    clearInterval(heartbeat);

    if (heartbeatJob) {

      await heartbeatJob;

    }

    if (locked && !lost) {

      try {

        await client.query(`

          SELECT pg_advisory_unlock(
            $1::bigint
          )

        `, [LOCK_ID]);

      } catch {

        onLost();

      }

    }

    /*
       Destroy this dedicated connection.
       Never return a potentially locked
       session to the pool.
    */

    client.release(true);

  }

}


/* ==========================================
   ONE BACKUP CYCLE
========================================== */

async function runOnce() {

  return withBackupLock(

    async (signal, assertLock) => {

      backup.prepareDirectory(true);

      const state = loadState();

      state.runs++;

      state.lastAttemptAt = now();

      saveState(state);

      try {

        const recovered =

          await recoverPending(

            state,

            signal,

            assertLock

          );

        await assertLock();

        const local =

          await createLocalBackup(signal);

        await assertLock();

        const remote = await verifyOffsite(

          local.filename,

          "--upload",

          signal

        );

        ensure(

local.encryptedSha256 ===
  remote.remoteSha256 &&

local.databaseFingerprint ===
  remote.databaseFingerprint &&

local.manifestVersion ===
  remote.manifestVersion &&

local.tablesVerified ===
  remote.tablesVerified,

"SCHEDULED_BACKUP_HASH_MISMATCH"

        );

        await assertLock();

        recordReceipt(state, remote);

        pass("SCHEDULED_OFFSITE_BACKUP");


state.lastBackup = {

  filename: remote.filename,

  manifestVersion:
    remote.manifestVersion,

  tablesVerified:
    remote.tablesVerified,

          encryptedBytes:
            remote.encryptedBytes,

          sha256:
            remote.remoteSha256,

          databaseFingerprint:
            remote.databaseFingerprint,

          verifiedAt: now()

        };

        state.lastSuccessAt = now();

        saveState(state);


        const pruned =

          await pruneLocalBackups(

            state,

            signal,

            assertLock

          );

        await assertLock();

        state.successfulRuns++;

        state.consecutiveFailures = 0;

        state.lastError = null;

        saveState(state);


        const files = listBackups();

        console.log(

          "\n[SCHEDULED BACKUP REPORT]"

        );

        console.log(

          JSON.stringify({

            version: VERSION,

            recoveredPending: recovered,

            newBackup:
              local.filename,

            localBackups:
              files.length,

            localBytes:
              files.reduce(

                (sum, file) =>
                  sum + file.bytes,

                0

              ),

            prunedLocalBackups:
              pruned,

            lastSuccessAt:
              state.lastSuccessAt,

            lastBackup:
              state.lastBackup,

            consecutiveFailures:
              state.consecutiveFailures,

            remoteVerified: true,

            productionCutover: false,

            status:
              "PASS_SCHEDULED_BACKUP"

          }, null, 2)

        );

        return {

          skipped: false,

          success: true

        };

      } catch (error) {

        state.failedRuns++;

        state.consecutiveFailures++;

        state.lastFailureAt = now();

        state.lastError =
          errorCode(error);

        /*
           Do not write state after
           losing the scheduler lock.
        */

        try {

          await assertLock();

          saveState(state);

        } catch {

          console.error(

            "[SCHEDULER] FAILURE_STATE_NOT_SAVED"

          );

        }

        throw error;

      }

    }

  );

}


/* ==========================================
   PERSISTENT MONITORING
========================================== */

function printStatus() {

  const files = listBackups();

  const state = loadState();

  const pending = files.filter(

    file => !Object.hasOwn(

      state.receipts,

      file.filename

    )

  );

  const lastSuccess =
    Date.parse(state.lastSuccessAt);

  const ageMs = Number.isFinite(
    lastSuccess
  )

    ? Math.max(
        0,
        Date.now() - lastSuccess
      )

    : null;

const requiredManifestVersion =
  backup.minimumManifest();

const requiredTables =
  backup.manifestTables(
    requiredManifestVersion
  ).length;

const latestRequiredCoverageVerified =

  backup.validManifestPair(

    state.lastBackup?.manifestVersion,

    state.lastBackup?.tablesVerified

  ) &&

  state.lastBackup.manifestVersion >=
    requiredManifestVersion;

let health = "HEALTHY";

if (

  state.consecutiveFailures > 0 ||

  pending.length > 0 ||

!latestRequiredCoverageVerified

) {

    health = "DEGRADED";

  }

  if (

    ageMs === null ||

    ageMs > 2 * INTERVAL_MS

  ) {

    health = "STALE";

  }

  console.log(

    JSON.stringify({

      version: VERSION,

      enabled:

        process.env
          .LSP_PG_BACKUP_ENABLED ===
            "true",

      health,

      intervalMinutes: 60,

      retryMinutes: 5,

      localRetentionHours: 48,

      localPruneEnabled:

        process.env
          .LSP_PG_BACKUP_PRUNE_ENABLED ===
            "true",

      minimumLocalBackups: 3,

      localBackups: files.length,

      localBytes: files.reduce(

        (sum, file) =>
          sum + file.bytes,

        0

      ),

      pendingBackups: pending.length,

requiredManifestVersion,

requiredTables,

latestRequiredCoverageVerified,

latestExtendedCoverageVerified:

  backup.validManifestPair(

    state.lastBackup?.manifestVersion,

    state.lastBackup?.tablesVerified

  ) &&

  state.lastBackup.manifestVersion >= 2,

latestManifestVersion:
  state.lastBackup?.manifestVersion ?? null,

latestTablesVerified:
  state.lastBackup?.tablesVerified ?? null,


legacyOrUnversionedReceipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === undefined ||

      r.manifestVersion === 1

    ).length,


extendedReceipts:

  Object.values(state.receipts)

    .filter(r =>

   backup.validManifestPair(

  r.manifestVersion,

  r.tablesVerified

) &&

r.manifestVersion >= 2

    ).length,


manifestV2Receipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === 2

    ).length,


manifestV3Receipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === 3

    ).length,

    

  manifestV4Receipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === 4

    ).length,




      manifestV5Receipts:

  Object.values(state.receipts)

    .filter(r =>

     backup.validManifestPair(

  r.manifestVersion,

  r.tablesVerified

) &&

r.manifestVersion === 5

    ).length,



    /* ==========================================
   MANIFEST V6 COVERAGE
========================================== */

manifestV6Receipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === 6 &&

      backup.validManifestPair(

        r.manifestVersion,

        r.tablesVerified

      )

    ).length,


/* ==========================================
   MANIFEST V7 COVERAGE
========================================== */

manifestV7Receipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === 7 &&

      backup.validManifestPair(

        r.manifestVersion,

        r.tablesVerified

      )

    ).length,


    /* ==========================================
   MANIFEST V8 COVERAGE
========================================== */

manifestV8Receipts:

  Object.values(state.receipts)

    .filter(r =>

      r.manifestVersion === 8 &&

      backup.validManifestPair(

        r.manifestVersion,

        r.tablesVerified

      )

    ).length,


manifestV9Receipts:

  Object.values(state.receipts)
    .filter(r =>
      r.manifestVersion === 9 &&
      backup.validManifestPair(
        r.manifestVersion,
        r.tablesVerified
      )
    ).length,

manifestV10Receipts:

  Object.values(state.receipts)
    .filter(r =>
      r.manifestVersion === 10 &&
      backup.validManifestPair(
        r.manifestVersion,
        r.tablesVerified
      )
    ).length,

lastSuccessAgeMinutes:

        ageMs === null

          ? null

          : Math.floor(ageMs / 60000),

      ...state

    }, null, 2)

  );

}


/* ==========================================
   ADVISORY LOCK SELF TEST
========================================== */

async function testLock() {

  await db.healthCheck();

  const pool = db.getPool();

  ensure(

    pool.options.max >= 2,

    "LOCK_TEST_REQUIRES_TWO_CONNECTIONS"

  );

  const a = await pool.connect();

  let b;

  try {

    b = await pool.connect();

    const first = await a.query(`

      SELECT pg_try_advisory_lock(
        $1::bigint
      ) AS locked

    `, [LOCK_ID]);

    ensure(

      first.rows[0].locked === true,

      "BACKUP_LOCK_TEST_BUSY"

    );

    pass("FIRST_LOCK_ACQUIRED");

    const second = await b.query(`

      SELECT pg_try_advisory_lock(
        $1::bigint
      ) AS locked

    `, [LOCK_ID]);

    ensure(

      second.rows[0].locked === false,

      "CONCURRENT_LOCK_NOT_REJECTED"

    );

    pass("CONCURRENT_LOCK_REJECTED");

    await a.query(`

      SELECT pg_advisory_unlock(
        $1::bigint
      )

    `, [LOCK_ID]);

    const third = await b.query(`

      SELECT pg_try_advisory_lock(
        $1::bigint
      ) AS locked

    `, [LOCK_ID]);

    ensure(

      third.rows[0].locked === true,

      "LOCK_REACQUIRE_FAILED"

    );

    pass("LOCK_RELEASE_AND_REACQUIRE");

  } finally {

    a.release(true);

    b?.release(true);

  }

}


/* ==========================================
   AUTOMATIC SCHEDULER

   Runs child process instead of blocking
   the production event loop.
========================================== */

function start() {

  if (

    schedulerStarted ||

    process.env.LSP_PG_BACKUP_ENABLED !==
      "true"

  ) {

    return;

  }

  schedulerStarted = true;

  console.log(

    "[PG BACKUP SCHEDULER] ENABLED",

    {

      intervalMinutes: 60,

      retryMinutes: 5,

      localPrune:

        process.env
          .LSP_PG_BACKUP_PRUNE_ENABLED ===
            "true"

    }

  );


  function schedule(delay) {

    const timer = setTimeout(

      tick,

      delay

    );

    timer.unref();

  }


  async function tick() {

    let success = false;

    try {

      const result = await execFileAsync(

        process.execPath,

        [__filename, "--once"],

        {

          cwd: __dirname,

          encoding: "utf8",

          timeout: 45 * 60 * 1000,

          maxBuffer: 2 * 1024 * 1024,

          killSignal: "SIGKILL",

          windowsHide: true

        }

      );

      success = result.stdout.includes(

        "[SCHEDULER] CYCLE_SUCCESS"

      );

      console.log(

        "[PG BACKUP SCHEDULER]",

        success
          ? "CYCLE_SUCCESS"
          : "CYCLE_UNCONFIRMED"

      );

    } catch (error) {

      console.error(

        "[PG BACKUP SCHEDULER] CYCLE_FAILED",

        errorCode(error)

      );

    } finally {

      schedule(

        success
          ? INTERVAL_MS
          : RETRY_MS

      );

    }

  }

  schedule(START_DELAY_MS);

}


/* ==========================================
   CLI
========================================== */

async function main() {

  const mode = process.argv[2];

  console.log(

    "\n[LSP DATABASE V3.0H.7] START"

  );

  console.log("[MODE]", mode);

  try {

    if (mode === "--status") {

      printStatus();

    } else if (mode === "--once") {

      const result = await runOnce();

      if (result.skipped) {

        process.exitCode = 2;

        console.log(

          "[SCHEDULER] CYCLE_SKIPPED"

        );

      } else {

        console.log(

          "[SCHEDULER] CYCLE_SUCCESS"

        );

      }

    } else if (mode === "--test-lock") {

      await testLock();

      console.log(

        "[SCHEDULER] LOCK_TEST_PASS"

      );

    } else {

      throw new Error(

        "INVALID_SCHEDULER_COMMAND"

      );

    }

  } catch (error) {

    process.exitCode = 1;

    console.error(

      "[LSP DATABASE V3.0H.7] FAILED",

      errorCode(error)

    );

  } finally {

    try {

      await db.close();

      console.log(

        "[LSP DATABASE] POOL CLOSED"

      );

    } catch {

      process.exitCode = 1;

    }

  }

}

module.exports = {

  VERSION,

  start

};

if (require.main === module) {

  main();

}