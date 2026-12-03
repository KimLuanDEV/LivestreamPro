
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.6A

   ADMIN TOPUP & AGENT AUTHORIZATION

   IN-MEMORY SOURCE PATCH
   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.6A";

const PIN = Object.freeze({

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  application:
    "c17b006b6eab498beac6a9d58dc5c6e440902aa9916642dc396b5ec75b5eb129",

  runtime:
    "d45e1143a2e4a695ed8690d0387e817d63c56d35cf77f1792f5e2b5e39db0810",

  boot:
    "c8f4ff93ee3e029ec30416e718d067d4321e72ebee3a512eae7f76412921aea6",

  agent:
    "e3a515ac2dff14f5941b0f78f4eb44f4e2bf6d9fc1f7b88d5866b60c04853858"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const checks = [];

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   STRICT SOURCE PATCHING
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
  const j = s.indexOf(b, i + a.length);

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(a, i + a.length) < 0,
    "SECTION_MISMATCH:" + a
  );

  return s.slice(i, j);

}

function edit(s, a, b, fn) {

  const original = section(s, a, b);

  return once(
    s,
    original,
    fn(original)
  );

}

function syntax(s) {

  vm.compileFunction(s, [

    "require",
    "module",
    "__filename",
    "__dirname"

  ]);

}


/* ==========================================
   LOAD VERIFIED PAYMENT SOURCE CHAIN
========================================== */

function loadSources() {

  const previous = require(
    "./lsp-render-payment-http-create-credit-lab"
  );

  previous.checkSources();

  const sources = {

    account: previous.accountSource(),

    application: previous.applicationSource(),

    runtime: previous.runtimeSource(),

    boot: previous.bootSource(),

    agent: fs.readFileSync(

      path.join(
        __dirname,
        "lsp-topup-agent-config.js"
      ),

      "utf8"

    )

  };

  for (const [name, code] of Object.entries(sources)) {

    assert.equal(

      hash(code),

      PIN[name],

      "SOURCE_CHANGED:" + name

    );

  }

  return {

    previous,

    ...sources

  };

}


/* ==========================================
   ADMIN TOPUP REPLAY AUTHORIZATION
========================================== */

function runtimePatch(s) {

  return edit(

    s,

    "async function creditAdminTopup(input)",

    "async function listTransfers(options = {})",

    x => {

      x = once(

        x,

        "  policy.validateActor(actorUid);",

        `  policy.validateActor(actorUid);

  ensure(
    actorUid !== "SYSTEM_AUTO",
    "SYSTEM_AUTO_ACTION_DENIED"
  );`

      );

      x = once(

        x,

        "    if (existing) return existing;",

        `    if (existing) {

      if (policy.requireAdminAuthorization === true) {

        ensure(
          await assertAuthorized() === true,
          "ADMIN_AUTHORIZATION_CHANGED"
        );

      }

      return existing;

    }`

      );

      return x;

    }

  );

}


/* ==========================================
   FINAL APPLICATION AUTHORIZATION

   Keep the existing Admin session and
   account authVersion verification.
========================================== */

function applicationPatch(s) {

  return edit(

    s,

    "async function lspHandleSqlAdminFinancial(",

    'app.post("/api/admin/withdraw"',

    x => once(

      x,

      `              lspSqlAccountReady() &&

              latestSession?.key === session.key &&`,

      `              lspSqlAccountReady() &&

              lspSqlTransferEnabled() &&

              lspLife.state === "ready" &&

              !LSP_MAINTENANCE &&

              !lspDeletionRunning &&

              getLspAdminActorUid() === actorUid &&

              isLspAllowedOrigin(
                req.get("origin") || ""
              ) &&

              latestSession?.key === session.key &&`

    )

  );

}


/* ==========================================
   VERIFY SQL SCOPE DOES NOT CHANGE
========================================== */

function sqlTemplates(s) {

  return [

    ...s.matchAll(

      /client\.query\(\s*`([\s\S]*?)`/g

    )

  ].map(x => norm(x[1])).sort();

}


/* ==========================================
   EXECUTE ACTUAL TOPUP REPLAY FUNCTION

   Only dependency mocks are used.

   No real PostgreSQL connection.
   No wallet writes are permitted here.
========================================== */

function makeReplayHarness(runtime) {

  const code = section(

    runtime,

    "async function creditAdminTopup(input)",

    "async function listTransfers(options = {})"

  );

  const actorUid =
    "runtime-v6-" + "a".repeat(32);

  const targetUid =
    "runtime-v6-" + "b".repeat(32);

  const requestId =
    "ad700001-0000-4000-8000-000000000001";

  const replay = {

    reused: true,

    receipt: {

      operationType: "topup.admin",

      actorUid,

      targetUid,

      requestId,

      amount: "100"

    }

  };

  const state = {

    authCalls: 0,

    lifecycleLocks: [],

    receiptReads: 0,

    walletAccess: 0,

    transactions: 0

  };

  const ensure = (ok, error) => {

    if (!ok) {

      throw Object.assign(

        new Error(error),

        { code: error }

      );

    }

  };

  const denyWallet = async () => {

    state.walletAccess++;

    throw Error("REPLAY_MUST_NOT_TOUCH_WALLET");

  };

  const deps = {

    policy: {

      requireAdminAuthorization: true,

      validateActor(uid) {

        assert.ok(

          uid === actorUid ||
          uid === "SYSTEM_AUTO"

        );

      }

    },

    validateUid(uid) {

      assert.equal(uid, targetUid);

    },

    ensure,

    parseAmount(value) {

      assert.equal(value, "100");

      return 100n;

    },

    sha: hash,

    pool: null,

    async transaction(_pool, work) {

      state.transactions++;

      return work({

        async query(text, params) {

          assert.equal(

            norm(text),

            "SELECT pg_advisory_xact_lock( hashtextextended( 'lsp-account-lifecycle:' || $1::text, 0 ) )"

          );

          assert.equal(params.length, 1);

          state.lifecycleLocks.push(params[0]);

          return { rows: [] };

        }

      });

    },

    async lockRequest(

      _client,

      scope,

      id,

      payloadHash

    ) {

      assert.equal(scope, "topup:admin");

      assert.equal(id, requestId);

      assert.match(payloadHash, /^[a-f0-9]{64}$/);

      state.receiptReads++;

      return replay;

    },

    lockWallets: denyWallet,

    insertOperation: denyWallet,

    applyMutation: denyWallet,

    planMutation: denyWallet,

    crypto

  };

  const build = vm.compileFunction(

    code + "\nreturn creditAdminTopup;",

    Object.keys(deps)

  );

  const credit = build(
    ...Object.values(deps)
  );

  const input = {

    actorUid,

    targetUid,

    requestId,

    amount: "100",

    note: "LAB_ONLY"

  };

  function auth(...answers) {

    return async () => {

      state.authCalls++;

      assert.ok(answers.length > 0);

      return answers.shift();

    };

  }

  return {

    credit,

    input,

    state,

    replay,

    auth

  };

}


/* ==========================================
   ADMIN TOPUP REPLAY REGRESSION TESTS
========================================== */

async function replayTests(original, patched) {

  /*
    Reproduce the previous behavior.

    A committed receipt could be returned
    after just one authorization check.
  */

  {

    const h = makeReplayHarness(original);

    const result = await h.credit({

      ...h.input,

      assertAuthorized: h.auth(true, false)

    });

    assert.equal(result.reused, true);

    assert.equal(h.state.authCalls, 1);

    assert.equal(h.state.walletAccess, 0);

    pass("PREVIOUS_REPLAY_AUTH_GAP_REPRODUCED");

  }


  /* Authorized replay. */

  {

    const h = makeReplayHarness(patched);

    const result = await h.credit({

      ...h.input,

      assertAuthorized: h.auth(true, true)

    });

    assert.deepEqual(result, h.replay);

    assert.equal(h.state.authCalls, 2);

    assert.equal(h.state.receiptReads, 1);

    assert.equal(h.state.walletAccess, 0);

    assert.deepEqual(

      h.state.lifecycleLocks,

      [

        h.input.actorUid,

        h.input.targetUid

      ].sort()

    );

    pass("AUTHORIZED_ADMIN_TOPUP_REPLAY");

  }


  /* Authorization changes during receipt read. */

  {

    const h = makeReplayHarness(patched);

    await assert.rejects(

      () => h.credit({

        ...h.input,

        assertAuthorized: h.auth(true, false)

      }),

      { code: "ADMIN_AUTHORIZATION_CHANGED" }

    );

    assert.equal(h.state.authCalls, 2);

    assert.equal(h.state.receiptReads, 1);

    assert.equal(h.state.walletAccess, 0);

    pass("ADMIN_REPLAY_AUTHORIZATION_CHANGED_DENIED");

  }


  /* Admin denied before receipt read. */

  {

    const h = makeReplayHarness(patched);

    await assert.rejects(

      () => h.credit({

        ...h.input,

        assertAuthorized: h.auth(false)

      }),

      { code: "ADMIN_AUTHORIZATION_CHANGED" }

    );

    assert.equal(h.state.receiptReads, 0);

    assert.equal(h.state.walletAccess, 0);

    pass("UNAUTHORIZED_ADMIN_TOPUP_DENIED");

  }


  /* Missing authorization callback. */

  {

    const h = makeReplayHarness(patched);

    await assert.rejects(

      () => h.credit(h.input),

      { code: "ADMIN_AUTHORIZATION_REQUIRED" }

    );

    assert.equal(h.state.receiptReads, 0);

    assert.equal(h.state.walletAccess, 0);

    pass("ADMIN_TOPUP_AUTHORIZATION_REQUIRED");

  }


  /* SYSTEM_AUTO must never credit a topup. */

  {

    const h = makeReplayHarness(patched);

    await assert.rejects(

      () => h.credit({

        ...h.input,

        actorUid: "SYSTEM_AUTO",

        assertAuthorized: h.auth(true)

      }),

      { code: "SYSTEM_AUTO_ACTION_DENIED" }

    );

    assert.equal(h.state.transactions, 0);

    assert.equal(h.state.walletAccess, 0);

    pass("SYSTEM_AUTO_ADMIN_TOPUP_DENIED");

  }

}


/* ==========================================
   AGENT READER SYNTHETIC CONFIGURATION

   Never use real bank account information.
   Replace only the configuration in RAM.
========================================== */

async function agentTests(source, previous) {

  const uid =
    "runtime-v6-" + "c".repeat(32);

  const synthetic = [

    {

      uid,

      bank: {

        name: "LAB_BANK",

        account: "LAB_ACCOUNT",

        owner: "LAB_ONLY",

        qr: "/lab/agent-qr.png"

      }

    }

  ];

  const code = edit(

    source,

    "const NEW_TOPUP_AGENTS = [",

    "function bankFor(item)",

    () =>

      "const NEW_TOPUP_AGENTS = " +

      JSON.stringify(synthetic) +

      ";\n\n"

  );

  syntax(code);

  const fakeModule = { exports: {} };

  vm.compileFunction(

    code,

    ["module", "exports"]

  )(

    fakeModule,

    fakeModule.exports

  );

  const { readAgents } = fakeModule.exports;

  assert.equal(typeof readAgents, "function");

  const queries = sqlTemplates(source);

  assert.equal(queries.length, 1);

  const query = queries[0];

  assert.ok(query.startsWith("SELECT "));

  assert.ok(

    query.includes("lsp_accounts.profiles") &&

    query.includes("lsp_accounts.credentials") &&

    query.includes("'agent'") &&

    query.includes("'accountBlocked'") &&

    query.includes("lsp_accounts.closures") &&

    query.includes("lsp_deletion_stage.tombstones")

  );

  pass("AGENT_SQL_AUTHORITY_FILTERS_PRESENT");

  assert.ok(

    previous.querySets().read.has(query),

    "AGENT_READER_OUTSIDE_VERIFIED_ALLOWLIST"

  );

  pass("AGENT_READ_ONLY_ALLOWLIST_VERIFIED");


  function client(rows) {

    return {

      async query(sql) {

        assert.equal(norm(sql), query);

        return {

          rows,

          rowCount: rows.length

        };

      }

    };

  }


  /* Actual reader with no eligible rows. */

  assert.deepEqual(

    await readAgents(client([])),

    []

  );

  pass("EMPTY_AGENT_DIRECTORY_SAFE");


  /* Actual reader with one synthetic row. */

  const agents = await readAgents(

    client([

      {

        uid,

        name: "LAB Agent",

        avatar: "/lab/avatar.png"

      }

    ])

  );

  assert.deepEqual(agents, [

    {

      uid,

      name: "LAB Agent",

      avatar: "/lab/avatar.png",

      bank: "LAB_BANK",

      account: "LAB_ACCOUNT",

      owner: "LAB_ONLY",

      qr: "/lab/agent-qr.png"

    }

  ]);

  pass("SYNTHETIC_AGENT_PROJECTION_VERIFIED");


  /* Unknown SQL agent without bank configuration. */

  await assert.rejects(

    () => readAgents(

      client([

        {

          uid: "runtime-v6-" + "d".repeat(32)

        }

      ])

    ),

    { message: "AGENT_BANK_CONFIG_MISSING" }

  );

  pass("UNKNOWN_AGENT_BANK_CONFIGURATION_DENIED");

}


/* ==========================================
   MAIN SOURCE LAB
========================================== */

async function main() {

  assert.equal(

    process.argv[2],

    "--check",

    "SOURCE_LAB_ONLY"

  );

  const original = loadSources();

  pass("PAYMENT_COMPLETE_SOURCE_CHAIN_PINNED");

  const runtime = runtimePatch(original.runtime);

  const application =
    applicationPatch(original.application);

  syntax(runtime);

  pass("ADMIN_TOPUP_RUNTIME_COMPILES");

  syntax(application);

  pass("ADMIN_TOPUP_APPLICATION_COMPILES");

  assert.deepEqual(

    sqlTemplates(runtime),

    sqlTemplates(original.runtime)

  );

  pass("NO_NEW_RUNTIME_SQL_TEMPLATES");


  const handler = section(

    application,

    "async function lspHandleSqlAdminFinancial(",

    'app.post("/api/admin/withdraw"'

  );

  assert.ok(

    handler.includes(

      "service.repository.creditAdminTopup"

    )

  );

  assert.ok(

    handler.includes(

      "currentActor.auth_version ==="

    )

  );

  assert.ok(

    handler.includes(

      "currentTarget.auth_version ==="

    )

  );

  assert.ok(

    handler.includes(

      'lspLife.state === "ready"'

    )

  );

  assert.ok(handler.includes("!LSP_MAINTENANCE"));

  assert.ok(handler.includes("!lspDeletionRunning"));

  pass("ADMIN_FINAL_AUTHORIZATION_GUARDS_VERIFIED");


  for (const route of [

    "/api/admin/topup",

    "/api/admin/deposit",

    "/api/topup-agents",

    "topup-transferred",

    "agent-status"

  ]) {

    assert.ok(

      application.includes('"' + route + '"'),

      "MISSING_ROUTE_OR_EVENT:" + route

    );

  }

  pass("ADMIN_TOPUP_AND_AGENT_ROUTE_INVENTORY");


  await replayTests(

    original.runtime,

    runtime

  );

  await agentTests(

    original.agent,

    original.previous

  );


  /* New source fingerprints are calculated,
     never guessed or hardcoded. */

  console.log(

    "[SOURCE SHA256] runtime",

    hash(runtime)

  );

  console.log(

    "[SOURCE SHA256] application",

    hash(application)

  );

  console.log(

    "\n[ADMIN TOPUP AGENT SOURCE REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      previousPaymentSourcePreserved: true,

      adminTopupReplayReauthorization: true,

      systemAutoTopupDenied: true,

      agentSqlReaderVerified: true,

      syntheticAgentProjectionVerified: true,

      actualAgentSqlRowsVerified: false,

      actualAdminTopupHttpVerified: false,

      newSqlTemplates: 0,

      databaseConnected: false,

      applicationStarted: false,

      realMutationCommits: 0,

      productionCutover: false,

      status: "PASS_ADMIN_TOPUP_AGENT_SOURCE"

    }, null, 2)

  );

}


module.exports = {

  loadSources,

  runtimePatch,

  applicationPatch

};


if (require.main === module) {

  main().catch(error => {

    console.error(

      "[ADMIN TOPUP AGENT SOURCE FAIL]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}
