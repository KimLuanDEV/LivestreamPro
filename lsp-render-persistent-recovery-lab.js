"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2A
   PERSISTENT RECOVERY JOURNAL

   REAL SIGKILL
   CROSS-DEPLOYMENT VERIFICATION

   NO DATABASE CONNECTION
   NO APPLICATION BOOT
   NO FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");

const { spawnSync } =
  require("node:child_process");

const VERSION = "V22.0D.3B.7D.2A";

const ROOT = "/var/lsp-recovery";

const FOUNDATION =
  "lsp-render-gift-pk-runtime-controller-lab.js";

const FOUNDATION_PIN =
  "dc429080df654baba6788bf97019f354fba3609e9a14a60fa8875074fbf1877f";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const validId = value =>
  typeof value === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
    .test(value);


/* ==========================================
   STRICT ISOLATION
========================================== */

function guard() {

  const required = {

    RENDER_SERVICE_NAME:
      "lsp-application-lab-v22",

    RENDER_SERVICE_TYPE: "worker",

    RENDER_GIT_BRANCH:
      "lsp-application-lab-v22",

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

}


/* ==========================================
   VERIFY ACTUAL MOUNT
========================================== */

function verifyMount() {

  guard();

  const stat = fs.lstatSync(ROOT);

  assert.equal(stat.isDirectory(), true);

  assert.equal(
    stat.isSymbolicLink(),
    false
  );

  assert.equal(
    fs.realpathSync(ROOT),
    ROOT
  );

  const mounts = fs.readFileSync(

    "/proc/self/mountinfo",

    "utf8"

  ).trim().split("\n");

  const matching = mounts.filter(line => {

    const fields = line.split(" ");

    return fields[4] === ROOT;

  });

  assert.equal(

    matching.length,

    1,

    "DEDICATED_RECOVERY_MOUNT_REQUIRED"

  );

  const dataMounted = mounts.some(line => {

    const fields = line.split(" ");

    return fields[4] ===
      "/opt/render/project/data";

  });

  assert.equal(

    dataMounted,

    false,

    "APPLICATION_DATA_MOUNT_DENIED"

  );

  console.log(

    "[RECOVERY CHECK]",

    "DEDICATED_MOUNT_VERIFIED PASS"

  );

}


/* ==========================================
   PINNED RECOVERY FOUNDATION
========================================== */

function loadFoundation() {

  const filename =
    path.join(__dirname, FOUNDATION);

  const raw =
    fs.readFileSync(filename);

  assert.ok(raw.length > 0);

  assert.equal(

    hash(raw),

    FOUNDATION_PIN,

    "FOUNDATION_CHANGED"

  );

  const foundation = require(filename);

  assert.equal(

    typeof foundation.createRecoveryGate,

    "function"

  );

  return foundation;

}


/* ==========================================
   DURABLE FIXTURE STORAGE
========================================== */

function writeExclusive(file, value) {

  const fd = fs.openSync(

    file,

    "wx",

    0o600

  );

  try {

    fs.writeFileSync(

      fd,

      JSON.stringify(value, null, 2),

      "utf8"

    );

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  const dir = fs.openSync(

    path.dirname(file),

    "r"

  );

  try {

    fs.fsyncSync(dir);

  } finally {

    fs.closeSync(dir);

  }

}

function fixtureDirectory(id) {

  assert.ok(validId(id));

  const directory = path.join(

    ROOT,

    "crash-fixture-" + id

  );

  const stat = fs.lstatSync(directory);

  assert.equal(stat.isDirectory(), true);

  assert.equal(
    stat.isSymbolicLink(),
    false
  );

  assert.equal(

    fs.realpathSync(directory),

    directory

  );

  assert.equal(stat.mode & 0o077, 0);

  return directory;

}

function journalFile(directory) {

  return path.join(

    directory,

    "gift-pk-reconciliation-required.json"

  );

}


/* ==========================================
   CHILD CRASH FIXTURE
========================================== */

function crashFixture(id) {

  verifyMount();

  const directory =
    fixtureDirectory(id);

  const foundation =
    loadFoundation();

  const gate =
    foundation.createRecoveryGate(

      directory

    );

  assert.equal(gate.assertClear(), true);

  /*
   * Simulate an outstanding transaction.
   * No actual SQL transaction is started.
   */

  gate.arm("gift", id);

  assert.ok(

    fs.existsSync(

      journalFile(directory)

    )

  );

  /*
   * Kill only this dedicated test child.
   * The journal must already be durable.
   */

  process.kill(

    process.pid,

    "SIGKILL"

  );

  throw new Error(

    "SIGKILL_DID_NOT_TERMINATE_PROCESS"

  );

}


/* ==========================================
   VERIFY RECOVERY FENCE
========================================== */

function verifyFence(id, expectedHash) {

  const directory =
    fixtureDirectory(id);

  const foundation =
    loadFoundation();

  const file =
    journalFile(directory);

  const stat = fs.lstatSync(file);

  assert.equal(stat.isFile(), true);

  assert.equal(stat.isSymbolicLink(), false);

  assert.equal(stat.mode & 0o077, 0);

  const raw = fs.readFileSync(file);

  if (expectedHash !== undefined) {

    assert.equal(

      hash(raw),

      expectedHash,

      "PERSISTENT_JOURNAL_CHANGED"

    );

  }

  const record = JSON.parse(

    raw.toString("utf8")

  );

  assert.equal(

    record.state,

    "RECONCILIATION_REQUIRED"

  );

  assert.equal(record.operationId, id);

  assert.equal(

    record.database,

    "lsp_financial_v22"

  );

  assert.equal(

    record.databaseUser,

    "lsp_restore_user"

  );

  const gate =
    foundation.createRecoveryGate(

      directory

    );

  assert.throws(

    () => gate.assertClear(),

    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

  );

  assert.throws(

    () => gate.arm(

      "gift",

      crypto.randomUUID()

    ),

    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

  );

  assert.equal(

    hash(fs.readFileSync(file)),

    hash(raw)

  );

  return hash(raw);

}


/* ==========================================
   PHASE A — ARM AND CRASH
========================================== */

function arm() {

  verifyMount();

  loadFoundation();

  const id = crypto.randomUUID();

  const directory = path.join(

    ROOT,

    "crash-fixture-" + id

  );

  fs.mkdirSync(directory, {

    mode: 0o700

  });

  const rootFd = fs.openSync(ROOT, "r");

  try {

    fs.fsyncSync(rootFd);

  } finally {

    fs.closeSync(rootFd);

  }

  writeExclusive(

    path.join(directory, "deployment.json"),

    {

      probeId: id,

      hostname: os.hostname(),

      createdAt:
        new Date().toISOString()

    }

  );

  const child = spawnSync(

    process.execPath,

    [

      __filename,

      "--crash-fixture",

      id

    ],

    {

      stdio: "inherit",

      timeout: 15000,

      shell: false

    }

  );

  if (child.error) throw child.error;

  assert.equal(

    child.signal,

    "SIGKILL",

    "ACTUAL_SIGKILL_NOT_VERIFIED"

  );

  console.log(

    "[RECOVERY CHECK]",

    "ACTUAL_CHILD_SIGKILL PASS"

  );

  const fingerprint =
    verifyFence(id);

  console.log(

    "[RECOVERY CHECK]",

    "POST_CRASH_RESTART_BLOCKED PASS"

  );

  console.log(

    "\n[PERSISTENT RECOVERY ARM REPORT]",

    JSON.stringify({

      version: VERSION,

      probeId: id,

      journalSha256: fingerprint,

      hostname: os.hostname(),

      actualSigkillVerified: true,

      recoveryFenceVerified: true,

      crossDeploymentVerified: false,

      databaseConnected: false,

      realBusinessCommitCount: 0,

      productionCutover: false,

      status:
        "PASS_RECOVERY_JOURNAL_ARMED"

    }, null, 2)

  );

}


/* ==========================================
   PHASE B — VERIFY AFTER REDEPLOY
========================================== */

function verify(id, expectedHash) {

  verifyMount();

  assert.ok(validId(id));

  assert.match(

    expectedHash,

    /^[a-f0-9]{64}$/

  );

  const directory =
    fixtureDirectory(id);

  const previous = JSON.parse(

    fs.readFileSync(

      path.join(

        directory,

        "deployment.json"

      ),

      "utf8"

    )

  );

  assert.equal(previous.probeId, id);

  const fingerprint = verifyFence(

    id,

    expectedHash

  );

  const currentHostname =
    os.hostname();

  const differentInstance =

    previous.hostname !== currentHostname;

  assert.equal(

    differentInstance,

    true,

    "NEW_RENDER_INSTANCE_NOT_VERIFIED"

  );

  console.log(

    "[RECOVERY CHECK]",

    "CROSS_DEPLOYMENT_JOURNAL_INTACT PASS"

  );

  console.log(

    "[RECOVERY CHECK]",

    "AUTOMATIC_RETRY_DENIED PASS"

  );

  console.log(

    "\n[PERSISTENT RECOVERY REPORT]",

    JSON.stringify({

      version: VERSION,

      probeId: id,

      journalSha256: fingerprint,

      dedicatedMountVerified: true,

      previousHostname:
        previous.hostname,

      currentHostname,

      differentInstance,

      persistentDeploymentJournalVerified:
        true,

      recoveryFenceVerified: true,

      automaticRetryAllowed: false,

      journalDeleted: false,

      databaseConnected: false,

      applicationStarted: false,

      financialMutationCount: 0,

      authMutationCount: 0,

      realBusinessCommitCount: 0,

      productionCutover: false,

      status:
        "PASS_PERSISTENT_RECOVERY_CRASH_FENCE"

    }, null, 2)

  );

}


/* ==========================================
   ENTRYPOINT
========================================== */

try {

  guard();

  const mode = process.argv[2];

  if (mode === "--arm") {

    arm();

  } else if (mode === "--verify") {

    verify(

      process.argv[3],

      process.argv[4]

    );

  } else if (mode === "--crash-fixture") {

    crashFixture(

      process.argv[3]

    );

  } else {

    throw new Error("INVALID_MODE");

  }

} catch (error) {

  console.error(

    "[PERSISTENT RECOVERY FAILED]",

    error.code || error.name,

    error.message

  );

  process.exitCode = 1;

}