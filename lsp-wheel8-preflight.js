"use strict";

/* ==========================================
   LIVESTREAM PRO WHEEL8 MIGRATION PREFLIGHT

   V3.0I.4C.3G.4D.10B.21B.1

   READ ONLY
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const VERSION = "V3.0I.4C.3G.4D.10B.21B.1";

const DATA_DIR =
  "/opt/render/project/data";

const FILES = [

  "users.json",

  "wheel8_user_history.json",

  "wheel8_history.json",

  "wheel8_round_count.json"

];

const blockers = [];

const snapshots = new Map();

function sha(buffer) {

  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");

}

function isObject(value) {

  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );

}

function validInteger(value) {

  return (
    Number.isSafeInteger(value) &&
    value >= 0
  );

}


/* ==========================================
   READ VERIFIED JSON SNAPSHOT
========================================== */

function readFile(name) {

  const file = path.join(
    DATA_DIR,
    name
  );

  try {

    const raw = fs.readFileSync(file);

    const data = JSON.parse(
      raw.toString("utf8")
    );

    snapshots.set(name, {

      file,

      bytes: raw.length,

      sha256: sha(raw)

    });

    return data;

  } catch (error) {

    blockers.push({
      code: "FILE_MISSING_OR_INVALID",
      file: name,
      error: error.code || error.name
    });

    return null;

  }

}


/* ==========================================
   WALLET & DOUBLE REWARD AUDIT
========================================== */

function auditUsers(users) {

  const result = {

    accounts: 0,

    invalidWallets: 0,

    totalCoins: 0n,

    doubleOffers: 0,

    completedOffers: 0,

    pendingOffers: 0,

    expiredPendingOffers: 0,

    invalidOffers: 0,

    pendingProfit: 0n

  };

  if (!isObject(users)) {

    blockers.push({
      code: "INVALID_USERS_STRUCTURE"
    });

    return result;

  }

  const now = Date.now();

  for (const user of Object.values(users)) {

    result.accounts++;

    const profile = user?.profile;

    if (
      !isObject(profile) ||
      !validInteger(profile.coins)
    ) {

      result.invalidWallets++;

    } else {

      result.totalCoins +=
        BigInt(profile.coins);

    }

    const offer = user?.wheel8DoubleOffer;

    if (offer == null) continue;

    result.doubleOffers++;

    if (!isObject(offer)) {

      result.invalidOffers++;

      continue;

    }

    if (offer.status === "completed") {

      result.completedOffers++;

      continue;

    }

    if (offer.status !== "pending") {

      result.invalidOffers++;

      continue;

    }

    result.pendingOffers++;

    const valid =

      validInteger(offer.profit) &&

      offer.profit > 0 &&

      validInteger(offer.totalBet) &&

      validInteger(offer.totalWin) &&

      validInteger(offer.expiresAt) &&

      offer.totalWin - offer.totalBet ===
        offer.profit;

    if (!valid) {

      result.invalidOffers++;

      continue;

    }

    result.pendingProfit +=
      BigInt(offer.profit);

    if (now >= offer.expiresAt) {

      result.expiredPendingOffers++;

    }

  }

  if (result.invalidWallets > 0) {

    blockers.push({
      code: "INVALID_WALLET_VALUES",
      count: result.invalidWallets
    });

  }

  if (result.invalidOffers > 0) {

    blockers.push({
      code: "INVALID_DOUBLE_OFFERS",
      count: result.invalidOffers
    });

  }

  if (result.pendingOffers > 0) {

    blockers.push({
      code: "UNRESOLVED_DOUBLE_REWARD",
      count: result.pendingOffers
    });

  }

  return result;

}


/* ==========================================
   HISTORY AUDIT
========================================== */

function auditUserHistory(data) {

  const result = {

    users: 0,

    records: 0,

    invalidRecords: 0,

    totalRecordedBets: 0n,

    totalRecordedWins: 0n

  };

  if (!isObject(data)) {

    blockers.push({
      code: "INVALID_WHEEL8_USER_HISTORY"
    });

    return result;

  }

  for (const list of Object.values(data)) {

    result.users++;

    if (!Array.isArray(list)) {

      result.invalidRecords++;

      continue;

    }

    for (const row of list) {

      result.records++;

      if (

        !isObject(row) ||

        !Number.isInteger(row.slot) ||

        row.slot < 1 ||

        row.slot > 8 ||

        !validInteger(row.bet) ||

        row.bet <= 0 ||

        !validInteger(row.win) ||

        !validInteger(row.ts)

      ) {

        result.invalidRecords++;

        continue;

      }

      result.totalRecordedBets +=
        BigInt(row.bet);

      result.totalRecordedWins +=
        BigInt(row.win);

    }

  }

  if (result.invalidRecords > 0) {

    blockers.push({
      code: "INVALID_HISTORY_RECORDS",
      count: result.invalidRecords
    });

  }

  return result;

}


/* ==========================================
   VERIFY FILES DID NOT CHANGE
========================================== */

function verifySnapshots() {

  let unchanged = true;

  for (const [name, snapshot] of snapshots) {

    try {

      const current = fs.readFileSync(
        snapshot.file
      );

      if (sha(current) !== snapshot.sha256) {

        unchanged = false;

        blockers.push({
          code: "SOURCE_CHANGED_DURING_AUDIT",
          file: name
        });

      }

    } catch {

      unchanged = false;

      blockers.push({
        code: "SOURCE_RECHECK_FAILED",
        file: name
      });

    }

  }

  return unchanged;

}


/* ==========================================
   MAIN READ-ONLY PREFLIGHT
========================================== */

function main() {

  const authority = require(
    "./lsp-wallet-authority"
  ).status();

  if (

    authority.jsonAuthoritative !== true ||

    authority.runtimeWriterEnabled !== false

  ) {

    throw new Error(
      "UNSAFE_WALLET_AUTHORITY"
    );

  }

  const data = Object.fromEntries(

    FILES.map(name => [
      name,
      readFile(name)
    ])

  );

  const wallet = auditUsers(
    data["users.json"]
  );

  const userHistory = auditUserHistory(
    data["wheel8_user_history.json"]
  );

  const history =
    data["wheel8_history.json"];

  const roundCounter =
    data["wheel8_round_count.json"];

  if (!Array.isArray(history)) {

    blockers.push({
      code: "INVALID_WHEEL8_HISTORY"
    });

  }

  if (

    !isObject(roundCounter) ||

    !validInteger(roundCounter.count) ||

    !validInteger(roundCounter.dayTs)

  ) {

    blockers.push({
      code: "INVALID_ROUND_COUNTER"
    });

  }

  const sourcesUnchanged =
    verifySnapshots();

  const report = {

    version: VERSION,

    authority: authority.authority,

    filesChecked: snapshots.size,

    sourcesUnchanged,

    wallet,

    userHistory,

    roundHistoryRecords:

      Array.isArray(history)
        ? history.length
        : null,

    roundCounter:

      isObject(roundCounter)
        ? {
            dayTs: roundCounter.dayTs,
            count: roundCounter.count
          }
        : null,

    blockers,

    files: [...snapshots.entries()]
      .map(([name, item]) => ({

        name,

        bytes: item.bytes,

        sha256: item.sha256

      })),

    activeRamRoundVerified: false,

    sqlSettlementIntegrated: false,

    databaseModified: false,

    cutoverReady: false,

    status: blockers.length === 0

      ? "PASS_WHEEL8_DISK_PREFLIGHT_V1"

      : "WHEEL8_RECONCILIATION_REQUIRED"

  };

  console.log(JSON.stringify(

    report,

    (_key, value) =>

      typeof value === "bigint"
        ? value.toString()
        : value,

    2

  ));

  if (blockers.length > 0) {

    process.exitCode = 1;

  }

}

try {

  main();

} catch (error) {

  process.exitCode = 1;

  console.error(

    "[WHEEL8 PREFLIGHT] FAILED",

    error.code || error.name,

    error.message

  );

}