"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.5

   PRODUCTION RUNTIME SCHEMA

   REHEARSAL ONLY
   ALWAYS ROLLBACK
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

const backup = require("./lsp-pg-backup");
const policy = require("./lsp-pg-manifest-v6");
const registry = require("./lsp-migration-baseline");

const VERSION = "V3.0I.4C.3G.4D.10B.5";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";

const DATABASE = "livestreampro";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const EXPECTED_SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const EXPECTED_V5 =
  policy.OPENING_BASELINE.historicalFingerprint;

const EXPECTED_V6 =
  policy.OPENING_BASELINE.databaseFingerprint;

const MAX = "9007199254740991";

const LOCKS = [
  303001,
  303005,
  303006,
  303007
];

function ensure(ok, code) {

  if (!ok) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }

}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   EXCLUSIVE MAINTENANCE GUARD
========================================== */

async function maintenanceGuard() {

  ensure(

    process.env.LSP_WALLET_WRITERS_STOPPED ===
      "ALL_OTHER_WRITERS_STOPPED",

    "OTHER_WRITERS_NOT_CONFIRMED_STOPPED"

  );

  const port = Number(process.env.PORT || 10000);

  ensure(

    Number.isInteger(port) &&
    port > 0 &&
    port <= 65535,

    "INVALID_MAINTENANCE_PORT"

  );

  const response = await fetch(

    `http://127.0.0.1:${port}/__lsp_wallet_migration_guard`,

    {
      signal: AbortSignal.timeout(3000),
      redirect: "error"
    }

  );

  ensure(response.ok, "MAINTENANCE_ENDPOINT_FAILED");

  const body = await response.json();

  ensure(

    body.mode === "WALLET_MIGRATION_EXCLUSIVE" &&

    Number.isSafeInteger(body.pid) &&

    body.pid > 0,

    "EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

  return body.pid;

}


/* ==========================================
   AUTHORITATIVE SOURCE VERIFICATION

   READ ONLY
========================================== */

function sourceFingerprint() {

  const fd = fs.openSync(

    USERS_FILE,

    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)

  );

  try {

    const before = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(

      before.isFile() &&
      before.size > 0n &&
      before.size <= 16n * 1024n * 1024n,

      "INVALID_USERS_SOURCE"

    );

    const raw = fs.readFileSync(fd);

    try {

      const digest = crypto

        .createHash("sha256")

        .update(raw)

        .digest("hex");

      const after = fs.fstatSync(fd, {
        bigint: true
      });

      const current = fs.lstatSync(USERS_FILE, {
        bigint: true
      });

      const fields = [
        "dev",
        "ino",
        "size",
        "mtimeNs",
        "ctimeNs"
      ];

      ensure(

        fields.every(field =>

          before[field] === after[field] &&

          after[field] === current[field]

        ),

        "USERS_SOURCE_CHANGED"

      );

      ensure(

        digest === EXPECTED_SOURCE_SHA,

        "USERS_SOURCE_BASELINE_MISMATCH"

      );

      return digest;

    } finally {

      raw.fill(0);

    }

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   VALIDATE PRODUCTION CONNECTION
========================================== */

async function verifyIdentity(client) {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname === HOST &&

    decodeURIComponent(url.pathname.slice(1)) ===
      DATABASE,

    "UNEXPECTED_PRODUCTION_TARGET"

  );

  const result = await client.query(`

    SELECT

      current_database() AS database,

      current_user AS username,

      current_setting('server_version_num')
        ::integer AS version,

      current_setting('fsync') AS fsync,

      COALESCE((

        SELECT ssl

        FROM pg_stat_ssl

        WHERE pid = pg_backend_pid()

      ), false) AS tls

  `);

  const row = result.rows[0];

  ensure(

    row.database === DATABASE &&

    row.username ===
      decodeURIComponent(url.username) &&

    Math.floor(row.version / 10000) === 18 &&

    row.fsync === "on" &&

    row.tls === true,

    "PRODUCTION_CONNECTION_IDENTITY_FAILED"

  );

}


/* ==========================================
   ACQUIRE MIGRATION LOCKS
========================================== */

async function lockMigration(client) {

  for (const id of LOCKS) {

    const result = await client.query(`

      SELECT pg_try_advisory_xact_lock(

        $1::bigint

      ) AS locked

    `, [id]);

    ensure(

      result.rows[0].locked === true,

      "MIGRATION_ADVISORY_LOCK_BUSY_" + id

    );

  }

  const tables = backup.manifestTables(5)

    .map(([name]) => {

      assert.match(
        name,
        /^lsp_[a-z0-9_]+\.[a-z0-9_]+$/
      );

      return name;

    });

  assert.equal(tables.length, 18);

  await client.query(`

    LOCK TABLE ${tables.join(", ")}

    IN SHARE ROW EXCLUSIVE MODE

  `);

  pass("MIGRATION_LOCKS_ACQUIRED");
  pass("HISTORICAL_18_TABLES_LOCKED");

}


/* ==========================================
   PRODUCTION RUNTIME SCHEMA

   SAME STRUCTURE AS V22 REHEARSAL
========================================== */

async function createRuntimeSchema(client) {

  await client.query(`

    CREATE SCHEMA lsp_runtime;

    REVOKE ALL ON SCHEMA lsp_runtime
    FROM PUBLIC;


    CREATE TABLE lsp_runtime.wallets (

      uid TEXT PRIMARY KEY

        REFERENCES lsp_accounts.profiles(uid)

        ON DELETE RESTRICT,

      opening_coins BIGINT NOT NULL

        CHECK (opening_coins BETWEEN 0 AND ${MAX}),

      opening_received BIGINT NOT NULL

        CHECK (opening_received BETWEEN 0 AND ${MAX}),

      opening_deposit BIGINT NOT NULL

        CHECK (opening_deposit BETWEEN 0 AND ${MAX}),

      opening_sent BIGINT NOT NULL

        CHECK (opening_sent BETWEEN 0 AND ${MAX}),

      coins BIGINT NOT NULL

        CHECK (coins BETWEEN 0 AND ${MAX}),

      coin_received BIGINT NOT NULL

        CHECK (coin_received BETWEEN 0 AND ${MAX}),

      coin_deposit BIGINT NOT NULL

        CHECK (coin_deposit BETWEEN 0 AND ${MAX}),

      coin_sent BIGINT NOT NULL

        CHECK (coin_sent BETWEEN 0 AND ${MAX}),

      revision BIGINT NOT NULL DEFAULT 0

        CHECK (revision BETWEEN 0 AND ${MAX}),

      CHECK (

        revision > 0 OR (

          coins = opening_coins

          AND coin_received = opening_received

          AND coin_deposit = opening_deposit

          AND coin_sent = opening_sent

        )

      )

    );


    CREATE TABLE lsp_runtime.operations (

      operation_id UUID PRIMARY KEY,

      actor_scope TEXT NOT NULL

        CHECK (length(actor_scope) BETWEEN 1 AND 256),

      request_id TEXT NOT NULL

        CHECK (length(request_id) BETWEEN 1 AND 128),

      operation_type TEXT NOT NULL

        CHECK (length(operation_type) BETWEEN 1 AND 64),

      payload_sha256 TEXT NOT NULL

        CHECK (payload_sha256 ~ '^[a-f0-9]{64}$'),

      receipt JSONB NOT NULL

        CHECK (jsonb_typeof(receipt) = 'object'),

      created_at TIMESTAMPTZ NOT NULL

        DEFAULT transaction_timestamp(),

      UNIQUE(actor_scope, request_id)

    );


    CREATE TABLE lsp_runtime.holds (

      uid TEXT NOT NULL

        REFERENCES lsp_runtime.wallets(uid)

        ON DELETE RESTRICT,

      hold_id TEXT NOT NULL

        CHECK (length(hold_id) BETWEEN 1 AND 128),

      asset TEXT NOT NULL

        CHECK (asset IN ('coins','coin_received')),

      amount BIGINT NOT NULL

        CHECK (amount BETWEEN 1 AND ${MAX}),

      status TEXT NOT NULL

        CHECK (

          status IN (
            'reserved',
            'released',
            'finalized'
          )

        ),

      created_operation_id UUID NOT NULL

        REFERENCES lsp_runtime.operations(operation_id)

        ON DELETE RESTRICT,

      terminal_operation_id UUID

        REFERENCES lsp_runtime.operations(operation_id)

        ON DELETE RESTRICT,

      created_at TIMESTAMPTZ NOT NULL

        DEFAULT transaction_timestamp(),

      updated_at TIMESTAMPTZ NOT NULL

        DEFAULT transaction_timestamp(),

      PRIMARY KEY(uid, hold_id),

      CHECK (

        (

          status = 'reserved'

          AND terminal_operation_id IS NULL

        )

        OR

        (

          status IN ('released','finalized')

          AND terminal_operation_id IS NOT NULL

          AND terminal_operation_id <>
              created_operation_id

        )

      )

    );


    CREATE TABLE lsp_runtime.ledger (

      uid TEXT NOT NULL

        REFERENCES lsp_runtime.wallets(uid)

        ON DELETE RESTRICT,

      revision BIGINT NOT NULL

        CHECK (revision BETWEEN 1 AND ${MAX}),

      operation_id UUID NOT NULL

        REFERENCES lsp_runtime.operations(operation_id)

        ON DELETE RESTRICT,

      asset TEXT NOT NULL

        CHECK (

          asset IN (

            'coins',

            'coin_received',

            'coin_deposit',

            'coin_sent'

          )

        ),

      delta BIGINT NOT NULL,

      balance_before BIGINT NOT NULL

        CHECK (balance_before BETWEEN 0 AND ${MAX}),

      balance_after BIGINT NOT NULL

        CHECK (balance_after BETWEEN 0 AND ${MAX}),

      created_at TIMESTAMPTZ NOT NULL

        DEFAULT transaction_timestamp(),

      PRIMARY KEY(uid, revision),

      UNIQUE(operation_id, uid, asset),

      CHECK (

        balance_after - balance_before = delta

      )

    );


    CREATE INDEX runtime_pending_holds_idx

      ON lsp_runtime.holds(uid, created_at)

      WHERE status = 'reserved';


    REVOKE ALL

    ON ALL TABLES IN SCHEMA lsp_runtime

    FROM PUBLIC;

  `);

  pass("RUNTIME_SCHEMA_CREATED_IN_TRANSACTION");

}


/* ==========================================
   OPENING WALLET MIGRATION
========================================== */

async function seedRuntimeWallets(client) {

  const result = await client.query(`

    INSERT INTO lsp_runtime.wallets (

      uid,

      opening_coins,
      opening_received,
      opening_deposit,
      opening_sent,

      coins,
      coin_received,
      coin_deposit,
      coin_sent,

      revision

    )

    SELECT

      uid,

      coins,
      coin_received,
      coin_deposit,
      coin_sent,

      coins,
      coin_received,
      coin_deposit,
      coin_sent,

      0

    FROM lsp_wallet_stage.wallets

    ORDER BY uid COLLATE "C"

  `);

  ensure(

    result.rowCount ===
      policy.OPENING_BASELINE.wallets,

    "RUNTIME_WALLET_COUNT_MISMATCH"

  );

  pass("ALL_47_RUNTIME_WALLETS_SEEDED");

}


/* ==========================================
   VERIFY RUNTIME TABLE SECURITY
========================================== */

async function verifyRuntimeStructure(client) {

  const tables = await client.query(`

    SELECT

      c.relname AS name,

      c.relkind AS kind,

      c.relpersistence AS persistence,

      EXISTS (

        SELECT 1

        FROM aclexplode(

          COALESCE(

            c.relacl,

            acldefault('r', c.relowner)

          )

        ) a

        WHERE a.grantee = 0

      ) AS public_access

    FROM pg_class c

    JOIN pg_namespace n

      ON n.oid = c.relnamespace

    WHERE n.nspname = 'lsp_runtime'

      AND c.relkind IN ('r','p','f','m')

    ORDER BY c.relname COLLATE "C"

  `);

  assert.deepEqual(

    tables.rows.map(r => r.name),

    ["holds","ledger","operations","wallets"]

  );

  ensure(

    tables.rows.every(row =>

      row.kind === "r" &&

      row.persistence === "p" &&

      row.public_access === false

    ),

    "RUNTIME_TABLE_SECURITY_FAILED"

  );

  const schema = await client.query(`

    SELECT EXISTS (

      SELECT 1

      FROM pg_namespace n

      CROSS JOIN LATERAL aclexplode(

        COALESCE(

          n.nspacl,

          acldefault('n', n.nspowner)

        )

      ) a

      WHERE n.nspname = 'lsp_runtime'

      AND a.grantee = 0

    ) AS public_access

  `);

  assert.equal(

    schema.rows[0].public_access,

    false

  );

  pass("RUNTIME_TABLES_DURABLE_LOGGED");
  pass("RUNTIME_PUBLIC_ACCESS_RESTRICTED");

}


/* ==========================================
   VERIFY OPENING BASELINE

   ONLY VALID BEFORE RUNTIME ACTIVATION
========================================== */

async function verifyOpening(client) {

  await verifyRuntimeStructure(client);

  const selected =
    await backup.selectBackupManifest(client);

  assert.equal(selected, 6);

  const full = await backup.fingerprint(client, 6);

  assert.equal(full.tables.length, 22);

  assert.equal(

    full.databaseFingerprint,

    EXPECTED_V6

  );

  for (const count of [14,15,16,17,18]) {

    assert.equal(

      backup.sha256(

        JSON.stringify(full.tables.slice(0, count))

      ),

      registry.getBaseline(count)

    );

  }

  const runtime = full.tables.slice(18);

  assert.deepEqual(

    runtime.map(row => row.records),

    [47, 0, 0, 0]

  );

  assert.equal(

    runtime[0].digest,

    policy.OPENING_BASELINE.walletFingerprint

  );

  for (const row of runtime.slice(1)) {

    assert.equal(

      row.digest,

      policy.OPENING_BASELINE.emptyTableFingerprint

    );

  }

  const result = await client.query(`

    SELECT COUNT(*)::integer AS mismatches

    FROM lsp_wallet_stage.wallets s

    FULL JOIN lsp_runtime.wallets r

      ON s.uid = r.uid

    WHERE

      s.uid IS NULL

      OR r.uid IS NULL

      OR r.coins IS DISTINCT FROM s.coins

      OR r.coin_received IS DISTINCT FROM s.coin_received

      OR r.coin_deposit IS DISTINCT FROM s.coin_deposit

      OR r.coin_sent IS DISTINCT FROM s.coin_sent

      OR r.opening_coins IS DISTINCT FROM s.coins

      OR r.opening_received IS DISTINCT FROM s.coin_received

      OR r.opening_deposit IS DISTINCT FROM s.coin_deposit

      OR r.opening_sent IS DISTINCT FROM s.coin_sent

      OR r.revision IS DISTINCT FROM 0

  `);

  assert.equal(result.rows[0].mismatches, 0);

  pass("RUNTIME_OPENING_BASELINE_MATCH");
  pass("ALL_5_HISTORICAL_BASELINES_PRESERVED");
  pass("ALL_47_WALLETS_MATCH");
  pass("NO_RUNTIME_FINANCIAL_TRANSACTIONS");

  return full;

}


/* ==========================================
   STRICT V5 BASELINE VERIFICATION
========================================== */

async function verifyHistorical(client) {

  assert.equal(

    await backup.selectBackupManifest(client),

    5

  );

  const result = await backup.fingerprint(

    client,

    5

  );

  assert.equal(result.tables.length, 18);

  assert.equal(

    result.databaseFingerprint,

    EXPECTED_V5

  );

  const schema = await client.query(`

    SELECT EXISTS (

      SELECT 1

      FROM pg_namespace

      WHERE nspname = 'lsp_runtime'

    ) AS found

  `);

  assert.equal(schema.rows[0].found, false);

  return result;

}


/* ==========================================
   PRODUCTION ROLLBACK REHEARSAL

   NO COMMIT PATH
========================================== */

async function rehearse(db) {

  const pid = await maintenanceGuard();

  pass("EXCLUSIVE_MAINTENANCE_VERIFIED");

  const sourceBefore = sourceFingerprint();

  pass("AUTHORITATIVE_JSON_BASELINE_VERIFIED");

  const client = await db.getPool().connect();

  let before;
  let candidate;

  try {

    await verifyIdentity(client);

    await client.query(

      "BEGIN ISOLATION LEVEL READ COMMITTED"

    );

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '60s'"

    );

    await client.query(

      "SET LOCAL lock_timeout = '5s'"

    );

    await client.query(

      "SET LOCAL idle_in_transaction_session_timeout = '120s'"

    );

    await lockMigration(client);

    before = await verifyHistorical(client);

    pass("PRODUCTION_V5_BASELINE_VERIFIED");

    await createRuntimeSchema(client);

    await seedRuntimeWallets(client);

    candidate = await verifyOpening(client);

    assert.equal(

      sourceFingerprint(),

      sourceBefore

    );

    assert.equal(

      await maintenanceGuard(),

      pid

    );

    await client.query("ROLLBACK");

    pass("PRODUCTION_SCHEMA_REHEARSAL_ROLLED_BACK");

  } catch (error) {

    await client.query("ROLLBACK").catch(() => {});

    throw error;

  } finally {

    client.release(true);

  }


  /* INDEPENDENT POST-ROLLBACK CHECK */

  const reader = await db.getPool().connect();

  let after;

  try {

    await verifyIdentity(reader);

    await reader.query(

      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"

    );

    await reader.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await reader.query(

      "SET LOCAL statement_timeout = '60s'"

    );

    after = await verifyHistorical(reader);

    assert.deepEqual(after, before);

    await reader.query("ROLLBACK");

    pass("INDEPENDENT_PRODUCTION_BASELINE_PRESERVED");

  } finally {

    reader.release(true);

  }

  assert.equal(

    sourceFingerprint(),

    sourceBefore

  );

  assert.equal(

    await maintenanceGuard(),

    pid

  );

  pass("JSON_SOURCE_UNCHANGED");

  console.log(
    "\n[PRODUCTION RUNTIME SCHEMA REHEARSAL REPORT]"
  );

  console.log(JSON.stringify({

    version: VERSION,

    targetDatabase: DATABASE,

    mode: "ROLLBACK_ONLY",

    beforeTables: 18,

    candidateTables: 22,

    afterTables: 18,

    runtimeWalletsRehearsed: 47,

    walletMismatches: 0,

    beforeFingerprint:
      before.databaseFingerprint,

    candidateFingerprint:
      candidate.databaseFingerprint,

    afterFingerprint:
      after.databaseFingerprint,

    runtimeTableDigests:
      candidate.tables.slice(18),

    sourceSha256: sourceBefore,

    historicalBaselinesPreserved: true,

    maintenanceEndpointVerified: true,

    completeProcessVerification: false,

    publicAccessRestricted: true,

    persistentRuntimeTablesCreated: false,

    persistentProductionDataModified: false,

    jsonFilesModified: false,

    rollbackVerified: true,

    runtimeIntegrated: false,

    manifestV6Activated: false,

    productionCutover: false,

    status:
      "PASS_PRODUCTION_RUNTIME_SCHEMA_REHEARSAL"

  }, null, 2));

}


/* ==========================================
   SHARED MODULE API
========================================== */

module.exports = Object.freeze({

  VERSION,

  createRuntimeSchema,

  seedRuntimeWallets,

  verifyRuntimeStructure,

  verifyOpening,

  maintenanceGuard,

  sourceFingerprint,

  verifyIdentity,

  lockMigration,

  verifyHistorical

});

async function main() {

  ensure(

    process.argv.length === 3 &&

    process.argv[2] === "--rehearse",

    "INVALID_MODE"

  );

  assert.equal(backup.CURRENT_MANIFEST, 6);
  assert.equal(backup.minimumManifest(), 5);

  assert.equal(

    registry.ACTIVE_REVISION,

    "GAME_RECONCILIATION"

  );

  assert.equal(

    registry.getBaseline(18),

    EXPECTED_V5

  );

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  assert.equal(url.hostname, HOST);

  assert.equal(

    decodeURIComponent(url.pathname.slice(1)),

    DATABASE

  );

  const db = require("./lsp-database");

  try {

    await rehearse(db);

  } finally {

    await db.close();

  }

}

if (require.main === module) {

  main().catch(error => {

    process.exitCode = 1;

    console.error(

      "[RUNTIME SCHEMA REHEARSAL] FAILED",

      error.code || error.name || "UNKNOWN"

    );

  });

}