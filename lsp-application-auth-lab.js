"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE
   V22.0D.2B

   ISOLATED AUTHENTICATION APPLICATION LAB

   REAL HTTP
   REAL SOCKET.IO
   SYNTHETIC SESSION PROVIDER

   NO PRODUCTION SECRETS
   NO DATABASE CONNECTION
   NO USERS.JSON
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");

const SQL_MODE =
  process.argv[2] === "--sql-session";

const VERSION = SQL_MODE

  ? "V22.0D.2C"

  : "V22.0D.2B";

const checks = [];

function pass(name) {
  checks.push(name);
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   CLEAN ENVIRONMENT REQUIRED
========================================== */

function verifyEnvironment() {

  assert.equal(

    process.env.LSP_APPLICATION_LAB,

    SQL_MODE

      ? "V22_SQL_SESSION_ONLY"

      : "V22_SYNTHETIC_ONLY"

  );

  const allowed = new Set([

    "PATH",

    "LSP_APPLICATION_LAB"

  ]);

  if (SQL_MODE) {

    allowed.add("LSP_DATABASE_URL");

    const target = new URL(
      process.env.LSP_DATABASE_URL
    );

    assert.ok(

      ["postgres:", "postgresql:"]
        .includes(target.protocol)

    );

    assert.equal(

      target.hostname,

      "dpg-dc654a0u01pc73b8oirg-a"

    );

    assert.equal(

      target.pathname,

      "/lsp_integration_v22"

    );

    assert.equal(

      decodeURIComponent(target.username),

      "lsp_restore_user"

    );

    assert.ok(

      !!target.password &&

      (!target.port ||
        target.port === "5432") &&

      !target.search &&

      !target.hash,

      "UNSAFE_SQL_SESSION_TARGET"

    );

  }

  const unexpected = Object.keys(

    process.env

  ).filter(key => !allowed.has(key));

  assert.equal(

    unexpected.length,

    0,

    "APPLICATION_LAB_ENVIRONMENT_NOT_CLEAN"

  );

  pass("CLEAN_SYNTHETIC_ENVIRONMENT");

}


verifyEnvironment();

const express = require("express");

const { Server } = require("socket.io");

const { createAuth } = require(
  "./security-auth"
);


/* ==========================================
   SYNTHETIC SESSION FIXTURES
========================================== */

const secret = crypto.randomBytes(48)
  .toString("hex");

const uid = "runtime-v6-" +
  crypto.randomBytes(16).toString("hex");

const otherUid = "runtime-v6-" +
  crypto.randomBytes(16).toString("hex");

function newVersion() {

  return crypto.randomBytes(32)
    .toString("hex");

}

const version1 = newVersion();

const accounts = new Map();

accounts.set(uid, {

  uid,

  role: "user",

  blocked: false,

  authVersion: version1

});

let legacyReads = 0;

let providerUnavailable = false;

let sqlLab = null;


const ORIGIN = "https://lsp-lab.invalid";


/* ==========================================
   ACTUAL SECURITY AUTH MODULE
========================================== */

const auth = createAuth({

  secret,

  allowedOrigins: [ORIGIN],

  loadUsers() {

    legacyReads++;

    throw new Error(
      "LEGACY_JSON_ACCESS_FORBIDDEN"
    );

  },

getSessionAccount(accountUid) {

  /* PostgreSQL Session Authority */

  if (SQL_MODE) {

    return sqlLab?.provider.get(
      accountUid
    ) || null;

  }

  /* Original synthetic RAM authority */

  if (providerUnavailable) {

      throw new Error(
        "SYNTHETIC_PROVIDER_UNAVAILABLE"
      );

    }

    return accounts.get(accountUid) || null;

  }

});

assert.equal(

  auth.getStats().authority,

  "EXTERNAL_PROVIDER"

);

pass("EXTERNAL_SESSION_AUTHORITY");


/* ==========================================
   SIGN SYNTHETIC COOKIE
========================================== */

function createCookie(
  accountUid,
  version,
  expiresAt = Date.now() + 60000
) {

  const payload = Buffer.from(

    JSON.stringify({

      uid: accountUid,

      ver: version,

      exp: expiresAt,

      nonce: crypto.randomBytes(16)
        .toString("hex")

    })

  ).toString("base64url");

  const signature = crypto

    .createHmac("sha256", secret)

    .update(payload)

    .digest("base64url");

  return "lsp_spirit_sid=" +
    payload + "." + signature;

}

function tamperCookie(cookie) {

  const index = cookie.lastIndexOf(".") + 1;

  const replacement =
    cookie[index] === "A" ? "B" : "A";

  return cookie.slice(0, index) +

    replacement +

    cookie.slice(index + 1);

}


/* ==========================================
   ISOLATED EXPRESS APPLICATION
========================================== */

const app = express();

function profileResponse(req, res) {

  return res.json({

    ok: true,

    uid: req.auth.uid,

    role: req.auth.role

  });

}

app.get(

  "/lab/profile/:uid",

  auth.requireAuth,

  auth.requireSelf,

  profileResponse

);

app.post(

  "/lab/profile/:uid",

  auth.requireAuth,

  auth.requireSelf,

  profileResponse

);

const server = http.createServer(app);


/* ==========================================
   ISOLATED SOCKET.IO SERVER
========================================== */

const io = new Server(server, {

  transports: ["polling"],

  allowUpgrades: false,

  serveClient: false,

  maxHttpBufferSize: 16384

});

io.use((socket, next) => {

  const identity = auth.getIdentity(

    socket.handshake.headers.cookie

  );

  if (!identity) {

    return next(
      new Error("AUTH_REQUIRED")
    );

  }

  socket.data.uid = identity.uid;

  socket.data.sessionId =
    identity.sessionId;

  socket.data.accountRole =
    identity.role;

  socket.data.authenticated = true;

  return next();

});

io.on("connection", socket => {

  socket.on("identity-probe", (claimedUid, ack) => {

    if (typeof ack !== "function") return;

    const identity =
      auth.getSocketIdentity(socket);

    if (!identity) {

      return ack({

        ok: false,

        error: "AUTH_REQUIRED"

      });

    }

    if (claimedUid !== identity.uid) {

      return ack({

        ok: false,

        error: "UID_MISMATCH"

      });

    }

    return ack({

      ok: true,

      uid: identity.uid,

      role: identity.role

    });

  });

});


/* ==========================================
   LOCAL HTTP CLIENT
========================================== */

let baseUrl;

async function request(
  name,
  options,
  expectedStatus,
  expectedError = null
) {

      await refreshSqlIfNeeded();


  const response = await fetch(

    baseUrl + "/lab/profile/" +
      (options.targetUid || uid),

    {

      method: options.method || "GET",

      headers: {

        ...(options.cookie
          ? { Cookie: options.cookie }
          : {}),

        ...(options.origin
          ? { Origin: options.origin }
          : {}),

        ...(options.claimedUid
          ? { "x-uid": options.claimedUid }
          : {})

      },

      redirect: "error",

      signal: AbortSignal.timeout(5000)

    }

  );

  const body = await response.json();

  assert.equal(
    response.status,
    expectedStatus,
    name
  );

  if (expectedError) {

    assert.equal(
      body.error,
      expectedError,
      name
    );

  } else {

    assert.equal(body.ok, true);
    assert.equal(body.uid, uid);
    assert.equal(body.role, "user");

    assert.deepEqual(

      Object.keys(body).sort(),

      ["ok", "role", "uid"]

    );

  }

  assert.match(

    response.headers.get("cache-control") || "",

    /no-store/i

  );

  pass(name);

}


/* ==========================================
   ENGINE.IO POLLING CLIENT

   No socket.io-client installation required.
========================================== */

let ackCounter = 0;

async function socketRequest(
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
    "transport",
    "polling"
  );

  url.searchParams.set(
    "t",
    crypto.randomBytes(8).toString("hex")
  );

  if (client.sid) {

    url.searchParams.set(
      "sid",
      client.sid
    );

  }

  const response = await fetch(url, {

    method,

    headers: {

      ...(client.cookie
        ? { Cookie: client.cookie }
        : {}),

      ...(packet !== null
        ? {
            "Content-Type":
              "text/plain; charset=UTF-8"
          }
        : {})

    },

    ...(packet !== null
      ? { body: packet }
      : {}),

    signal: AbortSignal.timeout(5000),

    redirect: "error"

  });

  const body = await response.text();

  assert.equal(
    response.status,
    200,
    "ENGINE_IO_HTTP_ERROR"
  );

  return body;

}

async function readPacket(client, prefix) {

  for (let attempt = 0; attempt < 5; attempt++) {

    const payload = await socketRequest(
      client
    );

    const packets = payload.split("\x1e");

    const found = packets.find(

      packet => packet.startsWith(prefix)

    );

    if (found !== undefined) {
      return found;
    }

    if (packets.includes("2")) {

      await socketRequest(
        client,
        "POST",
        "3"
      );

    }

  }

  throw new Error("SOCKET_PACKET_NOT_RECEIVED");

}

async function connectSocket(
  cookie,
  expectedSuccess
) {

      await refreshSqlIfNeeded();

  const client = {
    sid: null,
    cookie
  };

  const handshake = await socketRequest(
    client
  );

  assert.ok(handshake.startsWith("0"));

  const engine = JSON.parse(
    handshake.slice(1)
  );

  assert.equal(typeof engine.sid, "string");

  client.sid = engine.sid;

  await socketRequest(
    client,
    "POST",
    "40"
  );

  const packet = await readPacket(

    client,

    expectedSuccess ? "40" : "44"

  );

  if (!expectedSuccess) {

    assert.equal(

      JSON.parse(packet.slice(2)).message,

      "AUTH_REQUIRED"

    );

    await socketRequest(
      client,
      "POST",
      "1"
    );

    return null;

  }

  return client;

}

async function probeSocket(
  client,
  claimedUid
) {

      await refreshSqlIfNeeded();
  const id = String(++ackCounter);

  const packet = "42" + id +

    JSON.stringify([
      "identity-probe",
      claimedUid
    ]);

  await socketRequest(
    client,
    "POST",
    packet
  );

  const prefix = "43" + id;

  const reply = await readPacket(
    client,
    prefix
  );

  return JSON.parse(
    reply.slice(prefix.length)
  )[0];

}

/* ==========================================
   POSTGRESQL SESSION APPLICATION LAB
   V22.0D.2C

   ISOLATED DATABASE ONLY
   ACTUAL SQL SESSION PROVIDER
   EXACT SYNTHETIC FIXTURE CLEANUP
========================================== */

function createSqlSessionLab() {

  assert.equal(SQL_MODE, true);

  verifySqlTarget();

  const bcrypt = require("bcrypt");

  const db = require("./lsp-database");

  const runtime = require(
    "./lsp-auth-runtime"
  );

  const provider =
    runtime.createSessionProvider();

  const { setTimeout: sleep } =
    require("node:timers/promises");

  let coordinator = null;

  let fixtureCommitAttempted = false;

  let cleanupVerified = false;


  /* ======================================
     STRICT LAB TARGET
  ====================================== */

  function verifySqlTarget() {

    assert.equal(

      process.env.LSP_APPLICATION_LAB,

      "V22_SQL_SESSION_ONLY"

    );

    const target = new URL(
      process.env.LSP_DATABASE_URL
    );

    assert.ok(

      ["postgres:", "postgresql:"]
        .includes(target.protocol)

    );

    assert.equal(

      target.hostname,

      "dpg-dc654a0u01pc73b8oirg-a"

    );

    assert.equal(

      target.pathname,

      "/lsp_integration_v22"

    );

    assert.equal(

      decodeURIComponent(target.username),

      "lsp_restore_user"

    );

    assert.ok(

      !!target.password &&

      (!target.port ||
        target.port === "5432") &&

      !target.search &&

      !target.hash

    );

  }


  async function verifyIdentity(client) {

    verifySqlTarget();

    const result = await client.query(`

      SELECT

        current_database() AS database,

        current_user AS username,

        session_user AS session_role,

        current_setting('fsync')
          AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    assert.deepEqual(

      result.rows[0],

      {

        database: "lsp_integration_v22",

        username: "lsp_restore_user",

        session_role: "lsp_restore_user",

        fsync: "on",

        tls: true

      }

    );

  }


  /* ======================================
     VERIFY ALL 28 TABLES EMPTY
  ====================================== */

  async function verifyEmpty() {

    const inventory =
      await coordinator.query(`

        SELECT

          n.nspname || '.' || c.relname
            AS name,

          c.relkind AS kind

        FROM pg_class c

        JOIN pg_namespace n

          ON n.oid = c.relnamespace

        WHERE left(n.nspname, 3) <> 'pg_'

          AND n.nspname <>
            'information_schema'

          AND c.relkind IN ('r','p','f','m')

        ORDER BY name

      `);

    assert.equal(
      inventory.rowCount,
      28
    );

    for (const row of inventory.rows) {

      assert.equal(row.kind, "r");

      assert.match(

        row.name,

        /^lsp_[a-z0-9_]+\.[a-z0-9_]+$/

      );

      const count =
        await coordinator.query(

          "SELECT COUNT(*)::int AS total " +

          "FROM " + row.name

        );

      assert.equal(

        count.rows[0].total,

        0,

        "SYNTHETIC_LAB_NOT_EMPTY:" +
          row.name

      );

    }

  }


  /* ======================================
     SAFE TRANSACTION
  ====================================== */

  async function transaction(work) {

    await verifyIdentity(coordinator);

    await coordinator.query("BEGIN");

    try {

      await coordinator.query(

        "SET LOCAL synchronous_commit = on"

      );

      const result = await work();

      const committed =
        await coordinator.query("COMMIT");

      assert.equal(

        committed.command,

        "COMMIT"

      );

      return result;

    } catch (error) {

      await coordinator.query("ROLLBACK")
        .catch(() => {});

      throw error;

    }

  }


  /* ======================================
     CREATE SYNTHETIC ACCOUNT
  ====================================== */

  async function start() {

    assert.match(

      uid,

      /^runtime-v6-[a-f0-9]{32}$/

    );

    coordinator =
      await db.getPool().connect();

    coordinator.on("error", () => {

      provider.invalidate();

    });

    await verifyIdentity(coordinator);

    const lock =
      await coordinator.query(`

        SELECT pg_try_advisory_lock(

          30302222::bigint

        ) AS locked

      `);

    assert.equal(

      lock.rows[0].locked,

      true,

      "INTEGRATION_LAB_BUSY"

    );

    const peers =
      await coordinator.query(`

        SELECT COUNT(*)::int AS total

        FROM pg_stat_activity

        WHERE datname = current_database()

          AND backend_type = 'client backend'

          AND pid <> pg_backend_pid()

      `);

    assert.equal(

      peers.rows[0].total,

      0,

      "UNEXPECTED_LAB_CONNECTION"

    );

    await verifyEmpty();

    const passwordHash =
      await bcrypt.hash(

        crypto.randomBytes(32)
          .toString("hex"),

        10

      );

    const securityHash =
      await bcrypt.hash(

        crypto.randomBytes(32)
          .toString("hex"),

        10

      );

    await transaction(async () => {

      const result =
        await coordinator.query(`

          SELECT

            lsp_accounts.register_account_v1(

              $1::text,

              $2::text,

              $3::text,

              $4::text

            ) AS result

        `, [

          uid,

          passwordHash,

          securityHash,

          version1

        ]);

      const account =
        result.rows[0]?.result;

      assert.equal(account?.ok, true);
      assert.equal(account.created, true);
      assert.equal(account.uid, uid);

      fixtureCommitAttempted = true;

    });

    assert.equal(

      provider.get(uid),

      null

    );

    assert.equal(

      provider.stats().ready,

      false

    );

  }


  /* ======================================
     VERIFY ACTUAL SQL CACHE
  ====================================== */

  async function testSingleFlight() {

    const before =
      provider.stats().sqlLoads;

    await Promise.all(

      Array.from(

        { length: 20 },

        () => provider.refresh()

      )

    );

    const stats = provider.stats();

    assert.equal(

      stats.sqlLoads - before,

      1

    );

    assert.equal(stats.ready, true);

    assert.equal(stats.accounts, 1);

  }


  function verifyProjection(
    expectedVersion,
    expectedBlocked = false
  ) {

    const account = provider.get(uid);

    assert.ok(account);

    assert.deepEqual(

      account,

      {

        uid,

        role: "user",

        blocked: expectedBlocked,

        authVersion: expectedVersion

      }

    );

    assert.deepEqual(

      Object.keys(account).sort(),

      [

        "authVersion",

        "blocked",

        "role",

        "uid"

      ]

    );

  }


  /* ======================================
     AUTH CACHE EXPIRATION
  ====================================== */

  async function expireCache() {

    assert.equal(

      provider.stats().ready,

      true

    );

    const remaining =

      provider.stats().expiresAt -

      Date.now();

    await sleep(

      Math.max(0, remaining) + 50

    );

    assert.equal(

      provider.stats().ready,

      false

    );

    assert.equal(

      provider.get(uid),

      null

    );

  }


  /* ======================================
     ACTUAL SQL ACCOUNT LIFECYCLE
  ====================================== */

  async function setBlocked(
    blocked,
    expectedVersion,
    nextVersion
  ) {

    /* Prevent cached identity use while
       authorization data is changing. */

    provider.invalidate();

    await transaction(async () => {

      const result =
        await coordinator.query(`

          SELECT

            lsp_accounts.set_account_block_v1(

              $1::text,

              $2::boolean,

              $3::text,

              $4::text

            ) AS result

        `, [

          uid,

          blocked,

          expectedVersion,

          nextVersion

        ]);

      const outcome =
        result.rows[0]?.result;

      assert.equal(
        outcome?.ok,
        true
      );

      assert.equal(
        outcome.blocked,
        blocked
      );

      assert.equal(

        outcome.authVersion,

        nextVersion

      );

    });

    await provider.refresh();

    verifyProjection(

      nextVersion,

      blocked

    );

  }


  /* ======================================
     REJECT STALE IN-FLIGHT SQL SNAPSHOT
  ====================================== */

  async function rejectInFlightSnapshot() {

    provider.invalidate();

    const pending = provider.refresh();

    /*
      Invalidate while the SQL snapshot
      is still loading.
    */

    provider.invalidate();

    await assert.rejects(

      pending,

      error =>

        error.code ===
          "AUTH_SNAPSHOT_INVALIDATED"

        ||

        error.message ===
          "AUTH_SNAPSHOT_INVALIDATED"

    );

    assert.equal(

      provider.get(uid),

      null

    );

    assert.equal(

      provider.stats().ready,

      false

    );

  }


  /* ======================================
     REMOVE ONLY SYNTHETIC TEST ACCOUNT
  ====================================== */

  async function remove() {

    provider.invalidate();

    await transaction(async () => {

      assert.match(

        uid,

        /^runtime-v6-[a-f0-9]{32}$/

      );

      const inventory =
        await coordinator.query(`

          SELECT uid

          FROM lsp_accounts.profiles

        `);

      assert.deepEqual(

        inventory.rows.map(
          row => row.uid
        ),

        [uid]

      );

      const tables = [

        "lsp_accounts.bank_defaults",

        "lsp_accounts.trusted_devices",

        "lsp_runtime.inbox_owners",

        "lsp_runtime.relationships",

        "lsp_accounts.credentials",

        "lsp_runtime.wallets",

        "lsp_accounts.profiles"

      ];

      for (const table of tables) {

        await coordinator.query(

          "DELETE FROM " +

          table +

          " WHERE uid = $1",

          [uid]

        );

      }

      /* Cleanup must leave the entire lab
         empty before COMMIT. */

      await verifyEmpty();

    });

    await verifyEmpty();

    await provider.refresh();

    assert.equal(

      provider.stats().accounts,

      0

    );

    assert.equal(

      provider.get(uid),

      null

    );

    cleanupVerified = true;

  }


  /* ======================================
     FINAL RESOURCE CLEANUP
  ====================================== */

  async function close() {

    provider.invalidate();

    if (

      fixtureCommitAttempted &&

      !cleanupVerified

    ) {

      console.error(

        "[LAB STATE] " +

        "SYNTHETIC_FIXTURE_MAY_REMAIN"

      );

      console.error(

        "[LAB STATE] " +

        "DO_NOT_RERUN_WITHOUT_VERIFICATION"

      );

    }

    try {

      if (coordinator) {

        await coordinator.query("ROLLBACK")
          .catch(() => {});

        /* Destroy the checked-out connection.
           Releases the session advisory lock. */

        coordinator.release(true);

        coordinator = null;

      }

    } finally {

      await db.close();

    }

  }

  return Object.freeze({

    provider,

    start,

    testSingleFlight,

    verifyProjection,

    expireCache,

    setBlocked,

    rejectInFlightSnapshot,

    remove,

    close,

    isCleanupVerified:
      () => cleanupVerified

  });

}


/* ==========================================
   REFRESH EXPIRED SQL SESSION CACHE

   Test coordinator only.
   Never used as production middleware.
========================================== */

async function refreshSqlIfNeeded() {

  if (

    SQL_MODE &&

    sqlLab &&

    !providerUnavailable &&

    !sqlLab.provider.stats().ready

  ) {

    await sqlLab.provider.refresh();

  }

}


/* ==========================================
   MAIN APPLICATION TEST
========================================== */

async function main() {

     if (SQL_MODE) {

    sqlLab = createSqlSessionLab();

    await sqlLab.start();

    pass("SQL_SYNTHETIC_DATABASE_VERIFIED");

    await sqlLab.testSingleFlight();

    pass("SQL_SESSION_SINGLE_FLIGHT_20");

    sqlLab.verifyProjection(version1);

    pass("SQL_SESSION_SAFE_PROJECTION");

  } 

  await new Promise((resolve, reject) => {

    server.once("error", reject);

    server.listen(0, "127.0.0.1", resolve);

  });

  const address = server.address();

  assert.equal(
    address.address,
    "127.0.0.1"
  );

  baseUrl = "http://127.0.0.1:" +
    address.port;

  pass("LOOPBACK_APPLICATION_STARTED");

  const cookie = createCookie(
    uid,
    version1
  );


  /* ======================================
   SQL CACHE EXPIRATION TEST
====================================== */

if (SQL_MODE) {

  await sqlLab.expireCache();

  /* Suppress test-client refresh so the
     expired cache can be tested directly. */

  providerUnavailable = true;

  await request(

    "HTTP_EXPIRED_SQL_CACHE_REJECTED",

    { cookie },

    401,

    "AUTH_REQUIRED"

  );

  providerUnavailable = false;

  await sqlLab.provider.refresh();

}


  /* HTTP AUTHENTICATION */

  await request(

    "HTTP_VALID_SIGNED_SESSION",

    { cookie },

    200

  );

  await request(

    "HTTP_MISSING_COOKIE_REJECTED",

    {},

    401,

    "AUTH_REQUIRED"

  );

  await request(

    "HTTP_TAMPERED_COOKIE_REJECTED",

    {
      cookie: tamperCookie(cookie)
    },

    401,

    "AUTH_REQUIRED"

  );

  await request(

    "HTTP_EXPIRED_COOKIE_REJECTED",

    {

      cookie: createCookie(
        uid,
        version1,
        Date.now() - 1000
      )

    },

    401,

    "AUTH_REQUIRED"

  );

  await request(

    "HTTP_UNKNOWN_ACCOUNT_REJECTED",

    {
      cookie: createCookie(
        otherUid,
        version1
      )
    },

    401,

    "AUTH_REQUIRED"

  );

  await request(

    "HTTP_DUPLICATE_COOKIE_REJECTED",

    { cookie: cookie + "; " + cookie },

    401,

    "AUTH_REQUIRED"

  );

  await request(

    "HTTP_UID_SPOOFING_REJECTED",

    {
      cookie,
      claimedUid: otherUid
    },

    403,

    "UID_MISMATCH"

  );

  await request(

    "HTTP_OTHER_ACCOUNT_ACCESS_REJECTED",

    {
      cookie,
      targetUid: otherUid
    },

    403,

    "ACCESS_DENIED"

  );

  await request(

    "HTTP_INVALID_ORIGIN_REJECTED",

    {

      cookie,

      method: "POST",

      origin: "https://untrusted.invalid"

    },

    403,

    "INVALID_ORIGIN"

  );

  await request(

    "HTTP_VALID_ORIGIN_ACCEPTED",

    {

      cookie,

      method: "POST",

      origin: ORIGIN

    },

    200

  );


  /* SOCKET.IO AUTHENTICATION */

  const socket = await connectSocket(
    cookie,
    true
  );

  assert.ok(socket);

  pass("SOCKET_VALID_SESSION_CONNECTED");

  assert.deepEqual(

    await probeSocket(socket, uid),

    {
      ok: true,
      uid,
      role: "user"
    }

  );

  pass("SOCKET_VERIFIED_IDENTITY");

  assert.deepEqual(

    await probeSocket(socket, otherUid),

    {
      ok: false,
      error: "UID_MISMATCH"
    }

  );

  pass("SOCKET_UID_SPOOFING_REJECTED");

  await connectSocket(
    tamperCookie(cookie),
    false
  );

  pass("SOCKET_INVALID_COOKIE_REJECTED");

  await connectSocket(
    null,
    false
  );

  pass("SOCKET_MISSING_COOKIE_REJECTED");


  /* ACCOUNT BLOCK */

let blockedVersion = version1;

if (SQL_MODE) {

  blockedVersion = newVersion();

  await sqlLab.setBlocked(

    true,

    version1,

    blockedVersion

  );

  /*
    Even a correctly signed cookie carrying
    the current Auth Version must be denied
    while the account is blocked.
  */

  await request(

    "HTTP_CURRENT_BLOCKED_VERSION_REJECTED",

    {

      cookie: createCookie(

        uid,

        blockedVersion

      )

    },

    401,

    "AUTH_REQUIRED"

  );

} else {

  accounts.get(uid).blocked = true;

}

  await request(

    "HTTP_BLOCKED_ACCOUNT_REJECTED",

    { cookie },

    401,

    "AUTH_REQUIRED"

  );

  assert.deepEqual(

    await probeSocket(socket, uid),

    {
      ok: false,
      error: "AUTH_REQUIRED"
    }

  );

  pass("SOCKET_EXISTING_BLOCKED_SESSION_REJECTED");


  /* AUTH VERSION ROTATION */

  const version2 = newVersion();

if (SQL_MODE) {

  await sqlLab.setBlocked(

    false,

    blockedVersion,

    version2

  );

} else {

  accounts.set(uid, {

    uid,

    role: "user",

    blocked: false,

    authVersion: version2

  });

}

  await request(

    "HTTP_STALE_AUTH_VERSION_REJECTED",

    { cookie },

    401,

    "AUTH_REQUIRED"

  );

  assert.deepEqual(

    await probeSocket(socket, uid),

    {
      ok: false,
      error: "AUTH_REQUIRED"
    }

  );

  pass("SOCKET_STALE_SESSION_REJECTED");

  await connectSocket(
    cookie,
    false
  );

  pass("SOCKET_STALE_RECONNECT_REJECTED");

  const newCookie = createCookie(
    uid,
    version2
  );

  await request(

    "HTTP_NEW_AUTH_VERSION_ACCEPTED",

    { cookie: newCookie },

    200

  );

  const newSocket = await connectSocket(
    newCookie,
    true
  );

  assert.deepEqual(

    await probeSocket(newSocket, uid),

    {
      ok: true,
      uid,
      role: "user"
    }

  );

  pass("SOCKET_NEW_SESSION_RECONNECTED");


  /* SESSION PROVIDER FAILURE */

  providerUnavailable = true;

  if (SQL_MODE) {

  await sqlLab.rejectInFlightSnapshot();

  pass("SQL_INFLIGHT_SNAPSHOT_REJECTED");

}


  await request(

    "HTTP_PROVIDER_FAILURE_CLOSED",

    { cookie: newCookie },

    401,

    "AUTH_REQUIRED"

  );

  assert.deepEqual(

    await probeSocket(newSocket, uid),

    {
      ok: false,
      error: "AUTH_REQUIRED"
    }

  );

  pass("SOCKET_PROVIDER_FAILURE_CLOSED");

providerUnavailable = false;

if (SQL_MODE) {

  await sqlLab.remove();

  assert.equal(

    sqlLab.isCleanupVerified(),

    true

  );

  pass("SQL_ALL_28_TABLES_EMPTY_AFTER_CLEANUP");

} else {

  accounts.delete(uid);

}

  await request(

    "HTTP_REMOVED_ACCOUNT_REJECTED",

    { cookie: newCookie },

    401,

    "AUTH_REQUIRED"

  );

  assert.deepEqual(

    await probeSocket(newSocket, uid),

    {
      ok: false,
      error: "AUTH_REQUIRED"
    }

  );

  pass("SOCKET_REMOVED_ACCOUNT_REJECTED");


  /* NO LEGACY FALLBACK */

  assert.equal(legacyReads, 0);

  pass("ZERO_LEGACY_JSON_FALLBACK");

  accounts.clear();

  console.log(JSON.stringify({

    version: VERSION,

    checksPassed: checks.length,

    loopbackOnly: true,

    realHttpTransport: true,

    realSocketIoTransport: true,

    externalSessionProviderVerified: true,

    signedCookieVerified: true,

    uidSpoofingRejected: true,

    invalidOriginRejected: true,

    blockedAccountRejected: true,

    staleSessionRejected: true,

    reconnectVerified: true,

    providerFailureClosed: true,

    legacyJsonReads: legacyReads,

    syntheticAccountsRemaining:
      accounts.size,

    productionSecretsInherited: false,

    productionServerStarted: false,

    sqlSessionMode: SQL_MODE,

databaseConnectionsCreated:
  SQL_MODE ? undefined : 0,

databaseConnected:
  SQL_MODE,

databaseTarget:

  SQL_MODE

    ? "lsp_integration_v22"

    : null,

sqlSessionCacheVerified:
  SQL_MODE,

sqlSessionCacheStats:

  SQL_MODE

    ? sqlLab.provider.stats()

    : null,

syntheticDatabaseCleanupVerified:

  SQL_MODE

    ? sqlLab.isCleanupVerified()

    : null,

    productionCutover: false,

 status: SQL_MODE

  ? "PASS_POSTGRESQL_SESSION_APPLICATION_LAB"

  : "PASS_ISOLATED_APPLICATION_AUTH_LAB"

  }, null, 2));

}

main()

  .catch(error => {

    console.error(

      "[APPLICATION AUTH LAB FAIL]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  })

.finally(async () => {

  accounts.clear();

  try {

    await new Promise(resolve => {

      io.close(resolve);

    });

  } finally {

    if (sqlLab) {

      await sqlLab.close()
        .catch(error => {

          console.error(

            "[SQL LAB CLEANUP FAIL]",

            error.code || error.name

          );

          process.exitCode = 1;

        });

    }

  }

});