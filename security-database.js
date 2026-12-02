"use strict";

/* ==========================================
   LIVESTREAM PRO
   DATABASE SECURITY & BACKUP V1.1
   RECOVERY & OFFSITE BACKUP
========================================== */

const fs = require("fs");
const fsp = fs.promises;
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");

const { promisify } = require("util");

const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

const DATA_DIR = "/opt/render/project/data";

const BACKUP_DIR = path.join(
  DATA_DIR,
  "security-backups"
);

const BACKUP_INTERVAL = 60 * 60 * 1000;

const MAX_HOURLY = 24;
const MAX_DAILY = 30;

const MAX_SOURCE_BYTES = 64 * 1024 * 1024;

const BACKUP_MAGIC = Buffer.from("LSPDB1");

const MAX_ENCRYPTED_BYTES =
  MAX_SOURCE_BYTES * 2;

const REQUIRED_FILES = [
  "users.json"
];

const BACKUP_FILES = [
  "users.json",
  "withdraw_requests.json",
  "lsp_pg_orders.json",
  "transfer_auto_settings.json",
  "market_booths.json",
  "inbox.json",
  "social_posts.json",
  "live_state.json",
  "wheel8_user_history.json",
  "wheel8_round_count.json",
  "wheel8_history.json",
  "dtp_round_count.json",
  "dtp_history.json",
  "time_race_round_count.json",
  "time_race_history.json"
];

const ARRAY_FILES = new Set([
  "withdraw_requests.json",
  "social_posts.json",
  "wheel8_history.json",
  "dtp_history.json",
  "time_race_history.json"
]);

let backupKey = null;
let backupTimer = null;
let backupRunning = false;

let lastManualBackup = 0;

const stats = {
  startedAt: Date.now(),
  lastBackupAt: null,
  lastBackupSize: 0,
  lastVerifiedAt: null,
  successfulBackups: 0,
  failedBackups: 0,
  integrityFailures: 0,
  lastError: null
};


/* ==========================================
   DATABASE ENCRYPTION KEY
========================================== */

function initializeKey() {

  const secret = String(
    process.env.LSP_DATABASE_BACKUP_KEY || ""
  );

  if (!/^[a-f0-9]{64}$/i.test(secret)) {

    throw new Error(
      "LSP_DATABASE_BACKUP_KEY must be 64 hexadecimal characters"
    );

  }

  backupKey = Buffer.from(secret, "hex");

}


/* ==========================================
   SHA-256 CHECKSUM
========================================== */

function checksum(buffer) {

  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");

}


/* ==========================================
   VIETNAM DATE
========================================== */

function getVietnamDay() {

  return new Date(
    Date.now() + 7 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);

}


/* ==========================================
   VALIDATE DATABASE
========================================== */

function validateJSON(filename, raw) {

  const data = JSON.parse(
    raw.toString("utf8")
  );

  if (ARRAY_FILES.has(filename)) {

    if (!Array.isArray(data)) {
      throw new Error(
        `Invalid array database: ${filename}`
      );
    }

  } else {

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {

      throw new Error(
        `Invalid object database: ${filename}`
      );

    }

  }

  return data;

}


/* ==========================================
   CAPTURE DATABASE SNAPSHOT

   Synchronous capture prevents other callbacks
   in the same Node.js process from writing
   between these reads.
========================================== */

function captureSnapshot() {

  const sqlAuthority =
    process.env.LSP_WALLET_AUTHORITY === "POSTGRESQL";

  const files = [];

  let totalBytes = 0;

for (const filename of BACKUP_FILES) {

  if (
    sqlAuthority &&
    filename === "users.json"
  ) continue;

    const fullPath = path.join(
      DATA_DIR,
      filename
    );

    let info;

    try {

      info = fs.lstatSync(fullPath);

    } catch (error) {

      if (
        error.code === "ENOENT" &&
        !REQUIRED_FILES.includes(filename)
      ) {
        continue;
      }

      throw error;

    }

    if (!info.isFile() || info.isSymbolicLink()) {

      throw new Error(
        `Invalid database file: ${filename}`
      );

    }

    totalBytes += info.size;

    if (totalBytes > MAX_SOURCE_BYTES) {

      throw new Error(
        "Database exceeds backup size limit"
      );

    }

    const raw = fs.readFileSync(fullPath);

    totalBytes += raw.length - info.size;

    if (totalBytes > MAX_SOURCE_BYTES) {

      throw new Error(
        "Database exceeds backup size limit"
      );

    }

    try {

      validateJSON(filename, raw);

    } catch {

      stats.integrityFailures++;

      throw new Error(
        `JSON integrity check failed: ${filename}`
      );

    }

    files.push({

      name: filename,

      size: raw.length,

      sha256: checksum(raw),

      content: raw.toString("base64")

    });

  }

  if (!files.length) {

    throw new Error(
      "No database files found"
    );

  }

  return {

    version: sqlAuthority ? "1.1.0" : "1.0.0",

    createdAt: Date.now(),

    vietnamDay: getVietnamDay(),

    files

  };

}


/* ==========================================
   AES-256-GCM ENCRYPTION
========================================== */

function encryptBackup(buffer) {

  if (!backupKey) {
    throw new Error("Backup key unavailable");
  }

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    backupKey,
    iv
  );

  cipher.setAAD(BACKUP_MAGIC);

  const encrypted = Buffer.concat([

    cipher.update(buffer),

    cipher.final()

  ]);

  const tag = cipher.getAuthTag();

  return Buffer.concat([

    BACKUP_MAGIC,

    iv,

    tag,

    encrypted

  ]);

}


/* ==========================================
   BACKUP DECRYPTION
========================================== */

function decryptBackup(buffer) {

  const headerLength =
    BACKUP_MAGIC.length;

  const ivStart = headerLength;
  const ivEnd = ivStart + 12;

  const tagStart = ivEnd;
  const tagEnd = tagStart + 16;

  if (
    buffer.length <= tagEnd ||
    !buffer.subarray(0, headerLength)
      .equals(BACKUP_MAGIC)
  ) {

    throw new Error(
      "Invalid backup format"
    );

  }

  const iv = buffer.subarray(
    ivStart,
    ivEnd
  );

  const tag = buffer.subarray(
    tagStart,
    tagEnd
  );

  const encrypted =
    buffer.subarray(tagEnd);

  const decipher = crypto.createDecipheriv(

    "aes-256-gcm",

    backupKey,

    iv

  );

  decipher.setAAD(BACKUP_MAGIC);

  decipher.setAuthTag(tag);

  return Buffer.concat([

    decipher.update(encrypted),

    decipher.final()

  ]);

}


/* ==========================================
   ATOMIC BACKUP WRITING
========================================== */

async function atomicWrite(filename, buffer) {

  const tempFile =
    filename +
    "." +
    crypto.randomUUID() +
    ".tmp";

  let handle;

  try {

    handle = await fsp.open(
      tempFile,
      "wx",
      0o600
    );

    await handle.writeFile(buffer);

    await handle.sync();

    await handle.close();

    handle = null;

    await fsp.rename(
      tempFile,
      filename
    );

    // Persist directory metadata on Linux.

    const directory = await fsp.open(
      path.dirname(filename),
      "r"
    );

    try {

      await directory.sync();

    } finally {

      await directory.close();

    }

  } finally {

    if (handle) {

      await handle.close().catch(() => {});

    }

    await fsp.unlink(tempFile)
      .catch(() => {});

  }

}


/* ==========================================
   VERIFY ENCRYPTED BACKUP
========================================== */

/* ==========================================
   VERIFY ENCRYPTED BACKUP V1.1
========================================== */

async function verifyBackup(filename) {

  const info = await fsp.lstat(filename);

  if (
    !info.isFile() ||
    info.size > MAX_ENCRYPTED_BYTES
  ) {

    throw new Error(
      "Invalid backup file or size"
    );

  }

  const encrypted =
    await fsp.readFile(filename);

  if (encrypted.length > MAX_ENCRYPTED_BYTES) {

    throw new Error(
      "Backup too large"
    );

  }

  const compressed =
    decryptBackup(encrypted);

  const raw = await gunzip(compressed, {

    maxOutputLength:
      MAX_SOURCE_BYTES * 2

  });

  const snapshot = JSON.parse(
    raw.toString("utf8")
  );

  if (

    !["1.0.0", "1.1.0"].includes(snapshot.version) ||

    !Array.isArray(snapshot.files) ||

    snapshot.files.length === 0 ||

    snapshot.files.length > BACKUP_FILES.length ||

    !Number.isSafeInteger(snapshot.createdAt) ||

    snapshot.createdAt <= 0

  ) {

    throw new Error(
      "Invalid backup manifest"
    );

  }

  const names = new Set();

  let totalBytes = 0;

  for (const item of snapshot.files) {

    if (

      !item ||

      typeof item.content !== "string" ||

      !Number.isSafeInteger(item.size) ||

      item.size < 0 ||

      !BACKUP_FILES.includes(item.name) ||

      names.has(item.name)

    ) {

      throw new Error(
        "Invalid backup file entry"
      );

    }

    names.add(item.name);

    const content = Buffer.from(

      item.content,

      "base64"

    );

    if (

      content.length !== item.size ||

      checksum(content) !== item.sha256

    ) {

      throw new Error(
        `Checksum mismatch: ${item.name}`
      );

    }

    totalBytes += content.length;

    if (totalBytes > MAX_SOURCE_BYTES) {

      throw new Error(
        "Snapshot exceeds size limit"
      );

    }

    validateJSON(
      item.name,
      content
    );

  }

if (
  snapshot.version === "1.1.0" &&
  names.has("users.json")
) {
  throw new Error(
    "Invalid SQL-era backup: users.json"
  );
}

for (const required of (
  snapshot.version === "1.0.0"
    ? REQUIRED_FILES
    : []
)) {

    if (!names.has(required)) {

      throw new Error(
        `Missing required database: ${required}`
      );

    }

  }

  return snapshot;

}


/* ==========================================
   LIVESTREAM PRO
   OFFSITE BACKUP ENGINE V1.1
   CLOUDFLARE R2 PRIVATE STORAGE
========================================== */

const offsite = {

  status: "DISABLED",

  successfulUploads: 0,

  failedUploads: 0,

  lastVerifiedAt: null,

  lastObject: null,

  lastError: null

};

let r2 = null;

let r2Commands = null;

const R2_PREFIX =
  "livestreampro/database/";

const backupNamePattern =
  /^(?:hourly-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z|daily-\d{4}-\d{2}-\d{2})\.lspbak$/;


/* ==========================================
   INITIALIZE PRIVATE R2 CONNECTION
========================================== */

function initOffsite() {

  if (
    process.env.LSP_R2_BACKUP_ENABLED !== "true"
  ) {

    return;

  }

  try {

    const account =
      process.env.LSP_R2_BACKUP_ACCOUNT_ID || "";

    const bucket =
      process.env.LSP_R2_BACKUP_BUCKET || "";

    const accessKeyId =
      process.env.LSP_R2_BACKUP_ACCESS_KEY_ID || "";

    const secretAccessKey =
      process.env.LSP_R2_BACKUP_SECRET_ACCESS_KEY || "";

    if (

      !/^[a-f0-9]{32}$/i.test(account) ||

      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||

      !accessKeyId ||

      !secretAccessKey

    ) {

      throw new Error(
        "Invalid R2 backup configuration"
      );

    }

    r2Commands =
      require("@aws-sdk/client-s3");

    r2 = new r2Commands.S3Client({

      region: "auto",

      endpoint:
        `https://${account}.r2.cloudflarestorage.com`,

      credentials: {

        accessKeyId,

        secretAccessKey

      },

      forcePathStyle: true,

      maxAttempts: 2,

      requestChecksumCalculation:
        "WHEN_REQUIRED",

      responseChecksumValidation:
        "WHEN_REQUIRED"

    });

    offsite.status = "WAITING";

    console.log(
      "[DATABASE OFFSITE] R2 configured"
    );

  } catch (error) {

    offsite.status = "DEGRADED";

    offsite.lastError =
      "R2 configuration or SDK unavailable";

    console.error(
      "[DATABASE OFFSITE] Configuration failed"
    );

  }

}


/* ==========================================
   PERSISTENT UPLOAD RECEIPT
========================================== */

function receiptPath(filename) {

  return path.join(

    BACKUP_DIR,

    filename + ".r2-ok"

  );

}


/* ==========================================
   UPLOAD AND VERIFY ENCRYPTED BACKUP
========================================== */

async function uploadVerifiedBackup(filename) {

  if (!backupNamePattern.test(filename)) {

    throw new Error(
      "Invalid backup name"
    );

  }

  const local = path.join(
    BACKUP_DIR,
    filename
  );

  /* VERIFY LOCAL BACKUP FIRST */

  await verifyBackup(local);

  const bytes =
    await fsp.readFile(local);

  if (bytes.length > MAX_ENCRYPTED_BYTES) {

    throw new Error(
      "Backup too large"
    );

  }

  const digest = checksum(bytes);

  const Bucket =
    process.env.LSP_R2_BACKUP_BUCKET;

  const Key =
    R2_PREFIX + filename;

  const {

    PutObjectCommand,

    GetObjectCommand

  } = r2Commands;


  /* UPLOAD WITHOUT OVERWRITING */

  try {

    await r2.send(

      new PutObjectCommand({

        Bucket,

        Key,

        Body: bytes,

        ContentLength: bytes.length,

        ContentType:
          "application/octet-stream",

        IfNoneMatch: "*",

        Metadata: {

          sha256: digest

        }

      }),

      {

        abortSignal:
          AbortSignal.timeout(15000)

      }

    );

  } catch (error) {

    // Existing object: verify its content
    // instead of overwriting it.

const status =
  error.$metadata?.httpStatusCode;

const alreadyExists =
  status === 412;

const objectLocked =
  status === 409 &&
  (
    error.name === "ObjectLockedByBucketPolicy" ||
    error.Code === "ObjectLockedByBucketPolicy"
  );

if (!alreadyExists && !objectLocked) {

  throw error;

}

  }


  /* DOWNLOAD AND VERIFY R2 COPY */

  const signal =
    AbortSignal.timeout(15000);

  const result = await r2.send(

    new GetObjectCommand({

      Bucket,

      Key

    }),

    {

      abortSignal: signal

    }

  );

  const hash =
    crypto.createHash("sha256");

  let count = 0;

  const abortBody = () =>
    result.Body?.destroy?.();

  signal.addEventListener(

    "abort",

    abortBody,

    { once: true }

  );

  try {

    if (

      signal.aborted ||

      result.ContentLength !== bytes.length

    ) {

      throw new Error(
        "R2 size mismatch"
      );

    }

    for await (const chunk of result.Body) {

      if (signal.aborted) {

        throw new Error(
          "R2 verification timed out"
        );

      }

      count += chunk.length;

      if (count > bytes.length) {

        throw new Error(
          "R2 size mismatch"
        );

      }

      hash.update(chunk);

    }

    if (

      signal.aborted ||

      count !== bytes.length ||

      hash.digest("hex") !== digest

    ) {

      throw new Error(
        "R2 checksum mismatch"
      );

    }

  } finally {

    signal.removeEventListener(
      "abort",
      abortBody
    );

    result.Body?.destroy?.();

  }


  /* SAVE VERIFIED RECEIPT */

  await atomicWrite(

    receiptPath(filename),

    Buffer.from(digest)

  );


  /* UPDATE OFFSITE STATISTICS */

  offsite.successfulUploads++;

  offsite.lastVerifiedAt =
    Date.now();

  offsite.lastObject = Key;

  console.log(

    "[DATABASE OFFSITE] VERIFIED",

    filename

  );

}


/* ==========================================
   OFFSITE SYNCHRONIZATION
========================================== */

async function syncOffsite(currentName) {

  if (!r2) return;

  try {

    const entries = await fsp.readdir(

      BACKUP_DIR,

      { withFileTypes: true }

    );

    const pending = entries

      .filter(entry =>

        entry.isFile() &&

        backupNamePattern.test(entry.name) &&

        entry.name !== currentName &&

        !fs.existsSync(
          receiptPath(entry.name)
        )

      )

      .map(entry => entry.name)

      .sort()

      .reverse();

    offsite.status = "SYNCING";

    let failed = false;

    // Current backup first.
    // Retry one older backup per run.

    const queue = [

      currentName,

      ...pending.slice(0, 1)

    ];

    for (const name of queue) {

      try {

        await uploadVerifiedBackup(name);

      } catch (error) {

        failed = true;

        offsite.failedUploads++;

        offsite.lastError =
          "R2 upload or readback verification failed";

        console.error(

          "[DATABASE OFFSITE] FAILED",

          name,

          String(error.name || "Error"),

          error.$metadata?.httpStatusCode || ""

        );

        if (name === currentName) {

          break;

        }

      }

    }

    offsite.status = failed

      ? "DEGRADED"

      : "ACTIVE";

    if (!failed) {

      offsite.lastError = null;

    }

  } catch (error) {

    offsite.failedUploads++;

    offsite.status = "DEGRADED";

    offsite.lastError =
      "R2 synchronization failed";

  }

}

/* ==========================================
   BACKUP ROTATION
========================================== */

async function rotateBackups(prefix, limit) {

  const entries = await fsp.readdir(
    BACKUP_DIR,
    { withFileTypes: true }
  );

  const files = entries

    .filter(entry =>
      entry.isFile() &&
      entry.name.startsWith(prefix) &&
      entry.name.endsWith(".lspbak")
    )

    .map(entry => entry.name)

    .sort()

    .reverse();

for (const filename of files.slice(limit)) {

  await fsp.unlink(

    path.join(BACKUP_DIR, filename)

  );

  await fsp.unlink(

    receiptPath(filename)

  ).catch(() => {});

}

}


/* ==========================================
   CREATE DATABASE BACKUP
========================================== */

async function createBackup(reason = "automatic") {

  if (!backupKey) {

    return {
      ok: false,
      error: "BACKUP_NOT_CONFIGURED"
    };

  }

  if (backupRunning) {

    return {
      ok: false,
      error: "BACKUP_BUSY"
    };

  }

  if (reason === "manual") {

    if (
      Date.now() - lastManualBackup <
      5 * 60 * 1000
    ) {

      return {
        ok: false,
        error: "BACKUP_RATE_LIMIT"
      };

    }

    lastManualBackup = Date.now();

  }

  backupRunning = true;

  try {

    await fsp.mkdir(BACKUP_DIR, {

      recursive: true,

      mode: 0o700

    });

    /* CAPTURE CURRENT DATABASE */

    const snapshot = captureSnapshot();

    const raw = Buffer.from(
      JSON.stringify(snapshot),
      "utf8"
    );

    /* COMPRESS DATA */

    const compressed = await gzip(raw, {
      level: 6
    });

    /* ENCRYPT DATA */

    const encrypted =
      encryptBackup(compressed);

    const timestamp = new Date(
      snapshot.createdAt
    ).toISOString().replace(/[:.]/g, "-");

    const hourlyName =
      `hourly-${timestamp}.lspbak`;

    const hourlyPath = path.join(
      BACKUP_DIR,
      hourlyName
    );

    await atomicWrite(
      hourlyPath,
      encrypted
    );

    /* VERIFY BACKUP BEFORE ROTATION */

    try {

      await verifyBackup(hourlyPath);

    } catch (error) {

      stats.integrityFailures++;

      await fsp.unlink(hourlyPath)
        .catch(() => {});

      throw error;

    }

    /* DAILY BACKUP */

    const dailyPath = path.join(

      BACKUP_DIR,

      `daily-${snapshot.vietnamDay}.lspbak`

    );

    // Keep the first successful snapshot
    // of each Vietnam calendar day.

    if (!fs.existsSync(dailyPath)) {

      await atomicWrite(
        dailyPath,
        encrypted
      );

      await verifyBackup(dailyPath);

    }


    /* ==========================================
   OFFSITE BACKUP SYNCHRONIZATION
========================================== */

await syncOffsite(hourlyName);


    /* REMOVE OLD BACKUPS */

    await rotateBackups(
      "hourly-",
      MAX_HOURLY
    );

    await rotateBackups(
      "daily-",
      MAX_DAILY
    );

    stats.successfulBackups++;

    stats.lastBackupAt = Date.now();

    stats.lastVerifiedAt = Date.now();

    stats.lastBackupSize =
      encrypted.length;

    stats.lastError = null;

    console.log("[DATABASE BACKUP] SUCCESS", {

      reason,

      files: snapshot.files.length,

      bytes: encrypted.length

    });

return {

  ok: true,

  filename: hourlyName,

  files: snapshot.files.length,

  size: encrypted.length,

  createdAt: snapshot.createdAt,

  offsite: {

    ...offsite

  }

};

  } catch (error) {

    stats.failedBackups++;

    stats.lastError =
      String(error.message).slice(0, 300);

    console.error(

      "[DATABASE BACKUP] FAILED",

      stats.lastError

    );

    return {

      ok: false,

      error: "BACKUP_FAILED"

    };

  } finally {

    backupRunning = false;

  }

}


/* ==========================================
   DATABASE STORAGE STATISTICS
========================================== */

async function getStats() {

  let hourlyBackups = 0;
  let dailyBackups = 0;
  let backupBytes = 0;

  let latestSavedAt = null;

  const recentBackups = [];

  try {

    const entries = await fsp.readdir(
      BACKUP_DIR,
      { withFileTypes: true }
    );

    for (const entry of entries) {

      if (
        !entry.isFile() ||
        !entry.name.endsWith(".lspbak")
      ) {
        continue;
      }

      const info = await fsp.stat(
        path.join(BACKUP_DIR, entry.name)
      );

      backupBytes += info.size;

      if (entry.name.startsWith("hourly-")) {
        hourlyBackups++;
      }

      if (entry.name.startsWith("daily-")) {
        dailyBackups++;
      }

      latestSavedAt = Math.max(
        latestSavedAt || 0,
        info.mtimeMs
      );

      recentBackups.push({

        name: entry.name,

        size: info.size,

        createdAt: info.mtimeMs

      });

    }

  } catch (error) {

    if (error.code !== "ENOENT") {
      throw error;
    }

  }

  recentBackups.sort(
    (a, b) => b.createdAt - a.createdAt
  );

  let storage = null;

  try {

    const disk = await fsp.statfs(DATA_DIR);

    const total =
      disk.blocks * disk.bsize;

    const free =
      disk.bavail * disk.bsize;

    const used =
      (disk.blocks - disk.bfree) *
      disk.bsize;

    storage = {

      totalBytes: total,

      freeBytes: free,

      usedBytes: used,

      usedPercent: total > 0

        ? Number(
            (used / total * 100).toFixed(2)
          )

        : 0

    };

  } catch {

    // Storage statistics are optional.

  }

return {

  version: "1.1.0",

  offsite: {

    ...offsite

  },

  status: !backupKey

      ? "NOT_CONFIGURED"

      : backupRunning

        ? "BACKING_UP"

        : stats.lastError

          ? "DEGRADED"

          : stats.lastVerifiedAt

            ? "ACTIVE"

            : "WAITING_FOR_BACKUP",

    encryption: "AES-256-GCM",

    compression: "GZIP",

    checksum: "SHA-256",

    intervalMinutes:
      BACKUP_INTERVAL / 60000,

    hourlyRetention: MAX_HOURLY,

    dailyRetention: MAX_DAILY,

    hourlyBackups,

    dailyBackups,

    totalBackups:
      hourlyBackups + dailyBackups,

    backupBytes,

    latestSavedAt,

    backupRunning,

    ...stats,

    storage,

    recentBackups:
      recentBackups.slice(0, 20)

  };

}


/* ==========================================
   START AUTOMATIC BACKUP SERVICE
========================================== */

function start() {

  if (backupTimer) return true;

  try {

    initializeKey();

    fs.mkdirSync(BACKUP_DIR, {

      recursive: true,

      mode: 0o700

    });

    fs.chmodSync(BACKUP_DIR, 0o700);

  } catch (error) {

    backupKey = null;

    stats.lastError = error.message;

    console.error(

      "[DATABASE SECURITY] DISABLED:",

      error.message

    );

    return false;

  }


/* INITIALIZE OFFSITE BACKUP */

initOffsite();

  backupTimer = setInterval(() => {

    void createBackup("automatic");

  }, BACKUP_INTERVAL);

  backupTimer.unref();

  // Initial backup after startup.

  setTimeout(() => {

    void createBackup("startup");

  }, 30000).unref();

console.log(
  "[DATABASE SECURITY] V1.1 enabled"
);
  console.log(
    "[DATABASE BACKUP] AES-256-GCM encryption enabled"
  );

  console.log(
    "[DATABASE BACKUP] Automatic interval: 60 minutes"
  );

  return true;

}


/* ==========================================
   EXPORT MODULE
========================================== */

module.exports = {

  start,

  createBackup,

  getStats

};

/* ==========================================
   LIVESTREAM PRO
   OFFLINE DATABASE RECOVERY V1.1

   NO PRODUCTION OVERWRITE
========================================== */


/* ==========================================
   GAME PRECOMMIT BACKUP

   V3.0I.4C.3G.4D.9C.1

   ONE-SHOT BACKUP
   NO ROTATION
   NO PRODUCTION OVERWRITE
========================================== */

const GAME_PRECOMMIT_HASHES = Object.freeze({

  "dtp_history.json":
    "cdf9495e40d3343abb8e8ded37b8d481989420db7ff5ab5a92b0598fb07e24ce",

  "dtp_round_count.json":
    "61f69137854b43aa5df9a260cb3b08cba355b94ba9cad9c455881ccd7ee45085",

  "time_race_history.json":
    "cf21d5def5e2c3e6eb15d5f7e26ad854467c621101ea1834bbcec11fab4ac03b",

  "time_race_round_count.json":
    "b0b5d003b63dab6e5f70fbce4a9b7cbf2757fe484052f4b8c1bd1cc0512700b6",

  "wheel8_history.json":
    "311c2b1ef2b8b5b895d66483d0378196379d022fec9175a7c225cf7c1c161561",

  "wheel8_round_count.json":
    "61f69137854b43aa5df9a260cb3b08cba355b94ba9cad9c455881ccd7ee45085",

  "wheel8_user_history.json":
    "9835cd93fff3f22cb1686ab1fe00153c1f71bdc9c9fb286e97300cb788cddcf9"

});


function gameBackupEnsure(condition, code) {

  if (!condition) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}


function verifyPinnedGameBackup(snapshot) {

  const files = new Map(

    snapshot.files.map(item => [

      item.name,

      item

    ])

  );

  for (const [filename, expected] of

    Object.entries(GAME_PRECOMMIT_HASHES)

  ) {

    const item = files.get(filename);

    gameBackupEnsure(

      item && item.sha256 === expected,

      "GAME_BACKUP_SOURCE_MISMATCH:" +
        filename

    );

    const raw = Buffer.from(

      item.content,

      "base64"

    );

    try {

      gameBackupEnsure(

        raw.length === item.size &&

        checksum(raw) === expected,

        "GAME_BACKUP_PAYLOAD_MISMATCH:" +
          filename

      );

    } finally {

      raw.fill(0);

    }

    console.log(

      "[CHECK] PINNED_GAME_FILE",

      filename,

      "PASS"

    );

  }

}


/* ==========================================
   MAINTENANCE ENDPOINT CHECK
========================================== */

async function gameBackupMaintenanceGuard() {

  gameBackupEnsure(

    process.env.LSP_WALLET_WRITERS_STOPPED ===

      "ALL_OTHER_WRITERS_STOPPED",

    "GAME_BACKUP_WRITER_CONFIRMATION_REQUIRED"

  );

  const port = Number(
    process.env.PORT || 10000
  );

  const response = await fetch(

    `http://127.0.0.1:${port}/__lsp_wallet_migration_guard`,

    {

      signal: AbortSignal.timeout(3000)

    }

  );

  gameBackupEnsure(

    response.ok,

    "GAME_BACKUP_MAINTENANCE_UNAVAILABLE"

  );

  const guard = await response.json();

  gameBackupEnsure(

    guard.mode ===
      "WALLET_MIGRATION_EXCLUSIVE" &&

    Number.isSafeInteger(guard.pid) &&

    guard.pid > 0,

    "GAME_BACKUP_MAINTENANCE_REQUIRED"

  );

  return guard.pid;

}


/* ==========================================
   CREATE AND VERIFY FRESH GAME BACKUP
========================================== */

async function createGamePrecommitBackup() {

  gameBackupEnsure(
    process.env.LSP_WALLET_AUTHORITY !== "POSTGRESQL",
    "LEGACY_GAME_BACKUP_DISABLED"
  );

  const maintenancePid =

    await gameBackupMaintenanceGuard();

  console.log(

    "[CHECK] EXCLUSIVE_MAINTENANCE PASS"

  );

  let raw;

  let compressed;

  let encrypted;

  try {

    initializeKey();

    initOffsite();

    gameBackupEnsure(

      !!r2,

      "GAME_BACKUP_R2_REQUIRED"

    );

    await fsp.mkdir(BACKUP_DIR, {

      recursive: true,

      mode: 0o700

    });

    const directory =

      await fsp.lstat(BACKUP_DIR);

    gameBackupEnsure(

      directory.isDirectory() &&

      !directory.isSymbolicLink() &&

      (directory.mode & 0o077) === 0,

      "UNSAFE_GAME_BACKUP_DIRECTORY"

    );


    /* CAPTURE CURRENT JSON SNAPSHOT */

    const snapshot = captureSnapshot();

    verifyPinnedGameBackup(snapshot);

    console.log(

      "[CHECK] ALL_7_CURRENT_GAME_FILES PASS"

    );


    /* COMPRESS AND ENCRYPT IN MEMORY */

    raw = Buffer.from(

      JSON.stringify(snapshot),

      "utf8"

    );

    compressed = await gzip(raw, {

      level: 6

    });

    encrypted = encryptBackup(compressed);

    gameBackupEnsure(

      encrypted.length <= MAX_ENCRYPTED_BYTES,

      "GAME_BACKUP_SIZE_LIMIT"

    );

    const digest = checksum(encrypted);

    const timestamp = new Date(

      snapshot.createdAt

    ).toISOString().replace(/[:.]/g, "-");

    const filename =

      `hourly-${timestamp}.lspbak`;

    const destination = path.join(

      BACKUP_DIR,

      filename

    );


    /* CREATE WITHOUT OVERWRITING */

    const handle = await fsp.open(

      destination,

      "wx",

      0o600

    );

    try {

      await handle.writeFile(encrypted);

      await handle.sync();

    } finally {

      await handle.close();

    }

    const dir = await fsp.open(

      BACKUP_DIR,

      "r"

    );

    try {

      await dir.sync();

    } finally {

      await dir.close();

    }

    console.log(

      "[CHECK] DURABLE_ENCRYPTED_BACKUP PASS"

    );

    console.log("[BACKUP FILE]", filename);


    /* VERIFY LOCAL BACKUP */

    const restored =

      await verifyBackup(destination);

    verifyPinnedGameBackup(restored);

    gameBackupEnsure(

      checksum(

        await fsp.readFile(destination)

      ) === digest,

      "GAME_BACKUP_LOCAL_HASH_MISMATCH"

    );

    console.log(

      "[CHECK] LOCAL_GAME_RECOVERY PASS"

    );


    /* UPLOAD AND DOWNLOAD VERIFY */

    await uploadVerifiedBackup(filename);

    const receipt = (

      await fsp.readFile(

        receiptPath(filename),

        "utf8"

      )

    ).trim();

    gameBackupEnsure(

      receipt === digest,

      "GAME_BACKUP_R2_RECEIPT_MISMATCH"

    );

    gameBackupEnsure(

      checksum(

        await fsp.readFile(destination)

      ) === digest,

      "GAME_BACKUP_FINAL_HASH_MISMATCH"

    );

    console.log(

      "[CHECK] GAME_R2_READBACK PASS"

    );


    /* VERIFY CURRENT SOURCE AGAIN */

    const finalSource = captureSnapshot();

    verifyPinnedGameBackup(finalSource);

    gameBackupEnsure(

      await gameBackupMaintenanceGuard() ===

        maintenancePid,

      "GAME_BACKUP_MAINTENANCE_CHANGED"

    );

    console.log(

      "[CHECK] GAME_SOURCE_STABILITY PASS"

    );


    /* FINAL REPORT */

    console.log(

      "\n[GAME PRECOMMIT BACKUP REPORT]"

    );

    console.log(JSON.stringify({

      version: "V3.0I.4C.3G.4D.9C.1",

      filename,

      objectKey:

        "livestreampro/database/" +
        filename,

      encryptedBytes:
        encrypted.length,

      encryptedSha256:
        digest,

      backupFiles:
        restored.files.length,

      gameFilesVerified: 7,

      gameSourceHashes:
        GAME_PRECOMMIT_HASHES,

      localRecoveryVerified: true,

      r2ReadbackVerified: true,

      sourceStable: true,

      encryption: "AES-256-GCM",

      plaintextBackupOnDisk: false,

      existingBackupsDeleted: false,

      rotationPerformed: false,

      automaticBackupStarted: false,

      maintenanceEndpointVerified: true,

      completeProcessVerification: false,

      databaseRowsModified: false,

      jsonFilesModified: false,

      productionCutover: false,

      status:

        "PASS_FRESH_GAME_PRECOMMIT_BACKUP"

    }, null, 2));

  } finally {

    raw?.fill(0);

    compressed?.fill(0);

    encrypted?.fill(0);

    backupKey?.fill(0);

    backupKey = null;

    r2?.destroy?.();

  }

}



async function recoveryCli() {

  if (
    process.argv[2] === "game-precommit-backup"
  ) {

    gameBackupEnsure(

      process.argv.length === 3,

      "UNEXPECTED_GAME_BACKUP_ARGUMENT"

    );

    return createGamePrecommitBackup();

  }

  const [

    command,

    input,

    output,

    ...extra

  ] = process.argv.slice(2);


  /* VALIDATE COMMAND */

  if (

    extra.length ||

    !input ||

    !["verify", "extract"].includes(command) ||

    (
      command === "extract"
        ? !output
        : Boolean(output)
    )

  ) {

    throw new Error(

      "Usage: node security-database.js verify BACKUP | extract BACKUP NEW_DIRECTORY"

    );

  }


  /* INITIALIZE ENCRYPTION KEY */

  initializeKey();


  /* VERIFY BACKUP */

  const snapshot = await verifyBackup(

    path.resolve(input)

  );

  const names = snapshot.files.map(

    item => item.name

  );

const missing = BACKUP_FILES.filter(name =>

  !names.includes(name) &&

  !(
    snapshot.version === "1.1.0" &&
    name === "users.json"
  )

);

  /* PRINT VERIFICATION REPORT */

  console.log(

    "[RECOVERY] VERIFIED",

    JSON.stringify({

      createdAt:
        new Date(snapshot.createdAt)
          .toISOString(),

      files: names,

      missing

    }, null, 2)

  );

  if (command === "verify") {

    return;

  }


  /* VALIDATE RECOVERY DESTINATION */

  const target = path.resolve(output);

  const parent = await fsp.realpath(

    path.dirname(target)

  );

  const dest = path.join(

    parent,

    path.basename(target)

  );

  const isWithin = (candidate, root) =>

    candidate === root ||

    candidate.startsWith(
      root + path.sep
    );

  const appPublic = path.join(

    __dirname,

    "public"

  );

  // Resolve existing protected directories
  // to prevent common symlink bypasses.

  const productionRoot =
    await fsp.realpath(DATA_DIR)
      .catch(() => DATA_DIR);

  const publicRoot =
    await fsp.realpath(appPublic)
      .catch(() => appPublic);

  if (

    isWithin(dest, DATA_DIR) ||

    isWithin(dest, productionRoot) ||

    isWithin(dest, appPublic) ||

    isWithin(dest, publicRoot)

  ) {

    throw new Error(

      "Recovery destination must be outside live data and public directories"

    );

  }


  /* CREATE NEW PRIVATE DIRECTORY */

  await fsp.mkdir(dest, {

    mode: 0o700

  });


  /* RECOVER VERIFIED FILES */

  for (const item of snapshot.files) {

    const filename = path.join(

      dest,

      item.name

    );

    const bytes = Buffer.from(

      item.content,

      "base64"

    );

    const handle = await fsp.open(

      filename,

      "wx",

      0o600

    );

    try {

      await handle.writeFile(bytes);

      await handle.sync();

    } finally {

      await handle.close();

    }


    /* VERIFY EXTRACTED FILE */

    const recovered =
      await fsp.readFile(filename);

    if (
      checksum(recovered) !== item.sha256
    ) {

      throw new Error(

        "Extracted file checksum mismatch"

      );

    }

  }


  /* RECOVERY REPORT */

  console.log(

    "[RECOVERY] EXTRACTED AND VERIFIED",

    dest

  );

  console.log(

    "[RECOVERY] No production files were changed."

  );

}


/* ==========================================
   RUN CLI ONLY WHEN EXECUTED DIRECTLY
========================================== */

if (require.main === module) {

  recoveryCli().catch(error => {

    console.error(

      "[RECOVERY] FAILED",

      error.message

    );

    process.exitCode = 1;

  });

}

