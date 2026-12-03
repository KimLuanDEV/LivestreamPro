
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.1

   ACTUAL INDEPENDENT AUTH OBSERVER
   READ-ONLY POSTGRESQL
   LIVE SQL CONTRACT VERIFICATION

   NO APPLICATION BOOT
   NO AUTH MUTATION
   NO RECOVERY JOURNAL ARM
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.7D.2B.2C.1";

const LOCK = 30302222;
const DB = "lsp_financial_v22";

const ZERO = "lsp-render-gift-pk-zero-boot-lab.js";

const PARENT = "lsp-render-gift-pk-parent-recovery-lab.js";

const CLASSIFIER = "lsp-render-auth-reconciliation-lab.js";

const DEVICE_TABLE = "lsp_accounts.trusted_devices";

const USERS = "/opt/render/project/data/users.json";

const PIN = Object.freeze({

  [ZERO]:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  [PARENT]:
    "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",

  [CLASSIFIER]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  "lsp-render-auth-mutation-authorization-lab.js":
    "d7f156ad7e827dab5a2d3b6c104b110beb9026b1490e3d816c542858ed6fdaf2",

  "lsp-auth-writer.sql":
    "91e87fc9686afe5deab1b142660845f6c84810848c0773263263a92ad702bc04",

  "lsp-account-registration.sql":
    "ff0bfb26aa9e2e1b36c95bb3988d940cc3ebef0ec8056d64b55181d9b7454cce",

  "lsp-account-registration.js":
    "5a3bafe59f21d7c24fc7fc93fcc84b3f6d8f6620acfb96430893d748358c8b4c",

  "lsp-auth-writer.js":
    "7231575afe37bab74c5c1574c71b688827c836a8be61e29c05ac7e344038313b",

  "lsp-auth-runtime.js":
    "70cab6a21390087c094b51f05113a7496d2088892319d6c6909624f330392169",

  "lsp-render-account-writer-lab.js":
    "bb12ce96afb739ebdb97d51df6ad98f9eed5b83c7a956dfd4f9733e2cdef557c"

});

const checks = [];
let phase = "START";

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

function pass(name) {

  checks.push(name);

  console.log(
    "[AUTH OBSERVER CHECK]",
    name,
    "PASS"
  );

}


/* ==========================================
   EXACT SOURCE PINNING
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

}


/* ==========================================
   LOAD VERIFIED HELPERS WITHOUT ENTRYPOINT

   Never execute the old parent or boot main.
========================================== */

function loadHelpers(file, exports) {

  let source = pinned(file);

  const needle =
    "\nmain().catch(error => {";

  assert.equal(
    source.split(needle).length,
    2,
    "ENTRYPOINT_CHANGED:" + file
  );

  source = source.replace(

    needle,

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  source +=
    "\nmodule.exports = Object.freeze({" +
    exports.join(",") +
    "});\n";

  const filename = path.join(
    __dirname,
    file
  );

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   FILE STATE — NEVER CREATE USERS.JSON
========================================== */

function legacyState() {

  let stat;

  try {

    stat = fs.lstatSync(USERS);

  } catch (error) {

    if (error.code !== "ENOENT") {
      throw error;
    }

    return {

      present: false,

      sha256: hash(
        "LSP_AUTH_OBSERVER_ABSENT_V1"
      )

    };

  }

  assert.equal(stat.isFile(), true);
  assert.equal(stat.isSymbolicLink(), false);

  return {

    present: true,

    sha256: hash(
      fs.readFileSync(USERS)
    )

  };

}

function assertAbsent(file) {

  try {

    fs.lstatSync(file);

  } catch (error) {

    if (error.code === "ENOENT") {
      return;
    }

    throw error;

  }

  throw new Error(
    "UNRESOLVED_RECOVERY_ARTIFACT"
  );

}


/* ==========================================
   SOURCE SQL BODY CONTRACT
========================================== */

function sqlBody(file) {

  const sections =
    pinned(file).split("$function$");

  assert.equal(sections.length, 3);

  return sections[1].trim();

}


/* ==========================================
   ACTUAL DATABASE FUNCTION VERIFICATION

   Compare installed function body against
   the original pinned SQL source.

   Never invoke either SQL function.
========================================== */

async function verifySqlContracts(db) {

  const definitions = [

    [
      "AUTH",
      "lsp_accounts.mutate_auth_v1" +
      "(text,text,text,text,text,text,text)",
      "lsp-auth-writer.sql"
    ],

    [
      "REGISTRATION",
      "lsp_accounts.register_account_v1" +
      "(text,text,text,text)",
      "lsp-account-registration.sql"
    ]

  ];

  let allMatch = true;

  for (const [name, signature, file] of
    definitions) {

    const result = await db.query(`

      SELECT

        p.prosrc AS body,

        p.prosecdef AS security_definer,

        p.proconfig AS configuration,

        l.lanname AS language,

        p.prokind AS kind

      FROM pg_proc p

      JOIN pg_language l
        ON l.oid = p.prolang

      WHERE p.oid =
        to_regprocedure($1)

    `, [signature]);

    assert.equal(
      result.rowCount,
      1,
      "SQL_FUNCTION_MISSING:" + name
    );

    const row = result.rows[0];

    const expected =
      hash(sqlBody(file));

    const actual =
      hash(row.body.trim());

    const matched =
      actual === expected &&

      row.security_definer === true &&

      row.language === "plpgsql" &&

      row.kind === "f" &&

      Array.isArray(row.configuration) &&

      row.configuration.length === 1 &&

      row.configuration[0] ===
        "search_path=pg_catalog, pg_temp";

    console.log(
      "[LIVE SQL CONTRACT]",
      JSON.stringify({

        name,
        expected,
        actual,
        matched,

        securityDefiner:
          row.security_definer,

        language:
          row.language

      })
    );

    if (!matched) {
      allMatch = false;
    }

  }

  assert.equal(
    allMatch,
    true,
    "LIVE_SQL_CONTRACT_MISMATCH"
  );

}


/* ==========================================
   TRIGGER DISCOVERY

   Detect indirect writes from registration
   or trusted-device issuance.

   Print metadata and fingerprints only.
========================================== */

async function readTriggerInventory(db) {

  const result = await db.query(`

    SELECT

      n.nspname || '.' ||
        c.relname AS table_name,

      t.tgname AS trigger_name,

      t.tgenabled AS enabled,

      t.tgisinternal AS internal,

      pn.nspname || '.' ||
        p.proname AS function_name,

      pg_get_triggerdef(t.oid, false)
        AS definition,

      pg_get_functiondef(p.oid)
        AS function_definition

    FROM pg_trigger t

    JOIN pg_class c
      ON c.oid = t.tgrelid

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    JOIN pg_proc p
      ON p.oid = t.tgfoid

    JOIN pg_namespace pn
      ON pn.oid = p.pronamespace

    WHERE n.nspname || '.' ||
      c.relname IN (

        'lsp_accounts.profiles',
        'lsp_accounts.credentials',
        'lsp_accounts.trusted_devices',
        'lsp_runtime.wallets'

      )

    ORDER BY

      table_name,

      trigger_name

  `);

  return result.rows.map(row => ({

    table: row.table_name,

    trigger: row.trigger_name,

    enabled: row.enabled,

    internal: row.internal,

    function: row.function_name,

    triggerSha256:
      hash(row.definition),

    functionSha256:
      hash(row.function_definition)

  }));

}


/* ==========================================
   INDEPENDENT REPEATABLE-READ SNAPSHOT

   Device rows and manifest fingerprints
   must come from the SAME SQL snapshot.
========================================== */

async function capture(db) {

  const legacy = legacyState();

  await db.query(

    "BEGIN ISOLATION LEVEL " +
    "REPEATABLE READ READ ONLY"

  );

  try {

    const clock = await db.query(`

      SELECT

        FLOOR(

          EXTRACT(
            EPOCH FROM clock_timestamp()
          ) * 1000

        )::bigint::text AS ms,

        current_setting(
          'transaction_read_only'
        ) AS read_only

    `);

    assert.equal(
      clock.rows[0].read_only,
      "on"
    );

    const dbTimeMs =
      Number(clock.rows[0].ms);

    assert.ok(
      Number.isSafeInteger(dbTimeMs) &&
      dbTimeMs > 0
    );

    const tables = await db.query(`

      SELECT

        n.nspname AS schema,

        c.relname AS name

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid = c.relnamespace

      WHERE left(n.nspname, 4) = 'lsp_'

        AND c.relkind = 'r'

      ORDER BY

        n.nspname,

        c.relname

    `);

    assert.equal(
      tables.rowCount,
      28,
      "MANIFEST_TABLE_COUNT_MISMATCH"
    );

    const manifest = {};
    let devices = null;

    for (const row of tables.rows) {

      assert.match(
        row.schema,
        /^lsp_[a-z0-9_]+$/
      );

      assert.match(
        row.name,
        /^[a-z0-9_]+$/
      );

      const name =
        row.schema + "." + row.name;

      const table =
        `"${row.schema}"."${row.name}"`;

      const result = await db.query(

        `SELECT to_jsonb(t)::text AS value
         FROM ${table} t
         LIMIT 10001`

      );

      assert.ok(
        result.rowCount <= 10000,
        "LAB_SNAPSHOT_LIMIT:" + name
      );

      const values = result.rows
        .map(item => item.value)
        .sort();

      manifest[name] = {

        count: values.length,

        sha256: hash(
          JSON.stringify(values)
        )

      };

      if (name === DEVICE_TABLE) {

        devices = values;

      }

    }

    assert.ok(Array.isArray(devices));

    const triggers =
      await readTriggerInventory(db);

    await verifySqlContracts(db);

    const closed =
      await db.query("ROLLBACK");

    assert.equal(
      closed.command,
      "ROLLBACK"
    );

    assert.deepEqual(
      legacyState(),
      legacy,
      "LEGACY_STATE_CHANGED"
    );

    return {

      dbTimeMs,

      usersSha256: legacy.sha256,

      usersPresent: legacy.present,

      manifest,

      devices,

      triggers

    };

  } catch (error) {

    await db.query("ROLLBACK")
      .catch(() => {});

    throw error;

  }

}


/* ==========================================
   ACTUAL READ-ONLY OBSERVER
========================================== */

async function observe(rawUrl, zero, parent) {

  phase = "LOAD_VERIFIED_WIRING";

  const { loaded } =
    zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  const verifiedUrl =
    zero.financialUrl(rawUrl, src);

  pass("STRICT_FINANCIAL_URL_VERIFIED");

  phase = "VERIFY_RECOVERY_FENCE";

  const gate =
    parent.createRuntimeGate();

  function assertRecoveryClear() {

    assert.equal(
      gate.assertClear(),
      true
    );

    assertAbsent(path.join(

      parent.RUNTIME_DIR,

      "auth-mutation-intent.json"

    ));

  }

  assertRecoveryClear();

  pass("EXISTING_RECOVERY_GATE_CLEAR");

  const classifier = require(
    "./" + CLASSIFIER
  );

  classifier.verifySources();

  const { Client } = require("pg");

  const db = new Client({

    connectionString:
      verifiedUrl,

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
      "LSP-V22-Auth-Independent-Observer"

  });

  let poisoned = false;
  let parentPid = null;

  db.on("error", () => {

    poisoned = true;

  });


  async function verifyLock() {

    zero.guard();

    assert.equal(
      poisoned,
      false
    );

    const lock = await db.query(`

      SELECT count(*)::int AS n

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

        AND pid = $2::int

    `, [LOCK, parentPid]);

    assert.equal(
      lock.rows[0].n,
      1,
      "PARENT_LOCK_LOST"
    );

  }


  async function verifyQuiescence() {

    await verifyLock();

    const peers = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname =
        current_database()

        AND backend_type =
          'client backend'

        AND pid <> pg_backend_pid()

    `);

    assert.equal(

      peers.rows[0].n,

      0,

      "OTHER_LAB_CONNECTIONS_PRESENT"

    );

    const prepared = await db.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database =
        current_database()

    `);

    assert.equal(

      prepared.rows[0].n,

      0,

      "PREPARED_TRANSACTION_PRESENT"

    );

  }


  let report;

  try {

    phase = "CONNECT_READ_ONLY";

    await db.connect();

    await src.h.verifyConnection(db);

    const mode = await db.query(`

      SELECT

        current_database() AS db,

        current_setting(
          'default_transaction_read_only'
        ) AS read_only

    `);

    assert.equal(
      mode.rows[0].db,
      DB
    );

    assert.equal(
      mode.rows[0].read_only,
      "on"
    );

    pass("ACTUAL_READ_ONLY_DATABASE_VERIFIED");


    phase = "ACQUIRE_PARENT_LOCK";

    const lock = await db.query(`

      SELECT

        pg_try_advisory_lock($1::bigint)
          AS locked,

        pg_backend_pid() AS pid

    `, [LOCK]);

    assert.equal(
      lock.rows[0].locked,
      true,
      "LAB_BUSY"
    );

    parentPid = lock.rows[0].pid;

    await verifyQuiescence();

    pass("EXCLUSIVE_PARENT_LOCK_VERIFIED");

    pass("NO_PEERS_OR_PREPARED_TRANSACTIONS");


    phase = "VERIFY_EXISTING_BASELINE";

    const state =
      await src.h.snapshot(db);

    zero.verifyBaseline(src, state);

    pass("EXISTING_FINANCIAL_BASELINE_VERIFIED");


    phase = "CAPTURE_FIRST_SNAPSHOT";

    assertRecoveryClear();

    const before =
      await capture(db);

    const baselineSha256 =
      classifier.baselineDigest(before);

    pass("ACTUAL_MANIFEST_28_COMPATIBLE");

    pass("ACTUAL_AUTH_SQL_FUNCTIONS_MATCH");


    phase = "CAPTURE_SECOND_SNAPSHOT";

    await verifyQuiescence();

    const after =
      await capture(db);

    await verifyQuiescence();

    assert.deepEqual(

      after.manifest,

      before.manifest,

      "UNEXPECTED_MANIFEST_CHANGE"

    );

    assert.deepEqual(
      after.triggers,
      before.triggers
    );

    pass("ALL_28_TABLES_UNCHANGED");

    pass("SQL_TRIGGER_INVENTORY_STABLE");


    phase = "CLASSIFY_ACTUAL_NO_DELTA";

    const targetUid =
      state.wallets[0].uid;

    const probeDigest =
      crypto.randomBytes(32)
        .toString("hex");

    const intent = {

      baselineSha256,

      params: [

        targetUid,

        "issue_device",

        "legacy",

        null,

        null,

        probeDigest,

        null

      ]

    };

    /*
     * Synthetic comparison input only.
     *
     * This does not authenticate the user,
     * issue a grant or create a journal.
     */

    assert.equal(

      classifier.classify({

        before,

        after,

        intent

      }),

      "MATCH_NO_DELTA"

    );

    pass("ACTUAL_SNAPSHOT_NO_DELTA_CLASSIFIED");


    assert.deepEqual(

      legacyState(),

      {

        present: before.usersPresent,

        sha256: before.usersSha256

      }

    );

    pass("USERS_JSON_STATE_UNCHANGED");


    assertRecoveryClear();

    pass("ACTUAL_RECOVERY_JOURNAL_STILL_CLEAR");

    await verifyQuiescence();

    const released = await db.query(

      "SELECT pg_advisory_unlock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(
      released.rows[0].ok,
      true
    );

    pass("PARENT_LOCK_RELEASED");

    report = {

      version: VERSION,

      database: DB,

      manifestTables: 28,

      accounts:
        state.wallets.length,

      operations:
        state.ops.length,

      ledgerEntries:
        state.ledger.length,

      holds:
        state.holds.length,

      trustedDevices:
        before.devices.length,

      usersJsonPresent:
        before.usersPresent,

      baselineSha256,

      manifestSha256: hash(

        JSON.stringify(before.manifest)

      ),

      liveSqlContractsMatch: true,

      triggers: before.triggers,

      classification:
        "MATCH_NO_DELTA",

      applicationBooted: false,

      actualAuthenticationCommit: false,

      actualMutationGrantIssued: false,

      actualJournalArmed: false,

      journalResolved: false,

      actualWriterEnabled: false,

      productionCutover: false

    };

  } finally {

    phase = "CLOSE_OBSERVER";

    await db.end();

  }

  pass("INDEPENDENT_CONNECTION_CLOSED");

  console.log(JSON.stringify({

    ...report,

    passed: checks.length,

    status:
      "PASS_ACTUAL_AUTH_OBSERVER_READ_ONLY"

  }, null, 2));

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(
    ["--check", "--observe"]
      .includes(mode)
  );

  const rawUrl =
    process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  phase = "VERIFY_SOURCES";

  verifySources();

  const zero = loadHelpers(

    ZERO,

    [

      "guard",

      "loadWiring",

      "financialUrl",

      "verifyBaseline"

    ]

  );

  const parent = loadHelpers(

    PARENT,

    [

      "guard",

      "createRuntimeGate",

      "RUNTIME_DIR"

    ]

  );

  zero.guard();
  parent.guard();

  pass("PINNED_SOURCE_CONTRACT_VERIFIED");

  if (mode === "--check") {

    assert.equal(rawUrl, undefined);

    const classifier = require(
      "./" + CLASSIFIER
    );

    classifier.verifySources();

    sqlBody("lsp-auth-writer.sql");
    sqlBody("lsp-account-registration.sql");

    pass("OFFLINE_SQL_CONTRACT_READY");

    console.log(JSON.stringify({

      version: VERSION,

      passed: checks.length,

      databaseConnected: false,

      actualJournalArmed: false,

      actualWriterEnabled: false,

      productionCutover: false,

      status:
        "PASS_AUTH_OBSERVER_PREFLIGHT"

    }, null, 2));

    return;

  }

  assert.ok(
    typeof rawUrl === "string" &&
    rawUrl.length > 0,
    "RECOVERY_URL_REQUIRED"
  );

  return observe(
    rawUrl,
    zero,
    parent
  );

}

main().catch(error => {

  console.error(

    "[AUTH OBSERVER FAILED]",

    phase,

    error.code || error.name

  );

  process.exitCode = 1;

});
