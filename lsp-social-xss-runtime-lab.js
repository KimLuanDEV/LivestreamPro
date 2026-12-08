/* ==========================================
   LSP SOCIAL XSS RUNTIME LAB V1.0G.3C
========================================== */

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  "public/social.js",
  "utf8"
);

function extractFunction(name) {

  const start = source.indexOf(
    "function " + name + "("
  );

  if (start < 0) {

    throw new Error(
      "FUNCTION_NOT_FOUND: " + name
    );

  }

  for (
    let end = start;
    end < source.length;
    end++
  ) {

    if (source[end] !== "}") continue;

    const candidate = source.slice(
      start,
      end + 1
    );

    try {

      new vm.Script(
        "(" + candidate + "\n)"
      );

      console.log(
        "[EXTRACT PASS] " + name
      );

      return candidate;

    } catch {}

  }

  throw new Error(
    "EXTRACT_FAILED: " + name
  );

}

const origin = "https://livestreampro.tv";

const context = vm.createContext({

  URL,

  location: {
    origin
  },

  DEFAULT_AVATAR:
    "/icons/icon-192.png",

  LEGACY_DEFAULT_AVATAR:
    "https://i.ibb.co/GvJWn19q/icon-192.png",

  R2_PUBLIC_URL:
    "https://example.r2.dev",

  console

});

const names = [

  "fixMedia",

  "fixAvatar",

  "lspSocialEscapeHTML",

  "lspSocialSafeMediaURL",

  "lspSocialAvatarHTML",

  "lspSocialMediaHTML",

  "lspSocialSafeAvatarURL",

  "lspSocialBindInitialActions",

  "safeAvatar"

];

for (const name of names) {

  vm.runInContext(
    extractFunction(name),
    context
  );

}

const escape = context.lspSocialEscapeHTML;
const media = context.lspSocialSafeMediaURL;
const avatar = context.lspSocialSafeAvatarURL;
const notificationAvatar = context.safeAvatar;

let passed = 0;
let failed = 0;

function test(name, handler) {

  try {

    handler();

    passed++;

    console.log("[PASS] " + name);

  } catch (error) {

    failed++;

    console.log(
      "[FAIL] " + name +
      " — " + error.message
    );

  }

}

console.log(
  "\n===== HTML ENCODING ====="
);

test("SCRIPT_TAG_ESCAPED", () => {

  assert.equal(
    escape("<script>alert(1)</script>"),
    "&lt;script&gt;alert(1)&lt;/script&gt;"
  );

});

test("IMAGE_HANDLER_ESCAPED", () => {

  assert.equal(
    escape('<img src=x onerror="alert(1)">'),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"
  );

});

test("DOUBLE_QUOTE_ESCAPED", () => {

  assert.equal(escape('"'), "&quot;");

});

test("SINGLE_QUOTE_ESCAPED", () => {

  assert.equal(escape("'"), "&#39;");

});

test("AMPERSAND_ESCAPED", () => {

  assert.equal(escape("&"), "&amp;");

});

test("NULL_SAFE", () => {

  assert.equal(escape(null), "");

});

test("UNDEFINED_SAFE", () => {

  assert.equal(escape(undefined), "");

});

test("NUMBER_SAFE", () => {

  assert.equal(escape(12345), "12345");

});

test("UNICODE_PRESERVED", () => {

  assert.equal(
    escape("Xin chào 💎"),
    "Xin chào 💎"
  );

});

console.log(
  "\n===== MEDIA URL SECURITY ====="
);

const blockedURLs = [

  ["JAVASCRIPT_BLOCKED",
    "javascript:alert(1)"],

  ["MIXED_CASE_JAVASCRIPT_BLOCKED",
    "JaVaScRiPt:alert(1)"],

  ["DATA_HTML_BLOCKED",
    "data:text/html,<script>alert(1)</script>"],

  ["DATA_SVG_BLOCKED",
    "data:image/svg+xml,<svg></svg>"],

  ["FILE_URL_BLOCKED",
    "file:///C:/Windows/test.txt"],

  ["VB_SCRIPT_BLOCKED",
    "vbscript:msgbox(1)"],

  ["BLOB_URL_BLOCKED",
    "blob:https://livestreampro.tv/test"],

  ["FTP_BLOCKED",
    "ftp://example.com/test.png"],

  ["URL_USERNAME_BLOCKED",
    "https://user@example.com/test.png"],

  ["URL_PASSWORD_BLOCKED",
    "https://user:pass@example.com/test.png"]

];

for (const [name, url] of blockedURLs) {

  test(name, () => {

    assert.equal(
      media(url, "BLOCKED"),
      "BLOCKED"
    );

  });

}

test("EMPTY_URL_FALLBACK", () => {

  assert.equal(
    media("", "BLOCKED"),
    "BLOCKED"
  );

});

test("INVALID_TYPE_FALLBACK", () => {

  assert.equal(
    media({}, "BLOCKED"),
    "BLOCKED"
  );

});

test("HTTPS_ALLOWED", () => {

  assert.equal(
    media("https://example.com/a.png"),
    "https://example.com/a.png"
  );

});

test("LOCAL_ASSET_ALLOWED", () => {

  assert.equal(
    media("/assets/test.png"),
    origin + "/assets/test.png"
  );

});

test("R2_MEDIA_REWRITE", () => {

  assert.equal(
    context.fixMedia("/post-images/test.png"),
    "https://example.r2.dev/post-images/test.png"
  );

});

test("MEDIA_ATTRIBUTE_ENCODING", () => {

  const result = context.lspSocialMediaHTML(
    "https://example.com/a.png?x=1&y=2"
  );

  assert.ok(result.includes("&amp;"));

});

console.log(
  "\n===== AVATAR SECURITY ====="
);

test("INVALID_AVATAR_FALLBACK", () => {

  assert.equal(
    avatar("javascript:alert(1)"),
    "/icons/icon-192.png"
  );

});

test("AVATAR_HTML_SAFE", () => {

  const result = context.lspSocialAvatarHTML(
    'javascript:alert("x")'
  );

  assert.equal(
    result,
    "/icons/icon-192.png"
  );

});

test("NOTIFICATION_AVATAR_HTTPS", () => {

  assert.equal(
    notificationAvatar(
      "https://example.com/avatar.png"
    ),
    "https://example.com/avatar.png"
  );

});

test("NOTIFICATION_AVATAR_JAVASCRIPT", () => {

  assert.ok(
    notificationAvatar(
      "javascript:alert(1)"
    ).endsWith("/icons/icon-192.png")
  );

});

test("NOTIFICATION_AVATAR_CREDENTIALS", () => {

  assert.ok(
    notificationAvatar(
      "https://user:pass@example.com/a.png"
    ).endsWith("/icons/icon-192.png")
  );

});

test("NOTIFICATION_EXTERNAL_HTTP_BLOCKED", () => {

  assert.equal(
    notificationAvatar(
      "http://example.com/avatar.png"
    ),
    "/icons/icon-192.png"
  );

});

console.log(
  "\n===== EVENT BINDING SECURITY ====="
);

function makeElement(action) {

  return {

    dataset: {
      lspInitial: action
    },

    listeners: [],

    addEventListener(event, handler) {

      this.listeners.push({
        event,
        handler
      });

    }

  };

}

function makeRoot(elements) {

  return {

    querySelectorAll(selector) {

      assert.equal(
        selector,
        "[data-lsp-initial]"
      );

      return elements;

    }

  };

}

test("VALID_ACTION_EXECUTES_ONCE", () => {

  let calls = 0;

  const el = makeElement("like");

  context.lspSocialBindInitialActions(
    makeRoot([el]),
    {
      like: () => calls++
    }
  );

  assert.equal(el.listeners.length, 1);

  el.listeners[0].handler();

  assert.equal(calls, 1);

});

test("UNKNOWN_ACTION_REJECTED", () => {

  const el = makeElement("unknown");

  context.lspSocialBindInitialActions(
    makeRoot([el]),
    {}
  );

  assert.equal(el.listeners.length, 0);

});

test("INHERITED_ACTION_REJECTED", () => {

  const el = makeElement("like");

  const actions = Object.create({
    like: () => {}
  });

  context.lspSocialBindInitialActions(
    makeRoot([el]),
    actions
  );

  assert.equal(el.listeners.length, 0);

});

test("CONSTRUCTOR_ACTION_REJECTED", () => {

  const el = makeElement("constructor");

  context.lspSocialBindInitialActions(
    makeRoot([el]),
    {}
  );

  assert.equal(el.listeners.length, 0);

});

test("NON_FUNCTION_ACTION_REJECTED", () => {

  const el = makeElement("like");

  context.lspSocialBindInitialActions(
    makeRoot([el]),
    {
      like: "invalid"
    }
  );

  assert.equal(el.listeners.length, 0);

});

console.log(
  "\n===== FINAL STRUCTURE ====="
);

test("NO_HTML_INLINE_ONCLICK", () => {

  assert.equal(
    /\bonclick\s*=\s*["']/.test(source),
    false
  );

});

test("SAFE_CONFIRM_BODY", () => {

  assert.ok(
    source.includes(
      'bodyEl.textContent = String(body ?? "");'
    )
  );

});

test("SAFE_GIFT_LOOKUP", () => {

  assert.ok(
    source.includes(
      'const box = lspSocialFindPost(postId)'
    )
  );

});

test("SAFE_POST_IMAGE_ARRAY", () => {

  assert.ok(
    source.includes(
      "Array.isArray(p.images) && p.images.length"
    )
  );

});

console.log(
  "\n===== FINAL RESULT ====="
);

console.log("PASSED=" + passed);
console.log("FAILED=" + failed);

console.log(
  "TOTAL=" + passed + "/" + (passed + failed)
);

console.log(
  "PRODUCTION_SERVER_STARTED=false"
);

console.log(
  "PRODUCTION_DATA_MODIFIED=false"
);

if (failed) {

  process.exitCode = 1;

}