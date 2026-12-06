
"use strict";

/* ==========================================
   LIVESTREAM PRO
   SERVER HARDENING V1.3A.6
   SOCKET PRESENCE LAB

   Isolated source-level regression testing.
   No production database access.
========================================== */

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const file = process.argv[2] || "server.js";
const source = fs.readFileSync(file, "utf8");

console.log("[LSP PRESENCE LAB] SOURCE:", file);

/* EXTRACT ACTUAL SERVER FUNCTIONS */

/* ==========================================
   V1.3A.6 LAB FIX 1
   COMPILE-VERIFIED FUNCTION EXTRACTION
========================================== */

function extractFunction(name) {

  const start = source.indexOf(
    `function ${name}(`
  );

  assert.ok(
    start >= 0,
    `Missing function: ${name}`
  );

  let cursor = start;

  while (cursor < source.length) {

    const end = source.indexOf(
      "\n}",
      cursor
    );

    if (end === -1) break;

    const candidate = source.slice(
      start,
      end + 2
    );

    try {

      // Compile only; do not execute.
      new vm.Script(candidate, {
        filename: `${name}.extracted.js`
      });

      console.log(
        "[EXTRACT PASS]",
        name,
        candidate.length + " bytes"
      );

      return candidate;

    } catch (error) {

      if (error.name !== "SyntaxError") {
        throw error;
      }

    }

    cursor = end + 2;

  }

  throw new Error(
    `Unable to extract complete function: ${name}`
  );

}

function extractHandler(marker, event) {
  const offset = source.indexOf(marker);

  assert.ok(offset >= 0, `Missing marker: ${marker}`);

  const start = source.indexOf(
    `socket.on("${event}",`,
    offset
  );

  assert.ok(start >= 0, `Missing handler: ${event}`);

  const end = source.indexOf("\n});", start);

  assert.ok(end > start, `Invalid handler: ${event}`);

  const candidate = source.slice(
    start,
    end + 4
  );

  // Verify syntax before running tests.
  new vm.Script(candidate, {
    filename: `${event}.extracted.js`
  });

  console.log(
    "[EXTRACT PASS]",
    event,
    candidate.length + " bytes"
  );

  return candidate;

}
const bindingSource =
  extractFunction("bindSocketToUser");

const kickSource =
  extractFunction("kickOldSessions");

const disconnectSource = extractHandler(
  "LSP SERVER HARDENING V1.3A.2",
  "disconnect"
);

const pingSource = extractHandler(
  "LSP SERVER HARDENING V1.3A.3",
  "auth-ping"
);

/* ISOLATED TEST ENVIRONMENT */

function createLab() {
  const activeUsers = new Map();
  const sockets = new Map();

  const agentEvents = [];
  const activeEvents = [];

  let reads = 0;

  const db = {
    agent1: {
      role: "agent",
      profile: {}
    },
    user1: {
      role: "user",
      profile: {}
    },
    blocked: {
      role: "user",
      profile: {
        accountBlocked: true
      }
    }
  };

  const context = vm.createContext({
    activeUsers,

    io: {
      sockets: {
        sockets
      }
    },

    loadUsers() {
      reads++;
      return db;
    },

    emitAgentStatus(uid, online) {
      agentEvents.push({ uid, online });
    },

    emitActiveUsers() {
      activeEvents.push(
        [...activeUsers.keys()]
      );
    },

    console: {
      log() {},
      warn() {},
      error() {}
    }
  });

  vm.runInContext(
    kickSource + "\n" + bindingSource,
    context
  );

  function makeSocket(
    id,
    uid = "agent1",
    sessionId = "session-1",
    authenticated = true
  ) {
    const handlers = new Map();

    const socket = {
      id,

      connected: true,

      data: {
        uid,
        sessionId,
        authenticated
      },

      events: [],

      on(event, handler) {
        handlers.set(event, handler);
      },

      emit(event, payload) {
        this.events.push({ event, payload });
      },

      trigger(event, payload) {
        return handlers.get(event)?.(payload);
      },

      disconnect() {
        if (!this.connected) return;

        this.connected = false;

        sockets.delete(this.id);

        this.trigger("disconnect");
      }
    };

    sockets.set(id, socket);

    context.socket = socket;

    vm.runInContext(
      "(function(socket) {\n" +
      disconnectSource + "\n" +
      pingSource + "\n" +
      "})(socket);",
      context
    );

    return socket;
  }

  return {
    activeUsers,
    sockets,
    agentEvents,
    activeEvents,
    makeSocket,

    bind(uid, socket) {
      return context.bindSocketToUser(
        uid,
        socket
      );
    },

    get reads() {
      return reads;
    }
  };
}

/* TEST RUNNER */

let total = 0;
let passed = 0;

function test(name, fn) {
  total++;

  try {
    fn(createLab());

    passed++;

    console.log("[PASS]", name);
  } catch (error) {
    console.error(
      "[FAIL]",
      name,
      error.message
    );

    console.error(error.stack);
  }
}

/* A01 */

test("VALID_SOCKET_BIND", lab => {
  const s = lab.makeSocket("A");

  assert.equal(lab.bind("agent1", s), true);

  assert.ok(
    lab.activeUsers.get("agent1").has("A")
  );
});

/* A02 */

test("UNAUTHENTICATED_SOCKET_REJECTED", lab => {
  const s = lab.makeSocket(
    "A", "agent1", "session-1", false
  );

  assert.equal(lab.bind("agent1", s), false);
  assert.equal(lab.activeUsers.size, 0);
});

/* A03 */

test("FOREIGN_UID_REJECTED", lab => {
  const s = lab.makeSocket("A");

  assert.equal(lab.bind("user1", s), false);
  assert.equal(lab.activeUsers.size, 0);
});

/* A04 */

test("MISSING_SESSION_REJECTED", lab => {
  const s = lab.makeSocket(
    "A", "agent1", null
  );

  assert.equal(lab.bind("agent1", s), false);
  assert.equal(lab.activeUsers.size, 0);
});

/* A05 */

test("MULTIPLE_SOCKETS_SAME_SESSION", lab => {
  const a = lab.makeSocket("A");
  const b = lab.makeSocket("B");

  assert.equal(lab.bind("agent1", a), true);
  assert.equal(lab.bind("agent1", b), true);

  assert.equal(
    lab.activeUsers.get("agent1").size,
    2
  );

  assert.equal(a.connected, true);
  assert.equal(b.connected, true);
});

/* A06 */

test("PARTIAL_DISCONNECT_STAYS_ONLINE", lab => {
  const a = lab.makeSocket("A");
  const b = lab.makeSocket("B");

  lab.bind("agent1", a);
  lab.bind("agent1", b);

  a.disconnect();

  assert.ok(
    lab.activeUsers.get("agent1").has("B")
  );

  assert.equal(lab.agentEvents.length, 0);
  assert.equal(lab.activeEvents.length, 0);
});

/* A07 */

test("LAST_SOCKET_DISCONNECT", lab => {
  const a = lab.makeSocket("A");

  lab.bind("agent1", a);

  a.disconnect();

  assert.equal(
    lab.activeUsers.has("agent1"),
    false
  );

  assert.equal(lab.agentEvents.length, 1);
  assert.equal(lab.agentEvents[0].online, false);
  assert.equal(lab.activeEvents.length, 1);
});

/* A08 */

test("STALE_SOCKET_REFERENCE_CLEANUP", lab => {
  const a = lab.makeSocket("A");

  lab.bind("agent1", a);

  lab.activeUsers.get("agent1").add("GHOST");

  a.disconnect();

  assert.equal(
    lab.activeUsers.has("agent1"),
    false
  );
});

/* A09 */

test("DUPLICATE_DISCONNECT_IDEMPOTENT", lab => {
  const a = lab.makeSocket("A");

  lab.bind("agent1", a);

  a.disconnect();
  a.trigger("disconnect");

  assert.equal(lab.agentEvents.length, 1);
  assert.equal(lab.activeEvents.length, 1);
});

/* A10 */

test("REPEATED_PING_NO_DATABASE_READ", lab => {
  const a = lab.makeSocket("A");

  lab.bind("agent1", a);

  const before = lab.reads;

  for (let i = 0; i < 1000; i++) {
    a.trigger("auth-ping", {
      uid: "agent1"
    });
  }

  assert.equal(lab.reads, before);
  assert.equal(lab.agentEvents.length, 0);
  assert.equal(lab.activeEvents.length, 0);
});

/* A11 */

test("INVALID_PING_PAYLOAD_REJECTED", lab => {
  const a = lab.makeSocket("A");

  for (const payload of [
    null,
    undefined,
    "",
    123,
    {},
    [],
    { uid: "user1" }
  ]) {
    a.trigger("auth-ping", payload);
  }

  assert.equal(lab.activeUsers.size, 0);
  assert.equal(lab.reads, 0);
});

/* A12 */

test("MISSING_PRESENCE_RECOVERY", lab => {
  const a = lab.makeSocket("A");

  a.trigger("auth-ping", {
    uid: "agent1"
  });

  assert.ok(
    lab.activeUsers.get("agent1").has("A")
  );

  assert.equal(lab.agentEvents.length, 1);
  assert.equal(lab.agentEvents[0].online, true);
  assert.equal(lab.activeEvents.length, 1);
});

/* A13 */

test("ATOMIC_SESSION_HANDOVER", lab => {
  const a = lab.makeSocket(
    "A", "agent1", "session-old"
  );

  const b = lab.makeSocket(
    "B", "agent1", "session-new"
  );

  lab.bind("agent1", a);
  lab.bind("agent1", b);

  assert.equal(a.connected, false);
  assert.equal(b.connected, true);

  assert.ok(
    a.events.some(
      e => e.event === "force-logout"
    )
  );

  assert.equal(
    lab.activeUsers.get("agent1").size,
    1
  );

  assert.ok(
    lab.activeUsers.get("agent1").has("B")
  );

  assert.equal(lab.agentEvents.length, 0);
  assert.equal(lab.activeEvents.length, 0);
});

/* A14 */

test("OVERLAPPING_PAGE_NAVIGATION_100", lab => {
  let previous = lab.makeSocket("S0");

  lab.bind("agent1", previous);

  for (let i = 1; i <= 100; i++) {
    const next = lab.makeSocket("S" + i);

    lab.bind("agent1", next);

    previous.disconnect();

    assert.ok(
      lab.activeUsers.get("agent1").has(next.id)
    );

    previous = next;
  }

  assert.equal(lab.agentEvents.length, 0);

  assert.equal(
    lab.activeUsers.get("agent1").size,
    1
  );

  previous.disconnect();

  assert.equal(lab.activeUsers.size, 0);
});

/* A15 */

test("AGENT_OFFLINE_ONCE_AFTER_HANDOVER", lab => {
  const a = lab.makeSocket(
    "A", "agent1", "old"
  );

  const b = lab.makeSocket(
    "B", "agent1", "new"
  );

  lab.bind("agent1", a);
  lab.bind("agent1", b);

  b.disconnect();

  assert.equal(lab.agentEvents.length, 1);
  assert.equal(lab.agentEvents[0].uid, "agent1");
  assert.equal(lab.agentEvents[0].online, false);
});

/* A16 */

test("BLOCKED_ACCOUNT_REJECTED", lab => {
  const a = lab.makeSocket(
    "A", "blocked"
  );

  assert.equal(lab.bind("blocked", a), false);
  assert.equal(lab.activeUsers.size, 0);
});

/* ADDITIONAL SECURITY REGRESSION */

/* A17 */

test("DISCONNECTED_SOCKET_CANNOT_BIND", lab => {
  const a = lab.makeSocket("A");

  a.disconnect();

  assert.equal(lab.bind("agent1", a), false);
  assert.equal(lab.activeUsers.size, 0);
});

/* A18 */

test("UNAUTHENTICATED_PING_REJECTED", lab => {
  const a = lab.makeSocket(
    "A", "agent1", "session-1", false
  );

  a.trigger("auth-ping", {
    uid: "agent1"
  });

  assert.equal(lab.activeUsers.size, 0);
  assert.equal(lab.reads, 0);
});

/* A19 */

test("FOREIGN_SOCKET_REFERENCE_CLEANUP", lab => {
  const a = lab.makeSocket("A");
  const b = lab.makeSocket("B", "user1");

  lab.bind("agent1", a);
  lab.bind("user1", b);

  lab.activeUsers.get("agent1").add("B");

  a.disconnect();

  assert.equal(
    lab.activeUsers.has("agent1"),
    false
  );

  assert.ok(
    lab.activeUsers.get("user1").has("B")
  );

  assert.equal(b.connected, true);
});

/* A20 */

test("REPEATED_BIND_IDEMPOTENT", lab => {
  const a = lab.makeSocket("A");

  for (let i = 0; i < 100; i++) {
    assert.equal(lab.bind("agent1", a), true);
  }

  assert.equal(
    lab.activeUsers.get("agent1").size,
    1
  );

  assert.equal(a.connected, true);
  assert.equal(lab.agentEvents.length, 0);
});

/* FINAL REPORT */

console.log("");
console.log("========================================");
console.log(
  `[LSP SOCKET PRESENCE V1.3A LAB] ${passed}/${total} PASS`
);
console.log("========================================");

if (passed !== total) {
  process.exitCode = 1;
}
