
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4C.3

   ACTUAL AUTHENTICATION COMMIT
   EXACTLY ONE TRUSTED DEVICE ISSUANCE

   DURABLE PRE-JOURNAL EVIDENCE
   FRESH TRANSACTION AUTHORIZATION
   INDEPENDENT COMMITTED XID VERIFICATION

   NO AUTOMATIC RETRY
   NO JOURNAL CLEAR
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");
const { performance } = require("node:perf_hooks");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4C.3";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const UID =
  "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

const ROOT = "/var/lsp-recovery";

const ACTUAL = path.join(
  ROOT, "actual-parent-v22"
);

const REGISTRATION = path.join(
  ROOT, "actual-registration-bmWrU3"
);

const PREVIOUS = path.join(
  ROOT, "actual-auth-binding-5XJQbb"
);

const JOURNAL =
  "gift-pk-reconciliation-required.json";

const TABLE =
  "lsp_accounts.trusted_devices";

const MANIFEST_SHA =
  "86bc0e86239d5c0562c864a90cf739b1706cb0a8dd93bf66a608a6a0092a29b9";

const ADAPTER =
  "lsp-render-auth-actual-writer-lab.js";

const BINDING =
  "lsp-render-auth-actual-binding-lab.js";

const PIN = Object.freeze({

  [ADAPTER]:
    "f973bb17fba21062a5ebb3c410563d896c5eae0ff2e65c7fb31782b499601868",

  [BINDING]:
    "b11bfec83a2d89a578dd36b09663062bae53706ac71ef0dd9cbb21c2f330077a"

});

const ADAPTER_RECEIPT_SHA =
  "8df8aab7af33a8c7d2e605a9286d90f5b34ad58b562cc4d10e4b97e5d3f6a217";

const BINDING_RECEIPT_SHA =
  "2abb44cf3506e79767a5ee0d731fa52d6f37a7d74f24321dd66e04c68b1bedec";

const REHEARSAL_JOURNAL_SHA =
  "af286c3b704490167b5f4c072e4028d59963721368e2fe644fea95f9ae8abdf6";

const REHEARSAL_ID =
  "47070e70-ba2a-4a99-9c86-9f11fd0038fe";

const REHEARSAL_XID = "13000";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const json = value =>
  JSON.stringify(value);

const checks = [];

let phase = "START";

let actualJournalArmed = false;
let mutationAttempted = false;
let commitAttempted = false;
let commitAcknowledged = false;

let activeEvidenceDirectory = null;


function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[AUTH ACTUAL COMMIT]",
    name,
    "PASS"
  );

}


/* ==========================================
   PINNED CONTROLLER LOADING

   Do not execute inherited entrypoints.
========================================== */

function load(file, names) {

  const filename = path.join(
    __dirname, file
  );

  const bytes = fs.readFileSync(filename);

  assert.equal(
    hash(bytes),
    PIN[file],
    "CONTROLLER_SOURCE_CHANGED"
  );

  let source = bytes.toString("utf8");

  const mark = "\nmain().catch(error => {";

  assert.equal(
    source.split(mark).length,
    2
  );

  source = source.replace(

    mark,

    "\nif (require.main === module) main().catch(error => {"

  );

  source +=
    "\nmodule.exports = Object.freeze({" +
    names.join(",") +
    "});\n";

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m._compile(source, filename);

  return m.exports;

}


function loadControllers() {

  const api = load(ADAPTER, [

    "preflight",
    "helpers",
    "pinned",
    "privateRead",
    "privateDirectory",
    "syncDirectory",
    "strictGate",
    "labGuard",
    "scope",
    "loginQuery",
    "createRuntime",
    "createWriter"

  ]);

  const binding = load(BINDING, [

    "verifyPreviousEvidence"

  ]);

  return { api, binding };

}


/* ==========================================
   VERIFY COMPLETED REHEARSAL CHAIN
========================================== */

function verifyEvidence(api, binding) {

  const prior = binding.verifyPreviousEvidence(

    api,

    ADAPTER_RECEIPT_SHA

  );

  function read(name, expected) {

    const bytes = api.privateRead(
      PREVIOUS, name
    );

    assert.equal(
      hash(bytes),
      expected,
      "PREVIOUS_EVIDENCE_CHANGED"
    );

    return JSON.parse(
      bytes.toString("utf8")
    );

  }

  const r = read(

    "auth-binding-receipt.json",

    BINDING_RECEIPT_SHA

  );

  assert.equal(
    r.version,
    "V22.0D.3B.7D.2B.2C.4C.2"
  );

  assert.equal(
    r.mode,
    "ACTUAL_XID_REHEARSAL"
  );

  assert.equal(r.directory, PREVIOUS);
  assert.equal(r.operationId, REHEARSAL_ID);
  assert.equal(r.xid, REHEARSAL_XID);

  assert.equal(
    r.postgresTransactionStatus,
    "aborted"
  );

  assert.equal(
    r.classification,
    "MATCH_NO_DELTA"
  );

  assert.equal(
    r.manifestSha256,
    MANIFEST_SHA
  );

  assert.equal(
    r.previousReceiptSha256,
    ADAPTER_RECEIPT_SHA
  );

  assert.equal(
    r.authorizationConsumed,
    true
  );

  assert.equal(r.trustedDevices, 4);
  assert.equal(r.newBusinessCommits, 0);

  for (const key of [

    "authorizationReusable",
    "actualJournalArmed",
    "actualWriterEnabled",
    "actualMutationAuthorized",
    "commitAuthorized",
    "authFunctionInvoked",
    "recoveryArtifactsDeleted",
    "productionCutover"

  ]) {

    assert.equal(r[key], false);

  }

  assert.equal(
    r.journalName,
    "auth-rehearsal-journal.json"
  );

  assert.equal(
    r.journalSha,
    REHEARSAL_JOURNAL_SHA
  );

  const b = read(
    "baseline.json",
    r.baselineFileSha
  );

  const i = read(
    "auth-adapter-intent.json",
    r.intentSha
  );

  const t = read(
    "transaction-binding.json",
    r.bindingSha
  );

  const j = read(
    r.journalName,
    r.journalSha
  );

  const a = read(
    "after-snapshot.json",
    r.afterSha
  );

  const params = api.scope(

    i.params,

    prior.authVersion

  );

  assert.equal(i.operationId, REHEARSAL_ID);
  assert.equal(t.operationId, REHEARSAL_ID);
  assert.equal(j.operationId, REHEARSAL_ID);

  assert.deepEqual(
    t.identity,
    r.identity
  );

  assert.deepEqual(
    j.identity,
    r.identity
  );

  assert.equal(r.identity.db, DB);
  assert.equal(r.identity.username, USER);
  assert.equal(r.identity.xid, REHEARSAL_XID);
  assert.equal(r.identity.ro, "on");

  assert.equal(
    j.state,
    "REHEARSAL_BINDING_ONLY"
  );

  assert.equal(
    j.actualMutationAuthorized,
    false
  );

  assert.equal(
    j.commitAuthorized,
    false
  );

  assert.equal(
    j.baselineFileSha,
    r.baselineFileSha
  );

  assert.equal(j.intentSha, r.intentSha);
  assert.equal(j.bindingSha, r.bindingSha);

  assert.equal(
    t.paramsSha256,
    hash(json(params))
  );

  assert.equal(
    r.paramsSha256,
    hash(json(params))
  );

  assert.equal(
    j.paramsSha256,
    hash(json(params))
  );

  assert.equal(
    hash(json(b.manifest)),
    MANIFEST_SHA
  );

  assert.equal(
    Object.keys(b.manifest).length,
    28
  );

  assert.equal(b.usersPresent, false);
  assert.equal(a.usersPresent, false);
  assert.equal(b.devices.length, 4);

  assert.deepEqual(a.manifest, b.manifest);
  assert.deepEqual(a.devices, b.devices);
  assert.deepEqual(a.triggers, b.triggers);

  assert.deepEqual(
    prior.baseline.manifest,
    b.manifest
  );

  assert.deepEqual(
    prior.baseline.devices,
    b.devices
  );

  assert.deepEqual(
    prior.baseline.triggers,
    b.triggers
  );

  assert.equal(
    a.usersSha256,
    b.usersSha256
  );

  return Object.freeze({

    baseline: b,

    authVersion:
      prior.authVersion,

    previousDigests: Object.freeze([

      prior.previousDigest,

      params[5]

    ])

  });

}


/* ==========================================
   FRESH TWO-STAGE AUTHORIZATION

   Bound to one operation and one XID.

   ISSUED
      -> MUTATION_AUTHORIZED
      -> COMMIT_AUTHORIZED

   Any invalid transition fails closed.
========================================== */

function createGrant({

  operationId,
  params,
  identity,
  verify,
  now = () => performance.now()

}) {

  const capability = Object.freeze({

    operationId

  });

  const expectedParams = json(params);
  const expectedIdentity = json(identity);

  const deadline = now() + 30000;

  let state = "ISSUED";

  async function advance(

    expected,
    next,
    grant,
    suppliedParams,
    suppliedIdentity

  ) {

    if (state !== expected) {

      state = "DENIED";

      throw new Error(
        "INVALID_AUTH_GRANT_STATE"
      );

    }

    state = "VERIFYING";

    try {

      assert.equal(grant, capability);

      assert.ok(now() <= deadline);

      assert.equal(
        json(suppliedParams),
        expectedParams
      );

      assert.equal(
        json(suppliedIdentity),
        expectedIdentity
      );

      assert.equal(
        await verify(),
        true
      );

      assert.equal(
        state,
        "VERIFYING"
      );

      assert.ok(now() <= deadline);

      assert.equal(
        json(suppliedParams),
        expectedParams
      );

      assert.equal(
        json(suppliedIdentity),
        expectedIdentity
      );

      state = next;

      return true;

    } catch (error) {

      state = "DENIED";

      throw error;

    }

  }

  return Object.freeze({

    capability,

    mutation: (g, p, t) =>
      advance(
        "ISSUED",
        "MUTATION_AUTHORIZED",
        g, p, t
      ),

    commit: (g, p, t) =>
      advance(
        "MUTATION_AUTHORIZED",
        "COMMIT_AUTHORIZED",
        g, p, t
      ),

    status: () => state

  });

}


/* ==========================================
   OFFLINE GRANT REGRESSIONS
========================================== */

async function offlineTests(api) {

  const p = api.scope([

    UID,
    "issue_device",
    "offline",
    null,
    null,
    "a".repeat(64),
    null

  ], "offline");

  const t = Object.freeze({

    db: DB,
    username: USER,
    xid: "999999"

  });

  function fixture() {

    let tick = 0;
    let valid = true;

    const g = createGrant({

      operationId: crypto.randomUUID(),

      params: p,

      identity: t,

      verify: async () => valid,

      now: () => tick

    });

    return {

      g,

      expire: () => {
        tick = 31000;
      },

      invalidate: () => {
        valid = false;
      }

    };

  }

  let f = fixture();

  await assert.rejects(() =>

    f.g.commit(
      f.g.capability, p, t
    )

  );

  pass("COMMIT_BEFORE_MUTATION_DENIED");

  f = fixture();

  await assert.rejects(() =>

    f.g.mutation(
      { ...f.g.capability }, p, t
    )

  );

  pass("FORGED_ACTUAL_GRANT_DENIED");

  f = fixture();

  await assert.rejects(() =>

    f.g.mutation(

      f.g.capability,

      [...p.slice(0, 5), "b".repeat(64), null],

      t

    )

  );

  f = fixture();

  await assert.rejects(() =>

    f.g.mutation(

      f.g.capability,

      p,

      { ...t, xid: "999998" }

    )

  );

  pass("ACTUAL_SCOPE_AND_XID_SUBSTITUTION_DENIED");

  f = fixture();

  f.expire();

  await assert.rejects(() =>

    f.g.mutation(f.g.capability, p, t)

  );

  f = fixture();

  f.invalidate();

  await assert.rejects(() =>

    f.g.mutation(f.g.capability, p, t)

  );

  pass("EXPIRED_OR_INVALIDATED_GRANT_DENIED");

  f = fixture();

  assert.equal(

    await f.g.mutation(
      f.g.capability, p, t
    ),

    true

  );

  assert.equal(

    await f.g.commit(
      f.g.capability, p, t
    ),

    true

  );

  await assert.rejects(() =>

    f.g.commit(f.g.capability, p, t)

  );

  pass("SECOND_COMMIT_GRANT_DENIED");

  f = fixture();

  const first = f.g.mutation(
    f.g.capability, p, t
  );

  const results = await Promise.allSettled([

    first,

    f.g.mutation(f.g.capability, p, t)

  ]);

  assert.ok(

    results.every(
      result => result.status === "rejected"
    )

  );

  assert.equal(f.g.status(), "DENIED");

  pass("CONCURRENT_ACTUAL_GRANT_FAILS_CLOSED");

}


/* ==========================================
   ACTUAL AUTHENTICATION TRANSACTION
========================================== */

async function actual({

  raw,
  api,
  binding,
  parent,
  gate,
  prior

}) {

  phase = "STRICT_DATABASE_TARGET";

  const zero = api.helpers(

    "lsp-render-gift-pk-zero-boot-lab.js",

    ["guard", "loadWiring", "financialUrl"]

  );

  const observerApi = api.helpers(

    "lsp-render-auth-independent-observer-lab.js",

    ["capture"]

  );

  const classifier = require(

    "./lsp-render-auth-reconciliation-lab"

  );

  classifier.verifySources();

  const { loaded } = zero.loadWiring();

  const src = loaded.contracts.bridge.src;

  const url = zero.financialUrl(raw, src);

  const target = new URL(url);

  assert.equal(target.pathname, "/" + DB);

  assert.equal(
    decodeURIComponent(target.username),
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
      "LSP-V22-AuthCommit-Parent"

  });

  const tx = new Client({

    ...config,

    application_name:
      "LSP-V22-AuthCommit-Writer"

  });

  let poisoned = false;

  let txConnected = false;
  let txClosed = false;

  let transactionOpen = false;

  let parentPid;
  let identity;

  let baseline;
  let intent;

  let operationId;
  let directory;

  let journalSha;
  let receiptSha;
  let bindingSha;
  let intentSha;
  let baselineFileSha;

  let committedOutcome;

  let credentialReads = 0;
  let mutationCalls = 0;

  let credentials;
  let writer;

  observer.on("error", () => {
    poisoned = true;
  });

  tx.on("error", () => {
    poisoned = true;
  });


  function guard() {

    api.labGuard(parent);

    assert.equal(poisoned, false);

    if (!actualJournalArmed) {

      api.strictGate(parent, gate);

    } else {

      parent.verifyRuntimeDirectory();

      assert.deepEqual(

        fs.readdirSync(ACTUAL).sort(),

        [
          "controller-identity.json",
          JOURNAL
        ].sort()

      );

      assert.equal(

        hash(api.privateRead(
          ACTUAL, JOURNAL
        )),

        journalSha

      );

    }

  }


  async function peers(expected) {

    const r = await observer.query(`

      SELECT pid

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

      ORDER BY pid

    `);

    assert.deepEqual(

      r.rows.map(row => row.pid),

      [...expected].sort((a,b) => a-b)

    );

    const p = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database = current_database()

    `);

    assert.equal(p.rows[0].n, 0);

  }


  async function verifyParentLock() {

    api.labGuard(parent);

    assert.equal(poisoned, false);

    const r = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (

          SELECT oid FROM pg_database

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

    const r = await tx.query(`

      SELECT

        pg_backend_pid() AS pid,

        transaction_timestamp()::text
          AS started,

        current_database() AS db,

        current_user AS username,

        session_user AS session_username,

        pg_current_xact_id()::text AS xid,

        current_setting(
          'transaction_read_only'
        ) AS ro,

        current_setting('fsync') AS fsync,

        current_setting(
          'synchronous_commit'
        ) AS synchronous_commit,

        pg_is_in_recovery() AS standby,

        COALESCE((

          SELECT ssl FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const value = r.rows[0];

    assert.equal(value.db, DB);
    assert.equal(value.username, USER);
    assert.equal(value.session_username, USER);

    assert.equal(value.ro, "off");
    assert.equal(value.fsync, "on");
    assert.equal(value.synchronous_commit, "on");
    assert.equal(value.standby, false);
    assert.equal(value.tls, true);

    assert.match(
      value.xid,
      /^[1-9][0-9]*$/
    );

    assert.notEqual(
      value.xid,
      REHEARSAL_XID
    );

    return value;

  }


  async function xidStatus(xid) {

    const r = await observer.query(

      "SELECT pg_xact_status($1::xid8) AS status",

      [xid]

    );

    assert.equal(r.rowCount, 1);

    return r.rows[0].status;

  }


  async function verifyLocksOnly() {

    await verifyParentLock();

    await peers([
      parentPid,
      identity.pid
    ]);

    assert.deepEqual(

      await readIdentity(),

      identity

    );

    const r = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (

          SELECT oid FROM pg_database

          WHERE datname = current_database()

        )

        AND classid = $1::oid

        AND objid = $2::oid

        AND objsubid = 2

        AND mode = 'ExclusiveLock'

        AND granted

        AND pid = $3

    `, [
      LOCK,
      FENCE,
      identity.pid
    ]);

    assert.equal(r.rows[0].n, 1);

    assert.equal(

      await xidStatus(identity.xid),

      "in progress"

    );

    return true;

  }


  async function verifyFence() {

    guard();

    await verifyLocksOnly();

    guard();

    return true;

  }


  /* Durable evidence helpers */

  const files = new Map();

  let directoryIdentity;


  function write(name, value) {

    assert.equal(
      path.basename(name),
      name
    );

    parent.writeExclusive(

      path.join(directory, name),

      value

    );

    api.syncDirectory(directory);

    const digest = hash(

      api.privateRead(directory, name)

    );

    files.set(name, digest);

    return digest;

  }


  function writeBytes(name, bytes) {

    const fd = fs.openSync(

      path.join(directory, name),

      "wx",

      0o600

    );

    try {

      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);

    } finally {

      fs.closeSync(fd);

    }

    api.syncDirectory(directory);

    const digest = hash(

      api.privateRead(directory, name)

    );

    assert.equal(digest, hash(bytes));

    files.set(name, digest);

    return digest;

  }


  function verifyFiles() {

    const st = api.privateDirectory(
      directory
    );

    assert.equal(
      st.dev,
      directoryIdentity.dev
    );

    assert.equal(
      st.ino,
      directoryIdentity.ino
    );

    for (const [name, digest] of files) {

      assert.equal(

        hash(api.privateRead(
          directory, name
        )),

        digest

      );

    }

  }


  async function authorizeCheck() {

    verifyFiles();

    await verifyFence();

    verifyFiles();

    return true;

  }


  try {

    /* ======================================
       PARENT LOCK / EXACT BASELINE
    ====================================== */

    phase = "PARENT_LOCK_AND_BASELINE";

    guard();

    await observer.connect();

    await src.h.verifyConnection(observer);

    const lock = await observer.query(`

      SELECT

        pg_backend_pid() AS pid,

        pg_try_advisory_lock(
          $1::bigint
        ) AS ok

    `, [LOCK]);

    assert.equal(lock.rows[0].ok, true);

    parentPid = lock.rows[0].pid;

    await verifyParentLock();

    await peers([parentPid]);

    baseline = await observerApi.capture(
      observer
    );

    assert.equal(

      hash(json(baseline.manifest)),

      MANIFEST_SHA

    );

    assert.deepEqual(

      baseline.manifest,

      prior.baseline.manifest

    );

    assert.deepEqual(

      baseline.devices,

      prior.baseline.devices

    );

    assert.deepEqual(

      baseline.triggers,

      prior.baseline.triggers

    );

    assert.equal(baseline.usersPresent, false);
    assert.equal(baseline.devices.length, 4);

    assert.ok(

      baseline.devices.every(

        raw => JSON.parse(raw).uid !== UID

      )

    );

    pass("ACTUAL_SEVEN_ACCOUNT_BASELINE_PINNED");


    /* ======================================
       NEW READ-WRITE TRANSACTION

       Secondary lock belongs only to writer.
    ====================================== */

    phase = "ACTUAL_TRANSACTION_FENCE";

    await tx.connect();

    txConnected = true;

    await src.h.verifyConnection(tx);

    await tx.query(

      "BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE"

    );

    transactionOpen = true;

    await tx.query(

      "SET LOCAL synchronous_commit = on"

    );

    const fence = await tx.query(`

      SELECT pg_try_advisory_xact_lock(

        $1::int,$2::int

      ) AS ok

    `, [LOCK, FENCE]);

    assert.equal(fence.rows[0].ok, true);

    /*
     * Serialize against the same account
     * lifecycle lock used by mutate_auth_v1.
     */

    await tx.query(`

      SELECT pg_advisory_xact_lock(

        hashtextextended(
          'lsp-account-lifecycle:' || $1::text,
          0
        )

      )

    `, [UID]);

    identity = Object.freeze(

      await readIdentity()

    );

    await verifyFence();

    assert.notEqual(identity.pid, parentPid);

    /*
     * Recheck the baseline after both
     * transaction locks have been acquired.
     */

    const fresh = await observerApi.capture(
      observer
    );

    assert.deepEqual(
      fresh.manifest,
      baseline.manifest
    );

    assert.deepEqual(
      fresh.devices,
      baseline.devices
    );

    assert.deepEqual(
      fresh.triggers,
      baseline.triggers
    );

    assert.equal(fresh.usersPresent, false);

    baseline = fresh;

    pass("FRESH_READ_WRITE_XID_AND_FENCE");


    /* ======================================
       PRIVATE SYNTHETIC CREDENTIALS
    ====================================== */

    phase = "REAL_AUTHENTICATION";

    const privateBytes = api.privateRead(

      REGISTRATION,

      "synthetic-login.private.json",

      true

    );

    try {

      credentials = JSON.parse(
        privateBytes.toString("utf8")
      );

    } finally {

      privateBytes.fill(0);

    }

    assert.equal(credentials.uid, UID);

    assert.equal(

      credentials.operationId,

      "9426babd-31bf-452c-974c-84e05703ae47"

    );

    assert.equal(
      typeof credentials.password,
      "string"
    );

    assert.equal(
      typeof credentials.securityCode,
      "string"
    );

    const expectedQuery = api.loginQuery(

      api.pinned("lsp-auth-runtime.js")

    );

    const runtime = api.createRuntime(

      async (sql, params) => {

        assert.equal(sql, expectedQuery);

        assert.deepEqual(
          params, [UID, null]
        );

        await verifyFence();

        credentialReads++;

        return tx.query(sql, params);

      }

    );

    const proof = await runtime.verifyLogin({

      uid: UID,

      password: credentials.password,

      securityCode: credentials.securityCode,

      trustedToken: null

    });

    assert.equal(proof.ok, true);
    assert.equal(proof.uid, UID);

    assert.equal(

      proof.authVersion,

      prior.authVersion

    );

    assert.equal(
      proof.verifiedBySecurityCode,
      true
    );

    assert.equal(
      proof.verifiedByTrustedDevice,
      false
    );

    assert.equal(credentialReads, 2);

    pass("FRESH_REAL_SYNTHETIC_AUTHENTICATION");


    /* ======================================
       SINGLE ACTUAL WRITER BOUNDARY
    ====================================== */

    let entered = false;

    async function boundary(input) {

      phase = "ACTUAL_WRITER_BOUNDARY";

      assert.equal(entered, false);

      entered = true;

      assert.equal(credentialReads, 4);

      const params = api.scope(

        input,

        proof.authVersion

      );

      assert.ok(Object.isFrozen(params));

      assert.ok(

        !prior.previousDigests.includes(
          params[5]
        )

      );

      assert.equal(params[6], null);

      await verifyFence();

      operationId = crypto.randomUUID();

      assert.notEqual(
        operationId,
        REHEARSAL_ID
      );

      /*
       * Deterministic directory name allows
       * recovery to find evidence by journal
       * operationId after a crash.
       */

      directory = path.join(

        ROOT,

        "actual-auth-commit-" + operationId

      );

      fs.mkdirSync(directory, {
        mode: 0o700
      });

      activeEvidenceDirectory = directory;

      api.syncDirectory(ROOT);

      directoryIdentity =
        api.privateDirectory(directory);

      assert.equal(

        directoryIdentity.dev,

        fs.statSync(ACTUAL).dev

      );


      /* ====================================
         DURABLE PRE-JOURNAL CHAIN
      ==================================== */

      phase = "DURABLE_PRE_JOURNAL_CHAIN";

      baselineFileSha = write(

        "baseline.json",

        baseline

      );

      intent = Object.freeze({

        version: VERSION,

        mode: "ACTUAL_AUTH_COMMIT",

        operationId,

        stage: "auth",

        uid: UID,

        action: "issue_device",

        params,

        baselineSha256:
          classifier.baselineDigest(baseline),

        baselineFileSha,

        manifestSha256:
          MANIFEST_SHA,

        previousReceiptSha256:
          BINDING_RECEIPT_SHA,

        previousXid:
          REHEARSAL_XID

      });

      intentSha = write(

        "auth-mutation-intent.json",

        intent

      );

      bindingSha = write(

        "transaction-binding.json",

        {

          version: VERSION,

          operationId,

          identity,

          parentPid,

          lock: LOCK,

          fence: FENCE,

          baselineFileSha,

          intentSha,

          paramsSha256:
            hash(json(params))

        }

      );

      verifyFiles();

      await verifyFence();

      assert.equal(

        fs.existsSync(
          path.join(ACTUAL, JOURNAL)
        ),

        false

      );

      pass("BASELINE_INTENT_BINDING_DURABLE_BEFORE_JOURNAL");


      /* ====================================
         ARM ACTUAL RECOVERY JOURNAL

         Never clear it inside this process.
      ==================================== */

      phase = "ARM_ACTUAL_JOURNAL";

      api.strictGate(parent, gate);

      const mutationFence =
        parent.createRuntimeGate();

      const armed =
        await mutationFence.prepareMutation({

          stage: "auth",

          operationId,

          /*
           * Verify SQL locks without requiring
           * the disk gate to remain clear after
           * the actual journal has been armed.
           */

          verifyLock: verifyLocksOnly

        });

      assert.equal(
        armed.operationId,
        operationId
      );

      assert.equal(
        armed.journalDurable,
        true
      );

      journalSha =
        armed.journalSha256;

      actualJournalArmed = true;

      const journalBytes = api.privateRead(

        ACTUAL,

        JOURNAL

      );

      assert.equal(
        hash(journalBytes),
        journalSha
      );

      const journal = JSON.parse(

        journalBytes.toString("utf8")

      );

      assert.equal(
        journal.operationId,
        operationId
      );

      assert.equal(journal.stage, "auth");
      assert.equal(journal.database, DB);
      assert.equal(journal.databaseUser, USER);
      assert.equal(journal.lock, LOCK);

      assert.equal(

        journal.state,

        "RECONCILIATION_REQUIRED"

      );

      assert.equal(

        writeBytes(

          "auth-journal-preserved.json",

          journalBytes

        ),

        journalSha

      );

      write(

        "journal-binding.json",

        {

          version: VERSION,

          operationId,

          journalSha256: journalSha,

          baselineFileSha,

          intentSha,

          bindingSha,

          xid: identity.xid

        }

      );

      assert.throws(

        () => gate.assertClear()

      );

      await authorizeCheck();

      pass("ACTUAL_JOURNAL_ARMED_AND_PRESERVED");


      /* ====================================
         ISSUE FRESH ACTUAL GRANT
      ==================================== */

      const grant = createGrant({

        operationId,

        params,

        identity,

        verify: authorizeCheck

      });

      assert.equal(

        await grant.mutation(

          grant.capability,

          params,

          identity

        ),

        true

      );

      assert.equal(
        mutationCalls,
        0
      );

      pass("FRESH_ACTUAL_MUTATION_AUTHORIZED");


      /* ====================================
         EXACTLY ONE REAL SQL MUTATION

         No direct INSERT.
         No fake result.
      ==================================== */

      phase = "ACTUAL_SQL_MUTATION";

      mutationCalls++;

      mutationAttempted = true;

      const result = await tx.query(`

        SELECT lsp_accounts.mutate_auth_v1(

          $1::text,
          $2::text,
          $3::text,
          $4::text,
          $5::text,
          $6::text,
          $7::text

        ) AS result

      `, [...params]);

      assert.equal(result.rowCount, 1);

      const outcome = result.rows[0].result;

      assert.equal(outcome.ok, true);
      assert.equal(outcome.uid, UID);

      assert.equal(

        outcome.authVersion,

        params[2]

      );

      assert.ok(

        Number.isSafeInteger(
          outcome.expiresAt
        )

      );

      assert.ok(

        outcome.expiresAt > Date.now()

      );

      assert.equal(mutationCalls, 1);

      const inserted = await tx.query(`

        SELECT

          expires_at_ms::text AS expiration,

          revoked_at_ms

        FROM lsp_accounts.trusted_devices

        WHERE uid = $1::text

          AND token_digest = $2::text

      `, [UID, params[5]]);

      assert.equal(inserted.rowCount, 1);

      assert.equal(

        Number(inserted.rows[0].expiration),

        outcome.expiresAt

      );

      assert.equal(

        inserted.rows[0].revoked_at_ms,

        null

      );

      pass("EXACTLY_ONE_REAL_AUTH_MUTATION");


      /* ====================================
         DURABLE COMMIT INTENT
      ==================================== */

      phase = "DURABLE_COMMIT_INTENT";

      write(

        "auth-commit-attempt.json",

        {

          version: VERSION,

          operationId,

          identity,

          journalSha256:
            journalSha,

          intentSha,

          bindingSha,

          paramsSha256:
            hash(json(params)),

          expectedExpiration:
            outcome.expiresAt,

          mutationCalls: 1

        }

      );

      assert.equal(

        await grant.commit(

          grant.capability,

          params,

          identity

        ),

        true

      );

      assert.equal(

        grant.status(),

        "COMMIT_AUTHORIZED"

      );

      pass("DURABLE_COMMIT_INTENT_AND_ONE_TIME_GRANT");


      /* ====================================
         ACTUAL COMMIT

         Do not retry this query.
      ==================================== */

      phase = "ACTUAL_SQL_COMMIT";

      commitAttempted = true;

      const committed = await tx.query(
        "COMMIT"
      );

      assert.equal(

        committed.command,

        "COMMIT"

      );

      transactionOpen = false;

      commitAcknowledged = true;

      committedOutcome = Object.freeze({

        uid: UID,

        authVersion:
          outcome.authVersion,

        expiresAt:
          outcome.expiresAt,

        digest:
          params[5]

      });

      pass("ACTUAL_POSTGRESQL_COMMIT_ACKNOWLEDGED");

      /*
       * The original loginAndIssueDevice
       * returns its token only after this
       * boundary returns successfully.
       */

      return Object.freeze(outcome);

    }


    /* Original login flow, isolated boundary */

    writer = api.createWriter(

      runtime,

      guard,

      boundary

    );

    let login;

    try {

      login = await writer.loginAndIssueDevice({

        uid: UID,

        password:
          credentials.password,

        securityCode:
          credentials.securityCode,

        trustedToken: null,

        assertAuthorized: () => {

          guard();

          return true;

        }

      });

      assert.equal(login.ok, true);
      assert.equal(login.uid, UID);

      assert.equal(
        commitAcknowledged,
        true
      );

      assert.equal(

        runtime.digestTrustedToken(
          login.trustedToken
        ),

        committedOutcome.digest

      );

      assert.equal(

        login.expiresAt,

        committedOutcome.expiresAt

      );

      assert.equal(

        writer.stats().poolCreated,

        false

      );

    } finally {

      /*
       * Do not print or persist the raw token.
       */

      login = null;

      if (credentials) {

        credentials.password = null;
        credentials.securityCode = null;

        credentials = null;

      }

      await writer.close();

    }

    pass("ORIGINAL_LOGIN_TOKEN_BOUND_TO_COMMITTED_DIGEST");


    /* ======================================
       INDEPENDENT XID AND DATABASE DELTA
    ====================================== */

    phase = "INDEPENDENT_COMMIT_RECONCILIATION";

    await tx.end();

    txClosed = true;

    guard();

    await verifyParentLock();

    await peers([parentPid]);

    const status = await xidStatus(
      identity.xid
    );

    assert.equal(status, "committed");

    pass("INDEPENDENT_XID_COMMITTED");

    const after = await observerApi.capture(
      observer
    );

    const classification = classifier.classify({

      before: baseline,

      after,

      intent

    });

    assert.equal(

      classification,

      "MATCH_COMMIT_DELTA"

    );

    assert.equal(after.usersPresent, false);

    assert.equal(

      after.usersSha256,

      baseline.usersSha256

    );

    assert.deepEqual(

      after.triggers,

      baseline.triggers

    );

    assert.equal(
      Object.keys(after.manifest).length,
      28
    );

    assert.equal(after.devices.length, 5);

    assert.equal(

      after.manifest[TABLE].count,

      5

    );

    const matching = after.devices

      .map(raw => JSON.parse(raw))

      .filter(row =>

        row.uid === UID &&

        row.token_digest === committedOutcome.digest

      );

    assert.equal(matching.length, 1);

    assert.equal(

      Number(matching[0].expires_at_ms),

      committedOutcome.expiresAt

    );

    assert.equal(

      matching[0].revoked_at_ms,

      null

    );

    pass("EXACT_DEVICE_DELTA_OTHER_27_TABLES_UNCHANGED");


    /* ======================================
       DURABLE COMMIT RECEIPT

       Receipt is not gate-clear authority.
    ====================================== */

    phase = "PERSIST_ACTUAL_COMMIT_RECEIPT";

    const afterSha = write(

      "after-snapshot.json",

      after

    );

    receiptSha = write(

      "auth-commit-receipt.json",

      {

        version: VERSION,

        mode: "ACTUAL_AUTH_COMMIT",

        operationId,

        evidenceDirectory: directory,

        uid: UID,

        identity,

        postgresXid:
          identity.xid,

        postgresTransactionStatus:
          "committed",

        classification,

        baselineFileSha,

        intentSha,

        bindingSha,

        journalSha256:
          journalSha,

        afterSha,

        evidenceHashes:

          Object.fromEntries(files),

        previousReceiptSha256:
          BINDING_RECEIPT_SHA,

        previousManifestSha256:
          MANIFEST_SHA,

        manifestSha256:
          hash(json(after.manifest)),

        trustedDevicesBefore: 4,

        trustedDevicesAfter: 5,

        mutationCalls: 1,

        newBusinessCommits: 1,

        actualJournalArmed: true,

        recoveryRequired: true,

        productionWriterEnabled: false,

        recoveryArtifactsDeleted: false,

        productionCutover: false

      }

    );

    verifyFiles();

    guard();

    assert.throws(

      () => gate.assertClear()

    );

    verifyEvidence(api, binding);

    await peers([parentPid]);

    await verifyParentLock();

    pass("COMMIT_RECEIPT_DURABLE_RECOVERY_GATE_BLOCKED");


    /* ======================================
       RELEASE PARENT LOCK

       Persistent journal remains armed.
    ====================================== */

    const released = await observer.query(

      "SELECT pg_advisory_unlock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(
      released.rows[0].ok,
      true
    );

    assert.equal(mutationCalls, 1);

    assert.equal(checks.length, 13);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 13,

      database: DB,

      uid: UID,

      operationId,

      postgresXid:
        identity.xid,

      postgresTransactionStatus:
        "committed",

      accounts: 7,

      wallets: 7,

      operations: 28,

      ledger: 35,

      holds: 5,

      trustedDevices: 5,

      manifestTables: 28,

      manifestSha256:
        hash(json(after.manifest)),

      evidenceDirectory:
        directory,

      receiptSha256:
        receiptSha,

      journalSha256:
        journalSha,

      mutationCalls: 1,

      authFunctionInvoked: true,

      actualAuthenticationCommits: 1,

      newBusinessCommits: 1,

      usersJsonPresent: false,

      actualJournalArmed: true,

      recoveryRequired: true,

      productionWriterEnabled: false,

      recoveryArtifactsDeleted: false,

      productionCutover: false,

      status:
        "PASS_ACTUAL_AUTH_COMMIT_RECOVERY_REQUIRED"

    }, null, 2));

  } finally {

    if (credentials) {

      credentials.password = null;
      credentials.securityCode = null;

      credentials = null;

    }

    try {

      /*
       * Never issue ROLLBACK as an attempt
       * to resolve an ambiguous COMMIT.
       *
       * Close the connection instead and
       * preserve every recovery artifact.
       */

      if (

        txConnected &&

        !txClosed &&

        transactionOpen &&

        !commitAttempted

      ) {

        try {

          await tx.query("ROLLBACK");

        } catch {

          // Recovery remains fail-closed.

        }

      }

      if (txConnected && !txClosed) {

        await tx.end();

      }

    } finally {

      await observer.end();

    }

  }

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--commit"].includes(mode)

  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  if (mode === "--check") {

    assert.equal(process.argv.length, 3);

    assert.equal(raw, undefined);

  } else {

    assert.equal(process.argv.length, 4);

    assert.equal(

      process.argv[3],

      "CONFIRM_ACTUAL_AUTH_COMMIT"

    );

    assert.ok(

      typeof raw === "string" &&

      raw.length > 0

    );

  }

  phase = "PINNED_CONTROLLER_PREFLIGHT";

  const {
    api,
    binding
  } = loadControllers();

  const {
    parent,
    gate
  } = await api.preflight(false);

  const prior = verifyEvidence(
    api, binding
  );

  api.strictGate(parent, gate);

  if (mode === "--check") {

    pass("PINNED_CONTROLLERS_AND_PREVIOUS_RECEIPTS");

    await offlineTests(api);

    api.strictGate(parent, gate);

    pass("ACTUAL_GATE_CLEAR_WRITER_DISABLED");

    assert.equal(checks.length, 8);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 8,

      databaseConnected: false,

      actualJournalArmed: false,

      mutationAttempted: false,

      newBusinessCommits: 0,

      productionCutover: false,

      status:
        "PASS_ACTUAL_AUTH_COMMIT_PREFLIGHT"

    }, null, 2));

    return;

  }

  await actual({

    raw,

    api,

    binding,

    parent,

    gate,

    prior

  });

}


main().catch(error => {

  /*
   * Check disk state as well as RAM:
   * arm() could persist a journal and
   * subsequently fail its lock check.
   */

  let journalPresent = true;

  try {

    fs.lstatSync(
      path.join(ACTUAL, JOURNAL)
    );

  } catch (e) {

    if (e.code === "ENOENT") {

      journalPresent = false;

    }

  }

  console.error(JSON.stringify({

    version: VERSION,

    status:
      "ACTUAL_AUTH_COMMIT_STOPPED",

    phase,

    code:

      /^[A-Z][A-Z0-9_]{0,80}$/.test(
        error?.code || ""
      )

        ? error.code

        : "CHECK_FAILED",

    actualJournalArmed:

      actualJournalArmed ||
      journalPresent,

    evidenceDirectory:
      activeEvidenceDirectory,

    mutationAttempted,

    commitAttempted,

    commitAcknowledged,

    recoveryRequired:

      journalPresent ||
      actualJournalArmed ||
      commitAttempted,

    automaticRetryAllowed: false,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

});
