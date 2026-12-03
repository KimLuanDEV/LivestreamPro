
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.3B

   ACTUAL PERSISTENT PARENT GATE WIRING

   STRICT RECOVERY INVENTORY
   PINNED CROSS-DEPLOYMENT EVIDENCE
   SECONDARY RECOVERY FENCE

   NO AUTH MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.7D.2B.2C.3B";

const LOCK = 30302222;
const FENCE = 2202;

const PARENT =
  "lsp-render-gift-pk-parent-recovery-lab.js";

const GATE =
  "lsp-render-auth-persistent-gate-lab.js";

const OBSERVER =
  "lsp-render-auth-independent-observer-lab.js";

const CLASSIFIER =
  "lsp-render-auth-reconciliation-lab.js";

const MARKER = "controller-identity.json";

const PIN = Object.freeze({

  [PARENT]:
    "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",

  [GATE]:
    "7500c00ce21a8d544443f6058f5cfc42ced17fc360c866ac9f8f2e65f8eaeff8",

  [OBSERVER]:
    "e3724e4b2b34d688a72a27b30b5b0e7958e82ad6a32d06da9c7ecc2fa93a5c26",

  [CLASSIFIER]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  "lsp-render-auth-transaction-binding-lab.js":
    "fe9cb8b832aa4c1cc8a3404ccf003dde93a53446e52a16f21ec27fab99b42791",

  "lsp-render-gift-pk-zero-boot-lab.js":
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62"

});

const EXPECTED_EVIDENCE = Object.freeze({

  evidenceDirectory:
    "/var/lsp-recovery/auth-binding-rehearsal-XMu28g",

  baselineSha256:
    "76153694f7097662fa5befb9796452ea40f4a84da9520adbe5c9c022c81e8b97",

  manifestSha256:
    "534eb898d381b6064e8bd3020b173b1be5aae2b441fcb7676f1937b941878339",

  operationId:
    "81b42cc0-1f58-4c4e-8c20-e4056b52813d",

  receiptSha256:
    "31ee8c2dcd8a7f0e6f4f82017dd6a8214dd7e3e76d1e0f39a5c5d5b6a31097bd",

  evidenceHashes: {

    "baseline.json":
      "0f56f8b5990665d605072f7cd094df2bf3e579480d5b14d83e83c62dd5bbf77f",

    "gift-pk-reconciliation-required.json":
      "9bc87e82fa9992a1fb3d9aaac54fd6c04af31d8eb8ce6cf297e767447273dfce",

    "auth-mutation-intent.json":
      "333a266e5b123ab8cdb047f568b7952a46bc4fece89d5c57b9fb5083a72f676b",

    "transaction-binding.json":
      "b61ca029378d5dad0aa9b6ad555f49ab155d315d2cb2628d126b7b7cc054c365",

    "rehearsal-receipt.json":
      "31ee8c2dcd8a7f0e6f4f82017dd6a8214dd7e3e76d1e0f39a5c5d5b6a31097bd"

  }

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const checks = [];

function pass(name) {

  checks.push(name);

  console.log(
    "[AUTH PARENT WIRING]",
    name,
    "PASS"
  );

}


/* ==========================================
   EXACT SOURCE LOADING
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

function compile(source, filename, recovery) {

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = Module._nodeModulePaths(__dirname);
  m.recovery = recovery;

  m._compile(source, filename);

  return m.exports;

}

function helpers(file, names) {

  const source = replaceOnce(

    pinned(file),

    "\nmain().catch(error => {",

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  return compile(

    source +
    "\nmodule.exports = {" +
    names.join(",") +
    "};\n",

    path.join(__dirname, file)

  );

}


/* ==========================================
   INDEPENDENT REHEARSAL EVIDENCE PIN
========================================== */

function verifyEvidence(gateApi, classifier) {

  const actual =
    gateApi.verifyRehearsal(classifier);

  assert.deepEqual(

    actual,

    EXPECTED_EVIDENCE,

    "PINNED_REHEARSAL_EVIDENCE_CHANGED"

  );

  return true;

}


/* ==========================================
   BUILD NEW PARENT CONTROLLER OVERLAY

   Reuse existing verified boot code.
   Do not edit pinned source files.
========================================== */

function buildOverlay(parent) {

  let source = parent.buildOverlay();

  source = replaceOnce(

    source,

    '    pass("PARENT_EXCLUSIVE_LOCK_ACQUIRED");',

    `    pass("PARENT_EXCLUSIVE_LOCK_ACQUIRED");

    recovery.assertClear();

    await module.recovery.acquireFence(
      observer,
      parentPid
    );`

  );

  source = replaceOnce(

    source,

    "  async function verifyLock() {",

    `  async function verifyLock() {

    await module.recovery.verifyFence(
      observer,
      parentPid
    );`

  );

  source = replaceOnce(

    source,

    "\nmain().catch(error => {",

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  source +=
    "\nmodule.exports = {runParent,runChild};\n";

  new vm.Script(
    Module.wrap(source),
    { filename: __filename }
  );

  return source;

}


/* ==========================================
   STRICT PARTIAL ARTIFACT REGRESSION
========================================== */

function testInventory(gateApi) {

  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), "lsp-gate-inventory-")
  );

  const fixture = name => {

    const dir = fs.mkdtempSync(
      path.join(root, name + "-")
    );

    fs.writeFileSync(

      path.join(dir, MARKER),

      "{}",

      { mode: 0o600 }

    );

    return dir;

  };

  try {

    let dir = fixture("clear");

    assert.equal(
      gateApi.assertCleanInventory(dir),
      true
    );

    pass("MARKER_ONLY_INVENTORY_ALLOWED");

    for (const name of [

      "baseline.json",
      "gift-pk-reconciliation-required.json",
      "auth-mutation-intent.json",
      "transaction-binding.json",
      "reconciliation-receipt.json",
      "after-snapshot.json",
      "unknown-artifact"

    ]) {

      dir = fixture("pending");

      fs.writeFileSync(
        path.join(dir, name),
        "",
        { mode: 0o600 }
      );

      assert.throws(

        () => gateApi.assertCleanInventory(dir),

        /UNRESOLVED_RECOVERY_ARTIFACTS/

      );

      assert.ok(
        fs.existsSync(path.join(dir, name))
      );

      pass("BLOCK_PENDING:" + name);

    }

    dir = fixture("directory");

    fs.mkdirSync(
      path.join(dir, "partial-operation")
    );

    assert.throws(
      () => gateApi.assertCleanInventory(dir)
    );

    pass("UNKNOWN_DIRECTORY_BLOCKED");

    dir = fixture("missing-marker");

    fs.unlinkSync(path.join(dir, MARKER));

    assert.throws(
      () => gateApi.assertCleanInventory(dir)
    );

    pass("MISSING_MARKER_BLOCKED");

  } finally {

    /*
     * Only delete the fresh OS temporary
     * fixtures created by this function.
     */

    fs.rmSync(root, {
      recursive: true,
      force: true
    });

  }
}


/* ==========================================
   REGISTRATION TRIGGER CONTRACT DISCOVERY

   Schema metadata only.
   Never read or print credential values.
========================================== */

async function inspectRegistration(db) {

  const expected = {

    "lsp_runtime.initialize_relationship_v1()":
      "315689046e5fd0ae8c803d3f6bb2dd0fd8014c0547e3aecdceb2d435e707611a",

    "lsp_accounts.reject_closed_write_v1()":
      "349b56deb94b098870606aef302200b63b5b594feec4f0f8be47e6c778afd57d"

  };

  for (const [signature, pin] of
    Object.entries(expected)) {

    const result = await db.query(`

      SELECT

        pg_get_functiondef(
          to_regprocedure($1)
        ) AS definition

    `, [signature]);

    assert.equal(result.rowCount, 1);

    const definition =
      result.rows[0].definition;

    assert.equal(typeof definition, "string");

    assert.equal(

      hash(definition),

      pin,

      "REGISTRATION_TRIGGER_FUNCTION_CHANGED"

    );

    console.log(
      "[REGISTRATION FUNCTION CONTRACT]",
      signature
    );

    console.log(definition);

  }

  const columns = await db.query(`

    SELECT

      column_name,

      data_type,

      is_nullable,

      column_default

    FROM information_schema.columns

    WHERE table_schema = 'lsp_runtime'

      AND table_name = 'relationships'

    ORDER BY ordinal_position

  `);

  assert.ok(columns.rowCount > 0);

  console.log(

    "[RELATIONSHIP COLUMN CONTRACT]",

    JSON.stringify(columns.rows, null, 2)

  );

  const triggers = await db.query(`

    SELECT

      t.tgname,

      t.tgenabled,

      t.tgisinternal,

      pg_get_triggerdef(t.oid, false)
        AS definition,

      pg_get_functiondef(t.tgfoid)
        AS function_definition

    FROM pg_trigger t

    WHERE t.tgrelid =
      to_regclass('lsp_runtime.relationships')

    ORDER BY t.tgname

  `);

  console.log(

    "[RELATIONSHIP TRIGGER CONTRACT]",

    JSON.stringify(triggers.rows.map(row => ({

      name: row.tgname,

      enabled: row.tgenabled,

      internal: row.tgisinternal,

      definition: row.definition,

      functionSha256:
        hash(row.function_definition),

      functionDefinition:

        row.tgisinternal

          ? null

          : row.function_definition

    })), null, 2)

  );

}


/* ==========================================
   ACTUAL PARENT WIRING
========================================== */

function createWiring({

  parent,

  gateApi,

  classifier,

  observerApi

}) {

  const gate =
    gateApi.createPersistentGate(parent);

  let acquired = false;
  let verified = 0;
  let ownerPid = null;

  async function verifyFence(db, pid) {

    gate.assertClear();

    assert.equal(acquired, true);
    assert.equal(pid, ownerPid);

    const result = await db.query(`

      SELECT

        current_database() AS db,

        pg_backend_pid() AS pid,

        current_setting(
          'default_transaction_read_only'
        ) AS ro,

        (

          SELECT count(*)::int

          FROM pg_locks

          WHERE locktype = 'advisory'

            AND database = (

              SELECT oid

              FROM pg_database

              WHERE datname =
                current_database()

            )

            AND classid = $1::oid

            AND objid = $2::oid

            AND objsubid = 2

            AND mode = 'ExclusiveLock'

            AND granted

            AND pid = pg_backend_pid()

        ) AS fences

    `, [LOCK, FENCE]);

    assert.deepEqual(

      result.rows[0],

      {

        db: "lsp_financial_v22",

        pid,

        ro: "on",

        fences: 1

      }

    );

    gate.assertClear();

    verified++;

    return true;

  }

  async function acquireFence(db, pid) {

    gate.assertClear();

    assert.equal(acquired, false);

    assert.ok(
      Number.isSafeInteger(pid) &&
      pid > 0
    );

    /*
     * Verify main advisory lock and acquire
     * the secondary recovery lock.
     */

    const result = await db.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        pg_backend_pid() AS pid,

        (

          SELECT count(*)::int

          FROM pg_locks

          WHERE locktype = 'advisory'

            AND database = (

              SELECT oid

              FROM pg_database

              WHERE datname =
                current_database()

            )

            AND classid = 0::oid

            AND objid = $1::oid

            AND objsubid = 1

            AND mode = 'ExclusiveLock'

            AND granted

            AND pid = pg_backend_pid()

        ) AS parent_locks

    `, [LOCK]);

    assert.deepEqual(result.rows[0], {

      db: "lsp_financial_v22",

      username: "lsp_restore_user",

      pid,

      parent_locks: 1

    });

    const fence = await db.query(

      "SELECT pg_try_advisory_lock($1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    assert.equal(

      fence.rows[0].ok,

      true,

      "UNRESOLVED_TRANSACTION_FENCE"

    );

    acquired = true;
    ownerPid = pid;

    await verifyFence(db, pid);

    pass("ACTUAL_SECONDARY_RECOVERY_FENCE_ACQUIRED");


    /* Check old prepared transactions. */

    const prepared = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database =
        current_database()

    `);

    assert.equal(prepared.rows[0].n, 0);

    pass("NO_PREPARED_TRANSACTIONS");


    /* Pin the last known actual database baseline. */

    const before =
      await observerApi.capture(db);

    assert.equal(

      hash(JSON.stringify(before.manifest)),

      EXPECTED_EVIDENCE.manifestSha256,

      "ACTUAL_DATABASE_BASELINE_CHANGED"

    );

    assert.equal(before.devices.length, 4);

    assert.equal(before.usersPresent, false);

    classifier.baselineDigest(before);

    pass("ACTUAL_28_TABLE_BASELINE_PINNED");


    await inspectRegistration(db);

    pass("REGISTRATION_TRIGGER_CONTRACT_VERIFIED");

    await verifyFence(db, pid);

  }

  return Object.freeze({

    createRuntimeGate() {

      gate.assertClear();

      return gate;

    },

    acquireFence,

    verifyFence,

    status: () => ({

      acquired,

      fenceChecks: verified

    })

  });

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--boot", "--child"]
      .includes(mode)

  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  const parent = helpers(PARENT, [

    "guard",

    "verifyRuntimeDirectory",

    "createRuntimeGate",

    "buildOverlay",

    "RUNTIME_DIR"

  ]);

  /*
   * Child uses original protected zero-boot
   * configuration and has no writer grant.
   */

  if (mode === "--child") {

    const childApi = compile(

      buildOverlay(parent),

      __filename,

      null

    );

    return childApi.runChild();

  }

  parent.guard();

  for (const file of Object.keys(PIN)) {
    pinned(file);
  }

  const gateApi = require("./" + GATE);

  const classifier =
    require("./" + CLASSIFIER);

  classifier.verifySources();

  const gate =
    gateApi.createPersistentGate(parent);

  assert.equal(gate.assertClear(), true);

  verifyEvidence(gateApi, classifier);

  pass("EXACT_CROSS_DEPLOYMENT_EVIDENCE_PIN");

  const overlay = buildOverlay(parent);

  pass("PARENT_GATE_OVERLAY_SYNTAX");


  /* ======================================
     OFFLINE CHECK
  ====================================== */

  if (mode === "--check") {

    assert.equal(raw, undefined);

    testInventory(gateApi);

    assert.equal(gate.assertClear(), true);

    pass("ACTUAL_GATE_REMAINS_CLEAR");

    assert.equal(checks.length, 13);

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      databaseConnected: false,

      actualJournalArmed: false,

      actualWriterEnabled: false,

      productionCutover: false,

      status:
        "PASS_AUTH_PARENT_GATE_WIRING_PREFLIGHT"

    }, null, 2));

    return;

  }


  /* ======================================
     ACTUAL PROTECTED BOOT
  ====================================== */

  assert.ok(
    typeof raw === "string" &&
    raw.length > 0
  );

  const observerApi =
    helpers(OBSERVER, ["capture"]);

  const wiring = createWiring({

    parent,

    gateApi,

    classifier,

    observerApi

  });

  const api = compile(

    overlay,

    __filename,

    wiring

  );

  await api.runParent(raw);

  /*
   * Reaching here means the original
   * protected parent completed successfully.
   */

  assert.equal(wiring.status().acquired, true);

  assert.ok(wiring.status().fenceChecks > 2);

  pass("ACTUAL_PARENT_FENCE_WIRING_COMPLETED");

  assert.equal(gate.assertClear(), true);

  verifyEvidence(gateApi, classifier);

  pass("POST_BOOT_GATE_AND_EVIDENCE_UNCHANGED");

  assert.equal(checks.length, 8);

  console.log(JSON.stringify({

    version: VERSION,

    passed: checks.length,

    database: "lsp_financial_v22",

    inheritedBootChecks: 19,

    ...wiring.status(),

    actualApplicationBooted: true,

    persistentGateAttached: true,

    secondaryFenceAttached: true,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    authMutationCount: 0,

    productionCutover: false,

    status:
      "PASS_ACTUAL_AUTH_PARENT_GATE_WIRING"

  }, null, 2));

}

main().catch(error => {

  console.error(

    "[AUTH PARENT WIRING FAILED]",

    error.code || error.name,

    /^[A-Z][A-Z0-9_]{0,100}$/.test(
      error.message || ""
    )

      ? error.message

      : "DETAIL_REDACTED"

  );

  process.exitCode = 1;

  if (process.argv[2] === "--child") {

    process.exit(1);

  }

});
