"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const PREV = "lsp-render-financial-admin-lab.js";
const SELF = "./lsp-render-financial-completion-lab";

const hash = x => crypto
  .createHash("sha256")
  .update(x)
  .digest("hex");

const sleep = ms =>
  new Promise(r => setTimeout(r, ms));

const valid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);


function once(s, a, b) {

  assert.equal(
    s.split(a).length - 1,
    1,
    "PATCH_MISMATCH:" + a.slice(0, 100)
  );

  return s.replace(a, () => b);

}


function section(s, a, b, fn) {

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

  const name = path.join(__dirname, file);

  const m = new Module(name, module);

  m.filename = name;
  m.paths = module.paths.slice();

  Object.assign(m, extra);

  m._compile(code, name);

  m.loaded = true;

  return m.exports;

}


/* ==========================================
   DETERMINISTIC SYNTHETIC REQUEST IDs
========================================== */

const req = Object.freeze({

  reject:
    "ab700001-0000-4000-8000-000000000001",

  auto:
    "ab600001-0000-4000-8000-000000000002",

  withdraw:
    "ab500001-0000-4000-8000-000000000003"

});


function keys(a) {

  const id = r => "transfer-" + hash(

    JSON.stringify([
      "diamond-transfer-v1",
      a,
      r
    ])

  );

  return {

    reject: id(req.reject),

    auto: id(req.auto),

    withdraw:
      "withdraw-" +
      hash(JSON.stringify([a, req.withdraw]))

  };

}


/* ==========================================
   INDEPENDENT DATABASE SNAPSHOT
========================================== */

async function snapshot(db) {

  const rows = async (table, order) =>

    (await db.query(

      `SELECT to_jsonb(t) AS item
       FROM ${table} t
       ORDER BY ${order}`

    )).rows.map(x => x.item);

  return {

    wallets:
      await rows("lsp_runtime.wallets", "uid"),

    ops:
      await rows("lsp_runtime.operations", "operation_id"),

    ledger:
      await rows("lsp_runtime.ledger", "uid,revision"),

    holds:
      await rows("lsp_runtime.holds", "hold_id")

  };

}


function wallet(s, id, c, r, sent, rev) {

  const w = s.wallets.find(x => x.uid === id);

  assert.ok(w);

  assert.deepEqual(

    [
      w.coins,
      w.coin_received,
      w.coin_sent,
      w.coin_deposit,
      w.revision
    ].map(String),

    [c, r, sent, 0, rev].map(String)

  );

}


/* ==========================================
   IMMUTABLE HISTORY PRESERVATION
========================================== */

function preserved(old, s) {

  for (const [name, key] of [

    ["ops", x => x.operation_id],

    ["ledger", x => x.uid + ":" + x.revision],

    ["holds", x => x.hold_id]

  ]) {

    for (const row of old[name]) {

      assert.deepEqual(

        s[name].find(x => key(x) === key(row)),

        row,

        "HISTORY_CHANGED:" + name

      );

    }

  }

}


/* ==========================================
   FULL LEDGER & RECEIPT RECONCILIATION
========================================== */

function reconcile(s) {

  for (const op of s.ops) {

    if (
      op.operation_type ===
      "legacy.financial.requests.archive"
    ) continue;

    const entries = s.ledger.filter(

      l => l.operation_id === op.operation_id

    ).map(l => ({

      uid: l.uid,

      asset: l.asset,

      delta: String(l.delta),

      balanceBefore: String(l.balance_before),

      balanceAfter: String(l.balance_after),

      revision: String(l.revision)

    }));

    const sort = x => x.slice().sort(

      (a, b) =>
        a.uid.localeCompare(b.uid) ||
        Number(a.revision) - Number(b.revision)

    );

    assert.equal(
      op.receipt.operationId,
      op.operation_id
    );

    assert.deepEqual(

      sort(op.receipt.entries),

      sort(entries)

    );

  }


  /* Replay every wallet from opening balance. */

  for (const w of s.wallets) {

    const entries =
      s.ledger.filter(x => x.uid === w.uid);

    const bal = {

      coins: BigInt(w.opening_coins),

      coin_received: BigInt(w.opening_received),

      coin_sent: 0n,

      coin_deposit: 0n

    };

    let revision = 0n;

    for (const l of entries) {

      assert.equal(
        BigInt(l.revision),
        ++revision
      );

      assert.ok(Object.hasOwn(bal, l.asset));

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

    for (const k of Object.keys(bal)) {

      assert.equal(BigInt(w[k]), bal[k]);

    }

    assert.equal(BigInt(w.revision), revision);

  }

}


/* ==========================================
   VERIFY PREVIOUS COMPLETED CHECKPOINT
========================================== */

async function baseline(db, unusedUid) {

  const s = await snapshot(db);

  assert.equal(s.wallets.length, 3);
  assert.equal(s.ops.length, 8);
  assert.equal(s.ledger.length, 7);
  assert.equal(s.holds.length, 2);

  const a = s.wallets.find(

    x => String(x.coins) === "12000"

  )?.uid;

  const b = s.wallets.find(

    x => String(x.coins) === "2000"

  )?.uid;

  const admin = s.wallets.find(

    x => String(x.coins) === "0"

  )?.uid;

  assert.ok([a, b, admin].every(valid));

  assert.equal(new Set([a, b, admin]).size, 3);

  assert.ok(![a, b, admin].includes(unusedUid));

  assert.equal(

    b,

    "runtime-v6-" +

    hash("financial-peer:" + a).slice(0, 32)

  );

  wallet(s, a, 12000, 16000, 1000, 6);
  wallet(s, b, 2000, 0, 0, 1);
  wallet(s, admin, 0, 0, 0, 0);

  assert.deepEqual(

    s.ops.map(x => x.operation_type).sort(),

    [

      "legacy.financial.requests.archive",

      "transfer.approve",

      "transfer.request",

      "wallet.convert",

      "withdraw.meta",

      "withdraw.meta",

      "withdraw.reject",

      "withdraw.request"

    ].sort()

  );

  assert.deepEqual(

    s.holds.map(x => [

      x.asset,
      x.status,
      String(x.amount)

    ]).sort(),

    [

      ["coin_received", "released", "5000"],

      ["coins", "finalized", "1000"]

    ]

  );


  /* Verify SQL account roles. */

  const roles = (await db.query(`

    SELECT

      uid,

      authorization_data->'account'->>'role'
        AS role,

      COALESCE(
        authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) AS blocked

    FROM lsp_accounts.credentials

    ORDER BY uid

  `)).rows;

  assert.deepEqual(

    roles,

    [a, b, admin].sort().map(uid => ({

      uid,

      role: uid === admin ? "admin" : "user",

      blocked: false

    }))

  );

  const profiles = (await db.query(

    "SELECT uid FROM lsp_accounts.profiles ORDER BY uid"

  )).rows.map(x => x.uid);

  assert.deepEqual(

    profiles,

    [a, b, admin].sort()

  );


  /* Verify database PUBLIC access. */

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

  reconcile(s);

  return {

    a,

    b,

    admin,

    old: s,

    ...keys(a)

  };

}


/* ==========================================
   REUSE EXISTING SQL ADMIN

   No new account or password mutation.
========================================== */

async function openParent(url, uid, base) {

  const ctx = await base.openParent(url, uid);

  try {

    const info = await baseline(ctx.db, uid);

    assert.equal(

      fs.existsSync(
        "/opt/render/project/data/transfer_auto_settings.json"
      ),

      false

    );

    console.log(

      "[CHECK] PRIOR_SETTLEMENT_BASELINE_AND_EXISTING_ADMIN PASS"

    );

    return {

      ...ctx,

      ...info,

      uid: info.admin

    };

  } catch (e) {

    await ctx.cleanup();

    throw e;

  }

}



/* ==========================================
   CREATE THREE NEW SYNTHETIC HOLDS

   Actual transaction engine.
   No direct ledger or balance update.
========================================== */

async function createFixtures(conn, repo, admin, ids) {

  const s = await snapshot(conn);

  const a = s.wallets.find(

    x => String(x.coins) === "12000"

  )?.uid;

  const b = s.wallets.find(

    x => String(x.coins) === "2000"

  )?.uid;

  assert.ok(

    ids.includes(a) &&
    ids.includes(b) &&
    a !== b

  );

  assert.equal(s.ops.length, 8);

  const k = keys(a);


  /* Synthetic fixture authorization. */

  const authorized = async () => {

    const r = await conn.query(`

      SELECT c.uid

      FROM lsp_accounts.credentials c

      JOIN lsp_accounts.profiles p
        ON p.uid=c.uid

      WHERE c.uid=ANY($1::text[])

        AND COALESCE(
          c.authorization_data->'profile'->'accountBlocked',
          'false'::jsonb
        )='false'::jsonb

        AND c.authorization_data->'account'->>'role'='user'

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

    `, [[a, b]]);

    return r.rowCount === 2;

  };


  /* Two transfer requests. */

  for (const [id, amount] of [

    [k.reject, "700"],

    [k.auto, "600"]

  ]) {

    const r = await repo.requestTransfer({

      fromUid: a,

      toUid: b,

      requestId: id,

      amount,

      assertAuthorized: authorized

    });

    assert.equal(r.reused, false);

    assert.equal(r.receipt.holdId, id);

  }


  /* One withdrawal request. */

  const r = await repo.requestWithdrawal({

    uid: a,

    requestId: req.withdraw,

    amount: "5000",

    bank: "LAB_ONLY",

    assertAuthorized: authorized

  });

  assert.equal(r.reused, false);

  assert.equal(r.receipt.holdId, k.withdraw);


  /* ======================================
     SYSTEM AUTO AUTHORIZATION DENIAL
  ====================================== */

  const autoInput = {

    actorUid: "SYSTEM_AUTO",

    fromUid: a,

    holdId: k.auto,

    requestId: "decision-" + k.auto,

    action: "approve"

  };

  await assert.rejects(

    () => repo.decideTransfer(autoInput),

    { code: "ADMIN_AUTHORIZATION_REQUIRED" }

  );

  await assert.rejects(

    () => repo.decideTransfer({

      ...autoInput,

      assertAuthorized: async () => false

    }),

    { code: "ADMIN_AUTHORIZATION_DENIED" }

  );

  await assert.rejects(

    () => repo.decideTransfer({

      ...autoInput,

      action: "reject",

      assertAuthorized: async () => true

    }),

    { code: "SYSTEM_AUTO_ACTION_DENIED" }

  );

  console.log(

    "[CHECK] THREE_NEW_HOLD_FIXTURES_AND_AUTO_AUTH_DENIAL PASS"

  );

}


/* ==========================================
   SYSTEM AUTO ACTION RESTRICTION
========================================== */

function runtimeAutoPatch(s) {

  for (const [name, end, rule] of [

    [

      "decideTransfer",

      "getSfuGiftSummary",

      'actorUid!=="SYSTEM_AUTO" || action==="approve"'

    ],

    [

      "updateWithdrawalMeta",

      "decideWithdrawal",

      'actorUid!=="SYSTEM_AUTO"'

    ],

    [

      "decideWithdrawal",

      "debitAdminWallet",

      'actorUid!=="SYSTEM_AUTO"'

    ]

  ]) {

    s = section(

      s,

      "async function " + name + "(input)",

      "async function " + end + "(input)",

      x => once(

        x,

        "policy.validateActor(actorUid);",

        "policy.validateActor(actorUid);\n" +

        "    ensure(" + rule +

        ',"SYSTEM_AUTO_ACTION_DENIED");'

      )

    );

  }

  return s;

}


/* ==========================================
   ACTUAL SQL AUTO APPROVAL SCHEDULER

   No fake HTTP administrator.
   No users.json dependency.
   Preserve original 60-second delay.
========================================== */

function autoPatch(s) {

  return section(

    s,

    "async function runTransferAutoApproval() {",

    "/* ==========================================\n   TRANSFER AUTO SCHEDULER",

    x => section(

      x,

      "  if (lspSqlTransferEnabled()) {",

      "  const users = loadUsers();\n    const now = Date.now();",

      () => `  if (lspSqlTransferEnabled()) {

    if (
      !lspSqlAccountReady() ||
      lspLife.state !== "ready"
    ) return;

    await lspRunSqlTransfer(async service => {

      await lspReadSqlTransferProjection();

      const result =
        await service.adapter.listPending(
          Date.now() - TRANSFER_AUTO_DELAY,
          50
        );

      for (const item of result.items) {

        if (
          !transferAutoSettings.enabled ||
          lspLife.state !== "ready"
        ) break;

        try {

          const current =
            await service.repository.findTransfer(item.id);

          if (
            !current ||
            current.status !== "pending" ||
            !Number.isSafeInteger(current.createdAt) ||
            current.createdAt <= 0 ||
            current.createdAt >
              Date.now() - TRANSFER_AUTO_DELAY
          ) continue;

          const ids = [
            current.fromUid,
            current.toUid
          ];

          const first =
            await lspReadAdminFinancialAccounts(ids);

          const authorized = async () => {

            if (
              !transferAutoSettings.enabled ||
              !lspSqlTransferEnabled() ||
              !lspSqlAccountReady() ||
              lspLife.state !== "ready" ||
              lspDeletionRunning ||
              current.createdAt >
                Date.now() - TRANSFER_AUTO_DELAY
            ) return false;

            await lspReadSqlTransferProjection();

            const latest =
              await lspReadAdminFinancialAccounts(ids);

            return (

              transferAutoSettings.enabled &&

              lspLife.state === "ready" &&

              !lspDeletionRunning &&

              ids.every(uid => {

                const a = first.get(uid);
                const b = latest.get(uid);

                return (

                  a?.blocked === false &&

                  b?.blocked === false &&

                  a.auth_version === b.auth_version &&

                  !lspSqlAuthMutationPending.has(uid) &&

                  !lspLoginDeletionBlocked(uid)

                );

              })

            );

          };

          if (!await authorized()) continue;

          const approved =
            await service.adapter.decide({

              actorUid: "SYSTEM_AUTO",

              id: item.id,

              action: "approve",

              assertAuthorized: authorized

            });

          emitCoinUpdate(current.fromUid);
          emitCoinUpdate(current.toUid);

          io.emit("diamond-transfer-update", {
            ts: Date.now()
          });

          if (!approved.reused) {

            emitToUser(
              current.fromUid,
              "notify",
              {
                type: "good",
                message: "Your diamond transfer has been approved."
              }
            );

            emitToUser(
              current.toUid,
              "notify",
              {
                type: "good",
                message: \`You received \${current.amount} diamonds.\`
              }
            );

          }

          console.log(
            "[SQL TRANSFER AUTO APPROVED]",
            item.id
          );

        } catch (error) {

          console.warn(
            "[SQL AUTO APPROVAL]",
            error.code || error.name
          );

        }

      }

    });

    return;

  }

`

    )

  );

}



/* ==========================================
   EXTEND VERIFIED FINANCIAL LAB

   Restrict writes to new synthetic holds.
   Preserve previous account and ledger data.
========================================== */

function extend(s) {

  s = once(

    s,

    '            assert.ok(!["transfer.reject","withdraw.approve"].includes(type),"ROLLBACK_ONLY_ACTION");',

    ""

  );

  s = once(

    s,

    "  const pool = {",

    "  let fixturePhase=true;\n  const pool = {"

  );


  /* Restrict exact financial operation types. */

  s = once(

    s,

    '            assert.ok([\n\n              "transfer.approve", "withdraw.reject", "withdraw.meta", "transfer.reject", "withdraw.approve"\n\n            ].includes(params[3]));',

    `            assert.ok(

              (
                fixturePhase

                  ? ["transfer.request","withdraw.request"]

                  : ["transfer.reject","withdraw.approve","transfer.approve"]

              ).includes(params[3])

            );

            const receipt=JSON.parse(params[5]);

            assert.ok(

              Object.values(
                module.settle.keys(fixtureSender)
              ).includes(receipt.holdId),

              "UNEXPECTED_HOLD"

            );

            if(!fixturePhase){

              assert.equal(

                params[3]==="transfer.approve"

                  ? params[1]

                  : params[3]==="transfer.reject"

                    ? params[1]

                    : receipt.actorUid,

                params[3]==="transfer.approve"

                  ? "admin:SYSTEM_AUTO"

                  : params[3]==="transfer.reject"

                    ? "admin:"+uid

                    : uid

              );

              assert.equal(

                receipt.holdId,

                module.settle.keys(fixtureSender)[

                  params[3]==="transfer.approve"

                    ? "auto"

                    : params[3]==="transfer.reject"

                      ? "reject"

                      : "withdraw"

                ]

              );

            }`

  );


  /* Existing verified synthetic accounts. */

  s = once(

    s,

    "  const ids = await module.settle.childIds(conn,uid);",

    `  const ids = await module.settle.childIds(conn,uid);

  const fixtureSender=(await conn.query(
    "SELECT uid FROM lsp_runtime.wallets WHERE coins=12000"
  )).rows[0]?.uid;

  assert.ok(ids.includes(fixtureSender));`

  );

  s = once(

    s,

    '      assert.equal(actorUid,uid,"FOREIGN_ADMIN_UID");',

    '      assert.ok([uid,"SYSTEM_AUTO"].includes(actorUid),"FOREIGN_ADMIN_UID");'

  );


  /* Create fixtures before exposing repository. */

  s = once(

    s,

    "  await module.settle.authorizationRollbackTests(conn,repo,uid,ids);",

    "  await module.settle.authorizationRollbackTests(conn,repo,uid,ids);\n  fixturePhase=false;"

  );


  /* No new user requests after fixture stage. */

  s = once(

    s,

    "      convertDiamonds: repo.convertDiamonds,",

    '      convertDiamonds: async()=>{throw Error("OUTSIDE_LAB_SCOPE");},'

  );

  s = once(

    s,

    "      requestWithdrawal: repo.requestWithdrawal,",

    '      requestWithdrawal: async()=>{throw Error("OUTSIDE_LAB_SCOPE");},'

  );

  s = once(

    s,

    "      requestTransfer: repo.requestTransfer,",

    '      requestTransfer: async()=>{throw Error("OUTSIDE_LAB_SCOPE");},'

  );


  /* Complete previous boot source. */

  s = once(

    s,

    "  return s;\n}\n\n\n/* ==========================================\n   ACTUAL SOCKET TRANSPORT",

    "  return module.settle.finalBoot(s);\n}\n\n\n/* ==========================================\n   ACTUAL SOCKET TRANSPORT"

  );

  return s;

}


/* ==========================================
   REUSE EXISTING ADMIN AT APPLICATION BOOT
========================================== */

function finalBoot(s) {

  s = once(

    s,

    "LSP_ADMIN_ACTOR_UID: fixture.uid",

    "LSP_ADMIN_ACTOR_UID: accountContext.uid, LAB_SQL_UID: accountContext.uid"

  );

  s = once(

    s,

    "realFinancialMutationCommitCount: 4, terminalSettlementCommitCount: 2, metadataCommitCount: 2,",

    "realFinancialMutationCommitCount: 6, fixtureRequestCommitCount: 3, terminalSettlementCommitCount: 3, metadataCommitCount: 0,"

  );

  s = once(

    s,

    "complementaryDecisionsVerified:false",

    "complementaryDecisionsVerified:true, automaticTransferApprovalVerified:true"

  );

  s = once(

    s,

    "PASS_ACTUAL_ADMIN_SETTLEMENT_INTEGRATION",

    "PASS_ACTUAL_COMPLETE_SETTLEMENT_INTEGRATION"

  );

  return s;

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

    a,

    b,

    admin,

    old,

    reject,

    auto,

    withdraw

  } = ctx;

  const file =
    "/opt/render/project/data/users.json";

  const before = fs.readFileSync(file);

  const stat = fs.statSync(
    file,
    { bigint: true }
  );

  assert.equal(
    new URL(baseUrl).hostname,
    "127.0.0.1"
  );

  let cookie;


  /* ======================================
     REAL HTTP TRANSPORT
  ====================================== */

  async function http(route, body, auth = true) {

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

          method:
            payload === null ? "GET" : "POST",

          timeout: 10000,

          headers: {

            Origin: origin,

            Host: new URL(origin).host,

            ...(payload === null ? {} : {

              "Content-Type": "application/json",

              "Content-Length":
                Buffer.byteLength(payload)

            }),

            ...(auth && cookie
              ? { Cookie: cookie }
              : {})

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

                cookies:
                  res.headers["set-cookie"] || []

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


  async function hold(id) {

    const r = await db.query(

      `SELECT
         status,
         created_at,
         updated_at,
         terminal_operation_id
       FROM lsp_runtime.holds
       WHERE hold_id=$1`,

      [id]

    );

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }


  /* ======================================
     VERIFY NEW FIXTURES

     Unauthorized system operations must
     have left no committed changes.
  ====================================== */

  const initial = await snapshot(db);

  preserved(old, initial);

  assert.equal(initial.ops.length, 11);
  assert.equal(initial.ledger.length, 10);
  assert.equal(initial.holds.length, 5);

  wallet(initial, a, 10700, 11000, 1000, 9);
  wallet(initial, b, 2000, 0, 0, 1);
  wallet(initial, admin, 0, 0, 0, 0);

  reconcile(initial);

  pass("NEW_HOLD_FIXTURE_READBACK_AND_OLD_HISTORY");


  const tr = "/api/admin/transfer-action";
  const wr = "/api/admin/withdraw-action";
  const ar = "/api/admin/transfer-auto";


  /* ======================================
     REJECT SYSTEM ACTOR SPOOFING
  ====================================== */

  assert.equal(

    (await http(

      tr,

      {

        id: auto,

        action: "approve",

        adminUid: "SYSTEM_AUTO"

      },

      false

    )).status,

    401

  );


  /* Actual admin login. */

  const login = await http(

    "/api/admin/auth/login",

    { password: adminPassword },

    false

  );

  assert.equal(ok(login).actorUid, admin);

  cookie = login.cookies.find(

    x => x.startsWith("lsp_admin_sid=")

  )?.split(";")[0];

  assert.ok(cookie);

  assert.equal(

    ok(await http(ar, null)).enabled,

    false

  );


  /* ======================================
     TRANSFER REJECT & SINGLE REFUND
  ====================================== */

  const t = {

    id: reject,

    action: "reject"

  };

  assert.equal(

    ok(await http(tr, t)).status,

    "rejected"

  );

  assert.equal(

    ok(await http(tr, t)).reused,

    true

  );

  assert.equal(

    (await http(tr, {

      ...t,

      action: "approve"

    })).status,

    409

  );

  assert.equal(

    (await hold(reject)).status,

    "released"

  );

  wallet(

    await snapshot(db),

    a,

    11400, 11000, 1000, 10

  );

  pass("TRANSFER_REJECT_COMMIT_REFUND_ONCE");


  /* ======================================
     WITHDRAWAL APPROVAL

     Synthetic settlement only.
     No external bank transfer.
  ====================================== */

  const w = {

    withdrawId: withdraw,

    action: "approve",

    note: "LAB_ONLY_NO_PAYMENT"

  };

  assert.equal(

    ok(await http(wr, w)).status,

    "approved"

  );

  assert.equal(

    ok(await http(wr, w)).reused,

    true

  );

  assert.equal(

    (await http(wr, {

      ...w,

      action: "reject"

    })).status,

    409

  );

  assert.equal(

    (await hold(withdraw)).status,

    "finalized"

  );

  wallet(

    await snapshot(db),

    a,

    11400, 11000, 1000, 10

  );

  pass("WITHDRAWAL_APPROVE_COMMIT_NO_SECOND_DEBIT");


  /* ======================================
     REAL AUTO APPROVAL SCHEDULER

     Use original 60-second approval delay.
     Never manually trigger scheduler.
  ====================================== */

  assert.equal(

    (await hold(auto)).status,

    "reserved"

  );

  const original = await hold(auto);

  assert.equal(

    ok(await http(ar, {
      enabled: true
    })).enabled,

    true

  );

  try {

    const deadline = Date.now() + 90000;

    for (;;) {

      const row = await hold(auto);

      if (row.status === "finalized") {

        assert.ok(

          row.updated_at.getTime() -

          original.created_at.getTime()

          >= 60000

        );

        break;

      }

      assert.equal(row.status, "reserved");

      assert.ok(

        Date.now() < deadline,

        "AUTO_APPROVAL_TIMEOUT"

      );

      await sleep(1000);

    }

  } finally {

    assert.equal(

      ok(await http(ar, {
        enabled: false
      })).enabled,

      false

    );

  }

  assert.equal(

    ok(await http(ar, null)).enabled,

    false

  );

  pass("REAL_AUTO_SCHEDULER_MINIMUM_AGE_AND_DISABLED_AFTERWARD");


  /* ======================================
     FINAL DATABASE RECONCILIATION
  ====================================== */

  const end = await snapshot(db);

  preserved(old, end);

  reconcile(end);

  wallet(end, a, 11400, 11000, 1600, 11);

  wallet(end, b, 2600, 0, 0, 2);

  wallet(end, admin, 0, 0, 0, 0);

  assert.equal(end.wallets.length, 3);

  assert.equal(end.ops.length, 14);

  assert.equal(end.ledger.length, 13);

  assert.equal(end.holds.length, 5);

  assert.deepEqual(

    end.holds.map(x => x.status).sort(),

    [

      "finalized",

      "finalized",

      "finalized",

      "released",

      "released"

    ]

  );


  /* Verify terminal receipts and actor scope. */

  for (const [id, status, type, scope] of [

    [

      reject,

      "released",

      "transfer.reject",

      "admin:" + admin

    ],

    [

      withdraw,

      "finalized",

      "withdraw.approve",

      "withdraw:decision"

    ],

    [

      auto,

      "finalized",

      "transfer.approve",

      "admin:SYSTEM_AUTO"

    ]

  ]) {

    const h = end.holds.find(

      x => x.hold_id === id

    );

    assert.equal(h.status, status);

    const op = end.ops.find(

      x => x.operation_id === h.terminal_operation_id

    );

    assert.equal(op.operation_type, type);

    assert.equal(op.actor_scope, scope);

    assert.equal(op.receipt.holdId, id);

  }


  /* ======================================
     USERS.JSON WRITE INDEPENDENCE
  ====================================== */

  assert.deepEqual(

    fs.readFileSync(file),

    before

  );

  const st = fs.statSync(

    file,

    { bigint: true }

  );

  assert.equal(st.mtimeNs, stat.mtimeNs);

  assert.equal(st.ctimeNs, stat.ctimeNs);

  pass("COMPLETE_SETTLEMENT_RECONCILIATION_AND_JSON_INTEGRITY");

  console.log(

    "[COMPLETE SETTLEMENT REPORT]",

    JSON.stringify({

      operations: 14,

      ledger: 13,

      holds: 5,

      reserved: 0,

      finalized: 3,

      released: 2

    })

  );

}


/* ==========================================
   VERIFY REAL SQL COMMIT SEQUENCE
========================================== */

function verifyCommits(log) {

  const commits = [

    ...log.matchAll(

      /\[FIN SQL\] COMMIT ([a-z_.]+)/g

    )

  ].map(x => x[1]).filter(

    x => x !== "read_or_replay"

  );

  assert.deepEqual(

    commits,

    [

      "transfer.request",

      "transfer.request",

      "withdraw.request",

      "transfer.reject",

      "withdraw.approve",

      "transfer.approve"

    ]

  );

  assert.ok(

    log.includes(

      "[CHECK] THREE_NEW_HOLD_FIXTURES_AND_AUTO_AUTH_DENIAL PASS"

    )

  );

  assert.ok(

    log.includes("[SQL TRANSFER AUTO APPROVED]")

  );

  assert.ok(

    !log.includes("[ACCOUNT API SQL] COMMIT")

  );

  assert.ok(

    !log.includes("[AGENT STATUS SQL]")

  );

  assert.ok(

    (log.match(/\[FIN SQL\] ROLLBACK/g) || [])

      .length >= 4

  );

}


/* ==========================================
   PIN PREVIOUS PASSED ADMIN LAB
========================================== */

const raw = fs.readFileSync(

  path.join(__dirname, PREV)

);

assert.equal(

  hash(raw),

  "9bc0221a8c84755b2a8fa321ad4650ab3279f10baca4c43f77a5d95da11982b9",

  "PREVIOUS_ADMIN_LAB_CHANGED"

);

let prev = raw.toString("utf8");

prev = once(

  prev,

  'const SELF = "./lsp-render-financial-admin-lab";',

  `const SELF = "${SELF}";`

);

prev = once(

  prev,

  "const lab = compile(",

  `Object.assign(settle,module.next,{

    serverPatch:s=>
      module.next.autoPatch(serverPatch(s)),

    runtimePatch:s=>
      module.next.runtimeAutoPatch(runtimePatch(s)),

    authorizationRollbackTests:
      module.next.createFixtures

  });

const lab = compile(`

);

prev = once(

  prev,

  "  labSource(),",

  "  module.next.extend(labSource()),"

);

prev = prev.slice(

  0,

  prev.lastIndexOf("if (require.main === module) {")

);


const lab = compile(

  PREV,

  prev,

  {

    next: {

      baseline,

      openParent,

      createFixtures,

      keys,

      autoPatch,

      runtimeAutoPatch,

      finalBoot,

      extend,

      runTests,

      verifyCommits

    }

  }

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

      runtime: lab.runtimeSource()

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

    const child = process.argv[2] === "--child";

    assert.ok(

      child ||

      process.argv[2] === "--account-api"

    );

    lab.verifyMode(child);

    lab.checkSources();

    if (!child) {

      assert.equal(process.env.RENDER, "true");

      assert.ok(process.env.RENDER_SERVICE_ID);

      assert.equal(

        process.env.RENDER_EXTERNAL_URL || "",

        ""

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

