
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1B.3

   SETTLEMENT GUARD
   DYNAMIC READER SCOPE
   PINNED IN-MEMORY PROVIDERS

   NO DATABASE CONNECTION
   NO REAL FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const net = require("node:net");

const VERSION = "V22.0D.3B.7D.1B.3";

const FILES = Object.freeze({

  reader:
    "lsp-render-gift-pk-reader-lab.js",

  writer:
    "lsp-render-gift-pk-writer-lab.js",

  regression:
    "lsp-render-gift-pk-writer-regression-lab.js"

});

const PIN = Object.freeze({

  reader:
    "4bdef3cb02cae9913c5a8215d0a79be9395dcbcb21de7f67a72800cb6e0ada15",

  writer:
    "e2d4cfa33b47d3f4de5edfd847ee22c91e7c18b7e5af265ac1a333fbbc18c40b",

  regression:
    "c4e91eb053617f1297b4b5773f424b9a77d6e6aa779a200fd1f26e005dc254d8"

});

const OLD_ROUND =
  "a707c101-0000-4000-8000-000000000001";

const NEW_ROUND =
  "a707d301-0000-4000-8000-000000000001";

const FOREIGN_ROUND =
  "a707d302-0000-4000-8000-000000000002";

const A =
  "runtime-v6-" + "a".repeat(32);

const B =
  "runtime-v6-" + "b".repeat(32);

const MAX = 9007199254740991n;

const checks = [];

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const validRound = id =>
  typeof id === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
    .test(id);

function pass(name) {

  checks.push(name);

  console.log("[HARDENING CHECK]", name, "PASS");

}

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

    "RESTORE_URL",
    "LAB_SQL_URL",
    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD",
    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_ENV:" + key
    );

  }

}

function pinned(name) {

  const raw = fs.readFileSync(
    path.join(__dirname, FILES[name])
  );

  assert.ok(raw.length > 0);

  assert.equal(
    hash(raw),
    PIN[name],
    "SOURCE_CHANGED:" + FILES[name]
  );

  return raw.toString("utf8");

}

/* ==========================================
   EXACT SINGLE SOURCE REPLACEMENT
========================================== */

function once(source, pattern, replacement) {

  assert.ok(pattern instanceof RegExp);
  assert.equal(pattern.global, true);

  const matches = [...source.matchAll(pattern)];

  assert.equal(

    matches.length,

    1,

    "SOURCE_PATTERN_MISMATCH:" +
      pattern.source

  );

  return source.replace(
    pattern,
    () => replacement
  );

}

function compile(name, source, extra = {}, overrides = {}) {

  const filename = path.join(
    __dirname,
    FILES[name]
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  Object.assign(m, extra);

  const originalRequire = m.require.bind(m);

  m.require = function (id) {

    if (Object.hasOwn(overrides, id)) {

      return overrides[id];

    }

    return originalRequire(id);

  };

  m._compile(source, filename);

  return m.exports;

}

/* ==========================================
   INDEPENDENT SETTLEMENT EVIDENCE GUARD

   Evidence comes from the actual SQL
   results observed by the scoped transport.

   Never trust the new receipt alone.
========================================== */

function validateSettlementEvidence(
  input,
  receipt,
  evidence
) {

  assert.ok(evidence);

  const {

    roundRows,

    clockRows,

    scoreRows

  } = evidence;

  assert.ok(Array.isArray(roundRows));

  assert.equal(roundRows.length, 1);

  assert.equal(
    roundRows[0].request_id,
    "open"
  );

  const opened = roundRows[0].receipt;

  assert.ok(opened);

  assert.equal(opened.status, "playing");

  assert.equal(
    opened.roundId,
    input.roundId
  );

  assert.equal(
    receipt.roundId,
    opened.roundId
  );

  for (const key of [

    "hosts",

    "rooms",

    "sessions",

    "startAt",

    "endAt"

  ]) {

    assert.deepEqual(

      receipt[key],

      opened[key],

      "PK_SETTLEMENT_MISMATCH:" + key

    );

  }

  for (const key of [

    "hosts",

    "rooms",

    "sessions"

  ]) {

    assert.ok(
      Array.isArray(opened[key]) &&
      opened[key].length === 2
    );

  }

  assert.notEqual(
    opened.hosts[0],
    opened.hosts[1]
  );

  assert.notEqual(
    opened.rooms[0],
    opened.rooms[1]
  );

  assert.ok(
    Number.isSafeInteger(opened.startAt)
  );

  assert.ok(
    Number.isSafeInteger(opened.endAt)
  );

  assert.ok(
    opened.endAt > opened.startAt
  );

  /* Independent database clock */

  assert.ok(Array.isArray(clockRows));

  assert.equal(clockRows.length, 1);

  const now = Number(clockRows[0].now);

  assert.ok(Number.isSafeInteger(now));

  assert.ok(now >= opened.startAt);

  assert.equal(
    receipt.settledAt,
    now,
    "PK_SETTLEMENT_CLOCK_MISMATCH"
  );

  /* Independent score calculation */

  assert.ok(Array.isArray(scoreRows));

  assert.ok(scoreRows.length <= 2);

  const scores = [0n, 0n];

  const seenRooms = new Set();

  for (const row of scoreRows) {

    const index = opened.rooms.indexOf(
      row.room_id
    );

    assert.ok(
      index >= 0,
      "FOREIGN_SCORE_ROOM"
    );

    assert.ok(
      !seenRooms.has(row.room_id),
      "DUPLICATE_SCORE_ROOM"
    );

    seenRooms.add(row.room_id);

    assert.match(
      String(row.total),
      /^[0-9]+$/
    );

    const value = BigInt(row.total);

    assert.ok(
      value >= 0n && value <= MAX,
      "PK_SCORE_OVERFLOW"
    );

    scores[index] = value;

  }

  assert.deepEqual(

    receipt.scores,

    scores.map(String),

    "PK_SETTLEMENT_SCORE_MISMATCH"

  );

  /* Independent status and winner */

  const requestedReason =
    input.reason ?? "timeout";

  const cancelled = now < opened.endAt;

  if (cancelled) {

    assert.notEqual(
      requestedReason,
      "timeout",
      "EARLY_TIMEOUT_NOT_ALLOWED"
    );

  }

  const expectedStatus = cancelled

    ? "cancelled"

    : "finished";

  const expectedReason = cancelled

    ? requestedReason

    : "timeout";

  const [a, b] = scores;

  const winner = cancelled || a === b

    ? null

    : opened.rooms[a > b ? 0 : 1];

  assert.equal(

    receipt.status,

    expectedStatus,

    "PK_SETTLEMENT_STATUS_MISMATCH"

  );

  assert.equal(

    receipt.reason,

    expectedReason,

    "PK_SETTLEMENT_REASON_MISMATCH"

  );

  assert.equal(

    receipt.winnerRoom,

    winner,

    "PK_SETTLEMENT_WINNER_MISMATCH"

  );

  assert.deepEqual(receipt.entries, []);

  return true;

}

/* ==========================================
   HARDEN WRITER SOURCE IN MEMORY
========================================== */

function writerSource() {

  let s = pinned("writer");

  /* Each transaction owns its evidence. */

  s = once(

    s,

    /let operation = null;/g,

    `let operation = null;

        const settlementEvidence =
          Object.create(null);`

  );

  /*
   * Capture read results before returning
   * them to the transaction core.
   */

  s = once(

    s,

    /checkRead\(\s*q,\s*params,\s*mode,\s*input\s*\);\s*return real\.query\(text, params\);/g,

    `checkRead(
                q,
                params,
                mode,
                input
              );

              const result =
                await real.query(text, params);

              if (mode === "settle") {

                let key = null;

                if (
                  q.startsWith(
                    "SELECT request_id, receipt"
                  )
                ) {

                  key = "roundRows";

                } else if (
                  q.startsWith("SELECT FLOOR(")
                ) {

                  key = "clockRows";

                } else if (
                  q.startsWith(
                    "SELECT receipt->>'roomId' AS room_id"
                  )
                ) {

                  key = "scoreRows";

                }

                if (key) {

                  assert.equal(
                    settlementEvidence[key],
                    undefined,
                    "DUPLICATE_SETTLEMENT_EVIDENCE"
                  );

                  settlementEvidence[key] =
                    structuredClone(result.rows);

                }

              }

              return result;`

  );

  /*
   * Validate the new settlement receipt
   * before forwarding the INSERT.
   */

  s = once(

    s,

    /operation = validateReceipt\(\s*scope,\s*mode,\s*input,\s*params\s*\);/g,

    `operation = validateReceipt(
                scope,
                mode,
                input,
                params
              );

              if (mode === "settle") {

                assert.equal(

                  module.validateSettlementEvidence(
                    input,
                    operation,
                    settlementEvidence
                  ),

                  true

                );

              }`

  );

  return s;

}

/* ==========================================
   DYNAMIC READER ROUND SCOPE

   Default historical scope remains intact.
   New IDs must be supplied by the controller.
========================================== */

function readerSource() {

  let s = pinned("reader");

  s = once(

    s,

    /permittedUids,\s*verifyLock\s*\}\) \{/g,

    `permittedUids,

  permittedRoundIds = [ROUND],

  verifyLock

}) {`

  );

  s = once(

    s,

    /const allowed = new Set\(permittedUids\);/g,

    `const allowed = new Set(permittedUids);

  assert.ok(Array.isArray(permittedRoundIds));

  assert.ok(permittedRoundIds.length <= 500);

  assert.ok(
    permittedRoundIds.every(module.validRound)
  );

  const roundScope =
    new Set(permittedRoundIds);

  function assertRound(id) {

    assert.ok(

      module.validRound(id) &&
      roundScope.has(id),

      "FOREIGN_READER_ROUND"

    );

  }

  function assertRoundRecord(record) {

    assertRound(record.roundId);

    assert.ok(
      Array.isArray(record.hosts) &&
      record.hosts.length === 2
    );

    record.hosts.forEach(validateUid);

    return record;

  }`

  );

  /* Dynamic advisory lock parameters */

  s = once(

    s,

    /assert\.deepEqual\(params, \[\s*JSON\.stringify\(\[\s*"pk:round:" \+ ROUND,\s*"open"\s*\]\)\s*\]\);/g,

    `assert.equal(params.length, 1);

      const key = JSON.parse(params[0]);

      assert.ok(Array.isArray(key));

      assert.equal(key.length, 2);

      assert.equal(key[1], "open");

      assert.ok(
        key[0].startsWith("pk:round:")
      );

      assertRound(key[0].slice(9));

      assert.equal(
        params[0],
        JSON.stringify(key)
      );`

  );

  /* Dynamic persistent state parameters */

  s = once(

    s,

    /assert\.deepEqual\(params, \[\s*"pk:round:" \+ ROUND\s*\]\);/g,

    `assert.equal(params.length, 1);

      assert.ok(
        typeof params[0] === "string" &&
        params[0].startsWith("pk:round:")
      );

      assertRound(params[0].slice(9));`

  );

  /* Dynamic score query parameters */

  s = once(

    s,

    /assert\.deepEqual\(params, \[ROUND\]\);/g,

    `assert.equal(params.length, 1);

      assertRound(params[0]);`

  );

  /* Public reader capability */

  s = once(

    s,

    /assert\.equal\(id, ROUND\);\s*return core\.getPkRound\(id\);/g,

    `assertRound(id);

      const record =
        await core.getPkRound(id);

      assert.equal(record.roundId, id);

      return assertRoundRecord(record);`

  );

  /*
   * Never silently ignore foreign
   * unsettled rounds during recovery.
   */

  s = once(

    s,

    /return core\.listUnsettledPkRounds\(limit\);/g,

    `const records =
        await core.listUnsettledPkRounds(limit);

      assert.ok(Array.isArray(records));

      records.forEach(assertRoundRecord);

      return records;`

  );

  return s;

}

/* ==========================================
   EXPORT HARDENED PROVIDERS
========================================== */

function loadProviders() {

  const readerCode = readerSource();
  const writerCode = writerSource();

  const reader = compile(

    "reader",

    readerCode,

    { validRound }

  );

  const writer = compile(

    "writer",

    writerCode,

    { validateSettlementEvidence }

  );

  return Object.freeze({

    reader,

    writer,

    fingerprints: Object.freeze({

      reader: hash(readerCode),

      writer: hash(writerCode)

    })

  });

}

/* ==========================================
   NEGATIVE SETTLEMENT TESTS

   Pure fixture validation.
   No session or database is created.
========================================== */

function evidenceTests() {

  const opened = {

    roundId: NEW_ROUND,

    hosts: [A, B],

    rooms: ["room-a", "room-b"],

    sessions: ["101", "102"],

    status: "playing",

    startAt: 1800000000000,

    endAt: 1800000180000

  };

  const input = {
    roundId: NEW_ROUND
  };

  const evidence = {

    roundRows: [{

      request_id: "open",

      receipt: opened

    }],

    clockRows: [{

      now: String(opened.endAt)

    }],

    scoreRows: [

      {
        room_id: "room-a",
        total: "10"
      },

      {
        room_id: "room-b",
        total: "50"
      }

    ]

  };

  const receipt = {

    ...opened,

    settledAt: opened.endAt,

    status: "finished",

    reason: "timeout",

    scores: ["10", "50"],

    winnerRoom: "room-b",

    entries: []

  };

  assert.equal(

    validateSettlementEvidence(
      input,
      receipt,
      evidence
    ),

    true

  );

  pass("VALID_SETTLEMENT_EVIDENCE");

  for (const [key, value, name] of [

    [
      "scores",
      ["10", "500"],
      "TAMPERED_SCORE_DENIED"
    ],

    [
      "winnerRoom",
      "room-a",
      "TAMPERED_WINNER_DENIED"
    ],

    [
      "sessions",
      ["101", "999"],
      "TAMPERED_SESSION_DENIED"
    ],

    [
      "hosts",
      [B, A],
      "TAMPERED_HOSTS_DENIED"
    ],

    [
      "rooms",
      ["room-b", "room-a"],
      "TAMPERED_ROOMS_DENIED"
    ],

    [
      "settledAt",
      opened.endAt + 1000,
      "TAMPERED_CLOCK_DENIED"
    ],

    [
      "endAt",
      opened.endAt - 1000,
      "TAMPERED_DEADLINE_DENIED"
    ],

    [
      "status",
      "cancelled",
      "TAMPERED_STATUS_DENIED"
    ],

    [
      "reason",
      "host_stopped",
      "TAMPERED_REASON_DENIED"
    ],

    [
      "entries",
      [{ uid: A }],
      "SETTLEMENT_FINANCIAL_ENTRY_DENIED"
    ]

  ]) {

    assert.throws(() =>

      validateSettlementEvidence(

        input,

        {
          ...receipt,
          [key]: value
        },

        evidence

      )

    );

    pass(name);

  }

  /* Missing SQL evidence */

  assert.throws(() =>

    validateSettlementEvidence(

      input,

      receipt,

      {
        ...evidence,
        scoreRows: undefined
      }

    )

  );

  pass("MISSING_SCORE_EVIDENCE_DENIED");

  /* Foreign score room */

  assert.throws(() =>

    validateSettlementEvidence(

      input,

      receipt,

      {

        ...evidence,

        scoreRows: [{

          room_id: "foreign-room",

          total: "100"

        }]

      }

    )

  );

  pass("FOREIGN_SCORE_ROOM_DENIED");

  /* Early timeout */

  const earlyTime =
    opened.startAt + 1000;

  const earlyEvidence = {

    ...evidence,

    clockRows: [{
      now: String(earlyTime)
    }]

  };

  assert.throws(() =>

    validateSettlementEvidence(

      input,

      {
        ...receipt,
        settledAt: earlyTime
      },

      earlyEvidence

    )

  );

  pass("EARLY_TIMEOUT_DENIED");

  /* Authorized early cancellation */

  assert.equal(

    validateSettlementEvidence(

      {
        ...input,
        reason: "host_disconnected"
      },

      {

        ...receipt,

        settledAt: earlyTime,

        status: "cancelled",

        reason: "host_disconnected",

        winnerRoom: null

      },

      earlyEvidence

    ),

    true

  );

  pass("EARLY_CANCEL_EVIDENCE_VALID");

  /* Expired cancellation becomes timeout */

  assert.equal(

    validateSettlementEvidence(

      {
        ...input,
        reason: "host_disconnected"
      },

      receipt,

      evidence

    ),

    true

  );

  pass("EXPIRED_CANCEL_TIMEOUT_VALID");

  /* Draw */

  assert.equal(

    validateSettlementEvidence(

      input,

      {

        ...receipt,

        scores: ["0", "0"],

        winnerRoom: null

      },

      {
        ...evidence,
        scoreRows: []
      }

    ),

    true

  );

  pass("DRAW_EVIDENCE_VALID");

}

/* ==========================================
   DYNAMIC READER BOUNDARY TEST
========================================== */

async function readerTests(providers) {

  const src = providers.writer.loadSources();

  let connectionAttempts = 0;

  function makeReader(ids) {

    return providers.reader.createProvider({

      src,

      queries: src.readQueries,

      permittedUids: [A, B],

      ...(ids === undefined

        ? {}

        : { permittedRoundIds: ids }),

      async verifyLock() {

        // Offline fixture only.

      },

      pool: {

        async connect() {

          connectionAttempts++;

          throw Error(
            "OFFLINE_TEST_POOL_BLOCKED"
          );

        },

        async end() {}

      }

    });

  }

  const dynamic = makeReader([NEW_ROUND]);

  await assert.rejects(

    () => dynamic.repository.getPkRound(
      FOREIGN_ROUND
    ),

    /FOREIGN_READER_ROUND/

  );

  await assert.rejects(

    () => dynamic.repository.getPkRound(
      OLD_ROUND
    ),

    /FOREIGN_READER_ROUND/

  );

  assert.equal(connectionAttempts, 0);

  pass("DYNAMIC_READER_FOREIGN_ROUNDS_DENIED");

  /*
   * The authorized ID reaches the test
   * pool boundary, but never a real DB.
   */

  await assert.rejects(

    () => dynamic.repository.getPkRound(
      NEW_ROUND
    ),

    /OFFLINE_TEST_POOL_BLOCKED/

  );

  assert.equal(connectionAttempts, 1);

  pass("DYNAMIC_READER_NEW_ROUND_ALLOWED");

  const historical = makeReader();

  await assert.rejects(

    () => historical.repository.getPkRound(
      NEW_ROUND
    ),

    /FOREIGN_READER_ROUND/

  );

  assert.equal(connectionAttempts, 1);

  await assert.rejects(

    () => historical.repository.getPkRound(
      OLD_ROUND
    ),

    /OFFLINE_TEST_POOL_BLOCKED/

  );

  assert.equal(connectionAttempts, 2);

  pass("HISTORICAL_READER_DEFAULT_PRESERVED");

  await dynamic.repository.close();

  await historical.repository.close();

}

/* ==========================================
   REPLAY EXISTING OFFLINE REGRESSION

   Use the hardened writer in memory.
   Do not run any real COMMIT lab.
========================================== */

async function runRegression(providers) {

  const original = pinned("regression");

  const marker = "\nmain().catch(error => {";

  assert.equal(

    original.split(marker).length - 1,

    1,

    "REGRESSION_ENTRYPOINT_MISMATCH"

  );

  const source = original.slice(

    0,

    original.indexOf(marker)

  ) + "\nmodule.exports = { main };\n";

  const regression = compile(

    "regression",

    source,

    {},

    {

      "./lsp-render-gift-pk-writer-lab":
        providers.writer

    }

  );

  assert.equal(
    typeof regression.main,
    "function"
  );

  await regression.main();

  pass("HARDENED_WRITER_REGRESSION_21_PASS");

}

/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  assert.equal(process.argv[2], "--check");

  guard();

  const connectBefore =
    net.Socket.prototype.connect;

  const listenBefore =
    net.Server.prototype.listen;

  try {

    net.Socket.prototype.connect =
      function () {

        throw Error(
          "HARDENING_NETWORK_DENIED"
        );

      };

    net.Server.prototype.listen =
      function () {

        throw Error(
          "HARDENING_LISTEN_DENIED"
        );

      };

    pass("OFFLINE_ENVIRONMENT_GUARD");

    const providers = loadProviders();

    pass("PINNED_PROVIDER_OVERLAYS_COMPILED");

    evidenceTests();

    await readerTests(providers);

    await runRegression(providers);

    /*
     * Confirm the original source files
     * remained unchanged after testing.
     */

    for (const name of Object.keys(FILES)) {

      pinned(name);

    }

    pass("ORIGINAL_SOURCE_FILES_UNCHANGED");

    assert.equal(checks.length, 24);

    console.log(

      "\n[GIFT PK PROVIDER HARDENING REPORT]",

      JSON.stringify({

        version: VERSION,

        checksPassed: checks.length,

        previousRegressionPassed: 21,

        regressionReexecutedInMemory: true,

        hardenedReaderSha256:
          providers.fingerprints.reader,

        hardenedWriterSha256:
          providers.fingerprints.writer,

        independentSettlementEvidence: true,

        dynamicReaderScope: true,

        readerSqlTemplates: 9,

        writerSqlReadTemplates: 11,

        writerSqlWriteTemplates: 5,

        originalSourcesChanged: false,

        databaseConnected: false,

        applicationStarted: false,

        actualSocketIntegration: false,

        actualDynamicReaderSqlVerified: false,

        realBusinessCommitCount: 0,

        financialMutationCount: 0,

        authMutationCount: 0,

        productionCutover: false,

        status:
          "PASS_GIFT_PK_PROVIDER_HARDENING"

      }, null, 2)

    );

  } finally {

    net.Socket.prototype.connect =
      connectBefore;

    net.Server.prototype.listen =
      listenBefore;

    delete process.env
      .LSP_GIFT_PK_LAB_WRITER_ENABLED;

  }

}

module.exports = Object.freeze({

  loadProviders

});

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[GIFT PK PROVIDER HARDENING FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}
