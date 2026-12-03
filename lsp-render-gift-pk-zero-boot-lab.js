"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1C.2

   ACTUAL ZERO-MUTATION BOOT
   INDEPENDENT PARENT COORDINATOR
   MANIFEST V10 INTEGRITY CHECK

   NO AUTH MUTATION
   NO FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const net = require("node:net");
const Module = require("node:module");

const {
  spawn,
  execFileSync
} = require("node:child_process");

const {
  setTimeout: sleep
} = require("node:timers/promises");

const VERSION = "V22.0D.3B.7D.1C.2";

const BRANCH = "lsp-application-lab-v22";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const PORT = 18080;
const BASE = "http://127.0.0.1:" + PORT;
const ORIGIN = "https://lsp-lab.invalid";

const DATA_DIR = "/opt/render/project/data";
const USERS_FILE = path.join(DATA_DIR, "users.json");

const ROUND =
  "a707c101-0000-4000-8000-000000000001";

const WIRING =
  "lsp-render-gift-pk-controller-wiring-lab.js";

const PIN = Object.freeze({

  wiring:
    "d088eac9c7b8543dd27529d4754ff9546b9a917a7534f25d3ff2589cb71afcb1",

  account:
    "bbcc6df7302f48d8bb513eb4bf527553920f8319ce3244900e4501581e858837",

  boot:
    "271bf401b0ea98ffeac55d246337a26cd927930c6e5e11a80cd9121538a3e44d",

  application:
    "58b020ea20b64b3ec706f55d63a1b3a9b461972118c1e6c4af4f4ceeb3addc4a"

});

const checks = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const secret = () =>
  crypto.randomBytes(48).toString("hex");

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

function pass(name) {

  checks.push(name);

  console.log(
    "[ZERO BOOT CHECK]",
    name,
    "PASS"
  );

}

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}


/* ==========================================
   STRICT WORKER AUTHORITY
========================================== */

function guard() {

  const required = {

    RENDER_SERVICE_NAME: BRANCH,
    RENDER_SERVICE_TYPE: "worker",
    RENDER_GIT_BRANCH: BRANCH,

    LSP_APPLICATION_LAB:
      "V22_RENDER_ISOLATED",

    LSP_WALLET_AUTHORITY: "JSON",

    LSP_RUNTIME_WRITER_ENABLED: "false",

    LSP_PG_REQUIRED_MANIFEST: "10"

  };

  for (const [key, value] of
    Object.entries(required)) {

    assert.equal(
      process.env[key],
      value,
      "UNSAFE_ENV:" + key
    );

  }

  for (const key of [

    "RESTORE_URL",
    "LAB_SQL_URL",
    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD",
    "LSP_AUTH_WRITER_PASSWORD",
    "LSP_PROFILE_WRITER_PASSWORD",
    "LSP_ACCOUNT_CREATOR_PASSWORD",
    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_SECRET:" + key
    );

  }

  for (const key of [

    "LSP_AUTH_SQL_WRITER_ENABLED",
    "LSP_PROFILE_SQL_WRITER_ENABLED",
    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",
    "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED",
    "LSP_ACCOUNT_CLOSURE_SQL_ENABLED",
    "LSP_SOCIAL_SQL_ENABLED",
    "LSP_CONTENT_SQL_ENABLED",
    "LSP_BANK_SQL_ENABLED",
    "LSP_MARKET_SQL_ENABLED",
    "LSP_SPIRIT_SQL_ENABLED",
    "LSP_DTP_SQL_ENABLED",
    "LSP_PK_SQL_RUNTIME_ENABLED"

  ]) {

    assert.notEqual(
      process.env[key],
      "true",
      "UNSAFE_WRITER:" + key
    );

  }

  return true;

}


/* ==========================================
   VERIFIED WIRING SOURCE

   Source loaders may install temporary
   network guards. Restore the original
   transport after offline source loading.
========================================== */

function loadWiring() {

  guard();

  const filename =
    path.join(__dirname, WIRING);

  const raw =
    fs.readFileSync(filename);

  assert.ok(raw.length > 0);

  assert.equal(
    hash(raw),
    PIN.wiring,
    "WIRING_SOURCE_CHANGED"
  );

  const connectBefore =
    net.Socket.prototype.connect;

  try {

    net.Socket.prototype.connect =
      function () {

        deny("SOURCE_LOAD_NETWORK_DENIED");

      };

    const wiring = require(filename);

    const loaded =
      wiring.loadFoundation();

    return Object.freeze({

      wiring,
      loaded

    });

  } finally {

    net.Socket.prototype.connect =
      connectBefore;

    Module.syncBuiltinESMExports();

  }

}

function verifyWiredSources(wired) {

  assert.equal(
    hash(wired.accountCode),
    PIN.account,
    "WIRED_ACCOUNT_CHANGED"
  );

  assert.equal(
    hash(wired.bootCode),
    PIN.boot,
    "WIRED_BOOT_CHANGED"
  );

  assert.equal(
    hash(wired.applicationSource()),
    PIN.application,
    "WIRED_APPLICATION_CHANGED"
  );

}


/* ==========================================
   STRICT RECOVERY URL VALIDATION

   Only the isolated restore pathname
   may be converted.

   Host, role, protocol and remaining
   connection properties are verified
   by the existing pinned validator.
========================================== */

function financialUrl(raw, src) {

  assert.equal(typeof raw, "string");

  assert.ok(raw.length > 0);

  const u = new URL(raw);

  assert.ok(
    ["postgres:", "postgresql:"]
      .includes(u.protocol)
  );

  assert.equal(
    decodeURIComponent(u.username),
    USER
  );

  assert.ok([

    "/lsp_restore_test_v15",
    "/lsp_financial_v22"

  ].includes(u.pathname));

  assert.ok(u.password);

  assert.ok(
    !u.port || u.port === "5432"
  );

  assert.equal(u.search, "");
  assert.equal(u.hash, "");

  /*
   * Only change the pathname.
   * No connection occurs until the
   * existing strict validator accepts it.
   */

  u.pathname = "/" + DB;

  const verified =
    src.previous.validateUrl(
      u.toString()
    );

  const target = new URL(verified);

  assert.equal(
    target.hostname,
    u.hostname
  );

  assert.equal(target.pathname, "/" + DB);

  assert.equal(
    decodeURIComponent(target.username),
    USER
  );

  return verified;

}


/* ==========================================
   INDEPENDENT DATABASE SNAPSHOT

   Parent observer only.
   No new application SQL capability.

   Hash all rows from all 28 project
   tables without printing their contents.
========================================== */

async function manifestSnapshot(db) {

  await db.query(
    "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
  );

  try {

    const result = await db.query(`

      SELECT
        n.nspname AS schema,
        c.relname AS name

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid = c.relnamespace

      WHERE left(n.nspname, 4) = 'lsp_'

        AND c.relkind = 'r'

      ORDER BY
        n.nspname,
        c.relname

    `);

    assert.equal(
      result.rowCount,
      28,
      "MANIFEST_TABLE_COUNT_MISMATCH"
    );

    const output = {};

    for (const row of result.rows) {

      assert.match(
        row.schema,
        /^lsp_[a-z0-9_]+$/
      );

      assert.match(
        row.name,
        /^[a-z0-9_]+$/
      );

      const table =
        `"${row.schema}"."${row.name}"`;

      const rows = await db.query(

        `SELECT to_jsonb(t)::text AS value
         FROM ${table} t`

      );

      const values = rows.rows
        .map(item => item.value)
        .sort();

      output[
        row.schema + "." + row.name
      ] = {

        count: rows.rowCount,

        sha256: hash(
          JSON.stringify(values)
        )

      };

    }

    const commit =
      await db.query("COMMIT");

    assert.equal(
      commit.command,
      "COMMIT"
    );

    return output;

  } catch (error) {

    await db.query("ROLLBACK")
      .catch(() => {});

    throw error;

  }

}


/* ==========================================
   FINANCIAL BASELINE

   Preserve the existing six accounts
   and all previous Real COMMIT receipts.
========================================== */

function walletTuple(w) {

  return [

    w.coins,
    w.coin_received,
    w.coin_sent,
    w.coin_deposit,
    w.revision

  ].map(String);

}

function verifyBaseline(src, state) {

  assert.equal(state.wallets.length, 6);
  assert.equal(state.ops.length, 28);
  assert.equal(state.ledger.length, 35);
  assert.equal(state.holds.length, 5);

  assert.ok(
    state.wallets.every(
      w => validUid(w.uid)
    )
  );

  const expected = [

    "11300/11000/1720/20/21",
    "2650/70/0/50/7",
    "220/50/0/220/7",
    "0/0/0/0/0",
    "0/0/0/0/0",
    "0/0/0/0/0"

  ].sort();

  assert.deepEqual(

    state.wallets.map(
      w => walletTuple(w).join("/")
    ).sort(),

    expected

  );

  assert.deepEqual(

    state.holds.map(
      h => h.status
    ).sort(),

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

      state.ops.filter(
        o => o.operation_type === type
      ).length,

      count,

      "BASELINE_OPERATION_MISMATCH:" + type

    );

  }

  src.h.reconcile(state);

}


/* ==========================================
   CLEAN APPLICATION ENVIRONMENT
========================================== */

function setupEnvironment() {

  const env = {};

  for (const key of [

    "PATH",
    "RENDER",
    "RENDER_SERVICE_ID",
    "RENDER_EXTERNAL_URL",
    "RENDER_SERVICE_NAME",
    "RENDER_SERVICE_TYPE",
    "RENDER_GIT_BRANCH",
    "LSP_APPLICATION_LAB"

  ]) {

    if (process.env[key] !== undefined) {

      env[key] = process.env[key];

    }

  }

  return env;

}

function childEnvironment({

  uid,
  admin,
  parentPid

}) {

  assert.ok(validUid(uid));
  assert.ok(validUid(admin));

  assert.ok(
    Number.isSafeInteger(parentPid) &&
    parentPid > 0
  );

  const vapid =
    require("web-push").generateVAPIDKeys();

  const env = {

    ...setupEnvironment(),

    HOME: "/tmp",
    NODE_ENV: "production",

    PORT: String(PORT),

    LSP_FULL_BOOT_CHILD:
      "V22_RENDER_SYNTHETIC_ONLY",

    LSP_WALLET_AUTHORITY: "JSON",
    LSP_RUNTIME_WRITER_ENABLED: "false",
    LSP_PG_REQUIRED_MANIFEST: "10",

    LSP_MAINTENANCE: "false",

    LSP_AUTH_SQL_ENABLED: "true",
    LSP_PROFILE_SQL_READ_ENABLED: "true",

    LAB_ACCOUNT_READ: "true",
    LAB_ACCOUNT_API: "true",
    LAB_PROFILE_MUTATION: "false",

    LAB_SQL_UID: uid,

    LAB_ACCOUNT_API_PARENT_PID:
      String(parentPid),

    LSP_ADMIN_ACTOR_UID: admin,

    LSP_AUTH_SQL_WRITER_ENABLED: "false",
    LSP_PROFILE_SQL_WRITER_ENABLED: "false",

    LSP_ACCOUNT_SQL_REGISTRATION_ENABLED:
      "false",

    LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED:
      "false",

    LSP_ACCOUNT_CLOSURE_SQL_ENABLED:
      "false",

    LSP_SOCIAL_SQL_ENABLED: "false",
    LSP_CONTENT_SQL_ENABLED: "false",
    LSP_BANK_SQL_ENABLED: "false",
    LSP_MARKET_SQL_ENABLED: "false",
    LSP_SPIRIT_SQL_ENABLED: "false",
    LSP_DTP_SQL_ENABLED: "false",
    LSP_PK_SQL_RUNTIME_ENABLED: "false",

    LSP_ADMIN_RECEIPTS_SQL_READY: "false",

    LSP_WHEEL8_ARCHIVE_READ_ENABLED:
      "false",

    LSP_RUNTIME_SHADOW_ENABLED: "false",

    LSP_RUNTIME_WALLET_SHADOW_ENABLED:
      "false",

    LSP_PG_BACKUP_ENABLED: "false",
    LSP_R2_BACKUP_ENABLED: "false",

    LSP_LEGACY_GAMES_DISABLED: "true",
    LSP_EDGE_REQUIRED: "false",

    LSP_PUBLIC_URL: ORIGIN,
    LSP_ALLOWED_ORIGINS: ORIGIN,

    SPIRIT_SESSION_SECRET: secret(),
    MH_SESSION_SECRET: secret(),

    LSP_ADMIN_PASSWORD: secret(),
    WHEEL8_ADMIN_PASSWORD: secret(),
    DTP_ADMIN_PASSWORD: secret(),

    VAPID_PUBLIC: vapid.publicKey,
    VAPID_PRIVATE: vapid.privateKey,

    SEPAY_PG_MODE: "production",
    SEPAY_PG_MERCHANT_ID: "LAB_ONLY",
    SEPAY_PG_SECRET_KEY: secret(),
    SEPAY_PG_IPN_SECRET: secret(),

    AWS_EC2_METADATA_DISABLED: "true",

    PGOPTIONS:
      "-c default_transaction_read_only=on"

  };

  for (const key of [

    "LAB_ADMIN_TOPUP_REPO_SHA",
    "LAB_AGENT_HTTP_SHA",
    "LAB_AGENT_REALTIME_SHA"

  ]) {

    assert.match(
      process.env[key] || "",
      /^[a-f0-9]{64}$/
    );

    env[key] = process.env[key];

  }

  return env;

}


/* ==========================================
   CHILD COORDINATOR

   Accept configuration once over IPC.
   No previous parent entrypoint.
   No passwords or fabricated sessions.
========================================== */

async function runChild() {

  guard();

  assert.equal(
    typeof process.send,
    "function"
  );

  assert.equal(process.connected, true);

  process.once("disconnect", () => {

    /*
     * Fail closed if the independent
     * parent process disappears.
     */

    process.exit(1);

  });

  const config = await new Promise(
    (resolve, reject) => {

      const timeout = setTimeout(

        () => reject(
          new Error("PARENT_CONFIG_TIMEOUT")
        ),

        10000

      );

      process.once("message", value => {

        clearTimeout(timeout);

        resolve(value);

      });

    }
  );

  assert.equal(
    config.type,
    "ZERO_BOOT_CONFIG"
  );

  assert.match(
    config.nonce,
    /^[a-f0-9]{64}$/
  );

  assert.equal(config.wallets.length, 6);

  assert.ok(

    config.wallets.every(
      w => validUid(w.uid)
    )

  );

  const { wiring, loaded } =
    loadWiring();

  const { foundation, contracts } =
    loaded;

  const url = financialUrl(

    config.url,

    contracts.bridge.src

  );

  assert.equal(url, config.url);

  const scope = foundation.createScope({

    uids:
      config.wallets.map(w => w.uid),

    /*
     * No live-room creation is permitted
     * in zero-mutation boot.
     */

    rooms: [],

    rounds: [ROUND]

  });

  scope.assertUid(
    process.env.LAB_SQL_UID
  );

  const wired = wiring.buildWiring({

    loaded,

    scope,

    privateUrl: url

  });

  verifyWiredSources(wired);

  /*
   * Actual account provider preparation
   * and actual protected server boot.
   */

  await wired.startProtectedApplication();

  assert.deepEqual(

    wired.status(),

    {

      runtimeInstallAttempts: 1,

      runtimeReady: true

    }

  );

  const service = wired.fin.service();

  /*
   * Verify six actual PostgreSQL wallets
   * through the installed runtime service.
   */

  for (const expected of config.wallets) {

    const wallet =
      await service.repository
        .getWallet(expected.uid);

    assert.equal(
      wallet.uid,
      expected.uid
    );

    assert.deepEqual(

      walletTuple(wallet),

      expected.values

    );

  }

  const round =
    await service.pk.state(ROUND);

  assert.equal(round.roundId, ROUND);
  assert.equal(round.phase, "finished");

  assert.deepEqual(
    round.scores,
    [10, 50]
  );

  assert.equal(
    round.winnerRoom,
    "lab-pk-room-c"
  );

  assert.deepEqual(

    await service.repository
      .listUnsettledPkRounds(100),

    []

  );

  /*
   * Verify writer capabilities remain
   * denied after actual runtime startup.
   */

  for (const method of [

    "sendLiveGift",
    "openPkRound",
    "settlePkRound",
    "cancelPkRound"

  ]) {

    await assert.rejects(

      () => service.repository[method](),

      /CONTROLLER_MUTATION_DISABLED/

    );

  }

  await assert.rejects(

    () => service.notifications
      .appendNotification({}),

    /CONTROLLER_MUTATION_DISABLED/

  );

  process.send({

    type: "ZERO_BOOT_CHILD_READY",

    nonce: config.nonce,

    actualApplicationInvoked: true,

    actualRuntimeProviderInstalled: true,

    walletsVerified: 6,

    pkStateVerified: true,

    unsettledPkRounds: 0,

    mutationCapabilitiesDenied: true

  });

}


/* ==========================================
   INDEPENDENT PARENT COORDINATOR
========================================== */

async function runParent(rawUrl) {

  const { loaded } =
    loadWiring();

  const src =
    loaded.contracts.bridge.src;

  const url =
    financialUrl(rawUrl, src);

  const { Client } = require("pg");

  const observer = new Client({

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
    lock_timeout: 5000,

    idle_in_transaction_session_timeout:
      30000,

    application_name:
      "LSP-V22-Zero-Boot-Observer"

  });

  let child = null;
  let exited = null;
  let childExit = null;

  let childReady = null;
  let childError = null;

  let poisoned = false;
  let connected = false;
  let locked = false;
  let parentPid = null;

  let before = null;
  let beforeManifest = null;

  let usersBefore = null;
  let logTail = "";

  let forcedStop = false;

  const nonce =
    crypto.randomBytes(32).toString("hex");

  observer.on("error", () => {

    poisoned = true;

    if (child && !childExit) {

      child.kill("SIGTERM");

    }

  });

  function interrupt() {

    poisoned = true;

    if (child && !childExit) {

      child.kill("SIGTERM");

    }

  }

  process.once("SIGTERM", interrupt);
  process.once("SIGINT", interrupt);

  async function verifyLock() {

    guard();

    assert.equal(poisoned, false);
    assert.equal(locked, true);

    const result = await observer.query(`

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
      result.rows[0].n,
      1,
      "PARENT_LOCK_MISSING"
    );

  }

  async function stopChild() {

    if (!child || childExit) return;

    child.kill("SIGTERM");

    await Promise.race([

      exited,

      sleep(12000)

    ]);

    if (!childExit) {

      forcedStop = true;

      child.kill("SIGKILL");

      await Promise.race([

        exited,

        sleep(5000)

      ]);

    }

    assert.ok(
      childExit,
      "CHILD_STOP_NOT_CONFIRMED"
    );

  }

  async function health() {

    const response = await fetch(

      BASE + "/healthz",

      {

        redirect: "error",

        signal: AbortSignal.timeout(2000)

      }

    );

    return (

      response.status === 200 &&

      (await response.text()).trim()
        === "OK"

    );

  }

  try {

    guard();

    execFileSync(

      process.execPath,

      [

        path.join(
          __dirname,
          "lsp-render-lab-setup.js"
        ),

        "--verify"

      ],

      {

        env: setupEnvironment(),

        stdio: "inherit"

      }

    );

    assert.deepEqual(

      fs.readdirSync(DATA_DIR),

      [],

      "LAB_DATA_DIRECTORY_NOT_EMPTY"

    );

    pass("FRESH_ISOLATED_WORKER_VERIFIED");

    await observer.connect();

    connected = true;

    await src.h.verifyConnection(observer);

    const readOnly = await observer.query(

      "SHOW default_transaction_read_only"

    );

    assert.equal(

      readOnly.rows[0]
        .default_transaction_read_only,

      "on"

    );

    pass("ACTUAL_READ_ONLY_DATABASE_VERIFIED");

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

    locked = true;

    parentPid = lock.rows[0].pid;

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

    pass("PARENT_EXCLUSIVE_LOCK_ACQUIRED");

    before =
      await src.h.snapshot(observer);

    verifyBaseline(src, before);

    pass("EXISTING_FINANCIAL_BASELINE_VERIFIED");

    beforeManifest =
      await manifestSnapshot(observer);

    pass("ALL_28_TABLES_SNAPSHOTTED");

    const roles = await observer.query(`

      SELECT

        uid,

        authorization_data
          ->'account'->>'role' AS role

      FROM lsp_accounts.credentials

      ORDER BY uid

    `);

    assert.equal(roles.rowCount, 6);

    assert.ok(

      roles.rows.every(
        row => validUid(row.uid)
      )

    );

    assert.deepEqual(

      roles.rows.map(x => x.uid).sort(),

      before.wallets.map(x => x.uid).sort()

    );

    const admins = roles.rows.filter(

      row => row.role === "admin"

    );

    assert.equal(admins.length, 1);

    const account = before.wallets.find(

      w => String(w.coins) === "11300"

    );

    assert.ok(account);

    pass("EXISTING_SYNTHETIC_IDENTITIES_VERIFIED");

    /*
     * Create only the empty legacy
     * fixture in the verified Lab directory.
     * Never overwrite an existing file.
     */

    fs.writeFileSync(

      USERS_FILE,

      "{}",

      {

        flag: "wx",

        mode: 0o600

      }

    );

    usersBefore =
      fs.readFileSync(USERS_FILE);

    const env = childEnvironment({

      uid: account.uid,

      admin: admins[0].uid,

      parentPid

    });

    await verifyLock();

    child = spawn(

      process.execPath,

      [

        "--permission",

        "--allow-fs-read=*",

        "--allow-fs-write=" + DATA_DIR,

        "--allow-fs-write=/tmp",

        "--allow-addons",

        __filename,

        "--child"

      ],

      {

        cwd: __dirname,

        env,

        shell: false,

        stdio: [

          "ignore",
          "pipe",
          "pipe",
          "ipc"

        ]

      }

    );

    exited = new Promise(resolve => {

      child.once("exit", (code, signal) => {

        childExit = { code, signal };

        resolve(childExit);

      });

      child.once("error", error => {

        childError = error;

        childExit = {
          code: null,
          signal: null
        };

        resolve(childExit);

      });

    });

    function collect(chunk) {

      logTail = (

        logTail + chunk.toString("utf8")

      ).slice(-100000);

    }

    child.stdout.on("data", collect);
    child.stderr.on("data", collect);

    child.on("message", message => {

      if (

        childReady ||

        message?.type !==
          "ZERO_BOOT_CHILD_READY" ||

        message?.nonce !== nonce

      ) {

        childError =
          new Error("INVALID_CHILD_MESSAGE");

        child.kill("SIGTERM");

        return;

      }

      childReady = message;

    });

    await new Promise((resolve, reject) => {

      child.send(

        {

          type: "ZERO_BOOT_CONFIG",

          nonce,

          url,

          wallets: before.wallets.map(w => ({

            uid: w.uid,

            values: walletTuple(w)

          }))

        },

        error => {

          if (error) return reject(error);

          resolve();

        }

      );

    });

    pass("PRIVATE_IPC_CHILD_STARTED");

    const deadline = Date.now() + 45000;

    let healthy = false;

    while (Date.now() < deadline) {

      if (childError) throw childError;

      assert.equal(childExit, null);

      await verifyLock();

      try {

        healthy = await health();

      } catch {

        healthy = false;

      }

      if (healthy && childReady) break;

      await sleep(250);

    }

    assert.equal(

      healthy,

      true,

      "APPLICATION_HEALTH_TIMEOUT"

    );

    assert.ok(

      childReady,

      "ACTUAL_RUNTIME_READY_TIMEOUT"

    );

    assert.equal(
      childReady.actualApplicationInvoked,
      true
    );

    assert.equal(
      childReady.actualRuntimeProviderInstalled,
      true
    );

    assert.equal(
      childReady.walletsVerified,
      6
    );

    assert.equal(
      childReady.pkStateVerified,
      true
    );

    assert.equal(
      childReady.unsettledPkRounds,
      0
    );

    assert.equal(
      childReady.mutationCapabilitiesDenied,
      true
    );

    pass("ACTUAL_GIFT_PK_RUNTIME_INSTALLED");

    pass("SIX_WALLETS_AND_PK_STATE_VERIFIED");

    pass("ACTUAL_RUNTIME_WRITER_DENIED");

    assert.ok(

      logTail.includes(

        "[LAB] OUTBOUND_GUARD_SELF_TEST PASS"

      )

    );

    pass("CHILD_OUTBOUND_GUARD_VERIFIED");

    const status = await fetch(

      BASE + "/api/lsp-status",

      {

        redirect: "error",

        signal: AbortSignal.timeout(5000),

        headers: {

          Origin: ORIGIN,

          Accept: "application/json"

        }

      }

    );

    assert.equal(status.status, 200);

    const body = await status.json();

    assert.equal(body.ready, true);
    assert.equal(body.maintenance, false);

    pass("ACTUAL_APPLICATION_STATUS_READY");

    const guest = await fetch(

      BASE + "/api/auth/logout-all",

      {

        method: "POST",

        redirect: "error",

        signal: AbortSignal.timeout(5000),

        headers: {

          Origin: ORIGIN,

          "Content-Type": "application/json"

        },

        body: "{}"

      }

    );

    assert.equal(guest.status, 401);

    assert.equal(

      (await guest.json()).error,

      "AUTH_REQUIRED"

    );

    pass("GUEST_MUTATION_ROUTE_REJECTED");

    await sleep(2000);

    await verifyLock();

    assert.equal(childExit, null);
    assert.equal(await health(), true);

    pass("APPLICATION_STABILITY_VERIFIED");

    await stopChild();

    assert.equal(forcedStop, false);

    assert.equal(childExit.code, 0);

    pass("GRACEFUL_APPLICATION_SHUTDOWN");

    await verifyLock();

    const after =
      await src.h.snapshot(observer);

    verifyBaseline(src, after);

    assert.deepEqual(after, before);

    pass("FINANCIAL_BASELINE_UNCHANGED");

    const afterManifest =
      await manifestSnapshot(observer);

    assert.deepEqual(

      afterManifest,

      beforeManifest,

      "MANIFEST_CONTENT_CHANGED"

    );

    pass("ALL_28_TABLES_CONTENT_UNCHANGED");

    assert.deepEqual(

      fs.readFileSync(USERS_FILE),

      usersBefore

    );

    pass("LEGACY_USERS_JSON_UNCHANGED");

    const finalPeers =
      await observer.query(`

        SELECT count(*)::int AS n

        FROM pg_stat_activity

        WHERE datname = current_database()

          AND backend_type = 'client backend'

          AND pid <> pg_backend_pid()

      `);

    assert.equal(
      finalPeers.rows[0].n,
      0,
      "CHILD_DATABASE_CONNECTION_REMAINING"
    );

    pass("ALL_CHILD_DATABASE_CONNECTIONS_CLOSED");

    assert.equal(checks.length, 19);

    console.log(

      "\n[ZERO MUTATION BOOT REPORT]",

      JSON.stringify({

        version: VERSION,

        checksPassed: checks.length,

        checksExpected: 19,

        databaseTarget: DB,

        actualApplicationStarted: true,

        actualRuntimeProviderInstalled: true,

        actualPostgresReadVerified: true,

        actualParentChildProcessVerified: true,

        actualSocketIntegration: false,

        parentExclusiveLockVerified: true,

        manifestTablesVerified: 28,

        allTableContentsUnchanged: true,

        accounts: 6,

        operations: 28,

        ledger: 35,

        holds: 5,

        pkStatus: "finished",

        pkScores: [10, 50],

        unsettledPkRounds: 0,

        accountWriterEnabled: false,

        giftPkWriterEnabled: false,

        realBusinessCommitCount: 0,

        financialMutationCount: 0,

        authMutationCount: 0,

        usersJsonUnchanged: true,

        gracefulShutdown: true,

        persistentDeploymentJournalVerified:
          false,

        productionCutover: false,

        status:
          "PASS_ACTUAL_ZERO_MUTATION_BOOT"

      }, null, 2)

    );

  } catch (error) {

    console.error(

      "[ZERO BOOT FAIL]",

      error.code || error.name

    );

    /*
     * Print only redacted diagnostics.
     * Never expose the database URL.
     */

    let safeLog = logTail.replace(

      /postgres(?:ql)?:\/\/[^\s"'`]+/gi,

      "[REDACTED_DATABASE_URL]"

    );

    const password = decodeURIComponent(

      new URL(url).password

    );

    if (password) {

      safeLog = safeLog.replaceAll(

        password,

        "[REDACTED_PASSWORD]"

      );

    }

    console.error(

      "[CHILD LOG TAIL]",

      safeLog.slice(-10000)

    );

    await stopChild();

    /*
     * On failure, independently reconcile
     * before releasing the parent lock.
     */

    if (

      connected &&
      locked &&
      !poisoned &&
      before &&
      beforeManifest

    ) {

      await verifyLock();

      const after =
        await src.h.snapshot(observer);

      const tables =
        await manifestSnapshot(observer);

      assert.deepEqual(after, before);

      assert.deepEqual(
        tables,
        beforeManifest
      );

      console.log(

        "[FAILURE RECONCILIATION]",

        "DATABASE_UNCHANGED"

      );

    }

    throw error;

  } finally {

    await stopChild();

    if (connected) {

      try {

        if (locked && !poisoned) {

          await observer.query(

            "SELECT pg_advisory_unlock($1::bigint)",

            [LOCK]

          );

        }

      } finally {

        await observer.end();

      }

    }

    process.removeListener(
      "SIGTERM",
      interrupt
    );

    process.removeListener(
      "SIGINT",
      interrupt
    );

    console.log(

      "[LAB DATA]",

      "Synthetic files retained."

    );

  }

}


/* ==========================================
   OFFLINE SOURCE PREFLIGHT
========================================== */

async function check() {

  const { wiring, loaded } =
    loadWiring();

  const scope =
    loaded.foundation.createScope({

      uids: [

        "runtime-v6-" + "a".repeat(32),

        "runtime-v6-" + "b".repeat(32)

      ],

      rooms: [],

      rounds: [ROUND]

    });

  const wired = wiring.buildWiring({

    loaded,

    scope

  });

  verifyWiredSources(wired);

  assert.deepEqual(

    wired.status(),

    {

      runtimeInstallAttempts: 0,

      runtimeReady: false

    }

  );

  console.log(

    "[ZERO BOOT PREFLIGHT]",

    JSON.stringify({

      version: VERSION,

      wiredSourcesVerified: true,

      applicationStarted: false,

      databaseConnected: false,

      productionCutover: false,

      status:
        "PASS_ZERO_BOOT_PREFLIGHT"

    }, null, 2)

  );

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--boot", "--child"]

      .includes(mode)

  );

  if (mode === "--child") {

    return runChild();

  }

  /*
   * Remove the recovery URL before
   * importing any offline provider.
   */

  const rawUrl =
    process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  guard();

  if (mode === "--check") {

    assert.equal(rawUrl, undefined);

    return check();

  }

  assert.ok(

    rawUrl,

    "RECOVERY_URL_REQUIRED"

  );

  return runParent(rawUrl);

}

main().catch(error => {

  console.error(

    "[ZERO BOOT TERMINATED]",

    error.code || error.name

  );

  if (process.argv[2] === "--child") {

    process.exit(1);

  }

  process.exitCode = 1;

});