
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.6B.1

   ADMIN TOPUP REPOSITORY REAL COMMIT
   ACTUAL SQL AGENT READER

   SYNTHETIC ACCOUNTS ONLY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.6B.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const PIN = Object.freeze({

  repository:
    "30455e4cb6ecb9d87545f22a6661823e5e3818c2169d46642c0134349c1202eb",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b",

  application:
    "6549b0e25a2080cbcb01522a8a9f1cc3505e7fb566059df647734f06cd7c69ce"

});

const IDS = Object.freeze({

  rollback:
    "ad700002-0000-4000-8000-000000000001",

  credit:
    "ad700002-0000-4000-8000-000000000002"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

const checks = [];
const commits = [];

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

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

function compile(file, code) {

  const filename =
    path.join(__dirname, file);

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = module.paths.slice();

  m._compile(code, filename);
  m.loaded = true;

  return m.exports;

}


/* ==========================================
   REUSE PINNED DATABASE VERIFICATION
========================================== */

function loadHelpers() {

  const raw = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-render-payment-repository-lab.js"
    )

  );

  assert.equal(hash(raw), PIN.repository);

  const source = raw.toString("utf8");

  const end = source.lastIndexOf(

    "async function main() {"

  );

  assert.ok(end > 0);

  return compile(

    "lsp-render-payment-repository-lab.js",

    source.slice(0, end) + `

module.exports = {

  guard,

  verifyConnection,

  snapshot,

  preserve,

  reconcile,

  legacyJsonSnapshot,

  loadCore

};

`

  );

}


/* ==========================================
   EXACT ADMIN TOPUP SQL TEMPLATES
========================================== */

function querySet(runtime) {

  const parts = [

    section(

      runtime,

      "async function runTransaction(",

      "function transaction(pool, work)"

    ),

    section(

      runtime,

      "async function lockRequest(",

      "async function readHold("

    ),

    section(

      runtime,

      "async function creditAdminTopup(input)",

      "async function listTransfers(options = {})"

    )

  ];

  const allowed = new Set();

  for (const [, sql] of parts.join("\n").matchAll(

    /client\.query\(\s*`([\s\S]*?)`/g

  )) {

    if (sql.includes("${entry.asset}")) {

      for (const asset of [

        "coins",

        "coin_deposit"

      ]) {

        allowed.add(

          norm(
            sql.replaceAll(
              "${entry.asset}",
              asset
            )
          )

        );

      }

    } else {

      assert.ok(!sql.includes("${"));

      allowed.add(norm(sql));

    }

  }

  assert.equal(allowed.size, 9);

  const writes = [...allowed].filter(

    q => /^(INSERT|UPDATE)\b/.test(q)

  );

  assert.equal(writes.length, 4);

  for (const q of allowed) {

    assert.ok(

      /^(SELECT|INSERT INTO|UPDATE)\b/.test(q)

    );

    assert.ok(

      !/\blsp_runtime\.holds\b/.test(q)

    );

  }

  assert.deepEqual(

    writes.slice().sort(),

    [

      "INSERT INTO lsp_runtime.operations ( operation_id, actor_scope, request_id, operation_type, payload_sha256, receipt ) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",

      "UPDATE lsp_runtime.wallets SET coins = $2, revision = $3 WHERE uid = $1 AND revision = $4 AND coins = $5",

      "UPDATE lsp_runtime.wallets SET coin_deposit = $2, revision = $3 WHERE uid = $1 AND revision = $4 AND coin_deposit = $5",

      "INSERT INTO lsp_runtime.ledger ( uid, revision, operation_id, asset, delta, balance_before, balance_after ) VALUES ($1,$2,$3,$4,$5,$6,$7)"

    ].sort()

  );

  return allowed;

}


/* ==========================================
   SOURCE PREFLIGHT
========================================== */

function sources() {

  const topup = require(

    "./lsp-render-admin-topup-source-lab"

  );

  const old = topup.loadSources();

  const runtime =
    topup.runtimePatch(old.runtime);

  const application =
    topup.applicationPatch(old.application);

  assert.equal(hash(runtime), PIN.runtime);

  assert.equal(
    hash(application),
    PIN.application
  );

  pass("ADMIN_TOPUP_SOURCE_PINS_VERIFIED");

  for (const s of [runtime, application]) {

    vm.compileFunction(s, [

      "require",

      "module",

      "__filename",

      "__dirname"

    ]);

  }

  pass("ADMIN_TOPUP_SOURCES_COMPILE");

  const allowed = querySet(runtime);

  pass("EXACT_NINE_ADMIN_TOPUP_SQL_TEMPLATES");

  pass("EXACT_FOUR_ADMIN_TOPUP_WRITE_TEMPLATES");

  const helpers = loadHelpers();

  pass("PINNED_SQL_RECONCILIATION_HELPERS");

  return {

    ...old,

    runtime,

    application,

    allowed,

    helpers

  };

}


/* ==========================================
   PAYMENT COMPLETE DATABASE BASELINE
========================================== */

function wallet(s, uid, values) {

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

  return w;

}

async function baseline(db, h) {

  const s = await h.snapshot(db);

  assert.equal(s.wallets.length, 4);
  assert.equal(s.ops.length, 20);
  assert.equal(s.ledger.length, 19);
  assert.equal(s.holds.length, 5);

  assert.ok(

    s.wallets.every(x => validUid(x.uid))

  );

  const find = coins => {

    const rows = s.wallets.filter(

      x => String(x.coins) === String(coins)

    );

    assert.equal(rows.length, 1);

    return rows[0].uid;

  };

  const a = find(11420);
  const b = find(2650);
  const c = find(20);
  const admin = find(0);

  assert.equal(

    new Set([a, b, c, admin]).size,

    4

  );

  wallet(s, a, [11420,11000,1600,20,13]);

  wallet(s, b, [2650,0,0,50,4]);

  wallet(s, c, [20,0,0,20,2]);

  wallet(s, admin, [0,0,0,0,0]);

  assert.equal(

    s.ops.filter(

      x => x.operation_type ===
        "payment.order.create"

    ).length,

    3

  );

  assert.equal(

    s.ops.filter(

      x => x.operation_type ===
        "payment.sepay.credit"

    ).length,

    3

  );

  assert.deepEqual(

    s.holds.map(x => x.status).sort(),

    [

      "finalized",

      "finalized",

      "finalized",

      "released",

      "released"

    ]

  );

  assert.ok(

    !s.ops.some(x =>

      x.request_id === IDS.credit ||

      x.request_id === IDS.rollback

    )

  );

  h.reconcile(s);

  return { old: s, a, b, c, admin };

}


/* ==========================================
   ACCOUNT AUTHORIZATION READBACK
========================================== */

async function accountState(db) {

  const result = {};

  for (const table of [

    "lsp_accounts.credentials",

    "lsp_accounts.profiles",

    "lsp_accounts.trusted_devices",

    "lsp_runtime.relationships"

  ]) {

    const rows = await db.query(`

      SELECT to_jsonb(t) AS item

      FROM ${table} t

      ORDER BY to_jsonb(t)::text

    `);

    result[table] = hash(

      JSON.stringify(rows.rows)

    );

  }

  return result;

}

async function accountAuth(db, uid, role) {

  const r = await db.query(`

    SELECT

      c.uid,

      c.credential_data->>'authVersion'
        AS auth_version

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p

      ON p.uid=c.uid

    WHERE c.uid=$1

    AND c.authorization_data
      ->'account'->>'role'=$2

    AND COALESCE(

      c.authorization_data
        ->'profile'->'accountBlocked',

      'false'::jsonb

    )='false'::jsonb

    AND NOT EXISTS (

      SELECT 1

      FROM lsp_accounts.closures x

      WHERE x.uid=c.uid

    )

    AND NOT EXISTS (

      SELECT 1

      FROM lsp_deletion_stage.tombstones t

      WHERE t.uid_hash=encode(

        sha256(convert_to(c.uid,'UTF8')),

        'hex'

      )

    )

  `, [uid, role]);

  return r.rowCount === 1

    ? r.rows[0]

    : null;

}


/* ==========================================
   ACTUAL AGENT SQL READER

   Register temporary synthetic agent.
   All changes are rolled back.

   No persistent account modifications.
========================================== */

async function agentTest(writer, observer, src, ctx) {

  const h = src.helpers;

  const before =
    await accountState(observer);

  const def = await observer.query(

    `SELECT pg_get_functiondef(

      to_regprocedure(
        'lsp_accounts.register_account_v1(text,text,text,text)'
      )

    ) AS def`

  );

  assert.equal(

    hash(def.rows[0].def),

    "01b4ab8d08754f092c013e1a78c77cae58fb86b2c71c7abdddb429e2b2c9cd06"

  );

  pass("AGENT_REGISTRATION_FUNCTION_PINNED");

  const uid =
    "runtime-v6-" +
    crypto.randomBytes(16).toString("hex");

  assert.ok(

    !ctx.old.wallets.some(x => x.uid === uid)

  );

  const fixture = [{

    uid,

    bank: {

      name: "LAB_BANK",

      account: "LAB_ACCOUNT",

      owner: "LAB_ONLY",

      qr: "/lab/agent-qr.png"

    }

  }];

  const start = src.agent.indexOf(

    "const NEW_TOPUP_AGENTS = ["

  );

  const end = src.agent.indexOf(

    "function bankFor(item)",

    start

  );

  assert.ok(start >= 0 && end > start);

  const code =

    src.agent.slice(0, start) +

    "const NEW_TOPUP_AGENTS = " +

    JSON.stringify(fixture) +

    ";\n\n" +

    src.agent.slice(end);

  const { readAgents } = compile(

    "lsp-topup-agent-config.js",

    code

  );

  assert.deepEqual(

    await readAgents(observer),

    []

  );

  pass("ACTUAL_SQL_EMPTY_AGENT_BASELINE");

  const bcrypt = require("bcrypt");

  await writer.query("BEGIN READ WRITE");

  try {

    await writer.query(

      "SET LOCAL synchronous_commit = on"

    );

    const r = await writer.query(

      `SELECT lsp_accounts.register_account_v1(

        $1::text,$2::text,$3::text,$4::text

      ) AS result`,

      [

        uid,

        await bcrypt.hash(secret(), 10),

        await bcrypt.hash(secret(), 10),

        hash(secret())

      ]

    );

    assert.equal(r.rows[0]?.result?.ok, true);

    assert.equal(r.rows[0].result.uid, uid);

    const updated = await writer.query(`

      UPDATE lsp_accounts.credentials

      SET authorization_data=jsonb_set(

        jsonb_set(

          authorization_data,

          '{account,role}',

          '"agent"'::jsonb

        ),

        '{profile,role}',

        '"agent"'::jsonb

      )

      WHERE uid=$1

        AND authorization_data
          ->'account'->>'role'='user'

    `, [uid]);

    assert.equal(updated.rowCount, 1);

    const agents = await readAgents(writer);

    assert.equal(agents.length, 1);

    assert.equal(agents[0].uid, uid);

    assert.equal(agents[0].bank, "LAB_BANK");

    assert.equal(agents[0].account, "LAB_ACCOUNT");

    assert.equal(agents[0].owner, "LAB_ONLY");

    assert.equal(

      agents[0].qr,

      "/lab/agent-qr.png"

    );

    pass("ACTUAL_SQL_SYNTHETIC_AGENT_VISIBLE");


    /* Block only the temporary agent. */

    assert.equal(

      (await writer.query(`

        UPDATE lsp_accounts.credentials

        SET authorization_data=jsonb_set(

          authorization_data,

          '{profile,accountBlocked}',

          'true'::jsonb

        )

        WHERE uid=$1

      `, [uid])).rowCount,

      1

    );

    assert.deepEqual(

      await readAgents(writer),

      []

    );

    pass("ACTUAL_SQL_BLOCKED_AGENT_HIDDEN");


    /* Restore within the same transaction. */

    assert.equal(

      (await writer.query(`

        UPDATE lsp_accounts.credentials

        SET authorization_data=jsonb_set(

          authorization_data,

          '{profile,accountBlocked}',

          'false'::jsonb

        )

        WHERE uid=$1

      `, [uid])).rowCount,

      1

    );

    assert.equal(

      (await readAgents(writer)).length,

      1

    );

    pass("ACTUAL_SQL_UNBLOCKED_AGENT_VISIBLE");

  } finally {

    const rollback =

      await writer.query("ROLLBACK");

    assert.equal(

      rollback.command,

      "ROLLBACK"

    );

  }

  assert.deepEqual(

    await h.snapshot(observer),

    ctx.old

  );

  assert.deepEqual(

    await accountState(observer),

    before

  );

  assert.deepEqual(

    await readAgents(observer),

    []

  );

  pass("AGENT_FIXTURE_ROLLBACK_VERIFIED");

}


/* ==========================================
   RESTRICTED ADMIN TOPUP REPOSITORY
========================================== */

function makeRepository({

  writer,

  src,

  ctx,

  verifyLock

}) {

  const core = src.helpers.loadCore(

    src.runtime

  );

  const { c, admin } = ctx;

  let task = null;
  let busy = false;
  let poisoned = false;

  const entries = [

    {

      uid: c,

      asset: "coins",

      delta: "100",

      balanceBefore: "20",

      balanceAfter: "120",

      revision: "3"

    },

    {

      uid: c,

      asset: "coin_deposit",

      delta: "100",

      balanceBefore: "20",

      balanceAfter: "120",

      revision: "4"

    }

  ];

  const pool = {

    async connect() {

      await verifyLock();

      assert.ok(!busy && !poisoned && task);

      busy = true;

      let active = false;

      let operation = null;

      const updates = new Set();
      const ledger = new Set();

      return {

        async query(sql, params = []) {

          const q = norm(sql);

          if (q === "ROLLBACK") {

            const r = await writer.query(q);

            active = false;

            console.log("[ADMIN TOPUP SQL] ROLLBACK");

            return r;

          }

          await verifyLock();

          if (

            q ===
              "BEGIN ISOLATION LEVEL READ COMMITTED"

          ) {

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

          if (q === "COMMIT") {

            if (operation) {

              assert.equal(task.allowCommit, true);

              assert.equal(task.requestId, IDS.credit);

              assert.equal(updates.size, 2);
              assert.equal(ledger.size, 2);

            } else {

              assert.equal(updates.size, 0);
              assert.equal(ledger.size, 0);

            }

            const r = await writer.query(q);

            assert.equal(r.command, "COMMIT");

            active = false;

            if (operation) {

              commits.push("topup.admin");

              console.log(

                "[ADMIN TOPUP SQL] COMMIT topup.admin"

              );

            } else {

              console.log(

                "[ADMIN TOPUP SQL] COMMIT read_or_replay"

              );

            }

            return r;

          }

          assert.ok(

            src.allowed.has(q),

            "UNAPPROVED_ADMIN_TOPUP_SQL"

          );


          /* Exact transaction identity query. */

          if (q.startsWith("SELECT current_database()")) {

            assert.deepEqual(params, []);

          }


          /* Only two account lifecycle locks. */

          else if (q.startsWith("SELECT pg_advisory_xact_lock(")) {

            assert.equal(params.length, 1);

            if (q.includes("'lsp-account-lifecycle:'")) {

              assert.ok(

                [admin, c].includes(params[0])

              );

            } else {

              assert.equal(

                params[0],

                JSON.stringify([

                  "topup:admin",

                  task.requestId

                ])

              );

            }

          }


          /* Exact request idempotency lookup. */

          else if (

            q.startsWith("SELECT payload_sha256, receipt")

          ) {

            assert.deepEqual(params, [

              "topup:admin",

              task.requestId

            ]);

          }


          /* Only synthetic C can be credited. */

          else if (

            q.startsWith("SELECT uid, coins::text")

          ) {

            assert.deepEqual(params, [[c]]);

          }


          /* Immutable operation receipt. */

          else if (

            q.startsWith(
              "INSERT INTO lsp_runtime.operations"
            )

          ) {

            assert.equal(operation, null);

            assert.equal(params.length, 6);

            const receipt = JSON.parse(params[5]);

            assert.equal(params[1], "topup:admin");

            assert.equal(params[2], task.requestId);

            assert.equal(params[3], "topup.admin");

            assert.equal(

              params[4],

              hash(JSON.stringify([

                "topup.admin",

                admin,

                c,

                task.requestId,

                "100",

                "LAB_ONLY_V22_ADMIN_TOPUP"

              ]))

            );

            assert.equal(

              receipt.operationId,

              params[0]

            );

            assert.equal(receipt.actorUid, admin);

            assert.equal(receipt.targetUid, c);

            assert.equal(

              receipt.requestId,

              task.requestId

            );

            assert.equal(receipt.amount, "100");

            assert.equal(

              receipt.note,

              "LAB_ONLY_V22_ADMIN_TOPUP"

            );

            assert.equal(receipt.status, "credited");

            assert.equal(

              receipt.operationType,

              "topup.admin"

            );

            assert.deepEqual(

              receipt.entries,

              entries

            );

            operation = receipt;

          }


          /* Restrict wallet mutation parameters. */

          else if (

            q.startsWith("UPDATE lsp_runtime.wallets")

          ) {

            assert.ok(operation);

            const asset =

              q.startsWith(

                "UPDATE lsp_runtime.wallets SET coins ="

              )

                ? "coins"

                : "coin_deposit";

            const e = entries.find(

              x => x.asset === asset

            );

            assert.ok(!updates.has(asset));

            assert.deepEqual(

              params.map(String),

              [

                c,

                e.balanceAfter,

                e.revision,

                (BigInt(e.revision) - 1n).toString(),

                e.balanceBefore

              ]

            );

            const r = await writer.query(sql, params);

            assert.equal(r.rowCount, 1);

            updates.add(asset);

            return r;

          }


          /* Restrict ledger insert parameters. */

          else if (

            q.startsWith("INSERT INTO lsp_runtime.ledger")

          ) {

            assert.ok(operation);

            const e = entries.find(

              x => x.asset === params[3]

            );

            assert.ok(e);

            assert.ok(updates.has(e.asset));

            assert.ok(!ledger.has(e.asset));

            assert.deepEqual(

              params.map(String),

              [

                c,

                e.revision,

                operation.operationId,

                e.asset,

                e.delta,

                e.balanceBefore,

                e.balanceAfter

              ]

            );

            const r = await writer.query(sql, params);

            assert.equal(r.rowCount, 1);

            ledger.add(e.asset);

            return r;

          } else {

            throw Error(

              "OUTSIDE_ADMIN_TOPUP_SQL_SCOPE"

            );

          }

          return writer.query(sql, params);

        },

        release(discard = false) {

          if (discard || active) {

            poisoned = true;

          }

          busy = false;

        }

      };

    }

  };

  const repo = core.createRepositoryCore(pool, {

    requireTransferAuthorization: true,

    requireAdminAuthorization: true,

    requireLiveGiftAuthorization: true,

    validateUid(uid) {

      assert.equal(uid, c);

    },

    validateActor(uid) {

      assert.equal(uid, admin);

    },

    run(work) {

      assert.ok(task);

      return core.runTransaction(

        pool,

        work,

        {

          database: DB,

          username: USER,

          readOnly: false

        }

      );

    }

  });

  return async function execute(

    requestId,

    authorize,

    {

      amount = "100",

      allowCommit = false

    } = {}

  ) {

    assert.ok(!task && !busy && !poisoned);

    assert.ok(

      Object.values(IDS).includes(requestId)

    );

    task = { requestId, allowCommit };

    try {

      return await repo.creditAdminTopup({

        actorUid: admin,

        targetUid: c,

        requestId,

        amount,

        note: "LAB_ONLY_V22_ADMIN_TOPUP",

        assertAuthorized: authorize

      });

    } finally {

      task = null;

    }

  };

}


/* ==========================================
   REAL POSTGRESQL INTEGRATION
========================================== */

async function run(src) {

  const h = src.helpers;

  h.guard(src.previous);

  assert.equal(

    process.env.LSP_RUNTIME_WRITER_PASSWORD,

    undefined

  );

  const url = src.previous.validateUrl(

    process.env.RESTORE_URL

  );

  const { Client } = require("pg");

  const options = {

    connectionString: url,

    ssl: { rejectUnauthorized: false },

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout: 30000,

    application_name: "LSP-V22-Admin-Topup-Lab"

  };

  const observer = new Client(options);

  const writer = new Client(options);

  let poisoned = false;

  observer.on("error", () => {

    poisoned = true;

  });

  writer.on("error", () => {

    poisoned = true;

  });

  try {

    await observer.connect();

    await h.verifyConnection(observer);

    await observer.query(

      "SET default_transaction_read_only=on"

    );

    const lock = await observer.query(

      `SELECT

        pg_try_advisory_lock($1::bigint) AS locked,

        pg_backend_pid() AS pid`,

      [LOCK]

    );

    assert.equal(lock.rows[0].locked, true);

    const pid = lock.rows[0].pid;

    assert.equal(

      (await observer.query(`

        SELECT count(*)::int AS n

        FROM pg_stat_activity

        WHERE datname=current_database()

        AND backend_type='client backend'

        AND pid<>pg_backend_pid()

      `)).rows[0].n,

      0,

      "OTHER_LAB_CONNECTIONS"

    );

    pass("ISOLATED_DATABASE_AND_EXCLUSIVE_LOCK");

    assert.equal(

      (await observer.query(`

        SELECT count(*)::int AS n

        FROM pg_class c

        JOIN pg_namespace n

          ON n.oid=c.relnamespace

        WHERE left(n.nspname,4)='lsp_'

          AND c.relkind='r'

      `)).rows[0].n,

      28

    );

    assert.equal(

      (await observer.query(`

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

      `)).rows[0].n,

      0

    );

    pass("MANIFEST_V10_AND_PRIVATE_DATABASE");

    const ctx = await baseline(observer, h);

    pass("COMPLETED_PAYMENT_BASELINE_VERIFIED");

    const originalAccounts =

      await accountState(observer);

    const file =

      "/opt/render/project/data/users.json";

    const jsonBefore =

      h.legacyJsonSnapshot(file);

    const actor = await accountAuth(

      observer, ctx.admin, "admin"

    );

    const target = await accountAuth(

      observer, ctx.c, "user"

    );

    assert.ok(actor?.auth_version);

    assert.ok(target?.auth_version);

    async function authorized() {

      return (

        !poisoned &&

        JSON.stringify(

          await accountAuth(

            observer, ctx.admin, "admin"

          )

        ) === JSON.stringify(actor) &&

        JSON.stringify(

          await accountAuth(

            observer, ctx.c, "user"

          )

        ) === JSON.stringify(target)

      );

    }

    assert.equal(await authorized(), true);

    pass("SYNTHETIC_ADMIN_AND_TARGET_AUTHORIZED");

    await writer.connect();

    await h.verifyConnection(writer);

    async function verifyLock() {

      h.guard(src.previous);

      assert.equal(poisoned, false);

      const r = await observer.query(`

        SELECT count(*)::int AS n

        FROM pg_locks

        WHERE locktype='advisory'

        AND classid=0::oid

        AND objid=$1::oid

        AND objsubid=1

        AND mode='ExclusiveLock'

        AND granted

        AND pid=$2::int

      `, [LOCK, pid]);

      assert.equal(r.rows[0].n, 1);

    }

    await verifyLock();


    /* Agent SQL integration: rollback only. */

    await agentTest(

      writer, observer, src, ctx

    );


    /* Real Admin Top-up Repository. */

    const execute = makeRepository({

      writer,

      src,

      ctx,

      verifyLock

    });


    /* Denied before operation mutation. */

    await assert.rejects(

      () => execute(

        IDS.rollback,

        async () => false

      ),

      { code: "ADMIN_AUTHORIZATION_CHANGED" }

    );

    assert.deepEqual(

      await h.snapshot(observer),

      ctx.old

    );

    pass("UNAUTHORIZED_TOPUP_NO_MUTATION");


    /* Revoke authorization at final check. */

    let authCalls = 0;

    await assert.rejects(

      () => execute(

        IDS.rollback,

        async () => {

          authCalls++;

          return authCalls === 1 &&

            await authorized();

        }

      ),

      { code: "ADMIN_AUTHORIZATION_CHANGED" }

    );

    assert.equal(authCalls, 2);

    assert.deepEqual(

      await h.snapshot(observer),

      ctx.old

    );

    assert.deepEqual(commits, []);

    pass("ADMIN_AUTH_CHANGED_REAL_SQL_ROLLBACK");


    /* One real financial mutation COMMIT. */

    const credit = await execute(

      IDS.credit,

      authorized,

      { allowCommit: true }

    );

    assert.equal(credit.reused, false);

    assert.equal(

      credit.receipt.operationType,

      "topup.admin"

    );

    const paid = await h.snapshot(observer);

    assert.equal(paid.wallets.length, 4);
    assert.equal(paid.ops.length, 21);
    assert.equal(paid.ledger.length, 21);
    assert.equal(paid.holds.length, 5);

    wallet(paid, ctx.c, [120,0,0,120,4]);

    assert.deepEqual(

      paid.wallets.filter(x => x.uid !== ctx.c),

      ctx.old.wallets.filter(x => x.uid !== ctx.c)

    );

    h.preserve(ctx.old, paid);

    h.reconcile(paid);

    pass("ADMIN_TOPUP_REAL_COMMIT_AND_READBACK");


    /* Same request: immutable receipt replay. */

    const replay = await execute(

      IDS.credit,

      authorized

    );

    assert.equal(replay.reused, true);

    assert.deepEqual(

      replay.receipt,

      credit.receipt

    );

    assert.deepEqual(

      await h.snapshot(observer),

      paid

    );

    pass("ADMIN_TOPUP_REPLAY_NO_SECOND_CREDIT");


    /* Changed payload on the same request. */

    await assert.rejects(

      () => execute(

        IDS.credit,

        authorized,

        { amount: "101" }

      ),

      { code: "REQUEST_PAYLOAD_CONFLICT" }

    );

    assert.deepEqual(

      await h.snapshot(observer),

      paid

    );

    pass("ADMIN_TOPUP_PAYLOAD_CONFLICT_DENIED");


    /* Existing receipt is not authorization. */

    let replayAuth = 0;

    await assert.rejects(

      () => execute(

        IDS.credit,

        async () => {

          replayAuth++;

          return replayAuth === 1 &&

            await authorized();

        }

      ),

      { code: "ADMIN_AUTHORIZATION_CHANGED" }

    );

    assert.equal(replayAuth, 2);

    assert.deepEqual(

      await h.snapshot(observer),

      paid

    );

    pass("ADMIN_REPLAY_REAUTHORIZATION_REAL_SQL");


    /* Final independent reconciliation. */

    assert.deepEqual(

      await accountState(observer),

      originalAccounts

    );

    assert.deepEqual(

      h.legacyJsonSnapshot(file),

      jsonBefore

    );

    assert.deepEqual(paid.holds, ctx.old.holds);

    assert.deepEqual(commits, ["topup.admin"]);

    h.preserve(ctx.old, paid);

    h.reconcile(paid);

    pass("OLD_ACCOUNTS_JSON_AND_HISTORY_PRESERVED");

    console.log(

      "\n[ADMIN TOPUP REPOSITORY REPORT]",

      JSON.stringify({

        version: VERSION,

        checksPassed: checks.length,

        financialDatabase: DB,

        accounts: 4,

        operations: 21,

        ledger: 21,

        holds: 5,

        paymentOrders: 3,

        paymentCredits: 3,

        adminTopupOperations: 1,

        syntheticCoins: 120,

        syntheticDeposit: 120,

        syntheticRevision: 4,

        realMutationCommits: commits.length,

        duplicateMutationCommits: 0,

        agentActualSqlVerified: true,

        agentFixtureRolledBack: true,

        adminTopupRepositoryVerified: true,

        actualHttpAdminTopupVerified: false,

        productionCutover: false,

        status:

          "PASS_ADMIN_TOPUP_REPOSITORY_AND_AGENT_SQL"

      }, null, 2)

    );

  } finally {

    await writer.end().catch(() => {});

    await observer.end().catch(() => {});

  }

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--run"].includes(mode)

  );

  const src = sources();

  if (mode === "--check") {

    console.log(

      "[ADMIN TOPUP REPOSITORY PREFLIGHT]",

      JSON.stringify({

        version: VERSION,

        checksPassed: checks.length,

        sqlTemplates: src.allowed.size,

        writeTemplates: 4,

        databaseConnected: false,

        mutationCommits: 0,

        productionCutover: false,

        status:

          "PASS_ADMIN_TOPUP_REPOSITORY_PREFLIGHT"

      }, null, 2)

    );

    return;

  }

  await run(src);

}

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[ADMIN TOPUP REPOSITORY FAIL]",

      error.code || error.name,

      error.message

    );

    console.error(

      "[CONFIRMED MUTATION COMMITS]",

      commits.length

    );

    process.exitCode = 1;

  });

}
