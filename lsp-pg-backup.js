/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.6B

   POSTGRESQL ENCRYPTED BACKUP
   SYNCHRONIZED DATABASE SNAPSHOT
   AES-256-GCM
   SHA-256 FINGERPRINT
   ARCHIVE VALIDATION

   NO PLAINTEXT BACKUP ON DISK
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFile, spawnSync } = require("node:child_process");
const { promisify } = require("node:util");

const db = require("./lsp-database");
const execFileAsync = promisify(execFile);

const V6_VERSION = "V3.0I.4C.3G.4D.10B.4B";

const V7_VERSION =
  "V3.0I.4C.3G.4D.10B.21D.6B";

const manifestV8 =
  require("./lsp-pg-manifest-v8");

const V8_VERSION = manifestV8.VERSION;

const manifestV9 =
  require("./lsp-pg-manifest-v9");

const V9_VERSION = manifestV9.VERSION;

const manifestV10 =
  require("./lsp-pg-manifest-v10");

const VERSION = manifestV10.VERSION;

const manifestV7 =
  require("./lsp-pg-manifest-v7");

const V5_VERSION = "V3.0I.4C.3G.3B.2";

const manifestV6 = require("./lsp-pg-manifest-v6");

const V4_VERSION = "V3.0I.4C.2";

const manifestPolicy = require(
  "./lsp-pg-manifest-v5"
);

const LEGACY_VERSION = "V3.0H.6B";

const V2_VERSION = "V3.0I.3C.2";

const V3_VERSION = "V3.0I.4B.2";

const CURRENT_MANIFEST =
  manifestV10.CURRENT_MANIFEST;

const DATA_DIR = "/opt/render/project/data";
const BACKUP_DIR = path.join(DATA_DIR, "postgresql-backups");

const MAX_DUMP_BYTES = 32 * 1024 * 1024;
const MAX_METADATA_BYTES = 64 * 1024;
const MAX_ENCRYPTED_BYTES =
  MAX_DUMP_BYTES + MAX_METADATA_BYTES + 128;

const MAGIC = Buffer.from("LSPPG01\n");

const BACKUP_PATTERN =
  /^lsp-pg-[0-9TZ-]+-[a-f0-9]{32}\.lspenc$/;


/* ==========================================
   REQUIRED TABLES
========================================== */

const TABLES = [
  ["lsp_migration.accounts", 'uid COLLATE "C"'],

  ["lsp_wallet_stage.wallets", 'uid COLLATE "C"'],

  ["lsp_wallet_stage.ledger",
    'uid COLLATE "C", request_id COLLATE "C"'],

  ["lsp_game_stage.snapshots",
    'snapshot_id COLLATE "C"'],

  ["lsp_game_stage.files",
    'snapshot_id COLLATE "C", filename COLLATE "C"',
    true],

  ["lsp_social_stage.relationships",
    'uid COLLATE "C"'],

  ["lsp_social_stage.edges",
    'owner_uid COLLATE "C", kind COLLATE "C", position'],

  ["lsp_social_stage.posts", "position"],

  ["lsp_social_stage.inbox_owners",
    'uid COLLATE "C"'],

  ["lsp_social_stage.inbox_items",
    'uid COLLATE "C", position'],

  ["lsp_social_stage.snapshot", "singleton"],

  ["lsp_legacy_stage.files",
    'filename COLLATE "C"', true],

  ["lsp_legacy_stage.snapshot", "singleton"],

  ["lsp_deletion_stage.tombstones",
    'uid_hash COLLATE "C"']
];


/* ==========================================
   VERSIONED BACKUP MANIFEST V3.0I.3C.2
========================================== */

const TABLES_V2 = [

  ...TABLES,

  ["lsp_accounts.profiles", 'uid COLLATE "C"']

];


/* ==========================================
   AUTHENTICATION BACKUP MANIFEST V3
========================================== */

const TABLES_V3 = [

  ...TABLES_V2,

  [
    "lsp_accounts.credentials",
    'uid COLLATE "C"'
  ]

];


/* ==========================================
   TRUSTED DEVICE BACKUP MANIFEST V4
========================================== */

const TABLES_V4 = [

  ...TABLES_V3,

  [
    "lsp_accounts.trusted_devices",
    'uid COLLATE "C", token_digest COLLATE "C"'
  ]

];


/* ==========================================
   BACKUP MANIFEST V5
   PERSISTENT FINANCIAL COUNTER AUDIT
========================================== */

const TABLES_V5 =
  manifestPolicy.extendV4Tables(
    TABLES_V4
  );
/* ==========================================
   VERSIONED BACKUP MANIFEST REGISTRY
   V3.0I.4C.2
========================================== */

/* ==========================================
   BACKUP MANIFEST V6
   18 HISTORICAL + 4 RUNTIME TABLES
========================================== */

const TABLES_V6 = Object.freeze(

  manifestV6.extendV5Tables(TABLES_V5)

    .map(row => Object.freeze([...row]))

);


/* ==========================================
   BACKUP MANIFEST V7
   PERMANENT ACCOUNT CLOSURE REGISTRY
========================================== */

const TABLES_V7 =
  manifestV7.extendV6Tables(TABLES_V6);



  /* ==========================================
   BACKUP MANIFEST V8
   SOCIAL RELATIONSHIP RUNTIME
========================================== */

const TABLES_V8 =
  manifestV8.extendV7Tables(TABLES_V7);


  const TABLES_V9 =
  manifestV9.extendV8Tables(TABLES_V8);

const TABLES_V10 =
  manifestV10.extendV9Tables(TABLES_V9);  


function manifestTables(version) {

  switch (version) {

    case 1:
      return TABLES;

    case 2:
      return TABLES_V2;

    case 3:
      return TABLES_V3;

    case 4:
  return TABLES_V4;

case 5:
  return TABLES_V5;

case 6:
  return TABLES_V6;

case 7:
  return TABLES_V7;

case 8:
  return TABLES_V8;

case 9:
  return TABLES_V9;

case 10:
  return TABLES_V10;

    default:
      throw new Error(
        "UNKNOWN_BACKUP_MANIFEST"
      );

  }

}


/* ==========================================
   BACKWARD COMPATIBLE BACKUP METADATA

   V1 / V2 / V3 / V4 / V5
========================================== */

function readManifestVersion(metadata) {

  if (

    metadata?.version === LEGACY_VERSION &&

    metadata.manifestVersion === undefined

  ) {
    return 1;
  }


  if (

    metadata?.version === V2_VERSION &&

    metadata.manifestVersion === 2

  ) {
    return 2;
  }


  if (

    metadata?.version === V3_VERSION &&

    metadata.manifestVersion === 3

  ) {
    return 3;
  }


  if (

    metadata?.version === V4_VERSION &&

    metadata.manifestVersion === 4

  ) {
    return 4;
  }


/* MANIFEST V5 — HISTORICAL FORMAT */

if (

  metadata?.version === V5_VERSION &&

  metadata.manifestVersion === 5

) {

  return 5;

}


/* MANIFEST V6 — RUNTIME FORMAT */

if (

  metadata?.version === V6_VERSION &&

  metadata.manifestVersion === 6

) {

  return 6;

}


/* MANIFEST V7 — ACCOUNT CLOSURE FORMAT */

/* MANIFEST V7 — ACCOUNT CLOSURE FORMAT */

if (

  metadata?.version === V7_VERSION &&

  metadata.manifestVersion === 7

) {

  return 7;

}


/* MANIFEST V8 — SOCIAL RUNTIME FORMAT */

if (

  metadata?.version === V8_VERSION &&

  metadata.manifestVersion === 8

) {

  return 8;

}

if (
  metadata?.version === V9_VERSION &&
  metadata.manifestVersion === 9
) {
  return 9;
}

if (
  metadata?.version === VERSION &&
  metadata.manifestVersion === 10
) {
  return 10;
}



  ensure(

    false,

    "UNSUPPORTED_BACKUP_VERSION"

  );

}

/* ==========================================
   MANIFEST PAIR VALIDATION
========================================== */

/* ==========================================
   MANIFEST V1 - V6 VALIDATION
========================================== */

function validManifestPair(version, count) {

return manifestV10.validManifestPair(
  version,
  count
);

}


function minimumManifest() {

  const raw =
    process.env.LSP_PG_REQUIRED_MANIFEST ?? "2";

  ensure(

 /^(?:[2-9]|10)$/.test(raw),

    "INVALID_REQUIRED_BACKUP_MANIFEST"

  );

  return Number(raw);

}
/* ==========================================
   AUTOMATIC MANIFEST SELECTION
========================================== */
/* ==========================================
   AUTOMATIC BACKUP MANIFEST SELECTOR
========================================== */

/* ==========================================
   MANIFEST V6 DATABASE INVENTORY

   STRICT TABLE DETECTION
   NO PARTIAL MANIFEST ACCEPTED
========================================== */

async function readManifestInventory(client) {

  const result = await client.query(`

    SELECT

      n.nspname AS schema,

      n.nspname || '.' || c.relname AS name,

      c.relkind AS kind

    FROM pg_catalog.pg_class c

    JOIN pg_catalog.pg_namespace n

      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 3) <> 'pg_'

      AND n.nspname <> 'information_schema'

      AND c.relkind IN ('r','p','f','m')

  `);

  return result.rows;

}


/* ==========================================
   EXACT INVENTORY COMPARISON
========================================== */

function matchesInventory(rows, tables, strictAll) {

  const selected = strictAll

    ? rows

    : rows.filter(

        row => row.schema.startsWith("lsp_")

      );

  const actual = selected

    .map(row => row.name)

    .sort();

  const expected = tables

    .map(([name]) => name)

    .sort();

  return (

    selected.every(row => row.kind === "r") &&

    JSON.stringify(actual) ===
      JSON.stringify(expected)

  );

}


/* ==========================================
   AUTOMATIC MANIFEST SELECTOR V6
========================================== */

async function selectBackupManifest(client) {

  const required = minimumManifest();

  const rows = await readManifestInventory(client);

  for (

    let version = CURRENT_MANIFEST;

    version >= 1;

    version--

  ) {

    const tables = manifestTables(version);

    if (

matchesInventory(

  rows,

  tables,

  version >= 6

)
    ) {

      ensure(

        version >= required,

        "REQUIRED_BACKUP_MANIFEST_UNAVAILABLE"

      );

      return version;

    }

  }

  throw Object.assign(

    new Error("PROJECT_TABLE_MANIFEST_MISMATCH"),

    {

      code: "PROJECT_TABLE_MANIFEST_MISMATCH"

    }

  );

}


/* ==========================================
   COMPLETE PROJECT INVENTORY GUARD
========================================== */

async function assertProjectInventory(client, tables) {

  const rows = await readManifestInventory(client);

  ensure(

    matchesInventory(

      rows,

      tables,

      tables.length >= 22

    ),

    "PROJECT_TABLE_MANIFEST_MISMATCH"

  );

  pass(

    `PROJECT_TABLE_INVENTORY_${tables.length}`

  );

}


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

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

function getKey() {
  const value = process.env.LSP_PG_BACKUP_KEY || "";

  ensure(
    /^[a-f0-9]{64}$/i.test(value),
    "INVALID_BACKUP_KEY"
  );

  return Buffer.from(value, "hex");
}

function toolEnvironment() {
  return {
    PATH: process.env.PATH || "",
    LANG: "C",
    LC_ALL: "C"
  };
}


/* ==========================================
   SECURE DATABASE CONNECTION ENVIRONMENT

   Credentials are not passed as CLI arguments.
========================================== */

function databaseEnvironment() {
  const url = new URL(
    process.env.LSP_DATABASE_URL || ""
  );

  ensure(
    ["postgres:", "postgresql:"]
      .includes(url.protocol),
    "INVALID_DATABASE_PROTOCOL"
  );

  const host = url.hostname;
  const database = decodeURIComponent(
    url.pathname.slice(1)
  );

  const user = decodeURIComponent(url.username);
  const password = decodeURIComponent(url.password);

  ensure(
    host &&
    /^[a-zA-Z0-9_.-]+$/.test(host) &&
    /^[a-zA-Z0-9_.-]+$/.test(database) &&
    user && password &&
    !user.includes("\0") &&
    !password.includes("\0"),
    "INVALID_DATABASE_CONFIG"
  );

  for (const name of url.searchParams.keys()) {
    ensure(
      name === "sslmode",
      "UNSUPPORTED_DATABASE_URL_OPTION"
    );
  }

  const sslmode =
    url.searchParams.get("sslmode") || "require";

  ensure(
    ["require", "verify-ca", "verify-full"]
      .includes(sslmode),
    "DATABASE_TLS_REQUIRED"
  );

  return {
    ...toolEnvironment(),

    PGHOST: host,
    PGPORT: url.port || "5432",
    PGDATABASE: database,
    PGUSER: user,
    PGPASSWORD: password,

    PGSSLMODE: sslmode,
    PGCONNECT_TIMEOUT: "5",
    PGPASSFILE: "/dev/null",
    PGAPPNAME: "LivestreamPro-EncryptedBackup"
  };
}


/* ==========================================
   DIRECTORY PROTECTION
========================================== */

function syncDirectory(directory) {
  const fd = fs.openSync(directory, "r");

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function prepareDirectory(create = false) {
  if (create) {
    try {
      fs.mkdirSync(BACKUP_DIR, { mode: 0o700 });
      syncDirectory(DATA_DIR);
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }

  const stat = fs.lstatSync(BACKUP_DIR);

  ensure(
    stat.isDirectory() &&
    !stat.isSymbolicLink(),
    "UNSAFE_BACKUP_DIRECTORY"
  );

  ensure(
    (stat.mode & 0o077) === 0,
    "UNSAFE_BACKUP_PERMISSIONS"
  );
}


/* ==========================================
   DATABASE FINGERPRINT

   Use the same transaction snapshot
   as pg_dump.
========================================== */

async function fingerprint(
  client,
  manifestVersion = 1
) {

  const required =
    manifestTables(manifestVersion);

 if (manifestVersion >= 2) {

    await assertProjectInventory(
      client,
      required
    );

  }

  /* ==========================================
   MANIFEST V7 SECURITY INTEGRITY
========================================== */

if (manifestVersion >= 7) {

  await manifestV7.assertClosureIntegrity(

    client

  );

  pass("CLOSED_ACCOUNT_INTEGRITY");


  await manifestV7.assertRecoveryProtection(

    client

  );

  pass("ACCOUNT_RECOVERY_PROTECTION");

}


/* ==========================================
   MANIFEST V8 SOCIAL RUNTIME INTEGRITY
========================================== */

if (manifestVersion >= 8) {

  await manifestV8.assertSocialIntegrity(
    client
  );

  pass("SOCIAL_RUNTIME_INTEGRITY");


  await manifestV8.assertSocialProtection(
    client
  );

  pass("SOCIAL_RUNTIME_PROTECTION");

}



/* ==========================================
   MANIFEST V9 CONTENT INTEGRITY
========================================== */

if (manifestVersion >= 9) {

  await manifestV9.assertContentIntegrity(
    client
  );

  pass("CONTENT_RUNTIME_INTEGRITY");


  await manifestV9.assertContentProtection(
    client
  );

  pass("CONTENT_RUNTIME_PROTECTION");

}


if (manifestVersion >= 10) {

  await manifestV10.assertBankIntegrity(client);

  pass("PRIVATE_BANK_INTEGRITY");

}

const tables = [];

for (const [name, order, binary] of required) {

    if (binary) {
      const integrity = await client.query(`

        SELECT COUNT(*)::integer AS errors

        FROM ${name}

        WHERE sha256 IS DISTINCT FROM
          encode(pg_catalog.sha256(payload), 'hex')

        OR byte_count IS DISTINCT FROM
          octet_length(payload)

      `);

      ensure(
        integrity.rows[0].errors === 0,
        "BINARY_PAYLOAD_INTEGRITY_FAILED"
      );
    }

    const projection = binary
      ? "to_jsonb(t) - 'payload'"
      : "to_jsonb(t)";

    const result = await client.query(`

      SELECT
        COUNT(*)::integer AS records,

        encode(
          pg_catalog.sha256(
            convert_to(
              COALESCE(
                jsonb_agg(
                  ${projection}
                  ORDER BY ${order}
                ),
                '[]'::jsonb
              )::text,
              'UTF8'
            )
          ),
          'hex'
        ) AS digest

      FROM ${name} t

    `);

    tables.push({
      name,
      records: result.rows[0].records,
      digest: result.rows[0].digest
    });
  }

  return {
    tables,
    databaseFingerprint:
      sha256(JSON.stringify(tables))
  };
}



/* ==========================================
   SCOPED FINGERPRINT VERIFICATION

   Validate complete inventory first.
   Preserve previous manifest fingerprints.
========================================== */

async function fingerprintPrefix(
  client,
  requestedVersion
) {

  const requested =
    manifestTables(requestedVersion);

  const currentVersion =
    await selectBackupManifest(client);

  ensure(

    requestedVersion <= currentVersion,

    "FINGERPRINT_SCOPE_UNAVAILABLE"

  );


  /* Strict verification of current inventory */

  const complete = await fingerprint(

    client,

    currentVersion

  );


  const tables = complete.tables.slice(

    0,

    requested.length

  );


  ensure(

    tables.length === requested.length &&

    tables.every(

      (item, index) =>

        item.name === requested[index][0]

    ),

    "FINGERPRINT_SCOPE_MISMATCH"

  );


  pass(

    `SCOPED_FINGERPRINT_${
      requested.length
    }_TABLES`

  );


  return {

    tables,

    databaseFingerprint:

      sha256(JSON.stringify(tables)),

    requestedManifestVersion:
      requestedVersion,

    inventoryManifestVersion:
      currentVersion,

    inventoryTablesVerified:
      complete.tables.length,

    fullDatabaseFingerprint:
      complete.databaseFingerprint

  };

}

/* ==========================================
   CONSISTENT POSTGRESQL DUMP
========================================== */

async function createDump() {
  await db.healthCheck();

  const client = await db.getPool().connect();

  let active = false;
  let broken;

  try {
    await client.query(
      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"
    );

    active = true;

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL idle_in_transaction_session_timeout = '150s'"
    );

    const snapshot = await client.query(`

      SELECT
        pg_export_snapshot() AS snapshot_id,

        current_setting(
          'server_version'
        ) AS server_version,

        current_setting(
          'server_version_num'
        )::integer AS server_version_num,

        pg_database_size(
          current_database()
        )::text AS database_bytes

    `);

    const row = snapshot.rows[0];

    ensure(
      Math.floor(row.server_version_num / 10000) === 18,
      "UNEXPECTED_POSTGRESQL_VERSION"
    );

    ensure(
      BigInt(row.database_bytes) <=
        128n * 1024n * 1024n,
      "DATABASE_REQUIRES_STREAMING_BACKUP"
    );

    pass("SYNCHRONIZED_SNAPSHOT");

/* ==========================================
   AUTOMATIC BACKUP MANIFEST SELECTION
========================================== */

const manifestVersion =
  await selectBackupManifest(client);

console.log(
  "[BACKUP] SELECTED_MANIFEST",
  manifestVersion
);

const integrity = await fingerprint(

  client,

  manifestVersion

);

pass(

  `DATABASE_FINGERPRINT_${
    integrity.tables.length
  }_TABLES`

);

    let result;

    try {
      result = await execFileAsync(
        "pg_dump",
        [
          "--format=custom",
          "--no-password",
          "--lock-wait-timeout=5s",
          `--snapshot=${row.snapshot_id}`
        ],
        {
          encoding: "buffer",
          maxBuffer: MAX_DUMP_BYTES,
          timeout: 90000,
          killSignal: "SIGKILL",
          windowsHide: true,
          env: databaseEnvironment()
        }
      );
    } catch {
      throw new Error("PG_DUMP_FAILED");
    }

    const dump = result.stdout;

    ensure(
      Buffer.isBuffer(dump) &&
      dump.length > 5 &&
      dump.length <= MAX_DUMP_BYTES &&
      dump.subarray(0, 5).toString() === "PGDMP",
      "INVALID_PG_DUMP_ARCHIVE"
    );

    await client.query("COMMIT");
    active = false;

    pass("PG_DUMP_CONNECTION");
    pass("PG_DUMP_CUSTOM_ARCHIVE");

    return {
      dump,

metadata: {

version:

  manifestVersion === 1

    ? LEGACY_VERSION

    : manifestVersion === 2

      ? V2_VERSION

      : manifestVersion === 3

        ? V3_VERSION

        : manifestVersion === 4

          ? V4_VERSION

: manifestVersion === 5

  ? V5_VERSION

: manifestVersion === 6

    ? V6_VERSION

: manifestVersion === 7

  ? V7_VERSION

: manifestVersion === 8

    ? V8_VERSION

    : manifestVersion === 9

      ? V9_VERSION

      : VERSION,

  manifestVersion,

  format: "postgresql-custom",
        createdAt: new Date().toISOString(),
        postgresVersion: row.server_version,
        databaseBytes: row.database_bytes,
        dumpBytes: dump.length,
        dumpSha256: sha256(dump),
        tablesVerified: integrity.tables.length,
        tableDigests: integrity.tables,
        databaseFingerprint:
          integrity.databaseFingerprint
      }
    };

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
   AES-256-GCM ENCRYPTION

   FILE FORMAT:
   MAGIC | IV | TAG | ENCRYPTED PAYLOAD

   ENCRYPTED PAYLOAD:
   METADATA LENGTH | METADATA | PG_DUMP
========================================== */

function encryptBackup(dump, metadata, key) {
  const meta = Buffer.from(
    JSON.stringify(metadata),
    "utf8"
  );

  ensure(
    meta.length <= MAX_METADATA_BYTES,
    "METADATA_TOO_LARGE"
  );

  const length = Buffer.alloc(4);
  length.writeUInt32BE(meta.length);

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv(
    "aes-256-gcm",
    key,
    iv
  );

  cipher.setAAD(
    Buffer.concat([MAGIC, iv])
  );

  const ciphertext = Buffer.concat([
    cipher.update(length),
    cipher.update(meta),
    cipher.update(dump),
    cipher.final()
  ]);

  const tag = cipher.getAuthTag();

  return Buffer.concat([
    MAGIC,
    iv,
    tag,
    ciphertext
  ]);
}


/* ==========================================
   AUTHENTICATED DECRYPTION
========================================== */

function decryptBackup(encrypted, key) {
  ensure(
    Buffer.isBuffer(encrypted) &&
    encrypted.length <= MAX_ENCRYPTED_BYTES &&
    encrypted.length > MAGIC.length + 32 &&
    encrypted.subarray(0, MAGIC.length)
      .equals(MAGIC),
    "INVALID_BACKUP_FORMAT"
  );

  const ivOffset = MAGIC.length;
  const tagOffset = ivOffset + 12;
  const dataOffset = tagOffset + 16;

  const iv = encrypted.subarray(
    ivOffset,
    tagOffset
  );

  const tag = encrypted.subarray(
    tagOffset,
    dataOffset
  );

  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    iv
  );

  decipher.setAAD(
    Buffer.concat([MAGIC, iv])
  );

  decipher.setAuthTag(tag);

  let plain;

  try {
    plain = Buffer.concat([
      decipher.update(
        encrypted.subarray(dataOffset)
      ),
      decipher.final()
    ]);
  } catch {
    throw new Error(
      "BACKUP_AUTHENTICATION_FAILED"
    );
  }

  try {
    ensure(
      plain.length > 4,
      "INVALID_BACKUP_PAYLOAD"
    );

    const metaLength = plain.readUInt32BE(0);

    ensure(
      metaLength > 0 &&
      metaLength <= MAX_METADATA_BYTES &&
      4 + metaLength < plain.length,
      "INVALID_BACKUP_METADATA"
    );

    const metadata = JSON.parse(
      plain.subarray(
        4,
        4 + metaLength
      ).toString("utf8")
    );

    const dump = plain.subarray(
      4 + metaLength
    );

   const manifestVersion =
  readManifestVersion(metadata);

const required =
  manifestTables(manifestVersion);

ensure(
  metadata.format === "postgresql-custom" &&

      dump.length <= MAX_DUMP_BYTES &&
      metadata.dumpBytes === dump.length &&
      metadata.dumpSha256 === sha256(dump) &&
      dump.subarray(0, 5).toString() === "PGDMP",
      "BACKUP_PAYLOAD_MISMATCH"
    );

/* ==========================================
   VERSION-AWARE METADATA VALIDATION
========================================== */

ensure(

  Array.isArray(metadata.tableDigests) &&

  metadata.tablesVerified ===
    required.length &&

  metadata.tableDigests.length ===
    required.length,

  "BACKUP_TABLE_MANIFEST_INVALID"

);


for (let i = 0; i < required.length; i++) {

  const item = metadata.tableDigests[i];

  ensure(

    item &&

    item.name === required[i][0] &&

    Number.isSafeInteger(item.records) &&

    item.records >= 0 &&

    /^[a-f0-9]{64}$/.test(item.digest),

    "BACKUP_TABLE_DIGEST_INVALID"

  );

}

    ensure(
      sha256(
        JSON.stringify(metadata.tableDigests)
      ) === metadata.databaseFingerprint,
      "BACKUP_FINGERPRINT_MISMATCH"
    );

    return {
      metadata,
      dump,
      plain
    };

  } catch (error) {
    plain.fill(0);
    throw error;
  }
}


/* ==========================================
   PG_RESTORE ARCHIVE VALIDATION

   No database connection.
   Generated SQL is discarded.
========================================== */


/* ==========================================
   VERSIONED ARCHIVE TOC VALIDATION
========================================== */

function verifyToc(toc, manifestVersion) {

  const expected = manifestTables(
    manifestVersion
  )

    .map(([name]) => name)

    .sort();


  const definitions = [];

  const data = [];


  for (const line of toc.split(/\r?\n/)) {

    const match = line.match(

      /^\s*\d+;\s+\d+\s+\d+\s+TABLE( DATA)?\s+(\S+)\s+(\S+)(?:\s|$)/

    );


if (

  !match ||

  (

    manifestVersion < 6 &&

    !match[2].startsWith("lsp_")

  )

) {

  continue;

}


    const name =
      `${match[2]}.${match[3]}`;


    if (match[1]) {

      data.push(name);

    } else {

      definitions.push(name);

    }

  }


  ensure(

    expected.every(name =>

      definitions.includes(name) &&

      data.includes(name)

    ),

    "REQUIRED_TABLE_DATA_MISSING"

  );


  /*
     Manifest V1:
     Older archives may contain additional
     tables outside their fingerprint scope.

     Manifest V2:
     Exact project table inventory required.
  */

if (manifestVersion >= 2) {

    ensure(

      JSON.stringify(definitions.sort()) ===
        JSON.stringify(expected) &&

      JSON.stringify(data.sort()) ===
        JSON.stringify(expected),

      "ARCHIVE_PROJECT_MANIFEST_MISMATCH"

    );

  }

}



function verifyArchive(
  dump,
  manifestVersion
) {
  const options = {
    input: dump,
    encoding: "utf8",
    timeout: 30000,
    killSignal: "SIGKILL",
    maxBuffer: 4 * 1024 * 1024,
    env: toolEnvironment(),
    windowsHide: true
  };

  const full = spawnSync(
    "pg_restore",
    [
      "--exit-on-error",
      "--file=/dev/null"
    ],
    options
  );

  ensure(
    !full.error &&
    full.status === 0,
    "PG_RESTORE_ARCHIVE_READ_FAILED"
  );

  pass("PG_RESTORE_FULL_ARCHIVE_READ");

  const list = spawnSync(
    "pg_restore",
    ["--list"],
    options
  );

  /*
     pg_restore --list may finish before
     reading all input bytes.
  */

  ensure(
    list.status === 0 &&
    (
      !list.error ||
      list.error.code === "EPIPE"
    ),
    "PG_RESTORE_TOC_FAILED"
  );

  const toc = String(list.stdout || "");

verifyToc(
  toc,
  manifestVersion
);


/* ==========================================
   ACCOUNT RECOVERY ARCHIVE COVERAGE
========================================== */

if (manifestVersion >= 7) {

  manifestV7.verifyRecoveryToc(toc);

  pass("ACCOUNT_FUNCTION_ARCHIVE_COVERAGE");

  pass("CLOSURE_TRIGGER_ARCHIVE_COVERAGE");

}


/* ==========================================
   SOCIAL RUNTIME ARCHIVE COVERAGE
========================================== */

if (manifestVersion >= 8) {

  manifestV8.verifySocialToc(toc);

  pass("SOCIAL_RUNTIME_ARCHIVE_COVERAGE");

}



if (manifestVersion >= 9) {

  manifestV9.verifyContentToc(toc);

  pass("CONTENT_RUNTIME_ARCHIVE_COVERAGE");

}


if (manifestVersion >= 10) {

  manifestV10.verifyBankToc(toc);

  pass("PRIVATE_BANK_ARCHIVE_COVERAGE");

}



pass(

  `PG_RESTORE_TOC_${
    manifestTables(manifestVersion).length
  }_TABLES`

);


}


/* ==========================================
   SAFE FILE READER
========================================== */

function readEncryptedFile(filename) {
  const fd = fs.openSync(
    filename,
    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)
  );

  try {
    const before = fs.fstatSync(fd);

    ensure(
      before.isFile() &&
      before.size <= MAX_ENCRYPTED_BYTES &&
      (before.mode & 0o077) === 0,
      "INVALID_ENCRYPTED_BACKUP_FILE"
    );

    const raw = fs.readFileSync(fd);
    const after = fs.fstatSync(fd);

    ensure(
      before.size === after.size &&
      before.mtimeMs === after.mtimeMs &&
      before.ctimeMs === after.ctimeMs &&
      raw.length === before.size,
      "BACKUP_FILE_CHANGED"
    );

    return raw;

  } finally {
    fs.closeSync(fd);
  }
}


/* ==========================================
   COMPLETE BACKUP VERIFICATION
========================================== */

function verifyEncrypted(encrypted, key) {
  const restored = decryptBackup(
    encrypted,
    key
  );

  try {
    pass("AES_256_GCM_AUTHENTICATION");
    pass("DUMP_SHA256");
    pass("BACKUP_METADATA_FINGERPRINT");

    verifyArchive(

  restored.dump,

  readManifestVersion(
    restored.metadata
  )

);

    return restored.metadata;

  } finally {
    restored.plain.fill(0);
  }
}


/* ==========================================
   TAMPER PROTECTION TEST
========================================== */

function testTamperProtection(encrypted, key) {
  const tampered = Buffer.from(encrypted);

  tampered[tampered.length - 1] ^= 1;

  let rejected = false;

  try {
    const value = decryptBackup(tampered, key);
    value.plain.fill(0);
  } catch (error) {
    rejected =
      error.message ===
      "BACKUP_AUTHENTICATION_FAILED";
  }

  ensure(
    rejected,
    "TAMPER_PROTECTION_FAILED"
  );

  pass("ENCRYPTED_BACKUP_TAMPER_REJECTION");
}


/* ==========================================
   DURABLE BACKUP SAVE

   Never overwrite an existing backup.
========================================== */

function saveBackup(encrypted, key) {
  prepareDirectory(true);

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-");

  const filename =
    "lsp-pg-" +
    timestamp +
    "-" +
    crypto.randomBytes(16).toString("hex") +
    ".lspenc";

  ensure(
    BACKUP_PATTERN.test(filename),
    "INVALID_GENERATED_BACKUP_NAME"
  );

  const target = path.join(
    BACKUP_DIR,
    filename
  );

  const temp = target + ".tmp";

  let fd;
  let createdTemp = false;

  try {
    fd = fs.openSync(temp, "wx", 0o600);
    createdTemp = true;

    fs.writeFileSync(fd, encrypted);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;

    /* Verify bytes actually written to disk */

    const saved = readEncryptedFile(temp);

    ensure(
      sha256(saved) === sha256(encrypted),
      "PERSISTENT_BACKUP_HASH_MISMATCH"
    );

    const metadata = verifyEncrypted(
      saved,
      key
    );

    pass("PERSISTENT_BACKUP_READBACK");

    /* Hard link fails if target already exists */

    fs.linkSync(temp, target);

    fs.unlinkSync(temp);
    createdTemp = false;

    syncDirectory(BACKUP_DIR);

    pass("DURABLE_BACKUP_COMMIT");

    return {
      filename,
      metadata,
      encryptedBytes: saved.length,
      encryptedSha256: sha256(saved)
    };

  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
    }

    if (createdTemp) {
      try {
        fs.unlinkSync(temp);
      } catch (error) {
        if (error.code !== "ENOENT") {
          throw error;
        }
      }
    }
  }
}


/* ==========================================
   CREATE BACKUP
========================================== */

async function createBackup(key) {
  const result = await createDump();

  let encrypted;

  try {
    encrypted = encryptBackup(
      result.dump,
      result.metadata,
      key
    );
  } finally {
    result.dump.fill(0);
  }

  pass("AES_256_GCM_ENCRYPTION");

  testTamperProtection(
    encrypted,
    key
  );

  return saveBackup(
    encrypted,
    key
  );
}


/* ==========================================
   VERIFY EXISTING BACKUP
========================================== */

function verifyBackup(filename, key) {
  ensure(
    typeof filename === "string" &&
    BACKUP_PATTERN.test(filename),
    "INVALID_BACKUP_FILENAME"
  );

  prepareDirectory(false);

  const encrypted = readEncryptedFile(
    path.join(BACKUP_DIR, filename)
  );

  const metadata = verifyEncrypted(
    encrypted,
    key
  );

  return {
    filename,
    metadata,
    encryptedBytes: encrypted.length,
    encryptedSha256: sha256(encrypted)
  };
}


/* ==========================================
   MAIN
========================================== */

async function main() {
  const mode = process.argv[2];

  console.log(
    "\n[LSP DATABASE V3.0H.6B] START"
  );

  console.log("[MODE]", mode);

  let key;

  try {
    ensure(
      ["--create", "--verify"].includes(mode),
      "INVALID_COMMAND"
    );

    key = getKey();

    pass("BACKUP_KEY_VALIDATION");

    const result =
      mode === "--create"
        ? await createBackup(key)
        : verifyBackup(
            process.argv[3],
            key
          );

    console.log(
      "\n[POSTGRESQL BACKUP REPORT]"
    );

    console.log(
      JSON.stringify({
        version: VERSION,
        mode,
        filename: result.filename,

        postgresVersion:
          result.metadata.postgresVersion,

        databaseBytes:
          result.metadata.databaseBytes,

        dumpBytes:
          result.metadata.dumpBytes,

        encryptedBytes:
          result.encryptedBytes,

        encryptedSha256:
          result.encryptedSha256,

        dumpSha256:
          result.metadata.dumpSha256,

        manifestVersion:
  readManifestVersion(result.metadata),

tablesVerified:
  result.metadata.tablesVerified,

        tableDigests:
          result.metadata.tableDigests,

        databaseFingerprint:
          result.metadata.databaseFingerprint,

        backupCreated:
          mode === "--create",

        archiveVerified: true,
        encryptionVerified: true,

        plaintextBackupOnDisk: false,
        r2UploadVerified: false,
        restoreVerified: false,

        productionCutover: false,

        status: "PASS_LOCAL_BACKUP"

      }, null, 2)
    );

    console.log(
      "[LSP DATABASE V3.0H.6B] ALL CHECKS PASS"
    );

    console.log(
      "[LSP DATABASE V3.0H.6B] PRODUCTION DATA NOT MODIFIED"
    );

  } catch (error) {
    process.exitCode = 1;

    const code = String(
      error.code ||
      error.message ||
      "BACKUP_ERROR"
    );

    console.error(
      "[LSP DATABASE V3.0H.6B] FAILED",

      /^[A-Z0-9_]{1,64}$/.test(code)
        ? code
        : "BACKUP_FAILED"
    );

  } finally {
    key?.fill(0);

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

/* ==========================================
   BACKUP ENGINE - SHARED MODULE API
========================================== */

module.exports = {

  VERSION,

  createDump,

  encryptBackup,

  BACKUP_DIR,

  BACKUP_PATTERN,

  MAX_ENCRYPTED_BYTES,

  getKey,

  sha256,

  prepareDirectory,

  readEncryptedFile,

  verifyEncrypted,

  decryptBackup,

fingerprint,

CURRENT_MANIFEST,

manifestTables,

readManifestVersion,

validManifestPair,

minimumManifest,

selectBackupManifest,

fingerprintPrefix

};


/* ==========================================
   CLI ENTRY POINT
========================================== */

if (require.main === module) {

  main();

}