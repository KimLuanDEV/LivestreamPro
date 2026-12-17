
/* ==========================================
   LIVESTREAM PRO
   SMART DEVICE DETECTION ENGINE V1.0A.6
========================================== */

(function () {
  "use strict";

  function detectDevice() {

    const ua = navigator.userAgent || "";
    const platform = navigator.platform || "";
    const touchPoints = navigator.maxTouchPoints || 0;

    const isIPad =
      /iPad/i.test(ua) ||
      (platform === "MacIntel" && touchPoints > 1);

    const isIPhone = /iPhone|iPod/i.test(ua);

    const isIOS = isIPad || isIPhone;

    const isAndroid =
      !isIOS && /Android/i.test(ua);

    const isWindows = /Windows/i.test(ua);

    const isMac =
      !isIOS && /Macintosh|Mac OS X/i.test(ua);

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      navigator.standalone === true;

    const isInAppBrowser =
      /FBAN|FBAV|Instagram|TikTok|Line\/|Zalo|MicroMessenger/i.test(ua);

    let device = "OTHER";

    if (isIPad) device = "IPAD";
    else if (isIPhone) device = "IPHONE";
    else if (isAndroid) device = "ANDROID";
    else if (isWindows) device = "WINDOWS";
    else if (isMac) device = "MAC";

    let browser = "OTHER";

    if (isInAppBrowser) {
      browser = "IN_APP";
    } else if (/Edg|EdgiOS|EdgA/i.test(ua)) {
      browser = "EDGE";
    } else if (/SamsungBrowser/i.test(ua)) {
      browser = "SAMSUNG";
    } else if (/OPR|OPiOS/i.test(ua)) {
      browser = "OPERA";
    } else if (/Chrome|CriOS/i.test(ua)) {
      browser = "CHROME";
    } else if (/Firefox|FxiOS/i.test(ua)) {
      browser = "FIREFOX";
    } else if (/Safari/i.test(ua)) {
      browser = "SAFARI";
    }

    return Object.freeze({
      version: "1.1D.3B",
      device,
      browser,
      isIOS,
      isIPad,
      isIPhone,
      isAndroid,
      isWindows,
      isMac,
      isMobile: isIOS || isAndroid,
      isStandalone,
      isInAppBrowser,
      isSecureContext: window.isSecureContext === true,
      serviceWorkerSupported: "serviceWorker" in navigator
    });
  }



  let deferredInstallPrompt = null;
  let installBusy = false;
  let installedThisSession = false;


  function downloadT(key, fallback) {

    const engine = window.LSPi18n;

    if (typeof engine?.t !== "function") {
      return fallback;
    }

    return engine.t(
      "download." + key,
      {},
      fallback
    );
  }


    /* ANDROID RELEASE CONTROLLER V1.0B.10.7 */

  let apkReleaseMetadata = null;
  let apkReleasePending = null;

  function validateAPKMetadata(data) {

    return Boolean(
      data &&
      data.ok === true &&
      data.available === true &&
      data.platform === "android" &&
      data.packageName === "tv.livestreampro.app" &&
      typeof data.versionName === "string" &&
      /^\d+(?:\.\d+){1,3}$/.test(data.versionName) &&
      Number.isSafeInteger(data.versionCode) &&
      data.versionCode > 0 &&
      Number.isSafeInteger(data.minSdk) &&
      data.minSdk >= 26 &&
      typeof data.minAndroid === "string" &&
      /^\d+(?:\.\d+){0,2}$/.test(data.minAndroid) &&
      Number.isSafeInteger(data.size) &&
      data.size > 0 &&
      data.size <= 250 * 1024 * 1024 &&
      typeof data.sha256 === "string" &&
      /^[a-f0-9]{64}$/.test(data.sha256) &&
      data.downloadUrl === "/api/download/android/apk"
    );

  }

  function renderAPKRelease() {

    const section =
      document.getElementById("apkRelease");

    const button =
      document.getElementById("apkDownloadBtn");

    const meta =
      document.getElementById("apkReleaseMeta");

    const hash =
      document.getElementById("apkReleaseSHA256");

    if (!section || !button || !meta || !hash) {
      return;
    }

    const device = detectDevice();
    const release = apkReleaseMetadata;

    if (
      !release ||
      device.isIOS ||
      device.isInAppBrowser
    ) {

      section.hidden = true;
      button.removeAttribute("href");
      meta.textContent = "";
      hash.textContent = "";

      return;

    }

    const size =
      (release.size / 1024 / 1024).toFixed(2);

    meta.textContent =
      downloadT("apkVersion", "Version") +
      " " + release.versionName +
      " · " + size + " MiB" +
      " · Android " + release.minAndroid + "+";

    hash.textContent = release.sha256;

    button.href = "/api/download/android/apk";

    section.hidden = false;

  }

  async function refreshAPKRelease() {

    if (apkReleasePending) {
      return apkReleasePending;
    }

    apkReleasePending = (async () => {

      apkReleaseMetadata = null;

      renderAPKRelease();
      renderDevice();

      try {

        const response = await fetch(
          "/api/download/android",
          {
            method: "GET",
            credentials: "omit",
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(10000)
          }
        );

        if (!response.ok) return;

        const data = await response.json();

        if (!validateAPKMetadata(data)) {
          return;
        }

        apkReleaseMetadata =
          Object.freeze({ ...data });

      } catch {

        apkReleaseMetadata = null;

      } finally {

        renderAPKRelease();
        renderDevice();

      }

    })().finally(() => {

      apkReleasePending = null;

    });

    return apkReleasePending;

  }

  window.addEventListener("pageshow", () => {
    void refreshAPKRelease();
  });

  window.addEventListener("online", () => {
    void refreshAPKRelease();
  });

  document.addEventListener("visibilitychange", () => {

    if (document.visibilityState === "visible") {
      void refreshAPKRelease();
    }

  });

  void refreshAPKRelease();


  function renderDevice() {

    const state = detectDevice();

    const note = document.getElementById("installNote");
    const button = document.getElementById("installBtn");

    if (!note || !button) return;

    button.removeAttribute("data-i18n");
    note.removeAttribute("data-i18n");

    button.disabled = installBusy;

    if (state.isStandalone || installedThisSession) {

  button.textContent = state.isStandalone
    ? downloadT("openApp", "Open App")
    : downloadT("openWebsite", "Open Website");

  note.textContent = downloadT(
    "ready",
    "Livestream Pro is ready to use."
  );



    } else if (installBusy) {

      button.textContent = downloadT("installing", "Installing...");
      note.textContent =
        downloadT("completePrompt", "Please complete the installation prompt.");

    } else if (state.isInAppBrowser) {

      button.textContent = downloadT("guide", "Installation Guide");
      note.textContent =
        downloadT("externalBrowser", "Open this page in your external browser.");

    } else if (state.isIOS) {

      button.textContent = downloadT("installIOS", "Install for iOS");
      note.textContent =
        downloadT("addHome", "Add Livestream Pro to your Home Screen.");

       } else if (state.isAndroid && apkReleaseMetadata) {

      button.textContent = downloadT(
        "apkDownload",
        "Download APK"
      );

      note.textContent =
        downloadT(
          "apkVersion",
          "Version"
        ) +
        " " + apkReleaseMetadata.versionName +
        " · " +
        (apkReleaseMetadata.size / 1024 / 1024).toFixed(2) +
        " MiB";

    } else if (state.isWindows || state.isMac) {

      button.textContent = downloadT(
        "openWebsite",
        "Open Website"
      );

      note.textContent = downloadT(
        "ready",
        "Livestream Pro is ready to use."
      );

    } else if (deferredInstallPrompt) {

      button.textContent = state.isAndroid
        ? downloadT("installAndroid", "Install for Android")
        : downloadT("install", "Install App");

      note.textContent =
        downloadT("installDirect", "Install Livestream Pro directly on your device.");

    } else {

      button.textContent = downloadT("guide", "Installation Guide");
      note.textContent =
        downloadT("followGuide", "Follow your browser's installation instructions.");

    }
  }



    /* INSTALLATION GUIDE ICON ENGINE V1.1D.3B */

  function createGuideIcon(name) {

    const paths = {

      browser: [
        "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20",
        "m16 8-2 6-6 2 2-6 6-2"
      ],

      share: [
        "M12 16V3",
        "m7 8 5-5 5 5",
        "M5 13v7h14v-7"
      ],

      home: [
        "M4 4h16v16H4z",
        "M12 8v8",
        "M8 12h8"
      ],

      confirm: [
        "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20",
        "m8 12 3 3 5-6"
      ],

      menu: [
        "M5 6h14",
        "M5 12h14",
        "M5 18h14"
      ],

      external: [
        "M14 3h7v7",
        "M21 3 10 14",
        "M10 3H3v18h18v-7"
      ],

      download: [
        "M12 3v12",
        "m7 10 5 5 5-5",
        "M4 17v4h16v-4"
      ],

      website: [
        "M3 4h18v16H3z",
        "M3 9h18"
      ],

      desktop: [
        "M3 3h18v14H3z",
        "M12 17v4",
        "M8 21h8"
      ]

    };

    const ns = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(ns, "svg");

    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "guide-step-icon");

    const selected = Object.prototype.hasOwnProperty.call(
      paths,
      name
    ) ? paths[name] : paths.confirm;

    selected.forEach(value => {

      const path = document.createElementNS(ns, "path");

      path.setAttribute("d", value);

      svg.appendChild(path);

    });

    return svg;

  }

  /* END INSTALLATION GUIDE ICON ENGINE V1.1D.3B */



  function showInstallGuide(state) {

    const dialog = document.getElementById("installGuide");
    const title = document.getElementById("guideTitle");
    const steps = document.getElementById("guideSteps");

    if (!dialog || !title || !steps) return;

    title.removeAttribute("data-i18n");

    let instructions = [];

    if (state.isInAppBrowser) {

      title.textContent = downloadT("browserTitle", "Open in Browser");

      instructions = [
        downloadT("browserMenu", "Open the browser menu."),
        downloadT("browserExternal", "Choose Open in Safari or Open in Chrome."),
        downloadT("browserReturn", "Return to this download page.")
      ];

    } else if (state.isIOS) {

      title.textContent = downloadT("iosTitle", "Install on iPhone or iPad");

      instructions = [
        downloadT("iosSafari", "Open this page in Safari."),
        downloadT("iosShare", "Tap the Share button."),
        downloadT("iosHome", "Select Add to Home Screen."),
        downloadT("iosConfirm", "Tap Add to complete installation.")
      ];

    } else if (state.isAndroid) {

      title.textContent = downloadT("androidTitle", "Install on Android");

      instructions = [
        downloadT("chromeEdge", "Open this page in Chrome or Edge."),
        downloadT("browserMenu", "Open the browser menu."),
        downloadT("androidInstall", "Select Install app or Add to Home screen if available."),
        downloadT("androidConfirm", "Confirm the installation.")
      ];

    } else {

      title.textContent = downloadT("desktopTitle", "Install on Desktop");

      instructions = [
        downloadT("chromeEdge", "Open this page in Chrome or Edge."),
        downloadT("desktopMenu", "Look for the install icon or Apps menu."),
        downloadT("desktopInstall", "Select Install Livestream Pro if available."),
        downloadT("desktopFallback", "Otherwise, continue using the website.")
      ];
    }

    /* DEVICE GUIDE ICON ROUTING V1.1D.3B */

    const icons = state.isInAppBrowser
      ? ["menu", "external", "website"]
      : state.isIOS
        ? ["browser", "share", "home", "confirm"]
        : state.isAndroid
          ? ["browser", "menu", "download", "confirm"]
          : ["browser", "desktop", "download", "website"];

    steps.replaceChildren();

    instructions.forEach((instruction, index) => {

      const li = document.createElement("li");

      const icon = createGuideIcon(icons[index]);

      const text = document.createElement("span");

      text.className = "guide-step-text";

      text.textContent = instruction;

      li.appendChild(icon);

      li.appendChild(text);

      steps.appendChild(li);

    });

    if (!dialog.open) {
      dialog.showModal();
    }
  }

  async function handleInstall() {

    if (installBusy) return;

    const state = detectDevice();

    if (state.isStandalone || installedThisSession) {

      window.location.assign("/index.html");
      return;

    }

/* SMART DOWNLOAD ROUTING V1.1C.1 */

    if (
      state.isAndroid &&
      !state.isInAppBrowser &&
      apkReleaseMetadata &&
      validateAPKMetadata(apkReleaseMetadata)
    ) {

      window.location.assign(
        "/api/download/android/apk"
      );

      return;

    }

    if (
      !state.isInAppBrowser &&
      (state.isWindows || state.isMac)
    ) {

      window.location.assign("/index.html");

      return;

    }

    if (
      state.isIOS ||
      state.isInAppBrowser ||
      !deferredInstallPrompt
    ) {

      showInstallGuide(state);
      return;

    }

    const prompt = deferredInstallPrompt;

    deferredInstallPrompt = null;
    installBusy = true;

    renderDevice();

    try {

      await prompt.prompt();

      const result = await prompt.userChoice;

      console.info(
        "[LSP DOWNLOAD] INSTALL OUTCOME:",
        result.outcome
      );

    } catch (error) {

      console.warn(
        "[LSP DOWNLOAD] INSTALL PROMPT FAILED",
        error
      );

      showInstallGuide(state);

    } finally {

      installBusy = false;
      renderDevice();

    }
  }

  window.addEventListener("beforeinstallprompt", event => {

    event.preventDefault();

    deferredInstallPrompt = event;

    renderDevice();

  });

window.addEventListener("appinstalled", () => {

  deferredInstallPrompt = null;
  installedThisSession = true;

  renderDevice();

  console.info("[LSP DOWNLOAD] APP INSTALLED");

});

  document.getElementById("installBtn")
    ?.addEventListener("click", handleInstall);

  document.getElementById("closeInstallGuide")
    ?.addEventListener("click", () => {

      document.getElementById("installGuide")?.close();

    });

  async function registerInstallWorker() {

    if (
      !window.isSecureContext ||
      !("serviceWorker" in navigator)
    ) return false;

    try {

      await navigator.serviceWorker.register(
        "/sw.js",
        { scope: "/" }
      );

      console.info("[LSP DOWNLOAD] SERVICE WORKER READY");

      return true;

    } catch (error) {

      console.warn(
        "[LSP DOWNLOAD] SERVICE WORKER FAILED",
        error
      );

      return false;

    }
  }

  registerInstallWorker();




  /* DOWNLOAD LANGUAGE CONTROLLER V1.0A.6 */

  function syncDownloadLanguage() {

    const engine = window.LSPi18n;

    const select =
      document.getElementById("downloadLanguage");

    if (!engine || !select) return;

    select.value = engine.getLanguage();

    engine.apply(document);

    renderDevice();
    renderAPKRelease();

    const dialog =
      document.getElementById("installGuide");

    if (dialog?.open) {

      showInstallGuide(detectDevice());

    }
  }

  async function initializeDownloadLanguage() {

    const engine = window.LSPi18n;

    const select =
      document.getElementById("downloadLanguage");

    if (!engine || !select) return;

    select.disabled = true;

    select.addEventListener("change", async () => {

      const requested = select.value;

      if (requested !== "en" && requested !== "vi") {

        syncDownloadLanguage();
        return;

      }

      select.disabled = true;

      try {

        const result =
          await engine.setLanguage(requested);

        if (!result?.ok) {

          console.warn(
            "[LSP DOWNLOAD] LANGUAGE CHANGE FAILED"
          );

        }

      } catch (error) {

        console.warn(
          "[LSP DOWNLOAD] LANGUAGE ERROR",
          error
        );

      } finally {

        syncDownloadLanguage();

        select.disabled = false;

      }
    });

    try {

      const result = await engine.init();

      if (!result?.ok) {

        console.warn(
          "[LSP DOWNLOAD] I18N INIT FAILED"
        );

      }

    } catch (error) {

      console.warn(
        "[LSP DOWNLOAD] I18N ERROR",
        error
      );

    } finally {

      syncDownloadLanguage();

      select.disabled = false;

    }
  }

  window.addEventListener(
    "lsp:language-changed",
    syncDownloadLanguage
  );

  window.addEventListener(
    "lsp:account-context-changed",
    syncDownloadLanguage
  );

  void initializeDownloadLanguage();



  window.LSPDownload = Object.freeze({
    version: "1.1D.3B",
    getDevice: detectDevice,
    refresh: renderDevice
  });

  renderDevice();

  window.addEventListener("pageshow", renderDevice);

  const displayMode =
    window.matchMedia("(display-mode: standalone)");

  if (typeof displayMode.addEventListener === "function") {
    displayMode.addEventListener("change", renderDevice);
  }

  console.info(
    "[LSP DOWNLOAD] DEVICE ENGINE V1.1D.3B READY",
    detectDevice()
  );

})();
