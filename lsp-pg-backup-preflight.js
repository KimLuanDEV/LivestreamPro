/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.6A

   POSTGRESQL BACKUP PREFLIGHT
   ENVIRONMENT VALIDATION
   TOOLCHAIN VERIFICATION
   R2 READ ACCESS CHECK

   READ ONLY
   NO BACKUP CREATED
   NO PRODUCTION DATA MODIFIED
========================================== */

"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const db = require("./lsp-database");

const VERSION = "V3.0H.6A";
const DATA_DIR = "/opt/render/project/data";

const R2_PREFIX = "livestreampro/postgresql/";

const EXPECTED_TABLES = [
  "lsp_migration.accounts",
  "lsp_wallet_stage.wallets",
  "lsp_wallet_stage.ledger",
  "lsp_game_stage.snapshots",
  "lsp_game_stage.files",
  "lsp_social_stage.relationships",
  "lsp_social_stage.edges",
  "lsp_social_stage.posts",
  "lsp_social_stage.inbox_owners",
  "lsp_social_stage.inbox_items",
  "lsp_social_stage.snapshot",
  "lsp_legacy_stage.files",
  "lsp_legacy_stage.snapshot",
  "lsp_deletion_stage.tombstones"
];

const checks = {};


/* ==========================================
   SAFE REPORTING
========================================== */

function check(name, passed, detail = null) {

  checks[name] = {
    passed: !!passed,
    detail
  };

  console.log(
    "[CHECK]",
    name,
    passed ? "PASS" : "FAIL",
    detail ?? ""
  );

}


/* ==========================================
   ENVIRONMENT VALIDATION
========================================== */

function checkEnvironment() {

  const env = process.env;

  check(
    "DATABASE_URL",
    !!env.LSP_DATABASE_URL
  );

  check(
    "R2_BACKUP_ENABLED",
    env.LSP_R2_BACKUP_ENABLED === "true"
  );

  check(
    "R2_ACCOUNT_ID",
    /^[a-f0-9]{32}$/i.test(
      env.LSP_R2_BACKUP_ACCOUNT_ID || ""
    )
  );

  check(
    "R2_BUCKET",
    /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(
      env.LSP_R2_BACKUP_BUCKET || ""
    )
  );

  check(
    "R2_ACCESS_KEY",
    !!env.LSP_R2_BACKUP_ACCESS_KEY_ID
  );

  check(
    "R2_SECRET_KEY",
    !!env.LSP_R2_BACKUP_SECRET_ACCESS_KEY
  );

  check(
    "PG_BACKUP_ENCRYPTION_KEY",
    /^[a-f0-9]{64}$/i.test(
      env.LSP_PG_BACKUP_KEY || ""
    )
  );

}


/* ==========================================
   POSTGRESQL TOOLCHAIN
========================================== */

function inspectTool(command) {

  const result = spawnSync(
    command,
    ["--version"],
    {
      encoding: "utf8",
      timeout: 5000,
      maxBuffer: 16384,
      shell: false,
      env: {
        PATH: process.env.PATH || "",
        LANG: "C"
      }
    }
  );

  if (result.error || result.status !== 0) {

    return {
      available: false,
      version: null,
      major: null
    };

  }

  const match = String(result.stdout || "")
    .match(/PostgreSQL\)\s+(\d+(?:\.\d+)*)/i);

  return {
    available: !!match,
    version: match?.[1] ?? null,
    major: match
      ? Number(match[1].split(".")[0])
      : null
  };

}


function checkToolchain(serverMajor) {

  const dump = inspectTool("pg_dump");
  const restore = inspectTool("pg_restore");
  const psql = inspectTool("psql");

  check(
    "PG_DUMP_AVAILABLE",
    dump.available,
    dump.version
  );

  check(
    "PG_RESTORE_AVAILABLE",
    restore.available,
    restore.version
  );

  check(
    "PSQL_AVAILABLE",
    psql.available,
    psql.version
  );

  check(
    "PG_DUMP_VERSION_COMPATIBILITY",
    serverMajor !== null &&
    dump.available &&
    dump.major >= serverMajor
  );

  check(
    "PG_RESTORE_VERSION_COMPATIBILITY",
    dump.available &&
    restore.available &&
    restore.major >= dump.major
  );

  return {
    pgDump: dump,
    pgRestore: restore,
    psql
  };

}


/* ==========================================
   POSTGRESQL READ ONLY PREFLIGHT
========================================== */

async function checkDatabase() {

  let client;
  let active = false;
  let broken;

  try {

    await db.healthCheck();

    client = await db.getPool().connect();

    await client.query(
      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"
    );

    active = true;

    await client.query(
      "SET LOCAL statement_timeout = '15s'"
    );

    const result = await client.query(`

      SELECT

        current_setting(
          'server_version'
        ) AS version,

        current_setting(
          'server_version_num'
        )::integer AS version_num,

        pg_database_size(
          current_database()
        )::text AS database_bytes,

        COALESCE(
          (
            SELECT ssl
            FROM pg_stat_ssl
            WHERE pid = pg_backend_pid()
          ),
          FALSE
        ) AS ssl

    `);

    const row = result.rows[0];

    check("POSTGRESQL_CONNECTION", true);

    check(
      "POSTGRESQL_TLS",
      row.ssl === true
    );

    const tables = await client.query(`

      SELECT

        name,

        to_regclass(name) IS NOT NULL
          AS available

      FROM unnest($1::text[]) AS t(name)

    `, [EXPECTED_TABLES]);

    const missing = tables.rows
      .filter(item => !item.available)
      .map(item => item.name);

    check(
      "BACKUP_REQUIRED_TABLES",
      missing.length === 0,
      {
        expected: EXPECTED_TABLES.length,
        available:
          EXPECTED_TABLES.length -
          missing.length,
        missing
      }
    );

    await client.query("COMMIT");
    active = false;

    return {
      version: row.version,
      major: Math.floor(
        row.version_num / 10000
      ),
      bytes: row.database_bytes,
      tls: row.ssl
    };

  } catch (error) {

    check("POSTGRESQL_PREFLIGHT", false);

    if (active && client) {

      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        broken = rollbackError;
      }

    }

    return {
      version: null,
      major: null,
      bytes: null,
      tls: false
    };

  } finally {

    if (client) {
      client.release(broken);
    }

  }

}


/* ==========================================
   STORAGE CAPACITY CHECK
========================================== */

function checkStorage(database) {

  try {

    const stat = fs.statfsSync(
      DATA_DIR,
      { bigint: true }
    );

    const freeBytes =
      stat.bavail * stat.bsize;

    const databaseBytes =
      database.bytes === null
        ? null
        : BigInt(database.bytes);

    const minimumFree =
      128n * 1024n * 1024n;

    const recommendedFree =
      databaseBytes === null
        ? minimumFree
        : databaseBytes * 3n > minimumFree
          ? databaseBytes * 3n
          : minimumFree;

    check(
      "PERSISTENT_DISK_CAPACITY",
      databaseBytes !== null &&
      freeBytes >= recommendedFree
    );

    return {
      freeBytes: freeBytes.toString(),
      recommendedFreeBytes:
        recommendedFree.toString(),
      freeMiB: Number(
        freeBytes / 1048576n
      )
    };

  } catch {

    check(
      "PERSISTENT_DISK_CAPACITY",
      false
    );

    return null;

  }

}


/* ==========================================
   AES-256-GCM SELF TEST
========================================== */

function testEncryption() {

  if (
    !checks.PG_BACKUP_ENCRYPTION_KEY?.passed
  ) {

    check("AES_256_GCM_ROUNDTRIP", false);
    return;

  }

  const key = Buffer.from(
    process.env.LSP_PG_BACKUP_KEY,
    "hex"
  );

  try {

    const iv = crypto.randomBytes(12);

    const aad = Buffer.from(
      "LSP-PG-PREFLIGHT-V1"
    );

    const original = Buffer.from(
      "SYNTHETIC BACKUP TEST"
    );

    const cipher = crypto.createCipheriv(
      "aes-256-gcm",
      key,
      iv
    );

    cipher.setAAD(aad);

    const encrypted = Buffer.concat([
      cipher.update(original),
      cipher.final()
    ]);

    const tag = cipher.getAuthTag();

    function decrypt(ciphertext) {

      const decipher =
        crypto.createDecipheriv(
          "aes-256-gcm",
          key,
          iv
        );

      decipher.setAAD(aad);
      decipher.setAuthTag(tag);

      return Buffer.concat([
        decipher.update(ciphertext),
        decipher.final()
      ]);

    }

    const restored = decrypt(encrypted);

    check(
      "AES_256_GCM_ROUNDTRIP",
      original.equals(restored)
    );

    const tampered = Buffer.from(encrypted);

    tampered[0] ^= 1;

    let rejected = false;

    try {
      decrypt(tampered);
    } catch {
      rejected = true;
    }

    check(
      "AES_256_GCM_TAMPER_REJECTION",
      rejected
    );

  } catch {

    check("AES_256_GCM_SELF_TEST", false);

  } finally {

    key.fill(0);

  }

}


/* ==========================================
   CLOUDFLARE R2 READ ACCESS

   NO UPLOAD
   NO DELETE
   NO OBJECT CONTENT LOGGING
========================================== */

async function checkR2() {

  let sdk;

  try {

    sdk = require("@aws-sdk/client-s3");

    check("R2_SDK_AVAILABLE", true);

  } catch {

    check("R2_SDK_AVAILABLE", false);
    return null;

  }

  const required = [
    "R2_BACKUP_ENABLED",
    "R2_ACCOUNT_ID",
    "R2_BUCKET",
    "R2_ACCESS_KEY",
    "R2_SECRET_KEY"
  ];

  if (
    !required.every(
      name => checks[name]?.passed
    )
  ) {

    check("R2_READ_ACCESS", false);
    return null;

  }

  let client;

  try {

    const env = process.env;

    client = new sdk.S3Client({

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

      maxAttempts: 1,

      requestChecksumCalculation:
        "WHEN_REQUIRED",

      responseChecksumValidation:
        "WHEN_REQUIRED"

    });

    const result = await client.send(

      new sdk.ListObjectsV2Command({

        Bucket: env.LSP_R2_BACKUP_BUCKET,

        Prefix: R2_PREFIX,

        MaxKeys: 1

      }),

      {
        abortSignal:
          AbortSignal.timeout(15000)
      }

    );

    check("R2_READ_ACCESS", true);

    return {

      prefix: R2_PREFIX,

      reachable: true,

      existingBackupDetected:
        (result.KeyCount || 0) > 0,

      uploadVerified: false,

      downloadVerified: false

    };

  } catch (error) {

    check(
      "R2_READ_ACCESS",
      false,
      error?.$metadata?.httpStatusCode ||
      "R2_REQUEST_FAILED"
    );

    return {
      reachable: false
    };

  } finally {

    client?.destroy();

  }

}


/* ==========================================
   MAIN PREFLIGHT
========================================== */

async function main() {

  console.log(
    "\n[LSP DATABASE V3.0H.6A] START"
  );

  console.log(
    "[MODE] BACKUP_PREFLIGHT_READ_ONLY"
  );

  try {

    checkEnvironment();

    const database =
      await checkDatabase();

    const toolchain =
      checkToolchain(database.major);

    const storage =
      checkStorage(database);

    testEncryption();

    const r2 = await checkR2();

    const failures = Object.entries(checks)
      .filter(([, item]) => !item.passed)
      .map(([name]) => name);

    const ready = failures.length === 0;

    console.log(
      "\n[POSTGRESQL BACKUP PREFLIGHT REPORT]"
    );

    console.log(
      JSON.stringify({

        version: VERSION,

        database,

        toolchain,

        storage,

        r2,

        checksPassed:
          Object.keys(checks).length -
          failures.length,

        checksFailed:
          failures.length,

        failures,

        backupPreflightReady: ready,

        pgDumpConnectionVerified: false,

        backupCreated: false,

        r2UploadVerified: false,

        restoreVerified: false,

        productionCutover: false,

        status: ready
          ? "PASS_PREFLIGHT_ONLY"
          : "PREFLIGHT_BLOCKED"

      }, null, 2)
    );

    if (!ready) {

      process.exitCode = 1;

      console.log(
        "[LSP DATABASE V3.0H.6A] PREFLIGHT BLOCKED"
      );

    } else {

      console.log(
        "[LSP DATABASE V3.0H.6A] ALL CHECKS PASS"
      );

    }

    console.log(
      "[LSP DATABASE V3.0H.6A] NO DATA MODIFIED"
    );

  } finally {

    await db.close();

    console.log(
      "[LSP DATABASE] POOL CLOSED"
    );

  }

}

main().catch(() => {

  process.exitCode = 1;

  console.error(
    "[LSP DATABASE V3.0H.6A] PREFLIGHT_FAILED"
  );

});