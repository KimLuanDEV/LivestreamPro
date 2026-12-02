"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE

   V22.0D.3B.2A

   REAL SQL SOCKET IDENTITY TEST

   ENGINE.IO POLLING
   SYNTHETIC ACCOUNTS ONLY
   VERIFIED SOCKET AUTHORITY
========================================== */

const assert = require("node:assert/strict");

const crypto = require("node:crypto");


async function runSqlSocketTests(options) {

  const {

    baseUrl,

    origin,

    uid,

    validCookie,

    staleCookie,

    pass

  } = options;


  assert.equal(

    new URL(baseUrl).hostname,

    "127.0.0.1"

  );

  assert.match(

    uid,

    /^runtime-v6-[a-f0-9]{32}$/

  );

  const clients = new Set();


  /* ======================================
     ENGINE.IO TRANSPORT
  ====================================== */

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
      "transport",
      "polling"
    );

    url.searchParams.set(

      "t",

      crypto.randomBytes(8)
        .toString("hex")

    );

    if (client.sid) {

      url.searchParams.set(

        "sid",

        client.sid

      );

    }

    const headers = {

      Origin: origin

    };

    if (client.cookie) {

      headers.Cookie =
        client.cookie;

    }

    if (method === "POST") {

      headers["Content-Type"] =
        "text/plain;charset=UTF-8";

    }

    const response = await fetch(

      url,

      {

        method,

        headers,

        body:

          method === "POST"

            ? packet

            : undefined,

        redirect: "error",

        signal:
          AbortSignal.timeout(5000)

      }

    );

    const body = await response.text();

    assert.equal(

      response.status,

      200,

      "ENGINE_IO_TRANSPORT_FAILED:" +
        response.status

    );

    return body;

  }


  /* ======================================
     READ SOCKET.IO PACKET
  ====================================== */

  async function readPacket(
    client,
    prefix
  ) {

    for (let attempt = 0; attempt < 8; attempt++) {

      const body =
        await transport(client);

      const packets =
        body.split("\x1e");

      for (const packet of packets) {

        /* Engine.IO ping */

        if (packet === "2") {

          await transport(

            client,

            "POST",

            "3"

          );

          continue;

        }

        if (packet.startsWith("44")) {

          throw new Error(

            "SOCKET_CONNECT_REJECTED:" +

            packet.slice(2)

          );

        }

        if (packet.startsWith(prefix)) {

          return packet;

        }

      }

    }

    throw new Error(

      "EXPECTED_SOCKET_PACKET_NOT_RECEIVED"

    );

  }


  /* ======================================
     CONNECT REAL APPLICATION SOCKET
  ====================================== */

  async function connect(cookie) {

    const client = {

      sid: null,

      cookie,

      ackId: 0

    };

    const opened =
      await transport(client);

    assert.equal(

      opened.startsWith("0"),

      true,

      "ENGINE_IO_HANDSHAKE_FAILED"

    );

    const handshake =
      JSON.parse(opened.slice(1));

    assert.ok(handshake.sid);

    client.sid = handshake.sid;

    clients.add(client);

    await transport(

      client,

      "POST",

      "40"

    );

    const connected =

      await readPacket(

        client,

        "40"

      );

    assert.ok(

      connected.startsWith("40")

    );

    return client;

  }


  /* ======================================
     QUERY VERIFIED SERVER IDENTITY
  ====================================== */

  async function identityProbe(
    client,
    claimedUid
  ) {

    const id =

      String(++client.ackId);

    const packet =

      "42" +

      id +

      JSON.stringify([

        "lsp-lab:identity",

        claimedUid

      ]);

    await transport(

      client,

      "POST",

      packet

    );

    const response =

      await readPacket(

        client,

        "43" + id

      );

    return JSON.parse(

      response.slice(

        2 + id.length

      )

    )[0];

  }


  /* ======================================
     DISCONNECT SOCKET
  ====================================== */

  async function disconnect(client) {

    if (!client?.sid) return;

    await transport(

      client,

      "POST",

      "1"

    );

    clients.delete(client);

    client.sid = null;

  }


  /* ======================================
     ASSERT ANONYMOUS IDENTITY

     Current server.js permits anonymous
     transport connections.

     They must not receive an authenticated
     UID or account privileges.
  ====================================== */

  function assertGuest(result) {

    assert.equal(

      result.ok,

      false

    );

    assert.equal(

      result.authenticated,

      false

    );

    assert.equal(

      result.uid,

      null

    );

    assert.equal(

      result.role,

      "guest"

    );

    assert.equal(

      result.profileUid,

      null

    );

  }


  try {

    /* ====================================
       VALID SQL SESSION
    ==================================== */

    const valid =
      await connect(validCookie);

    pass("REAL_SQL_SOCKET_CONNECTED");

    const identity =

      await identityProbe(

        valid,

        uid

      );

    assert.equal(

      identity.ok,

      true

    );

    assert.equal(

      identity.authenticated,

      true

    );

    assert.equal(

      identity.uid,

      uid

    );

    pass("SQL_SOCKET_VERIFIED_UID");


    assert.equal(

      identity.profileUid,

      uid

    );

    pass("SQL_SOCKET_LOGIN_PROFILE");


    assert.equal(

      identity.role,

      "user"

    );

    assert.equal(

      identity.bound,

      true

    );

    pass("SQL_SOCKET_ACCOUNT_BINDING");


    /* ====================================
       UID SPOOFING
    ==================================== */

    const otherUid =

      "runtime-v6-" +

      crypto.randomBytes(16)
        .toString("hex");

    const spoofed =

      await identityProbe(

        valid,

        otherUid

      );

    assert.equal(

      spoofed.ok,

      false

    );

    assert.equal(

      spoofed.bound,

      false

    );

    assert.equal(

      spoofed.uid,

      uid

    );

    pass("SQL_SOCKET_UID_SPOOFING_REJECTED");


    /* ====================================
       ADMIN ROLE SPOOFING

       Exercise the actual register-admin
       event in server.js.
    ==================================== */

    await transport(

      valid,

      "POST",

      "42" + JSON.stringify([

        "register-admin",

        otherUid

      ])

    );

    const afterAdmin =

      await identityProbe(

        valid,

        uid

      );

    assert.equal(

      afterAdmin.role,

      "user"

    );

    assert.equal(

      afterAdmin.uid,

      uid

    );

    assert.equal(

      afterAdmin.authenticated,

      true

    );

    pass("SQL_SOCKET_ADMIN_SPOOFING_REJECTED");

    await disconnect(valid);


    /* ====================================
       STALE SESSION
    ==================================== */

    const stale =

      await connect(staleCookie);

    const staleIdentity =

      await identityProbe(

        stale,

        uid

      );

    assertGuest(staleIdentity);

    pass("SQL_SOCKET_STALE_SESSION_UNAUTHENTICATED");

    await disconnect(stale);


    /* ====================================
       MISSING COOKIE
    ==================================== */

    const guest =

      await connect(null);

    const guestIdentity =

      await identityProbe(

        guest,

        uid

      );

    assertGuest(guestIdentity);

    pass("SQL_SOCKET_MISSING_COOKIE_UNAUTHENTICATED");

    await disconnect(guest);


    /* ====================================
       TAMPERED COOKIE
    ==================================== */

    const dot =
      validCookie.lastIndexOf(".");

    assert.ok(dot > 0);

    const original =
      validCookie[dot + 1];

    const tamperedCookie =

      validCookie.slice(0, dot + 1) +

      (original === "A" ? "B" : "A") +

      validCookie.slice(dot + 2);

    const tampered =

      await connect(tamperedCookie);

    const tamperedIdentity =

      await identityProbe(

        tampered,

        uid

      );

    assertGuest(tamperedIdentity);

    pass("SQL_SOCKET_TAMPERED_COOKIE_UNAUTHENTICATED");

    await disconnect(tampered);


    /* ====================================
       VALID SESSION RECONNECT
    ==================================== */

    const reconnected =

      await connect(validCookie);

    const recovered =

      await identityProbe(

        reconnected,

        uid

      );

    assert.equal(recovered.ok, true);

    assert.equal(recovered.uid, uid);

    assert.equal(recovered.role, "user");

    assert.equal(

      recovered.profileUid,

      uid

    );

    pass("SQL_SOCKET_VALID_RECONNECT");

    await disconnect(reconnected);

  } finally {

    for (const client of clients) {

      await disconnect(client)

        .catch(() => {});

    }

  }

}


module.exports = Object.freeze({

  runSqlSocketTests

});
