"use strict";

/* ==========================================
   LIVESTREAM PRO PRIVATE CHAT V2.1C.2B
   CLIENT REACTION RACE LAB

   - Actual client function extraction
   - No browser startup
   - No production database access
   - Simulated localStorage
   - Simulated Socket ACK
   - Reconnect race testing
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const clientFile = path.resolve(

  process.argv[2] || "public/messages.js"

);

const source = fs.readFileSync(

  clientFile,

  "utf8"

);

console.log(

  "[PRIVATE CHAT CLIENT LAB]",

  clientFile

);


/* ==========================================
   SOURCE EXTRACTION
========================================== */

function extractBetween(start, end) {

  const from = source.indexOf(start);

  if (from === -1) {

    throw new Error(

      "SOURCE_START_NOT_FOUND: " + start

    );

  }

  const to = source.indexOf(

    end,

    from + start.length

  );

  if (to === -1) {

    throw new Error(

      "SOURCE_END_NOT_FOUND: " + end

    );

  }

  return source.slice(from, to);

}


const mergeEngine = extractBetween(

  "const LSP_EARLY_REACTION_MAX = 500;",

  "function saveChat(msg) {"

);

const storageEngine = extractBetween(

  "function saveChat(msg) {",

  "// 🔄 SYNC INBOX TỪ SERVER"

);


const syncEngine = extractBetween(

  "async function syncInboxFromServer() {",

  "function loadChat(){"

);


const realtimeEngine = extractBetween(

  "function lspApplyMessageLike(data) {",

  "/* REALTIME LIKE LISTENER */"

);


const toggleEngine = extractBetween(

  "function lspToggleMessageLike(peer, msgId) {",

  "/* ACTION MENU ICONS */"

);


/* ==========================================
   TEST FIXTURES
========================================== */

function createLab() {

  const A = "USER_A";
  const B = "USER_B";
  const C = "USER_C";

  const messageId = "MESSAGE_001";

  const storage = new Map();

  const requests = [];

  const toasts = [];

  const renders = [];

  const pending = new Map();

  let writes = 0;

  let fetchResponse = null;

  const key = "chat_USER_A_USER_B";


  const localStorage = {

    getItem(name) {

      return storage.has(name)

        ? storage.get(name)

        : null;

    },

    setItem(name, value) {

      writes++;

      storage.set(name, String(value));

    }

  };


  const socket = {

    connected: true,

    timeout(ms) {

      assert.equal(ms, 8000);

      return {

        emit(event, payload, callback) {

          requests.push({

            event,

            payload: structuredClone(payload),

            callback

          });

        }

      };

    }

  };


  function record() {

    return JSON.parse(

      localStorage.getItem(key) || "[]"

    )[0];

  }


  function makeMessage(overrides = {}) {

    return {

      id: messageId,

      from: A,

      to: B,

      peer: B,

      text: "Private chat test",

      time: 1000,

      seen: true,

      revoked: false,

      likes: [],

      likesVersion: 0,

      replyTo: null,

      ...overrides

    };

  }


  function seed(overrides = {}) {

    storage.set(

      key,

      JSON.stringify([

        makeMessage(overrides)

      ])

    );

  }


  function makeUpdate(

    likesVersion,

    likes,

    overrides = {}

  ) {

    return {

      ok: true,

      msgId: messageId,

      fromUid: A,

      toUid: B,

      likesVersion,

      likes,

      ...overrides

    };

  }


  const context = vm.createContext({

    auth: {
      uid: A
    },

    currentTargetUID: B,

    localStorage,

    socket,

    lspLikePending: pending,

    getChatKeyByUID(peer) {

      if (!peer) return null;

      return A < peer

        ? "chat_" + A + "_" + peer

        : "chat_" + peer + "_" + A;

    },

    isDeletedChatMessage() {

      return false;

    },

    lspFindChatMessage(peer, id) {

      const message = record();

      if (

        peer !== B ||

        message?.id !== id

      ) {

        return null;

      }

      return message;

    },

    lspFindMessageElement() {

      return {};

    },

    lspRenderMessageHeart(

      row,

      peer,

      id,

      likes

    ) {

      renders.push({

        peer,

        id,

        likes: structuredClone(likes)

      });

    },

    showToast(message, type) {

      toasts.push({

        message,

        type

      });

    },

    async fetch() {

      if (!fetchResponse) {

        throw new Error("NO_FETCH_FIXTURE");

      }

      return fetchResponse;

    },

    console

  });


  vm.runInContext(

    [

      mergeEngine,

      storageEngine,

      syncEngine,

      realtimeEngine,

      toggleEngine

    ].join("\n"),

    context,

    {
      timeout: 2000
    }

  );


  seed();


  return {

    A,

    B,

    C,

    messageId,

    socket,

    requests,

    pending,

    renders,

    toasts,

    record,

    seed,

    makeMessage,

    makeUpdate,

    writes: () => writes,

        earlyRevoke(

      id = messageId,

      from = A,

      to = B

    ) {

      return context.lspBufferEarlyRevocation(

        id,

        from,

        to

      );

    },

    revokeBufferSize() {

      return vm.runInContext(

        "lspEarlyRevocationBuffer.size",

        context

      );

    },

    expireRevocationBuffer() {

      vm.runInContext(

        `

        for (const key of
          lspEarlyRevocationBuffer.keys()) {

          lspEarlyRevocationBuffer.set(key, 0);

        }

        `,

        context

      );

    },



        clearMessages() {

      storage.set(key, "[]");

    },

    bufferSize() {

      return vm.runInContext(

        "lspEarlyReactionBuffer.size",

        context

      );

    },

    expireBuffer() {

      vm.runInContext(

        `

        for (const entry of
          lspEarlyReactionBuffer.values()) {

          entry.expiresAt = 0;

        }

        `,

        context

      );

    },



    merge(message, incoming) {

      return context.lspMergeChatLikes(

        message,

        incoming

      );

    },

    save(message) {

      return context.saveChat(message);

    },

    update(version, likes, overrides) {

      return context.lspApplyMessageLike(

        makeUpdate(

          version,

          likes,

          overrides

        )

      );

    },

    toggle() {

      return context.lspToggleMessageLike(

        B,

        messageId

      );

    },

    ack(index, error, result) {

      requests[index].callback(

        error,

        result

      );

    },

    setFetch(response) {

      fetchResponse = response;

    },

    sync() {

      return context.syncInboxFromServer();

    }

  };

}


/* ==========================================
   TEST RUNNER
========================================== */

const tests = [];

function test(name, callback) {

  tests.push({

    name,

    callback

  });

}


/* ==========================================
   REACTION REVISION TESTS
========================================== */

test("NEWER_REVISION_ACCEPTED", l => {

  l.update(1, [l.A]);

  assert.equal(l.record().likesVersion, 1);

  assert.deepEqual(l.record().likes, [l.A]);

});


test("STALE_REALTIME_REJECTED", l => {

  l.update(2, []);

  const before = l.writes();

  l.update(1, [l.A]);

  assert.equal(l.record().likesVersion, 2);

  assert.deepEqual(l.record().likes, []);

  assert.equal(l.writes(), before);

});


test("DUPLICATE_REALTIME_NO_WRITE", l => {

  l.update(1, [l.A]);

  const before = l.writes();

  const renders = l.renders.length;

  l.update(1, [l.A]);

  assert.equal(l.writes(), before);

  assert.equal(l.renders.length, renders);

});


test("EQUAL_VERSION_CONFLICT_REJECTED", l => {

  l.update(3, [l.A]);

  l.update(3, [l.B]);

  assert.deepEqual(l.record().likes, [l.A]);

  assert.equal(l.record().likesVersion, 3);

});


test("LEGACY_VERSION_COMPATIBILITY", l => {

  const message = l.makeMessage();

  delete message.likesVersion;

  assert.equal(

    l.merge(message, {
      likes: [l.A]
    }),

    true

  );

  assert.equal(message.likesVersion, 0);

  assert.deepEqual(

    Array.from(message.likes),

    [l.A]

  );

});


test("LEGACY_UPDATE_CANNOT_OVERWRITE_VERSIONED", l => {

  l.update(4, []);

  l.update(undefined, [l.A]);

  assert.equal(l.record().likesVersion, 4);

  assert.deepEqual(l.record().likes, []);

});


test("FOREIGN_REACTION_PARTICIPANT_FILTERED", l => {

  l.update(1, [

    l.A,

    l.C,

    l.A,

    l.B

  ]);

  assert.deepEqual(

    l.record().likes.sort(),

    [l.A, l.B].sort()

  );

});


test("FOREIGN_CONVERSATION_UPDATE_REJECTED", l => {

  const before = l.writes();

  l.update(1, [l.C], {

    fromUid: l.C,

    toUid: "USER_D"

  });

  assert.equal(l.writes(), before);

  assert.deepEqual(l.record().likes, []);

});


/* ==========================================
   INBOX SNAPSHOT RACE TESTS
========================================== */

test("STALE_INBOX_SNAPSHOT_REJECTED", l => {

  l.update(5, []);

  l.save(

    l.makeMessage({

      likes: [l.A],

      likesVersion: 2

    })

  );

  assert.equal(l.record().likesVersion, 5);

  assert.deepEqual(l.record().likes, []);

});


test("NEWER_INBOX_SNAPSHOT_ACCEPTED", l => {

  l.update(1, [l.A]);

  l.save(

    l.makeMessage({

      likes: [l.B],

      likesVersion: 4

    })

  );

  assert.equal(l.record().likesVersion, 4);

  assert.deepEqual(l.record().likes, [l.B]);

});


test("REVOKED_MESSAGE_REJECTS_LIKE", l => {

  l.seed({

    revoked: true,

    text: "__REVOKED__"

  });

  const before = l.writes();

  l.update(10, [l.A]);

  assert.equal(l.record().revoked, true);

  assert.deepEqual(l.record().likes, []);

  assert.equal(l.writes(), before);

});


test("REVOCATION_CLEARS_EXISTING_REACTION", l => {

  l.update(5, [l.A, l.B]);

  l.save(

    l.makeMessage({

      revoked: true,

      text: "__REVOKED__"

    })

  );

  assert.equal(l.record().revoked, true);

  assert.deepEqual(l.record().likes, []);

  l.update(10, [l.A]);

  assert.deepEqual(l.record().likes, []);

});


test("STALE_SNAPSHOT_CANNOT_REVIVE_REVOKED", l => {

  l.seed({

    revoked: true,

    text: "__REVOKED__",

    likesVersion: 3

  });

  l.save(

    l.makeMessage({

      likes: [l.A],

      likesVersion: 8

    })

  );

  assert.equal(l.record().revoked, true);

  assert.equal(l.record().text, "__REVOKED__");

  assert.deepEqual(l.record().likes, []);

});


/* ==========================================
   SOCKET ACK RACE TESTS
========================================== */

test("PENDING_REQUEST_DUPLICATE_BLOCKED", l => {

  l.toggle();

  l.toggle();

  assert.equal(l.requests.length, 1);

  assert.equal(l.pending.size, 1);

});


test("STALE_ACK_AFTER_NEWER_REALTIME", l => {

  l.toggle();

  l.update(3, [l.B]);

  l.ack(

    0,

    null,

    l.makeUpdate(1, [l.A])

  );

  assert.equal(l.record().likesVersion, 3);

  assert.deepEqual(l.record().likes, [l.B]);

  assert.equal(l.pending.size, 0);

});


test("OLD_ACK_CANNOT_CLEAR_NEW_PENDING", l => {

  l.toggle();

  l.pending.clear();

  l.toggle();

  assert.equal(l.requests.length, 2);

  assert.equal(l.pending.size, 1);

  l.ack(

    0,

    null,

    l.makeUpdate(1, [l.A])

  );

  assert.equal(l.pending.size, 1);

  assert.equal(l.record().likesVersion, 0);

  l.ack(

    1,

    null,

    l.makeUpdate(2, [l.A])

  );

  assert.equal(l.pending.size, 0);

  assert.equal(l.record().likesVersion, 2);

});


test("OLD_ACK_ERROR_CANNOT_SHOW_TOAST", l => {

  l.toggle();

  l.pending.clear();

  l.toggle();

  l.ack(

    0,

    new Error("OLD_TIMEOUT"),

    null

  );

  assert.equal(l.toasts.length, 0);

  assert.equal(l.pending.size, 1);

});


test("CURRENT_ACK_ERROR_RELEASES_PENDING", l => {

  l.toggle();

  l.ack(

    0,

    new Error("TIMEOUT"),

    null

  );

  assert.equal(l.pending.size, 0);

  assert.equal(l.toasts.length, 1);

  assert.deepEqual(l.record().likes, []);

});


test("OFFLINE_REACTION_NO_REQUEST", l => {

  l.socket.connected = false;

  l.toggle();

  assert.equal(l.requests.length, 0);

  assert.equal(l.pending.size, 0);

});


/* ==========================================
   RECOVERY API TESTS
========================================== */

test("RECOVERY_HTTP_ERROR_DETECTED", async l => {

  l.setFetch({

    ok: false,

    status: 503

  });

  await assert.rejects(

    l.sync(),

    /INBOX_HTTP_ERROR_503/

  );

});


test("RECOVERY_INVALID_RESPONSE_DETECTED", async l => {

  l.setFetch({

    ok: true,

    async json() {

      return {
        ok: false
      };

    }

  });

  await assert.rejects(

    l.sync(),

    /INBOX_INVALID_RESPONSE/

  );

});


test("RECOVERY_NEWER_SNAPSHOT_APPLIED", async l => {

  l.setFetch({

    ok: true,

    async json() {

      return {

        ok: true,

        list: [

          l.makeMessage({

            likes: [l.B],

            likesVersion: 5

          })

        ]

      };

    }

  });

  await l.sync();

  assert.equal(l.record().likesVersion, 5);

  assert.deepEqual(l.record().likes, [l.B]);

});


test("RECOVERY_DELAYED_SNAPSHOT_RACE", async l => {

  let releaseSnapshot;

  const delayedSnapshot = new Promise(

    resolve => {

      releaseSnapshot = resolve;

    }

  );

  l.setFetch({

    ok: true,

    async json() {

      return delayedSnapshot;

    }

  });

  const recovery = l.sync();

  l.update(8, [l.B]);

  releaseSnapshot({

    ok: true,

    list: [

      l.makeMessage({

        likes: [l.A],

        likesVersion: 3

      })

    ]

  });

  await recovery;

  assert.equal(l.record().likesVersion, 8);

  assert.deepEqual(l.record().likes, [l.B]);

});


/* ==========================================
   PRIVATE CHAT V2.1C.3C
   EARLY REACTION BUFFER LAB
========================================== */

test("EARLY_REACTION_BUFFERED", l => {

  l.clearMessages();

  const before = l.writes();

  l.update(5, [l.A]);

  assert.equal(l.bufferSize(), 1);

  assert.equal(l.writes(), before);

});


test("EARLY_REACTION_APPLIED_ON_MESSAGE", l => {

  l.clearMessages();

  l.update(5, [l.A]);

  l.save(l.makeMessage());

  assert.equal(l.record().likesVersion, 5);

  assert.deepEqual(
    l.record().likes,
    [l.A]
  );

  assert.equal(l.bufferSize(), 0);

});


test("EARLY_REACTION_STALE_UPDATE_REJECTED", l => {

  l.clearMessages();

  l.update(5, [l.B]);

  l.update(2, [l.A]);

  l.save(l.makeMessage());

  assert.equal(l.record().likesVersion, 5);

  assert.deepEqual(
    l.record().likes,
    [l.B]
  );

});


test("EARLY_REACTION_NEWER_SNAPSHOT_WINS", l => {

  l.clearMessages();

  l.update(2, [l.A]);

  l.save(l.makeMessage({

    likesVersion: 5,

    likes: [l.B]

  }));

  assert.equal(l.record().likesVersion, 5);

  assert.deepEqual(
    l.record().likes,
    [l.B]
  );

  assert.equal(l.bufferSize(), 0);

});


test("EARLY_REACTION_REVOKED_PRIORITY", l => {

  l.clearMessages();

  l.update(10, [l.A]);

  l.save(l.makeMessage({

    revoked: true,

    text: "__REVOKED__"

  }));

  assert.equal(l.record().revoked, true);

  assert.deepEqual(
    l.record().likes,
    []
  );

  assert.equal(l.bufferSize(), 0);

});


test("EARLY_REACTION_FOREIGN_REJECTED", l => {

  l.clearMessages();

  l.update(5, [l.C], {

    fromUid: l.C,

    toUid: "USER_D"

  });

  assert.equal(l.bufferSize(), 0);

});


test("EARLY_REACTION_EXPIRED_DISCARDED", l => {

  l.clearMessages();

  l.update(5, [l.A]);

  l.expireBuffer();

  l.save(l.makeMessage());

  assert.equal(l.record().likesVersion, 0);

  assert.deepEqual(
    l.record().likes,
    []
  );

  assert.equal(l.bufferSize(), 0);

});


test("EARLY_REACTION_BUFFER_BOUNDED", l => {

  l.clearMessages();

  for (let i = 0; i < 550; i++) {

    l.update(1, [l.A], {

      msgId: "EARLY_MESSAGE_" + i

    });

  }

  assert.equal(l.bufferSize(), 500);

});


/* ==========================================
   PRIVATE CHAT V2.1C.3D
   EARLY REVOCATION SECURITY LAB
========================================== */

test("EARLY_REVOCATION_BUFFERED", l => {

  l.clearMessages();

  const before = l.writes();

  assert.equal(l.earlyRevoke(), true);

  assert.equal(l.revokeBufferSize(), 1);

  assert.equal(l.writes(), before);

});


test("EARLY_REVOCATION_APPLIED_ON_MESSAGE", l => {

  l.clearMessages();

  l.earlyRevoke();

  l.save(l.makeMessage());

  assert.equal(l.record().revoked, true);

  assert.equal(

    l.record().text,

    "__REVOKED__"

  );

  assert.deepEqual(l.record().likes, []);

  assert.equal(l.record().replyTo, null);

});


test("EARLY_REVOCATION_CLEARS_BUFFERED_LIKE", l => {

  l.clearMessages();

  l.update(5, [l.A]);

  assert.equal(l.bufferSize(), 1);

  l.earlyRevoke();

  assert.equal(l.bufferSize(), 0);

  l.save(l.makeMessage());

  assert.equal(l.record().revoked, true);

  assert.deepEqual(l.record().likes, []);

});


test("EARLY_REVOCATION_BLOCKS_LATE_LIKE", l => {

  l.clearMessages();

  l.earlyRevoke();

  l.update(100, [l.A, l.B]);

  assert.equal(l.bufferSize(), 0);

  l.save(l.makeMessage());

  assert.equal(l.record().revoked, true);

  assert.deepEqual(l.record().likes, []);

});


test("EARLY_REVOCATION_FOREIGN_REJECTED", l => {

  l.clearMessages();

  assert.equal(

    l.earlyRevoke(

      l.messageId,

      l.C,

      "USER_D"

    ),

    false

  );

  assert.equal(l.revokeBufferSize(), 0);

});


test("EARLY_REVOCATION_EXPIRED_DISCARDED", l => {

  l.clearMessages();

  l.earlyRevoke();

  l.expireRevocationBuffer();

  l.save(l.makeMessage());

  assert.equal(l.record().revoked, false);

});


test("EARLY_REVOCATION_BUFFER_BOUNDED", l => {

  l.clearMessages();

  for (let i = 0; i < 550; i++) {

    l.earlyRevoke(

      "REVOKED_MESSAGE_" + i

    );

  }

  assert.equal(l.revokeBufferSize(), 500);

});


test("EARLY_REVOCATION_EXISTING_CACHE_MERGE", l => {

  l.update(5, [l.A]);

  l.earlyRevoke();

  l.save(l.makeMessage({

    likesVersion: 10,

    likes: [l.A, l.B]

  }));

  assert.equal(l.record().revoked, true);

  assert.equal(

    l.record().text,

    "__REVOKED__"

  );

  assert.deepEqual(l.record().likes, []);

});


test("EARLY_REVOCATION_DIRECTION_ISOLATION", l => {

  l.clearMessages();

  l.earlyRevoke(

    l.messageId,

    l.B,

    l.A

  );

  l.save(l.makeMessage());

  assert.equal(l.record().revoked, false);

});



/* ==========================================
   FINAL REPORT
========================================== */

async function main() {

  let passed = 0;

  let failed = 0;

  for (const item of tests) {

    try {

      await item.callback(createLab());

      passed++;

      console.log("[PASS]", item.name);

    } catch (error) {

      failed++;

      console.error("[FAIL]", item.name);

      console.error(

        error.stack || error.message

      );

    }

  }

  console.log(

    "\n===== PRIVATE CHAT CLIENT V2.1C.2B ====="

  );

  console.log("PASSED=" + passed);

  console.log("FAILED=" + failed);

  console.log(

    "TOTAL=" + passed + "/" + tests.length

  );

  if (failed === 0) {

    console.log(

      "[SUCCESS] PRIVATE_CHAT_CLIENT_RACE_LAB"

    );

  } else {

    process.exitCode = 1;

  }

}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;

});