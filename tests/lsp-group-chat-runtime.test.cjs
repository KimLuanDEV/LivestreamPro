"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const crypto = require("node:crypto");

const { Server } = require("socket.io");

const {
  createGroupChat,
  attachGroupChatSocket
} = require("../lsp-group-chat");

const deps = path.join(
  os.tmpdir(),
  "lsp-group-chat-runtime-deps-v1",
  "node_modules",
  "socket.io-client"
);

const { io: connect } = require(deps);

assert.equal(
  require(path.join(deps, "package.json")).version,
  "4.8.3"
);

let passed = 0;

const clients = new Set();

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-group-runtime-")
);

const file = path.join(
  dir,
  "lsp-group-chat-v1.json"
);

const users = Object.fromEntries(

  ["alice", "bob", "carol", "outsider"].map(uid => [

    uid,

    {
      profile: {
        name: uid,
        friends: [],
        blockedUsers: []
      }
    }

  ])

);

users.alice.profile.friends = ["bob", "carol"];
users.bob.profile.friends = ["alice"];
users.carol.profile.friends = ["alice"];

const sessions = new Map();

const server = http.createServer();

const io = new Server(server, {

  serveClient: false,

  transports: ["websocket"],

  connectionStateRecovery: undefined

});

let enabled = true;

const runtime = createGroupChat({

  dataDir: dir,

  loadUsers: () => users,

  isDeleted: () => false,

  enabled: () => enabled,

  publish(uid) {

    for (const socket of io.sockets.sockets.values()) {

      const identity = getIdentity(socket);

      if (identity?.uid === uid) {

        socket.emit(
          "lsp-group-chat:changed",
          {}
        );

      }

    }

  }

});

function getIdentity(socket) {

  const uid = sessions.get(socket.data.token);

  if (
    !uid ||
    socket.data.authenticated !== true ||
    socket.data.uid !== uid
  ) {
    return null;
  }

  return { uid };

}

io.use((socket, next) => {

  const token = socket.handshake.auth?.token;

  const uid = sessions.get(token);

  if (!uid) {
    return next(new Error("AUTH_REQUIRED"));
  }

  socket.data.token = token;
  socket.data.uid = uid;
  socket.data.authenticated = true;

  next();

});

io.on("connection", socket => {

  attachGroupChatSocket(
    socket,
    runtime,
    getIdentity
  );

});

function delay(ms) {

  return new Promise(
    resolve => setTimeout(resolve, ms)
  );

}

async function test(name, fn) {

  await fn();

  passed++;

  console.log("[PASS]", name);

}

function ok(result) {

  assert.equal(
    result.ok,
    true,
    JSON.stringify(result)
  );

  return result;

}

function no(result, error) {

  assert.equal(result.ok, false);
  assert.equal(result.error, error);

}

function request(client, op, fields = {}) {

  assert.equal(client.connected, true);

  return new Promise((resolve, reject) => {

    client.timeout(3000).emit(

      "lsp-group-chat:request",

      { op, ...fields },

      (err, result) => {

        if (err) return reject(err);

        resolve(result);

      }

    );

  });

}

let url;

async function clientFor(uid) {

  const token = crypto.randomUUID();

  sessions.set(token, uid);

  const client = connect(url, {

    auth: { token },

    transports: ["websocket"],

    reconnection: false,

    forceNew: true,

    autoConnect: false,

    timeout: 3000

  });

  clients.add(client);

  client.labToken = token;
  client.notifications = 0;

  client.on("lsp-group-chat:changed", () => {
    client.notifications++;
  });

  await new Promise((resolve, reject) => {

    client.once("connect", resolve);

    client.once("connect_error", reject);

    client.connect();

  });

  return client;

}

async function main() {

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(
        0,
        "127.0.0.1",
        resolve
      );

    });

    const address = server.address();

    assert.equal(
      address.address,
      "127.0.0.1"
    );

    url = "http://127.0.0.1:" + address.port;

    console.log("LAB_URL=" + url);

    let alice;
    let bob;
    let carol;
    let outsider;
    let id;

    await test("REAL_SOCKET_CONNECTION", async () => {

      alice = await clientFor("alice");
      bob = await clientFor("bob");
      carol = await clientFor("carol");
      outsider = await clientFor("outsider");

      assert.equal(
        io.sockets.sockets.size,
        4
      );

    });

    await test("REAL_SOCKET_IDENTITY", async () => {

      for (const [client, uid] of [

        [alice, "alice"],
        [bob, "bob"],
        [carol, "carol"],
        [outsider, "outsider"]

      ]) {

        const result = ok(
          await request(client, "list")
        );

        assert.equal(
          result.accountUid,
          uid
        );

      }

    });

    await test("CREATE_GROUP_MULTI_INVITE", async () => {

      id = ok(
        await request(alice, "create", {

          name: "Runtime Group",

          uids: ["bob", "carol"]

        })
      ).id;

      assert.ok(id);
      assert.ok(fs.existsSync(file));

    });

    await test("INVITATIONS_REALTIME_DELIVERY", async () => {

      await delay(100);

      assert.ok(bob.notifications > 0);
      assert.ok(carol.notifications > 0);

      assert.equal(
        outsider.notifications,
        0
      );

    });

    await test("PENDING_INVITE_HISTORY_DENIED", async () => {

      no(
        await request(bob, "view", { id }),
        "GROUP_DENIED"
      );

    });

    await test("MULTI_MEMBER_ACCEPTANCE", async () => {

      ok(await request(bob, "accept", { id }));

      ok(await request(carol, "accept", { id }));

      const group = ok(
        await request(alice, "view", { id })
      );

      assert.equal(
        group.members.length,
        3
      );

    });

    await test("OUTSIDER_ACCESS_DENIED", async () => {

      no(
        await request(outsider, "view", { id }),
        "GROUP_DENIED"
      );

      no(
        await request(outsider, "send", {

          id,
          text: "forged",
          clientId: crypto.randomUUID(),
          baseSeq: 1

        }),
        "GROUP_DENIED"
      );

    });

    await test("REALTIME_MESSAGE_DELIVERY", async () => {

      const beforeBob = bob.notifications;
      const beforeCarol = carol.notifications;

      const group = ok(
        await request(alice, "view", { id })
      );

      ok(
        await request(alice, "send", {

          id,
          text: "Hello group",
          clientId: crypto.randomUUID(),
          baseSeq: group.nextSeq

        })
      );

      await delay(100);

      assert.ok(
        bob.notifications > beforeBob
      );

      assert.ok(
        carol.notifications > beforeCarol
      );

      for (const client of [bob, carol]) {

        const view = ok(
          await request(client, "view", { id })
        );

        assert.equal(
          view.messages.at(-1).text,
          "Hello group"
        );

      }

      assert.equal(
        outsider.notifications,
        0
      );

    });

    await test("REAL_SOCKET_RETRY_IDEMPOTENT", async () => {

      const group = ok(
        await request(bob, "view", { id })
      );

      const payload = {

        id,
        text: "Retry test",
        clientId: crypto.randomUUID(),
        baseSeq: group.nextSeq

      };

      const first = ok(
        await request(bob, "send", payload)
      );

      const before = fs.readFileSync(file);

      const second = ok(
        await request(bob, "send", payload)
      );

      assert.equal(first.seq, second.seq);

      assert.deepEqual(
        fs.readFileSync(file),
        before
      );

    });

    await test("CONCURRENT_SOCKET_SENDS", async () => {

      const group = ok(
        await request(alice, "view", { id })
      );

      const results = await Promise.all([

        request(alice, "send", {

          id,
          text: "Concurrent A",
          clientId: crypto.randomUUID(),
          baseSeq: group.nextSeq

        }),

        request(bob, "send", {

          id,
          text: "Concurrent B",
          clientId: crypto.randomUUID(),
          baseSeq: group.nextSeq

        })

      ]);

      assert.equal(
        results.filter(r => r.ok).length,
        1
      );

      assert.equal(
        results.filter(
          r => r.error === "MESSAGE_RETRY_UNCERTAIN"
        ).length,
        1
      );

      const after = ok(
        await request(alice, "view", { id })
      );

      assert.equal(
        after.nextSeq,
        group.nextSeq + 1
      );

    });

    await test("REMOVED_MEMBER_REAL_SOCKET_DENIED", async () => {

      ok(
        await request(alice, "remove", {
          id,
          uid: "carol"
        })
      );

      no(
        await request(carol, "view", { id }),
        "GROUP_DENIED"
      );

    });


    await test("RECONNECT_RESTORES_GROUP_HISTORY", async () => {

      const before = ok(
        await request(alice, "view", { id })
      );

      alice.disconnect();

      assert.equal(alice.connected, false);

      await new Promise((resolve, reject) => {

        alice.once("connect", resolve);
        alice.once("connect_error", reject);

        alice.connect();

      });

      const after = ok(
        await request(alice, "view", { id })
      );

      assert.equal(after.nextSeq, before.nextSeq);

      assert.deepEqual(
        after.messages,
        before.messages
      );

    });

    await test("MULTI_DEVICE_ACCOUNT_SYNC", async () => {

      const secondDevice = await clientFor("alice");

      const before = secondDevice.notifications;

      const group = ok(
        await request(alice, "view", { id })
      );

      ok(
        await request(alice, "send", {

          id,
          text: "Multi-device sync",
          clientId: crypto.randomUUID(),
          baseSeq: group.nextSeq

        })
      );

      await delay(100);

      assert.ok(
        secondDevice.notifications > before
      );

      const a = ok(
        await request(alice, "view", { id })
      );

      const b = ok(
        await request(secondDevice, "view", { id })
      );

      assert.equal(a.nextSeq, b.nextSeq);

      assert.deepEqual(
        a.messages,
        b.messages
      );

      secondDevice.disconnect();

    });

    await test("MISSED_ACK_RECONNECT_RETRY", async () => {

      const group = ok(
        await request(alice, "view", { id })
      );

      const payload = {

        id,
        text: "Missed ACK recovery",
        clientId: crypto.randomUUID(),
        baseSeq: group.nextSeq

      };

      const beforeBob = bob.notifications;

      // Register a valid ACK callback but discard
      // the response to simulate an unknown outcome.

      alice.emit(
        "lsp-group-chat:request",
        {
          op: "send",
          ...payload
        },
        () => {
          // Intentionally ignore the ACK.
        }
      );
      // Wait for durable commit evidence.

      let committed = false;

      for (let i = 0; i < 100; i++) {

        const db = JSON.parse(
          fs.readFileSync(file, "utf8")
        );

        const stored = db.groups.find(
          g => g.id === id
        );

        if (
          stored?.messages.some(
            m =>
              m.from === "alice" &&
              m.clientId === payload.clientId
          )
        ) {

          committed = true;
          break;

        }

        await delay(20);

      }

      assert.equal(committed, true);

      await delay(100);

      assert.ok(
        bob.notifications > beforeBob
      );

      alice.disconnect();

      const before = fs.readFileSync(file);

      await new Promise((resolve, reject) => {

        alice.once("connect", resolve);
        alice.once("connect_error", reject);

        alice.connect();

      });

      const retry = ok(
        await request(alice, "send", payload)
      );

      assert.equal(
        retry.seq,
        payload.baseSeq
      );

      assert.deepEqual(
        fs.readFileSync(file),
        before
      );

      const after = ok(
        await request(alice, "view", { id })
      );

      assert.equal(
        after.messages.filter(
          m => m.seq === payload.baseSeq
        ).length,
        1
      );

    });

    await test("OFFLINE_MEMBER_RECOVERS_NEW_HISTORY", async () => {

      bob.disconnect();

      const group = ok(
        await request(alice, "view", { id })
      );

      ok(
        await request(alice, "send", {

          id,
          text: "Offline recovery",
          clientId: crypto.randomUUID(),
          baseSeq: group.nextSeq

        })
      );

      await new Promise((resolve, reject) => {

        bob.once("connect", resolve);
        bob.once("connect_error", reject);

        bob.connect();

      });

      const after = ok(
        await request(bob, "view", { id })
      );

      assert.equal(
        after.messages.at(-1).text,
        "Offline recovery"
      );

    });

    await test("REMOVED_MEMBER_RECONNECT_STILL_DENIED", async () => {

      carol.disconnect();

      await new Promise((resolve, reject) => {

        carol.once("connect", resolve);
        carol.once("connect_error", reject);

        carol.connect();

      });

      no(
        await request(carol, "view", { id }),
        "GROUP_DENIED"
      );

      const list = ok(
        await request(carol, "list")
      );

      assert.ok(
        list.groups.every(g => g.id !== id)
      );

    });



    await test("REVOKED_SESSION_REAL_SOCKET_DENIED", async () => {

      sessions.delete(bob.labToken);

      no(
        await request(bob, "list"),
        "AUTH_REQUIRED"
      );

      no(
        await request(bob, "view", { id }),
        "AUTH_REQUIRED"
      );

    });

    await test("FEATURE_DISABLED_REAL_SOCKET_DENIED", async () => {

      enabled = false;

      no(
        await request(alice, "list"),
        "GROUP_DISABLED"
      );

      enabled = true;

    });

  } finally {

    for (const client of clients) {

      client.disconnect();

      client.removeAllListeners();

    }

    clients.clear();

    await new Promise(resolve => {
      io.close(resolve);
    });

    sessions.clear();

    fs.rmSync(dir, {
      recursive: true,
      force: true
    });

    assert.equal(server.listening, false);
    assert.equal(fs.existsSync(dir), false);
    assert.equal(io.sockets.sockets.size, 0);

    console.log("LAB_RESOURCE_CLEANUP=PASS");

  }

assert.equal(passed, 18);

  console.log(
    "GROUP_CHAT_RUNTIME_TESTS=" +
    passed +
"/18 PASS"
  );

}

main().catch(err => {

  console.error(err);

  process.exitCode = 1;

});