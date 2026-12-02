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

const VERSION = "V22.0C.2A.3";

const MANIFEST = 10;

const TABLES = 28;


/* ==========================================
   PINNED RECOVERY BASELINE
========================================== */

const BASELINE = Object.freeze({
  "filename": "lsp-pg-2026-12-02T15-08-45-623Z-20518fcc7495b6ac8d946f252935a09f.lspenc",
  "encryptedBytes": 5247031,
  "encryptedSha256": "f499ded2d49afb373a598e1d43960cdafd96adf61360808ace2dca01f6ab6e79",
  "dumpSha256": "22ab2df559e1e95c55f8671f1162ea50d8b5b97a1fac987cf7f29432cacc0115",
  "fingerprint": "f918fc5974db84ae7c30c8c6710096601b09815dfa7c4b71b643fbd21441d657"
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
   MANIFEST V10 FULL RECOVERY ENGINE
   V22.0C.2A.3

   ISOLATED DATABASE ONLY

   --preflight
   --restore
   --verify

   NO PRODUCTION WRITES
   NO DATABASE DELETION
   NO PLAINTEXT BACKUP FILE
========================================== */

const V10_RESTORE_LOCK = 30301022;

const V10_RESTORE_CONFIRMATION =
  "RESTORE_ISOLATED_V10";


/* ==========================================
   RESTORE CONCURRENCY PROTECTION
========================================== */

async function acquireV10RestoreLock(client) {

  const result = await client.query(`

    SELECT pg_try_advisory_lock(
      $1::bigint
    ) AS locked

  `, [V10_RESTORE_LOCK]);

  ensure(

    result.rows[0]?.locked === true,

    "V10_RECOVERY_LOCK_BUSY"

  );

  pass("V10_RECOVERY_LOCK");

}


/* ==========================================
   EXECUTE AUTHENTICATED RESTORE
========================================== */

function restoreV10Archive(config, dump) {

  const {
    spawnSync
  } = require("node:child_process");

  /* FINAL HARD-CODED TARGET GUARD */

  ensure(

    config.host === LAB.host &&

    config.database === LAB.database &&

    config.user === LAB.user &&

    config.port === LAB.port &&

    LAB.database ===
      "lsp_restore_manifest_v10",

    "UNSAFE_V10_RESTORE_TARGET"

  );

  const production = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    production.hostname.split(".")[0] !==
      LAB.host,

    "PRODUCTION_RESTORE_FORBIDDEN"

  );

  ensure(

    Buffer.isBuffer(dump) &&

    dump.subarray(0, 5).toString() ===
      "PGDMP" &&

    backup.sha256(dump) ===
      BASELINE.dumpSha256,

    "RESTORE_DUMP_AUTHENTICATION_REQUIRED"

  );

  const result = spawnSync(

    "pg_restore",

    [

      "--dbname=" + LAB.database,

      "--no-password",

      "--no-owner",

      "--no-privileges",

      "--single-transaction",

      "--exit-on-error"

    ],

    {

      input: dump,

      encoding: "utf8",

      timeout: 180000,

      killSignal: "SIGKILL",

      maxBuffer: 4 * 1024 * 1024,

      shell: false,

      env: {

        PATH: process.env.PATH || "",

        LANG: "C",

        LC_ALL: "C",

        PGHOST: LAB.host,

        PGPORT: String(LAB.port),

        PGDATABASE: LAB.database,

        PGUSER: LAB.user,

        PGPASSWORD: config.password,

        PGSSLMODE: "require",

        PGCONNECT_TIMEOUT: "5",

        PGPASSFILE: "/dev/null",

        PGAPPNAME:
          "LSP-V10-Isolated-Restore"

      }

    }

  );

  ensure(

    !result.error &&

    result.status === 0,

    "V10_RESTORE_FAILED_OR_UNCONFIRMED"

  );

  pass("V10_SINGLE_TRANSACTION_RESTORE");

}


/* ==========================================
   VERIFY RESTORED TABLE INVENTORY
========================================== */

async function verifyV10Inventory(client) {

  const expected = backup

    .manifestTables(MANIFEST)

    .map(item => item[0])

    .sort();

  const result = await client.query(`

    SELECT

      n.nspname || '.' || c.relname
        AS name,

      c.relkind AS kind

    FROM pg_catalog.pg_class c

    JOIN pg_catalog.pg_namespace n

      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 3) <> 'pg_'

      AND n.nspname <> 'information_schema'

      AND c.relkind IN ('r','p','f','m')

    ORDER BY name

  `);

  const actual = result.rows

    .map(item => item.name)

    .sort();

  ensure(

    result.rows.every(
      item => item.kind === "r"
    ),

    "UNEXPECTED_RELATION_TYPE"

  );

  assert.deepEqual(

    actual,

    expected,

    "RESTORED_TABLE_INVENTORY_MISMATCH"

  );

  ensure(

    actual.length === TABLES,

    "RESTORED_TABLE_COUNT_MISMATCH"

  );

  pass("RESTORED_28_TABLE_INVENTORY");

  return actual.length;

}


/* ==========================================
   VERIFY RESTORED FINANCIAL ARCHIVE
========================================== */

async function verifyV10FinancialArchive(client) {

  const result = await client.query(`

    SELECT

      operation_type,

      payload_sha256,

      receipt

    FROM lsp_runtime.operations

    WHERE actor_scope =
      'archive:financial-requests'

      AND request_id =
        'financial-requests-v1'

  `);

  ensure(

    result.rowCount === 1,

    "RESTORED_FINANCIAL_ARCHIVE_REQUIRED"

  );

  const row = result.rows[0];

  const receipt = row.receipt;

  ensure(

    row.operation_type ===
      "legacy.financial.requests.archive" &&

    receipt?.legacyImported === true &&

    receipt.openingBalanceIncluded === true &&

    receipt.accounts === 47 &&

    Array.isArray(receipt.records) &&

    receipt.records.length ===
      receipt.accounts &&

    Array.isArray(receipt.entries) &&

    receipt.entries.length === 0,

    "RESTORED_FINANCIAL_ARCHIVE_INVALID"

  );

  ensure(

    backup.sha256(

      JSON.stringify(receipt.records)

    ) === row.payload_sha256,

    "RESTORED_FINANCIAL_ARCHIVE_HASH_MISMATCH"

  );

  pass("RESTORED_FINANCIAL_ARCHIVE");

  return {

    accounts: receipt.accounts,

    archiveVerified: true,

    openingBalanceIncluded: true

  };

}


/* ==========================================
   VERIFY WALLET BASELINE
========================================== */

async function verifyV10Wallets(client) {

  const result = await client.query(`

    SELECT

      COUNT(*)::int AS accounts,

      COALESCE(SUM(coins), 0)::text
        AS coins,

      COALESCE(SUM(coin_received), 0)::text
        AS coin_received,

      COALESCE(SUM(coin_sent), 0)::text
        AS coin_sent,

      COALESCE(SUM(coin_deposit), 0)::text
        AS coin_deposit,

      COUNT(*) FILTER (

        WHERE coins IS NULL

           OR coin_received IS NULL

           OR coin_sent IS NULL

           OR coin_deposit IS NULL

           OR coins < 0

           OR coin_received < 0

           OR coin_sent < 0

           OR coin_deposit < 0

      )::int AS invalid_wallets

    FROM lsp_runtime.wallets

  `);

  const totals = result.rows[0];

  assert.deepEqual(

    totals,

    {

      accounts: 47,

      coins: "20640301",

      coin_received: "38648282",

      coin_sent: "184940929",

      coin_deposit: "19681289",

      invalid_wallets: 0

    },

    "RESTORED_WALLET_BASELINE_MISMATCH"

  );

  pass("RESTORED_47_WALLET_BASELINE");

  return totals;

}


/* ==========================================
   FULL RESTORE VERIFICATION
========================================== */

async function verifyV10Restored(
  client,
  metadata
) {

  await client.query(

    "BEGIN ISOLATION LEVEL " +
    "REPEATABLE READ READ ONLY"

  );

  try {

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await verifyIdentity(client);

    const tablesVerified =
      await verifyV10Inventory(client);

    const integrity = await backup.fingerprint(

      client,

      MANIFEST

    );

    ensure(

      integrity.tables.length === TABLES &&

      integrity.databaseFingerprint ===
        BASELINE.fingerprint &&

      integrity.databaseFingerprint ===
        metadata.databaseFingerprint,

      "RESTORED_DATABASE_FINGERPRINT_MISMATCH"

    );

    assert.deepEqual(

      integrity.tables,

      metadata.tableDigests,

      "RESTORED_TABLE_DIGEST_MISMATCH"

    );

    pass("ALL_28_RESTORED_TABLE_DIGESTS");

    pass("RESTORED_DATABASE_FINGERPRINT");

    const wallets =
      await verifyV10Wallets(client);

    const financial =
      await verifyV10FinancialArchive(client);

    return {

      tablesVerified,

      databaseFingerprint:
        integrity.databaseFingerprint,

      tableDigestsVerified: true,

      walletBaselineVerified: true,

      walletTotals: wallets,

      financialArchiveVerified:
        financial.archiveVerified,

      financialArchiveAccounts:
        financial.accounts

    };

  } finally {

    await client.query("ROLLBACK");

  }

}


/* ==========================================
   MAIN RECOVERY ENGINE
========================================== */

async function main() {

  const mode = process.argv[2];

  ensure(

    [

      "--preflight",

      "--restore",

      "--verify"

    ].includes(mode),

    "INVALID_RECOVERY_MODE"

  );

  if (mode === "--restore") {

    ensure(

      process.argv[3] ===
        V10_RESTORE_CONFIRMATION,

      "RESTORE_CONFIRMATION_REQUIRED"

    );

  }

  let client;

  let key;

  let r2;

  let encrypted;

  let restored;

  let restoreAttempted = false;

  let restoreExecuted = false;

  try {

    console.log(

      "\n[LSP MANIFEST V10 RECOVERY ENGINE]"

    );

    console.log("[MODE]", mode);

    /* EXISTING PRODUCTION GUARDS */

    await verifyMaintenance();

    verifyBackupEngine();

    const config = targetConfig();

    client = new Client(config);

    await client.connect();

    await acquireV10RestoreLock(client);

    /* VERIFY ISOLATED TARGET */

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    try {

      await verifyIdentity(client);

      if (mode !== "--verify") {

        await verifyEmptyTarget(client);

      }

    } finally {

      await client.query("ROLLBACK");

    }

    /* DOWNLOAD AND AUTHENTICATE ARCHIVE */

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

    /* PREFLIGHT MODE */

    if (mode === "--preflight") {

      console.log(JSON.stringify({

        version: VERSION,

        mode,

        targetDatabase: LAB.database,

        manifestVersion: MANIFEST,

        tablesVerified: TABLES,

        archiveVerified: true,

        emptyTargetVerified: true,

        restoreExecuted: false,

        restoreVerified: false,

        productionCutover: false,

        status:
          "PASS_V10_RECOVERY_PREFLIGHT"

      }, null, 2));

      return;

    }

    /* EXECUTE RESTORE ONLY WHEN REQUESTED */

    if (mode === "--restore") {

      await verifyMaintenance();

      /* RECHECK TARGET IMMEDIATELY BEFORE RESTORE */

      await client.query(

        "BEGIN ISOLATION LEVEL " +
        "REPEATABLE READ READ ONLY"

      );

      try {

        await verifyIdentity(client);

        await verifyEmptyTarget(client);

      } finally {

        await client.query("ROLLBACK");

      }

      restored = backup.decryptBackup(

        encrypted,

        key

      );

      ensure(

        backup.readManifestVersion(
          restored.metadata
        ) === MANIFEST &&

        restored.metadata.databaseFingerprint ===
          BASELINE.fingerprint,

        "RESTORE_METADATA_MISMATCH"

      );

      restoreAttempted = true;

      restoreV10Archive(

        config,

        restored.dump

      );

      restoreExecuted = true;

      restored.plain.fill(0);

      restored = null;

    }

    /* VERIFY ALL RESTORED DATA */

    const result = await verifyV10Restored(

      client,

      metadata

    );

    await verifyMaintenance();

    console.log(

      "\n[MANIFEST V10 FULL RECOVERY REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      targetDatabase: LAB.database,

      backupFilename: BASELINE.filename,

      manifestVersion: MANIFEST,

      ...result,

      isolatedTargetVerified: true,

      remoteArchiveVerified: true,

      restoreExecuted,

      restoreVerified: true,

      plaintextBackupOnDisk: false,

      originalOwnershipRestored: false,

      originalPrivilegesRestored: false,

      productionDatabaseModified: false,

      productionCutover: false,

      status:

        "PASS_FULL_MANIFEST_V10_RESTORE"

    }, null, 2));

  } catch(error) {

    if (restoreAttempted) {

      console.error(

        "[RECOVERY] TARGET_REVERIFY_REQUIRED"

      );

    }

    throw error;

  } finally {

    restored?.plain?.fill(0);

    encrypted?.fill(0);

    key?.fill(0);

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