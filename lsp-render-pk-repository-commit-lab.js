"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7C.1

   PERSISTENT PK REAL COMMIT

   REAL SQL SCORE & SETTLEMENT
   SYNTHETIC ACCOUNTS ONLY

   NO APPLICATION BOOT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.7C.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const PIN = Object.freeze({

  preflight:
    "bb8a8325d1d9a9af46b67d2844c8236e6f9c0ecff4b5e66d5c7f63bd8ff0e74c",

  giftCommit:
    "ec4612485265b29e92b32773a243f861e499246b6dbd04385c19579f5d349c02",

  runtime:
    "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d",

  allowlist:
    "b1e0936cfdb2476ae99810670568aca32e87509f6837597d7540f591561a5620"

});

const IDS = Object.freeze({

  round:
    "a707c101-0000-4000-8000-000000000001",

  busyRound:
    "a707c102-0000-4000-8000-000000000002",

  giftB:
    "a707c103-0000-4000-8000-000000000003",

  giftC:
    "a707c104-0000-4000-8000-000000000004",

  invalidGift:
    "a707c105-0000-4000-8000-000000000005"

});

const ROOMS = [

  "lab-pk-room-b",

  "lab-pk-room-c"

];

const SESSIONS = ["201","202"];

const DURATION = 60000;

const checks = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const norm = value =>
  value.trim().replace(/\s+/g," ");

const sleep = ms =>
  new Promise(resolve=>setTimeout(resolve,ms));

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

function pass(name) {

  checks.push(name);

  console.log("[CHECK]",name,"PASS");

}

function pinned(file,expected) {

  const raw = fs.readFileSync(

    path.join(__dirname,file)

  );

  assert.equal(

    hash(raw),

    expected,

    "SOURCE_CHANGED:"+file

  );

  return raw.toString("utf8");

}

/* ==========================================
   REUSE VERIFIED GIFT SAFETY HELPERS

   Remove only the executable entrypoint.
   Never run Gift COMMIT again.
========================================== */

function loadSafetyHelpers() {

  const file =
    "lsp-render-live-gift-repository-commit-lab.js";

  const original = pinned(

    file,

    PIN.giftCommit

  );

  const marker = "\nmain().catch(error=>{";

  assert.equal(

    original.split(marker).length-1,

    1,

    "GIFT_ENTRYPOINT_MISMATCH"

  );

  const code = original.slice(

    0,

    original.indexOf(marker)

  ) + `

module.exports = {

  guard,

  walletValues,

  protectedSnapshot,

  authorized,

  preserve

};

`;

  const filename = path.join(

    __dirname,

    file

  );

  const m = new Module(filename,module);

  m.filename=filename;

  m.paths=module.paths.slice();

  m._compile(code,filename);

  return m.exports;

}

/* ==========================================
   PINNED PK SOURCE & SQL SCOPE
========================================== */

function loadSources() {

  pinned(

    "lsp-render-pk-repository-lab.js",

    PIN.preflight

  );

  const base = require(

    "./lsp-render-pk-repository-lab"

  );

  const src=base.loadSources();

  const queries=base.querySets(src);

  assert.equal(

    hash(src.runtime),

    PIN.runtime

  );

  assert.equal(queries.read.size,11);

  assert.equal(queries.write.size,5);

  assert.equal(

    base.allowlistHash(queries),

    PIN.allowlist

  );

  return {

    ...src,

    queries,

    safety:loadSafetyHelpers()

  };

}

/* ==========================================
   BASELINE AFTER GIFT COMMIT
========================================== */

async function baseline(db,src) {

  const s=await src.h.snapshot(db);

  assert.equal(s.wallets.length,6);

  assert.equal(s.ops.length,24);

  assert.equal(s.ledger.length,29);

  assert.equal(s.holds.length,5);

  assert.ok(

    s.wallets.every(w=>validUid(w.uid))

  );

  function find(coins) {

    const rows=s.wallets.filter(

      w=>String(w.coins)===String(coins)

    );

    assert.equal(rows.length,1);

    return rows[0].uid;

  }

  const a=find(11360);

  const b=find(2650);

  const c=find(220);

  for(const [uid,expected] of [

    [a,[11360,11000,1660,20,17]],

    [b,[2650,60,0,50,6]],

    [c,[220,0,0,220,6]]

  ]) {

    assert.deepEqual(

      src.safety.walletValues(

        s.wallets.find(w=>w.uid===uid)

      ),

      expected.map(String)

    );

  }

  const other=s.wallets.filter(

    w=>![a,b,c].includes(w.uid)

  );

  assert.equal(other.length,3);

  for(const w of other) {

    assert.deepEqual(

      src.safety.walletValues(w),

      ["0","0","0","0","0"]

    );

  }

  assert.deepEqual(

    s.holds.map(x=>x.status).sort(),

    [

      "finalized",

      "finalized",

      "finalized",

      "released",

      "released"

    ]

  );

  for(const [type,count] of [

    ["payment.order.create",3],

    ["payment.sepay.credit",3],

    ["topup.admin",2],

    ["gift.live.send",2],

    ["pk.round.open",0],

    ["pk.round.settle",0]

  ]) {

    assert.equal(

      s.ops.filter(

        x=>x.operation_type===type

      ).length,

      count

    );

  }

  assert.ok(

    !s.ops.some(

      x=>

        Object.values(IDS).includes(

          x.request_id

        ) ||

        x.receipt?.roundId===IDS.round ||

        x.receipt?.pkRoundId===IDS.round

    ),

    "PK_CHECKPOINT_ALREADY_STARTED_RECONCILE"

  );

  src.h.reconcile(s);

  return {

    old:s,

    a,b,c

  };

}

/* ==========================================
   REAL PK DATABASE LAB
========================================== */

async function run(src) {

  src.safety.guard(src);

  const url=src.previous.validateUrl(

    process.env.RESTORE_URL

  );

  const parsed=new URL(url);

  assert.equal(parsed.pathname,"/"+DB);

  assert.equal(

    decodeURIComponent(parsed.username),

    USER

  );

  const {Client,Pool}=require("pg");

  const options={

    connectionString:url,

    ssl:{

      rejectUnauthorized:false

    },

    connectionTimeoutMillis:5000,

    statement_timeout:15000,

    lock_timeout:5000,

    idle_in_transaction_session_timeout:30000,

    application_name:

      "LSP-V22-PK-Repository"

  };

  const observer=new Client(options);

  let writerPool=null;

  let connected=false;

  let poisoned=false;

  const commits=[];

  observer.on("error",()=>{

    poisoned=true;

  });

  try {

    await observer.connect();

    connected=true;

    await src.h.verifyConnection(observer);

    await observer.query(

      "SET default_transaction_read_only=on"

    );

    const lock=await observer.query(`

      SELECT

        pg_try_advisory_lock($1::bigint)
          AS locked,

        pg_backend_pid() AS pid

    `,[LOCK]);

    assert.equal(

      lock.rows[0].locked,

      true,

      "LAB_BUSY"

    );

    const parentPid=lock.rows[0].pid;

    const peers=await observer.query(`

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

    /* Manifest and private database */

    const access=await observer.query(`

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

    const tables=await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid=c.relnamespace

      WHERE left(n.nspname,4)='lsp_'

      AND c.relkind='r'

    `);

    assert.equal(tables.rows[0].n,28);

    pass("MANIFEST_V10_AND_PRIVATE_DATABASE");

    const ctx=await baseline(

      observer,

      src

    );

    pass("GIFT_COMMIT_BASELINE_PRESERVED");

    const protectedBefore=

      await src.safety.protectedSnapshot(

        observer

      );

    const usersFile=

      "/opt/render/project/data/users.json";

    const jsonBefore=

      src.h.legacyJsonSnapshot(usersFile);

    async function auth(...uids) {

      for(const uid of uids) {

        if(

          !await src.safety.authorized(

            observer,

            uid

          )

        ) {

          return false;

        }

      }

      return true;

    }

    const hostAuth=()=>auth(ctx.b,ctx.c);

    assert.equal(

      await auth(ctx.a,ctx.b,ctx.c),

      true

    );

    pass("THREE_SYNTHETIC_ACCOUNTS_AUTHORIZED");

    writerPool=new Pool({

      ...options,

      max:2,

      idleTimeoutMillis:10000

    });

    writerPool.on("error",()=>{

      poisoned=true;

    });

    async function verifyLock() {

      src.safety.guard(src);

      assert.equal(poisoned,false);

      const r=await observer.query(`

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
       FIXED PK TEST INPUT
    ====================================== */

    const openInput={

      roundId:IDS.round,

      hosts:[ctx.b,ctx.c],

      rooms:[...ROOMS],

      sessions:[...SESSIONS],

      durationMs:DURATION

    };

    const giftB={

      fromUid:ctx.a,

      toUid:ctx.b,

      requestId:IDS.giftB,

      source:"sfu",

      roomId:ROOMS[0],

      giftId:"rose",

      quantity:1,

      unitCost:"10",

      liveSession:SESSIONS[0],

      pkRoundId:null,

      autoPk:true

    };

    const giftC={

      ...giftB,

      toUid:ctx.c,

      requestId:IDS.giftC,

      roomId:ROOMS[1],

      liveSession:SESSIONS[1],

      quantity:5

    };

    const gifts=new Map([

      [IDS.giftB,giftB],

      [IDS.giftC,giftC]

    ]);

    let openedReceipt=null;

    const scope="pk:round:"+IDS.round;

    const busyScope=

      "pk:round:"+IDS.busyRound;

    const giftScope="gift:user:"+ctx.a;

    const permittedUids=[

      ctx.a,ctx.b,ctx.c

    ];

    const allowedLocks=new Set([

      ...permittedUids.map(

        uid=>"lsp-account-lifecycle:"+uid

      ),

      ...[ctx.b,ctx.c].map(

        uid=>JSON.stringify([

          "pk-host-v2",uid

        ])

      ),

      ...ROOMS.map(

        room=>JSON.stringify([

          "pk-room-v2",room

        ])

      ),

      JSON.stringify([scope,"open"]),

      JSON.stringify([busyScope,"open"]),

      ...[

        IDS.giftB,

        IDS.giftC,

        IDS.invalidGift

      ].map(

        id=>JSON.stringify([giftScope,id])

      )

    ]);

    function validateUidParams(value) {

      if(Array.isArray(value)) {

        value.forEach(validateUidParams);

        return;

      }

      if(typeof value!=="string")return;

      for(const uid of value.match(

        /runtime-v6-[a-f0-9]{32}/g

      ) || []) {

        assert.ok(

          permittedUids.includes(uid),

          "FOREIGN_PK_UID"

        );

      }

    }

    /* ======================================
       VERIFY EVERY NEW OPERATION RECEIPT
    ====================================== */

    function validateOperation(

      params,

      mode,

      input

    ) {

      const receipt=JSON.parse(params[5]);

      assert.equal(

        receipt.operationId,

        params[0]

      );

      const type=params[3];

      if(mode==="open") {

        assert.equal(type,"pk.round.open");

        assert.equal(input.roundId,IDS.round);

        assert.equal(params[1],scope);

        assert.equal(params[2],"open");

        assert.equal(receipt.roundId,IDS.round);

        assert.deepEqual(

          receipt.hosts,

          openInput.hosts

        );

        assert.deepEqual(receipt.rooms,ROOMS);

        assert.deepEqual(

          receipt.sessions,

          SESSIONS

        );

        assert.equal(receipt.status,"playing");

        assert.ok(

          Number.isSafeInteger(receipt.startAt)

        );

        assert.equal(

          receipt.endAt-receipt.startAt,

          DURATION

        );

        assert.deepEqual(receipt.entries,[]);

        assert.equal(

          params[4],

          hash(JSON.stringify([

            type,

            IDS.round,

            openInput.hosts,

            ROOMS,

            SESSIONS,

            DURATION

          ]))

        );

      } else if(mode==="gift") {

        assert.equal(type,"gift.live.send");

        const expected=gifts.get(

          input.requestId

        );

        assert.ok(

          expected,

          "UNAPPROVED_PK_GIFT_MUTATION"

        );

        assert.ok(openedReceipt);

        assert.equal(params[1],giftScope);

        assert.equal(

          params[2],

          expected.requestId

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

        assert.equal(

          receipt.operationType,

          type

        );

        assert.equal(

          receipt.pkRoundId,

          IDS.round

        );

        assert.equal(

          receipt.status,

          "completed"

        );

        assert.ok(

          Number.isSafeInteger(

            receipt.pkAcceptedAt

          )

        );

        assert.ok(

          receipt.pkAcceptedAt>=

            openedReceipt.startAt &&

          receipt.pkAcceptedAt<

            openedReceipt.endAt

        );

        assert.equal(

          params[4],

          hash(JSON.stringify([

            type,

            expected.fromUid,

            expected.toUid,

            expected.source,

            expected.roomId,

            expected.giftId,

            expected.quantity,

            expected.unitCost,

            expected.liveSession,

            {autoPk:true}

          ]))

        );

        const amount=(

          BigInt(expected.unitCost)*

          BigInt(expected.quantity)

        ).toString();

        assert.equal(receipt.amount,amount);

        assert.deepEqual(

          receipt.entries.map(

            e=>[

              e.uid,

              e.asset,

              String(e.delta)

            ]

          ),

          [

            [ctx.a,"coins","-"+amount],

            [ctx.a,"coin_sent",amount],

            [

              expected.toUid,

              "coin_received",

              amount

            ]

          ]

        );

        for(const e of receipt.entries) {

          assert.equal(

            BigInt(e.balanceBefore)+

            BigInt(e.delta),

            BigInt(e.balanceAfter)

          );

          assert.ok(

            BigInt(e.balanceAfter)>=0n

          );

        }

      } else if(mode==="settle") {

        assert.equal(type,"pk.round.settle");

        assert.ok(openedReceipt);

        assert.equal(params[1],scope);

        assert.equal(params[2],"settle");

        assert.equal(receipt.roundId,IDS.round);

        assert.equal(receipt.status,"finished");

        assert.equal(receipt.reason,"timeout");

        assert.deepEqual(

          receipt.hosts,

          openInput.hosts

        );

        assert.deepEqual(receipt.rooms,ROOMS);

        assert.deepEqual(

          receipt.sessions,

          SESSIONS

        );

        assert.equal(

          receipt.startAt,

          openedReceipt.startAt

        );

        assert.equal(

          receipt.endAt,

          openedReceipt.endAt

        );

        assert.ok(

          receipt.settledAt>=receipt.endAt

        );

        assert.deepEqual(

          receipt.scores,

          ["10","50"]

        );

        assert.equal(

          receipt.winnerRoom,

          ROOMS[1]

        );

        assert.deepEqual(receipt.entries,[]);

        assert.equal(

          params[4],

          hash(JSON.stringify([

            type,

            IDS.round

          ]))

        );

      } else {

        throw Error(

          "WRITE_OUTSIDE_PK_MUTATION_SCOPE"

        );

      }

      return {

        type,

        requestId:params[2],

        receipt

      };

    }

    /* ======================================
       STRICT PK TRANSACTION TRANSPORT
    ====================================== */

    function scopedPool(mode,input={}) {

      return {

        async connect() {

          await verifyLock();

          const real=

            await writerPool.connect();

          try {

            await src.h.verifyConnection(real);

          } catch(error) {

            poisoned=true;

            real.release(true);

            throw error;

          }

          let active=false;

          let released=false;

          let operation=null;

          let walletIndex=0;

          let ledgerIndex=0;

          return {

            async query(text,params=[]) {

              assert.equal(released,false);

              const q=norm(text);

              if(q==="ROLLBACK") {

                const r=await real.query(q);

                active=false;

                console.log(

                  "[PK SQL] ROLLBACK"

                );

                return r;

              }

              assert.equal(poisoned,false);

              if(

                q===

                "BEGIN ISOLATION LEVEL READ COMMITTED"

              ) {

                assert.equal(active,false);

                await verifyLock();

                const r=await real.query(q);

                active=true;

                return r;

              }

              assert.equal(active,true);

              if(

                q===

                "SET LOCAL synchronous_commit = on"

              ) {

                return real.query(q);

              }

              if(q==="COMMIT") {

                await verifyLock();

                if(operation) {

                  const count=

                    operation.receipt.entries.length;

                  assert.equal(walletIndex,count);

                  assert.equal(ledgerIndex,count);

                } else {

                  assert.equal(walletIndex,0);

                  assert.equal(ledgerIndex,0);

                }

                try {

                  const r=await real.query(q);

                  assert.equal(

                    r.command,

                    "COMMIT"

                  );

                  active=false;

                  if(operation) {

                    commits.push({

                      type:operation.type,

                      requestId:

                        operation.requestId,

                      operationId:

                        operation.receipt.operationId

                    });

                  }

                  console.log(

                    "[PK SQL] COMMIT",

                    operation?.type ||

                    "read_or_replay"

                  );

                  return r;

                } catch(error) {

                  poisoned=true;

                  throw error;

                }

              }

              assert.ok(

                src.queries.read.has(q) ||

                src.queries.write.has(q),

                "UNAPPROVED_PK_SQL"

              );

              params.forEach(validateUidParams);

              if(q.startsWith(

                "SELECT pg_advisory_xact_lock("

              )) {

                assert.equal(params.length,1);

                assert.ok(

                  allowedLocks.has(params[0]),

                  "FOREIGN_PK_LOCK"

                );

              }

              if(q.startsWith(

                "SELECT payload_sha256, receipt"

              )) {

                if(mode==="open") {

                  assert.deepEqual(

                    params,

                    [

                      "pk:round:"+input.roundId,

                      "open"

                    ]

                  );

                } else {

                  assert.equal(mode,"gift");

                  assert.deepEqual(

                    params,

                    [

                      giftScope,

                      input.requestId

                    ]

                  );

                }

              }

              if(q.startsWith(

                "SELECT request_id, receipt"

              )) {

                assert.deepEqual(params,[scope]);

              }

              if(q.startsWith(

                "SELECT receipt FROM lsp_runtime.operations"

              )) {

                assert.equal(mode,"gift");

                assert.deepEqual(

                  params,

                  ["archive:live-gift:"+ctx.a]

                );

              }

              if(q.startsWith(

                "SELECT o.operation_id"

              )) {

                assert.equal(mode,"open");

                assert.deepEqual(

                  params,

                  [

                    openInput.hosts,

                    ROOMS

                  ]

                );

              }

              if(q.startsWith(

                "SELECT o.receipt->>'roundId' AS id"

              )) {

                assert.equal(mode,"gift");

                assert.deepEqual(

                  params,

                  [input.roomId]

                );

                assert.ok(

                  ROOMS.includes(input.roomId)

                );

              }

              if(q.startsWith(

                "SELECT receipt->>'roomId' AS room_id"

              )) {

                assert.deepEqual(

                  params,

                  [IDS.round]

                );

              }

              if(q.startsWith(

                "SELECT o.receipt FROM"

              )) {

                assert.equal(mode,"list");

                assert.deepEqual(params,[10]);

              }

              if(q.includes("FOR UPDATE")) {

                const expected=mode==="open"

                  ? openInput.hosts

                  : [ctx.a,input.toUid];

                assert.ok(

                  mode==="open" ||

                  mode==="gift"

                );

                assert.deepEqual(

                  [...params[0]].sort(),

                  [...expected].sort()

                );

              }

              if(q.startsWith(

                "INSERT INTO lsp_runtime.operations"

              )) {

                assert.equal(operation,null);

                operation=validateOperation(

                  params,

                  mode,

                  input

                );

              }

              if(q.startsWith(

                "UPDATE lsp_runtime.wallets"

              )) {

                assert.equal(mode,"gift");

                assert.ok(operation);

                assert.equal(

                  operation.type,

                  "gift.live.send"

                );

                assert.equal(

                  walletIndex,

                  ledgerIndex

                );

                const e=

                  operation.receipt.entries[

                    walletIndex

                  ];

                assert.ok(e);

                assert.ok(

                  q.includes(

                    "SET "+e.asset+" = $2"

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

              if(q.startsWith(

                "INSERT INTO lsp_runtime.ledger"

              )) {

                assert.equal(mode,"gift");

                assert.ok(operation);

                assert.equal(

                  walletIndex,

                  ledgerIndex+1

                );

                const e=

                  operation.receipt.entries[

                    ledgerIndex

                  ];

                assert.ok(e);

                assert.deepEqual(

                  params.map(String),

                  [

                    e.uid,

                    e.revision,

                    operation.receipt.operationId,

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
       VERIFIED ACTUAL REPOSITORY CORE
    ====================================== */

    function repository(mode,input={}) {

      const pool=scopedPool(mode,input);

      return src.core.createRepositoryCore(

        pool,

        {

          requireLiveGiftAuthorization:true,

          productionPkEnabled:true,

          labPkEnabled:false,

          labGameEnabled:false,

          validateUid(uid) {

            assert.ok(

              permittedUids.includes(uid),

              "FOREIGN_REPOSITORY_UID"

            );

          },

          validateActor() {

            throw Error(

              "ADMIN_OUTSIDE_PK_SCOPE"

            );

          },

          async run(work) {

            try {

              return await src.core.runTransaction(

                pool,

                work,

                {

                  database:DB,

                  username:USER

                }

              );

            } catch(error) {

              if(

                error.code===

                "COMMIT_OUTCOME_UNKNOWN"

              ) {

                poisoned=true;

              }

              throw error;

            }

          }

        }

      );

    }

    function open(

      input=openInput,

      authorize=hostAuth

    ) {

      return repository(

        "open",

        input

      ).openPkRound({

        ...input,

        assertAuthorized:authorize

      });

    }

    function send(input) {

      return repository(

        "gift",

        input

      ).sendLiveGift({

        ...input,

        assertAuthorized:()=>auth(

          input.fromUid,

          input.toUid

        )

      });

    }

    function state() {

      const repo=repository("state");

      return src.pkAdapter.createPkRuntime(

        repo

      ).state(IDS.round);

    }

    function settle() {

      return repository(

        "settle"

      ).settlePkRound(IDS.round);

    }

    function unsettled() {

      return repository(

        "list"

      ).listUnsettledPkRounds(10);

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
       TEST 1: PERSISTENT PK OPEN
    ====================================== */

    const opened=await open();

    assert.equal(opened.reused,false);

    openedReceipt=opened.receipt;

    assert.equal(

      openedReceipt.status,

      "playing"

    );

    const afterOpen=await snapshot();

    assert.equal(afterOpen.ops.length,25);

    assert.deepEqual(

      afterOpen.wallets,

      ctx.old.wallets

    );

    assert.deepEqual(

      afterOpen.ledger,

      ctx.old.ledger

    );

    assert.deepEqual(

      afterOpen.holds,

      ctx.old.holds

    );

    src.safety.preserve(ctx.old,afterOpen);

    const activeRounds=await unsettled();

    assert.equal(activeRounds.length,1);

    assert.equal(

      activeRounds[0].roundId,

      IDS.round

    );

    pass("PERSISTENT_PK_OPEN_REAL_COMMIT");

    /* ======================================
       TEST 2: OPEN REPLAY
    ====================================== */

    const reopened=await open();

    assert.equal(reopened.reused,true);

    assert.deepEqual(

      reopened.receipt,

      openedReceipt

    );

    await unchanged(afterOpen);

    pass("PK_OPEN_REPLAY_NO_DUPLICATE");

    /* ======================================
       TEST 3: REPLAY AUTHORIZATION REVOCATION
    ====================================== */

    let authCalls=0;

    await assert.rejects(

      ()=>open(openInput,async()=>{

        authCalls++;

        const valid=await hostAuth();

        return valid && authCalls===1;

      }),

      {code:"PK_AUTHORIZATION_DENIED"}

    );

    assert.equal(authCalls,2);

    await unchanged(afterOpen);

    pass("PK_OPEN_REVOKED_REPLAY_BLOCKED");

    /* ======================================
       TEST 4: PARTICIPANT CONFLICT
    ====================================== */

    await assert.rejects(

      ()=>open({

        ...openInput,

        roundId:IDS.busyRound

      }),

      {code:"PK_PARTICIPANT_BUSY"}

    );

    await unchanged(afterOpen);

    pass("CONCURRENT_PARTICIPANT_CONFLICT");

    /* ======================================
       TEST 5: EARLY SETTLEMENT DENIED
    ====================================== */

    await assert.rejects(

      ()=>settle(),

      {code:"PK_ROUND_STILL_PLAYING"}

    );

    await unchanged(afterOpen);

    pass("EARLY_SETTLEMENT_BLOCKED");

    /* ======================================
       TEST 6: WRONG HOST SESSION
    ====================================== */

    await assert.rejects(

      ()=>send({

        ...giftB,

        requestId:IDS.invalidGift,

        liveSession:"999",

        autoPk:false,

        pkRoundId:IDS.round

      }),

      {code:"PK_GIFT_PARTICIPANT_MISMATCH"}

    );

    await unchanged(afterOpen);

    pass("PK_GIFT_SESSION_MISMATCH_ROLLBACK");

    /* ======================================
       TEST 7: AUTO PK GIFT HOST B
    ====================================== */

    const first=await send(giftB);

    assert.equal(first.reused,false);

    assert.equal(first.receipt.amount,"10");

    assert.equal(

      first.receipt.pkRoundId,

      IDS.round

    );

    const afterB=await snapshot();

    assert.equal(afterB.ops.length,26);

    assert.equal(afterB.ledger.length,32);

    src.h.reconcile(afterB);

    const scoreB=await state();

    assert.deepEqual(

      scoreB.scores,

      [10,0]

    );

    pass("AUTO_PK_GIFT_HOST_B_REAL_COMMIT");

    /* ======================================
       TEST 8: AUTO PK COMBO HOST C
    ====================================== */

    const second=await send(giftC);

    assert.equal(second.reused,false);

    assert.equal(second.receipt.amount,"50");

    assert.equal(

      second.receipt.pkRoundId,

      IDS.round

    );

    const afterGifts=await snapshot();

    assert.equal(afterGifts.ops.length,27);

    assert.equal(afterGifts.ledger.length,35);

    src.safety.preserve(afterB,afterGifts);

    src.h.reconcile(afterGifts);

    pass("AUTO_PK_COMBO_HOST_C_REAL_COMMIT");

    /* ======================================
       TEST 9: ACTUAL PK ADAPTER SCORE
    ====================================== */

    const score=await state();

    assert.equal(score.phase,"playing");

    assert.deepEqual(score.scores,[10,50]);

    assert.deepEqual(score.rooms,ROOMS);

    assert.deepEqual(

      score.hosts,

      openInput.hosts

    );

    console.log(

      "[PK SCORE]",

      score.scores.join(" : ")

    );

    pass("AUTHORITATIVE_PK_SCORE_10_50");

    /* ======================================
       TEST 10: PK GIFT REPLAY
    ====================================== */

    const replay=await send(giftC);

    assert.equal(replay.reused,true);

    assert.deepEqual(

      replay.receipt,

      second.receipt

    );

    const replayScore=await state();

    assert.deepEqual(

      replayScore.scores,

      [10,50]

    );

    await unchanged(afterGifts);

    pass("PK_GIFT_REPLAY_NO_DUPLICATE_SCORE");

    /* ======================================
       DATABASE CLOCK WAIT

       No artificial time manipulation.
       No timer-driven financial mutation.
    ====================================== */

    console.log(

      "[PK CLOCK]",

      "WAITING_FOR_DATABASE_END_AT"

    );

    const deadline=Date.now()+90000;

    while(true) {

      await verifyLock();

      const r=await observer.query(`

        SELECT FLOOR(

          EXTRACT(EPOCH FROM clock_timestamp())

          * 1000

        )::bigint::text AS now

      `);

      const now=Number(r.rows[0].now);

      assert.ok(Number.isSafeInteger(now));

      if(now>=openedReceipt.endAt)break;

      assert.ok(

        Date.now()<deadline,

        "PK_DATABASE_CLOCK_TIMEOUT"

      );

      await sleep(

        Math.min(

          1000,

          Math.max(

            50,

            openedReceipt.endAt-now

          )

        )

      );

    }

    /* ======================================
       TEST 11: CONCURRENT SETTLEMENT

       Exactly one new mutation COMMIT.
    ====================================== */

    const outcomes=await Promise.allSettled([

      settle(),

      settle()

    ]);

    const failed=outcomes.find(

      x=>x.status==="rejected"

    );

    if(failed) {

      poisoned=true;

      throw failed.reason;

    }

    const results=outcomes.map(x=>x.value);

    assert.deepEqual(

      results.map(x=>x.reused).sort(),

      [false,true]

    );

    assert.deepEqual(

      results[0].receipt,

      results[1].receipt

    );

    const settled=results[0].receipt;

    assert.equal(settled.status,"finished");

    assert.equal(settled.reason,"timeout");

    assert.deepEqual(

      settled.scores,

      ["10","50"]

    );

    assert.equal(

      settled.winnerRoom,

      ROOMS[1]

    );

    const finalState=await state();

    assert.equal(finalState.phase,"finished");

    assert.deepEqual(

      finalState.scores,

      [10,50]

    );

    assert.equal(

      finalState.winnerRoom,

      ROOMS[1]

    );

    assert.deepEqual(await unsettled(),[]);

    pass("CONCURRENT_PK_SETTLEMENT_ONE_COMMIT");

    /* ======================================
       FINAL RECONCILIATION
    ====================================== */

    const end=await snapshot();

    assert.equal(end.wallets.length,6);

    assert.equal(end.ops.length,28);

    assert.equal(end.ledger.length,35);

    assert.equal(end.holds.length,5);

    assert.deepEqual(

      end.holds,

      ctx.old.holds

    );

    assert.deepEqual(

      end.wallets,

      afterGifts.wallets

    );

    assert.deepEqual(

      end.ledger,

      afterGifts.ledger

    );

    src.safety.preserve(ctx.old,end);

    src.safety.preserve(afterGifts,end);

    src.h.reconcile(end);

    for(const [uid,expected] of [

      [ctx.a,[11300,11000,1720,20,21]],

      [ctx.b,[2650,70,0,50,7]],

      [ctx.c,[220,50,0,220,7]]

    ]) {

      assert.deepEqual(

        src.safety.walletValues(

          end.wallets.find(w=>w.uid===uid)

        ),

        expected.map(String)

      );

    }

    assert.deepEqual(

      end.wallets.filter(

        w=>!permittedUids.includes(w.uid)

      ),

      ctx.old.wallets.filter(

        w=>!permittedUids.includes(w.uid)

      )

    );

    pass("FINAL_PK_WALLET_LEDGER_RECONCILIATION");

    assert.deepEqual(

      commits.map(c=>[c.type,c.requestId]),

      [

        ["pk.round.open","open"],

        ["gift.live.send",IDS.giftB],

        ["gift.live.send",IDS.giftC],

        ["pk.round.settle","settle"]

      ]

    );

    const previousIds=new Set(

      ctx.old.ops.map(x=>x.operation_id)

    );

    const added=end.ops.filter(

      x=>!previousIds.has(x.operation_id)

    );

    assert.equal(added.length,4);

    for(const commit of commits) {

      assert.ok(

        added.some(

          row=>

            row.operation_id===

              commit.operationId &&

            row.operation_type===

              commit.type &&

            row.request_id===

              commit.requestId

        )

      );

    }

    assert.ok(

      !end.ops.some(

        x=>

          x.actor_scope===busyScope ||

          x.request_id===IDS.invalidGift

      )

    );

    pass("FOUR_REAL_PK_COMMITS_VERIFIED");

    assert.deepEqual(

      await src.safety.protectedSnapshot(

        observer

      ),

      protectedBefore

    );

    assert.deepEqual(

      src.h.legacyJsonSnapshot(usersFile),

      jsonBefore

    );

    pass("PROTECTED_ACCOUNT_AND_JSON_UNCHANGED");

    await verifyLock();

    assert.equal(poisoned,false);

    assert.equal(checks.length,18);

    console.log(

      "\n[PK REAL COMMIT REPORT]",

      JSON.stringify({

        version:VERSION,

        checksPassed:checks.length,

        realBusinessCommits:commits.length,

        authenticationCommits:0,

        pkOpenCommits:1,

        pkGiftCommits:2,

        pkSettlementCommits:1,

        accounts:6,

        operations:28,

        ledger:35,

        holds:5,

        reservedHolds:0,

        score:[10,50],

        winner:"Host C",

        pkStatus:"finished",

        unsettledPkRounds:0,

        senderCoins:11300,

        senderSent:1720,

        hostBReceived:70,

        hostCReceived:50,

        historicalRowsPreserved:true,

        protectedAccountDataUnchanged:true,

        usersJsonUnchanged:true,

        actualSocketIntegration:false,

        productionCutover:false,

        status:

          "PASS_PERSISTENT_PK_REPOSITORY_REAL_COMMIT"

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

    vm.compileFunction(src.runtime,[

      "require",

      "module",

      "__filename",

      "__dirname"

    ]);

    for(const name of [

      "guard",

      "walletValues",

      "protectedSnapshot",

      "authorized",

      "preserve"

    ]) {

      assert.equal(

        typeof src.safety[name],

        "function"

      );

    }

    console.log(

      "[PK COMMIT PREFLIGHT]",

      JSON.stringify({

        version:VERSION,

        pinnedRuntime:true,

        pinnedAllowlist:true,

        reusedGiftSafetyHelpers:true,

        sqlReadTemplates:11,

        sqlWriteTemplates:5,

        databaseConnected:false,

        financialMutationCount:0,

        status:"PASS_PK_COMMIT_PREFLIGHT"

      },null,2)

    );

    return;

  }

  await run(src);

}

main().catch(error=>{

  console.error(

    "[PK COMMIT LAB FAILED]",

    error.code || error.name,

    error.message

  );

  console.error(

    "[SAFETY]",

    "STOP_AND_RECONCILE_BEFORE_RETRY"

  );

  process.exitCode=1;

});