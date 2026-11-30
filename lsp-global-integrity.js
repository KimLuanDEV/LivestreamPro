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

const backup = require("./lsp-pg-backup");

const registry = require("./lsp-migration-baseline");

const {
  verifySchema
} = require("./lsp-wallet-counter-repository");

const {
  isDeepStrictEqual: equal
} = require("node:util");

const VERSION = "V3.0I.4C.3G.4D.10B.7";

const runtimeSchema = require("./lsp-runtime-schema");

const APPROVAL = registry.WALLET_APPROVAL;

const MANIFEST_VERSION = 6;

const COUNTER_SCHEMA_HASH =
  "e2ca15f7bd2e3ab30a35529f230941563c25dca77fc9d7e42de900afea1e140d";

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

/* ==========================================
   CENTRALIZED MANIFEST V5 INVENTORY
========================================== */

const TABLES = Object.freeze(

  backup.manifestTables(MANIFEST_VERSION)

    .map(([name, order]) =>

      Object.freeze({

        name,

        order

      })

    )

);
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

/* ==========================================
   FINANCIAL LEDGER INTEGRITY V2.0

   OPENING + APPROVED ADJUSTMENT
   EXACT WALLET CHAIN VERIFICATION
========================================== */

async function verifyLedger(client) {

  const chains = await client.query(`

    WITH ledger_chains AS (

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

        COALESCE(

          SUM(delta) FILTER (
            WHERE kind = 'adjustment'
          ),

          0

        ) AS adjustment_delta,

        BOOL_AND(

          balance_after - balance_before = delta

          AND balance_before >= 0

          AND balance_after >= 0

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

    SELECT COUNT(*)::integer AS errors

    FROM lsp_wallet_stage.wallets w

    FULL JOIN ledger_chains l
      ON l.uid = w.uid

    WHERE

      w.uid IS NULL

      OR l.uid IS NULL

      OR l.opening_count <> 1

      OR l.adjustment_count NOT IN (0, 1)

      OR l.valid_records IS DISTINCT FROM TRUE

      OR (

        l.adjustment_count = 1

        AND (

          l.adjustment_before
            IS DISTINCT FROM l.opening_balance

          OR l.adjustment_after
            IS DISTINCT FROM w.coins

        )

      )

      OR (

        l.opening_balance + l.adjustment_delta

      ) IS DISTINCT FROM w.coins

  `, [APPROVAL.requestId]);

  ensure(

    chains.rows[0].errors === 0,

    "WALLET_LEDGER_CHAIN_MISMATCH"

  );

  pass("ALL_WALLET_LEDGER_CHAINS");


  /* ======================================
     VERIFY WALLET TOTALS
  ====================================== */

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
        AS "coinReceived"

    FROM lsp_wallet_stage.wallets

  `);

  const row = totals.rows[0];

  ensure(

    row.wallets === APPROVAL.wallets &&

    equal({

      coins: row.coins,

      coinDeposit: row.coinDeposit,

      coinSent: row.coinSent,

      coinReceived: row.coinReceived

    }, APPROVAL.financialTotals),

    "GLOBAL_WALLET_TOTAL_MISMATCH"

  );

  pass("GLOBAL_WALLET_TOTALS");


  /* ======================================
     VERIFY OPENING AND ADJUSTMENT LEDGER
  ====================================== */

  const ledger = await client.query(`

    SELECT

      COUNT(*)::integer AS ledger_entries,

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

      COALESCE(SUM(delta), 0)::text
        AS ledger_total

    FROM lsp_wallet_stage.ledger

  `);

  const ledgerRow = ledger.rows[0];

  ensure(

    ledgerRow.opening_records ===
      APPROVAL.openingLedgerRecords &&

    ledgerRow.adjustment_records ===
      APPROVAL.adjustmentLedgerRecords &&

    ledgerRow.ledger_entries ===

      APPROVAL.openingLedgerRecords +
      APPROVAL.adjustmentLedgerRecords &&

    ledgerRow.opening_total === "20769501" &&

    ledgerRow.adjustment_total === "-129200" &&

    ledgerRow.ledger_total === row.coins,

    "GLOBAL_LEDGER_TOTAL_MISMATCH"

  );

  pass("OPENING_LEDGER_INTEGRITY");

  pass("ADJUSTMENT_LEDGER_INTEGRITY");

  pass("GLOBAL_LEDGER_TOTALS");

  return {

    ...row,

    ...ledgerRow,

    ledgerMismatches: 0

  };

}

/* ==========================================
   PERSISTENT COUNTER AUDIT INTEGRITY
========================================== */

async function verifyCounterAudit(client) {

  const schemaFingerprint =
    await verifySchema(client);

  ensure(

    schemaFingerprint === COUNTER_SCHEMA_HASH,

    "GLOBAL_COUNTER_SCHEMA_MISMATCH"

  );

  pass("COUNTER_SCHEMA_FINGERPRINT");


  const result = await client.query(`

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

          OR c.delta = 0

          OR c.before_value < 0

          OR c.after_value < 0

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

      )::integer AS errors,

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

  const row = result.rows[0];

  ensure(

    equal(row, {

      records: 4,

      errors: 0,

      deposit_delta: "0",

      sent_delta: "108300",

      received_delta: "200"

    }),

    "GLOBAL_COUNTER_AUDIT_MISMATCH"

  );

  pass("PERSISTENT_COUNTER_AUDIT_INTEGRITY");

  pass("COUNTER_APPROVAL_METADATA");

  pass("COUNTER_FINANCIAL_TOTALS");

  pass("INCOMPLETE_EVIDENCE_STATUS_PRESERVED");

  return {

    ...row,

    schemaFingerprint,

    evidenceStatus: "INCOMPLETE",

    financialCauseVerified: false,

    transactionCoverageComplete: false

  };

}


/* ==========================================
   ACCOUNT REPOSITORY COVERAGE

   PROFILE
   CREDENTIAL
   TRUSTED DEVICE
   TOMBSTONE
========================================== */

async function verifyRepositories(client) {

  const inventory = await client.query(`

    SELECT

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

  const counts = inventory.rows[0];

  ensure(

    equal(counts, {

      profiles: 47,

      credentials: 47,

      trusted_devices: 461,

      tombstones: 1

    }),

    "REPOSITORY_INVENTORY_MISMATCH"

  );

  pass("ACCOUNT_REPOSITORY_INVENTORY");


  /* ======================================
     PROFILE COVERAGE
  ====================================== */

  const profiles = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_migration.accounts a

    FULL JOIN lsp_accounts.profiles p
      ON p.uid = a.uid

    WHERE

      a.uid IS NULL

      OR p.uid IS NULL

      OR p.profile_data IS DISTINCT FROM (

        SELECT COALESCE(

          jsonb_object_agg(j.key, j.value),

          '{}'::jsonb

        )

        FROM jsonb_each(a.profile_data) j

        WHERE j.key IN (

          'uid',

          'name',

          'avatar',

          'cover',

          'bio',

          'level',

          'exp',

          'verified',

          'showTopName'

        )

      )

  `);

  ensure(

    profiles.rows[0].errors === 0,

    "GLOBAL_PROFILE_REPOSITORY_MISMATCH"

  );

  pass("EXACT_PROFILE_REPOSITORY_MATCH");


  /* ======================================
     CREDENTIAL COVERAGE
  ====================================== */

  const credentials = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_migration.accounts a

    FULL JOIN lsp_accounts.credentials c
      ON c.uid = a.uid

    WHERE

      a.uid IS NULL

      OR c.uid IS NULL

      OR c.credential_data IS DISTINCT FROM (

        SELECT COALESCE(

          jsonb_object_agg(j.key, j.value),

          '{}'::jsonb

        )

        FROM jsonb_each(a.auth_data) j

        WHERE j.key IN (

          'password',

          'securityCode',

          'authVersion',

          'securityCodeChangedAt'

        )

      )

      OR c.credential_data ? 'trusted'

  `);

  ensure(

    credentials.rows[0].errors === 0,

    "GLOBAL_CREDENTIAL_REPOSITORY_MISMATCH"

  );

  pass("EXACT_CREDENTIAL_DATA_MATCH");

  pass("RAW_TOKEN_EXCLUSION");


  /* ======================================
     TRUSTED DEVICE COVERAGE
  ====================================== */

  const trusted = await client.query(`

    SELECT COUNT(*)::integer AS errors

    FROM lsp_accounts.trusted_devices d

    LEFT JOIN lsp_accounts.credentials c
      ON c.uid = d.uid

    WHERE

      c.uid IS NULL

      OR d.token_digest !~ '^[a-f0-9]{64}$'

      OR d.expires_at_ms <= 0

      OR d.revoked_at_ms IS NOT NULL

  `);

  ensure(

    trusted.rows[0].errors === 0,

    "GLOBAL_TRUSTED_DEVICE_MISMATCH"

  );

  pass("TRUSTED_DEVICE_REFERENCE_INTEGRITY");

  pass("TRUSTED_DEVICE_DIGEST_FORMAT");


  /* ======================================
     TOMBSTONE RESURRECTION PROTECTION
  ====================================== */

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

      SELECT target_uid FROM lsp_social_stage.edges

      UNION

      SELECT uid FROM lsp_social_stage.inbox_owners

    )

    SELECT COUNT(*)::integer AS errors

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

    tombstones.rows[0].errors === 0,

    "GLOBAL_TOMBSTONE_CONFLICT"

  );

  pass("GLOBAL_TOMBSTONE_GUARD");

  return {

    ...counts,

    profileMismatches: 0,

    credentialDataMismatches: 0,

    invalidTrustedDeviceRecords: 0,

    tombstoneConflicts: 0

  };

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





/* ==========================================
   ACTIVE DATABASE BASELINE VERIFICATION

   MANIFEST V5
   18 TABLES
   5 SCOPED BASELINES
========================================== */


/* ==========================================
   GLOBAL SOCIAL RECONCILIATION INTEGRITY

   V3.0I.4C.3G.4D.8H
========================================== */

async function verifyCommittedSocial(client) {

  const approval =
    registry.SOCIAL_APPROVAL;

  const result = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM lsp_migration.accounts
      ) AS accounts,

      (
        SELECT COUNT(*)::integer
        FROM lsp_social_stage.relationships
      ) AS relationships,

      (
        SELECT COUNT(*)::integer
        FROM lsp_social_stage.edges
      ) AS edges,

      (
        SELECT COUNT(*)::integer
        FROM lsp_social_stage.posts
      ) AS posts,

      (
        SELECT COUNT(*)::integer
        FROM lsp_social_stage.inbox_owners
      ) AS inbox_owners,

      (
        SELECT COUNT(*)::integer
        FROM lsp_social_stage.inbox_items
      ) AS inbox_items

  `);

  ensure(

    equal(result.rows[0], approval.records),

    "GLOBAL_SOCIAL_INVENTORY_MISMATCH"

  );

  pass("COMMITTED_SOCIAL_RECORD_INVENTORY");


  /* Verify approved Social Manifest */

  const snapshot = await client.query(`

    SELECT manifest_hash

    FROM lsp_social_stage.snapshot

    WHERE singleton = TRUE

  `);

  ensure(

    snapshot.rowCount === 1 &&

    snapshot.rows[0].manifest_hash ===
      approval.afterSocialManifest,

    "GLOBAL_APPROVED_SOCIAL_MANIFEST_MISMATCH"

  );

  pass("APPROVED_SOCIAL_MANIFEST");


  /* Verify friendship inventory */

  const edges = await client.query(`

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

    equal(edges.rows[0], {

      friends: 44,

      requests: 1,

      blocked: 0

    }),

    "GLOBAL_SOCIAL_EDGE_INVENTORY_MISMATCH"

  );

  pass("COMMITTED_SOCIAL_EDGE_INVENTORY");


  /* Protect every account field except friends */

  const protectedAccounts =
    await client.query(`

      SELECT encode(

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

    protectedAccounts.rows[0].digest ===

      approval.protectedAccountFingerprint,

    "GLOBAL_PROTECTED_ACCOUNT_DATA_CHANGED"

  );

  pass("SOCIAL_PROTECTED_ACCOUNT_DATA");


  return {

    ...result.rows[0],

    friendLinks: 44,

    mutualFriendPairs: 22,

    incomingRequests: 1,

    blockedLinks: 0,

    manifestHash:
      snapshot.rows[0].manifest_hash,

    protectedAccountDataVerified: true,

    inboxStableIdentityVerified: false

  };

}


/* ==========================================
   COMMITTED GAME INTEGRITY

   V3.0I.4C.3G.4D.9G

   READ ONLY
   HISTORICAL SNAPSHOT PRESERVATION
========================================== */

async function verifyCommittedGames(
  client,
  integrity
) {

  const registry = require(
    "./lsp-migration-baseline"
  );

  const pgBackup = require(
    "./lsp-pg-backup"
  );

  const { isDeepStrictEqual: equal } =
    require("node:util");

  const approval = registry.GAME_APPROVAL;

  ensure(

    approval &&
    approval.synchronizationCommitted === true &&

    approval.before === registry.getBaseline(
      18,
      "SOCIAL_RECONCILIATION"
    ) &&

    approval.after === registry.getBaseline(
      18,
      "GAME_RECONCILIATION"
    ) &&

    integrity.databaseFingerprint ===
      approval.after,

    "GAME_APPROVAL_INTEGRITY_MISMATCH"

  );

  pass("COMMITTED_GAME_APPROVAL_METADATA");


  /* ======================================
     EXACT GAME TABLE FINGERPRINTS
  ====================================== */

  const snapshotTable = integrity.tables.find(
    table =>
      table.name === "lsp_game_stage.snapshots"
  );

  const fileTable = integrity.tables.find(
    table =>
      table.name === "lsp_game_stage.files"
  );

  ensure(

    snapshotTable &&
    snapshotTable.records === 2 &&
    snapshotTable.digest ===
      approval.committedSnapshotTableDigest &&

    fileTable &&
    fileTable.records === 34 &&
    fileTable.digest ===
      approval.committedFileTableDigest,

    "COMMITTED_GAME_TABLE_DIGEST_MISMATCH"

  );

  pass("COMMITTED_GAME_TABLE_DIGESTS");


  /* ======================================
     PRESERVE HISTORICAL SOCIAL BASELINE

     Reconstruct previous fingerprint
     without modifying any database rows.
  ====================================== */

  const previous = integrity.tables.map(
    table => {

      if (
        table.name === "lsp_game_stage.snapshots"
      ) {

        return {

          name: table.name,

          records: 1,

          digest:
            approval.originalSnapshotTableDigest

        };

      }

      if (
        table.name === "lsp_game_stage.files"
      ) {

        return {

          name: table.name,

          records: 17,

          digest:
            approval.originalFileTableDigest

        };

      }

      return table;

    }
  );

  ensure(

    previous.length === 18 &&

    pgBackup.sha256(
      JSON.stringify(previous)
    ) === approval.before,

    "HISTORICAL_SOCIAL_BASELINE_MISMATCH"

  );

  for (const count of [14, 15, 16, 17, 18]) {

    ensure(

      pgBackup.sha256(
        JSON.stringify(
          previous.slice(0, count)
        )
      ) === registry.getBaseline(
        count,
        "SOCIAL_RECONCILIATION"
      ),

      "HISTORICAL_SOCIAL_PREFIX_MISMATCH"

    );

  }

  pass("HISTORICAL_SOCIAL_BASELINE_PRESERVED");

  pass("OTHER_16_TABLES_PRESERVED");


  /* ======================================
     EXACT SNAPSHOT INVENTORY
  ====================================== */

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

    "COMMITTED_GAME_SNAPSHOT_COUNT_MISMATCH"

  );

  const inventory = [];

  const manifests = new Map();

  for (const expected of [

    approval.originalSnapshot,

    approval.appendedSnapshot

  ]) {

    const item = snapshots.rows.find(

      row =>
        row.snapshot_id === expected.snapshotId

    );

    ensure(

      item &&
      item.file_count === expected.files &&

      item.total_bytes === expected.totalBytes &&

      Array.isArray(item.manifest) &&

      pgBackup.sha256(
        JSON.stringify(item.manifest)
      ) === expected.snapshotId,

      "COMMITTED_GAME_SNAPSHOT_MISMATCH"

    );


    /* Independently verify each payload */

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

      files.rowCount === expected.files &&

      files.rows.every(file =>
        file.length_valid === true &&
        file.hash_valid === true
      ),

      "COMMITTED_GAME_PAYLOAD_MISMATCH"

    );

    const manifest = files.rows.map(
      file => [

        file.filename,

        file.sha256,

        file.byte_count,

        file.json_kind

      ]
    );

    ensure(

      equal(manifest, item.manifest),

      "COMMITTED_GAME_MANIFEST_MISMATCH"

    );

    const bytes = manifest.reduce(

      (sum, file) =>
        sum + BigInt(file[2]),

      0n

    ).toString();

    ensure(

      bytes === expected.totalBytes,

      "COMMITTED_GAME_TOTAL_BYTES_MISMATCH"

    );

    manifests.set(
      expected.snapshotId,
      manifest
    );

    inventory.push({

      snapshotId:
        expected.snapshotId,

      files:
        files.rowCount,

      totalBytes:
        bytes,

      mismatches: 0

    });

  }


  /* ======================================
     ORIGINAL SNAPSHOT METADATA
  ====================================== */

  const original = await client.query(`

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
    approval.originalSnapshot.snapshotId
  ]);

  ensure(

    original.rows[0].digest ===

      approval.originalSnapshotTableDigest,

    "ORIGINAL_GAME_METADATA_CHANGED"

  );

  pass("ORIGINAL_GAME_SNAPSHOT_PRESERVED");


  /* ======================================
     EXACT SEVEN-FILE DELTA
  ====================================== */

  const oldFiles = new Map(

    manifests.get(
      approval.originalSnapshot.snapshotId
    ).map(file => [
      file[0],
      file
    ])

  );

  const newFiles = new Map(

    manifests.get(
      approval.appendedSnapshot.snapshotId
    ).map(file => [
      file[0],
      file
    ])

  );

  ensure(

    equal(

      [...oldFiles.keys()].sort(),

      [...newFiles.keys()].sort()

    ),

    "GAME_FILENAME_SCOPE_MISMATCH"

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

      [...approval.changedFiles].sort()

    ),

    "COMMITTED_GAME_DELTA_MISMATCH"

  );

  pass("COMMITTED_EXACT_7_FILE_DELTA");


  /* ======================================
     COMPLETE GAME INVENTORY
  ====================================== */

  const totals = {

    snapshots:
      inventory.length,

    files:
      inventory.reduce(
        (sum, row) => sum + row.files,
        0
      ),

    bytes:
      inventory.reduce(

        (sum, row) =>
          sum + BigInt(row.totalBytes),

        0n

      ).toString()

  };

  ensure(

    equal(
      totals,
      approval.combinedInventory
    ),

    "COMMITTED_GAME_INVENTORY_MISMATCH"

  );

  pass("COMMITTED_2_GAME_SNAPSHOTS");

  pass("COMMITTED_34_GAME_PAYLOADS");

  pass("COMMITTED_GAME_MANIFEST_INTEGRITY");

  return {

    ...totals,

    inventory,

    changedFiles,

    changedFileCount:
      changedFiles.length,

    protectedTables: 16,

    payloadMismatches: 0,

    originalSnapshotPreserved: true,

    financialDataPreserved: true,

    activeRoundStateVerified: false,

    settlementIntegrityVerified: false,

    settlementReplayed: false

  };

}

/* ==========================================
   GLOBAL MANIFEST V5 FINGERPRINT

   V3.0I.4C.3G.4D.9G
========================================== */

async function fingerprint(client) {

  const pgBackup = require(
    "./lsp-pg-backup"
  );

  const registry = require(
    "./lsp-migration-baseline"
  );

  const walletApproval =
    registry.WALLET_APPROVAL;

  const socialApproval =
    registry.SOCIAL_APPROVAL;

  const gameApproval =
    registry.GAME_APPROVAL;


  /* VERIFY ACTIVE GAME REVISION */

  ensure(

    registry.ACTIVE_REVISION ===
      "GAME_RECONCILIATION" &&

    gameApproval &&
    gameApproval.synchronizationCommitted === true &&

    gameApproval.after ===
      registry.getBaseline(18),

    "ACTIVE_GAME_REVISION_REQUIRED"

  );

  pass("ACTIVE_GAME_REVISION");


  /* PRESERVE WALLET APPROVAL */

  ensure(

    walletApproval &&

    walletApproval.synchronizationCommitted === true &&

    walletApproval.after === registry.getBaseline(

      18,

      "WALLET_RECONCILIATION"

    ),

    "HISTORICAL_WALLET_BASELINE_MISMATCH"

  );

  pass("HISTORICAL_WALLET_BASELINE_PRESERVED");


  /* PRESERVE SOCIAL APPROVAL */

  ensure(

    socialApproval &&

    socialApproval.synchronizationCommitted === true &&

    socialApproval.before ===
      walletApproval.after &&

    socialApproval.after === registry.getBaseline(

      18,

      "SOCIAL_RECONCILIATION"

    ) &&

    gameApproval.before ===
      socialApproval.after,

    "HISTORICAL_SOCIAL_APPROVAL_MISMATCH"

  );

  pass("HISTORICAL_SOCIAL_APPROVAL_PRESERVED");


/* ==========================================
   MANIFEST V6 - RUNTIME OPENING INTEGRITY
========================================== */

ensure(

  pgBackup.minimumManifest() === 6 &&

  pgBackup.manifestTables(6).length === 22,

  "MANIFEST_V6_REQUIRED"

);


/* Verify all 22 production tables */

const full = await runtimeSchema.verifyOpening(
  client
);

ensure(

  full.tables.length === 22,

  "MANIFEST_V6_INVENTORY_MISMATCH"

);


/* Preserve historical fingerprint scope */

const historicalTables = full.tables.slice(0, 18);

const integrity = {

  tables: historicalTables,

  databaseFingerprint: pgBackup.sha256(

    JSON.stringify(historicalTables)

  )

};

pass("MANIFEST_V6_INVENTORY");

pass("RUNTIME_OPENING_ONLY_VERIFIED");


  /* VERIFY EXACT ACTIVE BASELINE */

  ensure(

    integrity.databaseFingerprint ===

      registry.getBaseline(18) &&

    integrity.databaseFingerprint ===

      gameApproval.after &&

    integrity.databaseFingerprint ===

      "36e9c50889fea718ae9934d4751696c4ac137037e4fd8cafcb12541dada23f24",

    "ACTIVE_DATABASE_FINGERPRINT_MISMATCH"

  );

  pass("ACTIVE_DATABASE_FINGERPRINT");


  /* VERIFY ALL FIVE SCOPED BASELINES */

  const baselines = {};

  for (const count of [14, 15, 16, 17, 18]) {

    const digest = pgBackup.sha256(

      JSON.stringify(
        integrity.tables.slice(0, count)
      )

    );

    ensure(

      digest === registry.getBaseline(count),

      "ACTIVE_SCOPED_BASELINE_MISMATCH_" + count

    );

    baselines["tables" + count] = digest;

    pass(
      "ACTIVE_BASELINE_" + count + "_TABLES"
    );

  }

  pass("ALL_5_SCOPED_BASELINES");


return {

  ...full,

  historical: integrity,

  manifestVersion: 6,

  activeRevision:
    registry.ACTIVE_REVISION,

  baselinesVerified: 5,

  baselines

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


      /* Persistent financial counter verification */

const counterAudit =
  await verifyCounterAudit(client);


/* Account repository verification */

const repositories =
  await verifyRepositories(client);

const social =
  await verifyCommittedSocial(client);


    ensure(

      wallet.wallets === accounts,

      "GLOBAL_ACCOUNT_COUNT_MISMATCH"

    );


    await verifyRelationships(client);

    await verifyEdges(client);

    await verifyInbox(client);


const gameArchive =
  await verifyGameSnapshots(client);

    const integrity =

      await fingerprint(client);

const games =
  await verifyCommittedGames(
    client,
    integrity.historical
  );

ensure(

  gameArchive.snapshots === games.snapshots &&

  gameArchive.files === games.files &&

  gameArchive.bytes === games.bytes,

  "GLOBAL_GAME_ARCHIVE_INVENTORY_MISMATCH"

);

pass("GLOBAL_GAME_ARCHIVE_CONSISTENCY");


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

counterAudit,

repositories,

social,

games,

manifestVersion:
  integrity.manifestVersion,

activeRevision:
  integrity.activeRevision,

baselinesVerified:
  integrity.baselinesVerified,

baselines:
  integrity.baselines,

tablesVerified:

          integrity.tables.length,

        tableDigests:

          integrity.tables,

        databaseFingerprint:

          integrity.databaseFingerprint,

/* ==========================================
   RUNTIME MANIFEST V6 REPORT
========================================== */

historicalTablesVerified: 18,

historicalFingerprint:
  integrity.historical.databaseFingerprint,

runtimeTablesVerified: 4,

runtimeOpeningVerified: true,

runtimeOpeningOnly: true,

runtimeTableDigests:
  integrity.tables.slice(18),

runtimeWalletAuthorityActivated: false,

runtimeLedgerChainVerified: false,


additionalTables,

storage,

databaseIntegrity: true,

financialIntegrity: true,

ledgerChainIntegrity: true,

counterAuditIntegrity: true,

repositoryCoverageVerified: true,

activeBaselineVerified: true,

socialReconciliationVerified: true,

socialManifestVerified: true,

inboxStableIdentityVerified: false,


historicalEvidenceStatus: "INCOMPLETE",

financialCauseVerified: false,

transactionCoverageComplete: false,

sourceComparisonPerformed: false,

databaseRowsModified: false,

jsonFilesModified: false,

automaticRepair: false,

productionIntegrationVerified: false,

        restoreVerified: false,

        productionCutoverReady: false,

        productionCutover: false,

gameReconciliationVerified: true,

gameArchiveIntegrityVerified: true,

originalGameSnapshotPreserved: true,

status: "PASS_GLOBAL_INTEGRITY_V4_RUNTIME_OPENING"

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