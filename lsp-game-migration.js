/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0E.1

   GAME DATA INVENTORY
   IMMUTABLE SNAPSHOT MIGRATION

   STAGING ONLY
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const db = require("./lsp-database");

const VERSION = "V3.0E.1";

const DATA_DIR =
  "/opt/render/project/data";

const MAX_FILE_BYTES =
  32 * 1024 * 1024;

const MAX_TOTAL_BYTES =
  64 * 1024 * 1024;


/* ==========================================
   GAME DATABASE INVENTORY
========================================== */

const REQUIRED_FILES = [

  "wheel8_history.json",
  "wheel8_user_history.json",
  "wheel8_round_count.json",

  "dtp_history.json",
  "dtp_round_count.json",

  "time_race_history.json",
  "time_race_round_count.json",

  "invest_history.json",
  "invest_state.json"

];


const OPTIONAL_FILES = [

  "rps_history.json",
  "rps_round_count.json",

  "egg_history.json",
  "egg_round_count.json",

  "wheel_history.json",
  "wheel_round_count.json",

  "animal_farm.json",
  "diamond_factory.json"

];


const ALL_FILES = [

  ...REQUIRED_FILES,

  ...OPTIONAL_FILES

].sort();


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


function sha256(value) {

  return crypto

    .createHash("sha256")

    .update(value)

    .digest("hex");

}


function isObject(value) {

  return (

    value !== null &&

    typeof value === "object" &&

    !Array.isArray(value)

  );

}


function sameStat(a, b) {

  return (

    a.dev === b.dev &&

    a.ino === b.ino &&

    a.size === b.size &&

    a.mtimeMs === b.mtimeMs &&

    a.ctimeMs === b.ctimeMs

  );

}


/* ==========================================
   SAFE GAME SNAPSHOT READER V2.0
========================================== */

function readFileSnapshot(filename) {

  ensure(
    ALL_FILES.includes(filename),
    "INVALID_SOURCE_FILENAME"
  );

  const file = path.join(DATA_DIR, filename);

  function sameFile(a, b) {

    return (
      a.dev === b.dev &&
      a.ino === b.ino &&
      a.size === b.size &&
      a.mtimeNs === b.mtimeNs &&
      a.ctimeNs === b.ctimeNs
    );

  }

  for (let attempt = 0; attempt < 3; attempt++) {

    const fd = fs.openSync(

      file,

      fs.constants.O_RDONLY |
      (fs.constants.O_NOFOLLOW || 0)

    );

    try {

      const before = fs.fstatSync(
        fd,
        { bigint: true }
      );

      ensure(
        before.isFile() &&
        before.size > 0n &&
        before.size <= BigInt(MAX_FILE_BYTES),
        "INVALID_GAME_SOURCE_FILE"
      );

      const raw = Buffer.alloc(
        Number(before.size)
      );

      let offset = 0;

      while (offset < raw.length) {

        const count = fs.readSync(
          fd,
          raw,
          offset,
          raw.length - offset,
          offset
        );

        if (count === 0) break;

        offset += count;

      }

      const after = fs.fstatSync(
        fd,
        { bigint: true }
      );

      const current = fs.lstatSync(
        file,
        { bigint: true }
      );

      if (
        offset !== raw.length ||
        !sameFile(before, after) ||
        !sameFile(after, current)
      ) {

        continue;

      }

      const data = JSON.parse(

        new TextDecoder(
          "utf-8",
          { fatal: true }
        ).decode(raw)

      );

      ensure(

        Array.isArray(data) ||
        isObject(data),

        "INVALID_GAME_JSON_STRUCTURE"

      );

      if (
        filename.endsWith("_round_count.json")
      ) {

        ensure(

          isObject(data) &&

          Number.isSafeInteger(data.count) &&

          data.count >= 0 &&

          Number.isSafeInteger(data.dayTs) &&

          data.dayTs >= 0,

          "INVALID_ROUND_COUNTER"

        );

      }

      return {

        filename,

        raw,

        bytes: raw.length,

        hash: sha256(raw),

        kind: Array.isArray(data)
          ? "array"
          : "object",

        records: Array.isArray(data)
          ? data.length
          : Object.keys(data).length

      };

    } finally {

      fs.closeSync(fd);

    }

  }

  ensure(
    false,
    "SOURCE_FILE_CHANGED_DURING_READ"
  );

}

/* ==========================================
   BUILD SNAPSHOT MANIFEST
========================================== */

function captureSource() {

  const files = [];

  const missingOptional = [];

  let totalBytes = 0;


  for (const filename of ALL_FILES) {

    const fullPath = path.join(

      DATA_DIR,

      filename

    );


    if (!fs.existsSync(fullPath)) {

      ensure(

        !REQUIRED_FILES.includes(filename),

        "REQUIRED_GAME_FILE_MISSING"

      );

      missingOptional.push(filename);

      continue;

    }


    const snapshot = readFileSnapshot(
      filename
    );


    totalBytes += snapshot.bytes;


    ensure(

      totalBytes <= MAX_TOTAL_BYTES,

      "TOTAL_SNAPSHOT_TOO_LARGE"

    );


    files.push(snapshot);

  }


  ensure(

    files.length > 0,

    "EMPTY_GAME_SNAPSHOT"

  );


  const manifest = files.map(file => [

    file.filename,

    file.hash,

    file.bytes,

    file.kind

  ]);


  const snapshotId = sha256(

    JSON.stringify(manifest)

  );


  return {

    snapshotId,

    files,

    manifest,

    totalBytes,

    missingOptional

  };

}


/* ==========================================
   PRIVATE POSTGRESQL SCHEMA
========================================== */

async function createSchema(client) {

  await client.query(`

    CREATE SCHEMA IF NOT EXISTS
      lsp_game_stage;


    REVOKE ALL ON SCHEMA

      lsp_game_stage

    FROM PUBLIC;


    CREATE TABLE IF NOT EXISTS
      lsp_game_stage.snapshots
    (

      snapshot_id TEXT PRIMARY KEY,

      manifest JSONB NOT NULL,

      file_count INTEGER NOT NULL

        CHECK (file_count > 0),

      total_bytes BIGINT NOT NULL

        CHECK (total_bytes > 0),

      created_at TIMESTAMPTZ

        NOT NULL DEFAULT NOW(),


      CHECK (

        snapshot_id ~ '^[a-f0-9]{64}$'

      ),

      CHECK (

        jsonb_typeof(manifest) = 'array'

      )

    );


    CREATE TABLE IF NOT EXISTS
      lsp_game_stage.files
    (

      snapshot_id TEXT NOT NULL

        REFERENCES
          lsp_game_stage.snapshots(snapshot_id)

        ON DELETE RESTRICT,

      filename TEXT NOT NULL,

      sha256 TEXT NOT NULL,

      byte_count INTEGER NOT NULL,

      payload BYTEA NOT NULL,

      json_kind TEXT NOT NULL,


      PRIMARY KEY (

        snapshot_id,

        filename

      ),


      CHECK (

        sha256 ~ '^[a-f0-9]{64}$'

      ),


      CHECK (

        byte_count >= 0

        AND byte_count = octet_length(payload)

      ),


      CHECK (

        sha256 = encode(

          pg_catalog.sha256(payload),

          'hex'

        )

      ),


      CHECK (

        json_kind IN ('array', 'object')

      )

    );


    REVOKE ALL ON TABLE

      lsp_game_stage.snapshots,

      lsp_game_stage.files

    FROM PUBLIC;

  `);

}


/* ==========================================
   IMPORT IMMUTABLE SNAPSHOT
========================================== */

async function importSnapshot(client, source) {

  const inserted = await client.query(`

    INSERT INTO lsp_game_stage.snapshots
    (

      snapshot_id,

      manifest,

      file_count,

      total_bytes

    )

    VALUES (

      $1,

      $2::jsonb,

      $3,

      $4::bigint

    )

    ON CONFLICT (snapshot_id)

    DO NOTHING

    RETURNING snapshot_id

  `, [

    source.snapshotId,

    JSON.stringify(source.manifest),

    source.files.length,

    source.totalBytes.toString()

  ]);


  if (inserted.rowCount === 0) {

    console.log(

      "[IMPORT] EXISTING_SNAPSHOT_VERIFY"

    );

    return 0;

  }


  let imported = 0;


  for (const file of source.files) {

    const result = await client.query(`

      INSERT INTO lsp_game_stage.files
      (

        snapshot_id,

        filename,

        sha256,

        byte_count,

        payload,

        json_kind

      )

      VALUES (

        $1,

        $2,

        $3,

        $4,

        $5,

        $6

      )

    `, [

      source.snapshotId,

      file.filename,

      file.hash,

      file.bytes,

      file.raw,

      file.kind

    ]);


    ensure(

      result.rowCount === 1,

      "FILE_IMPORT_FAILED"

    );


    imported++;


    console.log(

      "[FILE_IMPORT] PASS",

      file.filename,

      file.bytes,

      "bytes"

    );

  }


  return imported;

}


/* ==========================================
   VERIFY POSTGRESQL SNAPSHOT
========================================== */

async function verifySnapshot(
  client,
  snapshotId
) {

  ensure(

    /^[a-f0-9]{64}$/.test(snapshotId),

    "INVALID_SNAPSHOT_ID"

  );


  const metadata = await client.query(`

    SELECT

      snapshot_id,

      manifest,

      file_count,

      total_bytes::text

    FROM lsp_game_stage.snapshots

    WHERE snapshot_id = $1

  `, [snapshotId]);


  ensure(

    metadata.rowCount === 1,

    "SNAPSHOT_NOT_FOUND"

  );


  const stored = metadata.rows[0];


  const result = await client.query(`

    SELECT

      filename,

      sha256,

      byte_count,

      json_kind,

      encode(

        pg_catalog.sha256(payload),

        'hex'

      ) AS actual_hash,

      octet_length(payload)

        AS actual_bytes

    FROM lsp_game_stage.files

    WHERE snapshot_id = $1

    ORDER BY filename COLLATE "C"

  `, [snapshotId]);


  ensure(

    result.rowCount === stored.file_count,

    "SNAPSHOT_FILE_COUNT_MISMATCH"

  );


  let totalBytes = 0n;


  const manifest = result.rows.map(row => {

    ensure(

      ALL_FILES.includes(row.filename),

      "UNEXPECTED_GAME_FILE"

    );


    ensure(

      row.sha256 === row.actual_hash,

      "FILE_HASH_MISMATCH"

    );


    ensure(

      row.byte_count === row.actual_bytes,

      "FILE_SIZE_MISMATCH"

    );


    totalBytes += BigInt(row.byte_count);


    return [

      row.filename,

      row.actual_hash,

      row.actual_bytes,

      row.json_kind

    ];

  });


  ensure(

    REQUIRED_FILES.every(name =>

      manifest.some(row => row[0] === name)

    ),

    "REQUIRED_SNAPSHOT_FILE_MISSING"

  );


  ensure(

    JSON.stringify(manifest) ===

      JSON.stringify(stored.manifest),

    "MANIFEST_MISMATCH"

  );


  ensure(

    sha256(JSON.stringify(manifest)) ===

      snapshotId,

    "SNAPSHOT_HASH_MISMATCH"

  );


  ensure(

    totalBytes.toString() ===

      stored.total_bytes,

    "SNAPSHOT_TOTAL_SIZE_MISMATCH"

  );


  console.log(

    "[SNAPSHOT_RECONCILIATION] PASS"

  );


  return {

    snapshotId,

    files: result.rowCount,

    totalBytes: totalBytes.toString(),

    mismatches: 0

  };

}


/* ==========================================
   COMPARE SNAPSHOT TO CURRENT FILES

   Changes are reported, never overwritten.
========================================== */

function compareCurrent(sourceManifest) {

  const current = captureSource();


  const original = new Map(

    sourceManifest.map(row => [

      row[0],

      row[1]

    ])

  );


  const latest = new Map(

    current.manifest.map(row => [

      row[0],

      row[1]

    ])

  );


  const filenames = new Set([

    ...original.keys(),

    ...latest.keys()

  ]);


  const changed = [...filenames].filter(

    filename =>

      original.get(filename) !==

      latest.get(filename)

  );


  return {

    sourceStillMatches: changed.length === 0,

    changedFiles: changed.sort()

  };

}


/* ==========================================
   MIGRATION COMMANDS
========================================== */



/* ==========================================
   GAME HISTORY & STATE DELTA AUDIT

   V3.0I.4C.3G.4D.9A

   READ ONLY
   NO SETTLEMENT REPLAY
   NO WALLET MODIFICATION
========================================== */

const GAME_DELTA_VERSION =
  "V3.0I.4C.3G.4D.9A";


function gamePass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   GAME FILE CLASSIFICATION
========================================== */

function classifyGameFile(filename) {

  if (filename === "wheel8_user_history.json") {

    return "PLAYER_FINANCIAL_HISTORY";

  }

  if (filename.endsWith("_round_count.json")) {

    return "ROUND_COUNTER";

  }

  if (filename.endsWith("_history.json")) {

    return "GAME_HISTORY";

  }

  return "PERSISTENT_GAME_STATE";

}


/* ==========================================
   SAFE GAME STRUCTURE SUMMARY
========================================== */

function summarizeGamePayload(filename, raw) {

  const data = JSON.parse(

    new TextDecoder(
      "utf-8",
      { fatal: true }
    ).decode(raw)

  );

  ensure(

    Array.isArray(data) ||
    isObject(data),

    "INVALID_ARCHIVED_GAME_STRUCTURE"

  );

  const summary = {

    kind: Array.isArray(data)
      ? "array"
      : "object",

    records: Array.isArray(data)
      ? data.length
      : Object.keys(data).length

  };

  if (
    filename.endsWith("_round_count.json")
  ) {

    ensure(

      isObject(data) &&

      Number.isSafeInteger(data.count) &&

      data.count >= 0 &&

      Number.isSafeInteger(data.dayTs) &&

      data.dayTs >= 0,

      "INVALID_ARCHIVED_ROUND_COUNTER"

    );

    summary.roundCounter = {

      count: data.count,

      dayTs: data.dayTs

    };

  }

  return summary;

}


/* ==========================================
   COMPARE ONE GAME FILE
========================================== */

function compareGameFile(filename, old, current) {

  const classification =
    classifyGameFile(filename);

  if (!old || !current) {

    return {

      filename,

      classification,

      status: current
        ? "SOURCE_ONLY"
        : "ARCHIVE_ONLY",

      archivedSha256:
        old?.sha256 ?? null,

      sourceSha256:
        current?.hash ?? null,

      reviewRequired: true

    };

  }

  const archived = summarizeGamePayload(

    filename,
    old.payload

  );

  const source = summarizeGamePayload(

    filename,
    current.raw

  );

  ensure(

    archived.kind === old.json_kind &&

    source.kind === current.kind,

    "GAME_JSON_KIND_MISMATCH"

  );

  const identical =

    old.sha256 === current.hash &&

    old.byte_count === current.bytes &&

    old.payload.equals(current.raw);

  const report = {

    filename,

    classification,

    status: identical
      ? "UNCHANGED"
      : "CONTENT_CHANGED",

    archivedSha256:
      old.sha256,

    sourceSha256:
      current.hash,

    archivedBytes:
      old.byte_count,

    sourceBytes:
      current.bytes,

    byteDifference:

      current.bytes -
      old.byte_count,

    archivedKind:
      archived.kind,

    sourceKind:
      source.kind,

    structureChanged:

      archived.kind !== source.kind,

    archivedTopLevelRecords:
      archived.records,

    sourceTopLevelRecords:
      source.records,

    topLevelRecordDifference:

      source.records -
      archived.records,

    exactByteMatch: identical,

    reviewRequired: !identical

  };


  /* Round counter metadata only */

  if (
    archived.roundCounter &&
    source.roundCounter
  ) {

    const a = archived.roundCounter;

    const b = source.roundCounter;

    report.roundCounter = {

      archivedCount: a.count,

      sourceCount: b.count,

      archivedDayTs: a.dayTs,

      sourceDayTs: b.dayTs,

      dayChanged:
        a.dayTs !== b.dayTs,

      countDifference:
        b.count - a.count,

      sameDayCounterDecreased:

        a.dayTs === b.dayTs &&
        b.count < a.count,

      dayTimestampRegressed:
        b.dayTs < a.dayTs

    };

  }

  return report;

}


/* ==========================================
   READ-ONLY GAME DELTA AUDIT
========================================== */

async function runGameDeltaAudit() {

  const backup = require("./lsp-pg-backup");

  const registry = require(
    "./lsp-migration-baseline"
  );

  console.log(

    "[GAME DELTA " +
    GAME_DELTA_VERSION +
    "] START"

  );

  ensure(

    registry.ACTIVE_REVISION ===
      "SOCIAL_RECONCILIATION" &&

    backup.minimumManifest() === 5,

    "SOCIAL_BASELINE_REQUIRED"

  );

  const source = captureSource();

  gamePass("GAME_SOURCE_CAPTURED");

  const client = await db.getPool().connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    const guard = await client.query(`

      SELECT

        current_setting(
          'transaction_read_only'
        ) AS read_only,

        current_setting(
          'transaction_isolation'
        ) AS isolation

    `);

    ensure(

      guard.rows[0].read_only === "on" &&

      guard.rows[0].isolation ===
        "repeatable read",

      "UNSAFE_GAME_AUDIT_TRANSACTION"

    );

    gamePass("READ_ONLY_GAME_TRANSACTION");


    /* Verify current approved database */

    const baseline = await backup.fingerprint(

      client,

      5

    );

    ensure(

      baseline.tables.length === 18 &&

      baseline.databaseFingerprint ===

        registry.getBaseline(18),

      "GAME_PRE_DELTA_BASELINE_MISMATCH"

    );

    gamePass("APPROVED_SOCIAL_BASELINE");


    /* Existing archive inventory */

    const snapshots = await client.query(`

      SELECT

        snapshot_id,

        file_count,

        total_bytes::text

      FROM lsp_game_stage.snapshots

      ORDER BY snapshot_id COLLATE "C"

    `);

    ensure(

      snapshots.rowCount === 1 &&

      snapshots.rows[0].file_count === 17 &&

      snapshots.rows[0].total_bytes ===
        "10000379",

      "GAME_ARCHIVE_INVENTORY_MISMATCH"

    );

    const archivedId =
      snapshots.rows[0].snapshot_id;

    const archived = await verifySnapshot(

      client,

      archivedId

    );

    gamePass("ORIGINAL_GAME_ARCHIVE_INTEGRITY");


    /* Retrieve authenticated archive payloads */

    const result = await client.query(`

      SELECT

        filename,

        sha256,

        byte_count,

        payload,

        json_kind

      FROM lsp_game_stage.files

      WHERE snapshot_id = $1

      ORDER BY filename COLLATE "C"

    `, [archivedId]);

    ensure(

      result.rowCount === archived.files,

      "GAME_ARCHIVE_PAYLOAD_COUNT_MISMATCH"

    );

    const oldFiles = new Map();

    for (const row of result.rows) {

      ensure(

        Buffer.isBuffer(row.payload) &&

        row.payload.length === row.byte_count &&

        row.payload.length <= MAX_FILE_BYTES &&

        sha256(row.payload) === row.sha256,

        "GAME_ARCHIVE_PAYLOAD_MISMATCH"

      );

      oldFiles.set(row.filename, row);

    }

    const sourceFiles = new Map(

      source.files.map(file => [

        file.filename,

        file

      ])

    );

    const filenames = [

      ...new Set([

        ...oldFiles.keys(),

        ...sourceFiles.keys()

      ])

    ].sort();

    const comparisons = filenames.map(

      filename => compareGameFile(

        filename,

        oldFiles.get(filename),

        sourceFiles.get(filename)

      )

    );

    gamePass("EXACT_GAME_PAYLOAD_COMPARISON");


    /* Recheck complete source manifest */

    const finalSource = captureSource();

    ensure(

      finalSource.snapshotId ===
        source.snapshotId &&

      JSON.stringify(finalSource.manifest) ===

        JSON.stringify(source.manifest),

      "GAME_SOURCE_CHANGED_DURING_AUDIT"

    );

    gamePass("GAME_SOURCE_STABILITY");


    const changed = comparisons.filter(

      item => item.status !== "UNCHANGED"

    );

    const roundCounterReview = comparisons

      .filter(item => item.roundCounter)

      .map(item => ({

        filename: item.filename,

        ...item.roundCounter

      }));

    const comparisonDigest = sha256(

      JSON.stringify({

        databaseFingerprint:
          baseline.databaseFingerprint,

        archivedSnapshotId:
          archivedId,

        sourceSnapshotId:
          source.snapshotId,

        sourceManifest:
          source.manifest,

        comparisons

      })

    );

    await client.query("ROLLBACK");

    gamePass("READ_ONLY_TRANSACTION_CLOSED");

    console.log("\n[GAME DELTA DEEP AUDIT REPORT]");

    console.log(JSON.stringify({

      version: GAME_DELTA_VERSION,

      activeRevision:
        registry.ACTIVE_REVISION,

      manifestVersion: 5,

      tablesVerified: 18,

      databaseFingerprint:
        baseline.databaseFingerprint,

      archivedSnapshotId:
        archivedId,

      sourceSnapshotId:
        source.snapshotId,

      archivedFiles:
        archived.files,

      sourceFiles:
        source.files.length,

      archivedBytes:
        archived.totalBytes,

      sourceBytes:
        source.totalBytes,

      missingOptional:
        source.missingOptional,

      unchangedFiles:

        comparisons.filter(

          row => row.status === "UNCHANGED"

        ).length,

      changedFiles:

        changed.map(row => row.filename),

      changedFileCount:
        changed.length,

      comparisons,

      roundCounterReview,

      sourceManifest:
        source.manifest,

      comparisonDigest,

      archiveIntegrity: true,

      sourceStable: true,

      sourceStillMatchesArchive:
        changed.length === 0,

      activeRoundStateVerified: false,

      settlementIntegrityVerified: false,

      historicalFinancialEvidenceStatus:
        "INCOMPLETE",

      databaseRowsModified: false,

      jsonFilesModified: false,

      settlementReplayed: false,

      walletModified: false,

      migrationPlanApproved: false,

      commitAllowed: false,

      productionCutover: false,

      status: "PASS_GAME_DELTA_DEEP_AUDIT"

    }, null, 2));

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch {}

    client.release(true);

  }

}


/* ==========================================
   GAME IMMUTABLE SNAPSHOT REHEARSAL

   V3.0I.4C.3G.4D.9B

   APPEND ONLY
   REHEARSAL ONLY
   ALWAYS ROLLBACK
========================================== */

const GAME_REHEARSAL_VERSION =
  "V3.0I.4C.3G.4D.9B";

const GAME_REHEARSAL_PIN = Object.freeze({

  databaseFingerprint:
    "fb7788620b428b1b2450d6ff7023a1a8c665b8a10e427279c5d4228bc252e576",

  archivedSnapshotId:
    "62ab5ecec01a65437fbba7987a160786ad3435c8835afb3c2b94e63df64130c0",

  sourceSnapshotId:
    "1738135b5f8346ccc8606a3dd1b6bf5383a91288d49329c82a6a37eba121a942",

  comparisonDigest:
    "b3f5548b92ec606d7c79f0414559eb02b5a931d8225ea43f291c87515295cc4e",

  archivedFiles: 17,

  sourceFiles: 17,

  archivedBytes: 10000379,

  sourceBytes: 10286403,

  combinedBytes: 20286782,

  changedFiles: Object.freeze([

    "dtp_history.json",

    "dtp_round_count.json",

    "time_race_history.json",

    "time_race_round_count.json",

    "wheel8_history.json",

    "wheel8_round_count.json",

    "wheel8_user_history.json"

  ])

});


const GAME_CHANGE_SCOPE = Object.freeze([

  "lsp_game_stage.snapshots",

  "lsp_game_stage.files"

]);


function pinnedGameSource() {

  const source = captureSource();

  ensure(

    source.snapshotId ===
      GAME_REHEARSAL_PIN.sourceSnapshotId &&

    source.files.length === 17 &&

    source.totalBytes ===
      GAME_REHEARSAL_PIN.sourceBytes &&

    source.missingOptional.length === 0,

    "PINNED_GAME_SOURCE_MISMATCH"

  );

  gamePass("PINNED_GAME_SOURCE");

  return source;

}

/* ==========================================
   GAME MAINTENANCE GUARD
========================================== */

async function verifyGameMaintenance() {

  ensure(

    process.env.LSP_WALLET_WRITERS_STOPPED ===
      "ALL_OTHER_WRITERS_STOPPED",

    "GAME_WRITER_CONFIRMATION_REQUIRED"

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

  ensure(
    response.ok,
    "GAME_MAINTENANCE_UNAVAILABLE"
  );

  const guard = await response.json();

  ensure(

    guard.mode ===
      "WALLET_MIGRATION_EXCLUSIVE" &&

    Number.isSafeInteger(guard.pid) &&

    guard.pid > 0,

    "GAME_EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

  gamePass("GAME_MAINTENANCE_GUARD");

  return guard.pid;

}


/* ==========================================
   DATABASE TARGET VERIFICATION
========================================== */

async function verifyGameDatabase(client) {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  const expectedHost =
    process.env.LSP_WALLET_EXPECTED_DB_HOST;

  const expectedName =
    process.env.LSP_WALLET_EXPECTED_DB_NAME;

  ensure(

    expectedHost &&

    expectedName &&

    url.hostname === expectedHost &&

    decodeURIComponent(
      url.pathname.slice(1)
    ) === expectedName &&

    !/^lsp_restore/i.test(expectedName),

    "GAME_DATABASE_TARGET_MISMATCH"

  );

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

    row.database === expectedName &&

    Math.floor(row.version / 10000) === 18 &&

    row.tls === true,

    "GAME_DATABASE_IDENTITY_MISMATCH"

  );

  gamePass("GAME_DATABASE_IDENTITY");

}


/* ==========================================
   GLOBAL MIGRATION LOCKS
========================================== */

async function acquireGameRehearsalLocks(
  client,
  backup
) {

  for (const id of [
    303001,
    303005,
    303006,
    303007
  ]) {

    const result = await client.query(`

      SELECT pg_try_advisory_xact_lock(
        $1::bigint
      ) AS locked

    `, [id]);

    ensure(

      result.rows[0].locked === true,

      "GAME_MIGRATION_LOCK_BUSY"

    );

  }

  const tables = backup

    .manifestTables(5)

    .map(([name]) => name);

  ensure(

    tables.length === 18,

    "GAME_TABLE_INVENTORY_MISMATCH"

  );

  await client.query(

    "LOCK TABLE " +

      tables.join(", ") +

      " IN SHARE ROW EXCLUSIVE MODE"

  );

  gamePass("GAME_MIGRATION_LOCKS");

  gamePass("GAME_BACKUP_COORDINATION");

  gamePass("GLOBAL_18_TABLE_WRITE_LOCKS");

}


/* ==========================================
   UNEXPECTED WRITE SIDE EFFECT GUARD
========================================== */

async function verifyGameWriteGuards(client) {

  const result = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::integer

        FROM pg_trigger

        WHERE tgrelid = ANY($1::regclass[])

          AND NOT tgisinternal

      ) AS triggers,

      (

        SELECT COUNT(*)::integer

        FROM pg_rewrite

        WHERE ev_class = ANY($1::regclass[])

      ) AS rules

  `, [GAME_CHANGE_SCOPE]);

  ensure(

    result.rows[0].triggers === 0 &&

    result.rows[0].rules === 0,

    "GAME_UNEXPECTED_TRIGGER_OR_RULE"

  );

  gamePass("GAME_WRITE_GUARDS");

}


/* ==========================================
   DATABASE STORAGE CAPACITY CHECK
========================================== */

async function checkGameStorage(client) {

  const result = await client.query(`

    SELECT

      pg_database_size(
        current_database()
      )::text AS database_bytes,

      pg_total_relation_size(
        'lsp_game_stage.snapshots'::regclass
      )::text AS snapshot_table_bytes,

      pg_total_relation_size(
        'lsp_game_stage.files'::regclass
      )::text AS file_table_bytes

  `);

  const row = result.rows[0];

  const databaseBytes =
    BigInt(row.database_bytes);

  const databaseLimit =
    128n * 1024n * 1024n;

  /*
   * Conservative rehearsal capacity estimate.
   * Not an exact pg_dump size prediction.
   */

  const additionalReserve =

    BigInt(GAME_REHEARSAL_PIN.sourceBytes) * 2n +

    16n * 1024n * 1024n;

  ensure(

    databaseBytes + additionalReserve <=
      databaseLimit,

    "GAME_DATABASE_CAPACITY_REVIEW_REQUIRED"

  );

  gamePass("GAME_STORAGE_CAPACITY_ESTIMATE");

  return {

    databaseBytes:
      databaseBytes.toString(),

    snapshotTableBytes:
      row.snapshot_table_bytes,

    fileTableBytes:
      row.file_table_bytes,

    additionalReserveBytes:
      additionalReserve.toString(),

    configuredDatabaseLimitBytes:
      databaseLimit.toString(),

    combinedRawSnapshotBytes:
      GAME_REHEARSAL_PIN.combinedBytes,

    backupDumpSizeVerified: false

  };

}

/* ==========================================
   VERIFY EXACT DEEP AUDIT PLAN
========================================== */

async function verifyGameAuditPlan(
  client,
  source,
  before
) {

  const pin = GAME_REHEARSAL_PIN;

  const result = await client.query(`

    SELECT

      filename,

      sha256,

      byte_count,

      payload,

      json_kind

    FROM lsp_game_stage.files

    WHERE snapshot_id = $1

    ORDER BY filename COLLATE "C"

  `, [pin.archivedSnapshotId]);

  ensure(

    result.rowCount === 17,

    "GAME_ARCHIVED_FILE_COUNT_MISMATCH"

  );

  const oldFiles = new Map();

  for (const row of result.rows) {

    ensure(

      Buffer.isBuffer(row.payload) &&

      row.payload.length === row.byte_count &&

      row.payload.length <= MAX_FILE_BYTES &&

      sha256(row.payload) === row.sha256,

      "GAME_ARCHIVED_PAYLOAD_MISMATCH"

    );

    oldFiles.set(row.filename, row);

  }

  const sourceFiles = new Map(

    source.files.map(file => [
      file.filename,
      file
    ])

  );

  const filenames = [

    ...new Set([

      ...oldFiles.keys(),

      ...sourceFiles.keys()

    ])

  ].sort();

  const comparisons = filenames.map(

    filename => compareGameFile(

      filename,

      oldFiles.get(filename),

      sourceFiles.get(filename)

    )

  );

  const changed = comparisons

    .filter(row => row.status !== "UNCHANGED")

    .map(row => row.filename);

  ensure(

    comparisons.length === 17 &&

    JSON.stringify(changed) ===

      JSON.stringify(pin.changedFiles),

    "GAME_APPROVED_CHANGE_SCOPE_MISMATCH"

  );

  ensure(

    comparisons.every(row =>

      ["UNCHANGED", "CONTENT_CHANGED"]
        .includes(row.status) &&

      row.structureChanged === false

    ),

    "GAME_UNEXPECTED_STRUCTURE_CHANGE"

  );

  const comparisonDigest = sha256(

    JSON.stringify({

      databaseFingerprint:
        before.databaseFingerprint,

      archivedSnapshotId:
        pin.archivedSnapshotId,

      sourceSnapshotId:
        source.snapshotId,

      sourceManifest:
        source.manifest,

      comparisons

    })

  );

  ensure(

    comparisonDigest ===
      pin.comparisonDigest,

    "GAME_AUDIT_DIGEST_MISMATCH"

  );

  gamePass("EXACT_7_FILE_CHANGE_SCOPE");

  gamePass("EXACT_GAME_DEEP_AUDIT_PLAN");

  return comparisonDigest;

}


/* ==========================================
   VERIFY ORIGINAL SNAPSHOT METADATA
========================================== */

async function readOriginalGameMetadata(client) {

  const result = await client.query(`

    SELECT

      snapshot_id,

      manifest,

      file_count,

      total_bytes::text,

      created_at::text

    FROM lsp_game_stage.snapshots

    WHERE snapshot_id = $1

  `, [GAME_REHEARSAL_PIN.archivedSnapshotId]);

  ensure(

    result.rowCount === 1,

    "ORIGINAL_GAME_SNAPSHOT_NOT_FOUND"

  );

  return result.rows[0];

}


/* ==========================================
   EXACT TWO-TABLE CHANGE VERIFICATION
========================================== */

function verifyGameChangeScope(before, after) {

  ensure(

    before.tables.length === 18 &&

    after.tables.length === 18,

    "GAME_TABLE_INVENTORY_CHANGED"

  );

  const changed = [];

  const preserved = [];

  for (let i = 0; i < 18; i++) {

    const old = before.tables[i];

    const current = after.tables[i];

    ensure(

      old.name === current.name,

      "GAME_TABLE_ORDER_CHANGED"

    );

    if (GAME_CHANGE_SCOPE.includes(old.name)) {

      const expectedIncrease =

        old.name === "lsp_game_stage.snapshots"

          ? 1

          : 17;

      ensure(

        current.records ===
          old.records + expectedIncrease &&

        current.digest !== old.digest,

        "GAME_APPEND_SCOPE_MISMATCH"

      );

      changed.push(old.name);

    } else {

      ensure(

        old.records === current.records &&

        old.digest === current.digest,

        "GAME_PROTECTED_TABLE_CHANGED"

      );

      preserved.push(old.name);

    }

  }

  ensure(

    changed.length === 2 &&

    preserved.length === 16,

    "GAME_GLOBAL_CHANGE_SCOPE_MISMATCH"

  );

  gamePass("EXACT_2_GAME_TABLE_CHANGES");

  gamePass("OTHER_16_TABLES_UNCHANGED");

  gamePass("WALLET_LEDGER_COUNTER_PRESERVED");

  gamePass("AUTH_AND_SOCIAL_DATA_PRESERVED");

  return {

    changed,

    preserved

  };

}


/* ==========================================
   INDEPENDENT POST-ROLLBACK VERIFICATION
========================================== */

async function verifyGameRollback(
  backup,
  before
) {

  const client = await db.getPool().connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await verifyGameDatabase(client);

    const actual = await backup.fingerprint(
      client,
      5
    );

    ensure(

      actual.databaseFingerprint ===
        GAME_REHEARSAL_PIN.databaseFingerprint &&

      JSON.stringify(actual.tables) ===
        JSON.stringify(before.tables),

      "GAME_ROLLBACK_FINGERPRINT_MISMATCH"

    );

    const old = await verifySnapshot(

      client,

      GAME_REHEARSAL_PIN.archivedSnapshotId

    );

    ensure(

      old.files === 17 &&

      old.totalBytes ===
        String(GAME_REHEARSAL_PIN.archivedBytes),

      "GAME_ROLLBACK_ARCHIVE_MISMATCH"

    );

    const inventory = await client.query(`

      SELECT

        (

          SELECT COUNT(*)::integer

          FROM lsp_game_stage.snapshots

        ) AS snapshots,

        (

          SELECT COUNT(*)::integer

          FROM lsp_game_stage.files

        ) AS files

    `);

    ensure(

      inventory.rows[0].snapshots === 1 &&

      inventory.rows[0].files === 17,

      "GAME_ROLLBACK_INVENTORY_MISMATCH"

    );

    await client.query("ROLLBACK");

    gamePass("INDEPENDENT_GAME_ROLLBACK_VERIFIED");

    return actual.databaseFingerprint;

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch {}

    client.release(true);

  }

}


/* ==========================================
   MAIN GAME ATOMIC REHEARSAL
========================================== */


/* ==========================================
   CONTROLLED GAME PERSISTENT COMMIT

   V3.0I.4C.3G.4D.9D
========================================== */

const GAME_COMMIT_VERSION =
  "V3.0I.4C.3G.4D.9D";

const GAME_COMMIT_APPROVAL =
  "APPROVE_IMMUTABLE_GAME_SNAPSHOT";

const GAME_COMMIT_JOURNAL = path.join(

  DATA_DIR,

  "game-migration-v3-commit-journal.json"

);

const GAME_COMMIT_PIN = Object.freeze({

  requestId:
    "migration-game-reconcile-v3",

  combinedFileDigest:
    "ecddfa640f7f1c5f31cffac19070865b8cafe6bce1a2eef54342b25524886a0a",

  pgBackup: Object.freeze({

    filename:
      "lsp-pg-2026-11-30T14-50-10-304Z-de6866c1e75c34ab01a31fd3e46de37d.lspenc",

    sha256:
      "aba7d13b655397425f58d6ce1499a3704456b9b0a1e69f9e5c21387688c8b455",

    bytes: 2608869

  }),

  jsonBackup: Object.freeze({

    filename:
      "hourly-2026-11-30T15-54-18-525Z.lspbak",

    sha256:
      "a557d3c447e86d55d0bc67eb2fcd7771792a8243ed3549b59bc17251dfb3754f",

    bytes: 157975

  }),

  capacityTest: Object.freeze({

    targetDatabase:
      "lsp_restore_game_trial_v18",

    databaseFingerprint:
      "9308b81db18a58b67dd6980a995f5745da5b64eb55e670c2fb92a73dfed5da8a",

    dumpSha256:
      "9c5ef8bde6110003520e19253de003a0ed32547b07c6e388f6bc8153e1e7c77a",

    dumpBytes: 5082120,

    maxDumpBytes: 33554432,

    tablesVerified: 18

  })

});


function assertNoGameCommitJournal() {

  try {

    fs.lstatSync(GAME_COMMIT_JOURNAL);

  } catch (error) {

    if (error.code === "ENOENT") {

      return;

    }

    throw error;

  }

  ensure(

    false,

    "GAME_COMMIT_JOURNAL_ALREADY_EXISTS"

  );

}


/* ==========================================
   VERIFY EXACT COMBINED FILE DIGEST
========================================== */

function verifyGameCombinedDigest(snapshot) {

  const table = snapshot.tables.find(

    item =>

      item.name === "lsp_game_stage.files"

  );

  ensure(

    table &&

    table.records === 34 &&

    table.digest ===

      GAME_COMMIT_PIN.combinedFileDigest,

    "GAME_COMBINED_FILE_DIGEST_MISMATCH"

  );

  gamePass("EXACT_COMBINED_GAME_FILE_DIGEST");

}

/* ==========================================
   VERIFY PINNED POSTGRESQL R2 BACKUP
========================================== */

function verifyGamePgBackup() {

  const { execFileSync } =
    require("node:child_process");

  const pin = GAME_COMMIT_PIN.pgBackup;

  const output = execFileSync(

    process.execPath,

    [

      path.join(
        __dirname,
        "lsp-pg-offsite-backup.js"
      ),

      "--verify",

      pin.filename

    ],

    {

      encoding: "utf8",

      timeout: 180000,

      maxBuffer: 2 * 1024 * 1024,

      stdio: ["ignore", "pipe", "pipe"]

    }

  );

  const match = output.match(

    /\[POSTGRESQL OFFSITE BACKUP REPORT\]\s*(\{[\s\S]*?\})\s*\[LSP DATABASE/

  );

  ensure(

    !!match,

    "GAME_PG_BACKUP_REPORT_MISSING"

  );

  const report = JSON.parse(match[1]);

  ensure(

    report.status === "PASS_OFFSITE_BACKUP" &&

    report.filename === pin.filename &&

    report.localSha256 === pin.sha256 &&

    report.remoteSha256 === pin.sha256 &&

    report.encryptedBytes === pin.bytes &&

    report.remoteBytes === pin.bytes &&

    report.databaseFingerprint ===

      GAME_REHEARSAL_PIN.databaseFingerprint &&

    report.manifestVersion === 5 &&

    report.tablesVerified === 18 &&

    report.endToEndIntegrity === true &&

    report.remoteDownloadVerified === true,

    "GAME_PG_BACKUP_VERIFICATION_FAILED"

  );

  gamePass("PINNED_GAME_PG_OFFSITE_BACKUP");

}


/* ==========================================
   FRESH JSON BACKUP — DIRECT R2 READBACK
========================================== */

async function verifyGameJsonRemoteBackup() {

  const {

    S3Client,

    GetObjectCommand

  } = require("@aws-sdk/client-s3");

  const pin = GAME_COMMIT_PIN.jsonBackup;

  const accountId =
    process.env.LSP_R2_BACKUP_ACCOUNT_ID;

  const bucket =
    process.env.LSP_R2_BACKUP_BUCKET;

  const accessKeyId =
    process.env.LSP_R2_BACKUP_ACCESS_KEY_ID;

  const secretAccessKey =
    process.env.LSP_R2_BACKUP_SECRET_ACCESS_KEY;

  ensure(

    process.env.LSP_R2_BACKUP_ENABLED === "true" &&

    /^[a-f0-9]{32}$/i.test(accountId || "") &&

    bucket &&

    accessKeyId &&

    secretAccessKey,

    "GAME_R2_BACKUP_CONFIGURATION_REQUIRED"

  );

  const s3 = new S3Client({

    region: "auto",

    endpoint:

      "https://" +

      accountId +

      ".r2.cloudflarestorage.com",

    forcePathStyle: true,

    maxAttempts: 2,

    requestChecksumCalculation:
      "WHEN_REQUIRED",

    responseChecksumValidation:
      "WHEN_REQUIRED",

    credentials: {

      accessKeyId,

      secretAccessKey

    }

  });

  const signal = AbortSignal.timeout(60000);

  let body;

  const abortBody = () =>

    body?.destroy?.();

  try {

    const result = await s3.send(

      new GetObjectCommand({

        Bucket: bucket,

        Key:

          "livestreampro/database/" +

          pin.filename

      }),

      { abortSignal: signal }

    );

    body = result.Body;

    signal.addEventListener(

      "abort",

      abortBody,

      { once: true }

    );

    signal.throwIfAborted();

    ensure(

      !!body &&

      result.ContentLength === pin.bytes &&

      result.Metadata?.sha256 === pin.sha256,

      "GAME_JSON_R2_METADATA_MISMATCH"

    );

    const digest =
      crypto.createHash("sha256");

    let bytes = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

      bytes += chunk.length;

      ensure(

        bytes <= pin.bytes,

        "GAME_JSON_R2_SIZE_LIMIT"

      );

      digest.update(chunk);

    }

    ensure(

      !signal.aborted &&

      bytes === pin.bytes &&

      digest.digest("hex") === pin.sha256,

      "GAME_JSON_R2_HASH_MISMATCH"

    );

    gamePass("PINNED_FRESH_GAME_JSON_R2_BACKUP");

  } finally {

    signal.removeEventListener(

      "abort",

      abortBody

    );

    body?.destroy?.();

    s3.destroy();

  }

}


/* ==========================================
   VERIFY RECOVERY OF ALL 7 CHANGED FILES
========================================== */

function verifyGameJsonRecovery(source) {

  const { execFileSync } =
    require("node:child_process");

  const pin = GAME_COMMIT_PIN.jsonBackup;

  const archive = path.join(

    DATA_DIR,

    "security-backups",

    pin.filename

  );

  const fd = fs.openSync(

    archive,

    fs.constants.O_RDONLY |

    fs.constants.O_NOFOLLOW

  );

  let encrypted;

  try {

    const stat = fs.fstatSync(fd);

    ensure(

      stat.isFile() &&

      stat.size === pin.bytes &&

      (stat.mode & 0o077) === 0,

      "GAME_JSON_BACKUP_FILE_INVALID"

    );

    encrypted = fs.readFileSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  let work;

  try {

    ensure(

      encrypted.length === pin.bytes &&

      sha256(encrypted) === pin.sha256,

      "GAME_JSON_BACKUP_HASH_MISMATCH"

    );

    work = fs.mkdtempSync(

      "/dev/shm/lsp-game-commit-"

    );

    fs.chmodSync(work, 0o700);

    const privateArchive = path.join(

      work,

      "verified.lspbak"

    );

    fs.writeFileSync(

      privateArchive,

      encrypted,

      {

        flag: "wx",

        mode: 0o600

      }

    );

    const restored = path.join(

      work,

      "restored"

    );

    execFileSync(

      process.execPath,

      [

        path.join(

          __dirname,

          "security-database.js"

        ),

        "extract",

        privateArchive,

        restored

      ],

      {

        timeout: 120000,

        maxBuffer: 1024 * 1024,

        stdio: ["ignore", "pipe", "pipe"]

      }

    );

    for (const filename of

      GAME_REHEARSAL_PIN.changedFiles

    ) {

      const expected = source.files.find(

        item => item.filename === filename

      );

      ensure(

        !!expected,

        "GAME_RECOVERY_MANIFEST_ENTRY_MISSING"

      );

      const recovered = path.join(

        restored,

        filename

      );

      const stat = fs.lstatSync(recovered);

      ensure(

        stat.isFile() &&

        !stat.isSymbolicLink() &&

        stat.size === expected.bytes,

        "GAME_RECOVERED_FILE_INVALID"

      );

      const raw = fs.readFileSync(recovered);

      try {

        ensure(

          sha256(raw) === expected.hash &&

          raw.equals(expected.raw),

          "GAME_RECOVERED_FILE_MISMATCH"

        );

      } finally {

        raw.fill(0);

      }

      gamePass(

        "RECOVERED_GAME_" + filename

      );

    }

    gamePass("ALL_7_CHANGED_GAME_FILES_RECOVERED");

  } finally {

    encrypted?.fill(0);

    if (work) {

      fs.rmSync(work, {

        recursive: true,

        force: true

      });

    }

  }

}


/* ==========================================
   COMPLETE GAME BACKUP GUARD
========================================== */

async function verifyGameCommitBackups(source) {

  assertNoGameCommitJournal();

  verifyGamePgBackup();

  await verifyGameJsonRemoteBackup();

  verifyGameJsonRecovery(source);

  pinnedGameSource();

  gamePass("ALL_GAME_PRECOMMIT_BACKUPS_VERIFIED");

}


/* ==========================================
   DURABLE GAME COMMIT JOURNAL
========================================== */

function writeGameCommitJournal(

  before,

  trial,

  report

) {

  assertNoGameCommitJournal();

  verifyGameChangeScope(before, trial);

  verifyGameCombinedDigest(trial);

  const journal = {

    version: GAME_COMMIT_VERSION,

    requestId: GAME_COMMIT_PIN.requestId,

    approval: GAME_COMMIT_APPROVAL,

    createdAt: new Date().toISOString(),

    classification:

      "append_only_immutable_game_snapshot",

    archivedSnapshotId:

      GAME_REHEARSAL_PIN.archivedSnapshotId,

    appendedSnapshotId:

      GAME_REHEARSAL_PIN.sourceSnapshotId,

    comparisonDigest:

      GAME_REHEARSAL_PIN.comparisonDigest,

    sourceManifest:

      report.sourceManifest,

    before: {

      databaseFingerprint:

        before.databaseFingerprint,

      tables: before.tables

    },

    after: {

      databaseFingerprint:

        trial.databaseFingerprint,

      tables: trial.tables

    },

    combinedInventory:

      report.combinedInventory,

    changedTables:

      report.changedTables,

    protectedTables:

      report.protectedTables,

    pgBackup:

      GAME_COMMIT_PIN.pgBackup,

    jsonBackup:

      GAME_COMMIT_PIN.jsonBackup,

    capacityTest:

      GAME_COMMIT_PIN.capacityTest,

    originalSnapshotPreserved: true,

    financialDataPreserved: true,

    settlementReplayed: false,

    historicalFinancialEvidenceStatus:

      "INCOMPLETE"

  };

  const raw = Buffer.from(

    JSON.stringify(journal, null, 2),

    "utf8"

  );

  const fd = fs.openSync(

    GAME_COMMIT_JOURNAL,

    "wx",

    0o600

  );

  try {

    fs.writeFileSync(fd, raw);

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  const directory = fs.openSync(

    DATA_DIR,

    "r"

  );

  try {

    fs.fsyncSync(directory);

  } finally {

    fs.closeSync(directory);

  }

  const digest = sha256(raw);

  ensure(

    sha256(

      fs.readFileSync(GAME_COMMIT_JOURNAL)

    ) === digest,

    "GAME_JOURNAL_READBACK_FAILED"

  );

  gamePass("DURABLE_GAME_PRECOMMIT_JOURNAL");

  console.log(

    "[GAME JOURNAL SHA256]",

    digest

  );

  console.log(

    "[GAME EXPECTED COMMIT FINGERPRINT]",

    trial.databaseFingerprint

  );

}


/* ==========================================
   READ EXISTING GAME JOURNAL
========================================== */

function readGameCommitJournal() {

  const fd = fs.openSync(

    GAME_COMMIT_JOURNAL,

    fs.constants.O_RDONLY |

    fs.constants.O_NOFOLLOW

  );

  try {

    const stat = fs.fstatSync(fd);

    ensure(

      stat.isFile() &&

      stat.size > 0 &&

      stat.size <= 256 * 1024 &&

      (stat.mode & 0o777) === 0o600 &&

      stat.uid === process.getuid(),

      "INVALID_GAME_COMMIT_JOURNAL"

    );

    const raw = fs.readFileSync(fd);

    return {

      data: JSON.parse(raw.toString("utf8")),

      sha256: sha256(raw)

    };

  } finally {

    fs.closeSync(fd);

  }

}



/* ==========================================
   INDEPENDENT GAME COMMIT VERIFICATION
========================================== */

async function verifyGameCommitted() {

  const backup = require("./lsp-pg-backup");

  const { isDeepStrictEqual: equal } =

    require("node:util");

  const pin = GAME_REHEARSAL_PIN;

  const maintenancePid =

    await verifyGameMaintenance();

  const source = pinnedGameSource();

  const journal = readGameCommitJournal();

  const j = journal.data;

  ensure(

    j.version === GAME_COMMIT_VERSION &&

    j.requestId === GAME_COMMIT_PIN.requestId &&

    j.approval === GAME_COMMIT_APPROVAL &&

    j.archivedSnapshotId ===

      pin.archivedSnapshotId &&

    j.appendedSnapshotId ===

      pin.sourceSnapshotId &&

    j.comparisonDigest ===

      pin.comparisonDigest &&

    j.before.databaseFingerprint ===

      pin.databaseFingerprint &&

    equal(j.sourceManifest, source.manifest) &&

    equal(j.pgBackup, GAME_COMMIT_PIN.pgBackup) &&

    equal(j.jsonBackup, GAME_COMMIT_PIN.jsonBackup) &&

    equal(j.capacityTest, GAME_COMMIT_PIN.capacityTest),

    "GAME_COMMIT_JOURNAL_PLAN_MISMATCH"

  );

  for (const snapshot of [j.before, j.after]) {

    ensure(

      Array.isArray(snapshot.tables) &&

      snapshot.tables.length === 18 &&

      sha256(

        JSON.stringify(snapshot.tables)

      ) === snapshot.databaseFingerprint,

      "GAME_JOURNAL_FINGERPRINT_INVALID"

    );

  }

  verifyGameChangeScope(j.before, j.after);

  verifyGameCombinedDigest(j.after);

  gamePass("GAME_COMMIT_JOURNAL_INTEGRITY");


  const client = await db.getPool().connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );

    await verifyGameDatabase(client);

    const actual = await backup.fingerprint(

      client,

      5

    );


    /* Determine actual transaction outcome */

    if (

      actual.databaseFingerprint ===

        j.before.databaseFingerprint &&

      equal(actual.tables, j.before.tables)

    ) {

      console.error(

        "[GAME COMMIT] DATABASE STILL AT PRECOMMIT BASELINE"

      );

      console.error(

        "[GAME COMMIT] KEEP JOURNAL — DO NOT RETRY AUTOMATICALLY"

      );

      process.exitCode = 2;

      return;

    }

    ensure(

      actual.databaseFingerprint ===

        j.after.databaseFingerprint &&

      equal(actual.tables, j.after.tables),

      "GAME_COMMIT_STATE_UNRECOGNIZED"

    );

    gamePass("COMMITTED_GAME_18_TABLE_FINGERPRINT");

    const scope = verifyGameChangeScope(

      j.before,

      actual

    );

    verifyGameCombinedDigest(actual);


    /* Verify original and appended snapshots */

    const original = await verifySnapshot(

      client,

      pin.archivedSnapshotId

    );

    const appended = await verifySnapshot(

      client,

      pin.sourceSnapshotId

    );

    ensure(

      original.files === 17 &&

      original.totalBytes ===

        String(pin.archivedBytes) &&

      appended.files === 17 &&

      appended.totalBytes ===

        String(pin.sourceBytes),

      "GAME_COMMITTED_SNAPSHOT_MISMATCH"

    );

    await verifyGameAuditPlan(

      client,

      source,

      j.before

    );

    gamePass("COMMITTED_ORIGINAL_SNAPSHOT_PRESERVED");

    gamePass("COMMITTED_NEW_SNAPSHOT_VERIFIED");


    /* Verify complete archive inventory */

    const inventory = await client.query(`

      SELECT

        (

          SELECT COUNT(*)::integer

          FROM lsp_game_stage.snapshots

        ) AS snapshots,

        (

          SELECT COUNT(*)::integer

          FROM lsp_game_stage.files

        ) AS files,

        (

          SELECT COALESCE(

            SUM(byte_count), 0

          )::text

          FROM lsp_game_stage.files

        ) AS bytes

    `);

    ensure(

      inventory.rows[0].snapshots === 2 &&

      inventory.rows[0].files === 34 &&

      inventory.rows[0].bytes ===

        String(pin.combinedBytes),

      "GAME_COMMITTED_INVENTORY_MISMATCH"

    );

    gamePass("COMMITTED_2_SNAPSHOTS_34_FILES");


    /* Prepare actual baseline candidates */

    const baselines = {};

    for (const count of [14, 15, 16, 17, 18]) {

      baselines["tables" + count] = sha256(

        JSON.stringify(

          actual.tables.slice(0, count)

        )

      );

    }

    pinnedGameSource();

    ensure(

      await verifyGameMaintenance() ===

        maintenancePid,

      "GAME_MAINTENANCE_PROCESS_CHANGED"

    );

    await client.query("ROLLBACK");


    console.log(

      "\n[GAME PERSISTENT COMMIT REPORT]"

    );

    console.log(JSON.stringify({

      version: GAME_COMMIT_VERSION,

      requestId: GAME_COMMIT_PIN.requestId,

      manifestVersion: 5,

      tablesVerified: 18,

      journalSha256: journal.sha256,

      beforeDatabaseFingerprint:

        j.before.databaseFingerprint,

      databaseFingerprint:

        actual.databaseFingerprint,

      candidateRevision:

        "GAME_RECONCILIATION",

      baselines,

      tableDigests:

        actual.tables,

      originalSnapshot:

        original,

      appendedSnapshot:

        appended,

      combinedInventory:

        inventory.rows[0],

      changedTables:

        scope.changed,

      protectedTables:

        scope.preserved,

      originalSnapshotPreserved: true,

      financialDataPreserved: true,

      independentCommitVerified: true,

      synchronizationCommitted: true,

      jsonFilesModified: false,

      sourceStable: true,

      completeProcessVerification: false,

      activeRoundStateVerified: false,

      settlementIntegrityVerified: false,

      settlementReplayed: false,

      walletModified: false,

      historicalFinancialEvidenceStatus:

        "INCOMPLETE",

      baselineActivated: false,

      postCommitBackupVerified: false,

      postCommitRestoreVerified: false,

      productionCutover: false,

      status:

        "PASS_GAME_PERSISTENT_COMMIT"

    }, null, 2));

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch {}

    client.release(true);

  }

}



async function runGameRehearsal(
  persistentCommit = false
) {

  if (persistentCommit) {

    ensure(

      process.argv[2] === "--delta-commit" &&

      process.argv[3] === GAME_COMMIT_APPROVAL &&

      process.argv.length === 4,

      "EXPLICIT_GAME_COMMIT_APPROVAL_REQUIRED"

    );

    console.log(

      "[GAME MODE] APPROVED_PERSISTENT_COMMIT"

    );

  }

  const backup = require("./lsp-pg-backup");

  const registry = require(
    "./lsp-migration-baseline"
  );

  const pin = GAME_REHEARSAL_PIN;

  console.log(

    "[GAME ATOMIC REHEARSAL " +

      GAME_REHEARSAL_VERSION +

      "] START"

  );

  ensure(

    registry.ACTIVE_REVISION ===
      "SOCIAL_RECONCILIATION" &&

    registry.getBaseline(18) ===
      pin.databaseFingerprint &&

    backup.minimumManifest() === 5,

    "GAME_REHEARSAL_BASELINE_REQUIRED"

  );

  const maintenancePid =
    await verifyGameMaintenance();

const source = pinnedGameSource();

if (persistentCommit) {

  await verifyGameCommitBackups(source);

  ensure(

    await verifyGameMaintenance() ===
      maintenancePid,

    "GAME_MAINTENANCE_PROCESS_CHANGED"

  );

}

const client = await db.getPool().connect();

  let active = false;

  let before;

  let report;

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "READ COMMITTED READ WRITE"

    );

    active = true;

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL lock_timeout = '3s'"
    );

    await client.query(

      "SET LOCAL " +
      "idle_in_transaction_session_timeout = '60s'"

    );

    await verifyGameDatabase(client);

    await acquireGameRehearsalLocks(
      client,
      backup
    );


    if (persistentCommit) {

  assertNoGameCommitJournal();

}


    before = await backup.fingerprint(
      client,
      5
    );

    ensure(

      before.databaseFingerprint ===
        pin.databaseFingerprint &&

      before.tables.length === 18,

      "GAME_PRE_REHEARSAL_BASELINE_MISMATCH"

    );

    gamePass("PINNED_GAME_18_TABLE_BASELINE");

    await verifyGameWriteGuards(client);

    const storageBefore =
      await checkGameStorage(client);


    /* Verify original immutable snapshot */

    const original = await verifySnapshot(

      client,

      pin.archivedSnapshotId

    );

    ensure(

      original.files === 17 &&

      original.totalBytes ===
        String(pin.archivedBytes),

      "ORIGINAL_GAME_ARCHIVE_MISMATCH"

    );

    const originalMetadata =
      await readOriginalGameMetadata(client);

    const comparisonDigest =
      await verifyGameAuditPlan(
        client,
        source,
        before
      );


    /* Confirm new snapshot does not exist */

    const existing = await client.query(`

      SELECT COUNT(*)::integer AS records

      FROM lsp_game_stage.snapshots

      WHERE snapshot_id = $1

    `, [pin.sourceSnapshotId]);

    ensure(

      existing.rows[0].records === 0,

      "NEW_GAME_SNAPSHOT_ALREADY_EXISTS"

    );


    /* ======================================
       TEMPORARY APPEND — NEVER COMMIT
    ====================================== */

    const imported = await importSnapshot(

      client,

      source

    );

    ensure(

      imported === 17,

      "GAME_TRIAL_IMPORT_COUNT_MISMATCH"

    );

    gamePass("TRIAL_GAME_SNAPSHOT_APPENDED");


    /* Verify both snapshots independently */

    const oldVerified = await verifySnapshot(

      client,

      pin.archivedSnapshotId

    );

    const newVerified = await verifySnapshot(

      client,

      pin.sourceSnapshotId

    );

    ensure(

      oldVerified.files === 17 &&

      oldVerified.totalBytes ===
        String(pin.archivedBytes) &&

      newVerified.files === 17 &&

      newVerified.totalBytes ===
        String(pin.sourceBytes),

      "GAME_TRIAL_SNAPSHOT_MISMATCH"

    );

    const metadataAfter =
      await readOriginalGameMetadata(client);

    ensure(

      JSON.stringify(metadataAfter) ===
        JSON.stringify(originalMetadata),

      "ORIGINAL_GAME_METADATA_CHANGED"

    );

    /*
     * Reverify archive payloads and original
     * comparison digest after insertion.
     */

    await verifyGameAuditPlan(
      client,
      source,
      before
    );

    gamePass("ORIGINAL_GAME_SNAPSHOT_PRESERVED");

    gamePass("NEW_GAME_SNAPSHOT_VERIFIED");


    /* Verify combined inventory */

    const inventory = await client.query(`

      SELECT

        (

          SELECT COUNT(*)::integer

          FROM lsp_game_stage.snapshots

        ) AS snapshots,

        (

          SELECT COUNT(*)::integer

          FROM lsp_game_stage.files

        ) AS files,

        (

          SELECT COALESCE(
            SUM(byte_count), 0
          )::text

          FROM lsp_game_stage.files

        ) AS bytes

    `);

    ensure(

      inventory.rows[0].snapshots === 2 &&

      inventory.rows[0].files === 34 &&

      inventory.rows[0].bytes ===
        String(pin.combinedBytes),

      "GAME_COMBINED_INVENTORY_MISMATCH"

    );

    gamePass("TRIAL_2_SNAPSHOTS_34_FILES");


    /* Verify financial and global integrity */

    const trial = await backup.fingerprint(
      client,
      5
    );

    const scope = verifyGameChangeScope(
      before,
      trial
    );

    verifyGameCombinedDigest(trial);

    const trialBaselines = {};

    for (const count of [14, 15, 16, 17, 18]) {

      trialBaselines["tables" + count] = sha256(

        JSON.stringify(

          trial.tables.slice(0, count)

        )

      );

    }

    const storageTrial =
      await checkGameStorage(client);

    pinnedGameSource();

    ensure(

      await verifyGameMaintenance() ===
        maintenancePid,

      "GAME_MAINTENANCE_PROCESS_CHANGED"

    );

    report = {

  version: persistentCommit

  ? GAME_COMMIT_VERSION

  : GAME_REHEARSAL_VERSION,

mode: persistentCommit

  ? "APPROVED_PERSISTENT_COMMIT"

  : "REHEARSAL_ONLY",

      activeRevision:
        registry.ACTIVE_REVISION,

      manifestVersion: 5,

      tablesVerified: 18,

      comparisonDigest,

      archivedSnapshotId:
        pin.archivedSnapshotId,

      sourceSnapshotId:
        pin.sourceSnapshotId,

      beforeDatabaseFingerprint:
        before.databaseFingerprint,

      trialDatabaseFingerprint:
        trial.databaseFingerprint,

      trialBaselines,

      trialTableDigests:
        trial.tables,

      originalSnapshot:
        oldVerified,

      appendedSnapshot:
        newVerified,

      combinedInventory:
        inventory.rows[0],

      storageBefore,

      storageTrial,

      changedTables:
        scope.changed,

      protectedTables:
        scope.preserved,

      originalSnapshotPreserved: true,

      financialDataPreserved: true,

      sourceManifest:
        source.manifest

    };


    /* ======================================
       ALWAYS ROLLBACK
    ====================================== */

if (persistentCommit) {

  /* Verify final source and maintenance */

  pinnedGameSource();

  ensure(

    await verifyGameMaintenance() ===

      maintenancePid,

    "GAME_MAINTENANCE_PROCESS_CHANGED"

  );

  verifyGameCombinedDigest(trial);

  /*
   * Write and fsync journal BEFORE
   * sending PostgreSQL COMMIT.
   */

  writeGameCommitJournal(

    before,

    trial,

    report

  );


  /* Final safety check */

  pinnedGameSource();

  ensure(

    await verifyGameMaintenance() ===

      maintenancePid,

    "GAME_MAINTENANCE_PROCESS_CHANGED"

  );


  /* Actual persistent transaction */

  await client.query("COMMIT");

  active = false;

  gamePass("GAME_PERSISTENT_COMMIT_ACK");

} else {

  /* Normal rehearsal always rolls back */

  await client.query("ROLLBACK");

  active = false;

  gamePass(

    "GAME_ATOMIC_REHEARSAL_ROLLED_BACK"

  );

}

  } finally {

    if (active) {

      try {

        await client.query("ROLLBACK");

      } catch {}

    }

    client.release(true);

  }


  if (persistentCommit) {

  await verifyGameCommitted();

  return;

}


  /* Independent verification after rollback */

  const persistedFingerprint =
    await verifyGameRollback(
      backup,
      before
    );

  pinnedGameSource();

  ensure(

    await verifyGameMaintenance() ===
      maintenancePid,

    "GAME_MAINTENANCE_PROCESS_CHANGED"

  );

  console.log(
    "\n[GAME ATOMIC REHEARSAL REPORT]"
  );

  console.log(JSON.stringify({

    ...report,

    persistedDatabaseFingerprint:
      persistedFingerprint,

    independentRollbackVerified: true,

    transactionRolledBack: true,

    persistentDatabaseRowsModified: false,

    jsonFilesModified: false,

    sourceStable: true,

    maintenanceEndpointVerified: true,

    completeProcessVerification: false,

    activeRoundStateVerified: false,

    settlementIntegrityVerified: false,

    settlementReplayed: false,

    walletModified: false,

    historicalFinancialEvidenceStatus:
      "INCOMPLETE",

    migrationPlanApproved: false,

    synchronizationCommitted: false,

    commitAllowed: false,

    productionCutover: false,

    status: "PASS_GAME_ATOMIC_DELTA_REHEARSAL"

  }, null, 2));

}



async function run(mode, requestedId) {

  if (mode === "--delta-commit") {

    return runGameRehearsal(true);

  }

  if (mode === "--delta-verify") {

    ensure(

      !requestedId &&

      process.argv.length === 3,

      "UNEXPECTED_GAME_VERIFY_ARGUMENT"

    );

    return verifyGameCommitted();

  }

  if (mode === "--delta-rehearse") {

    ensure(

      !requestedId,

      "UNEXPECTED_GAME_REHEARSAL_ARGUMENT"

    );

    return runGameRehearsal();

  }

  if (mode === "--delta-audit") {

    ensure(
      !requestedId,
      "UNEXPECTED_GAME_AUDIT_ARGUMENT"
    );

    return runGameDeltaAudit();

  }

  console.log(

    "\n[LSP DATABASE V3.0E.1] START"

  );

  console.log("[MODE]", mode);


  /* READ ONLY INVENTORY */

  if (mode === "--audit") {

    const source = captureSource();


    console.table(

      source.files.map(file => ({

        file: file.filename,

        bytes: file.bytes,

        type: file.kind,

        topLevelRecords: file.records

      }))

    );


    console.log(

      JSON.stringify({

        version: VERSION,

        files: source.files.length,

        totalBytes: source.totalBytes,

        missingOptional:

          source.missingOptional,

        snapshotId: source.snapshotId,

        status: "PASS"

      }, null, 2)

    );


    console.log(

      "[LSP DATABASE V3.0E.1] AUDIT PASS"

    );

    return;

  }


  const source = mode === "--import"

    ? captureSource()

    : null;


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

    let snapshotId;


    if (mode === "--import") {

      await client.query(

        "SELECT pg_advisory_xact_lock($1)",

        [303005]

      );


      await createSchema(client);


      console.log("[GAME_SCHEMA] PASS");


      imported = await importSnapshot(

        client,

        source

      );


      snapshotId = source.snapshotId;


    } else {

      if (requestedId) {

        snapshotId = requestedId;

      } else {

        const latest = await client.query(`

          SELECT snapshot_id

          FROM lsp_game_stage.snapshots

          ORDER BY

            created_at DESC,

            snapshot_id DESC

          LIMIT 1

        `);


        ensure(

          latest.rowCount === 1,

          "NO_GAME_SNAPSHOT_FOUND"

        );


        snapshotId =

          latest.rows[0].snapshot_id;

      }

    }


    const report = await verifySnapshot(

      client,

      snapshotId

    );


    if (source) {

      ensure(

        report.files === source.files.length &&

        report.totalBytes ===

          source.totalBytes.toString(),

        "SOURCE_RECONCILIATION_FAILED"

      );

    }


    let comparison = null;


    if (mode === "--compare") {

      const result = await client.query(`

        SELECT manifest

        FROM lsp_game_stage.snapshots

        WHERE snapshot_id = $1

      `, [snapshotId]);


      comparison = compareCurrent(

        result.rows[0].manifest

      );

    }


    await client.query("COMMIT");


    active = false;


    console.log(

      "\n[GAME MIGRATION REPORT]"

    );


    console.log(

      JSON.stringify({

        version: VERSION,

        mode,

        imported,

        ...report,

        ...(comparison || {}),

        productionCutover: false,

        status: "PASS"

      }, null, 2)

    );


    if (

      comparison &&

      !comparison.sourceStillMatches

    ) {

      console.log(

        "[SOURCE] CURRENT_FILES_CHANGED"

      );

      console.log(

        "[SOURCE] ARCHIVED_SNAPSHOT_STILL_VALID"

      );

      process.exitCode = 2;

    }


    console.log(

      "[LSP DATABASE V3.0E.1] SNAPSHOT CHECKS PASS"

    );


    console.log(

      "[LSP DATABASE V3.0E.1] JSON NOT MODIFIED"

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

    client.release(

      broken || undefined

    );

  }

}


/* ==========================================
   SAFE COMMAND EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

  const snapshotId = process.argv[3];


if (![

  "--audit",

  "--import",

  "--verify",

  "--compare",

  "--delta-audit",

  "--delta-rehearse",

  "--delta-commit",

  "--delta-verify"

].includes(mode)) {

  console.log(
  "Usage: node lsp-game-migration.js --delta-audit"
);

console.log(
  "Usage: node lsp-game-migration.js --delta-rehearse"
);


    console.log(

      "Usage: node lsp-game-migration.js --audit"

    );

    console.log(

      "Usage: node lsp-game-migration.js --import"

    );

    console.log(

      "Usage: node lsp-game-migration.js --verify [snapshotId]"

    );

    console.log(

      "Usage: node lsp-game-migration.js --compare [snapshotId]"

    );

    process.exitCode = 1;

    return;

  }


  try {

    await run(mode, snapshotId);

  } catch (error) {

    const code = String(

      error.code ||

      error.name ||

      "GAME_MIGRATION_ERROR"

    );


    console.error(

      "[LSP DATABASE V3.0E.1] FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

        ? code

        : "GAME_MIGRATION_ERROR"

    );


    process.exitCode = 1;

  } finally {

    try {

      await db.close();

    } catch {

      process.exitCode = 1;

      console.error(

        "[DATABASE] POOL_CLOSE_FAILED"

      );

    }

  }

}


main();