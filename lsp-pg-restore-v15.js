/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.6D

   ISOLATED POSTGRESQL RESTORE
   DIRECT CLOUDFLARE R2 RECOVERY
   DATABASE FINGERPRINT VERIFICATION
   ANTI-RESURRECTION VERIFICATION

   NEVER RESTORE INTO PRODUCTION
========================================== */

"use strict";

const { Client } = require("pg");
const { spawnSync } = require("node:child_process");
const { isDeepStrictEqual } = require("node:util");

const {
  S3Client,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const backup = require("./lsp-pg-backup");

const VERSION = "V3.0I.3C.2";

const R2_PREFIX = "livestreampro/postgresql/";

const TARGET_DATABASE = "lsp_restore_test_v15";

const TARGET_USER = "lsp_restore_user";


/* ==========================================
   INDEPENDENT BACKUP BASELINE

   First verified PostgreSQL backup.
========================================== */

/* ==========================================
   EXTENDED RESTORE BASELINE V15
========================================== */

const BASELINE = Object.freeze({

  filename:
    process.env.LSP_PG_V15_FILENAME || "",

  encryptedBytes:
    Number(process.env.LSP_PG_V15_BYTES),

  encryptedSha256:
    process.env.LSP_PG_V15_SHA256 || "",

  dumpSha256:
    process.env.LSP_PG_V15_DUMP_SHA256 || "",

  databaseFingerprint:
    "627275cf1c8f42c5c9397538788a416e99d51e273845ef5c540e1efdc3563fec",

  tombstoneFingerprint:
    "16017d3e19bcb008779ce3de6d5ed75ff810f523332efd29e0f555a7b78a076c",

  profileFingerprint:
    "521b3b706b03d6298e750117543ca814c30fbd0f7c58cc103957faafea4e30e0",

  expectedProfiles: 47,

  expectedTables: 15

});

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

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   STRICT RESTORE TARGET VALIDATION
========================================== */

function getTargetConfig() {

  ensure(

    !!process.env.LSP_DATABASE_URL &&
    !!process.env.LSP_PG_RESTORE_V15_URL,

    "RESTORE_CONNECTION_CONFIG_MISSING"

  );

  const source = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.LSP_PG_RESTORE_V15_URL
  );

  const host = target.hostname.toLowerCase();

  const sourceHost =
    source.hostname.toLowerCase();

  const database = decodeURIComponent(
    target.pathname.slice(1)
  );

  const sourceDatabase = decodeURIComponent(
    source.pathname.slice(1)
  );

  const user = decodeURIComponent(
    target.username
  );

  const password = decodeURIComponent(
    target.password
  );


  ensure(

    ["postgres:", "postgresql:"]
      .includes(target.protocol),

    "INVALID_RESTORE_PROTOCOL"

  );


  ensure(

    /^dpg-[a-z0-9-]+$/.test(host) &&

    /^dpg-[a-z0-9-]+$/.test(sourceHost),

    "RENDER_INTERNAL_HOST_REQUIRED"

  );


  ensure(

    host !== sourceHost,

    "PRODUCTION_HOST_REJECTED"

  );


  ensure(

    database === TARGET_DATABASE &&

    database !== sourceDatabase,

    "PRODUCTION_DATABASE_REJECTED"

  );


  ensure(

    user === TARGET_USER &&

    password &&

    !password.includes("\0"),

    "INVALID_RESTORE_CREDENTIALS"

  );


  for (const name of target.searchParams.keys()) {

    ensure(

      name === "sslmode",

      "UNSUPPORTED_RESTORE_URL_OPTION"

    );

  }


  ensure(

    !target.searchParams.has("sslmode") ||

    target.searchParams.get("sslmode") ===
      "require",

    "INVALID_RESTORE_SSL_MODE"

  );


  pass("ISOLATED_TARGET_CONFIGURATION");

  return {

    host,

    port: Number(target.port || 5432),

    database,

    user,

    password,

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 30000,

    application_name:
      "LivestreamPro-IsolatedRestoreTest"

  };

}


  /* V3.0I.3C.1 BASELINE VALIDATION */

  ensure(

    backup.BACKUP_PATTERN.test(
      BASELINE.filename
    ),

    "INVALID_V15_BACKUP_FILENAME"

  );

  ensure(

    Number.isSafeInteger(
      BASELINE.encryptedBytes
    ) &&

    BASELINE.encryptedBytes > 0 &&

    BASELINE.encryptedBytes <=
      backup.MAX_ENCRYPTED_BYTES,

    "INVALID_V15_BACKUP_SIZE"

  );

  ensure(

    /^[a-f0-9]{64}$/.test(
      BASELINE.encryptedSha256
    ) &&

    /^[a-f0-9]{64}$/.test(
      BASELINE.dumpSha256
    ),

    "INVALID_V15_BACKUP_HASH"

  );

  pass("EXTENDED_BACKUP_BASELINE");



/* ==========================================
   CONNECT TO RESTORE DATABASE ONLY
========================================== */

async function withTarget(config, handler) {

  const client = new Client(config);

  await client.connect();

  try {

    return await handler(client);

  } finally {

    await client.end();

  }

}


/* ==========================================
   TARGET DATABASE PREFLIGHT
========================================== */

async function verifyTarget(client, requireEmpty) {

  const result = await client.query(`

    SELECT

      current_database() AS database,

      current_user AS username,

      current_setting(
        'server_version_num'
      )::integer AS version_num,

      COALESCE(
        (
          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ),
        FALSE
      ) AS tls

  `);

  const row = result.rows[0];

  ensure(

    row.database === TARGET_DATABASE &&

    row.username === TARGET_USER,

    "UNEXPECTED_CONNECTED_DATABASE"

  );

  ensure(

    Math.floor(row.version_num / 10000) === 18,

    "RESTORE_POSTGRESQL_VERSION_MISMATCH"

  );

  ensure(

    row.tls === true,

    "RESTORE_TLS_REQUIRED"

  );

  pass("TARGET_DATABASE_IDENTITY");
  pass("TARGET_POSTGRESQL_VERSION");
  pass("TARGET_TLS");


  if (!requireEmpty) return;


  const inventory = await client.query(`

    SELECT

      (
        SELECT COUNT(*)
        FROM pg_namespace
        WHERE nspname NOT IN
          ('public', 'information_schema')
        AND nspname NOT LIKE 'pg\\_%'
      )::integer AS custom_schemas,

      (
        SELECT COUNT(*)
        FROM pg_class c
        JOIN pg_namespace n
          ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
      )::integer AS public_relations,

      (
        SELECT COUNT(*)
        FROM pg_proc p
        JOIN pg_namespace n
          ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
      )::integer AS public_routines,

      (
        SELECT COUNT(*)
        FROM pg_type t
        JOIN pg_namespace n
          ON n.oid = t.typnamespace
        WHERE n.nspname = 'public'
      )::integer AS public_types,

      (
        SELECT COUNT(*)
        FROM pg_extension
        WHERE extname <> 'plpgsql'
      )::integer AS extra_extensions

  `);

  const counts = inventory.rows[0];

  ensure(

    Object.values(counts)
      .every(value => value === 0),

    "RESTORE_TARGET_NOT_EMPTY"

  );

  pass("EMPTY_RESTORE_DATABASE");

}


/* ==========================================
   DOWNLOAD DIRECTLY FROM CLOUDFLARE R2

   Local backup file is not required.
========================================== */

async function downloadRemoteBackup() {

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

  const client = new S3Client({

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

  let body;
  let abortBody;

  const signal = AbortSignal.timeout(60000);

  try {

    const result = await client.send(

      new GetObjectCommand({

        Bucket: env.LSP_R2_BACKUP_BUCKET,

        Key: R2_PREFIX + BASELINE.filename

      }),

      { abortSignal: signal }

    );

    body = result.Body;

    ensure(

      body &&
      typeof body[Symbol.asyncIterator]
        === "function",

      "INVALID_R2_RESPONSE"

    );


    abortBody = () => {

      body?.destroy?.(
        new Error("R2_DOWNLOAD_TIMEOUT")
      );

    };

    signal.addEventListener(
      "abort",
      abortBody,
      { once: true }
    );

    signal.throwIfAborted();


    ensure(

      result.ContentLength ===
        BASELINE.encryptedBytes &&

      result.ContentLength <=
        backup.MAX_ENCRYPTED_BYTES,

      "R2_BACKUP_SIZE_MISMATCH"

    );


    const chunks = [];

    let total = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

      const bytes = Buffer.from(chunk);

      total += bytes.length;

      ensure(

        total <= BASELINE.encryptedBytes &&

        total <= backup.MAX_ENCRYPTED_BYTES,

        "R2_DOWNLOAD_LIMIT"

      );

      chunks.push(bytes);

    }


    ensure(

      total === BASELINE.encryptedBytes,

      "R2_DOWNLOAD_INCOMPLETE"

    );


    const encrypted = Buffer.concat(
      chunks,
      total
    );

    pass("R2_DIRECT_DOWNLOAD");


    ensure(

      backup.sha256(encrypted) ===
        BASELINE.encryptedSha256,

      "INDEPENDENT_BACKUP_SHA256_MISMATCH"

    );


    ensure(

      result.Metadata?.sha256 ===
        BASELINE.encryptedSha256,

      "R2_METADATA_MISMATCH"

    );

    pass("INDEPENDENT_BACKUP_SHA256");

    return encrypted;


  } finally {

    if (abortBody) {

      signal.removeEventListener(
        "abort",
        abortBody
      );

    }

    body?.destroy?.();

    client.destroy();

  }

}


/* ==========================================
   V15 ARCHIVE COVERAGE VERIFICATION

   Reject backups created before
   lsp_accounts.profiles existed.
========================================== */

function verifyProfileArchive(encrypted, key) {

  let restored;

  try {

    restored = backup.decryptBackup(

      encrypted,

      key

    );

    const result = spawnSync(

      "pg_restore",

      ["--list"],

      {

        input: restored.dump,

        encoding: "utf8",

        timeout: 30000,

        killSignal: "SIGKILL",

        maxBuffer: 4 * 1024 * 1024,

        shell: false,

        env: {

          PATH: process.env.PATH || "",

          LANG: "C",

          LC_ALL: "C"

        }

      }

    );

    ensure(

      result.status === 0 &&

      (
        !result.error ||
        result.error.code === "EPIPE"
      ),

      "V15_ARCHIVE_LIST_FAILED"

    );

    const toc = String(
      result.stdout || ""
    );

    ensure(

      /\bTABLE\s+lsp_accounts\s+profiles(?:\s|$)/
        .test(toc),

      "PROFILE_TABLE_NOT_IN_BACKUP"

    );

    pass("PROFILE_TABLE_ARCHIVE_COVERAGE");

    ensure(

      /\bTABLE DATA\s+lsp_accounts\s+profiles(?:\s|$)/
        .test(toc),

      "PROFILE_DATA_NOT_IN_BACKUP"

    );

    pass("PROFILE_DATA_ARCHIVE_COVERAGE");

  } finally {

    restored?.plain?.fill(0);

  }

}



/* ==========================================
   AUTHENTICATED REMOTE ARCHIVE
========================================== */
/* ==========================================
   VERSION-AWARE REMOTE RESTORE VERIFICATION

   SUPPORT MANIFEST V1 AND V2
========================================== */

function verifyRemoteArchive(encrypted, key) {

  const metadata = backup.verifyEncrypted(

    encrypted,

    key

  );


  const manifestVersion =
    metadata.manifestVersion ?? 1;


  ensure(

    metadata.dumpSha256 ===
      BASELINE.dumpSha256 &&

    (

      (

        manifestVersion === 1 &&

        metadata.tablesVerified === 14

      ) ||

      (

        manifestVersion === 2 &&

        metadata.tablesVerified === 15

      )

    ),

    "INDEPENDENT_BASELINE_MISMATCH"

  );


  /* ======================================
     LEGACY BASELINE PROTECTION
  ====================================== */

  const legacyFingerprint = backup.sha256(

    JSON.stringify(

      metadata.tableDigests.slice(0, 14)

    )

  );


  ensure(

    legacyFingerprint ===
      BASELINE.databaseFingerprint,

    "LEGACY_BASELINE_MISMATCH"

  );


  /* ======================================
     EXTENDED MANIFEST BASELINE
  ====================================== */

  if (manifestVersion === 2) {

    const expected =

      process.env.LSP_PG_V15_FINGERPRINT ||

      "";


    ensure(

      /^[a-f0-9]{64}$/.test(expected) &&

      metadata.databaseFingerprint ===
        expected,

      "EXTENDED_BASELINE_MISMATCH"

    );

  }


  pass("REMOTE_ARCHIVE_AUTHENTICATION");

  pass("INDEPENDENT_DATABASE_BASELINE");


  verifyProfileArchive(

    encrypted,

    key

  );


  return metadata;

}
/* ==========================================
   RESTORE INTO ISOLATED TARGET

   Authenticated archive passed via stdin.
   No plaintext backup file.
========================================== */

function restoreArchive(config, dump) {

  const result = spawnSync(

    "pg_restore",

    [

      "--dbname=" + TARGET_DATABASE,

      "--no-password",

      "--no-owner",

      "--no-privileges",

      "--single-transaction",

      "--exit-on-error"

    ],

    {

      input: dump,

      encoding: "utf8",

      timeout: 120000,

      killSignal: "SIGKILL",

      maxBuffer: 4 * 1024 * 1024,

      shell: false,

      windowsHide: true,

      env: {

        PATH: process.env.PATH || "",

        LANG: "C",

        LC_ALL: "C",

        PGHOST: config.host,

        PGPORT: String(config.port),

        PGDATABASE: TARGET_DATABASE,

        PGUSER: TARGET_USER,

        PGPASSWORD: config.password,

        PGSSLMODE: "require",

        PGCONNECT_TIMEOUT: "5",

        PGPASSFILE: "/dev/null",

        PGAPPNAME: "LSP-IsolatedRestore"

      }

    }

  );


  ensure(

    !result.error &&
    result.status === 0,

    "PG_RESTORE_FAILED_OR_UNCONFIRMED"

  );

  pass("PG_RESTORE_SINGLE_TRANSACTION");

}


/* ==========================================
   RESTORED DATABASE RECONCILIATION
========================================== */


/* ==========================================
   EXTENDED PROFILE RESTORE INTEGRITY

   V3.0I.3C.1

   Exact profile fingerprint
   Table inventory
   Column structure
   Constraint inventory
   Tombstone protection
========================================== */

async function verifyProfileCoverage(client) {

  const {
    fingerprint
  } = require("./lsp-profile-repository");


  /* ======================================
     VERIFY PROJECT TABLE INVENTORY
  ====================================== */

  const expectedTables = [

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

    "lsp_deletion_stage.tombstones",

    "lsp_accounts.profiles"

  ].sort();


  const inventory = await client.query(`

    SELECT

      n.nspname || '.' || c.relname
        AS table_name

    FROM pg_catalog.pg_class c

    JOIN pg_catalog.pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 4) = 'lsp_'

      AND c.relkind IN ('r', 'p')

  `);


  const actualTables = inventory.rows

    .map(row => row.table_name)

    .sort();


  ensure(

    isDeepStrictEqual(

      actualTables,

      expectedTables

    ),

    "RESTORED_TABLE_INVENTORY_MISMATCH"

  );

  pass("RESTORED_15_TABLE_INVENTORY");


  /* ======================================
     VERIFY PROFILE COLUMN STRUCTURE
  ====================================== */

  const columns = await client.query(`

    SELECT

      a.attname AS name,

      pg_catalog.format_type(

        a.atttypid,

        a.atttypmod

      ) AS type,

      a.attnotnull AS required,

      col.collname AS collation

    FROM pg_catalog.pg_attribute a

    LEFT JOIN pg_catalog.pg_collation col

      ON col.oid = a.attcollation

    WHERE a.attrelid =

      'lsp_accounts.profiles'::regclass

      AND a.attnum > 0

      AND NOT a.attisdropped

    ORDER BY a.attnum

  `);


  const expectedColumns = [

    {

      name: "uid",

      type: "text",

      required: true,

      collation: "C"

    },

    {

      name: "profile_data",

      type: "jsonb",

      required: true,

      collation: null

    }

  ];


  ensure(

    isDeepStrictEqual(

      columns.rows,

      expectedColumns

    ),

    "RESTORED_PROFILE_COLUMN_MISMATCH"

  );

  pass("RESTORED_PROFILE_COLUMNS");


  /* ======================================
     VERIFY PRIMARY KEY AND CONSTRAINTS
  ====================================== */

  const constraints = await client.query(`

    SELECT

      conname AS name,

      contype AS type,

      convalidated AS validated,

      pg_get_constraintdef(oid)
        AS definition

    FROM pg_catalog.pg_constraint

    WHERE conrelid =

      'lsp_accounts.profiles'::regclass

      AND contype IN ('p', 'c')

    ORDER BY conname COLLATE "C"

  `);


  const expectedConstraints = [

    "allowed_profile_fields",

    "matching_profile_uid",

    "profiles_pkey",

    "valid_profile_object",

    "valid_profile_uid"

  ].sort();


  ensure(

    isDeepStrictEqual(

      constraints.rows

        .map(row => row.name)

        .sort(),

      expectedConstraints

    ),

    "RESTORED_PROFILE_CONSTRAINT_MISMATCH"

  );


  ensure(

    constraints.rows.every(row =>

      row.validated === true &&

      (

        row.name === "profiles_pkey"

          ? row.type === "p"

          : row.type === "c"

      )

    ),

    "RESTORED_PROFILE_CONSTRAINT_INVALID"

  );


  const primaryKey = constraints.rows.find(

    row => row.name === "profiles_pkey"

  );


  ensure(

    primaryKey?.definition ===
      "PRIMARY KEY (uid)",

    "RESTORED_PROFILE_PRIMARY_KEY_INVALID"

  );

  pass("RESTORED_PROFILE_CONSTRAINTS");


  /* ======================================
     VERIFY NO PUBLIC ACCESS GRANTS
  ====================================== */

  const publicGrants = await client.query(`

    SELECT

      EXISTS (

        SELECT 1

        FROM pg_catalog.pg_namespace n

        CROSS JOIN LATERAL aclexplode(

          COALESCE(

            n.nspacl,

            acldefault('n', n.nspowner)

          )

        ) acl

        WHERE n.nspname = 'lsp_accounts'

          AND acl.grantee = 0

      ) AS public_schema_access,


      EXISTS (

        SELECT 1

        FROM pg_catalog.pg_class c

        CROSS JOIN LATERAL aclexplode(

          COALESCE(

            c.relacl,

            acldefault('r', c.relowner)

          )

        ) acl

        WHERE c.oid =

          'lsp_accounts.profiles'::regclass

          AND acl.grantee = 0

      ) AS public_table_access

  `);


  ensure(

    publicGrants.rows[0]
      .public_schema_access === false &&

    publicGrants.rows[0]
      .public_table_access === false,

    "RESTORED_PROFILE_PUBLIC_ACCESS"

  );

  pass("RESTORED_PROFILE_PUBLIC_ACCESS_RESTRICTED");


  /* ======================================
     VERIFY EXACT PROFILE DATA
  ====================================== */

  const result = await client.query(`

    SELECT

      uid,

      profile_data AS profile

    FROM lsp_accounts.profiles

    ORDER BY uid COLLATE "C"

    LIMIT 5001

  `);


  ensure(

    result.rows.length ===
      BASELINE.expectedProfiles,

    "RESTORED_PROFILE_COUNT_MISMATCH"

  );


  const allowed = new Set([

    "uid",

    "name",

    "avatar",

    "cover",

    "bio",

    "level",

    "exp",

    "verified",

    "showTopName"

  ]);


  const profiles = new Map();


  for (const row of result.rows) {

    ensure(

      row.profile &&

      typeof row.profile === "object" &&

      !Array.isArray(row.profile) &&

      row.profile.uid === row.uid &&

      !profiles.has(row.uid),

      "RESTORED_PROFILE_INVALID"

    );


    ensure(

      Object.keys(row.profile)

        .every(field =>

          allowed.has(field)

        ),

      "RESTORED_PROFILE_FORBIDDEN_FIELD"

    );


    profiles.set(

      row.uid,

      row.profile

    );

  }

  pass("RESTORED_PROFILE_ALLOWLIST");


  const restoredFingerprint =

    fingerprint(profiles);


  ensure(

    restoredFingerprint ===

      BASELINE.profileFingerprint,

    "RESTORED_PROFILE_FINGERPRINT_MISMATCH"

  );

  pass("RESTORED_PROFILE_FINGERPRINT");


  /* ======================================
     VERIFY NO DELETED PROFILE RESURRECTION
  ====================================== */

  const conflicts = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM lsp_accounts.profiles p

    JOIN lsp_deletion_stage.tombstones t

      ON t.uid_hash = encode(

        pg_catalog.sha256(

          convert_to(p.uid, 'UTF8')

        ),

        'hex'

      )

  `);


  ensure(

    conflicts.rows[0].total === 0,

    "RESTORED_PROFILE_RESURRECTION"

  );

  pass("RESTORED_PROFILE_TOMBSTONE_GUARD");


  /* ======================================
     PROFILE TO STAGING RECONCILIATION
  ====================================== */

  const mismatch = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM lsp_accounts.profiles p

    FULL JOIN lsp_migration.accounts a

      ON a.uid = p.uid

    WHERE

      p.uid IS NULL

      OR a.uid IS NULL

      OR p.profile_data IS DISTINCT FROM

        COALESCE(

          (

            SELECT jsonb_object_agg(

              j.key,

              j.value

            )

            FROM jsonb_each(a.profile_data) j

            WHERE j.key = ANY($1::text[])

          ),

          '{}'::jsonb

        )

  `, [[...allowed]]);


  ensure(

    mismatch.rows[0].total === 0,

    "RESTORED_PROFILE_STAGING_MISMATCH"

  );

  pass("RESTORED_PROFILE_STAGING_MATCH");


  return {

    projectTablesVerified:
      actualTables.length,

    profilesRestored:
      profiles.size,

    profileFingerprint:
      restoredFingerprint,

    profileMismatches: 0,

    profileTombstoneConflicts: 0,

    profileColumnsVerified: true,

    profileConstraintInventoryVerified: true,

    profilePublicAccessRestricted: true,

    extendedBackupCoverageVerified: true

  };

}


async function verifyRestored(
  config,
  metadata
) {

  return withTarget(config, async client => {

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    try {

      await verifyTarget(client, false);

      await client.query(
        "SET LOCAL TIME ZONE 'UTC'"
      );


      /* Recompute all 14 table digests */

const integrity =

  await backup.fingerprint(

    client,

    metadata.manifestVersion ?? 1

  );


      ensure(

        isDeepStrictEqual(

          integrity.tables,

          metadata.tableDigests

        ),

        "RESTORED_TABLE_DIGEST_MISMATCH"

      );

  pass(

  `RESTORED_${metadata.tablesVerified}_TABLE_DIGESTS`

);


      ensure(

integrity.databaseFingerprint ===
  metadata.databaseFingerprint,

"RESTORED_DATABASE_FINGERPRINT_MISMATCH"

      );

      pass("RESTORED_DATABASE_FINGERPRINT");


      /* ====================================
         WALLET RECONCILIATION
      ==================================== */

      const walletResult = await client.query(`

        SELECT

          COUNT(*)::integer AS wallets,

          COALESCE(SUM(coins), 0)::text
            AS coins,

          COALESCE(SUM(coin_deposit), 0)::text
            AS "coinDeposit",

          COALESCE(SUM(coin_sent), 0)::text
            AS "coinSent",

          COALESCE(SUM(coin_received), 0)::text
            AS "coinReceived",

          (
            SELECT COUNT(*)::integer
            FROM lsp_migration.accounts
          ) AS accounts,

          (
            SELECT COUNT(*)::integer
            FROM lsp_wallet_stage.ledger
          ) AS ledger_entries,

          (
            SELECT COALESCE(SUM(delta), 0)::text
            FROM lsp_wallet_stage.ledger
          ) AS ledger_total

        FROM lsp_wallet_stage.wallets

      `);

      const wallet = walletResult.rows[0];


      ensure(

        wallet.accounts === 47 &&

        wallet.wallets === 47 &&

        wallet.ledger_entries === 47 &&

        wallet.coins === "20769501" &&

        wallet.coinDeposit === "19681289" &&

        wallet.coinSent === "184832629" &&

        wallet.coinReceived === "38648082" &&

        wallet.ledger_total === wallet.coins,

        "RESTORED_WALLET_TOTAL_MISMATCH"

      );

      pass("RESTORED_WALLET_RECONCILIATION");


      /* Verify balances per account */

      const mismatch = await client.query(`

        SELECT COUNT(*)::integer AS errors

        FROM lsp_migration.accounts a

        FULL JOIN lsp_wallet_stage.wallets w

          ON a.uid = w.uid

        WHERE

          a.uid IS NULL

          OR w.uid IS NULL

          OR w.coins IS DISTINCT FROM
            (a.profile_data->>'coins')::bigint

          OR w.coin_deposit IS DISTINCT FROM
            (a.profile_data->>'coinDeposit')::bigint

          OR w.coin_sent IS DISTINCT FROM
            (a.profile_data->>'coinSent')::bigint

          OR w.coin_received IS DISTINCT FROM
            (a.profile_data->>'coinReceived')::bigint

      `);


      ensure(

        mismatch.rows[0].errors === 0,

        "RESTORED_ACCOUNT_WALLET_MISMATCH"

      );

      pass("RESTORED_ACCOUNT_WALLET_MATCH");


      /* ====================================
         TOMBSTONE REGISTRY VERIFICATION
      ==================================== */

      const registry = await client.query(`

        SELECT uid_hash

        FROM lsp_deletion_stage.tombstones

        ORDER BY uid_hash COLLATE "C"

      `);

      const hashes = registry.rows.map(
        row => row.uid_hash
      );

      const tombstoneFingerprint =
        backup.sha256(
          JSON.stringify(hashes)
        );


      ensure(

        tombstoneFingerprint ===
          BASELINE.tombstoneFingerprint,

        "RESTORED_TOMBSTONE_REGISTRY_MISMATCH"

      );

      pass("RESTORED_TOMBSTONE_FINGERPRINT");


      const conflicts = await client.query(`

        SELECT COUNT(*)::integer AS errors

        FROM lsp_migration.accounts a

        JOIN lsp_deletion_stage.tombstones t

          ON t.uid_hash = encode(

            pg_catalog.sha256(
              convert_to(a.uid, 'UTF8')
            ),

            'hex'

          )

      `);


      ensure(

        conflicts.rows[0].errors === 0,

        "RESTORED_ACCOUNT_RESURRECTION"

      );

  pass("RESTORED_ANTI_RESURRECTION");


/* ==========================================
   EXTENDED PROFILE VERIFICATION V15
========================================== */

const profileCoverage =

  await verifyProfileCoverage(
    client
  );


await client.query("COMMIT");

      return {

        databaseFingerprint:
          integrity.databaseFingerprint,

manifestVersion:
  metadata.manifestVersion ?? 1,

manifestTablesVerified:
  integrity.tables.length,

legacyTablesVerified: 14,

tablesVerified:
  profileCoverage.projectTablesVerified,

...profileCoverage,

        wallet,

        tombstones: hashes.length,

        tombstoneFingerprint,

        resurrectionConflicts: 0,

        accountWalletMismatches: 0

      };


    } catch (error) {

      try {

        await client.query("ROLLBACK");

      } catch {}

      throw error;

    }

  });

}


/* ==========================================
   MAIN RESTORE ENGINE
========================================== */

async function run(mode) {

  const config = getTargetConfig();

  let key;
  let restored;

  try {

    key = backup.getKey();

    pass("BACKUP_KEY_VALIDATION");


    const encrypted =
      await downloadRemoteBackup();


    const metadata = verifyRemoteArchive(
      encrypted,
      key
    );


    await withTarget(

      config,

      client => verifyTarget(

        client,

        mode !== "--verify"

      )

    );


    if (mode === "--preflight") {

      console.log(

        "\n[RESTORE PREFLIGHT REPORT]"

      );

      console.log(

        JSON.stringify({

          version: VERSION,

          targetDatabase: TARGET_DATABASE,

          isolatedTargetVerified: true,

          emptyTargetVerified: true,

          remoteBackupVerified: true,

          localBackupRequired: false,

          restoreExecuted: false,

          restoreVerified: false,

          productionCutover: false,

          status: "PASS_RESTORE_PREFLIGHT"

        }, null, 2)

      );

      console.log(
        "[LSP DATABASE V3.0H.6D] PREFLIGHT PASS"
      );

      return;

    }


    if (mode === "--restore") {

      ensure(

        process.argv[3] ===
          "RESTORE_ISOLATED_DATABASE",

        "RESTORE_CONFIRMATION_REQUIRED"

      );


      restored = backup.decryptBackup(

        encrypted,

        key

      );


      restoreArchive(

        config,

        restored.dump

      );


      restored.plain.fill(0);

      restored = null;

    }


    const verification = await verifyRestored(

      config,

      metadata

    );


    console.log(

      "\n[POSTGRESQL DISASTER RECOVERY REPORT]"

    );

    console.log(

      JSON.stringify({

        version: VERSION,

        mode,

        filename: BASELINE.filename,

        targetDatabase: TARGET_DATABASE,

        sourceProvider: "Cloudflare R2",

        ...verification,

        isolatedTargetVerified: true,

        localBackupRequired: false,

        remoteBackupVerified: true,

        restoreExecuted:
          mode === "--restore",

        restoreVerified: true,

        plaintextBackupOnDisk: false,

        originalOwnershipRestored: false,

        originalPrivilegesRestored: false,

        productionDatabaseModified: false,

        productionCutoverReady: false,

        productionCutover: false,

        status: "PASS_ISOLATED_RESTORE_15"

      }, null, 2)

    );


    console.log(
      "[LSP DATABASE V3.0H.6D] ALL CHECKS PASS"
    );

    console.log(
      "[LSP DATABASE V3.0H.6D] DISASTER RECOVERY VERIFIED"
    );

    console.log(
      "[LSP DATABASE V3.0H.6D] PRODUCTION DATA NOT MODIFIED"
    );


  } finally {

    restored?.plain?.fill(0);

    key?.fill(0);

  }

}


/* ==========================================
   SAFE CLI EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

  console.log(
    "\n[LSP DATABASE V3.0H.6D] START"
  );

  console.log("[MODE]", mode);

  ensure(

    [
      "--preflight",
      "--restore",
      "--verify"
    ].includes(mode),

    "INVALID_RESTORE_COMMAND"

  );

  await run(mode);

}


main().catch(error => {

  process.exitCode = 1;

  const code = String(

    error?.code ||

    error?.message ||

    "RESTORE_TEST_FAILED"

  );

  console.error(

    "[LSP DATABASE V3.0H.6D] FAILED",

    /^[A-Z0-9_]{1,64}$/.test(code)

      ? code

      : "RESTORE_TEST_FAILED"

  );

});