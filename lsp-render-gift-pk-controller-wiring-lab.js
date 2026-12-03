"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1C.1B

   ACTUAL CONTROLLER WIRING
   PRIVATE CONNECTION AUTHORITY
   ZERO-MUTATION BOOT PREFLIGHT

   NO APPLICATION BOOT IN CHECK MODE
   NO DATABASE CONNECTION IN CHECK MODE
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");
const net = require("node:net");
const dns = require("node:dns");
const dgram = require("node:dgram");

const VERSION = "V22.0D.3B.7D.1C.1B";

const FOUNDATION =
  "lsp-render-gift-pk-runtime-controller-lab.js";

const PIN = Object.freeze({

  foundation:
    "dc429080df654baba6788bf97019f354fba3609e9a14a60fa8875074fbf1877f",

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  boot:
    "afd04ea2a270ecc893e82688013f2032676d768ece7ed805f5b7f244cf2b6160",

  application:
    "58b020ea20b64b3ec706f55d63a1b3a9b461972118c1e6c4af4f4ceeb3addc4a",

  reader:
    "d924a6272d5335fa939ffc1e98f158f43edb01c03b2f4663f006086dcbddd9c7"

});

const checks = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const norm = value =>
  value.trim().replace(/\s+/g, " ");

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

function pass(name) {

  checks.push(name);

  console.log(
    "[WIRING CHECK]",
    name,
    "PASS"
  );

}


/* ==========================================
   EXACT SOURCE TRANSFORMATION
========================================== */

function once(source, before, after) {

  assert.equal(

    source.split(before).length - 1,

    1,

    "PATCH_MISMATCH:" +
      before.slice(0, 100)

  );

  return source.replace(

    before,

    () => after

  );

}

function section(source, start, end) {

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(

    a >= 0 &&
    b > a,

    "SECTION_MISMATCH:" + start

  );

  assert.equal(

    source.indexOf(
      start,
      a + start.length
    ),

    -1

  );

  return source.slice(a, b);

}

function syntax(source) {

  vm.compileFunction(source, [

    "require",
    "module",
    "exports",
    "__filename",
    "__dirname"

  ]);

}

function compile(file, source, extra) {

  const filename = path.join(
    __dirname,
    file
  );

  const loaded =
    new Module(filename, module);

  loaded.filename = filename;

  loaded.paths =
    Module._nodeModulePaths(__dirname);

  Object.assign(loaded, extra);

  loaded._compile(source, filename);

  loaded.loaded = true;

  return loaded.exports;

}


/* ==========================================
   PINNED CONTROLLER FOUNDATION
========================================== */

function loadFoundation() {

  const filename = path.join(
    __dirname,
    FOUNDATION
  );

  const raw = fs.readFileSync(filename);

  assert.ok(raw.length > 0);

  assert.equal(

    hash(raw),

    PIN.foundation,

    "FOUNDATION_SOURCE_CHANGED"

  );

  const foundation = require(filename);

  const contracts =
    foundation.loadContracts();

  assert.equal(

    hash(contracts.generated.account),

    PIN.account

  );

  assert.equal(

    hash(contracts.generated.boot),

    PIN.boot

  );

  assert.equal(

    hash(contracts.bridge.application),

    PIN.application

  );

  assert.equal(

    contracts.bridge.src
      .readQueries.fingerprint,

    PIN.reader

  );

  return Object.freeze({

    foundation,

    contracts

  });

}


/* ==========================================
   ACCOUNT CONTROLLER OVERLAY

   Preserve actual authentication source.

   Disable all account mutations during
   the upcoming zero-mutation boot.

   Keep SQL credentials outside process.env.
========================================== */

function accountSource(original) {

  assert.equal(
    hash(original),
    PIN.account
  );

  let s = original;

  /*
   * Replace both existing connection
   * authorities with a private closure.
   */

  const needle =
    "makeClient(process.env.LAB_SQL_URL)";

  assert.equal(

    s.split(needle).length - 1,

    2,

    "ACCOUNT_CONNECTION_CONTRACT_CHANGED"

  );

  s = s.replaceAll(

    needle,

    "makeClient(module.fin.connectionUrl())"

  );

  /*
   * Force both account connections into
   * PostgreSQL read-only mode.
   */

  const prepare = section(

    s,

    "async function prepareChild() {",

    "function applicationSource() {"

  );

  let patched = prepare;

  patched = once(

    patched,

    "await h.verifyConnection(db);",

    `await h.verifyConnection(db);

      await db.query(
        "SET default_transaction_read_only = on"
      );

      const readOnly = await db.query(
        "SHOW default_transaction_read_only"
      );

      assert.equal(
        readOnly.rows[0]
          .default_transaction_read_only,
        "on",
        "ACCOUNT_CONNECTION_NOT_READ_ONLY"
      );`

  );

  /*
   * Disable the actual account writer pool.
   * Preserve the original writer modules
   * and their verified source contracts.
   */

  const oldPool = section(

    patched,

    "    const pool = {",

    "    const authSource = fs.readFileSync("

  );

  const blockedPool = `

    const pool = Object.freeze({

      async connect() {

        throw Object.assign(
          new Error(
            "ZERO_BOOT_ACCOUNT_MUTATION_DISABLED"
          ),
          {
            code:
              "ZERO_BOOT_ACCOUNT_MUTATION_DISABLED"
          }
        );

      },

      async end() {}

    });

`;

  patched = once(

    patched,

    oldPool,

    blockedPool

  );

  /*
   * Redirect only the two pinned Gift
   * projection queries to the hardened
   * reader instead of executing them
   * directly on the account connection.
   */

  const cacheBlock = section(

    patched,

    "    require.cache[dbPath].exports",

    "    accountReadLab.installSocialReader();"

  );

  const newCacheBlock = once(

    cacheBlock,

    "        assert.ok(Array.isArray(params));",

    `        assert.ok(Array.isArray(params));

        const projection =
          await module.fin.queryProjection(
            text,
            params
          );

        if (projection !== null) {

          return projection;

        }`

  );

  patched = once(

    patched,

    cacheBlock,

    newCacheBlock

  );

  s = once(

    s,

    prepare,

    patched

  );

  syntax(s);

  return s;

}


/* ==========================================
   BOOT CONTROLLER OVERLAY

   Extract only the verified protected
   child application boot function.

   Never execute the old notification
   parent, test coordinator or entrypoint.
========================================== */

function bootSource(original) {

  assert.equal(
    hash(original),
    PIN.boot
  );

  const start = section(

    original,

    "async function startProtectedApplication() {",

    "async function runSmokeTest() {"

  );

  const code = `

"use strict";

const assert =
  require("node:assert/strict");

const PORT = 18080;

const SQL_AUTH_MODE = true;

const accountApi = module.accountApi;

${start}

module.exports = Object.freeze({

  startProtectedApplication

});

`;

  syntax(code);

  return code;

}


/* ==========================================
   EXACT DATABASE PROJECTION ROUTING

   Do not expand either SQL allowlist.
========================================== */

function createProjectionRouter({

  queries,

  scope,

  getService

}) {

  assert.equal(

    queries.fingerprint,

    PIN.reader

  );

  const accountSql =
    norm(queries.sql.accounts);

  const archiveSql =
    norm(queries.sql.archive);

  async function queryProjection(

    text,

    params = []

  ) {

    assert.equal(
      typeof text,
      "string"
    );

    assert.ok(Array.isArray(params));

    const q = norm(text);

    if (q === accountSql) {

      assert.equal(params.length, 1);

      const ids = params[0];

      assert.ok(Array.isArray(ids));

      assert.ok(

        ids.length <= scope.uids.length

      );

      ids.forEach(scope.assertUid);

      return getService()
        .projection.accounts(ids);

    }

    if (q === archiveSql) {

      assert.equal(params.length, 1);

      const key = params[0];

      const prefix =
        "archive:live-gift:";

      assert.equal(typeof key, "string");

      assert.ok(key.startsWith(prefix));

      const uid = key.slice(
        prefix.length
      );

      scope.assertUid(uid);

      return getService()
        .projection.archive(uid);

    }

    /*
     * Internal Gift/PK reader SQL must
     * never escape into the account cache.
     */

    assert.equal(

      queries.scope.has(q),

      false,

      "INTERNAL_READER_SQL_ROUTE_DENIED"

    );

    /*
     * Existing Account Reader handles
     * its own previously approved SQL.
     */

    return null;

  }

  return queryProjection;

}


/* ==========================================
   SINGLE PRECONNECTED READER TRANSPORT

   No new network connection is created
   after the protected child boot guard.
========================================== */

function createConnectedPool(connection) {

  let busy = false;
  let closed = false;
  let poisoned = false;
  let closing = null;

  function end() {

    closed = true;

    if (!closing) {

      closing = connection.end();

    }

    return closing;

  }

  return Object.freeze({

    async connect() {

      assert.equal(closed, false);

      assert.equal(poisoned, false);

      assert.equal(

        busy,

        false,

        "GIFT_PK_READ_CONNECTION_BUSY"

      );

      busy = true;

      let released = false;

      return Object.freeze({

        async query(text, params = []) {

          assert.equal(released, false);

          assert.equal(closed, false);

          assert.equal(poisoned, false);

          return connection.query(
            text,
            params
          );

        },

        release(discard = false) {

          if (released) return;

          released = true;

          busy = false;

          if (discard) {

            poisoned = true;

            void end().catch(() => {});

          }

        }

      });

    },

    end

  });

}


/* ==========================================
   CHILD RUNTIME BINDINGS

   These hooks are prepared offline.

   The actual parent/child boot coordinator
   will invoke them in the next checkpoint.
========================================== */

function buildWiring({

  loaded,

  scope,

  privateUrl = null

}) {

  const {

    foundation,

    contracts

  } = loaded;

  const { bridge, generated } =
    contracts;

  let runtimeService = null;

  let runtimeInstallAttempts = 0;

  /*
   * Reuse the verified financial URL
   * validator, not a new guessed hostname.
   */

  function validateUrl(value) {

    const verified =
      bridge.src.previous.validateUrl(
        value
      );

    const u = new URL(verified);

    assert.equal(

      u.pathname,

      "/lsp_financial_v22"

    );

    assert.equal(

      decodeURIComponent(u.username),

      "lsp_restore_user"

    );

    return verified;

  }

  const isolatedUrl =

    privateUrl === null

      ? null

      : validateUrl(privateUrl);

  function connectionUrl() {

    assert.ok(

      isolatedUrl,

      "PRIVATE_SQL_CONNECTION_NOT_PROVIDED"

    );

    assert.equal(

      process.env.LAB_SQL_URL,

      undefined

    );

    return isolatedUrl;

  }

  function service() {

    assert.ok(

      runtimeService,

      "GIFT_PK_RUNTIME_NOT_READY"

    );

    return runtimeService;

  }

  const queryProjection =
    createProjectionRouter({

      queries: bridge.src.readQueries,

      scope,

      getService: service

    });

  async function installRuntime({

    makeClient,

    h,

    verifyParentLock,

    guard,

    uid

  }) {

    runtimeInstallAttempts++;

    guard();

    scope.assertUid(uid);

    assert.equal(

      runtimeService,

      null,

      "RUNTIME_ALREADY_INSTALLED"

    );

    const connection =
      makeClient(connectionUrl());

    connection.on("error", () => {

      /*
       * The parent must reconcile before
       * allowing any later restart.
       */

      process.exit(1);

    });

    try {

      await connection.connect();

      await h.verifyConnection(
        connection
      );

      await verifyParentLock();

      await connection.query(

        "SET default_transaction_read_only = on"

      );

      const readonly =
        await connection.query(

          "SHOW default_transaction_read_only"

        );

      assert.equal(

        readonly.rows[0]
          .default_transaction_read_only,

        "on"

      );

      const pool =
        createConnectedPool(connection);

      runtimeService =
        foundation.createReadOnlyService({

          bridge,

          pool,

          scope,

          async verifyLock() {

            guard();

            await verifyParentLock();

          }

        });

      /*
       * Do not automatically recover
       * an unfinished financial round.
       */

      assert.deepEqual(

        await runtimeService.repository
          .listUnsettledPkRounds(100),

        [],

        "BOOT_RECONCILIATION_REQUIRED"

      );

      console.log(

        "[GIFT PK WIRING]",

        "ACTUAL_READ_ONLY_PROVIDER_READY"

      );

    } catch (error) {

      runtimeService = null;

      await connection.end()
        .catch(() => {});

      throw error;

    }

  }

  const fin = Object.freeze({

    writerSource(source) {

      /*
       * Preserve the existing financial
       * lab database-target transformation.
       */

      return once(

        source,

        'const DATABASE = "lsp_integration_v22";',

        'const DATABASE = "lsp_financial_v22";'

      );

    },

    validateUrl,

    connectionUrl,

    async verifyExisting() {

      deny(
        "PREVIOUS_PARENT_CONTROLLER_DISABLED"
      );

    },

    readAllowed() {

      /*
       * Do not restore the old financial
       * query allowlist.
       */

      return false;

    },

    queryProjection,

    installRuntime,

    appSource(source) {

      assert.equal(
        typeof source,
        "string"
      );

      assert.ok(source.length > 0);

      assert.equal(

        hash(bridge.application),

        PIN.application

      );

      return bridge.application;

    },

    service

  });

  const accountCode =
    accountSource(generated.account);

  const bootCode =
    bootSource(generated.boot);

  const account = compile(

    "lsp-render-account-api-lab.js",

    accountCode,

    { fin }

  );

  const accountApi = Object.freeze({

    prepareChild:
      account.prepareChild,

    loadApplication:
      account.loadApplication

  });

  const boot = compile(

    "lsp-render-full-boot.js",

    bootCode,

    { accountApi }

  );

  /*
   * No previous openParent(), runTests(),
   * verifyCommits() or cleanup is exposed.
   */

  return Object.freeze({

    accountCode,

    bootCode,

    applicationSource:
      account.applicationSource,

    fin,

    accountApi,

    status() {

      return Object.freeze({

        runtimeInstallAttempts,

        runtimeReady:
          runtimeService !== null

      });

    },

    async startProtectedApplication() {

      assert.equal(

        process.argv[2],

        "--child",

        "ACTUAL_CHILD_MODE_REQUIRED"

      );

      assert.equal(

        typeof process.send,

        "function",

        "PARENT_IPC_REQUIRED"

      );

      assert.ok(

        isolatedUrl,

        "PRIVATE_SQL_CONNECTION_NOT_PROVIDED"

      );

      return boot.startProtectedApplication();

    }

  });

}


/* ==========================================
   OFFLINE NETWORK GUARD
========================================== */

function blockNetwork() {

  function blocked() {

    deny("WIRING_OFFLINE_NETWORK_DENIED");

  }

  net.Socket.prototype.connect = blocked;

  net.Server.prototype.listen = blocked;

  dgram.createSocket = blocked;

  globalThis.fetch = blocked;

  for (const target of [

    dns,

    dns.promises,

    dns.Resolver?.prototype,

    dns.promises.Resolver?.prototype

  ]) {

    if (!target) continue;

    for (const key of
      Object.getOwnPropertyNames(target)) {

      if (

        /^(lookup|resolve|reverse)/.test(key) &&

        typeof target[key] === "function"

      ) {

        target[key] = blocked;

      }

    }

  }

  Module.syncBuiltinESMExports();

}


/* ==========================================
   OFFLINE WIRING TESTS

   No SQL connection, account mutation,
   synthetic login or application boot.
========================================== */

async function main() {

  assert.equal(

    process.argv[2],

    "--check"

  );

  blockNetwork();

  const loaded = loadFoundation();

  const { foundation, contracts } =
    loaded;

  const { bridge } = contracts;

  const A =
    "runtime-v6-" + "a".repeat(32);

  const B =
    "runtime-v6-" + "b".repeat(32);

  const foreign =
    "runtime-v6-" + "c".repeat(32);

  const scope = foundation.createScope({

    uids: [A, B],

    rooms: [],

    rounds: []

  });

  const wiring = buildWiring({

    loaded,

    scope

  });

  /*
   * Verify the actual generated account
   * source has no environment URL access.
   */

  assert.equal(

    wiring.accountCode.includes(
      "makeClient(process.env.LAB_SQL_URL)"
    ),

    false

  );

  assert.equal(

    wiring.accountCode.split(
      "makeClient(module.fin.connectionUrl())"
    ).length - 1,

    2

  );

  assert.throws(

    () => wiring.fin.connectionUrl(),

    /PRIVATE_SQL_CONNECTION_NOT_PROVIDED/

  );

  pass("PRIVATE_ACCOUNT_CONNECTION_AUTHORITY");


  const accountPrepare = section(

    wiring.accountCode,

    "async function prepareChild() {",

    "function applicationSource() {"

  );

  assert.ok(

    accountPrepare.includes(

      "ACCOUNT_CONNECTION_NOT_READ_ONLY"

    )

  );

  pass("ACCOUNT_CONNECTION_READ_ONLY_ENFORCED");


  assert.ok(

    accountPrepare.includes(

      "ZERO_BOOT_ACCOUNT_MUTATION_DISABLED"

    )

  );

  assert.equal(

    accountPrepare.includes(
      'writer.query("COMMIT")'
    ),

    false

  );

  assert.equal(

    accountPrepare.includes(
      'writer.query("BEGIN")'
    ),

    false

  );

  pass("ACCOUNT_MUTATION_POOL_REMOVED");


  assert.equal(

    wiring.fin.writerSource(

      'const DATABASE = "lsp_integration_v22";'

    ),

    'const DATABASE = "lsp_financial_v22";'

  );

  pass("FINANCIAL_DATABASE_TARGET_PRESERVED");


  /*
   * Invoke only applicationSource().
   * This does not compile or start server.js.
   */

  assert.equal(

    hash(wiring.applicationSource()),

    PIN.application

  );

  pass("ACTUAL_ACCOUNT_APPLICATION_HOOK_PINNED");


  assert.ok(

    wiring.bootCode.includes(

      "await accountApi.prepareChild();"

    )

  );

  assert.ok(

    wiring.bootCode.includes(

      "accountApi.loadApplication();"

    )

  );

  assert.equal(

    wiring.bootCode.includes(
      "runSmokeTest("
    ),

    false

  );

  assert.equal(

    wiring.bootCode.includes(
      "accountApi.openParent("
    ),

    false

  );

  assert.equal(

    wiring.bootCode.includes(
      "accountApi.runTests("
    ),

    false

  );

  pass("PROTECTED_BOOT_CHILD_ONLY");


  assert.deepEqual(

    Object.keys(wiring.accountApi).sort(),

    [

      "loadApplication",

      "prepareChild"

    ]

  );

  await assert.rejects(

    () => wiring.fin.verifyExisting(),

    /PREVIOUS_PARENT_CONTROLLER_DISABLED/

  );

  pass("PREVIOUS_PARENT_CAPABILITIES_REMOVED");


  /*
   * Projection dispatch fixtures only.
   * No authentication or business data
   * is fabricated for the application.
   */

  let accountCalls = 0;

  let archiveCalls = 0;

  const route = createProjectionRouter({

    queries: bridge.src.readQueries,

    scope,

    getService() {

      return {

        projection: {

          async accounts(ids) {

            accountCalls++;

            return {

              fixture: "accounts",

              ids

            };

          },

          async archive(uid) {

            archiveCalls++;

            return {

              fixture: "archive",

              uid

            };

          }

        }

      };

    }

  });

  const sql =
    bridge.src.readQueries.sql;

  assert.deepEqual(

    await route(sql.accounts, [[A, B]]),

    {

      fixture: "accounts",

      ids: [A, B]

    }

  );

  assert.deepEqual(

    await route(

      sql.archive,

      ["archive:live-gift:" + A]

    ),

    {

      fixture: "archive",

      uid: A

    }

  );

  pass("EXACT_GIFT_PROJECTION_DISPATCH");


  await assert.rejects(

    () => route(

      sql.accounts,

      [[foreign]]

    ),

    /FOREIGN_CONTROLLER_UID/

  );

  await assert.rejects(

    () => route(

      sql.archive,

      ["archive:live-gift:" + foreign]

    ),

    /FOREIGN_CONTROLLER_UID/

  );

  assert.equal(accountCalls, 1);

  assert.equal(archiveCalls, 1);

  pass("FOREIGN_PROJECTION_DENIED");


  await assert.rejects(

    () => route(sql.pkState, []),

    /INTERNAL_READER_SQL_ROUTE_DENIED/

  );

  await assert.rejects(

    () => route(sql.wallet, [A]),

    /INTERNAL_READER_SQL_ROUTE_DENIED/

  );

  assert.equal(

    wiring.fin.readAllowed("SELECT 1"),

    false

  );

  pass("NO_SQL_ALLOWLIST_EXPANSION");


  /*
   * Verify preconnected transport lifecycle
   * with a transport fixture only.
   */

  let fixtureQueries = 0;
  let fixtureEnds = 0;

  const pool = createConnectedPool({

    async query() {

      fixtureQueries++;

      return {
        fixture: true
      };

    },

    async end() {

      fixtureEnds++;

    }

  });

  const client = await pool.connect();

  await assert.rejects(

    () => pool.connect(),

    /GIFT_PK_READ_CONNECTION_BUSY/

  );

  assert.deepEqual(

    await client.query("fixture"),

    { fixture: true }

  );

  client.release(true);

  await pool.end();

  await assert.rejects(

    () => pool.connect()

  );

  assert.equal(fixtureQueries, 1);

  assert.equal(fixtureEnds, 1);

  pass("PRECONNECTED_TRANSPORT_FAIL_CLOSED");


  /*
   * Actual application and runtime have
   * still not been started.
   */

  assert.deepEqual(

    wiring.status(),

    {

      runtimeInstallAttempts: 0,

      runtimeReady: false

    }

  );

  await assert.rejects(

    () => wiring.startProtectedApplication(),

    /ACTUAL_CHILD_MODE_REQUIRED/

  );

  assert.throws(

    () => wiring.fin.service(),

    /GIFT_PK_RUNTIME_NOT_READY/

  );

  pass("ACTUAL_BOOT_AND_RUNTIME_NOT_INVOKED");


  assert.equal(checks.length, 12);

  console.log(

    "[WIRED ACCOUNT SHA256]",

    hash(wiring.accountCode)

  );

  console.log(

    "[WIRED BOOT SHA256]",

    hash(wiring.bootCode)

  );

  console.log(

    "[WIRED APPLICATION SHA256]",

    hash(wiring.applicationSource())

  );

  console.log(

    "\n[CONTROLLER WIRING REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      checksExpected: 12,

      actualAccountControllerCompiled:
        true,

      protectedBootControllerCompiled:
        true,

      patchedApplicationVerified:
        true,

      privateConnectionAuthorityVerified:
        true,

      accountMutationPoolDisabled:
        true,

      projectionRoutingVerified:
        true,

      previousParentControllerDisabled:
        true,

      readerSqlTemplates: 9,

      writerSqlReadTemplates: 11,

      writerSqlWriteTemplates: 5,

      actualParentCoordinatorReady:
        false,

      actualRuntimeProviderInstalled:
        false,

      runtimeInstallAttempts: 0,

      databaseConnected: false,

      applicationStarted: false,

      accountWriterEnabled: false,

      giftPkWriterEnabled: false,

      realBusinessCommitCount: 0,

      financialMutationCount: 0,

      authMutationCount: 0,

      productionCutover: false,

      status:
        "PASS_ACTUAL_CONTROLLER_WIRING_PREFLIGHT"

    }, null, 2)

  );

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = Object.freeze({

  loadFoundation,

  buildWiring,

  accountSource,

  bootSource

});

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[CONTROLLER WIRING FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}