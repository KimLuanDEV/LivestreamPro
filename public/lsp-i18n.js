
/* ==========================================
   LIVESTREAM PRO
GLOBAL LANGUAGE ENGINE V1.0A.4
ACCOUNT CONTEXT ENGINE
========================================== */

(function (global) {

  "use strict";

  if (global.LSPi18n) return;

  const VERSION = "1.0A.4";

  const DEFAULT_LANGUAGE = "en";

  const STORAGE_PREFIX = "lsp_language_v1:";

  /* ==========================================
     SUPPORTED LANGUAGES
  ========================================== */

  const LANGUAGES = Object.freeze({
    en: "English",
    vi: "Tiếng Việt",
    "zh-CN": "简体中文",
    "zh-TW": "繁體中文",
    ja: "日本語",
    ko: "한국어",
    th: "ภาษาไทย",
    id: "Bahasa Indonesia",
    fil: "Filipino",
    es: "Español",
    fr: "Français",
    ru: "Русский"
  });

  // Chỉ kích hoạt các gói đã triển khai.
  const AVAILABLE = Object.freeze([
    "en",
    "vi"
  ]);

  const dictionaries = new Map();

  const pending = new Map();

  let currentLanguage = DEFAULT_LANGUAGE;

  let activeStorageKey = null;

/* ==========================================
   ACCOUNT CONTEXT STATE V1.0A.4
========================================== */

let observedStorageKey = null;

let accountContextVersion = 0;

let activeContextVersion = 0;

  let initialized = false;

  let requestVersion = 0;

  let lastError = null;

  let initPromise = null;

  /* ==========================================
     ACCOUNT STORAGE
  ========================================== */

  function getStorageKey() {

    try {

      const profile = JSON.parse(
        global.localStorage.getItem(
          "user_profile"
        ) || "{}"
      );

      const uid = String(
        profile?.uid ?? ""
      );

      if (/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {

        return STORAGE_PREFIX + uid;

      }

    } catch (_) {}

    return STORAGE_PREFIX + "guest";

  }



/* ==========================================
   ACCOUNT CONTEXT ENGINE V1.0A.4
========================================== */

function emitAccountContextEvent(type) {

  if (
    typeof global.CustomEvent !== "function"
  ) {
    return;
  }

  global.dispatchEvent(
    new global.CustomEvent(type, {
      detail: {
        contextVersion: accountContextVersion,
        language: currentLanguage,
        ready: isAccountContextReady(),
        version: VERSION
      }
    })
  );

}

function observeAccountContext() {

  const storageKey = getStorageKey();

  if (observedStorageKey !== storageKey) {

    const hadContext =
      observedStorageKey !== null;

    observedStorageKey = storageKey;

    accountContextVersion++;

    requestVersion++;

    if (hadContext) {

      emitAccountContextEvent(
        "lsp:account-context-changing"
      );

    }

  }

  return storageKey;

}

function isAccountContextReady() {

  return (
    initialized &&
    observedStorageKey === getStorageKey() &&
    activeStorageKey === observedStorageKey &&
    activeContextVersion === accountContextVersion
  );

}

function getAccountContext() {

  return {
    version: accountContextVersion,
    ready: isAccountContextReady()
  };

}


  function isSupported(language) {

    return (
      typeof language === "string" &&
      AVAILABLE.includes(language)
    );

  }

  function readLanguage(key) {

    try {

      const saved =
        global.localStorage.getItem(key);

      if (isSupported(saved)) {

        return saved;

      }

    } catch (_) {}

    return DEFAULT_LANGUAGE;

  }

  function saveLanguage(key, language) {

    try {

      global.localStorage.setItem(
        key,
        language
      );

      return true;

    } catch (_) {

      return false;

    }

  }

  /* ==========================================
     DICTIONARY VALIDATION
  ========================================== */

  function validateDictionary(data) {

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data)
    ) {

      throw new Error(
        "INVALID_LANGUAGE_DICTIONARY"
      );

    }

    const entries = Object.entries(data);

    if (entries.length > 20000) {

      throw new Error(
        "LANGUAGE_DICTIONARY_TOO_LARGE"
      );

    }

    const clean = Object.create(null);

    for (const [key, value] of entries) {

      if (
        !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(key) ||
        key.length > 160 ||
        key.split(".").some(part =>
          [
            "__proto__",
            "constructor",
            "prototype"
          ].includes(part)
        ) ||
        typeof value !== "string" ||
        value.length > 10000
      ) {

        throw new Error(
          "INVALID_LANGUAGE_ENTRY"
        );

      }

      clean[key] = value;

    }

    return Object.freeze(clean);

  }

  /* ==========================================
     DICTIONARY LOADER & CACHE
  ========================================== */

  async function loadDictionary(language) {

    if (!isSupported(language)) {

      throw new Error(
        "UNSUPPORTED_LANGUAGE"
      );

    }

    if (dictionaries.has(language)) {

      return dictionaries.get(language);

    }

    if (pending.has(language)) {

      return pending.get(language);

    }

    const task = (async () => {

      const response = await global.fetch(
        "/locales/" +
        encodeURIComponent(language) +
        ".json?v=20261210-b44",
        {
          credentials: "same-origin",
          cache: "no-cache"
        }
      );

      if (!response.ok) {

        throw new Error(
          "LANGUAGE_LOAD_FAILED:" +
          response.status
        );

      }

      const data = validateDictionary(
        await response.json()
      );

      dictionaries.set(language, data);

      return data;

    })();

    pending.set(language, task);

    try {

      return await task;

    } finally {

      pending.delete(language);

    }

  }

  /* ==========================================
     TRANSLATION API
  ========================================== */

  function t(key, params = {}, fallback) {

    if (typeof key !== "string") {

      return "";

    }

    const selected =
      dictionaries.get(currentLanguage);

    const english =
      dictionaries.get(DEFAULT_LANGUAGE);

    let value =
      selected?.[key] ??
      english?.[key] ??
      (
        typeof fallback === "string"
          ? fallback
          : key
      );

    value = value.replace(
      /\{([a-zA-Z0-9_]+)\}/g,
      (match, name) => {

        if (
          params &&
          Object.hasOwn(params, name)
        ) {

          return String(params[name]);

        }

        return match;

      }
    );

    return value;

  }

  /* ==========================================
     SAFE DOM TRANSLATION
  ========================================== */

  const SELECTOR = [
    "[data-i18n]",
    "[data-i18n-placeholder]",
    "[data-i18n-title]",
    "[data-i18n-aria-label]"
  ].join(",");

  function translateElement(element) {

    if (

element.closest(
  '[data-i18n-ignore], [translate="no"], ' +
  'script, style, [contenteditable]:not([contenteditable="false"])'
)

    ) {

      return;

    }

    const key =
      element.getAttribute("data-i18n");

    // Không xóa icon hoặc các element con.
    if (
      key &&
      element.children.length === 0 &&
![
  "INPUT",
  "SELECT",
  "OPTION",
  "TEXTAREA"
].includes(element.tagName)
    ) {

const translated = t(
  key,
  {},
  element.textContent
);

if (element.textContent !== translated) {

  element.textContent = translated;

}

    }

    const attributes = [
      ["data-i18n-placeholder", "placeholder"],
      ["data-i18n-title", "title"],
      ["data-i18n-aria-label", "aria-label"]
    ];

    for (const [source, target] of attributes) {

      const attributeKey =
        element.getAttribute(source);

      if (attributeKey) {

const translated = t(
  attributeKey,
  {},
  element.getAttribute(target) || ""
);

if (
  element.getAttribute(target) !== translated
) {

  element.setAttribute(
    target,
    translated
  );

}

      }

    }

  }

  function apply(root = global.document) {

    if (!root) return;

    if (
      typeof root.matches === "function" &&
      root.matches(SELECTOR)
    ) {

      translateElement(root);

    }

    if (
      typeof root.querySelectorAll !== "function"
    ) {

      return;

    }

    for (
      const element of
      root.querySelectorAll(SELECTOR)
    ) {

      translateElement(element);

    }

  }

  /* ==========================================
     LANGUAGE CHANGE EVENT
  ========================================== */

  function emitChange(previousLanguage) {

    if (
      typeof global.CustomEvent !== "function"
    ) {

      return;

    }

    global.dispatchEvent(
      new global.CustomEvent(
        "lsp:language-changed",
        {
          detail: {
            language: currentLanguage,
            previousLanguage,
            version: VERSION
          }
        }
      )
    );

  }

  /* ==========================================
     LANGUAGE CHANGE & RACE PROTECTION
  ========================================== */

  async function setLanguage(
    language,
    options = {}
  ) {

    if (!isSupported(language)) {

      return {
        ok: false,
        error: "UNSUPPORTED_LANGUAGE"
      };

    }

const storageKey = observeAccountContext();

const contextVersion = accountContextVersion;

const requestId = ++requestVersion;

    try {

      await loadDictionary(DEFAULT_LANGUAGE);

      await loadDictionary(language);

if (
  requestId !== requestVersion ||
  contextVersion !== accountContextVersion ||
  storageKey !== getStorageKey()
) {

        return {
          ok: false,
          error: "LANGUAGE_REQUEST_SUPERSEDED"
        };

      }

const previousLanguage =
  currentLanguage;

const accountContextChanged =
  activeStorageKey !== storageKey ||
  activeContextVersion !== contextVersion;

currentLanguage = language;

activeStorageKey = storageKey;

activeContextVersion = contextVersion;

initialized = true;

lastError = null;

      let persisted = null;

      if (options.persist !== false) {

        persisted = saveLanguage(
          storageKey,
          language
        );

      }

      if (global.document?.documentElement) {

        global.document.documentElement.lang =
          language;

      }

apply();

if (accountContextChanged) {

  emitAccountContextEvent(
    "lsp:account-context-changed"
  );

}

if (
  previousLanguage !== currentLanguage
) {

  emitChange(previousLanguage);

}

return {
  ok: true,
  language: currentLanguage,
  persisted
};

    } catch (error) {

if (
  requestId !== requestVersion ||
  contextVersion !== accountContextVersion ||
  storageKey !== getStorageKey()
) {

        return {
          ok: false,
          error: "LANGUAGE_REQUEST_SUPERSEDED"
        };

      }

      lastError = String(
        error?.message || error
      );

      return {
        ok: false,
        error: lastError
      };

    }

  }

  /* ==========================================
     INITIALIZATION
  ========================================== */


async function init() {

  const key = observeAccountContext();

  const contextVersion = accountContextVersion;

  if (isAccountContextReady()) {

    return {
      ok: true,
      language: currentLanguage
    };

  }

  if (
    initPromise?.key === key &&
    initPromise?.contextVersion === contextVersion
  ) {

    return initPromise.task;

  }

  const task = (async () => {

    const language = readLanguage(key);

    const result = await setLanguage(
      language,
      { persist: false }
    );

    if (
      !result.ok &&
      result.error !==
        "LANGUAGE_REQUEST_SUPERSEDED" &&
      language !== DEFAULT_LANGUAGE &&
      contextVersion === accountContextVersion &&
      key === getStorageKey()
    ) {

      return setLanguage(
        DEFAULT_LANGUAGE,
        { persist: false }
      );

    }

    return result;

  })();

  initPromise = {
    key,
    contextVersion,
    task
  };

  try {

    return await task;

  } finally {

    if (initPromise?.task === task) {

      initPromise = null;

    }

  }

}



  /* ==========================================
     CROSS-TAB SYNCHRONIZATION
  ========================================== */

  global.addEventListener(
    "storage",
    event => {

      const key = getStorageKey();

      if (
        event.key !== key &&
        event.key !== null &&
        event.key !== "user_profile"
      ) {

        return;

      }

      void setLanguage(
        readLanguage(key),
        { persist: false }
      );

    }
  );

  /* ==========================================
     PUBLIC API
  ========================================== */

global.LSPi18n = Object.freeze({

  version: VERSION,

  init,

  getAccountContext,

  t,

    apply,

    setLanguage,

    getLanguage() {

      return currentLanguage;

    },

    getLanguages() {

      return Object.entries(LANGUAGES).map(
        ([code, name]) => ({
          code,
          name,
          available: isSupported(code)
        })
      );

    },

    reset() {

      return setLanguage(
        DEFAULT_LANGUAGE
      );

    },

    report() {

      return {
        version: VERSION,
        initialized,
        language: currentLanguage,
        defaultLanguage: DEFAULT_LANGUAGE,
        supportedLanguages:
          Object.keys(LANGUAGES).length,
        availableLanguages: [...AVAILABLE],
        cachedLanguages:
          [...dictionaries.keys()],
        pendingRequests: pending.size,
        lastError
      };

    }

  });

})(window);
