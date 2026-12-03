
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4C.1

   ACTUAL AUTHENTICATION BASELINE
   RESTRICTED AUTH WRITER ADAPTER
   SEVEN ACCOUNT BASELINE
   REAL SYNTHETIC CREDENTIAL VERIFICATION

   READ ONLY REHEARSAL
   NO AUTH MUTATION
   NO ACTUAL JOURNAL ARM
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.7D.2B.2C.4C.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const ROOT = "/var/lsp-recovery";

const ACTUAL = path.join(
  ROOT,
  "actual-parent-v22"
);

const REGISTRATION = path.join(
  ROOT,
  "actual-registration-bmWrU3"
);

const UID =
  "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

const REGISTRATION_ID =
  "9426babd-31bf-452c-974c-84e05703ae47";

const MANIFEST_SHA =
  "86bc0e86239d5c0562c864a90cf739b1706cb0a8dd93bf66a608a6a0092a29b9";

const PARENT =
  "lsp-render-gift-pk-parent-recovery-lab.js";

const ZERO =
  "lsp-render-gift-pk-zero-boot-lab.js";

const GATE =
  "lsp-render-auth-persistent-gate-lab.js";

const OBSERVER =
  "lsp-render-auth-independent-observer-lab.js";

const CLASSIFIER =
  "lsp-render-auth-reconciliation-lab.js";

const RUNTIME = "lsp-auth-runtime.js";
const WRITER = "lsp-auth-writer.js";

const DEVICE_TABLE =
  "lsp_accounts.trusted_devices";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const json = value =>
  JSON.stringify(value);

const STOP = Symbol(
  "AUTH_REHEARSAL_BOUNDARY_REACHED"
);

let phase = "START";

const checks = [];

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[AUTH ACTUAL ADAPTER]",
    name,
    "PASS"
  );

}


/* ==========================================
   IMMUTABLE SOURCE FINGERPRINTS
========================================== */

const PIN = Object.freeze({

  [PARENT]:
    "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",

  [ZERO]:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  [GATE]:
    "7500c00ce21a8d544443f6058f5cfc42ced17fc360c866ac9f8f2e65f8eaeff8",

  [OBSERVER]:
    "e3724e4b2b34d688a72a27b30b5b0e7958e82ad6a32d06da9c7ecc2fa93a5c26",

  [CLASSIFIER]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  [RUNTIME]:
    "70cab6a21390087c094b51f05113a7496d2088892319d6c6909624f330392169",

  [WRITER]:
    "7231575afe37bab74c5c1574c71b688827c836a8be61e29c05ac7e344038313b",

  "lsp-auth-writer.sql":
    "91e87fc9686afe5deab1b142660845f6c84810848c0773263263a92ad702bc04",

  "lsp-render-auth-transaction-binding-lab.js":
    "fe9cb8b832aa4c1cc8a3404ccf003dde93a53446e52a16f21ec27fab99b42791",

  "lsp-render-auth-parent-gate-wiring-lab.js":
    "12074896c9af0f093dacac79d3f2b87d92985f8118a0fdbe2e3af434b97886d4",

  "lsp-render-auth-mutation-authorization-lab.js":
    "d7f156ad7e827dab5a2d3b6c104b110beb9026b1490e3d816c542858ed6fdaf2",

  "lsp-render-registration-gate-transition-lab.js":
    "341b427ee6c7e818b4761e3c9fd50af7ac97473143387d1e88e87f8bec7dfc18",

  "lsp-render-registration-recovery-lab.js":
    "9772f1f669967eef16511aedb1516a6b7cfb05160cb096d02fa2bbf6bb13a660",

  "lsp-render-registration-commit-lab.js":
    "25d8ed8ed652b567047a74cde6a789c279bb62d2badedf9648948cf979de4a57",

  "lsp-render-registration-writer-lab.js":
    "2fa6781ab4881c461bd044a26b065871c002ce9278cc67fee3cd664f05f8eaec",

  "lsp-render-registration-reconciliation-lab.js":
    "33108eb365493f0f404186fd381a06f12cb340da29f9ebee1b49cc1659b4a6d5",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083"

});


function pinned(file) {

  assert.ok(Object.hasOwn(PIN, file));

  const bytes = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(bytes),
    PIN[file],
    "SOURCE_CHANGED:" + file
  );

  return bytes.toString("utf8");

}


function replaceOnce(source, from, to) {

  assert.equal(
    source.split(from).length,
    2,
    "OVERLAY_ANCHOR_CHANGED"
  );

  return source.replace(from, () => to);

}


function replaceRegion(source, start, end, value) {

  assert.equal(
    source.split(start).length,
    2
  );

  assert.equal(
    source.split(end).length,
    2
  );

  const a = source.indexOf(start);
  const b = source.indexOf(end, a);

  assert.ok(a >= 0 && b > a);

  return (
    source.slice(0, a) +
    value +
    "\n\n" +
    source.slice(b)
  );

}


function helpers(file, names) {

  const source = replaceOnce(

    pinned(file),

    "\nmain().catch(",

    "\nif (require.main === module) main().catch("

  );

  const filename = path.join(
    __dirname,
    file
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m._compile(

    source +
    "\nmodule.exports = {" +
    names.join(",") +
    "};\n",

    filename

  );

  return m.exports;

}


/* ==========================================
   PRIVATE EVIDENCE STORAGE
========================================== */

function privateDirectory(directory) {

  const st = fs.lstatSync(directory);

  assert.ok(st.isDirectory());
  assert.ok(!st.isSymbolicLink());

  assert.equal(
    fs.realpathSync(directory),
    directory
  );

  assert.equal(
    st.mode & 0o077,
    0
  );

  return st;

}


function privateRead(directory, name, exact0600 = false) {

  privateDirectory(directory);

  assert.equal(
    path.basename(name),
    name
  );

  const file = path.join(directory, name);

  const fd = fs.openSync(
    file,
    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW
  );

  try {

    const st = fs.fstatSync(fd);

    assert.ok(st.isFile());

    assert.equal(
      st.mode & 0o077,
      0
    );

    if (exact0600) {

      assert.equal(
        st.mode & 0o777,
        0o600
      );

    }

    assert.ok(
      st.size > 0 &&
      st.size <= 16 * 1024 * 1024
    );

    return fs.readFileSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}


function syncDirectory(directory) {

  const fd = fs.openSync(directory, "r");

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }

}


/* ==========================================
   REGISTRATION RELEASE EVIDENCE
========================================== */

const EVIDENCE = Object.freeze({

  "registration-receipt.json":
    "9d95aa2093fc0f6e36d8373af0fa6cd9c2d8df5df50a898bd9b696935f95580e",

  "registration-recovery-verification.json":
    "c47fdf2b580e4d3848d24a4c0e17822b9934d3f65010a5961ae395ef2602b5d9",

  "registration-gate-clear-receipt.json":
    "e1bf340540a722814a1b2807b86da3b0ede20b6946682c511d8d07fe69f61e52",

  "registration-gate-transition-intent.json":
    "7793979c0a81d6c2f8acae73902fb95ead6fb6dff640f85a9a578043492b08dd",

  "registration-gate-release-authorization.json":
    "ecff0925499e3f63562ef2e5b9331175e04bab2b0706a5dcb166f65cdf8671e7",

  "registration-journal-archived.json":
    "2a3092683b8742b0710d5cbc3786ca470f804ea410f965084a196ac59c48c76a",

  "registration-journal-preserved.json":
    "2a3092683b8742b0710d5cbc3786ca470f804ea410f965084a196ac59c48c76a"

});


function verifyRegistrationEvidence() {

  for (const [name, expected] of
    Object.entries(EVIDENCE)) {

    const bytes = privateRead(
      REGISTRATION,
      name
    );

    assert.equal(
      hash(bytes),
      expected,
      "REGISTRATION_EVIDENCE_CHANGED:" + name
    );

    JSON.parse(bytes.toString("utf8"));

  }

  const archived = privateRead(
    REGISTRATION,
    "registration-journal-archived.json"
  );

  const preserved = privateRead(
    REGISTRATION,
    "registration-journal-preserved.json"
  );

  assert.ok(archived.equals(preserved));

  return true;

}


/* ==========================================
   STRICT LAB AUTHORITY
========================================== */

function labGuard(parent) {

  parent.guard();

  assert.equal(
    process.env.LSP_APPLICATION_LAB,
    "V22_RENDER_ISOLATED"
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
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  for (const key of [

    "LSP_AUTH_SQL_WRITER_ENABLED",
    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",
    "LSP_PROFILE_SQL_WRITER_ENABLED",
    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ]) {

    assert.notEqual(
      process.env[key],
      "true",
      "UNSAFE_WRITER_FLAG"
    );

  }

  for (const key of [

    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LAB_SQL_URL",
    "RESTORE_URL",
    "LSP_AUTH_WRITER_PASSWORD",
    "LSP_ACCOUNT_CREATOR_PASSWORD",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_PROFILE_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_DATABASE_ENVIRONMENT"
    );

  }

  assert.equal(
    fs.existsSync(
      "/opt/render/project/data/users.json"
    ),
    false,
    "LEGACY_USERS_FILE_PRESENT"
  );

}


function strictGate(parent, gate) {

  labGuard(parent);

  privateDirectory(ACTUAL);

  assert.equal(
    gate.assertClear(),
    true
  );

  assert.deepEqual(

    fs.readdirSync(ACTUAL).sort(),

    ["controller-identity.json"],

    "ACTUAL_RECOVERY_GATE_NOT_CLEAR"

  );

  assert.equal(
    verifyRegistrationEvidence(),
    true
  );

}


/* ==========================================
   EXACT ISSUE_DEVICE SCOPE
========================================== */

function scope(input, expectedVersion) {

  assert.ok(Array.isArray(input));

  assert.equal(
    input.length,
    7
  );

  const params = Object.freeze([...input]);

  assert.equal(params[0], UID);

  assert.equal(params[1], "issue_device");

  assert.equal(
    typeof expectedVersion,
    "string"
  );

  assert.ok(
    expectedVersion.length > 0 &&
    expectedVersion.length <= 256
  );

  assert.equal(
    params[2],
    expectedVersion
  );

  assert.equal(params[3], null);
  assert.equal(params[4], null);

  assert.match(
    params[5],
    /^[a-f0-9]{64}$/
  );

  assert.equal(params[6], null);

  return params;

}


/* ==========================================
   SINGLE USE WRITER BOUNDARY

   This boundary NEVER returns a successful
   authentication mutation result.
========================================== */

function createBoundary({
  expectedVersion,
  prove
}) {

  let consumed = false;

  return async function boundary(input) {

    assert.equal(
      consumed,
      false,
      "AUTH_BOUNDARY_ALREADY_CONSUMED"
    );

    consumed = true;

    const params = scope(
      input,
      expectedVersion
    );

    await prove(params);

    throw STOP;

  };

}


/* ==========================================
   ISOLATED WRITER OVERLAY

   Original loginAndIssueDevice preserved.
   Original production pool never created.
   Original SQL mutation never invoked.
========================================== */

function writerSource() {

  let source = pinned(WRITER);

  source = replaceOnce(

    source,

    'const { Pool } = require("pg");',

    "/* Production Pool unavailable in Lab */"

  );

  source = replaceRegion(

    source,

    "  function assertAuthority() {",

    "  function getPool() {",

    `
  function assertAuthority() {
    module.lab.guard();
  }
    `

  );

  source = replaceRegion(

    source,

    "  function getPool() {",

    "  async function execute({",

    `
  function getPool() {
    throw new Error("LAB_PRODUCTION_POOL_FORBIDDEN");
  }
    `

  );

  source = replaceRegion(

    source,

    "  async function execute({",

    "  async function loginAndIssueDevice({",

    `
  async function execute({

    uid,
    action,
    expectedVersion,
    newHash = null,
    newVersion = null,
    newDigest = null,
    priorDigest = null,
    assertAuthorized

  }) {

    assertAuthority();

    ensure(
      typeof assertAuthorized === "function",
      "AUTH_AUTHORIZATION_REQUIRED"
    );

    ensure(
      assertAuthorized() === true,
      "AUTH_AUTHORIZATION_DENIED"
    );

    return module.lab.boundary([

      uid,
      action,
      expectedVersion,
      newHash,
      newVersion,
      newDigest,
      priorDigest

    ]);

  }
    `

  );

  assert.equal(
    source.includes("lsp_accounts.mutate_auth_v1"),
    false
  );

  assert.equal(
    source.includes("new Pool("),
    false
  );

  return source;

}


/* ==========================================
   EXACT PRIVATE AUTH RUNTIME READER

   Only the original readLoginState query
   may reach the isolated transaction.
========================================== */

function loginQuery(source) {

  const a = source.indexOf(
    "async function readLoginState("
  );

  const b = source.indexOf(
    "async function verifyPassword(",
    a
  );

  assert.ok(a >= 0 && b > a);

  const fragment = source.slice(a, b);

  const found = fragment.match(
    /const result = await db\.query\(`([\s\S]*?)`,\s*\[/
  );

  assert.ok(found);

  return found[1];

}


function compileIsolated(file, source, allowed, lab) {

  const filename = path.join(
    __dirname,
    file
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m.lab = Object.freeze(lab || {});

  m.require = function restrictedRequire(id) {

    assert.ok(
      Object.hasOwn(allowed, id),
      "LAB_MODULE_REQUIRE_DENIED"
    );

    return allowed[id];

  };

  m._compile(source, filename);

  return m.exports;

}


function createRuntime(reader) {

  return compileIsolated(

    RUNTIME,

    pinned(RUNTIME),

    {

      "node:crypto": crypto,

      "node:util": require("node:util"),

      bcrypt: require("bcrypt"),

      "./lsp-database": Object.freeze({
        query: reader
      })

    }

  );

}


function createWriter(runtime, guard, boundary) {

  const api = compileIsolated(

    WRITER,

    writerSource(),

    {

      "node:crypto": crypto,

      "./lsp-auth-runtime": runtime

    },

    {

      guard,
      boundary

    }

  );

  return api.createAuthWriter();

}


/* ==========================================
   OFFLINE PREFLIGHT
========================================== */

async function preflight(report) {

  phase = "SOURCE_PREFLIGHT";

  const mark = name => {
    if (report) pass(name);
  };

  for (const file of Object.keys(PIN)) {
    pinned(file);
  }

  mark("AUTH_ACTUAL_SOURCE_PINS");

  const parent = helpers(PARENT, [

    "guard",
    "writeExclusive",
    "verifyRuntimeDirectory",
    "createRuntimeGate",
    "RUNTIME_DIR"

  ]);

  labGuard(parent);

  assert.equal(
    parent.RUNTIME_DIR,
    ACTUAL
  );

  const gateApi = require("./" + GATE);

  const classifier = require(
    "./" + CLASSIFIER
  );

  classifier.verifySources();

  assert.equal(
    verifyRegistrationEvidence(),
    true
  );

  gateApi.verifyRehearsal(classifier);

  mark("REGISTRATION_RELEASE_EVIDENCE_PINNED");

  const gate = gateApi.createPersistentGate(
    parent
  );

  strictGate(parent, gate);

  mark("STRICT_ACTUAL_GATE_CLEAR");


  /* Verify both overlays compile */

  new vm.Script(
    Module.wrap(writerSource())
  );

  new vm.Script(
    Module.wrap(pinned(RUNTIME))
  );

  assert.ok(
    loginQuery(pinned(RUNTIME)).includes(
      "lsp_accounts.credentials"
    )
  );

  mark("RESTRICTED_WRITER_OVERLAY_SYNTAX");


  /* Scope validation only.
     No fake login or fake SQL mutation. */

  const version = "offline-scope-version";

  const params = [

    UID,
    "issue_device",
    version,
    null,
    null,
    "a".repeat(64),
    null

  ];

  const immutable = scope(params, version);

  assert.ok(Object.isFrozen(immutable));

  assert.notEqual(immutable, params);

  mark("IMMUTABLE_ISSUE_DEVICE_SCOPE");


  const invalid = [

    [0, "different-account"],
    [1, "change_password"],
    [2, "different-version"],
    [3, "unexpected-hash"],
    [4, "unexpected-version"],
    [5, "invalid-digest"],
    [6, "b".repeat(64)]

  ];

  for (const [index, value] of invalid) {

    const changed = [...params];

    changed[index] = value;

    assert.throws(
      () => scope(changed, version)
    );

  }

  mark("ALL_SCOPE_SUBSTITUTIONS_DENIED");


  /* Exercise one-shot boundary.
     This is not an authentication test. */

  let proofs = 0;

  const boundary = createBoundary({

    expectedVersion: version,

    async prove(p) {

      assert.ok(Object.isFrozen(p));

      assert.deepEqual(p, params);

      proofs++;

    }

  });

  try {

    await boundary(params);

    assert.fail("BOUNDARY_RETURNED_SUCCESS");

  } catch (error) {

    assert.equal(error, STOP);

  }

  await assert.rejects(
    () => boundary(params)
  );

  assert.equal(proofs, 1);

  strictGate(parent, gate);

  mark("ONE_SHOT_BOUNDARY_REPLAY_DENIED");

  return { parent, gate };

}


/* ==========================================
   ACTUAL READ ONLY REHEARSAL
========================================== */

async function actual(raw, parent, gate) {

  phase = "STRICT_URL_VALIDATION";

  const zero = helpers(ZERO, [

    "guard",
    "loadWiring",
    "financialUrl"

  ]);

  const observerApi = helpers(
    OBSERVER,
    ["capture"]
  );

  const { loaded } = zero.loadWiring();

  const src = loaded.contracts.bridge.src;

  const url = zero.financialUrl(
    raw,
    src
  );

  assert.equal(

    decodeURIComponent(
      new URL(url).pathname
    ),

    "/" + DB

  );

  assert.equal(

    decodeURIComponent(
      new URL(url).username
    ),

    USER

  );

  const { Client } = require("pg");

  const config = {

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout: 60000

  };

  const observer = new Client({

    ...config,

    application_name:
      "LSP-V22-AuthActual-Parent"

  });

  const reader = new Client({

    ...config,

    application_name:
      "LSP-V22-AuthActual-ReadOnly"

  });

  let parentPid;
  let readerPid;

  let readerClosed = false;
  let poisoned = false;

  let evidenceDirectory;
  let baseline;
  let identity;

  let runtime;

  observer.on("error", () => {
    poisoned = true;
  });

  reader.on("error", () => {
    poisoned = true;
  });


  function guard() {

    strictGate(parent, gate);

    assert.equal(poisoned, false);

  }


  async function peers(expected) {

    guard();

    const r = await observer.query(`

      SELECT pid

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

      ORDER BY pid

    `);

    assert.deepEqual(

      r.rows.map(x => x.pid),

      [...expected].sort((a, b) => a - b)

    );

    const prepared = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database = current_database()

    `);

    assert.equal(
      prepared.rows[0].n,
      0
    );

  }


  async function verifyParent() {

    guard();

    const r = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (

          SELECT oid

          FROM pg_database

          WHERE datname = current_database()

        )

        AND classid = 0::oid

        AND objid = $1::oid

        AND objsubid = 1

        AND mode = 'ExclusiveLock'

        AND granted

        AND pid = $2

    `, [LOCK, parentPid]);

    assert.equal(r.rows[0].n, 1);

  }


  async function readIdentity() {

    const r = await reader.query(`

      SELECT

        pg_backend_pid() AS pid,

        transaction_timestamp()::text
          AS started,

        current_database() AS db,

        current_user AS username,

        current_setting(
          'transaction_read_only'
        ) AS ro,

        current_setting('fsync') AS fsync,

        pg_current_xact_id_if_assigned()::text
          AS xid,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const value = r.rows[0];

    assert.equal(value.db, DB);

    assert.equal(value.username, USER);

    assert.equal(value.ro, "on");

    assert.equal(value.fsync, "on");

    assert.equal(value.tls, true);

    assert.equal(value.xid, null);

    return value;

  }


  async function verifyFence() {

    await verifyParent();

    await peers([parentPid, readerPid]);

    assert.deepEqual(
      await readIdentity(),
      identity
    );

    const r = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (

          SELECT oid

          FROM pg_database

          WHERE datname = current_database()

        )

        AND classid = $1::oid

        AND objid = $2::oid

        AND objsubid = 2

        AND mode = 'ExclusiveLock'

        AND granted

        AND pid = $3

    `, [LOCK, FENCE, readerPid]);

    assert.equal(r.rows[0].n, 1);

  }


  async function probeFence(expected) {

    const r = await observer.query(

      `SELECT pg_try_advisory_lock(
        $1::int,$2::int
      ) AS ok`,

      [LOCK, FENCE]

    );

    const acquired = r.rows[0].ok;

    if (acquired) {

      const released = await observer.query(

        `SELECT pg_advisory_unlock(
          $1::int,$2::int
        ) AS ok`,

        [LOCK, FENCE]

      );

      assert.equal(
        released.rows[0].ok,
        true
      );

    }

    assert.equal(acquired, expected);

  }


  try {

    /* =====================================
       PARENT LOCK AND QUIESCENCE
    ===================================== */

    phase = "PARENT_LOCK";

    guard();

    await observer.connect();

    await src.h.verifyConnection(observer);

    const lock = await observer.query(`

      SELECT

        pg_try_advisory_lock(
          $1::bigint
        ) AS ok,

        pg_backend_pid() AS pid

    `, [LOCK]);

    assert.equal(
      lock.rows[0].ok,
      true
    );

    parentPid = lock.rows[0].pid;

    await verifyParent();

    await peers([parentPid]);

    await probeFence(true);

    pass("AUTH_PARENT_LOCK_AND_QUIESCENCE");


    /* =====================================
       SEVEN ACCOUNT BASELINE

       Do not call old six-account verifier.
    ===================================== */

    phase = "SEVEN_ACCOUNT_BASELINE";

    baseline = await observerApi.capture(
      observer
    );

    assert.equal(

      Object.keys(
        baseline.manifest
      ).length,

      28

    );

    assert.equal(

      hash(json(baseline.manifest)),

      MANIFEST_SHA,

      "SEVEN_ACCOUNT_MANIFEST_CHANGED"

    );

    assert.equal(
      baseline.usersPresent,
      false
    );

    assert.equal(
      baseline.devices.length,
      4
    );

    assert.equal(

      baseline.manifest[
        "lsp_accounts.profiles"
      ].count,

      7

    );

    assert.equal(

      baseline.manifest[
        "lsp_accounts.credentials"
      ].count,

      7

    );

    assert.equal(

      baseline.manifest[
        DEVICE_TABLE
      ].count,

      4

    );

    assert.ok(

      baseline.devices.every(value =>

        JSON.parse(value).uid !== UID

      )

    );

    pass("SEVEN_ACCOUNT_BASELINE_EXACT");


    /* =====================================
       ACTUAL TRANSACTION IDENTITY

       Secondary fence belongs to reader,
       never to the parent session.
    ===================================== */

    phase = "AUTH_READ_ONLY_TRANSACTION";

    await reader.connect();

    await src.h.verifyConnection(reader);

    await reader.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    identity = Object.freeze(
      await readIdentity()
    );

    readerPid = identity.pid;

    const fence = await reader.query(

      `SELECT pg_try_advisory_xact_lock(
        $1::int,$2::int
      ) AS ok`,

      [LOCK, FENCE]

    );

    assert.equal(
      fence.rows[0].ok,
      true
    );

    await verifyFence();

    await probeFence(false);

    pass("READ_ONLY_IDENTITY_AND_FENCE");


    /* =====================================
       PRIVATE CREDENTIAL BINDING
    ===================================== */

    phase = "SYNTHETIC_CREDENTIAL_BINDING";

    const privateBytes = privateRead(

      REGISTRATION,

      "synthetic-login.private.json",

      true

    );

    let credentials;

    try {

      credentials = JSON.parse(
        privateBytes.toString("utf8")
      );

    } finally {

      privateBytes.fill(0);

    }

    assert.equal(
      credentials.uid,
      UID
    );

    assert.equal(

      credentials.operationId,

      REGISTRATION_ID

    );

    assert.equal(
      typeof credentials.password,
      "string"
    );

    assert.equal(
      typeof credentials.securityCode,
      "string"
    );

    assert.ok(
      credentials.password.length > 0 &&
      credentials.securityCode.length > 0
    );

    const expectedQuery = loginQuery(
      pinned(RUNTIME)
    );

    let credentialReads = 0;

    runtime = createRuntime(

      async function query(sql, params) {

        guard();

        assert.equal(
          sql,
          expectedQuery
        );

        assert.deepEqual(
          params,
          [UID, null]
        );

        await verifyFence();

        credentialReads++;

        return reader.query(sql, params);

      }

    );


    /* =====================================
       REAL AUTH RUNTIME VERIFICATION
    ===================================== */

    phase = "REAL_VERIFY_LOGIN";

    const proof = await runtime.verifyLogin({

      uid: UID,

      password: credentials.password,

      securityCode: credentials.securityCode,

      trustedToken: null

    });

    assert.equal(proof.ok, true);

    assert.equal(proof.uid, UID);

    assert.equal(
      proof.verifiedBySecurityCode,
      true
    );

    assert.equal(
      proof.verifiedByTrustedDevice,
      false
    );

    assert.equal(credentialReads, 2);

    pass("REAL_SYNTHETIC_VERIFY_LOGIN");


    /* =====================================
       ONE SHOT ACTUAL WRITER ADAPTER
    ===================================== */

    phase = "ACTUAL_WRITER_BOUNDARY";

    let boundParams = null;

    const boundary = createBoundary({

      expectedVersion: proof.authVersion,

      async prove(params) {

        await verifyFence();

        assert.equal(
          boundParams,
          null
        );

        const result = await reader.query(`

          SELECT ARRAY[

            $1::text,
            $2::text,
            $3::text,
            $4::text,
            $5::text,
            $6::text,
            $7::text

          ] AS params

        `, [...params]);

        assert.deepEqual(

          result.rows[0].params,

          [...params]

        );

        await verifyFence();

        boundParams = params;

      }

    });

    const writer = createWriter(

      runtime,

      guard,

      boundary

    );

    try {

      await writer.loginAndIssueDevice({

        uid: UID,

        password: credentials.password,

        securityCode:
          credentials.securityCode,

        trustedToken: null,

        assertAuthorized: () => {

          guard();

          return true;

        }

      });

      assert.fail(
        "AUTH_WRITER_RETURNED_SUCCESS"
      );

    } catch (error) {

      assert.equal(error, STOP);

    } finally {

      credentials.password = null;

      credentials.securityCode = null;

      credentials = null;

      await writer.close();

    }

    assert.ok(
      Object.isFrozen(boundParams)
    );

    assert.equal(
      credentialReads,
      4
    );

    assert.equal(
      boundParams[6],
      null
    );

    assert.equal(

      writer.stats().poolCreated,

      false

    );

    pass("REAL_WRITER_EXACT_SCOPE_NO_MUTATION");


    /* =====================================
       DURABLE BASELINE, INTENT AND BINDING

       New rehearsal directory ONLY.
       Not an actual authorization grant.
    ===================================== */

    phase = "PERSIST_REHEARSAL_EVIDENCE";

    guard();

    await verifyFence();

    evidenceDirectory = fs.mkdtempSync(

      path.join(

        ROOT,

        "actual-auth-adapter-"

      )

    );

    privateDirectory(evidenceDirectory);

    assert.equal(

      fs.statSync(evidenceDirectory).dev,

      fs.statSync(ACTUAL).dev

    );

    syncDirectory(ROOT);

    const operationId = crypto.randomUUID();

    const write = (name, value) => {

      const target = path.join(

        evidenceDirectory,

        name

      );

      parent.writeExclusive(
        target,
        value
      );

      syncDirectory(evidenceDirectory);

      return hash(
        privateRead(
          evidenceDirectory,
          name
        )
      );

    };

    const baselineFileSha = write(

      "baseline.json",

      baseline

    );

    const intent = {

      version: VERSION,

      mode: "READ_ONLY_REHEARSAL",

      operationId,

      registrationOperationId:
        REGISTRATION_ID,

      uid: UID,

      action: "issue_device",

      params: [...boundParams],

      manifestSha256: MANIFEST_SHA,

      baselineFileSha,

      registrationGateReceiptSha256:

        EVIDENCE[
          "registration-gate-clear-receipt.json"
        ],

      actualMutationAuthorized: false

    };

    const intentSha = write(

      "auth-adapter-intent.json",

      intent

    );

    const bindingSha = write(

      "transaction-binding.json",

      {

        version: VERSION,

        mode: "READ_ONLY_REHEARSAL",

        operationId,

        identity,

        parentPid,

        lock: LOCK,

        fence: FENCE,

        baselineFileSha,

        intentSha,

        paramsSha256: hash(
          json(boundParams)
        ),

        actualMutationAuthorized: false,

        actualJournalArmed: false

      }

    );

    await verifyFence();

    assert.equal(

      hash(privateRead(
        evidenceDirectory,
        "baseline.json"
      )),

      baselineFileSha

    );

    assert.equal(

      hash(privateRead(
        evidenceDirectory,
        "auth-adapter-intent.json"
      )),

      intentSha

    );

    assert.equal(

      hash(privateRead(
        evidenceDirectory,
        "transaction-binding.json"
      )),

      bindingSha

    );

    pass("DURABLE_BASELINE_INTENT_BINDING");


    /* =====================================
       NO SQL MUTATION / NO COMMIT
    ===================================== */

    phase = "READ_ONLY_ROLLBACK";

    await verifyFence();

    const rolledBack = await reader.query(
      "ROLLBACK"
    );

    assert.equal(

      rolledBack.command,

      "ROLLBACK"

    );

    await reader.end();

    readerClosed = true;

    await peers([parentPid]);

    await probeFence(true);


    /* =====================================
       INDEPENDENT NO-DELTA READBACK
    ===================================== */

    phase = "INDEPENDENT_NO_DELTA";

    await verifyParent();

    const after = await observerApi.capture(
      observer
    );

    assert.deepEqual(

      after.manifest,

      baseline.manifest

    );

    assert.deepEqual(

      after.devices,

      baseline.devices

    );

    assert.deepEqual(

      after.triggers,

      baseline.triggers

    );

    assert.equal(

      after.usersPresent,

      false

    );

    assert.equal(

      after.usersSha256,

      baseline.usersSha256

    );

    assert.equal(

      hash(json(after.manifest)),

      MANIFEST_SHA

    );

    const afterSha = write(

      "after-snapshot.json",

      after

    );

    write(

      "auth-adapter-rehearsal-receipt.json",

      {

        version: VERSION,

        mode: "READ_ONLY_REHEARSAL",

        operationId,

        uid: UID,

        classification: "MATCH_NO_DELTA",

        baselineFileSha,

        intentSha,

        bindingSha,

        afterSha,

        manifestSha256:
          MANIFEST_SHA,

        credentialReads,

        realAuthenticationVerified:
          true,

        authFunctionInvoked: false,

        actualJournalArmed: false,

        actualWriterEnabled: false,

        actualMutationAuthorized:
          false,

        recoveryArtifactsDeleted:
          false,

        newBusinessCommits: 0,

        productionCutover: false

      }

    );

    pass("ALL_28_TABLES_UNCHANGED");


    /* =====================================
       RELEASE PARENT LOCK
    ===================================== */

    phase = "RELEASE_PARENT_LOCK";

    await peers([parentPid]);

    await verifyParent();

    guard();

    const unlocked = await observer.query(

      "SELECT pg_advisory_unlock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(

      unlocked.rows[0].ok,

      true

    );

  } finally {

    try {

      if (!readerClosed) {

        await reader.end();

      }

    } finally {

      await observer.end();

    }

  }

  strictGate(parent, gate);

  pass("FENCES_RELEASED_GATE_REMAINS_CLEAR");

  assert.equal(checks.length, 8);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 8,

    database: DB,

    uid: UID,

    accounts: 7,

    wallets: 7,

    operations: 28,

    ledger: 35,

    holds: 5,

    trustedDevices: 4,

    manifestTables: 28,

    manifestSha256: MANIFEST_SHA,

    evidenceDirectory,

    usersJsonPresent: false,

    databaseConnected: true,

    realAuthenticationVerified: true,

    writerBoundaryVerified: true,

    authFunctionInvoked: false,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    actualMutationAuthorized: false,

    recoveryArtifactsDeleted: false,

    newBusinessCommits: 0,

    productionCutover: false,

    status:

      "PASS_ACTUAL_AUTH_WRITER_ADAPTER_READ_ONLY"

  }, null, 2));

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--baseline"].includes(mode)

  );

  assert.equal(
    process.argv.length,
    3
  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  if (mode === "--check") {

    assert.equal(raw, undefined);

    await preflight(true);

    assert.equal(
      checks.length,
      7
    );

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 7,

      databaseConnected: false,

      actualJournalArmed: false,

      actualWriterEnabled: false,

      authFunctionInvoked: false,

      newBusinessCommits: 0,

      productionCutover: false,

      status:

        "PASS_AUTH_ACTUAL_ADAPTER_PREFLIGHT"

    }, null, 2));

    return;

  }

  assert.ok(

    typeof raw === "string" &&

    raw.length > 0

  );

  /*
   * Repeat safety validation without
   * counting inherited / repeated checks.
   */

  const { parent, gate } =
    await preflight(false);

  assert.equal(
    checks.length,
    0
  );

  await actual(
    raw,
    parent,
    gate
  );

}


main().catch(error => {

  /*
   * Never print assertion actual/expected,
   * stack traces, credentials or SQL URLs.
   */

  console.error(

    "[AUTH ACTUAL ADAPTER FAILED]",

    phase,

    /^[A-Z][A-Z0-9_]{0,80}$/.test(
      error?.code || ""
    )

      ? error.code

      : "DETAIL_REDACTED",

    /^[A-Z][A-Z0-9_]{0,100}$/.test(
      error?.message || ""
    )

      ? error.message

      : "CHECK_FAILED"

  );

  process.exitCode = 1;

});
