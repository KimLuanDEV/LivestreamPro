"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.2

   WALLET DELTA REHEARSAL

   APPEND ONLY LEDGER
   COUNTER INTEGRITY
   ROLLBACK ONLY
========================================== */

const {
  isDeepStrictEqual: equal
} = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const registry = require("./lsp-migration-baseline");

const {
  readSource,
  readDatabase,
  verifyOpeningLedger,
  verifyTombstones,
  analyzeWalletDrift,
  amount,
  accountRef,
  sha256
} = require("./lsp-wallet-drift-audit");

const VERSION = "V3.0I.4C.3G.4B";

const counterAudit = require(
  "./lsp-wallet-counter-audit"
);

const SOURCE_HASH =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

/* ==========================================
   VERIFIED MANIFEST V5 BASELINE
========================================== */

const BASELINE =
  "29c3f08c34c1be248a5ef985abd67e8d647e7b80314223aea9886c9583f04101";

const LEGACY_BASELINE =
  registry.getBaseline(17, "PROFILE_DELTA");

const COUNTER_SCHEMA_BASELINE =
  "e2ca15f7bd2e3ab30a35529f230941563c25dca77fc9d7e42de900afea1e140d";

const {
  verifySchema
} = require("./lsp-wallet-counter-repository");

const REQUEST_ID =
  "migration-reconcile-v3-profile-delta";

const FIELDS = [
  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"
];

const COUNTER_FIELDS = [
  "coinDeposit",
  "coinSent",
  "coinReceived"
];


/* ==========================================
   APPROVED ACCOUNT DELTA SCOPE

   Values from verified financial audit.
   Never use account names for matching.
========================================== */

const EXPECTED = new Map([

  [
    "cdc566a358506cf309dec432ee989bbce4e18ef2abf2ffc28eac63ec6aaea9b0",
    [-127300n, 0n, 108000n, 0n]
  ],

  [
    "8239ce16726ea9fece7f2844666f4f66a194cb41bc210eb68cc6e3abaada5e2b",
    [100n, 0n, 0n, 0n]
  ],

  [
    "091f4e37943aeb579456183f16f6188aec5d3699a0307121099c39958e2cd3be",
    [0n, 0n, 100n, 200n]
  ],

  [
    "6897b69c88b6bb94ab8743d4e7449212edbaf5d1635679b40079ea4fb2b3ff73",
    [-2000n, 0n, 200n, 0n]
  ]

]);


/* ==========================================
   SAFE HELPERS
========================================== */

function ensure(condition, code) {
  if (!condition) {
    throw new Error(code);
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

function zero() {
  return Object.fromEntries(
    FIELDS.map(field => [field, 0n])
  );
}

function serialize(value) {
  return JSON.stringify(
    value,
    (_, item) =>
      typeof item === "bigint"
        ? item.toString()
        : item
  );
}


function fingerprintPlan(plan) {

  return sha256(

    serialize(

      plan.map(item => ({

        accountRef: item.accountRef,

        before: item.before,

        after: item.after,

        delta: item.delta

      })).sort((a, b) =>

        a.accountRef.localeCompare(
          b.accountRef
        )

      )

    )

  );
}


/* ==========================================
   GLOBAL MIGRATION LOCKS
========================================== */

/* ==========================================
   GLOBAL 18-TABLE MIGRATION LOCKS
========================================== */

async function acquireLocks(client) {

  const names = backup.manifestTables(5)
    .map(item => item[0]);

  ensure(

    names.length === 18 &&

    new Set(names).size === 18 &&

    names.includes(
      "lsp_wallet_stage.counter_audit"
    ) &&

    names.every(name =>
      /^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$/
        .test(name)
    ),

    "INVALID_TABLE_INVENTORY"

  );

  const identifiers = names.map(name =>
    name.split(".")
      .map(part => '"' + part + '"')
      .join(".")
  );

  await client.query(`

    LOCK TABLE ${identifiers.join(", ")}

    IN SHARE ROW EXCLUSIVE MODE

  `);

  for (const id of [303001, 303007]) {

    const result = await client.query(`

      SELECT pg_try_advisory_xact_lock(
        $1::bigint
      ) AS locked

    `, [id]);

    ensure(
      result.rows[0].locked === true,
      "WALLET_MIGRATION_LOCK_BUSY"
    );

  }

  pass("GLOBAL_18_TABLE_WRITE_LOCKS");

}

/* ==========================================
   BUILD EXACT WALLET DELTA PLAN
========================================== */

function buildPlan(source, pg) {

  const plan = [];

  const totals = zero();

  const seen = new Set();

  for (const [uid, current] of source.accounts) {

    const previous = pg.wallets.get(uid);

    ensure(
      previous,
      "WALLET_NOT_FOUND"
    );

    const delta = Object.fromEntries(
      FIELDS.map(field => [
        field,
        current.wallet[field] - previous[field]
      ])
    );

    if (
      FIELDS.every(field => delta[field] === 0n)
    ) {
      continue;
    }

    const ref = accountRef(uid);

    ensure(
      EXPECTED.has(ref) &&
      !seen.has(ref),

      "UNAPPROVED_WALLET_ACCOUNT"
    );

    ensure(

      equal(
        FIELDS.map(field => delta[field]),
        EXPECTED.get(ref)
      ),

      "UNAPPROVED_WALLET_DELTA"
    );

    seen.add(ref);

    const profilePatch = Object.fromEntries(

      FIELDS
        .filter(field => delta[field] !== 0n)
        .map(field => [
          field,
          current.profile[field]
        ])

    );

    plan.push({

      uid,

      accountRef: ref,

      before: previous,

      after: current.wallet,

      delta,

      profilePatch

    });

    for (const field of FIELDS) {
      totals[field] += delta[field];
    }
  }

  ensure(
    plan.length === 4 &&
    seen.size === EXPECTED.size,

    "WALLET_SCOPE_CHANGED"
  );

  ensure(

    equal(totals, {

      coins: -129200n,

      coinDeposit: 0n,

      coinSent: 108300n,

      coinReceived: 200n

    }),

    "WALLET_TOTAL_DELTA_CHANGED"
  );

  pass("APPROVED_WALLET_DELTA_SCOPE");

  return {
    plan,
    totals
  };
}


/* ==========================================
   PROTECT ORIGINAL DATA
========================================== */

async function protectedFingerprint(client) {

  const result = await client.query(`

    SELECT

      (
        SELECT encode(
          pg_catalog.sha256(
            convert_to(
              COALESCE(
                jsonb_agg(

                  (to_jsonb(a) - 'profile_data')

                  || jsonb_build_object(
                    'profile_data',

                    a.profile_data -
                    ARRAY[
                      'coins',
                      'coinDeposit',
                      'coinSent',
                      'coinReceived'
                    ]::text[]
                  )

                  ORDER BY uid COLLATE "C"
                ),
                '[]'::jsonb
              )::text,
              'UTF8'
            )
          ),
          'hex'
        )
        FROM lsp_migration.accounts a
      ) AS accounts,

      (
        SELECT encode(
          pg_catalog.sha256(
            convert_to(
              COALESCE(
                jsonb_agg(
                  to_jsonb(w) -
                  ARRAY[
                    'coins',
                    'coin_deposit',
                    'coin_sent',
                    'coin_received',
                    'updated_at'
                  ]::text[]
                  ORDER BY uid COLLATE "C"
                ),
                '[]'::jsonb
              )::text,
              'UTF8'
            )
          ),
          'hex'
        )
        FROM lsp_wallet_stage.wallets w
      ) AS wallet_structure,

      (
        SELECT encode(
          pg_catalog.sha256(
            convert_to(
              COALESCE(
                jsonb_agg(
                  to_jsonb(l)
                  ORDER BY
                    uid COLLATE "C",
                    request_id COLLATE "C"
                ),
                '[]'::jsonb
              )::text,
              'UTF8'
            )
          ),
          'hex'
        )
        FROM lsp_wallet_stage.ledger l
        WHERE kind = 'opening'
      ) AS opening_ledger

  `);

  return result.rows[0];
}


/* ==========================================
   TEMPORARY COUNTER AUDIT

   Not a persistent financial audit table.
   Automatically removed after transaction.
========================================== */

async function createCounterAudit(client) {

  await client.query(`

    CREATE TEMP TABLE lsp_wallet_counter_rehearsal (

      uid TEXT NOT NULL,

      field TEXT NOT NULL CHECK (
        field IN (
          'coinDeposit',
          'coinSent',
          'coinReceived'
        )
      ),

      before_value BIGINT NOT NULL,

      after_value BIGINT NOT NULL,

      delta BIGINT NOT NULL,

      CHECK (
        before_value BETWEEN
          0 AND 9007199254740991
      ),

      CHECK (
        after_value BETWEEN
          0 AND 9007199254740991
      ),

      CHECK (
        delta <> 0 AND
        after_value - before_value = delta
      ),

      PRIMARY KEY (uid, field)

    ) ON COMMIT DROP

  `);

  pass("TEMPORARY_COUNTER_AUDIT_CREATED");
}


/* ==========================================
   APPLY TEST DELTA
========================================== */

async function updateWallets(client, plan) {

  const counts = {
    stagingAccounts: 0,
    wallets: 0,
    coinAdjustments: 0,
    counterAuditRecords: 0
  };

  for (const item of plan) {

    const updatedAccount =
      await client.query(`

        UPDATE lsp_migration.accounts

        SET profile_data =
          profile_data || $2::jsonb

        WHERE uid = $1

      `, [
        item.uid,
        JSON.stringify(item.profilePatch)
      ]);

    ensure(
      updatedAccount.rowCount === 1,
      "STAGING_ACCOUNT_UPDATE_FAILED"
    );

    counts.stagingAccounts++;


    const updatedWallet =
      await client.query(`

        UPDATE lsp_wallet_stage.wallets

        SET
          coins = $2::bigint,
          coin_deposit = $3::bigint,
          coin_sent = $4::bigint,
          coin_received = $5::bigint,
          updated_at = transaction_timestamp()

        WHERE uid = $1

          AND coins = $6::bigint
          AND coin_deposit = $7::bigint
          AND coin_sent = $8::bigint
          AND coin_received = $9::bigint

      `, [

        item.uid,

        ...FIELDS.map(
          field => item.after[field].toString()
        ),

        ...FIELDS.map(
          field => item.before[field].toString()
        )

      ]);

    ensure(
      updatedWallet.rowCount === 1,
      "WALLET_COMPARE_AND_UPDATE_FAILED"
    );

    counts.wallets++;


    /* Append adjustment; never modify opening. */

    if (item.delta.coins !== 0n) {

      const ledger = await client.query(`

        INSERT INTO lsp_wallet_stage.ledger (

          uid,
          request_id,
          kind,
          delta,
          balance_before,
          balance_after

        ) VALUES (

          $1,
          $2,
          'adjustment',
          $3::bigint,
          $4::bigint,
          $5::bigint

        )

      `, [

        item.uid,

        REQUEST_ID,

        item.delta.coins.toString(),

        item.before.coins.toString(),

        item.after.coins.toString()

      ]);

      ensure(
        ledger.rowCount === 1,
        "WALLET_LEDGER_APPEND_FAILED"
      );

      counts.coinAdjustments++;
    }


    /* Independently audit financial counters. */

    for (const field of COUNTER_FIELDS) {

      if (item.delta[field] === 0n) continue;

      const result = await client.query(`

        INSERT INTO
          pg_temp.lsp_wallet_counter_rehearsal (

            uid,
            field,
            before_value,
            after_value,
            delta

          ) VALUES (

            $1,
            $2,
            $3::bigint,
            $4::bigint,
            $5::bigint

          )

      `, [

        item.uid,

        field,

        item.before[field].toString(),

        item.after[field].toString(),

        item.delta[field].toString()

      ]);

      ensure(
        result.rowCount === 1,
        "COUNTER_AUDIT_INSERT_FAILED"
      );

      counts.counterAuditRecords++;
    }
  }

  ensure(

    equal(counts, {

      stagingAccounts: 4,

      wallets: 4,

      coinAdjustments: 3,

      counterAuditRecords: 4

    }),

    "WALLET_UPDATE_COUNT_MISMATCH"
  );

  pass("CONTROLLED_WALLET_DELTA_APPLIED");

  return counts;
}


/* ==========================================
   VERIFY ALL 47 WALLET BALANCES
========================================== */

async function verifyWallets(client, source) {

  const result = await client.query(`

    SELECT

      w.uid,

      w.coins::text AS coins,

      w.coin_deposit::text AS "coinDeposit",

      w.coin_sent::text AS "coinSent",

      w.coin_received::text AS "coinReceived",

      a.profile_data

    FROM lsp_wallet_stage.wallets w

    JOIN lsp_migration.accounts a
      ON a.uid = w.uid

    ORDER BY w.uid COLLATE "C"

  `);

  ensure(
    result.rows.length === source.accounts.size,

    "POST_SYNC_WALLET_INVENTORY_MISMATCH"
  );

  const totals = zero();

  for (const row of result.rows) {

    const expected = source.accounts.get(row.uid);

    ensure(
      expected,
      "POST_SYNC_WALLET_UID_MISMATCH"
    );

    for (const field of FIELDS) {

      const value = amount(row[field]);

      const stagingValue =
        amount(row.profile_data[field]);

      ensure(

        value === expected.wallet[field] &&

        stagingValue === expected.wallet[field],

        "POST_SYNC_WALLET_BALANCE_MISMATCH"
      );

      totals[field] += value;
    }
  }

  ensure(

    equal(totals, {

      coins: 20640301n,

      coinDeposit: 19681289n,

      coinSent: 184940929n,

      coinReceived: 38648282n

    }),

    "POST_SYNC_WALLET_TOTAL_MISMATCH"
  );

  pass("EXACT_47_WALLET_RECONCILIATION");

  return totals;
}


/* ==========================================
   VERIFY LEDGER CHAIN
========================================== */

async function verifyLedger(client, source, plan) {

  const result = await client.query(`

    SELECT

      uid,

      request_id,

      kind,

      delta::text AS delta,

      balance_before::text AS balance_before,

      balance_after::text AS balance_after

    FROM lsp_wallet_stage.ledger

    ORDER BY uid COLLATE "C"

  `);

  ensure(
    result.rows.length === 50,
    "LEDGER_RECORD_COUNT_MISMATCH"
  );

  const openings = new Map();

  const adjustments = new Map();

  const approved = new Map(
    plan.map(item => [item.uid, item])
  );

  for (const row of result.rows) {

    const target =
      source.accounts.get(row.uid);

    ensure(
      target,
      "ORPHAN_LEDGER_RECORD"
    );

    const before = amount(row.balance_before);

    const after = amount(row.balance_after);

    const delta = BigInt(row.delta);

    ensure(
      after - before === delta,

      "LEDGER_ARITHMETIC_MISMATCH"
    );

    if (row.kind === "opening") {

      ensure(

        row.request_id === "opening-v3" &&
        before === 0n &&
        !openings.has(row.uid),

        "INVALID_OPENING_LEDGER"
      );

      openings.set(row.uid, after);

    } else {

      const item = approved.get(row.uid);

      ensure(

        item &&

        row.kind === "adjustment" &&

        row.request_id === REQUEST_ID &&

        !adjustments.has(row.uid) &&

        delta !== 0n &&

        delta === item.delta.coins &&

        before === item.before.coins &&

        after === item.after.coins,

        "INVALID_RECONCILIATION_LEDGER"
      );

      adjustments.set(row.uid, {

        before,
        after,
        delta

      });
    }
  }

  ensure(
    openings.size === 47 &&
    adjustments.size === 3,

    "LEDGER_INVENTORY_MISMATCH"
  );

  let openingTotal = 0n;

  let adjustmentTotal = 0n;

  let closingTotal = 0n;

  for (const [uid, account] of source.accounts) {

    ensure(
      openings.has(uid),
      "MISSING_OPENING_LEDGER"
    );

    const opening = openings.get(uid);

    const adjustment = adjustments.get(uid);

    if (adjustment) {
      ensure(
        adjustment.before === opening,
        "LEDGER_CHAIN_DISCONTINUITY"
      );
    }

    const closing = opening +
      (adjustment?.delta ?? 0n);

    ensure(

      closing === account.wallet.coins,

      "LEDGER_CLOSING_BALANCE_MISMATCH"
    );

    openingTotal += opening;

    adjustmentTotal += adjustment?.delta ?? 0n;

    closingTotal += closing;
  }

  ensure(

    openingTotal === 20769501n &&

    adjustmentTotal === -129200n &&

    closingTotal === 20640301n,

    "LEDGER_TOTAL_RECONCILIATION_FAILED"
  );

  pass("ALL_47_LEDGER_CHAINS_VERIFIED");

  return {

    openingRecords: openings.size,

    adjustmentRecords: adjustments.size,

    totalRecords: result.rows.length,

    openingTotal,

    adjustmentTotal,

    closingTotal

  };
}


/* ==========================================
   VERIFY COUNTER AUDIT RECORDS
========================================== */

async function verifyCounters(client, plan) {

  const result = await client.query(`

    SELECT

      uid,

      field,

      before_value::text AS before_value,

      after_value::text AS after_value,

      delta::text AS delta

    FROM pg_temp.lsp_wallet_counter_rehearsal

  `);

  const expected = new Map();

  for (const item of plan) {
    for (const field of COUNTER_FIELDS) {

      if (item.delta[field] === 0n) continue;

      expected.set(
        JSON.stringify([item.uid, field]),
        {
          before: item.before[field],
          after: item.after[field],
          delta: item.delta[field]
        }
      );
    }
  }

  ensure(
    result.rows.length === 4 &&
    expected.size === 4,

    "COUNTER_AUDIT_COUNT_MISMATCH"
  );

  const totals = zero();

  for (const row of result.rows) {

    const key =
      JSON.stringify([row.uid, row.field]);

    const entry = expected.get(key);

    ensure(
      entry &&
      entry.before === amount(row.before_value) &&
      entry.after === amount(row.after_value) &&
      entry.delta === BigInt(row.delta),

      "COUNTER_AUDIT_MISMATCH"
    );

    expected.delete(key);

    totals[row.field] += entry.delta;
  }

  ensure(

    expected.size === 0 &&

    equal(totals, {

      coins: 0n,

      coinDeposit: 0n,

      coinSent: 108300n,

      coinReceived: 200n

    }),

    "COUNTER_TOTAL_MISMATCH"
  );

  pass("EXACT_COUNTER_RECONCILIATION");

  return totals;
}


/* ==========================================
   PROTECT OTHER 14 DATABASE TABLES
========================================== */

/* ==========================================
   VERIFY EXACT 4-TABLE CHANGE SCOPE
   PROTECT REMAINING 14 TABLES
========================================== */

function verifyOtherTables(before, after) {

  const expectedChanges = new Map([

    ["lsp_migration.accounts", 0],

    ["lsp_wallet_stage.wallets", 0],

    ["lsp_wallet_stage.ledger", 3],

    ["lsp_wallet_stage.counter_audit", 4]

  ]);

  ensure(

    before.tables.length === 18 &&
    after.tables.length === 18,

    "WALLET_MANIFEST_INVENTORY_CHANGED"

  );

  const changed = new Set();

  for (let i = 0; i < 18; i++) {

    const a = before.tables[i];

    const b = after.tables[i];

    ensure(
      a.name === b.name,
      "TABLE_ORDER_CHANGED"
    );

    const expectedRecords =

      a.records +
      (expectedChanges.get(a.name) ?? 0);

    ensure(
      b.records === expectedRecords,
      "UNEXPECTED_TABLE_RECORD_COUNT"
    );

    if (!equal(a, b)) {

      ensure(
        expectedChanges.has(a.name),
        "UNAPPROVED_TABLE_MODIFICATION"
      );

      changed.add(a.name);

    }

  }

  ensure(

    changed.size === 4 &&

    [...expectedChanges.keys()].every(
      name => changed.has(name)
    ),

    "UNEXPECTED_CHANGED_TABLE_SCOPE"

  );

  pass("EXACT_4_TABLE_CHANGE_SCOPE");

  pass("OTHER_14_TABLES_UNCHANGED");

}
/* ==========================================
   MAIN REHEARSAL
========================================== */

/* ==========================================
   TRANSACTION CONFIGURATION
========================================== */

async function configureTransaction(client) {

  await client.query(
    "SET LOCAL statement_timeout = '30s'"
  );

  await client.query(
    "SET LOCAL lock_timeout = '3s'"
  );

  await client.query(
    "SET LOCAL TIME ZONE 'UTC'"
  );

}


/* ==========================================
   COUNTER SCHEMA BASELINE GUARD
========================================== */

async function verifyCounterSchema(client) {

  const fingerprint =
    await verifySchema(client);

  ensure(
    fingerprint === COUNTER_SCHEMA_BASELINE,
    "COUNTER_SCHEMA_BASELINE_CHANGED"
  );

  pass("COUNTER_SCHEMA_BASELINE_VERIFIED");

}


/* ==========================================
   WALLET TRIGGER AND RULE GUARD
========================================== */

async function verifyWriteGuards(client) {

  const result = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::integer

        FROM pg_trigger

        WHERE NOT tgisinternal

          AND tgrelid IN (

            'lsp_migration.accounts'::regclass,

            'lsp_wallet_stage.wallets'::regclass,

            'lsp_wallet_stage.ledger'::regclass,

            'lsp_wallet_stage.counter_audit'::regclass

          )

      ) AS triggers,

      (

        SELECT COUNT(*)::integer

        FROM pg_rewrite

        WHERE ev_class IN (

          'lsp_migration.accounts'::regclass,

          'lsp_wallet_stage.wallets'::regclass,

          'lsp_wallet_stage.ledger'::regclass,

          'lsp_wallet_stage.counter_audit'::regclass

        )

      ) AS rules

  `);

  ensure(

    result.rows[0].triggers === 0 &&
    result.rows[0].rules === 0,

    "UNREVIEWED_FINANCIAL_WRITE_HOOKS"

  );

  pass("WALLET_TRIGGER_AND_RULE_GUARD");

}


/* ==========================================
   LIVESTREAM PRO V3.0I.4C.3G.4B

   18-TABLE ATOMIC WALLET REHEARSAL

   NEVER COMMIT
========================================== */

async function main() {

  let client;
  let transaction = false;

  console.log(
    "[LSP WALLET DELTA " + VERSION + "] START"
  );

  try {

    ensure(
      process.argv[2] === "--rehearse",
      "REHEARSAL_ONLY_MODE"
    );

    ensure(

      registry.ACTIVE_REVISION ===
        "PROFILE_DELTA" &&

      backup.minimumManifest() === 5 &&

      backup.CURRENT_MANIFEST === 5,

      "INVALID_WALLET_BASELINE_REVISION"

    );

    pass("MANIFEST_V5_REQUIRED");


    const source = readSource();

    ensure(

      source.digest === SOURCE_HASH &&

      source.accounts.size === 47,

      "WALLET_SOURCE_CHANGED_REAUDIT_REQUIRED"

    );

    pass("APPROVED_SOURCE_SNAPSHOT");

    await db.healthCheck();

    client = await db.getPool().connect();


    /* ======================================
       BEGIN ATOMIC REHEARSAL
    ====================================== */

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ WRITE"

    );

    transaction = true;

    await configureTransaction(client);

    await acquireLocks(client);

    const before =
      await backup.fingerprint(client, 5);

    ensure(

      before.tables.length === 18 &&

      before.databaseFingerprint === BASELINE,

      "WALLET_BASELINE_MISMATCH"

    );

    pass("ORIGINAL_18_TABLE_BASELINE");


    ensure(

      sha256(
        JSON.stringify(
          before.tables.slice(0, 17)
        )
      ) === LEGACY_BASELINE,

      "LEGACY_17_TABLE_BASELINE_CHANGED"

    );

    pass("LEGACY_17_TABLE_BASELINE_VERIFIED");


    await verifyWriteGuards(client);

    await verifyCounterSchema(client);

    await counterAudit.assertTableEmpty(client);


    /* ======================================
       ORIGINAL FINANCIAL STATE
    ====================================== */

    const pg = await readDatabase(client);

    verifyOpeningLedger(source, pg);

    await verifyTombstones(client);

    const drift =
      analyzeWalletDrift(source, pg);

    ensure(

      drift.accounts === 47 &&

      drift.mismatchedAccounts === 4,

      "WALLET_DRIFT_SCOPE_CHANGED"

    );

    const approved = buildPlan(source, pg);

    const planHash =
      fingerprintPlan(approved.plan);

    const context = {

      mode: "REHEARSAL_ONLY",

      sourceHash: source.digest,

      planHash,

      baseline: BASELINE

    };

    // Validate source, exact plan and baseline
    // before any financial test writes.

    counterAudit.validatePlan(context);

    pass("PINNED_FINANCIAL_PLAN_VERIFIED");


    const protectedBefore =
      await protectedFingerprint(client);


    /* ======================================
       APPLY ALL TRIAL FINANCIAL CHANGES
    ====================================== */

    await createCounterAudit(client);

    const counts = await updateWallets(
      client,
      approved.plan
    );


    const persistentCounterAudit =

      await counterAudit.rehearse(
        client,
        context
      );

    ensure(

      persistentCounterAudit.recordsVerified === 4 &&

      persistentCounterAudit.testsPassed === 8,

      "COUNTER_REHEARSAL_INCOMPLETE"

    );

    pass("ATOMIC_FINANCIAL_WRITES_REHEARSED");


    /* ======================================
       VERIFY COMPLETE FINANCIAL TRANSACTION
    ====================================== */

    const totals =
      await verifyWallets(client, source);

    const ledger = await verifyLedger(
      client,
      source,
      approved.plan
    );

    const counters = await verifyCounters(
      client,
      approved.plan
    );

    const protectedAfter =
      await protectedFingerprint(client);

    ensure(

      equal(protectedBefore, protectedAfter),

      "PROTECTED_FINANCIAL_DATA_CHANGED"

    );

    pass("ORIGINAL_OPENING_LEDGER_PRESERVED");

    pass("NON_WALLET_ACCOUNT_FIELDS_UNCHANGED");

    await verifyTombstones(client);

    await verifyCounterSchema(client);


    /* ======================================
       VERIFY ALL 18 TABLES
    ====================================== */

    const after =
      await backup.fingerprint(client, 5);

    verifyOtherTables(before, after);

    ensure(

      after.databaseFingerprint ===

        persistentCounterAudit
          .trialDatabaseFingerprint,

      "ATOMIC_TRIAL_FINGERPRINT_MISMATCH"

    );

    pass("ATOMIC_18_TABLE_FINGERPRINT_VERIFIED");


    ensure(

      readSource().digest === source.digest,

      "WALLET_SOURCE_CHANGED"

    );

    pass("WALLET_SOURCE_STABILITY");


    /* ======================================
       ROLLBACK ALL TRIAL WRITES

       NEVER COMMIT
    ====================================== */

    await client.query("ROLLBACK");

    transaction = false;

    pass("ATOMIC_WALLET_TRANSACTION_ROLLED_BACK");


    /* ======================================
       VERIFY PERSISTED DATABASE STATE
    ====================================== */

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    transaction = true;

    await configureTransaction(client);

    const persisted =
      await backup.fingerprint(client, 5);

    ensure(

      persisted.tables.length === 18 &&

      persisted.databaseFingerprint === BASELINE &&

      equal(persisted.tables, before.tables),

      "WALLET_ROLLBACK_VERIFICATION_FAILED"

    );

    pass("ALL_18_PERSISTED_TABLES_VERIFIED");


    await verifyCounterSchema(client);

    await counterAudit.assertTableEmpty(client);


    const cleanup = await client.query(`

      SELECT

        to_regclass(

          'pg_temp.lsp_wallet_counter_rehearsal'

        ) IS NULL AS temporary_removed,

        to_regclass(

          'lsp_wallet_stage.counter_audit'

        ) IS NOT NULL AS persistent_exists

    `);

    ensure(

      cleanup.rows[0].temporary_removed === true &&

      cleanup.rows[0].persistent_exists === true,

      "COUNTER_REHEARSAL_CLEANUP_FAILED"

    );

    pass("TEMPORARY_COUNTER_AUDIT_REMOVED");

    pass("PERSISTENT_COUNTER_SCHEMA_PRESERVED");

    pass("ALL_TRIAL_COUNTER_RECORDS_REMOVED");


    const original =
      await readDatabase(client);

    verifyOpeningLedger(source, original);

    await verifyTombstones(client);

    await client.query("ROLLBACK");

    transaction = false;

    pass("PERSISTED_FINANCIAL_STATE_VERIFIED");


    ensure(

      readSource().digest === source.digest,

      "WALLET_SOURCE_CHANGED_AFTER_ROLLBACK"

    );

    pass("SOURCE_STABLE_AFTER_ROLLBACK");


    /* ======================================
       FINAL SAFE REPORT
    ====================================== */

    console.log(
      "\n[ATOMIC WALLET REHEARSAL REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      mode: "REHEARSAL_ONLY",

      authoritativeSource: "users.json",

      manifestVersion: 5,

      tablesVerified: 18,

      sourceSnapshotSha256: source.digest,

      adjustmentPlanSha256: planHash,

      originalDatabaseFingerprint: BASELINE,

      trialDatabaseFingerprint:
        after.databaseFingerprint,

      persistedDatabaseFingerprint:
        persisted.databaseFingerprint,

      walletsCompared: 47,

      affectedWallets: approved.plan.length,

      counts: {

        ...counts,

        persistentCounterRecords:
          persistentCounterAudit.recordsVerified

      },

      netDelta: approved.totals,

      reconciledTotals: totals,

      ledger,

      counterDelta: counters,

      persistentCounterAudit: {

        ...persistentCounterAudit,

        recordsRolledBack: true,

        outerRollbackRequired: false

      },

      atomicTransactionVerified: true,

      exactFourTableScopeVerified: true,

      other14TablesUnchanged: true,

      openingLedgerPreserved: true,

      nonWalletAccountFieldsUnchanged: true,

      persistentCounterSchemaPreserved: true,

      persistentCounterRecordsAfterRollback: 0,

      temporaryTableRemoved: true,

      all18OriginalTablesPreserved: true,

      financialCauseVerified: false,

      transactionCoverageComplete: false,

      financialApprovalGranted: false,

      financialCommitAllowed: false,

      legacyTransactionHistorySynchronized: false,

      sourceStable: true,

      tombstoneConflicts: 0,

      rehearsalRolledBack: true,

      synchronizationCommitted: false,

      databaseRowsModified: false,

      jsonFilesModified: false,

      productionCutover: false,

      status: "PASS_ATOMIC_WALLET_REHEARSAL_V18"

    }, (_, value) =>

      typeof value === "bigint"
        ? value.toString()
        : value

    , 2));

  } catch (error) {

    process.exitCode = 1;

    const code = String(
      error?.code ||
      error?.message ||
      "ATOMIC_WALLET_REHEARSAL_FAILED"
    );

    console.error(

      "[WALLET DELTA] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)
        ? code
        : "ATOMIC_WALLET_REHEARSAL_FAILED"

    );

  } finally {

    if (client) {

      if (transaction) {

        try {

          await client.query("ROLLBACK");

        } catch {

          console.error(
            "[WALLET DELTA] ROLLBACK_UNCONFIRMED"
          );

        }

      }

      client.release(true);

    }

    await db.close();

    console.log(
      "[LSP DATABASE] POOL CLOSED"
    );

  }

}


/* ==========================================
   SHARED WALLET TRANSACTION FUNCTIONS
========================================== */

module.exports = Object.freeze({

  VERSION,

  buildPlan,

  fingerprintPlan,

  protectedFingerprint,

  createCounterAudit,

  updateWallets,

  verifyWallets,

  verifyLedger,

  verifyCounters,

  verifyOtherTables,

  configureTransaction,

  verifyCounterSchema,

  verifyWriteGuards,

  acquireLocks

});


if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(
      "[WALLET DELTA] FATAL_ERROR"
    );

  });

}