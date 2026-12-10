
/* ==========================================
   LSP GLOBAL LANGUAGE ENGINE
   CORE FOUNDATION LAB V1.0A.2
========================================== */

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

function createEnvironment(options = {}) {

  const storage = options.storage || new Map();

  const listeners = new Map();

  const events = [];

  const requests = [];

  const packs = options.packs || { en, vi };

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

        return storage.get(key) ?? null;

      },

      setItem(key, value) {

        if (options.storageBlocked) {

          throw new Error("STORAGE_BLOCKED");

        }

        storage.set(key, String(value));

      }

    },

    async fetch(url) {

      requests.push(url);

      const match = url.match(
        /^\/locales\/([^/]+)\.json\?/
      );

      if (!match) {

        throw new Error("INVALID_URL");

      }

      const language =
        decodeURIComponent(match[1]);

      if (options.delay?.[language]) {

        await new Promise(resolve =>
          setTimeout(
            resolve,
            options.delay[language]
          )
        );

      }

      return {

        ok: Object.hasOwn(packs, language),

        status:
          Object.hasOwn(packs, language)
            ? 200
            : 404,

        async json() {

          return packs[language];

        }

      };

    },

    addEventListener(type, handler) {

      listeners.set(type, handler);

    },

    dispatchEvent(event) {

      events.push(event);

      return true;

    },

    CustomEvent: class {

      constructor(type, options) {

        this.type = type;

        this.detail = options.detail;

      }

    }

  };

  vm.runInNewContext(
    source,
    { window, console }
  );

  return {
    api: window.LSPi18n,
    window,
    storage,
    requests,
    listeners,
    events
  };

}

let passed = 0;

let failed = 0;

async function test(name, handler) {

  try {

    await handler();

    passed++;

    console.log("[PASS] " + name);

  } catch (error) {

    failed++;

    console.error(
      "[FAIL] " + name,
      error.message
    );

  }

}

async function main() {

  console.log(
    "===== LSP LANGUAGE CORE LAB V1.0A.2 ====="
  );

  await test("DICTIONARY_KEY_PARITY", () => {

    assert.deepEqual(
      Object.keys(en).sort(),
      Object.keys(vi).sort()
    );

  });

  await test("DEFAULT_ENGLISH", async () => {

    const { api } = createEnvironment();

    assert.equal((await api.init()).ok, true);

    assert.equal(api.getLanguage(), "en");

    assert.equal(
      api.t("common.settings"),
      "Settings"
    );

  });

  await test("VIETNAMESE_SWITCH", async () => {

    const { api } = createEnvironment();

    await api.init();

    assert.equal(
      (await api.setLanguage("vi")).ok,
      true
    );

    assert.equal(
      api.t("common.settings"),
      "Cài đặt"
    );

  });

  await test("PERSISTENT_LANGUAGE", async () => {

    const first = createEnvironment();

    await first.api.setLanguage("vi");

    const second = createEnvironment({
      storage: first.storage
    });

    await second.api.init();

    assert.equal(
      second.api.getLanguage(),
      "vi"
    );

  });

  await test("ACCOUNT_ISOLATION", async () => {

    const env = createEnvironment();

    env.storage.set(
      "user_profile",
      JSON.stringify({ uid: "100001" })
    );

    await env.api.setLanguage("vi");

    env.storage.set(
      "user_profile",
      JSON.stringify({ uid: "100002" })
    );

    await env.api.init();

    assert.equal(
      env.api.getLanguage(),
      "en"
    );

    env.storage.set(
      "user_profile",
      JSON.stringify({ uid: "100001" })
    );

    await env.api.init();

    assert.equal(
      env.api.getLanguage(),
      "vi"
    );

  });

  await test("INVALID_LANGUAGE_REJECTED", async () => {

    const { api } = createEnvironment();

    const result = await api.setLanguage(
      "../../server"
    );

    assert.equal(result.ok, false);

    assert.equal(
      result.error,
      "UNSUPPORTED_LANGUAGE"
    );

  });

  await test("UNAVAILABLE_LANGUAGE_REJECTED", async () => {

    const { api } = createEnvironment();

    assert.equal(
      (await api.setLanguage("ja")).ok,
      false
    );

  });

  await test("ENGLISH_FALLBACK", async () => {

    const { api } = createEnvironment({
      packs: {
        en,
        vi: {}
      }
    });

    await api.setLanguage("vi");

    assert.equal(
      api.t("common.settings"),
      "Settings"
    );

  });

  await test("MISSING_KEY_FALLBACK", async () => {

    const { api } = createEnvironment();

    await api.init();

    assert.equal(
      api.t("unknown.key", {}, "Fallback"),
      "Fallback"
    );

  });

  await test("PARAMETER_INTERPOLATION", async () => {

    const { api } = createEnvironment();

    await api.setLanguage("vi");

    assert.equal(
      api.t(
        "live.viewerCount",
        { count: 20 }
      ),
      "Người xem: 20"
    );

  });

  await test("DICTIONARY_CACHE", async () => {

    const env = createEnvironment();

    await env.api.init();

    await env.api.setLanguage("vi");

    await env.api.setLanguage("en");

    await env.api.setLanguage("vi");

    assert.equal(env.requests.length, 2);

  });

  await test("CONCURRENT_INIT", async () => {

    const env = createEnvironment();

    const results = await Promise.all([
      env.api.init(),
      env.api.init(),
      env.api.init()
    ]);

    assert.equal(
      results.every(result => result.ok),
      true
    );

    assert.equal(env.requests.length, 1);

  });

  await test("RACE_PROTECTION", async () => {

    const { api } = createEnvironment({
      delay: { vi: 50 }
    });

    await api.init();

    const first = api.setLanguage("vi");

    const second = api.setLanguage("en");

    const results = await Promise.all([
      first,
      second
    ]);

    assert.equal(results[0].ok, false);

    assert.equal(results[1].ok, true);

    assert.equal(api.getLanguage(), "en");

  });

  await test("FAILED_PACK_PRESERVES_LANGUAGE", async () => {

    const { api } = createEnvironment({
      packs: { en }
    });

    await api.init();

    assert.equal(
      (await api.setLanguage("vi")).ok,
      false
    );

    assert.equal(api.getLanguage(), "en");

  });

  await test("INVALID_DICTIONARY_REJECTED", async () => {

    const { api } = createEnvironment({
      packs: {
        en,
        vi: {
          "common.settings": 123
        }
      }
    });

    await api.init();

    assert.equal(
      (await api.setLanguage("vi")).ok,
      false
    );

  });

  await test("PROTOTYPE_KEY_REJECTED", async () => {

    const { api } = createEnvironment({
      packs: {
        en,
        vi: JSON.parse(
          '{"__proto__":"invalid"}'
        )
      }
    });

    await api.init();

    assert.equal(
      (await api.setLanguage("vi")).ok,
      false
    );

  });

  await test("LANGUAGE_CHANGE_EVENT", async () => {

    const env = createEnvironment();

    await env.api.init();

    await env.api.setLanguage("vi");

    assert.equal(
      env.events.at(-1).type,
      "lsp:language-changed"
    );

    assert.equal(
      env.events.at(-1).detail.language,
      "vi"
    );

  });

  await test("DOCUMENT_LANGUAGE_UPDATED", async () => {

    const env = createEnvironment();

    await env.api.setLanguage("vi");

    assert.equal(
      env.window.document.documentElement.lang,
      "vi"
    );

  });

  await test("STORAGE_BLOCKED_SAFE", async () => {

    const { api } = createEnvironment({
      storageBlocked: true
    });

    const result =
      await api.setLanguage("vi");

    assert.equal(result.ok, true);

    assert.equal(result.persisted, false);

    assert.equal(api.getLanguage(), "vi");

  });

  await test("RESET_TO_ENGLISH", async () => {

    const { api } = createEnvironment();

    await api.setLanguage("vi");

    await api.reset();

    assert.equal(api.getLanguage(), "en");

  });

  await test("CROSS_TAB_SYNC", async () => {

    const env = createEnvironment();

    await env.api.init();

    env.storage.set(
      "lsp_language_v1:guest",
      "vi"
    );

    const handler =
      env.listeners.get("storage");

    handler({
      key: "lsp_language_v1:guest"
    });

    await new Promise(resolve =>
      setTimeout(resolve, 20)
    );

    assert.equal(
      env.api.getLanguage(),
      "vi"
    );

  });

  await test("LANGUAGE_REPORT", async () => {

    const { api } = createEnvironment();

    await api.init();

    const report = api.report();

    assert.equal(report.initialized, true);

    assert.equal(
      report.supportedLanguages,
      12
    );

    assert.equal(
      report.availableLanguages.length,
      2
    );

    assert.equal(
      report.pendingRequests,
      0
    );

  });

  console.log("");

  console.log(
    "TOTAL=" +
    passed +
    "/" +
    (passed + failed)
  );

  console.log("FAILED=" + failed);

  if (failed > 0) {

    process.exitCode = 1;

  } else {

    console.log(
      "[SUCCESS] LSP_LANGUAGE_CORE_LAB"
    );

  }

}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;

});
