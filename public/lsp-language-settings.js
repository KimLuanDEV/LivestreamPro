
/* ==========================================
   LSP LANGUAGE SETTINGS V1.0B.4
========================================== */
(function initializeLanguageSettings() {

  "use strict";

const VERSION = "1.0B.4.5.1";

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

/* ==========================================
   LANGUAGE MODAL STATE V1.0B.3
========================================== */

let modalInitialized = false;

let selectedLanguage = null;

/* ==========================================
   MODAL ACCOUNT CONTEXT STATE
========================================== */

let modalContextVersion = null;

let modalOpenCount = 0;

let modalLastError = null;

/* ==========================================
   LANGUAGE APPLY STATE V1.0B.4
========================================== */

let languageApplyInProgress = false;

let languageApplyCount = 0;

let languageApplySuccessCount = 0;

let languageApplyFailureCount = 0;

let languageApplyLastError = null;

let languageApplyLastResult = null;

let languageApplyTarget = null;

/* ==========================================
   APPLY ACCOUNT CONTEXT STATE
========================================== */

let languageApplyContextVersion = null;

const LANGUAGE_SECONDARY_NAMES = Object.freeze({

  en: "English",

  vi: "Vietnamese",

  "zh-CN": "Simplified Chinese",

  "zh-TW": "Traditional Chinese",

  ja: "Japanese",

  ko: "Korean",

  th: "Thai",

  id: "Indonesian",

  fil: "Filipino",

  es: "Spanish",

  fr: "French",

  ru: "Russian"

});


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


/* ==========================================
   LANGUAGE MODAL CONTROLLER V1.0B.3
========================================== */

function getModalElements() {

  return {

    entry: document.getElementById(
      "btnProfileLanguage"
    ),

    modal: document.getElementById(
      "lspLanguageModal"
    ),

    current: document.getElementById(
      "lspLanguageModalCurrent"
    ),

    options: document.getElementById(
      "lspLanguageOptions"
    ),

    close: document.getElementById(
      "lspLanguageClose"
    ),

    cancel: document.getElementById(
      "lspLanguageCancel"
    ),

    apply: document.getElementById(
      "lspLanguageApply"
    ),

    applySpinner: document.getElementById(
      "lspLanguageApplySpinner"
    ),

    applyLabel: document.getElementById(
      "lspLanguageApplyLabel"
    ),

    status: document.getElementById(
      "lspLanguageStatus"
    )

  };

}

function getAvailableLanguageCodes() {

  const engine = window.LSPi18n;

  if (!engine) return [];

  const report = engine.report();

  return Array.isArray(report.availableLanguages)
    ? report.availableLanguages
    : [];

}

function isAvailableLanguage(language) {

  return Object.hasOwn(
    LANGUAGE_NAMES,
    language
  ) && getAvailableLanguageCodes().includes(
    language
  );

}

function createLanguageOption(language) {

  const engine = window.LSPi18n;

  const available =
    isAvailableLanguage(language);

  const current =
    engine.getLanguage() === language;

  const selected =
    selectedLanguage === language;

  const button = document.createElement("button");

  button.type = "button";

  button.className = "lsp-lang-option";

  button.dataset.languageCode = language;

  button.setAttribute("role", "radio");

  button.setAttribute(
    "aria-checked",
    String(selected)
  );

  button.disabled =
    !available ||
    languageApplyInProgress;

  button.tabIndex =
    available &&
    selected &&
    !languageApplyInProgress
      ? 0
      : -1;

  const text = document.createElement("span");

  text.className = "lsp-lang-option-text";

  text.setAttribute("data-i18n-ignore", "");

  text.setAttribute("translate", "no");

  const nativeName =
    document.createElement("span");

  nativeName.className = "lsp-lang-native";

  nativeName.textContent =
    getLanguageName(language);

  nativeName.lang = language;

  const secondary =
    document.createElement("span");

  secondary.className = "lsp-lang-secondary";

  secondary.textContent =
    LANGUAGE_SECONDARY_NAMES[language];

  secondary.lang = "en";

  text.append(nativeName, secondary);

  const status = document.createElement("span");

  status.className = "lsp-lang-option-status";

  if (!available) {

    status.dataset.i18n =
      "language.comingSoon";

    status.textContent = engine.t(
      "language.comingSoon"
    );

  } else if (current) {

    status.dataset.i18n =
      "language.current";

    status.textContent = engine.t(
      "language.current"
    );

  }

  const radio = document.createElement("span");

  radio.className = "lsp-lang-radio";

  radio.setAttribute("aria-hidden", "true");

  button.append(text, status, radio);

  return button;

}

function renderLanguageModal() {

  const engine = window.LSPi18n;

  const elements = getModalElements();

  if (
    !engine ||
    !elements.modal ||
    !elements.current ||
    !elements.options ||
    !elements.apply
  ) {

    return false;

  }

  const currentLanguage =
    engine.getLanguage();

  elements.current.textContent =
    getLanguageName(currentLanguage);

  if (!isAvailableLanguage(selectedLanguage)) {

    selectedLanguage = currentLanguage;

  }

  const fragment =
    document.createDocumentFragment();

  for (const language of Object.keys(
    LANGUAGE_NAMES
  )) {

    fragment.appendChild(
      createLanguageOption(language)
    );

  }

  elements.options.replaceChildren(fragment);

  /*
    Apply button state follows controller eligibility.
    Selection must not change the engine yet.
  */

syncLanguageApplyBusyUI();

engine.apply(elements.modal);

return true;

}

function selectModalLanguage(
  language,
  moveFocus = false
) {

  const elements = getModalElements();

  if (
    languageApplyInProgress ||
    !elements.modal?.open ||
    !isAvailableLanguage(language)
  ) {

    return false;

  }

  selectedLanguage = language;

  for (const option of elements.options.querySelectorAll(
    ".lsp-lang-option"
  )) {

    const selected =
      option.dataset.languageCode === language;

    option.setAttribute(
      "aria-checked",
      String(selected)
    );

    option.tabIndex =
      selected && !option.disabled ? 0 : -1;

    if (selected && moveFocus) {

      option.focus({ preventScroll: true });

      option.scrollIntoView({
        block: "nearest"
      });

    }

  }

  syncLanguageApplyButton();

  return true;

}




/* ==========================================
   MODAL ACCOUNT CONTEXT VALIDATION
========================================== */

function getReadyAccountContext() {

  const context =
    window.LSPi18n?.getAccountContext?.();

  if (
    !context ||
    context.ready !== true ||
    !Number.isInteger(context.version) ||
    context.version < 1
  ) {

    return null;

  }

  return context;

}

function isModalAccountContextValid() {

  const context = getReadyAccountContext();

  return !!(
    context &&
    modalContextVersion === context.version
  );

}




function openLanguageModal() {

const engine = window.LSPi18n;

const elements = getModalElements();

const context = getReadyAccountContext();

if (
  languageApplyInProgress ||
  !modalInitialized ||
  !engine ||
  !context ||
  !elements.modal ||
  elements.modal.open
) {

    return false;

  }

try {

  modalContextVersion = context.version;

  selectedLanguage =
    engine.getLanguage();

    elements.status.hidden = true;

    elements.status.textContent = "";

    if (!renderLanguageModal()) {

      throw new Error(
        "LANGUAGE_MODAL_RENDER_FAILED"
      );

    }

    elements.modal.showModal();

    modalOpenCount++;

    modalLastError = null;

    selectModalLanguage(
      selectedLanguage,
      true
    );

    return true;

  } catch (error) {

    if (elements.modal.open) {

      elements.modal.close();

    }

selectedLanguage = null;

modalContextVersion = null;

syncLanguageApplyButton();

    modalLastError = String(
      error?.message ||
      "LANGUAGE_MODAL_OPEN_FAILED"
    );

    console.warn(
      "[LSP LANGUAGE MODAL]",
      modalLastError
    );

    return false;

  }

}

function closeLanguageModal() {

  if (languageApplyInProgress) {

    return false;

  }

  const elements = getModalElements();

selectedLanguage = null;

modalContextVersion = null;

syncLanguageApplyButton();

  if (!elements.modal?.open) {

    return false;

  }

  elements.modal.close();

  return true;

}

function handleLanguageOptionClick(event) {

  if (
    languageApplyInProgress ||
    !isModalAccountContextValid()
  ) {

    return;

  }

  if (!(event.target instanceof Element)) {

    return;

  }

  const elements = getModalElements();

  const option = event.target.closest(
    ".lsp-lang-option"
  );

  if (
    !option ||
    option.disabled ||
    !elements.options.contains(option)
  ) {

    return;

  }

  selectModalLanguage(
    option.dataset.languageCode,
    true
  );

}

function handleLanguageOptionKeydown(event) {

  if (
    languageApplyInProgress ||
    !isModalAccountContextValid()
  ) {

    event.preventDefault();

    return;

  }

  const supportedKeys = [

    "ArrowUp",

    "ArrowDown",

    "ArrowLeft",

    "ArrowRight",

    "Home",

    "End"

  ];

  if (!supportedKeys.includes(event.key)) {

    return;

  }

  const available =
    getAvailableLanguageCodes();

  if (!available.length) return;

  event.preventDefault();

  let index = available.indexOf(
    selectedLanguage
  );

  if (event.key === "Home") {

    index = 0;

  } else if (event.key === "End") {

    index = available.length - 1;

  } else if (
    event.key === "ArrowUp" ||
    event.key === "ArrowLeft"
  ) {

    index =
      (index - 1 + available.length) %
      available.length;

  } else {

    index =
      (index + 1) % available.length;

  }

  selectModalLanguage(
    available[index],
    true
  );

}



/* ==========================================
   LANGUAGE APPLY CONTROLLER V1.0B.4
========================================== */


function canApplySelectedLanguage() {

  const engine = window.LSPi18n;

  const elements = getModalElements();

  return !!(

    modalInitialized &&

    engine &&

    elements.modal?.open &&

    isModalAccountContextValid() &&

    !languageApplyInProgress &&

    isAvailableLanguage(selectedLanguage) &&

    selectedLanguage !== engine.getLanguage()

  );

}



/* ==========================================
   LANGUAGE APPLY BUTTON STATE V1.0B.4.3
========================================== */

function syncLanguageApplyButton() {

  const elements = getModalElements();

  if (!elements.apply) {

    return false;

  }

  const enabled = canApplySelectedLanguage();

  elements.apply.disabled = !enabled;

  elements.apply.setAttribute(
    "aria-disabled",
    String(!enabled)
  );

  return enabled;

}



/* ==========================================
   LANGUAGE APPLY BUSY UI V1.0B.4.4
========================================== */

function syncLanguageApplyBusyUI() {

  const engine = window.LSPi18n;

  const elements = getModalElements();

  if (
    !engine ||
    !elements.modal ||
    !elements.options ||
    !elements.apply ||
    !elements.applySpinner ||
    !elements.applyLabel ||
    !elements.cancel ||
    !elements.close
  ) {

    return false;

  }

  const busy = languageApplyInProgress;

  const contextBlocked =
  elements.modal.open &&
  !isModalAccountContextValid();



  elements.modal.setAttribute(
    "aria-busy",
    String(busy)
  );

  elements.applySpinner.hidden = !busy;

  const labelKey = busy
    ? "language.applying"
    : "language.apply";

  elements.applyLabel.dataset.i18n =
    labelKey;

  elements.applyLabel.textContent =
    engine.t(labelKey);

  elements.cancel.disabled = busy;

  elements.cancel.setAttribute(
    "aria-disabled",
    String(busy)
  );

  elements.close.disabled = busy;

  elements.close.setAttribute(
    "aria-disabled",
    String(busy)
  );

  for (const option of elements.options.querySelectorAll(
    ".lsp-lang-option"
  )) {

    const language =
      option.dataset.languageCode;

    const available =
      isAvailableLanguage(language);

const disabled =
  busy ||
  contextBlocked ||
  !available;

    option.disabled = disabled;

    option.setAttribute(
      "aria-disabled",
      String(disabled)
    );

    option.tabIndex =
      !disabled &&
      language === selectedLanguage
        ? 0
        : -1;

  }

  syncLanguageApplyButton();

  return true;

}




/* ==========================================
   IN-FLIGHT APPLY CONTEXT VALIDATION
========================================== */

function isApplyAccountContextValid(contextVersion) {

  const context = getReadyAccountContext();

  return !!(
    context &&
    Number.isInteger(contextVersion) &&
    context.version === contextVersion
  );

}



async function applySelectedLanguage() {

  if (!canApplySelectedLanguage()) {

    return {

      ok: false,

      error: languageApplyInProgress
        ? "LANGUAGE_APPLY_BUSY"
        : "LANGUAGE_APPLY_NOT_ALLOWED"

    };

  }


const engine = window.LSPi18n;

const context = getReadyAccountContext();

if (
  !context ||
  modalContextVersion !== context.version
) {

  return {
    ok: false,
    error: "LANGUAGE_APPLY_CONTEXT_INVALID"
  };

}

const contextVersion = context.version;

const targetLanguage =
  selectedLanguage;

const previousLanguage =
  engine.getLanguage();


languageApplyInProgress = true;

languageApplyTarget = targetLanguage;

languageApplyContextVersion = contextVersion;

  languageApplyCount++;

languageApplyLastError = null;

languageApplyLastResult = null;

try {

 syncLanguageApplyBusyUI();

    const result = await engine.setLanguage(

      targetLanguage,

      { persist: true }

    );

    if (!isApplyAccountContextValid(contextVersion)) {

  throw new Error(
    "LANGUAGE_APPLY_CONTEXT_CHANGED"
  );

}


    if (!result?.ok) {

      throw new Error(

        result?.error ||

        "LANGUAGE_APPLY_FAILED"

      );

    }

    if (

      result.language !== targetLanguage ||

      engine.getLanguage() !== targetLanguage

    ) {

      throw new Error(

        "LANGUAGE_REQUEST_SUPERSEDED"

      );

    }

    if (result.persisted !== true) {

      languageApplyFailureCount++;

      languageApplyLastError =
        "LANGUAGE_PERSIST_FAILED";

      languageApplyLastResult = {

        ok: false,

        applied: true,

        persisted: false,

        previousLanguage,

        language: engine.getLanguage(),

        error: languageApplyLastError

      };

      return {

        ...languageApplyLastResult

      };

    }

    languageApplySuccessCount++;

    languageApplyLastResult = {

      ok: true,

      applied: true,

      persisted: true,

      previousLanguage,

      language: targetLanguage,

      error: null

    };

    return {

      ...languageApplyLastResult

    };


} catch (error) {

  const contextChanged =
    !isApplyAccountContextValid(contextVersion);

  languageApplyFailureCount++;

  languageApplyLastError = contextChanged

    ? "LANGUAGE_APPLY_CONTEXT_CHANGED"

    : String(
        error?.message ||
        "LANGUAGE_APPLY_FAILED"
      );

  languageApplyLastResult = {
    ok: false,

    applied: contextChanged

      ? null

      : engine.getLanguage() === targetLanguage,

    persisted: null,

    previousLanguage,

    language: contextChanged

      ? null

      : engine.getLanguage(),

    error: languageApplyLastError
  };

  console.warn(
    "[LSP LANGUAGE APPLY]",
    languageApplyLastError
  );

  return {
    ...languageApplyLastResult
  };


} finally {

  languageApplyInProgress = false;

  languageApplyTarget = null;

  languageApplyContextVersion = null;

  syncLanguageApplyBusyUI();

}


}

/* ==========================================
   LANGUAGE APPLY DIAGNOSTIC REPORT
========================================== */

function applyReport() {

  return {

    version: VERSION,

    inProgress: languageApplyInProgress,

    targetLanguage: languageApplyTarget,

    contextVersion: languageApplyContextVersion,

    canApply: canApplySelectedLanguage(),

    applyCount: languageApplyCount,

    successCount: languageApplySuccessCount,

    failureCount: languageApplyFailureCount,

    lastError: languageApplyLastError,

    lastResult: languageApplyLastResult

      ? { ...languageApplyLastResult }

      : null

  };

}



/* =====================================================
   LANGUAGE APPLY CLICK HANDLER V1.0B.4.5
===================================================== */

function handleLanguageApplyClick(event) {

  event.preventDefault();

  if (!canApplySelectedLanguage()) {
    return;
  }

  void applySelectedLanguage().catch(error => {

    console.error(
      "[LSP LANGUAGE APPLY CLICK]",
      error
    );

  });

}




/* ==========================================
   ACCOUNT CONTEXT MODAL SYNCHRONIZATION
========================================== */

function handleAccountContextChanging() {

  const elements = getModalElements();

  modalContextVersion = null;

  selectedLanguage = null;

  if (elements.status) {

    elements.status.hidden = true;

    elements.status.textContent = "";

  }

  syncLanguageApplyBusyUI();

}

function handleAccountContextChanged() {

  const engine = window.LSPi18n;

  const elements = getModalElements();

  const context = getReadyAccountContext();

  if (!engine || !context) {

    handleAccountContextChanging();

    return;

  }

  render();

  if (!elements.modal?.open) {

    modalContextVersion = null;

    selectedLanguage = null;

    syncLanguageApplyBusyUI();

    return;

  }

  modalContextVersion = context.version;

  selectedLanguage = engine.getLanguage();

  if (elements.status) {

    elements.status.hidden = true;

    elements.status.textContent = "";

  }

  renderLanguageModal();

  syncLanguageApplyBusyUI();

}



function handleModalLanguageChanged() {

  const elements = getModalElements();

  if (!elements.modal?.open) return;


  if (!isModalAccountContextValid()) {

  handleAccountContextChanging();

  return;

}


  /*
    External language changes invalidate
    any pending modal selection.
  */

  selectedLanguage =
    window.LSPi18n.getLanguage();

  renderLanguageModal();

  selectModalLanguage(
    selectedLanguage,
    true
  );

}

function initializeLanguageModal() {

  if (modalInitialized) return true;

  const elements = getModalElements();

  if (Object.values(elements).some(
    element => !element
  )) {

    modalLastError =
      "LANGUAGE_MODAL_DOM_MISSING";

    return false;

  }

  if (
    typeof elements.modal.showModal !==
      "function" ||

    typeof elements.modal.close !==
      "function"
  ) {

    modalLastError =
      "LANGUAGE_MODAL_UNSUPPORTED";

    return false;

  }

  elements.entry.addEventListener(
    "click",
    openLanguageModal
  );

  elements.close.addEventListener(
    "click",
    closeLanguageModal
  );

  elements.cancel.addEventListener(
    "click",
    closeLanguageModal
  );

  elements.apply.addEventListener(
    "click",
    handleLanguageApplyClick
  );

  elements.options.addEventListener(
    "click",
    handleLanguageOptionClick
  );

  elements.options.addEventListener(
    "keydown",
    handleLanguageOptionKeydown
  );

  elements.modal.addEventListener(
    "cancel",
    event => {

      event.preventDefault();

      if (languageApplyInProgress) {

        return;

      }

      closeLanguageModal();

    }
  );

elements.modal.addEventListener(
  "close",
  () => {

    if (elements.modal.open) return;

    selectedLanguage = null;

    modalContextVersion = null;

    syncLanguageApplyButton();

    elements.status.hidden = true;

    elements.status.textContent = "";

      if (
        elements.entry.isConnected &&
        elements.entry.getClientRects().length
      ) {

        elements.entry.focus({
          preventScroll: true
        });

      }

    }
  );

window.addEventListener(
  "lsp:language-changed",
  handleModalLanguageChanged
);

window.addEventListener(
  "lsp:account-context-changing",
  handleAccountContextChanging
);

window.addEventListener(
  "lsp:account-context-changed",
  handleAccountContextChanged
);

modalInitialized = true;

  modalLastError = null;

elements.entry.disabled = false;

syncLanguageApplyBusyUI();

return true;
}

function modalReport() {

  const elements = getModalElements();

  return {

    version: VERSION,

    initialized: modalInitialized,

    open: !!elements.modal?.open,

    currentLanguage:
      window.LSPi18n?.getLanguage() || "en",

    selectedLanguage,

    contextVersion: modalContextVersion,


    optionCount:
      elements.options?.querySelectorAll(
        ".lsp-lang-option"
      ).length || 0,

    availableOptionCount:
      elements.options?.querySelectorAll(
        ".lsp-lang-option:not(:disabled)"
      ).length || 0,

    disabledOptionCount:
      elements.options?.querySelectorAll(
        ".lsp-lang-option:disabled"
      ).length || 0,

    applyEnabled:
      !!elements.apply &&
      !elements.apply.disabled,

    openCount: modalOpenCount,

    lastError: modalLastError

  };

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

if (!initializeLanguageModal()) {

  console.warn(
    "[LSP LANGUAGE MODAL]",
    modalLastError
  );

}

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

  report,

  modalReport,

  applyReport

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
