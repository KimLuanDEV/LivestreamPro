/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.2B

   RUNTIME SHADOW READ
   ADAPTIVE SAMPLING
   DATA DRIFT MONITORING

   JSON AUTHORITATIVE
   POSTGRESQL READ ONLY
   NO AUTOMATIC REPAIR
========================================== */

"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");

const { performance } =
  require("node:perf_hooks");

const { isDeepStrictEqual } =
  require("node:util");

const VERSION = "V3.0I.2B";

const SAMPLE_RATE = 0.10;
const MIN_INTERVAL_MS = 2000;

const SLOW_QUERY_MS = 250;
const SLOW_COOLDOWN_MS = 15000;
const ERROR_COOLDOWN_MS = 60000;

const MAX_PROJECTION_BYTES = 65536;

const PROFILE_FIELDS = [
  "name",
  "avatar",
  "cover",
  "bio",
  "level",
  "exp",
  "verified",
  "accountBlocked",
  "showTopName"
];

const WALLET_FIELDS = [
  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"
];

const RELATIONSHIP_FIELDS = [
  "friends",
  "friendRequests",
  "blockedUsers"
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

function pick(object, fields) {
  ensure(
    object &&
    typeof object === "object" &&
    !Array.isArray(object),
    "INVALID_SHADOW_PROJECTION"
  );

  return Object.fromEntries(
    fields
      .filter(field => Object.hasOwn(object, field))
      .map(field => [field, object[field]])
  );
}

function roundMs(value) {
  return Number(value.toFixed(3));
}

function validateUid(uid) {
  ensure(
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 256,
    "INVALID_SHADOW_UID"
  );
}


/* ==========================================
   PROFILE NORMALIZATION

   Match loadUsersRaw() avatar behavior.
   Other fields remain raw for comparison.
========================================== */

function projectProfile(profile) {
  const result = pick(
    profile,
    PROFILE_FIELDS
  );

  if (
    !result.avatar ||
    (
      typeof result.avatar === "string" &&
      result.avatar.startsWith(
        "/assets/default-cover.png"
      )
    )
  ) {
    result.avatar = "/icons/icon-192.png";
  }

  return result;
}


/* ==========================================
   WALLET PROJECTION

   Exact integer comparison.
========================================== */

function projectWallet(profile) {
  const result = {};

  for (const field of WALLET_FIELDS) {
    const value = profile[field];

    ensure(
      Number.isSafeInteger(value) &&
      value >= 0,
      "INVALID_SHADOW_WALLET"
    );

    result[field] = String(value);
  }

  return result;
}


/* ==========================================
   CAPTURE LEGACY SNAPSHOT

   Never retain the entire users database.
========================================== */

function capture(uid, profile) {
  validateUid(uid);

  ensure(
    profile?.uid === uid,
    "SHADOW_PROFILE_UID_MISMATCH"
  );

  const snapshot = {
    profile: projectProfile(profile),

    wallet: projectWallet(profile),

    relationships: pick(
      profile,
      RELATIONSHIP_FIELDS
    )
  };

  ensure(
    Buffer.byteLength(
      JSON.stringify(snapshot),
      "utf8"
    ) <= MAX_PROJECTION_BYTES,
    "SHADOW_PROJECTION_TOO_LARGE"
  );

  return structuredClone(snapshot);
}


/* ==========================================
   POSTGRESQL SINGLE ACCOUNT READ

   Explicit read-only transaction.
   No authentication secrets selected.
   No RAM cache.
========================================== */

async function readPostgres(uid) {
  validateUid(uid);

  const db = require("./lsp-database");
  const pool = db.getPool();

  ensure(
    pool.waitingCount === 0 &&
    (
      pool.idleCount > 0 ||
      pool.totalCount < pool.options.max
    ),
    "SHADOW_DATABASE_BUSY"
  );

  const client = await pool.connect();

  let transaction = false;
  let broken = false;

  function onError() {
    broken = true;
  }

  client.on("error", onError);

  try {
    await client.query("BEGIN READ ONLY");

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '1500ms'"
    );

    await client.query(
      "SET LOCAL lock_timeout = '500ms'"
    );

    const result = await client.query(`

      SELECT

        COALESCE(
          (
            SELECT jsonb_object_agg(
              j.key, j.value
            )
            FROM jsonb_each(a.profile_data) j
            WHERE j.key = ANY($2::text[])
          ),
          '{}'::jsonb
        ) AS profile,

        CASE WHEN w.uid IS NULL THEN NULL
        ELSE jsonb_build_object(

          'coins', w.coins::text,

          'coinDeposit', w.coin_deposit::text,

          'coinSent', w.coin_sent::text,

          'coinReceived', w.coin_received::text

        )
        END AS wallet,

        r.fields AS relationships

      FROM lsp_migration.accounts a

      LEFT JOIN lsp_wallet_stage.wallets w
        ON w.uid = a.uid

      LEFT JOIN lsp_social_stage.relationships r
        ON r.uid = a.uid

      WHERE a.uid = $1

    `, [
      uid,
      PROFILE_FIELDS
    ]);

    await client.query("COMMIT");

    transaction = false;

    if (result.rowCount === 0) {
      return null;
    }

    const row = result.rows[0];

    return {
      profile: projectProfile(row.profile),

      wallet: row.wallet,

      relationships:
        row.relationships === null
          ? null
          : pick(
              row.relationships,
              RELATIONSHIP_FIELDS
            )
    };

  } catch (error) {
    if (transaction && !broken) {
      try {
        await client.query("ROLLBACK");
      } catch {
        broken = true;
      }
    } else {
      broken = true;
    }

    throw error;

  } finally {
    client.removeListener("error", onError);

    client.release(
      broken ? true : undefined
    );
  }
}


/* ==========================================
   SHADOW COMPARISON

   Report only mismatch categories.
   Never return account data.
========================================== */

function compare(local, remote) {
  if (remote === null) {
    return {
      matched: false,
      accountMissing: true,
      profileMismatch: false,
      walletMismatch: false,
      relationshipMismatch: false
    };
  }

  const profileMismatch =
    !isDeepStrictEqual(
      local.profile,
      remote.profile
    );

  const walletMismatch =
    !isDeepStrictEqual(
      local.wallet,
      remote.wallet
    );

  const relationshipMismatch =
    !isDeepStrictEqual(
      local.relationships,
      remote.relationships
    );

  return {
    matched:
      !profileMismatch &&
      !walletMismatch &&
      !relationshipMismatch,

    accountMissing: false,
    profileMismatch,
    walletMismatch,
    relationshipMismatch
  };
}


/* ==========================================
   RUNTIME SHADOW ENGINE
========================================== */

function createShadow({
  enabled =
    process.env.LSP_RUNTIME_SHADOW_ENABLED
      === "true",

  reader = readPostgres,

  clock = () => performance.now(),

  random = Math.random,

  sampleRate = SAMPLE_RATE,

  logger = report => {
    console.log(
      "[LSP RUNTIME SHADOW]",
      JSON.stringify(report)
    );
  }

} = {}) {

  let activeJob = null;

  let nextAllowedAt = -Infinity;

  let cooldownUntil = -Infinity;

  const counters = {
    observed: 0,

    sampled: 0,

    completed: 0,

    matched: 0,

    mismatched: 0,

    missingAccounts: 0,

    profileMismatches: 0,

    walletMismatches: 0,

    relationshipMismatches: 0,

    skippedDisabled: 0,

    skippedSampling: 0,

    skippedBusy: 0,

    skippedInterval: 0,

    skippedCooldown: 0,

    invalidSnapshots: 0,

    errors: 0,

    slowQueries: 0,

    totalMs: 0,

    maxMs: 0,

    lastMs: null,

    lastCompletedAt: null
  };


  /* ========================================
     SAFE MONITORING
  ======================================== */

  function stats() {
    const finished = counters.completed;

    return {
      version: VERSION,

      enabled,

      authoritativeSource: "users.json",

      postgresMode: "STAGING_READ_ONLY",

      sampleRate,

      active: activeJob ? 1 : 0,

      pendingQueue: 0,

      cooldownRemainingMs: Math.max(
        0,
        Math.ceil(cooldownUntil - clock())
      ),

      ...counters,

      avgMs: finished
        ? roundMs(counters.totalMs / finished)
        : 0,

      totalMs: roundMs(counters.totalMs),

      maxMs: roundMs(counters.maxMs),

      productionResponseChanged: false,

      automaticRepair: false
    };
  }

  function safeLog() {
    try {
      logger(stats());
    } catch {
      // Logging must not affect production.
    }
  }


  /* ========================================
     BACKGROUND COMPARISON
  ======================================== */

  async function execute(uid, local) {
    const started = clock();

    try {
      const remote = await reader(uid);

      const result = compare(local, remote);

      const elapsed = Math.max(
        0,
        clock() - started
      );

      counters.completed++;
      counters.totalMs += elapsed;

      counters.maxMs = Math.max(
        counters.maxMs,
        elapsed
      );

      counters.lastMs = roundMs(elapsed);

      counters.lastCompletedAt =
        new Date().toISOString();

      if (result.matched) {
        counters.matched++;
      } else {
        counters.mismatched++;
      }

      if (result.accountMissing) {
        counters.missingAccounts++;
      }

      if (result.profileMismatch) {
        counters.profileMismatches++;
      }

      if (result.walletMismatch) {
        counters.walletMismatches++;
      }

      if (result.relationshipMismatch) {
        counters.relationshipMismatches++;
      }

      /* Slow query circuit protection */

      if (elapsed > SLOW_QUERY_MS) {
        counters.slowQueries++;

        cooldownUntil = Math.max(
          cooldownUntil,
          clock() + SLOW_COOLDOWN_MS
        );
      }

      if (
        counters.completed === 1 ||
        counters.completed % 10 === 0
      ) {
        safeLog();
      }

    } catch {
      counters.errors++;

      cooldownUntil = Math.max(
        cooldownUntil,
        clock() + ERROR_COOLDOWN_MS
      );

      safeLog();
    }
  }


  /* ========================================
     NON-BLOCKING OBSERVATION

     Called from authorized JSON route.
     No waiting for PostgreSQL.
  ======================================== */

  function observe(uid, profile) {
    counters.observed++;

    if (!enabled) {
      counters.skippedDisabled++;
      return false;
    }

    if (activeJob) {
      counters.skippedBusy++;
      return false;
    }

    const current = clock();

    if (current < cooldownUntil) {
      counters.skippedCooldown++;
      return false;
    }

    if (current < nextAllowedAt) {
      counters.skippedInterval++;
      return false;
    }

    if (random() >= sampleRate) {
      counters.skippedSampling++;
      return false;
    }

    let local;

    try {
      local = capture(uid, profile);
    } catch {
      counters.invalidSnapshots++;
      return false;
    }

    counters.sampled++;

    nextAllowedAt =
      current + MIN_INTERVAL_MS;

    /*
       Yield before starting PostgreSQL work.
       Production does not await activeJob.
    */

    activeJob = new Promise(
      resolve => setImmediate(resolve)
    )

      .then(() => execute(uid, local))

      .finally(() => {
        activeJob = null;
      });

    return true;
  }


  /* Used by isolated self tests only */

  async function whenIdle() {
    if (activeJob) {
      await activeJob;
    }
  }

  return {
    observe,
    stats,
    whenIdle
  };
}


/* ==========================================
   SYNTHETIC SELF TEST

   No production data.
   No PostgreSQL connection.
========================================== */

async function selfTest() {
  const uid = "TEST_UID";

  const profile = {
    uid,
    name: "Synthetic User",
    avatar: "",
    level: 1,
    coins: 1000,
    coinDeposit: 1000,
    coinSent: 0,
    coinReceived: 0,
    friends: []
  };

  function fixture() {
    return capture(uid, profile);
  }

  let time = 10000;

  const base = {
    enabled: true,
    clock: () => time,
    random: () => 0,
    sampleRate: 1,
    logger: () => {},
    reader: async () => fixture()
  };

  function check(name, condition) {
    ensure(condition, name + "_FAILED");

    console.log("[CHECK]", name, "PASS");
  }


  /* Test 1 - Disabled mode */

  let engine = createShadow({
    ...base,
    enabled: false
  });

  check(
    "DISABLED_NO_QUERY",
    !engine.observe(uid, profile) &&
    engine.stats().sampled === 0
  );


  /* Test 2 - Matching data */

  engine = createShadow(base);

  engine.observe(uid, profile);

  await engine.whenIdle();

  check(
    "IDENTICAL_RUNTIME_DATA",
    engine.stats().matched === 1 &&
    engine.stats().mismatched === 0
  );


  /* Test 3 - Interval protection */

  check(
    "MINIMUM_INTERVAL",
    !engine.observe(uid, profile) &&
    engine.stats().skippedInterval === 1
  );


  /* Test 4 - Concurrent job protection */

  time += 3000;

  engine.observe(uid, profile);

  check(
    "CONCURRENT_QUERY_REJECTED",
    !engine.observe(uid, profile) &&
    engine.stats().skippedBusy === 1
  );

  await engine.whenIdle();


  /* Test 5 - Sampling protection */

  engine = createShadow({
    ...base,
    sampleRate: 0.10,
    random: () => 0.95
  });

  check(
    "SAMPLING_LIMIT",
    !engine.observe(uid, profile) &&
    engine.stats().skippedSampling === 1
  );


  /* Test 6 - Wallet drift */

  engine = createShadow({
    ...base,

    reader: async () => {
      const remote = fixture();

      remote.wallet.coins = "999";

      return remote;
    }
  });

  engine.observe(uid, profile);

  await engine.whenIdle();

  check(
    "WALLET_DRIFT",
    engine.stats().walletMismatches === 1 &&
    engine.stats().mismatched === 1
  );


  /* Test 7 - Slow query cooldown */

  engine = createShadow({
    ...base,

    reader: async () => {
      time += 500;
      return fixture();
    }
  });

  engine.observe(uid, profile);

  await engine.whenIdle();

  time += 3000;

  check(
    "SLOW_QUERY_COOLDOWN",
    engine.stats().slowQueries === 1 &&
    !engine.observe(uid, profile) &&
    engine.stats().skippedCooldown === 1
  );


  /* Test 8 - Database error isolation */

  engine = createShadow({
    ...base,

    reader: async () => {
      throw new Error(
        "SYNTHETIC_DATABASE_ERROR"
      );
    }
  });

  engine.observe(uid, profile);

  await engine.whenIdle();

  time += 3000;

  check(
    "DATABASE_ERROR_ISOLATION",
    engine.stats().errors === 1 &&
    engine.stats().active === 0 &&
    !engine.observe(uid, profile)
  );


  /* Test 9 - Missing account */

  engine = createShadow({
    ...base,

    reader: async () => null
  });

  engine.observe(uid, profile);

  await engine.whenIdle();

  check(
    "MISSING_ACCOUNT_DETECTION",
    engine.stats().missingAccounts === 1
  );


  /* Test 10 - Snapshot isolation */

  const mutable = structuredClone(profile);

  engine = createShadow(base);

  engine.observe(uid, mutable);

  mutable.coins = 999999;

  await engine.whenIdle();

  check(
    "LEGACY_SNAPSHOT_ISOLATION",
    engine.stats().matched === 1 &&
    engine.stats().walletMismatches === 0
  );

  console.log(
    "[RUNTIME SHADOW TEST] ALL 10 TESTS PASS"
  );
}


/* ==========================================
   REAL DATABASE PROBE

   Works during maintenance.
   No HTTP request.
   No database writes.
========================================== */

function readProbeSource() {
  const filename =
    "/opt/render/project/data/users.json";

  const fd = fs.openSync(
    filename,
    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)
  );

  try {
    const before = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(
      before.isFile() &&
      before.size > 0n &&
      before.size <= 16n * 1024n * 1024n,
      "INVALID_PROBE_SOURCE"
    );

    const raw = Buffer.alloc(
      Number(before.size)
    );

    let offset = 0;

    while (offset < raw.length) {
      const count = fs.readSync(
        fd,
        raw,
        offset,
        raw.length - offset,
        offset
      );

      ensure(
        count > 0,
        "INCOMPLETE_PROBE_SOURCE"
      );

      offset += count;
    }

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(filename, {
      bigint: true
    });

    function same(a, b) {
      return (
        a.dev === b.dev &&
        a.ino === b.ino &&
        a.size === b.size &&
        a.mtimeNs === b.mtimeNs &&
        a.ctimeNs === b.ctimeNs
      );
    }

    ensure(
      same(before, after) &&
      same(after, current),
      "PROBE_SOURCE_CHANGED_DURING_READ"
    );

    return raw;

  } finally {
    fs.closeSync(fd);
  }
}


function digest(raw) {
  return crypto
    .createHash("sha256")
    .update(raw)
    .digest("hex");
}


async function probe() {
  const first = readProbeSource();

  const users = JSON.parse(
    first.toString("utf8")
  );

  ensure(
    users &&
    typeof users === "object" &&
    !Array.isArray(users),
    "INVALID_PROBE_DATABASE"
  );

  const uid = Object.keys(users).sort()[0];

  ensure(
    uid && users[uid]?.profile,
    "NO_PROBE_ACCOUNT_AVAILABLE"
  );

  const engine = createShadow({
    enabled: true,
    sampleRate: 1,
    logger: () => {}
  });

  ensure(
    engine.observe(
      uid,
      users[uid].profile
    ),
    "PROBE_NOT_ACCEPTED"
  );

  await engine.whenIdle();

  const state = engine.stats();

  const sourceStable =
    digest(first) ===
    digest(readProbeSource());

  let status;

  if (state.errors > 0) {
    status = "PROBE_DATABASE_ERROR";
    process.exitCode = 1;

  } else if (!sourceStable) {
    status = "INCONCLUSIVE_SOURCE_CHANGED";
    process.exitCode = 2;

  } else if (state.matched !== 1) {
    status = "DRIFT_DETECTED_READ_ONLY";
    process.exitCode = 2;

  } else {
    status = "PASS_RUNTIME_PROBE";
  }

  console.log(
    "\n[RUNTIME SHADOW PROBE REPORT]"
  );

  console.log(
    JSON.stringify({
      ...state,

      mode: "MAINTENANCE_PROBE",

      sourceStable,

      accountsProbed: 1,

      httpIntegrationVerified: false,

      databaseRowsModified: false,

      jsonFilesModified: false,

      productionCutover: false,

      status

    }, null, 2)
  );
}


/* ==========================================
   CLI ENTRY POINT
========================================== */

async function main() {
  const mode = process.argv[2];

  console.log(
    "\n[LSP DATABASE V3.0I.2B] START"
  );

  console.log("[MODE]", mode);

  try {
    if (mode === "--test") {
      await selfTest();

    } else if (mode === "--probe") {
      await probe();

    } else {
      throw new Error(
        "INVALID_RUNTIME_SHADOW_COMMAND"
      );
    }

  } catch (error) {
    process.exitCode = 1;

    const code = String(
      error.code ||
      error.message ||
      "RUNTIME_SHADOW_FAILED"
    );

    console.error(
      "[LSP DATABASE V3.0I.2B] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)
        ? code
        : "RUNTIME_SHADOW_FAILED"
    );

  } finally {
    if (mode === "--probe") {
      await require(
        "./lsp-database"
      ).close();

      console.log(
        "[LSP DATABASE] POOL CLOSED"
      );
    }
  }
}

module.exports = {
  VERSION,
  createShadow
};

if (require.main === module) {
  main().catch(() => {
    process.exitCode = 1;

    console.error(
      "[LSP DATABASE V3.0I.2B] FATAL_ERROR"
    );
  });
}