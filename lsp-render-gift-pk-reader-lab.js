
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1B.0

   RESTRICTED GIFT & PK READ PROVIDER
   ACTUAL POSTGRESQL READ-ONLY INTEGRATION

   NO FINANCIAL MUTATION
   NO AUTH MUTATION
   NO APPLICATION BOOT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

const VERSION = "V22.0D.3B.7D.1B.0";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const ROUND =
  "a707c101-0000-4000-8000-000000000001";

const PIN = Object.freeze({

  source:
    "b1ba79b69ea9b1e4d89bdf10fb24a20d8dfe4c7d930049def080ffcc809b50bb",

  repository:
    "bb8a8325d1d9a9af46b67d2844c8236e6f9c0ecff4b5e66d5c7f63bd8ff0e74c",

  runtime:
    "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d",

  application:
    "4f7546908e8ee2ad580fdad2380d96f53e628e78ebfa89c93b69ae0a8d600907",

  writerAllowlist:
    "b1e0936cfdb2476ae99810670568aca32e87509f6837597d7540f591561a5620"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

const checks = [];

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

function pinned(file, expected) {

  const raw = fs.readFileSync(file);

  assert.ok(raw.length > 0);

  assert.equal(
    hash(raw),
    expected,
    "SOURCE_CHANGED:" + file
  );

}

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

/* ==========================================
   VERIFIED WORKER ENVIRONMENT
========================================== */

function guard() {

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker"
  );

  assert.equal(
    process.env.LSP_WALLET_AUTHORITY,
    "JSON"
  );

  assert.equal(
    process.env.LSP_RUNTIME_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  for (const key of [

    "LAB_SQL_URL",
    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_ENV:" + key
    );

  }

  return true;

}

/* ==========================================
   EXTRACT EXISTING SQL TEMPLATE

   Never introduce a new financial query.
========================================== */

function extractQuery(
  source,
  startMarker,
  queryMarker
) {

  const start = source.indexOf(startMarker);

  assert.ok(
    start >= 0,
    "FUNCTION_NOT_FOUND:" + startMarker
  );

  assert.equal(
    source.indexOf(
      startMarker,
      start + startMarker.length
    ),
    -1
  );

  const tail = source.slice(start);

  const offset = tail.indexOf(queryMarker);

  assert.ok(
    offset >= 0 &&
    offset < 12000,
    "QUERY_NOT_FOUND:" + startMarker
  );

  const begin =
    offset + queryMarker.length;

  const end = tail.indexOf("`", begin);

  assert.ok(end > begin);

  const sql = tail.slice(begin, end);

  assert.ok(sql.trim().length > 0);

  assert.ok(!sql.includes("${"));
  assert.ok(!sql.includes(";"));

  assert.match(
    norm(sql),
    /^(SELECT|WITH)\s/
  );

  return sql;

}

/* ==========================================
   VERIFIED SOURCE CHAIN
========================================== */

function loadSources() {

  pinned(
    "lsp-render-gift-pk-socket-source-lab.js",
    PIN.source
  );

  pinned(
    "lsp-render-pk-repository-lab.js",
    PIN.repository
  );

  const pk = require(
    "./lsp-render-pk-repository-lab"
  );

  const src = pk.loadSources();

const net = require("node:net");

const connectBefore =
  net.Socket.prototype.connect;

let generated;

try {

  generated = src.auth.loadSources();

} finally {

  net.Socket.prototype.connect =
    connectBefore;

}

assert.equal(

  net.Socket.prototype.connect,

  connectBefore,

  "SOURCE_LOADER_NETWORK_NOT_RESTORED"

);

  assert.equal(
    hash(src.runtime),
    PIN.runtime
  );

  assert.equal(
    hash(generated.application),
    PIN.application
  );

  const writerQueries = pk.querySets(src);

  assert.equal(writerQueries.read.size, 11);
  assert.equal(writerQueries.write.size, 5);

  assert.equal(
    pk.allowlistHash(writerQueries),
    PIN.writerAllowlist
  );

  pass("PINNED_SOURCE_AND_WRITER_SCOPE");

  return {

    ...src,

    application: generated.application,

    writerQueries

  };

}

/* ==========================================
   INDEPENDENT READ-ONLY SQL SCOPE
========================================== */

function readerQueries(src) {

  const query = (name) =>
    extractQuery(
      src.runtime,
      "async function " + name + "(",
      "client.query(`"
    );

  const sql = Object.freeze({

    identity: query("runTransaction"),

    wallet: query("getWallet"),

    summary: query("getSfuGiftSummary"),

    pkLock: query("lockPkRound"),

    pkState: query("readPkRound"),

    pkScore: query("calculatePkScores"),

    unsettled: query("listUnsettledPkRounds"),

    accounts: extractQuery(

      src.application,

      "async function lspReadSqlGiftAccounts(",

      'require("./lsp-database").query(`'

    ),

    archive: extractQuery(

      src.application,

      "async function lspGetSfuGiftStats(",

      'require("./lsp-database").query(`'

    )

  });

  const scope = new Set(
    Object.values(sql).map(norm)
  );

  assert.equal(scope.size, 9);

  for (const q of scope) {

    assert.ok(

      !src.writerQueries.write.has(q),

      "WRITER_SQL_IN_READER_SCOPE"

    );

  }

const fingerprint = hash(
  JSON.stringify([...scope].sort())
);

assert.equal(

  fingerprint,

  "d924a6272d5335fa939ffc1e98f158f43edb01c03b2f4663f006086dcbddd9c7",

  "READER_SQL_ALLOWLIST_CHANGED"

);

pass("INDEPENDENT_READER_SQL_SCOPE");

  console.log(
    "[READER SQL ALLOWLIST SHA256]",
    fingerprint
  );

  return {

    sql,

    scope,

    fingerprint

  };

}

/* ==========================================
   RESTRICTED READ PROVIDER

   Actual transaction core.
   Separate read-only pool.
   No writer is exposed.
========================================== */

function createProvider({

  src,

  queries,

  pool,

  permittedUids,

  verifyLock

}) {

  const allowed = new Set(permittedUids);

  let closed = false;
  let poisoned = false;

  const executed = new Set();

  function ready() {

    guard();

    assert.equal(closed, false);
    assert.equal(poisoned, false);

    return true;

  }

  function validateUid(uid) {

    assert.ok(
      validUid(uid) && allowed.has(uid),
      "FOREIGN_READER_UID"
    );

  }

  function checkParams(q, params) {

    assert.ok(Array.isArray(params));

    const sql = queries.sql;

    if (q === norm(sql.identity)) {

      assert.equal(params.length, 0);

      return;

    }

    if (q === norm(sql.wallet)) {

      assert.equal(params.length, 1);

      validateUid(params[0]);

      return;

    }

    if (q === norm(sql.summary)) {

      assert.equal(params.length, 4);

      validateUid(params[0]);

      assert.ok(
        typeof params[1] === "string" &&
        params[1].length > 0 &&
        params[1].length <= 128
      );

      assert.match(
        params[2],
        /^[0-9]{1,16}$/
      );

      assert.ok(
        Number.isSafeInteger(params[3]) &&
        params[3] >= 0
      );

      return;

    }

    if (q === norm(sql.pkLock)) {

      assert.deepEqual(params, [

        JSON.stringify([
          "pk:round:" + ROUND,
          "open"
        ])

      ]);

      return;

    }

    if (q === norm(sql.pkState)) {

      assert.deepEqual(params, [
        "pk:round:" + ROUND
      ]);

      return;

    }

    if (q === norm(sql.pkScore)) {

      assert.deepEqual(params, [ROUND]);

      return;

    }

    if (q === norm(sql.unsettled)) {

      assert.equal(params.length, 1);

      assert.ok(
        Number.isSafeInteger(params[0]) &&
        params[0] >= 1 &&
        params[0] <= 500
      );

      return;

    }

    if (q === norm(sql.accounts)) {

      assert.equal(params.length, 1);
      assert.ok(Array.isArray(params[0]));

      assert.ok(
        params[0].length <= allowed.size
      );

      params[0].forEach(validateUid);

      return;

    }

    if (q === norm(sql.archive)) {

      assert.equal(params.length, 1);

      assert.ok(
        typeof params[0] === "string" &&
        params[0].startsWith(
          "archive:live-gift:"
        )
      );

      validateUid(
        params[0].slice(
          "archive:live-gift:".length
        )
      );

      return;

    }

    deny("READER_PARAMS_NOT_APPROVED");

  }

  const scopedPool = {

    async connect() {

      ready();

      await verifyLock();

      const real = await pool.connect();

      let active = false;
      let released = false;

      return {

        async query(text, params = []) {

          assert.equal(released, false);

          const q = norm(text);

          if (q === "ROLLBACK") {

            assert.equal(params.length, 0);

            const r = await real.query(q);

            active = false;

            return r;

          }

          ready();

          if (

            q ===
            "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

          ) {

            assert.equal(active, false);
            assert.equal(params.length, 0);

            await verifyLock();

            const r = await real.query(q);

            active = true;

            return r;

          }

          assert.equal(active, true);

          if (
            q === "SET LOCAL synchronous_commit = on"
          ) {

            assert.equal(params.length, 0);

            return real.query(q);

          }

          if (q === "COMMIT") {

            assert.equal(params.length, 0);

            await verifyLock();

            const r = await real.query(q);

            assert.equal(r.command, "COMMIT");

            active = false;

            return r;

          }

          assert.ok(

            queries.scope.has(q),

            "SQL_OUTSIDE_READ_ALLOWLIST"

          );

          checkParams(q, params);

          const result =
            await real.query(text, params);

          executed.add(q);

          return result;

        },

        release(discard = false) {

          if (released) return;

          released = true;

          if (discard || active) {

            poisoned = true;

          }

          real.release(discard || active);

        }

      };

    }

  };

  async function run(work) {

    ready();

    try {

      return await src.core.runTransaction(

        scopedPool,

        work,

        {

          database: DB,

          username: USER,

          readOnly: true

        }

      );

    } catch (error) {

      if (
        error.code === "COMMIT_OUTCOME_UNKNOWN"
      ) {

        poisoned = true;

      }

      throw error;

    }

  }

  const core = src.core.createRepositoryCore(

    scopedPool,

    {

      requireLiveGiftAuthorization: true,

      productionPkEnabled: true,

      labPkEnabled: false,

      labGameEnabled: false,

      validateUid,

      validateActor() {

        deny("ADMIN_OUTSIDE_READER_SCOPE");

      },

      run

    }

  );

  async function blocked() {

    deny("GIFT_PK_WRITER_NOT_ENABLED");

  }

  const repository = Object.freeze({

    async getWallet(uid) {

      validateUid(uid);

      return core.getWallet(uid);

    },

    async getSfuGiftSummary(input) {

      validateUid(input.hostUid);

      return core.getSfuGiftSummary(input);

    },

    async getPkRound(id) {

      assert.equal(id, ROUND);

      return core.getPkRound(id);

    },

    async listUnsettledPkRounds(limit = 100) {

      return core.listUnsettledPkRounds(limit);

    },

    sendLiveGift: blocked,

    openPkRound: blocked,

    settlePkRound: blocked,

    cancelPkRound: blocked,

    async close() {

      if (closed) return;

      closed = true;

      await pool.end();

    }

  });

  const projection = Object.freeze({

    async accounts(uids) {

      assert.ok(Array.isArray(uids));

      const ids = [...new Set(uids)];

      ids.forEach(validateUid);

      return run(client =>
        client.query(
          queries.sql.accounts,
          [ids]
        )
      );

    },

    async archive(uid) {

      validateUid(uid);

      return run(client =>
        client.query(
          queries.sql.archive,
          ["archive:live-gift:" + uid]
        )
      );

    }

  });

  return Object.freeze({

    repository,

    pk: src.pkAdapter.createPkRuntime(
      repository
    ),

    projection,

    ready,

    executedCount: () => executed.size

  });

}

/* ==========================================
   VERIFY EXISTING DATABASE BASELINE
========================================== */

function walletValues(w) {

  return [

    w.coins,

    w.coin_received,

    w.coin_sent,

    w.coin_deposit,

    w.revision

  ].map(String);

}

function baseline(src, s) {

  assert.equal(s.wallets.length, 6);
  assert.equal(s.ops.length, 28);
  assert.equal(s.ledger.length, 35);
  assert.equal(s.holds.length, 5);

  assert.ok(
    s.wallets.every(w => validUid(w.uid))
  );

  const expected = [

    [11300, 11000, 1720, 20, 21],

    [2650, 70, 0, 50, 7],

    [220, 50, 0, 220, 7],

    [0, 0, 0, 0, 0],

    [0, 0, 0, 0, 0],

    [0, 0, 0, 0, 0]

  ].map(row => row.map(String).join("/"));

  assert.deepEqual(

    s.wallets.map(w =>
      walletValues(w).join("/")
    ).sort(),

    expected.sort()

  );

  assert.deepEqual(

    s.holds.map(h => h.status).sort(),

    [
      "finalized",
      "finalized",
      "finalized",
      "released",
      "released"
    ]

  );

  for (const [type, count] of [

    ["payment.order.create", 3],

    ["payment.sepay.credit", 3],

    ["topup.admin", 2],

    ["gift.live.send", 4],

    ["pk.round.open", 1],

    ["pk.round.settle", 1]

  ]) {

    assert.equal(

      s.ops.filter(
        o => o.operation_type === type
      ).length,

      count

    );

  }

  src.h.reconcile(s);

}

/* ==========================================
   ACTUAL READ-ONLY DATABASE INTEGRATION
========================================== */

async function runLab(src, queries) {

  const url = src.previous.validateUrl(
    process.env.RESTORE_URL
  );

  const parsed = new URL(url);

  assert.equal(parsed.pathname, "/" + DB);

  assert.equal(
    decodeURIComponent(parsed.username),
    USER
  );

  const { Client, Pool } = require("pg");

  const options = {

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout: 30000,

    application_name:
      "LSP-V22-Gift-PK-Reader"

  };

  const observer = new Client(options);

  let pool = null;
  let provider = null;
  let connected = false;
  let poisoned = false;

  observer.on("error", () => {

    poisoned = true;

  });

  try {

    await observer.connect();

    connected = true;

    await src.h.verifyConnection(observer);

    const readonly = await observer.query(
      "SHOW default_transaction_read_only"
    );

    assert.equal(

      readonly.rows[0]
        .default_transaction_read_only,

      "on"

    );

    const lock = await observer.query(`

      SELECT

        pg_try_advisory_lock($1::bigint)
          AS locked,

        pg_backend_pid() AS pid

    `, [LOCK]);

    assert.equal(
      lock.rows[0].locked,
      true,
      "LAB_BUSY"
    );

    const parentPid = lock.rows[0].pid;

    const peers = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

        AND pid <> pg_backend_pid()

    `);

    assert.equal(
      peers.rows[0].n,
      0,
      "OTHER_LAB_CONNECTIONS"
    );

    async function verifyLock() {

      guard();

      assert.equal(poisoned, false);

      const r = await observer.query(`

        SELECT count(*)::int AS n

        FROM pg_locks

        WHERE locktype = 'advisory'

          AND classid = 0::oid

          AND objid = $1::oid

          AND objsubid = 1

          AND mode = 'ExclusiveLock'

          AND granted

          AND pid = $2::int

      `, [LOCK, parentPid]);

      assert.equal(
        r.rows[0].n,
        1,
        "LAB_LOCK_MISSING"
      );

    }

    pass("ISOLATED_READ_ONLY_DATABASE");

    const before = await src.h.snapshot(
      observer
    );

    baseline(src, before);

    pass("EXISTING_PK_BASELINE_VERIFIED");

    const usersFile =
      "/opt/render/project/data/users.json";

    const jsonBefore =
      src.h.legacyJsonSnapshot(usersFile);

    pool = new Pool({

      ...options,

      max: 2,

      idleTimeoutMillis: 10000

    });

    pool.on("error", () => {

      poisoned = true;

    });

    provider = createProvider({

      src,

      queries,

      pool,

      permittedUids:
        before.wallets.map(w => w.uid),

      verifyLock

    });

    /* Actual SQL wallet read */

    for (const old of before.wallets) {

      const wallet =
        await provider.repository.getWallet(
          old.uid
        );

      assert.equal(wallet.uid, old.uid);

      assert.deepEqual(
        walletValues(wallet),
        walletValues(old)
      );

    }

    pass("SIX_SQL_WALLETS_MATCH");

    /* Actual persistent PK state */

    const round =
      await provider.pk.state(ROUND);

    assert.equal(round.roundId, ROUND);

    assert.equal(round.phase, "finished");

    assert.deepEqual(
      round.scores,
      [10, 50]
    );

    assert.deepEqual(
      round.rooms,
      ["lab-pk-room-b", "lab-pk-room-c"]
    );

    assert.deepEqual(
      round.sessions,
      ["201", "202"]
    );

    assert.equal(
      round.winnerRoom,
      "lab-pk-room-c"
    );

    pass("PERSISTENT_PK_STATE_MATCH");

    /* Startup recovery must find no work */

    const unsettled =
      await provider.repository
        .listUnsettledPkRounds(100);

    assert.deepEqual(unsettled, []);

    pass("ZERO_UNSETTLED_PK_ROUNDS");

    /* Actual Gift Summary */

    for (let i = 0; i < 2; i++) {

      const hostUid = round.hosts[i];

      const summary =
        await provider.repository
          .getSfuGiftSummary({

            hostUid,

            roomId: round.rooms[i],

            liveSession: round.sessions[i],

            dayTs: 0

          });

      assert.equal(
        summary.totalCoins,
        round.scores[i]
      );

      assert.equal(
        summary.room.length,
        1
      );

      assert.equal(
        summary.room[0].amount,
        round.scores[i]
      );

    }

    pass("PK_ROOM_GIFT_SUMMARIES_MATCH");

    /* Actual application account projection */

    const sender = before.wallets.find(
      w => String(w.coins) === "11300"
    );

    assert.ok(sender);

    const accounts =
      await provider.projection.accounts([

        sender.uid,

        ...round.hosts

      ]);

    assert.equal(accounts.rowCount, 3);

    assert.ok(

      accounts.rows.every(row =>

        validUid(row.uid) &&

        typeof row.auth_version === "string" &&

        row.auth_version.length > 0

      )

    );

    pass("ACTUAL_GIFT_ACCOUNT_PROJECTION");

    /* Actual historical supporter query */

    for (const uid of round.hosts) {

      const result =
        await provider.projection.archive(uid);

      const expected = before.ops.filter(o =>

        o.actor_scope ===
          "archive:live-gift:" + uid &&

        o.request_id ===
          "live-gift-history-v1" &&

        o.operation_type ===
          "legacy.live.gift.archive"

      );

      assert.ok(expected.length <= 1);

      assert.equal(
        result.rowCount,
        expected.length
      );

      if (expected.length === 1) {

        assert.deepEqual(

          result.rows[0].daily,

          expected[0].receipt
            ?.sfuDailySupporters ?? null

        );

      }

    }

    pass("HISTORICAL_SUPPORTER_PROJECTION");

    /* All business writers remain denied */

    for (const method of [

      "sendLiveGift",

      "openPkRound",

      "settlePkRound",

      "cancelPkRound"

    ]) {

      await assert.rejects(

        () => provider.repository[method]({}),

        error =>

          error.code ===
          "GIFT_PK_WRITER_NOT_ENABLED"

      );

    }

    pass("ALL_FOUR_BUSINESS_WRITERS_BLOCKED");

    await assert.rejects(

      () => provider.repository.getWallet(
        "foreign-account"
      )

    );

    assert.equal(

      provider.repository.requestTransfer,

      undefined

    );

    assert.equal(

      provider.repository.creditAdminTopup,

      undefined

    );

    assert.equal(

      provider.repository.requestWithdrawal,

      undefined

    );

    pass("FOREIGN_UID_AND_UNRELATED_API_DENIED");

    const after = await src.h.snapshot(
      observer
    );

    assert.deepEqual(after, before);

    baseline(src, after);

    pass("FINANCIAL_BASELINE_UNCHANGED");

    assert.deepEqual(

      src.h.legacyJsonSnapshot(usersFile),

      jsonBefore

    );

    await verifyLock();

    pass("LEGACY_JSON_AND_EXCLUSIVE_LOCK_PRESERVED");

const executedCount =
  provider.executedCount();

assert.equal(

  executedCount,

  8,

  "UNEXPECTED_READER_SQL_EXECUTION_COUNT"

);

await provider.repository.close();

    pool = null;

    await assert.rejects(

      () => provider.repository.getWallet(
        sender.uid
      )

    );

    pass("CLOSED_PROVIDER_FAILS_CLOSED");

    return {

      accounts: after.wallets.length,

      operations: after.ops.length,

      ledger: after.ledger.length,

      holds: after.holds.length,

      sqlTemplatesExecuted: executedCount,

      actualPostgresReadVerified: true,

      pkScore: round.scores,

      pkStatus: round.phase,

      unsettledPkRounds: unsettled.length,

      financialBaselineUnchanged: true,

      usersJsonUnchanged: true

    };

  } finally {

    try {

      if (pool) await pool.end();

    } finally {

      if (connected) {

        await observer.end();

      }

    }

  }

}

/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(
    ["--check", "--read"].includes(mode),
    "INVALID_MODE"
  );

  guard();

  if (mode === "--check") {

    assert.equal(
      process.env.RESTORE_URL,
      undefined
    );

  }

  pass("ISOLATED_WORKER_GUARD");

  const src = loadSources();

  const queries = readerQueries(src);

  const report = mode === "--read"

    ? await runLab(src, queries)

    : {

        actualPostgresReadVerified: false

      };

  console.log(

    "\n[GIFT PK READER REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      mode,

      readerSqlTemplates:
        queries.scope.size,

      readerSqlAllowlistSha256:
        queries.fingerprint,

      originalWriterSqlReadTemplates: 11,

      originalWriterSqlWriteTemplates: 5,

      originalWriterScopeUnchanged: true,

      writerEnabled: false,

      financialMutationCount: 0,

      authMutationCount: 0,

      applicationStarted: false,

      actualSocketIntegration: false,

      productionCutover: false,

      ...report,

      status: mode === "--read"

        ? "PASS_GIFT_PK_READ_ONLY_PROVIDER"

        : "PASS_GIFT_PK_READER_PREFLIGHT"

    }, null, 2)

  );

}

module.exports = {

  loadSources,

  readerQueries,

  createProvider

};

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[GIFT PK READER FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}
