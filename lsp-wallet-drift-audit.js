"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.1

   WALLET FINANCIAL DRIFT AUDIT

   READ ONLY
   BIGINT ACCOUNTING
   NO BALANCE OVERWRITE
   NO LEDGER MODIFICATION
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");

const {
  isDeepStrictEqual: equal,
  TextDecoder
} = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const registry = require("./lsp-migration-baseline");

const VERSION = "V3.0I.4C.3G.1";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MAX_ACCOUNTS = 5000;
const MAX_BYTES = 16 * 1024 * 1024;

const MAX_SAFE =
  BigInt(Number.MAX_SAFE_INTEGER);

const WALLET_FIELDS = [
  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"
];

const ROOT_HISTORY_FIELDS = [
  "transferHistory",
  "transferRequests",
  "dtpHistory",
  "timeRaceHistory",
  "rpsHistory",
  "wheel8DoubleOffer",
  "spiritBeasts",
  "withdrawRefundRecords"
];

const PROFILE_HISTORY_FIELDS = [
  "liveGiftHistory",
  "depositLogs",
  "adminLogs",
  "diamondConversionHistory",
  "withdrawHold",
  "dailyMissions",
  "linkedGiftReceipts",
  "sfuGiftReceipts"
];


/* ==========================================
   SAFE HELPERS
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

function sha256(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function sameStat(a, b) {
  return [
    "dev",
    "ino",
    "size",
    "mtimeNs",
    "ctimeNs"
  ].every(key => a[key] === b[key]);
}

function accountRef(uid) {
  return sha256(
    "lsp-wallet-audit:" + uid
  );
}


/* ==========================================
   STRICT INTEGER ACCOUNTING
========================================== */

function amount(value) {
  ensure(

    (
      typeof value === "number" &&
      Number.isSafeInteger(value)
    ) ||

    (
      typeof value === "string" &&
      /^(0|[1-9][0-9]*)$/.test(value)
    ),

    "INVALID_WALLET_INTEGER"
  );

  const result = BigInt(value);

  ensure(
    result >= 0n &&
    result <= MAX_SAFE,

    "WALLET_INTEGER_OUT_OF_RANGE"
  );

  return result;
}

function projectWallet(profile) {
  ensure(
    isObject(profile),
    "INVALID_WALLET_PROFILE"
  );

  return Object.fromEntries(

    WALLET_FIELDS.map(field => {

      ensure(
        Object.hasOwn(profile, field),

        "REQUIRED_WALLET_FIELD_MISSING"
      );

      return [
        field,
        amount(profile[field])
      ];

    })

  );
}

function emptyTotals() {
  return Object.fromEntries(
    WALLET_FIELDS.map(field => [
      field,
      0n
    ])
  );
}

function addTotals(totals, wallet) {
  for (const field of WALLET_FIELDS) {
    totals[field] += wallet[field];
  }
}

function difference(source, previous) {
  return Object.fromEntries(

    WALLET_FIELDS.map(field => [

      field,

      source[field] - previous[field]

    ])

  );
}

function hasDelta(delta) {
  return WALLET_FIELDS.some(
    field => delta[field] !== 0n
  );
}


/* ==========================================
   READ AUTHORITATIVE JSON SOURCE
========================================== */

function readSource() {
  const fd = fs.openSync(

    USERS_FILE,

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW

  );

  let raw;

  try {
    const before = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(

      before.isFile() &&
      before.size > 0n &&
      before.size <= BigInt(MAX_BYTES),

      "INVALID_WALLET_SOURCE_FILE"
    );

    raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(
      USERS_FILE,
      { bigint: true }
    );

    ensure(

      sameStat(before, after) &&
      sameStat(after, current) &&
      raw.length === Number(before.size),

      "WALLET_SOURCE_CHANGED_DURING_READ"
    );

    const digest = sha256(raw);

    const parsed = JSON.parse(

      new TextDecoder("utf-8", {
        fatal: true
      }).decode(raw)

    );

    ensure(
      isObject(parsed),
      "INVALID_USERS_DATABASE"
    );

    const entries = Object.entries(parsed);

    ensure(
      entries.length <= MAX_ACCOUNTS,

      "WALLET_ACCOUNT_LIMIT"
    );

    const accounts = new Map();

    for (const [uid, account] of entries) {

      ensure(

        uid.length > 0 &&
        isObject(account) &&
        isObject(account.profile) &&
        account.profile.uid === uid,

        "INVALID_WALLET_ACCOUNT"
      );

      accounts.set(uid, {

        wallet: projectWallet(
          account.profile
        ),

        root: account,

        profile: account.profile

      });
    }

    return {
      digest,
      accounts
    };

  } finally {

    if (raw) {
      raw.fill(0);
    }

    fs.closeSync(fd);
  }
}


/* ==========================================
   POSTGRESQL WALLET SNAPSHOT
========================================== */

async function readDatabase(client) {

  const accountResult = await client.query(`

    SELECT
      uid,
      profile_data,
      extra_data

    FROM lsp_migration.accounts

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);


  const walletResult = await client.query(`

    SELECT

      uid,

      coins::text AS coins,

      coin_deposit::text AS "coinDeposit",

      coin_sent::text AS "coinSent",

      coin_received::text AS "coinReceived"

    FROM lsp_wallet_stage.wallets

    ORDER BY uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);


  const ledgerResult = await client.query(`

    SELECT

      uid,

      request_id,

      kind,

      delta::text AS delta,

      balance_before::text AS balance_before,

      balance_after::text AS balance_after

    FROM lsp_wallet_stage.ledger

    ORDER BY uid COLLATE "C",
             request_id COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);


  for (const result of [

    accountResult,
    walletResult,
    ledgerResult

  ]) {

    ensure(
      result.rows.length <= MAX_ACCOUNTS,

      "DATABASE_WALLET_LIMIT"
    );
  }

  const accounts = new Map();

  const wallets = new Map();

  const ledger = new Map();


  for (const row of accountResult.rows) {

    ensure(

      !accounts.has(row.uid) &&

      isObject(row.profile_data) &&

      row.profile_data.uid === row.uid &&

      isObject(row.extra_data),

      "INVALID_STAGING_WALLET_ACCOUNT"
    );

    accounts.set(row.uid, {

      wallet: projectWallet(
        row.profile_data
      ),

      root: row.extra_data,

      profile: row.profile_data

    });
  }


  for (const row of walletResult.rows) {

    ensure(
      !wallets.has(row.uid),

      "DUPLICATE_STAGING_WALLET"
    );

    wallets.set(
      row.uid,
      projectWallet(row)
    );
  }


  for (const row of ledgerResult.rows) {

    ensure(

      !ledger.has(row.uid) &&

      row.kind === "opening" &&

      row.request_id === "opening-v3",

      "NON_OPENING_LEDGER_REVIEW_REQUIRED"
    );

    const before =
      amount(row.balance_before);

    const after =
      amount(row.balance_after);

    const delta =
      amount(row.delta);

    ensure(

      before === 0n &&
      after === delta,

      "INVALID_OPENING_LEDGER"
    );

    ledger.set(row.uid, {
      before,
      after,
      delta
    });
  }

  return {
    accounts,
    wallets,
    ledger
  };
}


/* ==========================================
   VERIFY LEGACY OPENING LEDGER
========================================== */

function verifyOpeningLedger(source, pg) {

  ensure(

    source.accounts.size ===
      pg.accounts.size &&

    pg.accounts.size ===
      pg.wallets.size &&

    pg.wallets.size ===
      pg.ledger.size,

    "WALLET_INVENTORY_MISMATCH"
  );

  let openingTotal = 0n;

  let walletTotal = 0n;

  for (const [uid, wallet] of pg.wallets) {

    ensure(

      source.accounts.has(uid) &&
      pg.accounts.has(uid) &&
      pg.ledger.has(uid),

      "WALLET_UID_MISMATCH"
    );

    const account =
      pg.accounts.get(uid);

    const opening =
      pg.ledger.get(uid);

    ensure(

      equal(
        account.wallet,
        wallet
      ),

      "STAGING_ACCOUNT_WALLET_MISMATCH"
    );

    ensure(

      opening.after === wallet.coins,

      "OPENING_LEDGER_BALANCE_MISMATCH"
    );

    openingTotal += opening.delta;

    walletTotal += wallet.coins;
  }

  ensure(

    openingTotal === walletTotal,

    "OPENING_LEDGER_TOTAL_MISMATCH"
  );

  pass("OPENING_LEDGER_RECONCILIATION");

  return {
    records: pg.ledger.size,

    openingTotal,

    walletTotal,

    exactMatch: true
  };
}


/* ==========================================
   HISTORY COMPARISON

   Compare canonical record content.
   Array reorder alone does not create
   additional transaction records.
========================================== */

function canonical(value) {

  if (Array.isArray(value)) {
    return value.map(canonical);
  }

  if (isObject(value)) {

    return Object.fromEntries(

      Object.keys(value)
        .sort()
        .map(key => [

          key,

          canonical(value[key])

        ])

    );
  }

  return value;
}

function recordKey(value) {
  return JSON.stringify(
    canonical(value)
  );
}

function recordInventory(records) {
  const map = new Map();

  for (const record of records) {

    const key = recordKey(record);

    map.set(
      key,
      (map.get(key) || 0) + 1
    );
  }

  return map;
}

function arrayDelta(current, previous) {

  const oldInventory =
    recordInventory(previous);

  const added = [];

  for (const record of current) {

    const key = recordKey(record);

    const remaining =
      oldInventory.get(key) || 0;

    if (remaining > 0) {

      oldInventory.set(
        key,
        remaining - 1
      );

    } else {

      added.push(record);

    }
  }

  let removed = 0;

  for (const count of oldInventory.values()) {
    removed += count;
  }

  return {
    added,
    removed
  };
}


/* ==========================================
   KNOWN TRANSFER / GIFT EVIDENCE

   These are candidate history records,
   not verified independent ledger entries.
========================================== */

function summarizeEvidence(field, records) {

  const summary = {

    transferSent: 0n,

    transferReceived: 0n,

    giftSent: 0n,

    giftReceived: 0n,

    recognizedRecords: 0,

    unrecognizedRecords: 0

  };

  for (const record of records) {

    if (!isObject(record)) {

      summary.unrecognizedRecords++;
      continue;
    }

    let category = null;

    if (

      field === "transferHistory" &&
      record.status === "approved"

    ) {

      if (record.type === "send") {

        category = "transferSent";

      } else if (
        record.type === "receive"
      ) {

        category = "transferReceived";
      }

    } else if (
      field === "liveGiftHistory"
    ) {

      if (record.direction === "sent") {

        category = "giftSent";

      } else if (
        record.direction === "received"
      ) {

        category = "giftReceived";
      }
    }


    if (!category) {

      summary.unrecognizedRecords++;
      continue;
    }

    let value;

    try {

      value = amount(record.amount);

    } catch {

      summary.unrecognizedRecords++;
      continue;
    }

    summary[category] += value;

    summary.recognizedRecords++;
  }

  return summary;
}


/* ==========================================
   SAFE HISTORY DRIFT REPORT

   Never output complete transaction records,
   account names, tokens or bank details.
========================================== */

function compareHistories(current, previous) {

  const changes = [];

  for (const group of [

    {
      scope: "root",
      fields: ROOT_HISTORY_FIELDS
    },

    {
      scope: "profile",
      fields: PROFILE_HISTORY_FIELDS
    }

  ]) {

    const source = current[group.scope];

    const staging = previous[group.scope];

    for (const field of group.fields) {

      const a = source[field];

      const b = staging[field];

      if (

        Object.hasOwn(source, field) ===
          Object.hasOwn(staging, field) &&

        equal(a, b)

      ) {
        continue;
      }

      const item = {

        field: group.scope + "." + field,

        sourcePresent:
          Object.hasOwn(source, field),

        stagingPresent:
          Object.hasOwn(staging, field)

      };

      const arrayCompatible =

        (
          Array.isArray(a) ||
          !Object.hasOwn(source, field)
        ) &&

        (
          Array.isArray(b) ||
          !Object.hasOwn(staging, field)
        );

      if (arrayCompatible) {

        const sourceRecords =
          Array.isArray(a) ? a : [];

        const stagingRecords =
          Array.isArray(b) ? b : [];

        const delta = arrayDelta(

          sourceRecords,

          stagingRecords

        );

        item.sourceRecords =
          sourceRecords.length;

        item.stagingRecords =
          stagingRecords.length;

        item.addedRecords =
          delta.added.length;

        item.removedRecords =
          delta.removed;

        if (

          field === "transferHistory" ||

          field === "liveGiftHistory"

        ) {

          item.candidateEvidence =

            summarizeEvidence(

              field,

              delta.added

            );
        }

      } else {

        item.structureChanged = true;

        item.requiresManualReview = true;
      }

      changes.push(item);
    }
  }

  return changes;
}


/* ==========================================
   WALLET DRIFT PER ACCOUNT
========================================== */

function analyzeWalletDrift(source, pg) {

  const sourceTotals = emptyTotals();

  const stagingTotals = emptyTotals();

  const positiveDelta = emptyTotals();

  const negativeDelta = emptyTotals();

  const changedAccounts = [];

  const fieldMismatches = Object.fromEntries(

    WALLET_FIELDS.map(field => [
      field,
      0
    ])

  );


  for (const [uid, current]
    of source.accounts) {

    const previous = pg.accounts.get(uid);

    const wallet = pg.wallets.get(uid);

    ensure(

      previous && wallet,

      "SOURCE_WALLET_MISSING_IN_POSTGRESQL"
    );

    addTotals(
      sourceTotals,
      current.wallet
    );

    addTotals(
      stagingTotals,
      wallet
    );

    const delta = difference(

      current.wallet,

      wallet

    );


    for (const field of WALLET_FIELDS) {

      if (delta[field] > 0n) {

        positiveDelta[field] +=
          delta[field];

      } else if (delta[field] < 0n) {

        negativeDelta[field] +=
          delta[field];

      }

      if (delta[field] !== 0n) {

        fieldMismatches[field]++;
      }
    }


    if (!hasDelta(delta)) {
      continue;
    }


    changedAccounts.push({

      accountRef: accountRef(uid),

      stagingWallet: wallet,

      sourceWallet: current.wallet,

      delta,

      historyChanges: compareHistories(

        current,

        previous

      ),

      financialCauseVerified: false

    });
  }


  const netDelta = difference(

    sourceTotals,

    stagingTotals

  );


  for (const field of WALLET_FIELDS) {

    ensure(

      positiveDelta[field] +

      negativeDelta[field] ===

      netDelta[field],

      "WALLET_DELTA_TOTAL_MISMATCH"
    );

  }

  pass("EXACT_WALLET_DELTA_TOTALS");


  return {

    accounts: source.accounts.size,

    mismatchedAccounts:
      changedAccounts.length,

    matchedAccounts:

      source.accounts.size -
      changedAccounts.length,

    fieldMismatches,

    sourceTotals,

    stagingTotals,

    positiveDelta,

    negativeDelta,

    netDelta,

    changedAccounts

  };
}


/* ==========================================
   TOMBSTONE PROTECTION
========================================== */

async function verifyTombstones(client) {

  const result = await client.query(`

    SELECT COUNT(*)::integer AS conflicts

    FROM lsp_wallet_stage.wallets w

    JOIN lsp_deletion_stage.tombstones t

      ON t.uid_hash = encode(

        pg_catalog.sha256(

          convert_to(w.uid, 'UTF8')

        ),

        'hex'

      )

  `);

  ensure(

    result.rows[0].conflicts === 0,

    "WALLET_TOMBSTONE_CONFLICT"
  );

  pass("WALLET_TOMBSTONE_GUARD");
}


/* ==========================================
   MAIN AUDIT
========================================== */

async function main() {

  console.log(
    "[LSP WALLET DRIFT " + VERSION + "] START"
  );

  let client;

  let transaction = false;

  try {

    ensure(

      process.argv[2] === "--audit",

      "READ_ONLY_AUDIT_REQUIRED"
    );

    ensure(

      registry.ACTIVE_REVISION ===
        "PROFILE_DELTA",

      "UNEXPECTED_BASELINE_REVISION"
    );

    const baseline =
      registry.getBaseline(17);


    const source = readSource();

    pass("AUTHORITATIVE_WALLET_SOURCE");


    await db.healthCheck();

    client = await db
      .getPool()
      .connect();


    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    transaction = true;


    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );


    const integrity =
      await backup.fingerprint(

        client,

        4

      );

    ensure(

      integrity.tables.length === 17 &&

      integrity.databaseFingerprint ===
        baseline,

      "WALLET_AUDIT_BASELINE_MISMATCH"
    );

    pass("PROFILE_DELTA_BASELINE");


    const pg = await readDatabase(
      client
    );


    const openingLedger =
      verifyOpeningLedger(source, pg);


    await verifyTombstones(client);


    const drift =
      analyzeWalletDrift(source, pg);


    ensure(

      readSource().digest === source.digest,

      "WALLET_SOURCE_CHANGED_DURING_AUDIT"
    );

    pass("WALLET_SOURCE_STABILITY");


    await client.query("ROLLBACK");

    transaction = false;


    const sourceStable =

      readSource().digest === source.digest;

    ensure(

      sourceStable,

      "WALLET_SOURCE_CHANGED_AFTER_AUDIT"
    );


    console.log(
      "\n[WALLET FINANCIAL DRIFT REPORT]"
    );


    console.log(JSON.stringify({

      version: VERSION,

      mode: "READ_ONLY",

      authoritativeSource: "users.json",

      activeBaselineRevision:
        registry.ACTIVE_REVISION,

      databaseFingerprint:
        integrity.databaseFingerprint,

      tablesVerified:
        integrity.tables.length,

      sourceSnapshotSha256:
        source.digest,

      openingLedger,

      drift,

      sourceStable,

      tombstoneConflicts: 0,

      accountNamesLogged: false,

      rawTransactionRecordsLogged: false,

      credentialValuesLogged: false,

      ledgerModified: false,

      walletModified: false,

      jsonFilesModified: false,

      financialCauseVerified: false,

      transactionCoverageComplete: false,

      automaticReconciliationPerformed:
        false,

      productionCutover: false,

      status: "PASS_WALLET_DRIFT_AUDIT"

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

      "WALLET_DRIFT_AUDIT_FAILED"

    );

    console.error(

      "[WALLET DRIFT] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)

        ? code

        : "WALLET_DRIFT_AUDIT_FAILED"

    );

  } finally {

    if (client) {

      if (transaction) {

        try {
          await client.query("ROLLBACK");
        } catch {
          // Discard connection below.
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


module.exports = Object.freeze({
  readSource,
  readDatabase,
  verifyOpeningLedger,
  verifyTombstones,
  analyzeWalletDrift,
  arrayDelta,
  amount,
  accountRef,
  sameStat,
  sha256
});


if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(
      "[WALLET DRIFT] FATAL_ERROR"
    );

  });

}