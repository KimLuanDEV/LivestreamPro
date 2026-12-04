"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.2B.2

   ACTUAL NOTIFICATION SQL COMMIT
   INDEPENDENT POSITIVE RECONCILIATION

   NO PRODUCTION MUTATION
   NO AUTOMATIC REPLAY
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.1";

const ROOT = "/opt/render/project/src";
const DB = "lsp_financial_v22";
const ROLE = "lsp_restore_user";
const LOCK = 30302222;

const PREVIOUS =
  "lsp-render-agent-notification-lab.js";

const CANDIDATE =
  "lsp-live-close-notification-candidate.js";

const PIN = Object.freeze({

  "lsp-render-live-room-notification-sql-lab.js":
    "fa36bfa3a9420a4886ad1c60dfeb3dcf41be6cffed08963c903c644fee92c1bd",

  "lsp-render-live-room-close-notification-async-lab.js":
    "1edd150f5d6913a4c7dedc20efe8d9587ab944024fdfc2422c9eaf1cf829cf1f",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-content-writer.js":
    "53d190cc295d6c1d1aebefe13e3cb063e6e3d856772b628dd43186a442ba618b",

  [PREVIOUS]:
    "7312fb9bee323756d7892afa2071b063a3412a9cd10c55d250dc1128bec41694",

  "lsp-render-agent-http-realtime-lab.js":
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7",

  [CANDIDATE]:
    "e608c005b218e499ad69f0273b7ba3d3d507e078fe856e89d712a942541b144d",

  "lsp-render-live-room-notification-controller-lab.js":
    "c1eec0ef6246af9637c60c5da4d6db72275690c98b13e56f74e61c9c0bb85c51",

  "lsp-render-live-room-close-reconciliation-lab.js":
    "ff4d3b3fa448deb0517770b3c2655621b49b74fd58eb8609f56e8e3dd4b3b7f7"

});

const GENERATED_PIN =
  "e0ebb11cf0b38b5c1dc6db71f2eaebc9c4001a1a335076f16454a2a890ff0641";

const APPEND_PIN =
  "decae528b3d48dc804b92c9d4a6741ba050d9e9f6ba532ee77c513061427f62e";

const IDENTITY_PIN =
  "9af5d13b344c3c63f969793d195b13fcaf9a7ab2cb3bf2227515eada2ae25615";

const SQL_FUNCTION_PIN =
  "bf4409fdde75300f5a5a8d4d9302176255cd505f6957baac632f9b190eff9a4b";

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

let phase = "START";

const checks = [];

let actualNewCommits = 0;
let replayCommits = 0;
let rolledBack = 0;
let controlCommits = 0;
let intentCommits = 0;

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log("[5C.3B.1]", name, "PASS");

}

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

/* ==========================================
   STRICT ISOLATION
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  const expected = {

    RENDER: "true",

    RENDER_SERVICE_NAME:
      "lsp-application-lab-v22",

    RENDER_SERVICE_TYPE: "worker",

    RENDER_GIT_BRANCH:
      "lsp-application-lab-v22",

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

  for (const [key, value] of
    Object.entries(expected)) {

    assert.equal(process.env[key], value);

  }

  assert.ok(process.env.RENDER_SERVICE_ID);

  assert.equal(
    process.env.RENDER_EXTERNAL_URL || "",
    ""
  );

  assert.ok(process.env.RESTORE_URL);

  const allowed = new Set([

    ...Object.keys(expected),

    "PATH",
    "HOME",
    "RESTORE_URL",
    "RENDER_SERVICE_ID",
    "RENDER_EXTERNAL_URL"

  ]);

  for (const key of Object.keys(process.env)) {

    assert.ok(
      allowed.has(key),
      "UNSAFE_ENV"
    );

  }

  return true;

}

/* ==========================================
   INHERITED LOCKED SQL HELPERS
========================================== */

function prepareSources() {

  for (const [name, expected] of
    Object.entries(PIN)) {

    assert.equal(

      sha(fs.readFileSync(
        path.join(ROOT, name)
      )),

      expected

    );

    console.log("[SOURCE PIN]", name, "MATCH");

  }

  const filename = path.join(ROOT, PREVIOUS);

  const source = fs.readFileSync(
    filename,
    "utf8"
  );

  const anchor =
    "if (require.main === module) {";

  assert.equal(
    source.split(anchor).length,
    2
  );

  const code = source.slice(
    0,
    source.indexOf(anchor)
  ) + `

module.exports.closeNoticeSql = {
  h,
  previous,
  originalSql,
  installTemporarySql,
  contentSource,
  APPEND_SQL,
  ID_SQL
};
`;

  new vm.Script(Module.wrap(code));

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = Module._nodeModulePaths(ROOT);

  m._compile(code, filename);

  const inherited = m.exports.closeNoticeSql;

  inherited.h.guard(inherited.previous);

  assert.equal(
    sha(inherited.APPEND_SQL),
    APPEND_PIN
  );

  assert.equal(
    sha(inherited.ID_SQL),
    IDENTITY_PIN
  );

  const generated = inherited.contentSource();

  assert.equal(
    sha(generated),
    GENERATED_PIN
  );

  console.log("[GENERATED CONTENT WRITER] MATCH");

  return {
    ...inherited,
    generated
  };

}

/* ==========================================
   VALIDATED RECOVERY URL
========================================== */

function recoveryUrl(inherited) {

  const u = new URL(process.env.RESTORE_URL);

  assert.ok(
    ["postgres:", "postgresql:"]
      .includes(u.protocol)
  );

  assert.equal(
    decodeURIComponent(u.username),
    ROLE
  );

  assert.ok([

    "/lsp_restore_test_v15",
    "/lsp_financial_v22"

  ].includes(u.pathname));

  assert.ok(u.password);

  assert.ok(!u.port || u.port === "5432");

  assert.equal(u.search, "");
  assert.equal(u.hash, "");

  u.pathname = "/" + DB;

  const verified =
    inherited.previous.validateUrl(
      u.toString()
    );

  const target = new URL(verified);

  for (const key of [

    "hostname",
    "protocol",
    "port",
    "username",
    "password",
    "pathname",
    "search",
    "hash"

  ]) {

    assert.equal(target[key], u[key]);

  }

  console.log("[RECOVERY TARGET] VERIFIED");

  return verified;

}

/* ==========================================
   INDEPENDENT DATABASE SNAPSHOT
========================================== */

async function snapshot(db) {

  const tables = await db.query(`

    SELECT

      n.nspname AS schema,

      c.relname AS name

    FROM pg_class c

    JOIN pg_namespace n
      ON n.oid=c.relnamespace

    WHERE left(n.nspname,4)='lsp_'

      AND c.relkind='r'

    ORDER BY n.nspname,c.relname

  `);

  assert.equal(tables.rowCount, 28);

  const result = {};

  for (const row of tables.rows) {

    assert.match(row.schema, /^lsp_[a-z0-9_]+$/);
    assert.match(row.name, /^[a-z0-9_]+$/);

    const table = `"${row.schema}"."${row.name}"`;

    const data = await db.query(`

      SELECT to_jsonb(t)::text AS value

      FROM ${table} t

      ORDER BY to_jsonb(t)::text

    `);

    result[row.schema + "." + row.name] = {

      count: data.rowCount,

      hash: sha(JSON.stringify(
        data.rows.map(x => x.value)
      ))

    };

  }

  return result;

}

async function inbox(db) {

  const items = await db.query(`

    SELECT to_jsonb(t) AS item

    FROM lsp_runtime.inbox_items t

    ORDER BY uid,item_key

  `);

  const owners = await db.query(`

    SELECT uid,revision::text AS revision

    FROM lsp_runtime.inbox_owners

    ORDER BY uid

  `);

  return {

    items: items.rows.map(x => x.item),

    owners: owners.rows

  };

}

function notificationPayload(intent) {

  return {

    type: intent.payload.type,

    text: intent.payload.text,

    time: intent.payload.time,

    read: false,

    seen: false,

    delivered: false

  };

}

/* ==========================================
   POSITIVE RECEIPT OBSERVER

   Missing row never proves rollback.
========================================== */

async function observe(db, intent) {

  const result = await db.query(`

    SELECT

      item_key::text AS item_key,

      revision::text AS revision,

      payload

    FROM lsp_runtime.inbox_items

    WHERE uid=$1 AND request_id=$2

  `, [

    intent.ownerUid,

    intent.requestId

  ]);

  assert.ok(result.rowCount <= 1);

  if (result.rowCount === 0) {

    return {
      status: "MISSING_NOT_PROVEN"
    };

  }

  const row = result.rows[0];

  const expected =
    notificationPayload(intent);

  const immutable = payload => {

    const {

      read,
      seen,
      delivered,

      ...rest

    } = payload;

    return rest;

  };

  if (

    JSON.stringify(
      Object.entries(immutable(row.payload)).sort()
    ) !==

    JSON.stringify(
      Object.entries(immutable(expected)).sort()
    )

  ) {

    return {
      status: "CONFLICT"
    };

  }

  return {

    status: "PRESENT_MATCH",

    itemKey: row.item_key,

    revision: row.revision

  };

}

/* ==========================================
   MAIN
========================================== */

async function main() {

  phase = "ISOLATION";

  gate();

  console.log("[ISOLATION GATE] PASS");

  phase = "SOURCE_PINS";

  const inherited = prepareSources();

  phase = "RECOVERY_URL";

  const url = recoveryUrl(inherited);

  const { Client } = require("pg");

  function makeClient(name) {

    return new Client({

      connectionString: url,

      ssl: {
        rejectUnauthorized: false
      },

      connectionTimeoutMillis: 5000,

      statement_timeout: 15000,

      lock_timeout: 5000,

      idle_in_transaction_session_timeout: 30000,

      application_name: name

    });

  }

  const reader = makeClient(
    "LSP-Close-Notice-Observer"
  );

  const writer = makeClient(
    "LSP-Close-Notice-Writer"
  );

  let readerConnected = false;
  let writerConnected = false;

  let fatal = false;
  let poisoned = false;
  let busy = false;
  let allowed = null;

  reader.on("error", () => {
    fatal = true;
  });

  writer.on("error", () => {
    fatal = true;
  });

  try {

    phase = "OBSERVER_CONNECTION";

    await reader.connect();

    readerConnected = true;

    await inherited.h.verifyConnection(reader);

    await reader.query(
      "SET default_transaction_read_only=on"
    );

    assert.equal(

      (await reader.query(
        "SHOW default_transaction_read_only"
      )).rows[0].default_transaction_read_only,

      "on"

    );

    const lock = await reader.query(

      "SELECT pg_try_advisory_lock($1::bigint) AS locked",

      [LOCK]

    );

    assert.equal(lock.rows[0].locked, true);

    const peers = await reader.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname=current_database()

        AND backend_type='client backend'

        AND pid<>pg_backend_pid()

    `);

    assert.equal(peers.rows[0].n, 0);

    const access = await reader.query(`

      SELECT count(*)::int AS n

      FROM pg_database d

      CROSS JOIN LATERAL aclexplode(

        COALESCE(
          d.datacl,
          acldefault('d',d.datdba)
        )

      ) a

      WHERE d.datname=current_database()

        AND a.grantee=0

    `);

    assert.equal(access.rows[0].n, 0);

    async function verifyLock() {

      assert.equal(fatal, false);

      const result = await reader.query(`

        SELECT EXISTS (

          SELECT 1

          FROM pg_locks

          WHERE pid=pg_backend_pid()

            AND locktype='advisory'

            AND classid=0

            AND objid=$1::oid

            AND objsubid=1

            AND mode='ExclusiveLock'

            AND granted

        ) AS locked

      `, [LOCK]);

      assert.equal(result.rows[0].locked, true);

    }

    await verifyLock();

    phase = "BASELINE";

    const before = await snapshot(reader);

    const beforeInbox = await inbox(reader);

    /*
     * Exactly one previous notification
     * was discovered in 5C.2B.1.
     *
     * A repeated run after COMMIT is denied.
     */

   assert.equal(beforeInbox.items.length, 3);

    assert.ok(
      beforeInbox.items.every(x =>
        validUid(x.uid)
      )
    );

    const accounts = await reader.query(`

      SELECT

        uid,

        credential_data->>'authVersion'
          AS version,

        authorization_data->'account'->>'role'
          AS role,

        COALESCE(

          authorization_data->'profile'->'accountBlocked',

          'false'::jsonb

        )='false'::jsonb AS available

      FROM lsp_accounts.credentials

      ORDER BY uid

    `);

    assert.equal(accounts.rowCount, 7);

    assert.ok(
      accounts.rows.every(x => validUid(x.uid))
    );

    const actor = accounts.rows.find(x =>

      x.available === true &&

      x.role === "user" &&

      typeof x.version === "string" &&

      x.version.length > 0

    );

    assert.ok(actor, "NO_SYNTHETIC_USER");

    const uid = actor.uid;

    const authVersion = actor.version;

    const oldFunction =
      await inherited.originalSql(reader);

    assert.equal(
      sha(oldFunction),
      SQL_FUNCTION_PIN
    );

    console.log("[SYNTHETIC BASELINE] VERIFIED");

    phase = "WRITER_CONNECTION";

    await writer.connect();

    writerConnected = true;

    await inherited.h.verifyConnection(writer);

    await verifyLock();

    /*
     * Reuse the pinned session-local
     * function installer.
     *
     * Never replace lsp_runtime's actual
     * production function.
     */

    await inherited.installTemporarySql(writer);



    /* ======================================
       PRIVATE DURABLE RECEIPT LAB

       Recovery database only.
       Never overwrite existing evidence.
    ====================================== */

    phase = "DURABLE_RECEIPT_SCHEMA";

    await verifyLock();

    const existingSchema = await reader.query(`

      SELECT to_regnamespace(
        'lab_close_notice_v22'
      ) IS NULL AS absent

    `);

    assert.equal(

      existingSchema.rows[0].absent,

      true,

      "DURABLE_RECEIPT_LAB_ALREADY_EXISTS"

    );

    await writer.query("BEGIN");

    try {

      await writer.query(
        "SET LOCAL synchronous_commit = on"
      );

      await writer.query(`

        CREATE SCHEMA lab_close_notice_v22

        AUTHORIZATION lsp_restore_user

      `);

      await writer.query(`

        REVOKE ALL ON SCHEMA
          lab_close_notice_v22
        FROM PUBLIC

      `);

      await writer.query(`

        CREATE TABLE
          lab_close_notice_v22.receipts (

          operation_id uuid PRIMARY KEY,

          request_id text NOT NULL UNIQUE,

          intent jsonb NOT NULL,

          stage text NOT NULL,

          item_key bigint,

          CHECK (

            stage IN (
              'PREPARED',
              'COMMITTED'
            )

          ),

          CHECK (

            (
              stage = 'PREPARED'
              AND item_key IS NULL
            )

            OR

            (
              stage = 'COMMITTED'
              AND item_key IS NOT NULL
            )

          ),

          CHECK (

            request_id ~
              '^notify-[a-f0-9]{64}$'

          ),

          CHECK (
            jsonb_typeof(intent) = 'object'
          ),

          CHECK (
            intent->>'operationId'
              IS NOT NULL

            AND

            intent->>'operationId'
              = operation_id::text
          ),

          CHECK (
            intent->>'requestId'
              IS NOT NULL

            AND

            intent->>'requestId'
              = request_id
          )

        )

      `);

      await writer.query(`

        REVOKE ALL ON TABLE
          lab_close_notice_v22.receipts
        FROM PUBLIC

      `);

      await verifyLock();

      assert.equal(

        (await writer.query(
          "COMMIT"
        )).command,

        "COMMIT"

      );

    } catch (error) {

      await writer.query("ROLLBACK")
        .catch(() => {});

      throw error;

    }

    console.log(
      "[PRIVATE DURABLE RECEIPT SCHEMA] CREATED"
    );

    /* ======================================
       FIXED SYNTHETIC OPERATION SCOPE
    ====================================== */

    const operationScope = new Set([

      "e2200000-0000-4000-8000-000000000004",

      "e2200000-0000-4000-8000-000000000005",

      "e2200000-0000-4000-8000-000000000006"

    ]);

    async function readReceipt(db, intent) {

      assert.ok(
        operationScope.has(intent.operationId)
      );

      const result = await db.query(`

        SELECT

          operation_id::text AS operation_id,

          request_id,

          intent,

          stage,

          item_key::text AS item_key

        FROM lab_close_notice_v22.receipts

        WHERE operation_id=$1::uuid

      `, [

        intent.operationId

      ]);

      assert.ok(result.rowCount <= 1);

      if (result.rowCount === 0) {

        return Object.freeze({

          status: "MISSING_NOT_PROVEN"

        });

      }

      const row = result.rows[0];

      assert.equal(
        row.operation_id,
        intent.operationId
      );

      assert.equal(
        row.request_id,
        intent.requestId
      );

      assert.deepEqual(
        row.intent,
        intent
      );

      if (row.stage === "PREPARED") {

        assert.equal(row.item_key, null);

        return Object.freeze({

          status: "PREPARED_NOT_COMMITTED",

          intent: row.intent

        });

      }

      assert.equal(row.stage, "COMMITTED");

      assert.match(
        row.item_key,
        /^-?\d+$/
      );

      return Object.freeze({

        status: "COMMITTED",

        itemKey: row.item_key,

        intent: row.intent

      });

    }

    /* ======================================
       DURABLE PREPARE TRANSACTION
    ====================================== */

    async function prepareDurable(scope) {

      labGuard();

      await verifyLock();

      assert.equal(allowed, null);
      assert.equal(busy, false);

      const intent = scope.intent;

      assert.ok(
        operationScope.has(intent.operationId)
      );

      assert.equal(intent.ownerUid, uid);

      assert.equal(

        (await readReceipt(
          reader,
          intent
        )).status,

        "MISSING_NOT_PROVEN"

      );

      await writer.query("BEGIN");

      try {

        await writer.query(
          "SET LOCAL synchronous_commit = on"
        );

        const result = await writer.query(`

          INSERT INTO
            lab_close_notice_v22.receipts (

            operation_id,

            request_id,

            intent,

            stage

          )

          VALUES (

            $1::uuid,

            $2::text,

            $3::jsonb,

            'PREPARED'

          )

        `, [

          intent.operationId,

          intent.requestId,

          JSON.stringify(intent)

        ]);

        assert.equal(result.rowCount, 1);

        await verifyLock();

        const commit =
          await writer.query("COMMIT");

        assert.equal(commit.command, "COMMIT");

        intentCommits++;

      } catch (error) {

        await writer.query("ROLLBACK")
          .catch(() => {});

        throw error;

      }

      const proof =
        await readReceipt(reader, intent);

      assert.equal(

        proof.status,

        "PREPARED_NOT_COMMITTED"

      );

      scope.durablePrepared = true;

      return proof;

    }

    /* ======================================
       LOCK EXACT PREPARED INTENT

       Called inside actual Content Writer
       transaction, before inbox append.
    ====================================== */

    async function lockPrepared(scope) {

      assert.equal(
        scope.durablePrepared,
        true
      );

      const result = await writer.query(`

        SELECT

          request_id,

          intent,

          stage,

          item_key::text AS item_key

        FROM lab_close_notice_v22.receipts

        WHERE operation_id=$1::uuid

        FOR UPDATE

      `, [

        scope.intent.operationId

      ]);

      assert.equal(result.rowCount, 1);

      const row = result.rows[0];

      assert.equal(
        row.stage,
        "PREPARED"
      );

      assert.equal(row.item_key, null);

      assert.equal(

        row.request_id,

        scope.intent.requestId

      );

      assert.deepEqual(

        row.intent,

        scope.intent

      );

    }

    /* ======================================
       ATOMIC RECEIPT FINALIZATION

       Same transaction as inbox append.
       No separate COMMIT here.
    ====================================== */

    async function finalizeReceipt(
      scope,
      outcome
    ) {

      assert.equal(outcome.ok, true);

      assert.equal(outcome.replayed, false);

      assert.match(
        outcome.itemKey,
        /^-?\d+$/
      );

      const result = await writer.query(`

        UPDATE
          lab_close_notice_v22.receipts

        SET

          stage='COMMITTED',

          item_key=$2::bigint

        WHERE operation_id=$1::uuid

          AND request_id=$3::text

          AND stage='PREPARED'

          AND item_key IS NULL

      `, [

        scope.intent.operationId,

        outcome.itemKey,

        scope.intent.requestId

      ]);

      assert.equal(result.rowCount, 1);

    }



    const { createController } =
      require("./" + CANDIDATE);

    function labGuard() {

      gate();

      assert.equal(fatal, false);

      assert.equal(poisoned, false);

      return true;

    }

    /* ======================================
       STRICT WRITER SQL ALLOWLIST
    ====================================== */

    const pool = {

      async connect() {

        labGuard();

        await verifyLock();

        assert.ok(allowed && !busy);

        busy = true;

        const scope = allowed;

        let active = false;
        let outcome = null;
        let released = false;

        return {

          async query(text, params = []) {

            assert.equal(released, false);

            const q = norm(text);

            if (q === "ROLLBACK") {

              assert.equal(active, true);

              const r = await writer.query(q);

              active = false;

              rolledBack++;

              return r;

            }

            labGuard();

            await verifyLock();

            if (q === "BEGIN") {

              assert.equal(active, false);

              const r = await writer.query(q);

              active = true;

              return r;

            }

            assert.equal(active, true);

            if (

              q === "SET LOCAL synchronous_commit = on" ||

              q === inherited.ID_SQL

            ) {

              assert.deepEqual(params, []);

              return writer.query(text);

            }

            if (q === inherited.APPEND_SQL) {

              assert.equal(outcome, null);

              assert.equal(params.length, 5);

              assert.equal(params[0], uid);
              assert.equal(params[1], authVersion);
              assert.equal(params[2], uid);

              assert.equal(

                params[3],

                scope.intent.requestId

              );

              assert.deepEqual(

                JSON.parse(params[4]),

                notificationPayload(scope.intent)

              );

              const anchor =
                "lsp_runtime.write_inbox_item_v1(";

              assert.equal(

                text.split(anchor).length,

                2

              );

              const routed = text.replace(

                anchor,

                "pg_temp.lsp_lab_topup_notice_v1("

              );


              await lockPrepared(scope);


              const result = await writer.query(

                routed,

                params

              );

              assert.equal(result.rowCount, 1);

              outcome = result.rows[0].result;

              assert.equal(outcome.ok, true);

              assert.equal(

                typeof outcome.replayed,

                "boolean"

              );


              await finalizeReceipt(
  scope,
  outcome
);


              if (scope.revokeBeforeCommit) {

                scope.current = false;

              }

              return result;

            }

            if (q === "COMMIT") {

              assert.ok(outcome);

              assert.equal(scope.current, true);

              const r = await writer.query(q);

              assert.equal(r.command, "COMMIT");

              active = false;

              if (outcome.replayed) {

                replayCommits++;

              } else {

                actualNewCommits++;

              }

              /*
               * PostgreSQL has really committed.
               *
               * Simulate acknowledgement loss
               * before the actual Content Writer
               * receives the result.
               */

              if (scope.loseAck) {

                deny("LAB_COMMIT_ACK_LOST");

              }

              return r;

            }

            deny("SQL_OUTSIDE_NOTICE_ALLOWLIST");

          },

          release(discard = false) {

            assert.equal(released, false);

            released = true;

            busy = false;

            if (discard || active) {

              poisoned = true;

            }

          }

        };

      },

      async end() {

        if (writerConnected) {

          await writer.end();

          writerConnected = false;

        }

      }

    };

    const filename = path.join(
      ROOT,
      "lsp-content-writer.js"
    );

    const contentModule = new Module(
      filename,
      module
    );

    contentModule.filename = filename;

    contentModule.paths =
      Module._nodeModulePaths(ROOT);

    contentModule.labGuard = labGuard;

    contentModule.labPool = pool;

    contentModule._compile(
      inherited.generated,
      filename
    );

    const content =
      contentModule.exports.createContentWriter({

        isRuntimeReady: labGuard

      });

    /* ======================================
       SYNTHETIC CLOSE INTENT FIXTURE
    ====================================== */

    const input = {

      roomId: "lab-close-notice-v22",

      ownerUid: uid,

      liveStartTs: 1700000000000,

      closeTime: 1700000001000,

      operationId:
        "e2200000-0000-4000-8000-000000000001",

      oldRevision: "a".repeat(64),

      revision: "b".repeat(64)

    };

    function fixture(data, options = {}) {

      const scope = {

        ...options,

        current: true,

        calls: 0,

        emits: 0

      };

      const controller = createController({

        isCurrent: () => scope.current,

        getAccount: id => {

          assert.equal(id, uid);

          return {

            authVersion,

            blocked: false

          };

        },

        append: async args => {

          assert.equal(allowed, scope);

          scope.calls++;

          return content.appendNotification(args);

        },

        emit: async (id, event) => {

          assert.equal(id, uid);

          assert.equal(event, "inbox-new");

          const evidence = await observe(
            reader,
            scope.intent
          );

          assert.equal(

            evidence.status,

            "PRESENT_MATCH"

          );

          scope.emits++;

        }

      });

      scope.intent = controller.prepare(data);

      scope.submit = () =>
        controller.submit(scope.intent);

      return scope;

    }

    async function execute(scope) {

      assert.equal(allowed, null);

      allowed = scope;

      try {

        return await scope.submit();

      } finally {

        allowed = null;

      }

    }



    /* ======================================
       5C.3B.1 DURABLE RECEIPT SUITE
    ====================================== */

    /* 01 - Durable preparation */

    phase = "DURABLE_PREPARE";

    const normal = fixture({

      ...input,

      operationId:
        "e2200000-0000-4000-8000-000000000004"

    });

    await prepareDurable(normal);

    assert.equal(normal.calls, 0);

    assert.equal(

      (await observe(
        reader,
        normal.intent
      )).status,

      "MISSING_NOT_PROVEN"

    );

    pass("DURABLE_INTENT_BEFORE_APPEND");

    /* 02 - Atomic append and receipt */

    phase = "ATOMIC_COMMIT";

    const result = await execute(normal);

    assert.equal(result.stage, "COMMITTED");

    assert.equal(result.replayed, false);

    assert.equal(normal.calls, 1);
    assert.equal(normal.emits, 1);

    const normalReceipt =
      await readReceipt(
        reader,
        normal.intent
      );

    assert.equal(
      normalReceipt.status,
      "COMMITTED"
    );

    assert.equal(

      normalReceipt.itemKey,

      result.itemKey

    );

    assert.equal(

      (await observe(
        reader,
        normal.intent
      )).itemKey,

      normalReceipt.itemKey

    );

    assert.equal(actualNewCommits, 1);

    pass("ATOMIC_INBOX_AND_RECEIPT_COMMIT");

    /* ======================================
       CONTROL ONLY NEW SYNTHETIC ITEM

       Never touch earlier inbox items.
       Use pinned session-local function.
    ====================================== */

    async function controlFresh(action) {

      labGuard();

      await verifyLock();

      assert.equal(busy, false);
      assert.equal(allowed, null);

      assert.ok([

        "update_flags",

        "delete"

      ].includes(action));

      assert.equal(

        normal.intent.operationId,

        "e2200000-0000-4000-8000-000000000004"

      );

      const proof = await observe(

        reader,

        normal.intent

      );

      assert.equal(
        proof.status,
        "PRESENT_MATCH"
      );

      assert.equal(

        proof.itemKey,

        normalReceipt.itemKey

      );

      assert.ok(

        !beforeInbox.items.some(item =>

          item.uid === uid &&

          String(item.item_key) === proof.itemKey

        )

      );

      const payload =
        action === "update_flags"

          ? JSON.stringify({

              ...notificationPayload(
                normal.intent
              ),

              read: true

            })

          : null;

      await writer.query("BEGIN");

      try {

        await writer.query(

          "SET LOCAL synchronous_commit = on"

        );

        const changed = await writer.query(`

          SELECT
            pg_temp.lsp_lab_topup_notice_v1(

              $1::text,

              $2::text,

              $3::text,

              $4::text,

              $5::bigint,

              $6::bigint,

              NULL::text,

              $7::jsonb

            ) AS result

        `, [

          uid,

          authVersion,

          uid,

          action,

          proof.itemKey,

          proof.revision,

          payload

        ]);

        assert.equal(changed.rowCount, 1);

        assert.equal(

          changed.rows[0].result.ok,

          true

        );

        assert.equal(

          changed.rows[0].result.itemKey,

          proof.itemKey

        );

        if (action === "delete") {

          assert.equal(

            changed.rows[0].result.deleted,

            true

          );

        }

        await verifyLock();

        assert.equal(

          (await writer.query(
            "COMMIT"
          )).command,

          "COMMIT"

        );

        controlCommits++;

      } catch (error) {

        await writer.query("ROLLBACK")
          .catch(() => {});

        throw error;

      }

    }

    /* 03 - Mark read does not change receipt */

    phase = "READ_FLAG_RECEIPT";

    await controlFresh("update_flags");

    const marked = await reader.query(`

      SELECT payload->'read' AS read

      FROM lsp_runtime.inbox_items

      WHERE uid=$1

        AND request_id=$2

    `, [

      uid,

      normal.intent.requestId

    ]);

    assert.equal(marked.rowCount, 1);

    assert.equal(marked.rows[0].read, true);

    assert.deepEqual(

      await readReceipt(
        reader,
        normal.intent
      ),

      normalReceipt

    );

    pass("RECEIPT_SURVIVES_READ_FLAG_CHANGE");

    /* 04 - Delete fresh item, preserve receipt */

    phase = "DELETE_RECEIPT";

    await controlFresh("delete");

    assert.equal(

      (await observe(
        reader,
        normal.intent
      )).status,

      "MISSING_NOT_PROVEN"

    );

    assert.deepEqual(

      await readReceipt(
        reader,
        normal.intent
      ),

      normalReceipt

    );

    assert.equal(actualNewCommits, 1);

    pass("RECEIPT_SURVIVES_INBOX_DELETION");

    /* 05 - Atomic rollback */

    phase = "ATOMIC_ROLLBACK";

    const revoked = fixture({

      ...input,

      operationId:
        "e2200000-0000-4000-8000-000000000005"

    }, {

      revokeBeforeCommit: true

    });

    await prepareDurable(revoked);

    const denied = await execute(revoked);

    assert.equal(

      denied.stage,

      "UNCONFIRMED"

    );

    assert.equal(revoked.emits, 0);

    assert.equal(rolledBack, 1);

    assert.equal(actualNewCommits, 1);

    assert.equal(

      (await observe(
        reader,
        revoked.intent
      )).status,

      "MISSING_NOT_PROVEN"

    );

    assert.equal(

      (await readReceipt(
        reader,
        revoked.intent
      )).status,

      "PREPARED_NOT_COMMITTED"

    );

    pass("RECEIPT_AND_INBOX_ATOMIC_ROLLBACK");

    /* 06 - Actual commit, lost acknowledgement */

    phase = "ATOMIC_COMMIT_LOST_ACK";

    const unknown = fixture({

      ...input,

      operationId:
        "e2200000-0000-4000-8000-000000000006"

    }, {

      loseAck: true

    });

    await prepareDurable(unknown);

    const lost = await execute(unknown);

    assert.equal(lost.stage, "UNCONFIRMED");

    assert.equal(

      lost.code,

      "CONTENT_COMMIT_OUTCOME_UNKNOWN"

    );

    assert.equal(actualNewCommits, 2);

    assert.equal(unknown.calls, 1);
    assert.equal(unknown.emits, 0);

    assert.equal(poisoned, true);

    assert.equal(

      await unknown.submit(),

      lost

    );

    assert.equal(unknown.calls, 1);

    pass("ATOMIC_LOST_ACK_NO_AUTOMATIC_REPLAY");

    await pool.end();

    /* ======================================
       INDEPENDENT REOPENED OBSERVER

       Rehydrate durable intents.
       Never invoke Content Writer.
    ====================================== */

    phase = "REOPENED_RECEIPT_OBSERVER";

    const reopened = makeClient(

      "LSP-Close-Notice-Receipt-Reopened"

    );

    reopened.on("error", () => {

      fatal = true;

    });

    let reopenedConnected = false;

    try {

      await reopened.connect();

      reopenedConnected = true;

      await inherited.h.verifyConnection(
        reopened
      );

      await reopened.query(

        "SET default_transaction_read_only=on"

      );

      assert.equal(

        (await reopened.query(

          "SHOW default_transaction_read_only"

        )).rows[0].default_transaction_read_only,

        "on"

      );

      await verifyLock();

      const deletedReceipt =
        await readReceipt(

          reopened,

          normal.intent

        );

      const unknownReceipt =
        await readReceipt(

          reopened,

          unknown.intent

        );

      const preparedReceipt =
        await readReceipt(

          reopened,

          revoked.intent

        );

      assert.equal(

        deletedReceipt.status,

        "COMMITTED"

      );

      assert.equal(

        unknownReceipt.status,

        "COMMITTED"

      );

      assert.equal(

        preparedReceipt.status,

        "PREPARED_NOT_COMMITTED"

      );

      assert.equal(

        (await observe(

          reopened,

          unknown.intent

        )).itemKey,

        unknownReceipt.itemKey

      );

      /*
       * Rehydrate a fresh controller.
       *
       * Existing durable evidence must be
       * inspected before any submission.
       */

      const rehydrated =
        createController({

          isCurrent: () => true,

          getAccount: () => ({

            blocked: false,

            authVersion

          }),

          append() {

            assert.fail(

              "RECOVERY_MUST_NOT_APPEND"

            );

          },

          emit() {

            assert.fail(

              "RECOVERY_MUST_NOT_EMIT"

            );

          }

        });

      for (const receipt of [

        deletedReceipt,

        unknownReceipt,

        preparedReceipt

      ]) {

        const restored =
          rehydrated.prepare(receipt.intent);

        assert.deepEqual(

          restored,

          receipt.intent

        );

      }

      /*
       * PREPARED alone does not authorize
       * an automatic retry after restart.
       */

      assert.equal(actualNewCommits, 2);

      assert.equal(unknown.calls, 1);

      assert.equal(controlCommits, 2);

      pass("REOPENED_DURABLE_RECEIPT_RECOVERY");

    } finally {

      if (reopenedConnected) {

        await reopened.end();

      }

    }

    /* 08 - Final protected database integrity */

    phase = "FINAL_INTEGRITY";

    await verifyLock();

    const after = await snapshot(reader);

    const afterInbox = await inbox(reader);

    const mutable = new Set([

      "lsp_runtime.inbox_items",

      "lsp_runtime.inbox_owners"

    ]);

    for (const name of Object.keys(before)) {

      if (!mutable.has(name)) {

        assert.deepEqual(

          after[name],

          before[name],

          "PROTECTED_TABLE_CHANGED:" + name

        );

      }

    }

    assert.equal(

      afterInbox.items.length,

      beforeInbox.items.length + 1

    );

    for (const item of beforeInbox.items) {

      const current =
        afterInbox.items.find(x =>

          x.uid === item.uid &&

          String(x.item_key) ===
            String(item.item_key)

        );

      assert.deepEqual(current, item);

    }

    assert.equal(

      afterInbox.items.filter(x =>

        x.request_id ===
          unknown.intent.requestId

      ).length,

      1

    );

    assert.equal(

      afterInbox.items.filter(x =>

        x.request_id ===
          normal.intent.requestId

      ).length,

      0

    );

    assert.deepEqual(

      afterInbox.owners.filter(
        x => x.uid !== uid
      ),

      beforeInbox.owners.filter(
        x => x.uid !== uid
      )

    );

    const oldOwner =
      beforeInbox.owners.find(
        x => x.uid === uid
      );

    const newOwner =
      afterInbox.owners.find(
        x => x.uid === uid
      );

    assert.ok(newOwner);

    assert.equal(

      BigInt(newOwner.revision),

      BigInt(oldOwner?.revision || "0") + 4n

    );

    const receiptInventory =
      await reader.query(`

        SELECT

          count(*)::int AS total,

          count(*) FILTER (

            WHERE stage='PREPARED'

          )::int AS prepared,

          count(*) FILTER (

            WHERE stage='COMMITTED'

          )::int AS committed

        FROM lab_close_notice_v22.receipts

      `);

    assert.deepEqual(

      receiptInventory.rows[0],

      {

        total: 3,

        prepared: 1,

        committed: 2

      }

    );

    assert.equal(

      sha(await inherited.originalSql(reader)),

      SQL_FUNCTION_PIN

    );

    assert.equal(actualNewCommits, 2);
    assert.equal(controlCommits, 2);
    assert.equal(intentCommits, 3);
    assert.equal(replayCommits, 0);
    assert.equal(rolledBack, 1);

    pass("DURABLE_RECEIPT_PROTECTED_INTEGRITY");

    assert.equal(checks.length, 8);

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_DURABLE_NOTIFICATION_RECEIPTS",

      passed: checks.length,

      expected: 8,

      newIntegrationChecks: 8,

      newPreflightChecks: 0,

      inheritedRegressionCountedAgain: false,

      actualNotificationWriterExecuted: true,

      actualNotificationCommits: 2,

      actualReceiptPrepareCommits: 3,

      actualSyntheticInboxControlCommits: 2,

      actualRollbackTransactions: 1,

      receiptInventory: {

        total: 3,

        prepared: 1,

        committed: 2

      },

      durableIntentBeforeAppendVerified: true,

      atomicInboxReceiptCommitVerified: true,

      atomicRollbackVerified: true,

      receiptSurvivesReadFlags: true,

      durableReceiptAfterDeletionVerified: true,

      receiptRecoveryAfterReconnectVerified: true,

      freshControllerRehydrationVerified: true,

      actualProcessCrashRestartVerified: false,

      preparedAutomaticRetry: false,

      automaticReplay: false,

      existingInboxItemsPreserved: true,

      protectedProjectTables: 26,

      manifestTables: 28,

      separateLabReceiptTables: 1,

      receiptEvidenceRetained: true,

      productionReceiptSchemaInstalled: false,

      productionSqlFunctionModified: false,

      accountDeletionRetentionIntegrated: false,

      closeRoomActualSqlBridgeVerified: false,

      databaseConnections: 3,

      newBusinessCommits: 2,

      actualWriterEnabled: false,

      fullApplicationBoot: false,

      productionCutover: false

    }, null, 2));


  
  } finally {

    if (writerConnected) {

      await writer.end().catch(() => {});

    }

    if (readerConnected) {

      await reader.end().catch(() => {});

    }

  }

}

main().catch(error => {

  console.error(

   "[5C.3B.1 FAIL]",

    phase,

    error.code || error.name

  );

  console.error(

    "[OBSERVED NEW COMMITS]",

    actualNewCommits

  );

  console.error(

    "[RECOVERY EVIDENCE RETAINED]",

    "DO_NOT_RESET_OR_RERUN_AFTER_COMMIT"

  );

  process.exitCode = 1;

});
