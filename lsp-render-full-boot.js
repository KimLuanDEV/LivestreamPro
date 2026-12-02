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

const VERSION = "V22.0D.3A.2";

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

function startProtectedApplication() {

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

  require("./server.js");

}


/* ==========================================
   MAIN TEST COORDINATOR
========================================== */

async function runSmokeTest() {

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
      stdio: "inherit"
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

    "1b33a0b32ef39c5b2a34caace59b9644ef1ec459fa2fc3b1baec4efe3ee86a74",

    "APPLICATION_SOURCE_CHANGED"

  );

  pass("APPLICATION_SOURCE_VERIFIED");


  /* ======================================
     CLEAN APPLICATION ENVIRONMENT
  ====================================== */

  const vapid = require("web-push")
    .generateVAPIDKeys();

  const childEnv = {

    PATH: process.env.PATH,

    HOME: "/tmp",

    NODE_ENV: "production",

    PORT: String(PORT),

    LSP_FULL_BOOT_CHILD:
      "V22_RENDER_SYNTHETIC_ONLY",

    LSP_WALLET_AUTHORITY:
      "JSON",

    LSP_RUNTIME_WRITER_ENABLED:
      "false",

    LSP_MAINTENANCE:
      "false",

    LSP_PROFILE_SQL_READ_ENABLED:
      "false",

    LSP_PROFILE_SQL_WRITER_ENABLED:
      "false",

    LSP_AUTH_SQL_ENABLED:
      "false",

    LSP_AUTH_SQL_WRITER_ENABLED:
      "false",

    LSP_ACCOUNT_SQL_REGISTRATION_ENABLED:
      "false",

    LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED:
      "false",

    LSP_ACCOUNT_CLOSURE_SQL_ENABLED:
      "false",

    LSP_SOCIAL_SQL_ENABLED:
      "false",

    LSP_CONTENT_SQL_ENABLED:
      "false",

    LSP_BANK_SQL_ENABLED:
      "false",

    LSP_MARKET_SQL_ENABLED:
      "false",

    LSP_SPIRIT_SQL_ENABLED:
      "false",

    LSP_DTP_SQL_ENABLED:
      "false",

    LSP_PK_SQL_RUNTIME_ENABLED:
      "false",

    LSP_WHEEL8_ARCHIVE_READ_ENABLED:
      "false",

    LSP_RUNTIME_SHADOW_ENABLED:
      "false",

    LSP_RUNTIME_WALLET_SHADOW_ENABLED:
      "false",

    LSP_PG_BACKUP_ENABLED:
      "false",

    LSP_R2_BACKUP_ENABLED:
      "false",

    LSP_LEGACY_GAMES_DISABLED:
      "true",

    LSP_EDGE_REQUIRED:
      "false",

    LSP_PUBLIC_URL:
      LAB_ORIGIN,

    LSP_ALLOWED_ORIGINS:
      LAB_ORIGIN,

    SPIRIT_SESSION_SECRET:
      secret(),

    MH_SESSION_SECRET:
      secret(),

    LSP_ADMIN_PASSWORD:
      secret(),

    WHEEL8_ADMIN_PASSWORD:
      secret(),

    DTP_ADMIN_PASSWORD:
      secret(),

    VAPID_PUBLIC:
      vapid.publicKey,

    VAPID_PRIVATE:
      vapid.privateKey,

    SEPAY_PG_MODE:
      "sandbox",

    AWS_EC2_METADATA_DISABLED:
      "true"

  };

  assert.equal(

    Object.hasOwn(
      childEnv,
      "LSP_DATABASE_URL"
    ),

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

      productionCutover: false,

      syntheticDataDirectoryRetained: true,

      status:
        "PASS_RENDER_FULL_APPLICATION_BOOT"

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

  startProtectedApplication();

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
