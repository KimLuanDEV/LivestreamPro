/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.4

   REMAINING LEGACY DATA MIGRATION
   FINANCIAL RECONCILIATION
   DIRECTORY INVENTORY

   STAGING ONLY
   NO BALANCE MODIFICATION
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const {
  isDeepStrictEqual
} = require("node:util");

const db = require("./lsp-database");

const VERSION = "V3.0H.4";

const DATA_DIR = "/opt/render/project/data";

const S = "lsp_legacy_stage";

const MAX_FILE_BYTES = 16 * 1024 * 1024;

const REQUIRED = {
  "live_state.json": "object",
  "market_booths.json": "object",
  "transfer_auto_settings.json": "object",
  "withdraw_requests.json": "array"
};

const OPTIONAL = {
  "lsp_pg_orders.json": "object"
};

const FILES = {
  ...REQUIRED,
  ...OPTIONAL
};

const DIRECTORIES = [
  "account-deletion-requests",
  "health",
  "independent-anchors",
  "post-images",
  "post-videos",
  "security-backups",
  "security-logs"
];


/* ==========================================
   VALIDATION HELPERS
========================================== */

function ensure(condition, code) {

  if (!condition) {

    const error = new Error(code);
    error.code = code;

    throw error;

  }

}

function isObject(value) {

  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);

}

function sha256(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}

function validId(value) {

  return typeof value === "string" &&
    value.length > 0;

}

function validAmount(value) {

  return Number.isSafeInteger(value) &&
    value > 0;

}


/* ==========================================
   SAFE FILE READER
========================================== */

function readJson(name, optional = false) {

  const filename = path.join(DATA_DIR, name);

  let fd;

  try {

    fd = fs.openSync(

      filename,

      fs.constants.O_RDONLY |
      (fs.constants.O_NOFOLLOW || 0)

    );

  } catch (error) {

    if (optional && error.code === "ENOENT") {

      return null;

    }

    throw error;

  }

  try {

    const before = fs.fstatSync(fd);

    ensure(

      before.isFile() &&

      before.size <= MAX_FILE_BYTES,

      "INVALID_SOURCE_FILE"

    );

    const raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd);

    const current = fs.lstatSync(filename);

    ensure(

      before.dev === after.dev &&

      before.ino === after.ino &&

      before.size === after.size &&

      before.mtimeMs === after.mtimeMs &&

      before.ctimeMs === after.ctimeMs &&

      current.dev === after.dev &&

      current.ino === after.ino &&

      current.size === after.size &&

      current.mtimeMs === after.mtimeMs &&

      current.ctimeMs === after.ctimeMs &&

      raw.length === before.size &&

      raw.length <= MAX_FILE_BYTES,

      "SOURCE_CHANGED_DURING_READ"

    );

    const text = new TextDecoder(

      "utf-8",

      { fatal: true }

    ).decode(raw);

    const data = JSON.parse(text);

    return {

      name,

      raw,

      text,

      data,

      bytes: raw.length,

      hash: sha256(raw)

    };

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   CAPTURE LEGACY SOURCE
========================================== */

function captureSource() {

  const users = readJson("users.json");

  ensure(

    isObject(users.data),

    "INVALID_USERS_DATABASE"

  );

  const files = [];

  const missingOptional = [];

  for (const name of Object.keys(FILES).sort()) {

    const optional =
      Object.hasOwn(OPTIONAL, name);

    const file = readJson(name, optional);

    if (!file) {

      missingOptional.push(name);

      continue;

    }

    const kind = FILES[name];

    ensure(

      kind === "array"

        ? Array.isArray(file.data)

        : isObject(file.data),

      "INVALID_LEGACY_JSON_STRUCTURE"

    );

    file.kind = kind;

    files.push(file);

  }

  const manifest = files.map(file => [

    file.name,

    file.hash,

    file.bytes,

    file.kind

  ]);

  return {

    users,

    files,

    manifest,

    snapshotHash: sha256(
      JSON.stringify(manifest)
    ),

    totalBytes: files.reduce(
      (sum, file) => sum + file.bytes,
      0
    ),

    missingOptional

  };

}


/* ==========================================
   FINANCIAL RECONCILIATION

   READ ONLY - NEVER REPAIR AUTOMATICALLY
========================================== */

function auditFinancial(source) {

  const users = source.users.data;

  const getFile = name =>

    source.files.find(
      file => file.name === name
    )?.data;

  const withdrawals =
    getFile("withdraw_requests.json");

  const settings =
    getFile("transfer_auto_settings.json");

  const payments =
    getFile("lsp_pg_orders.json");

  const market =
    getFile("market_booths.json");

  const live =
    getFile("live_state.json");


  const counts = {

    accounts: Object.keys(users).length,

    withdrawals: withdrawals.length,

    pending: 0,

    processing: 0,

    approved: 0,

    rejected: 0,

    holds: 0,

    refundRecords: 0,

    marketEntries: Object.keys(market).length,

    activeMarketRecords:
      Object.values(market)
        .filter(isObject).length,

    liveStateEntries: Object.keys(live).length,

    paymentFilePresent: payments !== undefined,

    paymentRecords:

      payments === undefined

        ? null

        : Object.keys(payments).length,

    transferAutoEnabled:

      typeof settings.enabled === "boolean"

        ? settings.enabled

        : null

  };


  const issues = {

    invalidRequests: 0,

    duplicateRequestIds: 0,

    invalidHolds: 0,

    duplicateHoldIds: 0,

    invalidRefunds: 0,

    duplicateRefundIds: 0,

    missingAccount: 0,

    activeRequestWithoutHold: 0,

    historicalRequestWithoutHold: 0,

    holdWithoutRequest: 0,

    refundWithoutRequest: 0,

    holdMismatch: 0,

    refundMismatch: 0,

    rejectedWithoutRefundRecord: 0,

    refundOnNonRejectedRequest: 0,

    multipleActiveWithdrawals: 0,

    invalidTransferSettings: 0

  };

  const requestMap = new Map();
  const holdMap = new Map();
  const refundMap = new Map();
  const activeByUid = new Map();

  let pendingAmount = 0n;
  let processingAmount = 0n;
  let totalReceived = 0n;


  /* ========================================
     READ WITHDRAWAL REQUESTS
  ======================================== */

  for (const item of withdrawals) {

    const status = item?.status || "pending";

    if (

      !isObject(item) ||

      !validId(item.id) ||

      !validId(item.uid) ||

      !validAmount(item.amount) ||

      ![
        "pending",
        "processing",
        "approved",
        "rejected"
      ].includes(status)

    ) {

      issues.invalidRequests++;

      continue;

    }

    counts[status]++;

    if (requestMap.has(item.id)) {

      issues.duplicateRequestIds++;

      continue;

    }

    const request = {

      ...item,

      status

    };

    requestMap.set(item.id, request);

    if (!Object.hasOwn(users, item.uid)) {

      issues.missingAccount++;

    }

    if (status === "pending") {

      pendingAmount += BigInt(item.amount);

    }

    if (status === "processing") {

      processingAmount += BigInt(item.amount);

    }

    if (

      ["pending", "processing"].includes(status)

    ) {

      activeByUid.set(

        item.uid,

        (activeByUid.get(item.uid) || 0) + 1

      );

    }

  }


  /* ========================================
     READ WALLET RECOVERY MARKERS
  ======================================== */

  for (const [uid, user] of Object.entries(users)) {

    const profile = user?.profile;

    ensure(

      isObject(profile) &&

      profile.uid === uid &&

      Number.isSafeInteger(profile.coinReceived) &&

      profile.coinReceived >= 0,

      "INVALID_ACCOUNT_WALLET"

    );

    totalReceived += BigInt(
      profile.coinReceived
    );

    const holds = profile.withdrawHold ?? [];

    const refunds =
      user.withdrawRefundRecords ?? [];

    ensure(

      Array.isArray(holds) &&

      Array.isArray(refunds),

      "INVALID_RECOVERY_RECORDS"

    );


    /* Existing debit markers */

    for (const item of holds) {

      counts.holds++;

      if (

        !isObject(item) ||

        !validId(item.id) ||

        !validAmount(item.amount)

      ) {

        issues.invalidHolds++;

        continue;

      }

      if (holdMap.has(item.id)) {

        issues.duplicateHoldIds++;

        continue;

      }

      holdMap.set(item.id, {

        uid,

        item

      });

    }


    /* Existing refund markers */

    for (const item of refunds) {

      counts.refundRecords++;

      if (

        !isObject(item) ||

        !validId(item.id) ||

        !validAmount(item.amount)

      ) {

        issues.invalidRefunds++;

        continue;

      }

      if (refundMap.has(item.id)) {

        issues.duplicateRefundIds++;

        continue;

      }

      refundMap.set(item.id, {

        uid,

        item

      });

    }

  }


  /* ========================================
     MATCH REQUESTS WITH WALLET MARKERS
  ======================================== */

  for (const [id, request] of requestMap) {

    const hold = holdMap.get(id);

    const refund = refundMap.get(id);

    const active = [

      "pending",

      "processing"

    ].includes(request.status);


    if (!hold) {

      if (active) {

        issues.activeRequestWithoutHold++;

      } else {

        issues.historicalRequestWithoutHold++;

      }

    } else {

      const embedded = hold.item.request;

      if (

        hold.uid !== request.uid ||

        hold.item.amount !== request.amount ||

        (

          embedded &&

          (

            embedded.id !== request.id ||

            embedded.uid !== request.uid ||

            embedded.amount !== request.amount ||

            !isDeepStrictEqual(

              embedded.bank,

              request.bank

            )

          )

        )

      ) {

        issues.holdMismatch++;

      }

    }


    if (refund) {

      if (

        refund.uid !== request.uid ||

        refund.item.amount !== request.amount

      ) {

        issues.refundMismatch++;

      }

      if (request.status !== "rejected") {

        issues.refundOnNonRejectedRequest++;

      }

    } else if (

      request.status === "rejected"

    ) {

      issues.rejectedWithoutRefundRecord++;

    }

  }


  for (const id of holdMap.keys()) {

    if (!requestMap.has(id)) {

      issues.holdWithoutRequest++;

    }

  }


  for (const id of refundMap.keys()) {

    if (!requestMap.has(id)) {

      issues.refundWithoutRequest++;

    }

  }


  for (const count of activeByUid.values()) {

    if (count > 1) {

      issues.multipleActiveWithdrawals++;

    }

  }


  if (typeof settings.enabled !== "boolean") {

    issues.invalidTransferSettings++;

  }


  return {

    counts,

    amounts: {

      coinReceived: totalReceived.toString(),

      pendingRequestAmount:
        pendingAmount.toString(),

      processingRequestAmount:
        processingAmount.toString()

    },

    issues,

    reviewRequired:

      Object.values(issues)
        .some(value => value > 0),

    balancesModified: false,

    automaticRefund: false

  };

}


/* ==========================================
   DIRECTORY INVENTORY

   NO FILE CONTENTS OR PRIVATE FILENAMES
   ARE PRINTED
========================================== */

function auditDirectories() {

  const report = [];

  for (const name of DIRECTORIES) {

    const root = path.join(DATA_DIR, name);

    const summary = {

      directory: name,

      exists: true,

      files: 0,

      jsonFiles: 0,

      directories: 0,

      bytes: 0,

      skipped: 0

    };

    let rootStat;

    try {

      rootStat = fs.lstatSync(root);

    } catch (error) {

      if (error.code !== "ENOENT") {

        throw error;

      }

      summary.exists = false;

      report.push(summary);

      continue;

    }

    ensure(

      rootStat.isDirectory() &&

      !rootStat.isSymbolicLink(),

      "UNSAFE_DIRECTORY"

    );

    const queue = [root];

    let scanned = 0;

    while (queue.length > 0) {

      const current = queue.pop();

      const entries = fs.readdirSync(

        current,

        { withFileTypes: true }

      );

      for (const entry of entries) {

        scanned++;

        ensure(

          scanned <= 50000,

          "DIRECTORY_SCAN_LIMIT"

        );

        const target = path.join(

          current,

          entry.name

        );

        const stat = fs.lstatSync(target);

        if (stat.isSymbolicLink()) {

          summary.skipped++;

        } else if (stat.isDirectory()) {

          summary.directories++;

          queue.push(target);

        } else if (stat.isFile()) {

          summary.files++;

          summary.bytes += stat.size;

          if (

            entry.name.toLowerCase()
              .endsWith(".json")

          ) {

            summary.jsonFiles++;

          }

        } else {

          summary.skipped++;

        }

      }

    }

    report.push(summary);

  }

  return report;

}


/* ==========================================
   CREATE PRIVATE ARCHIVE SCHEMA
========================================== */

async function createSchema(client) {

  await client.query(`

    CREATE SCHEMA IF NOT EXISTS ${S};

    REVOKE ALL ON SCHEMA ${S}
      FROM PUBLIC;


    CREATE TABLE IF NOT EXISTS
      ${S}.snapshot
    (

      singleton BOOLEAN PRIMARY KEY

        CHECK (singleton),

      manifest_hash TEXT NOT NULL

        CHECK (
          manifest_hash ~ '^[a-f0-9]{64}$'
        ),

      manifest JSONB NOT NULL

        CHECK (
          jsonb_typeof(manifest) = 'array'
        ),

      created_at TIMESTAMPTZ

        NOT NULL DEFAULT NOW()

    );


    CREATE TABLE IF NOT EXISTS
      ${S}.files
    (

      filename TEXT PRIMARY KEY,

      sha256 TEXT NOT NULL

        CHECK (
          sha256 ~ '^[a-f0-9]{64}$'
        ),

      byte_count INTEGER NOT NULL

        CHECK (byte_count > 0),

      json_kind TEXT NOT NULL

        CHECK (
          json_kind IN ('array', 'object')
        ),

      payload BYTEA NOT NULL,

      CHECK (
        byte_count = octet_length(payload)
      ),

      CHECK (

        sha256 = encode(

          pg_catalog.sha256(payload),

          'hex'

        )

      )

    );


    REVOKE ALL ON ALL TABLES

      IN SCHEMA ${S}

      FROM PUBLIC;

  `);

}


/* ==========================================
   VERIFY ACCOUNT SOURCE AGAINST V3.0C
========================================== */

async function accountMismatches(client, source) {

  const result = await client.query(`

    WITH original AS
    (

      SELECT key AS uid, value AS account

      FROM jsonb_each($1::jsonb)

    ),

    migrated AS
    (

      SELECT

        uid,

        auth_data ||

        jsonb_build_object(
          'profile',
          profile_data
        ) ||

        extra_data AS account

      FROM lsp_migration.accounts

    )

    SELECT COUNT(*)::integer AS mismatches

    FROM original o

    FULL JOIN migrated m

      ON o.uid = m.uid

    WHERE

      o.account IS DISTINCT FROM m.account

  `, [source.users.text]);

  return result.rows[0].mismatches;

}


/* ==========================================
   IMPORT WITHOUT OVERWRITING
========================================== */

async function importSnapshot(client, source) {

  const existing = await client.query(`

    SELECT manifest_hash

    FROM ${S}.snapshot

    WHERE singleton = TRUE

  `);

  if (existing.rowCount > 0) {

    console.log(
      "[IMPORT] EXISTING_SNAPSHOT_VERIFY"
    );

    return 0;

  }

  const count = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM ${S}.files

  `);

  ensure(

    count.rows[0].total === 0,

    "NONEMPTY_LEGACY_STAGE"

  );

  for (const file of source.files) {

    await client.query(`

      INSERT INTO ${S}.files
      (

        filename,

        sha256,

        byte_count,

        json_kind,

        payload

      )

      VALUES ($1, $2, $3, $4, $5)

    `, [

      file.name,

      file.hash,

      file.bytes,

      file.kind,

      file.raw

    ]);

    console.log(

      "[FILE_IMPORT] PASS",

      file.name,

      file.bytes,

      "bytes"

    );

  }

  await client.query(`

    INSERT INTO ${S}.snapshot
    (

      singleton,

      manifest_hash,

      manifest

    )

    VALUES (TRUE, $1, $2::jsonb)

  `, [

    source.snapshotHash,

    JSON.stringify(source.manifest)

  ]);

  return source.files.length;

}


/* ==========================================
   ARCHIVE VERIFICATION
========================================== */

async function verifyArchive(client) {

  const metadata = await client.query(`

    SELECT manifest_hash, manifest

    FROM ${S}.snapshot

    WHERE singleton = TRUE

  `);

  ensure(

    metadata.rowCount === 1,

    "LEGACY_SNAPSHOT_NOT_FOUND"

  );

  const stored = metadata.rows[0];

  const files = await client.query(`

    SELECT

      filename,

      sha256,

      byte_count,

      json_kind,

      encode(

        pg_catalog.sha256(payload),

        'hex'

      ) AS actual_hash,

      octet_length(payload) AS actual_bytes

    FROM ${S}.files

    ORDER BY filename COLLATE "C"

  `);

  const manifest = files.rows.map(row => {

    ensure(

      Object.hasOwn(FILES, row.filename) &&

      FILES[row.filename] === row.json_kind &&

      row.actual_hash === row.sha256 &&

      row.actual_bytes === row.byte_count,

      "LEGACY_PAYLOAD_MISMATCH"

    );

    return [

      row.filename,

      row.actual_hash,

      row.actual_bytes,

      row.json_kind

    ];

  });

  ensure(

    Object.keys(REQUIRED).every(name =>

      manifest.some(row => row[0] === name)

    ),

    "REQUIRED_LEGACY_FILE_MISSING"

  );

  ensure(

    isDeepStrictEqual(

      manifest,

      stored.manifest

    ) &&

    sha256(JSON.stringify(manifest)) ===

      stored.manifest_hash,

    "LEGACY_MANIFEST_MISMATCH"

  );

  pass("ARCHIVE_SHA256");

  pass("ARCHIVE_MANIFEST");

  return {

    files: manifest.length,

    totalBytes: manifest.reduce(

      (sum, row) => sum + row[2],

      0

    ),

    manifest,

    manifestHash: stored.manifest_hash,

    mismatches: 0

  };

}


/* ==========================================
   CHECK SOURCE CONSISTENCY
========================================== */

function sourceUnchanged(source) {

  const current = captureSource();

  return (

    current.users.hash ===

      source.users.hash &&

    current.snapshotHash ===

      source.snapshotHash

  );

}


/* ==========================================
   MAIN MIGRATION ENGINE
========================================== */

async function run(mode) {

  console.log(
    "\n[LSP DATABASE V3.0H.4] START"
  );

  console.log("[MODE]", mode);

  const source = mode === "--verify"

    ? null

    : captureSource();

  const financial = source

    ? auditFinancial(source)

    : null;

  if (financial) {

    console.log(

      "\n[FINANCIAL AUDIT]",

      JSON.stringify(financial, null, 2)

    );

    if (financial.reviewRequired) {

      console.log(
        "[FINANCIAL] REVIEW_REQUIRED"
      );

    } else {

      console.log(
        "[FINANCIAL] BASIC_CHECKS_PASS"
      );

    }

    console.log(

      "[OPTIONAL_FILES_MISSING]",

      source.missingOptional

    );

  }


  /* FILESYSTEM AUDIT ONLY */

  if (mode === "--audit") {

    console.table(auditDirectories());

    ensure(

      sourceUnchanged(source),

      "SOURCE_CHANGED_RETRY"

    );

    console.log(

      "[LSP DATABASE V3.0H.4] AUDIT COMPLETE"

    );

    return;

  }


  await db.healthCheck();

  const client =

    await db.getPool().connect();

  let active = false;
  let broken = null;

  try {

    await client.query(

      mode === "--import"

        ? "BEGIN"

        : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    active = true;

    let imported = 0;

    let accountErrors = null;


    if (mode === "--import") {

      await client.query(

        "SELECT pg_advisory_xact_lock($1)",

        [303001]

      );

      await createSchema(client);

      pass("LEGACY_SCHEMA");

    }


    if (source) {

      accountErrors = await accountMismatches(

        client,

        source

      );

      if (mode === "--import") {

        ensure(

          accountErrors === 0,

          "V3C_ACCOUNT_SOURCE_MISMATCH"

        );

        pass("V3C_ACCOUNT_SOURCE");

        imported = await importSnapshot(

          client,

          source

        );

      }

    }


    const archive = await verifyArchive(client);

    const matches = source

      ? archive.manifestHash ===

        source.snapshotHash &&

        accountErrors === 0 &&

        sourceUnchanged(source)

      : null;


    if (mode === "--import") {

      ensure(

        matches === true,

        "LEGACY_SOURCE_MISMATCH"

      );

    }


    await client.query("COMMIT");

    active = false;

    const sourceStillMatches = source

      ? matches && sourceUnchanged(source)

      : null;


    const status =

      sourceStillMatches === false

        ? "SNAPSHOT_STALE"

        : financial?.reviewRequired

          ? "PASS_ARCHIVE_REVIEW_REQUIRED"

          : "PASS_ARCHIVE_ONLY";


    console.log(

      "\n[LEGACY MIGRATION REPORT]"

    );

    console.log(

      JSON.stringify({

        version: VERSION,

        mode,

        imported,

        files: archive.files,

        totalBytes: archive.totalBytes,

        manifestHash: archive.manifestHash,

        mismatches: archive.mismatches,

        accountMismatches: accountErrors,

        archiveIntegrity: true,

        sourceStillMatches,

        financialReviewRequired:

          financial?.reviewRequired ?? null,

        balancesModified: false,

        productionCutoverReady: false,

        productionCutover: false,

        status

      }, null, 2)

    );


    if (sourceStillMatches === false) {

      process.exitCode = 2;

    }

    console.log(

      "[LSP DATABASE V3.0H.4] ARCHIVE CHECKS PASS"

    );

    console.log(

      "[LSP DATABASE V3.0H.4] CUTOVER BLOCKED"

    );

    console.log(

      "[LSP DATABASE V3.0H.4] JSON NOT MODIFIED"

    );

  } catch (error) {

    if (active) {

      try {

        await client.query("ROLLBACK");

        console.log(
          "[TRANSACTION] ROLLBACK SUCCESS"
        );

      } catch (rollbackError) {

        broken = rollbackError;

      }

    } else {

      broken = error;

    }

    throw error;

  } finally {

    client.release(broken || undefined);

  }

}


/* ==========================================
   SAFE COMMAND EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

  if (![

    "--audit",

    "--import",

    "--verify",

    "--compare"

  ].includes(mode)) {

    console.log(

      "Usage: node lsp-legacy-migration.js " +

      "--audit | --import | --verify | --compare"

    );

    process.exitCode = 1;

    return;

  }

  try {

    await run(mode);

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error.code ||

      error.name ||

      "LEGACY_MIGRATION_ERROR"

    );

    console.error(

      "[LSP DATABASE V3.0H.4] FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

        ? code

        : "LEGACY_MIGRATION_ERROR"

    );

  } finally {

    try {

      await db.close();

      console.log(
        "[LSP DATABASE] POOL CLOSED"
      );

    } catch {

      process.exitCode = 1;

      console.error(
        "[DATABASE] POOL_CLOSE_FAILED"
      );

    }

  }

}

main();