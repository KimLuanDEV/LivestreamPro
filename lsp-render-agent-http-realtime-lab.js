
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.6B.2B.1

   ACTUAL AGENT HTTP & SOCKET PRESENCE
   REAL SQL REGISTRATION AND AUTH

   NO FINANCIAL MUTATIONS
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const VERSION = "V22.0D.3B.6B.2B.1";

const SELF =
  "./lsp-render-agent-http-realtime-lab";

const PREV =
  "./lsp-render-admin-topup-http-lab";

const PIN = Object.freeze({

  repository:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  previousAccount:
    "4e3e496b41d880dd7c1d8a2fdef98002661237421fa52db6a8348d6f77530b16",

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  application:
    "6549b0e25a2080cbcb01522a8a9f1cc3505e7fb566059df647734f06cd7c69ce",

  runtime:
    "0d22857612b8cf02c226f6f8500c4870a4ebd8584602d8ce19cd32a0ce006a4b",

  boot:
    "8abb2a91eeaedba2da0ebdfa05898440d989097e00241b655edfeb3f496d1cc6",

  agent:
    "e3a515ac2dff14f5941b0f78f4eb44f4e2bf6d9fc1f7b88d5866b60c04853858"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

const norm = x =>
  x.trim().replace(/\s+/g, " ");


/* ==========================================
   STRICT SOURCE TRANSFORMATION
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

    assert.equal(
      require.cache[filename],
      undefined
    );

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
   REUSE VERIFIED HTTP TOPUP LAB
========================================== */

assert.equal(
  process.env.LAB_ADMIN_TOPUP_REPO_SHA,
  PIN.repository
);

const previousRaw = fs.readFileSync(

  path.join(
    __dirname,
    "lsp-render-admin-topup-http-lab.js"
  )

);

assert.match(

  process.env.LAB_AGENT_HTTP_SHA || "",

  /^[a-f0-9]{64}$/

);

assert.equal(

  hash(previousRaw),

  process.env.LAB_AGENT_HTTP_SHA,

  "PREVIOUS_HTTP_LAB_SOURCE_CHANGED"

);

const base = compile(

  "lsp-render-admin-topup-http-lab.js",

  previousRaw.toString("utf8") + `

module.exports.internal = {

  src,

  fin,

  previous,

  accountSource,

  bootSource

};

`

).internal;

const { src, previous } = base;
const h = src.h;

assert.equal(
  hash(base.accountSource()),
  PIN.previousAccount
);

assert.equal(
  hash(src.application),
  PIN.application
);

assert.equal(
  hash(src.runtime),
  PIN.runtime
);

assert.equal(
  hash(base.bootSource()),
  PIN.boot
);


/* ==========================================
   REUSE ISSUE_DEVICE-ONLY ACCOUNT WRITER

   All other account mutations remain
   blocked inside the child.
========================================== */

function accountSource() {

  const s = previous.accountSource();

  assert.equal(hash(s), PIN.account);

  assert.ok(
    s.includes("PAYMENT_LAB_AUTH_MUTATION_DENIED")
  );

  assert.ok(
    s.includes("PAYMENT_LAB_REGISTRATION_OUTSIDE_PARENT")
  );

  return s;

}


/* ==========================================
   READ-ONLY SQL AGENT ACCOUNT PROJECTION

   Social writer remains disabled.
   Preserve deletion and account guards.
========================================== */

function applicationSource() {

  const original = section(

    src.application,

    "function lspGetSqlSocialAccount(uid) {",

    "function lspGetSqlRelationship("

  );

  const patched = once(

    original,

    "!lspSocialRuntimeReady() ||",

    `!(
      lspSocialRuntimeReady() ||
      (
        process.env.LSP_APPLICATION_LAB ===
          "V22_RENDER_ISOLATED" &&
        lspSqlAccountReady() &&
        module.labReady() === true
      )
    ) ||`

  );

  return once(

    src.application,

    original,

    patched

  );

}


/* ==========================================
   CURRENT FINANCIAL DATABASE BASELINE
========================================== */

async function baseline(db, uid) {

  const s = await h.snapshot(db);

  assert.equal(s.wallets.length, 4);
  assert.equal(s.ops.length, 22);
  assert.equal(s.ledger.length, 23);
  assert.equal(s.holds.length, 5);

  assert.ok(
    s.wallets.every(x => validUid(x.uid))
  );

  assert.ok(
    !s.wallets.some(x => x.uid === uid)
  );

  const find = coins => {

    const rows = s.wallets.filter(

      x => String(x.coins) === String(coins)

    );

    assert.equal(rows.length, 1);

    return rows[0];

  };

  const a = find(11420);
  const b = find(2650);
  const c = find(220);
  const admin = find(0);

  function verify(w, values) {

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

  verify(a, [11420,11000,1600,20,13]);
  verify(b, [2650,0,0,50,4]);
  verify(c, [220,0,0,220,6]);
  verify(admin, [0,0,0,0,0]);

  assert.equal(

    s.ops.filter(
      x => x.operation_type === "topup.admin"
    ).length,

    2

  );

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

  h.reconcile(s);

  return {

    old: s,

    a: a.uid,

    b: b.uid,

    c: c.uid,

    admin: admin.uid

  };

}


/* ==========================================
   PRESERVE EXISTING ACCOUNT RECORDS
========================================== */

async function protectedAccounts(db, ids) {

  assert.equal(ids.length, 4);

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

async function inboxSnapshot(db) {

  const r = await db.query(`

    SELECT to_jsonb(t) AS item

    FROM lsp_runtime.inbox_items t

    ORDER BY to_jsonb(t)::text

  `);

  return hash(JSON.stringify(r.rows));

}

function verifyFinancialPreservation(old, now, uid) {

  assert.equal(now.wallets.length, 5);

  assert.deepEqual(now.ops, old.ops);
  assert.deepEqual(now.ledger, old.ledger);
  assert.deepEqual(now.holds, old.holds);

  assert.deepEqual(

    now.wallets.filter(x => x.uid !== uid),

    old.wallets

  );

  const w = now.wallets.find(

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

  h.reconcile(now);

}


/* ==========================================
   SYNTHETIC AGENT CONFIGURATION

   Never use actual bank details.
========================================== */

function agentSource(uid) {

  assert.ok(validUid(uid));

  const raw = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-topup-agent-config.js"
    )

  );

  assert.equal(hash(raw), PIN.agent);

  const s = raw.toString("utf8");

  const original = section(

    s,

    "const NEW_TOPUP_AGENTS = [",

    "function bankFor(item)"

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

  return once(

    s,

    original,

    "const NEW_TOPUP_AGENTS = " +

      JSON.stringify(fixture) +

      ";\n\n"

  );

}


/* ==========================================
   REGISTER ONE NEW AGENT

   Registration function + synthetic role.
   Single parent transaction.
========================================== */

async function registerAgent(ctx, uid) {

  assert.ok(validUid(uid));

  const db = ctx.db;

  const ids = ctx.old.wallets.map(x => x.uid);

  assert.ok(!ids.includes(uid));

  const originalAccounts =
    await protectedAccounts(db, ids);

  const originalInbox =
    await inboxSnapshot(db);

  const definition = await db.query(`

    SELECT pg_get_functiondef(

      to_regprocedure(

        'lsp_accounts.register_account_v1(text,text,text,text)'

      )

    ) AS def

  `);

  assert.equal(

    hash(definition.rows[0].def),

    "01b4ab8d08754f092c013e1a78c77cae58fb86b2c71c7abdddb429e2b2c9cd06"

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

    assert.equal(
      r.rows[0]?.result?.ok,
      true
    );

    assert.equal(r.rows[0].result.uid, uid);

    /*
      Same synthetic-only role fixture
      already verified in V22.0D.3B.6B.1.
    */

    const changed = await db.query(`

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

    assert.equal(changed.rowCount, 1);

    const agent = compile(

      "lsp-topup-agent-config.js",

      agentSource(uid)

    );

    const agents = await agent.readAgents(db);

    assert.equal(agents.length, 1);

    assert.equal(agents[0].uid, uid);

    verifyFinancialPreservation(

      ctx.old,

      await h.snapshot(db),

      uid

    );

    assert.deepEqual(

      await protectedAccounts(db, ids),

      originalAccounts

    );

    assert.equal(

      await inboxSnapshot(db),

      originalInbox

    );

  } catch (error) {

    await db.query("ROLLBACK").catch(() => {});

    throw error;

  }

  let committed;

  try {

    committed = await db.query("COMMIT");

  } catch {

    throw Error("AGENT_REGISTRATION_COMMIT_UNKNOWN");

  }

  assert.equal(committed.command, "COMMIT");

  console.log(

    "[AGENT FIXTURE SQL] COMMIT register_agent"

  );

  await db.query(

    "SET default_transaction_read_only=on"

  );

  const registered = await h.snapshot(db);

  verifyFinancialPreservation(

    ctx.old,

    registered,

    uid

  );

  console.log(

    "[CHECK] SYNTHETIC_AGENT_REGISTRATION_VERIFIED PASS"

  );

  return {

    ...ctx,

    uid,

    password,

    code,

    registered,

    protectedIds: ids,

    originalAccounts,

    originalInbox

  };

}


/* ==========================================
   READ-ONLY FINANCIAL ADAPTER

   All financial mutation methods disabled.
========================================== */

let runtimeService;

async function installRuntime({

  makeClient,

  h,

  verifyParentLock,

  guard,

  uid

}) {

  guard();

  assert.ok(validUid(uid));

  assert.equal(
    uid,
    process.env.LAB_SQL_UID
  );

  const reader = makeClient(

    process.env.LAB_SQL_URL

  );

  let closed = false;

  reader.on("error", () => {

    process.exit(1);

  });

  await reader.connect();

  try {

    await h.verifyConnection(reader);

    await verifyParentLock();

    await reader.query(

      "SET default_transaction_read_only=on"

    );

    const check = await reader.query(

      "SHOW default_transaction_read_only"

    );

    assert.equal(

      check.rows[0].default_transaction_read_only,

      "on"

    );

    compile(

      "lsp-topup-agent-config.js",

      agentSource(uid),

      {},

      true

    );

    const agents = await require(

      "./lsp-topup-agent-config"

    ).readAgents(reader);

    assert.equal(agents.length, 1);

    assert.equal(agents[0].uid, uid);

    runtimeService = Object.freeze({

      repository: Object.freeze({

        async getWallet(value) {

          guard();

          assert.equal(closed, false);

          assert.equal(value, uid);

          await verifyParentLock();

          const result = await reader.query(

            src.walletRead,

            [uid]

          );

          assert.equal(result.rowCount, 1);

          return result.rows[0];

        },

        async close() {

          if (!closed) {

            closed = true;

            await reader.end();

          }

        }

      })

    });

    console.log(

      "[FIN SQL] REAL_COMMIT_REPOSITORY_READY"

    );

    console.log(

      "[CHECK] SYNTHETIC_AGENT_READ_ONLY_SCOPE_READY PASS"

    );

  } catch (error) {

    await reader.end().catch(() => {});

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

  accountSource(),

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

    return await registerAgent(

      { ...ctx, ...info },

      uid

    );

  } catch (error) {

    await ctx.cleanup();

    throw error;

  }

}


/* ==========================================
   ACTUAL HTTP & ENGINE.IO TRANSPORT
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

  const jsonFiles = [

    "/opt/render/project/data/users.json",

    "/opt/render/project/data/inbox.json"

  ];

  const before = jsonFiles.map(

    file => h.legacyJsonSnapshot(file)

  );

  let cookie = null;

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

    const data = await response.json();

    return {

      status: response.status,

      data,

      cookies: response.headers.getSetCookie()

    };

  }

  async function directory(online) {

    const r = await request(

      "/api/topup-agents"

    );

    assert.equal(r.status, 200);

    assert.equal(r.data.ok, true);

    assert.equal(r.data.agents.length, 1);

    const a = r.data.agents[0];

    assert.equal(a.uid, uid);

    assert.equal(a.bank, "LAB_BANK");

    assert.equal(a.account, "LAB_ACCOUNT");

    assert.equal(a.owner, "LAB_ONLY");

    assert.equal(a.qr, "/lab/agent-qr.png");

    assert.equal(a.online, online);

    return a;

  }


  /* Real SQL Agent API before login. */

  await directory(false);

  pass("ACTUAL_NONEMPTY_AGENT_HTTP_DIRECTORY");

  pass("AGENT_INITIAL_OFFLINE_VERIFIED");


  /* Actual SQL authentication. */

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

  assert.equal(login.data.profile.role, "agent");

  cookie = login.cookies.find(

    x => x.startsWith("lsp_spirit_sid=")

  )?.split(";")[0];

  assert.ok(cookie);

  pass("ACTUAL_AGENT_SQL_LOGIN_AND_COOKIE");


  /* ======================================
     VERIFIED ENGINE.IO POLLING CLIENT
  ====================================== */

  const clients = new Set();

  async function transport(

    client,

    method = "GET",

    packet = null

  ) {

    const url = new URL(

      "/socket.io/",

      baseUrl

    );

    url.searchParams.set("EIO", "4");

    url.searchParams.set(
      "transport", "polling"
    );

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

        ...(client.cookie ? {

          Cookie: client.cookie

        } : {}),

        ...(method === "POST" ? {

          "Content-Type":

            "text/plain;charset=UTF-8"

        } : {})

      },

      ...(method === "POST" ? {

        body: packet

      } : {}),

      redirect: "error",

      signal: AbortSignal.timeout(10000)

    });

    assert.equal(

      r.status,

      200,

      "ENGINE_IO_TRANSPORT_FAILED"

    );

    return r.text();

  }

  async function readPacket(client, predicate) {

    for (let n = 0; n < 12; n++) {

      const i = client.pending.findIndex(

        predicate

      );

      if (i >= 0) {

        return client.pending.splice(i, 1)[0];

      }

      const body = await transport(client);

      for (const packet of body.split("\x1e")) {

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

      sid: null,

      cookie,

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

  async function disconnect(client) {

    if (!client?.sid) return;

    await transport(client, "POST", "1");

    clients.delete(client);

    client.sid = null;

  }

  async function emit(client, event, payload) {

    return transport(

      client,

      "POST",

      "42" + JSON.stringify(

        [event, payload]

      )

    );

  }

  async function ack(client, event, payload) {

    const id = String(++client.ackId);

    await transport(

      client,

      "POST",

      "42" + id + JSON.stringify(

        [event, payload]

      )

    );

    const packet = await readPacket(

      client,

      p => p.startsWith("43" + id + "[")

    );

    return JSON.parse(

      packet.slice(2 + id.length)

    )[0];

  }

  async function event(client, name, predicate) {

    const packet = await readPacket(

      client,

      p => {

        if (!p.startsWith("42[")) return false;

        const decoded = JSON.parse(p.slice(2));

        return (

          decoded[0] === name &&

          predicate(decoded[1])

        );

      }

    );

    return JSON.parse(packet.slice(2))[1];

  }

  async function waitDirectory(online) {

    for (let n = 0; n < 20; n++) {

      const result = await request(

        "/api/topup-agents"

      );

      assert.equal(result.status, 200);

      const rows = result.data?.agents;

      assert.equal(rows?.length, 1);

      assert.equal(rows[0].uid, uid);

      if (rows[0].online === online) {

        return directory(online);

      }

      await sleep(100);

    }

    throw Error("AGENT_PRESENCE_NOT_UPDATED");

  }


  /* ======================================
     ACTUAL REALTIME PRESENCE TESTS
  ====================================== */

  try {

    const observer = await connect();

    /*
      Guest must not obtain Agent identity
      from a client-supplied UID.
    */

    await emit(

      observer,

      "socket-login",

      { uid }

    );

    await event(

      observer,

      "auth-error",

      () => true

    );

    await directory(false);

    pass("GUEST_CANNOT_SPOOF_AGENT_PRESENCE");


    /* Guest top-up notice must be denied. */

    const guestNotice = await ack(

      observer,

      "topup-transferred",

      {

        fromUid: ctx.c,

        agentUid: uid

      }

    );

    assert.deepEqual(guestNotice, {

      ok: false,

      error: "INVALID_TOPUP_REQUEST"

    });

    pass("GUEST_TOPUP_NOTICE_DENIED");


    /* Connect using the actual login cookie. */

    const agent = await connect(cookie);

    await emit(agent, "socket-login", {});

    const online = await event(

      observer,

      "agent-status",

      data =>

        data?.uid === uid &&

        data.online === true

    );

    assert.ok(Number.isSafeInteger(online.ts));

    await waitDirectory(true);

    pass("ACTUAL_AGENT_SOCKET_ONLINE_EVENT");

    pass("ACTUAL_AGENT_HTTP_ONLINE_STATE");


    /* Agent cannot report a transfer to itself. */

    const self = await ack(

      agent,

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

    pass("SELF_TOPUP_NOTICE_DENIED");


    /* Agent cannot impersonate another sender. */

    const spoof = await ack(

      agent,

      "topup-transferred",

      {

        fromUid: ctx.c,

        agentUid: uid

      }

    );

    assert.deepEqual(spoof, {

      ok: false,

      error: "INVALID_TOPUP_REQUEST"

    });

    pass("FORGED_TOPUP_NOTICE_SENDER_DENIED");


    /* Actual socket disconnect. */

    await disconnect(agent);

    const offline = await event(

      observer,

      "agent-status",

      data =>

        data?.uid === uid &&

        data.online === false

    );

    assert.ok(

      Number.isSafeInteger(offline.ts)

    );

    await waitDirectory(false);

    pass("ACTUAL_AGENT_SOCKET_OFFLINE_EVENT");

    pass("ACTUAL_AGENT_HTTP_OFFLINE_STATE");

  } finally {

    for (const client of clients) {

      await disconnect(client).catch(() => {});

    }

  }


  /* ======================================
     INDEPENDENT SQL RECONCILIATION
  ====================================== */

  verifyFinancialPreservation(

    ctx.old,

    await h.snapshot(ctx.db),

    uid

  );

  pass("NO_FINANCIAL_MUTATION_COMMITTED");

  assert.deepEqual(

    await protectedAccounts(

      ctx.db,

      ctx.protectedIds

    ),

    ctx.originalAccounts

  );

  pass("FOUR_PREVIOUS_ACCOUNTS_UNCHANGED");

  assert.equal(

    await inboxSnapshot(ctx.db),

    ctx.originalInbox

  );

  pass("DENIED_TOPUP_NOTICES_NO_INBOX_MUTATION");

  assert.deepEqual(

    jsonFiles.map(

      file => h.legacyJsonSnapshot(file)

    ),

    before

  );

  pass("AGENT_LEGACY_JSON_UNCHANGED");

  console.log(

    "[AGENT HTTP REALTIME SQL REPORT]",

    JSON.stringify({

      accounts: 5,

      operations: 22,

      ledger: 23,

      holds: 5,

      registrationCommits: 1,

      authenticationCommits: 1,

      financialMutationCommits: 0,

      notificationMutationCommits: 0,

      agentNonemptyHttpVerified: true,

      agentOnlineOfflineVerified: true,

      guestIdentitySpoofDenied: true,

      successfulTopupNotificationVerified: false

    })

  );

}


/* ==========================================
   VERIFY CHILD COMMIT LOGS
========================================== */

function verifyCommits(log) {

  const auth = [

    ...log.matchAll(

      /\[ACCOUNT API SQL\] COMMIT ([a-z_]+)/g

    )

  ].map(x => x[1]);

  assert.deepEqual(auth, ["issue_device"]);

  assert.ok(

    !log.includes("[ADMIN TOPUP SQL] COMMIT")

  );

  assert.ok(

    !log.includes("[FIN SQL] COMMIT")

  );

  assert.ok(

    !log.includes("[AGENT STATUS SQL]")

  );

  assert.ok(

    log.includes(

      "[CHECK] SYNTHETIC_AGENT_READ_ONLY_SCOPE_READY PASS"

    )

  );

}


/* ==========================================
   VERIFIED FULL BOOT REUSE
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

    "LAB_ADMIN_TOPUP_REPO_SHA:\n        process.env.LAB_ADMIN_TOPUP_REPO_SHA",

    `LAB_ADMIN_TOPUP_REPO_SHA:
        process.env.LAB_ADMIN_TOPUP_REPO_SHA,

      LAB_AGENT_HTTP_SHA:
        process.env.LAB_AGENT_HTTP_SHA`

  );

  s = once(

    s,

    'LSP_ADMIN_RECEIPTS_SQL_READY: "true",',

    'LSP_ADMIN_RECEIPTS_SQL_READY: "false",'

  );

  s = once(

    s,

    'pass("ACTUAL_ADMIN_TOPUP_COMMIT_VERIFIED");',

    'pass("AGENT_AUTH_COMMIT_AND_ZERO_FINANCIAL_MUTATIONS_VERIFIED");'

  );

  const marker =

    '"\\n[ADMIN TOPUP HTTP REPORT]"';

  const pos = s.indexOf(marker);

  assert.ok(pos > 0);

  const start = s.lastIndexOf(

    "console.log(",

    pos

  );

  const ending = "}, null, 2));";

  const end = s.indexOf(ending, pos);

  assert.ok(start >= 0 && end > pos);

  return s.slice(0, start) + `

console.log(

  "\\n[AGENT HTTP REALTIME REPORT]",

  JSON.stringify({

    version: "${VERSION}",

    checksPassed: checks.length,

    actualAgentHttpVerified: true,

    agentOnlineOfflineVerified: true,

    registrationCommitCount: 1,

    authenticationCommitCount: 1,

    realFinancialMutationCommitCount: 0,

    notificationMutationCommitCount: 0,

    independentReadbackVerified: true,

    remainingSyntheticAccounts: 5,

    financialDatabase: "lsp_financial_v22",

    successfulTopupNotificationVerified: false,

    productionCutover: false,

    status: "PASS_ACTUAL_AGENT_HTTP_REALTIME"

  }, null, 2)

);

` + s.slice(end + ending.length);

}


/* ==========================================
   SOURCE PREFLIGHT
========================================== */

function check() {

  const fixture =

    "runtime-v6-" + "a".repeat(32);

  for (const [name, code] of Object.entries({

    account: accountSource(),

    application: applicationSource(),

    runtime: src.runtime,

    agent: agentSource(fixture),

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

  assert.equal(

    hash(src.runtime),

    PIN.runtime

  );

  console.log(

    "[CHECK] PREVIOUS_FINANCIAL_RUNTIME_PRESERVED PASS"

  );

  console.log(

    "[AGENT HTTP REALTIME PREFLIGHT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: 6,

      financialWriteAdapterEnabled: false,

      contentWriterEnabled: false,

      agentSyntheticConfiguration: true,

      databaseConnected: false,

      applicationStarted: false,

      productionCutover: false,

      status: "PASS_AGENT_HTTP_REALTIME_PREFLIGHT"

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

    ["--check","--account-api","--child"]

      .includes(mode)

  );

  check();

  if (mode !== "--check") {

    const child = mode === "--child";

    previous.verifyMode(child);

    if (!child) {

      h.guard(previous);

      assert.equal(

        process.env.LSP_CONTENT_WRITER_PASSWORD,

        undefined

      );

      for (const key of [

        "LSP_DATABASE_URL",

        "DATABASE_URL",

        "LSP_RUNTIME_WRITER_PASSWORD",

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
