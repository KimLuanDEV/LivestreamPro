/* ==========================================
   LSP SOCIAL SECURITY V1.0G.3C.1
   FINAL CLIENT HARDENING
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const os = require("node:os");

const file = path.join(
  __dirname,
  "public",
  "social.js"
);

const original = fs.readFileSync(file, "utf8");

const newline = original.includes("\r\n")
  ? "\r\n"
  : "\n";

let source = original.replace(/\r\n/g, "\n");

function replaceExact(name, oldText, newText) {

  const count = source.split(oldText).length - 1;

  if (count !== 1) {

    throw new Error(
      name + "_MATCH_COUNT=" + count
    );

  }

  source = source.replace(
    oldText,
    () => newText
  );

  console.log("[PATCH READY] " + name);

}

/* ==========================================
   PATCH 1 — SAFE CONFIRM MODAL
========================================== */

replaceExact(

  "SAFE_CONFIRM_MODAL",

  'bodyEl.innerHTML = body || "";',

  'bodyEl.textContent = String(body ?? "");'

);

/* ==========================================
   PATCH 2 — POST IMAGE ARRAY
========================================== */

replaceExact(

  "SAFE_POST_IMAGE_ARRAY",

  '${(p.images && p.images.length) ? `',

  '${(Array.isArray(p.images) && p.images.length) ? `'

);

/* ==========================================
   PATCH 3 — SAFE REALTIME GIFT SELECTOR
========================================== */

replaceExact(

  "SAFE_GIFT_LOOKUP",

  'const box = document.querySelector(\n' +
  '    `.lp-post[data-id="${postId}"] .lp-gift-users`\n' +
  '  );',

  'const box = lspSocialFindPost(postId)\n' +
  '    ?.querySelector(".lp-gift-users");'

);

/* ==========================================
   PATCH 4 — NOTIFICATION AVATAR
========================================== */

const avatarStart = source.indexOf(
  "  function safeAvatar(value) {"
);

if (avatarStart < 0) {

  throw new Error(
    "NOTIFICATION_AVATAR_NOT_FOUND"
  );

}

const avatarEnd = source.indexOf(
  "\n  }",
  avatarStart
);

if (avatarEnd < 0) {

  throw new Error(
    "NOTIFICATION_AVATAR_END_NOT_FOUND"
  );

}

const oldAvatar = source.slice(
  avatarStart,
  avatarEnd + 4
);

if (
  !oldAvatar.includes("url.protocol") ||
  !oldAvatar.includes("fixAvatar(value)")
) {

  throw new Error(
    "UNEXPECTED_AVATAR_IMPLEMENTATION"
  );

}

replaceExact(

  "SAFE_NOTIFICATION_AVATAR",

  oldAvatar,

  `  function safeAvatar(value) {

    const fallback = "/icons/icon-192.png";

    const safe = lspSocialSafeMediaURL(
      fixAvatar(value),
      fallback
    );

    try {

      const url = new URL(
        safe,
        location.origin
      );

      if (url.username || url.password) {
        return fallback;
      }

      if (
        url.protocol === "https:" ||
        (
          url.protocol === "http:" &&
          url.origin === location.origin
        )
      ) {

        return url.href;

      }

    } catch {}

    return fallback;

  }`

);

/* ==========================================
   VALIDATION
========================================== */

new vm.Script(source, {
  filename: "social.js"
});

console.log("[PASS] JAVASCRIPT_SYNTAX");

const htmlInline = (
  source.match(/\bonclick\s*=\s*["']/g) || []
).length;

if (htmlInline !== 0) {

  throw new Error(
    "HTML_INLINE_HANDLER_DETECTED"
  );

}

console.log("[PASS] HTML_INLINE_REMAINING=0");

/* ==========================================
   BACKUP
========================================== */

const backupDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-social-g3c1-")
);

const backup = path.join(
  backupDir,
  "social.js.backup"
);

fs.writeFileSync(backup, original, {
  encoding: "utf8",
  flag: "wx"
});

console.log("[BACKUP] " + backup);

/* ==========================================
   APPLY
========================================== */

fs.writeFileSync(
  file,
  source.replace(/\n/g, newline),
  "utf8"
);

console.log("[UPDATED] " + file);

console.log(
  "[SUCCESS] V1.0G.3C.1 PATCH APPLIED"
);