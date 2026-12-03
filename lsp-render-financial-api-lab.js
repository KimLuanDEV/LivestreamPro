"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.4";
const DB = "lsp_financial_v22";
const HOST = "dpg-dc654a0u01pc73b8oirg-a";
const USER = "lsp_restore_user";
const BRANCH = "lsp-application-lab-v22";

const SELF = "./lsp-render-financial-api-lab";
const ACCOUNT = "lsp-render-account-api-lab.js";
const RUNTIME = "lsp-runtime-transaction.js";
const SOCKET = "lsp-render-sql-socket-test.js";
const AGENT = "lsp-topup-agent-config.js";

/* ==========================================
   PINNED SOURCE FINGERPRINTS
========================================== */

const HASHES = {

  [ACCOUNT]:
    "281efefc4876eec6010d8e402cb90b2dab3e61947722d4cc756756d3d284a33a",

  [RUNTIME]:
    "e0cdf91b163ff61b4f454782377611afec98c6bc2be22fce795bacc882189014",

  [SOCKET]:
    "e65ba058b31fcff5be78cbd93e31993f58d49d7ada24dfd2b64481550aa9e814",

  [AGENT]:
    "e3a515ac2dff14f5941b0f78f4eb44f4e2bf6d9fc1f7b88d5866b60c04853858",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-account-writer-lab.js":
    "bb12ce96afb739ebdb97d51df6ad98f9eed5b83c7a956dfd4f9733e2cdef557c",

  "lsp-render-full-boot.js":
    "e9f346b37f0be588b200c6521c76def58bd32fa29a8764919f731cec1a34dcf5",

  "lsp-render-sql-auth-lab.js":
    "ac257607542dfbe4681cce8b93476648972887ea2c9fba5b014a935cad19b522",

  "lsp-diamond-transfer-adapter.js":
    "b372409ff17342c21a9f362cec6d6f8c023283b8d0f99a501f8543c131703f81",

  "security-transaction.js":
    "b4d4ed274602520f8d2c9bef192932b7c66395023c3f9eb2d6b96f5da679c04e",

  "lsp-database.js":
    "8ff571ea80603495d58779747141c9ca06bbe14112690b9c89cf05fc174fadc7",

  "lsp-wallet-authority.js":
    "0bc4d958a13ac9e420c6068eb108f6669e057abdb5bd391d4f469cc3dd175b64"

};

const hash = x => crypto
  .createHash("sha256")
  .update(x)
  .digest("hex");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const uuid = () => crypto.randomUUID();

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const peer = uid =>
  "runtime-v6-" +
  hash("financial-peer:" + uid).slice(0, 32);


function pinned(file) {

  const b = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(b),
    HASHES[file],
    "SOURCE_CHANGED:" + file
  );

  return b.toString("utf8");

}


function one(s, a, b) {

  assert.equal(
    s.split(a).length - 1,
    1,
    "PATCH_MISMATCH:" + a.slice(0, 90)
  );

  return s.replace(a, () => b);

}


function span(s, a, b) {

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


function section(s, a, b, replacement) {

  return one(s, span(s, a, b), replacement);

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
   STRICT FINANCIAL DATABASE TARGET
========================================== */

function validateUrl(value) {

  const u = new URL(value);

  assert.ok(
    ["postgres:", "postgresql:"]
      .includes(u.protocol)
  );

  assert.equal(u.hostname, HOST);
  assert.equal(u.pathname, "/" + DB);
  assert.equal(decodeURIComponent(u.username), USER);

  assert.ok(
    u.password &&
    (!u.port || u.port === "5432") &&
    !u.search &&
    !u.hash
  );

  return u.toString();

}


function guardEnvironment() {

  assert.equal(process.env.RENDER_SERVICE_NAME, BRANCH);
  assert.equal(process.env.RENDER_SERVICE_TYPE, "worker");
  assert.equal(process.env.RENDER_GIT_BRANCH, BRANCH);

  assert.equal(
    process.env.LSP_APPLICATION_LAB,
    "V22_RENDER_ISOLATED"
  );

  assert.equal(process.env.LSP_WALLET_AUTHORITY, "JSON");
  assert.equal(process.env.LSP_RUNTIME_WRITER_ENABLED, "false");
  assert.equal(process.env.LSP_PG_REQUIRED_MANIFEST, "10");

  assert.equal(process.env.LSP_DATABASE_URL, undefined);
  assert.equal(process.env.DATABASE_URL, undefined);
  assert.equal(process.env.LSP_RUNTIME_WRITER_PASSWORD, undefined);

}


function writerSource(s) {

  return one(
    s,
    'const DATABASE = "lsp_integration_v22";',
    `const DATABASE = "${DB}";`
  );

}


/* ==========================================
   IN-MEMORY FINANCIAL CONTROLLER

   Production startup flags remain unchanged.
   Game recovery is outside this scenario.
========================================== */

function appSource(s) {

  s = section(

    s,

    "function getRuntimeTransferService() {",

    'const fs = require("fs");',

    `function getRuntimeTransferService() {

  module.labReady();

  if (!lspRuntimeTransferService) {

    lspRuntimeTransferService =
      module.labFinancial();

  }

  return lspRuntimeTransferService;

}

`

  );

  return section(

    s,

    "function lspSqlTransferEnabled() {",

    "/* Track asynchronous transaction work */",

    `function lspSqlTransferEnabled() {

  return (
    lspLife.state === "ready" &&
    module.labReady() === true
  );

}

`

  );

}


/* ==========================================
   EXACT FINANCIAL SQL ALLOWLIST
========================================== */

function querySets() {

  const s = pinned(RUNTIME);
  const a = pinned("server.js");

  const extract = (x, re) =>
    [...x.matchAll(re)].map(m => m[1]);

  const parts = [

    span(
      s,
      "async function runTransaction(",
      "function transaction(pool, work)"
    ),

    span(
      s,
      "async function lockRequest(",
      "async function readHold("
    ),

    span(
      s,
      "async function lockFinancialActor(",
      "const transaction = (_pool, work)"
    ),

    span(
      s,
      "async function getWallet(uid)",
      "async function decideTransfer(input)"
    ),

    span(
      s,
      "async function convertDiamonds(input)",
      "async function sendLiveGift(input)"
    ),

    span(
      s,
      "async function requestWithdrawal(input)",
      "async function updateWithdrawalMeta(input)"
    ),

    span(
      s,
      "async function listTransfers(options = {})",
      "async function findTransfer(holdId)"
    )

  ];

  const write = new Set();

  for (const q of extract(
    parts.join("\n"),
    /client\.query\(\s*`([\s\S]*?)`/g
  )) {

    if (q.includes("${entry.asset}")) {

      for (const asset of [

        "coins",
        "coin_received",
        "coin_deposit",
        "coin_sent"

      ]) {

        write.add(
          norm(
            q.replaceAll("${entry.asset}", asset)
          )
        );

      }

    } else {

      assert.ok(!q.includes("${"));

      write.add(norm(q));

    }

  }

  const read = new Set();

  for (const part of [

    span(
      a,
      "async function lspReadFinancialSecurity(uid)",
      "async function lspSubmitSqlFinancial("
    ),

    span(
      a,
      "async function lspSubmitSqlFinancial(",
      'app.post(\n  "/api/diamonds/convert",'
    ),

    span(
      a,
      "async function lspReadTransferSecurity(",
      "async function lspSubmitSqlTransfer("
    ),

    span(
      a,
      "function lspEmitSqlCoinUpdate(uid)",
      "function emitCoinUpdate(uid, committedDb = null)"
    )

  ]) {

    for (const q of extract(
      part,
      /require\("\.\/lsp-database"\)\.query\(\s*`([\s\S]*?)`/g
    )) {

      read.add(norm(q));

    }

  }

  /* Resolve Agent Reader allowlist issue. */

  for (const q of extract(
    pinned(AGENT),
    /client\.query\(\s*`([\s\S]*?)`/g
  )) {

    read.add(norm(q));

  }

  assert.equal(read.size, 5);
  assert.ok(write.size >= 12);

  return { read, write };

}


/* ==========================================
   REUSE ACCOUNT APPLICATION LAB
========================================== */

function accountSource() {

  let s = pinned(ACCOUNT);

  s = one(
    s,
    "helpers = compile(file, code + `",
    "helpers = compile(file, module.fin.writerSource(code) + `"
  );

  s = one(
    s,
    'const value = require(\n    "./lsp-render-sql-auth-lab"\n  ).validateUrl(url);',
    "const value = module.fin.validateUrl(url);"
  );

  s = one(
    s,
    'assert.equal(process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED, "true");',
    'assert.equal(process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED, "false");'
  );

  /* Preserve financial records after the test. */

  s = section(
    s,
    '              await db.query("BEGIN");',
    "            } finally {",
    '              console.log("[FINANCIAL LAB] SYNTHETIC_SQL_RECORDS_RETAINED");\n\n'
  );

  s = one(
    s,
    "    await verifyParentLock();\n\n    ready = true;",
    '    await reader.query("SET default_transaction_read_only = on");\n    await verifyParentLock();\n\n    ready = true;'
  );

  s = one(
    s,
    "          accountReadLab.approvedReadQuery(text),",
    "          accountReadLab.approvedReadQuery(text) || module.fin.readAllowed(text),"
  );

  s = one(

    s,

    "    accountReadLab.installSocialReader();",

    `    accountReadLab.installSocialReader();

    await module.fin.installRuntime({

      makeClient,

      h,

      verifyParentLock,

      guard: childGuard,

      uid

    });`

  );

  s = one(
    s,
    "  return code;\n\n}\n\nfunction loadApplication()",
    "  return module.fin.appSource(code);\n\n}\n\nfunction loadApplication()"
  );

  s = one(
    s,
    "      labReady: childGuard",
    "      labReady: childGuard, labFinancial: module.fin.service"
  );

  return s +
    "\nmodule.exports.verifyMode = verifyMode;\n";

}

/* ==========================================
   REAL FINANCIAL REPOSITORY
========================================== */

let sqlSets;
let runtimeService;

function readAllowed(text) {

  return (sqlSets ??= querySets())
    .read.has(norm(text));

}


function runtimeSource() {

  return pinned(RUNTIME) +

    "\nmodule.exports = { createRepositoryCore, runTransaction };\n";

}


async function installRuntime({

  makeClient,
  h,
  verifyParentLock,
  guard,
  uid

}) {

  guardEnvironment();
  guard();

  /* Separate financial writer connection. */

  const conn = makeClient(process.env.LAB_SQL_URL);

  await conn.connect();

  try {

    await h.verifyConnection(conn);
    await verifyParentLock();

  } catch (e) {

    await conn.end();

    throw e;

  }

  let poisoned = false;
  let closed = false;

  conn.on("error", () => {

    poisoned = true;

  });

  const ids = [uid, peer(uid)];

  const approved =
    (sqlSets ??= querySets()).write;


  function validateUid(value) {

    assert.ok(
      ids.includes(value),
      "FOREIGN_FINANCIAL_UID"
    );

  }


  function validateParams(params) {

    for (const v of params) {

      if (Array.isArray(v)) {

        validateParams(v);

      } else if (typeof v === "string") {

        for (const id of
          v.match(/runtime-v6-[a-f0-9]{32}/g) || []) {

          validateUid(id);

        }

      }

    }

  }


  /* ======================================
     REAL COMMIT CONNECTION ADAPTER
  ====================================== */

  const pool = {

    async connect() {

      guard();

      assert.ok(!poisoned && !closed);

      let active = false;
      let released = false;
      let type = null;

      return {

        async query(text, params = []) {

          assert.equal(released, false);

          const q = norm(text);

          if (q === "ROLLBACK") {

            const r = await conn.query(q);

            active = false;

            console.log("[FIN SQL] ROLLBACK");

            return r;

          }

          guard();

          assert.ok(!poisoned && !closed);

          if (

            q === "BEGIN ISOLATION LEVEL READ COMMITTED" ||

            q === "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

          ) {

            assert.equal(active, false);

            await verifyParentLock();

            await h.verifyConnection(conn);

            const r = await conn.query(text);

            active = true;

            return r;

          }

          assert.equal(active, true);

          if (q === "SET LOCAL synchronous_commit = on") {

            return conn.query(text);

          }

          if (q === "COMMIT") {

            await verifyParentLock();

            const r = await conn.query(q);

            assert.equal(r.command, "COMMIT");

            active = false;

            console.log(

              "[FIN SQL] COMMIT",

              type || "read_or_replay"

            );

            return r;

          }

          assert.ok(

            approved.has(q),

            "UNAPPROVED_FINANCIAL_SQL"

          );

          validateParams(params);

          if (q.startsWith(
            "INSERT INTO lsp_runtime.operations"
          )) {

            assert.equal(type, null);

            assert.ok([

              "wallet.convert",

              "withdraw.request",

              "transfer.request"

            ].includes(params[3]));

            type = params[3];

          }

          return conn.query(text, params);

        },

        release(discard = false) {

          released = true;

          if (discard || active) {

            poisoned = true;

          }

        }

      };

    }

  };


  /* ======================================
     ACTUAL TRANSACTION ENGINE CORE

     User financial authorization required.
     No admin settlement or external payment.
  ====================================== */

  const core = compile(
    RUNTIME,
    runtimeSource()
  );

  let queue = Promise.resolve();

  const repo = core.createRepositoryCore(pool, {

    requireTransferAuthorization: true,

    requireAdminAuthorization: true,

    requireLiveGiftAuthorization: true,

    validateUid,

    validateActor() {

      throw Error(
        "ADMIN_FINANCIAL_OUTSIDE_SCOPE"
      );

    },

    run(work, options = {}) {

      const run = queue.then(() => {

        guardEnvironment();

        guard();

        return core.runTransaction(

          pool,

          work,

          {

            database: DB,

            username: USER,

            readOnly: options.readOnly === true

          }

        );

      });

      queue = run.catch(() => {});

      return run;

    }

  });


  /* Expose only the approved business methods. */

  runtimeService = Object.freeze({

    repository: Object.freeze({

      getWallet: repo.getWallet,

      convertDiamonds: repo.convertDiamonds,

      requestWithdrawal: repo.requestWithdrawal,

      findWithdrawal: repo.findWithdrawal,

      requestTransfer: repo.requestTransfer,

      findTransfer: repo.findTransfer,

      async close() {

        await queue;

        if (!closed) {

          closed = true;

          await conn.end();

        }

      }

    })

  });

  console.log(
    "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"
  );

}


function service() {

  assert.ok(
    runtimeService,
    "FIN_REPOSITORY_NOT_READY"
  );

  return runtimeService;

}


const fin = {

  writerSource,

  validateUrl,

  appSource,

  readAllowed,

  installRuntime,

  service

};


const base = compile(

  ACCOUNT,

  accountSource(),

  { fin }

);


/* ==========================================
   ACTUAL SERVER BOOT
========================================== */

function bootSource() {

  let s = base.bootSource();

  for (const fn of ["require", "require.resolve"]) {

    s = one(

      s,

      `${fn}("./lsp-render-account-api-lab")`,

      `${fn}("${SELF}")`

    );

  }

  s = one(
    s,
    "sqlLab.validateUrl(",
    "accountApi.validateUrl("
  );

  s = one(
    s,
    '      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "true"',
    '      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "false"'
  );

  s = one(
    s,
    'pass("EIGHT_REAL_SQL_COMMITS_AND_ROLLBACK_VERIFIED");',
    'pass("THREE_FINANCIAL_MUTATION_COMMITS_VERIFIED");'
  );

  s = one(
    s,
    'pass("ALL_28_TABLES_EMPTY_AFTER_CLEANUP");',
    'pass("FINANCIAL_DATABASE_RETAINED_FOR_RECONCILIATION");'
  );

  s = one(
    s,
    'version: "V22.0D.3B.3C.2",',
    `version: "${VERSION}",`
  );

  s = one(

    s,

    "realSqlCommitCount: 8,",

    `realFinancialMutationCommitCount: 3,

      authenticationCommitCount: 1,

      readAndReplayCommitsExcluded: true,`

  );

  s = one(

    s,

    "remainingSyntheticAccounts: 0,",

    `remainingSyntheticAccounts: 2,

      financialDatabase: "lsp_financial_v22",

      adminSettlementVerified: false,`

  );

  s = one(
    s,
    "[ACCOUNT API REPORT]",
    "[FINANCIAL API REPORT]"
  );

  s = one(
    s,
    "PASS_ACTUAL_ACCOUNT_API_COMMIT_INTEGRATION",
    "PASS_ACTUAL_FINANCIAL_USER_API_INTEGRATION"
  );

  return s;

}


/* ==========================================
   ACTUAL SOCKET TRANSPORT

   Preserve unmatched realtime packets.
========================================== */

function socketSource() {

  let s = section(

    pinned(SOCKET),

    "  async function readPacket(",

    "  /* ======================================\n     CONNECT REAL APPLICATION SOCKET",

    `  async function readPacket(client,prefix,predicate=()=>true) {

    client.pending ??= [];

    for(let attempt=0;attempt<12;attempt++) {

      const i=client.pending.findIndex(

        p=>p.startsWith(prefix)&&predicate(p)

      );

      if(i>=0) {

        return client.pending.splice(i,1)[0];

      }

      for(const packet of (await transport(client)).split("\\x1e")) {

        if(packet==="2") {

          await transport(client,"POST","3");

          continue;

        }

        if(packet.startsWith("44")) {

          throw Error("SOCKET_CONNECT_REJECTED");

        }

        client.pending.push(packet);

      }

    }

    throw Error("EXPECTED_SOCKET_PACKET_NOT_RECEIVED:"+prefix);

  }

`

  );

  return one(

    s,

    "if (options.profileMutation === true) {",

    `if (options.financialScenario) {

    try {

      return await options.financialScenario({

        connect,transport,readPacket

      });

    } finally {

      for(const c of clients) {

        await disconnect(c).catch(()=>{});

      }

    }

  }

  if (options.profileMutation === true) {`

  );


}


/* ==========================================
   SYNTHETIC FINANCIAL FIXTURES

   Empty disposable database only.
   Preserve opening balance reconciliation.
========================================== */

async function openParent(url, uid) {

  guardEnvironment();

  const ctx = await base.openParent(

    validateUrl(url),

    uid

  );

  const db = ctx.db;

  const target = peer(uid);

  const password = secret();

  const code = secret();

  try {

    /* Verify database PUBLIC access remains revoked. */

    const access = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_database d

      CROSS JOIN LATERAL aclexplode(

        COALESCE(
          d.datacl,
          acldefault('d',d.datdba)
        )

      ) a

      WHERE d.datname = current_database()

        AND a.grantee = 0

    `);

    assert.equal(access.rows[0].n, 0);


    /* Verify original SQL registration and auth. */

    for (const [signature, sha] of [

      [

        "lsp_accounts.register_account_v1(text,text,text,text)",

        "01b4ab8d08754f092c013e1a78c77cae58fb86b2c71c7abdddb429e2b2c9cd06"

      ],

      [

        "lsp_accounts.mutate_auth_v1(text,text,text,text,text,text,text)",

        "83c1ece2bb272187465f52cab69bd0090350e349bc5fd9acc30f544189b6a390"

      ]

    ]) {

      const r = await db.query(

        "SELECT pg_get_functiondef(to_regprocedure($1)) AS definition",

        [signature]

      );

      assert.equal(

        hash(r.rows[0].definition),

        sha

      );

    }

    const bcrypt = require("bcrypt");

    await db.query("BEGIN");

    await db.query(
      "SET LOCAL synchronous_commit = on"
    );


    /* Two synthetic accounts with opening balances. */

    for (const [id, coins, received] of [

      [uid, 10000, 20000],

      [target, 1000, 0]

    ]) {

      const r = await db.query(

        `SELECT lsp_accounts.register_account_v1(

          $1::text,

          $2::text,

          $3::text,

          $4::text

        ) AS result`,

        [

          id,

          await bcrypt.hash(password, 10),

          await bcrypt.hash(code, 10),

          hash(secret())

        ]

      );

      assert.equal(r.rows[0]?.result?.ok, true);

      assert.equal(r.rows[0].result.uid, id);

      const w = await db.query(`

        UPDATE lsp_runtime.wallets

        SET

          opening_coins = $2,

          coins = $2,

          opening_received = $3,

          coin_received = $3

        WHERE uid = $1

          AND revision = 0

      `, [id, coins, received]);

      assert.equal(w.rowCount, 1);

    }


    /* ======================================
       VALID EMPTY FINANCIAL ARCHIVE

       Do not bypass historical request guard.
    ====================================== */

    const archiveId = uuid();

    const records = [];

    await db.query(`

      INSERT INTO lsp_runtime.operations(

        operation_id,

        actor_scope,

        request_id,

        operation_type,

        payload_sha256,

        receipt

      )

      VALUES(

        $1,

        'archive:financial-requests',

        'financial-requests-v1',

        'legacy.financial.requests.archive',

        $2,

        $3::jsonb

      )

    `, [

      archiveId,

      hash(JSON.stringify(records)),

      JSON.stringify({

        operationId: archiveId,

        legacyImported: true,

        openingBalanceIncluded: true,

        accounts: 0,

        records

      })

    ]);

    assert.equal(

      (await db.query("COMMIT")).command,

      "COMMIT"

    );

    console.log(

      "[CHECK] TWO_FINANCIAL_FIXTURES_AND_EMPTY_ARCHIVE_COMMITTED PASS"

    );

    return {

      ...ctx,

      target,

      password,

      code

    };

  } catch (e) {

    await db.query("ROLLBACK").catch(() => {});

    await ctx.cleanup();

    throw e;

  }

}

/* ==========================================
   ACTUAL FINANCIAL APPLICATION TESTS
========================================== */

async function runTests(ctx, {

  baseUrl,

  origin,

  pass

}) {

  const {

    db,

    uid,

    target,

    password,

    code

  } = ctx;

  assert.equal(
    new URL(baseUrl).hostname,
    "127.0.0.1"
  );

  const file =
    "/opt/render/project/data/users.json";

  const before = fs.readFileSync(file);

  const stat = fs.statSync(
    file,
    { bigint: true }
  );

  let cookie = null;


  async function http(
    route,
    body = null,
    auth = true
  ) {

    const r = await fetch(baseUrl + route, {

      method: body === null ? "GET" : "POST",

      redirect: "error",

      signal: AbortSignal.timeout(10000),

      headers: {

        Origin: origin,

        "Content-Type": "application/json",

        ...(auth && cookie
          ? { Cookie: cookie }
          : {})

      },

      ...(body === null
        ? {}
        : { body: JSON.stringify(body) })

    });

    return {

      status: r.status,

      data: await r.json(),

      cookies: r.headers.getSetCookie()

    };

  }


  function ok(r) {

    assert.equal(
      r.status,
      200,
      JSON.stringify(r.data)
    );

    assert.equal(r.data.ok, true);

    return r.data;

  }


  function fail(r, status, err) {

    assert.equal(
      r.status,
      status,
      JSON.stringify(r.data)
    );

    assert.equal(r.data.ok, false);

    if (err) {

      assert.equal(r.data.error, err);

    }

  }


  /* Independent PostgreSQL wallet readback. */

  async function wallet(id) {

    const r = await db.query(`

      SELECT

        coins::text,

        coin_received::text,

        coin_deposit::text,

        coin_sent::text,

        revision::text

      FROM lsp_runtime.wallets

      WHERE uid = $1

    `, [id]);

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }


  async function balances(coins, received, rev) {

    assert.deepEqual(

      await wallet(uid),

      {

        coins: String(coins),

        coin_received: String(received),

        coin_deposit: "0",

        coin_sent: "0",

        revision: String(rev)

      }

    );

  }


  /* ======================================
     ACTUAL SQL LOGIN
  ====================================== */

  await balances(10000, 20000, 0);

  const login = await http(

    "/api/login",

    {

      username: uid,

      password,

      securityCode: code

    },

    false

  );

  assert.equal(ok(login).profile.uid, uid);

  cookie = login.cookies.find(

    x => x.startsWith("lsp_spirit_sid=")

  )?.split(";")[0];

  assert.ok(cookie);

  pass("REAL_SQL_LOGIN");


  /* ======================================
     WALLET API
  ====================================== */

  const stateRoute =
    "/api/diamonds/convert/state";

  const convertRoute =
    "/api/diamonds/convert";

  const withdrawRoute =
    "/api/withdraw-request";

  const start = ok(await http(stateRoute));

  assert.equal(start.walletDiamonds, 20000);
  assert.equal(start.gameDiamonds, 10000);

  assert.equal(

    (await http(stateRoute, null, false)).status,

    401

  );

  pass("WALLET_HTTP_SQL_BALANCE_AND_GUEST_DENIAL");


  /* ======================================
     CONVERSION AUTHORIZATION
  ====================================== */

  const c = {

    expectedUid: uid,

    amount: 4000,

    requestId: uuid(),

    securityCode: code

  };

  fail(

    await http(convertRoute, {

      ...c,

      expectedUid: target

    }),

    409,

    "ACCOUNT_STATE_CHANGED"

  );

  fail(

    await http(convertRoute, {

      ...c,

      securityCode: secret()

    }),

    403,

    "INVALID_SECURITY_CODE"

  );

  await balances(10000, 20000, 0);

  pass("FINANCIAL_UID_AND_SECURITY_CODE_DENIED");


  /* ======================================
     REAL CONVERSION COMMIT

     4000 received -> 3000 game coins.
  ====================================== */

  const converted =
    ok(await http(convertRoute, c));

  assert.equal(converted.duplicate, false);
  assert.equal(converted.received, 3000);
  assert.equal(converted.fee, 1000);

  await balances(13000, 16000, 2);

  pass("CONVERSION_REAL_COMMIT_AND_READBACK");


  /* Same request must not debit twice. */

  assert.equal(

    ok(await http(convertRoute, c)).duplicate,

    true

  );

  fail(

    await http(convertRoute, {

      ...c,

      amount: 5000

    }),

    409,

    "REQUEST_PAYLOAD_CONFLICT"

  );

  await balances(13000, 16000, 2);

  pass("CONVERSION_REPLAY_AND_CONFLICT");


  /* ======================================
     WITHDRAWAL HOLD
  ====================================== */

  const w = {

    expectedUid: uid,

    amount: 5000,

    bank: "LAB_ONLY",

    securityCode: code,

    requestId: uuid()

  };

  const held =
    ok(await http(withdrawRoute, w));

  assert.equal(held.status, "pending");
  assert.equal(held.duplicate, false);

  assert.match(
    held.id,
    /^withdraw-[a-f0-9]{64}$/
  );

  await balances(13000, 11000, 3);

  const again =
    ok(await http(withdrawRoute, w));

  assert.equal(again.duplicate, true);
  assert.equal(again.id, held.id);


  /* Second pending withdrawal must fail. */

  fail(

    await http(withdrawRoute, {

      ...w,

      requestId: uuid()

    }),

    409,

    "WITHDRAWAL_ALREADY_PENDING"

  );

  await balances(13000, 11000, 3);

  pass("WITHDRAWAL_HOLD_REPLAY_AND_SECOND_PENDING_DENIED");


  /* ======================================
     ACTUAL SOCKET.IO DIAMOND TRANSFER
  ====================================== */

  const tester = compile(
    SOCKET,
    socketSource()
  );

  let transferId;

  await tester.runSqlSocketTests({

    baseUrl,

    origin,

    uid,

    validCookie: cookie,

    pass,

    financialScenario: async ({

      connect,

      transport,

      readPacket

    }) => {

      const client = await connect(cookie);

      const guest = await connect(null);

      await transport(

        client,

        "POST",

        "42" + JSON.stringify([

          "register-user",

          uid

        ])

      );


      async function emit(c, payload) {

        const id = String(++c.ackId);

        await transport(

          c,

          "POST",

          "42" + id + JSON.stringify([

            "coin-transfer",

            payload

          ])

        );

        return JSON.parse(

          (await readPacket(

            c,

            "43" + id + "["

          )).slice(2 + id.length)

        )[0];

      }


      const t = {

        target,

        amount: 1000,

        requestId: uuid(),

        expectedSenderUid: uid,

        securityCode: code

      };


      /* Guest and forged UID denied. */

      assert.equal(

        (await emit(guest, t)).ok,

        false

      );

      assert.equal(

        (await emit(client, {

          ...t,

          expectedSenderUid: target

        })).ok,

        false

      );


      /* Actual transfer request. */

      const r = await emit(client, t);

      assert.equal(
        r.ok,
        true,
        JSON.stringify(r)
      );

      assert.equal(r.status, "pending");
      assert.equal(r.reused, false);

      transferId = r.id;

      assert.match(
        transferId,
        /^transfer-[a-f0-9]{64}$/
      );

      await balances(12000, 11000, 4);


      /* ==================================
         REALTIME POST-COMMIT WALLET SYNC
      ================================== */

      const packet = await readPacket(

        client,

        '42["coin-update",',

        p => JSON.parse(p.slice(2))[1]?.revision === 4

      );

      const sync = JSON.parse(packet.slice(2))[1];

      assert.equal(sync.coins, 12000);
      assert.equal(sync.coinReceived, 11000);


      /* Duplicate transfer must not debit twice. */

      const replay = await emit(client, t);

      assert.equal(replay.ok, true);
      assert.equal(replay.id, transferId);
      assert.equal(replay.reused, true);

      await balances(12000, 11000, 4);

      pass("TRANSFER_SOCKET_COMMIT_REPLAY_AND_REALTIME_WALLET");

    }

  });


  /* ======================================
     FINAL WALLET READBACK

     Recipient remains unchanged while
     the transfer is pending.
  ====================================== */

  assert.deepEqual(

    await wallet(target),

    {

      coins: "1000",

      coin_received: "0",

      coin_deposit: "0",

      coin_sent: "0",

      revision: "0"

    }

  );

  const end = ok(await http(stateRoute));

  assert.equal(end.walletDiamonds, 11000);
  assert.equal(end.gameDiamonds, 12000);


  /* Actual Agent API with no agent fixture. */

  const agents =
    ok(await http("/api/topup-agents"));

  assert.deepEqual(agents.agents, []);

  pass("ACTUAL_AGENT_API_EMPTY_RESULT");


  /* ======================================
     OPERATION RECEIPTS
  ====================================== */

  const ops = (await db.query(`

    SELECT

      operation_id::text,

      operation_type,

      receipt

    FROM lsp_runtime.operations

    ORDER BY operation_type

  `)).rows;

  assert.deepEqual(

    ops.map(x => x.operation_type),

    [

      "legacy.financial.requests.archive",

      "transfer.request",

      "wallet.convert",

      "withdraw.request"

    ]

  );


  /* ======================================
     INDEPENDENT IMMUTABLE LEDGER READBACK
  ====================================== */

  const ledger = (await db.query(`

    SELECT

      uid,

      revision::text,

      operation_id::text,

      asset,

      delta::text,

      balance_before::text,

      balance_after::text

    FROM lsp_runtime.ledger

    ORDER BY uid, revision

  `)).rows;

  assert.deepEqual(

    ledger.map(x => [

      x.uid,

      x.revision,

      x.asset,

      x.delta,

      x.balance_before,

      x.balance_after

    ]),

    [

      [uid, "1", "coin_received", "-4000", "20000", "16000"],

      [uid, "2", "coins", "3000", "10000", "13000"],

      [uid, "3", "coin_received", "-5000", "16000", "11000"],

      [uid, "4", "coins", "-1000", "13000", "12000"]

    ]

  );


  /* Receipt entries must match ledger exactly. */

  for (const op of ops.filter(

    x => x.operation_type !==
      "legacy.financial.requests.archive"

  )) {

    assert.equal(
      op.receipt.operationId,
      op.operation_id
    );

    assert.deepEqual(

      op.receipt.entries,

      ledger.filter(

        x => x.operation_id === op.operation_id

      ).map(x => ({

        uid: x.uid,

        asset: x.asset,

        delta: x.delta,

        balanceBefore: x.balance_before,

        balanceAfter: x.balance_after,

        revision: x.revision

      }))

    );

  }


  /* ======================================
     TWO RESERVED HOLDS
  ====================================== */

  const holds = (await db.query(`

    SELECT

      uid,

      hold_id,

      asset,

      amount::text,

      status

    FROM lsp_runtime.holds

    ORDER BY asset

  `)).rows;

  assert.deepEqual(

    holds,

    [

      {

        uid,

        hold_id: held.id,

        asset: "coin_received",

        amount: "5000",

        status: "reserved"

      },

      {

        uid,

        hold_id: transferId,

        asset: "coins",

        amount: "1000",

        status: "reserved"

      }

    ]

  );


  /* ======================================
     USERS.JSON WRITE INDEPENDENCE
  ====================================== */

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

  const after = fs.statSync(

    file,

    { bigint: true }

  );

  assert.equal(after.mtimeNs, stat.mtimeNs);
  assert.equal(after.ctimeNs, stat.ctimeNs);

  pass("LEDGER_RECEIPTS_HOLDS_AND_JSON_INTEGRITY");

  console.log(

    "[FINANCIAL RECONCILIATION]",

    JSON.stringify({

      walletCoins: 12000,

      walletReceived: 11000,

      financialOperations: 3,

      ledgerEntries: 4,

      reservedHolds: 2

    })

  );

}


/* ==========================================
   REAL MUTATION COMMIT VERIFICATION
========================================== */

function verifyCommits(logTail) {

  const writes = [

    ...logTail.matchAll(

      /\[FIN SQL\] COMMIT (wallet\.convert|withdraw\.request|transfer\.request)/g

    )

  ].map(m => m[1]);

  assert.deepEqual(

    writes,

    [

      "wallet.convert",

      "withdraw.request",

      "transfer.request"

    ]

  );

  assert.equal(

    (

      logTail.match(
        /\[ACCOUNT API SQL\] COMMIT issue_device/g
      ) || []

    ).length,

    1

  );

  assert.ok(

    (

      logTail.match(
        /\[FIN SQL\] ROLLBACK/g
      ) || []

    ).length >= 2

  );

  assert.ok(

    logTail.includes(
      "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"
    )

  );

  assert.ok(

    !logTail.includes("[AGENT STATUS SQL]"),

    "AGENT_READER_RUNTIME_FAILED"

  );

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = {

  openParent,

  prepareChild: base.prepareChild,

  loadApplication: base.loadApplication,

  runTests,

  verifyCommits,

  validateUrl

};


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  if (process.argv[2] === "--check") {

    for (const [name, code] of Object.entries({

      account: accountSource(),

      application: base.applicationSource(),

      boot: bootSource(),

      socket: socketSource(),

      runtime: runtimeSource(),

      writer: writerSource(

        pinned("lsp-render-account-writer-lab.js")

      )

    })) {

      vm.compileFunction(code, [

        "require",

        "module",

        "__filename",

        "__dirname"

      ]);

      console.log("[CHECK]", name, "PASS");

    }

    const q = querySets();

    console.log(

      "[SQL ALLOWLIST]",

      q.read.size,

      q.write.size

    );

  } else {

    assert.ok(

      ["--account-api", "--child"]

        .includes(process.argv[2])

    );

    guardEnvironment();

    base.verifyMode(
      process.argv[2] === "--child"
    );

    for (const file of Object.keys(HASHES)) {

      pinned(file);

    }

    if (process.argv[2] !== "--child") {

      assert.equal(process.env.RENDER, "true");

      assert.ok(process.env.RENDER_SERVICE_ID);

      assert.equal(

        process.env.RENDER_EXTERNAL_URL || "",

        ""

      );

      validateUrl(process.env.RESTORE_URL);

    } else {

      validateUrl(process.env.LAB_SQL_URL);

    }

    compile(

      "lsp-render-full-boot.js",

      bootSource()

    );

  }

}

