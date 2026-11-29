/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0B

   FOUNDATION CONNECTION TEST

   NO PRODUCTION DATA MODIFIED
========================================== */

"use strict";

const assert = require("node:assert/strict");

const db = require("./lsp-database");


async function runTests() {

  console.log(

    "\n[LSP DATABASE V3.0B] TEST START"

  );


  /* ======================================
     TEST 01 - DATABASE CONNECTION
  ====================================== */

  const health = await db.healthCheck();

  assert.equal(health.ok, true);

  assert.equal(health.encrypted, true);

  console.log(

    "[TEST] CONNECTION PASS",

    health

  );


  /* ======================================
     TEST 02 - PARAMETERIZED QUERY
  ====================================== */

  const parameter =

    await db.query(

      "SELECT $1::text AS result",

      ["LIVESTREAM_PRO"]

    );

  assert.equal(

    parameter.rows[0].result,

    "LIVESTREAM_PRO"

  );

  console.log(

    "[TEST] PARAMETERIZED_QUERY PASS"

  );


  /* ======================================
     TEST 03 - CONNECTION POOL
  ====================================== */

  const jobs = Array.from(

    { length: 20 },

    (_, index) => db.query(

      "SELECT $1::integer AS id",

      [index]

    )

  );

  const results =

    await Promise.all(jobs);

  results.forEach((item, index) => {

    assert.equal(

      item.rows[0].id,

      index

    );

  });

  assert.ok(

    db.stats().pool.total <= Number(

      process.env.LSP_DB_POOL_MAX || 5

    )

  );

  console.log(

    "[TEST] CONNECTION_POOL PASS"

  );


  /* ======================================
     TEST 04 - READ ONLY TRANSACTION
  ====================================== */

  const client =

    await db.getPool().connect();

  let broken = null;

  try {

    await client.query(

      "BEGIN READ ONLY"

    );

    const result = await client.query(

      "SELECT 100 + 200 AS total"

    );

    assert.equal(

      result.rows[0].total,

      300

    );

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch (error) {

      broken = error;

      throw error;

    } finally {

      client.release(broken || undefined);

    }

  }

  console.log(

    "[TEST] READ_ONLY_TRANSACTION PASS"

  );


  /* ======================================
     TEST 05 - SQL ERROR RECOVERY
  ====================================== */

  const before = db.stats().failed;

  await assert.rejects(

    db.query("SELECT 1 / 0"),

    error => error.code === "22012"

  );

  assert.equal(

    db.stats().failed,

    before + 1

  );

  const recovery =

    await db.query(

      "SELECT 1 AS healthy"

    );

  assert.equal(

    recovery.rows[0].healthy,

    1

  );

  console.log(

    "[TEST] ERROR_RECOVERY PASS"

  );


  /* ======================================
     FINAL REPORT
  ====================================== */

  const report = db.stats();

  assert.equal(report.active, 0);

  assert.equal(report.pool.waiting, 0);

  console.log(

    "\n[DATABASE STATS]"

  );

  console.log(

    JSON.stringify(report, null, 2)

  );

  console.log(

    "\n[LSP DATABASE V3.0B] ALL TESTS PASS"

  );

}


async function main() {

  try {

    await runTests();

  } catch (error) {

    const code = String(

      error?.code || error?.name || ""

    );

    console.error(

      "[LSP DATABASE V3.0B] TEST FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

        ? code

        : "UNKNOWN_ERROR"

    );

    process.exitCode = 1;

  } finally {

    try {

      await db.close();

      console.log(

        "[LSP DATABASE] POOL CLOSED"

      );

    } catch {

      process.exitCode = 1;

      console.error(

        "[LSP DATABASE] POOL_CLOSE_FAILED"

      );

    }

  }

}

main();