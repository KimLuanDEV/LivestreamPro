"use strict";

/* ==========================================
   LIVESTREAM PRO
   RUNTIME FINANCIAL INTEGRITY ENGINE

   V3.0I.4C.3G.4D.10B.21B.4

   READ ONLY
========================================== */

const VERSION = "V3.0I.4C.3G.4D.10B.21B.4";

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const PROFILE_FIELDS = Object.freeze([
  "name",
  "avatar",
  "cover",
  "bio",
  "level",
  "exp",
  "verified",
  "showTopName"
]);

const ASSETS = Object.freeze([
  ["coins", "coins"],
  ["coinReceived", "coin_received"],
  ["coinSent", "coin_sent"],
  ["coinDeposit", "coin_deposit"]
]);

function ensure(ok, code) {

  if (!ok) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }

}

const pass = name =>
  console.log("[CHECK]", name, "PASS");


/* ==========================================
   VERIFIED READ-ONLY TRANSACTION
========================================== */

async function readOnly(pool, expectedDb, work) {

  const client = await pool.connect();

  let discard = false;

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_setting(
          'transaction_read_only'
        ) AS read_only,

        COALESCE((
          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ), false) AS encrypted

    `);

    const row = identity.rows[0];

    ensure(
      row.db === expectedDb &&
      row.read_only === "on" &&
      row.encrypted === true,
      "UNSAFE_DATABASE_CONNECTION"
    );

    const result = await work(client);

    await client.query("COMMIT");

    return result;

  } catch (error) {

    try {

      await client.query("ROLLBACK");

    } catch {

      discard = true;

    }

    throw error;

  } finally {

    client.release(discard);

  }

}


/* ==========================================
   RUNTIME WALLET RECONCILIATION
========================================== */

async function auditWallets(client) {

  const result = await client.query(`

    WITH assets AS (

      SELECT

        w.uid,

        a.asset,

        a.opening,

        a.current_balance

      FROM lsp_runtime.wallets w

      CROSS JOIN LATERAL (

        VALUES

          (
            'coins',
            w.opening_coins,
            w.coins
          ),

          (
            'coin_received',
            w.opening_received,
            w.coin_received
          ),

          (
            'coin_sent',
            w.opening_sent,
            w.coin_sent
          ),

          (
            'coin_deposit',
            w.opening_deposit,
            w.coin_deposit
          )

      ) a(asset, opening, current_balance)

    ),

    changes AS (

      SELECT

        uid,

        asset,

        SUM(delta) AS total_delta

      FROM lsp_runtime.ledger

      GROUP BY uid, asset

    )

    SELECT

      COUNT(*)::integer AS checked_fields,

      COUNT(*) FILTER (

        WHERE a.current_balance::numeric <>

          a.opening::numeric +
          COALESCE(c.total_delta, 0)

      )::integer AS mismatches

    FROM assets a

    LEFT JOIN changes c

      ON c.uid = a.uid

      AND c.asset = a.asset

  `);

  return result.rows[0];

}


/* ==========================================
   VERIFY LEDGER CONTINUITY
========================================== */

async function auditLedgerChain(client) {

  const result = await client.query(`

    WITH chain AS (

      SELECT

        l.*,

        LAG(l.balance_after) OVER (

          PARTITION BY l.uid, l.asset

          ORDER BY l.revision

        ) AS previous_balance,

        CASE l.asset

          WHEN 'coins'
            THEN w.opening_coins

          WHEN 'coin_received'
            THEN w.opening_received

          WHEN 'coin_sent'
            THEN w.opening_sent

          WHEN 'coin_deposit'
            THEN w.opening_deposit

        END AS opening_balance

      FROM lsp_runtime.ledger l

      LEFT JOIN lsp_runtime.wallets w

        ON w.uid = l.uid

    )

    SELECT

      COUNT(*)::integer AS checked_entries,

      COUNT(*) FILTER (

        WHERE opening_balance IS NULL

          OR balance_before IS DISTINCT FROM

            COALESCE(
              previous_balance,
              opening_balance
            )

          OR balance_after::numeric -
             balance_before::numeric <>
             delta::numeric

      )::integer AS broken_entries

    FROM chain

  `);

  return result.rows[0];

}


/* ==========================================
   VERIFY WALLET REVISION SEQUENCE
========================================== */

async function auditRevisions(client) {

  const result = await client.query(`

    WITH sequences AS (

      SELECT

        uid,

        revision,

        ROW_NUMBER() OVER (

          PARTITION BY uid

          ORDER BY revision

        ) AS expected_revision

      FROM lsp_runtime.ledger

    ),

    totals AS (

      SELECT

        uid,

        COUNT(*) AS total

      FROM lsp_runtime.ledger

      GROUP BY uid

    )

    SELECT

      (

        SELECT COUNT(*)::integer

        FROM sequences

        WHERE revision <> expected_revision

      ) AS sequence_mismatches,

      (

        SELECT COUNT(*)::integer

        FROM lsp_runtime.wallets w

        LEFT JOIN totals t

          ON t.uid = w.uid

        WHERE w.revision <>
          COALESCE(t.total, 0)

      ) AS wallet_revision_mismatches

  `);

  return result.rows[0];

}


/* ==========================================
   OPERATION RECEIPT VS LEDGER
========================================== */

async function auditReceipts(client) {

  const result = await client.query(`

    WITH receipt_entries AS (

      SELECT

        o.operation_id::text AS operation_id,

        e->>'uid' AS uid,

        e->>'asset' AS asset,

        e->>'revision' AS revision,

        e->>'delta' AS delta,

        e->>'balanceBefore' AS balance_before,

        e->>'balanceAfter' AS balance_after

      FROM lsp_runtime.operations o

      CROSS JOIN LATERAL jsonb_array_elements(

        CASE

          WHEN jsonb_typeof(
            o.receipt->'entries'
          ) = 'array'

          THEN o.receipt->'entries'

          ELSE '[]'::jsonb

        END

      ) AS entry(e)

    ),

    ledger_entries AS (

      SELECT

        operation_id::text,

        uid,

        asset,

        revision::text,

        delta::text,

        balance_before::text,

        balance_after::text

      FROM lsp_runtime.ledger

    ),

    missing_ledger AS (

      SELECT * FROM receipt_entries

      EXCEPT ALL

      SELECT * FROM ledger_entries

    ),

    missing_receipt AS (

      SELECT * FROM ledger_entries

      EXCEPT ALL

      SELECT * FROM receipt_entries

    )

    SELECT

      (

        SELECT COUNT(*)::integer

        FROM lsp_runtime.operations

        WHERE jsonb_typeof(
          receipt->'entries'
        ) IS DISTINCT FROM 'array'

        OR receipt->>'operationId'

          IS DISTINCT FROM operation_id::text

      ) AS invalid_receipts,

      (

        SELECT COUNT(*)::integer

        FROM missing_ledger

      ) AS missing_ledger_entries,

      (

        SELECT COUNT(*)::integer

        FROM missing_receipt

      ) AS missing_receipt_entries

  `);

  return result.rows[0];

}


/* ==========================================
   HOLD FINANCIAL INTEGRITY
========================================== */

async function auditHolds(client) {

  const result = await client.query(`

    SELECT

      COUNT(*)::integer AS total_holds,

      COUNT(*) FILTER (

        WHERE h.status = 'reserved'

      )::integer AS reserved_holds,

      COUNT(*) FILTER (

        WHERE h.status = 'finalized'

      )::integer AS finalized_holds,

      COUNT(*) FILTER (

        WHERE h.status = 'released'

      )::integer AS released_holds,

      COUNT(*) FILTER (

        WHERE NOT EXISTS (

          SELECT 1

          FROM lsp_runtime.ledger l

          WHERE l.operation_id =
            h.created_operation_id

            AND l.uid = h.uid

            AND l.asset = h.asset

            AND l.delta::numeric =
              -h.amount::numeric

        )

      )::integer AS missing_reservation_debits,

      COUNT(*) FILTER (

        WHERE h.status NOT IN (
          'reserved',
          'released',
          'finalized'
        )

        OR (

          h.status = 'reserved'

          AND h.terminal_operation_id
            IS NOT NULL

        )

        OR (

          h.status IN ('released', 'finalized')

          AND h.terminal_operation_id
            IS NULL

        )

        OR (

          h.terminal_operation_id =
            h.created_operation_id

        )

      )::integer AS invalid_terminal_states,

      COUNT(*) FILTER (

        WHERE NOT EXISTS (

          SELECT 1

          FROM lsp_runtime.operations o

          WHERE o.operation_id =
            h.created_operation_id

        )

        OR (

          h.terminal_operation_id IS NOT NULL

          AND NOT EXISTS (

            SELECT 1

            FROM lsp_runtime.operations o

            WHERE o.operation_id =
              h.terminal_operation_id

          )

        )

      )::integer AS missing_operations

    FROM lsp_runtime.holds h

  `);

  return result.rows[0];

}


/* ==========================================
   COMPLETE RUNTIME AUDIT
========================================== */

async function auditRuntime(client) {

  const wallet = await auditWallets(client);

  const ledger = await auditLedgerChain(client);

  const revisions = await auditRevisions(client);

  const receipts = await auditReceipts(client);

  const holds = await auditHolds(client);

  const inventory = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.wallets
      ) AS wallets,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.operations
      ) AS operations,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.ledger
      ) AS ledger,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.holds
      ) AS holds

  `);

  const blockers = [];

  if (wallet.mismatches !== 0) {
    blockers.push("WALLET_LEDGER_MISMATCH");
  }

  if (ledger.broken_entries !== 0) {
    blockers.push("LEDGER_CHAIN_BROKEN");
  }

  if (
    revisions.sequence_mismatches !== 0 ||
    revisions.wallet_revision_mismatches !== 0
  ) {
    blockers.push("REVISION_MISMATCH");
  }

  if (
    receipts.invalid_receipts !== 0 ||
    receipts.missing_ledger_entries !== 0 ||
    receipts.missing_receipt_entries !== 0
  ) {
    blockers.push("RECEIPT_LEDGER_MISMATCH");
  }

  if (
    holds.missing_reservation_debits !== 0 ||
    holds.invalid_terminal_states !== 0 ||
    holds.missing_operations !== 0
  ) {
    blockers.push("HOLD_INTEGRITY_ERROR");
  }


  /* ==========================================
   MANIFEST V7 CLOSED ACCOUNT INTEGRITY
========================================== */

let closure = null;

const registry = await client.query(`

  SELECT

    to_regclass(
      'lsp_accounts.closures'
    ) IS NOT NULL AS present,

    current_database() AS db

`);


if (registry.rows[0].present) {

  closure = await require(

    "./lsp-pg-manifest-v7"

  ).verifyClosureIntegrity(client);


  if (!closure.valid) {

    blockers.push(

      "CLOSED_ACCOUNT_INTEGRITY_FAILED"

    );

  }

} else if (

  registry.rows[0].db === "livestreampro" &&

Number(process.env.LSP_PG_REQUIRED_MANIFEST) >= 7

) {

  blockers.push(

    "REQUIRED_CLOSURE_REGISTRY_MISSING"

  );

}


/* ==========================================
   MANIFEST V8 SOCIAL RUNTIME INTEGRITY
========================================== */

let social = null;

const socialRegistry = await client.query(`

  SELECT

    to_regclass(
      'lsp_runtime.relationships'
    ) IS NOT NULL AS present

`);


if (socialRegistry.rows[0].present) {

  const policy =
    require("./lsp-pg-manifest-v8");

  social =
    await policy.verifySocialIntegrity(client);

  if (!social.valid) {

    blockers.push(
      "SOCIAL_RUNTIME_INTEGRITY_FAILED"
    );

  }

  await policy.assertSocialProtection(client);

} else if (

  registry.rows[0].db === "livestreampro" &&

  Number(process.env.LSP_PG_REQUIRED_MANIFEST) >= 8

) {

  blockers.push(
    "REQUIRED_SOCIAL_RUNTIME_MISSING"
  );

}


  return {

    inventory: inventory.rows[0],

closure,

social,

    wallet,

    ledger,

    revisions,

    receipts,

    holds,

    blockers,

    passed: blockers.length === 0

  };

}


/* ==========================================
   ACCOUNT READ REPOSITORY

   Trusted server-side caller only.
   Never expose directly as public API.
========================================== */

function projectProfile(uid, data) {

  ensure(
    data &&
    typeof data === "object" &&
    !Array.isArray(data),
    "INVALID_PROFILE_DATA"
  );

  const profile = { uid };

  for (const field of PROFILE_FIELDS) {

    if (!Object.hasOwn(data, field)) {
      continue;
    }

    const value = data[field];

    ensure(

      value === null ||

      typeof value === "string" ||

      typeof value === "boolean" ||

      (
        typeof value === "number" &&
        Number.isFinite(value)
      ),

      "INVALID_PROFILE_FIELD"

    );

    profile[field] = value;

  }

  return profile;

}

function validateUids(uids) {

  ensure(

    Array.isArray(uids) &&

    uids.length >= 1 &&

    uids.length <= 100 &&

    uids.every(uid =>
      typeof uid === "string" &&
      uid.length > 0 &&
      uid.length <= 128
    ),

    "INVALID_ACCOUNT_READ_REQUEST"

  );

}

function createAccountReader(client) {

  async function getProfiles(uids) {

    validateUids(uids);

    const result = await client.query(`

      SELECT uid, profile_data

      FROM lsp_accounts.profiles

      WHERE uid = ANY($1::text[])

    `, [[...new Set(uids)]]);

    return new Map(

      result.rows.map(row => [

        row.uid,

        projectProfile(
          row.uid,
          row.profile_data
        )

      ])

    );

  }

  async function getWallets(uids) {

    validateUids(uids);

    const result = await client.query(`

      SELECT

        uid,

        coins::text,

        coin_received::text,

        coin_sent::text,

        coin_deposit::text,

        revision::text

      FROM lsp_runtime.wallets

      WHERE uid = ANY($1::text[])

    `, [[...new Set(uids)]]);

    return new Map(
      result.rows.map(row => [row.uid, row])
    );

  }

  return Object.freeze({

    getProfiles,

    getWallets,

    async getProfile(uid) {

      const rows = await getProfiles([uid]);

      return rows.get(uid) || null;

    },

    async getWallet(uid) {

      const rows = await getWallets([uid]);

      return rows.get(uid) || null;

    }

  });

}


/* ==========================================
   PRODUCTION BASELINE CHECK
========================================== */

function readLegacyBaseline() {

  const raw = fs.readFileSync(
    "/opt/render/project/data/users.json"
  );

  const hash = crypto
    .createHash("sha256")
    .update(raw)
    .digest("hex");

  ensure(

    hash ===
      "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4",

    "LEGACY_BASELINE_CHANGED"

  );

  return JSON.parse(raw.toString("utf8"));

}

async function auditAccounts(client, users) {

  const reader = createAccountReader(client);

  const uids = Object.keys(users);

  const profiles = await reader.getProfiles(uids);

  const wallets = await reader.getWallets(uids);

  const inventory = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM lsp_accounts.profiles

  `);

  let profileMismatches = 0;
  let walletMismatches = 0;
  let profileFieldsCompared = 0;
  let walletFieldsCompared = 0;

  for (const uid of uids) {

    const source = users[uid]?.profile;

    const target = profiles.get(uid);

    const wallet = wallets.get(uid);

    if (!source || !target) {

      profileMismatches++;

    } else {

      const expected = projectProfile(uid, source);

      for (const field of PROFILE_FIELDS) {

        profileFieldsCompared++;

        if (
          !Object.is(expected[field], target[field])
        ) {

          profileMismatches++;

        }

      }

    }

    if (!source || !wallet) {

      walletMismatches++;

      continue;

    }

    for (const [legacy, sql] of ASSETS) {

      const amount = source[legacy] ?? 0;

      ensure(
        Number.isSafeInteger(amount) &&
        amount >= 0,
        "INVALID_LEGACY_WALLET"
      );

      walletFieldsCompared++;

      if (String(amount) !== wallet[sql]) {

        walletMismatches++;

      }

    }

  }

  const sampleUid = uids[0];

  assert.deepEqual(

    await reader.getProfile(sampleUid),

    profiles.get(sampleUid) || null

  );

  assert.deepEqual(

    await reader.getWallet(sampleUid),

    wallets.get(sampleUid) || null

  );

  // Check that projection excludes credentials
  // and private financial fields.

  const safe = projectProfile("synthetic", {

    name: "Viewer",

    password: "synthetic-secret",

    securityCode: "synthetic-code",

    coins: 1000,

    role: "admin",

    trusted: {}

  });

  assert.deepEqual(safe, {

    uid: "synthetic",

    name: "Viewer"

  });

  return {

    legacyAccounts: uids.length,

    sqlAccounts: inventory.rows[0].total,

    profilesLoaded: profiles.size,

    walletsLoaded: wallets.size,

    profileFieldsCompared,

    walletFieldsCompared,

    profileMismatches,

    walletMismatches,

    sensitiveFieldsExcluded: true,

    passed:

      uids.length === inventory.rows[0].total &&

      profiles.size === uids.length &&

      wallets.size === uids.length &&

      profileMismatches === 0 &&

      walletMismatches === 0

  };

}


/* ==========================================
   MAINTENANCE GUARD
========================================== */

async function verifyMaintenance() {

  const authority = require(
    "./lsp-wallet-authority"
  ).status();

  ensure(

    authority.jsonAuthoritative === true &&

    authority.sqlAuthoritative === false &&

    authority.runtimeWriterEnabled === false,

    "UNSAFE_WALLET_AUTHORITY"

  );

  const response = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {
      signal: AbortSignal.timeout(5000)
    }

  );

  ensure(
    response.ok,
    "MAINTENANCE_GUARD_UNAVAILABLE"
  );

  const guard = await response.json();

  ensure(

    guard.mode ===
      "WALLET_MIGRATION_EXCLUSIVE",

    "EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

}


/* ==========================================
   CLI AUDIT
========================================== */

async function main() {

  const mode = process.argv[2];

  ensure(
    ["--production", "--lab"].includes(mode),
    "INVALID_AUDIT_MODE"
  );

  await verifyMaintenance();

  pass("MAINTENANCE_GUARD");

  const production = mode === "--production";

  let pool;
  let database;

  try {

    if (production) {

      const url = new URL(
        process.env.LSP_DATABASE_URL
      );

      ensure(

        url.hostname ===
          "dpg-dc60omt6e07s73cdusbg-a" &&

        url.pathname === "/livestreampro",

        "UNEXPECTED_PRODUCTION_DATABASE"

      );

      database = require("./lsp-database");

      pool = database.getPool();

    } else {

      pool = require(
        "./lsp-runtime-transaction"
      ).createLabPool();

    }

    const expectedDb = production

      ? "livestreampro"

      : "lsp_recovery_lab_v1";

    const report = await readOnly(

      pool,

      expectedDb,

      async client => {

        pass("READ_ONLY_DATABASE_VERIFIED");

        const runtime = await auditRuntime(client);

        let accounts = null;

        if (production) {

          const users = readLegacyBaseline();

          accounts = await auditAccounts(
            client,
            users
          );

          // Verify the baseline remains unchanged.

          readLegacyBaseline();

        }

        return {
          runtime,
          accounts
        };

      }

    );

    const runtimePassed = report.runtime.passed;

    const accountsPassed =
      !production || report.accounts?.passed;

    const nonEmptyLab = production || (

      report.runtime.inventory.operations > 0 &&

      report.runtime.inventory.ledger > 0 &&

      report.runtime.inventory.holds > 0

    );

    const passed =

      runtimePassed &&

      accountsPassed &&

      nonEmptyLab;

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      ...report,

      nonEmptyLabVerified:
        production ? null : nonEmptyLab,

      databaseModified: false,

      accountApiMigrated: false,

      cutoverReady: false,

      status: passed

        ? production

          ? "PASS_RUNTIME_INTEGRITY_PRODUCTION_V1"

          : "PASS_RUNTIME_INTEGRITY_DYNAMIC_LAB_V1"

        : "RUNTIME_RECONCILIATION_REQUIRED"

    }, null, 2));

    if (!passed) {

      process.exitCode = 1;

    }

  } finally {

    if (database) {

      await database.close();

    } else if (pool) {

      await pool.end();

    }

  }

}

module.exports = Object.freeze({

  VERSION,

  readOnly,

  auditRuntime,

  createAccountReader

});

if (require.main === module) {

  main().catch(error => {

    process.exitCode = 1;

    console.error(

      "[RUNTIME INTEGRITY] FAILED",

      error.code || error.name

    );

  });

}