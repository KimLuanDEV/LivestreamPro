"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const express = require("express");

const securityTransaction =
  require("../security-transaction.js");

const source = fs.readFileSync(
  "server.js",
  "utf8"
).replace(/\r\n/g, "\n");

/* R1.6.3B.1 — EXACT ROUTE EXTRACTION */

function extractRoute(startMarker, endMarker) {

  const start = source.indexOf(startMarker);

  assert.ok(
    start >= 0,
    "ROUTE_START_NOT_FOUND: " + startMarker
  );

  const end = source.indexOf(
    endMarker,
    start + startMarker.length
  );

  assert.ok(
    end > start,
    "ROUTE_END_NOT_FOUND: " + startMarker
  );

  const route = source.slice(
    start,
    end + endMarker.length
  );

  new vm.Script(route, {
    filename: startMarker
  });

  return route;

}

const routes = [

  extractRoute(
    'app.post(\n  "/api/diamonds/convert",',
    "\n}\n);"
  ),

  extractRoute(
    'app.post("/api/withdraw-request",',
    "\n});"
  ),

  extractRoute(
    'app.post("/api/admin/withdraw-action",',
    "\n});"
  )

];

assert.match(routes[0], /"\/api\/diamonds\/convert"/);
assert.match(routes[1], /"\/api\/withdraw-request"/);
assert.match(routes[2], /"\/api\/admin\/withdraw-action"/);

const app = express();

app.use(express.json());

const A = "LAB_USER_A";
const B = "LAB_USER_B";

const INITIAL_WALLET = 100000;
const INITIAL_GAME = 1000;

const CONVERT = "/api/diamonds/convert";
const WITHDRAW = "/api/withdraw-request";
const ADMIN = "/api/admin/withdraw-action";

let users;
let withdrawals;

let failUsers = false;
let failWithdraws = false;
let failNotification = false;
let sessionExpired = false;
let compareDelay = 0;

let passed = 0;
let failed = 0;

function clone(value) {
  return structuredClone(value);
}

function reset() {

  users = {};

  for (const uid of [A, B]) {

    users[uid] = {
      securityCode: "LAB_HASH",
      profile: {
        name: uid,
        coinReceived: INITIAL_WALLET,
        coins: INITIAL_GAME,
        diamondConversionHistory: [],
        withdrawHold: []
      },
      withdrawRefundRecords: []
    };

  }

  withdrawals = [];

  failUsers = false;
  failWithdraws = false;
  failNotification = false;
  sessionExpired = false;
  compareDelay = 0;

}

function wallet(uid = A) {
  return users[uid].profile.coinReceived;
}

function history(uid = A) {
  return users[uid].profile.diamondConversionHistory;
}

function holds(uid = A) {
  return users[uid].profile.withdrawHold;
}

function requestId() {
  return crypto.randomUUID();
}

function identity(cookie) {

  if (sessionExpired) return null;

  if (cookie === "lab=A") {
    return { uid: A, sessionId: "SESSION_A" };
  }

  if (cookie === "lab=B") {
    return { uid: B, sessionId: "SESSION_B" };
  }

  return null;

}

/* LAB AUTHENTICATION ONLY */

app.use((req, res, next) => {

  req.auth = identity(req.headers.cookie);

  if (req.headers.cookie === "lab=ADMIN") {
    req.lspAdminActorUid = "LAB_ADMIN";
  }

  next();

});

const context = vm.createContext({

  app,

  Buffer,

  console: {
    log() {},
    warn() {},
    error() {}
  },

  lspDeletionAsyncInFlight: 0,

  LSP_NATIVE_API_ENABLED: true,

  LSP_ALLOWED_ORIGINS: [
    "https://lab.invalid"
  ],

  lspNativeApiPolicy: {
    isScopedWriteRequest: () => false
  },

  isLspAllowedOrigin: origin =>
    origin === "https://lab.invalid",

  spiritAuth(req, res, next) {

    if (!req.auth) {

      return res.status(401).json({
        ok: false,
        error: "AUTH_REQUIRED"
      });

    }

    req.spiritUid = req.auth.uid;

    next();

  },

  securityAuth: {
    getIdentity: identity
  },

  securityTransaction,

  securityIDS: {
    record() {}
  },

  lspIDSClientIp: () => "127.0.0.1",

  bcrypt: {

    async compare(code, hash) {

      if (compareDelay) {

        await new Promise(resolve =>
          setTimeout(resolve, compareDelay)
        );

      }

      return (
        code === "123456" &&
        hash === "LAB_HASH"
      );

    }

  },

  /* LAB conversion arithmetic */

  diamondConvertIsValidNumber(value) {

    return (
      Number.isSafeInteger(value) &&
      value > 0 &&
      value <= 1000000000
    );

  },

  diamondConvertResult(amount) {

    const fee = Math.floor(amount * 0.1);

    return {
      fee,
      received: amount - fee
    };

  },

  loadUsers() {
    return clone(users);
  },

  saveUsers(db, requireFresh) {

    assert.equal(requireFresh, true);

    if (failUsers) {

      failUsers = false;

      const error = new Error("LAB_STORAGE_FAILURE");

      error.code = "LSP_WRITE_VERSION_CONFLICT";
      error.kind = "unavailable";

      throw error;

    }

    users = clone(db);

  },

  loadWithdraws() {
    return clone(withdrawals);
  },

  saveWithdraws(list) {

    if (failWithdraws) {

      failWithdraws = false;

      throw new Error("LAB_WITHDRAW_STORAGE_FAILURE");

    }

    withdrawals = clone(list);

  },

  emitCoinUpdate() {

    if (failNotification) {

      failNotification = false;

      throw new Error("LAB_NOTIFICATION_FAILURE");

    }

  },

  emitWithdrawUpdate() {},

  userInbox: new Map(),

  saveInbox() {}

});

for (const route of routes) {
  vm.runInContext(route, context);
}

let baseURL;

async function post(path, body, account = "A") {

  const response = await fetch(baseURL + path, {

    method: "POST",

    headers: {
      "Content-Type": "application/json",
      "Origin": "https://lab.invalid",
      "Cookie": "lab=" + account
    },

    body: JSON.stringify(body)

  });

  return {
    status: response.status,
    body: await response.json()
  };

}

function convertBody(id = requestId(), amount = 5000) {

  return {
    requestId: id,
    amount,
    securityCode: "123456"
  };

}

function withdrawBody(id = requestId(), amount = 5000) {

  return {
    requestId: id,
    amount,
    bank: "LAB_BANK",
    securityCode: "123456"
  };

}

async function adminAction(id, action) {

  return post(
    ADMIN,
    {
      withdrawId: id,
      action,
      note: ""
    },
    "ADMIN"
  );

}

async function test(name, callback) {

  reset();

  try {

    await callback();

    assert.equal(
      context.lspDeletionAsyncInFlight,
      0
    );

    passed++;

    console.log("[PASS]", name);

  } catch (error) {

    failed++;

    console.error(
      "[FAIL]",
      name,
      error.message
    );

  }

}

async function main() {

  console.log(
    "===== R1.6.3B FINANCIAL HTTP LAB ====="
  );

  const server = app.listen(0, "127.0.0.1");

  try {

    await new Promise((resolve, reject) => {

      server.once("listening", resolve);
      server.once("error", reject);

    });

    baseURL =
      "http://127.0.0.1:" +
      server.address().port;

    await test("CONVERT_SUCCESS", async () => {

      const body = convertBody();

      const r = await post(CONVERT, body);

      assert.equal(r.status, 200);
      assert.equal(r.body.ok, true);
      assert.equal(r.body.requestId, body.requestId);

      assert.equal(wallet(), 95000);
      assert.equal(history().length, 1);

      assert.equal(
        users[A].profile.coins,
        INITIAL_GAME + r.body.received
      );

    });

    await test("CONVERT_DUPLICATE_NO_DOUBLE_DEBIT", async () => {

      const body = convertBody();

      const first = await post(CONVERT, body);
      const retry = await post(CONVERT, body);

      assert.equal(first.body.ok, true);
      assert.equal(retry.body.duplicate, true);
      assert.equal(retry.body.requestId, body.requestId);
      assert.equal(wallet(), 95000);
      assert.equal(history().length, 1);

    });

    await test("CONVERT_UUID_CASE_NORMALIZATION", async () => {

      const body = convertBody();

      const first = await post(CONVERT, body);

      assert.equal(first.body.ok, true);

      const retry = await post(CONVERT, {
        ...body,
        requestId: body.requestId.toUpperCase()
      });

      assert.equal(retry.body.duplicate, true);
      assert.equal(wallet(), 95000);

    });

    await test("CONVERT_CHANGED_PAYLOAD_REJECTED", async () => {

      const body = convertBody();

      assert.equal(
        (await post(CONVERT, body)).body.ok,
        true
      );

      const retry = await post(CONVERT, {
        ...body,
        amount: 6000
      });

      assert.equal(retry.status, 409);
      assert.equal(wallet(), 95000);

    });

    await test("WITHDRAW_SUCCESS", async () => {

      const body = withdrawBody();

      const r = await post(WITHDRAW, body);

      assert.equal(r.body.ok, true);
      assert.equal(r.body.id, A + "_" + body.requestId);
      assert.equal(wallet(), 95000);
      assert.equal(holds().length, 1);
      assert.equal(withdrawals.length, 1);

    });

    await test("WITHDRAW_DUPLICATE_NO_DOUBLE_DEBIT", async () => {

      const body = withdrawBody();

      assert.equal(
        (await post(WITHDRAW, body)).body.ok,
        true
      );

      const retry = await post(WITHDRAW, body);

      assert.equal(retry.body.duplicate, true);
      assert.equal(wallet(), 95000);
      assert.equal(holds().length, 1);
      assert.equal(withdrawals.length, 1);

    });

    await test("WITHDRAW_CHANGED_BANK_REJECTED", async () => {

      const body = withdrawBody();

      assert.equal(
        (await post(WITHDRAW, body)).body.ok,
        true
      );

      const retry = await post(WITHDRAW, {
        ...body,
        bank: "OTHER_LAB_BANK"
      });

      assert.equal(retry.status, 409);
      assert.equal(wallet(), 95000);

    });

    await test("SECOND_PENDING_WITHDRAW_BLOCKED", async () => {

      assert.equal(
        (await post(WITHDRAW, withdrawBody())).body.ok,
        true
      );

      const second = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(second.status, 409);

      assert.equal(
        second.body.error,
        "WITHDRAWAL_ALREADY_PENDING"
      );

      assert.equal(wallet(), 95000);

    });

    await test("20_CONCURRENT_CONVERSIONS", async () => {

      compareDelay = 200;

      const body = convertBody();

      const results = await Promise.all(
        Array.from(
          { length: 20 },
          () => post(CONVERT, body)
        )
      );

      assert.ok(
        results.some(r => r.body.ok === true)
      );

      assert.ok(
        results.every(r =>
          r.body.ok === true ||
          (
            r.status === 429 &&
            r.body.error === "TRANSACTION_BUSY"
          )
        )
      );

      assert.equal(wallet(), 95000);
      assert.equal(history().length, 1);

    });

    await test("20_CONCURRENT_WITHDRAWALS", async () => {

      compareDelay = 200;

      const body = withdrawBody();

      const results = await Promise.all(
        Array.from(
          { length: 20 },
          () => post(WITHDRAW, body)
        )
      );

      assert.ok(
        results.some(r => r.body.ok === true)
      );

      assert.ok(
        results.every(r =>
          r.body.ok === true ||
          (
            r.status === 429 &&
            r.body.error === "TRANSACTION_BUSY"
          )
        )
      );

      assert.equal(wallet(), 95000);
      assert.equal(holds().length, 1);
      assert.equal(withdrawals.length, 1);

    });

    await test("WITHDRAW_CONVERT_SHARED_BALANCE", async () => {

      compareDelay = 200;

      const results = await Promise.all([

        post(WITHDRAW, withdrawBody(requestId(), 80000)),

        post(CONVERT, convertBody(requestId(), 80000))

      ]);

      assert.equal(
        results.filter(r => r.body.ok === true).length,
        1
      );

      assert.equal(wallet(), 20000);

    });

    await test("INVALID_SECURITY_CODE_NO_DEBIT", async () => {

      const r = await post(CONVERT, {
        ...convertBody(),
        securityCode: "WRONG"
      });

      assert.equal(r.status, 403);
      assert.equal(wallet(), INITIAL_WALLET);
      assert.equal(history().length, 0);

    });

    await test("WITHDRAW_INVALID_CODE_NO_DEBIT", async () => {

      const r = await post(WITHDRAW, {
        ...withdrawBody(),
        securityCode: "WRONG"
      });

      assert.equal(r.status, 403);
      assert.equal(wallet(), INITIAL_WALLET);
      assert.equal(holds().length, 0);

    });

    await test("CONVERT_INSUFFICIENT_BALANCE", async () => {

      const r = await post(
        CONVERT,
        convertBody(requestId(), 200000)
      );

      assert.equal(r.status, 400);
      assert.equal(wallet(), INITIAL_WALLET);

    });

    await test("WITHDRAW_INSUFFICIENT_BALANCE", async () => {

      const r = await post(
        WITHDRAW,
        withdrawBody(requestId(), 200000)
      );

      assert.equal(r.status, 400);
      assert.equal(wallet(), INITIAL_WALLET);

    });

    await test("CONVERT_STORAGE_FAILURE_RETRY", async () => {

      const body = convertBody();

      failUsers = true;

      const first = await post(CONVERT, body);

      assert.equal(first.status, 503);
      assert.equal(wallet(), INITIAL_WALLET);
      assert.equal(history().length, 0);

      const retry = await post(CONVERT, body);

      assert.equal(retry.body.ok, true);
      assert.equal(wallet(), 95000);
      assert.equal(history().length, 1);

    });

    await test("WITHDRAW_STORAGE_FAILURE_RETRY", async () => {

      const body = withdrawBody();

      failUsers = true;

      const first = await post(WITHDRAW, body);

      assert.equal(first.status, 503);
      assert.equal(wallet(), INITIAL_WALLET);
      assert.equal(holds().length, 0);

      const retry = await post(WITHDRAW, body);

      assert.equal(retry.body.ok, true);
      assert.equal(wallet(), 95000);
      assert.equal(withdrawals.length, 1);

    });

    await test("CONVERT_COMMITTED_BUT_UNCONFIRMED", async () => {

      const body = convertBody();

      failNotification = true;

      const first = await post(CONVERT, body);

      assert.equal(first.status, 500);
      assert.equal(wallet(), 95000);
      assert.equal(history().length, 1);

      const retry = await post(CONVERT, body);

      assert.equal(retry.body.duplicate, true);
      assert.equal(wallet(), 95000);
      assert.equal(history().length, 1);

    });

    await test("WITHDRAW_HOLD_RECOVERY", async () => {

      const body = withdrawBody();

      failWithdraws = true;

      const first = await post(WITHDRAW, body);

      assert.equal(first.status, 503);
      assert.equal(wallet(), 95000);
      assert.equal(holds().length, 1);
      assert.equal(withdrawals.length, 0);

      const retry = await post(WITHDRAW, body);

      assert.equal(retry.body.duplicate, true);
      assert.equal(wallet(), 95000);
      assert.equal(holds().length, 1);
      assert.equal(withdrawals.length, 1);

    });

    await test("UNRECOVERED_HOLD_BLOCKS_NEW_REQUEST", async () => {

      failWithdraws = true;

      const first = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(first.status, 503);

      const second = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(second.status, 409);

      assert.equal(
        second.body.error,
        "WITHDRAWAL_RECOVERY_REQUIRED"
      );

      assert.equal(wallet(), 95000);

    });

    await test("REFUND_NO_DOUBLE_CREDIT", async () => {

      const first = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(first.body.ok, true);

      const refund = await adminAction(
        first.body.id,
        "reject"
      );

      assert.equal(refund.body.ok, true);
      assert.equal(wallet(), INITIAL_WALLET);

      const retry = await adminAction(
        first.body.id,
        "reject"
      );

      assert.equal(retry.status, 400);
      assert.equal(wallet(), INITIAL_WALLET);

      assert.equal(
        users[A].withdrawRefundRecords.length,
        1
      );

    });

    await test("REFUND_PARTIAL_COMMIT_RECOVERY", async () => {

      const first = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(first.body.ok, true);

      failWithdraws = true;

      const refund = await adminAction(
        first.body.id,
        "reject"
      );

      assert.equal(refund.status, 503);
      assert.equal(wallet(), INITIAL_WALLET);
      assert.equal(withdrawals[0].status, "pending");

      const retry = await adminAction(
        first.body.id,
        "reject"
      );

      assert.equal(retry.body.ok, true);
      assert.equal(wallet(), INITIAL_WALLET);
      assert.equal(withdrawals[0].status, "rejected");

      assert.equal(
        users[A].withdrawRefundRecords.length,
        1
      );

    });

    await test("APPROVE_NO_SECOND_DEBIT", async () => {

      const first = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(first.body.ok, true);

      const approved = await adminAction(
        first.body.id,
        "approve"
      );

      assert.equal(approved.body.ok, true);
      assert.equal(wallet(), 95000);
      assert.equal(withdrawals[0].status, "approved");

    });

    await test("NON_ADMIN_REFUND_DENIED", async () => {

      const first = await post(
        WITHDRAW,
        withdrawBody()
      );

      assert.equal(first.body.ok, true);

      const r = await post(ADMIN, {

        withdrawId: first.body.id,
        action: "reject",
        note: ""

      });

      assert.equal(r.status, 403);
      assert.equal(wallet(), 95000);

    });

    await test("ACCOUNT_ISOLATION", async () => {

      const body = convertBody();

      assert.equal(
        (await post(CONVERT, body, "A")).body.ok,
        true
      );

      assert.equal(wallet(B), INITIAL_WALLET);

      assert.equal(
        (await post(CONVERT, body, "B")).body.ok,
        true
      );

      assert.equal(wallet(A), 95000);
      assert.equal(wallet(B), 95000);

      assert.equal(history(A).length, 1);
      assert.equal(history(B).length, 1);

    });

    await test("UNAUTHENTICATED_WITHDRAW_DENIED", async () => {

      const r = await post(
        WITHDRAW,
        withdrawBody(),
        "UNKNOWN"
      );

      assert.equal(r.status, 401);
      assert.equal(wallet(), INITIAL_WALLET);

    });

    await test("UNAUTHENTICATED_CONVERT_DENIED", async () => {

      const r = await post(
        CONVERT,
        convertBody(),
        "UNKNOWN"
      );

      assert.equal(r.status, 401);
      assert.equal(wallet(), INITIAL_WALLET);

    });

  } finally {

    await new Promise(resolve =>
      server.close(resolve)
    );

  }

  console.log("==============================");
  console.log(`TOTAL=${passed}/${passed + failed}`);
  console.log(`FAILED=${failed}`);

  process.exitCode = failed ? 1 : 0;

}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;

});