
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.6B.2B.2

   ACTUAL TOPUP NOTIFICATION SQL COMMIT
   VERIFIED SOCKET IDENTITY
   SESSION-LOCAL SQL FUNCTION

   NO FINANCIAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.6B.2B.2";
const SELF = "./lsp-render-agent-notification-lab";
const PREV = "./lsp-render-agent-http-realtime-lab";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const SQL_NAME = "lsp_runtime.write_inbox_item_v1";
const TEMP_NAME = "pg_temp.lsp_lab_topup_notice_v1";

const ARGS =
  "text,text,text,text,bigint,bigint,text,jsonb";

const PIN = Object.freeze({

  repository:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  previousHttp:
    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  application:
    "5d31995570efa5c96950617f2ffcd942b958dc3c06650ea89f2e573587dbd5da",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b",

  agent:
    "d61f5735ade21156db1cac40828eb731ad079d314c9549cbd6961c849093ef57",

  boot:
    "6e13209f0297dae4e328d6215f9aee9979de08e8d884a1afce99ffde6fb2e120",

  content:
    "53d190cc295d6c1d1aebefe13e3cb063e6e3d856772b628dd43186a442ba618b",

  inboxFunction:
    "bf4409fdde75300f5a5a8d4d9302176255cd505f6957baac632f9b190eff9a4b",

  registration:
    "01b4ab8d08754f092c013e1a78c77cae58fb86b2c71c7abdddb429e2b2c9cd06"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const sleep = ms =>
  new Promise(r => setTimeout(r, ms));

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);


/* ==========================================
   STRICT SOURCE TRANSFORM
========================================== */

function once(s, a, b) {

  assert.equal(
    s.split(a).length - 1,
    1,
    "PATCH_MISMATCH:" + a.slice(0, 100)
  );

  return s.replace(a, () => b);

}

function section(s, a, b) {

  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(a, i + a.length) < 0,
    "SECTION_MISMATCH:" + a
  );

  return s.slice(i, j);

}

function compile(file, code, extra = {}, cache = false) {

  const filename = path.join(__dirname, file);

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = module.paths.slice();

  Object.assign(m, extra);

  if (cache) {

    assert.equal(require.cache[filename], undefined);

    require.cache[filename] = m;

  }

  try {

    m._compile(code, filename);
    m.loaded = true;

    return m.exports;

  } catch (error) {

    if (cache) delete require.cache[filename];

    throw error;

  }

}


/* ==========================================
   REUSE VERIFIED AGENT LAB
========================================== */

assert.equal(
  process.env.LAB_ADMIN_TOPUP_REPO_SHA,
  PIN.repository
);

assert.equal(
  process.env.LAB_AGENT_HTTP_SHA,
  PIN.previousHttp
);

assert.match(
  process.env.LAB_AGENT_REALTIME_SHA || "",
  /^[a-f0-9]{64}$/
);

const previousRaw = fs.readFileSync(

  path.join(__dirname, PREV + ".js")

);

assert.equal(

  hash(previousRaw),

  process.env.LAB_AGENT_REALTIME_SHA,

  "PREVIOUS_AGENT_LAB_CHANGED"

);

const base = compile(

  PREV + ".js",

  previousRaw.toString("utf8") + `

module.exports.internal = {

  src,
  h,
  fin,
  previous,
  accountSource,
  applicationSource,
  agentSource,
  bootSource

};

`

).internal;

const { src, h, previous } = base;

for (const [name, code] of Object.entries({

  account: base.accountSource(),

  application: base.applicationSource(),

  runtime: src.runtime,

  agent: base.agentSource(
    "runtime-v6-" + "a".repeat(32)
  ),

  boot: base.bootSource()

})) {

  assert.equal(
    hash(code),
    PIN[name],
    "PREVIOUS_GENERATED_SOURCE_CHANGED:" + name
  );

}


/* ==========================================
   PINNED CONTENT WRITER

   Preserve actual notification function
   and transaction implementation.

   Replace only connection authority
   and pool provider in RAM.
========================================== */

const contentRaw = fs.readFileSync(

  path.join(__dirname, "lsp-content-writer.js")

);

assert.equal(

  hash(contentRaw),

  PIN.content,

  "CONTENT_WRITER_SOURCE_CHANGED"

);

const originalContent = contentRaw.toString("utf8");

function contentSource() {

  let s = originalContent;

  s = once(

    s,

    'const { Pool } = require("pg");',

    "/* LAB POOL INJECTED */"

  );

  s = once(

    s,

    'const DATABASE = "livestreampro";',

    `const DATABASE = "${DB}";`

  );

  s = once(

    s,

    'const ROLE = "lsp_content_writer_v1";',

    `const ROLE = "${USER}";`

  );

  const old = section(

    s,

    "  function assertAuthority() {",

    "  async function transaction("

  );

  return once(

    s,

    old,

    `  function assertAuthority() {

    ensure(

      !closing &&

      module.labGuard() === true &&

      isRuntimeReady() === true,

      "CONTENT_LAB_AUTHORITY_DENIED"

    );

  }

  function getPool() {

    assertAuthority();

    if (!pool) pool = module.labPool;

    return pool;

  }

`

  );

}

function extractQuery(s) {

  const queries = [

    ...s.matchAll(
      /client\.query\(\s*`([\s\S]*?)`/g
    )

  ];

  assert.equal(queries.length, 1);

  return norm(queries[0][1]);

}

const ID_SQL = extractQuery(

  section(

    originalContent,

    "  async function transaction(",

    "  async function writePost("

  )

);

const APPEND_SQL = extractQuery(

  section(

    originalContent,

    "async function appendNotification({",

    "async function controlMessage({"

  )

);

assert.ok(

  APPEND_SQL.startsWith(
    "SELECT lsp_runtime.write_inbox_item_v1("
  )

);

assert.ok(
  APPEND_SQL.includes("'append'::text")
);

assert.ok(
  !APPEND_SQL.includes(";")
);


/* ==========================================
   SCOPED APPLICATION PATCH

   Only topup-transferred can access
   the notification adapter.

   No global Content/Social writer flag.
========================================== */

function applicationSource() {

  const s = base.applicationSource();

  const original = section(

    s,

    'socket.on("topup-transferred",',

    'socket.on("socket-login",'

  );

  let patched = once(

    original,

    "lspContentRuntimeReady() &&",

    "module.labReady() === true &&"

  );

  patched = once(

    patched,

    "getSqlContentWriter().appendNotification({",

    "module.labFinancial().notifications.appendNotification({"

  );

  return once(s, original, patched);

}


/* ==========================================
   SQL FUNCTION DEFINITION PIN
========================================== */

async function originalSql(db) {

  const r = await db.query(`

    SELECT

      pg_get_functiondef(p.oid) AS definition,

      pg_get_userbyid(p.proowner) AS owner,

      p.prosecdef AS security_definer,

      p.proconfig AS configuration

    FROM pg_proc p

    WHERE p.oid=to_regprocedure($1)

  `, [SQL_NAME + "(" + ARGS + ")"]);

  assert.equal(r.rowCount, 1);

  const row = r.rows[0];

  assert.equal(row.owner, USER);

  assert.equal(row.security_definer, true);

  assert.deepEqual(

    row.configuration,

    ["search_path=pg_catalog, pg_temp"]

  );

  assert.equal(

    hash(row.definition),

    PIN.inboxFunction,

    "INBOX_FUNCTION_FINGERPRINT_CHANGED"

  );

  return row.definition;

}

async function installTemporarySql(db) {

  await h.verifyConnection(db);

  const original = await originalSql(db);

  const header =
    "CREATE OR REPLACE FUNCTION " +
    SQL_NAME + "(";

  assert.ok(original.startsWith(header));

  const guardPattern =
    /IF\s+current_database\(\)\s*<>\s*'livestreampro'\s+THEN/g;

  assert.equal(

    [...original.matchAll(guardPattern)].length,

    1

  );

  assert.ok(
    original.includes("'INBOX_UNSAFE_DATABASE'")
  );

  let temporary =

    "CREATE FUNCTION " +
    TEMP_NAME + "(" +
    original.slice(header.length);

  temporary = temporary.replace(

    guardPattern,

    `IF current_database() <> '${DB}'

       OR session_user <> '${USER}'

       OR current_user <> '${USER}'

     THEN`

  );

  await db.query("BEGIN");

  try {

    await db.query(
      "SET LOCAL synchronous_commit = on"
    );

    await db.query(`

      CREATE TEMP TABLE lsp_notice_session_marker (

        marker boolean NOT NULL

      ) ON COMMIT DROP

    `);

    await db.query(temporary);

    await db.query(

      "REVOKE ALL ON FUNCTION " +

      TEMP_NAME + "(" + ARGS + ")" +

      " FROM PUBLIC"

    );

    const check = await db.query(`

      SELECT

        p.pronamespace=pg_my_temp_schema()
          AS session_local,

        pg_get_userbyid(p.proowner)
          AS owner,

        p.prosecdef AS security_definer,

        p.proconfig AS configuration

      FROM pg_proc p

      WHERE p.oid=to_regprocedure($1)

    `, [TEMP_NAME + "(" + ARGS + ")"]);

    assert.equal(check.rowCount, 1);

    assert.deepEqual(

      check.rows[0],

      {

        session_local: true,

        owner: USER,

        security_definer: true,

        configuration: [
          "search_path=pg_catalog, pg_temp"
        ]

      }

    );

  } catch (error) {

    await db.query("ROLLBACK").catch(() => {});

    throw error;

  }

  assert.equal(

    (await db.query("COMMIT")).command,

    "COMMIT"

  );

  await originalSql(db);

  console.log(

    "[CHECK] SESSION_LOCAL_INBOX_FUNCTION_READY PASS"

  );

}


/* ==========================================
   INDEPENDENT DATABASE SNAPSHOTS
========================================== */

async function rows(db, table) {

  assert.ok([

    "lsp_runtime.inbox_items",
    "lsp_runtime.inbox_owners",
    "lsp_accounts.credentials",
    "lsp_accounts.profiles",
    "lsp_accounts.trusted_devices",
    "lsp_runtime.relationships"

  ].includes(table));

  const r = await db.query(`

    SELECT to_jsonb(t) AS item

    FROM ${table} t

    ORDER BY to_jsonb(t)::text

  `);

  return r.rows.map(x => x.item);

}

async function inbox(db) {

  return {

    items: await rows(
      db, "lsp_runtime.inbox_items"
    ),

    owners: await rows(
      db, "lsp_runtime.inbox_owners"
    )

  };

}

async function protectedAccounts(db, ids) {

  assert.equal(ids.length, 5);

  assert.ok(ids.every(validUid));

  const output = {};

  for (const table of [

    "lsp_accounts.credentials",
    "lsp_accounts.profiles",
    "lsp_accounts.trusted_devices",
    "lsp_runtime.relationships"

  ]) {

    const r = await db.query(`

      SELECT to_jsonb(t) AS item

      FROM ${table} t

      WHERE uid=ANY($1::text[])

      ORDER BY to_jsonb(t)::text

    `, [ids]);

    output[table] = hash(
      JSON.stringify(r.rows)
    );

  }

  return output;

}

async function baseline(db, unusedUid) {

  const s = await h.snapshot(db);

  assert.equal(s.wallets.length, 5);
  assert.equal(s.ops.length, 22);
  assert.equal(s.ledger.length, 23);
  assert.equal(s.holds.length, 5);

  assert.ok(

    s.wallets.every(w => validUid(w.uid))

  );

  assert.ok(

    !s.wallets.some(w => w.uid === unusedUid)

  );

  const roles = await db.query(`

    SELECT

      uid,

      authorization_data->'account'->>'role'
        AS role

    FROM lsp_accounts.credentials

    ORDER BY uid

  `);

  assert.equal(roles.rowCount, 5);

  const findRole = role => {

    const found = roles.rows.filter(

      x => x.role === role

    );

    assert.equal(found.length, 1);

    return found[0].uid;

  };

  const admin = findRole("admin");
  const agent = findRole("agent");

  const findCoins = coins => {

    const found = s.wallets.filter(

      x => String(x.coins) === String(coins)

    );

    assert.equal(found.length, 1);

    return found[0].uid;

  };

  const a = findCoins(11420);
  const b = findCoins(2650);
  const c = findCoins(220);

  for (const [uid, values] of [

    [a, [11420,11000,1600,20,13]],

    [b, [2650,0,0,50,4]],

    [c, [220,0,0,220,6]],

    [admin, [0,0,0,0,0]],

    [agent, [0,0,0,0,0]]

  ]) {

    const w = s.wallets.find(
      x => x.uid === uid
    );

    assert.ok(w);

    assert.deepEqual(

      [

        w.coins,
        w.coin_received,
        w.coin_sent,
        w.coin_deposit,
        w.revision

      ].map(String),

      values.map(String)

    );

  }

  assert.equal(

    s.ops.filter(
      x => x.operation_type === "topup.admin"
    ).length,

    2

  );

  assert.equal(

    s.ops.filter(
      x => x.operation_type === "payment.order.create"
    ).length,

    3

  );

  assert.equal(

    s.ops.filter(
      x => x.operation_type === "payment.sepay.credit"
    ).length,

    3

  );

  h.reconcile(s);

  return { old: s, a, b, c, admin, agent };

}

function preserveFinancial(old, current, uid) {

  assert.equal(current.wallets.length, 6);

  assert.deepEqual(current.ops, old.ops);
  assert.deepEqual(current.ledger, old.ledger);
  assert.deepEqual(current.holds, old.holds);

  assert.deepEqual(

    current.wallets.filter(x => x.uid !== uid),

    old.wallets

  );

  const w = current.wallets.find(
    x => x.uid === uid
  );

  assert.ok(w);

  assert.deepEqual(

    [

      w.coins,
      w.coin_received,
      w.coin_sent,
      w.coin_deposit,
      w.revision

    ].map(String),

    ["0","0","0","0","0"]

  );

  h.reconcile(current);

}


/* ==========================================
   REGISTER SYNTHETIC SENDER E

   Never modify the previous five accounts.
========================================== */

async function registerSender(ctx, uid) {

  const db = ctx.db;

  assert.ok(validUid(uid));

  const ids = ctx.old.wallets.map(w => w.uid);

  assert.ok(!ids.includes(uid));

  const oldAccounts =
    await protectedAccounts(db, ids);

  const oldInbox = await inbox(db);

  /* Verify Inbox function before registration. */

  await originalSql(db);

  const registration = await db.query(`

    SELECT pg_get_functiondef(

      to_regprocedure(

        'lsp_accounts.register_account_v1(text,text,text,text)'

      )

    ) AS definition

  `);

  assert.equal(

    hash(registration.rows[0].definition),

    PIN.registration

  );

  const bcrypt = require("bcrypt");

  const password = secret();
  const code = secret();

  await db.query("BEGIN READ WRITE");

  try {

    await db.query(
      "SET LOCAL synchronous_commit = on"
    );

    const r = await db.query(`

      SELECT lsp_accounts.register_account_v1(

        $1::text,$2::text,$3::text,$4::text

      ) AS result

    `, [

      uid,

      await bcrypt.hash(password, 10),

      await bcrypt.hash(code, 10),

      hash(secret())

    ]);

    assert.equal(r.rows[0]?.result?.ok, true);
    assert.equal(r.rows[0].result.uid, uid);

    const role = await db.query(`

      SELECT
        authorization_data->'account'->>'role'
          AS role

      FROM lsp_accounts.credentials

      WHERE uid=$1

    `, [uid]);

    assert.equal(role.rowCount, 1);

    assert.equal(role.rows[0].role, "user");

    preserveFinancial(

      ctx.old,

      await h.snapshot(db),

      uid

    );

    assert.deepEqual(

      await protectedAccounts(db, ids),

      oldAccounts

    );

    const registeredInbox = await inbox(db);

    assert.deepEqual(

      registeredInbox.items,

      oldInbox.items

    );

    assert.deepEqual(

      registeredInbox.owners.filter(x => x.uid !== uid),

      oldInbox.owners

    );

  } catch (error) {

    await db.query("ROLLBACK").catch(() => {});

    throw error;

  }

  let committed;

  try {

    committed = await db.query("COMMIT");

  } catch {

    throw Error("SENDER_REGISTRATION_COMMIT_UNKNOWN");

  }

  assert.equal(committed.command, "COMMIT");

  console.log(

    "[NOTICE FIXTURE SQL] COMMIT register_sender"

  );

  await db.query(

    "SET default_transaction_read_only=on"

  );

  preserveFinancial(

    ctx.old,

    await h.snapshot(db),

    uid

  );

  console.log(

    "[CHECK] SYNTHETIC_NOTICE_SENDER_REGISTERED PASS"

  );

  return {

    ...ctx,

    uid,
    password,
    code,

    protectedIds: ids,

    oldAccounts,

    initialInbox: await inbox(db)

  };

}


/* ==========================================
   SINGLE NOTIFICATION ADAPTER

   Allow exactly:
   - Transaction controls
   - Connection identity query
   - One Inbox append function

   No raw financial SQL writes.
========================================== */

let runtimeService;

async function installRuntime({

  makeClient,

  verifyParentLock,

  guard,

  uid

}) {

  guard();

  const agent = process.env.LAB_NOTICE_AGENT_UID;

  assert.ok(validUid(uid));
  assert.ok(validUid(agent));

  assert.notEqual(uid, agent);

  const reader = makeClient(
    process.env.LAB_SQL_URL
  );

  const writer = makeClient(
    process.env.LAB_SQL_URL
  );

  let closed = false;
  let poisoned = false;

  for (const conn of [reader, writer]) {

    conn.on("error", () => {

      poisoned = true;

      process.exit(1);

    });

  }

  try {

    for (const conn of [reader, writer]) {

      await conn.connect();

      await h.verifyConnection(conn);

    }

    await verifyParentLock();

    await reader.query(

      "SET default_transaction_read_only=on"

    );

    assert.equal(

      (await reader.query(

        "SHOW default_transaction_read_only"

      )).rows[0].default_transaction_read_only,

      "on"

    );

    compile(

      "lsp-topup-agent-config.js",

      base.agentSource(agent),

      {},

      true

    );

    const agents = await require(

      "./lsp-topup-agent-config"

    ).readAgents(reader);

    assert.equal(agents.length, 1);
    assert.equal(agents[0].uid, agent);

    await installTemporarySql(writer);

    let input = null;
    let attempted = false;
    let busy = false;

    function labGuard() {

      guard();

      assert.equal(closed, false);

      assert.equal(poisoned, false);

      assert.equal(

        process.env.LSP_CONTENT_SQL_ENABLED,

        "false"

      );

      assert.equal(

        process.env.LSP_RUNTIME_WRITER_ENABLED,

        "false"

      );

      return true;

    }

    const pool = {

      async connect() {

        labGuard();

        await verifyParentLock();

        assert.ok(!busy && input);

        busy = true;

        let active = false;
        let released = false;
        let outcome = null;

        return {

          async query(text, params = []) {

            assert.equal(released, false);

            const q = norm(text);

            if (q === "ROLLBACK") {

              const r = await writer.query(q);

              active = false;

              console.log(

                "[AGENT NOTICE SQL] ROLLBACK"

              );

              return r;

            }

            labGuard();

            await verifyParentLock();

            if (q === "BEGIN") {

              assert.equal(active, false);

              const r = await writer.query(q);

              active = true;

              return r;

            }

            assert.equal(active, true);

            if (q === "SET LOCAL synchronous_commit = on") {

              assert.deepEqual(params, []);

              return writer.query(q);

            }

            if (q === ID_SQL) {

              assert.deepEqual(params, []);

              return writer.query(text);

            }

            if (q === APPEND_SQL) {

              assert.equal(outcome, null);

              assert.equal(params.length, 5);

              assert.equal(params[0], uid);

              assert.equal(params[1], input.authVersion);

              assert.equal(params[2], agent);

              const expectedRequest =

                "notify-" + hash(

                  JSON.stringify([

                    uid,

                    agent,

                    "topup-waiting",

                    input.eventId

                  ])

                );

              assert.equal(params[3], expectedRequest);

              assert.deepEqual(

                JSON.parse(params[4]),

                {

                  type: "topup-waiting",

                  text:
                    uid + " reported a transfer — please check",

                  time: input.payload.time,

                  read: false,

                  seen: false,

                  delivered: false,

                  from: uid

                }

              );

              const routed = once(

                text,

                SQL_NAME + "(",

                TEMP_NAME + "("

              );

              const r = await writer.query(

                routed,

                params

              );

              assert.equal(r.rowCount, 1);

              outcome = r.rows[0]?.result;

              assert.equal(outcome?.ok, true);

              assert.equal(outcome.replayed, false);

              assert.match(

                outcome.itemKey,

                /^\d+$/

              );

              return r;

            }

            if (q === "COMMIT") {

              assert.ok(outcome);

              assert.equal(outcome.replayed, false);

              const r = await writer.query(q);

              assert.equal(r.command, "COMMIT");

              active = false;

              console.log(

                "[AGENT NOTICE SQL] COMMIT append"

              );

              return r;

            }

            throw Error(

              "SQL_OUTSIDE_NOTICE_ALLOWLIST"

            );

          },

          release(discard = false) {

            released = true;

            if (discard || active) poisoned = true;

            busy = false;

          }

        };

      },

      async end() {

        await writer.end();

      }

    };

    const content = compile(

      "lsp-content-writer.js",

      contentSource(),

      {

        labGuard,

        labPool: pool

      }

    ).createContentWriter({

      isRuntimeReady: labGuard

    });

    runtimeService = Object.freeze({

      repository: Object.freeze({

        async getWallet(value) {

          labGuard();

          assert.equal(value, uid);

          await verifyParentLock();

          const r = await reader.query(

            src.walletRead,

            [uid]

          );

          assert.equal(r.rowCount, 1);

          return r.rows[0];

        },

        async close() {

          if (closed) return;

          assert.equal(busy, false);

          closed = true;

          await Promise.allSettled([

            reader.end(),

            writer.end()

          ]);

        }

      }),

      notifications: Object.freeze({

        async appendNotification(next) {

          labGuard();

          assert.equal(attempted, false);

          assert.equal(input, null);

          assert.equal(next.actorUid, uid);

          assert.equal(next.targetUid, agent);

          assert.match(

            next.eventId,

            /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/

          );

          assert.ok(

            typeof next.authVersion === "string" &&

            next.authVersion.length > 0

          );

          assert.equal(

            typeof next.assertAuthorized,

            "function"

          );

          assert.equal(

            next.assertAuthorized(),

            true

          );

          assert.deepEqual(

            next.payload,

            {

              type: "topup-waiting",

              from: uid,

              text:
                uid + " reported a transfer — please check",

              time: next.payload.time,

              read: false

            }

          );

          assert.ok(

            Number.isSafeInteger(next.payload.time)

          );

          attempted = true;

          input = next;

          try {

            const r = await content.appendNotification(

              next

            );

            assert.equal(r.committed, true);

            assert.equal(r.replayed, false);

            return r;

          } finally {

            input = null;

          }

        }

      })

    });

    console.log(

      "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"

    );

    console.log(

      "[CHECK] SINGLE_AGENT_NOTICE_SCOPE_READY PASS"

    );

  } catch (error) {

    await reader.end().catch(() => {});
    await writer.end().catch(() => {});

    throw error;

  }

}


/* ==========================================
   REUSE VERIFIED ACCOUNT CONTROLLER
========================================== */

const fin = {

  ...base.fin,

  verifyExisting: baseline,

  appSource: applicationSource,

  installRuntime,

  service() {

    assert.ok(runtimeService);

    return runtimeService;

  }

};

const account = compile(

  "lsp-render-account-api-lab.js",

  base.accountSource(),

  { fin }

);

async function openParent(url, uid) {

  h.guard(previous);

  const ctx = await account.openParent(

    previous.validateUrl(url),

    uid

  );

  try {

    const info = await baseline(ctx.db, uid);

    return await registerSender(

      { ...ctx, ...info },

      uid

    );

  } catch (error) {

    await ctx.cleanup();

    throw error;

  }

}


/* ==========================================
   ACTUAL SOCKET.IO HTTP POLLING CLIENT

   No external network access.
========================================== */

function createTransport(baseUrl, origin) {

  assert.equal(

    new URL(baseUrl).hostname,

    "127.0.0.1"

  );

  const clients = new Set();

  async function transport(

    client,

    method = "GET",

    packet = null

  ) {

    const url = new URL("/socket.io/", baseUrl);

    url.searchParams.set("EIO", "4");

    url.searchParams.set("transport", "polling");

    url.searchParams.set(

      "t",

      crypto.randomBytes(8).toString("hex")

    );

    if (client.sid) {

      url.searchParams.set("sid", client.sid);

    }

    const r = await fetch(url, {

      method,

      headers: {

        Origin: origin,

        ...(client.cookie
          ? { Cookie: client.cookie }
          : {}),

        ...(method === "POST"

          ? {
              "Content-Type":
                "text/plain;charset=UTF-8"
            }

          : {})

      },

      ...(method === "POST"
        ? { body: packet }
        : {}),

      redirect: "error",

      signal: AbortSignal.timeout(10000)

    });

    assert.equal(r.status, 200);

    return r.text();

  }

  async function readPacket(client, predicate) {

    for (let i = 0; i < 12; i++) {

      const index = client.pending.findIndex(

        predicate

      );

      if (index >= 0) {

        return client.pending.splice(index, 1)[0];

      }

      const text = await transport(client);

      for (const packet of text.split("\x1e")) {

        if (packet === "2") {

          await transport(client, "POST", "3");

        } else if (packet.startsWith("44")) {

          throw Error("SOCKET_CONNECT_REJECTED");

        } else {

          client.pending.push(packet);

        }

      }

    }

    throw Error("EXPECTED_SOCKET_PACKET_MISSING");

  }

  async function connect(cookie = null) {

    const client = {

      cookie,

      sid: null,

      pending: [],

      ackId: 0

    };

    const opened = await transport(client);

    assert.ok(opened.startsWith("0"));

    client.sid = JSON.parse(

      opened.slice(1)

    ).sid;

    assert.ok(client.sid);

    clients.add(client);

    await transport(client, "POST", "40");

    await readPacket(

      client,

      p => p.startsWith("40")

    );

    return client;

  }

  async function emit(client, event, payload) {

    await transport(

      client,

      "POST",

      "42" + JSON.stringify([event, payload])

    );

  }

  async function ack(client, event, payload) {

    const id = String(++client.ackId);

    await transport(

      client,

      "POST",

      "42" + id + JSON.stringify([event, payload])

    );

    const packet = await readPacket(

      client,

      p => p.startsWith("43" + id + "[")

    );

    return JSON.parse(

      packet.slice(2 + id.length)

    )[0];

  }

  async function close() {

    for (const client of clients) {

      await transport(

        client,

        "POST",

        "1"

      ).catch(() => {});

    }

    clients.clear();

  }

  return { connect, emit, ack, close };

}


/* ==========================================
   ACTUAL TOPUP NOTICE INTEGRATION
========================================== */

async function runTests(ctx, {

  baseUrl,

  origin,

  pass

}) {

  assert.equal(

    new URL(baseUrl).hostname,

    "127.0.0.1"

  );

  const uid = ctx.uid;
  const agent = ctx.agent;
  const db = ctx.db;

  const jsonFiles = [

    "/opt/render/project/data/users.json",

    "/opt/render/project/data/inbox.json"

  ];

  const beforeJson = jsonFiles.map(

    file => h.legacyJsonSnapshot(file)

  );

  async function request(route, body = null) {

    const url = new URL(route, baseUrl);

    assert.equal(

      url.origin,

      new URL(baseUrl).origin

    );

    const response = await fetch(url, {

      method: body === null ? "GET" : "POST",

      headers: {

        Origin: origin,

        ...(body === null ? {} : {

          "Content-Type": "application/json"

        })

      },

      ...(body === null ? {} : {

        body: JSON.stringify(body)

      }),

      redirect: "manual",

      signal: AbortSignal.timeout(10000)

    });

    return {

      status: response.status,

      data: await response.json(),

      cookies: response.headers.getSetCookie()

    };

  }

  const directory = await request(

    "/api/topup-agents"

  );

  assert.equal(directory.status, 200);

  assert.equal(directory.data.ok, true);

  assert.equal(directory.data.agents.length, 1);

  assert.equal(

    directory.data.agents[0].uid,

    agent

  );

  assert.equal(

    directory.data.agents[0].online,

    false

  );

  pass("EXISTING_OFFLINE_SQL_AGENT_VERIFIED");


  /* Actual sender login. */

  const login = await request(

    "/api/login",

    {

      username: uid,

      password: ctx.password,

      securityCode: ctx.code

    }

  );

  assert.equal(login.status, 200);

  assert.equal(login.data.ok, true);

  assert.equal(login.data.profile.uid, uid);

  const cookie = login.cookies.find(

    x => x.startsWith("lsp_spirit_sid=")

  )?.split(";")[0];

  assert.ok(cookie);

  pass("ACTUAL_NOTICE_SENDER_SQL_LOGIN");

  const socket = createTransport(baseUrl, origin);

  const body = {

    fromUid: uid,

    agentUid: agent

  };

  try {

    const guest = await socket.connect();

    const denied = await socket.ack(

      guest,

      "topup-transferred",

      body

    );

    assert.deepEqual(denied, {

      ok: false,

      error: "INVALID_TOPUP_REQUEST"

    });

    assert.deepEqual(

      await inbox(db),

      ctx.initialInbox

    );

    pass("GUEST_NOTICE_NO_SQL_MUTATION");


    /* Actual authenticated Socket.IO sender. */

    const sender = await socket.connect(cookie);

    await socket.emit(

      sender,

      "socket-login",

      {}

    );

    const spoof = await socket.ack(

      sender,

      "topup-transferred",

      {

        fromUid: ctx.c,

        agentUid: agent

      }

    );

    assert.deepEqual(spoof, {

      ok: false,

      error: "INVALID_TOPUP_REQUEST"

    });

    const self = await socket.ack(

      sender,

      "topup-transferred",

      {

        fromUid: uid,

        agentUid: uid

      }

    );

    assert.deepEqual(self, {

      ok: false,

      error: "INVALID_TOPUP_REQUEST"

    });

    assert.deepEqual(

      await inbox(db),

      ctx.initialInbox

    );

    pass("FORGED_AND_SELF_NOTICE_DENIED");


    /* ======================================
       ACTUAL SOCKET NOTIFICATION COMMIT
    ====================================== */

    const started = Date.now();

    const sent = await socket.ack(

      sender,

      "topup-transferred",

      body

    );

    assert.deepEqual(sent, { ok: true });

    const paid = await inbox(db);

    assert.equal(

      paid.items.length,

      ctx.initialInbox.items.length + 1

    );

    const oldKeys = new Set(

      ctx.initialInbox.items.map(

        x => x.uid + ":" + x.item_key

      )

    );

    const created = paid.items.filter(

      x => !oldKeys.has(

        x.uid + ":" + x.item_key

      )

    );

    assert.equal(created.length, 1);

    const item = created[0];

    assert.equal(item.uid, agent);

    assert.equal(String(item.revision), "0");

    assert.match(

      item.request_id,

      /^notify-[a-f0-9]{64}$/

    );

    assert.deepEqual(

      item.payload,

      {

        type: "topup-waiting",

        from: uid,

        text:
          uid + " reported a transfer — please check",

        time: item.payload.time,

        read: false,

        seen: false,

        delivered: false

      }

    );

    assert.ok(

      Number.isSafeInteger(item.payload.time) &&

      item.payload.time >= started &&

      item.payload.time <= Date.now()

    );

    for (const old of ctx.initialInbox.items) {

      assert.deepEqual(

        paid.items.find(x =>

          x.uid === old.uid &&

          String(x.item_key) === String(old.item_key)

        ),

        old

      );

    }

    const oldOwner = ctx.initialInbox.owners.find(

      x => x.uid === agent

    );

    const newOwner = paid.owners.find(

      x => x.uid === agent

    );

    assert.ok(newOwner);

    assert.equal(

      BigInt(newOwner.revision),

      BigInt(oldOwner?.revision || 0) + 1n

    );

    assert.equal(

      String(newOwner.revision),

      String(item.item_key)

    );

    assert.deepEqual(

      paid.owners.filter(x => x.uid !== agent),

      ctx.initialInbox.owners.filter(x => x.uid !== agent)

    );

    pass("ACTUAL_SOCKET_NOTICE_SQL_COMMIT");

    pass("AGENT_INBOX_ITEM_AND_REVISION_VERIFIED");

    pass("PREVIOUS_INBOX_HISTORY_PRESERVED");


    /* Immediate repeated click is rate-limited. */

    const replay = await socket.ack(

      sender,

      "topup-transferred",

      body

    );

    assert.deepEqual(replay, {

      ok: false,

      error: "TOPUP_NOTICE_RATE_LIMIT"

    });

    assert.deepEqual(

      await inbox(db),

      paid

    );

    pass("IMMEDIATE_DUPLICATE_NOTICE_RATE_LIMITED");

    pass("DUPLICATE_NOTICE_NO_SECOND_INBOX_ITEM");

  } finally {

    await socket.close();

  }


  /* ======================================
     FINAL INDEPENDENT RECONCILIATION
  ====================================== */

  preserveFinancial(

    ctx.old,

    await h.snapshot(db),

    uid

  );

  pass("NO_FINANCIAL_MUTATIONS");

  assert.deepEqual(

    await protectedAccounts(

      db,

      ctx.protectedIds

    ),

    ctx.oldAccounts

  );

  pass("FIVE_PREVIOUS_ACCOUNTS_UNCHANGED");

  assert.deepEqual(

    jsonFiles.map(

      file => h.legacyJsonSnapshot(file)

    ),

    beforeJson

  );

  pass("NOTICE_LEGACY_JSON_UNCHANGED");

  await originalSql(db);

  pass("ORIGINAL_INBOX_SQL_FUNCTION_UNCHANGED");

  console.log(

    "[AGENT NOTICE SQL REPORT]",

    JSON.stringify({

      accounts: 6,

      operations: 22,

      ledger: 23,

      holds: 5,

      registrationCommits: 1,

      authenticationCommits: 1,

      notificationMutationCommits: 1,

      financialMutationCommits: 0,

      duplicateNotificationCommits: 0,

      newInboxItems: 1,

      offlineAgentPersistenceVerified: true,

      productionCutover: false

    })

  );

}


/* ==========================================
   CONFIRMED CHILD MUTATION COUNTS
========================================== */

function verifyCommits(log) {

  const auth = [

    ...log.matchAll(

      /\[ACCOUNT API SQL\] COMMIT ([a-z_]+)/g

    )

  ].map(x => x[1]);

  assert.deepEqual(auth, ["issue_device"]);

  const notice = [

    ...log.matchAll(

      /\[AGENT NOTICE SQL\] COMMIT ([a-z_]+)/g

    )

  ].map(x => x[1]);

  assert.deepEqual(notice, ["append"]);

  assert.ok(

    !log.includes("[FIN SQL] COMMIT")

  );

  assert.ok(

    !log.includes("[ADMIN TOPUP SQL] COMMIT")

  );

  assert.ok(

    log.includes(

      "[CHECK] SINGLE_AGENT_NOTICE_SCOPE_READY PASS"

    )

  );

  assert.ok(

    log.includes(

      "[CHECK] SESSION_LOCAL_INBOX_FUNCTION_READY PASS"

    )

  );

}


/* ==========================================
   REUSE PINNED FULL APPLICATION BOOT
========================================== */

function bootSource() {

  let s = base.bootSource();

  assert.equal(hash(s), PIN.boot);

  for (const fn of ["require", "require.resolve"]) {

    s = once(

      s,

      `${fn}("${PREV}")`,

      `${fn}("${SELF}")`

    );

  }

  s = once(

    s,

    "LAB_AGENT_HTTP_SHA:\n        process.env.LAB_AGENT_HTTP_SHA",

    `LAB_AGENT_HTTP_SHA:
        process.env.LAB_AGENT_HTTP_SHA,

      LAB_AGENT_REALTIME_SHA:
        process.env.LAB_AGENT_REALTIME_SHA,

      LAB_NOTICE_AGENT_UID:
        accountContext.agent`

  );

  s = once(

    s,

    'pass("AGENT_AUTH_COMMIT_AND_ZERO_FINANCIAL_MUTATIONS_VERIFIED");',

    'pass("NOTICE_AND_AUTH_REAL_COMMIT_COUNTS_VERIFIED");'

  );

  const marker =

    '"\\n[AGENT HTTP REALTIME REPORT]"';

  const pos = s.indexOf(marker);

  assert.ok(pos > 0);

  const start = s.lastIndexOf(

    "console.log(",

    pos

  );

  const ending = "}, null, 2)";

  const end = s.indexOf(ending, pos);

  assert.ok(start >= 0 && end > pos);

  const close = s.indexOf(";", end);

  assert.ok(close > end);

  return s.slice(0, start) + `

console.log(

  "\\n[AGENT NOTICE INTEGRATION REPORT]",

  JSON.stringify({

    version: "${VERSION}",

    checksPassed: checks.length,

    actualSocketNoticeVerified: true,

    actualNotificationCommitVerified: true,

    registrationCommitCount: 1,

    authenticationCommitCount: 1,

    notificationMutationCommitCount: 1,

    realFinancialMutationCommitCount: 0,

    duplicateNotificationMutationCount: 0,

    independentReadbackVerified: true,

    offlineAgentPersistenceVerified: true,

    remainingSyntheticAccounts: 6,

    financialDatabase: "${DB}",

    productionCutover: false,

    status: "PASS_ACTUAL_AGENT_NOTIFICATION_SQL"

  }, null, 2)

);

` + s.slice(close + 1);

}


/* ==========================================
   SOURCE PREFLIGHT
========================================== */

function check() {

  for (const [name, code] of Object.entries({

    account: base.accountSource(),

    application: applicationSource(),

    runtime: src.runtime,

    content: contentSource(),

    boot: bootSource()

  })) {

    vm.compileFunction(code, [

      "require",

      "module",

      "__filename",

      "__dirname"

    ]);

    console.log(

      "[CHECK]",

      name.toUpperCase() + "_SYNTAX",

      "PASS"

    );

    console.log(

      "[SOURCE SHA256]",

      name,

      hash(code)

    );

  }

  const patched = contentSource();

  assert.equal(

    extractQuery(section(

      patched,

      "  async function transaction(",

      "  async function writePost("

    )),

    ID_SQL

  );

  assert.equal(

    extractQuery(section(

      patched,

      "async function appendNotification({",

      "async function controlMessage({"

    )),

    APPEND_SQL

  );

  console.log(

    "[CHECK] ORIGINAL_NOTIFICATION_SQL_PRESERVED PASS"

  );

  assert.ok(

    !patched.includes("new Pool(")

  );

  console.log(

    "[CHECK] PRODUCTION_CONTENT_POOL_DISABLED PASS"

  );

  console.log(

    "[AGENT NOTICE PREFLIGHT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: 7,

      notificationWriteTemplates: 1,

      financialWriteTemplates: 0,

      productionSqlFunctionModified: false,

      databaseConnected: false,

      applicationStarted: false,

      productionCutover: false,

      status: "PASS_AGENT_NOTICE_PREFLIGHT"

    }, null, 2)

  );

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = {

  openParent,

  prepareChild: account.prepareChild,

  loadApplication: account.loadApplication,

  runTests,

  verifyCommits,

  validateUrl: previous.validateUrl

};


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  const mode = process.argv[2];

  assert.ok(

    ["--check","--account-api","--child"].includes(mode)

  );

  check();

  if (mode !== "--check") {

    const child = mode === "--child";

    previous.verifyMode(child);

    if (!child) {

      h.guard(previous);

      for (const key of [

        "LSP_DATABASE_URL",

        "DATABASE_URL",

        "LSP_RUNTIME_WRITER_PASSWORD",

        "LSP_CONTENT_WRITER_PASSWORD",

        "SEPAY_PG_MERCHANT_ID",

        "SEPAY_PG_SECRET_KEY",

        "SEPAY_PG_IPN_SECRET"

      ]) {

        assert.equal(

          process.env[key],

          undefined,

          "UNSAFE_ENV:" + key

        );

      }

    }

    previous.validateUrl(

      process.env[

        child ? "LAB_SQL_URL" : "RESTORE_URL"

      ]

    );

    compile(

      "lsp-render-full-boot.js",

      bootSource()

    );

  }

}
