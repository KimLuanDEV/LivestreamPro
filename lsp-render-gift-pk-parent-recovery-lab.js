"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2A.1
   ACTUAL PARENT RECOVERY GATE

   PERSISTENT CRASH FENCE
   PINNED ZERO-MUTATION BOOT OVERLAY

   NO BUSINESS WRITER ACTIVATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.7D.2A.1";

const ROOT = "/var/lsp-recovery";

const RUNTIME_DIR = path.join(
  ROOT,
  "actual-parent-v22"
);

const MARKER = "controller-identity.json";

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const FOUNDATION =
  "lsp-render-gift-pk-runtime-controller-lab.js";

const ZERO_BOOT =
  "lsp-render-gift-pk-zero-boot-lab.js";

const PIN = Object.freeze({

  foundation:
    "dc429080df654baba6788bf97019f354fba3609e9a14a60fa8875074fbf1877f",

  zeroBoot:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  probeId:
    "4e6b0804-c9fb-4872-95a7-7bac862a708b",

  journal:
    "3ef73b992a85aca2a6b26ade2354760f239b6bdc5cbfcb5774489d13ecfbdd0f"

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");


/* ==========================================
   ISOLATION GUARD
========================================== */

function guard() {

  const required = {

    RENDER_SERVICE_NAME:
      "lsp-application-lab-v22",

    RENDER_SERVICE_TYPE:
      "worker",

    RENDER_GIT_BRANCH:
      "lsp-application-lab-v22",

    LSP_APPLICATION_LAB:
      "V22_RENDER_ISOLATED",

    LSP_WALLET_AUTHORITY:
      "JSON",

    LSP_RUNTIME_WRITER_ENABLED:
      "false",

    LSP_PG_REQUIRED_MANIFEST:
      "10"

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
    "LSP_ACCOUNT_CREATOR_PASSWORD",
    "LSP_AUTH_WRITER_PASSWORD",
    "LSP_PROFILE_WRITER_PASSWORD",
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
   VERIFIED SOURCE LOADER
========================================== */

function pinned(file, expected) {

  const raw = fs.readFileSync(

    path.join(__dirname, file)

  );

  assert.ok(raw.length > 0);

  assert.equal(

    hash(raw),

    expected,

    "SOURCE_CHANGED:" + file

  );

  return raw.toString("utf8");

}

function foundation() {

  pinned(
    FOUNDATION,
    PIN.foundation
  );

  return require(
    path.join(__dirname, FOUNDATION)
  );

}


/* ==========================================
   PERSISTENT MOUNT AUTHORITY
========================================== */

function verifyMount() {

  guard();

  const stat = fs.lstatSync(ROOT);

  assert.equal(stat.isDirectory(), true);
  assert.equal(stat.isSymbolicLink(), false);

  assert.equal(
    fs.realpathSync(ROOT),
    ROOT
  );

  const mounts = fs.readFileSync(

    "/proc/self/mountinfo",

    "utf8"

  ).trim().split("\n");

  assert.equal(

    mounts.filter(
      line => line.split(" ")[4] === ROOT
    ).length,

    1,

    "RECOVERY_PERSISTENT_MOUNT_MISSING"

  );

  assert.equal(

    mounts.some(

      line => line.split(" ")[4] ===
        "/opt/render/project/data"

    ),

    false,

    "APPLICATION_DATA_MOUNT_DENIED"

  );

}


/* ==========================================
   VERIFY PREVIOUS CRASH PROOF

   Preserve the original Phase A/B
   fixture permanently.
========================================== */

function verifyProof() {

  verifyMount();

  const directory = path.join(

    ROOT,

    "crash-fixture-" + PIN.probeId

  );

  const stat = fs.lstatSync(directory);

  assert.equal(stat.isDirectory(), true);

  assert.equal(

    fs.realpathSync(directory),

    directory

  );

  const file = path.join(

    directory,

    JOURNAL

  );

  const fileStat = fs.lstatSync(file);

  assert.equal(fileStat.isFile(), true);
  assert.equal(fileStat.isSymbolicLink(), false);

  const raw = fs.readFileSync(file);

  assert.equal(

    hash(raw),

    PIN.journal,

    "PERSISTENT_CRASH_PROOF_CHANGED"

  );

  const record =
    JSON.parse(raw.toString("utf8"));

  assert.equal(

    record.operationId,

    PIN.probeId

  );

  assert.equal(

    record.state,

    "RECONCILIATION_REQUIRED"

  );

  assert.equal(

    record.database,

    "lsp_financial_v22"

  );

  assert.equal(

    record.databaseUser,

    "lsp_restore_user"

  );

  return true;

}


/* ==========================================
   DURABLE FILE OPERATIONS
========================================== */

function syncDirectory(directory) {

  const fd = fs.openSync(directory, "r");

  try {

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}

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

  syncDirectory(path.dirname(file));

}

function identity() {

  return {

    version: VERSION,

    database: "lsp_financial_v22",

    databaseUser: "lsp_restore_user",

    lock: 30302222,

    recoveryProbeId: PIN.probeId,

    recoveryProofSha256: PIN.journal,

    foundationSha256: PIN.foundation,

    productionCutover: false

  };

}


/* ==========================================
   EXPLICIT ONE-TIME INITIALIZATION

   Never recreate a missing runtime gate
   automatically during application boot.
========================================== */

function initialize() {

  verifyProof();

  foundation();

  fs.mkdirSync(RUNTIME_DIR, {

    mode: 0o700

  });

  fs.chmodSync(RUNTIME_DIR, 0o700);

  syncDirectory(ROOT);

  writeExclusive(

    path.join(RUNTIME_DIR, MARKER),

    identity()

  );

  createRuntimeGate().assertClear();

  console.log(

    "[PARENT RECOVERY INIT]",

    JSON.stringify({

      version: VERSION,

      directory: RUNTIME_DIR,

      persistentProofVerified: true,

      runtimeGateInitialized: true,

      runtimeJournalPending: false,

      databaseConnected: false,

      productionCutover: false,

      status:
        "PASS_PARENT_RECOVERY_INITIALIZED"

    }, null, 2)

  );

}


/* ==========================================
   RECOVERY DIRECTORY IDENTITY
========================================== */

function verifyRuntimeDirectory() {

  verifyProof();

  const stat = fs.lstatSync(RUNTIME_DIR);

  assert.equal(stat.isDirectory(), true);
  assert.equal(stat.isSymbolicLink(), false);

  assert.equal(

    fs.realpathSync(RUNTIME_DIR),

    RUNTIME_DIR

  );

  assert.equal(stat.mode & 0o077, 0);

  const markerFile = path.join(

    RUNTIME_DIR,

    MARKER

  );

  const markerStat =
    fs.lstatSync(markerFile);

  assert.equal(markerStat.isFile(), true);

  assert.equal(
    markerStat.isSymbolicLink(),
    false
  );

  const marker = JSON.parse(

    fs.readFileSync(markerFile, "utf8")

  );

  assert.deepEqual(

    marker,

    identity(),

    "RECOVERY_CONTROLLER_IDENTITY_CHANGED"

  );

  return stat;

}


/* ==========================================
   PARENT MUTATION FENCE

   No business method is exposed.

   Future mutation coordinators must:

   1. Verify exclusive parent lock.
   2. Persist reconciliation journal.
   3. Verify parent lock again.
   4. Only then grant mutation authority.

   This version does not send such a
   grant to the application.
========================================== */

function createFence({

  directory,

  verifyDirectory

}) {

  const original = verifyDirectory();

  const gate = foundation()
    .createRecoveryGate(directory);

  function assertClear() {

    guard();

    const current =
      verifyDirectory();

    assert.equal(
      current.dev,
      original.dev
    );

    assert.equal(
      current.ino,
      original.ino
    );

    return gate.assertClear();

  }

  async function prepareMutation({

    stage,

    operationId,

    verifyLock

  }) {

    assert.equal(

      typeof verifyLock,

      "function"

    );

    assertClear();

    assert.equal(

      await verifyLock(),

      true,

      "MUTATION_PARENT_LOCK_REQUIRED"

    );

    assertClear();

    /*
     * Exclusive file creation and fsync.
     * No database transaction starts here.
     */

    const record = gate.arm(

      stage,

      operationId

    );

    /*
     * If lock verification fails here,
     * the persistent fence remains armed.
     */

    assert.equal(

      await verifyLock(),

      true,

      "MUTATION_PARENT_LOCK_LOST"

    );

    return Object.freeze({

      operationId,

      journalSha256: hash(

        fs.readFileSync(

          path.join(directory, JOURNAL)

        )

      ),

      state: record.state,

      journalDurable: true

    });

  }

  return Object.freeze({

    assertClear,

    prepareMutation

  });

}

function createRuntimeGate() {

  return createFence({

    directory: RUNTIME_DIR,

    verifyDirectory:
      verifyRuntimeDirectory

  });

}


/* ==========================================
   EXACT PARENT CONTROLLER OVERLAY

   Do not change the pinned original
   Zero-Mutation Boot file.
========================================== */

function once(source, before, after) {

  assert.equal(

    source.split(before).length - 1,

    1,

    "OVERLAY_MISMATCH:" +
      before.slice(0, 100)

  );

  return source.replace(

    before,

    () => after

  );

}

function buildOverlay() {

  let source = pinned(

    ZERO_BOOT,

    PIN.zeroBoot

  );

  source = once(

    source,

    "async function runParent(rawUrl) {",

    `async function runParent(rawUrl) {

  const recovery =
    module.recovery.createRuntimeGate();

  recovery.assertClear();

  console.log(
    "[PARENT RECOVERY GATE]",
    "BOOT_FENCE_CLEAR PASS"
  );`

  );

  /*
   * Guard every parent lock verification
   * during this read-only boot.
   */

  source = once(

    source,

    "  async function verifyLock() {",

    `  async function verifyLock() {

    recovery.assertClear();`

  );

  source = once(

    source,

    '    pass("PARENT_EXCLUSIVE_LOCK_ACQUIRED");',

    `    pass("PARENT_EXCLUSIVE_LOCK_ACQUIRED");

    recovery.assertClear();

    console.log(
      "[PARENT RECOVERY GATE]",
      "EXCLUSIVE_LOCK_AND_FENCE_CLEAR PASS"
    );`

  );

  /*
   * The child receives only the existing
   * zero-boot configuration.
   *
   * No mutation grant is added.
   */

  source = once(

    source,

    '        persistentDeploymentJournalVerified:\n          false,',

    `        persistentDeploymentJournalVerified:
          true,

        parentRecoveryGateAttached:
          true,

        mutationGrantIssued:
          false,`

  );

  vm.compileFunction(source, [

    "require",
    "module",
    "exports",
    "__filename",
    "__dirname"

  ]);

  return source;

}


/* ==========================================
   OFFLINE PARENT FENCE REGRESSION
========================================== */

async function check() {

  verifyProof();

  const actual =
    createRuntimeGate();

  actual.assertClear();

  console.log(

    "[PARENT RECOVERY CHECK]",

    "ACTUAL_RUNTIME_GATE_CLEAR PASS"

  );

  const overlay = buildOverlay();

  console.log(

    "[PARENT RECOVERY CHECK]",

    "PINNED_PARENT_OVERLAY_SYNTAX PASS"

  );

  /*
   * Use a separate permanent test fixture.
   * Never arm the real runtime journal
   * during an offline regression.
   */

  const directory = fs.mkdtempSync(

    path.join(

      ROOT,

      "parent-fence-fixture-"

    )

  );

  fs.chmodSync(directory, 0o700);

  syncDirectory(ROOT);

  function verifyFixtureDirectory() {

    verifyMount();

    const stat = fs.lstatSync(directory);

    assert.equal(stat.isDirectory(), true);
    assert.equal(stat.isSymbolicLink(), false);

    assert.equal(

      fs.realpathSync(directory),

      directory

    );

    return stat;

  }

  const fixture = createFence({

    directory,

    verifyDirectory:
      verifyFixtureDirectory

  });

  const operationId =
    crypto.randomUUID();

  await assert.rejects(

    () => fixture.prepareMutation({

      stage: "auth",

      operationId,

      async verifyLock() {

        return false;

      }

    }),

    /MUTATION_PARENT_LOCK_REQUIRED/

  );

  fixture.assertClear();

  assert.equal(

    fs.existsSync(

      path.join(directory, JOURNAL)

    ),

    false

  );

  console.log(

    "[PARENT RECOVERY CHECK]",

    "MISSING_LOCK_DENIES_PREPARATION PASS"

  );

  let lockChecks = 0;

  const prepared =
    await fixture.prepareMutation({

      stage: "auth",

      operationId,

      async verifyLock() {

        lockChecks++;

        if (lockChecks === 2) {

          assert.ok(

            fs.existsSync(

              path.join(directory, JOURNAL)

            )

          );

        }

        return true;

      }

    });

  assert.equal(lockChecks, 2);

  assert.equal(
    prepared.journalDurable,
    true
  );

  console.log(

    "[PARENT RECOVERY CHECK]",

    "JOURNAL_PRECEDES_MUTATION_GRANT PASS"

  );

  const reopened = createFence({

    directory,

    verifyDirectory:
      verifyFixtureDirectory

  });

  assert.throws(

    () => reopened.assertClear(),

    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

  );

  await assert.rejects(

    () => reopened.prepareMutation({

      stage: "auth",

      operationId: crypto.randomUUID(),

      async verifyLock() {

        return true;

      }

    }),

    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

  );

  console.log(

    "[PARENT RECOVERY CHECK]",

    "PENDING_JOURNAL_BLOCKS_NEXT_OPERATION PASS"

  );

  /*
   * Independently test loss of the parent
   * lock after journal persistence.
   */

  const lostDirectory = fs.mkdtempSync(

    path.join(ROOT, "parent-lock-loss-")

  );

  fs.chmodSync(lostDirectory, 0o700);

  syncDirectory(ROOT);

  const lostFence = createFence({

    directory: lostDirectory,

    verifyDirectory() {

      verifyMount();

      assert.equal(

        fs.realpathSync(lostDirectory),

        lostDirectory

      );

      return fs.lstatSync(lostDirectory);

    }

  });

  let lostChecks = 0;

  await assert.rejects(

    () => lostFence.prepareMutation({

      stage: "auth",

      operationId: crypto.randomUUID(),

      async verifyLock() {

        lostChecks++;

        return lostChecks === 1;

      }

    }),

    /MUTATION_PARENT_LOCK_LOST/

  );

  assert.throws(

    () => lostFence.assertClear(),

    /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

  );

  console.log(

    "[PARENT RECOVERY CHECK]",

    "LOCK_LOSS_RETAINS_RECOVERY_FENCE PASS"

  );

  actual.assertClear();

  console.log(

    "[PARENT RECOVERY CHECK]",

    "ACTUAL_RUNTIME_JOURNAL_UNARMED PASS"

  );

  console.log(

    "\n[PARENT RECOVERY PREFLIGHT REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: 7,

      checksExpected: 7,

      overlaySha256: hash(overlay),

      persistentProofVerified: true,

      parentOverlayVerified: true,

      journalBeforeGrantVerified: true,

      lockLossFenceVerified: true,

      duplicatePreparationDenied: true,

      actualRuntimeJournalPending: false,

      actualParentBootVerified: false,

      mutationGrantIssued: false,

      databaseConnected: false,

      realBusinessCommitCount: 0,

      productionCutover: false,

      status:
        "PASS_PARENT_RECOVERY_PREFLIGHT"

    }, null, 2)

  );

}


/* ==========================================
   EXECUTE VERIFIED ZERO-BOOT OVERLAY

   The child process uses this wrapper
   again through __filename.

   Original application and database
   sources remain unchanged.
========================================== */

function runOverlay() {

  const code = buildOverlay();

  const loaded = new Module(

    __filename,

    module

  );

  loaded.filename = __filename;

  loaded.paths = module.paths.slice();

  loaded.recovery = Object.freeze({

    createRuntimeGate

  });

  loaded._compile(code, __filename);

  loaded.loaded = true;

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  if (mode === "--gate-init") {

    guard();

    return initialize();

  }

  if (mode === "--gate-check") {

    guard();

    return check();

  }

  assert.ok(

    ["--check", "--boot", "--child"]
      .includes(mode),

    "INVALID_MODE"

  );

  return runOverlay();

}

main().catch(error => {

  console.error(

    "[PARENT RECOVERY FAILED]",

    error.code || error.name

  );

  process.exitCode = 1;

});