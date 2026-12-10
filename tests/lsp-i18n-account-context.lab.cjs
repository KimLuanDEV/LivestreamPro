
/* =====================================================
   LIVESTREAM PRO
   ACCOUNT CONTEXT FOUNDATION LAB V1.0
   TARGET CORE ENGINE: 1.0A.4
===================================================== */

"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");

const source = fs.readFileSync(
  path.join(ROOT, "public/lsp-i18n.js"),
  "utf8"
);

const en = JSON.parse(
  fs.readFileSync(
    path.join(ROOT, "public/locales/en.json"),
    "utf8"
  )
);

const vi = JSON.parse(
  fs.readFileSync(
    path.join(ROOT, "public/locales/vi.json"),
    "utf8"
  )
);

/* =====================================================
   LAB CONSTANTS
===================================================== */

const ACCOUNT_A = "sandbox-user-001";
const ACCOUNT_B = "sandbox-user-002";
const ACCOUNT_C = "sandbox-user-003";

const PROFILE_KEY = "user_profile";

const PREFIX = "lsp_language_v1:";

const KEY_A = PREFIX + ACCOUNT_A;
const KEY_B = PREFIX + ACCOUNT_B;
const KEY_C = PREFIX + ACCOUNT_C;
const KEY_GUEST = PREFIX + "guest";

const EVENT_CHANGING =
  "lsp:account-context-changing";

const EVENT_CHANGED =
  "lsp:account-context-changed";

const EVENT_LANGUAGE =
  "lsp:language-changed";

/* =====================================================
   ASYNC TEST HELPERS
===================================================== */

function deferred() {

  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {

    resolve = res;
    reject = rej;

  });

  return {
    promise,
    resolve,
    reject
  };

}

async function waitFor(
  predicate,
  label,
  timeout = 2000
) {

  const deadline = Date.now() + timeout;

  while (!predicate()) {

    if (Date.now() >= deadline) {

      throw new Error(
        "WAIT_TIMEOUT:" + label
      );

    }

    await new Promise(resolve =>
      setTimeout(resolve, 5)
    );

  }

}

/* =====================================================
   ACCOUNT CONTEXT TEST ENVIRONMENT
===================================================== */

function createEnvironment(options = {}) {

  const storage =
    options.storage || new Map();

  const packs =
    options.packs || { en, vi };

  const listeners = new Map();

  const events = [];

  const requests = [];

  const operations = [];

  const listenerErrors = [];

  const gates = new Map();

  const document = {

    documentElement: {
      lang: "en"
    },

    querySelectorAll() {
      return [];
    }

  };

  const window = {

    document,

    localStorage: {

      getItem(key) {

        return storage.get(
          String(key)
        ) ?? null;

      },

      setItem(key, value) {

        key = String(key);
        value = String(value);

        if (options.storageBlocked) {

          operations.push({
            method: "setItem",
            key,
            value,
            success: false
          });

          throw new Error(
            "STORAGE_BLOCKED"
          );

        }

        storage.set(key, value);

        operations.push({
          method: "setItem",
          key,
          value,
          success: true
        });

      },

      removeItem(key) {

        key = String(key);

        storage.delete(key);

        operations.push({
          method: "removeItem",
          key,
          success: true
        });

      },

      clear() {

        storage.clear();

        operations.push({
          method: "clear",
          success: true
        });

      }

    },

    async fetch(url) {

      const match = String(url).match(
        /^\/locales\/([^/]+)\.json\?/
      );

      if (!match) {

        throw new Error(
          "INVALID_DICTIONARY_URL"
        );

      }

      const language =
        decodeURIComponent(match[1]);

      requests.push({
        url: String(url),
        language
      });

      const gate = gates.get(language);

      if (gate) {

        await gate.promise;

      }

      const exists =
        Object.hasOwn(packs, language);

      return {

        ok: exists,

        status: exists ? 200 : 404,

        async json() {

          return packs[language];

        }

      };

    },

    addEventListener(type, handler) {

      if (!listeners.has(type)) {

        listeners.set(
          type,
          new Set()
        );

      }

      listeners.get(type).add(handler);

    },

    removeEventListener(type, handler) {

      listeners.get(type)?.delete(
        handler
      );

    },

    dispatchEvent(event) {

      events.push({

        type: event.type,

        detail: event.detail

          ? JSON.parse(
              JSON.stringify(event.detail)
            )

          : null

      });

      const handlers = [
        ...(listeners.get(event.type) || [])
      ];

      for (const handler of handlers) {

        try {

          handler.call(window, event);

        } catch (error) {

          listenerErrors.push({

            type: event.type,

            error: String(
              error?.message || error
            )

          });

        }

      }

      return true;

    },

    CustomEvent: class {

      constructor(type, options = {}) {

        this.type = type;

        this.detail =
          options.detail ?? null;

      }

    }

  };

  vm.runInNewContext(

    source,

    {
      window,
      console
    },

    {
      filename: "lsp-i18n.js"
    }

  );

  function setAccount(uid) {

    if (uid === null) {

      window.localStorage.removeItem(
        PROFILE_KEY
      );

      return;

    }

    window.localStorage.setItem(

      PROFILE_KEY,

      JSON.stringify({ uid })

    );

  }

  function holdDictionary(language) {

    if (gates.has(language)) {

      throw new Error(
        "DICTIONARY_ALREADY_HELD"
      );

    }

    const gate = deferred();

    gates.set(language, gate);

    return {

      release() {

        gates.delete(language);

        gate.resolve();

      },

      fail(error) {

        gates.delete(language);

        gate.reject(error);

      }

    };

  }

  function contextEvents() {

    return events.filter(event =>

      event.type === EVENT_CHANGING ||

      event.type === EVENT_CHANGED

    );

  }

  function languageEvents() {

    return events.filter(event =>

      event.type === EVENT_LANGUAGE

    );

  }

  function languageWrites() {

    return operations.filter(operation =>

      operation.method === "setItem" &&

      operation.key?.startsWith(PREFIX)

    );

  }

  function snapshot() {

    return JSON.stringify(

      [...storage.entries()].sort(
        ([a], [b]) => a.localeCompare(b)
      )

    );

  }

  return {

    api: window.LSPi18n,

    window,
    document,
    storage,
    packs,
    listeners,
    events,
    requests,
    operations,
    listenerErrors,

    setAccount,
    holdDictionary,
    contextEvents,
    languageEvents,
    languageWrites,
    snapshot

  };

}

/* =====================================================
   TEST RUNNER
===================================================== */

const tests = [];

function test(name, handler) {

  tests.push({
    name,
    handler
  });

}

/* =====================================================
   FOUNDATION TESTS
===================================================== */

test("CORE_ENGINE_VERSION", () => {

  const { api } = createEnvironment();

  assert.equal(
    api.version,
    "1.0A.4"
  );

});

test("PUBLIC_API_FROZEN", () => {

  const { api } = createEnvironment();

  assert.equal(
    Object.isFrozen(api),
    true
  );

});

test("ACCOUNT_CONTEXT_API_AVAILABLE", () => {

  const { api } = createEnvironment();

  assert.equal(
    typeof api.getAccountContext,
    "function"
  );

});

test("UNINITIALIZED_CONTEXT_VERSION_ZERO", () => {

  const { api } = createEnvironment();

  assert.equal(
    api.getAccountContext().version,
    0
  );

});

test("UNINITIALIZED_CONTEXT_NOT_READY", () => {

  const { api } = createEnvironment();

  assert.equal(
    api.getAccountContext().ready,
    false
  );

});

test("CONTEXT_REPORT_SHAPE", () => {

  const { api } = createEnvironment();

  assert.deepEqual(

    Object.keys(
      api.getAccountContext()
    ).sort(),

    ["ready", "version"]

  );

});

test("CONTEXT_REPORT_IS_DETACHED", () => {

  const { api } = createEnvironment();

  const report =
    api.getAccountContext();

  report.version = 999;

  report.ready = true;

  assert.equal(
    api.getAccountContext().version,
    0
  );

  assert.equal(
    api.getAccountContext().ready,
    false
  );

});

test("CONTEXT_READ_HAS_NO_SIDE_EFFECTS", () => {

  const env = createEnvironment();

  const before = env.snapshot();

  for (let i = 0; i < 50; i++) {

    env.api.getAccountContext();

  }

  assert.equal(env.snapshot(), before);

  assert.equal(env.requests.length, 0);

  assert.equal(env.operations.length, 0);

  assert.equal(env.events.length, 0);

  assert.equal(
    env.api.getAccountContext().version,
    0
  );

});

test("FIRST_GUEST_CONTEXT_INITIALIZATION", async () => {

  const env = createEnvironment();

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.api.getLanguage(),
    "en"
  );

});

test("FIRST_ACCOUNT_CONTEXT_INITIALIZATION", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.api.getLanguage(),
    "en"
  );

});

test("INITIALIZATION_DOES_NOT_PERSIST", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  assert.equal(
    env.storage.has(KEY_A),
    false
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

});

test("FIRST_CONTEXT_CHANGED_EVENT", async () => {

  const env = createEnvironment();

  await env.api.init();

  const events = env.contextEvents();

  assert.equal(events.length, 1);

  assert.equal(
    events[0].type,
    EVENT_CHANGED
  );

  assert.equal(
    events[0].detail.contextVersion,
    1
  );

  assert.equal(
    events[0].detail.ready,
    true
  );

  assert.equal(
    events[0].detail.language,
    "en"
  );

  assert.equal(
    events[0].detail.version,
    "1.0A.4"
  );

});

test("FIRST_CONTEXT_HAS_NO_CHANGING_EVENT", async () => {

  const env = createEnvironment();

  await env.api.init();

  assert.equal(

    env.events.filter(event =>

      event.type === EVENT_CHANGING

    ).length,

    0

  );

});

test("INITIAL_ENGLISH_HAS_NO_LANGUAGE_EVENT", async () => {

  const env = createEnvironment();

  await env.api.init();

  assert.equal(
    env.languageEvents().length,
    0
  );

});

test("INITIALIZATION_PENDING_CONTEXT_NOT_READY", async () => {

  const env = createEnvironment();

  const gate =
    env.holdDictionary("en");

  const task = env.api.init();

  try {

    await waitFor(

      () => env.requests.some(
        request => request.language === "en"
      ),

      "ENGLISH_REQUEST_STARTED"

    );

    assert.equal(
      env.api.getAccountContext().version,
      1
    );

    assert.equal(
      env.api.getAccountContext().ready,
      false
    );

    assert.equal(
      env.contextEvents().length,
      0
    );

  } finally {

    gate.release();

    await task;

  }

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

});

test("REPEATED_INIT_PRESERVES_CONTEXT_VERSION", async () => {

  const env = createEnvironment();

  await env.api.init();

  for (let i = 0; i < 20; i++) {

    const result = await env.api.init();

    assert.equal(result.ok, true);

    assert.equal(
      env.api.getAccountContext().version,
      1
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

  }

  assert.equal(
    env.contextEvents().length,
    1
  );

  assert.equal(
    env.requests.length,
    1
  );

});

test("SAME_ACCOUNT_LANGUAGE_CHANGE_PRESERVES_CONTEXT", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  const result =
    await env.api.setLanguage("vi");

  assert.equal(result.ok, true);

  assert.equal(result.persisted, true);

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.contextEvents().length,
    1
  );

  assert.equal(
    env.languageEvents().length,
    1
  );

  assert.equal(
    env.storage.get(KEY_A),
    "vi"
  );

});

test("ACCOUNT_CHANGE_INVALIDATES_READY_IMMEDIATELY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  assert.equal(
    env.api.getAccountContext().ready,
    false
  );

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.contextEvents().length,
    1
  );

});

test("OBSERVED_ACCOUNT_CHANGE_INCREMENTS_VERSION", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.equal(
    env.api.getAccountContext().version,
    2
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

});

test("SAME_LANGUAGE_ACCOUNT_SWITCH_EMITS_CONTEXT_EVENTS", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  assert.deepEqual(

    env.contextEvents().map(
      event => event.type
    ),

    [
      EVENT_CHANGED,
      EVENT_CHANGING,
      EVENT_CHANGED
    ]

  );

  assert.equal(
    env.languageEvents().length,
    0
  );

});

test("CONTEXT_CHANGING_EVENT_NOT_READY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  const event = env.contextEvents().find(

    event => event.type === EVENT_CHANGING

  );

  assert.ok(event);

  assert.equal(
    event.detail.contextVersion,
    2
  );

  assert.equal(
    event.detail.ready,
    false
  );

});

test("CONTEXT_CHANGED_EVENT_READY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  const event =
    env.contextEvents().at(-1);

  assert.equal(
    event.type,
    EVENT_CHANGED
  );

  assert.equal(
    event.detail.contextVersion,
    2
  );

  assert.equal(
    event.detail.ready,
    true
  );

});

test("CONTEXT_EVENT_LISTENER_EXECUTION", async () => {

  const env = createEnvironment();

  const received = [];

  env.window.addEventListener(

    EVENT_CHANGED,

    event => {

      received.push({

        eventVersion:
          event.detail.contextVersion,

        liveVersion:
          env.api.getAccountContext().version,

        ready:
          env.api.getAccountContext().ready

      });

    }

  );

  await env.api.init();

  assert.equal(received.length, 1);

  assert.equal(
    received[0].eventVersion,
    1
  );

  assert.equal(
    received[0].liveVersion,
    1
  );

  assert.equal(
    received[0].ready,
    true
  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

});

test("MULTIPLE_CONTEXT_EVENT_LISTENERS", async () => {

  const env = createEnvironment();

  let first = 0;
  let second = 0;

  env.window.addEventListener(
    EVENT_CHANGED,
    () => first++
  );

  env.window.addEventListener(
    EVENT_CHANGED,
    () => second++
  );

  await env.api.init();

  assert.equal(first, 1);

  assert.equal(second, 1);

  assert.equal(
    env.listenerErrors.length,
    0
  );

});

test("CONTEXT_LISTENER_REMOVAL", async () => {

  const env = createEnvironment();

  let count = 0;

  const handler = () => count++;

  env.window.addEventListener(
    EVENT_CHANGED,
    handler
  );

  env.window.removeEventListener(
    EVENT_CHANGED,
    handler
  );

  await env.api.init();

  assert.equal(count, 0);

});

test("ACCOUNT_SWITCH_PRESERVES_STORAGE_ISOLATION", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  await env.api.setLanguage("vi");

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  assert.equal(
    env.api.getLanguage(),
    "en"
  );

  assert.equal(
    env.storage.get(KEY_A),
    "vi"
  );

  assert.equal(
    env.storage.has(KEY_B),
    false
  );

  assert.equal(
    env.storage.has(KEY_C),
    false
  );

  assert.equal(
    env.storage.has(KEY_GUEST),
    false
  );

  assert.equal(
    env.languageWrites().length,
    1
  );

});

test("RETURNING_ACCOUNT_GETS_NEW_CONTEXT_VERSION", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  assert.equal(
    env.api.getAccountContext().version,
    3
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

});

test("UNSUPPORTED_LANGUAGE_PRESERVES_CONTEXT", async () => {

  const env = createEnvironment();

  await env.api.init();

  const before = env.snapshot();

  const result =
    await env.api.setLanguage("ja");

  assert.equal(result.ok, false);

  assert.equal(
    result.error,
    "UNSUPPORTED_LANGUAGE"
  );

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(env.snapshot(), before);

  assert.equal(
    env.contextEvents().length,
    1
  );

});

test("FOUNDATION_FINAL_STATE_INTEGRITY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  await env.api.setLanguage("vi");

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  const context =
    env.api.getAccountContext();

  const report = env.api.report();

  assert.equal(context.version, 3);

  assert.equal(context.ready, true);

  assert.equal(report.initialized, true);

  assert.equal(report.language, "vi");

  assert.equal(report.pendingRequests, 0);

  assert.equal(report.lastError, null);

  assert.equal(
    env.document.documentElement.lang,
    "vi"
  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

  assert.equal(
    env.storage.get(KEY_A),
    "vi"
  );

  assert.equal(
    env.storage.has(KEY_B),
    false
  );

  assert.equal(
    env.languageWrites().length,
    1
  );

});


/* =====================================================
   ACCOUNT CONTEXT EVENT LIFECYCLE LAB V1.0
   B.4.5.7.8B.2E.3
===================================================== */

test("LIFECYCLE_INITIAL_EVENT_ORDER", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_A, "vi");

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.deepEqual(

    env.events.map(event => event.type),

    [
      EVENT_CHANGED,
      EVENT_LANGUAGE
    ]

  );

  assert.equal(
    env.events[0].detail.contextVersion,
    1
  );

  assert.equal(
    env.events[0].detail.ready,
    true
  );

  assert.equal(
    env.events[0].detail.language,
    "vi"
  );

  assert.equal(
    env.events[1].detail.previousLanguage,
    "en"
  );

  assert.equal(
    env.events[1].detail.language,
    "vi"
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

});


test("LIFECYCLE_SAME_LANGUAGE_EVENT_ORDER", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.events.length = 0;

  env.setAccount(ACCOUNT_B);

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.deepEqual(

    env.events.map(event => event.type),

    [
      EVENT_CHANGING,
      EVENT_CHANGED
    ]

  );

  assert.equal(
    env.events[0].detail.ready,
    false
  );

  assert.equal(
    env.events[1].detail.ready,
    true
  );

  assert.equal(
    env.events[0].detail.contextVersion,
    2
  );

  assert.equal(
    env.events[1].detail.contextVersion,
    2
  );

  assert.equal(
    env.languageEvents().length,
    0
  );

});


test("LIFECYCLE_DIFFERENT_LANGUAGE_EVENT_ORDER", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_A, "en");

  env.storage.set(KEY_B, "vi");

  await env.api.init();

  env.events.length = 0;

  env.setAccount(ACCOUNT_B);

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.deepEqual(

    env.events.map(event => event.type),

    [
      EVENT_CHANGING,
      EVENT_CHANGED,
      EVENT_LANGUAGE
    ]

  );

  assert.equal(
    env.events[0].detail.language,
    "en"
  );

  assert.equal(
    env.events[1].detail.language,
    "vi"
  );

  assert.equal(
    env.events[2].detail.previousLanguage,
    "en"
  );

  assert.equal(
    env.events[2].detail.language,
    "vi"
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

});


test("LIFECYCLE_CHANGING_LIVE_STATE", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_B, "vi");

  await env.api.init();

  const observations = [];

  env.window.addEventListener(

    EVENT_CHANGING,

    event => {

      observations.push({

        eventVersion:
          event.detail.contextVersion,

        eventReady:
          event.detail.ready,

        liveVersion:
          env.api.getAccountContext().version,

        liveReady:
          env.api.getAccountContext().ready,

        liveLanguage:
          env.api.getLanguage(),

        documentLanguage:
          env.document.documentElement.lang

      });

    }

  );

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  assert.deepEqual(

    observations,

    [{
      eventVersion: 2,
      eventReady: false,
      liveVersion: 2,
      liveReady: false,
      liveLanguage: "en",
      documentLanguage: "en"
    }]

  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

});


test("LIFECYCLE_CHANGED_LIVE_STATE", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_B, "vi");

  await env.api.init();

  const observations = [];

  env.window.addEventListener(

    EVENT_CHANGED,

    event => {

      observations.push({

        eventVersion:
          event.detail.contextVersion,

        eventReady:
          event.detail.ready,

        liveVersion:
          env.api.getAccountContext().version,

        liveReady:
          env.api.getAccountContext().ready,

        liveLanguage:
          env.api.getLanguage(),

        documentLanguage:
          env.document.documentElement.lang,

        translation:
          env.api.t("common.settings")

      });

    }

  );

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  assert.deepEqual(

    observations,

    [{
      eventVersion: 2,
      eventReady: true,
      liveVersion: 2,
      liveReady: true,
      liveLanguage: "vi",
      documentLanguage: "vi",
      translation: vi["common.settings"]
    }]

  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

});


test("LIFECYCLE_LANGUAGE_EVENT_CONTEXT_READY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_B, "vi");

  await env.api.init();

  const observations = [];

  env.window.addEventListener(

    EVENT_LANGUAGE,

    event => {

      observations.push({

        previousLanguage:
          event.detail.previousLanguage,

        language:
          event.detail.language,

        contextVersion:
          env.api.getAccountContext().version,

        contextReady:
          env.api.getAccountContext().ready,

        documentLanguage:
          env.document.documentElement.lang

      });

    }

  );

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  assert.deepEqual(

    observations,

    [{
      previousLanguage: "en",
      language: "vi",
      contextVersion: 2,
      contextReady: true,
      documentLanguage: "vi"
    }]

  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

});


test("LIFECYCLE_PENDING_SWITCH_EVENT_BOUNDARY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_B, "vi");

  await env.api.init();

  env.events.length = 0;

  const gate = env.holdDictionary("vi");

  env.setAccount(ACCOUNT_B);

  const task = env.api.init();

  let result;

  try {

    await waitFor(

      () => env.requests.some(
        request => request.language === "vi"
      ),

      "VIETNAMESE_REQUEST_STARTED"

    );

    assert.deepEqual(

      env.events.map(event => event.type),

      [EVENT_CHANGING]

    );

    assert.equal(
      env.api.getAccountContext().version,
      2
    );

    assert.equal(
      env.api.getAccountContext().ready,
      false
    );

    assert.equal(
      env.api.getLanguage(),
      "en"
    );

    assert.equal(
      env.document.documentElement.lang,
      "en"
    );

    assert.equal(
      env.api.report().pendingRequests,
      1
    );

    assert.equal(
      env.languageWrites().length,
      0
    );

  } finally {

    gate.release();

    result = await task;

  }

  assert.equal(result.ok, true);

  assert.deepEqual(

    env.events.map(event => event.type),

    [
      EVENT_CHANGING,
      EVENT_CHANGED,
      EVENT_LANGUAGE
    ]

  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.api.getLanguage(),
    "vi"
  );

  assert.equal(
    env.api.report().pendingRequests,
    0
  );

});


test("LIFECYCLE_REPEATED_INIT_NO_DUPLICATE_EVENTS", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  const before = JSON.stringify(env.events);

  for (let i = 0; i < 30; i++) {

    const result = await env.api.init();

    assert.equal(result.ok, true);

  }

  assert.equal(

    JSON.stringify(env.events),

    before

  );

  assert.equal(
    env.api.getAccountContext().version,
    2
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

});


test("LIFECYCLE_SAME_LANGUAGE_APPLY_NO_EVENTS", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.events.length = 0;

  const result = await env.api.setLanguage(
    "en",
    { persist: false }
  );

  assert.equal(result.ok, true);

  assert.equal(result.persisted, null);

  assert.equal(env.events.length, 0);

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

});


test("LIFECYCLE_EVENT_PAYLOAD_PRIVACY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  for (const event of env.contextEvents()) {

    assert.deepEqual(

      Object.keys(event.detail).sort(),

      [
        "contextVersion",
        "language",
        "ready",
        "version"
      ]

    );

    const payload = JSON.stringify(
      event.detail
    );

    assert.equal(
      payload.includes(ACCOUNT_A),
      false
    );

    assert.equal(
      payload.includes(ACCOUNT_B),
      false
    );

    assert.equal(
      payload.includes(PREFIX),
      false
    );

    assert.equal(
      payload.includes(PROFILE_KEY),
      false
    );

    assert.equal(
      event.detail.version,
      env.api.version
    );

  }

});


test("LIFECYCLE_EVENT_SNAPSHOT_IMMUTABLE_HISTORY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  const firstEvent =
    env.contextEvents()[0];

  const original = JSON.stringify(
    firstEvent
  );

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  env.setAccount(ACCOUNT_C);

  await env.api.init();

  assert.equal(

    JSON.stringify(firstEvent),

    original

  );

  assert.equal(
    firstEvent.detail.contextVersion,
    1
  );

  assert.equal(
    env.api.getAccountContext().version,
    3
  );

});


test("LIFECYCLE_REPEATED_SWITCH_EVENT_PAIRING", async () => {

  const env = createEnvironment();

  env.storage.set(KEY_A, "en");

  env.storage.set(KEY_B, "vi");

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  env.events.length = 0;

  const switchCount = 20;

  for (let i = 0; i < switchCount; i++) {

    const target =
      i % 2 === 0
        ? ACCOUNT_B
        : ACCOUNT_A;

    const expectedLanguage =
      target === ACCOUNT_B
        ? "vi"
        : "en";

    const expectedVersion = i + 2;

    const eventStart = env.events.length;

    env.setAccount(target);

    const result = await env.api.init();

    assert.equal(result.ok, true);

    const currentEvents =
      env.events.slice(eventStart);

    assert.deepEqual(

      currentEvents.map(event => event.type),

      [
        EVENT_CHANGING,
        EVENT_CHANGED,
        EVENT_LANGUAGE
      ]

    );

    assert.equal(
      currentEvents[0].detail.contextVersion,
      expectedVersion
    );

    assert.equal(
      currentEvents[1].detail.contextVersion,
      expectedVersion
    );

    assert.equal(
      currentEvents[0].detail.ready,
      false
    );

    assert.equal(
      currentEvents[1].detail.ready,
      true
    );

    assert.equal(
      currentEvents[1].detail.language,
      expectedLanguage
    );

    assert.equal(
      env.api.getLanguage(),
      expectedLanguage
    );

    assert.equal(
      env.api.getAccountContext().version,
      expectedVersion
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

  }

  assert.equal(
    env.contextEvents().length,
    switchCount * 2
  );

  assert.equal(
    env.languageEvents().length,
    switchCount
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

  assert.equal(
    env.storage.get(KEY_A),
    "en"
  );

  assert.equal(
    env.storage.get(KEY_B),
    "vi"
  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

  assert.equal(
    env.api.report().pendingRequests,
    0
  );

  assert.equal(
    env.api.report().lastError,
    null
  );

});


test("LIFECYCLE_FINAL_EVENT_INTEGRITY", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_A, "vi");

  await env.api.init();

  env.setAccount(ACCOUNT_B);

  await env.api.init();

  env.setAccount(ACCOUNT_C);

  await env.api.init();

  env.setAccount(ACCOUNT_A);

  await env.api.init();

  const contextEvents = env.contextEvents();

  assert.deepEqual(

    contextEvents.map(
      event => event.detail.contextVersion
    ),

    [1, 2, 2, 3, 3, 4, 4]

  );

  assert.deepEqual(

    contextEvents.map(
      event => event.detail.ready
    ),

    [
      true,
      false,
      true,
      false,
      true,
      false,
      true
    ]

  );

  assert.equal(
    env.languageEvents().length,
    3
  );

  assert.equal(
    env.api.getAccountContext().version,
    4
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.api.getLanguage(),
    "vi"
  );

  assert.equal(
    env.document.documentElement.lang,
    "vi"
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

  assert.equal(
    env.storage.has(KEY_B),
    false
  );

  assert.equal(
    env.storage.has(KEY_C),
    false
  );

  assert.equal(
    env.storage.has(KEY_GUEST),
    false
  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

  assert.equal(
    env.api.report().pendingRequests,
    0
  );

  assert.equal(
    env.api.report().lastError,
    null
  );

});




/* =====================================================
   ACCOUNT CONTEXT LANGUAGE SWITCHING LAB V1.0
   B.4.5.7.8B.2E.4
===================================================== */

async function createSwitchingEnvironment(
  languageA = "en",
  languageB = "vi",
  languageC = "en"
) {

  const env = createEnvironment();

  env.storage.set(KEY_A, languageA);
  env.storage.set(KEY_B, languageB);
  env.storage.set(KEY_C, languageC);

  env.setAccount(ACCOUNT_A);

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.document.documentElement.lang,
    languageA
  );

  env.events.length = 0;
  env.operations.length = 0;

  return env;

}


async function switchLabAccount(env, uid) {

  env.setAccount(uid);

  const result = await env.api.init();

  assert.equal(result.ok, true);

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  return result;

}


/* 01 - SAME LANGUAGE CONTEXT */

test("SWITCH_SAME_LANGUAGE_CONTEXT", async () => {

  const env =
    await createSwitchingEnvironment("en", "en");

  const before =
    env.api.getAccountContext().version;

  await switchLabAccount(env, ACCOUNT_B);

  assert.equal(
    env.api.getAccountContext().version,
    before + 1
  );

  assert.equal(
    env.document.documentElement.lang,
    "en"
  );

});


/* 02 - SAME LANGUAGE STORAGE */

test("SWITCH_SAME_LANGUAGE_STORAGE", async () => {

  const env =
    await createSwitchingEnvironment("vi", "vi");

  await switchLabAccount(env, ACCOUNT_B);

  assert.equal(env.storage.get(KEY_A), "vi");

  assert.equal(env.storage.get(KEY_B), "vi");

  assert.equal(
    env.document.documentElement.lang,
    "vi"
  );

  assert.equal(env.languageWrites().length, 0);

});


/* 03 - SAME LANGUAGE NO DUPLICATE EVENT */

test(
  "SWITCH_SAME_LANGUAGE_NO_DUPLICATE_EVENT",
  async () => {

    const env =
      await createSwitchingEnvironment("en", "en");

    await switchLabAccount(env, ACCOUNT_B);

    assert.deepEqual(
      env.events.map(event => event.type),
      [
        EVENT_CHANGING,
        EVENT_CHANGED
      ]
    );

    assert.equal(env.languageEvents().length, 0);

    env.events.length = 0;

    const version =
      env.api.getAccountContext().version;

    const result = await env.api.init();

    assert.equal(result.ok, true);

    assert.equal(env.contextEvents().length, 0);

    assert.equal(env.languageEvents().length, 0);

    assert.equal(
      env.api.getAccountContext().version,
      version
    );

  }
);


/* 04 - DIFFERENT LANGUAGE EN TO VI */

test(
  "SWITCH_DIFFERENT_LANGUAGE_EN_VI",
  async () => {

    const env =
      await createSwitchingEnvironment("en", "vi");

    await switchLabAccount(env, ACCOUNT_B);

    assert.equal(
      env.document.documentElement.lang,
      "vi"
    );

    const events = env.languageEvents();

    assert.equal(events.length, 1);

    assert.equal(
      events[0].detail.previousLanguage,
      "en"
    );

    assert.equal(
      events[0].detail.language,
      "vi"
    );

  }
);


/* 05 - DIFFERENT LANGUAGE VI TO EN */

test(
  "SWITCH_DIFFERENT_LANGUAGE_VI_EN",
  async () => {

    const env =
      await createSwitchingEnvironment("vi", "en");

    await switchLabAccount(env, ACCOUNT_B);

    assert.equal(
      env.document.documentElement.lang,
      "en"
    );

    const events = env.languageEvents();

    assert.equal(events.length, 1);

    assert.equal(
      events[0].detail.previousLanguage,
      "vi"
    );

    assert.equal(
      events[0].detail.language,
      "en"
    );

  }
);


/* 06 - DIFFERENT LANGUAGE CONTEXT */

test(
  "SWITCH_DIFFERENT_LANGUAGE_CONTEXT",
  async () => {

    const env =
      await createSwitchingEnvironment("en", "vi");

    const before =
      env.api.getAccountContext().version;

    await switchLabAccount(env, ACCOUNT_B);

    const events = env.contextEvents();

    assert.equal(events.length, 2);

    assert.equal(events[0].detail.ready, false);

    assert.equal(events[1].detail.ready, true);

    assert.equal(
      events[0].detail.contextVersion,
      before + 1
    );

    assert.equal(
      events[1].detail.contextVersion,
      before + 1
    );

    assert.equal(
      env.api.getAccountContext().version,
      before + 1
    );

  }
);


/* 07 - ENGINE DOM EVENT SYNCHRONIZATION */

test(
  "SWITCH_ENGINE_DOM_EVENT_SYNCHRONIZATION",
  async () => {

    const env =
      await createSwitchingEnvironment("en", "vi");

    const observations = [];

    env.window.addEventListener(
      EVENT_CHANGED,
      event => {

        observations.push({

          eventLanguage: event.detail.language,

          documentLanguage:
            env.document.documentElement.lang,

          contextVersion:
            env.api.getAccountContext().version,

          ready:
            env.api.getAccountContext().ready

        });

      }
    );

    await switchLabAccount(env, ACCOUNT_B);

    assert.equal(observations.length, 1);

    assert.equal(
      observations[0].eventLanguage,
      "vi"
    );

    assert.equal(
      observations[0].documentLanguage,
      "vi"
    );

    assert.equal(observations[0].ready, true);

    assert.equal(
      observations[0].contextVersion,
      env.api.getAccountContext().version
    );

    assert.equal(env.listenerErrors.length, 0);

  }
);


/* 08 - ACCOUNT STORAGE ISOLATION */

test(
  "SWITCH_ACCOUNT_STORAGE_ISOLATION",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi",
        "en"
      );

    env.storage.set(KEY_GUEST, "vi");

    const keys = [
      KEY_A,
      KEY_B,
      KEY_C,
      KEY_GUEST
    ];

    const before = keys.map(
      key => env.storage.get(key)
    );

    await switchLabAccount(env, ACCOUNT_B);

    await switchLabAccount(env, ACCOUNT_C);

    await switchLabAccount(env, ACCOUNT_A);

    const after = keys.map(
      key => env.storage.get(key)
    );

    assert.deepEqual(after, before);

    assert.equal(env.languageWrites().length, 0);

    const unexpectedOperations =
      env.operations.filter(operation =>

        operation.method === "clear" ||

        operation.key?.startsWith(PREFIX)

      );

    assert.equal(unexpectedOperations.length, 0);

  }
);


/* 09 - RESTORE ACCOUNT LANGUAGE */

test(
  "SWITCH_RESTORE_ACCOUNT_LANGUAGE",
  async () => {

    const env =
      await createSwitchingEnvironment("vi", "en");

    await switchLabAccount(env, ACCOUNT_B);

    assert.equal(
      env.document.documentElement.lang,
      "en"
    );

    await switchLabAccount(env, ACCOUNT_A);

    assert.equal(
      env.document.documentElement.lang,
      "vi"
    );

    assert.deepEqual(

      env.languageEvents().map(
        event => event.detail.language
      ),

      ["en", "vi"]

    );

    assert.equal(env.storage.get(KEY_A), "vi");

    assert.equal(env.storage.get(KEY_B), "en");

  }
);


/* 10 - NO UNEXPECTED LANGUAGE PERSISTENCE */

test(
  "SWITCH_NO_UNEXPECTED_LANGUAGE_PERSISTENCE",
  async () => {

    const env =
      await createSwitchingEnvironment("en", "vi");

    await switchLabAccount(env, ACCOUNT_B);

    await switchLabAccount(env, ACCOUNT_A);

    await switchLabAccount(env, ACCOUNT_C);

    assert.equal(env.languageWrites().length, 0);

    assert.equal(env.storage.get(KEY_A), "en");

    assert.equal(env.storage.get(KEY_B), "vi");

    assert.equal(env.storage.get(KEY_C), "en");

    assert.equal(env.storage.has(KEY_GUEST), false);

  }
);


/* 11 - NO STALE ENGINE LANGUAGE */

test(
  "SWITCH_NO_STALE_ENGINE_LANGUAGE",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi",
        "vi"
      );

    const sequence = [

      [ACCOUNT_B, "vi"],

      [ACCOUNT_C, "vi"],

      [ACCOUNT_A, "en"],

      [ACCOUNT_C, "vi"],

      [ACCOUNT_B, "vi"],

      [ACCOUNT_A, "en"]

    ];

    for (const [uid, language] of sequence) {

      await switchLabAccount(env, uid);

      assert.equal(
        env.document.documentElement.lang,
        language
      );

      assert.equal(
        env.api.getAccountContext().ready,
        true
      );

    }

    assert.equal(
      env.languageEvents().length,
      4
    );

    assert.equal(env.languageWrites().length, 0);

  }
);


/* 12 - FINAL STATE INTEGRITY */

test(
  "SWITCH_FINAL_STATE_INTEGRITY",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi",
        "vi"
      );

    const before = env.snapshot();

    const version =
      env.api.getAccountContext().version;

    await switchLabAccount(env, ACCOUNT_B);

    await switchLabAccount(env, ACCOUNT_C);

    await switchLabAccount(env, ACCOUNT_A);

    assert.equal(env.snapshot(), before);

    assert.equal(
      env.api.getAccountContext().version,
      version + 3
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

    assert.equal(
      env.document.documentElement.lang,
      "en"
    );

    assert.equal(env.contextEvents().length, 6);

    assert.equal(env.languageEvents().length, 2);

    assert.equal(env.languageWrites().length, 0);

    assert.equal(env.listenerErrors.length, 0);

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

    assert.equal(
      env.api.report().lastError,
      null
    );

  }
);



/* =====================================================
   ACCOUNT CONTEXT CONCURRENT INITIALIZATION LAB V1.0
   B.4.5.7.8B.2E.5
===================================================== */

function startConcurrentLabInit(env, count = 10) {

  return Array.from(
    { length: count },
    () => env.api.init()
  );

}


async function assertConcurrentLabResults(promises) {

  const results = await Promise.all(promises);

  for (const result of results) {

    assert.equal(result.ok, true);

  }

  return results;

}


async function withConcurrentDictionary(
  env,
  language,
  handler
) {

  const gate = env.holdDictionary(language);

  let promises = [];

  try {

    promises = startConcurrentLabInit(env);

    await waitFor(

      () => env.requests.some(
        request => request.language === language
      ),

      "CONCURRENT_DICTIONARY_REQUEST"

    );

    await handler(promises);

  } finally {

    gate.release();

    await Promise.allSettled(promises);

  }

  await assertConcurrentLabResults(promises);

}


/* 01 - CONCURRENT FIRST INIT */

test("CONCURRENT_FIRST_INIT", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_A, "vi");

  await withConcurrentDictionary(
    env,
    "vi",
    async promises => {

      assert.equal(promises.length, 10);

    }
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.document.documentElement.lang,
    "vi"
  );

});


/* 02 - CONCURRENT CONTEXT VERSION */

test("CONCURRENT_CONTEXT_VERSION", async () => {

  const env = createEnvironment();

  env.setAccount(ACCOUNT_A);

  env.storage.set(KEY_A, "vi");

  await withConcurrentDictionary(
    env,
    "vi",
    async () => {

      assert.equal(
        env.api.getAccountContext().version,
        1
      );

    }
  );

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

});


/* 03 - DICTIONARY DEDUPLICATION */

test(
  "CONCURRENT_DICTIONARY_DEDUPLICATION",
  async () => {

    const env = createEnvironment();

    env.setAccount(ACCOUNT_A);

    env.storage.set(KEY_A, "vi");

    await withConcurrentDictionary(
      env,
      "vi",
      async () => {

        const requests = env.requests.filter(
          request => request.language === "vi"
        );

        assert.equal(requests.length, 1);

      }
    );

    const requests = env.requests.filter(
      request => request.language === "vi"
    );

    assert.equal(requests.length, 1);

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 04 - PENDING CONTEXT NOT READY */

test(
  "CONCURRENT_PENDING_NOT_READY",
  async () => {

    const env = createEnvironment();

    env.setAccount(ACCOUNT_A);

    env.storage.set(KEY_A, "vi");

    await withConcurrentDictionary(
      env,
      "vi",
      async () => {

        assert.equal(
          env.api.getAccountContext().ready,
          false
        );

        assert.equal(
          env.contextEvents().length,
          0
        );

        assert.equal(
          env.languageEvents().length,
          0
        );

      }
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

  }
);


/* 05 - SINGLE CONTEXT CHANGED EVENT */

test(
  "CONCURRENT_SINGLE_CHANGED_EVENT",
  async () => {

    const env = createEnvironment();

    env.setAccount(ACCOUNT_A);

    env.storage.set(KEY_A, "vi");

    await withConcurrentDictionary(
      env,
      "vi",
      async () => {}
    );

    assert.deepEqual(

      env.contextEvents().map(
        event => event.type
      ),

      [EVENT_CHANGED]

    );

    assert.equal(
      env.contextEvents()[0].detail.contextVersion,
      1
    );

    assert.equal(
      env.contextEvents()[0].detail.ready,
      true
    );

  }
);


/* 06 - SINGLE LANGUAGE EVENT */

test(
  "CONCURRENT_SINGLE_LANGUAGE_EVENT",
  async () => {

    const env = createEnvironment();

    env.setAccount(ACCOUNT_A);

    env.storage.set(KEY_A, "vi");

    await withConcurrentDictionary(
      env,
      "vi",
      async () => {}
    );

    const events = env.languageEvents();

    assert.equal(events.length, 1);

    assert.equal(
      events[0].detail.previousLanguage,
      "en"
    );

    assert.equal(
      events[0].detail.language,
      "vi"
    );

  }
);


/* 07 - CONCURRENT SAME LANGUAGE SWITCH */

test(
  "CONCURRENT_SAME_LANGUAGE_SWITCH",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "en"
      );

    const version =
      env.api.getAccountContext().version;

    env.setAccount(ACCOUNT_B);

    await assertConcurrentLabResults(
      startConcurrentLabInit(env, 20)
    );

    assert.equal(
      env.api.getAccountContext().version,
      version + 1
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

    assert.deepEqual(

      env.contextEvents().map(
        event => event.type
      ),

      [
        EVENT_CHANGING,
        EVENT_CHANGED
      ]

    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.document.documentElement.lang,
      "en"
    );

  }
);


/* 08 - CONCURRENT DIFFERENT LANGUAGE SWITCH */

test(
  "CONCURRENT_DIFFERENT_LANGUAGE_SWITCH",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi"
      );

    const version =
      env.api.getAccountContext().version;

    env.setAccount(ACCOUNT_B);

    await withConcurrentDictionary(
      env,
      "vi",
      async () => {

        assert.equal(
          env.api.getAccountContext().ready,
          false
        );

        assert.equal(
          env.api.getAccountContext().version,
          version + 1
        );

        assert.deepEqual(

          env.contextEvents().map(
            event => event.type
          ),

          [EVENT_CHANGING]

        );

      }
    );

    assert.deepEqual(

      env.events.map(
        event => event.type
      ),

      [
        EVENT_CHANGING,
        EVENT_CHANGED,
        EVENT_LANGUAGE
      ]

    );

    assert.equal(
      env.api.getAccountContext().version,
      version + 1
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

    assert.equal(
      env.document.documentElement.lang,
      "vi"
    );

  }
);


/* 09 - REPEATED READY INIT */

test(
  "CONCURRENT_REPEATED_READY_INIT",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "vi",
        "en"
      );

    const version =
      env.api.getAccountContext().version;

    const requestCount =
      env.requests.length;

    await assertConcurrentLabResults(
      startConcurrentLabInit(env, 50)
    );

    assert.equal(
      env.api.getAccountContext().version,
      version
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

    assert.equal(
      env.requests.length,
      requestCount
    );

    assert.equal(env.events.length, 0);

    assert.equal(
      env.languageWrites().length,
      0
    );

  }
);


/* 10 - CONCURRENT STORAGE ISOLATION */

test(
  "CONCURRENT_STORAGE_ISOLATION",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi",
        "en"
      );

    env.storage.set(KEY_GUEST, "vi");

    env.setAccount(ACCOUNT_B);

    const before = env.snapshot();

    await assertConcurrentLabResults(
      startConcurrentLabInit(env, 30)
    );

    assert.equal(env.snapshot(), before);

    assert.equal(
      env.languageWrites().length,
      0
    );

    assert.equal(env.storage.get(KEY_A), "en");

    assert.equal(env.storage.get(KEY_B), "vi");

    assert.equal(env.storage.get(KEY_C), "en");

    assert.equal(
      env.storage.get(KEY_GUEST),
      "vi"
    );

    assert.equal(

      env.operations.filter(operation =>

        operation.method === "clear" ||

        operation.key?.startsWith(PREFIX)

      ).length,

      0

    );

  }
);


/* 11 - CONCURRENT STRESS INIT */

test(
  "CONCURRENT_STRESS_INIT",
  async () => {

    const env = createEnvironment();

    env.setAccount(ACCOUNT_A);

    env.storage.set(KEY_A, "vi");

    const gate = env.holdDictionary("vi");

    let promises = [];

    try {

      promises = startConcurrentLabInit(
        env,
        100
      );

      await waitFor(

        () => env.requests.some(
          request => request.language === "vi"
        ),

        "CONCURRENT_STRESS_REQUEST"

      );

      assert.equal(
        env.api.getAccountContext().ready,
        false
      );

      assert.equal(
        env.api.getAccountContext().version,
        1
      );

    } finally {

      gate.release();

      await Promise.allSettled(promises);

    }

    const results =
      await assertConcurrentLabResults(
        promises
      );

    assert.equal(results.length, 100);

    assert.equal(

      env.requests.filter(
        request => request.language === "vi"
      ).length,

      1

    );

    assert.equal(
      env.contextEvents().length,
      1
    );

    assert.equal(
      env.languageEvents().length,
      1
    );

    assert.equal(
      env.api.getAccountContext().version,
      1
    );

    assert.equal(
      env.api.getAccountContext().ready,
      true
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 12 - CONCURRENT FINAL STATE INTEGRITY */

test(
  "CONCURRENT_FINAL_STATE_INTEGRITY",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi",
        "vi"
      );

    const before = env.snapshot();

    const version =
      env.api.getAccountContext().version;

    const sequence = [

      [ACCOUNT_B, "vi"],

      [ACCOUNT_C, "vi"],

      [ACCOUNT_A, "en"]

    ];

    for (const [uid, language] of sequence) {

      env.setAccount(uid);

      await assertConcurrentLabResults(
        startConcurrentLabInit(env, 30)
      );

      assert.equal(
        env.document.documentElement.lang,
        language
      );

      assert.equal(
        env.api.getAccountContext().ready,
        true
      );

    }

    assert.equal(env.snapshot(), before);

    assert.equal(
      env.api.getAccountContext().version,
      version + 3
    );

    assert.deepEqual(

      env.contextEvents().map(
        event => event.type
      ),

      [
        EVENT_CHANGING,
        EVENT_CHANGED,
        EVENT_CHANGING,
        EVENT_CHANGED,
        EVENT_CHANGING,
        EVENT_CHANGED
      ]

    );

    assert.equal(
      env.languageEvents().length,
      2
    );

    assert.equal(
      env.languageWrites().length,
      0
    );

    assert.equal(
      env.listenerErrors.length,
      0
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

    assert.equal(
      env.api.report().lastError,
      null
    );

  }
);




/* =====================================================
   ACCOUNT CONTEXT ABA SWITCHING LAB V1.0
   B.4.5.7.8B.2E.6
===================================================== */

function assertABASuperseded(result) {

  assert.equal(result.ok, false);

  assert.equal(
    result.error,
    "LANGUAGE_REQUEST_SUPERSEDED"
  );

}


function assertABAContext(env, version, ready) {

  const context =
    env.api.getAccountContext();

  assert.equal(context.version, version);

  assert.equal(context.ready, ready);

}


async function waitABADictionary(env, language) {

  await waitFor(

    () => env.requests.some(
      request => request.language === language
    ),

    "ABA_DICTIONARY_REQUEST_" + language

  );

}


/* =====================================================
   ABA SCENARIO A

   A: EN Ready
   B: VI Pending
   A: EN Ready
   B: VI Late Completion
===================================================== */

async function runABALateCompletion(
  inspectPending = async () => {},
  inspectReturned = async () => {}
) {

  const env =
    await createSwitchingEnvironment(
      "en",
      "vi",
      "en"
    );

  const before = env.snapshot();

  const version =
    env.api.getAccountContext().version;

  const gate = env.holdDictionary("vi");

  let staleTask;

  let staleResult;

  let currentResult;

  let beforeRelease;

  try {

    env.setAccount(ACCOUNT_B);

    staleTask = env.api.init();

    await waitABADictionary(env, "vi");

    await inspectPending(env, version);

    env.setAccount(ACCOUNT_A);

    currentResult = await env.api.init();

    assert.equal(currentResult.ok, true);

    beforeRelease = JSON.stringify(env.events);

    await inspectReturned(env, version);

  } finally {

    gate.release();

    if (staleTask) {

      staleResult = await staleTask;

    }

  }

  return {

    env,

    version,

    before,

    beforeRelease,

    staleResult,

    currentResult

  };

}


/* =====================================================
   ABA SCENARIO B

   A: VI Pending
   B: EN Ready
   A: VI Pending
   Shared Dictionary Completion
===================================================== */

async function runABASharedDictionary(
  concurrentCount = 1
) {

  const env = createEnvironment();

  env.storage.set(KEY_A, "vi");

  env.storage.set(KEY_B, "en");

  env.storage.set(KEY_C, "en");

  env.storage.set(KEY_GUEST, "en");

  env.setAccount(ACCOUNT_A);

  const before = env.snapshot();

  const gate = env.holdDictionary("vi");

  let oldTask;

  let oldResult;

  let middleResult;

  let currentTasks = [];

  let currentResults = [];

  try {

    oldTask = env.api.init();

    await waitABADictionary(env, "vi");

    assertABAContext(env, 1, false);

    env.setAccount(ACCOUNT_B);

    middleResult = await env.api.init();

    assert.equal(middleResult.ok, true);

    assertABAContext(env, 2, true);

    assert.equal(
      env.api.getLanguage(),
      "en"
    );

    env.setAccount(ACCOUNT_A);

    currentTasks = Array.from(

      { length: concurrentCount },

      () => env.api.init()

    );

    assertABAContext(env, 3, false);

    assert.equal(
      env.api.report().pendingRequests,
      1
    );

  } finally {

    gate.release();

    if (oldTask) {

      oldResult = await oldTask;

    }

    currentResults =
      await Promise.all(currentTasks);

  }

  return {

    env,

    before,

    oldResult,

    middleResult,

    currentResults

  };

}


/* 01 - CONTEXT VERSION MONOTONIC */

test(
  "ABA_CONTEXT_VERSION_MONOTONIC",
  async () => {

    const result = await runABALateCompletion(

      async (env, version) => {

        assertABAContext(
          env,
          version + 1,
          false
        );

      },

      async (env, version) => {

        assertABAContext(
          env,
          version + 2,
          true
        );

      }

    );

    assertABAContext(

      result.env,

      result.version + 2,

      true

    );

  }
);


/* 02 - PENDING CONTEXT INVALIDATION */

test(
  "ABA_PENDING_CONTEXT_INVALIDATION",
  async () => {

    const result = await runABALateCompletion(

      async (env, version) => {

        assertABAContext(
          env,
          version + 1,
          false
        );

        assert.equal(
          env.api.report().pendingRequests,
          1
        );

        assert.equal(
          env.api.getLanguage(),
          "en"
        );

      },

      async (env, version) => {

        assertABAContext(
          env,
          version + 2,
          true
        );

        assert.equal(
          env.api.report().pendingRequests,
          1
        );

      }

    );

    assertABASuperseded(result.staleResult);

  }
);


/* 03 - STALE INIT RESULT */

test(
  "ABA_STALE_INIT_RESULT",
  async () => {

    const result =
      await runABALateCompletion();

    assertABASuperseded(result.staleResult);

    assert.equal(
      result.currentResult.ok,
      true
    );

    assert.equal(
      result.currentResult.language,
      "en"
    );

    assert.equal(
      result.env.api.report().lastError,
      null
    );

  }
);


/* 04 - STALE DICTIONARY COMPLETION */

test(
  "ABA_STALE_DICTIONARY_COMPLETION",
  async () => {

    const result =
      await runABALateCompletion();

    const env = result.env;

    assertABASuperseded(result.staleResult);

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

    assert.equal(

      JSON.stringify(env.events),

      result.beforeRelease

    );

    assertABAContext(
      env,
      result.version + 2,
      true
    );

  }
);


/* 05 - FINAL LANGUAGE PRESERVED */

test(
  "ABA_FINAL_LANGUAGE_PRESERVED",
  async () => {

    const { env, staleResult } =
      await runABALateCompletion();

    assertABASuperseded(staleResult);

    assert.equal(
      env.api.getLanguage(),
      "en"
    );

    assert.equal(
      env.document.documentElement.lang,
      "en"
    );

    const repeated = await env.api.init();

    assert.equal(repeated.ok, true);

    assert.equal(repeated.language, "en");

  }
);


/* 06 - NO STALE CONTEXT CHANGED */

test(
  "ABA_NO_STALE_CONTEXT_CHANGED",
  async () => {

    const result =
      await runABALateCompletion();

    const env = result.env;

    assert.deepEqual(

      env.contextEvents().map(event => [

        event.type,

        event.detail.contextVersion,

        event.detail.ready

      ]),

      [

        [
          EVENT_CHANGING,
          result.version + 1,
          false
        ],

        [
          EVENT_CHANGING,
          result.version + 2,
          false
        ],

        [
          EVENT_CHANGED,
          result.version + 2,
          true
        ]

      ]

    );

  }
);


/* 07 - NO STALE LANGUAGE EVENT */

test(
  "ABA_NO_STALE_LANGUAGE_EVENT",
  async () => {

    const { env, staleResult } =
      await runABALateCompletion();

    assertABASuperseded(staleResult);

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.listenerErrors.length,
      0
    );

  }
);


/* 08 - STORAGE ISOLATION */

test(
  "ABA_STORAGE_ISOLATION",
  async () => {

    const result =
      await runABALateCompletion();

    const env = result.env;

    assert.equal(
      env.snapshot(),
      result.before
    );

    assert.equal(
      env.languageWrites().length,
      0
    );

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_C),
      "en"
    );

    assert.equal(

      env.operations.filter(operation =>

        operation.method === "clear" ||

        operation.key?.startsWith(PREFIX)

      ).length,

      0

    );

  }
);


/* 09 - SHARED DICTIONARY REQUEST */

test(
  "ABA_SHARED_DICTIONARY_REQUEST",
  async () => {

    const result =
      await runABASharedDictionary();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(
      result.middleResult.ok,
      true
    );

    assert.equal(
      result.currentResults.length,
      1
    );

    assert.equal(
      result.currentResults[0].ok,
      true
    );

    assert.equal(
      result.currentResults[0].language,
      "vi"
    );

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      1

    );

    assertABAContext(env, 3, true);

    assert.equal(
      env.api.getLanguage(),
      "vi"
    );

    assert.equal(
      env.document.documentElement.lang,
      "vi"
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 10 - MULTIPLE CONTEXT CYCLES */

test(
  "ABA_MULTIPLE_CONTEXT_CYCLES",
  async () => {

    const env =
      await createSwitchingEnvironment(
        "en",
        "vi"
      );

    const before = env.snapshot();

    const version =
      env.api.getAccountContext().version;

    const gate = env.holdDictionary("vi");

    const staleTasks = [];

    const staleResults = [];

    const cycles = 10;

    try {

      for (let i = 0; i < cycles; i++) {

        env.setAccount(ACCOUNT_B);

        staleTasks.push(env.api.init());

        await waitABADictionary(env, "vi");

        assertABAContext(

          env,

          version + i * 2 + 1,

          false

        );

        env.setAccount(ACCOUNT_A);

        const result = await env.api.init();

        assert.equal(result.ok, true);

        assertABAContext(

          env,

          version + i * 2 + 2,

          true

        );

      }

    } finally {

      gate.release();

      staleResults.push(

        ...await Promise.all(staleTasks)

      );

    }

    assert.equal(
      staleResults.length,
      cycles
    );

    for (const result of staleResults) {

      assertABASuperseded(result);

    }

    assertABAContext(

      env,

      version + cycles * 2,

      true

    );

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      1

    );

    assert.equal(
      env.contextEvents().length,
      cycles * 3
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.api.getLanguage(),
      "en"
    );

    assert.equal(
      env.snapshot(),
      before
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 11 - CONCURRENT RETURN INIT */

test(
  "ABA_CONCURRENT_RETURN_INIT",
  async () => {

    const result =
      await runABASharedDictionary(50);

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(
      result.currentResults.length,
      50
    );

    for (const item of result.currentResults) {

      assert.equal(item.ok, true);

      assert.equal(item.language, "vi");

    }

    assertABAContext(env, 3, true);

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      1

    );

    assert.deepEqual(

      env.contextEvents().map(event => [

        event.type,

        event.detail.contextVersion

      ]),

      [

        [EVENT_CHANGING, 2],

        [EVENT_CHANGED, 2],

        [EVENT_CHANGING, 3],

        [EVENT_CHANGED, 3]

      ]

    );

    assert.equal(
      env.languageEvents().length,
      1
    );

    assert.equal(
      env.languageEvents()[0].detail.language,
      "vi"
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 12 - FINAL STATE INTEGRITY */

test(
  "ABA_FINAL_STATE_INTEGRITY",
  async () => {

    const result =
      await runABASharedDictionary(20);

    const env = result.env;

    assertABASuperseded(result.oldResult);

    for (const item of result.currentResults) {

      assert.equal(item.ok, true);

    }

    assertABAContext(env, 3, true);

    assert.equal(
      env.api.getLanguage(),
      "vi"
    );

    assert.equal(
      env.document.documentElement.lang,
      "vi"
    );

    assert.equal(
      env.snapshot(),
      result.before
    );

    assert.equal(
      env.languageWrites().length,
      0
    );

    assert.equal(
      env.listenerErrors.length,
      0
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

    assert.equal(
      env.api.report().lastError,
      null
    );

    const beforeEvents =
      JSON.stringify(env.events);

    const beforeRequests =
      env.requests.length;

    const repeatedResults =
      await Promise.all(

        Array.from(
          { length: 30 },
          () => env.api.init()
        )

      );

    for (const item of repeatedResults) {

      assert.equal(item.ok, true);

      assert.equal(item.language, "vi");

    }

    assertABAContext(env, 3, true);

    assert.equal(

      JSON.stringify(env.events),

      beforeEvents

    );

    assert.equal(
      env.requests.length,
      beforeRequests
    );

    assert.equal(
      env.snapshot(),
      result.before
    );

  }
);


/* =====================================================
   ACCOUNT CONTEXT IN-FLIGHT PROTECTION LAB V1.0
   B.4.5.7.8B.2E.7
===================================================== */

async function createInflightEnvironment(
  languageB = "en"
) {

  const env =
    await createSwitchingEnvironment(
      "en",
      languageB,
      "en"
    );

  env.storage.set(KEY_GUEST, "vi");

  return env;

}


function assertInflightLanguage(env, language) {

  assert.equal(
    env.api.getLanguage(),
    language
  );

  assert.equal(
    env.document.documentElement.lang,
    language
  );

}


function assertInflightStorageUnchanged(env, before) {

  assert.equal(
    env.snapshot(),
    before
  );

  assert.equal(
    env.languageWrites().length,
    0
  );

  assert.equal(

    env.operations.filter(operation =>

      operation.method === "clear" ||

      operation.key?.startsWith(PREFIX)

    ).length,

    0

  );

}


/* =====================================================
   IN-FLIGHT ACCOUNT SWITCH SCENARIO
===================================================== */

async function runInflightAccountSwitch(
  observeSwitch = true
) {

  const env =
    await createInflightEnvironment();

  const gate =
    env.holdDictionary("vi");

  const version =
    env.api.getAccountContext().version;

  let oldTask;

  let oldResult;

  let currentResult;

  let beforeRelease;

  let readyBeforeRelease;

  let versionBeforeRelease;

  let eventsBeforeRelease;

  try {

    oldTask = env.api.setLanguage(

      "vi",

      { persist: true }

    );

    await waitABADictionary(env, "vi");

    env.setAccount(ACCOUNT_B);

    assert.equal(
      env.api.getAccountContext().ready,
      false
    );

    if (observeSwitch) {

      currentResult =
        await env.api.init();

      assert.equal(
        currentResult.ok,
        true
      );

    }

    beforeRelease = env.snapshot();

    eventsBeforeRelease =
      JSON.stringify(env.events);

    readyBeforeRelease =
      env.api.getAccountContext().ready;

    versionBeforeRelease =
      env.api.getAccountContext().version;

  } finally {

    gate.release();

    if (oldTask) {

      oldResult = await oldTask;

    }

  }

  return {

    env,

    version,

    oldResult,

    currentResult,

    beforeRelease,

    eventsBeforeRelease,

    readyBeforeRelease,

    versionBeforeRelease

  };

}


/* 01 - ACCOUNT SWITCH */

test(
  "INFLIGHT_ACCOUNT_SWITCH",
  async () => {

    const result =
      await runInflightAccountSwitch();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(
      result.currentResult.ok,
      true
    );

    assertABAContext(

      env,

      result.version + 1,

      true

    );

    assertInflightLanguage(env, "en");

  }
);


/* 02 - STALE LANGUAGE RESULT */

test(
  "INFLIGHT_STALE_LANGUAGE_RESULT",
  async () => {

    const result =
      await runInflightAccountSwitch();

    assertABASuperseded(result.oldResult);

    assert.equal(
      result.env.api.report().lastError,
      null
    );

    assert.equal(
      result.env.api.report().pendingRequests,
      0
    );

    assert.equal(
      result.oldResult.persisted,
      undefined
    );

  }
);


/* 03 - STALE PERSISTENCE BLOCKED */

test(
  "INFLIGHT_STALE_PERSISTENCE_BLOCKED",
  async () => {

    const result =
      await runInflightAccountSwitch();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assertInflightStorageUnchanged(

      env,

      result.beforeRelease

    );

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_C),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_GUEST),
      "vi"
    );

  }
);


/* 04 - ACCOUNT KEY VALIDATION

   Account changed in storage,
   but init() has not observed it yet.
*/

test(
  "INFLIGHT_ACCOUNT_KEY_VALIDATION",
  async () => {

    const result =
      await runInflightAccountSwitch(false);

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(
      result.versionBeforeRelease,
      result.version
    );

    assert.equal(
      result.readyBeforeRelease,
      false
    );

    assertABAContext(

      env,

      result.version,

      false

    );

    assertInflightStorageUnchanged(

      env,

      result.beforeRelease

    );

    assert.equal(
      env.events.length,
      0
    );

    assertInflightLanguage(env, "en");

    const recovered =
      await env.api.init();

    assert.equal(recovered.ok, true);

    assertABAContext(

      env,

      result.version + 1,

      true

    );

  }
);


/* 05 - LATEST REQUEST WINS */

test(
  "INFLIGHT_LATEST_REQUEST_WINS",
  async () => {

    const env =
      await createInflightEnvironment();

    const gate =
      env.holdDictionary("vi");

    const version =
      env.api.getAccountContext().version;

    let first;

    let second;

    let latest;

    let results;

    try {

      first =
        env.api.setLanguage("vi");

      await waitABADictionary(env, "vi");

      second =
        env.api.setLanguage("vi");

      latest =
        await env.api.setLanguage("en");

      assert.equal(latest.ok, true);

      assertInflightLanguage(env, "en");

    } finally {

      gate.release();

      results = await Promise.all(

        [first, second].filter(Boolean)

      );

    }

    assert.equal(results.length, 2);

    for (const result of results) {

      assertABASuperseded(result);

    }

    assertABAContext(env, version, true);

    assertInflightLanguage(env, "en");

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 06 - SAME ACCOUNT RACE */

test(
  "INFLIGHT_SAME_ACCOUNT_RACE",
  async () => {

    const env =
      await createInflightEnvironment();

    const gate =
      env.holdDictionary("vi");

    const version =
      env.api.getAccountContext().version;

    let first;

    let second;

    let results;

    try {

      first =
        env.api.setLanguage("vi");

      await waitABADictionary(env, "vi");

      second =
        env.api.setLanguage("vi");

    } finally {

      gate.release();

      results = await Promise.all(

        [first, second].filter(Boolean)

      );

    }

    assert.equal(results.length, 2);

    assertABASuperseded(results[0]);

    assert.equal(results[1].ok, true);

    assert.equal(results[1].language, "vi");

    assertABAContext(env, version, true);

    assertInflightLanguage(env, "vi");

    assert.equal(
      env.storage.get(KEY_A),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "en"
    );

    assert.equal(
      env.languageWrites().length,
      1
    );

    assert.equal(
      env.contextEvents().length,
      0
    );

    assert.equal(
      env.languageEvents().length,
      1
    );

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      1

    );

  }
);


/* 07 - INIT VS SET LANGUAGE

   Pending init() is superseded
   by an explicit language request.
*/

test(
  "INFLIGHT_INIT_VS_SET_LANGUAGE",
  async () => {

    const env = createEnvironment();

    env.storage.set(KEY_A, "vi");

    env.setAccount(ACCOUNT_A);

    const gate =
      env.holdDictionary("vi");

    let oldTask;

    let oldResult;

    let latest;

    try {

      oldTask = env.api.init();

      await waitABADictionary(env, "vi");

      assertABAContext(env, 1, false);

      latest =
        await env.api.setLanguage("en");

      assert.equal(latest.ok, true);

      assertABAContext(env, 1, true);

    } finally {

      gate.release();

      if (oldTask) {

        oldResult = await oldTask;

      }

    }

    assertABASuperseded(oldResult);

    assertInflightLanguage(env, "en");

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.languageWrites().length,
      1
    );

    assert.equal(
      env.contextEvents().length,
      1
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

  }
);


/* 08 - SET LANGUAGE VS INIT

   Repeated init() on a ready context
   must not cancel an explicit request.
*/

test(
  "INFLIGHT_SET_LANGUAGE_VS_INIT",
  async () => {

    const env =
      await createInflightEnvironment();

    const version =
      env.api.getAccountContext().version;

    const gate =
      env.holdDictionary("vi");

    let task;

    let result;

    try {

      task =
        env.api.setLanguage("vi");

      await waitABADictionary(env, "vi");

      const repeated =
        await Promise.all(

          Array.from(

            { length: 20 },

            () => env.api.init()

          )

        );

      for (const item of repeated) {

        assert.equal(item.ok, true);

        assert.equal(item.language, "en");

      }

      assertABAContext(env, version, true);

      assertInflightLanguage(env, "en");

      assert.equal(
        env.languageWrites().length,
        0
      );

    } finally {

      gate.release();

      if (task) {

        result = await task;

      }

    }

    assert.equal(result.ok, true);

    assert.equal(result.language, "vi");

    assertABAContext(env, version, true);

    assertInflightLanguage(env, "vi");

    assert.equal(
      env.storage.get(KEY_A),
      "vi"
    );

    assert.equal(
      env.languageWrites().length,
      1
    );

    assert.equal(
      env.languageEvents().length,
      1
    );

  }
);


/* 09 - ABA PERSISTENCE PROTECTION */

test(
  "INFLIGHT_ABA_PERSISTENCE_PROTECTION",
  async () => {

    const env =
      await createInflightEnvironment();

    const before = env.snapshot();

    const version =
      env.api.getAccountContext().version;

    const gate =
      env.holdDictionary("vi");

    let task;

    let result;

    try {

      task =
        env.api.setLanguage("vi");

      await waitABADictionary(env, "vi");

      env.setAccount(ACCOUNT_B);

      assert.equal(
        (await env.api.init()).ok,
        true
      );

      env.setAccount(ACCOUNT_A);

      assert.equal(
        (await env.api.init()).ok,
        true
      );

      assertABAContext(

        env,

        version + 2,

        true

      );

    } finally {

      gate.release();

      if (task) {

        result = await task;

      }

    }

    assertABASuperseded(result);

    assertInflightStorageUnchanged(

      env,

      before

    );

    assertInflightLanguage(env, "en");

    assertABAContext(

      env,

      version + 2,

      true

    );

    assert.equal(
      env.contextEvents().length,
      4
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

  }
);


/* 10 - NO STALE EVENTS */

test(
  "INFLIGHT_NO_STALE_EVENTS",
  async () => {

    const result =
      await runInflightAccountSwitch();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(

      JSON.stringify(env.events),

      result.eventsBeforeRelease

    );

    assert.deepEqual(

      env.contextEvents().map(

        event => event.type

      ),

      [

        EVENT_CHANGING,

        EVENT_CHANGED

      ]

    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.listenerErrors.length,
      0
    );

  }
);


/* 11 - CONCURRENT STRESS */

test(
  "INFLIGHT_CONCURRENT_STRESS",
  async () => {

    const env =
      await createInflightEnvironment();

    const gate =
      env.holdDictionary("vi");

    const version =
      env.api.getAccountContext().version;

    const tasks = [];

    let results;

    let beforeRelease;

    try {

      for (let i = 0; i < 100; i++) {

        tasks.push(

          env.api.setLanguage("vi")

        );

      }

      await waitABADictionary(env, "vi");

      env.setAccount(ACCOUNT_B);

      const current =
        await env.api.init();

      assert.equal(current.ok, true);

      beforeRelease = env.snapshot();

      assertABAContext(

        env,

        version + 1,

        true

      );

    } finally {

      gate.release();

      results =
        await Promise.all(tasks);

    }

    assert.equal(results.length, 100);

    for (const result of results) {

      assertABASuperseded(result);

    }

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      1

    );

    assertInflightStorageUnchanged(

      env,

      beforeRelease

    );

    assertInflightLanguage(env, "en");

    assert.equal(
      env.languageEvents().length,
      0
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

    assert.equal(
      env.api.report().lastError,
      null
    );

  }
);


/* 12 - FINAL STATE INTEGRITY */

test(
  "INFLIGHT_FINAL_STATE_INTEGRITY",
  async () => {

    const result =
      await runInflightAccountSwitch();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assertInflightStorageUnchanged(

      env,

      result.beforeRelease

    );

    /*
      A stale request was blocked.

      A new legitimate request from
      Account B must still succeed.
    */

    const legitimate =
      await env.api.setLanguage("vi");

    assert.equal(
      legitimate.ok,
      true
    );

    assert.equal(
      legitimate.language,
      "vi"
    );

    assertInflightLanguage(env, "vi");

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_C),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_GUEST),
      "vi"
    );

    assert.equal(
      env.languageWrites().length,
      1
    );

    assertABAContext(

      env,

      result.version + 1,

      true

    );

    env.setAccount(ACCOUNT_A);

    const restored =
      await env.api.init();

    assert.equal(restored.ok, true);

    assertInflightLanguage(env, "en");

    assertABAContext(

      env,

      result.version + 2,

      true

    );

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "vi"
    );

    assert.equal(
      env.languageWrites().length,
      1
    );

    assert.equal(
      env.contextEvents().length,
      4
    );

    assert.equal(
      env.languageEvents().length,
      2
    );

    assert.equal(
      env.listenerErrors.length,
      0
    );

    assert.equal(
      env.api.report().pendingRequests,
      0
    );

    assert.equal(
      env.api.report().lastError,
      null
    );

  }
);



/* =====================================================
   ACCOUNT CONTEXT FAILURE RECOVERY LAB V1.0
   B.4.5.7.8B.2E.8
===================================================== */

const FAILURE_LAB_ERROR =
  "LAB_DICTIONARY_NETWORK_FAILURE";


function assertFailureCleanup(env) {

  assert.equal(
    env.api.report().pendingRequests,
    0
  );

  assert.equal(
    env.listenerErrors.length,
    0
  );

}


function assertFailureRecovered(env, language) {

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assertInflightLanguage(env, language);

  assert.equal(
    env.api.report().lastError,
    null
  );

  assertFailureCleanup(env);

}


/* =====================================================
   FAILURE SCENARIO A

   Initial dictionary request fails.
===================================================== */

async function runFailureInitialDictionary(
  language = "en"
) {

  const env = createEnvironment();

  env.storage.set(KEY_A, language);

  env.storage.set(KEY_B, "en");

  env.storage.set(KEY_C, "vi");

  env.storage.set(KEY_GUEST, "en");

  env.setAccount(ACCOUNT_A);

  const before = env.snapshot();

  const gate =
    env.holdDictionary(language);

  let task;

  let result;

  try {

    task = env.api.init();

    await waitABADictionary(env, language);

    assertABAContext(env, 1, false);

    assert.equal(
      env.api.report().pendingRequests,
      1
    );

  } finally {

    gate.fail(
      new Error(FAILURE_LAB_ERROR)
    );

    if (task) {

      result = await task;

    }

  }

  return {

    env,

    before,

    result

  };

}


/* =====================================================
   FAILURE SCENARIO B

   Active language change fails.
===================================================== */

async function runFailureActiveLanguage() {

  const env =
    await createInflightEnvironment();

  const before = env.snapshot();

  const version =
    env.api.getAccountContext().version;

  const gate =
    env.holdDictionary("vi");

  let task;

  let result;

  try {

    task = env.api.setLanguage(

      "vi",

      { persist: true }

    );

    await waitABADictionary(env, "vi");

    assertABAContext(env, version, true);

    assertInflightLanguage(env, "en");

  } finally {

    gate.fail(
      new Error(FAILURE_LAB_ERROR)
    );

    if (task) {

      result = await task;

    }

  }

  return {

    env,

    before,

    version,

    result

  };

}


/* =====================================================
   FAILURE SCENARIO C

   Old request fails after account switch.
===================================================== */

async function runFailureStaleRequest(
  useInit = false
) {

  const env =
    await createInflightEnvironment();

  if (useInit) {

    env.storage.set(KEY_B, "vi");

  }

  const version =
    env.api.getAccountContext().version;

  const gate =
    env.holdDictionary("vi");

  let oldTask;

  let oldResult;

  let currentResult;

  let beforeRelease;

  let eventsBeforeRelease;

  let expectedVersion;

  try {

    if (useInit) {

      env.setAccount(ACCOUNT_B);

      oldTask = env.api.init();

    } else {

      oldTask = env.api.setLanguage(

        "vi",

        { persist: true }

      );

    }

    await waitABADictionary(env, "vi");

    env.setAccount(

      useInit ? ACCOUNT_C : ACCOUNT_B

    );

    currentResult = await env.api.init();

    assert.equal(currentResult.ok, true);

    expectedVersion =
      version + (useInit ? 2 : 1);

    assertABAContext(

      env,

      expectedVersion,

      true

    );

    assertInflightLanguage(env, "en");

    beforeRelease = env.snapshot();

    eventsBeforeRelease =
      JSON.stringify(env.events);

  } finally {

    gate.fail(
      new Error(FAILURE_LAB_ERROR)
    );

    if (oldTask) {

      oldResult = await oldTask;

    }

  }

  return {

    env,

    version,

    expectedVersion,

    oldResult,

    currentResult,

    beforeRelease,

    eventsBeforeRelease

  };

}


/* 01 - INITIAL DICTIONARY FAILURE */

test(
  "FAILURE_INITIAL_DICTIONARY",
  async () => {

    const result =
      await runFailureInitialDictionary("en");

    const env = result.env;

    assert.equal(result.result.ok, false);

    assert.equal(

      result.result.error,

      FAILURE_LAB_ERROR

    );

    assertABAContext(env, 1, false);

    assert.equal(
      env.api.report().lastError,
      FAILURE_LAB_ERROR
    );

    assert.equal(
      env.contextEvents().length,
      0
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assertInflightStorageUnchanged(

      env,

      result.before

    );

    assertFailureCleanup(env);

  }
);


/* 02 - ENGLISH FALLBACK */

test(
  "FAILURE_ENGLISH_FALLBACK",
  async () => {

    const result =
      await runFailureInitialDictionary("vi");

    const env = result.env;

    assert.equal(result.result.ok, true);

    assert.equal(
      result.result.language,
      "en"
    );

    assertABAContext(env, 1, true);

    assertFailureRecovered(env, "en");

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      1

    );

    assert.equal(

      env.requests.filter(

        request => request.language === "en"

      ).length,

      1

    );

    assert.equal(
      env.contextEvents().length,
      1
    );

    assert.equal(
      env.contextEvents()[0].type,
      EVENT_CHANGED
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

  }
);


/* 03 - FALLBACK STORAGE ISOLATION */

test(
  "FAILURE_FALLBACK_STORAGE_ISOLATION",
  async () => {

    const result =
      await runFailureInitialDictionary("vi");

    const env = result.env;

    assert.equal(result.result.ok, true);

    assertFailureRecovered(env, "en");

    assertInflightStorageUnchanged(

      env,

      result.before

    );

    /*
      English fallback is temporary.

      The saved Vietnamese preference
      must not be overwritten.
    */

    assert.equal(
      env.storage.get(KEY_A),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_C),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_GUEST),
      "en"
    );

  }
);


/* 04 - ACTIVE LANGUAGE PRESERVED */

test(
  "FAILURE_ACTIVE_LANGUAGE_PRESERVED",
  async () => {

    const result =
      await runFailureActiveLanguage();

    const env = result.env;

    assert.equal(result.result.ok, false);

    assert.equal(

      result.result.error,

      FAILURE_LAB_ERROR

    );

    assertABAContext(

      env,

      result.version,

      true

    );

    assertInflightLanguage(env, "en");

    assertInflightStorageUnchanged(

      env,

      result.before

    );

    assert.equal(
      env.api.report().lastError,
      FAILURE_LAB_ERROR
    );

    assert.equal(
      env.contextEvents().length,
      0
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assertFailureCleanup(env);

  }
);


/* 05 - STALE REQUEST REJECTION */

test(
  "FAILURE_STALE_REQUEST_REJECTION",
  async () => {

    const result =
      await runFailureStaleRequest();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(
      result.currentResult.ok,
      true
    );

    assertABAContext(

      env,

      result.expectedVersion,

      true

    );

    assertFailureRecovered(env, "en");

    assertInflightStorageUnchanged(

      env,

      result.beforeRelease

    );

  }
);


/* 06 - STALE ERROR ISOLATION */

test(
  "FAILURE_STALE_ERROR_ISOLATION",
  async () => {

    const result =
      await runFailureStaleRequest();

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assert.equal(
      env.api.report().lastError,
      null
    );

    assert.equal(

      JSON.stringify(env.events),

      result.eventsBeforeRelease

    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assertFailureCleanup(env);

  }
);


/* 07 - STALE FALLBACK BLOCKED */

test(
  "FAILURE_STALE_FALLBACK_BLOCKED",
  async () => {

    const result =
      await runFailureStaleRequest(true);

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assertABAContext(

      env,

      result.expectedVersion,

      true

    );

    assertFailureRecovered(env, "en");

    assert.equal(

      JSON.stringify(env.events),

      result.eventsBeforeRelease

    );

    assert.deepEqual(

      env.contextEvents().map(event => [

        event.type,

        event.detail.contextVersion

      ]),

      [

        [
          EVENT_CHANGING,
          result.version + 1
        ],

        [
          EVENT_CHANGING,
          result.version + 2
        ],

        [
          EVENT_CHANGED,
          result.version + 2
        ]

      ]

    );

    assertInflightStorageUnchanged(

      env,

      result.beforeRelease

    );

    assert.equal(
      env.storage.get(KEY_B),
      "vi"
    );

  }
);


/* 08 - PENDING REQUEST CLEANUP */

test(
  "FAILURE_PENDING_REQUEST_CLEANUP",
  async () => {

    const initial =
      await runFailureInitialDictionary("en");

    const fallback =
      await runFailureInitialDictionary("vi");

    const active =
      await runFailureActiveLanguage();

    const stale =
      await runFailureStaleRequest();

    const staleInit =
      await runFailureStaleRequest(true);

    assert.equal(initial.result.ok, false);

    assert.equal(fallback.result.ok, true);

    assert.equal(active.result.ok, false);

    assertABASuperseded(stale.oldResult);

    assertABASuperseded(staleInit.oldResult);

    for (const item of [

      initial,

      fallback,

      active,

      stale,

      staleInit

    ]) {

      assertFailureCleanup(item.env);

    }

  }
);


/* 09 - DICTIONARY RETRY */

test(
  "FAILURE_DICTIONARY_RETRY",
  async () => {

    const result =
      await runFailureActiveLanguage();

    const env = result.env;

    assert.equal(result.result.ok, false);

    assertFailureCleanup(env);

    const retry =
      await env.api.setLanguage("vi");

    assert.equal(retry.ok, true);

    assert.equal(retry.language, "vi");

    assertFailureRecovered(env, "vi");

    assertABAContext(

      env,

      result.version,

      true

    );

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      2

    );

    assert.equal(
      env.storage.get(KEY_A),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "en"
    );

    assert.equal(
      env.languageWrites().length,
      1
    );

    assert.equal(
      env.languageEvents().length,
      1
    );

  }
);


/* 10 - INIT PROMISE RECOVERY */

test(
  "FAILURE_INIT_PROMISE_RECOVERY",
  async () => {

    const result =
      await runFailureInitialDictionary("en");

    const env = result.env;

    assert.equal(result.result.ok, false);

    assertABAContext(env, 1, false);

    assertFailureCleanup(env);

    const retry = await env.api.init();

    assert.equal(retry.ok, true);

    assertABAContext(env, 1, true);

    assertFailureRecovered(env, "en");

    assert.equal(

      env.requests.filter(

        request => request.language === "en"

      ).length,

      2

    );

    assert.equal(
      env.contextEvents().length,
      1
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assertInflightStorageUnchanged(

      env,

      result.before

    );

  }
);


/* 11 - CONCURRENT RECOVERY */

test(
  "FAILURE_CONCURRENT_RECOVERY",
  async () => {

    const env = createEnvironment();

    env.storage.set(KEY_A, "en");

    env.setAccount(ACCOUNT_A);

    const before = env.snapshot();

    const gate =
      env.holdDictionary("en");

    let tasks = [];

    let failedResults = [];

    try {

      tasks = Array.from(

        { length: 50 },

        () => env.api.init()

      );

      await waitABADictionary(env, "en");

      assertABAContext(env, 1, false);

      assert.equal(
        env.api.report().pendingRequests,
        1
      );

    } finally {

      gate.fail(
        new Error(FAILURE_LAB_ERROR)
      );

      failedResults =
        await Promise.all(tasks);

    }

    assert.equal(
      failedResults.length,
      50
    );

    for (const item of failedResults) {

      assert.equal(item.ok, false);

      assert.equal(

        item.error,

        FAILURE_LAB_ERROR

      );

    }

    assertFailureCleanup(env);

    assertABAContext(env, 1, false);

    assert.equal(
      env.contextEvents().length,
      0
    );

    const recoveredResults =
      await Promise.all(

        Array.from(

          { length: 50 },

          () => env.api.init()

        )

      );

    assert.equal(
      recoveredResults.length,
      50
    );

    for (const item of recoveredResults) {

      assert.equal(item.ok, true);

      assert.equal(item.language, "en");

    }

    assertABAContext(env, 1, true);

    assertFailureRecovered(env, "en");

    assert.equal(

      env.requests.filter(

        request => request.language === "en"

      ).length,

      2

    );

    assert.equal(
      env.contextEvents().length,
      1
    );

    assert.equal(
      env.languageEvents().length,
      0
    );

    assertInflightStorageUnchanged(

      env,

      before

    );

  }
);


/* 12 - FINAL STATE INTEGRITY */

test(
  "FAILURE_FINAL_STATE_INTEGRITY",
  async () => {

    const result =
      await runFailureStaleRequest(true);

    const env = result.env;

    assertABASuperseded(result.oldResult);

    assertFailureRecovered(env, "en");

    assertInflightStorageUnchanged(

      env,

      result.beforeRelease

    );

    /*
      Return to the account whose
      dictionary request previously failed.
    */

    env.setAccount(ACCOUNT_B);

    const restored = await env.api.init();

    assert.equal(restored.ok, true);

    assertFailureRecovered(env, "vi");

    assertABAContext(

      env,

      result.expectedVersion + 1,

      true

    );

    assert.equal(

      env.requests.filter(

        request => request.language === "vi"

      ).length,

      2

    );

    assert.equal(
      env.storage.get(KEY_A),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_B),
      "vi"
    );

    assert.equal(
      env.storage.get(KEY_C),
      "en"
    );

    assert.equal(
      env.storage.get(KEY_GUEST),
      "vi"
    );

    assert.equal(
      env.languageWrites().length,
      0
    );

    const beforeEvents =
      JSON.stringify(env.events);

    const beforeRequests =
      env.requests.length;

    const beforeStorage =
      env.snapshot();

    const repeated =
      await Promise.all(

        Array.from(

          { length: 30 },

          () => env.api.init()

        )

      );

    for (const item of repeated) {

      assert.equal(item.ok, true);

      assert.equal(item.language, "vi");

    }

    assert.equal(

      JSON.stringify(env.events),

      beforeEvents

    );

    assert.equal(
      env.requests.length,
      beforeRequests
    );

    assert.equal(
      env.snapshot(),
      beforeStorage
    );

    assertFailureRecovered(env, "vi");

    assertABAContext(

      env,

      result.expectedVersion + 1,

      true

    );

  }
);



/* =====================================================
   GUEST / CROSS-TAB SYNCHRONIZATION LAB V1.7
===================================================== */

function dispatchLabStorageEvent(
  env,
  key,
  oldValue = null,
  newValue = null
) {

  env.window.dispatchEvent({
    type: "storage",
    key,
    oldValue,
    newValue,
    storageArea: env.window.localStorage
  });

}

async function settleLabStorageEvent() {

  await new Promise(resolve =>
    setImmediate(resolve)
  );

}

async function waitLabStorageLanguage(
  env,
  language
) {

  await waitFor(
    () =>
      env.api.getLanguage() === language &&
      env.document.documentElement.lang === language &&
      env.api.getAccountContext().ready === true &&
      env.api.report().pendingRequests === 0,
    "STORAGE_LANGUAGE_" + language
  );

  await settleLabStorageEvent();

}

async function createGuestCrossTabEnvironment() {

  const env = createEnvironment();

  env.storage.set(KEY_GUEST, "vi");
  env.storage.set(KEY_A, "en");
  env.storage.set(KEY_B, "vi");
  env.storage.set(KEY_C, "en");

  const result = await env.api.init();

  assert.equal(result.ok, true);
  assert.equal(env.api.getLanguage(), "vi");
  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  env.events.length = 0;
  env.operations.length = 0;

  return env;

}

/* =====================================================
   01. GUEST INITIAL CONTEXT
===================================================== */

test("GUEST_INITIAL_CONTEXT", async () => {

  const env = createEnvironment();

  env.storage.set(KEY_GUEST, "vi");
  env.storage.set(KEY_A, "en");

  const before = env.snapshot();

  const result = await env.api.init();

  assert.equal(result.ok, true);
  assert.equal(result.language, "vi");

  assert.equal(env.api.getLanguage(), "vi");
  assert.equal(env.document.documentElement.lang, "vi");

  assert.equal(
    env.api.getAccountContext().version,
    1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(
    env.storage.has(PROFILE_KEY),
    false
  );

  assert.equal(env.snapshot(), before);
  assert.equal(env.languageWrites().length, 0);

  assert.deepEqual(
    env.contextEvents().map(event => event.type),
    [EVENT_CHANGED]
  );

  assert.equal(env.languageEvents().length, 1);

});

/* =====================================================
   02. GUEST TO ACCOUNT TRANSITION
===================================================== */

test("GUEST_TO_ACCOUNT_TRANSITION", async () => {

  const env =
    await createGuestCrossTabEnvironment();

  const version =
    env.api.getAccountContext().version;

  env.setAccount(ACCOUNT_A);

  assert.equal(
    env.api.getAccountContext().ready,
    false
  );

  const result = await env.api.init();

  assert.equal(result.ok, true);
  assert.equal(env.api.getLanguage(), "en");
  assert.equal(env.document.documentElement.lang, "en");

  assert.equal(
    env.api.getAccountContext().version,
    version + 1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.deepEqual(
    env.contextEvents().map(event => event.type),
    [EVENT_CHANGING, EVENT_CHANGED]
  );

  assert.equal(env.languageEvents().length, 1);
  assert.equal(env.storage.get(KEY_GUEST), "vi");
  assert.equal(env.storage.get(KEY_A), "en");
  assert.equal(env.languageWrites().length, 0);

});

/* =====================================================
   03. ACCOUNT TO GUEST TRANSITION
===================================================== */

test("ACCOUNT_TO_GUEST_TRANSITION", async () => {

  const env =
    await createGuestCrossTabEnvironment();

  env.setAccount(ACCOUNT_A);

  assert.equal(
    (await env.api.init()).ok,
    true
  );

  const version =
    env.api.getAccountContext().version;

  env.events.length = 0;
  env.operations.length = 0;

  env.setAccount(null);

  assert.equal(
    env.api.getAccountContext().ready,
    false
  );

  const result = await env.api.init();

  assert.equal(result.ok, true);
  assert.equal(env.api.getLanguage(), "vi");
  assert.equal(env.document.documentElement.lang, "vi");

  assert.equal(
    env.api.getAccountContext().version,
    version + 1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.deepEqual(
    env.contextEvents().map(event => event.type),
    [EVENT_CHANGING, EVENT_CHANGED]
  );

  assert.equal(env.languageEvents().length, 1);
  assert.equal(env.storage.has(PROFILE_KEY), false);
  assert.equal(env.storage.get(KEY_A), "en");
  assert.equal(env.storage.get(KEY_GUEST), "vi");
  assert.equal(env.languageWrites().length, 0);

});

/* =====================================================
   04. GUEST LANGUAGE ISOLATION
===================================================== */

test("GUEST_LANGUAGE_ISOLATION", async () => {

  const env = createEnvironment();

  env.storage.set(KEY_GUEST, "en");
  env.storage.set(KEY_A, "en");
  env.storage.set(KEY_B, "vi");

  assert.equal(
    (await env.api.init()).ok,
    true
  );

  env.operations.length = 0;

  const guestResult =
    await env.api.setLanguage("vi");

  assert.equal(guestResult.ok, true);
  assert.equal(guestResult.persisted, true);

  assert.equal(env.storage.get(KEY_GUEST), "vi");
  assert.equal(env.storage.get(KEY_A), "en");
  assert.equal(env.storage.get(KEY_B), "vi");

  env.setAccount(ACCOUNT_A);

  assert.equal(
    (await env.api.init()).ok,
    true
  );

  assert.equal(env.api.getLanguage(), "en");

  const accountResult =
    await env.api.setLanguage("vi");

  assert.equal(accountResult.ok, true);
  assert.equal(accountResult.persisted, true);

  env.setAccount(null);

  assert.equal(
    (await env.api.init()).ok,
    true
  );

  const finalGuestResult =
    await env.api.setLanguage("en");

  assert.equal(finalGuestResult.ok, true);

  assert.equal(env.storage.get(KEY_GUEST), "en");
  assert.equal(env.storage.get(KEY_A), "vi");
  assert.equal(env.storage.get(KEY_B), "vi");

  assert.deepEqual(
    env.languageWrites().map(
      operation => [operation.key, operation.value]
    ),
    [
      [KEY_GUEST, "vi"],
      [KEY_A, "vi"],
      [KEY_GUEST, "en"]
    ]
  );

});

/* =====================================================
   05. GUEST INFLIGHT PROTECTION
===================================================== */

test("GUEST_INFLIGHT_PROTECTION", async () => {

  const env = createEnvironment();

  env.storage.set(KEY_GUEST, "en");
  env.storage.set(KEY_A, "en");
  env.storage.set(KEY_B, "vi");

  assert.equal(
    (await env.api.init()).ok,
    true
  );

  env.events.length = 0;
  env.operations.length = 0;

  const version =
    env.api.getAccountContext().version;

  const gate = env.holdDictionary("vi");

  let staleTask;
  let staleResult;

  try {

    staleTask = env.api.setLanguage("vi");

    await waitFor(
      () =>
        env.requests.some(
          request => request.language === "vi"
        ),
      "GUEST_INFLIGHT_DICTIONARY"
    );

    env.setAccount(ACCOUNT_A);

    assert.equal(
      (await env.api.init()).ok,
      true
    );

    assert.equal(env.api.getLanguage(), "en");

  } finally {

    gate.release();

    if (staleTask) {
      staleResult = await staleTask;
    }

  }

  assert.equal(staleResult.ok, false);

  assert.equal(
    staleResult.error,
    "LANGUAGE_REQUEST_SUPERSEDED"
  );

  assert.equal(env.api.getLanguage(), "en");
  assert.equal(env.document.documentElement.lang, "en");

  assert.equal(
    env.api.getAccountContext().version,
    version + 1
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(env.storage.get(KEY_GUEST), "en");
  assert.equal(env.storage.get(KEY_A), "en");
  assert.equal(env.storage.get(KEY_B), "vi");

  assert.equal(env.languageWrites().length, 0);
  assert.equal(env.languageEvents().length, 0);
  assert.equal(env.api.report().pendingRequests, 0);

});

/* =====================================================
   06. CROSS-TAB ACTIVE LANGUAGE UPDATE
===================================================== */

test("CROSS_TAB_ACTIVE_LANGUAGE_UPDATE", async () => {

  const storage = new Map([
    [PROFILE_KEY, JSON.stringify({ uid: ACCOUNT_A })],
    [KEY_A, "en"],
    [KEY_B, "en"],
    [KEY_GUEST, "en"]
  ]);

  const tabA = createEnvironment({ storage });
  const tabB = createEnvironment({ storage });

  assert.equal((await tabA.api.init()).ok, true);
  assert.equal((await tabB.api.init()).ok, true);

  const versionB =
    tabB.api.getAccountContext().version;

  tabA.events.length = 0;
  tabB.events.length = 0;
  tabA.operations.length = 0;
  tabB.operations.length = 0;

  const result =
    await tabA.api.setLanguage("vi");

  assert.equal(result.ok, true);
  assert.equal(storage.get(KEY_A), "vi");

  assert.equal(tabB.api.getLanguage(), "en");

  dispatchLabStorageEvent(
    tabB,
    KEY_A,
    "en",
    "vi"
  );

  await waitLabStorageLanguage(tabB, "vi");

  assert.equal(tabA.api.getLanguage(), "vi");
  assert.equal(tabB.api.getLanguage(), "vi");

  assert.equal(
    tabB.api.getAccountContext().version,
    versionB
  );

  assert.equal(tabA.languageWrites().length, 1);
  assert.equal(tabB.languageWrites().length, 0);

  assert.equal(tabB.contextEvents().length, 0);
  assert.equal(tabB.languageEvents().length, 1);

  assert.equal(storage.get(KEY_B), "en");
  assert.equal(storage.get(KEY_GUEST), "en");

});

/* =====================================================
   07. CROSS-TAB FOREIGN ACCOUNT IGNORED
===================================================== */

test("CROSS_TAB_FOREIGN_ACCOUNT_IGNORED", async () => {

  const env =
    await createSwitchingEnvironment(
      "en",
      "en",
      "en"
    );

  const version =
    env.api.getAccountContext().version;

  const requestCount = env.requests.length;

  for (const key of [
    KEY_B,
    KEY_C,
    KEY_GUEST,
    "unrelated_storage_key"
  ]) {

    env.storage.set(key, "vi");

    dispatchLabStorageEvent(
      env,
      key,
      "en",
      "vi"
    );

  }

  await settleLabStorageEvent();

  assert.equal(env.api.getLanguage(), "en");
  assert.equal(env.document.documentElement.lang, "en");

  assert.equal(
    env.api.getAccountContext().version,
    version
  );

  assert.equal(
    env.api.getAccountContext().ready,
    true
  );

  assert.equal(env.contextEvents().length, 0);
  assert.equal(env.languageEvents().length, 0);
  assert.equal(env.languageWrites().length, 0);

  assert.equal(env.requests.length, requestCount);
  assert.equal(env.api.report().pendingRequests, 0);

});

/* =====================================================
   08. CROSS-TAB PROFILE CHANGE
===================================================== */

test("CROSS_TAB_PROFILE_CHANGE", async () => {

  const env =
    await createSwitchingEnvironment("en", "vi");

  const version =
    env.api.getAccountContext().version;

  const oldProfile =
    env.storage.get(PROFILE_KEY);

  const newProfile =
    JSON.stringify({ uid: ACCOUNT_B });

  env.storage.set(PROFILE_KEY, newProfile);

  assert.equal(
    env.api.getAccountContext().ready,
    false
  );

  dispatchLabStorageEvent(
    env,
    PROFILE_KEY,
    oldProfile,
    newProfile
  );

  await waitLabStorageLanguage(env, "vi");

  assert.equal(
    env.api.getAccountContext().version,
    version + 1
  );

  assert.deepEqual(
    env.contextEvents().map(event => event.type),
    [EVENT_CHANGING, EVENT_CHANGED]
  );

  assert.equal(env.languageEvents().length, 1);
  assert.equal(env.languageWrites().length, 0);

  assert.equal(env.storage.get(KEY_A), "en");
  assert.equal(env.storage.get(KEY_B), "vi");

});

/* =====================================================
   09. CROSS-TAB STORAGE CLEAR
===================================================== */

test("CROSS_TAB_STORAGE_CLEAR", async () => {

  const env =
    await createSwitchingEnvironment("vi", "en");

  env.storage.set(KEY_GUEST, "vi");

  const version =
    env.api.getAccountContext().version;

  env.storage.clear();

  assert.equal(
    env.api.getAccountContext().ready,
    false
  );

  dispatchLabStorageEvent(
    env,
    null,
    null,
    null
  );

  await waitLabStorageLanguage(env, "en");

  assert.equal(
    env.api.getAccountContext().version,
    version + 1
  );

  assert.equal(env.storage.size, 0);

  assert.equal(env.languageWrites().length, 0);
  assert.equal(env.operations.length, 0);

  assert.deepEqual(
    env.contextEvents().map(event => event.type),
    [EVENT_CHANGING, EVENT_CHANGED]
  );

  assert.equal(env.languageEvents().length, 1);
  assert.equal(env.api.report().lastError, null);

});

/* =====================================================
   10. CROSS-TAB INFLIGHT PROTECTION
===================================================== */

test("CROSS_TAB_INFLIGHT_PROTECTION", async () => {

  const env =
    await createSwitchingEnvironment("en", "en");

  const version =
    env.api.getAccountContext().version;

  const gate = env.holdDictionary("vi");

  let staleTask;
  let staleResult;

  try {

    staleTask = env.api.setLanguage("vi");

    await waitFor(
      () =>
        env.requests.some(
          request => request.language === "vi"
        ),
      "CROSS_TAB_INFLIGHT_DICTIONARY"
    );

    const oldProfile =
      env.storage.get(PROFILE_KEY);

    const newProfile =
      JSON.stringify({ uid: ACCOUNT_B });

    env.storage.set(PROFILE_KEY, newProfile);

    dispatchLabStorageEvent(
      env,
      PROFILE_KEY,
      oldProfile,
      newProfile
    );

    await waitFor(
      () =>
        env.api.getAccountContext().ready &&
        env.api.getAccountContext().version === version + 1,
      "CROSS_TAB_NEW_CONTEXT_READY"
    );

    assert.equal(env.api.getLanguage(), "en");

  } finally {

    gate.release();

    if (staleTask) {
      staleResult = await staleTask;
    }

  }

  await waitLabStorageLanguage(env, "en");

  assert.equal(staleResult.ok, false);

  assert.equal(
    staleResult.error,
    "LANGUAGE_REQUEST_SUPERSEDED"
  );

  assert.equal(env.storage.get(KEY_A), "en");
  assert.equal(env.storage.get(KEY_B), "en");

  assert.equal(env.languageWrites().length, 0);
  assert.equal(env.languageEvents().length, 0);

  assert.deepEqual(
    env.contextEvents().map(event => event.type),
    [EVENT_CHANGING, EVENT_CHANGED]
  );

  assert.equal(env.api.report().pendingRequests, 0);
  assert.equal(env.api.report().lastError, null);

});

/* =====================================================
   11. CROSS-TAB EVENT DEDUPLICATION
===================================================== */

test("CROSS_TAB_EVENT_DEDUPLICATION", async () => {

  const env =
    await createSwitchingEnvironment("en", "en");

  const version =
    env.api.getAccountContext().version;

  const gate = env.holdDictionary("vi");

  try {

    env.storage.set(KEY_A, "vi");

    for (let i = 0; i < 50; i++) {

      dispatchLabStorageEvent(
        env,
        KEY_A,
        "en",
        "vi"
      );

    }

    await waitFor(
      () =>
        env.requests.some(
          request => request.language === "vi"
        ),
      "CROSS_TAB_DEDUP_DICTIONARY"
    );

    assert.equal(
      env.requests.filter(
        request => request.language === "vi"
      ).length,
      1
    );

  } finally {

    gate.release();

  }

  await waitLabStorageLanguage(env, "vi");

  assert.equal(env.languageEvents().length, 1);
  assert.equal(env.contextEvents().length, 0);

  for (let i = 0; i < 50; i++) {

    dispatchLabStorageEvent(
      env,
      KEY_A,
      "vi",
      "vi"
    );

  }

  await settleLabStorageEvent();

  assert.equal(env.languageEvents().length, 1);
  assert.equal(env.contextEvents().length, 0);

  assert.equal(
    env.api.getAccountContext().version,
    version
  );

  assert.equal(
    env.requests.filter(
      request => request.language === "vi"
    ).length,
    1
  );

  assert.equal(env.languageWrites().length, 0);
  assert.equal(env.listenerErrors.length, 0);
  assert.equal(env.api.report().pendingRequests, 0);

});

/* =====================================================
   12. GUEST / CROSS-TAB FINAL STATE INTEGRITY
===================================================== */

test(
  "GUEST_CROSS_TAB_FINAL_STATE_INTEGRITY",
  async () => {

    const storage = new Map([
      [KEY_GUEST, "vi"],
      [KEY_A, "en"],
      [KEY_B, "vi"],
      [KEY_C, "en"]
    ]);

    const tabA = createEnvironment({ storage });
    const tabB = createEnvironment({ storage });

    assert.equal((await tabA.api.init()).ok, true);
    assert.equal((await tabB.api.init()).ok, true);

    const versionA =
      tabA.api.getAccountContext().version;

    const versionB =
      tabB.api.getAccountContext().version;

    const before = tabA.snapshot();

    tabA.events.length = 0;
    tabB.events.length = 0;
    tabA.operations.length = 0;
    tabB.operations.length = 0;

    const sequence = [
      [ACCOUNT_A, "en"],
      [ACCOUNT_B, "vi"],
      [null, "vi"]
    ];

    for (const [uid, language] of sequence) {

      const oldProfile =
        storage.get(PROFILE_KEY) ?? null;

      tabA.setAccount(uid);

      const newProfile =
        storage.get(PROFILE_KEY) ?? null;

      dispatchLabStorageEvent(
        tabB,
        PROFILE_KEY,
        oldProfile,
        newProfile
      );

      assert.equal(
        (await tabA.api.init()).ok,
        true
      );

      await waitLabStorageLanguage(
        tabB,
        language
      );

      assert.equal(
        tabA.api.getLanguage(),
        language
      );

      assert.equal(
        tabA.document.documentElement.lang,
        language
      );

      assert.equal(
        tabA.api.getAccountContext().ready,
        true
      );

    }

    assert.equal(
      tabA.api.getAccountContext().version,
      versionA + 3
    );

    assert.equal(
      tabB.api.getAccountContext().version,
      versionB + 3
    );

    for (const env of [tabA, tabB]) {

      assert.equal(env.api.getLanguage(), "vi");
      assert.equal(env.document.documentElement.lang, "vi");

      assert.equal(
        env.api.getAccountContext().ready,
        true
      );

      assert.deepEqual(
        env.contextEvents().map(event => event.type),
        [
          EVENT_CHANGING,
          EVENT_CHANGED,
          EVENT_CHANGING,
          EVENT_CHANGED,
          EVENT_CHANGING,
          EVENT_CHANGED
        ]
      );

      assert.equal(env.languageEvents().length, 2);
      assert.equal(env.languageWrites().length, 0);
      assert.equal(env.listenerErrors.length, 0);

      assert.equal(
        env.api.report().pendingRequests,
        0
      );

      assert.equal(
        env.api.report().lastError,
        null
      );

      assert.equal(env.snapshot(), before);

    }

    assert.equal(storage.has(PROFILE_KEY), false);

    assert.equal(storage.get(KEY_GUEST), "vi");
    assert.equal(storage.get(KEY_A), "en");
    assert.equal(storage.get(KEY_B), "vi");
    assert.equal(storage.get(KEY_C), "en");

  }
);



/* =====================================================
   LAB EXECUTION
===================================================== */

async function main() {

console.log(
  "===== LSP ACCOUNT CONTEXT EXTENDED LAB V1.7 ====="
);


console.log(
  "ACTIVE_GROUPS=FOUNDATION,EVENT_LIFECYCLE,LANGUAGE_SWITCHING,CONCURRENT_INITIALIZATION,ABA_SWITCHING,INFLIGHT_PROTECTION,FAILURE_RECOVERY,GUEST_CROSS_TAB"
);

  console.log(
    "TARGET_CORE_VERSION=1.0A.4"
  );

  console.log(
    "REGISTERED_TESTS=" + tests.length
  );

  let passed = 0;

  let failed = 0;

  const failures = [];

  for (const item of tests) {

    let timer;

    try {

      await Promise.race([

        Promise.resolve().then(
          () => item.handler()
        ),

        new Promise((_, reject) => {

          timer = setTimeout(

            () => reject(
              new Error("TEST_TIMEOUT")
            ),

            5000

          );

        })

      ]);

      passed++;

      console.log(
        "[PASS] " + item.name
      );

    } catch (error) {

      failed++;

      failures.push({

        name: item.name,

        error: String(
          error?.message || error
        )

      });

      console.error(

        "[FAIL] " + item.name,

        error

      );

    } finally {

      clearTimeout(timer);

    }

  }

  console.log("");

  console.log(
    "===== FAILED CHECKS ====="
  );

  console.log(
    JSON.stringify(failures, null, 2)
  );

  console.log(

    "TOTAL=" +

    passed +

    "/" +

    tests.length

  );

  console.log(
    "FAILED=" + failed
  );

  if (

    tests.length > 0 &&

    passed === tests.length &&

    failed === 0

  ) {

    console.log(
      "[SUCCESS] LSP_ACCOUNT_CONTEXT_EXTENDED_LAB"
    );

  } else {

    console.error(
      "[FAILED] LSP_ACCOUNT_CONTEXT_EXTENDED_LAB"
    );

    process.exitCode = 1;

  }

}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;

});
