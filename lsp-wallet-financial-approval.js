"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4A

   FINANCIAL APPROVAL PREFLIGHT

   READ ONLY
   NO WALLET COMMIT
   NO FINANCIAL RECORD IMPORT
========================================== */

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  readSource,
  accountRef
} = require("./lsp-wallet-drift-audit");

const VERSION = "V3.0I.4C.3G.4A";

const SOURCE_HASH =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const DATABASE_BASELINE =
  "29c3f08c34c1be248a5ef985abd67e8d647e7b80314223aea9886c9583f04101";

const FIELDS = [
  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"
];


/* ==========================================
   EXPECTED WALLET DELTAS

   Account identifiers are hashed.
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

const EXPECTED_NET = [
  -129200n,
  0n,
  108300n,
  200n
];

const EXPECTED_TOTALS = [
  20640301n,
  19681289n,
  184940929n,
  38648282n
];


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

function amount(value) {

  ensure(
    typeof value === "bigint" ||
    (
      typeof value === "number" &&
      Number.isSafeInteger(value)
    ) ||
    (
      typeof value === "string" &&
      /^[0-9]+$/.test(value)
    ),

    "INVALID_WALLET_AMOUNT"
  );

  const result = BigInt(value);

  ensure(

    result >= 0n &&
    result <= 9007199254740991n,

    "WALLET_AMOUNT_OUT_OF_RANGE"

  );

  return result;
}

function sameAmounts(a, b) {

  return (

    a.length === b.length &&

    a.every((value, index) =>
      value === b[index]
    )

  );

}

function reportAmounts(values) {

  return Object.fromEntries(

    FIELDS.map((field, index) => [

      field,

      String(values[index])

    ])

  );

}


/* ==========================================
   FINANCIAL PREFLIGHT
========================================== */

async function main() {

  let client;

  try {

    ensure(
      process.argv[2] === "--preflight",
      "INVALID_FINANCIAL_APPROVAL_COMMAND"
    );

    ensure(

      backup.minimumManifest() === 5 &&

      backup.CURRENT_MANIFEST === 5,

      "MANIFEST_V5_REQUIRED"

    );

    pass("MANIFEST_V5_REQUIRED");

    const source = readSource();

    ensure(

      source.digest === SOURCE_HASH &&

      source.accounts.size === 47,

      "FINANCIAL_SOURCE_CHANGED"

    );

    pass("PINNED_FINANCIAL_SOURCE");


    client = await db.getPool().connect();

    await client.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const integrity =
      await backup.fingerprint(client, 5);

    ensure(

      integrity.tables.length === 18 &&

      integrity.databaseFingerprint ===
        DATABASE_BASELINE,

      "FINANCIAL_BASELINE_MISMATCH"

    );

    pass("PINNED_18_TABLE_BASELINE");


    const result = await client.query(`

      SELECT

        uid,

        coins::text AS coins,

        coin_deposit::text
          AS "coinDeposit",

        coin_sent::text
          AS "coinSent",

        coin_received::text
          AS "coinReceived"

      FROM lsp_wallet_stage.wallets

      ORDER BY uid COLLATE "C"

      LIMIT 48

    `);

    ensure(
      result.rows.length === 47,
      "WALLET_COUNT_MISMATCH"
    );

    const seen = new Set();

    const affected = new Set();

    const net = [0n, 0n, 0n, 0n];

    const totals = [0n, 0n, 0n, 0n];

    const plan = [];

    let coinAdjustments = 0;
    let counterRecords = 0;


    for (const row of result.rows) {

      ensure(

        !seen.has(row.uid) &&

        source.accounts.has(row.uid),

        "WALLET_ACCOUNT_MISMATCH"

      );

      seen.add(row.uid);

      const legacy =
        source.accounts.get(row.uid).wallet;

      ensure(
        legacy && typeof legacy === "object",
        "SOURCE_WALLET_MISSING"
      );

      const before = FIELDS.map(
        field => amount(row[field])
      );

      const after = FIELDS.map(
        field => amount(legacy[field])
      );

      const delta = after.map(
        (value, index) =>
          value - before[index]
      );

      for (let i = 0; i < FIELDS.length; i++) {

        net[i] += delta[i];

        totals[i] += after[i];

      }

      if (delta.every(value => value === 0n)) {
        continue;
      }

      const ref = accountRef(row.uid);

      ensure(

        EXPECTED.has(ref) &&

        sameAmounts(
          delta,
          EXPECTED.get(ref)
        ),

        "UNAPPROVED_WALLET_DELTA"

      );

      affected.add(ref);

      if (delta[0] !== 0n) {
        coinAdjustments++;
      }

      counterRecords += delta
        .slice(1)
        .filter(value => value !== 0n)
        .length;

      plan.push({

        accountRef: ref,

        before: reportAmounts(before),

        after: reportAmounts(after),

        delta: reportAmounts(delta)

      });

    }


    ensure(

      seen.size === source.accounts.size,

      "WALLET_COVERAGE_MISMATCH"

    );

    pass("ALL_47_WALLETS_COMPARED");


    ensure(

      affected.size === EXPECTED.size &&

      [...EXPECTED.keys()].every(
        ref => affected.has(ref)
      ),

      "EXPECTED_WALLET_SCOPE_MISMATCH"

    );

    pass("EXACT_4_WALLET_DELTA_SCOPE");


    ensure(

      sameAmounts(net, EXPECTED_NET) &&

      sameAmounts(totals, EXPECTED_TOTALS),

      "FINANCIAL_TOTALS_MISMATCH"

    );

    pass("EXACT_FINANCIAL_TOTALS");


    ensure(

      coinAdjustments === 3 &&

      counterRecords === 4,

      "FINANCIAL_RECORD_COUNT_MISMATCH"

    );

    pass("EXPECTED_FINANCIAL_RECORD_COUNTS");


    const ledger = await client.query(`

      SELECT

        COUNT(*)::integer AS total,

        COUNT(*) FILTER (
          WHERE kind = 'opening'
        )::integer AS opening,

        COUNT(*) FILTER (
          WHERE kind <> 'opening'
        )::integer AS adjustments

      FROM lsp_wallet_stage.ledger

    `);

    ensure(

      ledger.rows[0].total === 47 &&

      ledger.rows[0].opening === 47 &&

      ledger.rows[0].adjustments === 0,

      "OPENING_LEDGER_CHANGED"

    );

    pass("ORIGINAL_OPENING_LEDGER");


    const counters = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM lsp_wallet_stage.counter_audit

    `);

    ensure(

      counters.rows[0].total === 0,

      "COUNTER_REPOSITORY_NOT_EMPTY"

    );

    pass("EMPTY_COUNTER_REPOSITORY");


    ensure(

      readSource().digest === SOURCE_HASH,

      "FINANCIAL_SOURCE_CHANGED"

    );

    pass("FINANCIAL_SOURCE_STABILITY");

    await client.query("ROLLBACK");

    pass("READ_ONLY_TRANSACTION_CLOSED");


    console.log(
      "\n[FINANCIAL APPROVAL PREFLIGHT REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      authoritativeSource: "users.json",

      manifestVersion: 5,

      tablesVerified: 18,

      databaseFingerprint:
        DATABASE_BASELINE,

      sourceSnapshotSha256:
        SOURCE_HASH,

      walletsCompared: seen.size,

      affectedWallets: affected.size,

      proposedCoinAdjustments:
        coinAdjustments,

      proposedCounterRecords:
        counterRecords,

      netDelta: reportAmounts(net),

      reconciledTotals:
        reportAmounts(totals),

      plan,

      exactWalletScopeVerified: true,

      snapshotReconciliationVerified: true,

      financialCauseVerified: false,

      transactionCoverageComplete: false,

      financialApprovalGranted: false,

      financialCommitAllowed: false,

      databaseRowsModified: false,

      jsonFilesModified: false,

      productionCutover: false,

      status:
        "PASS_FINANCIAL_APPROVAL_PREFLIGHT"

    }, null, 2));

  } catch (error) {

    process.exitCode = 1;

    const code = String(
      error.code || error.message || ""
    );

    console.error(

      "[FINANCIAL APPROVAL] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "FINANCIAL_PREFLIGHT_FAILED"

    );

  } finally {

    if (client) {

      try {
        await client.query("ROLLBACK");
      } catch {}

      client.release(true);

    }

    await db.close();

  }

}


if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(
      "[FINANCIAL APPROVAL] FATAL_ERROR"
    );

  });

}