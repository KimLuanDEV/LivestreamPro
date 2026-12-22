"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

const {
  createGroupChat,
  attachGroupChatSocket,
  LIMIT
} = require("../lsp-group-chat");

let passed = 0;

function fixture(fn) {

  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), "lsp-group-extended-")
  );

  const file = path.join(
    dir,
    "lsp-group-chat-v1.json"
  );

  const users = {

    alice: {
      profile: {
        name: "Alice",
        friends: ["bob"],
        blockedUsers: []
      }
    },

    bob: {
      profile: {
        name: "Bob",
        friends: ["alice"],
        blockedUsers: []
      }
    },

    outsider: {
      profile: {
        name: "Outsider",
        friends: [],
        blockedUsers: []
      }
    }

  };

  const events = [];

  const options = {

    dataDir: dir,

    loadUsers: () => users,

    isDeleted: () => false,

    enabled: () => true,

    publish: uid => events.push(uid)

  };

  let runtime = createGroupChat(options);

  const call = (uid, op, fields = {}) =>
    runtime.execute(uid, { op, ...fields });

  function restart() {
    runtime = createGroupChat(options);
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

  function view(uid, id) {
    return ok(call(uid, "view", { id }));
  }

  function send(
    uid,
    id,
    text,
    clientId,
    baseSeq
  ) {

    return call(uid, "send", {

      id,
      text,
      clientId,
      baseSeq

    });

  }

  function create() {

    const id = ok(
      call("alice", "create", {
        name: "Extended LAB",
        uids: ["bob"]
      })
    ).id;

    ok(call("bob", "accept", { id }));

    return id;

  }

  function unchanged(before, eventCount) {

    assert.deepEqual(
      fs.readFileSync(file),
      before
    );

    assert.equal(
      events.length,
      eventCount
    );

  }

  try {

    fn({

      call,
      ok,
      no,
      view,
      send,
      create,
      restart,
      unchanged,
      events,
      file,

      runtime: () => runtime

    });

  } finally {

    fs.rmSync(dir, {
      recursive: true,
      force: true
    });

  }

}

function test(name, fn) {

  fixture(fn);

  passed++;

  console.log("[PASS]", name);

}

test("LIST_IDENTITY_BOUND_TO_ACCOUNT", f => {

  f.create();

  for (const uid of [
    "alice",
    "bob",
    "outsider"
  ]) {

    const result = f.ok(
      f.call(uid, "list")
    );

    assert.equal(
      result.accountUid,
      uid
    );

  }

});

test("FORGED_ACCOUNT_IDENTITY_DENIED", f => {

  f.create();

  const before = fs.readFileSync(f.file);
  const count = f.events.length;

  f.no(
    f.call("alice", "list", {
      accountUid: "bob"
    }),
    "INVALID_PAYLOAD"
  );

  f.unchanged(before, count);

});

test("SOCKET_LIST_RETURNS_VERIFIED_UID", f => {

  f.create();

  let handler;
  let result;

  const socket = {

    data: {
      authenticated: true,
      uid: "alice"
    },

    on(event, fn) {

      assert.equal(
        event,
        "lsp-group-chat:request"
      );

      handler = fn;

    }

  };

  attachGroupChatSocket(
    socket,
    f.runtime(),
    () => ({ uid: "alice" })
  );

  handler(
    { op: "list" },
    response => result = response
  );

  f.ok(result);

  assert.equal(
    result.accountUid,
    "alice"
  );

});

test("COMPETING_SENDS_SAME_SEQUENCE", f => {

  const id = f.create();

  const a = f.view("alice", id).nextSeq;
  const b = f.view("bob", id).nextSeq;

  assert.equal(a, b);

  f.ok(
    f.send(
      "alice",
      id,
      "first",
      crypto.randomUUID(),
      a
    )
  );

  const before = fs.readFileSync(f.file);
  const count = f.events.length;

  f.no(
    f.send(
      "bob",
      id,
      "second",
      crypto.randomUUID(),
      b
    ),
    "MESSAGE_RETRY_UNCERTAIN"
  );

  f.unchanged(before, count);

  assert.equal(
    f.view("alice", id).messages.length,
    1
  );

});

test("FRESH_SEQUENCE_AFTER_COMPETING_SEND", f => {

  const id = f.create();

  const first = f.view("alice", id).nextSeq;

  f.ok(
    f.send(
      "alice",
      id,
      "first",
      crypto.randomUUID(),
      first
    )
  );

  const second = f.view("bob", id).nextSeq;

  assert.equal(second, first + 1);

  f.ok(
    f.send(
      "bob",
      id,
      "second",
      crypto.randomUUID(),
      second
    )
  );

  assert.equal(
    f.view("alice", id).messages.length,
    2
  );

});

test("RETRY_AFTER_RESTART_NO_DUPLICATE", f => {

  const id = f.create();
  const clientId = crypto.randomUUID();

  const baseSeq =
    f.view("alice", id).nextSeq;

  const original = f.ok(
    f.send(
      "alice",
      id,
      "restart retry",
      clientId,
      baseSeq
    )
  );

  const before = fs.readFileSync(f.file);
  const count = f.events.length;

  f.restart();

  const retry = f.ok(
    f.send(
      "alice",
      id,
      "restart retry",
      clientId,
      baseSeq
    )
  );

  assert.equal(
    retry.seq,
    original.seq
  );

  f.unchanged(before, count);

});

test("OLD_RETRY_AFTER_REJOIN_DENIED", f => {

  const id = f.create();
  const clientId = crypto.randomUUID();

  const baseSeq =
    f.view("bob", id).nextSeq;

  f.ok(
    f.send(
      "bob",
      id,
      "old membership",
      clientId,
      baseSeq
    )
  );

  f.ok(
    f.call("bob", "leave", { id })
  );

  f.ok(
    f.call("alice", "invite", {
      id,
      uids: ["bob"]
    })
  );

  f.ok(
    f.call("bob", "accept", { id })
  );

  const before = fs.readFileSync(f.file);
  const count = f.events.length;

  f.no(
    f.send(
      "bob",
      id,
      "old membership",
      clientId,
      baseSeq
    ),
    "MESSAGE_SEQUENCE_INVALID"
  );

  f.unchanged(before, count);

});

test("REJOIN_OLD_CLIENT_ID_CANNOT_REBASE", f => {

  const id = f.create();
  const clientId = crypto.randomUUID();

  const baseSeq =
    f.view("bob", id).nextSeq;

  f.ok(
    f.send(
      "bob",
      id,
      "old membership",
      clientId,
      baseSeq
    )
  );

  f.ok(
    f.call("bob", "leave", { id })
  );

  f.ok(
    f.call("alice", "invite", {
      id,
      uids: ["bob"]
    })
  );

  f.ok(
    f.call("bob", "accept", { id })
  );

  const freshSeq =
    f.view("bob", id).nextSeq;

  const before = fs.readFileSync(f.file);
  const count = f.events.length;

  f.no(
    f.send(
      "bob",
      id,
      "old membership",
      clientId,
      freshSeq
    ),
    "MESSAGE_RETRY_EXPIRED"
  );

  f.unchanged(before, count);

});

test("EVICTED_MESSAGE_RETRY_NO_DUPLICATE", f => {

  const id = f.create();

  const clientId = crypto.randomUUID();

  const baseSeq =
    f.view("alice", id).nextSeq;

  f.ok(
    f.send(
      "alice",
      id,
      "original",
      clientId,
      baseSeq
    )
  );

  for (let i = 0; i < LIMIT.messages; i++) {

    // Reset in-memory rate counters in isolated LAB.
    // Durable message history remains unchanged.

    if (i % 20 === 0) {
      f.restart();
    }

    const nextSeq =
      f.view("alice", id).nextSeq;

    f.ok(
      f.send(
        "alice",
        id,
        "filler-" + i,
        crypto.randomUUID(),
        nextSeq
      )
    );

  }

  f.restart();

  const group = f.view("alice", id);

  assert.equal(
    group.messages.length,
    LIMIT.messages
  );

  assert.ok(
    group.messages.every(
      m => m.seq !== baseSeq
    )
  );

  const before = fs.readFileSync(f.file);
  const count = f.events.length;

  f.no(
    f.send(
      "alice",
      id,
      "original",
      clientId,
      baseSeq
    ),
    "MESSAGE_RETRY_UNCERTAIN"
  );

  f.unchanged(before, count);

});

assert.equal(passed, 9);

console.log(
  "GROUP_CHAT_EXTENDED_TESTS=" +
  passed +
  "/9 PASS"
);