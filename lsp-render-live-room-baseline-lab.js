"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.1

   ACTUAL LIVE ROOM RUNTIME BASELINE
   SOURCE INVENTORY & ADAPTER PREFLIGHT

   NO APPLICATION BOOT
   NO BUSINESS MUTATION
   NO EVIDENCE MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.1";

const BRANCH = "lsp-application-lab-v22";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const ROOT = "/var/lsp-recovery";

const CONTROLLER = path.join(
  ROOT, "actual-parent-v22"
);

const AUTH = path.join(
  ROOT,
  "actual-auth-commit-c3abf33c-a0a5-47fe-882a-84f862950208"
);

const REGISTRATION = path.join(
  ROOT, "actual-registration-bmWrU3"
);

const USERS =
  "/opt/render/project/data/users.json";

const ZERO =
  "lsp-render-gift-pk-zero-boot-lab.js";

const MANIFEST_SHA =
  "c94a0f2086c4261b74fa9d7b9d7ef60fe8571c95ab6e7ea2fdf94403ac47e17c";

const SNAPSHOT_SHA =
  "202d1a2c2467aac2f9b989c6158f3557386b6cab3dd019e6506022507196b0fa";

const REGISTRATION_SHA =
  "e1bf340540a722814a1b2807b86da3b0ede20b6946682c511d8d07fe69f61e52";

const JOURNAL_SHA =
  "5ac292f0c9c6e53eb5e90a48ac813d524e51c14008d2fe29d8dc32c3d33890b4";

const SOURCE_PINS = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-auth-actual-gate-transition-lab.js":
    "0ee6197ceaaa6aa854a17655f4457aa3dbf1326f36b2e454834b8709b7526eba",

  "lsp-render-gift-pk-application-bridge-lab.js":
    "83eb61fe50d3718bf7d5f70667be609d686e948b02e45e5480a6619cc0ae1475",

  "lsp-render-gift-pk-runtime-controller-lab.js":
    "dc429080df654baba6788bf97019f354fba3609e9a14a60fa8875074fbf1877f",

  [ZERO]:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62"

});

const EVIDENCE_PINS = Object.freeze({

  "auth-commit-receipt.json":
    "93523d820f34306eac6b028e1fcf7053d88478818ffb2d0a16ddef62745d7a9e",

  "auth-recovery-verification.json":
    "8818f618f06209b71118919d55c0ad5433b4082b18cd1cf815073333f97cfe9a",

  "auth-gate-transition-intent.json":
    "ddceaa6d49ca3876daa8dc98e7a3b2d4b9f728034ee1d71354f1239b68c2f739",

  "auth-gate-release-authorization.json":
    "99a1d259ae3b36b32376ac080c1be82c28a60e5996ffe40a02d1fa2122bd57b5",

  "auth-gate-clear-receipt.json":
    "291578e841b6b29076dad3fc1cbc94f9245c69e510c9399a75f6fc05c5ec5161",

  "auth-journal-archived.json":
    JOURNAL_SHA,

  "auth-journal-preserved.json":
    JOURNAL_SHA

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const digest = value =>
  hash(JSON.stringify(value));

const checks = [];

let phase = "START";

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[LIVE ROOM BASELINE]",
    name,
    "PASS"
  );

}

function requireCondition(ok, code) {

  if (!ok) {
    throw Object.assign(
      new Error(code),
      { code }
    );
  }

}


/* ==========================================
   ISOLATED WORKER GUARD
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

    LSP_PG_REQUIRED_MANIFEST: "10",

    LAB_ADMIN_TOPUP_REPO_SHA:
      "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

    LAB_AGENT_HTTP_SHA:
      "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

    LAB_AGENT_REALTIME_SHA:
      "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

  };

  for (const [key, value] of Object.entries(required)) {

    requireCondition(
      process.env[key] === value,
      "UNSAFE_ENV_" + key
    );

  }

  requireCondition(
    process.cwd() === "/opt/render/project/src",
    "UNSAFE_WORKING_DIRECTORY"
  );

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

    requireCondition(
      process.env[key] === undefined,
      "UNSAFE_SECRET_" + key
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

    requireCondition(
      process.env[key] !== "true",
      "UNSAFE_WRITER_" + key
    );

  }

}


/* ==========================================
   PRIVATE EVIDENCE READER

   READ ONLY
   NO SYMLINK
   NO OVERWRITE
========================================== */

function privateDirectory(dir) {

  const stat = fs.lstatSync(dir);

  assert.ok(stat.isDirectory());
  assert.equal(stat.isSymbolicLink(), false);
  assert.equal(fs.realpathSync(dir), dir);
  assert.equal(stat.mode & 0o077, 0);

  return {
    dev: stat.dev,
    ino: stat.ino
  };

}

function privateRead(dir, name) {

  privateDirectory(dir);

  assert.match(name, /^[a-zA-Z0-9._-]+$/);

  assert.notEqual(name, ".");
  assert.notEqual(name, "..");

  const fd = fs.openSync(

    path.join(dir, name),

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW

  );

  try {

    const stat = fs.fstatSync(fd);

    assert.ok(stat.isFile());
    assert.equal(stat.mode & 0o077, 0);

    return fs.readFileSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}

function assertAbsent(filename) {

  try {

    fs.lstatSync(filename);

  } catch (error) {

    if (error.code === "ENOENT") {
      return;
    }

    throw error;

  }

  requireCondition(
    false,
    "UNEXPECTED_EXISTING_ARTIFACT"
  );

}


/* ==========================================
   COMPLETED GATE EVIDENCE
========================================== */

function verifyEvidence() {

  phase = "COMPLETED_AUTH_GATE_EVIDENCE";

  const controllerIdentity =
    privateDirectory(CONTROLLER);

  const authIdentity =
    privateDirectory(AUTH);

  const registrationIdentity =
    privateDirectory(REGISTRATION);

  assert.deepEqual(

    fs.readdirSync(CONTROLLER).sort(),

    ["controller-identity.json"]

  );

  const controllerSha = hash(

    privateRead(
      CONTROLLER,
      "controller-identity.json"
    )

  );

  assertAbsent(USERS);

  for (const [name, expected] of
    Object.entries(EVIDENCE_PINS)) {

    assert.equal(

      hash(privateRead(AUTH, name)),

      expected

    );

  }

  assert.ok(

    privateRead(
      AUTH,
      "auth-journal-archived.json"
    ).equals(

      privateRead(
        AUTH,
        "auth-journal-preserved.json"
      )

    )

  );

  const receipt = JSON.parse(

    privateRead(
      AUTH,
      "auth-gate-clear-receipt.json"
    ).toString("utf8")

  );

  assert.equal(

    receipt.version,

    "V22.0D.3B.7D.2B.2C.4C.5"

  );

  assert.equal(
    receipt.mode,
    "CONTROLLED_AUTH_GATE_TRANSITION"
  );

  assert.equal(receipt.database, DB);
  assert.equal(receipt.databaseUser, USER);

  assert.equal(

    receipt.operationId,

    "c3abf33c-a0a5-47fe-882a-84f862950208"

  );

  assert.equal(receipt.postgresXid, "13018");

  assert.equal(
    receipt.postgresTransactionStatus,
    "committed"
  );

  assert.equal(
    receipt.classification,
    "MATCH_COMMIT_DELTA"
  );

  assert.equal(
    receipt.manifestSha256,
    MANIFEST_SHA
  );

  assert.equal(
    receipt.afterSnapshotSha256,
    SNAPSHOT_SHA
  );

  const expectedCounts = {

    accounts: 7,
    wallets: 7,
    operations: 28,
    ledger: 35,
    holds: 5,
    trustedDevices: 5,
    manifestTables: 28

  };

  for (const [key, value] of
    Object.entries(expectedCounts)) {

    assert.equal(receipt[key], value);

  }

  for (const key of [

    "databaseReadOnly",
    "journalArchived",
    "journalByteExact",
    "strictGateClear"

  ]) {

    assert.equal(receipt[key], true);

  }

  for (const key of [

    "actualJournalArmed",
    "recoveryRequired",
    "actualWriterEnabled",
    "usersJsonPresent",
    "recoveryArtifactsDeleted",
    "productionCutover"

  ]) {

    assert.equal(receipt[key], false);

  }

  assert.equal(receipt.newBusinessCommits, 0);

  /* Verify original evidence using the pinned receipt */

  assert.ok(receipt.originalEvidenceHashes);

  for (const [name, expected] of

    Object.entries(
      receipt.originalEvidenceHashes
    )

  ) {

    assert.match(expected, /^[a-f0-9]{64}$/);

    assert.equal(

      hash(privateRead(AUTH, name)),

      expected

    );

  }

  phase = "COMPLETED_REGISTRATION_GATE_EVIDENCE";

  /*
   * Identify the completed registration receipt
   * by its pinned hash.
   * Never open or print synthetic login credentials.
   */

  const candidates = fs.readdirSync(
    REGISTRATION
  ).filter(

    name => /gate-clear-receipt\.json$/.test(name)

  );

  const matched = candidates.filter(

    name =>
      hash(privateRead(REGISTRATION, name))
        === REGISTRATION_SHA

  );

  assert.equal(matched.length, 1);

  return Object.freeze({

    controllerIdentity,
    authIdentity,
    registrationIdentity,

    controllerSha,

    authReceiptSha:
      EVIDENCE_PINS["auth-gate-clear-receipt.json"],

    registrationReceiptSha:
      REGISTRATION_SHA,

    manifestSha256:
      MANIFEST_SHA

  });

}


/* ==========================================
   BYTE-EXACT SOURCE PINS
========================================== */

function verifySources() {

  phase = "PINNED_SOURCE_CHAIN";

  for (const [name, expected] of

    Object.entries(SOURCE_PINS)

  ) {

    const bytes = fs.readFileSync(
      path.join(__dirname, name)
    );

    requireCondition(

      hash(bytes) === expected,

      "SOURCE_FINGERPRINT_MISMATCH"

    );

  }

  const source = fs.readFileSync(

    path.join(__dirname, "server.js"),

    "utf8"

  );

  /*
   * Syntax only.
   * Never require or execute server.js.
   */

  new vm.Script(
    Module.wrap(source)
  );

  return source;

}


/* ==========================================
   EXACT LIVE ROOM SOURCE INVENTORY

   Source line ranges are valid only
   for the pinned server.js fingerprint.
========================================== */

function inventory(source, report) {

  const lines = source.split("\n");

  function section(from, to, anchors) {

    const code = lines.slice(
      from - 1, to
    ).join("\n");

    for (const anchor of anchors) {

      requireCondition(

        code.includes(anchor),

        "LIVE_ROOM_SOURCE_ANCHOR_CHANGED"

      );

    }

    return code;

  }

  function group(name, test) {

    phase = name;

    test();

    if (report) pass(name);

  }


  group("LIVE_ROOM_IDENTITY_AND_RESERVATION", () => {

    section(9306, 9334, [

      "securityAuth.getSocketIdentity(socket)",
      "lspSqlAuthMutationPending.has(identity.uid)"

    ]);

    section(20602, 20620, [

      "const rooms = new Map()",
      "const autoRoomReservations = new Map()"

    ]);

    section(39839, 39890, [

      "lspReadLiveJoinAccount()",
      "generateAutoRoomId(uid)"

    ]);

    section(40190, 40363, [

      "verifyAutoRoomId(roomId, uid)",
      "reservation.passwordHash = passwordHash"

    ]);

  });


  group("LIVE_JOIN_AND_LEGACY_VIEWER_DEPENDENCY", () => {

    section(39737, 39838, [

      "readOwnWallet(uid, identity.authVersion)",
      "latest.sessionId !== identity.sessionId",
      "loadUsers()[uid]?.profile"

    ]);

    section(40572, 41003, [

      "lspReadLiveJoinAccount(true)",
      "room.ownerUid = uid",
      "canSocketAccessPrivateRoom(room, socket)"

    ]);

    section(39533, 39714, [

      'socket.on("viewer-join"',
      "const db = loadUsers();",
      "room.viewerProfiles.set(uid,",
      'socket.data.role = "viewer"'

    ]);

    section(38768, 38785, [

      'socket.on("host-profile-update"',
      "Number(level)"

    ]);

  });


  group("LIVE_ROOM_ACCESS_AND_PRIVATE_LOBBY", () => {

    section(33039, 33317, [

      "lspGetSqlRelationship(",
      "relation?.friends === true",
      "relation?.canDiscover === true"

    ]);

    section(33433, 33513, [

      "!lspLobbySqlSelected()",
      "db ??= loadUsers()"

    ]);

    section(39898, 40189, [

      '"private-room:unlock"',
      "bcrypt.compare",
      "sessionId"

    ]);

  });


  group("SFU_TOKEN_CHAT_AND_GIFT_DEPENDENCIES", () => {

    section(32106, 32392, [

      "securityAuth.requireAuth",
      "lspGameHistorySqlRequested()",
      "grant.toJwt()"

    ]);

    section(32393, 32632, [

      "securityAuth.requireAuth",
      "lspGameHistorySqlRequested()",
      "grant.toJwt()"

    ]);

    section(42258, 42429, [

      "lspReadSqlGiftAccounts([uid, hostUid])",
      "current.room !== access.room",
      "current.room.liveStartTs !== liveSession"

    ]);

    section(41587, 41646, [

      "lspReadSfuRoomAccounts(data?.roomId)"

    ]);

    section(43524, 43824, [

      "lspReadSfuRoomAccounts(data?.roomId)"

    ]);

    section(44655, 45070, [

      "lspSendSqlGift(",
      "loadUsers()"

    ]);

  });


  group("LIVE_ROOM_LIFECYCLE_AND_STORAGE_BOUNDARY", () => {

    section(40426, 40525, [

      "room.liveStartTs = Date.now()",
      "room.giftTotal = 0"

    ]);

    section(40526, 40571, [

      "pkFinish(currentPk",
      "saveLiveState(state)",
      "closeRoom(roomId"

    ]);

    section(33595, 33659, [

      "pushNotify(",
      "saveLiveState(state)",
      "rooms.get(roomId) === room"

    ]);

    section(41118, 41234, [

      "room.releaseTimer = setTimeout",
      'closeRoom(roomId, "host_timeout")'

    ]);

    section(31939, 31970, [

      "loadLiveState()",
      "rooms.set(roomId"

    ]);

  });

  return Object.freeze({

    liveRoomRegistry: "RAM",

    verifiedIdentityAvailable: true,

    sqlJoinAccountAvailable: true,

    legacyViewerJoinDetected: true,

    clientHostLevelDetected: true,

    sqlRoomAccountHelperAvailable: true,

    conditionalLegacyGiftPathDetected: true,

    conditionalNotificationWriterDetected: true,

    liveStateFileDependencyDetected: true,

    adapterInstalled: false

  });

}


/* ==========================================
   OFFLINE PREFLIGHT
========================================== */

function preflight(report) {

  guard();

  const source = verifySources();

  const evidence = verifyEvidence();

  const findings = inventory(
    source, report
  );

  return Object.freeze({

    evidence,
    findings

  });

}


/* ==========================================
   PINNED ZERO BOOT HELPERS

   Export existing helpers in memory.
   Never execute the old entrypoint.
   Never modify the pinned source on disk.
========================================== */

function loadZeroHelpers() {

  phase = "PINNED_ZERO_BOOT_HELPERS";

  const filename = path.join(
    __dirname, ZERO
  );

  const bytes = fs.readFileSync(filename);

  assert.equal(
    hash(bytes),
    SOURCE_PINS[ZERO]
  );

  let source = bytes.toString("utf8");

  const before = "\nmain().catch(error => {";

  const after =

    "\nif (require.main === module) " +
    "main().catch(error => {";

  assert.equal(
    source.split(before).length,
    2
  );

  source = source.replace(
    before,
    () => after
  );

  source += `

module.exports = Object.freeze({

  guard,
  loadWiring,
  financialUrl,
  manifestSnapshot

});

`;

  new vm.Script(
    Module.wrap(source)
  );

  const m = new Module(
    filename, module
  );

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   ACTUAL READ-ONLY DATABASE BASELINE
========================================== */

async function baseline(raw, initial) {

  const zero = loadZeroHelpers();

  zero.guard();

  const { loaded } = zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  phase = "STRICT_DATABASE_URL_VALIDATION";

  const url = zero.financialUrl(
    raw, src
  );

  const target = new URL(url);

  assert.equal(target.pathname, "/" + DB);

  assert.equal(
    decodeURIComponent(target.username),
    USER
  );

  const { Client } = require("pg");

  const db = new Client({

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
      "LSP-V22-LiveRoom-Baseline"

  });

  let poisoned = false;
  let connected = false;
  let parentLocked = false;
  let secondaryLocked = false;

  db.on("error", () => {
    poisoned = true;
  });


  async function verifyFences() {

    assert.equal(poisoned, false);

    const locks = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND pid = pg_backend_pid()

        AND granted

        AND mode = 'ExclusiveLock'

        AND (

          (
            classid = 0::oid
            AND objid = $1::oid
            AND objsubid = 1
          )

          OR

          (
            classid = $1::oid
            AND objid = $2::oid
            AND objsubid = 2
          )

        )

    `, [LOCK, FENCE]);

    assert.equal(locks.rows[0].n, 2);

    const peers = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

        AND pid <> pg_backend_pid()

    `);

    assert.equal(peers.rows[0].n, 0);

  }


  async function captureManifest() {

    await verifyFences();

    const manifest =
      await zero.manifestSnapshot(db);

    assert.equal(
      Object.keys(manifest).length,
      28
    );

    requireCondition(

      digest(manifest) === MANIFEST_SHA,

      "MANIFEST_DIGEST_MISMATCH"

    );

    return manifest;

  }


  try {

    phase = "READ_ONLY_DATABASE_IDENTITY";

    await db.connect();

    connected = true;

    await src.h.verifyConnection(db);

    const result = await db.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        session_user AS session_username,

        current_setting(
          'transaction_read_only'
        ) AS ro,

        current_setting(
          'default_transaction_read_only'
        ) AS default_ro,

        current_setting('fsync') AS fsync,

        pg_is_in_recovery() AS standby,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const identity = result.rows[0];

    assert.equal(identity.db, DB);
    assert.equal(identity.username, USER);
    assert.equal(identity.session_username, USER);

    assert.equal(identity.ro, "on");
    assert.equal(identity.default_ro, "on");
    assert.equal(identity.fsync, "on");

    assert.equal(identity.standby, false);
    assert.equal(identity.tls, true);


    phase = "EXCLUSIVE_READ_ONLY_RECOVERY_FENCES";

    const parent = await db.query(

      "SELECT pg_try_advisory_lock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(parent.rows[0].ok, true);

    parentLocked = true;

    const secondary = await db.query(

      `SELECT pg_try_advisory_lock(
        $1::int, $2::int
      ) AS ok`,

      [LOCK, FENCE]

    );

    assert.equal(
      secondary.rows[0].ok,
      true
    );

    secondaryLocked = true;

    await verifyFences();


    phase = "REVERIFY_COMPLETED_AUTH_TRANSACTION";

    const xid = await db.query(

      "SELECT pg_xact_status($1::xid8) AS status",

      ["13018"]

    );

    assert.equal(
      xid.rows[0].status,
      "committed"
    );


    phase = "LIVE_ROOM_DATABASE_BASELINE";

    const before = await captureManifest();

    const financial =
      await src.h.snapshot(db);

    assert.equal(financial.wallets.length, 7);
    assert.equal(financial.ops.length, 28);
    assert.equal(financial.ledger.length, 35);
    assert.equal(financial.holds.length, 5);

    const accounts = await db.query(`

      SELECT count(*)::int AS n

      FROM lsp_accounts.credentials

    `);

    assert.equal(accounts.rows[0].n, 7);

    assert.deepEqual(

      verifyEvidence(),

      initial.evidence

    );

    pass("READ_ONLY_LIVE_ROOM_BASELINE");


    phase = "ZERO_DELTA_ADAPTER_PREFLIGHT";

    const repeated = preflight(false);

    assert.deepEqual(
      repeated, initial
    );

    const after = await captureManifest();

    assert.deepEqual(after, before);

    await verifyFences();

    assert.deepEqual(

      verifyEvidence(),

      initial.evidence

    );

    assert.equal(poisoned, false);


    phase = "RELEASE_READ_ONLY_FENCES";

    const unlockSecondary = await db.query(

      `SELECT pg_advisory_unlock(
        $1::int, $2::int
      ) AS ok`,

      [LOCK, FENCE]

    );

    assert.equal(
      unlockSecondary.rows[0].ok,
      true
    );

    secondaryLocked = false;

    const unlockParent = await db.query(

      "SELECT pg_advisory_unlock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(
      unlockParent.rows[0].ok,
      true
    );

    parentLocked = false;

    assert.equal(poisoned, false);

  } finally {

    /*
     * Closing the session releases any remaining
     * session-level advisory locks on failure.
     *
     * No automatic retry.
     * No business transaction.
     */

    await db.end();

  }

  assert.equal(connected, true);
  assert.equal(parentLocked, false);
  assert.equal(secondaryLocked, false);
  assert.equal(poisoned, false);

  pass("LIVE_ROOM_PREFLIGHT_NO_DELTA");

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  assert.equal(process.argv.length, 3);

  assert.ok(

    ["--check", "--baseline"].includes(mode)

  );

  if (mode === "--check") {

    assert.equal(raw, undefined);

    const result = preflight(true);

    assert.equal(checks.length, 5);

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_LIVE_ROOM_SOURCE_PREFLIGHT",

      passed: checks.length,

      expected: 5,

      ...result.findings,

      gateClearReceiptVerified: true,

      databaseConnected: false,

      applicationStarted: false,

      actualWriterEnabled: false,

      usersJsonPresent: false,

      newBusinessCommits: 0,

      productionCutover: false

    }, null, 2));

    return;

  }

  assert.ok(
    typeof raw === "string" &&
    raw.length > 0
  );

  const initial = preflight(false);

  await baseline(raw, initial);

  assert.equal(checks.length, 2);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_LIVE_ROOM_RUNTIME_BASELINE",

    passed: checks.length,

    expected: 2,

    database: DB,

    databaseUser: USER,

    databaseReadOnly: true,

    manifestTables: 28,

    manifestSha256: MANIFEST_SHA,

    accounts: 7,

    wallets: 7,

    operations: 28,

    ledger: 35,

    holds: 5,

    gateClearReceiptVerified: true,

    manifestUnchanged: true,

    evidenceUnchanged: true,

    applicationStarted: false,

    adapterInstalled: false,

    actualWriterEnabled: false,

    usersJsonPresent: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}

main().catch(error => {

  console.error(JSON.stringify({

    version: VERSION,

    status: "LIVE_ROOM_BASELINE_STOPPED",

    phase,

    code:

      /^[A-Z][A-Z0-9_]{0,100}$/.test(
        error?.code || ""
      )

        ? error.code

        : "CHECK_FAILED",

    completedChecks: checks,

    automaticRetryAllowed: false,

    evidenceMustBePreserved: true,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

});