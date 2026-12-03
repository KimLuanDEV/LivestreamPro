
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4B.1

   REGISTRATION WRITER ADAPTER
   REGISTRATION-SPECIFIC RECOVERY
   DURABLE ONE-TIME AUTHORIZATION
   IMMUTABLE SQL PARAMETERS

   OFFLINE VERIFICATION ONLY
   NO ACTUAL DATABASE MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");

const { performance } = require("node:perf_hooks");

const VERSION = "V22.0D.3B.7D.2B.2C.4B.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const PARENT =
  "lsp-render-gift-pk-parent-recovery-lab.js";

const FOUNDATION =
  "lsp-render-gift-pk-runtime-controller-lab.js";

const REGISTRATION =
  "lsp-account-registration.js";

const RECONCILIATION =
  "lsp-render-registration-reconciliation-lab.js";

const PERSISTENT_GATE =
  "lsp-render-auth-persistent-gate-lab.js";

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const PIN = Object.freeze({

  [PARENT]:
    "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",

  [FOUNDATION]:
    "dc429080df654baba6788bf97019f354fba3609e9a14a60fa8875074fbf1877f",

  [REGISTRATION]:
    "5a3bafe59f21d7c24fc7fc93fcc84b3f6d8f6620acfb96430893d748358c8b4c",

  [RECONCILIATION]:
    "33108eb365493f0f404186fd381a06f12cb340da29f9ebee1b49cc1659b4a6d5",

  [PERSISTENT_GATE]:
    "7500c00ce21a8d544443f6058f5cfc42ced17fc360c866ac9f8f2e65f8eaeff8",

  "lsp-account-registration.sql":
    "ff0bfb26aa9e2e1b36c95bb3988d940cc3ebef0ec8056d64b55181d9b7454cce"

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const json = value => JSON.stringify(value);

const clone = value => JSON.parse(json(value));

const normalize = sql =>
  sql.trim().replace(/\s+/g, " ");

const checks = [];

function pass(name) {

  checks.push(name);

  console.log(
    "[REGISTRATION WRITER]",
    name,
    "PASS"
  );

}


/* ==========================================
   EXACT SOURCE VERIFICATION
========================================== */

function pinned(file) {

  assert.ok(Object.hasOwn(PIN, file));

  const raw = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(raw),
    PIN[file],
    "SOURCE_CHANGED:" + file
  );

  return raw.toString("utf8");

}

function verifySources() {

  for (const file of Object.keys(PIN)) {
    pinned(file);
  }

  require("./" + RECONCILIATION)
    .verifySources();

}

function replaceOnce(source, before, after) {

  assert.equal(
    source.split(before).length,
    2,
    "OVERLAY_ANCHOR_CHANGED"
  );

  return source.replace(
    before,
    () => after
  );

}

function replacePattern(source, pattern, after) {

  const matches = [
    ...source.matchAll(
      new RegExp(pattern.source, "g")
    )
  ];

  assert.equal(
    matches.length,
    1,
    "WRITER_OVERLAY_ANCHOR_CHANGED"
  );

  return source.replace(
    pattern,
    () => after
  );

}

function compile(file, source, configure) {

  const filename = path.join(__dirname, file);

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = Module._nodeModulePaths(__dirname);

  if (configure) configure(m);

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   REGISTRATION-SPECIFIC RECOVERY STAGE

   Extend only the stage allowlist.
   Original source files remain unchanged.
========================================== */

function loadParent(enableRegistration = false) {

  let foundationSource = pinned(FOUNDATION);

  if (enableRegistration) {

    foundationSource = replacePattern(

      foundationSource,

      /"auth",\s*"gift",\s*"pk-open",\s*"pk-settlement"/,

      `"auth",
       "registration",
       "gift",
       "pk-open",
       "pk-settlement"`

    );

  }

  const foundationApi = compile(

    FOUNDATION,
    foundationSource

  );

  let source = pinned(PARENT);

  source = replaceOnce(

    source,

    "\nmain().catch(error => {",

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  source += `

module.exports = Object.freeze({

  guard,
  verifyRuntimeDirectory,
  createRuntimeGate,
  createFence,
  writeExclusive,
  RUNTIME_DIR

});

`;

  const parent = compile(

    PARENT,

    source,

    m => {

      const originalRequire =
        m.require.bind(m);

      m.require = id => {

        if (
          id === path.join(
            __dirname,
            FOUNDATION
          )
        ) {
          return foundationApi;
        }

        return originalRequire(id);

      };

    }

  );

  parent.guard();

  return parent;

}


/* ==========================================
   PRIVATE DURABLE EVIDENCE
========================================== */

function privateDirectory(directory) {

  const st = fs.lstatSync(directory);

  assert.ok(st.isDirectory());

  assert.equal(st.isSymbolicLink(), false);

  assert.equal(
    fs.realpathSync(directory),
    directory
  );

  assert.equal(st.mode & 0o077, 0);

  return st;

}

function readPrivate(file) {

  const fd = fs.openSync(

    file,

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW

  );

  try {

    const st = fs.fstatSync(fd);

    assert.ok(st.isFile());
    assert.equal(st.nlink, 1);
    assert.equal(st.mode & 0o077, 0);

    assert.ok(
      st.size > 0 &&
      st.size <= 16 * 1024 * 1024
    );

    return fs.readFileSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}

function fileHash(file) {

  return hash(readPrivate(file));

}

function sameDirectory(directory, initial) {

  const current = privateDirectory(directory);

  assert.equal(current.dev, initial.dev);
  assert.equal(current.ino, initial.ino);

}


/* ==========================================
   EXACT REGISTRATION PARAMETER SCOPE

   No auth issue_device grant is accepted.
========================================== */

function registrationScope(params) {

  assert.ok(
    Array.isArray(params) &&
    params.length === 4,
    "INVALID_REGISTRATION_PARAMETER_COUNT"
  );

  const [
    uid,
    passwordHash,
    securityHash,
    authVersion
  ] = params;

  assert.match(
    uid,
    /^runtime-v6-[a-f0-9]{32}$/
  );

  for (const value of [
    passwordHash,
    securityHash
  ]) {

    assert.match(
      value,
      /^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/
    );

  }

  assert.match(
    authVersion,
    /^[a-f0-9]{64}$/
  );

  return Object.freeze([
    uid,
    passwordHash,
    securityHash,
    authVersion
  ]);

}


/* ==========================================
   DURABLE REGISTRATION AUTHORIZATION

   Baseline and intent must be durable
   before the recovery journal is armed.
========================================== */

function createRegistrationGrant({

  parent,
  gate,
  evidenceDirectory,
  journalDirectory,
  operationId,
  before,
  transactionIdentity,
  verifyLock,
  verifyTransaction,
  now = () => performance.now()

}) {

  const reg = require("./" + RECONCILIATION);

  assert.match(

    operationId,

    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/

  );

  const evidenceIdentity =
    privateDirectory(evidenceDirectory);

  const journalIdentity =
    privateDirectory(journalDirectory);

  const tx = Object.freeze(
    clone(transactionIdentity)
  );

  const durableBaseline = clone(before);

  const baselineSha256 =
    reg.baselineDigest(durableBaseline);

  const files = {

    baseline: path.join(
      evidenceDirectory,
      "registration-baseline.json"
    ),

    intent: path.join(
      evidenceDirectory,
      "registration-intent.json"
    ),

    binding: path.join(
      evidenceDirectory,
      "registration-binding.json"
    ),

    journalBinding: path.join(
      evidenceDirectory,
      "registration-journal-binding.json"
    ),

    journal: path.join(
      journalDirectory,
      JOURNAL
    )

  };

  let state = "NEW";
  let capability;
  let bound;
  let deadline;

  const digests = {};

  function verifyDirectories() {

    parent.guard();

    sameDirectory(
      evidenceDirectory,
      evidenceIdentity
    );

    sameDirectory(
      journalDirectory,
      journalIdentity
    );

  }

  async function verifyAuthority() {

    verifyDirectories();

    assert.equal(
      await verifyLock(),
      true,
      "REGISTRATION_PARENT_LOCK_REQUIRED"
    );

    assert.deepEqual(

      await verifyTransaction(),

      tx,

      "REGISTRATION_TRANSACTION_CHANGED"

    );

    verifyDirectories();

  }

  function verifyEvidence() {

    verifyDirectories();

    for (const [name, digest] of
      Object.entries(digests)) {

      assert.equal(

        fileHash(files[name]),

        digest,

        "REGISTRATION_EVIDENCE_CHANGED:" + name

      );

    }

  }

  function persist(name, value) {

    parent.writeExclusive(
      files[name],
      value
    );

    digests[name] = fileHash(files[name]);

  }

  async function issue(params) {

    assert.equal(
      state,
      "NEW",
      "REGISTRATION_GRANT_ALREADY_USED"
    );

    state = "PREPARING";

    try {

      bound = registrationScope(params);

      await verifyAuthority();

      const intent = reg.buildIntent(
        bound,
        durableBaseline
      );

      /*
       * Only expected hashes are persisted.
       * Do not persist raw credential hashes.
       */

      persist("baseline", durableBaseline);

      persist("intent", {

        version: VERSION,

        operationId,

        stage: "registration",

        ...intent,

        paramsSha256: hash(json(bound)),

        baselineFileSha256: digests.baseline

      });

      persist("binding", {

        version: VERSION,

        operationId,

        action: "register_account",

        transactionIdentity: tx,

        paramsSha256: hash(json(bound)),

        intentSha256: digests.intent,

        baselineSha256

      });

      await verifyAuthority();

      verifyEvidence();

      const armed = await gate.prepareMutation({

        stage: "registration",

        operationId,

        verifyLock: async () => {

          await verifyAuthority();

          return true;

        }

      });

      assert.equal(armed.journalDurable, true);

      assert.equal(
        armed.operationId,
        operationId
      );

      digests.journal = fileHash(files.journal);

      assert.equal(
        digests.journal,
        armed.journalSha256
      );

      const journal = JSON.parse(
        readPrivate(files.journal)
      );

      assert.equal(
        journal.stage,
        "registration"
      );

      assert.equal(
        journal.operationId,
        operationId
      );

      assert.equal(
        journal.state,
        "RECONCILIATION_REQUIRED"
      );

      persist("journalBinding", {

        version: VERSION,

        operationId,

        journalSha256: digests.journal,

        bindingSha256: digests.binding,

        intentSha256: digests.intent

      });

      await verifyAuthority();

      verifyEvidence();

      deadline = now() + 30000;

      capability = Object.freeze({
        operationId
      });

      state = "ISSUED";

      return capability;

    } catch (error) {

      state = "DENIED";

      throw error;

    }

  }

  async function advance(
    expected,
    next,
    cap,
    params
  ) {

    assert.equal(
      state,
      expected,
      "INVALID_REGISTRATION_GRANT_STATE"
    );

    /*
     * Reserve state synchronously.
     * Concurrent attempts cannot reuse it.
     */

    state = "CHECKING";

    try {

      assert.equal(
        cap,
        capability,
        "INVALID_REGISTRATION_CAPABILITY"
      );

      assert.ok(
        now() <= deadline,
        "REGISTRATION_GRANT_EXPIRED"
      );

      assert.deepEqual(

        registrationScope(params),

        bound,

        "REGISTRATION_SCOPE_MISMATCH"

      );

      verifyEvidence();

      await verifyAuthority();

      verifyEvidence();

      assert.ok(
        now() <= deadline,
        "REGISTRATION_GRANT_EXPIRED"
      );

      state = next;

      return true;

    } catch (error) {

      state = "DENIED";

      throw error;

    }

  }

  return Object.freeze({

    issue,

    authorizeMutation: (cap, params) =>
      advance(
        "ISSUED",
        "MUTATION_AUTHORIZED",
        cap,
        params
      ),

    authorizeCommit: (cap, params) =>
      advance(
        "MUTATION_AUTHORIZED",
        "COMMIT_AUTHORIZED",
        cap,
        params
      ),

    status: () => state

  });

}


/* ==========================================
   EXACT WRITER SQL ALLOWLIST
========================================== */

const CONNECTION_SQL = normalize(`

  SELECT
    current_database() AS db,
    current_user AS username,
    current_setting('fsync') AS fsync,
    COALESCE((
      SELECT ssl
      FROM pg_stat_ssl
      WHERE pid = pg_backend_pid()
    ), false) AS tls

`);

const REGISTRATION_SQL = normalize(`

  SELECT
    lsp_accounts.register_account_v1(
      $1::text,
      $2::text,
      $3::text,
      $4::text
    ) AS result

`);


/* ==========================================
   SINGLE-USE REGISTRATION TRANSPORT

   Every SQL statement from the original
   writer must pass this state machine.
========================================== */

function createBoundPool({

  client,
  expected,
  guard,
  authorizeMutation,
  authorizeCommit

}) {

  const scope = Object.freeze([...expected]);

  assert.equal(scope.length, 3);

  let state = "NEW";
  let busy = false;
  let bound = null;
  let released = false;

  let mutationAttempts = 0;
  let commitAttempts = 0;

  const adapter = Object.freeze({

    async query(sql, params = []) {

      guard();

      assert.equal(released, false);
      assert.equal(busy, false);

      busy = true;

      try {

        const q = normalize(sql);

        if (q === "BEGIN") {

          assert.equal(state, "CONNECTED");
          assert.deepEqual(params, []);

          state = "BEGINNING";

          const result = await client.query(sql);

          assert.equal(result.command, "BEGIN");

          state = "BEGUN";

          return result;

        }

        if (
          q === "SET LOCAL synchronous_commit = on"
        ) {

          assert.equal(state, "BEGUN");
          assert.deepEqual(params, []);

          const result = await client.query(sql);

          assert.equal(result.command, "SET");

          state = "SYNC";

          return result;

        }

        if (q === CONNECTION_SQL) {

          assert.equal(state, "SYNC");
          assert.deepEqual(params, []);

          const result = await client.query(sql);

          assert.deepEqual(

            result.rows[0],

            {
              db: DB,
              username: USER,
              fsync: "on",
              tls: true
            }

          );

          state = "VERIFIED";

          return result;

        }

        if (q === REGISTRATION_SQL) {

          assert.equal(state, "VERIFIED");

          bound = registrationScope(params);

          assert.deepEqual(
            bound.slice(0, 3),
            scope,
            "REGISTRATION_INPUT_CHANGED"
          );

          state = "AUTHORIZING_MUTATION";

          assert.equal(

            await authorizeMutation(bound),

            true,

            "REGISTRATION_MUTATION_DENIED"

          );

          state = "MUTATING";

          mutationAttempts++;

          /*
           * Forward the immutable copy,
           * never the caller's mutable array.
           */

          const result = await client.query(
            sql,
            bound
          );

          assert.equal(result.rowCount, 1);
          assert.equal(result.rows[0].result.ok, true);

          assert.equal(
            result.rows[0].result.created,
            true
          );

          assert.equal(
            result.rows[0].result.uid,
            bound[0]
          );

          state = "MUTATED";

          return result;

        }

        if (q === "COMMIT") {

          assert.equal(state, "MUTATED");
          assert.deepEqual(params, []);

          state = "AUTHORIZING_COMMIT";

          assert.equal(

            await authorizeCommit(bound),

            true,

            "REGISTRATION_COMMIT_DENIED"

          );

          state = "COMMITTING";

          commitAttempts++;

          try {

            const result = await client.query(
              "COMMIT"
            );

            assert.equal(
              result.command,
              "COMMIT"
            );

            state = "COMMITTED";

            return result;

          } catch {

            state = "OUTCOME_UNKNOWN";

            throw new Error(
              "REGISTRATION_COMMIT_OUTCOME_UNKNOWN"
            );

          }

        }

        if (q === "ROLLBACK") {

          assert.deepEqual(params, []);

          assert.equal(commitAttempts, 0);

          assert.notEqual(state, "NEW");
          assert.notEqual(state, "ROLLED_BACK");

          const result = await client.query(
            "ROLLBACK"
          );

          assert.equal(result.command, "ROLLBACK");

          state = "ROLLED_BACK";

          return result;

        }

        throw new Error(
          "REGISTRATION_SQL_NOT_ALLOWLISTED"
        );

      } finally {

        busy = false;

      }

    },

    release(discard) {

      assert.equal(released, false);

      released = true;

      if (typeof client.release === "function") {

        client.release(
          discard === true ||
          state === "OUTCOME_UNKNOWN"
        );

      }

    }

  });

  return Object.freeze({

    async connect() {

      guard();

      assert.equal(
        state,
        "NEW",
        "REGISTRATION_POOL_ALREADY_USED"
      );

      state = "CONNECTED";

      return adapter;

    },

    async end() {

      /*
       * The actual parent owns the PostgreSQL
       * connection lifecycle.
       */

    },

    status() {

      return Object.freeze({

        state,
        released,
        mutationAttempts,
        commitAttempts

      });

    }

  });

}


/* ==========================================
   LOAD ACTUAL REGISTRATION SERVICE

   Lab-only in-memory substitutions:
   - Authority check
   - Connection pool
   - Database and connection identity

   Original registration logic is retained.
========================================== */

function loadRegistrationWriter(pool, guard) {

  let source = pinned(REGISTRATION);

  source = replacePattern(

    source,

    /  function assertAuthority\(\) \{[\s\S]*?\n  \}/,

    `  function assertAuthority() {
      module.labGuard();
    }`

  );

  source = replacePattern(

    source,

    /  function getPool\(\) \{[\s\S]*?\n  \}/,

    `  function getPool() {
      module.labGuard();
      pool = module.labPool;
      return pool;
    }`

  );

  source = replaceOnce(

    source,

    'const DATABASE = "livestreampro";',

    'const DATABASE = "' + DB + '";'

  );

  source = replaceOnce(

    source,

    'const ROLE = "lsp_account_creator_v1";',

    'const ROLE = "' + USER + '";'

  );

  const api = compile(

    REGISTRATION,

    source,

    m => {

      m.labGuard = guard;
      m.labPool = pool;

      const originalRequire =
        m.require.bind(m);

      /*
       * Production pool construction
       * is unavailable to the overlay.
       */

      m.require = id => {

        if (id === "./lsp-database") {

          return Object.freeze({

            getPool() {

              throw new Error(
                "PRODUCTION_POOL_DENIED"
              );

            }

          });

        }

        if (id === "pg") {

          return Object.freeze({

            Pool: class {

              constructor() {

                throw new Error(
                  "UNBOUND_POOL_DENIED"
                );

              }

            }

          });

        }

        return originalRequire(id);

      };

    }

  );

  return api.createRegistrationService();

}


/* ==========================================
   OFFLINE TEST FIXTURE

   No SQL connection.
   No actual authentication.
   No actual registration.
========================================== */

function fixtureBaseline(uid) {

  const fingerprint = {

    count: 0,

    sha256: hash("[]")

  };

  const tables = [

    "lsp_accounts.profiles",
    "lsp_accounts.credentials",
    "lsp_runtime.wallets",
    "lsp_runtime.relationships"

  ];

  const manifest = Object.fromEntries(

    Array.from(

      { length: 23 },

      (_, i) => [
        "lsp_fixture.t" + i,
        clone(fingerprint)
      ]

    )

  );

  manifest["lsp_accounts.trusted_devices"] =
    clone(fingerprint);

  const parts = {};

  for (const table of tables) {

    manifest[table] = clone(fingerprint);

    parts[table] = {

      remaining: clone(fingerprint),

      target: null

    };

  }

  return {

    uid,

    snapshot: {

      dbTimeMs: 100,

      usersPresent: false,

      usersSha256: hash("absent"),

      manifest,

      devices: [],

      triggers: []

    },

    parts

  };

}


/* ==========================================
   OFFLINE REGRESSION
========================================== */

async function main() {

  assert.equal(process.argv[2], "--check");

  assert.equal(
    process.env.RESTORE_URL,
    undefined
  );

  verifySources();

  const originalParent = loadParent(false);

  const parent = loadParent(true);

  const gateApi =
    require("./" + PERSISTENT_GATE);

  const actualGate =
    gateApi.createPersistentGate(originalParent);

  assert.equal(actualGate.assertClear(), true);

  pass("PINNED_SOURCES_AND_ACTUAL_GATE_CLEAR");

  const root = fs.mkdtempSync(
    path.join(
      fs.realpathSync(os.tmpdir()),
      "lsp-registration-writer-"
    )
  );

  const uid =
    "runtime-v6-" + "a".repeat(32);

  const passwordHash =
    "$2b$10$" + "A".repeat(53);

  const securityHash =
    "$2b$10$" + "B".repeat(53);

  const params = [

    uid,
    passwordHash,
    securityHash,
    "c".repeat(64)

  ];

  const before = fixtureBaseline(uid);

  const identity = {

    pid: 12345,

    xid: "10001",

    database: DB,

    username: USER,

    mode: "OFFLINE_FIXTURE"

  };

  function directory(name) {

    const d = fs.mkdtempSync(
      path.join(root, name + "-")
    );

    privateDirectory(d);

    return d;

  }

  function fence(api, d) {

    return api.createFence({

      directory: d,

      verifyDirectory: () =>
        privateDirectory(d)

    });

  }

  function setup(name) {

    const journalDirectory =
      directory(name + "-journal");

    const evidenceDirectory =
      directory(name + "-evidence");

    const gate = fence(
      parent,
      journalDirectory
    );

    let lock = true;
    let tx = clone(identity);
    let clock = 100;

    const grant = createRegistrationGrant({

      parent,

      gate,

      evidenceDirectory,

      journalDirectory,

      operationId: crypto.randomUUID(),

      before,

      transactionIdentity: identity,

      verifyLock: async () => lock,

      verifyTransaction: async () => clone(tx),

      now: () => clock

    });

    return {

      gate,
      grant,
      journalDirectory,
      evidenceDirectory,

      loseLock: () => { lock = false; },

      changeTx: () => { tx.xid = "99999"; },

      expire: () => { clock += 31000; }

    };

  }

  /*
   * 1. Original gate cannot arm registration.
   */

  const oldDirectory = directory("original");

  await assert.rejects(

    () => fence(
      originalParent,
      oldDirectory
    ).prepareMutation({

      stage: "registration",

      operationId: crypto.randomUUID(),

      verifyLock: async () => true

    })

  );

  assert.deepEqual(
    fs.readdirSync(oldDirectory),
    []
  );

  pass("ORIGINAL_STAGE_REMAINS_UNCHANGED");


  /*
   * 2. Separate registration stage and intent.
   */

  const valid = setup("valid");

  const cap = await valid.grant.issue(params);

  const journal = JSON.parse(

    readPrivate(
      path.join(valid.journalDirectory, JOURNAL)
    )

  );

  assert.equal(journal.stage, "registration");

  const intentBytes = readPrivate(

    path.join(
      valid.evidenceDirectory,
      "registration-intent.json"
    )

  );

  assert.equal(
    intentBytes.includes(passwordHash),
    false
  );

  assert.equal(
    intentBytes.includes(securityHash),
    false
  );

  pass("REGISTRATION_JOURNAL_AND_INTENT_DURABLE");


  /*
   * 3. Old controller must block new journal.
   */

  assert.throws(

    () => fence(
      originalParent,
      valid.journalDirectory
    ).assertClear()

  );

  pass("LEGACY_GATE_BLOCKS_REGISTRATION_JOURNAL");


  /*
   * 4. Exact one-time authorization.
   */

  assert.equal(

    await valid.grant.authorizeMutation(
      cap,
      params
    ),

    true

  );

  await assert.rejects(

    () => valid.grant.authorizeMutation(
      cap,
      params
    )

  );

  assert.equal(

    await valid.grant.authorizeCommit(
      cap,
      params
    ),

    true

  );

  await assert.rejects(

    () => valid.grant.authorizeCommit(
      cap,
      params
    )

  );

  pass("MUTATION_AND_COMMIT_REPLAY_DENIED");


  /*
   * 5. Reject issue_device parameter scope.
   */

  assert.throws(() => registrationScope([

    uid,

    "issue_device",

    "legacy",

    null,

    null,

    "b".repeat(64),

    null

  ]));

  pass("ISSUE_DEVICE_SCOPE_REJECTED");


  /*
   * 6. Reject modified SQL parameters.
   */

  const changed = setup("changed");

  const changedCap =
    await changed.grant.issue(params);

  await assert.rejects(

    () => changed.grant.authorizeMutation(

      changedCap,

      [...params.slice(0, 3), "d".repeat(64)]

    )

  );

  assert.equal(changed.grant.status(), "DENIED");

  pass("SQL_PARAMETER_SUBSTITUTION_DENIED");


  /*
   * 7. Reject lost parent lock.
   */

  const lost = setup("lost");

  const lostCap = await lost.grant.issue(params);

  lost.loseLock();

  await assert.rejects(

    () => lost.grant.authorizeMutation(
      lostCap,
      params
    )

  );

  pass("PARENT_LOCK_LOSS_DENIED");


  /*
   * 8. Reject changed transaction identity.
   */

  const tx = setup("transaction");

  const txCap = await tx.grant.issue(params);

  tx.changeTx();

  await assert.rejects(

    () => tx.grant.authorizeMutation(
      txCap,
      params
    )

  );

  pass("TRANSACTION_SUBSTITUTION_DENIED");


  /*
   * 9. Reject expired grants.
   */

  const expired = setup("expiry");

  const expiredCap =
    await expired.grant.issue(params);

  expired.expire();

  await assert.rejects(

    () => expired.grant.authorizeMutation(
      expiredCap,
      params
    )

  );

  pass("EXPIRED_REGISTRATION_GRANT_DENIED");


  /*
   * 10. Reject modified durable evidence.
   */

  const tampered = setup("tamper");

  const tamperedCap =
    await tampered.grant.issue(params);

  fs.appendFileSync(

    path.join(

      tampered.evidenceDirectory,

      "registration-intent.json"

    ),

    "\n"

  );

  await assert.rejects(

    () => tampered.grant.authorizeMutation(
      tamperedCap,
      params
    )

  );

  pass("DURABLE_EVIDENCE_TAMPER_DENIED");


  /*
   * 11. Exercise the real writer source
   * using an offline transport fixture.
   *
   * This is NOT a real PostgreSQL COMMIT.
   */

  const writerCase = setup("writer");

  let writerCap;
  let actualParams;

  const trace = [];

  const offlineClient = {

    async query(sql, values = []) {

      const q = normalize(sql);

      trace.push(q);

      if (q === "BEGIN") {

        return { command: "BEGIN" };

      }

      if (
        q === "SET LOCAL synchronous_commit = on"
      ) {

        return { command: "SET" };

      }

      if (q === CONNECTION_SQL) {

        return {

          rows: [{

            db: DB,

            username: USER,

            fsync: "on",

            tls: true

          }]

        };

      }

      if (q === REGISTRATION_SQL) {

        assert.equal(Object.isFrozen(values), true);

        assert.deepEqual(values, actualParams);

        return {

          rowCount: 1,

          rows: [{

            result: {

              ok: true,

              created: true,

              uid

            }

          }]

        };

      }

      if (q === "COMMIT") {

        assert.equal(

          writerCase.grant.status(),

          "COMMIT_AUTHORIZED"

        );

        return { command: "COMMIT" };

      }

      if (q === "ROLLBACK") {

        return { command: "ROLLBACK" };

      }

      throw new Error("OFFLINE_SQL_DENIED");

    }

  };

  const pool = createBoundPool({

    client: offlineClient,

    expected: params.slice(0, 3),

    guard: parent.guard,

    async authorizeMutation(values) {

      actualParams = Object.freeze([...values]);

      writerCap =
        await writerCase.grant.issue(values);

      return writerCase.grant.authorizeMutation(
        writerCap,
        values
      );

    },

    async authorizeCommit(values) {

      return writerCase.grant.authorizeCommit(
        writerCap,
        values
      );

    }

  });

  const service = loadRegistrationWriter(
    pool,
    parent.guard
  );

  const result = await service.registerAccount({

    uid,

    passwordHash,

    securityHash,

    assertAuthorized: () => true

  });

  assert.deepEqual(result, {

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

  assert.deepEqual(trace, [

    "BEGIN",

    "SET LOCAL synchronous_commit = on",

    CONNECTION_SQL,

    REGISTRATION_SQL,

    "COMMIT"

  ]);

  assert.match(actualParams[3], /^[a-f0-9]{64}$/);

  pass("ORIGINAL_WRITER_EXACT_PARAMETER_BINDING");


  /*
   * 12. The writer cannot open a second
   * transaction using the same adapter.
   */

  await assert.rejects(

    () => service.registerAccount({

      uid,

      passwordHash,

      securityHash,

      assertAuthorized: () => true

    })

  );

  assert.equal(
    pool.status().mutationAttempts,
    1
  );

  assert.equal(
    pool.status().commitAttempts,
    1
  );

  await service.close();

  pass("SECOND_WRITER_TRANSACTION_DENIED");


  /*
   * Preserve offline evidence.
   * Never remove the actual recovery journal.
   */

  assert.equal(actualGate.assertClear(), true);

  pass("ACTUAL_RECOVERY_GATE_UNCHANGED");

  assert.equal(checks.length, 14);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 14,

    offlineEvidenceDirectory: root,

    registrationStageVerified: true,

    durableRegistrationIntentVerified: true,

    actualWriterSourceExercisedOffline: true,

    immutableSqlParametersVerified: true,

    databaseConnected: false,

    actualRegistrationCommitCount: 0,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    productionCutover: false,

    status: "PASS_REGISTRATION_WRITER_PREFLIGHT"

  }, null, 2));

}

module.exports = Object.freeze({

  verifySources,

  loadParent,

  privateDirectory,

  readPrivate,

  fileHash,

  registrationScope,

  createRegistrationGrant,

  createBoundPool,

  loadRegistrationWriter

});

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[REGISTRATION WRITER FAILED]",

      error.code || error.name,

      /^[A-Z][A-Z0-9_:.-]{0,150}$/.test(
        error.message || ""
      )

        ? error.message

        : "DETAIL_REDACTED"

    );

    process.exitCode = 1;

  });

}
