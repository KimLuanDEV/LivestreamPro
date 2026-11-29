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
   SAFE FILE SNAPSHOT
========================================== */

function readFileSnapshot(filename) {

  ensure(

    ALL_FILES.includes(filename),

    "INVALID_SOURCE_FILENAME"

  );

  const file = path.join(
    DATA_DIR,
    filename
  );


  for (let attempt = 0; attempt < 3; attempt++) {

    const before = fs.lstatSync(file);

    ensure(

      before.isFile() &&

      !before.isSymbolicLink(),

      "INVALID_SOURCE_FILE"

    );

    ensure(

      before.size <= MAX_FILE_BYTES,

      "SOURCE_FILE_TOO_LARGE"

    );


    const raw = fs.readFileSync(file);


    const after = fs.lstatSync(file);


    if (

      !sameStat(before, after) ||

      raw.length !== before.size

    ) {

      continue;

    }


    /* Validate UTF-8 and JSON */

    const decoded = new TextDecoder(

      "utf-8",

      { fatal: true }

    ).decode(raw);


    const data = JSON.parse(decoded);


    ensure(

      Array.isArray(data) ||

      isObject(data),

      "INVALID_GAME_JSON_STRUCTURE"

    );


    /* Validate known round counter format */

    if (filename.endsWith("_round_count.json")) {

      ensure(

        isObject(data) &&

        Number.isSafeInteger(data.count) &&

        data.count >= 0 &&

        Number.isSafeInteger(data.dayTs) &&

        data.dayTs >= 0,

        "INVALID_ROUND_COUNTER"

      );

    }


    const kind = Array.isArray(data)

      ? "array"

      : "object";


    return {

      filename,

      raw,

      bytes: raw.length,

      hash: sha256(raw),

      kind,

      records: Array.isArray(data)

        ? data.length

        : Object.keys(data).length

    };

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

async function run(mode, requestedId) {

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

    "--compare"

  ].includes(mode)) {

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