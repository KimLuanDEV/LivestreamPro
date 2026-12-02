"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE

   V22.0D.3A.2
   RENDER FULL APPLICATION BOOT

   SYNTHETIC DATA
   LOOPBACK HTTP ONLY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const SQL_PROFILE_MODE =

  process.argv[2] === "--sql-profile" ||

  (

    process.argv[2] === "--child" &&

    process.env.LAB_PROFILE_MUTATION === "true"

  );


const SQL_AUTH_MODE =

  SQL_PROFILE_MODE ||

  process.argv[2] === "--sql-auth" ||

  (

    process.argv[2] === "--child" &&

    !!process.env.LAB_SQL_URL

  );


const VERSION = SQL_PROFILE_MODE

  ? "V22.0D.3B.3B.3"

  : SQL_AUTH_MODE

    ? "V22.0D.3B.2B.2"

    : "V22.0D.3A.2";

const DATA_DIR =
  "/opt/render/project/data";

const USERS_FILE =
  path.join(DATA_DIR, "users.json");

const PORT = 18080;

const BASE_URL =
  "http://127.0.0.1:" + PORT;

const LAB_ORIGIN =
  "https://lsp-lab.invalid";

const checks = [];


function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

function secret() {

  return crypto.randomBytes(48)
    .toString("hex");

}


/* ==========================================
   CHILD APPLICATION NETWORK GUARD
========================================== */

async function startProtectedApplication() {

  assert.equal(

    process.env.LSP_FULL_BOOT_CHILD,

    "V22_RENDER_SYNTHETIC_ONLY"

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

    process.env.LSP_DATABASE_URL,

    undefined

  );

/* ======================================
   PREPARE ISOLATED SQL TRANSACTION

   The single authorized PostgreSQL
   connection is established before the
   outbound network guard is installed.
====================================== */

if (SQL_AUTH_MODE) {

  await require(

    "./lsp-render-sql-auth-lab"

  ).prepareSqlFixture();

}
   
 const net = require("node:net");
const dns = require("node:dns");
const dgram = require("node:dgram");

/* ======================================
   PRESERVE ORIGINAL LOOPBACK LOOKUP
   V22.0D.3A.2A
====================================== */

const originalDnsLookup =
  dns.lookup.bind(dns);

let blockedAttempts = 0;

  function denyNetwork() {

    blockedAttempts++;

    if (blockedAttempts <= 10) {

      console.log(
        "[LAB NETWORK] OUTBOUND BLOCKED"
      );

    }

    throw Object.assign(

      new Error(
        "LAB_OUTBOUND_NETWORK_BLOCKED"
      ),

      {
        code: "LAB_OUTBOUND_NETWORK_BLOCKED"
      }

    );

  }


  /* Block outgoing TCP connections */

  net.Socket.prototype.connect =
    denyNetwork;


  /* Block direct UDP sockets */

  dgram.createSocket =
    denyNetwork;


  /* Block DNS operations */

  function blockDns(target) {

    if (!target) return;

    for (const key of [

      "lookup",
      "lookupService",
      "resolve",
      "resolve4",
      "resolve6",
      "resolveAny",
      "resolveCaa",
      "resolveCname",
      "resolveMx",
      "resolveNaptr",
      "resolveNs",
      "resolvePtr",
      "resolveSoa",
      "resolveSrv",
      "resolveTxt",
      "reverse"

    ]) {

      if (
        typeof target[key] === "function"
      ) {

        target[key] = denyNetwork;

      }

    }

  }

blockDns(dns);

blockDns(dns.promises);

blockDns(dns.Resolver?.prototype);

blockDns(
  dns.promises.Resolver?.prototype
);


/* ======================================
   SAFE LOOPBACK DNS LOOKUP

   Node.js Server.listen() internally
   calls dns.lookup() even when binding
   to the numeric loopback address.

   Allow only 127.0.0.1.
   All external hostnames remain blocked.
====================================== */

dns.lookup = function (
  hostname,
  ...args
) {

  if (hostname !== "127.0.0.1") {

    return denyNetwork();

  }

  return originalDnsLookup(
    hostname,
    ...args
  );

};

console.log(
  "[LAB NETWORK] LOOPBACK LOOKUP ENABLED"
);

  /* Block global fetch */

  globalThis.fetch = async () => {

    return denyNetwork();

  };


  /* Bind HTTP Server to loopback only */

  const originalListen =
    net.Server.prototype.listen;

  net.Server.prototype.listen =
    function (...args) {

      assert.equal(

        Number(args[0]),

        PORT,

        "LAB_UNEXPECTED_LISTEN_PORT"

      );

      const callback = args.find(

        item => typeof item === "function"

      );

      if (callback) {

        return originalListen.call(

          this,

          PORT,

          "127.0.0.1",

          callback

        );

      }

      return originalListen.call(

        this,

        PORT,

        "127.0.0.1"

      );

    };


  /* Synchronize patched builtin exports */

  require("node:module")
    .syncBuiltinESMExports();


  /* Verify network guard without sending
     any real network request */

  const probe = new net.Socket();

  try {

    assert.throws(

      () => probe.connect(
        443,
        "192.0.2.1"
      ),

      {
        code: "LAB_OUTBOUND_NETWORK_BLOCKED"
      }

    );

  } finally {

    probe.destroy();

  }

  assert.throws(

    () => dns.lookup(
      "lsp-lab.invalid",
      () => {}
    ),

    {
      code: "LAB_OUTBOUND_NETWORK_BLOCKED"
    }

  );

  assert.throws(

    () => dgram.createSocket("udp4"),

    {
      code: "LAB_OUTBOUND_NETWORK_BLOCKED"
    }

  );

  console.log(
    "[LAB] OUTBOUND_GUARD_SELF_TEST PASS"
  );

  console.log(
    "[LAB] STARTING ACTUAL SERVER.JS"
  );


  /* Start actual application */

  if (SQL_AUTH_MODE) {

  require(

    "./lsp-render-sql-auth-lab"

  ).loadSqlAuthApplication();

} else {

  require("./server.js");

}

}


/* ==========================================
   MAIN TEST COORDINATOR
========================================== */

async function runSmokeTest() {

   const setupEnv = {

  ...process.env

};

let sqlLab = null;

let sqlUrl = null;

let fixture = null;

if (SQL_AUTH_MODE) {

  sqlLab = require(

    "./lsp-render-sql-auth-lab"

  );

  sqlLab.verifyRenderLab();

  sqlUrl = sqlLab.validateUrl(

    process.env.RESTORE_URL

  );

  /*
    The original isolation verifier
    must not inherit database credentials.
  */

  delete setupEnv.RESTORE_URL;

  fixture = Object.freeze({

    uid:

      "runtime-v6-" +

      crypto.randomBytes(16)
        .toString("hex"),

    password:

      crypto.randomBytes(32)
        .toString("hex"),

    authVersion:

      crypto.randomBytes(32)
        .toString("hex")

  });

}
   
  const {

    spawn,

    execFileSync

  } = require("node:child_process");

  const { setTimeout: sleep } =
    require("node:timers/promises");

  let child = null;

  let childExit = null;

  let childError = null;

  let logTail = "";

  let forcedStop = false;


  /* ======================================
     VERIFY APPLICATION LAB
  ====================================== */

  assert.equal(

    process.env.RENDER_SERVICE_NAME,

    "lsp-application-lab-v22"

  );

  assert.equal(

    process.env.RENDER_SERVICE_TYPE,

    "worker"

  );

  assert.equal(

    process.env.RENDER_GIT_BRANCH,

    "lsp-application-lab-v22"

  );

  assert.equal(

    process.env.LSP_APPLICATION_LAB,

    "V22_RENDER_ISOLATED"

  );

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
  stdio: "inherit",

  env: setupEnv
}

  );

  pass("RENDER_ISOLATION_REVERIFIED");


  /* ======================================
     VERIFY SERVER SOURCE
  ====================================== */

  const sourceHash = crypto

    .createHash("sha256")

    .update(

      fs.readFileSync(

        path.join(__dirname, "server.js")

      )

    )

    .digest("hex");

  assert.equal(

    sourceHash,

    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

    "APPLICATION_SOURCE_CHANGED"

  );

  pass("APPLICATION_SOURCE_VERIFIED");


  /* ======================================
     CLEAN APPLICATION ENVIRONMENT
  ====================================== */

const vapid = require("web-push").generateVAPIDKeys();

/* ==========================================
   CLEAN APPLICATION ENVIRONMENT
   V22.0D.3B.2B.2B
========================================== */

const childEnv = {

  PATH: process.env.PATH,
  HOME: "/tmp",
  NODE_ENV: "production",
  PORT: String(PORT),

  LSP_FULL_BOOT_CHILD: "V22_RENDER_SYNTHETIC_ONLY",

  LSP_WALLET_AUTHORITY: "JSON",
  LSP_RUNTIME_WRITER_ENABLED: "false",
  LSP_MAINTENANCE: "false",

  LSP_PROFILE_SQL_READ_ENABLED: "false",
  LSP_PROFILE_SQL_WRITER_ENABLED: "false",

  LSP_AUTH_SQL_ENABLED: "false",
  LSP_AUTH_SQL_WRITER_ENABLED: "false",

  LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "false",
  LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED: "false",
  LSP_ACCOUNT_CLOSURE_SQL_ENABLED: "false",

  LSP_SOCIAL_SQL_ENABLED: "false",
  LSP_CONTENT_SQL_ENABLED: "false",

  LSP_BANK_SQL_ENABLED: "false",
  LSP_MARKET_SQL_ENABLED: "false",
  LSP_SPIRIT_SQL_ENABLED: "false",
  LSP_DTP_SQL_ENABLED: "false",
  LSP_PK_SQL_RUNTIME_ENABLED: "false",

  LSP_WHEEL8_ARCHIVE_READ_ENABLED: "false",

  LSP_RUNTIME_SHADOW_ENABLED: "false",
  LSP_RUNTIME_WALLET_SHADOW_ENABLED: "false",

  LSP_PG_BACKUP_ENABLED: "false",
  LSP_R2_BACKUP_ENABLED: "false",

  LSP_LEGACY_GAMES_DISABLED: "true",
  LSP_EDGE_REQUIRED: "false",

  LSP_PUBLIC_URL: LAB_ORIGIN,
  LSP_ALLOWED_ORIGINS: LAB_ORIGIN,

  SPIRIT_SESSION_SECRET: secret(),
  MH_SESSION_SECRET: secret(),

  LSP_ADMIN_PASSWORD: secret(),
  WHEEL8_ADMIN_PASSWORD: secret(),
  DTP_ADMIN_PASSWORD: secret(),

  VAPID_PUBLIC: vapid.publicKey,
  VAPID_PRIVATE: vapid.privateKey,

  SEPAY_PG_MODE: "sandbox",

  AWS_EC2_METADATA_DISABLED: "true"

};


/* ==========================================
   SQL ACCOUNT READ LAB CONFIGURATION
========================================== */

if (SQL_AUTH_MODE) {

  assert.ok(
    sqlUrl && fixture,
    "SQL_LAB_FIXTURE_MISSING"
  );

  Object.assign(childEnv, {

    RENDER_SERVICE_NAME:
      process.env.RENDER_SERVICE_NAME,

    RENDER_SERVICE_TYPE:
      process.env.RENDER_SERVICE_TYPE,

    RENDER_GIT_BRANCH:
      process.env.RENDER_GIT_BRANCH,

    LSP_APPLICATION_LAB:
      "V22_RENDER_ISOLATED",

    LSP_AUTH_SQL_ENABLED:
      "true",

    LAB_ACCOUNT_READ:
      "true",

     LAB_PROFILE_MUTATION:

  SQL_PROFILE_MODE

    ? "true"

    : "false",
     
    LSP_PROFILE_SQL_READ_ENABLED:
      "true",

    LSP_PG_REQUIRED_MANIFEST:
      "10",

    LAB_SQL_URL:
      sqlUrl,

    LAB_SQL_UID:
      fixture.uid,

    LAB_SQL_PASSWORD:
      fixture.password,

    LAB_SQL_AUTH_VERSION:
      fixture.authVersion

  });

}


/* ==========================================
   VERIFY DATABASE ENVIRONMENT ISOLATION
========================================== */

assert.equal(
  Object.hasOwn(childEnv, "LSP_DATABASE_URL"),
  false
);

pass("CLEAN_CHILD_ENVIRONMENT");
  /* ======================================
     CREATE SYNTHETIC USERS FILE
  ====================================== */

  assert.deepEqual(

    fs.readdirSync(DATA_DIR),

    []

  );

  fs.writeFileSync(

    USERS_FILE,

    "{}",

    {

      flag: "wx",

      mode: 0o600

    }

  );

  pass("SYNTHETIC_USERS_CREATED");


  /* ======================================
     CHILD PROCESS CLEANUP
  ====================================== */

  async function stopApplication() {

    if (

      !child ||

      childExit ||

      childError

    ) {

      return;

    }

    const exited = new Promise(

      resolve => {

        child.once("exit", resolve);

      }

    );

    child.kill("SIGTERM");

    await Promise.race([

      exited,

      sleep(12000)

    ]);

    if (!childExit) {

      forcedStop = true;

      child.kill("SIGKILL");

      await exited;

    }

  }


  /* ======================================
     START APPLICATION
  ====================================== */

  try {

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

        env: childEnv,

        shell: false,

        stdio: [
          "ignore",
          "pipe",
          "pipe"
        ]

      }

    );

    function collect(chunk) {

      logTail = (

        logTail +

        chunk.toString("utf8")

      ).slice(-20000);

    }

    child.stdout.on("data", collect);

    child.stderr.on("data", collect);

    child.once("error", error => {

      childError = error;

    });

    child.once(

      "exit",

      (code, signal) => {

        childExit = {
          code,
          signal
        };

      }

    );

    pass("ACTUAL_SERVER_PROCESS_CREATED");


    /* ====================================
       HEALTH CHECK
    ==================================== */

    const deadline =
      Date.now() + 45000;

    let healthy = false;

    while (Date.now() < deadline) {

      if (childError) {

        throw childError;

      }

      if (childExit) {

        throw new Error(
          "APPLICATION_EXITED_BEFORE_READY"
        );

      }

      try {

        const response = await fetch(

          BASE_URL + "/healthz",

          {

            redirect: "error",

            signal:
              AbortSignal.timeout(2000)

          }

        );

        const body = await response.text();

        if (

          response.status === 200 &&

          body.trim() === "OK"

        ) {

          healthy = true;

          break;

        }

      } catch {

        // Server may still be starting.

      }

      await sleep(250);

    }

    assert.equal(

      healthy,

      true,

      "APPLICATION_READY_TIMEOUT"

    );

    assert.ok(

      logTail.includes(

        "[LAB] OUTBOUND_GUARD_SELF_TEST PASS"

      ),

      "NETWORK_GUARD_NOT_VERIFIED"

    );

    pass("OUTBOUND_NETWORK_GUARD_ACTIVE");

    pass("FULL_APPLICATION_HEALTH_READY");


    /* ====================================
       REAL APPLICATION STATUS API
    ==================================== */

    const status = await fetch(

      BASE_URL + "/api/lsp-status",

      {

        redirect: "error",

        signal:
          AbortSignal.timeout(5000),

        headers: {

          Accept: "application/json",

          Origin: LAB_ORIGIN

        }

      }

    );

    assert.equal(status.status, 200);

    const statusBody = await status.json();

    assert.equal(statusBody.ready, true);

    assert.equal(
      statusBody.maintenance,
      false
    );

    pass("REAL_APPLICATION_STATUS_API");


    /* ====================================
       REAL AUTHENTICATION MIDDLEWARE
    ==================================== */

    const auth = await fetch(

      BASE_URL + "/api/auth/logout-all",

      {

        method: "POST",

        redirect: "error",

        signal:
          AbortSignal.timeout(5000),

        headers: {

          Origin: LAB_ORIGIN,

          "Content-Type":
            "application/json"

        },

        body: "{}"

      }

    );

    assert.equal(auth.status, 401);

    const authBody = await auth.json();

    assert.equal(

      authBody.error,

      "AUTH_REQUIRED"

    );

    pass("REAL_PROTECTED_ROUTE_REJECTS_GUEST");

/* ======================================
   ACTUAL APPLICATION SQL AUTH TESTS
====================================== */

if (SQL_AUTH_MODE) {

  assert.ok(

    logTail.includes(

      "[SQL AUTH LAB] TRANSACTION_ADAPTER_READY"

    )

  );

  assert.ok(

    logTail.includes(

      "[SQL AUTH LAB] AUTH_ONLY_GUARD_APPLIED"

    )

  );

  pass("SQL_AUTH_RUNTIME_BOOTED");


  /* ====================================
     REAL PRELOGIN API
  ==================================== */

  async function prelogin(
    username,
    password
  ) {

    const response = await fetch(

      BASE_URL + "/api/prelogin",

      {

        method: "POST",

        redirect: "error",

        signal:

          AbortSignal.timeout(5000),

        headers: {

          Origin: LAB_ORIGIN,

          "Content-Type":

            "application/json"

        },

        body: JSON.stringify({

          username,

          password

        })

      }

    );

    assert.equal(

      response.status,

      200

    );

    return response.json();

  }


  const valid = await prelogin(

    fixture.uid,

    fixture.password

  );

  assert.equal(

    valid.ok,

    true

  );

  pass("SQL_PRELOGIN_VALID_PASSWORD");


  const wrong = await prelogin(

    fixture.uid,

    crypto.randomBytes(32)
      .toString("hex")

  );

  assert.equal(

    wrong.ok,

    false

  );

  pass("SQL_PRELOGIN_WRONG_PASSWORD_REJECTED");


  const unknown = await prelogin(

    "runtime-v6-" +

      crypto.randomBytes(16)
        .toString("hex"),

    fixture.password

  );

  assert.equal(

    unknown.ok,

    false

  );

  pass("SQL_PRELOGIN_UNKNOWN_ACCOUNT_REJECTED");


  /* ====================================
     SIGN SYNTHETIC SESSION COOKIE

     Only the lab knows this secret.
  ==================================== */

  function createSqlCookie(

  version,

  uid = fixture.uid

) {

    const payload = Buffer.from(

      JSON.stringify({

    uid,

ver: version,

        exp: Date.now() + 60000,

        nonce:

          crypto.randomBytes(16)
            .toString("hex")

      }),

      "utf8"

    ).toString("base64url");

    const signature = crypto

      .createHmac(

        "sha256",

        childEnv.SPIRIT_SESSION_SECRET

      )

      .update(payload)

      .digest("base64url");

    return (

      "lsp_spirit_sid=" +

      payload +

      "." +

      signature

    );

  }


  async function logoutRequest(cookie) {

    return fetch(

      BASE_URL + "/api/auth/logout-all",

      {

        method: "POST",

        redirect: "error",

        signal:

          AbortSignal.timeout(5000),

        headers: {

          Cookie: cookie,

          Origin: LAB_ORIGIN,

          "Content-Type":

            "application/json"

        },

        body: "{}"

      }

    );

  }


  /* Authentication should succeed.

     The mutation must still be denied
     because SQL writers are disabled.
  */

  const validSession =

    await logoutRequest(

      createSqlCookie(

        fixture.authVersion

      )

    );

  assert.equal(

    validSession.status,

    503

  );

  const validSessionBody =

    await validSession.json();

  assert.equal(

    validSessionBody.error,

    "SQL_ACCOUNT_AUTHORITY_NOT_READY"

  );

  pass("SQL_SESSION_AUTHENTICATED");

  pass("SQL_AUTH_WRITER_REMAINS_DISABLED");


  /* Old or invalid auth version */

  const staleSession =

    await logoutRequest(

      createSqlCookie(

        crypto.randomBytes(32)
          .toString("hex")

      )

    );

  assert.equal(

    staleSession.status,

    401

  );

  assert.equal(

    (await staleSession.json()).error,

    "AUTH_REQUIRED"

  );

  pass("SQL_STALE_SESSION_REJECTED");


  /* Confirm actual SQL reads occurred */

  assert.ok(

    logTail.includes(

      "[SQL AUTH LAB] SQL_READ_OK"

    )

  );

  pass("APPLICATION_SQL_QUERIES_VERIFIED");

   /* ======================================
   REAL SQL SOCKET APPLICATION TEST
====================================== */

assert.ok(

  logTail.includes(

    "[SQL AUTH LAB] SOCKET_FIXTURE_GUARD_APPLIED"

  ),

  "SQL_SOCKET_LAB_GUARD_NOT_APPLIED"

);

await require(

  "./lsp-render-sql-socket-test"

).runSqlSocketTests({

  baseUrl: BASE_URL,

  origin: LAB_ORIGIN,

  uid: fixture.uid,

  validCookie:

    createSqlCookie(

      fixture.authVersion

    ),

  staleCookie:

    createSqlCookie(

      crypto.randomBytes(32)

        .toString("hex")

    ),

  pass

});

   /* ======================================
   SQL ACCOUNT READ APPLICATION TESTS
====================================== */

assert.ok(

  logTail.includes(

    "[ACCOUNT READ LAB] SCOPED_READ_GUARDS_READY"

  ),

  "ACCOUNT_READ_GUARDS_NOT_READY"

);

await require(

  "./lsp-render-account-read-test"

).runAccountReadTests({

  baseUrl: BASE_URL,

  origin: LAB_ORIGIN,

  fixture,

  createCookie: createSqlCookie,

  pass

});


   /* ==========================================
   ACTUAL SERVER PROFILE MUTATION TESTS
========================================== */

if (SQL_PROFILE_MODE) {

  assert.ok(

    logTail.includes(

      "[PROFILE MUTATION LAB] ACTUAL_WRITER_ADAPTER_READY"

    ),

    "PROFILE_WRITER_ADAPTER_NOT_READY"

  );

  assert.ok(

    logTail.includes(

      "[PROFILE MUTATION LAB] SCOPED_PROFILE_CONTROLLER_READY"

    ),

    "PROFILE_CONTROLLER_NOT_READY"

  );

  pass("ACTUAL_PROFILE_MUTATION_ADAPTER_READY");

  await require(

    "./lsp-render-sql-socket-test"

  ).runSqlSocketTests({

    baseUrl: BASE_URL,

    origin: LAB_ORIGIN,

    uid: fixture.uid,

    validCookie:

      createSqlCookie(

        fixture.authVersion

      ),

    staleCookie:

      createSqlCookie(

        crypto.randomBytes(32)

          .toString("hex")

      ),

    profileMutation: true,

    pass

  });

  assert.ok(

    logTail.includes(

      "[PROFILE MUTATION LAB] REAL_SQL_FUNCTION_EXECUTED"

    ),

    "ACTUAL_PROFILE_SQL_MUTATION_NOT_EXECUTED"

  );

  assert.ok(

    logTail.includes(

      "[PROFILE MUTATION LAB] SAVEPOINT_RELEASED"

    ),

    "ACTUAL_PROFILE_SAVEPOINT_NOT_RELEASED"

  );

  pass("ACTUAL_PROFILE_SQL_SAVEPOINT_VERIFIED");

}
}
     


     
    /* ====================================
       APPLICATION STABILITY CHECK
    ==================================== */

    await sleep(2000);

    assert.equal(childExit, null);

    const finalHealth = await fetch(

      BASE_URL + "/healthz",

      {

        signal:
          AbortSignal.timeout(5000)

      }

    );

    assert.equal(

      finalHealth.status,

      200

    );

    assert.equal(

      (await finalHealth.text()).trim(),

      "OK"

    );

    pass("APPLICATION_REMAINS_HEALTHY");


    /* ====================================
       VERIFY APPLICATION SHUTDOWN
    ==================================== */

    await stopApplication();

    assert.ok(childExit);

    pass("APPLICATION_PROCESS_STOPPED");

if (SQL_AUTH_MODE) {

  assert.equal(

    forcedStop,

    false

  );

  assert.equal(

    childExit.code,

    0

  );

  assert.equal(

    await sqlLab.verifyRollback(sqlUrl),

    true

  );

  pass(

    "SQL_ALL_28_TABLES_EMPTY_AFTER_ROLLBACK"

  );

   if (SQL_PROFILE_MODE) {

  console.log(
    "\n[ACTUAL PROFILE MUTATION REPORT]"
  );

  console.log(JSON.stringify({

    version: VERSION,

    actualServerProfileMutationVerified: true,

    actualSocketIdentityVerified: true,

    sqlProfileFunctionExecuted: true,

    sqlProfileReadbackVerified: true,

    savepointReleaseVerified: true,

    sameSessionPeerSyncVerified: true,

    protectedAccountFieldsUnchanged: true,

    guestMutationRejected: true,

    staleSessionMutationRejected: true,

    outerTransactionRollbackVerified: true,

    remainingSyntheticAccounts: 0,

    durableCommitTestedInThisMode: false,

    productionCutover: false,

    status:
      "PASS_ACTUAL_PROFILE_MUTATION_SAVEPOINT"

  }, null, 2));

}

}
     
    assert.deepEqual(

      JSON.parse(

        fs.readFileSync(

          USERS_FILE,

          "utf8"

        )

      ),

      {}

    );

    pass("SYNTHETIC_ACCOUNT_DATABASE_UNCHANGED");


    /* ====================================
       FINAL REPORT
    ==================================== */

    console.log(

      "\n[APPLICATION BOOT REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      actualServerJsStarted: true,

      authority: "JSON",

      applicationHealthVerified: true,

      protectedRouteVerified: true,

      outboundGuardVerified: true,

      applicationLoopbackOnly: true,

      productionSecretsInherited: false,

      syntheticAccounts: 0,

      applicationProcessStopped: true,

      forcedStop,

      childExit,

      sqlRuntimeVerified: false,

sqlAuthenticationRuntimeVerified:

  SQL_AUTH_MODE,

       sqlSocketIdentityVerified:

  SQL_AUTH_MODE,

sqlLoginProfileVerified:

  SQL_AUTH_MODE,

       sqlAccountReadRuntimeVerified:

  SQL_AUTH_MODE,

sqlPrivateProfileVerified:

  SQL_AUTH_MODE,

sqlWalletPrivacyVerified:

  SQL_AUTH_MODE,

sqlAccountDirectoryVerified:

  SQL_AUTH_MODE,

sqlRelationshipSnapshotVerified:

  SQL_AUTH_MODE,

       
sqlSocketUidBindingVerified:

  SQL_AUTH_MODE,

sqlSocketTransport:

  SQL_AUTH_MODE

    ? "polling"

    : null,

sqlDatabaseTarget:

  SQL_AUTH_MODE

    ? "lsp_integration_v22"

    : null,

sqlFixtureRollbackVerified:

  SQL_AUTH_MODE,

sqlFinancialWriterEnabled:

  false,

      productionCutover: false,

      syntheticDataDirectoryRetained: true,

     status: SQL_AUTH_MODE

? "PASS_RENDER_SQL_ACCOUNT_READ_RUNTIME"

  : "PASS_RENDER_FULL_APPLICATION_BOOT"

    }, null, 2));

  } catch (error) {

    console.error(

      "[FULL APPLICATION BOOT FAIL]",

      error.code || error.name,

      error.message

    );

    console.error(

      "\n[APPLICATION LOG TAIL]\n" +

      logTail

    );

    process.exitCode = 1;

  } finally {

    await stopApplication();

    console.log(

      "[LAB DATA] Synthetic files retained."

    );

    console.log(

      "[LAB DATA] Redeploy LAB before rerun."

    );

  }

}


/* ==========================================
   ENTRYPOINT
========================================== */

if (process.argv[2] === "--child") {

  startProtectedApplication()

    .catch(error => {

      console.error(

        "[LAB CHILD BOOT FAILED]",

        error.code || error.name

      );

      process.exit(1);

    });

} else {

  runSmokeTest().catch(error => {

    console.error(

      "[APPLICATION BOOT FAIL]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}
