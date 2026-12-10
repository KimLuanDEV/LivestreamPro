
"use strict";

/* ================================================
   LSP PROFILE LANGUAGE SANDBOX V1.0B.1

   - Real Legacy English Engine
   - Real Global Language Engine
   - Real Profile Language Bridge
   - Mock Account Context
   - No Production Backend
================================================ */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const HOST = "127.0.0.1";
const PORT = 18766;

const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");

const profileSource = fs.readFileSync(
  path.join(PUBLIC, "profile.js"),
  "utf8"
).replace(/\r\n/g, "\n");

const profileHtml = fs.readFileSync(
  path.join(PUBLIC, "profile.html"),
  "utf8"
);

/* ================================================
   EXTRACT REAL PROFILE SOURCE
================================================ */

/* ==========================================
   LANGUAGE SETTINGS SOURCE V1.0B.2
========================================== */

const languageEntryStartMarker =
  "<!-- LSP LANGUAGE SETTINGS V1.0B.2 -->";

const languageEntryEndMarker =
  "<!-- END LSP LANGUAGE SETTINGS V1.0B.2 -->";

const languageEntryStart =
  profileHtml.indexOf(languageEntryStartMarker);

const languageEntryEnd =
  profileHtml.indexOf(languageEntryEndMarker);

if (
  languageEntryStart < 0 ||
  languageEntryEnd <= languageEntryStart
) {

  throw new Error(
    "LANGUAGE_SETTINGS_BOUNDARY_NOT_FOUND"
  );

}

const languageEntrySource = profileHtml.slice(

  languageEntryStart +
    languageEntryStartMarker.length,

  languageEntryEnd

);

for (const id of [

  "lspLanguageSettingsGroup",

  "btnProfileLanguage",

  "lspCurrentLanguageName"

]) {

  if (!languageEntrySource.includes(`id="${id}"`)) {

    throw new Error(
      "LANGUAGE_SETTINGS_ELEMENT_MISSING:" + id
    );

  }

}

const languageSettingsSource = fs.readFileSync(

  path.join(PUBLIC, "lsp-language-settings.js"),

  "utf8"

);

new vm.Script(languageSettingsSource, {

  filename: "lsp-language-settings.js"

});

/* ==========================================
   APPLY CONTROLLER ASYNC LAB V1.0B.4.4
   LOCAL SANDBOX ONLY
========================================== */

const applyLabAnchor =
  "window.LSPLanguageSettings = Object.freeze({";

const applyLabAnchorCount =
  languageSettingsSource.split(
    applyLabAnchor
  ).length - 1;

if (applyLabAnchorCount !== 1) {

  throw new Error(
    "APPLY_LAB_INJECTION_BOUNDARY_INVALID"
  );

}

const applyLabSettingsSource =
  languageSettingsSource.replace(

    applyLabAnchor,

    `
    window.__LSPApplyLab = Object.freeze({

      apply: applySelectedLanguage,

      select: selectModalLanguage,

      open: openLanguageModal,

      close: closeLanguageModal,

      render: renderLanguageModal,

      report: applyReport

    });

    ${applyLabAnchor}
    `

  );

new vm.Script(applyLabSettingsSource, {

  filename: "lsp-language-settings-lab.js"

});

console.log(
  "[PASS] APPLY_LAB_INSTRUMENTATION_VALIDATED"
);

console.log(
  "[PASS] REAL_LANGUAGE_ENTRY_EXTRACTED"
);

console.log(
  "[PASS] LANGUAGE_SETTINGS_MODULE_SYNTAX"
);




/* ==========================================
   REAL LANGUAGE MODAL EXTRACTION V1.0B.3
========================================== */

const languageModalStartMarker =
  "<!-- LSP LANGUAGE MODAL V1.0B.3 -->";

const languageModalEndMarker =
  "<!-- END LSP LANGUAGE MODAL V1.0B.3 -->";

const languageModalStart =
  profileHtml.indexOf(
    languageModalStartMarker
  );

const languageModalEnd =
  profileHtml.indexOf(
    languageModalEndMarker
  );

if (
  languageModalStart < 0 ||
  languageModalEnd <= languageModalStart
) {

  throw new Error(
    "LANGUAGE_MODAL_BOUNDARY_NOT_FOUND"
  );

}

const languageModalSource =
  profileHtml.slice(

    languageModalStart +
      languageModalStartMarker.length,

    languageModalEnd

  );

const requiredModalIds = [

  "lspLanguageModal",

  "lspLanguageModalTitle",

  "lspLanguageModalCurrent",

  "lspLanguageOptions",

  "lspLanguageClose",

  "lspLanguageCancel",

  "lspLanguageApply",

  "lspLanguageApplySpinner",

  "lspLanguageApplyLabel",

  "lspLanguageStatus"

];

for (const id of requiredModalIds) {

  const marker = `id="${id}"`;

  const count =
    languageModalSource.split(marker).length - 1;

  if (count !== 1) {

    throw new Error(
      `INVALID_LANGUAGE_MODAL_ID:${id}:${count}`
    );

  }

}

const languageModalCssPath =
  path.join(
    PUBLIC,
    "lsp-language.css"
  );

const languageModalCssSource =
  fs.readFileSync(
    languageModalCssPath,
    "utf8"
  );

if (
  !languageModalCssSource.trim() ||
  !languageModalCssSource.includes(
    "#lspLanguageModal"
  )
) {

  throw new Error(
    "LANGUAGE_MODAL_CSS_INVALID"
  );

}

console.log(
  "[PASS] REAL_LANGUAGE_MODAL_EXTRACTED"
);

console.log(
  "[PASS] LANGUAGE_MODAL_IDS_VALIDATED"
);

console.log(
  "[PASS] LANGUAGE_MODAL_CSS_FOUND"
);



const legacyStart = profileSource.indexOf(
  "const PROFILE_ENGLISH = new Map("
);

const legacyEnd = profileSource.indexOf(
  "/* ==========================================\n" +
  "   PROFILE - FULLSCREEN IMAGE VIEWER V1.0"
);

const bridgeStart = profileSource.indexOf(
  "(function initializeProfileLanguageBridge() {"
);

if (
  legacyStart < 0 ||
  legacyEnd <= legacyStart ||
  bridgeStart <= legacyEnd
) {

  throw new Error(
    "PROFILE_SOURCE_BOUNDARY_INVALID"
  );

}

const legacySource = profileSource.slice(
  legacyStart,
  legacyEnd
);

const bridgeSource = profileSource.slice(
  bridgeStart
);

new vm.Script(legacySource, {
  filename: "profile-legacy.js"
});

new vm.Script(bridgeSource, {
  filename: "profile-language-bridge.js"
});

const markers = profileHtml.match(
  /data-i18n="common\.settings"/g
) || [];

if (markers.length !== 2) {

  throw new Error(
    "PROFILE_TRANSLATION_MARKERS_INVALID"
  );

}

console.log(
  "[PASS] REAL_PROFILE_SOURCE_EXTRACTED"
);

console.log(
  "[PASS] LEGACY_SOURCE_SYNTAX"
);

console.log(
  "[PASS] BRIDGE_SOURCE_SYNTAX"
);

console.log(
  "[PASS] PROFILE_TRANSLATION_MARKERS"
);

/* ================================================
   SANDBOX HTML
================================================ */

const html = `<!DOCTYPE html>
<html lang="en">
<head>

<meta charset="UTF-8">

<meta name="viewport"
      content="width=device-width, initial-scale=1">

<title>LSP Profile Language Sandbox</title>

<style>

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: 24px;
  background: #080c15;
  color: #f1f5f9;
  font-family: Arial, sans-serif;
}

main {
  max-width: 760px;
  margin: auto;
}

h1 {
  color: #e4c27a;
  font-size: 22px;
}

.panel {
  background: #131a27;
  border: 1px solid #303746;
  border-radius: 16px;
  padding: 20px;
  margin: 16px 0;
}

.caption {
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.6;
}

button {
  background: #d9b66b;
  color: #15120c;
  border: 0;
  border-radius: 10px;
  padding: 12px 18px;
  margin: 5px;
  font-weight: bold;
  cursor: pointer;
}

button.secondary {
  background: #242d3c;
  color: #f1f5f9;
}

input {
  width: 100%;
  padding: 12px;
  background: #080c15;
  color: white;
  border: 1px solid #384152;
  border-radius: 8px;
}

pre {
  background: #05080e;
  border-radius: 10px;
  padding: 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  color: #86efac;
  font-size: 12px;
}

[hidden] {
  display: none !important;
}

</style>



<link rel="stylesheet" href="/lsp-language.css">


</head>

<body>

<main>

<h1>LSP PROFILE LANGUAGE SANDBOX</h1>

<p class="caption">
  V1.0B.1 · Local isolated integration test
</p>

<section class="panel">

  <p class="caption">Mock Account</p>

  <h2 id="profileNameText">Cài đặt</h2>

  <p>UID: sandbox-user-001</p>

  <p id="legacyLevel">Cấp độ 10</p>

  <p id="legacyBalance">Số dư: 1000</p>

</section>

<section class="panel">

  <button id="tabSettings">

    <span
      class="tab-text"
      data-i18n="common.settings"
    >Settings</span>

  </button>

  <div id="profileSheet" hidden>

    <h2
      class="sheet-title"
      id="psTitle"
      data-i18n="common.settings"
    >Settings</h2>

${languageEntrySource}

    <button id="closeSettings">
      Close
    </button>

  </div>

</section>

<section class="panel">

  <p class="caption">
    Global Language Engine Controls
  </p>

  <button id="englishButton">
    English
  </button>

  <button id="vietnameseButton">
    Tiếng Việt
  </button>

  <button
    class="secondary"
    id="refreshReport"
  >
    Refresh Report
  </button>

</section>

<section class="panel">

  <p class="caption">
    User Content Protection
  </p>

  <input
    id="sandboxInput"
    data-i18n-placeholder="chat.placeholder"
    placeholder="Type a message..."
    value="Cài đặt"
  >

  <p
    id="protectedContent"
    data-i18n-ignore
  >Cài đặt</p>

  <div id="dynamicContent"></div>

</section>

<section class="panel">

  <p class="caption">
    Profile Language Report
  </p>

  <pre id="engineReport">Initializing...</pre>

</section>

</main>

<script src="/sandbox-account.js"></script>

${languageModalSource}

<script src="/lsp-i18n.js"></script>
<script src="/profile-legacy.js"></script>
<script src="/profile-language-bridge.js"></script>
<script src="/lsp-language-settings.js"></script>
<script src="/sandbox-controls.js"></script>

</body>
</html>`;

/* ==========================================
   ISOLATED ASYNC APPLY SANDBOX
========================================== */

const applyLabScriptMarker =
  '<script src="/lsp-language-settings.js"></script>';

if (
  html.split(applyLabScriptMarker).length !== 2
) {

  throw new Error(
    "APPLY_LAB_HTML_BOUNDARY_INVALID"
  );

}

const applyLabHtml = html.replace(

  applyLabScriptMarker,

  '<script src="/lsp-language-settings-lab.js"></script>'

);

/* ================================================
   MOCK ACCOUNT CONTEXT
================================================ */

const accountSource = `
localStorage.setItem(
  "user_profile",
  JSON.stringify({
    uid: "sandbox-user-001"
  })
);

window.__profileAuth = JSON.parse(
  localStorage.getItem("user_profile")
);
`;

/* ================================================
   SANDBOX CONTROLS
================================================ */

const controlsSource = `
(function () {

  const get = id =>
    document.getElementById(id);

  function renderReport() {

    get("engineReport").textContent =
      JSON.stringify(
        window.lspProfileLanguageReport(),
        null,
        2
      );

  }

  async function switchLanguage(language) {

    const result =
      await window.LSPi18n.setLanguage(language);

    console.log(
      "[SANDBOX LANGUAGE]",
      result
    );

    renderReport();

  }

  get("englishButton").onclick =
    () => switchLanguage("en");

  get("vietnameseButton").onclick =
    () => switchLanguage("vi");

  get("refreshReport").onclick =
    renderReport;

  get("tabSettings").onclick =
    () => {

      get("profileSheet").hidden = false;

    };

  get("closeSettings").onclick =
    () => {

      get("profileSheet").hidden = true;

    };

  window.addEventListener(
    "lsp:language-changed",
    renderReport
  );

  window.addEventListener(
    "load",
    () => setTimeout(renderReport, 500)
  );

})();
`;

/* ================================================
   STRICT ROUTE ALLOWLIST
================================================ */

const routes = new Map([

  ["/apply-lab", {

    type: "text/html; charset=utf-8",

    content: applyLabHtml

  }],

  ["/lsp-language-settings-lab.js", {

    type: "application/javascript; charset=utf-8",

    content: applyLabSettingsSource

  }],

  ["/", {
    type: "text/html; charset=utf-8",
    content: html
  }],

  ["/sandbox-account.js", {
    type: "application/javascript; charset=utf-8",
    content: accountSource
  }],

  ["/profile-legacy.js", {
    type: "application/javascript; charset=utf-8",
    content: legacySource
  }],

  ["/profile-language-bridge.js", {
    type: "application/javascript; charset=utf-8",
    content: bridgeSource
  }],

  ["/sandbox-controls.js", {
    type: "application/javascript; charset=utf-8",
    content: controlsSource
  }],


  ["/lsp-language.css", {

  type: "text/css; charset=utf-8",

  file: languageModalCssPath

}],


["/lsp-language-settings.js", {

  type: "application/javascript; charset=utf-8",

  file: path.join(
    PUBLIC,
    "lsp-language-settings.js"
  )

}],


  ["/lsp-i18n.js", {
    type: "application/javascript; charset=utf-8",
    file: path.join(PUBLIC, "lsp-i18n.js")
  }],

  ["/locales/en.json", {
    type: "application/json; charset=utf-8",
    file: path.join(PUBLIC, "locales", "en.json")
  }],

  ["/locales/vi.json", {
    type: "application/json; charset=utf-8",
    file: path.join(PUBLIC, "locales", "vi.json")
  }]

]);

/* ================================================
   LOCAL HTTP SERVER
================================================ */

const server = http.createServer((req, res) => {

  res.setHeader(
    "Cache-Control",
    "no-store"
  );

  res.setHeader(
    "X-Content-Type-Options",
    "nosniff"
  );

  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; " +
    "script-src 'self'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "connect-src 'self'; " +
    "img-src 'self'; " +
    "object-src 'none'; " +
    "frame-ancestors 'none'; " +
    "base-uri 'none'; " +
    "form-action 'none'"
  );

  if (req.method !== "GET") {

    res.writeHead(405);
    res.end("Method Not Allowed");
    return;

  }

  let pathname;

  try {

    pathname = new URL(
      req.url,
      "http://" + HOST + ":" + PORT
    ).pathname;

  } catch (_) {

    res.writeHead(400);
    res.end("Bad Request");
    return;

  }

  const route = routes.get(pathname);

  if (!route) {

    res.writeHead(404);
    res.end("Not Found");
    return;

  }

  try {

    const content = route.file
      ? fs.readFileSync(route.file)
      : route.content;

    res.writeHead(200, {
      "Content-Type": route.type
    });

    res.end(content);

  } catch (_) {

    res.writeHead(500);
    res.end("Sandbox Read Error");

  }

});

server.listen(PORT, HOST, () => {

  console.log("");

  console.log(
    "===== LSP PROFILE SANDBOX V1.0B.1 ====="
  );

  console.log(
    "URL=http://" + HOST + ":" + PORT
  );

  console.log("REAL_LEGACY_ENGINE=true");
  console.log("REAL_LANGUAGE_ENGINE=true");
  console.log("REAL_PROFILE_BRIDGE=true");
  console.log("MOCK_ACCOUNT=true");
  console.log("PRODUCTION_BACKEND=false");
  console.log("DATABASE_ACCESS=false");
  console.log("EXTERNAL_NETWORK_BLOCKED_BY_CSP=true");

  console.log("");

  console.log(
    "[SUCCESS] PROFILE_SANDBOX_READY"
  );

});
