const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

const read = p => fs.readFileSync(p, "utf8");

const server = read("server.js");
const shared = read("public/chat-global.js");
const push = read("public/push-init.js");

const quiet = {
  log() {},
  warn() {},
  error() {},
  debug() {}
};

function section(src, first, last) {
  const a = src.indexOf(first);
  const b = src.indexOf(last, a + first.length);

  assert.ok(
    a >= 0 && b > a,
    "Missing section: " + first
  );

  return src.slice(a, b);
}

let total = 0;
let passed = 0;

async function check(name, fn) {
  total++;

  try {
    await fn();

    passed++;
    console.log("[PASS]", name);

  } catch (error) {

    console.error("[FAIL]", name, error.message);
    process.exitCode = 1;

  }
}

/* ==========================================
   MOCK EVENT EMITTER
========================================== */

function emitter(obj = {}) {
  const handlers = new Map();

  let count = 0;

  obj.on = obj.addEventListener = (name, fn, opts) => {
    count++;

    const list = handlers.get(name) || [];

    list.push({
      fn,
      once: !!opts?.once
    });

    handlers.set(name, list);

    return obj;
  };

  obj.fire = (name, ...args) => {
    const list = (handlers.get(name) || []).slice();

    for (const item of list) {

      if (item.once) {
        handlers.set(
          name,
          (handlers.get(name) || [])
            .filter(x => x !== item)
        );
      }

      item.fn(...args);
    }
  };

  obj.listenerCount = () => count;

  return obj;
}

/* ==========================================
   SHARED SOCKET HARNESS
========================================== */

function socketLab(uid = "Test01") {
  let creates = 0;
  let connects = 0;
  let disconnects = 0;

  const sent = [];

  const socket = emitter({

    connected: false,
    active: false,
    id: undefined,

    emit(name, ...args) {
      sent.push([name, ...args]);
    },

    connect() {
      connects++;
      this.active = true;
      return this;
    },

    disconnect() {
      disconnects++;

      const was = this.connected;

      this.connected = false;
      this.active = false;
      this.id = undefined;

      if (was) {
        this.fire(
          "disconnect",
          "io client disconnect"
        );
      }

      return this;
    }

  });

  const window = emitter();

  const document = emitter({
    readyState: "loading",
    visibilityState: "visible"
  });

  const ctx = vm.createContext({

    window,
    document,
    console: quiet,

    localStorage: {
      getItem: () => JSON.stringify({ uid })
    },

    io(options) {
      creates++;

      assert.equal(options.autoConnect, false);

      return socket;
    },

    setTimeout(fn) {
      fn();
      return 1;
    },

    clearTimeout() {}

  });

  const code = section(
    shared,
    "function getChatKey(",
    'socket.on("offline-messages"'
  ) + "\n})();";

  const run = () => vm.runInContext(code, ctx);

  run();

  return {

    run,
    window,
    document,
    socket,
    sent,

    counts: () => [
      creates,
      connects,
      disconnects
    ],

    ready() {
      document.readyState = "interactive";
      document.fire("DOMContentLoaded");
    },

    online(id = "s1") {
      socket.active = true;
      socket.connected = true;
      socket.id = id;

      socket.fire("connect");
    },

    auths: () => sent.filter(
      x =>
        x[0] === "auth-login" ||
        x[0] === "socket-login"
    )

  };
}

/* ==========================================
   PUSH SERVER API HARNESS
========================================== */

const GET = "/api/push-current-account";
const POST = "/api/push-subscribe";
const UNSUB = "/api/push-unsubscribe";

function apiLab() {

  const pushSubs = new Map();
  const routes = new Map();

  const requireAuth = () => {};

  const register = (path, ...args) => {

    assert.equal(
      args[0],
      requireAuth,
      "Missing authentication middleware: " + path
    );

    routes.set(path, args.at(-1));
  };

  vm.runInNewContext(

    section(
      server,
      "function lspPushBindingFingerprint(",
      "// ♻️ RESTORE LIVE ROOMS"
    ),

    {
      pushSubs,
      crypto,
      require,

      console: quiet,

      app: {
        get: register,
        post: register
      },

      securityAuth: { requireAuth }
    }

  );

  function call(path, uid, body = {}) {

    let data;
    let status = 200;

    const headers = {};

    assert.ok(
      routes.has(path),
      "Missing route: " + path
    );

    routes.get(path)(

      { auth: { uid }, body },

      {
        setHeader(k, v) {
          headers[k.toLowerCase()] = v;
        },

        status(n) {
          status = n;
          return this;
        },

        json(value) {
          data = value;
          return this;
        }
      }

    );

    assert.ok(data, "No API response");

    return {
      data,
      status,
      headers
    };
  }

  return { pushSubs, call };
}

const sub = {

  endpoint: "https://push.example.invalid/device1",

  expirationTime: null,

  keys: {
    p256dh: "test-public-key",
    auth: "test-auth-key"
  }

};

const registerSub = (a, uid, s = sub) =>
  a.call(POST, uid, { sub: s });

const bindings = (a, uid) =>
  a.call(GET, uid).data.pushBindings;

/* ==========================================
   PUSH BROWSER HARNESS
========================================== */

function browserLab(api, opts = {}) {

  let uid = opts.uid || "Test01";
  let session = opts.session || uid;

  const requests = [];
  const intervals = [];

  const window = emitter({

    PushManager: function () {},

    Notification: {
      permission: "granted"
    },

    crypto: opts.noCrypto
      ? undefined
      : {
          subtle: {
            async digest(...args) {

              if (opts.switchDuringHash) {
                uid = "Test02";
              }

              return crypto.webcrypto.subtle.digest(
                ...args
              );
            }
          }
        }

  });

  const document = emitter({
    visibilityState: "visible"
  });

  const reg = {

    pushManager: {

      async getSubscription() {
        return {
          toJSON: () => sub
        };
      }

    }

  };

  const ctx = vm.createContext({

    window,
    document,
    console: quiet,
    TextEncoder,

    Notification: window.Notification,

    navigator: {
      serviceWorker: {

        getRegistration: async () => reg,

        ready: Promise.resolve(reg)

      }
    },

    localStorage: {
      getItem: () => JSON.stringify({ uid })
    },

    async fetch(path, options = {}) {

      requests.push(path);

      const response = api.call(

        path,
        session,
        JSON.parse(options.body || "{}")

      );

      return {
        ok: response.status < 400,
        json: async () => response.data
      };
    },

    setInterval(fn, ms) {
      intervals.push({ fn, ms });
      return 1;
    },

    clearInterval() {},

    setTimeout(fn) {
      fn();
      return 1;
    },

    clearTimeout() {}

  });

  const run = () => vm.runInContext(push, ctx);

  run();

  return {

    window,
    document,
    run,
    intervals,
    requests,

    sync: () => window.LSPPush.sync(),

    posts: () =>
      requests.filter(x => x === POST).length

  };
}

/* ==========================================
   START INTEGRATION TESTS
========================================== */

(async () => {

  /* ===== SHARED SOCKET ===== */

  await check("SOCKET_DEFER_START", () => {

    const s = socketLab();

    assert.equal(s.counts()[1], 0);

    s.ready();

    assert.equal(s.counts()[1], 1);

  });

  await check("SOCKET_DUPLICATE_SCRIPT", () => {

    const s = socketLab();

    const n =
      s.window.listenerCount() +
      s.document.listenerCount() +
      s.socket.listenerCount();

    s.run();
    s.ready();

    assert.equal(s.counts()[0], 1);
    assert.equal(s.counts()[1], 1);

    assert.equal(
      s.window.listenerCount() +
      s.document.listenerCount() +
      s.socket.listenerCount(),
      n
    );

  });

  await check("SOCKET_ONE_AUTH_PER_CONNECTION", () => {

    const s = socketLab();

    s.ready();

    s.online();
    s.online();

    assert.equal(s.auths().length, 1);
    assert.equal(s.auths()[0][0], "auth-login");
    assert.equal(s.auths()[0].length, 1);

  });

  await check("SOCKET_RECONNECT_AUTH", () => {

    const s = socketLab();

    s.ready();
    s.online();

    s.socket.disconnect();
    s.online();

    assert.equal(s.auths().length, 2);

  });

  await check("SOCKET_PAGEHIDE_PAGESHOW", () => {

    const s = socketLab();

    s.ready();
    s.online();

    s.window.fire("pagehide");

    assert.equal(s.counts()[2], 1);

    s.document.fire("visibilitychange");

    assert.equal(s.counts()[1], 1);

    s.window.fire(
      "pageshow",
      { persisted: true }
    );

    assert.equal(s.counts()[1], 2);

  });

  await check("SOCKET_ACTIVE_CONNECTION_GUARD", () => {

    const s = socketLab();

    s.ready();

    s.document.fire("visibilitychange");
    s.window.fire("pageshow");

    assert.equal(s.counts()[1], 1);

  });

  await check("SOCKET_NO_UID_NO_CONNECTION", () => {

    const s = socketLab("");

    s.ready();

    assert.deepEqual(
      s.counts(),
      [0, 0, 0]
    );

  });


  /* ===== PUSH SERVER ===== */

  await check("PUSH_FIRST_REGISTRATION", () => {

    const a = apiLab();

    assert.equal(
      registerSub(a, "Test01").data.ok,
      true
    );

    assert.equal(
      bindings(a, "Test01").length,
      1
    );

    assert.match(
      bindings(a, "Test01")[0],
      /^[a-f0-9]{64}$/
    );

    assert.equal(
      a.call(GET, "Test01").headers["cache-control"],
      "no-store"
    );

  });

  await check("PUSH_DUPLICATE_NO_MUTATION", () => {

    const a = apiLab();

    registerSub(a, "Test01");

    const before = a.pushSubs.get("Test01");

    assert.equal(
      registerSub(a, "Test01").data.reused,
      true
    );

    assert.equal(
      a.pushSubs.get("Test01"),
      before
    );

  });

  await check("PUSH_ACCOUNT_SWITCH", () => {

    const a = apiLab();

    registerSub(a, "Test01");
    registerSub(a, "Test02");

    assert.equal(bindings(a, "Test01").length, 0);
    assert.equal(bindings(a, "Test02").length, 1);

  });

  await check("PUSH_KEY_ROTATION", () => {

    const a = apiLab();

    registerSub(a, "Test01");

    const before = bindings(a, "Test01")[0];

    registerSub(a, "Test01", {

      ...sub,

      keys: {
        ...sub.keys,
        auth: "new"
      }

    });

    assert.equal(bindings(a, "Test01").length, 1);

    assert.notEqual(
      bindings(a, "Test01")[0],
      before
    );

  });

  await check("PUSH_DUPLICATE_OWNER_REPAIR", () => {

    const a = apiLab();

    a.pushSubs.set("Test01", [sub]);
    a.pushSubs.set("Test02", [sub]);

    assert.equal(bindings(a, "Test01").length, 0);

    registerSub(a, "Test01");

    assert.equal(bindings(a, "Test01").length, 1);
    assert.equal(bindings(a, "Test02").length, 0);

  });

  await check("PUSH_INVALID_KEYS_REJECTED", () => {

    const a = apiLab();

    const result = registerSub(a, "Test01", {

      ...sub,

      keys: {
        p256dh: {},
        auth: "x"
      }

    });

    assert.equal(result.status, 400);
    assert.equal(a.pushSubs.size, 0);

  });

  await check("PUSH_UNSUBSCRIBE_OWNER_ONLY", () => {

    const a = apiLab();

    registerSub(a, "Test01");

    a.call(UNSUB, "Test02", {
      endpoint: sub.endpoint
    });

    assert.equal(bindings(a, "Test01").length, 1);

    a.call(UNSUB, "Test01", {
      endpoint: sub.endpoint
    });

    assert.equal(bindings(a, "Test01").length, 0);

  });


  /* ===== PUSH BROWSER ===== */

  await check("BROWSER_FIRST_SYNC", async () => {

    const a = apiLab();
    const b = browserLab(a);

    await b.sync();

    assert.equal(b.posts(), 1);
    assert.equal(bindings(a, "Test01").length, 1);

  });

  await check("BROWSER_MATCHING_HASH_SKIPS_POST", async () => {

    const a = apiLab();

    registerSub(a, "Test01");

    const b = browserLab(a);

    await b.sync();

    assert.ok(b.requests.includes(GET));
    assert.equal(b.posts(), 0);

  });

  await check("BROWSER_NO_CRYPTO_FALLBACK", async () => {

    const a = apiLab();

    registerSub(a, "Test01");

    const b = browserLab(a, {
      noCrypto: true
    });

    await b.sync();

    assert.equal(b.posts(), 1);
    assert.equal(bindings(a, "Test01").length, 1);

  });

  await check("BROWSER_WRONG_SESSION_NO_POST", async () => {

    const a = apiLab();

    const b = browserLab(a, {
      session: "Test02"
    });

    await b.sync();

    assert.ok(b.requests.includes(GET));
    assert.equal(b.posts(), 0);

  });

  await check("BROWSER_SWITCH_DURING_HASH_NO_POST", async () => {

    const a = apiLab();

    const b = browserLab(a, {
      switchDuringHash: true
    });

    await b.sync();

    assert.ok(b.requests.includes(GET));
    assert.equal(b.posts(), 0);

  });

  await check("BROWSER_DUPLICATE_SCRIPT", async () => {

    const a = apiLab();
    const b = browserLab(a);

    await b.sync();

    const n = b.requests.length;
    const count = b.intervals.length;

    b.run();

    await Promise.resolve();

    assert.equal(b.requests.length, n);
    assert.equal(b.intervals.length, count);

  });

  await check("BROWSER_RESTART_HEARTBEAT_RECOVERY", async () => {

    const a = apiLab();
    const b = browserLab(a);

    await b.sync();

    const timer = b.intervals.find(
      x => x.ms === 300000
    );

    assert.ok(
      timer,
      "Missing 5-minute heartbeat"
    );

    // Simulated server restart.
    a.pushSubs.clear();

    timer.fn();

    await b.sync();

    assert.equal(b.posts(), 2);
    assert.equal(bindings(a, "Test01").length, 1);

  });


  /* ===== SOURCE CONFIGURATION ===== */

  await check("CLIENT_SHARED_SOCKET_REFERENCES", () => {

    for (const path of [
      "public/lobby.html",
      "public/messages.js",
      "public/social.js"
    ]) {

      assert.match(
        read(path),
        /window\.socket\s*\|\|\s*io\s*\(/,
        path
      );

    }

  });

  await check("SCRIPT_CACHE_VERSIONS", () => {

    for (const name of [
      "invest",
      "lobby",
      "messages",
      "profile",
      "social"
    ]) {

      assert.ok(
        read("public/" + name + ".html")
          .includes("/chat-global.js?v=20261207-v12f2"),
        name
      );

    }

    for (const name of [
      "blocked",
      "booth",
      "friends",
      "lobby",
      "market",
      "messages",
      "profile",
      "social",
      "topup",
      "withdraw",
      "lsp-admin-128995"
    ]) {

      assert.ok(
        read("public/" + name + ".html")
          .includes("/push-init.js?v=20261207-v12f3"),
        name
      );

    }

  });

  console.log(
    "TOTAL=" + passed + "/" + total
  );

})().catch(error => {

  console.error(error);
  process.exitCode = 1;

});