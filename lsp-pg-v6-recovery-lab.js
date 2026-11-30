"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.4C

   MANIFEST V6 DISASTER RECOVERY LAB

   ISOLATED DATABASE ONLY
   SEPARATE R2 PREFIX
   NO PRODUCTION BACKUP FILES
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { Client } = require("pg");

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const VERSION = "V3.0I.4C.3G.4D.10B.4C";

const HOST = "dpg-dc654a0u01pc73b8oirg-a";

const SOURCE = "lsp_runtime_trial_v22";
const DESTINATION = "lsp_restore_runtime_v22";
const USER = "lsp_restore_user";

const R2_PREFIX =
  "livestreampro/recovery-lab/manifest-v6/";

const EXPECTED_FINGERPRINT =
  "7788b16f548b1b2aa6e4b7495961d1a2fba0d6fa0885b5abdad066c18b1aac45";

const EXPECTED_HISTORICAL =
  "36e9c50889fea718ae9934d4751696c4ac137037e4fd8cafcb12541dada23f24";

let backup;
let db;
let policy;
let restoreUrl;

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
   STRICT DATABASE ISOLATION
========================================== */

function configureIsolatedEnvironment() {

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.RESTORE_URL
  );

  ensure(
    ["postgres:", "postgresql:"]
      .includes(target.protocol) &&
    target.hostname === HOST &&
    target.hostname !== production.hostname &&
    decodeURIComponent(target.username) === USER &&
    !!target.password &&
    (!target.port || target.port === "5432") &&
    !target.search &&
    !target.hash,
    "UNSAFE_RESTORE_DATABASE_URL"
  );

  restoreUrl = target;

  const source = new URL(target.href);

  source.pathname = "/" + SOURCE;

  /*
   * Only changes this Node.js process.
   * Does not modify Render environment settings.
   */

  process.env.LSP_DATABASE_URL = source.href;
  process.env.LSP_PG_REQUIRED_MANIFEST = "6";
  process.env.LSP_DB_POOL_MAX = "2";

  /*
   * Load database modules only after
   * isolated environment is configured.
   */

  backup = require("./lsp-pg-backup");
  db = require("./lsp-database");
  policy = require("./lsp-pg-manifest-v6");

  ensure(
    backup.CURRENT_MANIFEST === 6 &&
    backup.minimumManifest() === 6 &&
    backup.manifestTables(6).length === 22 &&
    typeof backup.createDump === "function" &&
    typeof backup.encryptBackup === "function",
    "V6_BACKUP_ENGINE_NOT_READY"
  );

  pass("ISOLATED_ENVIRONMENT_CONFIGURED");
}


/* ==========================================
   CONNECTION FACTORY
========================================== */

async function connect(database) {

  ensure(
    ["postgres", SOURCE, DESTINATION]
      .includes(database),
    "INVALID_LAB_DATABASE"
  );

  const url = new URL(restoreUrl.href);
  url.pathname = "/" + database;

  const client = new Client({
    connectionString: url.href,

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,
    statement_timeout: 60000,
    lock_timeout: 5000,
    idle_in_transaction_session_timeout: 120000,

    application_name:
      "LSP-V6-Recovery-Lab"
  });

  try {

    await client.connect();

    const result = await client.query(`
      SELECT

        current_database() AS db,

        current_user AS username,

        current_setting(
          'server_version_num'
        )::integer AS version,

        COALESCE((
          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ), false) AS tls
    `);

    const row = result.rows[0];

    ensure(
      row.db === database &&
      row.username === USER &&
      row.tls === true &&
      Math.floor(row.version / 10000) === 18,
      "LAB_DATABASE_IDENTITY_MISMATCH"
    );

    return client;

  } catch (error) {

    await client.end().catch(() => {});
    throw error;

  }
}


/* ==========================================
   VERIFY FULL V6 BASELINE
========================================== */

async function verifyDatabase(database) {

  const client = await connect(database);

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const version =
      await backup.selectBackupManifest(client);

    assert.equal(version, 6);

    const result = await backup.fingerprint(
      client,
      6
    );

    assert.equal(result.tables.length, 22);

    assert.equal(
      result.databaseFingerprint,
      EXPECTED_FINGERPRINT
    );

    assert.equal(
      backup.sha256(
        JSON.stringify(result.tables.slice(0, 18))
      ),
      EXPECTED_HISTORICAL
    );

    const runtime = result.tables.slice(18);

    assert.deepEqual(
      runtime.map(row => row.records),
      [47, 0, 0, 0]
    );

    assert.equal(
      runtime[0].digest,
      policy.OPENING_BASELINE.walletFingerprint
    );

    for (const table of runtime.slice(1)) {
      assert.equal(
        table.digest,
        policy.OPENING_BASELINE.emptyTableFingerprint
      );
    }

    const totals = (await client.query(`
      SELECT

        COUNT(*)::integer AS wallets,

        SUM(coins)::text AS coins,

        SUM(coin_received)::text AS coin_received,

        SUM(coin_deposit)::text AS coin_deposit,

        SUM(coin_sent)::text AS coin_sent,

        SUM(revision)::text AS revisions

      FROM lsp_runtime.wallets
    `)).rows[0];

    assert.deepEqual(totals, {
      wallets: 47,
      coins: "20640301",
      coin_received: "38648282",
      coin_deposit: "19681289",
      coin_sent: "184940929",
      revisions: "0"
    });

    await client.query("ROLLBACK");

    pass(
      database === SOURCE
        ? "SOURCE_V6_BASELINE"
        : "RESTORED_V6_BASELINE"
    );

    return {
      ...result,
      totals
    };

  } finally {

    await client.end();

  }
}


/* ==========================================
   ENSURE RESTORE TARGET DOES NOT EXIST
========================================== */

async function checkDestination() {

  const client = await connect("postgres");

  try {

    const result = await client.query(`
      SELECT EXISTS (
        SELECT 1
        FROM pg_database
        WHERE datname = $1
      ) AS found
    `, [DESTINATION]);

    ensure(
      !result.rows[0].found,
      "RESTORE_DESTINATION_ALREADY_EXISTS"
    );

    pass("NEW_RESTORE_DESTINATION_AVAILABLE");

  } finally {

    await client.end();

  }
}


/* ==========================================
   PRIVATE R2 CONFIGURATION
========================================== */

function createR2() {

  const env = process.env;

  ensure(
    env.LSP_R2_BACKUP_ENABLED === "true" &&
    /^[a-f0-9]{32}$/i.test(
      env.LSP_R2_BACKUP_ACCOUNT_ID || ""
    ) &&
    !!env.LSP_R2_BACKUP_BUCKET &&
    !!env.LSP_R2_BACKUP_ACCESS_KEY_ID &&
    !!env.LSP_R2_BACKUP_SECRET_ACCESS_KEY,
    "R2_CONFIGURATION_INVALID"
  );

  return new S3Client({

    region: "auto",

    endpoint:
      `https://${env.LSP_R2_BACKUP_ACCOUNT_ID}.r2.cloudflarestorage.com`,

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
}


/* ==========================================
   CREATE ENCRYPTED V6 ARCHIVE IN MEMORY
========================================== */

async function createArchive(key, expected) {

  const result = await backup.createDump();

  try {

    const { metadata, dump } = result;

    ensure(
      backup.readManifestVersion(metadata) === 6 &&
      metadata.tablesVerified === 22 &&
      metadata.databaseFingerprint ===
        EXPECTED_FINGERPRINT,
      "V6_DUMP_METADATA_MISMATCH"
    );

    assert.deepEqual(
      metadata.tableDigests,
      expected.tables
    );

    const encrypted = backup.encryptBackup(
      dump,
      metadata,
      key
    );

    ensure(
      encrypted.length <=
        backup.MAX_ENCRYPTED_BYTES,
      "V6_ENCRYPTED_ARCHIVE_TOO_LARGE"
    );

    const verified = backup.verifyEncrypted(
      encrypted,
      key
    );

    assert.deepEqual(verified, metadata);

    pass("V6_ENCRYPTED_ARCHIVE_CREATED");
    pass("V6_ARCHIVE_FULL_READ_VERIFIED");
    pass("V6_EXACT_22_TABLE_TOC_VERIFIED");

    return {
      encrypted,
      metadata
    };

  } finally {

    result.dump.fill(0);

  }
}


/* ==========================================
   CONDITIONAL R2 UPLOAD
========================================== */

async function uploadArchive(r2, encrypted) {

  const filename =
    "trial-v6-" +
    crypto.randomBytes(16).toString("hex") +
    ".lspenc";

  const objectKey = R2_PREFIX + filename;

  const digest = backup.sha256(encrypted);

  console.log("[R2 TRIAL OBJECT]", objectKey);

  await r2.send(
    new PutObjectCommand({

      Bucket: process.env.LSP_R2_BACKUP_BUCKET,
      Key: objectKey,

      Body: encrypted,
      ContentLength: encrypted.length,

      ContentType: "application/octet-stream",
      CacheControl: "private, no-store",

      IfNoneMatch: "*",

      Metadata: {
        sha256: digest,
        format: "lsp-pg-encrypted-v1",
        manifest: "6",
        purpose: "isolated-recovery-lab"
      }

    }),
    {
      abortSignal: AbortSignal.timeout(60000)
    }
  );

  pass("ISOLATED_R2_UPLOAD");

  return {
    objectKey,
    digest,
    bytes: encrypted.length
  };
}


/* ==========================================
   INDEPENDENT R2 DOWNLOAD
========================================== */

async function downloadArchive(r2, receipt) {

  const signal = AbortSignal.timeout(60000);

  const result = await r2.send(
    new GetObjectCommand({

      Bucket: process.env.LSP_R2_BACKUP_BUCKET,
      Key: receipt.objectKey

    }),
    {
      abortSignal: signal
    }
  );

  const body = result.Body;

  ensure(body, "R2_RESPONSE_BODY_MISSING");

  const abortBody = () => body.destroy?.();

  signal.addEventListener(
    "abort",
    abortBody,
    { once: true }
  );

  try {

    ensure(
      result.ContentLength === receipt.bytes &&
      result.Metadata?.sha256 === receipt.digest &&
      result.Metadata?.manifest === "6" &&
      result.Metadata?.purpose ===
        "isolated-recovery-lab",
      "R2_ARCHIVE_METADATA_MISMATCH"
    );

    const chunks = [];

    let total = 0;

    for await (const chunk of body) {

      const value = Buffer.from(chunk);

      total += value.length;

      ensure(
        total <= receipt.bytes &&
        total <= backup.MAX_ENCRYPTED_BYTES,
        "R2_ARCHIVE_SIZE_LIMIT"
      );

      chunks.push(value);

    }

    ensure(
      total === receipt.bytes,
      "R2_ARCHIVE_TRUNCATED"
    );

    const raw = Buffer.concat(chunks, total);

    ensure(
      backup.sha256(raw) === receipt.digest,
      "R2_ARCHIVE_SHA256_MISMATCH"
    );

    pass("INDEPENDENT_R2_DOWNLOAD");
    pass("REMOTE_SHA256_VERIFIED");

    return raw;

  } finally {

    signal.removeEventListener(
      "abort",
      abortBody
    );

    body.destroy?.();

  }
}


/* ==========================================
   CREATE EMPTY RESTORE DATABASE
========================================== */

async function createDestination() {

  const admin = await connect("postgres");

  try {

    await admin.query(`
      CREATE DATABASE lsp_restore_runtime_v22
      WITH TEMPLATE template0
      OWNER lsp_restore_user
    `);

    pass("EMPTY_RESTORE_DATABASE_CREATED");

  } finally {

    await admin.end();

  }

  const client = await connect(DESTINATION);

  try {

    const result = await client.query(`
      SELECT COUNT(*)::integer AS records
      FROM pg_catalog.pg_class c
      JOIN pg_catalog.pg_namespace n
        ON n.oid = c.relnamespace
      WHERE left(n.nspname, 3) <> 'pg_'
        AND n.nspname <> 'information_schema'
        AND c.relkind IN (
          'r','p','f','m','v','S'
        )
    `);

    assert.equal(result.rows[0].records, 0);

    pass("RESTORE_TARGET_EMPTY");

  } finally {

    await client.end();

  }
}


/* ==========================================
   RESTORE DIRECTLY FROM REMOTE ARCHIVE
========================================== */

async function restoreArchive(encrypted, key) {

  const decoded = backup.decryptBackup(
    encrypted,
    key
  );

  try {

    ensure(
      backup.readManifestVersion(
        decoded.metadata
      ) === 6 &&
      decoded.metadata.databaseFingerprint ===
        EXPECTED_FINGERPRINT,
      "RESTORE_ARCHIVE_BASELINE_MISMATCH"
    );

const result = spawnSync(
  "pg_restore",
  [
    `--dbname=${DESTINATION}`,
    "--no-password",
    "--no-owner",
    "--no-privileges",
    "--single-transaction",
    "--exit-on-error"
  ],
      {
        input: decoded.dump,
        encoding: "utf8",

        timeout: 120000,
        killSignal: "SIGKILL",
        maxBuffer: 2 * 1024 * 1024,

        env: {
          PATH: process.env.PATH || "",
          LANG: "C",
          LC_ALL: "C",

          PGHOST: HOST,
          PGPORT: "5432",
          PGDATABASE: DESTINATION,
          PGUSER: USER,

          PGPASSWORD: decodeURIComponent(
            restoreUrl.password
          ),

          PGSSLMODE: "require",
          PGCONNECT_TIMEOUT: "5",
          PGPASSFILE: "/dev/null",

          PGAPPNAME:
            "LSP-V6-Isolated-Restore"
        }
      }
    );

if (result.error || result.status !== 0) {

  console.error(
    "[PG RESTORE DIAGNOSTICS]",
    JSON.stringify({
      exitCode: result.status,
      signal: result.signal,
      systemError: result.error?.code || null,
      stderrBytes: Buffer.byteLength(
        result.stderr || ""
      )
    })
  );

}

ensure(
  !result.error && result.status === 0,
  "PG_RESTORE_V6_FAILED"
);

    pass("V6_SINGLE_TRANSACTION_RESTORE");

  } finally {

    decoded.plain.fill(0);

  }
}


/* ==========================================
   MAIN DISASTER RECOVERY LAB
========================================== */


/* ==========================================
   V6 DISASTER RECOVERY RESUME MODE

   REUSE EXISTING R2 ARCHIVE
   REUSE EMPTY RESTORE DATABASE
   NO NEW BACKUP
========================================== */

const RESUME_OBJECT_KEY =
  "livestreampro/recovery-lab/manifest-v6/" +
  "trial-v6-9b08b2cb6949414ed414402e9a25ce79.lspenc";


async function verifyExistingEmptyDestination() {

  const client = await connect(DESTINATION);

  try {

    await client.query("BEGIN READ ONLY");

    const result = await client.query(`
      SELECT

        (
          SELECT COUNT(*)::integer
          FROM pg_namespace
          WHERE nspname NOT IN (
            'public',
            'information_schema'
          )
          AND left(nspname, 3) <> 'pg_'
        ) AS custom_schemas,

        (
          SELECT COUNT(*)::integer
          FROM pg_class c
          JOIN pg_namespace n
            ON n.oid = c.relnamespace
          WHERE n.nspname = 'public'
        ) AS public_relations,

        (
          SELECT COUNT(*)::integer
          FROM pg_proc p
          JOIN pg_namespace n
            ON n.oid = p.pronamespace
          WHERE n.nspname = 'public'
        ) AS public_routines,

        (
          SELECT COUNT(*)::integer
          FROM pg_type t
          JOIN pg_namespace n
            ON n.oid = t.typnamespace
          WHERE n.nspname = 'public'
        ) AS public_types,

        (
          SELECT COUNT(*)::integer
          FROM pg_extension
          WHERE extname <> 'plpgsql'
        ) AS custom_extensions,

        (
          SELECT COUNT(*)::integer
          FROM pg_stat_activity
          WHERE datname = current_database()
          AND pid <> pg_backend_pid()
        ) AS other_connections,

        (
          SELECT COUNT(*)::integer
          FROM pg_prepared_xacts
          WHERE database = current_database()
        ) AS prepared_transactions
    `);

    const state = result.rows[0];

    ensure(
      Object.values(state).every(n => n === 0),
      "RESTORE_DESTINATION_NOT_EMPTY_OR_BUSY"
    );

    await client.query("ROLLBACK");

    pass("EXISTING_RESTORE_TARGET_EMPTY");

  } finally {

    await client.end();

  }

}


/* ==========================================
   RECOVER EXISTING R2 OBJECT RECEIPT
========================================== */

async function readResumeReceipt(r2) {

  const {
    HeadObjectCommand
  } = require("@aws-sdk/client-s3");

  const result = await r2.send(

    new HeadObjectCommand({

      Bucket: process.env.LSP_R2_BACKUP_BUCKET,

      Key: RESUME_OBJECT_KEY

    }),

    {
      abortSignal: AbortSignal.timeout(30000)
    }

  );

  const bytes = result.ContentLength;

  const digest = result.Metadata?.sha256;

  ensure(

    Number.isSafeInteger(bytes) &&

    bytes > 0 &&

    bytes <= backup.MAX_ENCRYPTED_BYTES &&

    typeof digest === "string" &&

    /^[a-f0-9]{64}$/.test(digest) &&

    result.Metadata?.manifest === "6" &&

    result.Metadata?.purpose ===
      "isolated-recovery-lab" &&

    result.Metadata?.format ===
      "lsp-pg-encrypted-v1",

    "RESUME_OBJECT_METADATA_INVALID"

  );

  pass("EXISTING_R2_ARCHIVE_FOUND");

  return {

    objectKey: RESUME_OBJECT_KEY,

    digest,

    bytes

  };

}


/* ==========================================
   RESUME DISASTER RECOVERY
========================================== */

async function resumeRecovery() {

  configureIsolatedEnvironment();

  let key;
  let r2;
  let remote;

  try {

    const before = await verifyDatabase(SOURCE);

    await verifyExistingEmptyDestination();

    key = backup.getKey();

    r2 = createR2();

    const receipt = await readResumeReceipt(r2);

    remote = await downloadArchive(r2, receipt);

    const metadata = backup.verifyEncrypted(
      remote,
      key
    );

    ensure(

      backup.readManifestVersion(metadata) === 6 &&

      metadata.tablesVerified === 22 &&

      metadata.databaseFingerprint ===
        EXPECTED_FINGERPRINT,

      "RESUME_ARCHIVE_BASELINE_MISMATCH"

    );

    assert.deepEqual(

      metadata.tableDigests,

      before.tables

    );

    pass("RESUME_ARCHIVE_AUTHENTICATED");

    pass("RESUME_ALL_22_TABLE_DIGESTS_VERIFIED");


    /* REJECT TAMPERED ARCHIVE */

    const tampered = Buffer.from(remote);

    try {

      tampered[tampered.length - 1] ^= 1;

      assert.throws(() =>
        backup.decryptBackup(tampered, key)
      );

    } finally {

      tampered.fill(0);

    }

    pass("RESUME_TAMPER_REJECTION");


    /* VERIFY TARGET AGAIN BEFORE RESTORE */

    await verifyExistingEmptyDestination();


    /* RESTORE EXISTING ARCHIVE */

    await restoreArchive(remote, key);


    /* INDEPENDENT POST-RESTORE VERIFICATION */

    const restored = await verifyDatabase(
      DESTINATION
    );

    assert.deepEqual(restored, before);

    pass("ALL_22_RESTORED_TABLE_DIGESTS_MATCH");


    /* VERIFY SOURCE STILL UNCHANGED */

    const after = await verifyDatabase(SOURCE);

    assert.deepEqual(after, before);

    pass("SOURCE_DATABASE_UNCHANGED");


    console.log(
      "\n[MANIFEST V6 DISASTER RECOVERY REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION + ".1",

      mode: "RESUME_EXISTING_ARCHIVE",

      sourceDatabase: SOURCE,

      restoredDatabase: DESTINATION,

      manifestVersion: 6,

      tablesVerified: 22,

      databaseFingerprint:
        restored.databaseFingerprint,

      historicalFingerprint:
        EXPECTED_HISTORICAL,

      walletTotals: restored.totals,

      runtimeTableDigests:
        restored.tables.slice(18),

      dumpBytes: metadata.dumpBytes,

      dumpSha256: metadata.dumpSha256,

      encryptedBytes: receipt.bytes,

      encryptedSha256: receipt.digest,

      r2ObjectKey: receipt.objectKey,

      existingArchiveReused: true,

      existingRestoreDatabaseReused: true,

      newBackupCreated: false,

      newR2UploadPerformed: false,

      newDatabaseCreated: false,

      archiveVerified: true,

      encryptionVerified: true,

      remoteMetadataSha256Verified: true,

      independentEncryptedShaPinVerified: false,

      exactRemoteBytesComparedInThisRun: false,

      tamperedArchiveRejected: true,

      independentRestoreVerified: true,

      all22TableDigestsMatched: true,

      sourceDatabaseUnchanged: true,

      originalOwnersRestored: false,

      originalPrivilegesRestored: false,

      plaintextBackupOnDisk: false,

      productionBackupDirectoryModified: false,

      schedulerStateModified: false,

      productionSchemaModified: false,

      productionDataModified: false,

      productionCutover: false,

      status:
        "PASS_MANIFEST_V6_DISASTER_RECOVERY"

    }, null, 2));

  } finally {

    key?.fill(0);

    remote?.fill(0);

    r2?.destroy();

    await db?.close();

  }

}



async function main() {

  if (
    process.argv.length === 3 &&
    process.argv[2] === "--resume"
  ) {

    return resumeRecovery();

  }

  ensure(
    process.argv.length === 3 &&
    process.argv[2] === "--test",
    "INVALID_MODE"
  );

  configureIsolatedEnvironment();

  let key;
  let r2;
  let archive;
  let remote;

  try {

    await checkDestination();

    const before = await verifyDatabase(SOURCE);

    key = backup.getKey();

    archive = await createArchive(key, before);

    r2 = createR2();

    const receipt = await uploadArchive(
      r2,
      archive.encrypted
    );

    remote = await downloadArchive(r2, receipt);

    ensure(
      remote.equals(archive.encrypted),
      "REMOTE_BYTE_COMPARISON_FAILED"
    );

    pass("EXACT_REMOTE_BYTE_COMPARISON");

    const remoteMetadata = backup.verifyEncrypted(
      remote,
      key
    );

    assert.deepEqual(
      remoteMetadata,
      archive.metadata
    );

    pass("REMOTE_V6_ARCHIVE_VERIFIED");

    /* Reject damaged encrypted archives. */

    const tampered = Buffer.from(remote);

    try {

      tampered[tampered.length - 1] ^= 1;

      assert.throws(() =>
        backup.decryptBackup(tampered, key)
      );

    } finally {

      tampered.fill(0);

    }

    pass("V6_TAMPER_REJECTION");

    await createDestination();

    await restoreArchive(remote, key);

    const restored = await verifyDatabase(
      DESTINATION
    );

    assert.deepEqual(restored, before);

    pass("ALL_22_RESTORED_TABLE_DIGESTS_MATCH");

    const sourceAfter = await verifyDatabase(
      SOURCE
    );

    assert.deepEqual(sourceAfter, before);

    pass("SOURCE_DATABASE_UNCHANGED");

    console.log(
      "\n[MANIFEST V6 DISASTER RECOVERY REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      sourceDatabase: SOURCE,
      restoredDatabase: DESTINATION,

      manifestVersion: 6,
      tablesVerified: 22,

      databaseFingerprint:
        restored.databaseFingerprint,

      historicalFingerprint:
        EXPECTED_HISTORICAL,

      walletTotals: restored.totals,

      runtimeTableDigests:
        restored.tables.slice(18),

      dumpBytes:
        archive.metadata.dumpBytes,

      dumpSha256:
        archive.metadata.dumpSha256,

      encryptedBytes: receipt.bytes,

      encryptedSha256: receipt.digest,

      r2ObjectKey: receipt.objectKey,

      sourceBaselineVerified: true,
      archiveVerified: true,
      encryptionVerified: true,
      exactRemoteBytesVerified: true,
      remoteArchiveVerified: true,
      tamperedArchiveRejected: true,
      independentRestoreVerified: true,
      all22TableDigestsMatched: true,
      sourceDatabaseUnchanged: true,

      originalOwnersRestored: false,
      originalPrivilegesRestored: false,

      plaintextBackupOnDisk: false,
      productionBackupDirectoryModified: false,
      schedulerStateModified: false,

      productionSchemaModified: false,
      productionDataModified: false,
      productionCutover: false,

      status:
        "PASS_MANIFEST_V6_DISASTER_RECOVERY"

    }, null, 2));

  } finally {

    key?.fill(0);
    archive?.encrypted.fill(0);
    remote?.fill(0);

    r2?.destroy();

    await db?.close();

  }
}

main().catch(error => {

  process.exitCode = 1;

  console.error(
    "[V6 DISASTER RECOVERY] FAILED",
    error.code || error.name || "UNKNOWN"
  );

});