"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V22.0B.3.2C.1

   MANIFEST V10 DISASTER RECOVERY
   PHASE A - RECOVERY PREFLIGHT

   READ ONLY
   NO PRODUCTION WRITES
   NO DATABASE RESTORE
========================================== */

const assert = require("node:assert/strict");

const { Client } = require("pg");

const {
  S3Client,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const backup = require("./lsp-pg-backup");

const VERSION = "V22.0B.3.2C.1";

const MANIFEST = 10;

const TABLES = 28;


/* ==========================================
   PINNED RECOVERY BASELINE
========================================== */

const BASELINE = Object.freeze({

  filename:
    "lsp-pg-2026-12-02T14-30-39-207Z-21bf54d60e45f0bb6c49b93a235a7c5a.lspenc",

  encryptedBytes: 5247031,

  encryptedSha256:
    "6fa1967cd211b46f10a7ec4124b204f61b5c353f20a7b4661931f48d04cd7ce7",

  dumpSha256:
    "805e14f69fd7fa6935568b99cd27025d22da4059bd912e7cfbf2a6f1b8e465b2",

  fingerprint:
    "f918fc5974db84ae7c30c8c6710096601b09815dfa7c4b71b643fbd21441d657"

});

const OBJECT_KEY =
  "livestreampro/postgresql/" +
  BASELINE.filename;


/* ==========================================
   ISOLATED DATABASE CONFIGURATION
========================================== */

const LAB = Object.freeze({

  host: "dpg-dc654a0u01pc73b8oirg-a",

  database: "lsp_restore_manifest_v10",

  user: "lsp_restore_user",

  port: 5432

});


/* ==========================================
   HELPERS
========================================== */

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   PRODUCTION MAINTENANCE GUARD
========================================== */

async function verifyMaintenance() {

  const authority =
    require("./lsp-wallet-authority")
      .status();

  ensure(

    authority.jsonAuthoritative === true &&

    authority.sqlAuthoritative === false &&

    authority.runtimeWriterEnabled === false &&

    authority.cutoverReady === false,

    "UNSAFE_WALLET_AUTHORITY"

  );

  await require(
    "./lsp-admin-receipt-migration"
  ).verifyMaintenance();

  pass("PRODUCTION_MAINTENANCE_VERIFIED");

}


/* ==========================================
   BACKUP ENGINE COMPATIBILITY
========================================== */

function verifyBackupEngine() {

  ensure(

    backup.CURRENT_MANIFEST === MANIFEST &&

    backup.manifestTables(MANIFEST)
      .length === TABLES &&

    backup.validManifestPair(
      MANIFEST,
      TABLES
    ),

    "MANIFEST_V10_ENGINE_REQUIRED"

  );

  for (const name of [

    "getKey",

    "sha256",

    "verifyEncrypted",

    "decryptBackup",

    "fingerprint",

    "selectBackupManifest"

  ]) {

    ensure(

      typeof backup[name] === "function",

      "BACKUP_SHARED_API_MISSING"

    );

  }

  pass("MANIFEST_V10_BACKUP_ENGINE");

}


/* ==========================================
   STRICT TARGET ISOLATION
========================================== */

function targetConfig() {

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.RESTORE_URL
  );

  ensure(

    ["postgres:", "postgresql:"]
      .includes(target.protocol) &&

    target.hostname === LAB.host &&

    target.hostname !==
      production.hostname &&

    decodeURIComponent(target.username)
      === LAB.user &&

    decodeURIComponent(
      target.pathname.slice(1)
    ) === LAB.database &&

    !!target.password &&

    (!target.port ||
      target.port === String(LAB.port)) &&

    !target.search &&

    !target.hash,

    "UNSAFE_RESTORE_TARGET"

  );

  pass("ISOLATED_TARGET_URL");

  return {

    host: LAB.host,

    port: LAB.port,

    database: LAB.database,

    user: LAB.user,

    password:
      decodeURIComponent(target.password),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 60000,

    lock_timeout: 5000,

    application_name:
      "LSP-V10-Recovery-Preflight"

  };

}


/* ==========================================
   DATABASE IDENTITY
========================================== */

async function verifyIdentity(client) {

  const result = await client.query(`

    SELECT

      current_database() AS database,

      session_user AS username,

      current_user AS active_user,

      current_setting('fsync') AS fsync,

      COALESCE((

        SELECT ssl

        FROM pg_stat_ssl

        WHERE pid = pg_backend_pid()

      ), false) AS tls

  `);

  assert.deepEqual(result.rows[0], {

    database: LAB.database,

    username: LAB.user,

    active_user: LAB.user,

    fsync: "on",

    tls: true

  });

  pass("RECOVERY_DATABASE_IDENTITY");

}


/* ==========================================
   EMPTY TARGET VERIFICATION
========================================== */

async function verifyEmptyTarget(client) {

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

      ) AS public_objects,

      (

        SELECT COUNT(*)::integer

        FROM pg_proc p

        JOIN pg_namespace n

          ON n.oid = p.pronamespace

        WHERE n.nspname = 'public'

      ) AS public_functions,

      (

        SELECT COUNT(*)::integer

        FROM pg_stat_activity

        WHERE datname = current_database()

          AND pid <> pg_backend_pid()

      ) AS other_connections

  `);

  assert.deepEqual(result.rows[0], {

    custom_schemas: 0,

    public_objects: 0,

    public_functions: 0,

    other_connections: 0

  });

  pass("EMPTY_RECOVERY_TARGET");

}


/* ==========================================
   CLOUDFLARE R2 CONNECTION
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
   DIRECT R2 ARCHIVE DOWNLOAD
========================================== */

async function downloadArchive(r2) {

  const signal =
    AbortSignal.timeout(60000);

  const result = await r2.send(

    new GetObjectCommand({

      Bucket:
        process.env.LSP_R2_BACKUP_BUCKET,

      Key: OBJECT_KEY

    }),

    { abortSignal: signal }

  );

  const body = result.Body;

  ensure(

    body,

    "R2_RESPONSE_BODY_MISSING"

  );

  const abortBody =
    () => body.destroy?.();

  signal.addEventListener(

    "abort",

    abortBody,

    { once: true }

  );

  const chunks = [];

  let total = 0;

  try {

    ensure(

      result.ContentLength ===
        BASELINE.encryptedBytes,

      "R2_CONTENT_LENGTH_MISMATCH"

    );

    for await (const chunk of body) {

      const value = Buffer.from(chunk);

      total += value.length;

      ensure(

        total <= BASELINE.encryptedBytes &&

        total <= backup.MAX_ENCRYPTED_BYTES,

        "R2_ARCHIVE_SIZE_LIMIT"

      );

      chunks.push(value);

    }

    ensure(

      total === BASELINE.encryptedBytes,

      "R2_ARCHIVE_TRUNCATED"

    );

    const encrypted =
      Buffer.concat(chunks, total);

    if (

      backup.sha256(encrypted) !==
        BASELINE.encryptedSha256

    ) {

      encrypted.fill(0);

      ensure(
        false,
        "R2_ARCHIVE_SHA256_MISMATCH"
      );

    }

    pass("DIRECT_R2_DOWNLOAD");

    pass("PINNED_ENCRYPTED_SHA256");

    return encrypted;

  } finally {

    for (const chunk of chunks) {

      chunk.fill(0);

    }

    signal.removeEventListener(

      "abort",

      abortBody

    );

    body.destroy?.();

  }

}


/* ==========================================
   AUTHENTICATE MANIFEST V10 ARCHIVE
========================================== */

function verifyArchive(encrypted, key) {

  const metadata =
    backup.verifyEncrypted(
      encrypted,
      key
    );

  ensure(

    backup.readManifestVersion(metadata)
      === MANIFEST &&

    metadata.tablesVerified === TABLES &&

    metadata.dumpSha256 ===
      BASELINE.dumpSha256 &&

    metadata.databaseFingerprint ===
      BASELINE.fingerprint &&

    Array.isArray(metadata.tableDigests) &&

    metadata.tableDigests.length === TABLES,

    "ARCHIVE_BASELINE_MISMATCH"

  );

  const expectedTables =
    backup.manifestTables(MANIFEST)
      .map(row => row[0]);

  const actualTables =
    metadata.tableDigests
      .map(row => row.name);

  assert.deepEqual(

    actualTables,

    expectedTables

  );

  pass("AUTHENTICATED_MANIFEST_V10");

  pass("ALL_28_ARCHIVE_TABLES");

  pass("PINNED_DATABASE_FINGERPRINT");

  return metadata;

}


/* ==========================================
   TAMPER REJECTION
========================================== */

function verifyTamperRejection(
  encrypted,
  key
) {

  const tampered =
    Buffer.from(encrypted);

  try {

    tampered[tampered.length - 1] ^= 1;

    assert.throws(() => {

      const decoded =
        backup.decryptBackup(
          tampered,
          key
        );

      decoded.plain?.fill(0);

    });

    pass("TAMPERED_ARCHIVE_REJECTED");

  } finally {

    tampered.fill(0);

  }

}


/* ==========================================
   RECOVERY PREFLIGHT
========================================== */

async function main() {

  ensure(

    process.argv[2] === "--preflight",

    "INVALID_COMMAND"

  );

  let client;

  let key;

  let r2;

  let encrypted;

  try {

    console.log(

      "\n[LSP MANIFEST V10 RECOVERY PREFLIGHT]"

    );

    await verifyMaintenance();

    verifyBackupEngine();

    const config = targetConfig();

    client = new Client(config);

    await client.connect();

    await client.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    await verifyIdentity(client);

    await verifyEmptyTarget(client);

    await client.query("COMMIT");

    key = backup.getKey();

    r2 = createR2();

    encrypted = await downloadArchive(r2);

    const metadata = verifyArchive(

      encrypted,

      key

    );

    verifyTamperRejection(

      encrypted,

      key

    );

    console.log(JSON.stringify({

      version: VERSION,

      mode: "RECOVERY_PREFLIGHT",

      targetDatabase: LAB.database,

      manifestVersion: MANIFEST,

      tablesVerified: TABLES,

      encryptedBytes: encrypted.length,

      encryptedSha256:
        BASELINE.encryptedSha256,

      dumpSha256:
        metadata.dumpSha256,

      databaseFingerprint:
        metadata.databaseFingerprint,

      isolatedTargetVerified: true,

      emptyTargetVerified: true,

      remoteDownloadVerified: true,

      archiveVerified: true,

      encryptionVerified: true,

      tamperRejected: true,

      databaseCreated: false,

      restoreExecuted: false,

      restoreVerified: false,

      r2UploadPerformed: false,

      plaintextBackupOnDisk: false,

      productionCutover: false,

      status:
        "PASS_V10_RECOVERY_PREFLIGHT"

    }, null, 2));

  } finally {

    key?.fill(0);

    encrypted?.fill(0);

    r2?.destroy();

    if (client) {

      await client.end();

    }

  }

}


/* ==========================================
   SAFE ERROR DIAGNOSTICS
========================================== */

main().catch(error => {

  const code = String(

    error.code ||

    error.message ||

    "RECOVERY_PREFLIGHT_FAILED"

  );

  console.error(

    "[FAIL]",

    /^[A-Z0-9_]{1,100}$/.test(code)

      ? code

      : "RECOVERY_PREFLIGHT_FAILED"

  );

  process.exitCode = 1;

});