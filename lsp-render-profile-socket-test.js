"use strict";

/* ==========================================
   V22.0D.3B.3B.3A

   REAL SOCKET.IO LOOPBACK TEST
   REAL SQL PROFILE WRITER

   SYNTHETIC SOCKET IDENTITY ONLY
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const http = require("node:http");
const { Server } = require("socket.io");

const {
  createProfileSocketRuntime
} = require("./lsp-profile-socket-runtime");

async function runProfileSocketTests({
  uid,
  provider,
  writer,
  readProfile,
  pass
}) {

  assert.equal(
    process.env.LSP_APPLICATION_LAB,
    "V22_PROFILE_WRITER_ONLY"
  );

  assert.match(
    uid,
    /^runtime-v6-[a-f0-9]{32}$/
  );

  const authVersion =
    crypto.randomBytes(32).toString("hex");

  const foreignUid =
    "runtime-v6-" +
    crypto.randomBytes(16).toString("hex");

  const tokens = new Map();
  const clients = [];
  const connections = new Map();

  const server = http.createServer();

  const io = new Server(server, {

    transports: ["polling"],

    serveClient: false,

    allowUpgrades: false

  });

  function tokenFor(accountUid) {

    const token =
      crypto.randomBytes(24).toString("hex");

    tokens.set(token, {
      uid: accountUid,
      authVersion
    });

    return token;

  }

  const runtime = createProfileSocketRuntime({

    writer,

    provider,

    isReady: () => true,

    getIdentity: socket =>
      tokens.get(socket.data.labToken) || null,

    getPeers: accountUid =>

      Array.from(io.sockets.sockets.values())
        .filter(socket =>
          socket.data.uid === accountUid
        )

  });

  /* ========================================
     SYNTHETIC AUTHENTICATION

     No production cookie or session bypass.
  ======================================== */

  io.use((socket, next) => {

    const token =
      socket.handshake.auth?.token;

    const identity =
      tokens.get(token);

    socket.data.labToken = token;

    socket.data.authenticated =
      Boolean(identity);

    socket.data.uid =
      identity?.uid || null;

    socket.data.profile =
      identity?.uid === uid
        ? { ...provider.get(uid) }
        : { name: "Other Account" };

    next();

  });

  io.on("connection", socket => {

    connections.set(
      socket.data.labToken,
      socket
    );

    socket.on("profile-update", data => {

      void runtime.handle(socket, data);

    });

  });

  let baseUrl;

  /* ========================================
     ENGINE.IO POLLING CLIENT
  ======================================== */

  async function request(path, options = {}) {

    const response = await fetch(

      baseUrl + path,

      {

        ...options,

        redirect: "error",

        signal: AbortSignal.timeout(5000)

      }

    );

    assert.equal(
      response.status,
      200,
      "SOCKET_POLLING_HTTP_FAILURE"
    );

    return response.text();

  }

  async function connect(token) {

    const endpoint =
      "/socket.io/?EIO=4&transport=polling";

    const handshake = await request(endpoint);

    assert.ok(
      handshake.startsWith("0"),
      "INVALID_ENGINE_HANDSHAKE"
    );

    const session =
      JSON.parse(handshake.slice(1));

    const path =
      endpoint +
      "&sid=" +
      encodeURIComponent(session.sid);

    async function send(packet) {

      const response = await request(path, {

        method: "POST",

        headers: {
          "Content-Type":
            "text/plain;charset=UTF-8"
        },

        body: packet

      });

      assert.equal(response, "ok");

    }

    const queue = [];

    async function poll() {

      const payload = await request(path);

      for (const packet of payload.split("\x1e")) {

        if (packet === "2") {

          await send("3");

        } else {

          queue.push(packet);

        }

      }

    }

    await send(

      "40" +

      JSON.stringify({ token })

    );

    await poll();

    assert.ok(

      queue.some(packet =>
        packet.startsWith("40")
      ),

      "SOCKET_CONNECT_NOT_CONFIRMED"

    );

    async function nextEvent(eventName) {

      for (let attempt = 0; attempt < 8; attempt++) {

        const index = queue.findIndex(packet => {

          if (!packet.startsWith("42")) {
            return false;
          }

          return JSON.parse(
            packet.slice(2)
          )[0] === eventName;

        });

        if (index !== -1) {

          const packet =
            queue.splice(index, 1)[0];

          return JSON.parse(
            packet.slice(2)
          )[1];

        }

        await poll();

      }

      throw new Error(
        "SOCKET_EVENT_MISSING:" + eventName
      );

    }

    const client = {

      token,

      async update(data) {

        await send(

          "42" +

          JSON.stringify([
            "profile-update",
            data
          ])

        );

      },

      nextEvent,

      async close() {

        await send("1").catch(() => {});

      }

    };

    clients.push(client);

    return client;

  }

  /* ========================================
     REAL SOCKET.IO TESTS
  ======================================== */

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(
        0,
        "127.0.0.1",
        resolve
      );

    });

    baseUrl =

      "http://127.0.0.1:" +

      server.address().port;

    const deviceA = await connect(
      tokenFor(uid)
    );

    const deviceB = await connect(
      tokenFor(uid)
    );

    const outsider = await connect(
      tokenFor(foreignUid)
    );

    const guest = await connect(
      crypto.randomBytes(24).toString("hex")
    );

    pass("REAL_PROFILE_SOCKET_CLIENTS_CONNECTED");

    /* ======================================
       VALID SQL PROFILE UPDATE
    ====================================== */

    await deviceA.update({

      uid: foreignUid,

      name: "Socket SQL Lab",

      bio: "Multi-device SQL sync",

      coins: 999999,

      role: "admin"

    });

    const result = await deviceA.nextEvent(
      "profile-update-ok"
    );

    assert.equal(result.ok, true);

    assert.equal(result.changed, true);

    assert.equal(result.syncFailed, false);

    assert.equal(result.profile.uid, uid);

    assert.equal(
      result.profile.name,
      "Socket SQL Lab"
    );

    const sql = await readProfile();

    assert.equal(
      sql.name,
      result.profile.name
    );

    assert.equal(
      sql.bio,
      result.profile.bio
    );

    assert.equal(
      provider.get(uid).name,
      sql.name
    );

    pass("SOCKET_PROFILE_SQL_COMMIT_VERIFIED");

    /* ======================================
       SAME ACCOUNT MULTI-DEVICE SYNC
    ====================================== */

    const sync = await deviceB.nextEvent(
      "profile-sync"
    );

    assert.deepEqual(
      sync,
      result.profile
    );

    const peer =
      connections.get(deviceB.token);

    assert.equal(
      peer.data.profile.name,
      sql.name
    );

    assert.equal(
      peer.data.profile.bio,
      sql.bio
    );

    pass("SAME_ACCOUNT_DEVICE_SYNC_VERIFIED");

    /* ======================================
       UID SPOOFING / PRIVATE FIELD ISOLATION
    ====================================== */

    const other =
      connections.get(outsider.token);

    assert.equal(
      other.data.profile.name,
      "Other Account"
    );

    assert.equal(
      other.data.uid,
      foreignUid
    );

    assert.equal(
      Object.hasOwn(result.profile, "coins"),
      false
    );

    assert.equal(
      Object.hasOwn(result.profile, "role"),
      false
    );

    pass("SOCKET_UID_SPOOFING_ISOLATED");

    /* ======================================
       GUEST CANNOT WRITE
    ====================================== */

    const beforeDenied = await readProfile();

    await guest.update({
      uid,
      name: "Guest Attack"
    });

    const guestDenied = await guest.nextEvent(
      "profile-update-fail"
    );

    assert.equal(
      guestDenied.code,
      "PROFILE_AUTHORIZATION_DENIED"
    );

    assert.deepEqual(
      await readProfile(),
      beforeDenied
    );

    pass("GUEST_PROFILE_MUTATION_REJECTED");

    /* ======================================
       REVOKED SOCKET CANNOT WRITE
    ====================================== */

    tokens.delete(deviceB.token);

    await deviceB.update({
      uid,
      name: "Revoked Device"
    });

    const staleDenied = await deviceB.nextEvent(
      "profile-update-fail"
    );

    assert.equal(
      staleDenied.code,
      "PROFILE_AUTHORIZATION_DENIED"
    );

    assert.deepEqual(
      await readProfile(),
      beforeDenied
    );

    pass("REVOKED_SOCKET_MUTATION_REJECTED");

    /* ======================================
       IDENTICAL UPDATE DOES NOT WRITE
    ====================================== */

    await deviceA.update({
      name: beforeDenied.name
    });

    const unchanged = await deviceA.nextEvent(
      "profile-update-ok"
    );

    assert.equal(unchanged.ok, true);

    assert.equal(unchanged.changed, false);

    assert.deepEqual(
      await readProfile(),
      beforeDenied
    );

    pass("SOCKET_IDENTICAL_UPDATE_IS_NOOP");

  } finally {

    for (const client of clients) {

      await client.close();

    }

    await new Promise(resolve => {

      io.close(resolve);

    });

  }

}

module.exports = Object.freeze({
  runProfileSocketTests
});
