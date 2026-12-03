"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7A.1

   LIVE GIFT & PK AUTHORIZATION HARDENING

   IN-MEMORY SOURCE PATCH
   ACTUAL REPOSITORY FUNCTION TESTS

   NO DATABASE CONNECTION
   NO FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.7A.1";

const PREVIOUS =
  "lsp-render-live-gift-pk-source-lab.js";

const PIN = Object.freeze({

  previous:
    "b17447076bbd52c38e5e8741510e0d429eec39a24730f0030d7b8e04d8c3776e",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b",

  gift:
    "4eca97680a17c6965b651235d534eb834d7dde4677bdbef2cd80a02b275dc353",

  pkOpen:
    "0ad1512ba5250c9c34f66d49fdd2abb758ace220dcb7716909354cf9f81161af",

  pkSettlement:
    "995086f759be0d8c47b41cd5c378625b14bc31e18ef73b4824036fadcab965a4"

});

const checks = [];
const regression = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const norm = value =>
  value.trim().replace(/\s+/g, " ");

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

function testPass(name) {

  regression.push(name);

  console.log("[REGRESSION]", name, "PASS");

}

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(

      new Error(code),

      { code }

    );

  }

}

/* ==========================================
   STRICT SOURCE TRANSFORMATION
========================================== */

function once(s, a, b) {

  assert.equal(

    s.split(a).length - 1,

    1,

    "PATCH_MISMATCH:" + a.slice(0, 100)

  );

  return s.replace(a, () => b);

}

function section(s, a, b) {

  const i = s.indexOf(a);

  const j = s.indexOf(
    b,
    i + a.length
  );

  assert.ok(

    i >= 0 &&

    j > i &&

    s.indexOf(a, i + a.length) === -1,

    "SECTION_MISMATCH:" + a

  );

  return s.slice(i, j);

}

function syntax(s) {

  vm.compileFunction(s, [

    "require",
    "module",
    "__filename",
    "__dirname"

  ]);

}

function compile(file, source) {

  const filename = path.join(
    __dirname,
    file
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = module.paths.slice();

  m._compile(source, filename);

  m.loaded = true;

  return m.exports;

}

/* ==========================================
   REUSE VERIFIED SOURCE LOADER

   Do not invoke previous main().
   No previous transaction tests.
========================================== */

function loadSources() {

  const raw = fs.readFileSync(

    path.join(__dirname, PREVIOUS)

  );

  assert.equal(

    hash(raw),

    PIN.previous,

    "PREVIOUS_SOURCE_AUDIT_CHANGED"

  );

  const code = once(

    raw.toString("utf8"),

    "\n  main();\n",

    `
  module.exports = {

    verifyRawSources,

    loadGeneratedSources

  };
`

  );

  const previous = compile(
    PREVIOUS,
    code
  );

  const originals =
    previous.verifyRawSources();

  const generated =
    previous.loadGeneratedSources(
      originals
    );

  assert.equal(

    hash(generated.runtime),

    PIN.runtime

  );

  return generated;

}

/* ==========================================
   EXTRACT PINNED REPOSITORY FUNCTIONS
========================================== */

function giftSection(s) {

  return section(

    s,

    "async function sendLiveGift(input)",

    "function validateInvoice(invoice)"

  );

}

function pkSection(s) {

  return section(

    s,

    "async function openPkRound(input)",

    "async function verifyPkGift(client, input)"

  );

}

function settlementSection(s) {

  return section(

    s,

    "async function finishPkRound(roundId, reason)",

    "async function listUnsettledPkRounds("

  );

}

/* ==========================================
   THREE REPLAY AUTHORIZATION PATCHES
========================================== */

function patchRuntime(original) {

  assert.equal(
    hash(original),
    PIN.runtime
  );

  const oldGift = giftSection(original);
  const oldPk = pkSection(original);

  assert.equal(hash(oldGift), PIN.gift);
  assert.equal(hash(oldPk), PIN.pkOpen);

  assert.equal(

    hash(settlementSection(original)),

    PIN.pkSettlement

  );

  /* PATCH 01: Current Gift Receipt */

  let newGift = once(

    oldGift,

    "if (existing) return existing;",

    `if (existing) {

  if (production) {

    ensure(
      await assertAuthorized() === true,
      "GIFT_AUTHORIZATION_DENIED"
    );

  }

  return existing;

}`

  );

  /* PATCH 02: Historical Gift Receipt

     Already inside the production guard.
  */

  newGift = once(

    newGift,

    `      return {

        reused: true,

        historical: true,`,

    `      ensure(
        await assertAuthorized() === true,
        "GIFT_AUTHORIZATION_DENIED"
      );

      return {

        reused: true,

        historical: true,`

  );

  /* PATCH 03: Persistent PK Open Receipt */

  const newPk = once(

    oldPk,

    "if (previous) return previous;",

    `if (previous) {

      if (production) {

        ensure(
          await assertAuthorized() === true,
          "PK_AUTHORIZATION_DENIED"
        );

      }

      return previous;

    }`

  );

  let patched = once(

    original,

    oldGift,

    newGift

  );

  patched = once(

    patched,

    oldPk,

    newPk

  );

  /* Verify no other source was changed. */

  let restored = once(

    patched,

    newGift,

    oldGift

  );

  restored = once(

    restored,

    newPk,

    oldPk

  );

  assert.equal(restored, original);

  assert.equal(

    settlementSection(patched),

    settlementSection(original)

  );

  return patched;

}

/* ==========================================
   SQL TEMPLATE INVARIANT
========================================== */

function sqlTemplates(s) {

  return [

    ...s.matchAll(

      /client\.query\(\s*`([\s\S]*?)`/g

    )

  ].map(x => x[1]);

}

/* ==========================================
   SYNTHETIC FUNCTION TEST FIXTURES

   These are local test values only.
   No accounts are created in PostgreSQL.
========================================== */

const A =
  "runtime-v6-" + "a".repeat(32);

const B =
  "runtime-v6-" + "b".repeat(32);

const REQUEST =
  "a7000001-0000-4000-8000-000000000001";

const ROUND =
  "a7000002-0000-4000-8000-000000000002";

const GIFT = Object.freeze({

  fromUid: A,

  toUid: B,

  requestId: REQUEST,

  source: "sfu",

  roomId: "lab-room-a",

  giftId: "rose",

  quantity: 5,

  unitCost: "10",

  liveSession: "100",

  pkRoundId: null,

  autoPk: true

});

const PK = Object.freeze({

  roundId: ROUND,

  hosts: [A, B],

  rooms: [
    "lab-room-a",
    "lab-room-b"
  ],

  sessions: ["100", "200"],

  durationMs: 60000

});

/* ==========================================
   EXECUTE ACTUAL REPOSITORY FUNCTIONS

   Only transaction transport and fixture
   data are simulated.

   Real lockRequest() implementation.
   Real lockPkParticipants() implementation.
   Real PK validation functions.

   Unexpected SQL or wallet access fails.
========================================== */

function makeHarness(runtime, kind, options = {}) {

  assert.ok(

    ["gift", "historical", "pk"].includes(kind)

  );

  const isPk = kind === "pk";

  const historical =
    kind === "historical";

  const input = isPk

    ? { ...PK }

    : { ...GIFT };

  const state = {

    authCalls: 0,

    receiptReads: 0,

    transactions: 0,

    walletAccess: 0,

    sqlWrites: 0,

    locks: []

  };

  const expectedScope = isPk

    ? "pk:round:" + ROUND

    : "gift:user:" + A;

  const expectedId = isPk

    ? "open"

    : REQUEST;

  const payload = isPk

    ? [

        "pk.round.open",

        PK.roundId,

        PK.hosts,

        PK.rooms,

        PK.sessions,

        PK.durationMs

      ]

    : [

        "gift.live.send",

        GIFT.fromUid,

        GIFT.toUid,

        GIFT.source,

        GIFT.roomId,

        GIFT.giftId,

        GIFT.quantity,

        GIFT.unitCost,

        GIFT.liveSession,

        { autoPk: true }

      ];

  const payloadHash = hash(

    JSON.stringify(payload)

  );

  const receipt = isPk

    ? {

        roundId: ROUND,

        hosts: [...PK.hosts],

        rooms: [...PK.rooms],

        sessions: [...PK.sessions],

        status: "playing",

        entries: []

      }

    : {

        requestId: REQUEST,

        fromUid: A,

        toUid: B,

        amount: "50",

        status: "completed"

      };

  const archiveRow = {

    id: REQUEST,

    direction: "sent",

    fromUid: A,

    toUid: B,

    source: GIFT.source,

    roomId: GIFT.roomId,

    giftId: GIFT.giftId,

    quantity: GIFT.quantity,

    liveSession: GIFT.liveSession,

    amount: options.conflict

      ? "51"

      : "50",

    ts: 1700000000000

  };

  const client = {

    async query(sql, params) {

      const q = norm(sql);

      /* Allowed advisory lock statements. */

      if (

        q ===
        "SELECT pg_advisory_xact_lock( hashtextextended($1, 0) )"

      ) {

        assert.equal(params.length, 1);

        state.locks.push(params[0]);

        return {

          rowCount: 1,

          rows: []

        };

      }

      /* Actual lockRequest receipt lookup. */

      if (

        q ===
        "SELECT payload_sha256, receipt FROM lsp_runtime.operations WHERE actor_scope = $1 AND request_id = $2"

      ) {

        assert.deepEqual(

          params,

          [expectedScope, expectedId]

        );

        state.receiptReads++;

        if (historical) {

          return {

            rowCount: 0,

            rows: []

          };

        }

        return {

          rowCount: 1,

          rows: [{

            payload_sha256: options.conflict

              ? "0".repeat(64)

              : payloadHash,

            receipt

          }]

        };

      }

      /* Historical archive lookup. */

      if (

        q ===
        "SELECT receipt FROM lsp_runtime.operations WHERE actor_scope = $1 AND request_id = 'live-gift-history-v1' AND operation_type = 'legacy.live.gift.archive'"

      ) {

        assert.equal(historical, true);

        assert.deepEqual(

          params,

          ["archive:live-gift:" + A]

        );

        state.receiptReads++;

        return {

          rowCount: 1,

          rows: [{

            receipt: {

              ownerUid: A,

              legacyImported: true,

              openingBalanceIncluded: true,

              liveGiftHistory: [archiveRow]

            }

          }]

        };

      }

      state.sqlWrites++;

      throw Error(

        "UNEXPECTED_SQL:" + q

      );

    }

  };

  const denyMutation = async () => {

    state.walletAccess++;

    throw Error(

      "REPLAY_MUST_NOT_MUTATE"

    );

  };

  const deps = {

    policy: {

      productionPkEnabled: true,

      requireLiveGiftAuthorization: true

    },

    ensure,

    sha: hash,

    crypto,

    pool: null,

    validateUid(uid) {

      assert.ok(uid === A || uid === B);

    },

    parseAmount(value) {

      assert.equal(value, "10");

      return 10n;

    },

    async transaction(_pool, work) {

      state.transactions++;

      return work(client);

    },

    lockWallets: denyMutation,

    insertOperation: denyMutation,

    applyMutation: denyMutation,

    planMutation: denyMutation,

    assertPkParticipantsFree: denyMutation,

    findActivePkForGift: denyMutation,

    lockPkRound: denyMutation,

    verifyPkGift: denyMutation,

    readPkRound: denyMutation,

    calculatePkScores: denyMutation,

    pkDatabaseNow: denyMutation

  };

  const helpers = [

    section(

      runtime,

      "async function lockRequest(",

      "async function lockWallets("

    ),

    section(

      runtime,

      "function assertPkLabEnabled()",

      "/* Database clock is authoritative */"

    ),

    section(

      runtime,

      "async function lockPkParticipants(",

      "async function assertPkParticipantsFree("

    )

  ].join("\n");

  const target = isPk

    ? pkSection(runtime)

    : giftSection(runtime);

  const fnName = isPk

    ? "openPkRound"

    : "sendLiveGift";

  const build = vm.compileFunction(

    helpers +

    "\n" +

    target +

    "\nreturn " + fnName + ";",

    Object.keys(deps)

  );

  const run = build(

    ...Object.values(deps)

  );

  function authorization(...answers) {

    return async () => {

      state.authCalls++;

      assert.ok(

        answers.length > 0,

        "UNEXPECTED_AUTHORIZATION_CALL"

      );

      return answers.shift();

    };

  }

  function verifyNoMutation() {

    assert.equal(state.walletAccess, 0);

    assert.equal(state.sqlWrites, 0);

  }

  function verifyLocks() {

    assert.deepEqual(

      state.locks.slice(0, 2),

      [

        "lsp-account-lifecycle:" + A,

        "lsp-account-lifecycle:" + B

      ]

    );

    assert.ok(

      state.locks.includes(

        JSON.stringify([

          expectedScope,

          expectedId

        ])

      )

    );

  }

  function verifyResult(result) {

    assert.equal(result.reused, true);

    if (!historical) {

      assert.deepEqual(

        result.receipt,

        receipt

      );

      return;

    }

    assert.equal(result.historical, true);

    assert.deepEqual(

      result.receipt,

      {

        requestId: REQUEST,

        fromUid: A,

        toUid: B,

        source: GIFT.source,

        roomId: GIFT.roomId,

        liveSession: GIFT.liveSession,

        giftId: GIFT.giftId,

        quantity: GIFT.quantity,

        unitCost: GIFT.unitCost,

        amount: "50",

        status: "completed",

        createdAt: archiveRow.ts

      }

    );

  }

  return {

    run,

    input,

    state,

    authorization,

    verifyNoMutation,

    verifyLocks,

    verifyResult

  };

}

/* ==========================================
   AUTHORIZATION REGRESSION TESTS

   Seven tests for each replay path.
========================================== */

async function replayTests(

  original,

  patched,

  kind

) {

  const label = kind.toUpperCase();

  const denied = kind === "pk"

    ? "PK_AUTHORIZATION_DENIED"

    : "GIFT_AUTHORIZATION_DENIED";

  const required = kind === "pk"

    ? "PK_AUTHORIZATION_REQUIRED"

    : "GIFT_AUTHORIZATION_REQUIRED";

  const expectedReads = kind === "historical"

    ? 2

    : 1;

  /* TEST 01: Reproduce original gap. */

  {

    const h = makeHarness(original, kind);

    const result = await h.run({

      ...h.input,

      assertAuthorized:

        h.authorization(true, false)

    });

    h.verifyResult(result);

    assert.equal(h.state.authCalls, 1);

    assert.equal(

      h.state.receiptReads,

      expectedReads

    );

    h.verifyLocks();

    h.verifyNoMutation();

    testPass(label + "_ORIGINAL_GAP_REPRODUCED");

  }

  /* TEST 02: Authorized replay. */

  {

    const h = makeHarness(patched, kind);

    const result = await h.run({

      ...h.input,

      assertAuthorized:

        h.authorization(true, true)

    });

    h.verifyResult(result);

    assert.equal(h.state.authCalls, 2);

    assert.equal(

      h.state.receiptReads,

      expectedReads

    );

    h.verifyLocks();

    h.verifyNoMutation();

    testPass(label + "_AUTHORIZED_REPLAY");

  }

  /* TEST 03: Authorization revoked. */

  {

    const h = makeHarness(patched, kind);

    await assert.rejects(

      () => h.run({

        ...h.input,

        assertAuthorized:

          h.authorization(true, false)

      }),

      { code: denied }

    );

    assert.equal(h.state.authCalls, 2);

    assert.equal(

      h.state.receiptReads,

      expectedReads

    );

    h.verifyLocks();

    h.verifyNoMutation();

    testPass(label + "_REVOKED_REPLAY_BLOCKED");

  }

  /* TEST 04: Initial authorization denied. */

  {

    const h = makeHarness(patched, kind);

    await assert.rejects(

      () => h.run({

        ...h.input,

        assertAuthorized:

          h.authorization(false)

      }),

      { code: denied }

    );

    assert.equal(h.state.authCalls, 1);

    assert.equal(h.state.receiptReads, 0);

    h.verifyNoMutation();

    testPass(label + "_INITIAL_DENIAL");

  }

  /* TEST 05: Missing authorization callback. */

  {

    const h = makeHarness(patched, kind);

    await assert.rejects(

      () => h.run(h.input),

      { code: required }

    );

    assert.equal(h.state.transactions, 0);

    assert.equal(h.state.receiptReads, 0);

    h.verifyNoMutation();

    testPass(label + "_MISSING_AUTH_BLOCKED");

  }

  /* TEST 06: Payload conflict preserved. */

  {

    const h = makeHarness(

      patched,

      kind,

      { conflict: true }

    );

    await assert.rejects(

      () => h.run({

        ...h.input,

        assertAuthorized:

          h.authorization(true, true)

      }),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    assert.equal(h.state.authCalls, 1);

    assert.equal(

      h.state.receiptReads,

      expectedReads

    );

    h.verifyNoMutation();

    testPass(label + "_PAYLOAD_CONFLICT");

  }

  /* TEST 07: Strict boolean authorization. */

  {

    const h = makeHarness(patched, kind);

    await assert.rejects(

      () => h.run({

        ...h.input,

        assertAuthorized:

          h.authorization(true, 1)

      }),

      { code: denied }

    );

    assert.equal(h.state.authCalls, 2);

    h.verifyNoMutation();

    testPass(label + "_NON_BOOLEAN_AUTH_DENIED");

  }

}

/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  assert.equal(process.argv[2], "--check");

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY || "JSON",

    "JSON"

  );

  assert.notEqual(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "true"

  );

  for (const key of [

    "RESTORE_URL",

    "LAB_SQL_URL",

    "LSP_DATABASE_URL",

    "DATABASE_URL",

    "LSP_RUNTIME_WRITER_PASSWORD",

    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(

      process.env[key],

      undefined,

      "UNSAFE_ENV:" + key

    );

  }

  const generated = loadSources();

  const original = generated.runtime;

  const patched = patchRuntime(original);

  pass("PATCH_SCOPE_AND_REVERSIBILITY");

  const before = sqlTemplates(original);

  const after = sqlTemplates(patched);

  assert.ok(before.length > 0);

  assert.deepEqual(after, before);

  pass("SQL_TEMPLATES_UNCHANGED");

  syntax(patched);

  pass("PATCHED_RUNTIME_SYNTAX");

  console.log(

    "[SQL TEMPLATE COUNT]",

    before.length,

    after.length

  );

  await replayTests(

    original,

    patched,

    "gift"

  );

  await replayTests(

    original,

    patched,

    "historical"

  );

  await replayTests(

    original,

    patched,

    "pk"

  );

  assert.equal(checks.length, 3);

  assert.equal(regression.length, 21);

  console.log(

    "[PATCHED RUNTIME SHA256]",

    hash(patched)

  );

  console.log(

    "[PATCHED GIFT SHA256]",

    hash(giftSection(patched))

  );

  console.log(

    "[PATCHED PK OPEN SHA256]",

    hash(pkSection(patched))

  );

  console.log(

    "[PK SETTLEMENT SHA256]",

    hash(settlementSection(patched))

  );

  console.log(

    "\n[LIVE GIFT PK AUTHORIZATION REPORT]",

    JSON.stringify({

      version: VERSION,

      newSourceChecks: checks.length,

      regressionChecks: regression.length,

      totalNewChecks:

        checks.length + regression.length,

      patchedReplayPaths: 3,

      sqlTemplatesBefore: before.length,

      sqlTemplatesAfter: after.length,

      databaseConnected: false,

      financialMutationCount: 0,

      sourceFilesChanged: false,

      applicationStarted: false,

      productionCutover: false,

      status:

        "PASS_LIVE_GIFT_PK_AUTHORIZATION"

    }, null, 2)

  );

}

/* ==========================================
   EXPORT FOR NEXT REPOSITORY LAB
========================================== */

module.exports = {

  loadSources,

  patchRuntime,

  giftSection,

  pkSection,

  settlementSection,

  sqlTemplates

};

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[AUTHORIZATION LAB FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}