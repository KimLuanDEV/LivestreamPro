"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const source = fs.readFileSync(
  path.join(__dirname, "../public/lsp-group-chat.js"),
  "utf8"
);

let passed = 0;

function fixture() {

  const handlers = new Map();
  const requests = [];
  const events = [];

  const socket = {

    connected: true,

    on(name, fn) {

      if (!handlers.has(name)) {
        handlers.set(name, []);
      }

      handlers.get(name).push(fn);

    },

    timeout(ms) {

      assert.equal(ms, 10000);

      return this;

    },

    emit(name, payload, ack) {

      assert.equal(name, "lsp-group-chat:request");

      requests.push({ payload, ack });

    }

  };

  const window = {
    socket,
    crypto
  };

  const context = vm.createContext({
    window,
    socket,
    auth: { uid: "alice" },
    console,
    setTimeout,
    clearTimeout
  });

  vm.runInContext(source, context);

  const api = window.LSPGroupChat;

  assert.ok(api);

  api.subscribe(type => events.push(type));

  function fire(name) {

    if (name === "disconnect") {
      socket.connected = false;
    }

    if (name === "connect") {
      socket.connected = true;
    }

    for (const fn of handlers.get(name) || []) {
      fn();
    }

  }

  function take() {

    assert.ok(requests.length);

    return requests.shift();

  }

  function reply(result) {

    take().ack(null, result);

  }

  async function authorize() {

    const p = api.list();

    reply({
      ok: true,
      accountUid: "alice",
      groups: [],
      invites: []
    });

    await p;

    assert.equal(api.getAccountUid(), "alice");

  }

  return {
    api,
    socket,
    requests,
    events,
    fire,
    take,
    reply,
    authorize
  };

}

async function test(name, fn) {

  await fn();

  passed++;

  console.log("[PASS]", name);

}

async function main() {

  await test("UNVERIFIED_IDENTITY_BLOCKS_MUTATION", async () => {

    const f = fixture();

    await assert.rejects(
      f.api.create("Test", ["bob"]),
      /AUTH_REQUIRED/
    );

    assert.equal(f.requests.length, 0);

  });

  await test("SERVER_IDENTITY_VERIFIED", async () => {

    const f = fixture();

    await f.authorize();

    assert.equal(f.api.isEnabled(), true);

  });

  await test("ACCOUNT_MISMATCH_REVOKES_IDENTITY", async () => {

    const f = fixture();

    const p = f.api.list();

    f.reply({
      ok: true,
      accountUid: "bob",
      groups: [],
      invites: []
    });

    await assert.rejects(p, /AUTH_REQUIRED/);

    assert.equal(f.api.getAccountUid(), null);
    assert.equal(f.api.isEnabled(), false);

    assert.ok(f.events.includes("identity-lost"));

  });

  await test("MISSING_ACCOUNT_IDENTITY_DENIED", async () => {

    const f = fixture();

    const p = f.api.list();

    f.reply({
      ok: true,
      groups: [],
      invites: []
    });

    await assert.rejects(p, /AUTH_REQUIRED/);

    assert.equal(f.api.getAccountUid(), null);

  });

  await test("INVALID_SEQUENCE_NO_NETWORK_REQUEST", async () => {

    const f = fixture();

    await f.authorize();

    await assert.rejects(
      f.api.send("group", "hello", "client", 0),
      /MESSAGE_SEQUENCE_INVALID/
    );

    assert.equal(f.requests.length, 0);

  });

  await test("SEND_SEQUENCE_CONTRACT_PRESERVED", async () => {

    const f = fixture();

    await f.authorize();

    const clientId = crypto.randomUUID();

    const p = f.api.send(
      "group",
      "hello",
      clientId,
      12
    );

    const r = f.take();

    assert.equal(r.payload.op, "send");
    assert.equal(r.payload.id, "group");
    assert.equal(r.payload.text, "hello");
    assert.equal(r.payload.clientId, clientId);
    assert.equal(r.payload.baseSeq, 12);

    r.ack(null, {
      ok: true,
      seq: 12
    });

    assert.equal((await p).seq, 12);

  });

  await test("TIMEOUT_NO_AUTOMATIC_RETRY", async () => {

    const f = fixture();

    await f.authorize();

    const p = f.api.send(
      "group",
      "hello",
      crypto.randomUUID(),
      1
    );

    f.take().ack(new Error("timeout"));

    await assert.rejects(p, /GROUP_TIMEOUT/);

    assert.equal(f.requests.length, 0);

  });

  await test("DISCONNECT_INVALIDATES_PENDING_ACK", async () => {

    const f = fixture();

    await f.authorize();

    const p = f.api.view("group");

    const r = f.take();

    f.fire("disconnect");

    r.ack(null, { ok: true });

    await assert.rejects(
      p,
      /GROUP_CONNECTION_CHANGED/
    );

    assert.equal(f.api.getAccountUid(), null);

  });

  await test("OFFLINE_REQUEST_DENIED", async () => {

    const f = fixture();

    f.fire("disconnect");

    await assert.rejects(
      f.api.list(),
      /GROUP_OFFLINE/
    );

    assert.equal(f.requests.length, 0);

  });

  await test("RECONNECT_REQUIRES_NEW_IDENTITY", async () => {

    const f = fixture();

    await f.authorize();

    f.fire("disconnect");
    f.fire("connect");

    await assert.rejects(
      f.api.view("group"),
      /AUTH_REQUIRED/
    );

    await f.authorize();

  });

  await test("SESSION_EXPIRED_REVOKES_IDENTITY", async () => {

    const f = fixture();

    await f.authorize();

    const p = f.api.view("group");

    f.reply({
      ok: false,
      error: "SESSION_EXPIRED"
    });

    await assert.rejects(p, /SESSION_EXPIRED/);

    assert.equal(f.api.getAccountUid(), null);
    assert.equal(f.api.isEnabled(), false);

    assert.ok(f.events.includes("identity-lost"));

  });

  await test("AUTH_REQUIRED_REVOKES_IDENTITY", async () => {

    const f = fixture();

    await f.authorize();

    const p = f.api.view("group");

    f.reply({
      ok: false,
      error: "AUTH_REQUIRED"
    });

    await assert.rejects(p, /AUTH_REQUIRED/);

    assert.equal(f.api.getAccountUid(), null);

    assert.ok(f.events.includes("identity-lost"));

  });

  await test("FORCE_LOGOUT_INVALIDATES_PENDING_ACK", async () => {

    const f = fixture();

    await f.authorize();

    const p = f.api.view("group");

    const r = f.take();

    f.fire("force-logout");

    r.ack(null, { ok: true });

    await assert.rejects(
      p,
      /GROUP_CONNECTION_CHANGED/
    );

    assert.equal(f.api.getAccountUid(), null);

  });

  await test("REVOKED_TRANSPORT_CANNOT_REAUTHORIZE", async () => {

    const f = fixture();

    await f.authorize();

    f.fire("force-logout");
    f.fire("disconnect");
    f.fire("connect");

    await assert.rejects(
      f.api.list(),
      /AUTH_REQUIRED/
    );

    assert.equal(f.requests.length, 0);

  });

  await test("FEATURE_DISABLED_CLEARS_IDENTITY", async () => {

    const f = fixture();

    await f.authorize();

    const p = f.api.view("group");

    f.reply({
      ok: false,
      error: "GROUP_DISABLED"
    });

    await assert.rejects(p, /GROUP_DISABLED/);

    assert.equal(f.api.getAccountUid(), null);
    assert.equal(f.api.isEnabled(), false);

    assert.ok(f.events.includes("disabled"));

  });

  console.log(
    "GROUP_CHAT_TRANSPORT_TESTS=" +
    passed +
    "/15 PASS"
  );

}

main().catch(err => {

  console.error(err);

  process.exitCode = 1;

});