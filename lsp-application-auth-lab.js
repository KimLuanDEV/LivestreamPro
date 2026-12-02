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

const VERSION = "V22.0D.2B";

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
    "V22_SYNTHETIC_ONLY"
  );

  const allowed = new Set([
    "PATH",
    "LSP_APPLICATION_LAB"
  ]);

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
   MAIN APPLICATION TEST
========================================== */

async function main() {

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

  accounts.get(uid).blocked = true;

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

  accounts.set(uid, {

    uid,

    role: "user",

    blocked: false,

    authVersion: version2

  });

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

  accounts.delete(uid);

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

    databaseConnectionsCreated: 0,

    productionCutover: false,

    status:
      "PASS_ISOLATED_APPLICATION_AUTH_LAB"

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

    await new Promise(resolve => {

      io.close(resolve);

    });

  });