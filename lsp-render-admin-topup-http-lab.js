
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.6B.2A

   ACTUAL HTTP ADMIN TOPUP
   CROSS-ENDPOINT IDEMPOTENCY

   REUSE VERIFIED REPOSITORY ADAPTER
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");
const http = require("node:http");

const VERSION = "V22.0D.3B.6B.2A";

const SELF =
  "./lsp-render-admin-topup-http-lab";

const PREV =
  "./lsp-render-payment-http-create-credit-lab";

const REPO =
  "lsp-render-admin-topup-repository-lab.js";

const LOCK = 30302222;

const REQUEST =
  "ad700003-0000-4000-8000-000000000001";

const NOTE = "LAB_ONLY_V22_ADMIN_TOPUP";

const PIN = Object.freeze({

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  boot:
    "c8f4ff93ee3e029ec30416e718d067d4321e72ebee3a512eae7f76412921aea6",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b",

  application:
    "6549b0e25a2080cbcb01522a8a9f1cc3505e7fb566059df647734f06cd7c69ce"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

const previous = require(PREV);

const sourceLab = require(
  "./lsp-render-admin-topup-source-lab"
);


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

function exactReplace(s, a, b, count) {

  assert.equal(
    s.split(a).length - 1,
    count,
    "PATCH_COUNT_MISMATCH:" + a
  );

  return s.split(a).join(b);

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

function compile(file, code, extra = {}) {

  const filename = path.join(__dirname, file);

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = module.paths.slice();

  Object.assign(m, extra);

  m._compile(code, filename);
  m.loaded = true;

  return m.exports;

}


/* ==========================================
   REUSE PASSED 6B.1 ADAPTER

   New credit:
   coins 120 -> 220
   deposit 120 -> 220
   revision 4 -> 6
========================================== */

function repositoryHelpers() {

  const raw = fs.readFileSync(
    path.join(__dirname, REPO)
  );

  const expected =
    process.env.LAB_ADMIN_TOPUP_REPO_SHA;

  assert.match(
    expected || "",
    /^[a-f0-9]{64}$/
  );

  assert.equal(

    hash(raw),

    expected,

    "ADMIN_TOPUP_REPOSITORY_SOURCE_CHANGED"

  );

  let code = raw.toString("utf8");

  code = once(

    code,

    '"ad700002-0000-4000-8000-000000000002"',

    JSON.stringify(REQUEST)

  );

  const original = section(

    code,

    "function makeRepository({",

    "async function run(src)"

  );

  let adapter = original;

  adapter = exactReplace(

    adapter,

    'balanceBefore: "20"',

    'balanceBefore: "120"',

    2

  );

  adapter = exactReplace(

    adapter,

    'balanceAfter: "120"',

    'balanceAfter: "220"',

    2

  );

  adapter = once(

    adapter,

    'revision: "3"',

    'revision: "5"'

  );

  adapter = once(

    adapter,

    'revision: "4"',

    'revision: "6"'

  );

  code = once(code, original, adapter);

  return compile(

    REPO,

    code + `

module.exports = {

  querySet,

  loadHelpers,

  accountState,

  makeRepository

};

`

  );

}


/* ==========================================
   PINNED APPLICATION & RUNTIME
========================================== */

function loadSources() {

  previous.checkSources();

  const original =
    sourceLab.loadSources();

  const runtime =
    sourceLab.runtimePatch(original.runtime);

  const application =
    sourceLab.applicationPatch(original.application);

  assert.equal(hash(runtime), PIN.runtime);

  assert.equal(
    hash(application),
    PIN.application
  );

  assert.equal(
    hash(previous.accountSource()),
    PIN.account
  );

  assert.equal(
    hash(previous.bootSource()),
    PIN.boot
  );

  const repo = repositoryHelpers();

  const allowed =
    repo.querySet(runtime);

  assert.equal(allowed.size, 9);

  const h = repo.loadHelpers();


  /* Exact wallet read, no additional writes. */

  const walletCode = section(

    runtime,

    "async function getWallet(uid)",

    "async function requestTransfer(input)"

  );

  const matches = [

    ...walletCode.matchAll(

      /client\.query\(\s*`([\s\S]*?)`/g

    )

  ];

  assert.equal(matches.length, 1);

  const walletRead = matches[0][1];

  assert.match(walletRead, /^\s*SELECT\b/);

  assert.ok(!/\bFOR UPDATE\b/i.test(walletRead));

  assert.ok(!walletRead.includes(";"));

  assert.ok(
    !/\b(INSERT|UPDATE|DELETE|TRUNCATE)\b/i
      .test(walletRead)
  );

  return {

    runtime,

    application,

    allowed,

    h,

    repo,

    walletRead

  };

}

const src = loadSources();


/* ==========================================
   CURRENT DATABASE BASELINE
========================================== */

async function baseline(db, unusedUid) {

  const s = await src.h.snapshot(db);

  assert.equal(s.wallets.length, 4);
  assert.equal(s.ops.length, 21);
  assert.equal(s.ledger.length, 21);
  assert.equal(s.holds.length, 5);

  assert.ok(
    s.wallets.every(w => validUid(w.uid))
  );

  const find = coins => {

    const rows = s.wallets.filter(

      w => String(w.coins) === String(coins)

    );

    assert.equal(rows.length, 1);

    return rows[0].uid;

  };

  const a = find(11420);
  const b = find(2650);
  const c = find(120);
  const admin = find(0);

  assert.ok(

    ![a,b,c,admin].includes(unusedUid)

  );

  function wallet(uid, values) {

    const w = s.wallets.find(
      x => x.uid === uid
    );

    assert.deepEqual(

      [

        w.coins,

        w.coin_received,

        w.coin_sent,

        w.coin_deposit,

        w.revision

      ].map(String),

      values.map(String)

    );

  }

  wallet(a, [11420,11000,1600,20,13]);

  wallet(b, [2650,0,0,50,4]);

  wallet(c, [120,0,0,120,4]);

  wallet(admin, [0,0,0,0,0]);

  assert.equal(

    s.ops.filter(
      x => x.operation_type === "topup.admin"
    ).length,

    1

  );

  assert.equal(

    s.ops.filter(
      x => x.operation_type ===
        "payment.order.create"
    ).length,

    3

  );

  assert.equal(

    s.ops.filter(
      x => x.operation_type ===
        "payment.sepay.credit"
    ).length,

    3

  );

  assert.ok(

    !s.ops.some(x => x.request_id === REQUEST)

  );

  assert.deepEqual(

    s.holds.map(x => x.status).sort(),

    [

      "finalized",
      "finalized",
      "finalized",
      "released",
      "released"

    ]

  );

  src.h.reconcile(s);

  return { a,b,c,admin,old:s };

}


/* ==========================================
   CHILD FINANCIAL REPOSITORY
========================================== */

let runtimeService;

async function installRuntime({

  makeClient,

  h,

  verifyParentLock,

  guard,

  uid

}) {

  guard();

  assert.ok(validUid(uid));

  assert.equal(

    process.env.LSP_ADMIN_ACTOR_UID,

    uid

  );

  assert.equal(

    process.env.LSP_ADMIN_RECEIPTS_SQL_READY,

    "true"

  );

  const writer = makeClient(

    process.env.LAB_SQL_URL

  );

  let closed = false;

  writer.on("error", () => {

    process.exit(1);

  });

  await writer.connect();

  try {

    await h.verifyConnection(writer);

    await verifyParentLock();

    const current = await src.h.snapshot(writer);

    assert.equal(current.wallets.length, 4);
    assert.equal(current.ops.length, 21);
    assert.equal(current.ledger.length, 21);
    assert.equal(current.holds.length, 5);

    const target = current.wallets.filter(

      x => String(x.coins) === "120" &&

        String(x.coin_deposit) === "120" &&

        String(x.revision) === "4"

    );

    assert.equal(target.length, 1);

    const c = target[0].uid;

    assert.ok(validUid(c));
    assert.notEqual(c, uid);

    const admin = current.wallets.find(

      x => x.uid === uid

    );

    assert.ok(admin);

    assert.equal(String(admin.coins), "0");

    const execute = src.repo.makeRepository({

      writer,

      src: {

        helpers: src.h,

        runtime: src.runtime,

        allowed: src.allowed

      },

      ctx: { c, admin: uid },

      async verifyLock() {

        guard();

        assert.equal(closed, false);

        await verifyParentLock();

      }

    });

    let queue = Promise.resolve();

    function serial(work) {

      const result = queue.then(async () => {

        guard();

        assert.equal(closed, false);

        return work();

      });

      queue = result.catch(() => {});

      return result;

    }

    runtimeService = Object.freeze({

      repository: Object.freeze({

        creditAdminTopup(input) {

          assert.equal(input.actorUid, uid);

          assert.equal(input.targetUid, c);

          assert.equal(input.requestId, REQUEST);

          assert.ok(

            ["100","101"].includes(input.amount)

          );

          assert.equal(input.note, NOTE);

          assert.equal(

            typeof input.assertAuthorized,

            "function"

          );

          return serial(() => execute(

            REQUEST,

            input.assertAuthorized,

            {

              amount: input.amount,

              allowCommit:
                input.amount === "100"

            }

          ));

        },

        getWallet(targetUid) {

          assert.equal(targetUid, c);

          return serial(async () => {

            await verifyParentLock();

            const result = await writer.query(

              src.walletRead,

              [c]

            );

            assert.equal(result.rowCount, 1);

            return result.rows[0];

          });

        },

        async close() {

          await queue;

          if (!closed) {

            closed = true;

            await writer.end();

          }

        }

      })

    });

    console.log(

      "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"

    );

    console.log(

      "[CHECK] HTTP_ADMIN_TOPUP_SCOPE_READY PASS"

    );

  } catch (error) {

    await writer.end().catch(() => {});

    throw error;

  }

}

function service() {

  assert.ok(runtimeService);

  return runtimeService;

}


/* ==========================================
   REUSE ACCOUNT CONTROLLER

   Disable account SQL mutations entirely.
   Admin HTTP session remains in memory.
========================================== */

function accountSource() {

  return once(

    previous.accountSource(),

    `              const r =
                await writer.query(text, params);`,

    `              throw Error(
                "ACCOUNT_MUTATION_OUTSIDE_TOPUP_SCOPE"
              );

              const r = null;`

  );

}

const fin = {

  writerSource: previous.writerSource,

  validateUrl: previous.validateUrl,

  verifyExisting: baseline,

  readAllowed(sql) {

    return previous.querySets()
      .read.has(norm(sql));

  },

  appSource() {

    return src.application;

  },

  installRuntime,

  service

};

const account = compile(

  "lsp-render-account-api-lab.js",

  accountSource(),

  { fin }

);


/* ==========================================
   PARENT OBSERVER

   Reuse exclusive advisory lock.
   Preserve all database records.
========================================== */

async function openParent(url, uid) {

  src.h.guard(previous);

  const ctx = await account.openParent(

    previous.validateUrl(url),

    uid

  );

  try {

    await ctx.db.query(

      "SET default_transaction_read_only=on"

    );

    const info = await baseline(ctx.db, uid);

    const originalAccounts =
      await src.repo.accountState(ctx.db);

    return {

      ...ctx,

      ...info,

      uid: info.admin,

      originalAccounts

    };

  } catch (error) {

    await ctx.cleanup();

    throw error;

  }

}


/* ==========================================
   ACTUAL HTTP SCENARIO
========================================== */

async function runTests(ctx, {

  baseUrl,

  origin,

  adminPassword,

  pass

}) {

  assert.equal(

    new URL(baseUrl).hostname,

    "127.0.0.1"

  );

  const db = ctx.db;

  const file =
    "/opt/render/project/data/users.json";

  const jsonBefore =
    src.h.legacyJsonSnapshot(file);

  let cookie = null;

  function request(route, body, authorized = true) {

    const url = new URL(route, baseUrl);

    assert.equal(

      url.origin,

      new URL(baseUrl).origin

    );

    const payload = body === null

      ? null

      : JSON.stringify(body);

    return new Promise((resolve, reject) => {

      const req = http.request(url, {

        method:
          payload === null ? "GET" : "POST",

        timeout: 10000,

        headers: {

          Origin: origin,

          Host: new URL(origin).host,

          ...(authorized && cookie

            ? { Cookie: cookie }

            : {}),

          ...(payload === null

            ? {}

            : {

              "Content-Type":
                "application/json",

              "Content-Length":
                Buffer.byteLength(payload)

            })

        }

      }, res => {

        let text = "";

        res.setEncoding("utf8");

        res.on("data", x => text += x);

        res.on("error", reject);

        res.on("end", () => {

          let data = null;

          try {

            data = JSON.parse(text);

          } catch {}

          resolve({

            status: res.statusCode,

            data,

            cookies:
              res.headers["set-cookie"] || []

          });

        });

      });

      req.on("error", reject);

      req.on("timeout", () =>

        req.destroy(Error("HTTP_TIMEOUT"))

      );

      req.end(payload);

    });

  }

  function ok(response) {

    assert.equal(response.status, 200);

    assert.equal(response.data?.ok, true);

    return response.data;

  }

  async function unchanged(expected) {

    assert.deepEqual(

      await src.h.snapshot(db),

      expected

    );

  }

  const topup = "/api/admin/topup";
  const deposit = "/api/admin/deposit";

  const common = {

    expectedAdminUid: ctx.admin,

    requestId: REQUEST,

    amount: 100,

    note: NOTE

  };

  const topupBody = {

    ...common,

    targetUid: ctx.c

  };

  const depositBody = {

    ...common,

    username: ctx.c

  };


  /* Guest cannot spoof Admin actor. */

  for (const [route, body] of [

    [topup, topupBody],

    [deposit, depositBody]

  ]) {

    const denied = await request(

      route,

      { ...body, adminUid: ctx.admin },

      false

    );

    assert.equal(denied.status, 401);

  }

  await unchanged(ctx.old);

  pass("GUEST_ADMIN_TOPUP_BOTH_ENDPOINTS_DENIED");


  /* Actual Admin login. */

  const login = await request(

    "/api/admin/auth/login",

    { password: adminPassword },

    false

  );

  assert.equal(

    ok(login).actorUid,

    ctx.admin

  );

  cookie = login.cookies.find(

    x => x.startsWith("lsp_admin_sid=")

  )?.split(";")[0];

  assert.ok(cookie);

  pass("ACTUAL_ADMIN_HTTP_SESSION");


  /* Session identity cannot be overridden. */

  const wrongActor = await request(

    topup,

    {

      ...topupBody,

      expectedAdminUid: ctx.c

    }

  );

  assert.equal(wrongActor.status, 403);

  await unchanged(ctx.old);

  pass("ADMIN_EXPECTED_IDENTITY_MISMATCH_DENIED");


  /* Verify actual SQL Agent endpoint baseline. */

  const agents = ok(await request(

    "/api/topup-agents",

    null,

    false

  ));

  assert.deepEqual(agents.agents, []);

  pass("ACTUAL_HTTP_AGENT_EMPTY_BASELINE");


  /* Actual HTTP financial mutation. */

  const first = ok(await request(

    topup,

    topupBody

  ));

  assert.equal(first.uid, ctx.c);

  assert.equal(first.reused, false);

  assert.equal(first.requestId, REQUEST);

  assert.equal(first.coins, 220);

  assert.equal(

    first.synchronizationPending,

    false

  );

  assert.ok(first.operationId);

  const paid = await src.h.snapshot(db);

  assert.equal(paid.wallets.length, 4);
  assert.equal(paid.ops.length, 22);
  assert.equal(paid.ledger.length, 23);
  assert.equal(paid.holds.length, 5);

  const wallet = paid.wallets.find(

    w => w.uid === ctx.c

  );

  assert.deepEqual(

    [

      wallet.coins,

      wallet.coin_received,

      wallet.coin_sent,

      wallet.coin_deposit,

      wallet.revision

    ].map(String),

    ["220","0","0","220","6"]

  );

  assert.deepEqual(

    paid.wallets.filter(w => w.uid !== ctx.c),

    ctx.old.wallets.filter(w => w.uid !== ctx.c)

  );

  const operation = paid.ops.find(

    x => x.request_id === REQUEST

  );

  assert.ok(operation);

  assert.equal(

    operation.operation_id,

    first.operationId

  );

  assert.equal(

    operation.operation_type,

    "topup.admin"

  );

  assert.equal(operation.actor_scope, "topup:admin");

  assert.equal(operation.receipt.actorUid, ctx.admin);

  assert.equal(operation.receipt.targetUid, ctx.c);

  assert.equal(operation.receipt.amount, "100");

  src.h.preserve(ctx.old, paid);

  src.h.reconcile(paid);

  pass("ACTUAL_HTTP_ADMIN_TOPUP_REAL_COMMIT");

  pass("ADMIN_TOPUP_WALLET_LEDGER_RECONCILED");


  /* Replay through the legacy deposit endpoint. */

  const replay = ok(await request(

    deposit,

    depositBody

  ));

  assert.equal(replay.reused, true);

  assert.equal(

    replay.operationId,

    first.operationId

  );

  assert.equal(replay.coins, 220);

  await unchanged(paid);

  pass("CROSS_ENDPOINT_DEPOSIT_REPLAY_NO_CREDIT");


  /* Replay through the original endpoint. */

  const same = ok(await request(

    topup,

    topupBody

  ));

  assert.equal(same.reused, true);

  assert.equal(

    same.operationId,

    first.operationId

  );

  await unchanged(paid);

  pass("SAME_ENDPOINT_TOPUP_REPLAY_NO_CREDIT");


  /* Same request ID, different amount. */

  for (const [route, body] of [

    [topup, topupBody],

    [deposit, depositBody]

  ]) {

    const conflict = await request(

      route,

      { ...body, amount: 101 }

    );

    assert.equal(conflict.status, 409);

    assert.equal(

      conflict.data?.error,

      "REQUEST_PAYLOAD_CONFLICT"

    );

  }

  await unchanged(paid);

  pass("CROSS_ENDPOINT_PAYLOAD_CONFLICT_DENIED");


  /* Actual Admin session revocation. */

  ok(await request(

    "/api/admin/auth/logout",

    {}

  ));

  const revoked = await request(

    topup,

    topupBody

  );

  assert.equal(revoked.status, 401);

  await unchanged(paid);

  pass("LOGGED_OUT_ADMIN_REPLAY_DENIED");


  /* Account and JSON preservation. */

  assert.deepEqual(

    await src.repo.accountState(db),

    ctx.originalAccounts

  );

  assert.deepEqual(

    src.h.legacyJsonSnapshot(file),

    jsonBefore

  );

  assert.deepEqual(paid.holds, ctx.old.holds);

  src.h.preserve(ctx.old, paid);

  src.h.reconcile(paid);

  pass("ADMIN_TOPUP_OLD_ACCOUNTS_AND_JSON_PRESERVED");

  console.log(

    "[ADMIN TOPUP HTTP SQL REPORT]",

    JSON.stringify({

      accounts: 4,

      operations: 22,

      ledger: 23,

      holds: 5,

      adminTopupOperations: 2,

      syntheticCoins: 220,

      syntheticDeposit: 220,

      syntheticRevision: 6,

      mutationCommits: 1,

      duplicateMutationCommits: 0,

      crossEndpointReplayVerified: true,

      agentEmptyBaselineVerified: true,

      agentNonemptyHttpVerified: false

    })

  );

}


/* ==========================================
   VERIFY CHILD LOGS
========================================== */

function verifyCommits(log) {

  const commits = [

    ...log.matchAll(

      /\[ADMIN TOPUP SQL\] COMMIT ([a-z_.]+)/g

    )

  ].map(x => x[1]).filter(

    x => x !== "read_or_replay"

  );

  assert.deepEqual(

    commits,

    ["topup.admin"]

  );

  assert.ok(

    !log.includes("[ACCOUNT API SQL] COMMIT")

  );

  assert.ok(

    log.includes(

      "[CHECK] HTTP_ADMIN_TOPUP_SCOPE_READY PASS"

    )

  );

  assert.ok(

    !log.includes("[AGENT STATUS SQL]")

  );

}


/* ==========================================
   REUSE PREVIOUS VERIFIED FULL BOOT

   Do not alter outbound network guard.
========================================== */

function bootSource() {

  let s = previous.bootSource();

  for (const fn of ["require", "require.resolve"]) {

    s = once(

      s,

      `${fn}("${PREV}")`,

      `${fn}("${SELF}")`

    );

  }

  s = once(

    s,

    "LSP_ADMIN_ACTOR_UID: accountContext.admin, LAB_SQL_UID: accountContext.uid",

    `LSP_ADMIN_ACTOR_UID: accountContext.admin,

      LAB_SQL_UID: accountContext.uid,

      LSP_ADMIN_RECEIPTS_SQL_READY: "true",

      LAB_ADMIN_TOPUP_REPO_SHA:
        process.env.LAB_ADMIN_TOPUP_REPO_SHA`

  );

  s = once(

    s,

    "ipnSecret: childEnv.SEPAY_PG_IPN_SECRET,",

    "adminPassword: childEnv.LSP_ADMIN_PASSWORD,"

  );

  s = once(

    s,

    'pass("ACTUAL_PAYMENT_AND_AUTH_COMMITS_VERIFIED");',

    'pass("ACTUAL_ADMIN_TOPUP_COMMIT_VERIFIED");'

  );

  const start = s.indexOf(

    'console.log("\\n[PAYMENT HTTP CREATE CREDIT REPORT]"'

  );

  assert.ok(start >= 0);

  const end = s.indexOf(

    "}, null, 2));",

    start

  );

  assert.ok(end > start);

  s = s.slice(0, start) + `

    console.log(
      "\\n[ADMIN TOPUP HTTP REPORT]",
      JSON.stringify({

        version: "${VERSION}",

        checksPassed: checks.length,

        actualAdminTopupHttpVerified: true,

        crossEndpointReplayVerified: true,

        realFinancialMutationCommitCount: 1,

        accountMutationCommitCount: 0,

        authenticationCommitCount: 0,

        adminHttpSessionVerified: true,

        independentReadbackVerified: true,

        remainingSyntheticAccounts: 4,

        financialDatabase: "lsp_financial_v22",

        agentEmptyHttpVerified: true,

        agentNonemptyHttpVerified: false,

        productionCutover: false,

        status: "PASS_ACTUAL_HTTP_ADMIN_TOPUP"

      }, null, 2));

` + s.slice(end + "}, null, 2));".length);

  return s;

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = {

  openParent,

  prepareChild: account.prepareChild,

  loadApplication: account.loadApplication,

  runTests,

  verifyCommits,

  validateUrl: previous.validateUrl

};


/* ==========================================
   PREFLIGHT
========================================== */

function check() {

  assert.equal(typeof fin.writerSource, "function");

  assert.equal(typeof account.prepareChild, "function");

  assert.equal(typeof account.loadApplication, "function");

  for (const [name, code] of Object.entries({

    account: accountSource(),

    application: src.application,

    runtime: src.runtime,

    boot: bootSource()

  })) {

    vm.compileFunction(code, [

      "require",

      "module",

      "__filename",

      "__dirname"

    ]);

    console.log(

      "[CHECK]",

      name.toUpperCase() + "_SYNTAX",

      "PASS"

    );

    console.log(

      "[SOURCE SHA256]",

      name,

      hash(code)

    );

  }

  assert.equal(src.allowed.size, 9);

  assert.ok(

    !src.allowed.has(norm(src.walletRead))

  );

  console.log(

    "[CHECK] VERIFIED_NINE_TOPUP_SQL_PLUS_ONE_WALLET_READ PASS"

  );

  console.log(

    "[ADMIN TOPUP HTTP PREFLIGHT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: 5,

      repositoryWriteTemplates: 4,

      repositorySqlTemplates: 9,

      additionalWalletReadTemplates: 1,

      accountSqlMutationsEnabled: false,

      databaseConnected: false,

      applicationStarted: false,

      productionCutover: false,

      status: "PASS_ADMIN_TOPUP_HTTP_PREFLIGHT"

    }, null, 2)

  );

}


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  const mode = process.argv[2];

  assert.ok(

    ["--check","--account-api","--child"]
      .includes(mode)

  );

  check();

  if (mode !== "--check") {

    const child = mode === "--child";

    previous.verifyMode(child);

    if (!child) {

      src.h.guard(previous);

      assert.equal(

        process.env.LSP_ADMIN_RECEIPTS_SQL_READY,

        undefined

      );

      for (const key of [

        "LSP_DATABASE_URL",

        "DATABASE_URL",

        "LSP_RUNTIME_WRITER_PASSWORD",

        "SEPAY_PG_MERCHANT_ID",

        "SEPAY_PG_SECRET_KEY",

        "SEPAY_PG_IPN_SECRET"

      ]) {

        assert.equal(

          process.env[key],

          undefined,

          "UNSAFE_ENV:" + key

        );

      }

    }

    previous.validateUrl(

      process.env[

        child ? "LAB_SQL_URL" : "RESTORE_URL"

      ]

    );

    compile(

      "lsp-render-full-boot.js",

      bootSource()

    );

  }

}
