"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.5B.3B.1

   ACTUAL HTTP PAYMENT REPLAY LAB

   EXISTING SYNTHETIC RECEIPTS
   READ-ONLY FINANCIAL TRANSACTIONS
   NO EXTERNAL PAYMENT
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.5B.3B.1";

const PREV =
  "lsp-render-financial-completion-lab.js";

const SELF =
  "./lsp-render-payment-http-replay-lab";

const PIN = Object.freeze({

  completion:
    "260c960adfffd7eb325e85cc6c85a34317f5ed2c63b67e184b06454b347ad0d7",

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

const paymentSource =
  require("./lsp-render-payment-source-lab");

const paymentCredit =
  require("./lsp-render-payment-credit-lab");


/* ==========================================
   STRICT SOURCE TRANSFORM
========================================== */

function once(s,a,b) {

  assert.equal(
    s.split(a).length-1,
    1,
    "PATCH_MISMATCH:"+a.slice(0,100)
  );

  return s.replace(a,()=>b);

}

function compile(file,code,extra={}) {

  const filename =
    path.join(__dirname,file);

  const m = new Module(filename,module);

  m.filename = filename;
  m.paths = module.paths.slice();

  Object.assign(m,extra);

  m._compile(code,filename);

  m.loaded = true;

  return m.exports;

}


/* ==========================================
   REUSE BOTH VERIFIED PAYMENT PATCHES
========================================== */

function runtimePatch(s) {

  return paymentCredit.runtimePatch(
    paymentSource.runtimePatch(s)
  );

}

function applicationPatch(s) {

  return paymentCredit.applicationPatch(
    paymentSource.applicationPatch(s)
  );

}


/* ==========================================
   EXACT PAYMENT READ SQL

   Never expand financial write permission.
========================================== */

function queryPatch(q,rt) {

  const a = rt.indexOf(
    "async function getPaymentOrder(invoice)"
  );

  const b = rt.indexOf(
    "async function creditPaymentOrder(input)",
    a
  );

  assert.ok(a>=0 && b>a);

  const section = rt.slice(a,b);

  const queries = [

    ...section.matchAll(
      /client\.query\(\s*`([\s\S]*?)`/g
    )

  ];

  assert.equal(queries.length,1);

  const paymentRead = norm(queries[0][1]);

  assert.ok(
    paymentRead.startsWith("SELECT ")
  );

  q.write = new Set(

    [...q.write].filter(sql=>

      sql.startsWith("SELECT ") &&
      !/\bFOR UPDATE\b/i.test(sql)

    )

  );

  q.write.add(paymentRead);

  return q;

}


/* ==========================================
   VERIFY COMPLETED PAYMENT BASELINE
========================================== */

async function baseline(
  db,
  unusedUid,
  snapshot,
  reconcile
) {

  const s = await snapshot(db);

  assert.equal(s.wallets.length,3);
  assert.equal(s.ops.length,18);
  assert.equal(s.ledger.length,17);
  assert.equal(s.holds.length,5);

  assert.ok(
    s.wallets.every(x=>validUid(x.uid))
  );

  const a = s.wallets.find(
    x=>String(x.coins)==="11420"
  );

  const b = s.wallets.find(
    x=>String(x.coins)==="2650"
  );

  const admin = s.wallets.find(
    x=>String(x.coins)==="0"
  );

  assert.ok(a && b && admin);

  assert.equal(
    new Set([a.uid,b.uid,admin.uid]).size,
    3
  );

  assert.ok(
    ![a.uid,b.uid,admin.uid]
      .includes(unusedUid)
  );

  for (const [w,c,r,sent,d,rev] of [

    [a,11420,11000,1600,20,13],

    [b,2650,0,0,50,4],

    [admin,0,0,0,0,0]

  ]) {

    assert.deepEqual(

      [
        w.coins,
        w.coin_received,
        w.coin_sent,
        w.coin_deposit,
        w.revision
      ].map(String),

      [c,r,sent,d,rev].map(String)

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

  const orders = s.ops.filter(

    x=>x.operation_type===
      "payment.order.create"

  );

  const credits = s.ops.filter(

    x=>x.operation_type===
      "payment.sepay.credit"

  );

  assert.equal(orders.length,2);
  assert.equal(credits.length,2);

  const payments = [];

  for (const [uid,amount,diamonds,provider] of [

    [a.uid,10000,20,"LAB-V22-PAYMENT-001"],

    [b.uid,20000,50,"LAB-V22-PAYMENT-002"]

  ]) {

    const order = orders.find(

      x=>x.receipt.uid===uid

    )?.receipt;

    const credit = credits.find(

      x=>x.receipt.uid===uid

    )?.receipt;

    assert.ok(order && credit);

    assert.equal(order.invoice,credit.invoice);

    assert.match(
      order.invoice,
      /^LSP[A-F0-9]{20}$/
    );

    assert.equal(order.amountVnd,amount);
    assert.equal(credit.amountVnd,amount);

    assert.equal(order.diamonds,diamonds);
    assert.equal(credit.diamonds,diamonds);

    assert.equal(order.method,"CARD");
    assert.equal(order.mode,"production");
    assert.equal(credit.status,"paid");

    assert.equal(
      credit.providerTransactionId,
      provider
    );

    payments.push({

      invoice:order.invoice,

      uid,

      amountVnd:amount,

      providerTransactionId:provider

    });

  }

  reconcile(s);

  const roles = (await db.query(`

    SELECT uid,

      authorization_data
        ->'account'->>'role' AS role

    FROM lsp_accounts.credentials

    ORDER BY uid

  `)).rows;

  assert.deepEqual(

    roles,

    [a.uid,b.uid,admin.uid]
      .sort()
      .map(uid=>({

        uid,

        role:uid===admin.uid
          ?"admin":"user"

      }))

  );

  return {

    old:s,

    a:a.uid,

    b:b.uid,

    admin:admin.uid,

    payments,

    snapshot,

    reconcile

  };

}


/* ==========================================
   EXISTING DATABASE PARENT

   Never register or delete accounts.
========================================== */

async function openParent(
  url,
  uid,
  base,
  verifyBaseline
) {

  const ctx = await base.openParent(
    url,
    uid
  );

  try {

    const info = await verifyBaseline(
      ctx.db,
      uid
    );

    for (const file of [

      "transfer_auto_settings.json",

      "lsp_pg_orders.json"

    ]) {

      assert.equal(

        fs.existsSync(
          path.join(
            "/opt/render/project/data",
            file
          )
        ),

        false,

        "UNEXPECTED_LEGACY_FIXTURE:"+file

      );

    }

    await ctx.db.query(
      "SET default_transaction_read_only=on"
    );

    console.log(
      "[CHECK] COMPLETED_PAYMENT_BASELINE PASS"
    );

    return {

      ...ctx,

      ...info,

      uid:info.admin

    };

  } catch(error) {

    await ctx.cleanup();

    throw error;

  }

}


/* ==========================================
   NO NEW FINANCIAL FIXTURES
========================================== */

async function createFixtures(
  conn,
  repo,
  admin,
  ids
) {

  assert.equal(ids.length,2);

  assert.ok(ids.every(validUid));
  assert.ok(validUid(admin));
  assert.ok(!ids.includes(admin));

  console.log(
    "[CHECK] PAYMENT_REPLAY_NO_NEW_FIXTURES PASS"
  );

}


/* ==========================================
   RESTRICT EXISTING FINANCIAL ADAPTER
========================================== */

function extend(s) {

  s = once(

    s,

    "SELECT uid FROM lsp_runtime.wallets WHERE coins=12000",

    "SELECT uid FROM lsp_runtime.wallets WHERE coins=11420"

  );

  s = once(

    s,

    "  let fixturePhase=true;\n  const pool = {",

    `  await conn.query(
    "SET default_transaction_read_only = on"
  );

  let fixturePhase=true;
  const pool = {`

  );

  s = once(

    s,

    "          validateParams(params);",

    `          assert.ok(
            q.startsWith("SELECT ") &&
            !/\\bFOR UPDATE\\b/i.test(q),
            "PAYMENT_REPLAY_WRITE_DENIED"
          );

          validateParams(params);`

  );

  s = once(

    s,

    "      getWallet: repo.getWallet,",

    `      getWallet: repo.getWallet,

      getPaymentOrder: repo.getPaymentOrder,

      creditPaymentOrder: repo.creditPaymentOrder,

      createPaymentOrder: async()=>{

        throw Error(
          "PAYMENT_CREATE_OUTSIDE_REPLAY_SCOPE"
        );

      },`

  );

  return s;

}


/* ==========================================
   SYNTHETIC PAYMENT ENVIRONMENT

   Child process only.
   Never inherit real provider credentials.
========================================== */

function finalBoot(s) {

  s = once(

    s,

    'SEPAY_PG_MODE: "sandbox",',

    `SEPAY_PG_MODE: "production",

  SEPAY_PG_MERCHANT_ID: "LAB_ONLY",

  SEPAY_PG_SECRET_KEY: secret(),

  SEPAY_PG_IPN_SECRET: secret(),`

  );

  s = once(

    s,

    "adminPassword: childEnv.LSP_ADMIN_PASSWORD,",

    "ipnSecret: childEnv.SEPAY_PG_IPN_SECRET,"

  );

  s = once(

    s,

    "realFinancialMutationCommitCount: 6, fixtureRequestCommitCount: 3, terminalSettlementCommitCount: 3, metadataCommitCount: 0,",

    `realFinancialMutationCommitCount: 0,

      paymentReplayVerified:true,

      actualPaymentCreateVerified:false,

      externalPayment:false,`

  );

  s = once(

    s,

    'pass("ADMIN_SETTLEMENT_COMMITS_VERIFIED");',

    'pass("PAYMENT_REPLAY_NO_MUTATION_COMMITS_VERIFIED");'

  );

  s = once(

    s,

    "[FINANCIAL API REPORT]",

    "[PAYMENT HTTP REPLAY REPORT]"

  );

  s = once(

    s,

    "PASS_ACTUAL_COMPLETE_SETTLEMENT_INTEGRATION",

    "PASS_ACTUAL_PAYMENT_HTTP_REPLAY"

  );

  s = once(

    s,

    "adminSettlementVerified: true, transferApprovalVerified:true, withdrawalRejectionVerified:true, complementaryDecisionsVerified:true, automaticTransferApprovalVerified:true,",

    "paymentHttpReplayVerified:true,"

  );

  s = once(

    s,

    'version: "V22.0D.3B.4",',

    `version: "${VERSION}",`

  );

  return s;

}


/* ==========================================
   ACTUAL LOOPBACK HTTP REQUESTS
========================================== */

async function runTests(ctx,{

  baseUrl,
  origin,
  ipnSecret,
  pass

}) {

  assert.equal(
    new URL(baseUrl).hostname,
    "127.0.0.1"
  );

  assert.ok(
    typeof ipnSecret==="string" &&
    ipnSecret.length>=32
  );

  const file =
    "/opt/render/project/data/users.json";

  const before = fs.readFileSync(file);

  const stat = fs.statSync(
    file,{bigint:true}
  );


  async function http(
    route,
    body=null,
    secret=null
  ) {

    const url = new URL(route,baseUrl);

    assert.equal(
      url.hostname,
      "127.0.0.1"
    );

    const payload = body===null
      ?null
      :JSON.stringify(body);

    return new Promise((resolve,reject)=>{

      const req = require("node:http").request(

        url,

        {

          method:payload===null
            ?"GET":"POST",

          timeout:10000,

          headers:{

            Origin:origin,

            Host:new URL(origin).host,

            ...(secret===null?{}:{

              "x-secret-key":secret

            }),

            ...(payload===null?{}:{

              "Content-Type":
                "application/json",

              "Content-Length":
                Buffer.byteLength(payload)

            })

          }

        },

        res=>{

          let text="";

          res.setEncoding("utf8");

          res.on("data",x=>text+=x);

          res.on("error",reject);

          res.on("end",()=>{

            let data;

            try {

              data=JSON.parse(text);

            } catch {

              data=null;

            }

            resolve({

              status:res.statusCode,

              data,

              location:res.headers.location

            });

          });

        }

      );

      req.on("error",reject);

      req.on("timeout",()=>

        req.destroy(Error("HTTP_TIMEOUT"))

      );

      req.end(payload);

    });

  }


  function callback(p) {

    return {

      notification_type:"ORDER_PAID",

      order:{

        order_invoice_number:p.invoice,

        order_status:"CAPTURED",

        order_currency:"VND",

        order_amount:p.amountVnd

      },

      transaction:{

        transaction_id:
          p.providerTransactionId,

        transaction_status:"APPROVED",

        transaction_type:"PAYMENT",

        transaction_currency:"VND",

        transaction_amount:p.amountVnd,

        payment_method:"CARD"

      }

    };

  }


  async function unchanged() {

    const now = await ctx.snapshot(ctx.db);

    assert.deepEqual(

      now,

      ctx.old,

      "PAYMENT_REPLAY_MUTATED_DATABASE"

    );

    ctx.reconcile(now);

  }


  /* Actual package endpoint. */

  const packages = await http(
    "/api/card-topup/packages"
  );

  assert.equal(packages.status,200);
  assert.equal(packages.data.ok,true);
  assert.equal(packages.data.enabled,true);

  assert.equal(
    packages.data.packages.length,
    10
  );

  pass("ACTUAL_PAYMENT_PACKAGES");


  const ipn="/api/card-topup/ipn";

  const p=ctx.payments[0];

  /* Callback authentication. */

  for(const secret of [null,"INVALID_SECRET"]) {

    const r=await http(
      ipn,
      callback(p),
      secret
    );

    assert.equal(r.status,401);
    assert.equal(r.data.success,false);

  }

  await unchanged();

  pass("IPN_SECRET_REQUIRED");


  /* Invalid invoice. */

  const invalid=callback(p);

  invalid.order.order_invoice_number=
    "INVALID";

  assert.equal(

    (await http(
      ipn,
      invalid,
      ipnSecret
    )).status,

    400

  );

  pass("IPN_INVALID_INVOICE_DENIED");


  /* Incorrect payment amount. */

  const wrongAmount=callback(p);

  wrongAmount.transaction
    .transaction_amount--;

  assert.equal(

    (await http(
      ipn,
      wrongAmount,
      ipnSecret
    )).status,

    422

  );

  await unchanged();

  pass("IPN_WRONG_AMOUNT_DENIED");


  /* Incorrect payment currency. */

  const wrongCurrency=callback(p);

  wrongCurrency.transaction
    .transaction_currency="USD";

  assert.equal(

    (await http(
      ipn,
      wrongCurrency,
      ipnSecret
    )).status,

    422

  );

  await unchanged();

  pass("IPN_WRONG_CURRENCY_DENIED");


  /* Unknown invoice. */

  const unknown=callback(p);

  unknown.order.order_invoice_number=
    "LSP"+"0".repeat(20);

  assert.ok(

    !ctx.payments.some(x=>

      x.invoice===
        unknown.order.order_invoice_number

    )

  );

  assert.equal(

    (await http(
      ipn,
      unknown,
      ipnSecret
    )).status,

    404

  );

  pass("IPN_UNKNOWN_ORDER_DENIED");


  /* Actual committed payment replay. */

  for(const order of ctx.payments) {

    for(let i=0;i<2;i++) {

      const result=await http(

        ipn,

        callback(order),

        ipnSecret

      );

      assert.equal(result.status,200);

      assert.equal(
        result.data.success,
        true
      );

    }

  }

  await unchanged();

  pass("HTTP_COMMITTED_PAYMENT_REPLAY");


  /* Browser return is never a credit. */

  const result=await http(

    "/api/card-topup/return?result=success&invoice="+
      p.invoice

  );

  assert.equal(result.status,303);

  assert.equal(

    result.location,

    "/topup.html?payment=success&invoice="+
      p.invoice

  );

  await unchanged();

  pass("PAYMENT_RETURN_NO_CREDIT");


  /* Existing financial records unchanged. */

  assert.deepEqual(

    fs.readFileSync(file),

    before

  );

  const after=fs.statSync(
    file,{bigint:true}
  );

  assert.equal(after.mtimeNs,stat.mtimeNs);

  assert.equal(after.ctimeNs,stat.ctimeNs);

  assert.equal(

    fs.existsSync(
      "/opt/render/project/data/lsp_pg_orders.json"
    ),

    false

  );

  pass("PAYMENT_HTTP_JSON_UNCHANGED");

  await unchanged();

  pass("PAYMENT_HTTP_LEDGER_RECEIPTS_UNCHANGED");

  console.log(

    "[PAYMENT HTTP BASELINE]",

    JSON.stringify({

      accounts:3,

      operations:18,

      ledger:17,

      holds:5,

      newBusinessCommits:0,

      replayRequests:4

    })

  );

}


/* ==========================================
   VERIFY ZERO FINANCIAL MUTATION COMMITS
========================================== */

function verifyCommits(log) {

  const commits=[

    ...log.matchAll(
      /\[FIN SQL\] COMMIT ([a-z_.]+)/g
    )

  ].map(x=>x[1]);

  assert.ok(commits.length>=4);

  assert.ok(

    commits.every(
      x=>x==="read_or_replay"
    ),

    "UNEXPECTED_FINANCIAL_COMMIT"

  );

  assert.ok(

    !log.includes(
      "[ACCOUNT API SQL] COMMIT"
    )

  );

  assert.ok(

    log.includes(
      "[CHECK] PAYMENT_REPLAY_NO_NEW_FIXTURES PASS"
    )

  );

}


/* ==========================================
   EXTEND PINNED COMPLETION LAB IN RAM
========================================== */

const raw=fs.readFileSync(

  path.join(__dirname,PREV)

);

assert.equal(

  hash(raw),

  PIN.completion,

  "COMPLETION_LAB_CHANGED"

);

let source=raw.toString("utf8");

source=once(

  source,

  'const SELF = "./lsp-render-financial-completion-lab";',

  `const SELF = "${SELF}";`

);

source=once(

  source,

  "Object.assign(settle,module.next,{",

  `Object.assign(settle,module.next,{

    extraQueries:(q,rt,server)=>
      module.next.queryPatch(
        extraQueries(q,rt,server),
        rt
      ),`

);

source=once(

  source,

  "      baseline,\n\n      openParent,\n\n      createFixtures,",

  `      baseline:(db,uid)=>
        module.payment.baseline(
          db,uid,snapshot,reconcile
        ),

      openParent:(url,uid,base)=>
        module.payment.openParent(
          url,uid,base,
          (db,id)=>module.payment.baseline(
            db,id,snapshot,reconcile
          )
        ),

      createFixtures:module.payment.createFixtures,

      queryPatch:module.payment.queryPatch,`

);

source=once(

  source,

  "      autoPatch,\n\n      runtimeAutoPatch,\n\n      finalBoot,\n\n      extend,\n\n      runTests,\n\n      verifyCommits",

  `      autoPatch:s=>
        module.payment.applicationPatch(
          autoPatch(s)
        ),

      runtimeAutoPatch:s=>
        module.payment.runtimePatch(
          runtimeAutoPatch(s)
        ),

      finalBoot:s=>
        module.payment.finalBoot(
          finalBoot(s)
        ),

      extend:s=>
        module.payment.extend(
          extend(s)
        ),

      runTests:module.payment.runTests,

      verifyCommits:module.payment.verifyCommits`

);

const end=source.lastIndexOf(

  "if (require.main === module) {"

);

assert.ok(end>0);

source=source.slice(0,end);

const lab=compile(

  PREV,

  source,

  {

    payment:{

      baseline,

      openParent,

      createFixtures,

      queryPatch,

      applicationPatch,

      runtimePatch,

      finalBoot,

      extend,

      runTests,

      verifyCommits

    }

  }

);


/* ==========================================
   VERIFY SOURCE CHAIN BEFORE EXECUTION
========================================== */

function verifySources() {

  lab.checkSources();

  assert.equal(

    hash(lab.runtimeSource()),

    PIN.runtime,

    "VERIFIED_PAYMENT_RUNTIME_CHANGED"

  );

  assert.equal(

    hash(lab.applicationSource()),

    PIN.application,

    "VERIFIED_PAYMENT_APPLICATION_CHANGED"

  );

}


function check() {

  verifySources();

  console.log(
    "[CHECK] PAYMENT_SOURCE_FINGERPRINTS PASS"
  );

  for(const [name,code] of Object.entries({

    account:lab.accountSource(),

    runtime:lab.runtimeSource(),

    application:lab.applicationSource(),

    boot:lab.bootSource()

  })) {

    vm.compileFunction(code,[

      "require",

      "module",

      "__filename",

      "__dirname"

    ]);

    console.log(
      "[CHECK]",name,"PASS"
    );

  }

  const q=lab.querySets();

  assert.ok(q.write.size>0);

  assert.ok(

    [...q.write].every(sql=>

      sql.startsWith("SELECT ") &&

      !/\bFOR UPDATE\b/i.test(sql)

    )

  );

  console.log(

    "[CHECK] READ_ONLY_PAYMENT_ALLOWLIST PASS"

  );

  console.log(

    "[PAYMENT HTTP PREFLIGHT]",

    JSON.stringify({

      version:VERSION,

      checks:6,

      readQueries:q.read.size,

      repositoryQueries:q.write.size,

      databaseConnected:false,

      applicationStarted:false,

      realSqlCommits:0,

      productionCutover:false,

      status:"PASS_PAYMENT_HTTP_REPLAY_PREFLIGHT"

    },null,2)

  );

}


module.exports=lab;


if(require.main===module) {

  if(process.argv[2]==="--check") {

    check();

  } else {

    const child=
      process.argv[2]==="--child";

    assert.ok(

      child ||

      process.argv[2]==="--account-api"

    );

    lab.verifyMode(child);

    verifySources();

    if(!child) {

      assert.equal(
        process.env.RENDER,
        "true"
      );

      assert.ok(
        process.env.RENDER_SERVICE_ID
      );

      assert.equal(

        process.env.RENDER_EXTERNAL_URL||"",

        ""

      );

      for(const name of [

        "SEPAY_PG_MERCHANT_ID",

        "SEPAY_PG_SECRET_KEY",

        "SEPAY_PG_IPN_SECRET"

      ]) {

        assert.equal(

          process.env[name],

          undefined,

          "REAL_PAYMENT_CONFIG_FORBIDDEN:"+name

        );

      }

    }

    lab.validateUrl(

      process.env[
        child
          ?"LAB_SQL_URL"
          :"RESTORE_URL"
      ]

    );

    compile(

      "lsp-render-full-boot.js",

      lab.bootSource()

    );

  }

}