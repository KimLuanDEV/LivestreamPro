/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0A

   DATABASE AUDIT & SCHEMA MAPPING

   READ ONLY
   NO DATABASE MODIFICATION
   NO EXTERNAL CONNECTION
========================================== */

"use strict";

const fs = require("fs");
const path = require("path");
const { performance } = require("perf_hooks");

const DATA_DIR =
  process.env.LSP_AUDIT_DATA_DIR ||
  "/opt/render/project/data";

const USERS_FILE =
  path.join(DATA_DIR, "users.json");


/* ==========================================
   HELPERS
========================================== */

function isObject(value) {

  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );

}


function valueType(value) {

  if (value === null) return "null";

  if (Array.isArray(value)) return "array";

  return typeof value;

}


function toMB(bytes) {

  return Number(
    (bytes / 1048576).toFixed(3)
  );

}


function increment(map, key) {

  map.set(
    key,
    (map.get(key) || 0) + 1
  );

}


/* ==========================================
   SCHEMA FIELD INSPECTOR
========================================== */

function inspectFields(target, source) {

  if (!isObject(source)) return;

  for (const [key, value] of Object.entries(source)) {

    if (!target.has(key)) {

      target.set(key, {
        count: 0,
        types: new Map()
      });

    }

    const field = target.get(key);

    field.count++;

    increment(
      field.types,
      valueType(value)
    );

  }

}


function formatFields(fields) {

  return [...fields.entries()]

    .sort((a, b) =>
      b[1].count - a[1].count
    )

    .map(([field, data]) => ({

      field,

      accounts: data.count,

      types: Object.fromEntries(
        data.types
      )

    }));

}


/* ==========================================
   WALLET FIELD AUDIT
========================================== */

const WALLET_FIELDS = [

  "coins",
  "diamonds",
  "coinDeposit",
  "coinSent",
  "coinReceived"

];


function createWalletAudit() {

  return {

    present: 0,

    missing: 0,

    valid: 0,

    negative: 0,

    invalid: 0,

    numericString: 0,

    total: 0n

  };

}


function auditWalletValue(
  result,
  profile,
  field
) {

  if (!Object.hasOwn(profile, field)) {

    result.missing++;

    return;

  }

  result.present++;

  const value = profile[field];

  if (
    typeof value === "string" &&
    /^-?\d+$/.test(value)
  ) {

    result.numericString++;

  }

  if (!Number.isSafeInteger(value)) {

    result.invalid++;

    return;

  }

  if (value < 0) {

    result.negative++;

    return;

  }

  result.valid++;

  result.total += BigInt(value);

}


/* ==========================================
   DATABASE FILE INVENTORY
========================================== */

function inspectDatabaseFiles() {

  const files = [];

  for (const entry of fs.readdirSync(
    DATA_DIR,
    { withFileTypes: true }
  )) {

    if (
      !entry.isFile() ||
      !entry.name.endsWith(".json")
    ) {

      continue;

    }

    const stat = fs.statSync(
      path.join(DATA_DIR, entry.name)
    );

    files.push({

      file: entry.name,

      bytes: stat.size,

      sizeMB: toMB(stat.size)

    });

  }

  return files.sort(
    (a, b) => b.bytes - a.bytes
  );

}


/* ==========================================
   MAIN DATABASE AUDIT
========================================== */

function runAudit() {

  console.log(
    "\n[LSP DATABASE V3.0A] AUDIT START"
  );

  console.log(
    "[MODE] READ ONLY"
  );

  const before = fs.statSync(USERS_FILE);

  if (!before.isFile()) {

    throw new Error(
      "INVALID_USERS_FILE"
    );

  }


  /* READ DATABASE */

  const readStart = performance.now();

  const raw = fs.readFileSync(
    USERS_FILE,
    "utf8"
  );

  const readMs =
    performance.now() - readStart;


  /* PARSE DATABASE */

  const parseStart = performance.now();

  const db = JSON.parse(raw);

  const parseMs =
    performance.now() - parseStart;

  if (!isObject(db)) {

    throw new Error(
      "INVALID_DATABASE_STRUCTURE"
    );

  }


  /* INITIALIZE REPORT */

  const accountFields = new Map();

  const profileFields = new Map();

  const wallet = {};

  for (const field of WALLET_FIELDS) {

    wallet[field] = createWalletAudit();

  }

  const accounts = {

    total: 0,

    valid: 0,

    invalid: 0,

    missingProfile: 0,

    missingPassword: 0,

    missingSecurityCode: 0,

    uidMismatch: 0,

    blocked: 0

  };

  const roles = new Map();


  /* INSPECT EVERY ACCOUNT */

  const scanStart = performance.now();

  for (const [uid, user] of Object.entries(db)) {

    accounts.total++;

    if (!isObject(user)) {

      accounts.invalid++;

      continue;

    }

    inspectFields(
      accountFields,
      user
    );

    const hasPassword =
      typeof user.password === "string" &&
      user.password.length > 0;

    const hasSecurityCode =
      typeof user.securityCode === "string" &&
      user.securityCode.length > 0;

    if (!hasPassword) {

      accounts.missingPassword++;

    }

    if (!hasSecurityCode) {

      accounts.missingSecurityCode++;

    }

    const role = user.role || "user";

    increment(

      roles,

      ["admin", "agent", "user", "guest"]
        .includes(role)
          ? role
          : "other"

    );

    if (!isObject(user.profile)) {

      accounts.missingProfile++;

      accounts.invalid++;

      continue;

    }

    const profile = user.profile;

    inspectFields(
      profileFields,
      profile
    );

    const uidMatches =
      profile.uid === uid;

    if (!uidMatches) {

      accounts.uidMismatch++;

    }

    if (profile.accountBlocked) {

      accounts.blocked++;

    }

    if (
      hasPassword &&
      hasSecurityCode &&
      uidMatches
    ) {

      accounts.valid++;

    } else {

      accounts.invalid++;

    }

    for (const field of WALLET_FIELDS) {

      auditWalletValue(
        wallet[field],
        profile,
        field
      );

    }

  }

  const scanMs =
    performance.now() - scanStart;


  /* CONVERT BIGINT TOTALS SAFELY */

  for (const field of WALLET_FIELDS) {

    wallet[field].total =
      wallet[field].total.toString();

  }


  /* CHECK DATABASE SNAPSHOT */

  const after = fs.statSync(USERS_FILE);

  const snapshotStable =

    before.size === after.size &&

    before.mtimeMs === after.mtimeMs &&

    before.ctimeMs === after.ctimeMs &&

    before.ino === after.ino &&

    before.dev === after.dev;


  /* BUILD FINAL REPORT */

  const report = {

    version: "V3.0A",

    mode: "READ_ONLY",

    generatedAt:
      new Date().toISOString(),

    database: {

      file: "users.json",

      sizeBytes: before.size,

      sizeMB: toMB(before.size),

      snapshotStable

    },

    performance: {

      readMs:
        Number(readMs.toFixed(3)),

      parseMs:
        Number(parseMs.toFixed(3)),

      scanMs:
        Number(scanMs.toFixed(3)),

      rssMB:
        toMB(process.memoryUsage().rss),

      heapUsedMB:
        toMB(process.memoryUsage().heapUsed)

    },

    accounts,

    roles: Object.fromEntries(roles),

    wallet,

    accountSchema:
      formatFields(accountFields),

    profileSchema:
      formatFields(profileFields),

    databaseFiles:
      inspectDatabaseFiles()

  };


  /* BASIC AUDIT GATE */

  const requiresReview =

    !snapshotStable ||

    accounts.invalid > 0 ||

    wallet.coins.missing > 0 ||

    Object.values(wallet).some(

      item =>
        item.invalid > 0 ||
        item.negative > 0

    );

  report.auditStatus = requiresReview

    ? "REVIEW_REQUIRED"

    : "PASS_BASIC_CHECKS";


  /* OUTPUT REPORT */

  console.log(
    JSON.stringify(report, null, 2)
  );

  console.log(
    "\n[LSP DATABASE V3.0A]",
    report.auditStatus
  );

  console.log(
    "[LSP DATABASE V3.0A] AUDIT COMPLETED"
  );

  console.log(
    "[LSP DATABASE V3.0A] NO DATA MODIFIED"
  );

  if (requiresReview) {

    process.exitCode = 2;

  }

}


/* ==========================================
   SAFE ERROR HANDLING
========================================== */

try {

  runAudit();

} catch (error) {

  // Không in nội dung JSON hoặc dữ liệu cá nhân.

  console.error(

    "[LSP DATABASE V3.0A] AUDIT FAILED",

    error.code || error.name

  );

  process.exitCode = 1;

}