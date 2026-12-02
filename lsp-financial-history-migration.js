"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const db = require("./lsp-database");

const sha = value => crypto.createHash("sha256")
  .update(value).digest("hex");

const scope = "archive:financial-requests";
const requestId = "financial-requests-v1";
const type = "legacy.financial.requests.archive";




const positive = n =>
  Number.isSafeInteger(n) && n > 0;


/* ==========================================
   VERIFIED WITHDRAWAL RECONCILIATION
   V22.0B.3.1C
========================================== */

function reconciliationTimestamp(value) {

  if (
    value === undefined ||
    value === null ||
    value === ""
  ) return null;

  const n = Number(value);

  if (
    Number.isSafeInteger(n) &&
    n > 0
  ) {

    const ms = n < 100000000000
      ? n * 1000
      : n;

    return Number.isSafeInteger(ms)
      ? ms
      : null;

  }

  if (typeof value !== "string") {

    return null;

  }

  const parsed = Date.parse(value);

  return Number.isSafeInteger(parsed)
    ? parsed
    : null;

}


function reconcileWithdrawalHolds(
  users,
  withdrawals
) {

  const byId = new Map();

  const claimed = new Set();

  const records = [];

  const modern = [];
  const legacy = [];

  let modernMatches = 0;
  let legacyMatches = 0;

  /* VALIDATE ARCHIVE */

  for (const item of withdrawals) {

    assert.ok(

      item &&
      typeof item.id === "string" &&
      item.id &&
      Object.hasOwn(users, item.uid) &&
      positive(item.amount) &&

      ["approved", "rejected"]
        .includes(item.status),

      "INVALID_RECONCILIATION_REQUEST"

    );

    assert.ok(

      !byId.has(item.id),

      "DUPLICATE_RECONCILIATION_REQUEST"

    );

    byId.set(item.id, item);

  }

  /* COLLECT ALL HOLDS */

  for (
    const [uid, user]
    of Object.entries(users)
  ) {

    const holds =
      user.profile?.withdrawHold ?? [];

    assert.ok(

      Array.isArray(holds),

      "INVALID_WITHDRAWAL_HOLDS"

    );

    for (const hold of holds) {

      assert.ok(

        hold &&
        typeof hold === "object" &&
        !Array.isArray(hold) &&
        positive(hold.amount),

        "INVALID_WITHDRAWAL_HOLD"

      );

      if (
        typeof hold.id === "string" &&
        hold.id
      ) {

        modern.push({ uid, hold });

      } else {

        assert.ok(

          hold.id === undefined &&
          hold.request === undefined &&

          Object.keys(hold).length === 3 &&

          Object.hasOwn(hold, "amount") &&
          Object.hasOwn(hold, "ts") &&
          Object.hasOwn(hold, "status") &&

          hold.status === "pending",

          "UNKNOWN_LEGACY_HOLD_FORMAT"

        );

        legacy.push({ uid, hold });

      }

    }

  }

  /* REGISTER VERIFIED MATCH */

  function register(uid, hold, item, method) {

    assert.ok(

      item &&
      item.uid === uid &&
      item.amount === hold.amount &&
      !claimed.has(item.id),

      "WITHDRAWAL_RECONCILIATION_COLLISION"

    );

    assert.ok(

      ["approved", "rejected"]
        .includes(item.status),

      "WITHDRAWAL_NOT_TERMINAL"

    );

    const holdTs = reconciliationTimestamp(

      hold.ts ??
      hold.createdAt ??
      hold.time

    );

    const requestTs = reconciliationTimestamp(

      item.createdAt ??
      item.ts ??
      item.time

    );

    assert.ok(

      holdTs !== null &&
      requestTs !== null &&
      holdTs === requestTs,

      "WITHDRAWAL_TIMESTAMP_MISMATCH"

    );

    claimed.add(item.id);

    records.push({

      ownerHash: sha(uid),

      requestIdHash: sha(item.id),

      amount: item.amount,

      holdTimestamp: holdTs,

      requestTimestamp: requestTs,

      originalHoldStatus:
        hold.status ?? null,

      terminalRequestStatus:
        item.status,

      matchMethod: method,

      historicalOnly: true,

      financialReplayAllowed: false

    });

  }

  /* PHASE 1 — MODERN HOLDS */

  for (const { uid, hold } of modern) {

    const item = byId.get(hold.id);

    assert.ok(

      item &&
      item.uid === uid &&
      item.amount === hold.amount,

      "MODERN_HOLD_MISMATCH"

    );

    if (hold.request !== undefined) {

      assert.ok(

        hold.request &&

        hold.request.id === item.id &&

        hold.request.uid === uid &&

        hold.request.amount === item.amount &&

        hold.request.bank === item.bank,

        "EMBEDDED_WITHDRAWAL_MISMATCH"

      );

    }

    register(

      uid,

      hold,

      item,

      "transaction_id"

    );

    modernMatches++;

  }

  /* PHASE 2 — LEGACY HOLDS */

  for (const { uid, hold } of legacy) {

    const holdTs =
      reconciliationTimestamp(hold.ts);

    assert.ok(

      holdTs !== null,

      "INVALID_LEGACY_HOLD_TIMESTAMP"

    );

    const candidates =
      withdrawals.filter(item => {

        return (

          item.uid === uid &&

          item.amount === hold.amount &&

          !claimed.has(item.id) &&

          reconciliationTimestamp(

            item.createdAt ??
            item.ts ??
            item.time

          ) === holdTs

        );

      });

    assert.equal(

      candidates.length,

      1,

      "LEGACY_HOLD_NOT_UNIQUELY_MATCHED"

    );

    register(

      uid,

      hold,

      candidates[0],

      "uid_amount_exact_timestamp"

    );

    legacyMatches++;

  }

  /* FINAL ONE-TO-ONE VERIFICATION */

  assert.equal(

    records.length,

    modern.length + legacy.length,

    "UNMATCHED_WITHDRAWAL_HOLD"

  );

  assert.equal(

    claimed.size,

    withdrawals.length,

    "UNMATCHED_WITHDRAWAL_REQUEST"

  );

  records.sort((a, b) =>

    a.requestIdHash < b.requestIdHash
      ? -1

      : a.requestIdHash > b.requestIdHash
        ? 1
        : 0

  );

  const totalAmount = records.reduce(

    (sum, item) => sum + item.amount,

    0

  );

  assert.ok(

    Number.isSafeInteger(totalAmount),

    "INVALID_RECONCILIATION_TOTAL"

  );

  return {

    version: "V22.0B.3.1C",

    totalHolds: records.length,

    modernMatches,

    legacyMatches,

    totalAmount,

    unmatchedHolds: 0,

    unmatchedRequests: 0,

    candidateCollisions: 0,

    allRequestsTerminal: true,

    historicalOnly: true,

    walletModified: false,

    ledgerModified: false,

    records

  };

}


async function main() {

  const mode = process.argv[2];

  assert.ok(["--import", "--verify"].includes(mode));

  await require("./lsp-admin-receipt-migration")
    .verifyMaintenance();

  const usersPath =
    "/opt/render/project/data/users.json";

  const withdrawPath =
    "/opt/render/project/data/withdraw_requests.json";

  const source = fs.readFileSync(usersPath);
  const withdrawalSource = fs.readFileSync(withdrawPath);

  const users = JSON.parse(source);
  const withdrawals = JSON.parse(withdrawalSource);

  assert.ok(
    users &&
    typeof users === "object" &&
    !Array.isArray(users)
  );

  assert.ok(Array.isArray(withdrawals));

  const byId = new Map();

  for (const item of withdrawals) {

    assert.ok(
      item &&
      typeof item.id === "string" &&
      item.id &&
      Object.hasOwn(users, item.uid) &&
      positive(item.amount) &&
      typeof item.bank === "string" &&
      ["approved", "rejected"].includes(item.status),
      "INVALID_WITHDRAWAL_ARCHIVE"
    );

    assert.ok(
      !byId.has(item.id),
      "DUPLICATE_WITHDRAWAL_ID"
    );

    byId.set(item.id, item);

  }

/* VERIFIED WITHDRAWAL RECONCILIATION */

const reconciliation =
  reconcileWithdrawalHolds(
    users,
    withdrawals
  );

const reconciliationHash =
  sha(JSON.stringify(reconciliation));

console.log({

  check: "WITHDRAWAL_RECONCILIATION",

  result: "PASS",

  totalHolds:
    reconciliation.totalHolds,

  modernMatches:
    reconciliation.modernMatches,

  legacyMatches:
    reconciliation.legacyMatches,

  totalAmount:
    reconciliation.totalAmount,

  unmatchedHolds:
    reconciliation.unmatchedHolds,

  unmatchedRequests:
    reconciliation.unmatchedRequests,

  candidateCollisions:
    reconciliation.candidateCollisions,

  allRequestsTerminal:
    reconciliation.allRequestsTerminal

});

let conversionRecords = 0;
let conversionAccounts = 0;

const holds =
  reconciliation.totalHolds;

const holdMismatches = 0;

  const records = [];

  for (const [uid, user] of Object.entries(users)) {

    const p = user.profile;

    assert.ok(
      p && typeof p === "object",
      "INVALID_PROFILE"
    );

    const history =
      p.diamondConversionHistory ?? [];

    const holdList =
      p.withdrawHold ?? [];

    assert.ok(
      Array.isArray(history) &&
      Array.isArray(holdList)
    );

    const seen = new Set();

    const conversions = history.map(item => {

      assert.ok(
        item &&
        typeof item.id === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
          .test(item.id) &&
        positive(item.amount) &&
        item.amount <= 1000000000 &&
        item.received === Math.floor(item.amount * 75 / 100) &&
        positive(item.received) &&
        item.fee === item.amount - item.received &&
        item.type === "wallet_to_game",
        "INVALID_CONVERSION_RECEIPT"
      );

      const id = item.id.toLowerCase();

      assert.ok(
        !seen.has(id),
        "DUPLICATE_CONVERSION_ID"
      );

      seen.add(id);

      return [
        id,
        item.amount,
        item.received,
        item.fee
      ];

    });

    if (conversions.length) {
      conversionAccounts++;
    }

    conversionRecords += conversions.length;


    const requests = withdrawals
      .filter(x => x.uid === uid)
      .map(x => [
        x.id,
        x.amount,
        sha(x.bank),
        x.status
      ]);

    conversions.sort(
      (a,b) => a[0].localeCompare(b[0], "en")
    );

    requests.sort(
      (a,b) => a[0].localeCompare(b[0], "en")
    );

    records.push([
      sha(uid),
      conversions,
      requests
    ]);

  }

  console.log({
    accounts: records.length,
    conversionAccounts,
    conversionRecords,
    withdrawals: withdrawals.length,
    holds,
    holdMismatches
  });

  assert.equal(
    holdMismatches,
    0,
    "WITHDRAWAL_HOLD_RECONCILIATION_REQUIRED"
  );

  records.sort(
    (a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0
  );

  const hash = sha(JSON.stringify(records));

const receipt = {

  legacyImported: true,

  openingBalanceIncluded: true,

  accounts: records.length,

  records,

  withdrawalReconciliation:
    reconciliation,

  withdrawalReconciliationSha256:
    reconciliationHash,

  sourceUsersSha256:
    sha(source),

  sourceWithdrawalsSha256:
    sha(withdrawalSource),

  entries: []

};

  const client =
    await db.getPool().connect();

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ"
    );

    if (mode === "--verify") {

      await client.query(
        "SET TRANSACTION READ ONLY"
      );

    }

    /* VERIFY EXISTING WITHDRAWAL ARCHIVE */

    const archive = await client.query(`

      SELECT payload, sha256, byte_count::text

      FROM lsp_legacy_stage.files

      WHERE filename = 'withdraw_requests.json'

    `);

    const old = archive.rows[0];

    assert.ok(
      archive.rowCount === 1 &&
      Buffer.isBuffer(old.payload) &&
      withdrawalSource.equals(old.payload) &&
      sha(old.payload) === old.sha256 &&
      String(old.payload.length) === old.byte_count,
      "WITHDRAWAL_ARCHIVE_MISMATCH"
    );

    /* VERIFY ALL WALLET BALANCES */

    const wallets = await client.query(`

      SELECT

        uid,

        coins::text,

        coin_received::text,

        coin_sent::text,

        coin_deposit::text

      FROM lsp_runtime.wallets

    `);

    assert.equal(
      wallets.rowCount,
      records.length,
      "ACCOUNT_COUNT_MISMATCH"
    );

    for (const row of wallets.rows) {

      assert.ok(
        Object.hasOwn(users,row.uid),
        "UNKNOWN_SQL_ACCOUNT"
      );

      const p = users[row.uid].profile;

      for (const [sql,json] of [

        ["coins","coins"],
        ["coin_received","coinReceived"],
        ["coin_sent","coinSent"],
        ["coin_deposit","coinDeposit"]

      ]) {

        assert.ok(
          Number.isSafeInteger(p[json] ?? 0) &&
          (p[json] ?? 0) >= 0 &&
          row[sql] === String(p[json] ?? 0),
          "WALLET_MISMATCH"
        );

      }

    }

    /* IMPORT IMMUTABLE RECEIPT ONLY */

    if (mode === "--import") {

      await client.query(`

        INSERT INTO lsp_runtime.operations (

          operation_id,
          actor_scope,
          request_id,
          operation_type,
          payload_sha256,
          receipt

        )

        VALUES ($1,$2,$3,$4,$5,$6::jsonb)

        ON CONFLICT (actor_scope, request_id)
        DO NOTHING

      `, [

        crypto.randomUUID(),
        scope,
        requestId,
        type,
        hash,
        JSON.stringify(receipt)

      ]);

    }

    const stored = await client.query(`

      SELECT

        payload_sha256,
        operation_type,
        receipt

      FROM lsp_runtime.operations

      WHERE actor_scope = $1

        AND request_id = $2

    `, [scope,requestId]);

    const row = stored.rows[0];


    /* VERIFY RECONCILIATION EVIDENCE */

assert.ok(

  stored.rowCount === 1 &&

  row?.receipt &&

  row.receipt.withdrawalReconciliation &&

  row.receipt
    .withdrawalReconciliationSha256
      === reconciliationHash &&

  row.receipt.sourceUsersSha256
      === sha(source) &&

  row.receipt.sourceWithdrawalsSha256
      === sha(withdrawalSource),

  "RECONCILIATION_EVIDENCE_MISMATCH"

);

assert.deepEqual(

  row.receipt.withdrawalReconciliation,

  reconciliation,

  "RECONCILIATION_CONTENT_MISMATCH"

);



    assert.ok(
      stored.rowCount === 1 &&
      row.operation_type === type &&
      row.payload_sha256 === hash &&
      row.receipt.legacyImported === true &&
      row.receipt.openingBalanceIncluded === true &&
      row.receipt.accounts === records.length &&
      JSON.stringify(row.receipt.records) ===
        JSON.stringify(records) &&
      Array.isArray(row.receipt.entries) &&
      row.receipt.entries.length === 0,
      "FINANCIAL_ARCHIVE_MISMATCH"
    );

    assert.ok(

      fs.readFileSync(usersPath).equals(source) &&

      fs.readFileSync(withdrawPath)
        .equals(withdrawalSource),

      "SOURCE_CHANGED"

    );

    await client.query("COMMIT");

    console.log({

    version: "V22.0B.3.1C",

withdrawalReconciliationVerified: true,

modernMatches:
  reconciliation.modernMatches,

legacyMatches:
  reconciliation.legacyMatches,

totalReconciledAmount:
  reconciliation.totalAmount,

      mode,

      ready: true,

      walletModified: false,

      ledgerModified: false,

      productionCutover: false

    });

  } catch(e) {

    await client.query("ROLLBACK")
      .catch(() => {});

    throw e;

  } finally {

    client.release(true);

  }

}

main().catch(e => {

  console.error(
    "[FAIL]",
    e.code === "ERR_ASSERTION"
      ? "ASSERTION_FAILED: " + e.message
      : e.code || e.name
  );

  process.exitCode = 1;

}).finally(() => db.close());