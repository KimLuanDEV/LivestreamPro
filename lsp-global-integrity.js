/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.1

   GLOBAL DATA INTEGRITY
   CROSS-SCHEMA RECONCILIATION
   DATABASE FINGERPRINT
   STORAGE INVENTORY

   READ ONLY
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const db = require("./lsp-database");

const VERSION = "V3.0H.1";

const DATA_DIR = "/opt/render/project/data";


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


function hash(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}


function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   DATABASE TABLE INVENTORY
========================================== */

const TABLES = [

  {
    name: "lsp_migration.accounts",
    order: 'uid COLLATE "C"'
  },

  {
    name: "lsp_wallet_stage.wallets",
    order: 'uid COLLATE "C"'
  },

  {
    name: "lsp_wallet_stage.ledger",
    order:
      'uid COLLATE "C", ' +
      'request_id COLLATE "C"'
  },

  {
    name: "lsp_game_stage.snapshots",
    order: 'snapshot_id COLLATE "C"'
  },

  {
    name: "lsp_game_stage.files",
    order:
      'snapshot_id COLLATE "C", ' +
      'filename COLLATE "C"',

    projection:
      "to_jsonb(t) - 'payload'"
  },

  {
    name: "lsp_social_stage.relationships",
    order: 'uid COLLATE "C"'
  },

  {
    name: "lsp_social_stage.edges",
    order:
      'owner_uid COLLATE "C", ' +
      'kind COLLATE "C", position'
  },

  {
    name: "lsp_social_stage.posts",
    order: "position"
  },

  {
    name: "lsp_social_stage.inbox_owners",
    order: 'uid COLLATE "C"'
  },

  {
    name: "lsp_social_stage.inbox_items",
    order: 'uid COLLATE "C", position'
  },

  {
    name: "lsp_social_stage.snapshot",
    order: "singleton"
  }

];


/* ==========================================
   VERIFY TABLE EXISTS
========================================== */

async function verifyTables(client) {

  for (const table of TABLES) {

    const result = await client.query(`

      SELECT to_regclass($1) IS NOT NULL

        AS available

    `, [table.name]);

    ensure(

      result.rows[0].available === true,

      "REQUIRED_TABLE_MISSING"

    );

  }

  pass("REQUIRED_TABLES");

}


/* ==========================================
   ACCOUNT STRUCTURE VALIDATION
========================================== */

async function verifyAccounts(client) {

  const result = await client.query(`

    SELECT

      COUNT(*)::integer AS accounts,

      COUNT(*) FILTER (

        WHERE

          profile_data->>'uid'

            IS DISTINCT FROM uid

          OR

          jsonb_typeof(
            auth_data->'password'
          ) IS DISTINCT FROM 'string'

          OR

          jsonb_typeof(
            auth_data->'securityCode'
          ) IS DISTINCT FROM 'string'

          OR

          COALESCE(
            auth_data->>'password',
            ''
          ) = ''

          OR

          COALESCE(
            auth_data->>'securityCode',
            ''
          ) = ''

      )::integer AS errors

    FROM lsp_migration.accounts

  `);

  const row = result.rows[0];

  ensure(

    row.accounts > 0 &&
    row.errors === 0,

    "ACCOUNT_INTEGRITY_FAILED"

  );

  pass("ACCOUNT_INTEGRITY");

  return row.accounts;

}


/* ==========================================
   ACCOUNT / WALLET RECONCILIATION
========================================== */

async function verifyWallets(client) {

  const result = await client.query(`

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

    result.rows[0].errors === 0,

    "ACCOUNT_WALLET_MISMATCH"

  );

  pass("ACCOUNT_WALLET_RECONCILIATION");

}


/* ==========================================
   OPENING LEDGER VERIFICATION
========================================== */

async function verifyLedger(client) {

  const result = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_wallet_stage.wallets w

    LEFT JOIN lsp_wallet_stage.ledger l

      ON l.uid = w.uid

      AND l.request_id = 'opening-v3'

    WHERE

      l.uid IS NULL

      OR l.kind IS DISTINCT FROM 'opening'

      OR l.balance_before IS DISTINCT FROM 0

      OR l.balance_after IS DISTINCT FROM w.coins

      OR l.delta IS DISTINCT FROM w.coins

  `);

  ensure(

    result.rows[0].errors === 0,

    "OPENING_LEDGER_MISMATCH"

  );


  const totals = await client.query(`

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

        FROM lsp_wallet_stage.ledger

      ) AS ledger_entries,

      (

        SELECT COALESCE(SUM(delta), 0)::text

        FROM lsp_wallet_stage.ledger

      ) AS ledger_total

    FROM lsp_wallet_stage.wallets

  `);

  const row = totals.rows[0];

  ensure(

    row.wallets === row.ledger_entries &&

    row.coins === row.ledger_total,

    "GLOBAL_LEDGER_TOTAL_MISMATCH"

  );

  pass("OPENING_LEDGER_INTEGRITY");

  pass("GLOBAL_WALLET_TOTALS");

  return row;

}


/* ==========================================
   ACCOUNT / SOCIAL RECONCILIATION
========================================== */

async function verifyRelationships(client) {

  const result = await client.query(`

    WITH expected AS
    (

      SELECT

        a.uid,

        COALESCE(

          (

            SELECT jsonb_object_agg(
              field.key,
              field.value
            )

            FROM jsonb_each(
              a.profile_data
            ) AS field

            WHERE field.key IN
            (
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

      ON e.uid = r.uid

    WHERE

      e.uid IS NULL

      OR r.uid IS NULL

      OR e.fields IS DISTINCT FROM r.fields

  `);

  ensure(

    result.rows[0].errors === 0,

    "ACCOUNT_SOCIAL_MISMATCH"

  );

  pass("ACCOUNT_SOCIAL_RECONCILIATION");

}


/* ==========================================
   RELATIONSHIP EDGE VERIFICATION
========================================== */

async function verifyEdges(client) {

  const result = await client.query(`

    WITH expected AS
    (

      SELECT

        r.uid AS owner_uid,

        field.key AS kind,

        (item.ordinality - 1)::integer
          AS position,

        item.value AS target_uid

      FROM lsp_social_stage.relationships r

      CROSS JOIN LATERAL

        jsonb_each(r.fields) AS field

      CROSS JOIN LATERAL

        jsonb_array_elements_text(
          field.value
        ) WITH ORDINALITY AS item

    ),

    actual AS
    (

      SELECT

        owner_uid,
        kind,
        position,
        target_uid

      FROM lsp_social_stage.edges

    ),

    missing AS
    (

      SELECT * FROM expected

      EXCEPT ALL

      SELECT * FROM actual

    ),

    unexpected AS
    (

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

    result.rows[0].errors === 0,

    "SOCIAL_EDGE_MISMATCH"

  );


  const orphan = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_social_stage.edges e

    LEFT JOIN lsp_migration.accounts a

      ON a.uid = e.target_uid

    WHERE

      a.uid IS NULL

      OR e.owner_uid = e.target_uid

  `);

  ensure(

    orphan.rows[0].errors === 0,

    "SOCIAL_ORPHAN_REFERENCE"

  );

  pass("SOCIAL_EDGE_INTEGRITY");

  pass("SOCIAL_REFERENCE_INTEGRITY");

}


/* ==========================================
   INBOX OWNER VERIFICATION
========================================== */

async function verifyInbox(client) {

  const result = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_social_stage.inbox_owners i

    LEFT JOIN lsp_migration.accounts a

      ON a.uid = i.uid

    WHERE a.uid IS NULL

  `);

  ensure(

    result.rows[0].errors === 0,

    "INBOX_OWNER_MISSING"

  );

  pass("INBOX_OWNER_INTEGRITY");

}


/* ==========================================
   GAME SNAPSHOT PAYLOAD VERIFICATION
========================================== */

async function verifyGameSnapshots(client) {

  const files = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_game_stage.files

    WHERE

      sha256 IS DISTINCT FROM

        encode(
          pg_catalog.sha256(payload),
          'hex'
        )

      OR

      byte_count IS DISTINCT FROM

        octet_length(payload)

  `);

  ensure(

    files.rows[0].errors === 0,

    "GAME_PAYLOAD_CORRUPTION"

  );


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

    snapshots.rowCount > 0,

    "GAME_SNAPSHOT_MISSING"

  );


  let totalFiles = 0;

  let totalBytes = 0n;


  for (const snapshot of snapshots.rows) {

    const result = await client.query(`

      SELECT

        filename,

        sha256,

        byte_count,

        json_kind

      FROM lsp_game_stage.files

      WHERE snapshot_id = $1

      ORDER BY filename COLLATE "C"

    `, [snapshot.snapshot_id]);


    const manifest = result.rows.map(row => [

      row.filename,

      row.sha256,

      row.byte_count,

      row.json_kind

    ]);


    const bytes = result.rows.reduce(

      (sum, row) =>
        sum + BigInt(row.byte_count),

      0n

    );


    ensure(

      result.rowCount === snapshot.file_count &&

      bytes.toString() === snapshot.total_bytes &&

      JSON.stringify(manifest) ===

        JSON.stringify(snapshot.manifest) &&

      hash(JSON.stringify(manifest)) ===

        snapshot.snapshot_id,

      "GAME_MANIFEST_MISMATCH"

    );


    totalFiles += result.rowCount;

    totalBytes += bytes;

  }


  pass("GAME_PAYLOAD_SHA256");

  pass("GAME_MANIFEST_INTEGRITY");


  return {

    snapshots: snapshots.rowCount,

    files: totalFiles,

    bytes: totalBytes.toString()

  };

}


/* ==========================================
   DATABASE FINGERPRINT

   Hash each table deterministically.
   Never print actual account data.
========================================== */

async function fingerprint(client) {

  const tables = [];


  for (const table of TABLES) {

    const projection =

      table.projection || "to_jsonb(t)";


    const result = await client.query(`

      SELECT

        COUNT(*)::integer AS records,

        encode(

          pg_catalog.sha256(

            convert_to(

              COALESCE(

                jsonb_agg(

                  ${projection}

                  ORDER BY ${table.order}

                ),

                '[]'::jsonb

              )::text,

              'UTF8'

            )

          ),

          'hex'

        ) AS digest

      FROM ${table.name} t

    `);


    tables.push({

      name: table.name,

      records: result.rows[0].records,

      digest: result.rows[0].digest

    });

  }


  pass("DATABASE_FINGERPRINT");


  return {

    tables,

    databaseFingerprint:

      hash(JSON.stringify(tables))

  };

}


/* ==========================================
   VERIFY SOCIAL ARCHIVE MANIFEST
========================================== */

async function verifySocialManifest(
  client,
  fingerprintResult
) {

  const names = [

    "relationships",

    "edges",

    "posts",

    "inbox_owners",

    "inbox_items"

  ];


  const tables = names.map(name => {

    const table = fingerprintResult.tables.find(

      item =>

        item.name === `lsp_social_stage.${name}`

    );

    ensure(

      !!table,

      "SOCIAL_FINGERPRINT_MISSING"

    );

    return {

      name,

      records: table.records,

      digest: table.digest

    };

  });


  const actualHash = hash(

    JSON.stringify(tables)

  );


  const result = await client.query(`

    SELECT manifest_hash

    FROM lsp_social_stage.snapshot

    WHERE singleton = TRUE

  `);


  ensure(

    result.rowCount === 1 &&

    result.rows[0].manifest_hash === actualHash,

    "SOCIAL_ARCHIVE_HASH_MISMATCH"

  );


  pass("SOCIAL_MANIFEST_INTEGRITY");

}


/* ==========================================
   LEGACY STORAGE INVENTORY
========================================== */

const SNAPSHOT_FILES = new Set([

  "users.json",

  "social_posts.json",

  "inbox.json",

  "wheel8_history.json",

  "wheel8_user_history.json",

  "wheel8_round_count.json",

  "dtp_history.json",

  "dtp_round_count.json",

  "time_race_history.json",

  "time_race_round_count.json",

  "invest_history.json",

  "invest_state.json",

  "rps_history.json",

  "rps_round_count.json",

  "egg_history.json",

  "egg_round_count.json",

  "wheel_history.json",

  "wheel_round_count.json",

  "animal_farm.json",

  "diamond_factory.json"

]);


function inventoryStorage() {

  const covered = [];

  const pending = [];

  const directories = [];

  const skipped = [];


  const items = fs.readdirSync(

    DATA_DIR,

    { withFileTypes: true }

  );


  for (const entry of items) {

    const fullPath = path.join(

      DATA_DIR,

      entry.name

    );


    if (entry.isSymbolicLink()) {

      skipped.push(entry.name);

      continue;

    }


    if (entry.isDirectory()) {

      directories.push(entry.name);

      continue;

    }


    if (!entry.isFile()) {

      skipped.push(entry.name);

      continue;

    }


    const stat = fs.lstatSync(fullPath);


    if (!stat.isFile()) {

      skipped.push(entry.name);

      continue;

    }


    const item = {

      file: entry.name,

      bytes: stat.size

    };


    if (SNAPSHOT_FILES.has(entry.name)) {

      covered.push(item);

    } else {

      pending.push(item);

    }

  }


  const sortFiles = (a, b) =>

    a.file.localeCompare(b.file);


  return {

    covered: covered.sort(sortFiles),

    pending: pending.sort(sortFiles),

    directories: directories.sort(),

    skipped: skipped.sort(),

    coverageScope: "TOP_LEVEL_ONLY",

    sourceFilesModified: false

  };

}


/* ==========================================
   GLOBAL INTEGRITY CHECK
========================================== */

async function run(mode) {

  console.log(

    "\n[LSP DATABASE V3.0H.1] START"

  );

  console.log("[MODE]", mode);


  await db.healthCheck();


  const client =

    await db.getPool().connect();


  let active = false;

  let broken = null;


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


    await verifyTables(client);


    const accounts =

      await verifyAccounts(client);


    await verifyWallets(client);


    const wallet =

      await verifyLedger(client);


    ensure(

      wallet.wallets === accounts,

      "GLOBAL_ACCOUNT_COUNT_MISMATCH"

    );


    await verifyRelationships(client);

    await verifyEdges(client);

    await verifyInbox(client);


    const games =

      await verifyGameSnapshots(client);


    const integrity =

      await fingerprint(client);


    await verifySocialManifest(

      client,

      integrity

    );


    const knownTables = await client.query(`

      SELECT schemaname, tablename

      FROM pg_catalog.pg_tables

      WHERE LEFT(schemaname, 4) = 'lsp_'

      ORDER BY schemaname, tablename

    `);


    const additionalTables =

      knownTables.rows

        .map(row =>

          `${row.schemaname}.${row.tablename}`

        )

        .filter(name =>

          !TABLES.some(

            table => table.name === name

          )

        );


    await client.query("COMMIT");

    active = false;


    const storage = mode === "--audit"

      ? inventoryStorage()

      : null;


    if (storage) {

      console.log(

        "\n[LEGACY FILES REQUIRING REVIEW]"

      );

      console.table(storage.pending);


      console.log(

        "[DIRECTORIES REQUIRING REVIEW]",

        storage.directories

      );


      console.log(

        "[SKIPPED FILESYSTEM ITEMS]",

        storage.skipped

      );

    }


    console.log(

      "\n[GLOBAL INTEGRITY REPORT]"

    );


    console.log(

      JSON.stringify({

        version: VERSION,

        mode,

        accounts,

        wallet,

        games,

        tablesVerified:

          integrity.tables.length,

        tableDigests:

          integrity.tables,

        databaseFingerprint:

          integrity.databaseFingerprint,

        additionalTables,

        storage,

        databaseIntegrity: true,

        productionIntegrationVerified: false,

        restoreVerified: false,

        productionCutoverReady: false,

        productionCutover: false,

        status: "PASS_STAGING_ONLY"

      }, null, 2)

    );


    console.log(

      "[LSP DATABASE V3.0H.1] ALL CHECKS PASS"

    );


    console.log(

      "[LSP DATABASE V3.0H.1] CUTOVER BLOCKED"

    );


    console.log(

      "[LSP DATABASE V3.0H.1] NO DATA MODIFIED"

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


  if (![

    "--audit",

    "--db-only"

  ].includes(mode)) {

    console.log(

      "Usage: node lsp-global-integrity.js " +

      "--audit | --db-only"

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

      error.name ||

      "GLOBAL_INTEGRITY_ERROR"

    );


    console.error(

      "[LSP DATABASE V3.0H.1] FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

        ? code

        : "GLOBAL_INTEGRITY_ERROR"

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