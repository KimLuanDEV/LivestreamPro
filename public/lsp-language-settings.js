
/* ==========================================
   LSP LANGUAGE SETTINGS V1.0B.2
========================================== */

(function initializeLanguageSettings() {

  "use strict";

  const VERSION = "1.0B.2";

  if (window.LSPLanguageSettings) return;

  const LANGUAGE_NAMES = Object.freeze({

    en: "English",

    vi: "Tiếng Việt",

    "zh-CN": "简体中文",

    "zh-TW": "繁體中文",

    ja: "日本語",

    ko: "한국어",

    th: "ไทย",

    id: "Bahasa Indonesia",

    fil: "Filipino",

    es: "Español",

    fr: "Français",

    ru: "Русский"

  });

  let initialized = false;

  let lastError = null;

  let initializationPromise = null;

  function getLanguageName(language) {

    return Object.hasOwn(
      LANGUAGE_NAMES,
      language
    )
      ? LANGUAGE_NAMES[language]
      : LANGUAGE_NAMES.en;

  }

  function render() {

    const engine = window.LSPi18n;

    const group = document.getElementById(
      "lspLanguageSettingsGroup"
    );

    const label = document.getElementById(
      "lspCurrentLanguageName"
    );

    if (!engine || !group || !label) {

      return false;

    }

    const language = engine.getLanguage();

    const languageName =
      getLanguageName(language);

    if (label.textContent.trim() !== languageName) {

      label.textContent = languageName;

    }

    engine.apply(group);

    return true;

  }

  async function init() {

    if (initialized) {

      return render();

    }

    if (initializationPromise) {

      return initializationPromise;

    }

    initializationPromise = (async function () {

      try {

        const engine = window.LSPi18n;

        if (!engine) {

          throw new Error(
            "LANGUAGE_ENGINE_MISSING"
          );

        }

        const result = await engine.init();

        if (!result.ok) {

          throw new Error(
            result.error ||
            "LANGUAGE_INIT_FAILED"
          );

        }

        if (!render()) {

          throw new Error(
            "LANGUAGE_SETTINGS_DOM_MISSING"
          );

        }

        window.addEventListener(
          "lsp:language-changed",
          render
        );

        initialized = true;

        lastError = null;

        console.info(
          "[LSP LANGUAGE SETTINGS]",
          VERSION,
          engine.getLanguage()
        );

        return true;

      } catch (error) {

        initialized = false;

        lastError = String(
          error?.message ||
          "LANGUAGE_SETTINGS_INIT_FAILED"
        );

        console.warn(
          "[LSP LANGUAGE SETTINGS]",
          lastError
        );

        return false;

      }

    })();

    try {

      return await initializationPromise;

    } finally {

      initializationPromise = null;

    }

  }

  function report() {

    const language =
      window.LSPi18n?.getLanguage() || "en";

    const label = document.getElementById(
      "lspCurrentLanguageName"
    );

    const button = document.getElementById(
      "btnProfileLanguage"
    );

    return {

      version: VERSION,

      initialized,

      engineAvailable: !!window.LSPi18n,

      language,

      languageName: getLanguageName(language),

      displayedLanguageName:
        label?.textContent.trim() || null,

      entryPresent: !!button,

      entryEnabled:
        !!button && !button.disabled,

      supportedLanguages:
        Object.keys(LANGUAGE_NAMES).length,

      lastError

    };

  }

  window.LSPLanguageSettings = Object.freeze({

    version: VERSION,

    init,

    render,

    getLanguageName,

    report

  });

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      init,
      { once: true }
    );

  } else {

    init();

  }

})();
