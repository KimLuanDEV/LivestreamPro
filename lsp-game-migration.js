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



async function run(mode, requestedId) {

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

  "--delta-audit"

].includes(mode)) {

  console.log(
  "Usage: node lsp-game-migration.js --delta-audit"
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