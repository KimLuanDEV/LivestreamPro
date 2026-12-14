"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const engine = require("../security-transaction.js");

let passed = 0;
let failed = 0;

async function test(name, callback) {

  try {
    await callback();

    passed++;

    console.log("[PASS]", name);

  } catch (error) {

    failed++;

    console.error("[FAIL]", name, error.message);

  }

}

async function transaction(uid, callback) {

  const release = engine.acquireFinancialLock(uid);

  if (!release) {
    return "TRANSACTION_BUSY";
  }

  try {

    return await callback();

  } finally {

    release();

  }

}

function deferred() {

  let resolve;

  const promise = new Promise(r => {
    resolve = r;
  });

  return { promise, resolve };

}

const source = fs.readFileSync("server.js", "utf8");

(async () => {

  console.log(
    "===== R1.3.6 FINANCIAL CONCURRENT LAB ====="
  );

  await test("INVALID_UID_REJECTED", () => {

    for (const uid of [
      null,
      undefined,
      "",
      123,
      "x".repeat(129)
    ]) {
      assert.equal(
        engine.acquireFinancialLock(uid),
        null
      );
    }

  });

  await test("FIRST_LOCK_ACQUIRED", () => {

    const release = engine.acquireFinancialLock("USER_A");

    assert.equal(typeof release, "function");
    assert.equal(release(), true);

  });

  await test("SAME_UID_BLOCKED", () => {

    const release = engine.acquireFinancialLock("USER_A");

    try {

      assert.equal(
        engine.acquireFinancialLock("USER_A"),
        null
      );

    } finally {
      release();
    }

  });

  await test("DIFFERENT_UID_ALLOWED", () => {

    const a = engine.acquireFinancialLock("USER_A");
    const b = engine.acquireFinancialLock("USER_B");

    try {

      assert.equal(typeof a, "function");
      assert.equal(typeof b, "function");

    } finally {
      a?.();
      b?.();
    }

  });

  await test("LOCK_REUSABLE_AFTER_RELEASE", () => {

    const first = engine.acquireFinancialLock("USER_A");

    first();

    const second = engine.acquireFinancialLock("USER_A");

    assert.equal(typeof second, "function");

    second();

  });

  await test("DUPLICATE_RELEASE_SAFE", () => {

    const release = engine.acquireFinancialLock("USER_A");

    assert.equal(release(), true);
    assert.equal(release(), false);

  });

  await test("STALE_LEASE_CANNOT_RELEASE_NEW_LOCK", () => {

    const first = engine.acquireFinancialLock("USER_A");

    first();

    const second = engine.acquireFinancialLock("USER_A");

    try {

      assert.equal(first(), false);

      assert.equal(
        engine.acquireFinancialLock("USER_A"),
        null
      );

    } finally {
      second();
    }

  });

  await test("LOCK_CAPACITY_LIMIT", () => {

    const releases = [];

    try {

      for (let i = 0; i < 100; i++) {

        const release =
          engine.acquireFinancialLock("CAPACITY_" + i);

        assert.equal(typeof release, "function");

        releases.push(release);

      }

      assert.equal(
        engine.acquireFinancialLock("OVER_CAPACITY"),
        null
      );

    } finally {

      releases.forEach(release => release());

    }

    const next =
      engine.acquireFinancialLock("OVER_CAPACITY");

    assert.equal(typeof next, "function");

    next();

  });

  await test("20_CONCURRENT_SAME_UID", async () => {

    const gate = deferred();

    let executed = 0;

    const tasks = Array.from(
      { length: 20 },
      () => transaction("USER_A", async () => {

        executed++;

        await gate.promise;

        return "SUCCESS";

      })
    );

    gate.resolve();

    const results = await Promise.all(tasks);

    assert.equal(executed, 1);

    assert.equal(
      results.filter(x => x === "SUCCESS").length,
      1
    );

    assert.equal(
      results.filter(x => x === "TRANSACTION_BUSY").length,
      19
    );

  });

  await test("WITHDRAW_CONVERT_SHARED_LOCK", async () => {

    const gate = deferred();

    let balance = 10000;

    const withdraw = transaction(
      "WALLET_USER",
      async () => {

        await gate.promise;

        balance -= 7000;

        return "SUCCESS";

      }
    );

    const convert = await transaction(
      "WALLET_USER",
      async () => {

        balance -= 7000;

        return "SUCCESS";

      }
    );

    gate.resolve();

    assert.equal(await withdraw, "SUCCESS");
    assert.equal(convert, "TRANSACTION_BUSY");
    assert.equal(balance, 3000);

  });

  await test("CONVERT_WITHDRAW_SHARED_LOCK", async () => {

    const gate = deferred();

    const convert = transaction(
      "WALLET_USER",
      async () => {

        await gate.promise;

        return "CONVERT_SUCCESS";

      }
    );

    const withdraw = await transaction(
      "WALLET_USER",
      async () => "WITHDRAW_SUCCESS"
    );

    gate.resolve();

    assert.equal(await convert, "CONVERT_SUCCESS");
    assert.equal(withdraw, "TRANSACTION_BUSY");

  });

  await test("EXCEPTION_RELEASES_LOCK", async () => {

    await assert.rejects(

      transaction("USER_A", async () => {

        throw new Error("SIMULATED_STORAGE_FAILURE");

      }),

      /SIMULATED_STORAGE_FAILURE/

    );

    assert.equal(

      await transaction("USER_A", async () => "SUCCESS"),

      "SUCCESS"

    );

  });

  await test("EARLY_REJECTION_RELEASES_LOCK", async () => {

    assert.equal(

      await transaction("USER_A", async () => "REJECTED"),

      "REJECTED"

    );

    assert.equal(

      await transaction("USER_A", async () => "SUCCESS"),

      "SUCCESS"

    );

  });

  await test("SECURITY_CHECK_LOCK_INDEPENDENT", async () => {

    const release = engine.acquireFinancialLock("SEC_USER");

    try {

      const result = await engine.verifySecurityCode(
        "SEC_USER",
        "123456",
        "TEST_HASH",
        async () => true
      );

      assert.equal(result.ok, true);

      assert.equal(
        engine.acquireFinancialLock("SEC_USER"),
        null
      );

    } finally {

      release();

    }

  });

  await test("CONVERT_UUID_NORMALIZATION", () => {

    const match = source.match(
      /const requestId = String\(\s*req\.body\?\.requestId \|\| ""\s*\)\.toLowerCase\(\);/
    );

    assert.ok(match);

    const context = vm.createContext({
      req: {
        body: {
          requestId:
            "ABCDEF12-1234-4123-8123-ABCDEF123456"
        }
      }
    });

    const result = vm.runInContext(
      match[0] + "\nrequestId;",
      context
    );

    assert.equal(
      result,
      "abcdef12-1234-4123-8123-abcdef123456"
    );

  });

  await test("LEGACY_UPPERCASE_UUID_MATCH", () => {

    const match = source.match(
      /const previous = history\.find\(\s*item =>\s*typeof item\?\.id === "string" &&\s*item\.id\.toLowerCase\(\) === requestId\s*\);/
    );

    assert.ok(match);

    const context = vm.createContext({

      requestId:
        "abcdef12-1234-4123-8123-abcdef123456",

      history: [
        null,
        {},
        {
          id: "ABCDEF12-1234-4123-8123-ABCDEF123456",
          amount: 5000
        }
      ]

    });

    const result = vm.runInContext(
      match[0] + "\nprevious;",
      context
    );

    assert.equal(result.amount, 5000);

  });

  await test("BOTH_ROUTES_LOCK_BEFORE_VERIFICATION", () => {

    const convertStart = source.indexOf(
      '"/api/diamonds/convert",'
    );

    const withdrawStart = source.indexOf(
      'app.post("/api/withdraw-request",'
    );

    const withdrawEnd = source.indexOf(
      "ADMIN - DIAMOND TRANSFER APPROVAL",
      withdrawStart
    );

    assert.ok(convertStart >= 0);
    assert.ok(withdrawStart > convertStart);
    assert.ok(withdrawEnd > withdrawStart);

    const routes = [
      source.slice(convertStart, withdrawStart),
      source.slice(withdrawStart, withdrawEnd)
    ];

    for (const route of routes) {

      const acquire = route.indexOf(
        "securityTransaction.acquireFinancialLock(uid)"
      );

      const verify = route.indexOf(
        "securityTransaction.verifySecurityCode("
      );

      const save = route.indexOf(
        "saveUsers(db, true)"
      );

      const release = route.lastIndexOf(
        "releaseFinancialLock();"
      );

      assert.ok(acquire >= 0);
      assert.ok(verify > acquire);
      assert.ok(save > verify);
      assert.ok(release > save);

      assert.match(
        route,
        /finally\s*\{\s*if \(releaseFinancialLock\)/
      );

    }

  });

  console.log("==============================");

  console.log(`TOTAL=${passed}/${passed + failed}`);
  console.log(`FAILED=${failed}`);

  process.exitCode = failed ? 1 : 0;

})().catch(error => {

  console.error(error);

  process.exitCode = 1;

});