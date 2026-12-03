
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4B.2

   ACTUAL REGISTRATION COMMIT
   PERSISTENT TRANSACTION AUTHORIZATION
   INDEPENDENT SQL RECONCILIATION

   EXACTLY ONE SYNTHETIC ACCOUNT
   NO AUTOMATIC JOURNAL CLEAR
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.7D.2B.2C.4B.2";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const ROOT = "/var/lsp-recovery";

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const MARKER =
  "controller-identity.json";

const ADAPTER =
  "lsp-render-registration-writer-lab.js";

const REG =
  "lsp-render-registration-reconciliation-lab.js";

const ZERO =
  "lsp-render-gift-pk-zero-boot-lab.js";

const GATE =
  "lsp-render-auth-persistent-gate-lab.js";

const CLASSIFIER =
  "lsp-render-auth-reconciliation-lab.js";

const PIN = Object.freeze({

  [ADAPTER]:
    "2fa6781ab4881c461bd044a26b065871c002ce9278cc67fee3cd664f05f8eaec",

  [REG]:
    "33108eb365493f0f404186fd381a06f12cb340da29f9ebee1b49cc1659b4a6d5",

  [ZERO]:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  [GATE]:
    "7500c00ce21a8d544443f6058f5cfc42ced17fc360c866ac9f8f2e65f8eaeff8",

  [CLASSIFIER]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  "lsp-account-registration.sql":
    "ff0bfb26aa9e2e1b36c95bb3988d940cc3ebef0ec8056d64b55181d9b7454cce"

});

const BASELINE_SHA =
  "534eb898d381b6064e8bd3020b173b1be5aae2b441fcb7676f1937b941878339";

const REHEARSAL_DIR =
  "/var/lsp-recovery/auth-binding-rehearsal-XMu28g";

const REHEARSAL_BASELINE_SHA =
  "0f56f8b5990665d605072f7cd094df2bf3e579480d5b14d83e83c62dd5bbf77f";

const REHEARSAL_RECEIPT_SHA =
  "31ee8c2dcd8a7f0e6f4f82017dd6a8214dd7e3e76d1e0f39a5c5d5b6a31097bd";

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const normalize = sql =>
  sql.trim().replace(/\s+/g, " ");

const checks = [];

let phase = "START";

let evidenceDirectory = null;

let commitAttempts = 0;

let commitAcknowledged = false;

let journalArmed = false;

function pass(name) {

  checks.push(name);

  console.log(
    "[REGISTRATION COMMIT]",
    name,
    "PASS"
  );

}


/* ==========================================
   SOURCE PINNING
========================================== */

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

function loadZero() {

  let source = pinned(ZERO);

  const needle =
    "\nmain().catch(error => {";

  assert.equal(
    source.split(needle).length,
    2,
    "ZERO_ENTRYPOINT_CHANGED"
  );

  source = source.replace(

    needle,

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  const filename = path.join(
    __dirname,
    ZERO
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m._compile(

    source +

    "\nmodule.exports = Object.freeze({" +
    "guard,loadWiring,financialUrl," +
    "verifyBaseline" +
    "});\n",

    filename

  );

  m.exports.guard();

  return m.exports;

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
   REUSE EXISTING VERIFIED CONTROLLERS
========================================== */

function loadContracts() {

  for (const file of Object.keys(PIN)) {

    pinned(file);

  }

  const adapter = require("./" + ADAPTER);
  const reg = require("./" + REG);
  const gateApi = require("./" + GATE);
  const classifier = require("./" + CLASSIFIER);

  adapter.verifySources();
  reg.verifySources();
  classifier.verifySources();

  const originalParent =
    adapter.loadParent(false);

  const parent =
    adapter.loadParent(true);

  const zero = loadZero();

  const actualGate =
    gateApi.createPersistentGate(originalParent);

  actualGate.assertClear();

  const rehearsal =
    gateApi.verifyRehearsal(classifier);

  assert.equal(

    rehearsal.evidenceDirectory,

    REHEARSAL_DIR

  );

  assert.equal(

    rehearsal.receiptSha256,

    REHEARSAL_RECEIPT_SHA

  );

  assert.equal(

    rehearsal.manifestSha256,

    BASELINE_SHA

  );

  assert.equal(

    rehearsal.evidenceHashes["baseline.json"],

    REHEARSAL_BASELINE_SHA

  );

  const oldBaselineBytes =
    adapter.readPrivate(

      path.join(
        REHEARSAL_DIR,
        "baseline.json"
      )

    );

  assert.equal(

    hash(oldBaselineBytes),

    REHEARSAL_BASELINE_SHA

  );

  actualGate.assertClear();

  const { loaded } =
    zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  return {

    adapter,
    reg,
    parent,
    zero,
    src,
    actualGate,

    oldBaseline:
      JSON.parse(oldBaselineBytes)

  };

}


/* ==========================================
   VERIFY EXACT REGISTRATION TABLE SHAPES
========================================== */

async function verifyColumns(db) {

  const tables = {

    "lsp_accounts.profiles": [

      "uid",
      "profile_data"

    ],

    "lsp_accounts.credentials": [

      "uid",
      "credential_data",
      "authorization_data"

    ],

    "lsp_runtime.wallets": [

      "uid",
      "opening_coins",
      "opening_received",
      "opening_deposit",
      "opening_sent",
      "coins",
      "coin_received",
      "coin_deposit",
      "coin_sent",
      "revision"

    ],

    "lsp_runtime.relationships": [

      "uid",
      "friends",
      "incoming_requests",
      "blocked_users",
      "revision"

    ]

  };

  for (const [name, columns] of
    Object.entries(tables)) {

    const [schema, table] = name.split(".");

    const q = await db.query(`

      SELECT column_name

      FROM information_schema.columns

      WHERE table_schema = $1

        AND table_name = $2

      ORDER BY column_name

    `, [schema, table]);

    assert.deepEqual(

      q.rows.map(x => x.column_name).sort(),

      [...columns].sort(),

      "REGISTRATION_COLUMN_CHANGED:" + name

    );

  }

}


/* ==========================================
   VERIFY LIVE REGISTRATION SQL AUTHORITY
========================================== */

async function verifySqlAuthority(db) {

  const signature =
    "lsp_accounts.register_account_v1" +
    "(text,text,text,text)";

  const q = await db.query(`

    SELECT

      p.prosrc AS body,

      p.prosecdef AS security_definer,

      p.proconfig AS configuration,

      l.lanname AS language,

      has_function_privilege(

        current_user,
        p.oid,
        'EXECUTE'

      ) AS executable,

      EXISTS (

        SELECT 1

        FROM aclexplode(

          COALESCE(

            p.proacl,

            acldefault('f', p.proowner)

          )

        ) a

        WHERE a.grantee = 0

          AND a.privilege_type = 'EXECUTE'

      ) AS public_execute

    FROM pg_proc p

    JOIN pg_language l
      ON l.oid = p.prolang

    WHERE p.oid = to_regprocedure($1)

  `, [signature]);

  assert.equal(q.rowCount, 1);

  const row = q.rows[0];

  const source = pinned(
    "lsp-account-registration.sql"
  ).split("$function$");

  assert.equal(source.length, 3);

  assert.equal(

    hash(row.body.trim()),

    hash(source[1].trim()),

    "LIVE_REGISTRATION_FUNCTION_CHANGED"

  );

  assert.equal(row.security_definer, true);

  assert.equal(row.language, "plpgsql");

  assert.equal(row.executable, true);

  assert.equal(row.public_execute, false);

  assert.deepEqual(

    row.configuration,

    ["search_path=pg_catalog, pg_temp"]

  );

}


/* ==========================================
   VERIFY PINNED TRIGGER INVENTORY
========================================== */

function verifyTriggers(before, oldBaseline) {

  const R = "lsp_runtime.relationships";

  const existing =
    before.snapshot.triggers.filter(

      x => x.table !== R

    );

  assert.deepEqual(

    existing,

    oldBaseline.triggers,

    "REGISTRATION_BASELINE_TRIGGER_CHANGED"

  );

  const expected = [

    [

      "RI_ConstraintTrigger_c_21297",

      "INSERT",

      "RI_FKey_check_ins",

      "1fb27f5e28adb2459b50710e06e589994dbce63be44d164630b1c0e929b5f0b7"

    ],

    [

      "RI_ConstraintTrigger_c_21298",

      "UPDATE",

      "RI_FKey_check_upd",

      "f7bc324f04c13acc429da6d04d030ffe2a97edd2c30373425893448a5e6fd977"

    ]

  ].map(([trigger, event, fn, functionSha256]) => ({

    table: R,

    trigger,

    enabled: "O",

    internal: true,

    function: "pg_catalog." + fn,

    triggerSha256: hash(

      `CREATE CONSTRAINT TRIGGER "${trigger}" AFTER ${event} ON lsp_runtime.relationships FROM lsp_accounts.profiles NOT DEFERRABLE INITIALLY IMMEDIATE FOR EACH ROW EXECUTE FUNCTION "${fn}"()`

    ),

    functionSha256

  }));

  assert.deepEqual(

    before.snapshot.triggers.filter(

      x => x.table === R

    ),

    expected,

    "RELATIONSHIP_TRIGGER_CHANGED"

  );

}


/* ==========================================
   FRESH SYNTHETIC UID ELIGIBILITY
========================================== */

async function verifyEligibility(db, uid) {

  const q = await db.query(`

    SELECT

      EXISTS (

        SELECT 1

        FROM lsp_migration.accounts

        WHERE uid = $1

      ) AS migrated,

      EXISTS (

        SELECT 1

        FROM lsp_accounts.closures

        WHERE uid = $1

      ) AS closed,

      EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones

        WHERE uid_hash = $2

      ) AS reserved

  `, [uid, hash(uid)]);

  assert.deepEqual(q.rows[0], {

    migrated: false,

    closed: false,

    reserved: false

  });

}


/* ==========================================
   ACTUAL MUTATION COORDINATOR
========================================== */

async function actual(raw) {

  phase = "LOAD_VERIFIED_CONTRACTS";

  const {

    adapter,
    reg,
    parent,
    zero,
    src,
    actualGate,
    oldBaseline

  } = loadContracts();

  const url =
    zero.financialUrl(raw, src);

  const { Client } = require("pg");

  const bcrypt = require("bcrypt");

  const options = {

    connectionString: url,

    ssl: {

      rejectUnauthorized: false

    },

    options:

      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 3000,

    idle_in_transaction_session_timeout: 60000

  };

  const observer = new Client({

    ...options,

    application_name:

      "LSP-V22-Registration-Independent-Observer"

  });

  const writer = new Client({

    ...options,

    application_name:

      "LSP-V22-Registration-Actual-Writer"

  });

  let poisoned = false;

  let observerConnected = false;

  let writerConnected = false;

  let writerClosed = false;

  let writerReady = false;

  let parentPid;

  let writerPid;

  let initialTx;

  let before;

  let after;

  let grant;

  let capability;

  let intent;

  let pool;

  let journalSha256;

  let receipt;

  let resultManifestSha256;

  let operationId = crypto.randomUUID();

  const uid =

    "runtime-v6-" +

    crypto.randomBytes(16).toString("hex");

  const journalPath = path.join(

    parent.RUNTIME_DIR,

    JOURNAL

  );

  const runtimeIdentity =
    parent.verifyRuntimeDirectory();

  observer.on("error", () => {

    poisoned = true;

  });

  writer.on("error", () => {

    poisoned = true;

  });


  /* ========================================
     STRICT RUNTIME AUTHORITY
  ======================================== */

  function guard() {

    parent.guard();
    zero.guard();

    assert.equal(
      poisoned,
      false,
      "DATABASE_CONNECTION_POISONED"
    );

    const st =
      parent.verifyRuntimeDirectory();

    assert.equal(st.dev, runtimeIdentity.dev);

    assert.equal(st.ino, runtimeIdentity.ino);

  }

  function assertJournal() {

    guard();

    assert.ok(journalSha256);

    assert.equal(

      adapter.fileHash(journalPath),

      journalSha256,

      "ACTUAL_REGISTRATION_JOURNAL_CHANGED"

    );

    const journal = JSON.parse(

      adapter.readPrivate(journalPath)

    );

    assert.equal(
      journal.operationId,
      operationId
    );

    assert.equal(
      journal.stage,
      "registration"
    );

    assert.equal(

      journal.state,

      "RECONCILIATION_REQUIRED"

    );

    assert.deepEqual(

      fs.readdirSync(
        parent.RUNTIME_DIR
      ).sort(),

      [MARKER, JOURNAL].sort()

    );

  }


  /* ========================================
     VERIFY MAIN PARENT LOCK AND PEERS
  ======================================== */

  async function verifyParent(expectedPids) {

    guard();

    const q = await observer.query(`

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

    assert.equal(q.rows[0].n, 1);

    const p = await observer.query(`

      SELECT pid

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

      ORDER BY pid

    `);

    assert.deepEqual(

      p.rows.map(x => x.pid),

      [...expectedPids].sort((a, b) => a - b),

      "UNEXPECTED_DATABASE_PEERS"

    );

    const prepared = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database = current_database()

    `);

    assert.equal(prepared.rows[0].n, 0);

    return true;

  }


  /* ========================================
     VERIFY SECONDARY FENCE OWNERSHIP
  ======================================== */

  async function verifyFence(pid) {

    const q = await observer.query(`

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

    `, [LOCK, FENCE, pid]);

    assert.equal(

      q.rows[0].n,

      1,

      "SECONDARY_FENCE_NOT_OWNED"

    );

    return true;

  }

  async function acquireObserverFence() {

    const q = await observer.query(

      "SELECT pg_try_advisory_lock(" +
      "$1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    assert.equal(q.rows[0].ok, true);

    await verifyFence(parentPid);

  }

  async function releaseObserverFence() {

    const q = await observer.query(

      "SELECT pg_advisory_unlock(" +
      "$1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    assert.equal(q.rows[0].ok, true);

  }


  /* ========================================
     IMMUTABLE TRANSACTION IDENTITY
  ======================================== */

  async function transactionIdentity() {

    const q = await writer.query(`

      SELECT

        pg_backend_pid() AS pid,

        pg_current_xact_id()::text AS xid,

        transaction_timestamp()::text AS started,

        current_database() AS db,

        current_user AS username,

        session_user AS session_role,

        current_setting(
          'transaction_read_only'
        ) AS ro,

        current_setting(
          'transaction_isolation'
        ) AS isolation,

        current_setting(
          'synchronous_commit'
        ) AS sync,

        current_setting('fsync') AS fsync

    `);

    const tx = q.rows[0];

    assert.equal(tx.pid, writerPid);

    assert.equal(tx.db, DB);

    assert.equal(tx.username, USER);

    assert.equal(tx.session_role, USER);

    assert.equal(tx.ro, "off");

    assert.equal(tx.isolation, "serializable");

    assert.equal(tx.sync, "on");

    assert.equal(tx.fsync, "on");

    assert.match(tx.xid, /^[0-9]+$/);

    return tx;

  }

  async function verifyWriterLock() {

    await verifyParent([parentPid, writerPid]);

    await verifyFence(writerPid);

    return true;

  }


  /* ========================================
     BEGIN ACTUAL CHECKPOINT
  ======================================== */

  try {

    phase = "CONNECT_PARENT";

    await observer.connect();

    observerConnected = true;

    await src.h.verifyConnection(observer);

    assert.equal(

      (await observer.query(

        "SHOW default_transaction_read_only"

      )).rows[0].default_transaction_read_only,

      "on"

    );

    const lock = await observer.query(

      "SELECT pg_try_advisory_lock(" +
      "$1::bigint) AS ok," +
      "pg_backend_pid() AS pid",

      [LOCK]

    );

    assert.equal(lock.rows[0].ok, true);

    parentPid = lock.rows[0].pid;

    await verifyParent([parentPid]);

    await acquireObserverFence();

    actualGate.assertClear();

    phase = "VERIFY_BASELINE";

    const state =
      await src.h.snapshot(observer);

    zero.verifyBaseline(src, state);

    await verifyColumns(observer);

    await verifySqlAuthority(observer);

    before = await reg.captureRegistration(

      observer,

      uid

    );

    reg.assertFresh(before);

    verifyTriggers(before, oldBaseline);

    await verifyEligibility(observer, uid);

    await verifyParent([parentPid]);

    await verifyFence(parentPid);

    actualGate.assertClear();

    console.log(

      "[INHERITED PREFLIGHT] PASS"

    );


    /* ======================================
       PERSISTENT SYNTHETIC LOGIN FIXTURE

       Never print these values.
       Store outside actual gate directory.
    ====================================== */

    phase = "PERSISTENT_EVIDENCE_DIRECTORY";

    evidenceDirectory = fs.mkdtempSync(

      path.join(
        ROOT,
        "actual-registration-"
      )

    );

    syncDirectory(ROOT);

    const evidenceIdentity =
      adapter.privateDirectory(evidenceDirectory);

    assert.equal(

      evidenceIdentity.dev,

      runtimeIdentity.dev

    );

    const password =

      crypto.randomBytes(24).toString("hex");

    const securityCode = String(

      crypto.randomInt(100000, 1000000)

    );

    const passwordHash = await bcrypt.hash(

      password,

      10

    );

    const securityHash = await bcrypt.hash(

      securityCode,

      10

    );

    const fixturePath = path.join(

      evidenceDirectory,

      "synthetic-login.private.json"

    );

    parent.writeExclusive(fixturePath, {

      version: VERSION,

      operationId,

      uid,

      password,

      securityCode,

      syntheticOnly: true,

      database: DB,

      productionCutover: false

    });

    const fixtureSha256 =
      adapter.fileHash(fixturePath);

    function verifyFixture() {

      const current =
        adapter.privateDirectory(
          evidenceDirectory
        );

      assert.equal(
        current.dev,
        evidenceIdentity.dev
      );

      assert.equal(
        current.ino,
        evidenceIdentity.ino
      );

      assert.equal(

        adapter.fileHash(fixturePath),

        fixtureSha256

      );

    }

    verifyFixture();

    pass("SYNTHETIC_LOGIN_FIXTURE_DURABLE");


    /* ======================================
       OPEN WRITER CONNECTION

       Parent releases only secondary fence.
       Main lock remains held.
    ====================================== */

    phase = "CONNECT_ACTUAL_WRITER";

    await releaseObserverFence();

    await writer.connect();

    writerConnected = true;

    await src.h.verifyConnection(writer);

    writerPid = (

      await writer.query(

        "SELECT pg_backend_pid() AS pid"

      )

    ).rows[0].pid;

    assert.notEqual(writerPid, parentPid);

    assert.equal(

      (await writer.query(

        "SHOW default_transaction_read_only"

      )).rows[0].default_transaction_read_only,

      "on"

    );

    await verifyParent([parentPid, writerPid]);

    pass("SEPARATE_ACTUAL_WRITER_CONNECTION");

    const gate = parent.createRuntimeGate();

    let transportBegun = false;

    let transportMutationCount = 0;

    let transportCommitCount = 0;


    /* ======================================
       WRITER TRANSPORT INTERCEPTOR

       The actual registration adapter
       maintains its own exact SQL allowlist.
    ====================================== */

    const transport = {

      async query(sql, params = []) {

        guard();

        const q = normalize(sql);

        if (q === "BEGIN") {

          assert.equal(transportBegun, false);

          assert.deepEqual(params, []);

          actualGate.assertClear();

          await verifyParent([parentPid, writerPid]);

          const begun =
            await writer.query("BEGIN");

          transportBegun = true;

          await writer.query(

            "SET TRANSACTION " +

            "ISOLATION LEVEL SERIALIZABLE " +

            "READ WRITE"

          );

          const lock = await writer.query(

            "SELECT pg_try_advisory_xact_lock(" +
            "$1::int,$2::int) AS ok",

            [LOCK, FENCE]

          );

          assert.equal(lock.rows[0].ok, true);

          await verifyWriterLock();

          pass("WRITER_TRANSACTION_FENCE_ACQUIRED");

          return begun;

        }

        if (q === "ROLLBACK") {

          assert.equal(
            transportCommitCount,
            0
          );

          writerReady = false;

          return writer.query("ROLLBACK");

        }

        assert.equal(transportBegun, true);

        if (

          q === "SET LOCAL synchronous_commit = on"

        ) {

          return writer.query(q);

        }

        if (

          q === normalize(`

            SELECT

              current_database() AS db,

              current_user AS username,

              current_setting('fsync') AS fsync,

              COALESCE((

                SELECT ssl

                FROM pg_stat_ssl

                WHERE pid = pg_backend_pid()

              ), false) AS tls

          `)

        ) {

          const result =
            await writer.query(sql, params);

          initialTx = Object.freeze(

            await transactionIdentity()

          );

          await verifyWriterLock();

          writerReady = true;

          pass("ACTUAL_TRANSACTION_IDENTITY_BOUND");

          return result;

        }

        if (

          q === normalize(`

            SELECT

              lsp_accounts.register_account_v1(

                $1::text,

                $2::text,

                $3::text,

                $4::text

              ) AS result

          `)

        ) {

          assert.equal(writerReady, true);

          assert.equal(
            transportMutationCount,
            0
          );

          assert.equal(
            Object.isFrozen(params),
            true
          );

          assert.equal(

            grant.status(),

            "MUTATION_AUTHORIZED"

          );

          assertJournal();

          verifyFixture();

          await verifyWriterLock();

          assert.deepEqual(

            await transactionIdentity(),

            initialTx

          );

          transportMutationCount++;

          const result =
            await writer.query(sql, params);

          assert.equal(result.rowCount, 1);

          assert.equal(
            result.rows[0].result.ok,
            true
          );

          assert.equal(
            result.rows[0].result.created,
            true
          );

          assert.equal(
            result.rows[0].result.uid,
            uid
          );

          pass("ACTUAL_REGISTRATION_FUNCTION_EXECUTED");

          return result;

        }

        if (q === "COMMIT") {

          assert.equal(
            transportMutationCount,
            1
          );

          assert.equal(
            transportCommitCount,
            0
          );

          assert.equal(

            grant.status(),

            "COMMIT_AUTHORIZED"

          );

          assertJournal();

          verifyFixture();

          await verifyWriterLock();

          assert.deepEqual(

            await transactionIdentity(),

            initialTx

          );

          /*
           * Persist the COMMIT attempt
           * before transmitting COMMIT.
           */

          parent.writeExclusive(

            path.join(

              evidenceDirectory,

              "registration-commit-attempt.json"

            ),

            {

              version: VERSION,

              operationId,

              uid,

              transactionIdentity: initialTx,

              journalSha256,

              bindingSha256: adapter.fileHash(

                path.join(

                  evidenceDirectory,

                  "registration-binding.json"

                )

              ),

              state: "COMMIT_ATTEMPTED"

            }

          );

          pass("COMMIT_ATTEMPT_DURABLY_RECORDED");

          transportCommitCount++;

          commitAttempts++;

          const committed =
            await writer.query("COMMIT");

          assert.equal(

            committed.command,

            "COMMIT"

          );

          commitAcknowledged = true;

          writerReady = false;

          parent.writeExclusive(

            path.join(

              evidenceDirectory,

              "registration-commit-ack.json"

            ),

            {

              version: VERSION,

              operationId,

              uid,

              transactionIdentity: initialTx,

              journalSha256,

              command: "COMMIT",

              attemptSha256: adapter.fileHash(

                path.join(

                  evidenceDirectory,

                  "registration-commit-attempt.json"

                )

              )

            }

          );

          pass("ACTUAL_DURABLE_COMMIT_ACKNOWLEDGED");

          return committed;

        }

        throw new Error(

          "ACTUAL_REGISTRATION_SQL_DENIED"

        );

      }

    };


    /* ======================================
       BIND ACTUAL WRITER PARAMETERS

       The original registration writer
       generates its own authVersion.

       Never substitute it.
    ====================================== */

    pool = adapter.createBoundPool({

      client: transport,

      expected: [

        uid,

        passwordHash,

        securityHash

      ],

      guard,

      async authorizeMutation(params) {

        phase = "DURABLE_REGISTRATION_GRANT";

        assert.equal(writerReady, true);

        actualGate.assertClear();

        await verifyWriterLock();

        verifyFixture();

        /*
         * Recheck independent SQL baseline
         * immediately before arming journal.
         */

        const fresh =
          await reg.captureRegistration(

            observer,

            uid

          );

        reg.assertFresh(fresh);

        intent = reg.buildIntent(params, before);

        assert.equal(

          reg.classify({

            before,

            after: fresh,

            intent

          }),

          "MATCH_NO_DELTA"

        );

        await verifyEligibility(observer, uid);

        await verifySqlAuthority(observer);

        await verifyWriterLock();

        actualGate.assertClear();

        grant = adapter.createRegistrationGrant({

          parent,

          gate,

          evidenceDirectory,

          journalDirectory:

            parent.RUNTIME_DIR,

          operationId,

          before,

          transactionIdentity: initialTx,

          verifyLock: verifyWriterLock,

          verifyTransaction:

            transactionIdentity

        });

        capability =
          await grant.issue(params);

        journalArmed = true;

        journalSha256 =
          adapter.fileHash(journalPath);

        assertJournal();

        verifyFixture();

        assert.equal(

          await grant.authorizeMutation(

            capability,

            params

          ),

          true

        );

        pass("ACTUAL_REGISTRATION_GRANT_DURABLE");

        return true;

      },

      async authorizeCommit(params) {

        phase = "AUTHORIZE_ACTUAL_COMMIT";

        assertJournal();

        verifyFixture();

        await verifyWriterLock();

        return grant.authorizeCommit(

          capability,

          params

        );

      }

    });

    const service =

      adapter.loadRegistrationWriter(

        pool,

        guard

      );

    phase = "EXECUTE_ACTUAL_REGISTRATION";

    const registered =

      await service.registerAccount({

        uid,

        passwordHash,

        securityHash,

        assertAuthorized: () => {

          guard();

          return writerReady === true;

        }

      });

    assert.deepEqual(registered, {

      ok: true,

      uid,

      created: true

    });

    assert.deepEqual(pool.status(), {

      state: "COMMITTED",

      released: true,

      mutationAttempts: 1,

      commitAttempts: 1

    });

    assert.equal(transportMutationCount, 1);

    assert.equal(transportCommitCount, 1);

    assert.equal(commitAttempts, 1);

    assert.equal(commitAcknowledged, true);

    await service.close();

    await writer.end();

    writerClosed = true;

    await verifyParent([parentPid]);

    /*
     * The writer transaction has ended.
     * The parent may now acquire secondary
     * fence for independent reconciliation.
     */

    await acquireObserverFence();

    pass("WRITER_CLOSED_AND_FENCE_TRANSFERRED");


    /* ======================================
       INDEPENDENT POST-COMMIT SQL SNAPSHOT
    ====================================== */

    phase = "INDEPENDENT_SQL_RECONCILIATION";

    assertJournal();

    after = await reg.captureRegistration(

      observer,

      uid

    );

    assert.equal(

      reg.classify({

        before,

        after,

        intent

      }),

      "MATCH_REGISTRATION_DELTA"

    );

    const manifest =
      after.snapshot.manifest;

    assert.equal(

      Object.keys(manifest).length,

      28

    );

    for (const table of [

      "lsp_accounts.profiles",

      "lsp_accounts.credentials",

      "lsp_runtime.wallets",

      "lsp_runtime.relationships"

    ]) {

      assert.equal(

        manifest[table].count,

        7

      );

    }

    assert.equal(

      manifest["lsp_accounts.trusted_devices"].count,

      4

    );

    assert.equal(

      after.snapshot.usersPresent,

      false

    );

    const finalState =

      await src.h.snapshot(observer);

    assert.equal(finalState.wallets.length, 7);

    assert.equal(finalState.ops.length, 28);

    assert.equal(finalState.ledger.length, 35);

    assert.equal(finalState.holds.length, 5);

    src.h.reconcile(finalState);

    pass("INDEPENDENT_FOUR_RECORD_SQL_DELTA");

    pass("EXISTING_FINANCIAL_AND_DEVICE_STATE_UNCHANGED");

    resultManifestSha256 = hash(

      JSON.stringify(manifest)

    );

    parent.writeExclusive(

      path.join(

        evidenceDirectory,

        "registration-after.json"

      ),

      after

    );


    /* ======================================
       PERSISTENT COMMIT RECEIPT

       Do not clear the actual journal.
    ====================================== */

    phase = "PERSISTENT_REGISTRATION_RECEIPT";

    await verifyParent([parentPid]);

    await verifyFence(parentPid);

    assertJournal();

    verifyFixture();

    const evidenceNames = [

      "synthetic-login.private.json",

      "registration-baseline.json",

      "registration-intent.json",

      "registration-binding.json",

      "registration-journal-binding.json",

      "registration-commit-attempt.json",

      "registration-commit-ack.json",

      "registration-after.json"

    ];

    const evidenceHashes =

      Object.fromEntries(

        evidenceNames.map(name => [

          name,

          adapter.fileHash(

            path.join(evidenceDirectory, name)

          )

        ])

      );

    parent.writeExclusive(

      path.join(

        evidenceDirectory,

        "registration-receipt.json"

      ),

      {

        version: VERSION,

        operationId,

        uid,

        database: DB,

        databaseUser: USER,

        parentBackendPid: parentPid,

        writerTransaction: initialTx,

        baselineManifestSha256:

          BASELINE_SHA,

        resultManifestSha256,

        baselineSha256:

          reg.baselineDigest(before),

        afterSha256:

          reg.baselineDigest(after),

        evidenceHashes,

        journalSha256,

        classification:

          "MATCH_REGISTRATION_DELTA",

        actualRegistrationCommitCount: 1,

        accountsBefore: 6,

        accountsAfter: 7,

        journalCleared: false,

        productionCutover: false

      }

    );

    receipt = adapter.fileHash(

      path.join(

        evidenceDirectory,

        "registration-receipt.json"

      )

    );

    assertJournal();

    pass("DURABLE_RECEIPT_WITH_JOURNAL_RETAINED");

    await releaseObserverFence();

    const unlocked = await observer.query(

      "SELECT pg_advisory_unlock(" +

      "$1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(unlocked.rows[0].ok, true);

  } finally {

    try {

      if (

        writerConnected &&

        !writerClosed

      ) {

        await writer.end();

      }

    } finally {

      if (observerConnected) {

        await observer.end();

      }

    }

  }

  pass("ACTUAL_DATABASE_CONNECTIONS_CLOSED");

  assert.equal(checks.length, 13);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 13,

    database: DB,

    uid,

    operationId,

    evidenceDirectory,

    receiptSha256: receipt,

    journalSha256,

    baselineManifestSha256: BASELINE_SHA,

    resultManifestSha256,

    classification:

      "MATCH_REGISTRATION_DELTA",

    actualRegistrationCommitCount: 1,

    actualCommitAttempts: commitAttempts,

    actualJournalArmed: true,

    actualJournalCleared: false,

    recoveryRequired: true,

    accounts: 7,

    wallets: 7,

    operations: 28,

    ledger: 35,

    holds: 5,

    trustedDevices: 4,

    manifestTables: 28,

    usersJsonPresent: false,

    actualWriterEnabled: false,

    productionCutover: false,

    status:

      "PASS_ACTUAL_REGISTRATION_COMMIT"

  }, null, 2));

}


/* ==========================================
   ENTRYPOINT

   Never print SQL errors, URLs,
   parameters or credential values.
========================================== */

const raw = process.env.RESTORE_URL;

delete process.env.RESTORE_URL;

Promise.resolve().then(async () => {

  if (process.argv[2] === "--check") {

    assert.equal(raw, undefined);

    loadContracts();

    console.log(JSON.stringify({

      version: VERSION,

      sourceAndInheritedGateVerified: true,

      databaseConnected: false,

      actualRegistrationCommitCount: 0,

      productionCutover: false,

      status:

        "PASS_REGISTRATION_COMMIT_PREFLIGHT"

    }, null, 2));

    return;

  }

  assert.equal(

    process.argv[2],

    "--commit-one-registration"

  );

  assert.equal(

    process.argv[3],

    "CONFIRM_ISOLATED_LAB"

  );

  assert.equal(process.argv.length, 4);

  assert.ok(raw);

  await actual(raw);

}).catch(error => {

  console.error(

    "[ACTUAL REGISTRATION FAILED]",

    JSON.stringify({

      phase,

      code:

        /^[A-Z0-9_]{1,64}$/.test(

          String(error.code || "")

        )

          ? error.code

          : error.name,

      evidenceDirectory,

      journalArmed,

      commitAttempts,

      commitAcknowledged,

      automaticRetry: false,

      productionCutover: false,

      status:

        "STOP_AND_INSPECT_PERSISTENT_RECOVERY"

    }, null, 2)

  );

  process.exitCode = 1;

});
