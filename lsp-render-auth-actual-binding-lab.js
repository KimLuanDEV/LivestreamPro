
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4C.2

   ACTUAL AUTHORIZATION & TRANSACTION BINDING

   REAL POSTGRESQL XID
   DURABLE PRE-JOURNAL EVIDENCE
   ONE-TIME REHEARSAL AUTHORIZATION
   INDEPENDENT XID ROLLBACK VERIFICATION

   NO ACTUAL AUTH MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const {
  performance
} = require("node:perf_hooks");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4C.2";

const PREVIOUS_VERSION =
  "V22.0D.3B.7D.2B.2C.4C.1";

const PREVIOUS =
  "lsp-render-auth-actual-writer-lab.js";

const PREVIOUS_SHA =
  "f973bb17fba21062a5ebb3c410563d896c5eae0ff2e65c7fb31782b499601868";

const EVIDENCE =
  "/var/lsp-recovery/actual-auth-adapter-pOgmhZ";

const UID =
  "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5";

const MANIFEST_SHA =
  "86bc0e86239d5c0562c864a90cf739b1706cb0a8dd93bf66a608a6a0092a29b9";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const LOCK = 30302222;
const FENCE = 2202;

const checks = [];

let phase = "START";

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const json = x => JSON.stringify(x);

const hex = x =>
  typeof x === "string" &&
  /^[a-f0-9]{64}$/.test(x);


function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[AUTH ACTUAL BINDING]",
    name,
    "PASS"
  );

}


/* ==========================================
   PINNED PREVIOUS CONTROLLER
========================================== */

function pinned() {

  const bytes = fs.readFileSync(
    path.join(__dirname, PREVIOUS)
  );

  assert.equal(
    hash(bytes),
    PREVIOUS_SHA,
    "PREVIOUS_SOURCE_CHANGED"
  );

  return bytes.toString("utf8");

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


/* ==========================================
   ONE-TIME REHEARSAL PERMIT

   No SQL execution method.
   No COMMIT method.
   No serialized capability.
========================================== */

function createPermit({

  params,

  identity,

  verify,

  now = () => performance.now(),

  ttl = 30000

}) {

  const expectedParams = json(params);

  const expectedIdentity = json(identity);

  const deadline = now() + ttl;

  const capability = Object.freeze({

    operationId: crypto.randomUUID()

  });

  let state = "ISSUED";

  async function consume(grant, p, tx) {

    assert.equal(
      state,
      "ISSUED",
      "AUTH_PERMIT_ALREADY_USED"
    );

    /*
     * Reserve synchronously before await.
     */

    state = "VERIFYING";

    try {

      const suppliedParams = json(p);

      const suppliedIdentity = json(tx);

      assert.equal(
        grant,
        capability,
        "AUTH_INVALID_CAPABILITY"
      );

      assert.ok(
        now() <= deadline,
        "AUTH_PERMIT_EXPIRED"
      );

      assert.equal(
        suppliedParams,
        expectedParams,
        "AUTH_PARAMETER_SCOPE_CHANGED"
      );

      assert.equal(
        suppliedIdentity,
        expectedIdentity,
        "AUTH_TRANSACTION_CHANGED"
      );

      assert.equal(
        await verify(),
        true,
        "AUTH_EVIDENCE_OR_FENCE_LOST"
      );

      assert.ok(
        now() <= deadline,
        "AUTH_PERMIT_EXPIRED"
      );

      assert.equal(
        json(p),
        expectedParams
      );

      assert.equal(
        json(tx),
        expectedIdentity
      );

      state = "CONSUMED";

      return true;

    } catch (error) {

      state = "DENIED";

      throw error;

    }

  }

  return Object.freeze({

    capability,

    consume,

    status: () => state

  });

}


/* ==========================================
   VERIFY PERSISTENT EVIDENCE FROM 4C.1
========================================== */

function verifyPreviousEvidence(api, receiptPin) {

  assert.ok(
    hex(receiptPin),
    "MISSING_PREVIOUS_RECEIPT_PIN"
  );

  const read = name => {

    const bytes = api.privateRead(
      EVIDENCE,
      name
    );

    return {

      value: JSON.parse(
        bytes.toString("utf8")
      ),

      sha256: hash(bytes)

    };

  };

  const receipt = read(
    "auth-adapter-rehearsal-receipt.json"
  );

  assert.equal(
    receipt.sha256,
    receiptPin,
    "PREVIOUS_RECEIPT_CHANGED"
  );

  const baseline = read("baseline.json");

  const intent = read(
    "auth-adapter-intent.json"
  );

  const binding = read(
    "transaction-binding.json"
  );

  const after = read(
    "after-snapshot.json"
  );

  const r = receipt.value;
  const b = baseline.value;
  const i = intent.value;
  const t = binding.value;
  const a = after.value;

  assert.equal(
    r.version,
    PREVIOUS_VERSION
  );

  assert.equal(
    r.mode,
    "READ_ONLY_REHEARSAL"
  );

  assert.equal(
    r.classification,
    "MATCH_NO_DELTA"
  );

  assert.equal(r.uid, UID);

  assert.equal(
    r.realAuthenticationVerified,
    true
  );

  assert.equal(r.credentialReads, 4);

  for (const key of [

    "authFunctionInvoked",
    "actualJournalArmed",
    "actualWriterEnabled",
    "actualMutationAuthorized",
    "recoveryArtifactsDeleted",
    "productionCutover"

  ]) {

    assert.equal(r[key], false);

  }

  assert.equal(r.newBusinessCommits, 0);

  assert.equal(
    r.baselineFileSha,
    baseline.sha256
  );

  assert.equal(
    r.intentSha,
    intent.sha256
  );

  assert.equal(
    r.bindingSha,
    binding.sha256
  );

  assert.equal(
    r.afterSha,
    after.sha256
  );

  assert.equal(
    r.operationId,
    i.operationId
  );

  assert.equal(
    t.operationId,
    i.operationId
  );

  assert.equal(
    t.intentSha,
    intent.sha256
  );

  assert.equal(
    t.baselineFileSha,
    baseline.sha256
  );

  assert.equal(
    i.baselineFileSha,
    baseline.sha256
  );

  assert.equal(
    t.paramsSha256,
    hash(json(i.params))
  );

  assert.equal(
    i.uid,
    UID
  );

  assert.equal(
    i.action,
    "issue_device"
  );

  assert.equal(

    i.registrationOperationId,

    "9426babd-31bf-452c-974c-84e05703ae47"

  );

  assert.equal(

    i.registrationGateReceiptSha256,

    "e1bf340540a722814a1b2807b86da3b0ede20b6946682c511d8d07fe69f61e52"

  );

  assert.equal(
    i.actualMutationAuthorized,
    false
  );

  assert.equal(
    t.actualMutationAuthorized,
    false
  );

  assert.equal(
    t.actualJournalArmed,
    false
  );

  assert.equal(
    t.identity.db,
    DB
  );

  assert.equal(
    t.identity.username,
    USER
  );

  assert.equal(
    t.identity.ro,
    "on"
  );

  assert.equal(
    t.identity.xid,
    null
  );

  assert.equal(t.lock, LOCK);
  assert.equal(t.fence, FENCE);

  assert.equal(
    r.manifestSha256,
    MANIFEST_SHA
  );

  assert.equal(
    hash(json(b.manifest)),
    MANIFEST_SHA
  );

  assert.equal(
    Object.keys(b.manifest).length,
    28
  );

  assert.equal(b.devices.length, 4);
  assert.equal(b.usersPresent, false);

  assert.deepEqual(
    a.manifest,
    b.manifest
  );

  assert.deepEqual(
    a.devices,
    b.devices
  );

  assert.deepEqual(
    a.triggers,
    b.triggers
  );

  assert.equal(
    a.usersSha256,
    b.usersSha256
  );

  assert.equal(
    a.usersPresent,
    false
  );

  const previousParams = api.scope(
    i.params,
    i.params[2]
  );

  return Object.freeze({

    receiptSha256:
      receipt.sha256,

    operationId:
      r.operationId,

    authVersion:
      previousParams[2],

    previousDigest:
      previousParams[5],

    baseline:
      b

  });

}


/* ==========================================
   NEW CONTROLLER OVERLAY

   Reuse the verified 4C.1 execution path.

   Original source on disk remains unchanged.
========================================== */

function buildOverlay() {

  let source = pinned();

  source = replaceOnce(

    source,

    `const VERSION = "${PREVIOUS_VERSION}";`,

    `const VERSION = "${VERSION}";`

  );

  /*
   * Request an assigned PostgreSQL XID,
   * even though the transaction is read only.
   */

  source = replaceOnce(

    source,

    "pg_current_xact_id_if_assigned()::text",

    "pg_current_xact_id()::text"

  );

  source = replaceOnce(

    source,

    "assert.equal(value.xid, null);",

    `assert.match(
      value.xid,
      /^[1-9][0-9]*$/
    );`

  );

  source = replaceOnce(

    source,

    '"actual-auth-adapter-"',

    '"actual-auth-binding-"'

  );

  /*
   * Existing baseline, intent and binding
   * are durable before this new hook.
   */

  source = replaceOnce(

    source,

    'pass("DURABLE_BASELINE_INTENT_BINDING");',

    `
    pass("DURABLE_BASELINE_INTENT_BINDING");

    await module.binding.authorize({

      directory: evidenceDirectory,

      baseline,

      identity,

      parentPid,

      params: boundParams,

      operationId,

      baselineFileSha,

      intentSha,

      bindingSha,

      observer,

      verifyFence,

      write

    });
    `

  );

  /*
   * Independent transaction status check
   * after the original confirmed ROLLBACK.
   */

  source = replaceOnce(

    source,

    "readerClosed = true;",

    `
    readerClosed = true;

    await module.binding.verifyRollback({

      observer,

      identity

    });
    `

  );

  /*
   * Reuse the original all-table comparison.
   */

  source = replaceOnce(

    source,

    'pass("ALL_28_TABLES_UNCHANGED");',

    `
    pass("ALL_28_TABLES_UNCHANGED");

    await module.binding.complete({

      directory: evidenceDirectory,

      baseline,

      after,

      afterSha,

      write

    });
    `

  );

  /*
   * Distinguish repeated 4C.1 checks
   * from newly counted 4C.2 checks.
   */

  source = replaceOnce(

    source,

    '"[AUTH ACTUAL ADAPTER]"',

    '"[AUTH 4C.1 INHERITED]"'

  );

  source = replaceOnce(

    source,

    '"PASS_ACTUAL_AUTH_WRITER_ADAPTER_READ_ONLY"',

    '"PASS_INHERITED_BASELINE_FOR_4C2"'

  );

  /*
   * Disable the original entrypoint.
   */

  source = replaceOnce(

    source,

    "\nmain().catch(error => {",

    "\nif (require.main === module) main().catch(error => {"

  );

  source += `

module.exports = Object.freeze({

  preflight,

  actual,

  privateRead,

  privateDirectory,

  strictGate,

  scope,

  writerSource

});

`;

  new vm.Script(
    Module.wrap(source)
  );

  return source;

}


function loadController(source, hooks) {

  const filename = path.join(
    __dirname,
    PREVIOUS
  );

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths = Module._nodeModulePaths(
    __dirname
  );

  m.binding = Object.freeze(hooks);

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   OFFLINE AUTHORIZATION REGRESSION

   Pure permit tests.
   No fake authentication success.
========================================== */

async function offlineTests(api) {

  const params = api.scope([

    UID,
    "issue_device",
    "offline-version",
    null,
    null,
    "a".repeat(64),
    null

  ], "offline-version");

  const identity = Object.freeze({

    db: DB,

    username: USER,

    pid: 100,

    xid: "123456"

  });

  function fixture() {

    let tick = 0;
    let valid = true;

    const permit = createPermit({

      params,

      identity,

      now: () => tick,

      verify: async () => valid

    });

    return {

      permit,

      expire: () => {
        tick = 31000;
      },

      tamper: () => {
        valid = false;
      }

    };

  }

  /* Forged capability */

  let f = fixture();

  await assert.rejects(() =>

    f.permit.consume(

      {
        operationId:
          f.permit.capability.operationId
      },

      params,

      identity

    )

  );

  assert.equal(
    f.permit.status(),
    "DENIED"
  );

  pass("FORGED_CAPABILITY_DENIED");


  /* Parameter and transaction substitution */

  f = fixture();

  const changed = [...params];

  changed[5] = "b".repeat(64);

  await assert.rejects(() =>

    f.permit.consume(

      f.permit.capability,

      changed,

      identity

    )

  );

  f = fixture();

  await assert.rejects(() =>

    f.permit.consume(

      f.permit.capability,

      params,

      {
        ...identity,
        xid: "123457"
      }

    )

  );

  pass("PARAMETER_AND_XID_SUBSTITUTION_DENIED");


  /* Expired authorization */

  f = fixture();

  f.expire();

  await assert.rejects(() =>

    f.permit.consume(

      f.permit.capability,

      params,

      identity

    )

  );

  pass("EXPIRED_AUTHORIZATION_DENIED");


  /* Lost fence / changed evidence */

  f = fixture();

  f.tamper();

  await assert.rejects(() =>

    f.permit.consume(

      f.permit.capability,

      params,

      identity

    )

  );

  pass("EVIDENCE_OR_FENCE_LOSS_DENIED");


  /* Concurrent use and replay */

  f = fixture();

  const first = f.permit.consume(

    f.permit.capability,

    params,

    identity

  );

  await assert.rejects(() =>

    f.permit.consume(

      f.permit.capability,

      params,

      identity

    )

  );

  assert.equal(await first, true);

  assert.equal(
    f.permit.status(),
    "CONSUMED"
  );

  await assert.rejects(() =>

    f.permit.consume(

      f.permit.capability,

      params,

      identity

    )

  );

  pass("CONCURRENT_AND_REPLAY_USE_DENIED");

}


/* ==========================================
   REAL TRANSACTION BINDING HOOKS
========================================== */

function createHooks(getApi, getPrevious) {

  let context = null;
  let rolledBack = false;
  let completed = false;

  let result = null;


  async function xidStatus(db, xid) {

    assert.match(
      xid,
      /^[1-9][0-9]*$/
    );

    const q = await db.query(

      `SELECT pg_xact_status(
        $1::xid8
      ) AS status`,

      [xid]

    );

    assert.equal(q.rowCount, 1);

    return q.rows[0].status;

  }


  async function authorize(input) {

    phase = "ACTUAL_AUTHORIZATION_BINDING";

    assert.equal(context, null);

    const api = getApi();

    const previous = getPrevious();

    const {

      directory,

      baseline,

      identity,

      parentPid,

      operationId,

      baselineFileSha,

      intentSha,

      bindingSha,

      observer,

      verifyFence,

      write

    } = input;

    const params = api.scope(

      input.params,

      previous.authVersion

    );

    assert.notEqual(
      params[5],
      previous.previousDigest,
      "PREVIOUS_DIGEST_REUSED"
    );

    assert.notEqual(
      operationId,
      previous.operationId
    );

    assert.ok(
      Object.isFrozen(params)
    );

    assert.equal(
      identity.db,
      DB
    );

    assert.equal(
      identity.username,
      USER
    );

    assert.equal(identity.ro, "on");

    assert.equal(identity.fsync, "on");

    assert.equal(identity.tls, true);

    assert.notEqual(
      identity.pid,
      parentPid
    );

    await verifyFence();

    assert.equal(

      await xidStatus(
        observer,
        identity.xid
      ),

      "in progress"

    );

    pass("REAL_XID_IN_PROGRESS_VERIFIED");


    /* ======================================
       Verify all durable files BEFORE journal.
    ====================================== */

    const initialDirectory =
      api.privateDirectory(directory);

    const fileHash = name =>

      hash(api.privateRead(
        directory,
        name
      ));

    const files = Object.freeze({

      "baseline.json":
        baselineFileSha,

      "auth-adapter-intent.json":
        intentSha,

      "transaction-binding.json":
        bindingSha

    });

    function verifyFiles() {

      const current =
        api.privateDirectory(directory);

      assert.equal(
        current.dev,
        initialDirectory.dev
      );

      assert.equal(
        current.ino,
        initialDirectory.ino
      );

      for (const [name, sha] of
        Object.entries(files)) {

        assert.equal(
          fileHash(name),
          sha,
          "BOUND_EVIDENCE_CHANGED"
        );

      }

    }

    verifyFiles();

    assert.equal(

      hash(json(baseline.manifest)),

      MANIFEST_SHA

    );

    assert.deepEqual(

      baseline.manifest,

      previous.baseline.manifest

    );

    assert.deepEqual(

      baseline.devices,

      previous.baseline.devices

    );

    assert.deepEqual(

      baseline.triggers,

      previous.baseline.triggers

    );

    const intent = JSON.parse(

      api.privateRead(

        directory,

        "auth-adapter-intent.json"

      ).toString("utf8")

    );

    const binding = JSON.parse(

      api.privateRead(

        directory,

        "transaction-binding.json"

      ).toString("utf8")

    );

    assert.deepEqual(
      intent.params,
      [...params]
    );

    assert.equal(
      intent.operationId,
      operationId
    );

    assert.equal(
      binding.operationId,
      operationId
    );

    assert.deepEqual(
      binding.identity,
      identity
    );

    assert.equal(
      binding.paramsSha256,
      hash(json(params))
    );

    assert.equal(
      binding.baselineFileSha,
      baselineFileSha
    );

    assert.equal(
      binding.intentSha,
      intentSha
    );

    const journalName =
      "auth-rehearsal-journal.json";

    const journalPath = path.join(
      directory,
      journalName
    );

    assert.equal(
      fs.existsSync(journalPath),
      false
    );

    pass("PRE_JOURNAL_EVIDENCE_CHAIN_VERIFIED");


    /* ======================================
       Durable rehearsal journal.

       Never written into actual-parent-v22.
       Not a real mutation authorization.
    ====================================== */

    const journalSha = write(

      journalName,

      {

        version: VERSION,

        state:
          "REHEARSAL_BINDING_ONLY",

        operationId,

        uid: UID,

        database: DB,

        databaseUser: USER,

        parentPid,

        identity,

        lock: LOCK,

        fence: FENCE,

        baselineFileSha,

        intentSha,

        bindingSha,

        paramsSha256:
          hash(json(params)),

        previousReceiptSha256:
          previous.receiptSha256,

        actualMutationAuthorized:
          false,

        commitAuthorized:
          false

      }

    );

    async function verify() {

      verifyFiles();

      assert.equal(
        fileHash(journalName),
        journalSha
      );

      await verifyFence();

      assert.equal(

        await xidStatus(
          observer,
          identity.xid
        ),

        "in progress"

      );

      verifyFiles();

      assert.equal(
        fileHash(journalName),
        journalSha
      );

      return true;

    }

    /*
     * Fresh in-memory permit.
     * Cannot cross process or transaction.
     */

    const permit = createPermit({

      params,

      identity,

      verify

    });

    assert.equal(

      await permit.consume(

        permit.capability,

        params,

        identity

      ),

      true

    );

    await assert.rejects(() =>

      permit.consume(

        permit.capability,

        params,

        identity

      )

    );

    assert.equal(
      permit.status(),
      "CONSUMED"
    );

    await verify();

    context = Object.freeze({

      directory,

      operationId,

      xid: identity.xid,

      identity,

      journalName,

      journalSha,

      baselineFileSha,

      intentSha,

      bindingSha,

      paramsSha256:
        hash(json(params)),

      previousReceiptSha256:
        previous.receiptSha256

    });

    pass("FRESH_ONE_TIME_PERMIT_CONSUMED");

  }


  /* ========================================
     INDEPENDENT ROLLBACK CLASSIFICATION
  ======================================== */

  async function verifyRollback({

    observer,

    identity

  }) {

    phase = "INDEPENDENT_XID_ROLLBACK";

    assert.ok(context);

    assert.equal(
      rolledBack,
      false
    );

    assert.deepEqual(
      identity,
      context.identity
    );

    const status = await xidStatus(

      observer,

      context.xid

    );

    assert.equal(

      status,

      "aborted",

      "UNEXPECTED_XID_OUTCOME"

    );

    rolledBack = true;

    pass("INDEPENDENT_XID_ABORTED");

  }


  /* ========================================
     FINAL PERSISTENT NO-DELTA RECEIPT
  ======================================== */

  async function complete({

    directory,

    baseline,

    after,

    afterSha,

    write

  }) {

    phase = "FINAL_BINDING_RECEIPT";

    assert.ok(context);

    assert.equal(rolledBack, true);

    assert.equal(completed, false);

    assert.equal(
      directory,
      context.directory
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
      hash(json(after.manifest)),
      MANIFEST_SHA
    );

    assert.equal(
      after.usersPresent,
      false
    );

    assert.equal(
      after.devices.length,
      4
    );

    pass("NO_DELTA_AFTER_ASSIGNED_XID");

    const api = getApi();

    const expected = {

      "baseline.json":
        context.baselineFileSha,

      "auth-adapter-intent.json":
        context.intentSha,

      "transaction-binding.json":
        context.bindingSha,

      [context.journalName]:
        context.journalSha,

      "after-snapshot.json":
        afterSha

    };

    for (const [name, sha] of
      Object.entries(expected)) {

      assert.equal(

        hash(api.privateRead(
          directory,
          name
        )),

        sha

      );

    }

    const receiptName =
      "auth-binding-receipt.json";

    const receiptSha = write(

      receiptName,

      {

        version: VERSION,

        mode:
          "ACTUAL_XID_REHEARSAL",

        ...context,

        afterSha,

        postgresTransactionStatus:
          "aborted",

        classification:
          "MATCH_NO_DELTA",

        manifestSha256:
          MANIFEST_SHA,

        trustedDevices: 4,

        authorizationConsumed:
          true,

        authorizationReusable:
          false,

        authFunctionInvoked:
          false,

        actualJournalArmed:
          false,

        actualWriterEnabled:
          false,

        actualMutationAuthorized:
          false,

        commitAuthorized:
          false,

        recoveryArtifactsDeleted:
          false,

        newBusinessCommits: 0,

        productionCutover: false

      }

    );

    assert.equal(

      hash(api.privateRead(
        directory,
        receiptName
      )),

      receiptSha

    );

    result = Object.freeze({

      directory,

      operationId:
        context.operationId,

      xid:
        context.xid,

      receiptName,

      receiptSha,

      journalSha:
        context.journalSha

    });

    completed = true;

  }


  return {

    authorize,

    verifyRollback,

    complete,

    result: () => {

      assert.equal(completed, true);

      assert.ok(result);

      return result;

    }

  };

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--bind"].includes(mode)

  );

  assert.equal(
    process.argv.length,
    3
  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  const receiptPin =
    process.env.LAB_AUTH_ADAPTER_RECEIPT_SHA;

  assert.ok(
    hex(receiptPin),
    "PREVIOUS_RECEIPT_PIN_REQUIRED"
  );

  if (mode === "--check") {

    assert.equal(raw, undefined);

  }

  phase = "PINNED_CONTROLLER_OVERLAY";

  const source = buildOverlay();

  let api;
  let previous;

  const hooks = createHooks(

    () => api,

    () => previous

  );

  api = loadController(
    source,
    hooks
  );

  /*
   * Repeat inherited safety checks.
   * Do not count them again.
   */

  const {

    parent,

    gate

  } = await api.preflight(false);

  previous = verifyPreviousEvidence(

    api,

    receiptPin

  );

  api.strictGate(
    parent,
    gate
  );


  /* ========================================
     OFFLINE SOURCE & PREFLIGHT
  ======================================== */

  if (mode === "--check") {

    pass("PREVIOUS_RECEIPT_CHAIN_VERIFIED");

    pass("ACTUAL_XID_OVERLAY_SYNTAX");

    await offlineTests(api);

    api.strictGate(
      parent,
      gate
    );

    assert.equal(checks.length, 7);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      expected: 7,

      databaseConnected: false,

      actualJournalArmed: false,

      actualWriterEnabled: false,

      newBusinessCommits: 0,

      productionCutover: false,

      status:

        "PASS_AUTH_ACTUAL_BINDING_PREFLIGHT"

    }, null, 2));

    return;

  }


  /* ========================================
     ACTUAL XID REHEARSAL
  ======================================== */

  assert.ok(
    typeof raw === "string" &&
    raw.length > 0
  );

  phase = "ACTUAL_XID_REHEARSAL";

  await api.actual(

    raw,

    parent,

    gate

  );

  const final = hooks.result();

  verifyPreviousEvidence(
    api,
    receiptPin
  );

  api.strictGate(
    parent,
    gate
  );

  assert.equal(

    hash(api.privateRead(

      final.directory,

      final.receiptName

    )),

    final.receiptSha

  );

  pass("FINAL_RECEIPT_AND_STRICT_GATE_CLEAR");

  assert.equal(checks.length, 6);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    expected: 6,

    database: DB,

    uid: UID,

    accounts: 7,

    wallets: 7,

    operations: 28,

    ledger: 35,

    holds: 5,

    trustedDevices: 4,

    manifestTables: 28,

    manifestSha256:
      MANIFEST_SHA,

    evidenceDirectory:
      final.directory,

    operationId:
      final.operationId,

    postgresXid:
      final.xid,

    postgresTransactionStatus:
      "aborted",

    receiptSha256:
      final.receiptSha,

    rehearsalJournalSha256:
      final.journalSha,

    authorizationConsumed: true,

    authorizationReusable: false,

    usersJsonPresent: false,

    databaseConnected: true,

    authFunctionInvoked: false,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    actualMutationAuthorized: false,

    commitAuthorized: false,

    recoveryArtifactsDeleted: false,

    newBusinessCommits: 0,

    productionCutover: false,

    status:

      "PASS_ACTUAL_AUTH_XID_BINDING_REHEARSAL"

  }, null, 2));

}


main().catch(error => {

  /*
   * Never print raw error details,
   * assertion values or database URL.
   */

  console.error(

    "[AUTH ACTUAL BINDING FAILED]",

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
