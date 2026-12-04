"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3B.1

   ACTUAL CLOSE ROOM PERSISTENCE
   ACTUAL SOCKET.IO TRANSPORT
   JOURNAL V3 OUTCOME ISOLATION

   SYNTHETIC IDENTITY AND SIDE EFFECTS
   NO DATABASE CONNECTION
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const http = require("node:http");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3B.1";

const ROOT = "/opt/render/project/src";

const COMPOSITION =
  "lsp-render-live-room-close-persistence-composition-lab.js";

const PIN = Object.freeze({

  composition:
    "6a8da14eb117d6dc5a891f29a10cd8153c0e0e5382ae49131ad2373a7fbf4a0c",

  journal:
    "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5",

  stop:
    "a1134bc9d7171962be340cf3897d3dc8a88b3ae3e024400c349eba660f8629fe",

  join:
    "5258255634170796b00de8387e68ddb8c88330849ab2b4d6042af58b6b2ce697",

  combined:
    "d5718bd67998aa40ba6d96d8f9d7868f7044551d2c26161de5e9eb406e237705"

});

const ENV = Object.freeze({

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE:
    "worker",

  RENDER_GIT_BRANCH:
    "lsp-application-lab-v22",

  LSP_APPLICATION_LAB:
    "V22_RENDER_ISOLATED",

  LSP_WALLET_AUTHORITY:
    "JSON",

  LSP_RUNTIME_WRITER_ENABLED:
    "false",

  LSP_PG_REQUIRED_MANIFEST:
    "10",

  LAB_ADMIN_TOPUP_REPO_SHA:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  LAB_AGENT_HTTP_SHA:
    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

  LAB_AGENT_REALTIME_SHA:
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

});

const sha = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const encode = value =>
  Buffer.from(JSON.stringify(value, null, 2));

const checks = [];

let phase = "START";
let temp = null;
let captured = null;
let createStore = null;

/* ==========================================
   STRICT RENDER ISOLATION
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  assert.deepEqual(
    process.argv.slice(2),
    ["--check"]
  );

  for (const [key, value] of
    Object.entries(ENV)) {

    assert.equal(
      process.env[key],
      value,
      "UNSAFE_ENV:" + key
    );

  }

  for (const key of Object.keys(process.env)) {

    assert.ok(

      Object.hasOwn(ENV, key) ||
      ["PATH", "HOME"].includes(key),

      "ENV_NOT_ALLOWED:" + key

    );

  }

  console.log("[RUNTIME ISOLATION GATE] PASS");

}

/* ==========================================
   LOAD LOCKED GENERATED PROGRAMS

   Capture only in memory.
   Never modify inherited files.
========================================== */

function prepareSources() {

  phase = "LOCKED_SOURCE_CAPTURE";

  const filename =
    path.join(ROOT, COMPOSITION);

  const bytes = fs.readFileSync(filename);

  assert.equal(
    sha(bytes),
    PIN.composition,
    "COMPOSITION_SOURCE_CHANGED"
  );

  let source = bytes.toString("utf8");

  const anchor = "  completed = true;";

  assert.equal(
    source.split(anchor).length,
    2,
    "COMPOSITION_CAPTURE_ANCHOR_CHANGED"
  );

  source = source.replace(

    anchor,

    () => `  module.captureRuntime(journal, candidate);

  completed = true;`

  );

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(ROOT);

  m.captureRuntime = (journal, candidate) => {

    assert.equal(captured, null);

    assert.equal(sha(journal), PIN.journal);

    assert.equal(
      sha(candidate.stop),
      PIN.stop
    );

    assert.equal(
      sha(candidate.join),
      PIN.join
    );

    assert.equal(

      sha(JSON.stringify([
        candidate.stop,
        candidate.join
      ])),

      PIN.combined

    );

    captured = Object.freeze({
      journal,
      stop: candidate.stop,
      join: candidate.join
    });

  };

  m._compile(source, filename);

  assert.equal(process.exitCode || 0, 0);

  assert.ok(
    captured,
    "GENERATED_RUNTIME_NOT_CAPTURED"
  );

  const out = { exports: {} };

  vm.compileFunction(
    captured.journal,
    ["module"]
  )(out);

  createStore =
    out.exports.createJournalLiveStateV3;

  assert.equal(typeof createStore, "function");

  console.log("[FULL PROGRAM SOURCE PIN] MATCH");
  console.log("[COMBINED PROGRAM SOURCE PIN] MATCH");
  console.log("[JOURNAL V3 SOURCE PIN] MATCH");

}

/* ==========================================
   PRIVATE SYNTHETIC FILESYSTEM

   Actual disk I/O.
   Explicit fault injection at three boundaries.
========================================== */

function privateDir(dir) {

  assert.equal(
    fs.realpathSync(dir),
    dir
  );

  const info = fs.lstatSync(dir);

  assert.ok(info.isDirectory());

  assert.equal(info.uid, process.getuid());

  assert.equal(info.mode & 0o077, 0);

}

function makeStore(dir, fault, trace) {

  privateDir(dir);

  const file = path.join(dir, "live_state.json");

  const pending =
    path.join(dir, ".live-state-pending.json");

  const fds = new Set();

  let removed = false;
  let injected = false;
  let durable = false;

  function allowed(p) {

    assert.equal(typeof p, "string");

    if (p === dir || p === file || p === pending) {
      return;
    }

    assert.equal(path.dirname(p), dir);

    assert.match(

      path.basename(p),

      /^\.live-state-(?:[a-f0-9-]{36}\.tmp|intent-[a-f0-9-]{36}-(?:OLD|NEW)\.json)$/

    );

  }

  function hit(point) {

    if (fault !== point || injected) return;

    injected = true;

    trace.push("EIO:" + point);

    throw Object.assign(

      new Error("SYNTHETIC_STORAGE_EIO"),

      { code: "EIO" }

    );

  }

  function validFd(fd) {

    assert.ok(
      fds.has(fd),
      "FOREIGN_FILE_DESCRIPTOR"
    );

  }

  const cap = Object.freeze({

    constants: fs.constants,

    realpathSync(p) {

      allowed(p);
      return fs.realpathSync(p);

    },

    lstatSync(p) {

      allowed(p);
      return fs.lstatSync(p);

    },

    openSync(p, flags, mode) {

      allowed(p);

      if (flags === "wx") {

        assert.ok(

          p === pending ||
          /^\.live-state-[a-f0-9-]{36}\.tmp$/
            .test(path.basename(p))

        );

        assert.equal(mode, 0o600);

      } else {

        assert.equal(

          flags,

          fs.constants.O_RDONLY |
          fs.constants.O_NOFOLLOW |
          (
            p === dir
              ? fs.constants.O_DIRECTORY
              : fs.constants.O_NONBLOCK
          )

        );

      }

      const fd = fs.openSync(p, flags, mode);

      fds.add(fd);

      return fd;

    },

    fstatSync(fd) {

      validFd(fd);
      return fs.fstatSync(fd);

    },

    readFileSync(fd) {

      validFd(fd);
      return fs.readFileSync(fd);

    },

    writeFileSync(fd, bytes) {

      validFd(fd);

      trace.push("write");

      fs.writeFileSync(fd, bytes);

    },

    fsyncSync(fd) {

      validFd(fd);

      fs.fsyncSync(fd);

      if (
        removed &&
        fs.fstatSync(fd).isDirectory()
      ) {

        durable = true;

        trace.push("archive-finalized");

      }

    },

    closeSync(fd) {

      validFd(fd);

      fs.closeSync(fd);

      fds.delete(fd);

    },

    renameSync(a, b) {

      allowed(a);
      allowed(b);

      assert.equal(b, file);

      assert.match(
        path.basename(a),
        /^\.live-state-[a-f0-9-]{36}\.tmp$/
      );

      hit("before-state-rename");

      fs.renameSync(a, b);

      trace.push("state-renamed");

    },

    linkSync(a, b) {

      allowed(a);
      allowed(b);

      assert.equal(a, pending);

      assert.match(
        path.basename(b),
        /^\.live-state-intent-[a-f0-9-]{36}-(OLD|NEW)\.json$/
      );

      hit("before-archive-link");

      fs.linkSync(a, b);

      trace.push("archive-linked");

    },

    unlinkSync(p) {

      allowed(p);

      assert.equal(p, pending);

      fs.unlinkSync(p);

      removed = true;

      trace.push("pending-unlinked");

      hit("after-pending-unlink");

    }

  });

  const store = createStore({
    fs: cap,
    path,
    crypto,
    dir
  });

  return {

    store,

    file,

    pending,

    durable: () => durable,

    assertClosed() {

      assert.equal(fds.size, 0);

    }

  };

}

/* ==========================================
   ACTUAL LOOPBACK SOCKET.IO

   Synthetic trusted identity.
   No SQL account queries.
========================================== */

async function connect(io, port) {

  const { io: clientIo } =
    require("socket.io-client");

  let serverSocket;

  const onConnection = socket => {

    serverSocket = socket;

    socket.on("lab:barrier", ack => {
      ack(true);
    });

  };

  io.once("connection", onConnection);

  const client = clientIo(

    `http://127.0.0.1:${port}`,

    {

      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
      timeout: 4000,
      autoConnect: false

    }

  );

  try {

    await new Promise((resolve, reject) => {

      const timer = setTimeout(
        () => reject(new Error("CONNECT_TIMEOUT")),
        5000
      );

      client.once("connect", () => {

        clearTimeout(timer);
        resolve();

      });

      client.once("connect_error", error => {

        clearTimeout(timer);
        reject(error);

      });

      client.connect();

    });

    assert.ok(serverSocket);

    return { client, serverSocket };

  } catch (error) {

    client.disconnect();

    io.off("connection", onConnection);

    throw error;

  }

}

async function barrier(client) {

  assert.equal(

    await client.timeout(4000)
      .emitWithAck("lab:barrier"),

    true

  );

}

/* ==========================================
   SYNTHETIC ROOM CONTROLLER
========================================== */

async function runCase(name, options, test) {

  phase = name;

  assert.ok(!checks.includes(name));

  const dir = path.join(
    temp,
    "case-" + (checks.length + 1)
  );

  fs.mkdirSync(dir, { mode: 0o700 });

  const trace = [];
  const events = [];
  const delayedDeletes = [];

  const roomId = "lab-room";
  const ownerUid = "lab-host";
  const viewerUid = "lab-viewer";
  const start = 1700000000000;

  const old = encode({

    [roomId]: {
      ownerUid,
      liveStartTs: start
    },

    sentinel: {
      preserve: true
    }

  });

  const next = encode({
    sentinel: {
      preserve: true
    }
  });

  const file =
    path.join(dir, "live_state.json");

  fs.writeFileSync(
    file,
    old,
    { mode: 0o600, flag: "wx" }
  );

  const storage = makeStore(
    dir,
    options.fault,
    trace
  );

  const store = storage.store;

  const initialRevision =
    store.loadLiveState().revision;

  assert.equal(initialRevision, sha(old));

  const room = {

    ownerUid,

    hostProfile: {
      uid: ownerUid,
      name: "Lab Host"
    },

    liveStartTs: start,
    lspLifecycleClosing: false,

    broadcasterId: null,

    releaseTimer: null,
    pendingRelease: false,
    streamReady: true,

    viewers: new Set(),
    viewerProfiles: new Map(),

    giftTotal: 100,
    giftByUser: new Map([
      ["lab-donor", 100]
    ])

  };

  const rooms = new Map([[roomId, room]]);

  const admissions = new Map([

    [
      roomId,

      Object.freeze({

        room,
        ownerUid,
        liveStartTs: start,
        revision: initialRevision

      })

    ]

  ]);

  const { Server } = require("socket.io");

  const server = http.createServer();

  const io = new Server(server, {

    serveClient: false,

    transports: ["websocket"]

  });

  const clients = [];

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(0, "127.0.0.1", resolve);

    });

    const address = server.address();

    assert.equal(address.address, "127.0.0.1");

    const host = await connect(io, address.port);
    clients.push(host.client);

    const viewer = await connect(io, address.port);
    clients.push(viewer.client);

    const identities = new Map([

      [host.serverSocket, { uid: ownerUid }],

      [viewer.serverSocket, { uid: viewerUid }]

    ]);

    for (const [connection, uid, role] of [

      [host, ownerUid, "broadcaster"],

      [viewer, viewerUid, "viewer"]

    ]) {

      Object.assign(connection.serverSocket.data, {

        uid,

        authenticated: true,

        accountRole: "user",

        role,

        roomId

      });

      connection.serverSocket.role = role;

      await connection.serverSocket.join(roomId);

      for (const event of [

        "room-closed",

        "live-ended-stats",

        "sfu:chat:live-state",

        "room-error"

      ]) {

        connection.client.on(event, payload => {

          events.push({
            uid,
            event,
            payload
          });

        });

      }

    }

    room.broadcasterId = host.serverSocket.id;

    room.viewers.add(viewer.serverSocket.id);

    room.viewerProfiles.set(viewerUid, {
      socketId: viewer.serverSocket.id
    });

    const pk = Object.freeze({ synthetic: true });

    const pkMatches = new Map([[roomId, pk]]);

    function effect(name) {

      trace.push("effect:" + name);

      assert.ok(
        storage.durable(),
        "SIDE_EFFECT_BEFORE_DURABLE_PERSISTENCE"
      );

      assert.deepEqual(
        fs.readFileSync(file),
        next
      );

      if (options.failEffect === name) {

        throw Object.assign(

          new Error("LAB_SIDE_EFFECT_FAILURE"),

          { code: "LAB_SIDE_EFFECT_FAILURE" }

        );

      }

    }

    function register(connection) {

      const deps = {

        socket: connection.serverSocket,

        io,

        rooms,

        lspCloseStore: store,

        lspCloseAdmissions: admissions,

        lspLife: { state: "ready" },

        LSP_MAINTENANCE: false,

        lspDeletionRunning: false,

        lspDeletionTombstones: new Set(),

        lspSqlAuthMutationPending: new Set(),

        lspSqlAccountReady: () => true,

        lspSocialRuntimeReady: () => true,

        securityAuth: {

          getSocketIdentity(socket) {

            return identities.get(socket) || null;

          }

        },

        pkMatches,

        pkFinish(match, reason) {

          assert.equal(match, pk);

          assert.equal(reason, "host_stopped");

          effect("pk");

        },

        pkClearInvitesFor(id) {

          assert.equal(id, roomId);

          effect("pk-invites");

        },

        clearSfuVoiceRoom(id) {

          assert.equal(id, roomId);

          effect("voice");

        },

        pushNotify(uid, payload) {

          assert.equal(uid, ownerUid);

          assert.equal(payload.type, "system");

          effect("notification");

        },

        emitLobbyUpdate() {

          effect("lobby");

        },

        clearTimeout(timer) {

          effect("clear-timer");

          clearTimeout(timer);

        },

        setTimeout(callback, delay) {

          assert.equal(delay, 1000);

          effect("schedule-delete");

          delayedDeletes.push(callback);

          return { synthetic: true };

        }

      };

      const compile = vm.compileFunction(

        captured.stop,

        Object.keys(deps)

      );

      const closeRoom =
        compile(...Object.values(deps));

      assert.equal(typeof closeRoom, "function");

      assert.equal(

        connection.serverSocket
          .listeners("live-stop").length,

        1

      );

      return closeRoom;

    }

    const closeRoom = register(host);

    register(viewer);

    async function flush() {

      await barrier(host.client);

      await barrier(viewer.client);

    }

    async function stop(connection = host) {

      connection.client.emit(
        "live-stop",
        { roomId }
      );

      await barrier(connection.client);

      await flush();

    }

    function eventCount(event) {

      return events.filter(
        item => item.event === event
      ).length;

    }

    function assertBlocked(code) {

      assert.equal(
        room.lspLifecycleClosing,
        true
      );

      assert.equal(
        room.lspCloseFailure?.code,
        code
      );

      assert.equal(rooms.get(roomId), room);

      assert.equal(delayedDeletes.length, 0);

      assert.equal(
        room.liveStartTs,
        start
      );

      assert.equal(
        room.broadcasterId,
        host.serverSocket.id
      );

      assert.ok(
        host.serverSocket.rooms.has(roomId)
      );

      assert.ok(
        viewer.serverSocket.rooms.has(roomId)
      );

      assert.equal(eventCount("room-closed"), 0);

      assert.equal(
        eventCount("live-ended-stats"),
        0
      );

      assert.ok(

        !trace.some(
          value => value.startsWith("effect:")
        )

      );

    }

    await test({

      dir,

      trace,
      events,

      store,
      storage,

      file,
      old,
      next,

      roomId,
      room,
      rooms,

      admissions,

      host,
      viewer,
      io,

      closeRoom,
      stop,
      flush,

      eventCount,

      assertBlocked,

      delayedDeletes

    });

    storage.assertClosed();

    checks.push(name);

    console.log(
      "[5B.3B.1]",
      name,
      "PASS"
    );

  } finally {

    for (const client of clients) {
      client.disconnect();
    }

    await new Promise(resolve => {
      io.close(resolve);
    });

  }

}

/* ==========================================
   OUTCOME EVIDENCE HELPERS
========================================== */

function verifyUnknown(c, outcome) {

  c.assertBlocked("LIVE_STATE_OUTCOME_UNKNOWN");

  const failure = c.room.lspCloseFailure;

  assert.match(
    failure.operationId,
    /^[a-f0-9-]{36}$/
  );

  assert.equal(failure.oldRevision, sha(c.old));

  assert.equal(failure.nextRevision, sha(c.next));

  assert.equal(c.store.needsReconciliation(), true);

  const bytes = outcome === "OLD"
    ? c.old
    : c.next;

  assert.deepEqual(
    fs.readFileSync(c.file),
    bytes
  );

  return failure;

}

function noReplay(c, from) {

  assert.ok(

    !c.trace.slice(from).some(
      value =>

        value === "write" ||
        value === "state-renamed" ||
        value.startsWith("effect:")

    )

  );

}

/* ==========================================
   ACTUAL RUNTIME SUITE
========================================== */

async function suite() {

  /* 01 - Normal close and membership cleanup */

  await runCase(

    "DURABLE_CLOSE_AND_MEMBERSHIP_CLEANUP",

    {},

    async c => {

      await c.stop();

      assert.equal(c.room.lspLifecycleClosing, true);

      const proof = c.room.lspClosePersistenceProof;

      assert.ok(proof);

      assert.equal(proof.oldRevision, sha(c.old));

      assert.equal(proof.revision, sha(c.next));

      assert.match(
        proof.operationId,
        /^[a-f0-9-]{36}$/
      );

      assert.equal(c.store.needsReconciliation(), false);

      assert.deepEqual(

        fs.readFileSync(c.file),

        c.next

      );

      assert.equal(
        c.eventCount("room-closed"),
        2
      );

      assert.equal(
        c.eventCount("live-ended-stats"),
        1
      );

      assert.equal(c.room.viewers.size, 0);

      assert.equal(
        c.io.sockets.adapter.rooms.has(c.roomId),
        false
      );

      for (const connection of [c.host, c.viewer]) {

        assert.equal(

          connection.serverSocket.data.roomId,

          undefined

        );

        assert.equal(
          connection.serverSocket.data.role,
          "user"
        );

        assert.equal(
          connection.serverSocket.rooms.has(c.roomId),
          false
        );

      }

      const durableAt =
        c.trace.indexOf("archive-finalized");

      const firstEffect = c.trace.findIndex(
        value => value.startsWith("effect:")
      );

      assert.ok(durableAt >= 0);

      assert.ok(firstEffect > durableAt);

      assert.equal(c.delayedDeletes.length, 1);

      const trace = [...c.trace];

      await c.stop();

      assert.deepEqual(c.trace, trace);

      c.delayedDeletes[0]();

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

    }

  );

  /* 02 - Stale delayed delete */

  await runCase(

    "STALE_DELETE_CANNOT_REMOVE_NEW_GENERATION",

    {},

    async c => {

      await c.stop();

      assert.ok(c.room.lspClosePersistenceProof);

      assert.equal(c.delayedDeletes.length, 1);

      const replacement = {

        ownerUid: "lab-new-host",

        lspLifecycleClosing: true

      };

      c.rooms.set(c.roomId, replacement);

      c.delayedDeletes[0]();

      assert.equal(
        c.rooms.get(c.roomId),
        replacement
      );

    }

  );

  /* 03 - Direct close boundary */

  await runCase(

    "DIRECT_CLOSE_PERSISTENCE_ORDER",

    {},

    async c => {

      assert.equal(

        c.closeRoom(c.roomId, "admin_closed"),

        true

      );

      await c.flush();

      assert.ok(c.room.lspClosePersistenceProof);

      assert.equal(
        c.eventCount("room-closed"),
        2
      );

      assert.equal(
        c.trace.includes("effect:pk"),
        false
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        c.next
      );

    }

  );

  /* 04 - Unauthorized actual Socket.IO request */

  await runCase(

    "UNAUTHORIZED_STOP_NO_STORAGE_MUTATION",

    {},

    async c => {

      await c.stop(c.viewer);

      assert.equal(
        c.room.lspLifecycleClosing,
        false
      );

      assert.deepEqual(c.trace, []);

      assert.equal(c.eventCount("room-error"), 1);

      assert.equal(

        c.events.find(
          item => item.event === "room-error"
        ).payload.reason,

        "unauthorized_host"

      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        c.old
      );

    }

  );

  /* 05 - Missing admission */

  await runCase(

    "MISSING_GENERATION_ADMISSION",

    {},

    async c => {

      c.admissions.delete(c.roomId);

      await c.stop();

      c.assertBlocked(
        "LIVE_CLOSE_GENERATION_UNVERIFIED"
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        c.old
      );

    }

  );

  /* 06 - Admission from a stale room object */

  await runCase(

    "STALE_GENERATION_ADMISSION",

    {},

    async c => {

      const admission =
        c.admissions.get(c.roomId);

      c.admissions.set(c.roomId, {

        ...admission,

        room: { ...c.room }

      });

      await c.stop();

      c.assertBlocked(
        "LIVE_CLOSE_GENERATION_UNVERIFIED"
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        c.old
      );

    }

  );

  /* 07 - Persisted generation mismatch */

  await runCase(

    "PERSISTED_GENERATION_MISMATCH",

    {},

    async c => {

      const state = JSON.parse(c.old);

      state[c.roomId].liveStartTs++;

      const bytes = encode(state);

      fs.writeFileSync(c.file, bytes);

      c.admissions.set(c.roomId, {

        ...c.admissions.get(c.roomId),

        revision: sha(bytes)

      });

      await c.stop();

      c.assertBlocked(
        "LIVE_CLOSE_GENERATION_MISMATCH"
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        bytes
      );

    }

  );

  /* 08 - Revision conflict */

  await runCase(

    "REVISION_CONFLICT_NO_DELETE",

    {},

    async c => {

      const state = JSON.parse(c.old);

      state.sentinel.revisionChange = true;

      const bytes = encode(state);

      fs.writeFileSync(c.file, bytes);

      await c.stop();

      c.assertBlocked(
        "LIVE_STATE_REVISION_CONFLICT"
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        bytes
      );

    }

  );

  /* 09 - Unverified absence */

  await runCase(

    "UNVERIFIED_ABSENCE_FAIL_CLOSED",

    {},

    async c => {

      fs.writeFileSync(c.file, c.next);

      c.admissions.set(c.roomId, {

        ...c.admissions.get(c.roomId),

        revision: sha(c.next)

      });

      await c.stop();

      c.assertBlocked(
        "LIVE_CLOSE_ABSENCE_UNVERIFIED"
      );

      assert.deepEqual(
        fs.readFileSync(c.file),
        c.next
      );

    }

  );

  /* 10 - Malformed state */

  await runCase(

    "MALFORMED_STORAGE_FAIL_CLOSED",

    {},

    async c => {

      const bytes = Buffer.from("{");

      fs.writeFileSync(c.file, bytes);

      await c.stop();

      c.assertBlocked("SyntaxError");

      assert.deepEqual(
        fs.readFileSync(c.file),
        bytes
      );

    }

  );

  /* 11-12 - Unknown OLD and NEW outcomes */

  for (const [outcome, fault] of [

    ["OLD", "before-state-rename"],

    ["NEW", "before-archive-link"]

  ]) {

    await runCase(

      "UNKNOWN_" + outcome +
        "_EXPLICIT_RECONCILIATION",

      { fault },

      async c => {

        await c.stop();

        const failure =
          verifyUnknown(c, outcome);

        const before = c.trace.length;

        await c.stop();

        assert.equal(c.trace.length, before);

        const pending =
          c.store.inspectPending();

        assert.equal(pending.status, outcome);

        assert.equal(

          pending.intent.id,

          failure.operationId

        );

        assert.equal(

          pending.intent.roomId,

          c.roomId

        );

        assert.throws(

          () => c.store.reconcilePending(

            crypto.randomUUID(),

            pending.observedRevision

          ),

          {

            code: "LIVE_STATE_INVALID_RECONCILIATION"

          }

        );

        const proof = c.store.reconcilePending(

          failure.operationId,

          pending.observedRevision

        );

        assert.equal(

          proof.status,

          "RECONCILED_" + outcome

        );

        assert.equal(

          c.store.needsReconciliation(),

          false

        );

        noReplay(c, before);

        /*
         * Storage has been reconciled.
         * Room-level continuation remains fenced.
         */

        c.assertBlocked("LIVE_STATE_OUTCOME_UNKNOWN");

        assert.equal(

          fs.existsSync(c.storage.pending),

          false

        );

        assert.ok(

          fs.existsSync(

            path.join(

              c.dir,

              `.live-state-intent-${failure.operationId}-${outcome}.json`

            )

          )

        );

        assert.deepEqual(

          fs.readFileSync(c.file),

          outcome === "OLD" ? c.old : c.next

        );

      }

    );

  }

  /* 13 - Archived outcome, pending already removed */

  await runCase(

    "UNKNOWN_ARCHIVED_NEW_RETAINS_ROOM_FENCE",

    { fault: "after-pending-unlink" },

    async c => {

      await c.stop();

      const failure = verifyUnknown(c, "NEW");

      assert.equal(
        fs.existsSync(c.storage.pending),
        false
      );

      const before = c.trace.length;

      assert.throws(

        () => c.store.confirmArchived(

          failure.operationId,

          failure.oldRevision

        ),

        {
          code: "LIVE_STATE_RECONCILIATION_CONFLICT"
        }

      );

      const proof = c.store.confirmArchived(

        failure.operationId,

        failure.nextRevision

      );

      assert.deepEqual(proof, {

        status: "RECONCILED_ARCHIVED_NEW",

        revision: sha(c.next),

        operationId: failure.operationId

      });

      assert.equal(
        c.store.needsReconciliation(),
        true
      );

      noReplay(c, before);

      c.assertBlocked(
        "LIVE_STATE_OUTCOME_UNKNOWN"
      );

    }

  );

  /* 14 - Side effect fails after persistence */

  await runCase(

    "POST_PERSISTENCE_SIDE_EFFECT_FAILURE",

    { failEffect: "pk" },

    async c => {

      await c.stop();

      assert.equal(

        c.room.lspCloseFailure?.code,

        "LAB_SIDE_EFFECT_FAILURE"

      );

      const proof = c.room.lspClosePersistenceProof;

      assert.ok(proof);

      assert.equal(

        c.room.lspCloseFailure.operationId,

        proof.operationId

      );

      assert.deepEqual(

        fs.readFileSync(c.file),

        c.next

      );

      assert.equal(
        c.rooms.get(c.roomId),
        c.room
      );

      assert.equal(
        c.room.lspLifecycleClosing,
        true
      );

      assert.equal(
        c.delayedDeletes.length,
        0
      );

      assert.equal(
        c.eventCount("room-closed"),
        0
      );

      const before = [...c.trace];

      await c.stop();

      assert.deepEqual(c.trace, before);

    }

  );

}

/* ==========================================
   MAIN CONTROLLER
========================================== */

async function main() {

  gate();

  prepareSources();

  phase = "PRIVATE_TEMP_STORAGE";

  temp = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-close-v3-"

    )

  );

  privateDir(temp);

  await suite();

  assert.equal(checks.length, 14);

  phase = "CLEANUP";

  /*
   * Remove only successful synthetic fixtures.
   * Retain all evidence on failure.
   */

  fs.rmSync(temp, { recursive: true });

  temp = null;

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_CLOSE_PERSISTENCE_ISOLATION",

    passed: checks.length,

    expected: 14,

    newIntegrationChecks: checks.length,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain: false,

    generatedProgramSha256: PIN.stop,

    combinedProgramSha256: PIN.combined,

    fullProgramFingerprintLocked: true,

    actualStorageRuntimeExecuted: true,

    actualSocketTransport: true,

    actualMembershipCleanup: true,

    directCloseBoundaryVerified: true,

    actualAdminHttpRouteVerified: false,

    actualJoinCandidateExecuted: false,

    syntheticIdentityProvider: true,

    syntheticGenerationAdmission: true,

    actualSqlAccountProvider: false,

    actualNotificationWriter: false,

    actualPkSettlement: false,

    actualLiveKitCleanup: false,

    persistenceBeforeSideEffects: true,

    storageOutcomeReconciliationVerified: true,

    roomLifecycleReconciliationCompleted: false,

    unknownOutcomeRoomFenceRetained: true,

    automaticReplay: false,

    temporaryStorageRemoved: true,

    databaseConnections: 0,

    newBusinessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

}

main().catch(error => {

  console.error(

    "[5B.3B.1 FAIL]",

    phase,

    error.stack || error.message

  );

  if (temp) {

    console.error(

      "[SYNTHETIC EVIDENCE RETAINED]",

      temp

    );

  }

  process.exitCode = 1;

});
