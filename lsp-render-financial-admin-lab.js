"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const FILE = "lsp-render-financial-api-lab.js";
const SELF = "./lsp-render-financial-admin-lab";

const hash = x => crypto
  .createHash("sha256")
  .update(x)
  .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = x =>
  /^runtime-v6-[a-f0-9]{32}$/.test(x);


/* ==========================================
   STRICT IN-MEMORY SOURCE PATCHING
========================================== */

function once(s, a, b) {

  assert.equal(
    s.split(a).length - 1,
    1,
    "PATCH_MISMATCH:" + a.slice(0, 90)
  );

  return s.replace(a, () => b);

}

function edit(s, a, b, fn) {

  const i = s.indexOf(a);
  const j = s.indexOf(b, i + a.length);

  assert.ok(
    i >= 0 &&
    j > i &&
    s.indexOf(a, i + a.length) < 0,
    "SECTION_MISMATCH:" + a
  );

  return s.slice(0, i) +
    fn(s.slice(i, j)) +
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

function source(file, sha) {

  const b = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    hash(b),
    sha,
    "SOURCE_CHANGED:" + file
  );

  return b.toString("utf8");

}


/* ==========================================
   FINANCIAL ADMIN AUTHORIZATION

   Recheck authorization before operation
   and immediately before real COMMIT.

   Also applies to historical replay.
========================================== */

function runtimePatch(s) {

  s = once(

    s,

    "  const transaction = (_pool, work) =>",

    `  async function lockSettlementActor(client,input,uids) {

    const check=input.assertAuthorized;

    if (
      policy.requireAdminAuthorization !== true &&
      check === undefined
    ) return async()=>{};

    ensure(
      typeof check === "function",
      "ADMIN_AUTHORIZATION_REQUIRED"
    );

    const ordered=[
      ...new Set([input.actorUid,...uids])
    ].sort((a,b)=>
      Buffer.compare(Buffer.from(a),Buffer.from(b))
    );

    for (const uid of ordered) {

      await client.query(\`
        SELECT pg_advisory_xact_lock(
          hashtextextended($1, 0)
        )
      \`,["lsp-account-lifecycle:"+uid]);

    }

    const recheck=async()=>ensure(
      await check()===true,
      "ADMIN_AUTHORIZATION_DENIED"
    );

    await recheck();

    return recheck;

  }

  const transaction = (_pool, work) =>`

  );


  /* Preserve existing transaction logic.
     Wrap its result with authorization recheck. */

  for (const [name, end, related] of [

    [
      "decideTransfer",

      "async function getSfuGiftSummary(input)",

      `if(policy.requireAdminAuthorization===true)
        ensure(typeof input.assertAuthorized==="function","ADMIN_AUTHORIZATION_REQUIRED");

      const initialSettlement=await readHold(
        client,fromUid,holdId,false,validateUid
      );

      const recheck=await lockSettlementActor(
        client,input,[fromUid,initialSettlement.receipt.toUid]
      );`
    ],

    [
      "updateWithdrawalMeta",

      "async function decideWithdrawal(input)",

      `const recheck=await lockSettlementActor(
        client,input,[uid]
      );`
    ],

    [
      "decideWithdrawal",

      "async function debitAdminWallet(input)",

      `const recheck=await lockSettlementActor(
        client,input,[uid]
      );`
    ]

  ]) {

    s = edit(

      s,

      `async function ${name}(input)`,

      end,

      x => {

        x = once(

          x,

          "return transaction(pool, async client => {",

          `return transaction(pool, async client => {
      ${related}
      const result = await (async()=>{`

        );

        if (name === "decideTransfer") {

          x = once(

            x,

            "const toUid = initial.receipt.toUid;",

            `const toUid = initial.receipt.toUid;

      ensure(
        toUid===initialSettlement.receipt.toUid,
        "TRANSFER_HOLD_CHANGED"
      );`

          );

        }

        const i = x.lastIndexOf("});");

        assert.ok(i > 0);

        return x.slice(0, i) +

          `})();
      await recheck();
      return result;
    });` +

          x.slice(i + 3);

      }

    );

  }

  return s;

}


/* ==========================================
   TRANSFER ADAPTER AUTHORIZATION FORWARDING
========================================== */

function adapterSource() {

  let s = source(

    "lsp-diamond-transfer-adapter.js",

    "b372409ff17342c21a9f362cec6d6f8c023283b8d0f99a501f8543c131703f81"

  );

  return edit(

    s,

    "async function decide(input)",

    "async function listAdmin",

    x => once(

      x,

      "      action\n\n    });",

      "      action,\n      assertAuthorized: input.assertAuthorized\n\n    });"

    )

  );

}


/* ==========================================
   REMOVE JSON FROM SQL ADMIN DECISIONS

   Actual application code.
   Patched only in Lab memory.
========================================== */

function serverPatch(s) {

  s = once(

    s,

    "async function handleDiamondTransferAction(req, res) {",

    `async function lspPrepareSqlSettlement(req,uids,creditRecipient=null) {

  const actorUid=req.lspAdminActorUid;

  const session=getLspAdminSession(req);

  const denied=()=>Object.assign(
    Error("ADMIN_AUTH_REQUIRED"),
    {code:"ADMIN_AUTH_REQUIRED"}
  );

  if (
    !actorUid ||
    !session ||
    session.session.actorUid!==actorUid ||
    !isLspAllowedOrigin(req.get("origin")||"")
  ) throw denied();

  const ids=[...new Set([actorUid,...uids])];

  const first=await lspReadAdminFinancialAccounts(ids);

  const actor=first.get(actorUid);

  if(
    actor?.role!=="admin" ||
    actor.blocked!==false
  ) throw denied();

  if(
    creditRecipient &&
    first.get(creditRecipient)?.blocked!==false
  ) throw Object.assign(
    Error("RECIPIENT_UNAVAILABLE"),
    {code:"RECIPIENT_UNAVAILABLE"}
  );

  const authorized=async()=>{

    const accounts=await lspReadAdminFinancialAccounts(ids);

    const latest=getLspAdminSession(req);

    const a=accounts.get(actorUid);

    return (
      lspSqlAccountReady() &&
      lspSqlTransferEnabled() &&
      latest?.key===session.key &&
      latest.session.actorUid===actorUid &&
      getLspAdminActorUid()===actorUid &&
      a?.role==="admin" &&
      a.blocked===false &&
      a.auth_version===actor.auth_version &&
      ids.every(uid=>
        accounts.has(uid) &&
        !lspSqlAuthMutationPending.has(uid) &&
        !lspLoginDeletionBlocked(uid)
      ) &&
      (
        !creditRecipient ||
        accounts.get(creditRecipient)?.blocked===false
      )
    );

  };

  if(!await authorized())throw denied();

  return authorized;

}

async function handleDiamondTransferAction(req, res) {`

  );


  /* SQL TRANSFER DECISION */

  s = edit(

    s,

    "async function handleDiamondTransferAction(req, res) {",

    'app.post(\n  "/api/admin/transfer-action",',

    x => {

      x = edit(

        x,

        "        const accounts = loadUsers();",

        "        return service.adapter.decide({",

        () => `        await lspReadSqlTransferProjection();

        const authorized=await lspPrepareSqlSettlement(
          req,
          [current.fromUid,current.toUid],
          action==="approve"?current.toUid:null
        );

`

      );

      return once(

        x,

        "          action\n\n        });",

        "          action,\n          assertAuthorized: authorized\n\n        });"

      );

    }

  );


  /* SQL WITHDRAWAL DECISION */

  s = edit(

    s,

    'app.post("/api/admin/withdraw-action", async (req, res) => {',

    "  const db = loadUsers();",

    x => {

      x = edit(

        x,

        "  const accounts = loadUsers();",

        "  /* Never settle historical JSON",

        () => ""

      );

      x = once(

        x,

        "        const defaults = {",

        `        const authorized=await lspPrepareSqlSettlement(req,[current.uid]);

        const defaults = {`

      );

      x = once(

        x,

        "              note\n\n            });",

        "              note,\n              assertAuthorized: authorized\n\n            });"

      );

      x = once(

        x,

        "            note: note.trim() || defaults[status]",

        "            note: note.trim() || defaults[status],\n            assertAuthorized: authorized"

      );

      return once(

        x,

        '      error.code === "WITHDRAWAL_NOT_FOUND"',

        '      ["ADMIN_AUTH_REQUIRED","ADMIN_AUTHORIZATION_REQUIRED","ADMIN_AUTHORIZATION_DENIED"].includes(error.code) ? 403 :\n      error.code === "WITHDRAWAL_NOT_FOUND"'

      );

    }

  );


  /* Safe HTTP authorization errors */

  s = once(

    s,

    "    RECIPIENT_UNAVAILABLE: 409,",

    "    RECIPIENT_UNAVAILABLE: 409,\n    ADMIN_AUTH_REQUIRED: 403,\n    ADMIN_AUTHORIZATION_REQUIRED: 403,\n    ADMIN_AUTHORIZATION_DENIED: 403,"

  );

  return s;

}


/* ==========================================
   EXACT ADMIN SQL ALLOWLIST
========================================== */

function extraQueries(q, rt, server) {

  for (const [a, b] of [

    [
      "async function readHold(",
      "function createRepositoryCore("
    ],

    [
      "async function decideTransfer(input)",
      "async function getSfuGiftSummary(input)"
    ],

    [
      "async function updateWithdrawalMeta(input)",
      "async function debitAdminWallet(input)"
    ]

  ]) {

    const x = rt.slice(
      rt.indexOf(a),
      rt.indexOf(b, rt.indexOf(a))
    );

    assert.ok(x.startsWith(a));

    for (const [, sql] of x.matchAll(

      /client\.query\(\s*`([\s\S]*?)`/g

    )) {

      if (sql.includes('${lock ? "FOR UPDATE OF h" : ""}')) {

        for (const suffix of ["", "FOR UPDATE OF h"]) {

          q.write.add(

            norm(

              sql.replace(
                '${lock ? "FOR UPDATE OF h" : ""}',
                suffix
              )

            )

          );

        }

      } else {

        assert.ok(!sql.includes("${"));

        q.write.add(norm(sql));

      }

    }

  }

  for (const name of [

    "lspReadAdminFinancialAccounts",

    "lspReadSqlTransferProjection"

  ]) {

    const x = server.slice(

      server.indexOf("async function " + name + "(")

    );

    const m = x.match(

      /require\("\.\/lsp-database"\)\.query\(\s*`([\s\S]*?)`/

    );

    assert.ok(m);

    q.read.add(norm(m[1]));

  }

  return q;

}

/* ==========================================
   VERIFY PREVIOUS FINANCIAL CHECKPOINT

   Never recreate or delete the original
   financial fixtures.
========================================== */

async function baseline(db, uid) {

  const w = (await db.query(`

    SELECT
      uid,
      coins::text,
      coin_received::text,
      coin_deposit::text,
      coin_sent::text,
      revision::text
    FROM lsp_runtime.wallets
    ORDER BY uid

  `)).rows;

  assert.equal(w.length, 2);

  assert.ok(
    w.every(x => validUid(x.uid) && x.uid !== uid)
  );

  const a = w.find(x => x.coins === "12000");
  const b = w.find(x => x.coins === "1000");

  assert.ok(a && b);

  const profiles = (await db.query(

    "SELECT uid FROM lsp_accounts.profiles ORDER BY uid"

  )).rows.map(x => x.uid);

  assert.deepEqual(
    profiles,
    w.map(x => x.uid)
  );


  /* Existing user balances */

  assert.deepEqual(a, {

    uid: a.uid,

    coins: "12000",

    coin_received: "11000",

    coin_deposit: "0",

    coin_sent: "0",

    revision: "4"

  });

  assert.deepEqual(b, {

    uid: b.uid,

    coins: "1000",

    coin_received: "0",

    coin_deposit: "0",

    coin_sent: "0",

    revision: "0"

  });


  /* Existing operation receipts */

  const ops = (await db.query(

    "SELECT operation_id::text,operation_type,receipt FROM lsp_runtime.operations ORDER BY operation_type"

  )).rows;

  assert.deepEqual(

    ops.map(x => x.operation_type),

    [

      "legacy.financial.requests.archive",

      "transfer.request",

      "wallet.convert",

      "withdraw.request"

    ]

  );


  /* Existing reserved holds */

  const holds = (await db.query(

    "SELECT uid,hold_id,asset,amount::text,status FROM lsp_runtime.holds ORDER BY asset"

  )).rows;

  assert.equal(holds.length, 2);

  const [withdraw, transfer] = holds;

  assert.equal(

    b.uid,

    "runtime-v6-" +

    hash("financial-peer:" + a.uid).slice(0, 32)

  );

  assert.deepEqual(withdraw, {

    uid: a.uid,

    hold_id: withdraw.hold_id,

    asset: "coin_received",

    amount: "5000",

    status: "reserved"

  });

  assert.deepEqual(transfer, {

    uid: a.uid,

    hold_id: transfer.hold_id,

    asset: "coins",

    amount: "1000",

    status: "reserved"

  });

  assert.match(
    withdraw.hold_id,
    /^withdraw-[a-f0-9]{64}$/
  );

  assert.match(
    transfer.hold_id,
    /^transfer-[a-f0-9]{64}$/
  );

  assert.equal(ops[1].receipt.toUid, b.uid);

  assert.equal(
    ops[1].receipt.holdId,
    transfer.hold_id
  );

  assert.equal(
    ops[3].receipt.holdId,
    withdraw.hold_id
  );

  assert.deepEqual(ops[0].receipt.records, []);


  /* Original immutable ledger */

  const ledger = (await db.query(

    "SELECT uid,revision::text,operation_id::text,asset,delta::text,balance_before::text,balance_after::text FROM lsp_runtime.ledger ORDER BY uid,revision"

  )).rows;

  assert.deepEqual(

    ledger.map(x => [

      x.uid,
      x.revision,
      x.asset,
      x.delta,
      x.balance_before,
      x.balance_after

    ]),

    [

      [a.uid, "1", "coin_received", "-4000", "20000", "16000"],

      [a.uid, "2", "coins", "3000", "10000", "13000"],

      [a.uid, "3", "coin_received", "-5000", "16000", "11000"],

      [a.uid, "4", "coins", "-1000", "13000", "12000"]

    ]

  );


  /* Only the two original SQL users. */

  const accounts = (await db.query(

    "SELECT uid,authorization_data->'account'->>'role' AS role FROM lsp_accounts.credentials ORDER BY uid"

  )).rows;

  assert.deepEqual(

    accounts,

    w.map(x => ({

      uid: x.uid,

      role: "user"

    }))

  );


  /* Database must remain private. */

  const access = await db.query(`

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

  return {

    a: a.uid,

    b: b.uid,

    withdraw: withdraw.hold_id,

    transfer: transfer.hold_id,

    oldOps: ops,

    oldLedger: ledger

  };

}


/* ==========================================
   ADD ONE SYNTHETIC SQL ADMIN

   Keep both original user accounts.
   No admin fixture in users.json.
========================================== */

async function openParent(url, uid, base) {

  const ctx = await base.openParent(url, uid);

  const db = ctx.db;

  try {

    const info = await baseline(db, uid);

    assert.equal(

      fs.existsSync(
        "/opt/render/project/data/transfer_auto_settings.json"
      ),

      false,

      "AUTO_TRANSFER_MUST_BE_DISABLED"

    );

    const bcrypt = require("bcrypt");

    const secret = () =>
      crypto.randomBytes(24).toString("hex");

    const definition = await db.query(

      "SELECT pg_get_functiondef(to_regprocedure('lsp_accounts.register_account_v1(text,text,text,text)')) AS def"

    );

    assert.equal(

      hash(definition.rows[0].def),

      "01b4ab8d08754f092c013e1a78c77cae58fb86b2c71c7abdddb429e2b2c9cd06"

    );

    await db.query("BEGIN");

    await db.query(
      "SET LOCAL synchronous_commit = on"
    );

    const r = await db.query(

      "SELECT lsp_accounts.register_account_v1($1::text,$2::text,$3::text,$4::text) AS result",

      [

        uid,

        await bcrypt.hash(secret(), 10),

        await bcrypt.hash(secret(), 10),

        hash(secret())

      ]

    );

    assert.equal(r.rows[0]?.result?.ok, true);

    assert.equal(r.rows[0].result.uid, uid);


    /* Synthetic admin fixture only. */

    assert.equal(

      (await db.query(`

        UPDATE lsp_accounts.credentials

        SET authorization_data=jsonb_set(

          jsonb_set(
            authorization_data,
            '{account,role}',
            '"admin"'::jsonb
          ),

          '{profile,role}',
          '"admin"'::jsonb

        )

        WHERE uid=$1

      `, [uid])).rowCount,

      1

    );

    assert.equal(

      (await db.query("COMMIT")).command,

      "COMMIT"

    );

    console.log(

      "[CHECK] EXISTING_FINANCIAL_HOLDS_AND_SQL_ADMIN_FIXTURE PASS"

    );

    return {

      ...ctx,

      ...info

    };

  } catch (e) {

    await db.query("ROLLBACK").catch(() => {});

    await ctx.cleanup();

    throw e;

  }

}


async function childIds(conn, uid) {

  const r = (await conn.query(

    "SELECT uid FROM lsp_runtime.wallets ORDER BY uid"

  )).rows.map(x => x.uid);

  assert.equal(
    process.env.LSP_ADMIN_ACTOR_UID,
    uid
  );

  assert.equal(r.length, 3);

  assert.ok(
    r.includes(uid) &&
    r.every(validUid)
  );

  return r.filter(x => x !== uid);

}


/* ==========================================
   REAL TRANSACTION AUTHORIZATION TESTS

   Before application startup.

   No callback: denied.
   Invalid authorization: denied.
   Authorization lost before COMMIT:
   actual SQL mutations must roll back.
========================================== */

async function authorizationRollbackTests(

  conn,

  repo,

  actorUid,

  ids

) {

  const rows = (await conn.query(

    "SELECT uid,hold_id,asset FROM lsp_runtime.holds WHERE status='reserved' ORDER BY asset"

  )).rows;

  assert.equal(rows.length, 2);

  const [w, t] = rows;

  assert.equal(w.asset, "coin_received");
  assert.equal(t.asset, "coins");

  assert.equal(t.uid, w.uid);

  assert.ok(ids.includes(t.uid));


  const transfer = {

    actorUid,

    fromUid: t.uid,

    holdId: t.hold_id,

    requestId: "decision-" + t.hold_id,

    action: "reject"

  };

  const withdrawal = {

    actorUid,

    uid: w.uid,

    holdId: w.hold_id,

    action: "approve",

    note: "LAB_ROLLBACK_ONLY"

  };


  /* Missing authorization callback */

  await assert.rejects(

    () => repo.decideTransfer(transfer),

    { code: "ADMIN_AUTHORIZATION_REQUIRED" }

  );


  /* Authorization denied */

  await assert.rejects(

    () => repo.decideWithdrawal({

      ...withdrawal,

      assertAuthorized: async () => false

    }),

    { code: "ADMIN_AUTHORIZATION_DENIED" }

  );


  /* Authorization changes after SQL work,
     immediately before real COMMIT. */

  for (const [fn, input] of [

    [repo.decideTransfer, transfer],

    [repo.decideWithdrawal, withdrawal]

  ]) {

    let checks = 0;

    await assert.rejects(

      () => fn({

        ...input,

        assertAuthorized: async () =>
          ++checks === 1

      }),

      { code: "ADMIN_AUTHORIZATION_DENIED" }

    );

    assert.equal(checks, 2);

  }

  console.log(

    "[CHECK] ADMIN_AUTH_REQUIRED_AND_PRECOMMIT_REVOCATION_ROLLBACK PASS"

  );

}


/* ==========================================
   EXTEND VERIFIED FINANCIAL APPLICATION LAB

   Existing Lab source remains untouched.
========================================== */

function labSource() {

  let s = source(

    FILE,

    "8ab8c25b4d8f8e5a9f3e46cf60f10ad3579af6fb0633e065e7f163e8a5b6bd9b"

  );

  s = once(

    s,

    'const SELF = "./lsp-render-financial-api-lab";',

    `const SELF = "${SELF}";`

  );

  s = once(

    s,

    '  return { read, write };',

    '  return module.settle.extraQueries({read,write},s,a);'

  );

  s = once(

    s,

    '  return pinned(RUNTIME) +',

    '  return module.settle.runtimePatch(pinned(RUNTIME)) +'

  );

  s = once(

    s,

    '  const ids = [uid, peer(uid)];',

    '  const ids = await module.settle.childIds(conn,uid);'

  );

  s = once(

    s,

    '    validateActor() {\n\n      throw Error(\n        "ADMIN_FINANCIAL_OUTSIDE_SCOPE"\n      );',

    '    validateActor(actorUid) {\n      assert.equal(actorUid,uid,"FOREIGN_ADMIN_UID");'

  );

  s = once(

    s,

    '          validateUid(id);',

    '          if(id!==uid)validateUid(id);'

  );


  /* Restrict new operation types */

  s = once(

    s,

    '              "wallet.convert",\n\n              "withdraw.request",\n\n              "transfer.request"',

    '              "transfer.approve", "withdraw.reject", "withdraw.meta", "transfer.reject", "withdraw.approve"'

  );


  /* Complementary actions may only roll back */

  s = once(

    s,

    '          if (q === "COMMIT") {',

    '          if (q === "COMMIT") {\n            assert.ok(!["transfer.reject","withdraw.approve"].includes(type),"ROLLBACK_ONLY_ACTION");'

  );


  /* Run real authorization rollback tests
     before exposing the repository. */

  s = once(

    s,

    '  runtimeService = Object.freeze({',

    '  await module.settle.authorizationRollbackTests(conn,repo,uid,ids);\n  runtimeService = Object.freeze({'

  );

  s = once(

    s,

    '      getWallet: repo.getWallet,',

    '      getWallet: repo.getWallet,\n      decideTransfer:repo.decideTransfer,\n      decideWithdrawal:repo.decideWithdrawal,\n      updateWithdrawalMeta:repo.updateWithdrawalMeta,\n      listTransfers:repo.listTransfers,'

  );

  s = once(

    s,

    '  console.log(\n    "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"',

    '  runtimeService=Object.freeze({...runtimeService,adapter:module.settle.compileAdapter().createAdapter(runtimeService.repository)});\n  console.log(\n    "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"'

  );


  /* Actual application source hardening */

  s = once(

    s,

    '  appSource,\n\n  readAllowed,',

    '  appSource:s=>module.settle.serverPatch(appSource(s)),\n  verifyExisting:module.settle.baseline,\n  readAllowed,'

  );


  /* Existing financial database is not empty.
     Verify the exact previous checkpoint instead. */

  s = once(

    s,

    '  return s +\n    "\\nmodule.exports.verifyMode = verifyMode;\\n";',

    `  s=one(s,'    await h.assertEmpty(db);\\n\\n    console.log(\\n      "[ACCOUNT API LAB] EMPTY_28_TABLES_AND_LOCK_VERIFIED"\\n    );','    await module.fin.verifyExisting(db,uid);\\n    console.log("[CHECK] EXISTING_FINANCIAL_BASELINE_VERIFIED PASS");');

  return s + "\\nmodule.exports.verifyMode = verifyMode;\\n";`

  );


  /* Replace only the test scenario */

  s = edit(

    s,

    'async function openParent(url, uid) {',

    '/* ==========================================\n   ACTUAL FINANCIAL APPLICATION TESTS',

    () => `async function openParent(url,uid){return module.settle.openParent(url,uid,base);}\n\n`

  );

  s = edit(

    s,

    'async function runTests(ctx, {',

    '/* ==========================================\n   MODULE EXPORTS',

    () => `const runTests=module.settle.runTests;const verifyCommits=module.settle.verifyCommits;\n\n`

  );


  /* Synthetic SQL admin identity */

  s = once(

    s,

    '      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "false"\'',

    '      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "false", LSP_ADMIN_ACTOR_UID: fixture.uid\''

  );


  /* Update report without changing
     previous successful Lab source. */

  s = once(

    s,

    '  return s;\n\n}\n\n\n/* ==========================================\n   ACTUAL SOCKET TRANSPORT',

    `  s=one(s,'  origin: LAB_ORIGIN,\\n\\n  pass\\n\\n});','  origin: LAB_ORIGIN, adminPassword: childEnv.LSP_ADMIN_PASSWORD,\\n  pass\\n});');

  s=one(s,'pass("THREE_FINANCIAL_MUTATION_COMMITS_VERIFIED");','pass("ADMIN_SETTLEMENT_COMMITS_VERIFIED");');

  s=one(s,'realFinancialMutationCommitCount: 3,','realFinancialMutationCommitCount: 4, terminalSettlementCommitCount: 2, metadataCommitCount: 2,');

  s=one(s,'authenticationCommitCount: 1,','authenticationCommitCount: 0,');

  s=one(s,'remainingSyntheticAccounts: 2,','remainingSyntheticAccounts: 3,');

  s=one(s,'adminSettlementVerified: false,','adminSettlementVerified: true, transferApprovalVerified:true, withdrawalRejectionVerified:true, complementaryDecisionsVerified:false,');

  s=one(s,'PASS_ACTUAL_FINANCIAL_USER_API_INTEGRATION','PASS_ACTUAL_ADMIN_SETTLEMENT_INTEGRATION');

  return s;
}\n\n\n/* ==========================================\n   ACTUAL SOCKET TRANSPORT`

  );


  /* Export reused internal Lab components */

  s = once(

    s,

    '  validateUrl\n\n};',

    '  validateUrl, bootSource, accountSource, runtimeSource, querySets, applicationSource:base.applicationSource, verifyMode:base.verifyMode, checkSources:()=>{for(const f of Object.keys(HASHES))pinned(f);}, writerSource\n};'

  );

  return s.slice(

    0,

    s.indexOf('if (require.main === module) {')

  );

}


/* ==========================================
   ACTUAL ADMIN APPLICATION TESTS
========================================== */

async function runTests(ctx, {

  baseUrl,

  origin,

  adminPassword,

  pass

}) {

  const {

    db,

    uid,

    a,

    b,

    withdraw,

    transfer,

    oldOps,

    oldLedger

  } = ctx;

  const usersFile =
    "/opt/render/project/data/users.json";

  const before = fs.readFileSync(usersFile);

  const st = fs.statSync(

    usersFile,

    { bigint: true }

  );


  /* Actual HTTP transport */

  async function http(route, body, cookie) {

    const url = new URL(route, baseUrl);

    assert.equal(url.hostname, "127.0.0.1");

    const payload =
      body === null
        ? null
        : JSON.stringify(body);

    return new Promise((resolve, reject) => {

      const req = require("node:http").request(

        url,

        {

          method: payload === null ? "GET" : "POST",

          timeout: 10000,

          headers: {

            Origin: origin,

            Host: new URL(origin).host,

            ...(payload === null ? {} : {

              "Content-Type": "application/json",

              "Content-Length":
                Buffer.byteLength(payload)

            }),

            ...(cookie ? { Cookie: cookie } : {})

          }

        },

        res => {

          let text = "";

          res.setEncoding("utf8");

          res.on("data", x => text += x);

          res.on("error", reject);

          res.on("end", () => {

            try {

              resolve({

                status: res.statusCode,

                data: JSON.parse(text),

                cookies: res.headers["set-cookie"] || []

              });

            } catch (e) {

              reject(e);

            }

          });

        }

      );

      req.on("error", reject);

      req.on("timeout", () =>
        req.destroy(Error("HTTP_TIMEOUT"))
      );

      req.end(payload);

    });

  }


  function ok(r) {

    assert.equal(
      r.status,
      200,
      JSON.stringify(r.data)
    );

    assert.equal(r.data.ok, true);

    return r.data;

  }


  async function snapshot() {

    return (await db.query(

      "SELECT uid,coins::text,coin_received::text,coin_deposit::text,coin_sent::text,revision::text FROM lsp_runtime.wallets ORDER BY uid"

    )).rows;

  }


  /* Verify precommit authorization rollbacks
     did not leave financial receipts or ledger. */

  const initial = await snapshot();

  assert.deepEqual(

    (await db.query(

      "SELECT operation_id::text,operation_type,receipt FROM lsp_runtime.operations ORDER BY operation_type"

    )).rows,

    oldOps

  );

  assert.deepEqual(

    (await db.query(

      "SELECT uid,revision::text,operation_id::text,asset,delta::text,balance_before::text,balance_after::text FROM lsp_runtime.ledger ORDER BY uid,revision"

    )).rows,

    oldLedger

  );

  pass("PRECOMMIT_AUTHORIZATION_ROLLBACK_READBACK");


  const t = {

    id: transfer,

    action: "approve"

  };

  const w = {

    withdrawId: withdraw,

    action: "reject",

    note: "LAB_ONLY_REFUND"

  };

  const tr = "/api/admin/transfer-action";

  const wr = "/api/admin/withdraw-action";


  /* ======================================
     GUEST ADMIN PRIVILEGE SPOOFING
  ====================================== */

  for (const [route, body] of [

    [tr, t],

    [wr, w]

  ]) {

    assert.equal(

      (await http(route, {

        ...body,

        adminUid: uid

      })).status,

      401

    );

  }

  assert.deepEqual(
    await snapshot(),
    initial
  );

  pass("GUEST_ADMIN_SETTLEMENT_DENIED");


  /* ======================================
     ACTUAL ADMIN LOGIN
  ====================================== */

  const login = await http(

    "/api/admin/auth/login",

    { password: adminPassword }

  );

  assert.equal(ok(login).actorUid, uid);

  const cookie = login.cookies.find(

    x => x.startsWith("lsp_admin_sid=")

  )?.split(";")[0];

  assert.ok(cookie);


  const list = ok(await http(

    "/api/admin/transfer-requests",

    null,

    cookie

  ));

  assert.ok(

    list.list.some(x =>

      x.id === transfer &&

      x.status === "pending"

    )

  );

  pass("SQL_ADMIN_LOGIN_AND_TRANSFER_LIST");


  /* ======================================
     WITHDRAWAL PROCESSING AND NOTE

     Metadata only.
     No balance mutation.
  ====================================== */

  const p = {

    ...w,

    action: "processing",

    note: "LAB_ONLY_PROCESSING"

  };

  assert.equal(
    ok(await http(wr, p, cookie)).status,
    "processing"
  );

  assert.equal(
    ok(await http(wr, p, cookie)).reused,
    true
  );


  const n = {

    ...w,

    action: "note",

    note: "LAB_ONLY_NOTE"

  };

  assert.equal(
    ok(await http(wr, n, cookie)).status,
    "processing"
  );

  assert.equal(
    ok(await http(wr, n, cookie)).reused,
    true
  );

  assert.deepEqual(
    await snapshot(),
    initial
  );

  pass("WITHDRAWAL_META_AND_REPLAY_NO_BALANCE_CHANGE");


  /* ======================================
     ACTUAL TRANSFER APPROVAL

     Recipient credited exactly once.
  ====================================== */

  assert.equal(
    ok(await http(tr, t, cookie)).status,
    "approved"
  );

  assert.equal(
    ok(await http(tr, t, cookie)).reused,
    true
  );

  assert.equal(

    (await http(tr, {

      ...t,

      action: "reject"

    }, cookie)).status,

    409

  );

  pass("TRANSFER_APPROVED_ONCE_AND_CONFLICT_DENIED");


  /* ======================================
     ACTUAL WITHDRAWAL REFUND

     Sender credited exactly once.
  ====================================== */

  assert.equal(
    ok(await http(wr, w, cookie)).status,
    "rejected"
  );

  assert.equal(
    ok(await http(wr, w, cookie)).reused,
    true
  );

  assert.equal(

    (await http(wr, {

      ...w,

      action: "approve"

    }, cookie)).status,

    409

  );

  pass("WITHDRAWAL_REFUNDED_ONCE_AND_CONFLICT_DENIED");


  /* ======================================
     FINAL WALLET RECONCILIATION
  ====================================== */

  const wallets = await snapshot();

  for (const [

    id,

    coins,

    received,

    sent,

    rev

  ] of [

    [a, "12000", "16000", "1000", "6"],

    [b, "2000", "0", "0", "1"],

    [uid, "0", "0", "0", "0"]

  ]) {

    assert.deepEqual(

      wallets.find(x => x.uid === id),

      {

        uid: id,

        coins,

        coin_received: received,

        coin_deposit: "0",

        coin_sent: sent,

        revision: rev

      }

    );

  }


  /* ======================================
     HOLD TERMINAL STATE
  ====================================== */

  const holds = (await db.query(

    "SELECT hold_id,status,terminal_operation_id FROM lsp_runtime.holds ORDER BY asset"

  )).rows;

  assert.deepEqual(

    holds.map(x => [x.hold_id, x.status]),

    [

      [withdraw, "released"],

      [transfer, "finalized"]

    ]

  );

  assert.ok(
    holds.every(x => x.terminal_operation_id)
  );


  /* ======================================
     OPERATION RECEIPTS
  ====================================== */

  const ops = (await db.query(

    "SELECT operation_id::text,operation_type,receipt FROM lsp_runtime.operations ORDER BY operation_type"

  )).rows;

  assert.deepEqual(

    ops.map(x => x.operation_type),

    [

      "legacy.financial.requests.archive",

      "transfer.approve",

      "transfer.request",

      "wallet.convert",

      "withdraw.meta",

      "withdraw.meta",

      "withdraw.reject",

      "withdraw.request"

    ]

  );


  /* ======================================
     COMPLETE LEDGER RECONCILIATION
  ====================================== */

  const ledger = (await db.query(

    "SELECT uid,revision::text,operation_id::text,asset,delta::text,balance_before::text,balance_after::text FROM lsp_runtime.ledger ORDER BY uid,revision"

  )).rows;

  assert.equal(ledger.length, 7);


  /* Previous receipts remain unchanged */

  assert.deepEqual(

    ops.filter(x =>

      oldOps.some(o => o.operation_id === x.operation_id)

    ),

    oldOps

  );


  /* Previous ledger remains unchanged */

  assert.deepEqual(

    ledger.filter(x =>

      x.uid === a && Number(x.revision) <= 4

    ),

    oldLedger

  );


  /* Hold links to terminal receipt */

  assert.equal(

    holds[0].terminal_operation_id,

    ops.find(x =>
      x.operation_type === "withdraw.reject"
    ).operation_id

  );

  assert.equal(

    holds[1].terminal_operation_id,

    ops.find(x =>
      x.operation_type === "transfer.approve"
    ).operation_id

  );


  /* New sender ledger entries */

  assert.deepEqual(

    ledger.filter(x =>

      x.uid === a && Number(x.revision) > 4

    ).map(x => [

      x.revision,
      x.asset,
      x.delta,
      x.balance_before,
      x.balance_after

    ]),

    [

      ["5", "coin_sent", "1000", "0", "1000"],

      ["6", "coin_received", "5000", "11000", "16000"]

    ]

  );


  /* New recipient ledger entry */

  assert.deepEqual(

    ledger.filter(x => x.uid === b).map(x => [

      x.revision,
      x.asset,
      x.delta,
      x.balance_before,
      x.balance_after

    ]),

    [

      ["1", "coins", "1000", "1000", "2000"]

    ]

  );


  /* Every receipt must match its ledger. */

  for (const op of ops.filter(x =>

    x.operation_type !== "legacy.financial.requests.archive"

  )) {

    const entries = ledger.filter(x =>

      x.operation_id === op.operation_id

    ).map(x => ({

      uid: x.uid,

      asset: x.asset,

      delta: x.delta,

      balanceBefore: x.balance_before,

      balanceAfter: x.balance_after,

      revision: x.revision

    }));

    const order = e => e.slice().sort((a, b) =>

      a.uid.localeCompare(b.uid) ||

      Number(a.revision) - Number(b.revision)

    );

    assert.deepEqual(

      order(op.receipt.entries),

      order(entries)

    );

  }


  /* ======================================
     USERS.JSON WRITE INDEPENDENCE
  ====================================== */

  assert.deepEqual(

    fs.readFileSync(usersFile),

    before

  );

  const after = fs.statSync(

    usersFile,

    { bigint: true }

  );

  assert.equal(after.mtimeNs, st.mtimeNs);

  assert.equal(after.ctimeNs, st.ctimeNs);

  pass("SETTLEMENT_LEDGER_RECEIPTS_HOLDS_AND_JSON_INTEGRITY");

  console.log(

    "[ADMIN SETTLEMENT RECONCILIATION]",

    JSON.stringify({

      operations: 8,

      ledger: 7,

      reservedHolds: 0,

      finalizedHolds: 1,

      releasedHolds: 1

    })

  );

}


/* ==========================================
   VERIFY REAL COMMIT AND ROLLBACK SEQUENCE
========================================== */

function verifyCommits(log) {

  assert.deepEqual(

    [

      ...log.matchAll(

        /\[FIN SQL\] COMMIT (transfer\.approve|withdraw\.reject|withdraw\.meta)/g

      )

    ].map(x => x[1]),

    [

      "withdraw.meta",

      "withdraw.meta",

      "transfer.approve",

      "withdraw.reject"

    ]

  );

  assert.ok(

    log.includes(

      "[CHECK] ADMIN_AUTH_REQUIRED_AND_PRECOMMIT_REVOCATION_ROLLBACK PASS"

    )

  );

  assert.ok(

    (

      log.match(/\[FIN SQL\] ROLLBACK/g) || []

    ).length >= 6

  );

  assert.ok(

    !log.includes("[ACCOUNT API SQL] COMMIT")

  );

  assert.ok(

    !log.includes("[AGENT STATUS SQL]")

  );

}


/* ==========================================
   LAB MODULE REGISTRY
========================================== */

const settle = {

  runtimePatch,

  serverPatch,

  extraQueries,

  baseline,

  openParent,

  childIds,

  authorizationRollbackTests,

  runTests,

  verifyCommits,

  compileAdapter: () => compile(

    "lsp-diamond-transfer-adapter.js",

    adapterSource()

  )

};

const lab = compile(

  FILE,

  labSource(),

  { settle }

);

module.exports = lab;


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  if (process.argv[2] === "--check") {

    for (const [name, code] of Object.entries({

      account: lab.accountSource(),

      application: lab.applicationSource(),

      boot: lab.bootSource(),

      runtime: lab.runtimeSource(),

      adapter: adapterSource()

    })) {

      vm.compileFunction(code, [

        "require",

        "module",

        "__filename",

        "__dirname"

      ]);

      console.log("[CHECK]", name, "PASS");

    }

    const q = lab.querySets();

    console.log(

      "[SQL ALLOWLIST]",

      q.read.size,

      q.write.size

    );

  } else {

    assert.ok(

      ["--account-api", "--child"]
        .includes(process.argv[2])

    );

    lab.verifyMode(

      process.argv[2] === "--child"

    );

    lab.checkSources();

    if (process.argv[2] !== "--child") {

      assert.equal(process.env.RENDER, "true");

      assert.ok(process.env.RENDER_SERVICE_ID);

      assert.equal(

        process.env.RENDER_EXTERNAL_URL || "",

        ""

      );

    }

    lab.validateUrl(

      process.env[

        process.argv[2] === "--child"

          ? "LAB_SQL_URL"

          : "RESTORE_URL"

      ]

    );

    compile(

      "lsp-render-full-boot.js",

      lab.bootSource()

    );

  }

}

