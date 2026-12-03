"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7B.1

   LIVE GIFT & COMBO REPOSITORY REAL COMMIT

   SYNTHETIC ACCOUNTS ONLY
   PRESERVE EXISTING FINANCIAL HISTORY
   NO APPLICATION BOOT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const VERSION = "V22.0D.3B.7B.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const PIN = Object.freeze({

  repository:
    "b014443258d01181eca78605447501ee1694670a16f8f4384fd5e47d3ee7d7a9",

  runtime:
    "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d",

  allowlist:
    "4d11d9d8ea8f0b5bc8ee0b2184b87b7a93f66518b066b44a191243991a52de0f"

});

const IDS = Object.freeze({

  single:
    "a707b101-0000-4000-8000-000000000001",

  combo:
    "a707b102-0000-4000-8000-000000000002",

  denied:
    "a707b103-0000-4000-8000-000000000003",

  insufficient:
    "a707b104-0000-4000-8000-000000000004"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

const checks = [];

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}

/* ==========================================
   VERIFIED SOURCE AND SQL ALLOWLIST
========================================== */

function loadSources() {

  const raw = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-render-live-gift-repository-lab.js"
    )

  );

  assert.equal(

    hash(raw),

    PIN.repository,

    "REPOSITORY_PREFLIGHT_SOURCE_CHANGED"

  );

  const base = require(

    "./lsp-render-live-gift-repository-lab"

  );

  const src = base.loadSources();

  assert.equal(

    hash(src.runtime),

    PIN.runtime

  );

  const queries = base.querySets(

    src.runtime,

    src.auth

  );

  assert.equal(queries.read.size, 5);
  assert.equal(queries.write.size, 5);

  assert.equal(

    hash(JSON.stringify({

      read: [...queries.read].sort(),

      write: [...queries.write].sort()

    })),

    PIN.allowlist,

    "GIFT_SQL_ALLOWLIST_CHANGED"

  );

  return {

    ...src,

    queries,

    core: base.loadCore(src.runtime)

  };

}

/* ==========================================
   STRICT WORKER AND ENVIRONMENT GUARD
========================================== */

function guard(src) {

  src.h.guard(src.previous);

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

    process.env.LSP_WALLET_AUTHORITY,

    "JSON"

  );

  assert.equal(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "false"

  );

  assert.equal(

    process.env.LSP_PG_REQUIRED_MANIFEST,

    "10"

  );

  for (const key of [

    "LSP_DATABASE_URL",

    "DATABASE_URL",

    "LAB_SQL_URL",

    "LSP_RUNTIME_WRITER_PASSWORD",

    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(

      process.env[key],

      undefined,

      "UNSAFE_ENV:" + key

    );

  }

}

/* ==========================================
   WALLET BASELINE
========================================== */

function walletValues(w) {

  assert.ok(w, "WALLET_MISSING");

  return [

    w.coins,

    w.coin_received,

    w.coin_sent,

    w.coin_deposit,

    w.revision

  ].map(String);

}

async function baseline(db, h) {

  const s = await h.snapshot(db);

  assert.equal(s.wallets.length, 6);

  assert.equal(s.ops.length, 22);

  assert.equal(s.ledger.length, 23);

  assert.equal(s.holds.length, 5);

  assert.ok(

    s.wallets.every(w => validUid(w.uid))

  );

  const roles = await db.query(`

    SELECT

      uid,

      authorization_data
        ->'account'->>'role' AS role

    FROM lsp_accounts.credentials

    ORDER BY uid

  `);

  assert.equal(roles.rowCount, 6);

  assert.deepEqual(

    roles.rows.map(x => x.uid).sort(),

    s.wallets.map(x => x.uid).sort()

  );

  function findCoins(coins) {

    const rows = s.wallets.filter(

      w => String(w.coins) === String(coins)

    );

    assert.equal(rows.length, 1);

    return rows[0].uid;

  }

  function findRole(role) {

    const rows = roles.rows.filter(

      r => r.role === role

    );

    assert.equal(rows.length, 1);

    return rows[0].uid;

  }

  const a = findCoins(11420);
  const b = findCoins(2650);
  const c = findCoins(220);

  const admin = findRole("admin");
  const agent = findRole("agent");

  const remaining = s.wallets.filter(

    w => ![a,b,c,admin,agent].includes(w.uid)

  );

  assert.equal(remaining.length, 1);

  const sender = remaining[0].uid;

  for (const [uid, expected] of [

    [a,[11420,11000,1600,20,13]],

    [b,[2650,0,0,50,4]],

    [c,[220,0,0,220,6]],

    [admin,[0,0,0,0,0]],

    [agent,[0,0,0,0,0]],

    [sender,[0,0,0,0,0]]

  ]) {

    assert.deepEqual(

      walletValues(

        s.wallets.find(w => w.uid === uid)

      ),

      expected.map(String)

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

  for (const [type, count] of [

    ["payment.order.create",3],

    ["payment.sepay.credit",3],

    ["topup.admin",2],

    ["gift.live.send",0]

  ]) {

    assert.equal(

      s.ops.filter(

        x => x.operation_type === type

      ).length,

      count

    );

  }

  assert.ok(

    !s.ops.some(

      x => Object.values(IDS).includes(x.request_id)

    ),

    "GIFT_CHECKPOINT_ALREADY_STARTED_RECONCILE"

  );

  h.reconcile(s);

  return {

    old: s,

    a,b,c,admin,agent,sender

  };

}

/* ==========================================
   PROTECTED NON-FINANCIAL DATA

   Never print credentials or personal data.
========================================== */

async function protectedSnapshot(db) {

  const output = {};

  for (const table of [

    "lsp_accounts.credentials",

    "lsp_accounts.profiles",

    "lsp_accounts.trusted_devices",

    "lsp_accounts.closures",

    "lsp_deletion_stage.tombstones",

    "lsp_runtime.relationships",

    "lsp_runtime.inbox_items"

  ]) {

    const r = await db.query(`

      SELECT to_jsonb(t) AS item

      FROM ${table} t

      ORDER BY to_jsonb(t)::text

    `);

    output[table] = hash(

      JSON.stringify(r.rows)

    );

  }

  return output;

}

/* ==========================================
   ACTUAL SQL ACCOUNT AUTHORIZATION
========================================== */

async function authorized(db, uid) {

  assert.ok(validUid(uid));

  const r = await db.query(`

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
   PRESERVE EXISTING RECEIPTS AND LEDGER
========================================== */

function preserve(old, current) {

  for (const [name,key] of [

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
   REAL COMMIT LAB
========================================== */

async function run(src) {

  guard(src);

  const url = src.previous.validateUrl(

    process.env.RESTORE_URL

  );

  const parsed = new URL(url);

  assert.equal(

    parsed.pathname,

    "/" + DB

  );

  assert.equal(

    decodeURIComponent(parsed.username),

    USER

  );

  const { Client, Pool } = require("pg");

  const options = {

    connectionString: url,

    ssl: {
      rejectUnauthorized:false
    },

    connectionTimeoutMillis:5000,

    statement_timeout:15000,

    lock_timeout:5000,

    idle_in_transaction_session_timeout:30000,

    application_name:

      "LSP-V22-Live-Gift-Repository"

  };

  const observer = new Client(options);

  let writerPool = null;

  let connected = false;

  let poisoned = false;

  const commits = [];

  observer.on("error",()=>{

    poisoned = true;

  });

  try {

    await observer.connect();

    connected = true;

    await src.h.verifyConnection(observer);

    await observer.query(

      "SET default_transaction_read_only=on"

    );

    const lock = await observer.query(`

      SELECT

        pg_try_advisory_lock($1::bigint) AS locked,

        pg_backend_pid() AS pid

    `,[LOCK]);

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

    /* Private DB and manifest verification */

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

    pass("MANIFEST_V10_AND_PRIVATE_DATABASE");

    const ctx = await baseline(

      observer,

      src.h

    );

    pass("SIX_ACCOUNT_FINANCIAL_BASELINE");

    const protectedBefore =

      await protectedSnapshot(observer);

    const usersFile =

      "/opt/render/project/data/users.json";

    const jsonBefore =

      src.h.legacyJsonSnapshot(usersFile);

    const auth = async () =>

      await authorized(observer,ctx.a) &&

      await authorized(observer,ctx.b);

    assert.equal(await auth(),true);

    pass("SYNTHETIC_SENDER_RECEIVER_AUTHORIZED");

    writerPool = new Pool({

      ...options,

      max:2,

      idleTimeoutMillis:10000

    });

    writerPool.on("error",()=>{

      poisoned = true;

    });

    async function verifyLock() {

      guard(src);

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
       SYNTHETIC GIFT INPUTS
    ====================================== */

    const single = {

      fromUid:ctx.a,

      toUid:ctx.b,

      requestId:IDS.single,

      source:"sfu",

      roomId:"lab-gift-room-a",

      giftId:"rose",

      quantity:1,

      unitCost:"10",

      liveSession:"100",

      pkRoundId:null,

      autoPk:false

    };

    const combo = {

      ...single,

      requestId:IDS.combo,

      source:"linked-live",

      roomId:"lab-linked-room-a",

      quantity:5,

      liveSession:null

    };

    const denied = {

      ...single,

      requestId:IDS.denied

    };

    const insufficient = {

      ...single,

      requestId:IDS.insufficient,

      unitCost:"100000"

    };

    const permitted = new Map([

      [single.requestId,single],

      [combo.requestId,combo],

      [denied.requestId,denied],

      [insufficient.requestId,insufficient]

    ]);

    /* ======================================
       STRICT TRANSACTION TRANSPORT

       One operation per transaction.
       Exact receipt and ledger parameters.
       No foreign UID or unrelated SQL.
    ====================================== */

    function scopedPool(input) {

      const expected = permitted.get(

        input.requestId

      );

      assert.ok(expected);

      const amount = (

        BigInt(expected.unitCost) *

        BigInt(expected.quantity)

      ).toString();

      return {

        async connect() {

          await verifyLock();

          const real =

            await writerPool.connect();

          try {

            await src.h.verifyConnection(real);

          } catch(error) {

            real.release(true);

            poisoned = true;

            throw error;

          }

          let active = false;

          let released = false;

          let operation = null;

          let walletIndex = 0;

          let ledgerIndex = 0;

          function validateUidParams(value) {

            if (Array.isArray(value)) {

              value.forEach(validateUidParams);

              return;

            }

            if(typeof value !== "string")return;

            for(const uid of value.match(

              /runtime-v6-[a-f0-9]{32}/g

            ) || []) {

              assert.ok(

                [ctx.a,ctx.b].includes(uid),

                "FOREIGN_GIFT_UID"

              );

            }

          }

          return {

            async query(text,params=[]) {

              assert.equal(released,false);

              const q = norm(text);

              if(q === "ROLLBACK") {

                const r = await real.query(q);

                active = false;

                console.log(

                  "[GIFT SQL] ROLLBACK"

                );

                return r;

              }

              assert.equal(poisoned,false);

              if(

                q ===

                "BEGIN ISOLATION LEVEL READ COMMITTED"

              ) {

                assert.equal(active,false);

                await verifyLock();

                const r = await real.query(q);

                active = true;

                return r;

              }

              assert.equal(active,true);

              if(

                q ===

                "SET LOCAL synchronous_commit = on"

              ) {

                return real.query(q);

              }

              if(q === "COMMIT") {

                await verifyLock();

                if(operation) {

                  assert.ok(

                    [

                      IDS.single,

                      IDS.combo

                    ].includes(

                      operation.requestId

                    ),

                    "REJECTED_GIFT_COMMIT_DENIED"

                  );

                  assert.equal(walletIndex,3);

                  assert.equal(ledgerIndex,3);

                }

                try {

                  const r = await real.query(q);

                  assert.equal(r.command,"COMMIT");

                  active = false;

                  if(operation) {

                    commits.push({

                      requestId:

                        operation.requestId,

                      operationId:

                        operation.operationId

                    });

                  }

                  console.log(

                    "[GIFT SQL] COMMIT",

                    operation

                      ? "gift.live.send"

                      : "read_or_replay"

                  );

                  return r;

                } catch(error) {

                  poisoned = true;

                  throw error;

                }

              }

              assert.ok(

                src.queries.read.has(q) ||

                src.queries.write.has(q),

                "UNAPPROVED_GIFT_SQL"

              );

              params.forEach(validateUidParams);

              /* Restrict operation lookups */

              if(q.startsWith(

                "SELECT payload_sha256, receipt"

              )) {

                assert.deepEqual(

                  params,

                  [

                    "gift:user:" + ctx.a,

                    input.requestId

                  ]

                );

              }

              if(q.startsWith(

                "SELECT receipt FROM lsp_runtime.operations"

              )) {

                assert.deepEqual(

                  params,

                  [

                    "archive:live-gift:" + ctx.a

                  ]

                );

              }

              if(q.includes("FOR UPDATE")) {

                assert.deepEqual(

                  [...params[0]].sort(),

                  [ctx.a,ctx.b].sort()

                );

              }

              /* Validate immutable receipt */

              if(q.startsWith(

                "INSERT INTO lsp_runtime.operations"

              )) {

                assert.equal(operation,null);

                const receipt =

                  JSON.parse(params[5]);

                assert.equal(

                  receipt.operationId,

                  params[0]

                );

                assert.equal(

                  params[1],

                  "gift:user:" + ctx.a

                );

                assert.equal(

                  params[2],

                  expected.requestId

                );

                assert.equal(

                  params[3],

                  "gift.live.send"

                );

                assert.equal(

                  receipt.operationType,

                  "gift.live.send"

                );

                for(const key of [

                  "requestId",

                  "fromUid",

                  "toUid",

                  "source",

                  "roomId",

                  "giftId",

                  "quantity",

                  "unitCost",

                  "liveSession"

                ]) {

                  assert.equal(

                    receipt[key],

                    expected[key]

                  );

                }

                const payloadHash = hash(

                  JSON.stringify([

                    "gift.live.send",

                    expected.fromUid,

                    expected.toUid,

                    expected.source,

                    expected.roomId,

                    expected.giftId,

                    expected.quantity,

                    expected.unitCost,

                    ...(expected.liveSession===null

                      ? []

                      : [expected.liveSession])

                  ])

                );

                assert.equal(

                  params[4],

                  payloadHash

                );

                assert.equal(receipt.amount,amount);

                assert.equal(receipt.pkRoundId,null);

                assert.equal(receipt.pkAcceptedAt,null);

                assert.equal(receipt.status,"completed");

                assert.equal(receipt.entries.length,3);

                assert.deepEqual(

                  receipt.entries.map(

                    e => [

                      e.uid,

                      e.asset,

                      String(e.delta)

                    ]

                  ),

                  [

                    [

                      ctx.a,

                      "coins",

                      "-" + amount

                    ],

                    [

                      ctx.a,

                      "coin_sent",

                      amount

                    ],

                    [

                      ctx.b,

                      "coin_received",

                      amount

                    ]

                  ]

                );

                for(const e of receipt.entries) {

                  assert.equal(

                    BigInt(e.balanceBefore) +

                    BigInt(e.delta),

                    BigInt(e.balanceAfter)

                  );

                  assert.ok(

                    BigInt(e.balanceAfter)>=0n

                  );

                }

                operation = receipt;

              }

              /* Exact wallet mutations */

              if(q.startsWith(

                "UPDATE lsp_runtime.wallets"

              )) {

                assert.ok(operation);

                assert.equal(

                  walletIndex,

                  ledgerIndex

                );

                const e =

                  operation.entries[walletIndex];

                assert.ok(e);

                assert.ok(

                  q.includes(

                    "SET " + e.asset + " = $2"

                  )

                );

                assert.deepEqual(

                  params.map(String),

                  [

                    e.uid,

                    e.balanceAfter,

                    e.revision,

                    (

                      BigInt(e.revision)-1n

                    ).toString(),

                    e.balanceBefore

                  ].map(String)

                );

                walletIndex++;

              }

              /* Exact ledger entries */

              if(q.startsWith(

                "INSERT INTO lsp_runtime.ledger"

              )) {

                assert.ok(operation);

                assert.equal(

                  walletIndex,

                  ledgerIndex+1

                );

                const e =

                  operation.entries[ledgerIndex];

                assert.ok(e);

                assert.deepEqual(

                  params.map(String),

                  [

                    e.uid,

                    e.revision,

                    operation.operationId,

                    e.asset,

                    e.delta,

                    e.balanceBefore,

                    e.balanceAfter

                  ].map(String)

                );

                ledgerIndex++;

              }

              return real.query(text,params);

            },

            release(discard=false) {

              assert.equal(released,false);

              released=true;

              if(discard || active) {

                poisoned=true;

              }

              real.release(

                discard || active

              );

            }

          };

        }

      };

    }

    /* ======================================
       ACTUAL REPOSITORY CORE
    ====================================== */

    async function send(input,authorize=auth) {

      assert.equal(input.autoPk,false);

      assert.equal(input.pkRoundId,null);

      assert.ok(

        permitted.has(input.requestId)

      );

      const pool = scopedPool(input);

      const repo = src.core.createRepositoryCore(

        pool,

        {

          requireLiveGiftAuthorization:true,

          productionPkEnabled:false,

          labPkEnabled:false,

          labGameEnabled:false,

          validateUid(uid) {

            assert.ok(

              [ctx.a,ctx.b].includes(uid)

            );

          },

          validateActor() {

            throw Error(

              "ADMIN_OUTSIDE_GIFT_SCOPE"

            );

          },

          run(work) {

            return src.core.runTransaction(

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

      try {

        return await repo.sendLiveGift({

          ...input,

          assertAuthorized:authorize

        });

      } catch(error) {

        if(

          error.code === "COMMIT_OUTCOME_UNKNOWN"

        ) {

          poisoned=true;

        }

        throw error;

      }

    }

    async function snapshot() {

      return src.h.snapshot(observer);

    }

    async function unchanged(before) {

      assert.deepEqual(

        await snapshot(),

        before

      );

    }

    /* ======================================
       TEST 1: INITIAL AUTHORIZATION DENIAL
    ====================================== */

    await assert.rejects(

      ()=>send(denied,async()=>false),

      {code:"GIFT_AUTHORIZATION_DENIED"}

    );

    await unchanged(ctx.old);

    pass("INITIAL_AUTHORIZATION_DENIAL");

    /* ======================================
       TEST 2: INSUFFICIENT BALANCE

       Synthetic out-of-range-for-wallet price.
       Never commit this request.
    ====================================== */

    await assert.rejects(

      ()=>send(insufficient),

      {code:"INSUFFICIENT_BALANCE"}

    );

    await unchanged(ctx.old);

    pass("INSUFFICIENT_BALANCE_ROLLBACK");

    /* ======================================
       TEST 3: PRECOMMIT AUTH REVOCATION
    ====================================== */

    let authCalls=0;

    await assert.rejects(

      ()=>send(denied,async()=>{

        authCalls++;

        const valid = await auth();

        return valid && authCalls===1;

      }),

      {code:"GIFT_AUTHORIZATION_DENIED"}

    );

    assert.equal(authCalls,2);

    await unchanged(ctx.old);

    pass("PRECOMMIT_AUTH_REVOCATION_ROLLBACK");

    /* ======================================
       TEST 4: SINGLE GIFT REAL COMMIT
    ====================================== */

    const first = await send(single);

    assert.equal(first.reused,false);

    assert.equal(first.receipt.amount,"10");

    const afterSingle = await snapshot();

    assert.equal(afterSingle.ops.length,23);

    assert.equal(afterSingle.ledger.length,26);

    preserve(ctx.old,afterSingle);

    src.h.reconcile(afterSingle);

    assert.deepEqual(

      walletValues(

        afterSingle.wallets.find(

          w=>w.uid===ctx.a

        )

      ),

      ["11410","11000","1610","20","15"]

    );

    assert.deepEqual(

      walletValues(

        afterSingle.wallets.find(

          w=>w.uid===ctx.b

        )

      ),

      ["2650","10","0","50","5"]

    );

    pass("SINGLE_GIFT_REAL_COMMIT");

    /* ======================================
       TEST 5: EXACT RECEIPT REPLAY
    ====================================== */

    const replay = await send(single);

    assert.equal(replay.reused,true);

    assert.deepEqual(

      replay.receipt,

      first.receipt

    );

    await unchanged(afterSingle);

    pass("SINGLE_GIFT_REPLAY_NO_DOUBLE_DEBIT");

    /* ======================================
       TEST 6: REVOKED REPLAY AUTHORIZATION
    ====================================== */

    authCalls=0;

    await assert.rejects(

      ()=>send(single,async()=>{

        authCalls++;

        const valid = await auth();

        return valid && authCalls===1;

      }),

      {code:"GIFT_AUTHORIZATION_DENIED"}

    );

    assert.equal(authCalls,2);

    await unchanged(afterSingle);

    pass("REVOKED_RECEIPT_REPLAY_BLOCKED");

    /* ======================================
       TEST 7: PAYLOAD CONFLICT
    ====================================== */

    await assert.rejects(

      ()=>send({

        ...single,

        quantity:5

      }),

      {code:"REQUEST_PAYLOAD_CONFLICT"}

    );

    await unchanged(afterSingle);

    pass("GIFT_REQUEST_PAYLOAD_CONFLICT");

    /* ======================================
       TEST 8: CONCURRENT COMBO REAL COMMIT

       Two simultaneous requests.
       Exactly one mutation COMMIT.
    ====================================== */

    const outcomes = await Promise.allSettled([

      send(combo),

      send(combo)

    ]);

    const failed = outcomes.find(

      x=>x.status==="rejected"

    );

    if(failed) {

      poisoned=true;

      throw failed.reason;

    }

    const results = outcomes.map(

      x=>x.value

    );

    assert.deepEqual(

      results.map(x=>x.reused).sort(),

      [false,true]

    );

    assert.deepEqual(

      results[0].receipt,

      results[1].receipt

    );

    assert.equal(

      results[0].receipt.amount,

      "50"

    );

    pass("CONCURRENT_COMBO_ONE_REAL_COMMIT");

    /* ======================================
       FINAL INDEPENDENT RECONCILIATION
    ====================================== */

    const end = await snapshot();

    assert.equal(end.wallets.length,6);

    assert.equal(end.ops.length,24);

    assert.equal(end.ledger.length,29);

    assert.deepEqual(

      end.holds,

      ctx.old.holds

    );

    preserve(ctx.old,end);

    preserve(afterSingle,end);

    src.h.reconcile(end);

    for(const [uid,expected] of [

      [

        ctx.a,

        [11360,11000,1660,20,17]

      ],

      [

        ctx.b,

        [2650,60,0,50,6]

      ]

    ]) {

      assert.deepEqual(

        walletValues(

          end.wallets.find(w=>w.uid===uid)

        ),

        expected.map(String)

      );

    }

    assert.deepEqual(

      end.wallets.filter(

        w=>![ctx.a,ctx.b].includes(w.uid)

      ),

      ctx.old.wallets.filter(

        w=>![ctx.a,ctx.b].includes(w.uid)

      )

    );

    const giftOps = end.ops.filter(

      x=>x.operation_type==="gift.live.send"

    );

    assert.equal(giftOps.length,2);

    assert.deepEqual(

      giftOps.map(x=>x.request_id).sort(),

      [IDS.single,IDS.combo].sort()

    );

    assert.ok(

      !end.ops.some(

        x=>[

          IDS.denied,

          IDS.insufficient

        ].includes(x.request_id)

      )

    );

    pass("FINAL_WALLET_LEDGER_RECONCILIATION");

    assert.equal(commits.length,2);

    assert.deepEqual(

      commits.map(x=>x.requestId),

      [IDS.single,IDS.combo]

    );

    for(const commit of commits) {

      assert.ok(

        giftOps.some(

          x=>

            x.operation_id===commit.operationId &&

            x.request_id===commit.requestId

        )

      );

    }

    pass("TWO_REAL_GIFT_COMMITS_VERIFIED");

    assert.deepEqual(

      await protectedSnapshot(observer),

      protectedBefore

    );

    pass("ACCOUNT_SOCIAL_INBOX_DATA_UNCHANGED");

    assert.deepEqual(

      src.h.legacyJsonSnapshot(usersFile),

      jsonBefore

    );

    pass("LEGACY_USERS_JSON_UNCHANGED");

    await verifyLock();

    assert.equal(poisoned,false);

    assert.equal(checks.length,16);

    console.log(

      "\n[LIVE GIFT REAL COMMIT REPORT]",

      JSON.stringify({

        version:VERSION,

        checksPassed:checks.length,

        realBusinessCommits:commits.length,

        authenticationCommits:0,

        giftCommits:1,

        comboCommits:1,

        accounts:6,

        operations:24,

        ledger:29,

        holds:5,

        reservedHolds:0,

        senderCoins:11360,

        senderSent:1660,

        receiverReceived:60,

        senderRevision:17,

        receiverRevision:6,

        historicalRowsPreserved:true,

        protectedAccountDataUnchanged:true,

        usersJsonUnchanged:true,

        pkEnabled:false,

        actualSocketIntegration:false,

        productionCutover:false,

        status:

          "PASS_LIVE_GIFT_REPOSITORY_REAL_COMMIT"

      },null,2)

    );

  } finally {

    if(writerPool) {

      await writerPool.end();

    }

    if(connected) {

      await observer.end();

    }

  }

}

/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode=process.argv[2];

  assert.ok(

    ["--check","--run"].includes(mode)

  );

  const src=loadSources();

  if(mode==="--check") {

    console.log(

      "[GIFT COMMIT PREFLIGHT]",

      JSON.stringify({

        version:VERSION,

        pinnedRuntime:true,

        pinnedAllowlist:true,

        sqlReadTemplates:src.queries.read.size,

        sqlWriteTemplates:src.queries.write.size,

        databaseConnected:false,

        financialMutationCount:0,

        status:"PASS_GIFT_COMMIT_PREFLIGHT"

      },null,2)

    );

    return;

  }

  await run(src);

}

main().catch(error=>{

  console.error(

    "[GIFT COMMIT LAB FAILED]",

    error.code || error.name

  );

  console.error(

    "[SAFETY]",

    "STOP_AND_RECONCILE_BEFORE_RETRY"

  );

  process.exitCode=1;

});