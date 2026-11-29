/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.5

   TOMBSTONE REGISTRY
   ANTI-RESURRECTION VERIFICATION

   STAGING ONLY
   NO ACCOUNT OR BALANCE MODIFICATION
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const deletionEngine = require("./account-deletion-engine");

const VERSION = "V3.0H.5";
const DATA_DIR = "/opt/render/project/data";
const S = "lsp_deletion_stage";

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
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   VERIFIED SOURCE READER
========================================== */

function readJson(filename) {

  const fd = fs.openSync(
    filename,
    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)
  );

  try {

    const before = fs.fstatSync(fd);

    ensure(
      before.isFile() &&
      before.size <= 32 * 1024 * 1024,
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
      raw.length === before.size,
      "SOURCE_CHANGED"
    );

    return {
      data: JSON.parse(
        new TextDecoder("utf-8", {
          fatal: true
        }).decode(raw)
      ),
      hash: sha256(raw)
    };

  } finally {
    fs.closeSync(fd);
  }
}


/* ==========================================
   ANTI-RESURRECTION CHECK
========================================== */

function assertNoResurrection(users, hashes) {

  ensure(
    isObject(users),
    "INVALID_USERS_SOURCE"
  );

  const registry = new Set(hashes);

  for (const uid of Object.keys(users)) {

    ensure(
      !registry.has(sha256(uid)),
      "RESURRECTION_CONFLICT"
    );

  }
}


/* ==========================================
   LOAD AND VALIDATE TOMBSTONES
========================================== */

function captureSource() {

  const users = readJson(
    path.join(DATA_DIR, "users.json")
  );

  ensure(
    isObject(users.data),
    "INVALID_USERS_SOURCE"
  );

  const folder = path.join(
    DATA_DIR,
    "account-deletion-requests"
  );

  const stat = fs.lstatSync(folder);

  ensure(
    stat.isDirectory() &&
    !stat.isSymbolicLink(),
    "INVALID_DELETION_DIRECTORY"
  );

  const entries = fs.readdirSync(
    folder,
    { withFileTypes: true }
  );

  ensure(
    entries.length <= 10000,
    "DELETION_SCAN_LIMIT"
  );

  const hashes = [];
  const expectedUids = new Set();
  const evidence = [];

  let completed = 0;
  let pending = 0;
  let recoveryRequired = 0;

  for (const entry of entries) {

    ensure(
      entry.isFile() &&
      /^[a-f0-9]{64}\.json$/.test(entry.name),
      "UNEXPECTED_DELETION_ENTRY"
    );

    const file = readJson(
      path.join(folder, entry.name)
    );

    const record = file.data;

    ensure(
      isObject(record) &&
      typeof record.uid === "string" &&
      record.uid.length > 0 &&
      typeof record.requestId === "string" &&
      record.requestId.length > 0 &&
      ["pending", "completed"]
        .includes(record.status),
      "INVALID_DELETION_RECORD"
    );

    const uidHash = sha256(record.uid);

    ensure(
      entry.name === uidHash + ".json",
      "DELETION_FILENAME_MISMATCH"
    );

    evidence.push([
      entry.name,
      file.hash
    ]);

    const exists = Object.hasOwn(
      users.data,
      record.uid
    );

    const deleted =
      record.status === "completed" ||
      record.engineState === "local_done";

    const recoveredDeletion =
      record.engineState === "purging" &&
      record.coreWriteReady === true &&
      !exists;

    if (deleted) {

      completed++;

      ensure(
        !exists,
        "RESURRECTION_CONFLICT"
      );

    } else {

      pending++;

      if (
        record.engineState === "purging"
      ) {
        recoveryRequired++;
      }
    }

    if (deleted || recoveredDeletion) {

      expectedUids.add(record.uid);
      hashes.push(uidHash);

    }
  }

  hashes.sort();

  evidence.sort(
    (a, b) => a[0].localeCompare(b[0])
  );

  ensure(
    new Set(hashes).size === hashes.length,
    "DUPLICATE_TOMBSTONE"
  );

  return {
    users: users.data,
    hashes,
    expectedUids,
    completed,
    pending,
    recoveryRequired,

    registryFingerprint:
      sha256(JSON.stringify(hashes)),

    sourceFingerprint:
      sha256(JSON.stringify({
        users: users.hash,
        evidence
      }))
  };
}


/* ==========================================
   VERIFY EXISTING DELETION LOADER
========================================== */

function verifyLoader(source) {

  ensure(
    typeof deletionEngine.loadTombstones
      === "function",
    "TOMBSTONE_LOADER_MISSING"
  );

  const actual =
    deletionEngine.loadTombstones(DATA_DIR);

  ensure(
    actual instanceof Set,
    "INVALID_TOMBSTONE_LOADER_RESULT"
  );

  assert.deepEqual(
    [...actual].sort(),
    [...source.expectedUids].sort()
  );

  pass("EXISTING_TOMBSTONE_LOADER");
}


/* ==========================================
   ISOLATED RESTORE TEST

   ONLY SYNTHETIC TEMPORARY FILES
========================================== */

function testRestoreProtection() {

  const root = fs.mkdtempSync(
    path.join(
      os.tmpdir(),
      "lsp-tombstone-test-"
    )
  );

  const folder = path.join(
    root,
    "account-deletion-requests"
  );

  const usersFile = path.join(
    root,
    "users.json"
  );

  const deletedUid = "TEST_DELETED_UID";
  const activeUid = "TEST_ACTIVE_UID";

  try {

    fs.mkdirSync(folder, {
      mode: 0o700
    });

    const writeUsers = users => {

      fs.writeFileSync(
        usersFile,
        JSON.stringify(users),
        { mode: 0o600 }
      );

    };

    const activeUsers = {
      [activeUid]: {
        profile: {
          uid: activeUid,
          coins: 0
        }
      }
    };

    writeUsers(activeUsers);

    fs.writeFileSync(
      path.join(
        folder,
        sha256(deletedUid) + ".json"
      ),
      JSON.stringify({
        uid: deletedUid,
        requestId: "TEST_DELETION",
        status: "completed"
      }),
      { mode: 0o600 }
    );

    const tombstones =
      deletionEngine.loadTombstones(root);

    assert.ok(tombstones.has(deletedUid));
    assert.ok(!tombstones.has(activeUid));

    pass("SYNTHETIC_TOMBSTONE_LOAD");

    const hashes = [sha256(deletedUid)];

    assertNoResurrection(
      activeUsers,
      hashes
    );

    pass("VALID_RESTORE_ACCEPTED");

    /* Simulate restoring an old backup */

    const staleUsers = {
      ...activeUsers,

      [deletedUid]: {
        profile: {
          uid: deletedUid,
          coins: 0
        }
      }
    };

    writeUsers(staleUsers);

    assert.throws(
      () => assertNoResurrection(
        staleUsers,
        hashes
      ),
      /RESURRECTION_CONFLICT/
    );

    pass("HASH_REGISTRY_RESTORE_REJECTED");

    assert.throws(
      () =>
        deletionEngine.loadTombstones(root),
      /Deleted UID found/
    );

    pass("LEGACY_LOADER_RESTORE_REJECTED");

    /* Missing users.json must fail closed */

    fs.unlinkSync(usersFile);

    assert.throws(
      () =>
        deletionEngine.loadTombstones(root),
      /USERS_SOURCE_MISSING/
    );

    pass("MISSING_USERS_SOURCE_REJECTED");

  } finally {

    fs.rmSync(root, {
      recursive: true,
      force: true
    });

  }

  pass("SYNTHETIC_TEST_CLEANUP");
}


/* ==========================================
   PRIVATE TOMBSTONE REGISTRY
========================================== */

async function createSchema(client) {

  await client.query(`

    CREATE SCHEMA IF NOT EXISTS ${S};

    REVOKE ALL ON SCHEMA ${S}
      FROM PUBLIC;

    CREATE TABLE IF NOT EXISTS
      ${S}.tombstones
    (
      uid_hash TEXT PRIMARY KEY

        CHECK (
          uid_hash ~ '^[a-f0-9]{64}$'
        ),

      imported_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW()
    );

    REVOKE ALL ON TABLE
      ${S}.tombstones
      FROM PUBLIC;

  `);

  pass("TOMBSTONE_SCHEMA");
}


/* ==========================================
   ADDITIVE REGISTRY IMPORT

   NEVER REMOVE EXISTING TOMBSTONES
========================================== */

async function importRegistry(
  client,
  source
) {

  const result = await client.query(`

    SELECT uid_hash

    FROM ${S}.tombstones

  `);

  const sourceHashes =
    new Set(source.hashes);

  for (const row of result.rows) {

    ensure(
      sourceHashes.has(row.uid_hash),
      "TOMBSTONE_SOURCE_MISSING"
    );

  }

  const inserted = await client.query(`

    INSERT INTO ${S}.tombstones
    (uid_hash)

    SELECT unnest($1::text[])

    ON CONFLICT (uid_hash)
    DO NOTHING

  `, [source.hashes]);

  return inserted.rowCount;
}


/* ==========================================
   DATABASE REGISTRY VERIFICATION
========================================== */

async function verifyRegistry(
  client,
  source
) {

  const result = await client.query(`

    SELECT uid_hash

    FROM ${S}.tombstones

    ORDER BY uid_hash COLLATE "C"

  `);

  const hashes = result.rows.map(
    row => row.uid_hash
  );

  ensure(
    hashes.every(
      value =>
        /^[a-f0-9]{64}$/.test(value)
    ),
    "INVALID_DATABASE_TOMBSTONE"
  );

  assertNoResurrection(
    source.users,
    hashes
  );

  ensure(
    JSON.stringify(hashes) ===
      JSON.stringify(source.hashes),
    "TOMBSTONE_REGISTRY_MISMATCH"
  );

  pass("REGISTRY_RECONCILIATION");

  pass("LEGACY_DATABASE_RESURRECTION_CHECK");


  /* Check PostgreSQL account snapshots */

  const conflicts = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM lsp_migration.accounts a

    JOIN ${S}.tombstones t

      ON t.uid_hash = encode(

        pg_catalog.sha256(
          convert_to(a.uid, 'UTF8')
        ),

        'hex'

      )

  `);

  ensure(
    conflicts.rows[0].total === 0,
    "POSTGRESQL_RESURRECTION_CONFLICT"
  );

  pass("POSTGRESQL_RESURRECTION_CHECK");


  const fingerprint = sha256(
    JSON.stringify(hashes)
  );

  ensure(
    fingerprint ===
      source.registryFingerprint,
    "REGISTRY_FINGERPRINT_MISMATCH"
  );

  pass("REGISTRY_FINGERPRINT");

  return {
    tombstones: hashes.length,
    resurrectionConflicts: 0,
    registryFingerprint: fingerprint
  };
}


/* ==========================================
   MAIN ENGINE
========================================== */

async function run(mode) {

  console.log(
    "\n[LSP DATABASE V3.0H.5] START"
  );

  console.log("[MODE]", mode);

  if (mode === "--test") {

    testRestoreProtection();

    console.log(
      "[LSP DATABASE V3.0H.5] ALL TESTS PASS"
    );

    return;
  }

  const source = captureSource();

  verifyLoader(source);

  ensure(
    source.recoveryRequired === 0,
    "DELETION_RECOVERY_REVIEW_REQUIRED"
  );

  assertNoResurrection(
    source.users,
    source.hashes
  );

  await db.healthCheck();

  const client = await db
    .getPool()
    .connect();

  let active = false;
  let broken = null;

  try {

    await client.query(
      mode === "--import"
        ? "BEGIN"
        : "BEGIN ISOLATION LEVEL " +
          "REPEATABLE READ READ ONLY"
    );

    active = true;

    let imported = 0;

    if (mode === "--import") {

      await client.query(
        "SELECT pg_advisory_xact_lock($1)",
        [303001]
      );

      await createSchema(client);

      imported = await importRegistry(
        client,
        source
      );
    }

    const result = await verifyRegistry(
      client,
      source
    );

    ensure(
      captureSource().sourceFingerprint ===
        source.sourceFingerprint,
      "SOURCE_CHANGED_RETRY"
    );

    await client.query("COMMIT");

    active = false;

    const stable =
      captureSource().sourceFingerprint ===
        source.sourceFingerprint;

    console.log(
      "\n[TOMBSTONE INTEGRITY REPORT]"
    );

    console.log(
      JSON.stringify({

        version: VERSION,
        mode,
        imported,

        completedDeletionRecords:
          source.completed,

        pendingDeletionRecords:
          source.pending,

        recoveryRequired:
          source.recoveryRequired,

        ...result,

        sourceStillMatches: stable,

        tombstoneLoaderVerified: true,

        accountsModified: false,

        balancesModified: false,

        productionGuardIntegrated: false,

        productionCutoverReady: false,

        productionCutover: false,

        status: stable
          ? "PASS_STAGING_ONLY"
          : "SNAPSHOT_STALE"

      }, null, 2)
    );

    if (!stable) {
      process.exitCode = 2;
    } else {
      console.log(
        "[LSP DATABASE V3.0H.5] ALL CHECKS PASS"
      );
    }

    console.log(
      "[LSP DATABASE V3.0H.5] CUTOVER BLOCKED"
    );

  } catch (error) {

    if (active) {

      try {
        await client.query("ROLLBACK");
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
   SAFE EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

  if (![
    "--test",
    "--import",
    "--verify"
  ].includes(mode)) {

    console.log(
      "Usage: node lsp-tombstone-integrity.js " +
      "--test | --import | --verify"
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
      error.message ||
      "TOMBSTONE_ERROR"
    );

    console.error(
      "[LSP DATABASE V3.0H.5] FAILED",
      /^[A-Z0-9_]{1,64}$/.test(code)
        ? code
        : "TOMBSTONE_CHECK_FAILED"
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