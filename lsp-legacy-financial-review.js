/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.4A

   LEGACY WITHDRAWAL DIAGNOSTIC
   ACCOUNT DELETION PREFLIGHT

   READ ONLY
   NO AUTOMATIC REPAIR
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const VERSION = "V3.0H.4A";

const DATA_DIR = "/opt/render/project/data";

const DELETE_DIR = path.join(
  DATA_DIR,
  "account-deletion-requests"
);

const MAX_BYTES = 16 * 1024 * 1024;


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

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function sha256(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function valueType(value) {

  if (value === undefined) return "missing";
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";

  return typeof value;

}

function validId(value) {

  return typeof value === "string" &&
    value.length > 0;

}

function validAmount(value) {

  return Number.isSafeInteger(value) &&
    value > 0;

}


/* ==========================================
   LEGACY VALUE INSPECTION

   Conversion for comparison only.
   Never write converted values.
========================================== */

function amountText(value) {

  if (validAmount(value)) {
    return String(value);
  }

  if (
    typeof value === "string" &&
    /^[0-9]{1,16}$/.test(value)
  ) {

    const amount = BigInt(value);

    if (
      amount > 0n &&
      amount <= 9007199254740991n
    ) {
      return amount.toString();
    }

  }

  return null;

}

function idText(value) {

  if (validId(value)) return value;

  if (
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return String(value);
  }

  return null;

}


/* ==========================================
   SAFE READ ONLY JSON
========================================== */

function readJson(filename) {

  const fd = fs.openSync(
    filename,
    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)
  );

  try {

    const before = fs.fstatSync(fd);

    ensure(
      before.isFile() &&
      before.size <= MAX_BYTES,
      "INVALID_SOURCE_FILE"
    );

    const raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd);

    const current = fs.lstatSync(filename);

    ensure(

      before.dev === after.dev &&
      before.ino === after.ino &&
      before.size === after.size &&
      before.mtimeMs === after.mtimeMs &&
      before.ctimeMs === after.ctimeMs &&

      current.dev === after.dev &&
      current.ino === after.ino &&
      current.size === after.size &&
      current.mtimeMs === after.mtimeMs &&
      current.ctimeMs === after.ctimeMs &&

      raw.length === before.size,

      "SOURCE_CHANGED_DURING_READ"

    );

    const text = new TextDecoder(
      "utf-8",
      { fatal: true }
    ).decode(raw);

    return {
      data: JSON.parse(text),
      hash: sha256(raw)
    };

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   CAPTURE SOURCE
========================================== */

function capture() {

  const users = readJson(
    path.join(DATA_DIR, "users.json")
  );

  const withdrawals = readJson(
    path.join(
      DATA_DIR,
      "withdraw_requests.json"
    )
  );

  ensure(
    isObject(users.data),
    "INVALID_USERS_DATABASE"
  );

  ensure(
    Array.isArray(withdrawals.data),
    "INVALID_WITHDRAW_DATABASE"
  );

  const directory = fs.lstatSync(DELETE_DIR);

  ensure(
    directory.isDirectory() &&
    !directory.isSymbolicLink(),
    "INVALID_DELETION_DIRECTORY"
  );

  const entries = fs.readdirSync(
    DELETE_DIR,
    { withFileTypes: true }
  );

  ensure(
    entries.length <= 10000,
    "DELETION_SCAN_LIMIT"
  );

  const deletionRecords = [];
  const unexpectedEntries = [];

  for (const entry of entries) {

    if (
      !entry.isFile() ||
      !/^[a-f0-9]{64}\.json$/.test(entry.name)
    ) {

      unexpectedEntries.push(entry.name);
      continue;

    }

    const file = readJson(
      path.join(DELETE_DIR, entry.name)
    );

    deletionRecords.push({

      filename: entry.name,

      data: file.data,

      hash: file.hash

    });

  }

  deletionRecords.sort(
    (a, b) =>
      a.filename.localeCompare(b.filename)
  );

  const fingerprint = sha256(
    JSON.stringify({

      users: users.hash,

      withdrawals: withdrawals.hash,

      deletionRecords:
        deletionRecords.map(item => [
          item.filename,
          item.hash
        ]),

      unexpectedEntries:
        unexpectedEntries.sort()

    })
  );

  return {

    users: users.data,

    withdrawals: withdrawals.data,

    deletionRecords,

    unexpectedEntries:
      unexpectedEntries.length,

    fingerprint

  };

}


/* ==========================================
   WITHDRAWAL HOLD DIAGNOSTICS
========================================== */

function auditWithdrawals(source) {

  const requests = source.withdrawals.map(
    (item, index) => {

      ensure(

        isObject(item) &&
        validId(item.id) &&
        validId(item.uid) &&
        validAmount(item.amount),

        "INVALID_WITHDRAW_REQUEST"

      );

      return {

        number: index + 1,

        ...item,

        status: item.status || "pending"

      };

    }
  );

  const diagnostics = [];

  let holdNumber = 0;

  for (
    const [uid, account]
    of Object.entries(source.users)
  ) {

    const holds =
      account?.profile?.withdrawHold ?? [];

    ensure(
      Array.isArray(holds),
      "INVALID_HOLD_ARRAY"
    );

    for (const hold of holds) {

      holdNumber++;

      const item = isObject(hold)
        ? hold
        : {};

      const embedded = isObject(item.request)
        ? item.request
        : {};

      /* Known legacy ID candidates */

      const idFields = {

        id: item.id,

        withdrawId: item.withdrawId,

        transactionId: item.transactionId,

        requestId: item.requestId,

        wid: item.wid,

        "request.id": embedded.id

      };

      /* Known legacy amount candidates */

      const amountFields = {

        amount: item.amount,

        coins: item.coins,

        diamonds: item.diamonds,

        value: item.value,

        amt: item.amt,

        "request.amount": embedded.amount

      };


      /* Compare IDs without printing them */

      const idMatches = [];

      for (
        const [field, value]
        of Object.entries(idFields)
      ) {

        const candidate = idText(value);

        if (candidate === null) continue;

        for (const request of requests) {

          if (request.id !== candidate) {
            continue;
          }

          idMatches.push({

            field,

            requestNumber: request.number,

            sameOwner: request.uid === uid,

            exactStringMatch:
              value === request.id

          });

        }

      }


      /* Compare amount and owner candidates */

      const amountMatches = [];

      for (
        const [field, value]
        of Object.entries(amountFields)
      ) {

        const candidate = amountText(value);

        if (candidate === null) continue;

        for (const request of requests) {

          if (

            request.uid === uid &&

            String(request.amount) ===
              candidate

          ) {

            amountMatches.push({

              field,

              requestNumber: request.number,

              requestStatus: request.status

            });

          }

        }

      }


      const exactRequest = requests.find(
        request =>
          request.uid === uid &&
          request.id === item.id
      );


      diagnostics.push({

        holdNumber,

        recordType: valueType(hold),

        idType: valueType(item.id),

        amountType: valueType(item.amount),

        strictValid:

          isObject(hold) &&
          validId(item.id) &&
          validAmount(item.amount),

        embeddedRequestPresent:
          isObject(item.request),

        amountIsNumericString:

          typeof item.amount === "string" &&
          amountText(item.amount) !== null,

        idFieldsPresent:

          Object.keys(idFields).filter(
            field =>
              idFields[field] !== undefined
          ),

        amountFieldsPresent:

          Object.keys(amountFields).filter(
            field =>
              amountFields[field] !== undefined
          ),

        otherFieldsCount:

          Object.keys(item).filter(
            key => ![
              "id",
              "amount",
              "ts",
              "status",
              "request",
              "withdrawId",
              "transactionId",
              "requestId",
              "wid",
              "coins",
              "diamonds",
              "value",
              "amt"
            ].includes(key)
          ).length,

        directRequestMatch:
          exactRequest?.number ?? null,

        directAmountMatches:

          exactRequest

            ? amountText(item.amount) ===
              String(exactRequest.amount)

            : null,

        idMatches,

        amountMatches

      });

    }

  }

  console.log(
    "\n[WITHDRAWAL HOLD DIAGNOSTICS]"
  );

  console.log(
    JSON.stringify(diagnostics, null, 2)
  );

  const invalid = diagnostics.filter(
    item => !item.strictValid
  );

  return {

    withdrawals: requests.length,

    approved: requests.filter(
      item => item.status === "approved"
    ).length,

    active: requests.filter(
      item => [
        "pending",
        "processing"
      ].includes(item.status)
    ).length,

    holds: diagnostics.length,

    validHolds:
      diagnostics.length - invalid.length,

    invalidHolds: invalid.length,

    numericStringAmountHolds:
      diagnostics.filter(
        item => item.amountIsNumericString
      ).length,

    financialReviewRequired:
      invalid.length > 0,

    bankPaymentVerified: false,

    balancesModified: false

  };

}


/* ==========================================
   ACCOUNT DELETION PREFLIGHT

   Inspect metadata only.
   Never restore or delete any account.
========================================== */

function auditDeletion(source) {

  const records = [];

  const seen = new Set();

  let conflicts = 0;
  let invalid = 0;
  let duplicates = 0;

  const allowedEngineStates = [

    "queued",
    "purging",
    "local_done",
    "error"

  ];

  for (
    const [index, record]
    of source.deletionRecords.entries()
  ) {

    const item = isObject(record.data)
      ? record.data
      : {};

    const validUid = validId(item.uid);

    const validStatus = [

      "pending",
      "completed"

    ].includes(item.status);

    const filenameMatchesUid =

      validUid &&

      record.filename ===

        sha256(item.uid) + ".json";

    const accountExists =

      validUid &&

      Object.hasOwn(
        source.users,
        item.uid
      );

    const accountBlocked =

      accountExists &&

      source.users[item.uid]
        ?.profile?.accountBlocked === true;


    const validRecord =

      validUid &&

      validStatus &&

      filenameMatchesUid &&

      validId(item.requestId);


    const deletionCompleted =

      item.status === "completed" ||

      item.engineState === "local_done";


    const resurrectionConflict =

      deletionCompleted && accountExists;


    if (!validRecord) invalid++;

    if (resurrectionConflict) conflicts++;

    if (validUid) {

      if (seen.has(item.uid)) duplicates++;

      seen.add(item.uid);

    }


    records.push({

      recordNumber: index + 1,

      validRecord,

      filenameMatchesUid,

      requestIdPresent:
        validId(item.requestId),

      status:

        validStatus
          ? item.status
          : "unknown",

      engineState:

        allowedEngineStates.includes(
          item.engineState
        )

          ? item.engineState

          : item.engineState == null
            ? null
            : "other",

      accountExists,

      accountBlocked,

      deletionCompleted,

      resurrectionConflict

    });

  }

  console.log(
    "\n[ACCOUNT DELETION PREFLIGHT]"
  );

  console.log(
    JSON.stringify(records, null, 2)
  );

  return {

    deletionRecords: records.length,

    invalidRecords: invalid,

    duplicateRecords: duplicates,

    resurrectionConflicts: conflicts,

    unexpectedEntries:
      source.unexpectedEntries,

    reviewRequired:

      invalid > 0 ||

      duplicates > 0 ||

      conflicts > 0 ||

      source.unexpectedEntries > 0,

    tombstoneLoaderVerified: false,

    accountsModified: false

  };

}


/* ==========================================
   MAIN
========================================== */

function main() {

  console.log(
    "\n[LSP DATABASE V3.0H.4A] START"
  );

  console.log(
    "[MODE] READ_ONLY_DIAGNOSTIC"
  );

  const source = capture();

  const financial =
    auditWithdrawals(source);

  const deletion =
    auditDeletion(source);

  const current = capture();

  ensure(

    current.fingerprint ===
      source.fingerprint,

    "SOURCE_CHANGED_RETRY"

  );

  console.log(
    "[CHECK] SOURCE_STABILITY PASS"
  );

  console.log(
    "\n[LEGACY REVIEW REPORT]"
  );

  console.log(

    JSON.stringify({

      version: VERSION,

      financial,

      deletion,

      sourceStillMatches: true,

      sourceFilesModified: false,

      automaticRepair: false,

      automaticRefund: false,

      productionCutoverReady: false,

      productionCutover: false,

      status:

        financial.financialReviewRequired ||

        deletion.reviewRequired

          ? "REVIEW_REQUIRED"

          : "PASS_BASIC_DIAGNOSTICS"

    }, null, 2)

  );

  console.log(
    "[LSP DATABASE V3.0H.4A] DIAGNOSTIC COMPLETE"
  );

  console.log(
    "[LSP DATABASE V3.0H.4A] NO DATA MODIFIED"
  );

  console.log(
    "[LSP DATABASE V3.0H.4A] CUTOVER BLOCKED"
  );

}

try {

  main();

} catch (error) {

  process.exitCode = 1;

  const code = String(
    error.code || error.name || "ERROR"
  );

  console.error(

    "[LSP DATABASE V3.0H.4A] FAILED",

    /^[A-Z0-9_]{1,64}$/i.test(code)

      ? code

      : "DIAGNOSTIC_ERROR"

  );

}