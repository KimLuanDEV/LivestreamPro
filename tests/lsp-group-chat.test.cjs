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

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-group-chat-lab-")
);

const file = path.join(
  dir,
  "lsp-group-chat-v1.json"
);

let passed = 0;

const users = Object.fromEntries(
  ["alice", "bob", "carol", "outsider", "locked", "dave"]
    .map(uid => [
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

function friend(a, b) {
  users[a].profile.friends.push(b);
  users[b].profile.friends.push(a);
}

friend("alice", "bob");
friend("alice", "carol");
friend("alice", "locked");
friend("alice", "dave");

users.locked.profile.accountBlocked = true;

const deleted = new Set();
const events = [];

let enabled = false;

const options = {
  dataDir: dir,
  loadUsers: () => users,
  isDeleted: uid => deleted.has(uid),
  enabled: () => enabled,
  publish: uid => events.push(uid)
};

let runtime = createGroupChat(options);

const call = (uid, op, fields = {}) =>
  runtime.execute(uid, { op, ...fields });

function test(name, fn) {
  fn();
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

const msg = (
  user,
  id,
  text,
  clientId = crypto.randomUUID(),
  baseSeq
) => {

  if (baseSeq === undefined) {

    const view = call(user, "view", { id });

    baseSeq = view.ok ? view.nextSeq : 1;

  }

  return call(user, "send", {
    id,
    text,
    clientId,
    baseSeq
  });

};

try {

  test("FEATURE_DISABLED_NO_FILE", () => {
    no(call("alice", "list"), "GROUP_DISABLED");
    assert.equal(fs.existsSync(file), false);
  });

  enabled = true;

  test("UNKNOWN_AND_LOCKED_ACCOUNT_DENIED", () => {
    no(call("nobody", "list"), "AUTH_REQUIRED");
    no(call("locked", "list"), "AUTH_REQUIRED");
  });

  test("FORGED_UID_AND_EXTRA_FIELDS_DENIED", () => {
    no(
      call("alice", "list", { uid: "bob" }),
      "INVALID_PAYLOAD"
    );
  });

  test("NON_FRIEND_INVITE_DENIED_NO_WRITE", () => {
    no(
      call("alice", "create", {
        name: "Test",
        uids: ["outsider"]
      }),
      "INVITE_DENIED"
    );
    assert.equal(fs.existsSync(file), false);
  });

  test("LOCKED_INVITE_DENIED", () => {
    no(
      call("alice", "create", {
        name: "Test",
        uids: ["locked"]
      }),
      "INVITE_DENIED"
    );
  });

  test("DUPLICATE_INVITE_DENIED", () => {
    no(
      call("alice", "create", {
        name: "Test",
        uids: ["bob", "bob"]
      }),
      "INVALID_PAYLOAD"
    );
  });

  test("SELF_INVITE_DENIED", () => {
    no(
      call("alice", "create", {
        name: "Test",
        uids: ["alice"]
      }),
      "INVITE_DENIED"
    );
  });

  test("INVALID_GROUP_NAME_DENIED", () => {
    no(
      call("alice", "create", {
        name: "\n",
        uids: ["bob"]
      }),
      "INVALID_PAYLOAD"
    );
  });

  let id;

  test("CREATE_MULTI_INVITE_DURABLE", () => {
    id = ok(
      call("alice", "create", {
        name: "Nhóm bạn",
        uids: ["bob", "carol"]
      })
    ).id;

    assert.ok(fs.existsSync(file));

    assert.deepEqual(
      new Set(events),
      new Set(["alice", "bob", "carol"])
    );
  });

  test("PENDING_INVITE_SEES_NO_GROUP_HISTORY", () => {
    assert.equal(
      ok(call("bob", "list")).invites.length,
      1
    );

    no(call("bob", "view", { id }), "GROUP_DENIED");
    no(msg("bob", id, "forged"), "GROUP_DENIED");
  });

  test("OUTSIDER_CANNOT_VIEW_JOIN_SEND_OR_INVITE", () => {
    assert.equal(
      ok(call("outsider", "list")).groups.length,
      0
    );

    no(call("outsider", "view", { id }), "GROUP_DENIED");
    no(call("outsider", "accept", { id }), "GROUP_DENIED");
    no(msg("outsider", id, "forged"), "GROUP_DENIED");

    no(
      call("outsider", "invite", {
        id,
        uids: ["alice"]
      }),
      "GROUP_DENIED"
    );
  });

  test("BEFORE_JOIN_HISTORY_IS_PRIVATE", () => {
    ok(msg("alice", id, "before join"));

    assert.equal(
      ok(call("alice", "view", { id })).messages.length,
      1
    );
  });

  test("ACCEPT_INVITE", () => {
    ok(call("bob", "accept", { id }));

    assert.equal(
      ok(call("bob", "view", { id })).messages.length,
      0
    );
  });

  test("DECLINE_INVITE", () => {
    ok(call("carol", "decline", { id }));

    assert.equal(
      ok(call("carol", "list")).invites.length,
      0
    );

    no(call("carol", "view", { id }), "GROUP_DENIED");
  });

  test("MEMBER_CANNOT_INVITE_OR_KICK", () => {
    no(
      call("bob", "invite", {
        id,
        uids: ["dave"]
      }),
      "GROUP_DENIED"
    );

    no(
      call("bob", "remove", {
        id,
        uid: "alice"
      }),
      "GROUP_DENIED"
    );
  });

  test("TEXT_UNICODE_AND_HTML_AS_LITERAL_DATA", () => {
    const text = "Xin chào 😀\n<script>alert(1)</script>";

    events.length = 0;

    ok(msg("bob", id, text));

    assert.equal(
      ok(call("alice", "view", { id })).messages.at(-1).text,
      text
    );

    assert.deepEqual(
      new Set(events),
      new Set(["alice", "bob"])
    );
  });

test("RETRY_IDEMPOTENT_AND_CONFLICT_DENIED", () => {

  const clientId = crypto.randomUUID();

  const baseSeq = ok(
    call("alice", "view", { id })
  ).nextSeq;

  const a = ok(
    msg("alice", id, "a", clientId, baseSeq)
  );

  const before = fs.readFileSync(file);

  const b = ok(
    msg("alice", id, "a", clientId, baseSeq)
  );

  assert.equal(a.seq, b.seq);

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

  no(
    msg("alice", id, "b", clientId, baseSeq),
    "MESSAGE_CONFLICT"
  );

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

});


test("RETRY_STALE_SEQUENCE_NO_WRITE", () => {

  const nextSeq = ok(
    call("alice", "view", { id })
  ).nextSeq;

  const before = fs.readFileSync(file);

  no(
    msg(
      "alice",
      id,
      "stale retry",
      crypto.randomUUID(),
      nextSeq - 1
    ),
    "MESSAGE_RETRY_UNCERTAIN"
  );

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

});

test("RETRY_FUTURE_SEQUENCE_DENIED", () => {

  const nextSeq = ok(
    call("alice", "view", { id })
  ).nextSeq;

  const before = fs.readFileSync(file);

  no(
    msg(
      "alice",
      id,
      "future sequence",
      crypto.randomUUID(),
      nextSeq + 1
    ),
    "MESSAGE_SEQUENCE_INVALID"
  );

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

});

test("RETRY_INVALID_SEQUENCE_DENIED", () => {

  const before = fs.readFileSync(file);

  no(
    msg(
      "alice",
      id,
      "invalid sequence",
      crypto.randomUUID(),
      0
    ),
    "INVALID_PAYLOAD"
  );

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

});

test("RETRY_MISSING_SEQUENCE_DENIED", () => {

  const before = fs.readFileSync(file);

  no(
    call("alice", "send", {
      id,
      text: "missing sequence",
      clientId: crypto.randomUUID()
    }),
    "INVALID_PAYLOAD"
  );

  assert.deepEqual(
    fs.readFileSync(file),
    before
  );

});

  test("MALFORMED_PAYLOAD_NO_WRITE", () => {
    const before = fs.readFileSync(file);

    no(
      msg("alice", id, "x".repeat(LIMIT.text + 1)),
      "INVALID_PAYLOAD"
    );

    no(
      msg("alice", id, "    "),
      "INVALID_PAYLOAD"
    );

    no(
      msg("alice", id, "ok", "invalid"),
      "INVALID_PAYLOAD"
    );

    assert.deepEqual(
      fs.readFileSync(file),
      before
    );
  });

  test("RESTART_PRESERVES_HISTORY", () => {
    runtime = createGroupChat(options);

    assert.equal(
      ok(call("bob", "view", { id })).messages.length,
      2
    );
  });

  test("OWNER_CAN_INVITE_MORE", () => {
    ok(
      call("alice", "invite", {
        id,
        uids: ["carol", "dave"]
      })
    );

    assert.equal(
      ok(call("carol", "list")).invites.length,
      1
    );
  });

  test("BLOCK_RECHECKED_AT_ACCEPT", () => {
    users.bob.profile.blockedUsers.push("carol");

    no(
      call("carol", "accept", { id }),
      "INVITE_DENIED"
    );

    users.bob.profile.blockedUsers = [];

    ok(call("carol", "accept", { id }));
  });

  test("BLOCK_FILTERS_MESSAGES_AFTER_JOIN", () => {
    ok(msg("carol", id, "from Carol"));

    users.bob.profile.blockedUsers.push("carol");

    assert.ok(
      ok(call("bob", "view", { id }))
        .messages.every(m => m.name !== "carol")
    );

    assert.ok(
      ok(call("carol", "view", { id }))
        .messages.every(m => m.name !== "bob")
    );

    users.bob.profile.blockedUsers = [];
  });

  test("OWNER_CANCELS_PENDING_INVITE", () => {
    ok(
      call("alice", "remove", {
        id,
        uid: "dave"
      })
    );

    no(
      call("dave", "accept", { id }),
      "GROUP_DENIED"
    );
  });

  test("REMOVED_MEMBER_LOSES_ACCESS", () => {
    ok(
      call("alice", "remove", {
        id,
        uid: "bob"
      })
    );

    no(call("bob", "view", { id }), "GROUP_DENIED");
    no(msg("bob", id, "removed"), "GROUP_DENIED");
  });

  test("REJOIN_DOES_NOT_RESTORE_OLD_HISTORY", () => {
    ok(
      call("alice", "invite", {
        id,
        uids: ["bob"]
      })
    );

    ok(call("bob", "accept", { id }));

    assert.equal(
      ok(call("bob", "view", { id })).messages.length,
      0
    );
  });

  test("OWNER_LEAVE_TRANSFERS_OWNERSHIP", () => {
    ok(call("alice", "leave", { id }));

    no(call("alice", "view", { id }), "GROUP_DENIED");

    assert.equal(
      ok(call("carol", "view", { id })).owner,
      true
    );
  });

  test("DELETED_ACCOUNT_PURGE_EVEN_DISABLED", () => {
    ok(msg("bob", id, "erase me"));

    enabled = false;

    runtime.purge("bob");
    deleted.add("bob");

    enabled = true;

    assert.ok(
      ok(call("carol", "view", { id }))
        .messages.every(m => m.name !== "bob")
    );

    no(call("bob", "list"), "AUTH_REQUIRED");

    const db = JSON.parse(
      fs.readFileSync(file, "utf8")
    );

    assert.ok(
      db.groups.every(g =>
        !g.members.some(m => m.uid === "bob") &&
        !g.invites.some(m => m.uid === "bob") &&
        !g.messages.some(m => m.from === "bob")
      )
    );

    runtime.purge("bob");
  });

  test("LAST_MEMBER_LEAVE_REMOVES_GROUP", () => {
    ok(call("carol", "leave", { id }));

    assert.equal(
      JSON.parse(
        fs.readFileSync(file, "utf8")
      ).groups.length,
      0
    );
  });

  test("SOCKET_REVALIDATES_IDENTITY", () => {
    let handler;

    const sock = {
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

    let identity = { uid: "alice" };
    let res;

    attachGroupChatSocket(
      sock,
      runtime,
      () => identity
    );

    handler({ op: "list" }, r => res = r);
    ok(res);

    identity = { uid: "carol" };

    handler({ op: "list" }, r => res = r);
    no(res, "AUTH_REQUIRED");

    identity = null;

    handler({ op: "list" }, r => res = r);
    no(res, "AUTH_REQUIRED");
  });

  test("RATE_LIMIT_PER_ACCOUNT", () => {
    let last;

    for (let i = 0; i < 100; i++) {
      last = call("outsider", "list");
    }

    no(last, "RATE_LIMIT");
  });

  test("CORRUPT_STORAGE_NOT_OVERWRITTEN", () => {
    fs.writeFileSync(file, "{bad");

    runtime = createGroupChat(options);

    no(
      call("alice", "list"),
      "GROUP_UNAVAILABLE"
    );

    assert.equal(
      fs.readFileSync(file, "utf8"),
      "{bad"
    );

    assert.throws(() => runtime.purge("alice"));
  });

  console.log(
    "GROUP_CHAT_TESTS=" + passed + "/" + passed + " PASS"
  );

} finally {

  fs.rmSync(dir, {
    recursive: true,
    force: true
  });

}