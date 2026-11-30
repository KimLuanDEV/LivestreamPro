"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.3D

   MANIFEST V5 ISOLATED RESTORE

   DIRECT R2 RECOVERY
   18 TABLE INTEGRITY
   NEVER RESTORE INTO PRODUCTION
========================================== */

const { Client } = require("pg");
const { spawnSync } = require("node:child_process");

const {
  isDeepStrictEqual: equal
} = require("node:util");

const {
  S3Client,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const backup = require("./lsp-pg-backup");

const {
  verifySchema
} = require("./lsp-wallet-counter-repository");


const VERSION = "V3.0I.4C.3G.4D.9F";

const TARGET_DATABASE = "lsp_restore_game_v18";

const registry = require("./lsp-migration-baseline");

const APPROVAL = registry.WALLET_APPROVAL;

const SOCIAL_APPROVAL = registry.SOCIAL_APPROVAL;

const GAME_APPROVAL = registry.GAME_APPROVAL;

const TARGET_USER = "lsp_restore_user";

const R2_PREFIX = "livestreampro/postgresql/";


/* ==========================================
   PINNED VERIFIED BACKUP
========================================== */

const BASELINE = Object.freeze({

  filename:
    "lsp-pg-2026-11-30T16-18-28-208Z-6d850aba706fb086a12b19e501955b55.lspenc",

  encryptedBytes: 5089797,

  encryptedSha256:
    "372f99a76b9ffab91851211b0c8b5192147c27b45f88c589f4b3de9c835ee020",

  dumpSha256:
    "d1459f9bb28cf96fc46eb11221b1dfe6951dd5e7b2b27df754fbf4ab35b931c0",

  databaseFingerprint:
    registry.getBaseline(
      18,
      "GAME_RECONCILIATION"
    ),

  legacy17Fingerprint:
    registry.getBaseline(
      17,
      "GAME_RECONCILIATION"
    ),

  counterFingerprint:
    "e9e29f515b6bb4d5b31d765a0ae59357a3c81a081141e97e14d4b9616eeef0b0",

  schemaFingerprint:
    "e2ca15f7bd2e3ab30a35529f230941563c25dca77fc9d7e42de900afea1e140d",

  socialManifest:
    SOCIAL_APPROVAL.afterSocialManifest,

  manifestVersion: 5,

  tablesVerified: 18

});
/* ==========================================
   HELPERS
========================================== */

function ensure(condition, code) {

  if (!condition) {
    throw new Error(code);
  }

}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   ISOLATED TARGET CONFIGURATION
========================================== */

function getTargetConfig() {

  ensure(
    process.env.LSP_DATABASE_URL &&
    process.env.LSP_PG_RESTORE_GAME_V18_URL,

    "RESTORE_CONFIGURATION_MISSING"
  );

  const source = new URL(
    process.env.LSP_DATABASE_URL
  );

  const target = new URL(
    process.env.LSP_PG_RESTORE_GAME_V18_URL
  );

  const host = target.hostname.toLowerCase();


  ensure(

  host === "dpg-dc654a0u01pc73b8oirg-a",

  "UNAPPROVED_GAME_RESTORE_HOST"

);


  const sourceHost =
    source.hostname.toLowerCase();

  const database =
    decodeURIComponent(target.pathname.slice(1));

  const sourceDatabase =
    decodeURIComponent(source.pathname.slice(1));

  const user =
    decodeURIComponent(target.username);

  const password =
    decodeURIComponent(target.password);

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

  ensure(
    !target.hash &&
    Number(target.port || 5432) === 5432,

    "INVALID_RESTORE_ENDPOINT"
  );

  for (const [name, value]
    of target.searchParams) {

    ensure(
      name === "sslmode" &&
      value === "require",

      "UNSUPPORTED_RESTORE_URL_OPTION"
    );

  }

  pass("ISOLATED_TARGET_CONFIGURATION");

  return {

    host,

    port: 5432,

    database,

    user,

    password,

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 30000,

    application_name:
      "LSP-GameRestore-V18"

  };

}


/* ==========================================
   TARGET CONNECTION
========================================== */

async function withTarget(config, handler) {

  const client = new Client(config);

  try {

    await client.connect();

    return await handler(client);

  } finally {

    await client.end();

  }

}


/* ==========================================
   VERIFY TARGET IDENTITY AND EMPTY DATABASE
========================================== */

async function verifyTarget(client, empty) {

  const result = await client.query(`

    SELECT

      current_database() AS database,

      current_user AS username,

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
    row.database === TARGET_DATABASE &&
    row.username === TARGET_USER,

    "UNEXPECTED_RESTORE_DATABASE"
  );

  ensure(
    Math.floor(row.version / 10000) === 18,

    "POSTGRESQL_VERSION_MISMATCH"
  );

  ensure(
    row.tls === true,

    "RESTORE_TLS_REQUIRED"
  );

  pass("TARGET_DATABASE_IDENTITY");
  pass("TARGET_POSTGRESQL_18");
  pass("TARGET_TLS");

  if (!empty) return;

  const inventory = await client.query(`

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
      ) AS extra_extensions,

      (
        SELECT COUNT(*)::integer
        FROM pg_stat_activity
        WHERE datname = current_database()
          AND pid <> pg_backend_pid()
          AND backend_type = 'client backend'
      ) AS other_connections

  `);

  ensure(

    Object.values(inventory.rows[0])
      .every(value => value === 0),

    "RESTORE_TARGET_NOT_EMPTY_OR_IN_USE"

  );

  pass("EMPTY_ISOLATED_TARGET");

}


/* ==========================================
   DIRECT CLOUDFLARE R2 DOWNLOAD
========================================== */

async function downloadRemoteBackup() {

  const env = process.env;

  ensure(

    env.LSP_R2_BACKUP_ENABLED === "true" &&

    /^[a-f0-9]{32}$/i.test(
      env.LSP_R2_BACKUP_ACCOUNT_ID || ""
    ) &&

    env.LSP_R2_BACKUP_BUCKET &&
    env.LSP_R2_BACKUP_ACCESS_KEY_ID &&
    env.LSP_R2_BACKUP_SECRET_ACCESS_KEY,

    "R2_CONFIGURATION_INVALID"

  );

  const client = new S3Client({

    region: "auto",

    endpoint:

      "https://" +
      env.LSP_R2_BACKUP_ACCOUNT_ID +
      ".r2.cloudflarestorage.com",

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

  const signal = AbortSignal.timeout(60000);

  let body;
  let abortBody;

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
      typeof body[Symbol.asyncIterator] ===
        "function",

      "INVALID_R2_RESPONSE"

    );

    abortBody = () => {

      body.destroy?.(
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

      "REMOTE_BACKUP_SIZE_MISMATCH"

    );

    const chunks = [];

    let total = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

      const data = Buffer.from(chunk);

      total += data.length;

      ensure(

        total <= BASELINE.encryptedBytes,

        "REMOTE_BACKUP_DOWNLOAD_LIMIT"

      );

      chunks.push(data);

    }

    ensure(
      total === BASELINE.encryptedBytes,

      "REMOTE_BACKUP_INCOMPLETE"
    );

    const encrypted =
      Buffer.concat(chunks, total);

    ensure(

      backup.sha256(encrypted) ===
        BASELINE.encryptedSha256 &&

      result.Metadata?.sha256 ===
        BASELINE.encryptedSha256,

      "REMOTE_BACKUP_SHA256_MISMATCH"

    );

    pass("R2_DIRECT_DOWNLOAD");

    pass("PINNED_ENCRYPTED_BACKUP_SHA256");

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
   AUTHENTICATE MANIFEST V5 BACKUP
========================================== */

function verifyArchive(encrypted, key) {

  const metadata =
    backup.verifyEncrypted(encrypted, key);

  ensure(

    backup.readManifestVersion(metadata) === 5 &&

    metadata.tablesVerified === 18 &&

    metadata.databaseFingerprint ===
      BASELINE.databaseFingerprint,

    "RESTORE_ARCHIVE_BASELINE_MISMATCH"

  );

  ensure(

    Array.isArray(metadata.tableDigests) &&

    metadata.tableDigests.length === 18,

    "RESTORE_TABLE_DIGEST_INVENTORY"

  );

  ensure(

    backup.sha256(

      JSON.stringify(
        metadata.tableDigests.slice(0, 17)
      )

    ) === BASELINE.legacy17Fingerprint,

    "RESTORE_LEGACY_PREFIX_MISMATCH"

  );

  const counter = metadata.tableDigests[17];

  ensure(

    counter.name ===
      "lsp_wallet_stage.counter_audit" &&

    counter.records === 4 &&

    counter.digest ===
      BASELINE.counterFingerprint,

    "RESTORE_COUNTER_BASELINE_MISMATCH"

  );


pass("MANIFEST_V5_ARCHIVE_AUTHENTICATED");

pass("ARCHIVED_18_TABLE_FINGERPRINT");

verifySocialTableDigests(
  metadata.tableDigests
);

pass("ARCHIVED_SOCIAL_MANIFEST");

ensure(

  metadata.dumpSha256 ===
    BASELINE.dumpSha256,

  "PINNED_GAME_DUMP_SHA256_MISMATCH"

);

verifyGameTableDigests(
  metadata.tableDigests
);

pass("ARCHIVED_GAME_BASELINE");

pass("ARCHIVED_GAME_TABLE_DIGESTS");

return metadata;
}


/* ==========================================
   RESTORE AUTHENTICATED ARCHIVE

   No --clean.
   No --create.
   No plaintext dump file.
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

        PGAPPNAME: "LSP-GameRestore-V18"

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
   VERIFY RESTORED DATA
========================================== */


/* ==========================================
   POST-SOCIAL RESTORE VERIFICATION
========================================== */

function verifySocialTableDigests(tables) {

  const names = [

    "relationships",

    "edges",

    "posts",

    "inbox_owners",

    "inbox_items"

  ];

  const socialTables = names.map(name => {

    const table = tables.find(

      row => row.name ===
        "lsp_social_stage." + name

    );

    ensure(

      !!table &&

      table.records ===
        SOCIAL_APPROVAL.records[name] &&

      /^[a-f0-9]{64}$/.test(table.digest),

      "SOCIAL_TABLE_DIGEST_MISMATCH"

    );

    return {

      name,

      records: table.records,

      digest: table.digest

    };

  });

  const manifestHash = backup.sha256(

    JSON.stringify(socialTables)

  );

  ensure(

    manifestHash === BASELINE.socialManifest,

    "RESTORED_SOCIAL_MANIFEST_MISMATCH"

  );

  return {

    manifestHash,

    records: Object.fromEntries(

      socialTables.map(table => [

        table.name,

        table.records

      ])

    )

  };

}


/* ==========================================
   VERIFY RESTORED SOCIAL DATA
========================================== */

async function verifyRestoredSocial(

  client,

  integrity

) {

  const social = verifySocialTableDigests(

    integrity.tables

  );

  pass("RESTORED_SOCIAL_TABLE_INVENTORY");

  pass("RESTORED_SOCIAL_TABLE_DIGESTS");


  /* Verify stored social manifest */

  const snapshot = await client.query(`

    SELECT manifest_hash

    FROM lsp_social_stage.snapshot

    WHERE singleton = TRUE

  `);

  ensure(

    snapshot.rowCount === 1 &&

    snapshot.rows[0].manifest_hash ===
      social.manifestHash,

    "RESTORED_SOCIAL_SNAPSHOT_MISMATCH"

  );

  pass("RESTORED_SOCIAL_MANIFEST");


  /* Verify protected account data */

  const accounts = await client.query(`

    SELECT

      COUNT(*)::integer AS records,

      encode(

        pg_catalog.sha256(

          convert_to(

            COALESCE(

              jsonb_agg(

                to_jsonb(a) ||

                jsonb_build_object(

                  'profile_data',

                  a.profile_data - 'friends'

                )

                ORDER BY a.uid COLLATE "C"

              ),

              '[]'::jsonb

            )::text,

            'UTF8'

          )

        ),

        'hex'

      ) AS digest

    FROM lsp_migration.accounts a

  `);

  ensure(

    accounts.rows[0].records === 47 &&

    accounts.rows[0].digest ===

      SOCIAL_APPROVAL.protectedAccountFingerprint,

    "RESTORED_PROTECTED_ACCOUNT_MISMATCH"

  );

  pass("RESTORED_PROTECTED_ACCOUNT_DATA");


  /* Verify account relationship coverage */

  const relationships = await client.query(`

    WITH expected AS (

      SELECT

        a.uid,

        COALESCE(

          (

            SELECT jsonb_object_agg(

              j.key,

              j.value

            )

            FROM jsonb_each(a.profile_data) j

            WHERE j.key IN (

              'friends',

              'friendRequests',

              'blockedUsers'

            )

          ),

          '{}'::jsonb

        ) AS fields

      FROM lsp_migration.accounts a

    )

    SELECT COUNT(*)::integer AS errors

    FROM expected e

    FULL JOIN lsp_social_stage.relationships r

      ON r.uid = e.uid

    WHERE

      e.uid IS NULL

      OR r.uid IS NULL

      OR e.fields IS DISTINCT FROM r.fields

  `);

  ensure(

    relationships.rows[0].errors === 0,

    "RESTORED_SOCIAL_RELATIONSHIP_MISMATCH"

  );

  pass("RESTORED_ACCOUNT_RELATIONSHIP_CONSISTENCY");


  /* Verify exact relationship edges */

  const edges = await client.query(`

    WITH expected AS (

      SELECT

        r.uid AS owner_uid,

        j.key AS kind,

        (x.ordinality - 1)::integer AS position,

        x.target_uid

      FROM lsp_social_stage.relationships r

      CROSS JOIN LATERAL

        jsonb_each(r.fields) j

      CROSS JOIN LATERAL

        jsonb_array_elements_text(j.value)

        WITH ORDINALITY

        AS x(target_uid, ordinality)

    ),

    actual AS (

      SELECT

        owner_uid,

        kind,

        position,

        target_uid

      FROM lsp_social_stage.edges

    ),

    missing AS (

      SELECT * FROM expected

      EXCEPT ALL

      SELECT * FROM actual

    ),

    unexpected AS (

      SELECT * FROM actual

      EXCEPT ALL

      SELECT * FROM expected

    )

    SELECT

      (

        (SELECT COUNT(*) FROM missing)

        +

        (SELECT COUNT(*) FROM unexpected)

      )::integer AS errors

  `);

  ensure(

    edges.rows[0].errors === 0,

    "RESTORED_SOCIAL_EDGE_MISMATCH"

  );

  pass("RESTORED_EXACT_SOCIAL_EDGES");


  /* Verify relationship and inbox references */

  const references = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::integer

        FROM lsp_social_stage.edges e

        LEFT JOIN lsp_migration.accounts a

          ON a.uid = e.target_uid

        WHERE a.uid IS NULL

      ) AS missing_targets,

      (

        SELECT COUNT(*)::integer

        FROM lsp_social_stage.edges

        WHERE owner_uid = target_uid

      ) AS self_links,

      (

        SELECT COUNT(*)::integer

        FROM lsp_social_stage.edges e

        WHERE e.kind = 'friends'

          AND NOT EXISTS (

            SELECT 1

            FROM lsp_social_stage.edges r

            WHERE

              r.kind = 'friends'

              AND r.owner_uid = e.target_uid

              AND r.target_uid = e.owner_uid

          )

      ) AS asymmetric_friends,

      (

        SELECT COUNT(*)::integer

        FROM (

          SELECT owner_uid, kind, target_uid

          FROM lsp_social_stage.edges

          GROUP BY owner_uid, kind, target_uid

          HAVING COUNT(*) > 1

        ) duplicates

      ) AS duplicate_links,

      (

        SELECT COUNT(*)::integer

        FROM lsp_social_stage.inbox_owners o

        LEFT JOIN lsp_migration.accounts a

          ON a.uid = o.uid

        WHERE a.uid IS NULL

      ) AS missing_inbox_owners,

      (

        SELECT COUNT(*)::integer

        FROM lsp_social_stage.inbox_items i

        LEFT JOIN lsp_social_stage.inbox_owners o

          ON o.uid = i.uid

        WHERE o.uid IS NULL

      ) AS orphan_inbox_items

  `);

  ensure(

    Object.values(references.rows[0])

      .every(value => value === 0),

    "RESTORED_SOCIAL_REFERENCE_MISMATCH"

  );

  pass("RESTORED_SOCIAL_REFERENCES");


  /* Verify friendship inventory */

  const counts = await client.query(`

    SELECT

      COUNT(*) FILTER (

        WHERE kind = 'friends'

      )::integer AS friends,

      COUNT(*) FILTER (

        WHERE kind = 'friendRequests'

      )::integer AS requests,

      COUNT(*) FILTER (

        WHERE kind = 'blockedUsers'

      )::integer AS blocked

    FROM lsp_social_stage.edges

  `);

  ensure(

    equal(counts.rows[0], {

      friends: 44,

      requests: 1,

      blocked: 0

    }),

    "RESTORED_SOCIAL_EDGE_INVENTORY_MISMATCH"

  );

  pass("RESTORED_MUTUAL_FRIENDSHIPS");

  return {

    ...social,

    friendLinks: 44,

    mutualFriendPairs: 22,

    incomingRequests: 1,

    blockedLinks: 0,

    relationshipMismatches: 0,

    edgeMismatches: 0,

    referenceErrors: 0,

    protectedAccountDataVerified: true,

    inboxStableIdentityVerified: false

  };

}



/* ==========================================
   GAME BASELINE & ARCHIVE VERIFICATION

   V3.0I.4C.3G.4D.9F
========================================== */

function verifyGameTableDigests(tables) {

  ensure(

    GAME_APPROVAL &&

    GAME_APPROVAL.synchronizationCommitted === true &&

    GAME_APPROVAL.before ===
      registry.getBaseline(
        18,
        "SOCIAL_RECONCILIATION"
      ) &&

    GAME_APPROVAL.after ===
      BASELINE.databaseFingerprint &&

    BASELINE.databaseFingerprint ===
      "36e9c50889fea718ae9934d4751696c4ac137037e4fd8cafcb12541dada23f24",

    "GAME_APPROVAL_REGISTRY_MISMATCH"

  );

  ensure(

    Array.isArray(tables) &&
    tables.length === 18,

    "GAME_RESTORE_TABLE_INVENTORY_MISMATCH"

  );


  /* Verify all five scoped baselines */

  for (const count of [14, 15, 16, 17, 18]) {

    const digest = backup.sha256(

      JSON.stringify(
        tables.slice(0, count)
      )

    );

    ensure(

      digest === registry.getBaseline(

        count,

        "GAME_RECONCILIATION"

      ),

      "GAME_SCOPED_BASELINE_MISMATCH"

    );

  }

  pass("ALL_5_GAME_BASELINES");


  /* Reconstruct previous Social baseline */

  let snapshotsVerified = false;

  let filesVerified = false;

  const reconstructed = tables.map(table => {

    if (
      table.name === "lsp_game_stage.snapshots"
    ) {

      ensure(

        table.records === 2 &&

        table.digest ===
          GAME_APPROVAL.committedSnapshotTableDigest,

        "GAME_SNAPSHOT_TABLE_DIGEST_MISMATCH"

      );

      snapshotsVerified = true;

      return {

        name: table.name,

        records: 1,

        digest:
          GAME_APPROVAL.originalSnapshotTableDigest

      };

    }

    if (
      table.name === "lsp_game_stage.files"
    ) {

      ensure(

        table.records === 34 &&

        table.digest ===
          GAME_APPROVAL.committedFileTableDigest,

        "GAME_FILE_TABLE_DIGEST_MISMATCH"

      );

      filesVerified = true;

      return {

        name: table.name,

        records: 17,

        digest:
          GAME_APPROVAL.originalFileTableDigest

      };

    }

    return table;

  });

  ensure(

    snapshotsVerified &&
    filesVerified,

    "GAME_ARCHIVE_TABLES_MISSING"

  );

  ensure(

    backup.sha256(

      JSON.stringify(reconstructed)

    ) === GAME_APPROVAL.before,

    "GAME_PROTECTED_TABLES_MISMATCH"

  );

  pass("EXACT_GAME_TABLE_DIGESTS");

  pass("OTHER_16_TABLES_PRESERVED");

}


/* ==========================================
   VERIFY BOTH RESTORED GAME SNAPSHOTS
========================================== */

async function verifyRestoredGames(
  client,
  integrity
) {

  verifyGameTableDigests(
    integrity.tables
  );

  const approved = [

    GAME_APPROVAL.originalSnapshot,

    GAME_APPROVAL.appendedSnapshot

  ];

  const snapshots = await client.query(`

    SELECT

      snapshot_id,

      manifest,

      file_count,

      total_bytes::text

    FROM lsp_game_stage.snapshots

    ORDER BY snapshot_id COLLATE "C"

  `);

  ensure(

    snapshots.rowCount === 2,

    "RESTORED_GAME_SNAPSHOT_COUNT_MISMATCH"

  );

  const inventory = [];

  const manifests = new Map();

  for (const expected of approved) {

    const item = snapshots.rows.find(

      row =>
        row.snapshot_id === expected.snapshotId

    );

    ensure(

      !!item &&

      item.file_count === expected.files &&

      item.total_bytes === expected.totalBytes &&

      Array.isArray(item.manifest) &&

      backup.sha256(

        JSON.stringify(item.manifest)

      ) === expected.snapshotId,

      "RESTORED_GAME_MANIFEST_MISMATCH"

    );


    /* Verify each archived payload directly */

    const files = await client.query(`

      SELECT

        filename,

        sha256,

        byte_count,

        json_kind,

        octet_length(payload) =
          byte_count AS length_valid,

        encode(

          pg_catalog.sha256(payload),

          'hex'

        ) = sha256 AS hash_valid

      FROM lsp_game_stage.files

      WHERE snapshot_id = $1

      ORDER BY filename COLLATE "C"

    `, [expected.snapshotId]);

    ensure(

      files.rowCount === expected.files,

      "RESTORED_GAME_FILE_COUNT_MISMATCH"

    );

    ensure(

      files.rows.every(file =>

        file.length_valid === true &&

        file.hash_valid === true

      ),

      "RESTORED_GAME_PAYLOAD_INTEGRITY_FAILED"

    );

    const manifest = files.rows.map(file => [

      file.filename,

      file.sha256,

      file.byte_count,

      file.json_kind

    ]);

    ensure(

      equal(
        manifest,
        item.manifest
      ),

      "RESTORED_GAME_FILE_MANIFEST_MISMATCH"

    );

    const bytes = manifest.reduce(

      (sum, file) =>

        sum + BigInt(file[2]),

      0n

    );

    ensure(

      bytes.toString() === expected.totalBytes,

      "RESTORED_GAME_TOTAL_BYTES_MISMATCH"

    );

    manifests.set(
      expected.snapshotId,
      manifest
    );

    inventory.push({

      snapshotId: expected.snapshotId,

      files: files.rowCount,

      totalBytes: bytes.toString(),

      mismatches: 0

    });

    pass(
      "RESTORED_GAME_SNAPSHOT_" +
      expected.snapshotId.slice(0, 12)
    );

  }


  /* Verify original snapshot metadata */

  const originalMetadata = await client.query(`

    SELECT encode(

      pg_catalog.sha256(

        convert_to(

          COALESCE(

            jsonb_agg(

              to_jsonb(t)

              ORDER BY t.snapshot_id COLLATE "C"

            ),

            '[]'::jsonb

          )::text,

          'UTF8'

        )

      ),

      'hex'

    ) AS digest

    FROM lsp_game_stage.snapshots t

    WHERE snapshot_id = $1

  `, [

    GAME_APPROVAL.originalSnapshot.snapshotId

  ]);

  ensure(

    originalMetadata.rows[0].digest ===

      GAME_APPROVAL.originalSnapshotTableDigest,

    "RESTORED_ORIGINAL_SNAPSHOT_CHANGED"

  );

  pass("RESTORED_ORIGINAL_SNAPSHOT_PRESERVED");


  /* Verify exactly seven changed files */

  const oldManifest = manifests.get(

    GAME_APPROVAL.originalSnapshot.snapshotId

  );

  const newManifest = manifests.get(

    GAME_APPROVAL.appendedSnapshot.snapshotId

  );

  const oldFiles = new Map(

    oldManifest.map(file => [

      file[0],

      file

    ])

  );

  const newFiles = new Map(

    newManifest.map(file => [

      file[0],

      file

    ])

  );

  ensure(

    equal(

      [...oldFiles.keys()].sort(),

      [...newFiles.keys()].sort()

    ),

    "RESTORED_GAME_FILENAME_SCOPE_MISMATCH"

  );

  const changedFiles = [...newFiles.keys()]

    .filter(filename =>

      !equal(

        oldFiles.get(filename),

        newFiles.get(filename)

      )

    )

    .sort();

  ensure(

    equal(

      changedFiles,

      [...GAME_APPROVAL.changedFiles].sort()

    ),

    "RESTORED_GAME_DELTA_SCOPE_MISMATCH"

  );

  pass("RESTORED_EXACT_7_FILE_DELTA");


  /* Verify complete combined inventory */

  const totals = {

    snapshots: inventory.length,

    files: inventory.reduce(

      (sum, item) => sum + item.files,

      0

    ),

    bytes: inventory.reduce(

      (sum, item) =>
        sum + BigInt(item.totalBytes),

      0n

    ).toString()

  };

  ensure(

    equal(

      totals,

      GAME_APPROVAL.combinedInventory

    ),

    "RESTORED_GAME_COMBINED_INVENTORY_MISMATCH"

  );

  pass("RESTORED_2_GAME_SNAPSHOTS");

  pass("RESTORED_34_GAME_PAYLOADS");

  pass("RESTORED_GAME_MANIFEST_INTEGRITY");

  return {

    ...totals,

    inventory,

    changedFiles,

    changedFileCount:
      changedFiles.length,

    unchangedFileCount:
      17 - changedFiles.length,

    protectedTables: 16,

    payloadMismatches: 0,

    originalSnapshotPreserved: true,

    financialDataPreserved: true,

    activeRoundStateVerified: false,

    settlementIntegrityVerified: false,

    settlementReplayed: false

  };

}


async function verifyRestored(config, metadata) {

  return withTarget(config, async client => {

    await verifyTarget(client, false);

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    try {

      await client.query(
        "SET LOCAL TIME ZONE 'UTC'"
      );

      const integrity =
        await backup.fingerprint(client, 5);

      ensure(

        integrity.tables.length === 18 &&

        integrity.databaseFingerprint ===
          BASELINE.databaseFingerprint &&

        equal(
          integrity.tables,
          metadata.tableDigests
        ),

        "RESTORED_DATABASE_FINGERPRINT_MISMATCH"

      );

      pass("RESTORED_18_TABLE_DIGESTS");

      pass("RESTORED_DATABASE_FINGERPRINT");


      const schemaFingerprint =
        await verifySchema(client);

      ensure(

        schemaFingerprint ===
          BASELINE.schemaFingerprint,

        "RESTORED_COUNTER_SCHEMA_MISMATCH"

      );

      pass("RESTORED_COUNTER_SCHEMA_FINGERPRINT");


      const inventory = await client.query(`

        SELECT

          (
            SELECT COUNT(*)::integer
            FROM lsp_wallet_stage.wallets
          ) AS wallets,

          (
            SELECT COUNT(*)::integer
            FROM lsp_wallet_stage.ledger
            WHERE kind = 'opening'
          ) AS opening_records,

          (
            SELECT COUNT(*)::integer
            FROM lsp_wallet_stage.ledger
            WHERE kind <> 'opening'
          ) AS adjustment_records,

          (
            SELECT COUNT(*)::integer
            FROM lsp_wallet_stage.counter_audit
          ) AS counter_records,

          (
            SELECT COUNT(*)::integer
            FROM lsp_accounts.profiles
          ) AS profiles,

          (
            SELECT COUNT(*)::integer
            FROM lsp_accounts.credentials
          ) AS credentials,

          (
            SELECT COUNT(*)::integer
            FROM lsp_accounts.trusted_devices
          ) AS trusted_devices,

          (
            SELECT COUNT(*)::integer
            FROM lsp_deletion_stage.tombstones
          ) AS tombstones

      `);

      ensure(

        equal(inventory.rows[0], {

          wallets: 47,

          opening_records: 47,

        adjustment_records: 3,

counter_records: 4,

          profiles: 47,

          credentials: 47,

          trusted_devices: 461,

          tombstones: 1

        }),

        "RESTORED_RECORD_INVENTORY_MISMATCH"

      );

      pass("RESTORED_RECORD_INVENTORY");


      const financial = await client.query(`

        SELECT

          SUM(coins)::text AS coins,

          SUM(coin_deposit)::text
            AS "coinDeposit",

          SUM(coin_sent)::text
            AS "coinSent",

          SUM(coin_received)::text
            AS "coinReceived"

        FROM lsp_wallet_stage.wallets

      `);

      ensure(

equal(

  financial.rows[0],

  APPROVAL.financialTotals

),

        "RESTORED_WALLET_TOTAL_MISMATCH"

      );

      pass("RESTORED_WALLET_TOTALS");


/* ======================================
   POST-COMMIT LEDGER CHAIN VERIFICATION
====================================== */

const ledger = await client.query(`

  WITH chains AS (

    SELECT

      uid,

      COUNT(*) FILTER (
        WHERE kind = 'opening'
      ) AS opening_count,

      COUNT(*) FILTER (
        WHERE kind = 'adjustment'
      ) AS adjustment_count,

      MAX(balance_after) FILTER (
        WHERE kind = 'opening'
      ) AS opening_balance,

      MAX(balance_before) FILTER (
        WHERE kind = 'adjustment'
      ) AS adjustment_before,

      MAX(balance_after) FILTER (
        WHERE kind = 'adjustment'
      ) AS adjustment_after,

      SUM(delta) FILTER (
        WHERE kind = 'adjustment'
      ) AS adjustment_delta,

      BOOL_AND(

        balance_after - balance_before = delta

        AND (

          (
            kind = 'opening'

            AND request_id = 'opening-v3'

            AND balance_before = 0

            AND delta >= 0
          )

          OR

          (
            kind = 'adjustment'

            AND request_id = $1

            AND delta <> 0
          )

        )

      ) AS valid_records

    FROM lsp_wallet_stage.ledger

    GROUP BY uid

  )

  SELECT COUNT(*)::integer AS mismatches

  FROM lsp_wallet_stage.wallets w

  FULL JOIN chains c
    ON c.uid = w.uid

  WHERE

    w.uid IS NULL

    OR c.uid IS NULL

    OR c.opening_count <> 1

    OR c.adjustment_count NOT IN (0, 1)

    OR c.valid_records IS DISTINCT FROM TRUE

    OR (

      c.adjustment_count = 1

      AND (

        c.adjustment_before
          IS DISTINCT FROM c.opening_balance

        OR c.adjustment_after
          IS DISTINCT FROM w.coins

      )

    )

    OR (

      c.opening_balance +

      COALESCE(c.adjustment_delta, 0)

    ) IS DISTINCT FROM w.coins

`, [APPROVAL.requestId]);

ensure(

  ledger.rows[0].mismatches === 0,

  "RESTORED_LEDGER_CHAIN_MISMATCH"

);

pass("RESTORED_47_LEDGER_CHAINS");


/* ======================================
   LEDGER RECORD COUNTS AND TOTALS
====================================== */

const ledgerTotals = await client.query(`

  SELECT

    COUNT(*)::integer AS total_records,

    COUNT(*) FILTER (
      WHERE kind = 'opening'
    )::integer AS opening_records,

    COUNT(*) FILTER (
      WHERE kind = 'adjustment'
    )::integer AS adjustment_records,

    COALESCE(

      SUM(delta) FILTER (
        WHERE kind = 'opening'
      ),

      0

    )::text AS opening_total,

    COALESCE(

      SUM(delta) FILTER (
        WHERE kind = 'adjustment'
      ),

      0

    )::text AS adjustment_total,

    SUM(delta)::text AS closing_total

  FROM lsp_wallet_stage.ledger

`);

ensure(

  equal(ledgerTotals.rows[0], {

    total_records: 50,

    opening_records: 47,

    adjustment_records: 3,

    opening_total: "20769501",

    adjustment_total: "-129200",

    closing_total: "20640301"

  }),

  "RESTORED_LEDGER_TOTAL_MISMATCH"

);

pass("RESTORED_50_LEDGER_RECORDS");

pass("RESTORED_LEDGER_TOTALS");


/* ======================================
   STAGING ACCOUNT / WALLET RECONCILIATION
====================================== */

const accountWallets = await client.query(`

  SELECT COUNT(*)::integer AS mismatches

  FROM lsp_migration.accounts a

  FULL JOIN lsp_wallet_stage.wallets w
    ON w.uid = a.uid

  WHERE

    a.uid IS NULL

    OR w.uid IS NULL

    OR (a.profile_data->>'coins')::numeric
      IS DISTINCT FROM w.coins

    OR (a.profile_data->>'coinDeposit')::numeric
      IS DISTINCT FROM w.coin_deposit

    OR (a.profile_data->>'coinSent')::numeric
      IS DISTINCT FROM w.coin_sent

    OR (a.profile_data->>'coinReceived')::numeric
      IS DISTINCT FROM w.coin_received

`);

ensure(

  accountWallets.rows[0].mismatches === 0,

  "RESTORED_ACCOUNT_WALLET_MISMATCH"

);

pass("RESTORED_ACCOUNT_WALLET_RECONCILIATION");


/* ======================================
   PERSISTENT COUNTER AUDIT VERIFICATION
====================================== */

const counterAudit = await client.query(`

  SELECT

    COUNT(*)::integer AS records,

    COUNT(*) FILTER (

      WHERE

        w.uid IS NULL

        OR c.request_id <> $1

        OR c.source_sha256 <> $2

        OR c.plan_sha256 <> $3

        OR c.baseline_sha256 <> $4

        OR c.classification <>
          'legacy_snapshot_reconciliation'

        OR c.evidence_status <> 'incomplete'

        OR c.before_value < 0

        OR c.after_value < 0

        OR c.delta = 0

        OR c.after_value - c.before_value
          <> c.delta

        OR c.field NOT IN (
          'coinDeposit',
          'coinSent',
          'coinReceived'
        )

        OR c.after_value IS DISTINCT FROM (

          CASE c.field

            WHEN 'coinDeposit'
              THEN w.coin_deposit

            WHEN 'coinSent'
              THEN w.coin_sent

            WHEN 'coinReceived'
              THEN w.coin_received

          END

        )

    )::integer AS mismatches,

    COALESCE(

      SUM(c.delta) FILTER (
        WHERE c.field = 'coinDeposit'
      ),

      0

    )::text AS deposit_delta,

    COALESCE(

      SUM(c.delta) FILTER (
        WHERE c.field = 'coinSent'
      ),

      0

    )::text AS sent_delta,

    COALESCE(

      SUM(c.delta) FILTER (
        WHERE c.field = 'coinReceived'
      ),

      0

    )::text AS received_delta

  FROM lsp_wallet_stage.counter_audit c

  LEFT JOIN lsp_wallet_stage.wallets w
    ON w.uid = c.uid

`, [

  APPROVAL.requestId,

  APPROVAL.sourceSnapshotSha256,

  APPROVAL.adjustmentPlanSha256,

  APPROVAL.before

]);

ensure(

  equal(counterAudit.rows[0], {

    records: 4,

    mismatches: 0,

    deposit_delta: "0",

    sent_delta: "108300",

    received_delta: "200"

  }),

  "RESTORED_COUNTER_AUDIT_MISMATCH"

);

pass("RESTORED_4_COUNTER_AUDIT_RECORDS");

pass("RESTORED_COUNTER_FINANCIAL_TOTALS");

pass("RESTORED_COUNTER_APPROVAL_METADATA");

pass("RESTORED_INCOMPLETE_EVIDENCE_STATUS");


      const tombstones = await client.query(`

        WITH account_uids AS (

          SELECT uid FROM lsp_migration.accounts

          UNION

          SELECT uid FROM lsp_wallet_stage.wallets

          UNION

          SELECT uid FROM lsp_accounts.profiles

          UNION

          SELECT uid FROM lsp_accounts.credentials

          UNION

          SELECT uid FROM lsp_accounts.trusted_devices

          UNION

SELECT uid FROM lsp_social_stage.relationships

UNION

SELECT owner_uid FROM lsp_social_stage.edges

UNION

SELECT target_uid FROM lsp_social_stage.edges

UNION

SELECT uid FROM lsp_social_stage.inbox_owners
        )

        SELECT COUNT(*)::integer AS conflicts

        FROM account_uids a

        JOIN lsp_deletion_stage.tombstones t

          ON t.uid_hash = encode(

            pg_catalog.sha256(
              convert_to(a.uid, 'UTF8')
            ),

            'hex'

          )

      `);

      ensure(

        tombstones.rows[0].conflicts === 0,

        "RESTORED_TOMBSTONE_CONFLICT"

      );

pass("RESTORED_TOMBSTONE_GUARD");

const social = await verifyRestoredSocial(
  client,
  integrity
);

const games = await verifyRestoredGames(
  client,
  integrity
);

return {

  social,

  games,

        tablesVerified: 18,

        databaseFingerprint:
          integrity.databaseFingerprint,

        schemaFingerprint,

        recordInventory:
          inventory.rows[0],

        financialTotals:
          financial.rows[0],

ledgerMismatches: 0,

ledgerTotals:
  ledgerTotals.rows[0],

counterAudit:
  counterAudit.rows[0],

accountWalletMismatches: 0,

historicalEvidenceStatus: "INCOMPLETE",

financialCauseVerified: false,

transactionCoverageComplete: false,

tombstoneConflicts: 0

      };

    } finally {

      await client.query("ROLLBACK");

    }

  });

}


/* ==========================================
   MAIN RESTORE ENGINE
========================================== */

async function main() {

  const mode = process.argv[2];

  let key;
  let restored;

  let restoreAttempted = false;

  console.log(

    "[LSP ISOLATED RESTORE " +
    VERSION + "] START"

  );

  try {

    ensure(

      [
        "--preflight",
        "--restore",
        "--verify"
      ].includes(mode),

      "INVALID_RESTORE_MODE"

    );

    if (mode === "--restore") {

      ensure(

        process.argv[3] ===
          "RESTORE_ISOLATED_DATABASE",

        "RESTORE_CONFIRMATION_REQUIRED"

      );

    }

    const config = getTargetConfig();

    await withTarget(config, client =>

      verifyTarget(
        client,
        mode !== "--verify"
      )

    );

    key = backup.getKey();

    const encrypted =
      await downloadRemoteBackup();

    const metadata =
      verifyArchive(encrypted, key);

    if (mode === "--preflight") {

      console.log(JSON.stringify({

        version: VERSION,

        targetDatabase: TARGET_DATABASE,

        manifestVersion: 5,

        tablesVerified: 18,

        emptyTargetVerified: true,

        remoteBackupVerified: true,

        restoreExecuted: false,

        restoreVerified: false,

        productionCutover: false,

        status: "PASS_GAME_RESTORE_V18_PREFLIGHT"

      }, null, 2));

      return;

    }

    if (mode === "--restore") {

      restored =
        backup.decryptBackup(encrypted, key);

      await withTarget(config, async client => {

        await verifyTarget(client, true);

        restoreAttempted = true;

        restoreArchive(config, restored.dump);

      });

      restored.plain.fill(0);

      restored = null;

    }

    const result =
      await verifyRestored(config, metadata);

    console.log(
      "\n[MANIFEST V5 ISOLATED RESTORE REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      targetDatabase: TARGET_DATABASE,

      filename: BASELINE.filename,

     sourceProvider: "Cloudflare R2",

restoredRevision: "GAME_RECONCILIATION",

gameArchiveIntegrityVerified: true,

manifestVersion: 5,

      ...result,

      localBackupRequired: false,

      remoteBackupVerified: true,

      restoreExecuted: mode === "--restore",

      restoreVerified: true,

      plaintextBackupOnDisk: false,

      originalOwnershipRestored: false,

      originalPrivilegesRestored: false,

      productionDatabaseModified: false,

      financialCommitAllowed: false,

      productionCutover: false,

      status: "PASS_ISOLATED_GAME_RESTORE_18"

    }, null, 2));

  } catch (error) {

    process.exitCode = 1;

    if (restoreAttempted) {

      console.error(
        "[RESTORE] TARGET_REVERIFY_REQUIRED"
      );

    }

    const code = String(

      error?.code ||
      error?.message ||
      "RESTORE_V18_FAILED"

    );

    console.error(

      "[RESTORE V18] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "RESTORE_V18_FAILED"

    );

  } finally {

    restored?.plain?.fill(0);

    key?.fill(0);

  }

}


if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(
      "[RESTORE V18] FATAL_ERROR"
    );

  });

}