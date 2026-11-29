/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0G.3

   RAM CACHE & REPOSITORY TEST

   NO PRODUCTION DATA MODIFIED
========================================== */

"use strict";

const assert = require("node:assert/strict");

const { performance } =
  require("node:perf_hooks");

const db = require("./lsp-database");

const { createCache } =
  require("./lsp-ram-cache");

const { createRepository } =
  require("./lsp-repository");


function pass(name) {

  console.log("[TEST]", name, "PASS");

}


/* ==========================================
   RAM CACHE TESTS
========================================== */

async function testCache() {

  let time = 0;

  let loads = 0;


  const cache = createCache({

    maxEntries: 2,

    ttlMs: 1000,

    maxPending: 8,

    now: () => time

  });


  async function loader() {

    loads++;

    return {

      name: "TEST_PROFILE",

      nested: { value: 1 }

    };

  }


  /* TEST 01 - CACHE HIT */

  await cache.get("A", loader);

  await cache.get("A", loader);

  assert.equal(loads, 1);

  assert.equal(cache.stats().hits, 1);

  pass("CACHE_HIT");


  /* TEST 02 - TTL EXPIRATION */

  time = 1001;

  await cache.get("A", loader);

  assert.equal(loads, 2);

  assert.equal(cache.stats().expired, 1);

  pass("TTL_EXPIRATION");


  /* TEST 03 - LRU EVICTION */

  await cache.get("B", loader);

  await cache.get("A", loader);

  await cache.get("C", loader);

  assert.equal(cache.stats().entries, 2);

  assert.equal(cache.stats().evictions, 1);


  const before = loads;

  await cache.get("B", loader);

  assert.equal(loads, before + 1);

  pass("LRU_EVICTION");


  /* TEST 04 - CLONE PROTECTION */

  const original = await cache.get(

    "B",

    loader

  );

  original.nested.value = 999;


  const unchanged = await cache.get(

    "B",

    loader

  );


  assert.equal(

    unchanged.nested.value,

    1

  );

  pass("CLONE_PROTECTION");


  /* TEST 05 - INVALIDATION */

  cache.invalidate("B");

  const previous = loads;

  await cache.get("B", loader);

  assert.equal(loads, previous + 1);

  pass("CACHE_INVALIDATION");


  /* TEST 06 - SINGLE FLIGHT */

  cache.clear();

  let parallelLoads = 0;


  const results = await Promise.all(

    Array.from(

      { length: 50 },

      () => cache.get(

        "SHARED",

        async () => {

          parallelLoads++;

          return { ok: true };

        }

      )

    )

  );


  assert.equal(parallelLoads, 1);

  assert.equal(results.length, 50);

  assert.ok(

    results.every(item => item.ok)

  );

  pass("SINGLE_FLIGHT_50_REQUESTS");


  /* TEST 07 - LOADER FAILURE */

  await assert.rejects(

    cache.get("ERROR", async () => {

      throw new Error("EXPECTED_ERROR");

    }),

    /EXPECTED_ERROR/

  );


  const recovered = await cache.get(

    "ERROR",

    async () => ({ recovered: true })

  );


  assert.equal(recovered.recovered, true);

  pass("LOADER_ERROR_RECOVERY");


  /* TEST 08 - STALE INFLIGHT PROTECTION */

  let releaseOld;

  const oldValue = new Promise(resolve => {

    releaseOld = resolve;

  });


  const oldRequest = cache.get(

    "STALE",

    () => oldValue

  );


  cache.invalidate("STALE");


  await cache.get(

    "STALE",

    async () => ({ value: "NEW" })

  );


  releaseOld({ value: "OLD" });

  await oldRequest;


  const latest = await cache.get(

    "STALE",

    async () => ({ value: "UNEXPECTED" })

  );


  assert.equal(latest.value, "NEW");

  pass("STALE_INFLIGHT_PROTECTION");


  /* TEST 09 - CACHE LOAD LIMIT */

  const bounded = createCache({

    maxEntries: 10,

    maxPending: 2

  });


  let release;

  const hold = new Promise(resolve => {

    release = resolve;

  });


  const p1 = bounded.get("ONE", () => hold);

  const p2 = bounded.get("TWO", () => hold);


  try {

    await assert.rejects(

      bounded.get(

        "THREE",

        async () => true

      ),

      /CACHE_LOAD_LIMIT/

    );

  } finally {

    release({ ok: true });

    await Promise.all([p1, p2]);

  }


  assert.equal(bounded.stats().pending, 0);

  pass("CACHE_LOAD_LIMIT");


  /* TEST 10 - EXPIRED ENTRY CLEANUP */

  time += 5000;

  cache.prune();

  assert.equal(cache.stats().entries, 0);

  pass("EXPIRED_ENTRY_CLEANUP");


  console.log(

    "[CACHE TEST STATS]",

    JSON.stringify(cache.stats(), null, 2)

  );

}


/* ==========================================
   REAL POSTGRESQL STAGING READ TEST
========================================== */

async function testRepository() {

  let repositoryQueries = 0;


  const repository = createRepository({

    query: async (...args) => {

      repositoryQueries++;

      return db.query(...args);

    }

  });


  /* Pick one existing UID without logging it */

  const accounts = await db.query(`

    SELECT uid

    FROM lsp_migration.accounts

    ORDER BY uid COLLATE "C"

    LIMIT 1

  `);


  assert.equal(accounts.rowCount, 1);

  const uid = accounts.rows[0].uid;


  /* TEST 11 - COLD PROFILE QUERY */

  const coldStart = performance.now();

  const profile =

    await repository.getPublicProfile(uid);


  const coldMs =

    performance.now() - coldStart;


  assert.ok(profile);

  assert.equal(profile.uid, uid);

  assert.equal(repositoryQueries, 1);

  pass("POSTGRESQL_PROFILE_READ");


  /* TEST 12 - PUBLIC FIELD ALLOWLIST */

  assert.deepEqual(

    Object.keys(profile).sort(),

    [

      "uid",
      "name",
      "avatar",
      "cover",
      "bio",
      "level",
      "verified"

    ].sort()

  );

  pass("PRIVATE_DATA_EXCLUSION");


  /* TEST 13 - WARM CACHE BENCHMARK */

  const warmStart = performance.now();


  for (let i = 0; i < 100; i++) {

    const result =

      await repository.getPublicProfile(uid);

    assert.deepEqual(result, profile);

  }


  const warmTotalMs =

    performance.now() - warmStart;


  assert.equal(repositoryQueries, 1);

  pass("PROFILE_CACHE_100_READS");


  /* TEST 14 - CONCURRENT DATABASE READ */

  repository.invalidateProfile(uid);

  const before = repositoryQueries;


  const batch = await Promise.all(

    Array.from(

      { length: 30 },

      () => repository.getPublicProfile(uid)

    )

  );


  assert.equal(batch.length, 30);

  assert.ok(

    batch.every(

      item => item.uid === uid

    )

  );


  assert.equal(

    repositoryQueries - before,

    1

  );

  pass("POSTGRESQL_SINGLE_FLIGHT");


  /* TEST 15 - DIRECT WALLET READ */

  const beforeWallet = repositoryQueries;


  const wallet1 =

    await repository.getWallet(uid);

  const wallet2 =

    await repository.getWallet(uid);


  assert.ok(wallet1);

  assert.deepEqual(wallet1, wallet2);

  assert.equal(

    repositoryQueries - beforeWallet,

    2

  );


  const expectedWallet = await db.query(`

    SELECT

      profile_data->>'coins'
        AS coins,

      profile_data->>'coinDeposit'
        AS "coinDeposit",

      profile_data->>'coinSent'
        AS "coinSent",

      profile_data->>'coinReceived'
        AS "coinReceived"

    FROM lsp_migration.accounts

    WHERE uid = $1

  `, [uid]);


  for (const field of [

    "coins",

    "coinDeposit",

    "coinSent",

    "coinReceived"

  ]) {

    assert.equal(

      wallet1[field],

      expectedWallet.rows[0][field]

    );

  }

  pass("WALLET_DIRECT_READ_NO_CACHE");


  /* TEST 16 - FRIENDSHIP DIRECTION */

  const friends = await db.query(`

    SELECT owner_uid, target_uid

    FROM lsp_social_stage.edges

    WHERE kind = 'friends'

    LIMIT 1

  `);


  if (friends.rowCount > 0) {

    const item = friends.rows[0];

    const relation =

      await repository.getRelationship(

        item.owner_uid,

        item.target_uid

      );


    assert.equal(relation.friends, true);

    pass("FRIENDSHIP_BIDIRECTIONAL");

  } else {

    console.log(

      "[TEST] FRIENDSHIP_BIDIRECTIONAL SKIP"

    );

  }


  /* TEST 17 - FOLLOW DIRECTION */

  const follow = await db.query(`

    SELECT owner_uid, target_uid

    FROM lsp_social_stage.edges

    WHERE kind = 'friendRequests'

    LIMIT 1

  `);


  if (follow.rowCount > 0) {

    const item = follow.rows[0];


    const outgoing =

      await repository.getRelationship(

        item.target_uid,

        item.owner_uid

      );


    const incoming =

      await repository.getRelationship(

        item.owner_uid,

        item.target_uid

      );


    assert.equal(outgoing.following, true);

    assert.equal(incoming.incomingRequest, true);

    pass("FOLLOW_DIRECTION");

  } else {

    console.log(

      "[TEST] FOLLOW_DIRECTION SKIP"

    );

  }


  /* FINAL REPORT */

  console.log(

    "\n[REPOSITORY PERFORMANCE REPORT]"

  );


  console.log(

    JSON.stringify({

      coldProfileMs:

        Number(coldMs.toFixed(4)),

      warmCacheReads: 100,

      warmCacheTotalMs:

        Number(warmTotalMs.toFixed(4)),

      warmCacheAverageMs:

        Number(

          (warmTotalMs / 100).toFixed(6)

        ),

      warmCacheDatabaseQueries: 0,

      concurrentRequests: 30,

      concurrentDatabaseQueries: 1,

      repositoryQueries,

      ...repository.stats(),

      productionCutover: false

    }, null, 2)

  );


  repository.clearCache();

}


/* ==========================================
   MAIN
========================================== */

async function main() {

  let passed = false;


  console.log(

    "\n[LSP DATABASE V3.0G] TEST START"

  );


  try {

    await testCache();

    await db.healthCheck();

    await testRepository();

    passed = true;


  } catch (error) {

    process.exitCode = 1;


    const code = String(

      error.code ||

      error.message ||

      "TEST_FAILED"

    );


    console.error(

      "[LSP DATABASE V3.0G] FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

        ? code

        : "TEST_FAILED"

    );


  } finally {

    try {

      await db.close();

      console.log(

        "[LSP DATABASE] POOL CLOSED"

      );

    } catch {

      passed = false;

      process.exitCode = 1;

      console.error(

        "[DATABASE] POOL_CLOSE_FAILED"

      );

    }

  }


  if (passed) {

    console.log(

      "[LSP DATABASE V3.0G] ALL TESTS PASS"

    );

    console.log(

      "[LSP DATABASE V3.0G] PRODUCTION DATA NOT MODIFIED"

    );

  }

}


main();