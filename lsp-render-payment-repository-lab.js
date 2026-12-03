"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.5B.3A

   PAYMENT REPOSITORY REAL COMMIT LAB

   SYNTHETIC ACCOUNTS ONLY
   PRESERVE EXISTING FINANCIAL HISTORY
   NO EXTERNAL PAYMENT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.5B.3A";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const PIN = Object.freeze({

  runtime:
    "d45e1143a2e4a695ed8690d0387e817d63c56d35cf77f1792f5e2b5e39db0810",

  application:
    "c17b006b6eab498beac6a9d58dc5c6e440902aa9916642dc396b5ec75b5eb129"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

const checks = [];


/* ==========================================
   OPTIONAL LEGACY JSON INTEGRITY
   V22.0D.3B.5B.3A.1

   Support workers without users.json.
   Never create or modify the file.
========================================== */

function legacyJsonSnapshot(file) {

  let stat;

  try {

    stat = fs.lstatSync(
      file,
      { bigint: true }
    );

  } catch (error) {

    if (error.code === "ENOENT") {

      return {
        exists: false
      };

    }

    throw error;

  }

  assert.ok(

    stat.isFile() &&
    !stat.isSymbolicLink(),

    "INVALID_LEGACY_JSON_FILE"

  );

  return {

    exists: true,

    sha256: hash(fs.readFileSync(file)),

    size: stat.size.toString(),

    inode: stat.ino.toString(),

    mtimeNs: stat.mtimeNs.toString(),

    ctimeNs: stat.ctimeNs.toString()

  };

}

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   REUSE VERIFIED PAYMENT SOURCE
========================================== */

function sources() {

  const credit =
    require("./lsp-render-payment-credit-lab");

  const original = credit.loadSources();

  const runtime =
    credit.runtimePatch(original.runtime);

  const application =
    credit.applicationPatch(original.application);

  assert.equal(
    hash(runtime),
    PIN.runtime,
    "PAYMENT_RUNTIME_CHANGED"
  );

  assert.equal(
    hash(application),
    PIN.application,
    "PAYMENT_APPLICATION_CHANGED"
  );

  return {

    previous: original.previous,

    runtime,

    application

  };

}


function section(s, a, b) {

  const i = s.indexOf(a);

  const j = s.indexOf(
    b,
    i + a.length
  );

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(a, i + a.length) < 0,
    "SECTION_MISMATCH:" + a
  );

  return s.slice(i, j);

}


/* ==========================================
   PAYMENT-ONLY SQL ALLOWLIST
========================================== */

function querySet(s) {

  const parts = [

    section(
      s,
      "async function runTransaction(",
      "function transaction(pool, work)"
    ),

    section(
      s,
      "async function lockRequest(",
      "async function readHold("
    ),

    section(
      s,
      "async function lockFinancialActor(",
      "const transaction = (_pool, work)"
    ),

    section(
      s,
      "async function getWallet(uid)",
      "async function requestTransfer(input)"
    ),

    section(
      s,
      "async function createPaymentOrder(input)",
      "async function requestWithdrawal(input)"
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

  for (const q of allowed) {

    assert.ok(
      /^(SELECT|INSERT INTO|UPDATE)\b/i.test(q),
      "UNSAFE_PAYMENT_QUERY"
    );

    if (/^(INSERT|UPDATE)/i.test(q)) {

      assert.ok(

        q.startsWith(
          "INSERT INTO lsp_runtime.operations"
        ) ||

        q.startsWith(
          "INSERT INTO lsp_runtime.ledger"
        ) ||

        q.startsWith(
          "UPDATE lsp_runtime.wallets"
        ),

        "OUTSIDE_PAYMENT_WRITE_SCOPE"

      );

    }

    assert.ok(
      !/\blsp_runtime\.holds\b/.test(q)
    );

  }

  return allowed;

}


/* ==========================================
   SOURCE PREFLIGHT
========================================== */

function preflight() {

  const src = sources();

  pass("PINNED_PAYMENT_SOURCE_CHAIN");

  for (const s of [
    src.runtime,
    src.application
  ]) {

    vm.compileFunction(s, [

      "require",
      "module",
      "__filename",
      "__dirname"

    ]);

  }

  pass("PAYMENT_SOURCES_COMPILE");

  const allowed = querySet(src.runtime);

  pass("PAYMENT_ONLY_SQL_ALLOWLIST");

  console.log(
    "[PAYMENT SQL ALLOWLIST]",
    allowed.size
  );

  return {

    ...src,

    allowed

  };

}


/* ==========================================
   STRICT RENDER LAB GUARD
========================================== */

function guard(previous) {

  previous.verifyMode(false);

  assert.equal(process.env.RENDER, "true");

  assert.ok(process.env.RENDER_SERVICE_ID);

  assert.equal(

    process.env.RENDER_EXTERNAL_URL || "",

    ""

  );

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker"
  );

  assert.equal(
    process.env.LSP_DATABASE_URL,
    undefined
  );

  assert.equal(
    process.env.DATABASE_URL,
    undefined
  );

  assert.equal(
    process.env.LSP_WALLET_AUTHORITY,
    "JSON"
  );

  assert.equal(
    process.env.LSP_RUNTIME_WRITER_ENABLED,
    "false"
  );

}


/* ==========================================
   CONNECTION IDENTITY
========================================== */

async function verifyConnection(db) {

  const r = await db.query(`

    SELECT

      current_database() AS db,

      current_user AS username,

      session_user AS session_role,

      current_setting('fsync') AS fsync,

      (
        SELECT pg_get_userbyid(datdba)

        FROM pg_database

        WHERE datname=current_database()
      ) AS owner,

      COALESCE((
        SELECT ssl
        FROM pg_stat_ssl
        WHERE pid=pg_backend_pid()
      ),false) AS tls

  `);

  assert.deepEqual(r.rows[0], {

    db: DB,

    username: USER,

    session_role: USER,

    fsync: "on",

    owner: USER,

    tls: true

  });

}


/* ==========================================
   INDEPENDENT OBSERVER SNAPSHOT
========================================== */

async function snapshot(db) {

  const result = {};

  for (const [name, table, order] of [

    ["wallets","lsp_runtime.wallets","uid"],

    ["ops","lsp_runtime.operations","operation_id"],

    ["ledger","lsp_runtime.ledger","uid,revision"],

    ["holds","lsp_runtime.holds","hold_id"]

  ]) {

    result[name] = (

      await db.query(

        `SELECT to_jsonb(t) AS item
         FROM ${table} t
         ORDER BY ${order}`

      )

    ).rows.map(x => x.item);

  }

  return result;

}


function preserve(old, current) {

  for (const [name, key] of [

    ["ops", x => x.operation_id],

    ["ledger", x => x.uid + ":" + x.revision],

    ["holds", x => x.hold_id]

  ]) {

    for (const row of old[name]) {

      assert.deepEqual(

        current[name].find(

          x => key(x) === key(row)

        ),

        row,

        "HISTORICAL_ROW_CHANGED:" + name

      );

    }

  }

}


/* ==========================================
   WALLET LEDGER RECONCILIATION
========================================== */

function reconcile(s) {

  for (const w of s.wallets) {

    const bal = {

      coins: BigInt(w.opening_coins),

      coin_received:
        BigInt(w.opening_received),

      coin_sent: 0n,

      coin_deposit: 0n

    };

    let revision = 0n;

    const rows = s.ledger.filter(
      x => x.uid === w.uid
    );

    for (const l of rows) {

      assert.equal(
        BigInt(l.revision),
        ++revision
      );

      assert.ok(
        Object.hasOwn(bal, l.asset)
      );

      assert.equal(
        BigInt(l.balance_before),
        bal[l.asset]
      );

      bal[l.asset] += BigInt(l.delta);

      assert.equal(
        BigInt(l.balance_after),
        bal[l.asset]
      );

      assert.ok(bal[l.asset] >= 0n);

    }

    for (const asset of Object.keys(bal)) {

      assert.equal(
        BigInt(w[asset]),
        bal[asset]
      );

    }

    assert.equal(
      BigInt(w.revision),
      revision
    );

  }


  /* Every operation receipt must agree
     with immutable ledger entries. */

  const sort = rows => rows.slice().sort(

    (a,b) =>

      a.uid.localeCompare(b.uid) ||

      Number(a.revision) -
      Number(b.revision)

  );

  for (const op of s.ops) {

    if (

      op.operation_type ===
      "legacy.financial.requests.archive"

    ) continue;

    const entries = s.ledger.filter(

      x => x.operation_id === op.operation_id

    ).map(x => ({

      uid: x.uid,

      asset: x.asset,

      delta: String(x.delta),

      balanceBefore:
        String(x.balance_before),

      balanceAfter:
        String(x.balance_after),

      revision: String(x.revision)

    }));

    assert.equal(
      op.receipt.operationId,
      op.operation_id
    );

    assert.deepEqual(
      sort(op.receipt.entries),
      sort(entries)
    );

  }

}


/* ==========================================
   CHECKPOINT 5B.2 DATABASE BASELINE
========================================== */

async function baseline(db) {

  const s = await snapshot(db);

  assert.equal(s.wallets.length,3);
  assert.equal(s.ops.length,14);
  assert.equal(s.ledger.length,13);
  assert.equal(s.holds.length,5);

  assert.ok(
    s.wallets.every(x => validUid(x.uid))
  );

  const a = s.wallets.find(
    x => String(x.coins) === "11400"
  );

  const b = s.wallets.find(
    x => String(x.coins) === "2600"
  );

  const admin = s.wallets.find(
    x => String(x.coins) === "0"
  );

  assert.ok(a && b && admin);

  for (const [w,c,r,sent,rev] of [

    [a,11400,11000,1600,11],

    [b,2600,0,0,2],

    [admin,0,0,0,0]

  ]) {

    assert.deepEqual(

      [

        w.coins,

        w.coin_received,

        w.coin_sent,

        w.coin_deposit,

        w.revision

      ].map(String),

      [c,r,sent,0,rev].map(String)

    );

  }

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

      x.operation_type.startsWith("payment.")

    )

  );

  reconcile(s);

  return {

    old: s,

    a: a.uid,

    b: b.uid,

    admin: admin.uid

  };

}


/* ==========================================
   ACCOUNT LIFECYCLE AUTHORIZATION
========================================== */

async function authorized(client, uid) {

  const r = await client.query(`

    SELECT c.uid

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid=c.uid

    WHERE c.uid=$1

    AND COALESCE(

      c.authorization_data
        ->'profile'->'accountBlocked',

      'false'::jsonb

    )='false'::jsonb

    AND c.authorization_data
      ->'account'->>'role'='user'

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

  `,[uid]);

  return r.rowCount === 1;

}


/* ==========================================
   LOAD ACTUAL TRANSACTION ENGINE
========================================== */

function loadCore(code) {

  const filename = path.join(

    __dirname,

    "lsp-runtime-transaction.js"

  );

  const m = new Module(filename,module);

  m.filename = filename;

  m.paths = module.paths.slice();

  m._compile(code,filename);

  return m.exports;

}


/* ==========================================
   REAL SQL PAYMENT INTEGRATION
========================================== */

async function run(src) {

  guard(src.previous);

  const url = src.previous.validateUrl(

    process.env.RESTORE_URL

  );

  const { Client } = require("pg");

  const options = {

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 5000,

    idle_in_transaction_session_timeout:30000,

    application_name:
      "LSP-V22-Payment-Repository-Lab"

  };

  const observer = new Client(options);
  const writer = new Client(options);

  let observerConnected = false;
  let writerConnected = false;

  let poisoned = false;

  observer.on("error",()=>{poisoned=true;});
  writer.on("error",()=>{poisoned=true;});

  try {

    await observer.connect();

    observerConnected = true;

    await verifyConnection(observer);

    await observer.query(

      "SET default_transaction_read_only=on"

    );

    const lock = await observer.query(

      "SELECT pg_try_advisory_lock($1::bigint) AS locked,pg_backend_pid() AS pid",

      [LOCK]

    );

    assert.equal(
      lock.rows[0].locked,
      true,
      "LAB_BUSY"
    );

    const parentPid = lock.rows[0].pid;

    const peers = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname=current_database()

      AND backend_type='client backend'

      AND pid<>pg_backend_pid()

    `);

    assert.equal(
      peers.rows[0].n,
      0,
      "OTHER_LAB_CONNECTIONS"
    );

    pass("ISOLATED_DATABASE_AND_EXCLUSIVE_LOCK");


    const access = await observer.query(`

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

    assert.equal(access.rows[0].n,0);


    const tables = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid=c.relnamespace

      WHERE left(n.nspname,4)='lsp_'

      AND c.relkind='r'

    `);

    assert.equal(tables.rows[0].n,28);

    pass("MANIFEST_TABLE_COUNT_AND_PRIVATE_DATABASE");


    const ctx = await baseline(observer);

    pass("PREVIOUS_SETTLEMENT_BASELINE_VERIFIED");

    assert.equal(
      await authorized(observer,ctx.a),
      true
    );

    assert.equal(
      await authorized(observer,ctx.b),
      true
    );

    pass("SYNTHETIC_ACCOUNT_AUTHORIZATION");

    const file =
      "/opt/render/project/data/users.json";

const jsonBefore = legacyJsonSnapshot(file);

console.log(

  "[LEGACY JSON BASELINE]",

  jsonBefore.exists
    ? "PRESENT_PROTECTED"
    : "ABSENT_PROTECTED"

);

    await writer.connect();

    writerConnected = true;

    await verifyConnection(writer);


    /* Deterministic synthetic invoices. */

    const invoice = tag =>

      "LSP" +

      hash(

        VERSION + ":" + ctx.a + ":" + tag

      ).slice(0,20).toUpperCase();

    const first = {

      invoice: invoice("one"),

      uid: ctx.a,

      packageId: "p1",

      amountVnd: 10000,

      diamonds: 20,

      method: "CARD",

      mode: "production"

    };

    const second = {

      invoice: invoice("two"),

      uid: ctx.b,

      packageId: "p2",

      amountVnd: 20000,

      diamonds: 50,

      method: "CARD",

      mode: "production"

    };

    const orders = new Map([

      [first.invoice,first],

      [second.invoice,second]

    ]);

    const provider = new Map([

      [first.invoice,"LAB-V22-PAYMENT-001"],

      [second.invoice,"LAB-V22-PAYMENT-002"]

    ]);

    const commits = [];

    let active = false;
    let busy = false;


    async function verifyLock() {

      guard(src.previous);

      assert.equal(poisoned,false);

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

      `,[LOCK,parentPid]);

      assert.equal(
        r.rows[0].n,
        1,
        "LAB_LOCK_MISSING"
      );

    }


    /* ======================================
       STRICT TRANSACTION CONNECTION
    ====================================== */

    const pool = {

      async connect() {

        await verifyLock();

        assert.equal(busy,false);

        busy = true;

        let released = false;

        let operation = null;

        return {

          async query(text,params=[]) {

            assert.equal(released,false);

            const q = norm(text);

            if (q === "ROLLBACK") {

              const r = await writer.query(q);

              active = false;

              console.log("[PAYMENT SQL] ROLLBACK");

              return r;

            }

            assert.equal(poisoned,false);

            if (

              q === "BEGIN ISOLATION LEVEL READ COMMITTED" ||

              q === "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

            ) {

              assert.equal(active,false);

              await verifyLock();

              const r = await writer.query(q);

              active = true;

              return r;

            }

            assert.equal(active,true);

            if (

              q === "SET LOCAL synchronous_commit = on"

            ) {

              return writer.query(q);

            }

            if (q === "COMMIT") {

              await verifyLock();

              const r = await writer.query(q);

              assert.equal(
                r.command,
                "COMMIT"
              );

              active = false;

              if(operation) {

                commits.push(operation.type);

              }

              console.log(

                "[PAYMENT SQL] COMMIT",

                operation?.type ||
                  "read_or_replay"

              );

              return r;

            }

            assert.ok(

              src.allowed.has(q),

              "UNAPPROVED_PAYMENT_SQL"

            );


            /* Prevent foreign wallet mutation. */

            const validate = value => {

              if(Array.isArray(value)) {

                value.forEach(validate);

              } else if(typeof value === "string") {

                for(const id of value.match(

                  /runtime-v6-[a-f0-9]{32}/g

                ) || []) {

                  assert.ok(

                    [ctx.a,ctx.b].includes(id),

                    "FOREIGN_PAYMENT_UID"

                  );

                }

              }

            };

            params.forEach(validate);


            /* Restrict every new receipt
               to an approved synthetic invoice. */

            if(q.startsWith(

              "INSERT INTO lsp_runtime.operations"

            )) {

              assert.equal(operation,null);

              const receipt = JSON.parse(params[5]);

              const expected = orders.get(
                receipt.invoice
              );

              assert.ok(expected);

              assert.equal(
                receipt.uid,
                expected.uid
              );

              assert.equal(
                receipt.diamonds,
                expected.diamonds
              );

              assert.equal(
                receipt.amountVnd,
                expected.amountVnd
              );

              assert.equal(
                receipt.operationId,
                params[0]
              );

              assert.equal(
                params[2],
                expected.invoice
              );

              assert.ok([

                "payment.order.create",

                "payment.sepay.credit"

              ].includes(params[3]));

              if(

                params[3] === "payment.order.create"

              ) {

                assert.equal(
                  params[1],
                  "payment:sepay:order"
                );

                assert.deepEqual(
                  receipt.entries,
                  []
                );

              } else {

                assert.equal(
                  params[1],
                  "payment:sepay:credit"
                );

                assert.equal(

                  receipt.providerTransactionId,

                  provider.get(expected.invoice)

                );

                assert.equal(
                  receipt.entries.length,
                  2
                );

                assert.deepEqual(

                  receipt.entries.map(
                    x=>x.asset
                  ).sort(),

                  ["coin_deposit","coins"]

                );

                for(const e of receipt.entries) {

                  assert.equal(e.uid,expected.uid);

                  assert.equal(

                    String(e.delta),

                    String(expected.diamonds)

                  );

                }

              }

              operation = {

                type: params[3],

                receipt

              };

            }


            if(

              q.startsWith("UPDATE ") ||

              q.startsWith(

                "INSERT INTO lsp_runtime.ledger"

              )

            ) {

              assert.equal(

                operation?.type,

                "payment.sepay.credit"

              );

              assert.equal(

                params[0],

                operation.receipt.uid

              );

            }

            return writer.query(text,params);

          },


          release(discard=false) {

            released=true;
            busy=false;

            if(discard || active) {

              poisoned=true;

            }

          }

        };

      }

    };


    const core = loadCore(src.runtime);

    const repo = core.createRepositoryCore(

      pool,

      {

        requireTransferAuthorization:true,

        requireAdminAuthorization:true,

        requireLiveGiftAuthorization:true,

        validateUid(uid) {

          assert.ok(
            [ctx.a,ctx.b].includes(uid)
          );

        },

        validateActor() {

          throw Error("ADMIN_OUTSIDE_PAYMENT_SCOPE");

        },

        run(work) {

          return core.runTransaction(

            pool,

            work,

            {

              database:DB,

              username:USER

            }

          );

        }

      }

    );


    /* Authorization reads use observer,
       while lifecycle lock is held by writer. */

    const auth = async (_client,uid) =>

      authorized(observer,uid);


    async function unchanged(before) {

      assert.deepEqual(

        await snapshot(observer),

        before

      );

    }


    /* ======================================
       TEST 1: DENY MISSING AUTHORIZATION
    ====================================== */

    await assert.rejects(

      ()=>repo.createPaymentOrder(first),

      {code:"FINANCIAL_AUTH_REQUIRED"}

    );

    await unchanged(ctx.old);

    pass("PAYMENT_CREATE_AUTH_REQUIRED");


    /* ======================================
       TEST 2: CREATE TWO REAL SQL ORDERS
    ====================================== */

    for(const order of [first,second]) {

      const r = await repo.createPaymentOrder({

        ...order,

        assertAuthorized:auth

      });

      assert.equal(r.reused,false);

      assert.equal(
        r.receipt.invoice,
        order.invoice
      );

      assert.equal(
        r.receipt.status,
        "pending"
      );

      const read = await repo.getPaymentOrder(

        order.invoice

      );

      assert.equal(read.status,"pending");

    }

    pass("TWO_PAYMENT_ORDER_REAL_COMMITS");


    const afterCreate = await snapshot(observer);

    assert.equal(afterCreate.ops.length,16);

    assert.equal(afterCreate.ledger.length,13);

    assert.deepEqual(

      afterCreate.wallets,

      ctx.old.wallets

    );

    preserve(ctx.old,afterCreate);

    pass("ORDER_CREATION_DOES_NOT_MUTATE_WALLET");


    /* ======================================
       TEST 3: IDEMPOTENT ORDER REPLAY
    ====================================== */

    const replay = await repo.createPaymentOrder({

      ...first,

      assertAuthorized:auth

    });

    assert.equal(replay.reused,true);

    await assert.rejects(

      ()=>repo.createPaymentOrder({

        ...first,

        diamonds:21,

        assertAuthorized:auth

      }),

      {code:"REQUEST_PAYLOAD_CONFLICT"}

    );

    await unchanged(afterCreate);

    pass("PAYMENT_ORDER_REPLAY_AND_CONFLICT");


    const payment = {

      invoice:first.invoice,

      paidAmountVnd:first.amountVnd,

      providerTransactionId:
        provider.get(first.invoice),

      assertAuthorized:auth

    };


    /* ======================================
       TEST 4: WRONG AMOUNT
    ====================================== */

    await assert.rejects(

      ()=>repo.creditPaymentOrder({

        ...payment,

        paidAmountVnd:9999

      }),

      {code:"PAYMENT_ORDER_MISMATCH"}

    );

    await unchanged(afterCreate);

    pass("PAYMENT_WRONG_AMOUNT_ROLLBACK");


    /* ======================================
       TEST 5: PRECOMMIT AUTH REVOCATION

       First authorization succeeds.
       Final authorization fails.
       SQL wallet/ledger changes must roll back.
    ====================================== */

    let calls=0;

    await assert.rejects(

      ()=>repo.creditPaymentOrder({

        ...payment,

        assertAuthorized:async (_client,uid)=>{

          calls++;

          return (

            calls===1 &&

            await authorized(observer,uid)

          );

        }

      }),

      {code:"FINANCIAL_AUTH_DENIED"}

    );

    assert.equal(calls,2);

    await unchanged(afterCreate);

    pass("PAYMENT_PRECOMMIT_AUTH_REVOCATION_ROLLBACK");


    /* ======================================
       TEST 6: CREDIT FIRST PAYMENT
    ====================================== */

    const paid = await repo.creditPaymentOrder(

      payment

    );

    assert.equal(paid.reused,false);

    assert.equal(
      paid.receipt.status,
      "paid"
    );

    const paidState = await snapshot(observer);

    assert.equal(paidState.ops.length,17);

    assert.equal(paidState.ledger.length,15);

    preserve(afterCreate,paidState);

    reconcile(paidState);

    pass("FIRST_PAYMENT_CREDIT_REAL_COMMIT");


    /* ======================================
       TEST 7: CALLBACK REPLAY
    ====================================== */

    const again = await repo.creditPaymentOrder({

      ...payment,

      assertAuthorized:async()=>false

    });

    assert.equal(again.reused,true);

    assert.deepEqual(
      again.receipt,
      paid.receipt
    );

    await unchanged(paidState);

    pass("COMMITTED_PAYMENT_REPLAY_NO_DOUBLE_CREDIT");


    /* ======================================
       TEST 8: PROVIDER ID REUSE DENIED
    ====================================== */

    await assert.rejects(

      ()=>repo.creditPaymentOrder({

        invoice:second.invoice,

        paidAmountVnd:second.amountVnd,

        providerTransactionId:
          provider.get(first.invoice),

        assertAuthorized:auth

      }),

      {code:"PROVIDER_TRANSACTION_ALREADY_USED"}

    );

    await unchanged(paidState);

    pass("PROVIDER_TRANSACTION_REUSE_ROLLBACK");


    /* ======================================
       TEST 9: SECOND VALID CREDIT
    ====================================== */

    const paidSecond =

      await repo.creditPaymentOrder({

        invoice:second.invoice,

        paidAmountVnd:second.amountVnd,

        providerTransactionId:
          provider.get(second.invoice),

        assertAuthorized:auth

      });

    assert.equal(paidSecond.reused,false);

    for(const order of [first,second]) {

      const r = await repo.getPaymentOrder(

        order.invoice

      );

      assert.equal(r.status,"paid");

      assert.ok(r.creditOperationId);

    }

    pass("SECOND_PAYMENT_CREDIT_AND_STATUS");


    /* ======================================
       FINAL INDEPENDENT RECONCILIATION
    ====================================== */

    const end = await snapshot(observer);

    preserve(ctx.old,end);

    reconcile(end);

    assert.equal(end.wallets.length,3);

    assert.equal(end.ops.length,18);

    assert.equal(end.ledger.length,17);

    assert.deepEqual(end.holds,ctx.old.holds);

    for(const [uid,coins,deposit,revision] of [

      [ctx.a,11420,20,13],

      [ctx.b,2650,50,4],

      [ctx.admin,0,0,0]

    ]) {

      const w = end.wallets.find(

        x=>x.uid===uid

      );

      assert.deepEqual(

        [

          w.coins,

          w.coin_deposit,

          w.revision

        ].map(String),

        [coins,deposit,revision].map(String)

      );

    }

    pass("FINAL_PAYMENT_LEDGER_RECONCILIATION");


    assert.deepEqual(commits,[

      "payment.order.create",

      "payment.order.create",

      "payment.sepay.credit",

      "payment.sepay.credit"

    ]);

    pass("FOUR_REAL_PAYMENT_COMMITS_VERIFIED");


const jsonAfter = legacyJsonSnapshot(file);

assert.deepEqual(

  jsonAfter,

  jsonBefore,

  "LEGACY_JSON_STATE_CHANGED"

);

console.log(

  "[LEGACY JSON FINAL]",

  jsonAfter.exists
    ? "PRESENT_UNCHANGED"
    : "ABSENT_UNCHANGED"

);

pass("USERS_JSON_UNCHANGED");


    console.log(

      "[PAYMENT REPOSITORY REPORT]",

      JSON.stringify({

        version:VERSION,

        checks:checks.length,

        realBusinessCommits:commits.length,

        paymentOrderCommits:2,

        paymentCreditCommits:2,

        accounts:3,

        operations:18,

        ledger:17,

        holds:5,

        reservedHolds:0,

        externalPayment:false,

        actualHttpApiVerified:false,

        productionCutover:false,

        status:"PASS_PAYMENT_REPOSITORY_REAL_COMMIT"

      },null,2)

    );


  } finally {

    if(writerConnected) {

      await writer.end();

    }

    if(observerConnected) {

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

    ["--check","--run"].includes(mode),

    "INVALID_LAB_MODE"

  );

  const src = preflight();

  if(mode === "--check") {

    console.log(

      "[PAYMENT PREFLIGHT]",

      JSON.stringify({

        version:VERSION,

        checks:checks.length,

        databaseConnected:false,

        realSqlCommits:0,

        status:"PASS_PAYMENT_REPOSITORY_PREFLIGHT"

      },null,2)

    );

    return;

  }

  await run(src);

}

main().catch(error=>{

  console.error(

    "[PAYMENT LAB FAIL]",

    error.code || error.name,

    error.message

  );

  process.exitCode=1;

});
