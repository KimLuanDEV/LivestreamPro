"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE

   V22.0D.3A.1
   RENDER APPLICATION LAB SETUP

   BACKGROUND WORKER ONLY
   SYNTHETIC ENVIRONMENT ONLY

   NO PRODUCTION DATABASE
   NO APPLICATION STARTUP
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const VERSION = "V22.0D.3A.1";

const SERVICE_NAME =
  "lsp-application-lab-v22";

const BRANCH_NAME =
  "lsp-application-lab-v22";

const DATA_DIR =
  "/opt/render/project/data";

const checks = [];


function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   RENDER SERVICE ISOLATION
========================================== */

function verifyService() {

  assert.equal(
    process.env.RENDER,
    "true",
    "RENDER_ENVIRONMENT_REQUIRED"
  );

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    SERVICE_NAME,
    "WRONG_RENDER_SERVICE"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker",
    "BACKGROUND_WORKER_REQUIRED"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    BRANCH_NAME,
    "WRONG_GIT_BRANCH"
  );

  assert.equal(
    process.env.LSP_APPLICATION_LAB,
    "V22_RENDER_ISOLATED",
    "APPLICATION_LAB_REQUIRED"
  );

  assert.ok(
    process.env.RENDER_SERVICE_ID,
    "RENDER_SERVICE_ID_REQUIRED"
  );

  assert.equal(
    process.env.RENDER_EXTERNAL_URL || "",
    "",
    "PUBLIC_SERVICE_NOT_ALLOWED"
  );

  pass("DEDICATED_RENDER_WORKER");

  pass("DEDICATED_GIT_BRANCH");

  pass("APPLICATION_LAB_MARKER");

  pass("NO_PUBLIC_APPLICATION_URL");

}


/* ==========================================
   REJECT PRODUCTION ENVIRONMENT VARIABLES
========================================== */

function verifyEnvironment() {

  const blocked = Object.keys(
    process.env
  ).filter(key => {

    if (key === "LSP_APPLICATION_LAB") {

      return false;

    }

    return /^(LSP_|R2_|LIVEKIT_|SEPAY_|SPIRIT_|MH_|VAPID_|YOUTUBE|DTP_|WHEEL8_|AWS_|PGHOST$|PGPORT$|PGUSER$|PGPASSWORD$|PGDATABASE$|DATABASE_URL$|RESTORE_URL$)/i
      .test(key);

  });

  if (blocked.length > 0) {

    // Print variable names only.
    // Never print secret values.

    console.error(
      "[BLOCKED ENVIRONMENT KEYS]",
      blocked.sort().join(", ")
    );

    throw new Error(
      "PRODUCTION_ENVIRONMENT_REJECTED"
    );

  }

  pass("NO_PRODUCTION_ENVIRONMENT_KEYS");

}


/* ==========================================
   VERIFY PROJECT SOURCE
========================================== */

function verifySource() {

  const required = [

    "server.js",

    "package.json",

    "package-lock.json",

    "security-auth.js",

    "lsp-database.js",

    "lsp-auth-runtime.js",

    "lsp-wallet-authority.js",

    "lsp-runtime-transaction.js"

  ];

  for (const file of required) {

    assert.ok(

      fs.existsSync(
        path.join(__dirname, file)
      ),

      "MISSING_SOURCE_FILE:" + file

    );

  }

  assert.ok(

    fs.statSync(
      path.join(__dirname, "public")
    ).isDirectory(),

    "PUBLIC_DIRECTORY_REQUIRED"

  );

  const sourceHash = crypto

    .createHash("sha256")

    .update(

      fs.readFileSync(
        path.join(__dirname, "server.js")
      )

    )

    .digest("hex");

  pass("APPLICATION_SOURCE_AVAILABLE");

  return sourceHash;

}


/* ==========================================
   VERIFY SEPARATE DATA DIRECTORY
========================================== */

function verifyDataDirectory() {

  if (!fs.existsSync(DATA_DIR)) {

    fs.mkdirSync(DATA_DIR, {

      recursive: true,

      mode: 0o700

    });

  }

  assert.equal(

    fs.realpathSync(DATA_DIR),

    DATA_DIR,

    "UNSAFE_DATA_DIRECTORY"

  );

  assert.ok(

    fs.statSync(DATA_DIR).isDirectory(),

    "DATA_DIRECTORY_REQUIRED"

  );

  const existing = fs.readdirSync(DATA_DIR);

  assert.equal(

    existing.length,

    0,

    "LAB_DATA_DIRECTORY_NOT_EMPTY"

  );

  pass("EMPTY_LAB_DATA_DIRECTORY");

  /* Reject a direct persistent mount
     at or below the lab data directory. */

  const mountInfo = fs.readFileSync(

    "/proc/self/mountinfo",

    "utf8"

  );

  const mounts = mountInfo

    .split("\n")

    .filter(Boolean)

    .map(line => line.split(" ")[4]);

  const dataMounts = mounts.filter(

    mount =>

      mount === DATA_DIR ||

      mount.startsWith(DATA_DIR + "/")

  );

  assert.equal(

    dataMounts.length,

    0,

    "UNEXPECTED_DATA_MOUNT"

  );

  pass("NO_DIRECT_PERSISTENT_DATA_MOUNT");

}


/* ==========================================
   SYNTHETIC FILESYSTEM WRITE TEST
========================================== */

function verifyFilesystemWrite() {

  const directory = fs.mkdtempSync(

    path.join(DATA_DIR, "lsp-probe-")

  );

  const file = path.join(

    directory,

    "probe.txt"

  );

  const content = crypto

    .randomBytes(32)

    .toString("hex");

  try {

    fs.writeFileSync(file, content, {

      flag: "wx",

      mode: 0o600

    });

    assert.equal(

      fs.readFileSync(file, "utf8"),

      content

    );

    pass("SYNTHETIC_FILESYSTEM_READ_WRITE");

  } finally {

    if (fs.existsSync(file)) {

      fs.unlinkSync(file);

    }

    fs.rmdirSync(directory);

  }

  assert.deepEqual(

    fs.readdirSync(DATA_DIR),

    []

  );

  pass("SYNTHETIC_FILESYSTEM_CLEANUP");

}


/* ==========================================
   MAIN SETUP
========================================== */

function main() {

  verifyService();

  verifyEnvironment();

  const sourceHash = verifySource();

  verifyDataDirectory();

  verifyFilesystemWrite();

  console.log(JSON.stringify({

    version: VERSION,

    checksPassed: checks.length,

    serviceName: SERVICE_NAME,

    serviceType: "worker",

    gitBranch: BRANCH_NAME,

    nodeVersion: process.version,

    sourceSha256: sourceHash,

    dataDirectory: DATA_DIR,

    dataDirectoryEmpty: true,

    productionEnvironmentKeys: 0,

    publicApplicationUrl: false,

    databaseConnectionsCreated: 0,

    applicationServerStarted: false,

    productionCutover: false,

    status: "PASS_RENDER_APPLICATION_LAB_SETUP"

  }, null, 2));

  /* --verify runs the checks and exits. */

  if (process.argv.includes("--verify")) {

    return;

  }

  console.log(
    "[APPLICATION LAB] SAFE IDLE MODE"
  );

  console.log(
    "[APPLICATION LAB] READY FOR SHELL TESTING"
  );

  /* Keep the Background Worker running.
     Do not start server.js. */

  const idle = setInterval(() => {}, 60000);

  function shutdown() {

    clearInterval(idle);

    process.exit(0);

  }

  process.once("SIGTERM", shutdown);

  process.once("SIGINT", shutdown);

}


try {

  main();

} catch (error) {

  console.error(

    "[APPLICATION LAB SETUP FAIL]",

    error.code || error.name,

    error.message

  );

  process.exitCode = 1;

}
