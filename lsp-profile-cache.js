/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.3B

   PROTECTED PROFILE CACHE
   PUBLIC PROFILE COMPATIBILITY
   BOUNDED MEMORY
   INVALIDATION PROTECTION
   PERFORMANCE BENCHMARK

   CANDIDATE READ ONLY
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const assert = require("node:assert/strict");

const { performance } =
  require("node:perf_hooks");

const { isDeepStrictEqual } =
  require("node:util");

const { createCache } =
  require("./lsp-ram-cache");

const {
  createProfileRepository,
  readSource,
  fingerprint
} = require("./lsp-profile-repository");

const db = require("./lsp-database");

const VERSION = "V3.0I.3B";

const MAX_ENTRIES = 128;
const TTL_MS = 30000;
const MAX_PENDING = 2;
const MAX_CALLERS = 16;

const MAX_PROFILE_BYTES =
  16 * 1024;

const DEFAULT_AVATAR =
  "/icons/icon-192.png";

const DEFAULT_COVER =
  "/assets/default-cover-v2.jpg";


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

function roundMs(value) {
  return Number(value.toFixed(3));
}

function validateUid(uid) {
  ensure(
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 256 &&
    !uid.includes("\0"),
    "INVALID_PROFILE_CACHE_UID"
  );
}


/* ==========================================
   LEGACY COVER COMPATIBILITY

   Match current server.js normalization.
========================================== */

function normalizeCover(url) {
  if (
    typeof url !== "string" ||
    !url.trim()
  ) {
    return DEFAULT_COVER;
  }

  url = url.trim();

  const legacyCover =
    /^(?:https:\/\/(?:www\.)?livestreampro\.tv)?\/assets\/default-cover\.(?:jpg|png)(?:[?#].*)?$/i;

  if (legacyCover.test(url)) {
    return DEFAULT_COVER;
  }

  if (url.startsWith("/covers/")) {
    return (
      (process.env.R2_PUBLIC_URL || "") +
      url
    );
  }

  return url;
}


/* ==========================================
   LEGACY PUBLIC PROFILE CONTRACT

   Independent reference projection.
========================================== */

function legacyPublicProfile(
  uid,
  profile
) {
  let avatar = profile.avatar;

  if (
    !avatar ||
    (
      typeof avatar === "string" &&
      avatar.startsWith(
        "/assets/default-cover.png"
      )
    )
  ) {
    avatar = DEFAULT_AVATAR;
  }

  return {
    uid,

    name: profile.name || "User",

    avatar: avatar || "",

    cover: normalizeCover(
      profile.cover
    ),

    bio: profile.bio || "",

    level: profile.level || 1,

    verified: Boolean(
      profile.verified
    )
  };
}


/* ==========================================
   STRICT PUBLIC PROFILE VALIDATION

   Only scalar public fields may enter
   the RAM cache.
========================================== */

function validatePublicProfile(
  uid,
  profile
) {
  if (profile === null) {
    return null;
  }

  ensure(
    profile &&
    typeof profile === "object" &&
    !Array.isArray(profile),
    "INVALID_PUBLIC_PROFILE"
  );

  const fields = [
    "uid",
    "name",
    "avatar",
    "cover",
    "bio",
    "level",
    "verified"
  ];

  ensure(
    Object.keys(profile).length ===
      fields.length &&

    fields.every(field =>
      Object.hasOwn(profile, field)
    ),

    "UNEXPECTED_PUBLIC_PROFILE_FIELDS"
  );

  ensure(
    profile.uid === uid,
    "PUBLIC_PROFILE_UID_MISMATCH"
  );

  for (const field of [
    "name",
    "avatar",
    "cover",
    "bio"
  ]) {
    ensure(
      typeof profile[field] === "string",
      "INVALID_PUBLIC_PROFILE_FIELD"
    );
  }

  ensure(
    Number.isSafeInteger(profile.level) &&
    profile.level >= 1 &&
    typeof profile.verified === "boolean",

    "INVALID_PUBLIC_PROFILE_METADATA"
  );

  ensure(
    Buffer.byteLength(
      JSON.stringify(profile),
      "utf8"
    ) <= MAX_PROFILE_BYTES,

    "PUBLIC_PROFILE_TOO_LARGE"
  );

  return profile;
}


/* ==========================================
   PROTECTED PROFILE CACHE

   Internal candidate data only.

   This module does not authorize viewers.
========================================== */

function createProfileCache({
  repository =
    createProfileRepository(),

  clock =
    () => performance.now()

} = {}) {

  const cache = createCache({
    maxEntries: MAX_ENTRIES,
    ttlMs: TTL_MS,
    maxPending: MAX_PENDING,
    now: clock
  });

  let generation = Symbol();

  let activeCallers = 0;

  const counters = {
    requests: 0,

    completed: 0,

    errors: 0,

    rejectedCallers: 0,

    invalidatedReads: 0,

    invalidations: 0,

    peakCallers: 0
  };


  /* ======================================
     BOUNDED CACHED PROFILE READ
  ====================================== */

  async function get(uid) {
    validateUid(uid);

    counters.requests++;

    if (activeCallers >= MAX_CALLERS) {
      counters.rejectedCallers++;

      throw new Error(
        "PROFILE_CACHE_CALLER_LIMIT"
      );
    }

    activeCallers++;

    counters.peakCallers = Math.max(
      counters.peakCallers,
      activeCallers
    );

    const capturedGeneration =
      generation;

    try {
      const result = await cache.get(

        `public-profile:${uid}`,

        async () => {

          const profile =
            await repository.getPublicProfile(
              uid,
              normalizeCover
            );

          return validatePublicProfile(
            uid,
            profile
          );
        }

      );

      /*
         Do not return results from
         an invalidated cache generation.
      */

      if (
        capturedGeneration !== generation
      ) {
        counters.invalidatedReads++;

        throw new Error(
          "PROFILE_CACHE_INVALIDATED"
        );
      }

      counters.completed++;

      return result;

    } catch (error) {
      counters.errors++;

      throw error;

    } finally {
      activeCallers--;
    }
  }


  /* ======================================
     CONSERVATIVE INVALIDATION

     Clear all entries and invalidate
     every outstanding read.

     No unbounded per-UID version map.
  ====================================== */

  function clear() {
    generation = Symbol();

    cache.clear();

    counters.invalidations++;
  }

  function invalidate(uid) {
    validateUid(uid);

    clear();
  }


  /* ======================================
     MONITORING
  ====================================== */

  function stats() {
    return {
      version: VERSION,

      mode: "CANDIDATE_ONLY",

      ...counters,

      activeCallers,

      maxCallers: MAX_CALLERS,

      maxProfileBytes:
        MAX_PROFILE_BYTES,

      cache: cache.stats(),

      authorizationEnabled: false,

      walletCacheEnabled: false
    };
  }

  return Object.freeze({
    get,
    clear,
    invalidate,
    stats
  });
}


/* ==========================================
   SYNTHETIC SELF TESTS
========================================== */

async function selfTest() {

  const uid = "TEST_PROFILE";

  function fixture(id = uid) {
    return {
      uid: id,

      name: "Synthetic User",

      avatar: DEFAULT_AVATAR,

      cover: DEFAULT_COVER,

      bio: "",

      level: 1,

      verified: false
    };
  }

  let time = 10000;
  let queries = 0;

  const repository = {
    async getPublicProfile(id) {
      queries++;

      return fixture(id);
    }
  };

  const engine = createProfileCache({
    repository,
    clock: () => time
  });


  /* TEST 1 - COLD AND WARM READ */

  await engine.get(uid);
  await engine.get(uid);

  assert.equal(queries, 1);

  assert.equal(
    engine.stats().cache.hits,
    1
  );

  pass("COLD_WARM_CACHE");


  /* TEST 2 - MUTATION ISOLATION */

  const copy = await engine.get(uid);

  copy.name = "Modified";

  const original = await engine.get(uid);

  assert.equal(
    original.name,
    "Synthetic User"
  );

  pass("CACHE_MUTATION_ISOLATION");


  /* TEST 3 - TTL EXPIRATION */

  time += TTL_MS + 1;

  await engine.get(uid);

  assert.equal(queries, 2);

  pass("CACHE_TTL_EXPIRATION");


  /* TEST 4 - SINGLE FLIGHT */

  engine.clear();

  queries = 0;

  const concurrent = await Promise.all(

    Array.from(
      { length: 12 },
      () => engine.get(uid)
    )

  );

  assert.equal(queries, 1);

  assert.equal(concurrent.length, 12);

  assert.ok(
    concurrent.every(value =>
      isDeepStrictEqual(
        value,
        fixture()
      )
    )
  );

  pass("SINGLE_FLIGHT_COALESCING");


  /* TEST 5 - CACHE INVALIDATION */

  engine.invalidate(uid);

  queries = 0;

  await engine.get(uid);

  assert.equal(queries, 1);

  pass("PROFILE_INVALIDATION");


  /* TEST 6 - INVALIDATION DURING LOAD */

  let release;

  const delayed = createProfileCache({
    repository: {
      async getPublicProfile() {

        return new Promise(resolve => {
          release = resolve;
        });

      }
    }
  });

  const oldRead = delayed.get(uid);

  const oldReadRejected =
    assert.rejects(
      oldRead,
      /PROFILE_CACHE_INVALIDATED/
    );

  await Promise.resolve();

  assert.equal(
    typeof release,
    "function"
  );

  delayed.invalidate(uid);

  release(fixture());

  await oldReadRejected;

  assert.equal(
    delayed.stats().cache.entries,
    0
  );

  pass("STALE_INFLIGHT_READ_REJECTED");


  /* TEST 7 - NO NEGATIVE CACHE */

  let missingQueries = 0;

  const missing = createProfileCache({
    repository: {
      async getPublicProfile() {
        missingQueries++;

        return null;
      }
    }
  });

  assert.equal(
    await missing.get(uid),
    null
  );

  assert.equal(
    await missing.get(uid),
    null
  );

  assert.equal(missingQueries, 2);

  pass("NEGATIVE_CACHE_DISABLED");


  /* TEST 8 - DATABASE ERROR RECOVERY */

  let failed = false;

  const errorEngine = createProfileCache({
    repository: {
      async getPublicProfile() {
        if (!failed) {
          failed = true;

          throw new Error(
            "SYNTHETIC_DB_FAILURE"
          );
        }

        return fixture();
      }
    }
  });

  await assert.rejects(
    errorEngine.get(uid),
    /SYNTHETIC_DB_FAILURE/
  );

  assert.equal(
    errorEngine.stats().cache.entries,
    0
  );

  assert.deepEqual(
    await errorEngine.get(uid),
    fixture()
  );

  pass("DATABASE_ERROR_RECOVERY");


  /* TEST 9 - PAYLOAD LIMIT */

  const oversized = createProfileCache({
    repository: {
      async getPublicProfile() {
        return {
          ...fixture(),

          bio: "x".repeat(
            MAX_PROFILE_BYTES + 1
          )
        };
      }
    }
  });

  await assert.rejects(
    oversized.get(uid),
    /PUBLIC_PROFILE_TOO_LARGE/
  );

  assert.equal(
    oversized.stats().cache.entries,
    0
  );

  pass("PROFILE_PAYLOAD_LIMIT");


  /* TEST 10 - FIELD ALLOWLIST */

  const unsafe = createProfileCache({
    repository: {
      async getPublicProfile() {
        return {
          ...fixture(),

          coins: 1000
        };
      }
    }
  });

  await assert.rejects(
    unsafe.get(uid),
    /UNEXPECTED_PUBLIC_PROFILE_FIELDS/
  );

  pass("PUBLIC_FIELD_ALLOWLIST");


  /* TEST 11 - CALLER LIMIT */

  let releaseCallers;

  const limited = createProfileCache({
    repository: {
      async getPublicProfile() {

        return new Promise(resolve => {
          releaseCallers = resolve;
        });

      }
    }
  });

  const waiting = Array.from(

    { length: MAX_CALLERS },

    () => limited.get(uid)

  );

  await assert.rejects(

    limited.get(uid),

    /PROFILE_CACHE_CALLER_LIMIT/

  );

  assert.equal(

    limited.stats().rejectedCallers,

    1

  );

  releaseCallers(fixture());

  await Promise.all(waiting);

  assert.equal(
    limited.stats().activeCallers,
    0
  );

  pass("OUTSTANDING_CALLER_LIMIT");


  /* TEST 12 - ACTIVE LOAD LIMIT */

  const releases = [];

  const bounded = createProfileCache({
    repository: {
      async getPublicProfile(id) {

        return new Promise(resolve => {

          releases.push(() =>
            resolve(fixture(id))
          );

        });

      }
    }
  });

  const a = bounded.get("TEST_A");
  const b = bounded.get("TEST_B");

  await assert.rejects(

    bounded.get("TEST_C"),

    /CACHE_LOAD_LIMIT/

  );

  releases.forEach(resolve => resolve());

  await Promise.all([a, b]);

  pass("ACTIVE_LOAD_LIMIT");


  /* TEST 13 - LRU CAPACITY */

  const lru = createProfileCache({
    repository
  });

  for (let i = 0; i <= MAX_ENTRIES; i++) {

    await lru.get("TEST_" + i);

  }

  assert.equal(
    lru.stats().cache.entries,
    MAX_ENTRIES
  );

  assert.equal(
    lru.stats().cache.evictions,
    1
  );

  pass("LRU_CAPACITY_PROTECTION");


  /* TEST 14 - LEGACY COVER CONTRACT */

  assert.equal(

    normalizeCover(
      "/assets/default-cover.jpg"
    ),

    DEFAULT_COVER

  );

  assert.equal(

    normalizeCover(
      "https://livestreampro.tv/assets/default-cover.png?v=1"
    ),

    DEFAULT_COVER

  );

  assert.equal(

    normalizeCover(""),

    DEFAULT_COVER

  );

  pass("LEGACY_COVER_COMPATIBILITY");


  /* TEST 15 - UID VALIDATION */

  await assert.rejects(

    engine.get(""),

    /INVALID_PROFILE_CACHE_UID/

  );

  pass("PROFILE_CACHE_UID_VALIDATION");


  console.log(

    "[PROFILE CACHE TEST] ALL 15 TESTS PASS"

  );
}


/* ==========================================
   BENCHMARK SUMMARY
========================================== */

function summarize(values) {
  const sorted = [...values]
    .sort((a, b) => a - b);

  if (!sorted.length) {
    return {
      samples: 0,
      avgMs: 0,
      p95Ms: 0,
      maxMs: 0
    };
  }

  const total = sorted.reduce(
    (sum, value) => sum + value,
    0
  );

  const p95Index =
    Math.ceil(sorted.length * 0.95) - 1;

  return {
    samples: sorted.length,

    avgMs: roundMs(
      total / sorted.length
    ),

    p95Ms: roundMs(
      sorted[p95Index]
    ),

    maxMs: roundMs(
      sorted[sorted.length - 1]
    )
  };
}


/* ==========================================
   REAL POSTGRESQL BENCHMARK

   Single read-only database snapshot.
   No production HTTP requests.
========================================== */

async function benchmark() {

  const source = readSource();

  const sourceFingerprint =
    fingerprint(source.profiles);

  ensure(
    source.profiles.size > 0 &&
    source.profiles.size <= MAX_ENTRIES,

    "BENCHMARK_ACCOUNT_LIMIT"
  );

  pass("LEGACY_PROFILE_SOURCE");

  await db.healthCheck();

  const client =
    await db.getPool().connect();

  let transaction = false;

  let connectionBroken = false;

  function onError() {
    connectionBroken = true;
  }

  client.on("error", onError);

  try {
    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    transaction = true;

    await client.query(

      "SET LOCAL statement_timeout = '1500ms'"

    );

    const settings =
      await client.query(`

        SELECT

          current_setting(
            'transaction_read_only'
          ) AS read_only,

          current_setting(
            'transaction_isolation'
          ) AS isolation

      `);

    ensure(

      settings.rows[0].read_only ===
        "on" &&

      settings.rows[0].isolation ===
        "repeatable read",

      "BENCHMARK_TRANSACTION_NOT_SAFE"

    );

    pass("READ_ONLY_BENCHMARK_TRANSACTION");


    /* Verify no candidate is tombstoned */

    const conflicts =
      await client.query(`

        SELECT COUNT(*)::integer AS total

        FROM lsp_accounts.profiles p

        JOIN lsp_deletion_stage.tombstones t

          ON t.uid_hash = encode(

            pg_catalog.sha256(
              convert_to(p.uid, 'UTF8')
            ),

            'hex'

          )

      `);

    ensure(

      conflicts.rows[0].total === 0,

      "PROFILE_CACHE_TOMBSTONE_CONFLICT"

    );

    pass("CANDIDATE_TOMBSTONE_GUARD");


    const count = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM lsp_accounts.profiles

    `);

    ensure(

      count.rows[0].total ===
        source.profiles.size,

      "CANDIDATE_PROFILE_COUNT_MISMATCH"

    );

    pass("CANDIDATE_PROFILE_COUNT");


    let queries = 0;

    const repository =
      createProfileRepository({

        async query(sql, params) {

          queries++;

          return client.query(
            sql,
            params
          );

        }

      });

    const engine =
      createProfileCache({
        repository
      });

    const coldTimes = [];
    const warmTimes = [];

    let compatibleProfiles = 0;


    /* ====================================
       COLD CACHE

       Compare all candidate profiles
       with legacy public response.
    ==================================== */

    for (const [uid, profile]
      of source.profiles) {

      const started =
        performance.now();

      const actual =
        await engine.get(uid);

      coldTimes.push(

        performance.now() - started

      );

      const expected =
        legacyPublicProfile(
          uid,
          profile
        );

      ensure(

        isDeepStrictEqual(
          actual,
          expected
        ),

        "PUBLIC_PROFILE_COMPATIBILITY_MISMATCH"

      );

      compatibleProfiles++;

    }

    const coldQueries = queries;

    ensure(

      coldQueries ===
        source.profiles.size,

      "COLD_QUERY_COUNT_MISMATCH"

    );

    pass("ALL_PUBLIC_PROFILES_COMPATIBLE");

    pass("COLD_DATABASE_QUERY_COUNT");


    /* ====================================
       WARM CACHE

       Three complete read passes.
    ==================================== */

    const beforeWarm = queries;

    for (let round = 0; round < 3; round++) {

      for (const [uid, profile]
        of source.profiles) {

        const started =
          performance.now();

        const actual =
          await engine.get(uid);

        warmTimes.push(

          performance.now() - started

        );

        ensure(

          isDeepStrictEqual(

            actual,

            legacyPublicProfile(
              uid,
              profile
            )

          ),

          "WARM_PROFILE_MISMATCH"

        );

      }

    }

    const warmQueries =
      queries - beforeWarm;

    ensure(

      warmQueries === 0,

      "WARM_CACHE_UNEXPECTED_QUERY"

    );

    pass("WARM_CACHE_ZERO_DATABASE_QUERIES");


    /* ====================================
       REAL DATABASE SINGLE FLIGHT
    ==================================== */

    const uid =
      source.profiles.keys().next().value;

    engine.clear();

    const beforeConcurrent = queries;

    const results = await Promise.all(

      Array.from(

        { length: 12 },

        () => engine.get(uid)

      )

    );

    const concurrentQueries =
      queries - beforeConcurrent;

    ensure(

      concurrentQueries === 1 &&

      results.every(value =>

        isDeepStrictEqual(

          value,

          legacyPublicProfile(

            uid,

            source.profiles.get(uid)

          )

        )

      ),

      "REAL_SINGLE_FLIGHT_FAILED"

    );

    pass("REAL_DATABASE_SINGLE_FLIGHT");


    /* ====================================
       VERIFY SOURCE STABILITY
    ==================================== */

    const latest = readSource();

    ensure(

      latest.sourceHash ===
        source.sourceHash &&

      fingerprint(latest.profiles) ===
        sourceFingerprint,

      "BENCHMARK_SOURCE_CHANGED"

    );

    pass("LEGACY_SOURCE_STABILITY");

    await client.query("COMMIT");

    transaction = false;


    /* ====================================
       FINAL REPORT
    ==================================== */

    console.log(

      "\n[PROFILE CACHE BENCHMARK REPORT]"

    );

    console.log(

      JSON.stringify({

        version: VERSION,

        mode: "CANDIDATE_READ_ONLY",

        sourceAccounts:
          source.profiles.size,

        compatibleProfiles,

        profileMismatches: 0,

        sourceFingerprint,

        coldCache: {

          ...summarize(coldTimes),

          databaseQueries:
            coldQueries

        },

        warmCache: {

          ...summarize(warmTimes),

          databaseQueries:
            warmQueries

        },

        concurrentRead: {

          requests: 12,

          databaseQueries:
            concurrentQueries

        },

        cacheStats:
          engine.stats(),

        sourceStable: true,

        tombstoneConflicts: 0,

        databaseRowsModified: false,

        jsonFilesModified: false,

        productionResponseChanged: false,

        runtimeReadEnabled: false,

        backupCoverageVerified: false,

        productionCutover: false,

        status:
          "PASS_PROFILE_CACHE_BENCHMARK"

      }, null, 2)

    );

  } catch (error) {

    if (
      transaction &&
      !connectionBroken
    ) {

      try {

        await client.query(
          "ROLLBACK"
        );

      } catch {

        connectionBroken = true;

      }

    }

    throw error;

  } finally {

    client.removeListener(
      "error",
      onError
    );

    client.release(true);

  }

}


/* ==========================================
   CLI ENTRY POINT
========================================== */

async function main() {

  const mode = process.argv[2];

  console.log(

    "\n[LSP DATABASE V3.0I.3B] START"

  );

  console.log("[MODE]", mode);

  try {

    if (mode === "--test") {

      await selfTest();

    } else if (mode === "--benchmark") {

      await benchmark();

    } else {

      throw new Error(
        "INVALID_PROFILE_CACHE_COMMAND"
      );

    }

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error?.code ||

      error?.message ||

      "PROFILE_CACHE_FAILED"

    );

    console.error(

      "[LSP DATABASE V3.0I.3B] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)

        ? code

        : "PROFILE_CACHE_FAILED"

    );

  } finally {

    await db.close();

    console.log(

      "[LSP DATABASE] POOL CLOSED"

    );

  }

}

module.exports = {
  VERSION,
  createProfileCache
};

if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(

      "[LSP DATABASE V3.0I.3B] FATAL_ERROR"

    );

  });

}