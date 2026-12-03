
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.5B.3B.2

   ACTUAL HTTP PAYMENT CREATE & CREDIT
   REAL POSTGRESQL COMMIT
   SYNTHETIC ACCOUNT ONLY

   NO EXTERNAL PAYMENT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.5B.3B.2";

const SELF =
  "./lsp-render-payment-http-create-credit-lab";

const PREV =
  "lsp-render-payment-http-replay-lab.js";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const PIN = Object.freeze({

  replay:
    "2b0a32105d4745e441f69fc1ddf575f348d57019204a2f86004287b9715af949",

  account:
    "2fed01effbc86a0290e44f6c1c7397294b1d80d27e0e82ee520625183c58f6a0",

  application:
    "c17b006b6eab498beac6a9d58dc5c6e440902aa9916642dc396b5ec75b5eb129",

  runtime:
    "d45e1143a2e4a695ed8690d0387e817d63c56d35cf77f1792f5e2b5e39db0810",

  boot:
    "eba7a7cc8cdd8651d9ae9dc81f071e6536fa95112b08e5c33c520f8401a45b32"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

const validInvoice = x =>
  typeof x === "string" &&
  /^LSP[A-F0-9]{20}$/.test(x);

const providerId = uid =>
  "LAB-V22-HTTP-" +
  hash(uid).slice(0, 24).toUpperCase();

const preflight = require(
  "./lsp-render-payment-http-create-credit-preflight"
);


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

function section(s, a, b, replacement) {

  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(a, i + a.length) < 0,
    "SECTION_MISMATCH:" + a
  );

  return s.slice(0, i) +
    replacement +
    s.slice(j);

}

function compile(file, code, extra = {}) {

  const filename = path.join(__dirname, file);

  const m = new Module(filename, module);

  m.filename = filename;
  m.paths = module.paths.slice();

  Object.assign(m, extra);

  m._compile(code, filename);
  m.loaded = true;

  return m.exports;

}


/* ==========================================
   RESTRICT ACCOUNT WRITER

   Only actual login issue_device.
   Registration is performed by parent.
========================================== */

function restrictAccount(s) {

  return once(

    s,

    "              const r =\n                await writer.query(text, params);",

    `              assert.equal(
                q,
                authSql,
                "PAYMENT_LAB_REGISTRATION_OUTSIDE_PARENT"
              );

              assert.equal(
                next,
                "issue_device",
                "PAYMENT_LAB_AUTH_MUTATION_DENIED"
              );

              const r =
                await writer.query(text, params);`

  );

}


/* ==========================================
   PROTECTED OLD ACCOUNT RECORDS
========================================== */

async function protectedAccounts(db, ids) {

  assert.equal(ids.length, 3);
  assert.ok(ids.every(validUid));

  const result = {};

  for (const table of [

    "lsp_accounts.credentials",
    "lsp_accounts.profiles",
    "lsp_accounts.trusted_devices"

  ]) {

    const rows = await db.query(`

      SELECT to_jsonb(t) AS item

      FROM ${table} t

      WHERE uid = ANY($1::text[])

      ORDER BY to_jsonb(t)::text

    `, [ids]);

    result[table] = hash(
      JSON.stringify(rows.rows)
    );

  }

  return result;

}

function checkWallet(s, uid, coins, deposit, revision) {

  const w = s.wallets.find(x => x.uid === uid);

  assert.ok(w, "SYNTHETIC_WALLET_MISSING");

  assert.deepEqual(

    [
      w.coins,
      w.coin_received,
      w.coin_sent,
      w.coin_deposit,
      w.revision
    ].map(String),

    [coins, 0, 0, deposit, revision].map(String)

  );

  assert.equal(String(w.opening_coins), "0");
  assert.equal(String(w.opening_received), "0");

}

function preserveHistory(old, now, uid) {

  assert.deepEqual(

    now.wallets.filter(x => x.uid !== uid),

    old.wallets,

    "OLD_WALLETS_CHANGED"

  );

  for (const [table, key] of [

    ["ops", x => x.operation_id],

    ["ledger", x => x.uid + ":" + x.revision],

    ["holds", x => x.hold_id]

  ]) {

    for (const row of old[table]) {

      assert.deepEqual(

        now[table].find(x => key(x) === key(row)),

        row,

        "OLD_HISTORY_CHANGED:" + table

      );

    }

  }

}


/* ==========================================
   REGISTER ONE NEW SYNTHETIC ACCOUNT

   Existing parent advisory lock retained.
   No direct wallet mutation.
========================================== */

async function registerFixture(ctx, uid) {

  const db = ctx.db;

  assert.ok(validUid(uid));

  const ids = [
    ctx.a,
    ctx.b,
    ctx.admin
  ];

  assert.ok(!ids.includes(uid));

  const protectedBefore =
    await protectedAccounts(db, ids);

  for (const [signature, sha] of [

    [
      "lsp_accounts.register_account_v1(text,text,text,text)",
      "01b4ab8d08754f092c013e1a78c77cae58fb86b2c71c7abdddb429e2b2c9cd06"
    ],

    [
      "lsp_accounts.mutate_auth_v1(text,text,text,text,text,text,text)",
      "83c1ece2bb272187465f52cab69bd0090350e349bc5fd9acc30f544189b6a390"
    ]

  ]) {

    const r = await db.query(

      "SELECT pg_get_functiondef(to_regprocedure($1)) AS def",

      [signature]

    );

    assert.ok(r.rows[0]?.def);

    assert.equal(
      hash(r.rows[0].def),
      sha,
      "ACCOUNT_SQL_FUNCTION_CHANGED"
    );

  }

  const bcrypt = require("bcrypt");

  const password = secret();
  const code = secret();

  /*
    Parent observer normally remains read-only.

    Explicitly permit exactly one registration
    transaction, then return to read-only mode.
  */

  await db.query("BEGIN READ WRITE");

  try {

    await db.query(
      "SET LOCAL synchronous_commit = on"
    );

    const r = await db.query(

      `SELECT lsp_accounts.register_account_v1(
        $1::text,
        $2::text,
        $3::text,
        $4::text
      ) AS result`,

      [

        uid,

        await bcrypt.hash(password, 10),

        await bcrypt.hash(code, 10),

        hash(secret())

      ]

    );

    assert.equal(r.rows[0]?.result?.ok, true);
    assert.equal(r.rows[0].result.uid, uid);

    const role = await db.query(`

      SELECT
        authorization_data->'account'->>'role'
          AS role

      FROM lsp_accounts.credentials

      WHERE uid = $1

    `, [uid]);

    assert.equal(role.rowCount, 1);
    assert.equal(role.rows[0].role, "user");

    const beforeCommit = await ctx.snapshot(db);

    assert.equal(beforeCommit.wallets.length, 4);

    checkWallet(beforeCommit, uid, 0, 0, 0);

    preserveHistory(ctx.old, beforeCommit, uid);

    assert.deepEqual(beforeCommit.ops, ctx.old.ops);
    assert.deepEqual(beforeCommit.ledger, ctx.old.ledger);
    assert.deepEqual(beforeCommit.holds, ctx.old.holds);

    assert.deepEqual(

      await protectedAccounts(db, ids),

      protectedBefore

    );

  } catch (error) {

    await db.query("ROLLBACK").catch(() => {});

    throw error;

  }

  /*
    Do not blindly retry if COMMIT outcome
    becomes unknown.
  */

  let committed;

  try {

    committed = await db.query("COMMIT");

  } catch {

    throw Error("REGISTRATION_COMMIT_OUTCOME_UNKNOWN");

  }

  assert.equal(committed.command, "COMMIT");

  const readOnly = await db.query(
    "SHOW default_transaction_read_only"
  );

  assert.equal(
    readOnly.rows[0].default_transaction_read_only,
    "on"
  );

  const registered = await ctx.snapshot(db);

  checkWallet(registered, uid, 0, 0, 0);

  preserveHistory(ctx.old, registered, uid);

  ctx.reconcile(registered);

  console.log(
    "[PAYMENT FIXTURE SQL] COMMIT register"
  );

  console.log(
    "[CHECK] NEW_SYNTHETIC_ACCOUNT_REGISTERED PASS"
  );

  return {

    ...ctx,

    uid,

    password,

    code,

    registered,

    protectedBefore,

    protectedIds: ids

  };

}


/* ==========================================
   PAYMENT-ONLY REAL SQL ADAPTER
========================================== */

async function installRuntime({

  makeClient,
  h,
  verifyParentLock,
  guard,
  uid,
  runtimeSource,
  querySets

}) {

  guard();

  assert.ok(validUid(uid));

  assert.equal(uid, process.env.LAB_SQL_UID);

  assert.equal(
    process.env.SEPAY_PG_MERCHANT_ID,
    "LAB_ONLY"
  );

  assert.equal(
    hash(runtimeSource),
    PIN.runtime
  );

  const conn = makeClient(process.env.LAB_SQL_URL);

  let poisoned = false;
  let closed = false;

  conn.on("error", () => {
    poisoned = true;
  });

  await conn.connect();

  try {

    await h.verifyConnection(conn);
    await verifyParentLock();

  } catch (error) {

    await conn.end().catch(() => {});

    throw error;

  }

  const allowed =
    preflight.paymentQueries(runtimeSource);

  assert.equal(allowed.size, 12);

  assert.deepEqual(

    [...querySets.write].sort(),

    [...allowed].sort()

  );


  /* Existing invoice read scope only. */

  const previous = await conn.query(`

    SELECT request_id AS invoice

    FROM lsp_runtime.operations

    WHERE operation_type = 'payment.order.create'

    ORDER BY request_id

  `);

  assert.equal(previous.rowCount, 2);

  const oldInvoices = new Set(

    previous.rows.map(x => x.invoice)

  );

  assert.ok(
    [...oldInvoices].every(validInvoice)
  );

  let newInvoice = null;
  let createAttempted = false;

  let task = null;

  let queue = Promise.resolve();


  /* ======================================
     EXACT PARAMETER SCOPE
  ====================================== */

  function verifyRead(q, params) {

    assert.ok(task);

    if (q.startsWith("SELECT current_database()")) {

      assert.deepEqual(params, []);

      return;

    }

    if (q.startsWith("SELECT pg_advisory_xact_lock(")) {

      assert.notEqual(task.kind, "read");

      const keys = [

        "lsp-account-lifecycle:" + uid,

        JSON.stringify([

          task.kind === "create"

            ? "payment:sepay:order"

            : "payment:sepay:credit",

          task.invoice

        ])

      ];

      if (task.kind === "credit") {

        keys.push(JSON.stringify([

          "sepay-provider-transaction",

          providerId(uid)

        ]));

      }

      assert.equal(params.length, 1);

      assert.ok(keys.includes(params[0]));

      return;

    }

    if (q.startsWith("SELECT payload_sha256, receipt")) {

      assert.notEqual(task.kind, "read");

      assert.deepEqual(params, [

        task.kind === "create"

          ? "payment:sepay:order"

          : "payment:sepay:credit",

        task.invoice

      ]);

      return;

    }

    if (q.startsWith("SELECT actor_scope, receipt")) {

      assert.equal(task.kind, "read");

      assert.deepEqual(params, [task.invoice]);

      assert.ok(

        oldInvoices.has(task.invoice) ||

        task.invoice === newInvoice

      );

      return;

    }

    if (q.startsWith("SELECT receipt FROM")) {

      assert.equal(task.kind, "credit");

      assert.deepEqual(params, [newInvoice]);

      return;

    }

    if (q.startsWith("SELECT request_id FROM")) {

      assert.equal(task.kind, "credit");

      assert.deepEqual(params, [providerId(uid)]);

      return;

    }

    if (q.startsWith("SELECT uid, coins::text")) {

      if (/\bFOR UPDATE\b/.test(q)) {

        assert.notEqual(task.kind, "read");

        assert.deepEqual(params, [[uid]]);

      } else {

        assert.equal(task.kind, "read");

        assert.deepEqual(params, [uid]);

      }

      return;

    }

    throw Error("PAYMENT_READ_PARAMETERS_NOT_APPROVED");

  }


  /* ======================================
     ACTUAL TRANSACTION CONNECTION
  ====================================== */

  const pool = {

    async connect() {

      guard();

      assert.ok(!poisoned && !closed);
      assert.ok(task);

      let active = false;
      let released = false;

      let operation = null;

      const updates = new Set();
      const ledger = new Set();

      return {

        async query(text, params = []) {

          assert.equal(released, false);

          const q = norm(text);

          if (q === "ROLLBACK") {

            const r = await conn.query(q);

            active = false;

            console.log("[FIN SQL] ROLLBACK");

            return r;

          }

          guard();

          assert.ok(!poisoned && !closed);

          if (

            q === "BEGIN ISOLATION LEVEL READ COMMITTED" ||

            q === "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

          ) {

            assert.equal(active, false);

            assert.equal(

              q.endsWith("READ ONLY"),

              task.kind === "read"

            );

            await verifyParentLock();

            await h.verifyConnection(conn);

            const r = await conn.query(text);

            active = true;

            return r;

          }

          assert.equal(active, true);

          if (q === "SET LOCAL synchronous_commit = on") {

            assert.deepEqual(params, []);

            return conn.query(text);

          }

          if (q === "COMMIT") {

            await verifyParentLock();

            if (task.kind === "create") {

              assert.equal(
                operation?.type,
                "payment.order.create"
              );

            }

            if (

              operation?.type === "payment.sepay.credit"

            ) {

              assert.equal(updates.size, 2);
              assert.equal(ledger.size, 2);

            } else {

              assert.equal(updates.size, 0);
              assert.equal(ledger.size, 0);

            }

            const r = await conn.query(q);

            assert.equal(r.command, "COMMIT");

            active = false;

            console.log(

              "[FIN SQL] COMMIT",

              operation?.type || "read_or_replay"

            );

            return r;

          }

          assert.ok(

            allowed.has(q),

            "UNAPPROVED_PAYMENT_SQL"

          );

          if (q.startsWith("SELECT ")) {

            verifyRead(q, params);

            return conn.query(text, params);

          }

          assert.notEqual(task.kind, "read");

          if (q.startsWith(
            "INSERT INTO lsp_runtime.operations"
          )) {

            assert.equal(operation, null);

            const receipt = JSON.parse(params[5]);

            const type =

              task.kind === "create"

                ? "payment.order.create"

                : "payment.sepay.credit";

            const scope =

              task.kind === "create"

                ? "payment:sepay:order"

                : "payment:sepay:credit";

            assert.equal(params[1], scope);
            assert.equal(params[2], task.invoice);
            assert.equal(params[3], type);

            assert.equal(receipt.operationId, params[0]);

            assert.equal(receipt.uid, uid);
            assert.equal(receipt.invoice, task.invoice);
            assert.equal(receipt.amountVnd, 10000);
            assert.equal(receipt.diamonds, 20);

            if (task.kind === "create") {

              assert.equal(receipt.packageId, "p1");
              assert.equal(receipt.method, "CARD");
              assert.equal(receipt.mode, "production");
              assert.equal(receipt.status, "pending");

              assert.deepEqual(receipt.entries, []);

            } else {

              assert.equal(receipt.status, "paid");

              assert.equal(
                receipt.providerTransactionId,
                providerId(uid)
              );

              assert.deepEqual(

                receipt.entries,

                [

                  {
                    uid,
                    asset: "coins",
                    delta: "20",
                    balanceBefore: "0",
                    balanceAfter: "20",
                    revision: "1"
                  },

                  {
                    uid,
                    asset: "coin_deposit",
                    delta: "20",
                    balanceBefore: "0",
                    balanceAfter: "20",
                    revision: "2"
                  }

                ]

              );

            }

            operation = { type, receipt };

            return conn.query(text, params);

          }

          assert.equal(

            operation?.type,

            "payment.sepay.credit"

          );

          if (q.startsWith("UPDATE lsp_runtime.wallets")) {

            const asset =

              q.startsWith(
                "UPDATE lsp_runtime.wallets SET coins ="
              )

                ? "coins"

                : "coin_deposit";

            const entry =
              operation.receipt.entries.find(
                x => x.asset === asset
              );

            assert.ok(entry);

            assert.ok(!updates.has(asset));

            assert.deepEqual(

              params.map(String),

              [

                uid,

                entry.balanceAfter,

                entry.revision,

                (BigInt(entry.revision) - 1n).toString(),

                entry.balanceBefore

              ]

            );

            const r = await conn.query(text, params);

            assert.equal(r.rowCount, 1);

            updates.add(asset);

            return r;

          }

          if (q.startsWith("INSERT INTO lsp_runtime.ledger")) {

            const asset = params[3];

            const entry =
              operation.receipt.entries.find(
                x => x.asset === asset
              );

            assert.ok(entry);
            assert.ok(updates.has(asset));
            assert.ok(!ledger.has(asset));

            assert.deepEqual(

              params.map(String),

              [

                uid,

                entry.revision,

                operation.receipt.operationId,

                entry.asset,

                entry.delta,

                entry.balanceBefore,

                entry.balanceAfter

              ]

            );

            const r = await conn.query(text, params);

            assert.equal(r.rowCount, 1);

            ledger.add(asset);

            return r;

          }

          throw Error("OUTSIDE_PAYMENT_WRITE_SCOPE");

        },

        release(discard = false) {

          released = true;

          if (discard || active) {

            poisoned = true;

          }

        }

      };

    }

  };


  /* ======================================
     ACTUAL VERIFIED TRANSACTION ENGINE
  ====================================== */

  const core = compile(

    "lsp-runtime-transaction.js",

    runtimeSource

  );

  const repo = core.createRepositoryCore(pool, {

    requireTransferAuthorization: true,

    requireAdminAuthorization: true,

    requireLiveGiftAuthorization: true,

    validateUid(value) {

      assert.equal(
        value,
        uid,
        "FOREIGN_PAYMENT_UID"
      );

    },

    validateActor() {

      throw Error("ADMIN_OUTSIDE_PAYMENT_SCOPE");

    },

    run(work) {

      assert.ok(task);

      return core.runTransaction(

        pool,

        work,

        {

          database: DB,

          username: USER,

          readOnly: task.kind === "read"

        }

      );

    }

  });


  /* Serialize repository calls on the
     single approved writer connection. */

  function execute(next, work) {

    const result = queue.then(async () => {

      guard();

      assert.ok(!closed && !poisoned);

      assert.equal(task, null);

      task = next;

      try {

        return await work();

      } finally {

        task = null;

      }

    });

    queue = result.catch(() => {});

    return result;

  }

  const deny = async () => {

    throw Error("OUTSIDE_PAYMENT_LAB_SCOPE");

  };

  const repository = Object.freeze({

    getWallet(value) {

      assert.equal(value, uid);

      return execute(

        { kind: "read" },

        () => repo.getWallet(value)

      );

    },

    getPaymentOrder(invoice) {

      assert.ok(validInvoice(invoice));

      assert.ok(

        oldInvoices.has(invoice) ||

        invoice === newInvoice,

        "INVOICE_OUTSIDE_PAYMENT_LAB"

      );

      return execute(

        { kind: "read", invoice },

        () => repo.getPaymentOrder(invoice)

      );

    },

    createPaymentOrder(input) {

      assert.equal(createAttempted, false);

      assert.equal(input.uid, uid);

      assert.ok(validInvoice(input.invoice));

      assert.ok(!oldInvoices.has(input.invoice));

      assert.equal(input.packageId, "p1");
      assert.equal(input.amountVnd, 10000);
      assert.equal(input.diamonds, 20);
      assert.equal(input.method, "CARD");
      assert.equal(input.mode, "production");

      assert.equal(
        typeof input.assertAuthorized,
        "function"
      );

      createAttempted = true;

      return execute(

        {

          kind: "create",

          invoice: input.invoice

        },

        async () => {

          const result =
            await repo.createPaymentOrder(input);

          assert.equal(result.reused, false);

          newInvoice = result.receipt.invoice;

          assert.equal(newInvoice, input.invoice);

          return result;

        }

      );

    },

    creditPaymentOrder(input) {

      assert.ok(newInvoice);

      assert.equal(input.invoice, newInvoice);

      assert.equal(input.paidAmountVnd, 10000);

      assert.equal(

        input.providerTransactionId,

        providerId(uid)

      );

      assert.equal(
        typeof input.assertAuthorized,
        "function"
      );

      return execute(

        {

          kind: "credit",

          invoice: newInvoice

        },

        () => repo.creditPaymentOrder(input)

      );

    },

    convertDiamonds: deny,
    requestWithdrawal: deny,
    findWithdrawal: deny,
    requestTransfer: deny,
    findTransfer: deny,
    decideTransfer: deny,
    decideWithdrawal: deny,
    updateWithdrawalMeta: deny,
    listTransfers: deny,

    async close() {

      await queue;

      if (!closed) {

        closed = true;

        await conn.end();

      }

    }

  });

  console.log(
    "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"
  );

  console.log(
    "[CHECK] PAYMENT_UID_AND_INVOICE_SCOPE_READY PASS"
  );

  return Object.freeze({ repository });

}


/* ==========================================
   ACTUAL HTTP CREATE & CREDIT SCENARIO
========================================== */

async function runTests(ctx, {

  baseUrl,
  origin,
  ipnSecret,
  pass

}) {

  assert.equal(new URL(baseUrl).hostname, "127.0.0.1");

  assert.ok(ipnSecret.length >= 32);

  const db = ctx.db;
  const uid = ctx.uid;

  const file =
    "/opt/render/project/data/users.json";

  const before = fs.readFileSync(file);

  const stat = fs.statSync(
    file, { bigint: true }
  );

  let cookie = null;

  async function http(

    route,

    body = null,

    { auth = true, ipn = null } = {}

  ) {

    const url = new URL(route, baseUrl);

    assert.equal(
      url.origin,
      new URL(baseUrl).origin
    );

    const response = await fetch(url, {

      method: body === null ? "GET" : "POST",

      redirect: "manual",

      signal: AbortSignal.timeout(10000),

      headers: {

        Origin: origin,

        ...(auth && cookie
          ? { Cookie: cookie }
          : {}),

        ...(body !== null
          ? { "Content-Type": "application/json" }
          : {}),

        ...(ipn !== null
          ? { "x-secret-key": ipn }
          : {})

      },

      ...(body !== null

        ? { body: JSON.stringify(body) }

        : {})

    });

    const raw = await response.text();

    let data = null;

    try {

      data = JSON.parse(raw);

    } catch {}

    return {

      status: response.status,

      data,

      cookies: response.headers.getSetCookie(),

      location: response.headers.get("location")

    };

  }

  async function unchanged(expected) {

    assert.deepEqual(

      await ctx.snapshot(db),

      expected,

      "UNEXPECTED_PAYMENT_MUTATION"

    );

  }

  async function verifyProtected() {

    assert.deepEqual(

      await protectedAccounts(

        db,

        ctx.protectedIds

      ),

      ctx.protectedBefore,

      "OLD_ACCOUNT_RECORDS_CHANGED"

    );

  }


  /* ======================================
     ACTUAL SQL LOGIN
  ====================================== */

  const login = await http(

    "/api/login",

    {

      username: uid,

      password: ctx.password,

      securityCode: ctx.code

    },

    { auth: false }

  );

  assert.equal(login.status, 200);
  assert.equal(login.data?.ok, true);
  assert.equal(login.data.profile.uid, uid);

  cookie = login.cookies.find(

    x => x.startsWith("lsp_spirit_sid=")

  )?.split(";")[0];

  assert.ok(cookie, "REAL_LOGIN_COOKIE_MISSING");

  await unchanged(ctx.registered);

  await verifyProtected();

  pass("ACTUAL_PAYMENT_USER_SQL_LOGIN");


  /* ======================================
     PAYMENT PACKAGE & GUEST GUARDS
  ====================================== */

  const packages = await http(
    "/api/card-topup/packages"
  );

  assert.equal(packages.status, 200);
  assert.equal(packages.data?.enabled, true);

  assert.deepEqual(

    packages.data.packages.find(x => x.id === "p1"),

    {

      id: "p1",

      amountVnd: 10000,

      diamonds: 20

    }

  );

  pass("SYNTHETIC_PAYMENT_PACKAGE_VERIFIED");

  const createRoute =
    "/api/card-topup/create";

  const createBody = {

    packageId: "p1",

    paymentMethod: "CARD"

  };

  const guest = await http(

    createRoute,

    createBody,

    { auth: false }

  );

  assert.equal(guest.status, 401);

  await unchanged(ctx.registered);

  pass("GUEST_PAYMENT_CREATE_DENIED");


  /* ======================================
     ACTUAL PAYMENT CREATE
  ====================================== */

  const created = await http(

    createRoute,

    createBody

  );

  assert.equal(created.status, 200);

  assert.equal(created.data?.ok, true);

  const invoice = created.data.invoice;

  assert.ok(validInvoice(invoice));

  assert.equal(
    typeof created.data.checkoutUrl,
    "string"
  );

  assert.ok(
    created.data.fields &&
    typeof created.data.fields === "object"
  );

  /*
    Never submit checkout fields.
    Never follow the checkout URL.
  */

  const pending = await ctx.snapshot(db);

  assert.equal(pending.wallets.length, 4);
  assert.equal(pending.ops.length, 19);
  assert.equal(pending.ledger.length, 17);
  assert.equal(pending.holds.length, 5);

  preserveHistory(ctx.old, pending, uid);

  checkWallet(pending, uid, 0, 0, 0);

  const order = pending.ops.find(

    x =>

      x.operation_type === "payment.order.create" &&

      x.request_id === invoice

  );

  assert.ok(order);

  assert.equal(order.receipt.uid, uid);
  assert.equal(order.receipt.status, "pending");
  assert.equal(order.receipt.amountVnd, 10000);
  assert.equal(order.receipt.diamonds, 20);

  assert.deepEqual(order.receipt.entries, []);

  ctx.reconcile(pending);

  pass("ACTUAL_HTTP_PAYMENT_ORDER_COMMIT");

  pass("ORDER_CREATION_NO_WALLET_CREDIT");


  /* ======================================
     PAYMENT STATUS OWNERSHIP
  ====================================== */

  const statusRoute =
    "/api/card-topup/status/" + invoice;

  const own = await http(statusRoute);

  assert.equal(own.status, 200);
  assert.equal(own.data?.ok, true);
  assert.equal(own.data.status, "pending");
  assert.equal(own.data.diamonds, 20);
  assert.equal(own.data.amountVnd, 10000);

  pass("OWNER_PAYMENT_STATUS_PENDING");

  assert.equal(

    (await http(

      statusRoute,

      null,

      { auth: false }

    )).status,

    401

  );

  pass("GUEST_PAYMENT_STATUS_DENIED");

  const foreign = await http(

    "/api/card-topup/status/" +

    ctx.payments[0].invoice

  );

  assert.equal(foreign.status, 404);

  assert.equal(foreign.data?.ok, false);

  await unchanged(pending);

  pass("FOREIGN_PAYMENT_STATUS_DENIED");


  /* ======================================
     BROWSER RETURN NEVER CREDITS
  ====================================== */

  const returned = await http(

    "/api/card-topup/return?result=success&invoice=" +

    invoice

  );

  assert.equal(returned.status, 303);

  assert.equal(

    returned.location,

    "/topup.html?payment=success&invoice=" + invoice

  );

  await unchanged(pending);

  pass("PAYMENT_RETURN_NO_PREMATURE_CREDIT");


  /* ======================================
     SYNTHETIC INTERNAL IPN
  ====================================== */

  const ipnRoute =
    "/api/card-topup/ipn";

  function callback() {

    return {

      notification_type: "ORDER_PAID",

      order: {

        order_invoice_number: invoice,

        order_status: "CAPTURED",

        order_currency: "VND",

        order_amount: 10000

      },

      transaction: {

        transaction_id: providerId(uid),

        transaction_status: "APPROVED",

        transaction_type: "PAYMENT",

        transaction_currency: "VND",

        transaction_amount: 10000,

        payment_method: "CARD"

      }

    };

  }

  const badSecret = await http(

    ipnRoute,

    callback(),

    {

      auth: false,

      ipn: "INVALID_LAB_SECRET"

    }

  );

  assert.equal(badSecret.status, 401);

  await unchanged(pending);

  pass("NEW_PAYMENT_INVALID_IPN_SECRET_DENIED");

  const wrong = callback();

  wrong.transaction.transaction_amount = 9999;

  const badAmount = await http(

    ipnRoute,

    wrong,

    {

      auth: false,

      ipn: ipnSecret

    }

  );

  assert.equal(badAmount.status, 422);

  await unchanged(pending);

  pass("NEW_PAYMENT_WRONG_AMOUNT_DENIED");


  /* ======================================
     ACTUAL FINANCIAL CREDIT COMMIT
  ====================================== */

  const credit = await http(

    ipnRoute,

    callback(),

    {

      auth: false,

      ipn: ipnSecret

    }

  );

  assert.equal(credit.status, 200);
  assert.equal(credit.data?.success, true);

  const paid = await ctx.snapshot(db);

  assert.equal(paid.wallets.length, 4);
  assert.equal(paid.ops.length, 20);
  assert.equal(paid.ledger.length, 19);
  assert.equal(paid.holds.length, 5);

  checkWallet(paid, uid, 20, 20, 2);

  preserveHistory(ctx.old, paid, uid);

  assert.deepEqual(paid.holds, ctx.old.holds);

  const receipt = paid.ops.find(

    x =>

      x.operation_type === "payment.sepay.credit" &&

      x.request_id === invoice

  );

  assert.ok(receipt);

  assert.equal(receipt.receipt.uid, uid);

  assert.equal(receipt.receipt.status, "paid");

  assert.equal(

    receipt.receipt.providerTransactionId,

    providerId(uid)

  );

  const newLedger = paid.ledger.filter(
    x => x.uid === uid
  );

  assert.equal(newLedger.length, 2);

  assert.deepEqual(

    newLedger.map(x => [

      x.asset,

      String(x.delta),

      String(x.revision)

    ]),

    [

      ["coins", "20", "1"],

      ["coin_deposit", "20", "2"]

    ]

  );

  ctx.reconcile(paid);

  pass("ACTUAL_HTTP_PAYMENT_CREDIT_COMMIT");

  pass("PAYMENT_WALLET_AND_TWO_LEDGER_ENTRIES");


  /* ======================================
     DUPLICATE HTTP IPN REPLAY
  ====================================== */

  for (let i = 0; i < 2; i++) {

    const replay = await http(

      ipnRoute,

      callback(),

      {

        auth: false,

        ipn: ipnSecret

      }

    );

    assert.equal(replay.status, 200);

    assert.equal(replay.data?.success, true);

    await unchanged(paid);

  }

  pass("DUPLICATE_HTTP_IPN_NO_SECOND_CREDIT");

  const finalStatus = await http(statusRoute);

  assert.equal(finalStatus.status, 200);
  assert.equal(finalStatus.data?.ok, true);
  assert.equal(finalStatus.data.status, "paid");

  pass("OWNER_PAYMENT_STATUS_PAID");


  /* ======================================
     FINAL IMMUTABLE HISTORY CHECK
  ====================================== */

  await verifyProtected();

  await unchanged(paid);

  ctx.reconcile(paid);

  pass("OLD_ACCOUNTS_AND_FINANCIAL_HISTORY_UNCHANGED");

  assert.deepEqual(

    fs.readFileSync(file),

    before

  );

  const after = fs.statSync(
    file, { bigint: true }
  );

  assert.equal(after.mtimeNs, stat.mtimeNs);
  assert.equal(after.ctimeNs, stat.ctimeNs);

  assert.equal(

    fs.existsSync(

      "/opt/render/project/data/lsp_pg_orders.json"

    ),

    false

  );

  pass("PAYMENT_LEGACY_JSON_UNCHANGED");

  console.log(

    "[PAYMENT CREATE CREDIT SQL REPORT]",

    JSON.stringify({

      accounts: 4,

      operations: 20,

      ledger: 19,

      holds: 5,

      paymentOrders: 3,

      paymentCredits: 3,

      registrationCommits: 1,

      authenticationCommits: 1,

      paymentOrderCommits: 1,

      paymentCreditCommits: 1,

      duplicateIpnRequests: 2,

      duplicateIpnMutationCommits: 0,

      externalPayment: false

    })

  );

}


/* ==========================================
   VERIFY CHILD REAL COMMIT COUNTS
========================================== */

function verifyCommits(log) {

  const commits = [

    ...log.matchAll(

      /\[FIN SQL\] COMMIT ([a-z_.]+)/g

    )

  ].map(x => x[1]).filter(

    x => x !== "read_or_replay"

  );

  assert.deepEqual(commits, [

    "payment.order.create",

    "payment.sepay.credit"

  ]);

  const auth = [

    ...log.matchAll(

      /\[ACCOUNT API SQL\] COMMIT ([a-z_]+)/g

    )

  ].map(x => x[1]);

  assert.deepEqual(auth, ["issue_device"]);

  assert.ok(

    log.includes(
      "[CHECK] PAYMENT_UID_AND_INVOICE_SCOPE_READY PASS"
    )

  );

}


/* ==========================================
   EXTEND REPLAY LAB WITHOUT FILE CHANGES
========================================== */

function extendFinancial(s) {

  s = section(

    s,

    "async function installRuntime({",

    "function service() {",

    `async function installRuntime(args) {

  runtimeService = await require(SELF).installRuntime({

    ...args,

    runtimeSource: runtimeSource(),

    querySets: querySets()

  });

}

`

  );

  s = once(

    s,

    "const base = compile(",

    `const originalAccountSource = accountSource;

accountSource = () =>

  require(SELF).restrictAccount(
    originalAccountSource()
  );

const base = compile(`

  );

  return s;

}


function extendBoot(s) {

  s = once(

    s,

    "LSP_ADMIN_ACTOR_UID: accountContext.uid, LAB_SQL_UID: accountContext.uid",

    "LSP_ADMIN_ACTOR_UID: accountContext.admin, LAB_SQL_UID: accountContext.uid"

  );

  s = once(

    s,

    "realFinancialMutationCommitCount: 0,",

    `realFinancialMutationCommitCount: 2,

      registrationCommitCount: 1,`

  );

  s = once(

    s,

    "authenticationCommitCount: 0,",

    "authenticationCommitCount: 1,"

  );

  s = once(

    s,

    "remainingSyntheticAccounts: 3,",

    "remainingSyntheticAccounts: 4,"

  );

  s = once(

    s,

    "actualPaymentCreateVerified:false,",

    `actualPaymentCreateVerified:true,

      actualPaymentCreditVerified:true,`

  );

  s = once(

    s,

    'pass("PAYMENT_REPLAY_NO_MUTATION_COMMITS_VERIFIED");',

    'pass("ACTUAL_PAYMENT_AND_AUTH_COMMITS_VERIFIED");'

  );

  s = once(

    s,

    "[PAYMENT HTTP REPLAY REPORT]",

    "[PAYMENT HTTP CREATE CREDIT REPORT]"

  );

  s = once(

    s,

    "PASS_ACTUAL_PAYMENT_HTTP_REPLAY",

    "PASS_ACTUAL_PAYMENT_HTTP_CREATE_CREDIT"

  );

  return once(

    s,

    'version: "V22.0D.3B.5B.3B.1",',

    `version: "${VERSION}",`

  );

}


/* Export helper functions before compiling
   the previous source chain. */

module.exports = {

  restrictAccount,

  installRuntime

};

const raw = fs.readFileSync(

  path.join(__dirname, PREV)

);

assert.equal(

  hash(raw),

  PIN.replay,

  "PREVIOUS_PAYMENT_REPLAY_SOURCE_CHANGED"

);

let source = raw.toString("utf8");

source = once(

  source,

  'const SELF =\n  "./lsp-render-payment-http-replay-lab";',

  `const SELF = "${SELF}";`

);

source = once(

  source,

  "      verifyCommits\n\n    }\n\n  }\n\n);",

  `      verifyCommits: module.next.verifyCommits,

      ...{

        openParent: async (url,uid,base,verifyBaseline) => {

          const ctx = await openParent(
            url,uid,base,verifyBaseline
          );

          try {

            return await module.next.registerFixture(
              ctx,uid
            );

          } catch (error) {

            await ctx.cleanup();

            throw error;

          }

        },

        queryPatch: module.next.queryPatch,

        extend: s => module.next.extendFinancial(
          extend(s)
        ),

        finalBoot: s => module.next.extendBoot(
          finalBoot(s)
        ),

        runTests: module.next.runTests

      }

    }

  }

);`

);

const end = source.lastIndexOf(

  "if(require.main===module) {"

);

assert.ok(end > 0);

source = source.slice(0, end);

const lab = compile(PREV, source, {

  next: {

    registerFixture,

    queryPatch(q, rt) {

      q.write =
        preflight.paymentQueries(rt);

      assert.equal(q.write.size, 12);

      return q;

    },

    extendFinancial,

    extendBoot,

    runTests,

    verifyCommits

  }

});

Object.assign(module.exports, lab);


/* ==========================================
   SOURCE PREFLIGHT BEFORE BOOT
========================================== */

function checkSources() {

  const previous = require(
    "./lsp-render-payment-http-replay-lab"
  );

  previous.checkSources();

  for (const [name, code] of Object.entries({

    account: previous.accountSource(),

    application: previous.applicationSource(),

    runtime: previous.runtimeSource(),

    boot: previous.bootSource()

  })) {

    assert.equal(hash(code), PIN[name]);

  }

  lab.checkSources();

  const sources = {

    account: lab.accountSource(),

    application: lab.applicationSource(),

    runtime: lab.runtimeSource(),

    boot: lab.bootSource()

  };

  assert.equal(
    hash(sources.application),
    PIN.application
  );

  assert.equal(
    hash(sources.runtime),
    PIN.runtime
  );

  assert.ok(

    sources.account.includes(
      "PAYMENT_LAB_AUTH_MUTATION_DENIED"
    )

  );

  assert.ok(

    sources.boot.includes(
      "PASS_ACTUAL_PAYMENT_HTTP_CREATE_CREDIT"
    )

  );

  for (const [name, code] of Object.entries(sources)) {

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

  const allowed =
    preflight.verifyPaymentQueries(sources.runtime);

  const sets = lab.querySets();

  assert.deepEqual(

    [...sets.write].sort(),

    [...allowed].sort()

  );

  console.log(

    "[CHECK] PAYMENT_CREATE_CREDIT_SQL_SCOPE PASS"

  );

}


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  const mode = process.argv[2];

  if (mode === "--check") {

    checkSources();

    console.log(

      "[PAYMENT CREATE CREDIT BOOT PREFLIGHT]",

      JSON.stringify({

        version: VERSION,

        databaseConnected: false,

        applicationStarted: false,

        productionCutover: false,

        status:
          "PASS_PAYMENT_CREATE_CREDIT_BOOT_PREFLIGHT"

      }, null, 2)

    );

  } else {

    assert.ok(

      ["--account-api", "--child"].includes(mode)

    );

    const child = mode === "--child";

    lab.verifyMode(child);

    checkSources();

    if (!child) {

      assert.equal(process.env.RENDER, "true");

      assert.ok(process.env.RENDER_SERVICE_ID);

      assert.equal(

        process.env.RENDER_EXTERNAL_URL || "",

        ""

      );

      for (const name of [

        "SEPAY_PG_MERCHANT_ID",

        "SEPAY_PG_SECRET_KEY",

        "SEPAY_PG_IPN_SECRET",

        "LSP_DATABASE_URL",

        "DATABASE_URL",

        "LSP_RUNTIME_WRITER_PASSWORD"

      ]) {

        assert.equal(

          process.env[name],

          undefined,

          "UNSAFE_ENV:" + name

        );

      }

    } else {

      assert.equal(

        process.env.SEPAY_PG_MERCHANT_ID,

        "LAB_ONLY"

      );

    }

    lab.validateUrl(

      process.env[

        child ? "LAB_SQL_URL" : "RESTORE_URL"

      ]

    );

    compile(

      "lsp-render-full-boot.js",

      lab.bootSource()

    );

  }

}
