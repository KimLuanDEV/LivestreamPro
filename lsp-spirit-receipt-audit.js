"use strict";

const fs = require("node:fs");
const assert = require("node:assert/strict");

const file = process.argv[2];

assert.ok(
  file,
  "Usage: node lsp-spirit-receipt-audit.js <users.json copy>"
);

const raw = fs.readFileSync(file);

const db = JSON.parse(raw.toString("utf8"));

const object = v =>
  v &&
  typeof v === "object" &&
  !Array.isArray(v);

assert.ok(
  object(db),
  "INVALID_USERS_SNAPSHOT"
);

let purchases = 0;
let actions = 0;
let receiptBytes = 0;

let maxPerAccount = 0;
let invalidMaps = 0;

for (const user of Object.values(db)) {

  let accountCount = 0;

  for (const field of [
    "spiritPurchaseReceipts",
    "spiritActionReceipts"
  ]) {

    const map = user?.[field];

    if (map === undefined) continue;

    if (!object(map)) {
      invalidMaps++;
      continue;
    }

    const count = Object.keys(map).length;

    if (field === "spiritPurchaseReceipts") {
      purchases += count;
    } else {
      actions += count;
    }

    accountCount += count;

    receiptBytes += Buffer.byteLength(
      JSON.stringify(map),
      "utf8"
    );

  }

  maxPerAccount = Math.max(
    maxPerAccount,
    accountCount
  );

}

const warning =
  invalidMaps > 0 ||
  maxPerAccount >= 10000 ||
  receiptBytes >= 16 * 1024 * 1024;

console.log(

  JSON.stringify({

    fileBytes: raw.length,

    purchases,

    actions,

    receiptCompactBytes: receiptBytes,

    maxPerAccount,

    invalidMaps,

    warning,

    mode: "READ_ONLY_NO_PRUNING"

  }, null, 2)

);

if (invalidMaps > 0) {
  process.exitCode = 1;
}