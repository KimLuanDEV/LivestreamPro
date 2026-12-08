/* ==========================================
   LSP SOCIAL SECURITY V1.0G.3B.3
   POST HEADER, LIKE & GIFT SECURITY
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

const beforeCount = (
  source.match(/onclick\s*=/g) || []
).length;

if (beforeCount !== 29) {
  throw new Error(
    "EXPECTED_29_ONCLICK_FOUND_" + beforeCount
  );
}

function replaceExact(oldText, newText, expected = 1) {

  const count =
    source.split(oldText).length - 1;

  if (count !== expected) {
    throw new Error(
      "MATCH_COUNT_ERROR: " +
      oldText +
      " EXPECTED=" + expected +
      " FOUND=" + count
    );
  }

  source = source.split(oldText).join(newText);
}

/* ==========================================
   PATCH 1 — SAFE POST LOOKUP
========================================== */

replaceExact(
  'const el = document.querySelector(`.lp-post[data-id="${postId}"]`);',

  'const el = lspSocialFindPost(postId);'
);

replaceExact(
  'if (document.querySelector(`.lp-post[data-id="${p.id}"]`)) {',

  'if (lspSocialFindPost(p.id)) {'
);

replaceExact(
  'function renderPost(p, top=false){',

  `function lspSocialFindPost(postId) {

  return Array.from(
    document.querySelectorAll(".lp-post")
  ).find(post =>
    post.dataset.id === String(postId)
  ) || null;

}

function renderPost(p, top=false){`
);

console.log("[PATCH READY] SAFE_POST_LOOKUP");

/* ==========================================
   PATCH 2 — POST PROFILE
========================================== */

replaceExact(
  `onclick="openUserProfile('\${p.uid}')"`,

  'data-lsp-post-action="profile"',

  2
);

console.log("[PATCH READY] POST_PROFILE");

/* ==========================================
   PATCH 3 — EDIT POST
========================================== */

replaceExact(
  `onclick="editPost('\${p.id}')"`,

  'data-lsp-post-action="edit"'
);

console.log("[PATCH READY] EDIT_POST");

/* ==========================================
   PATCH 4 — DELETE POST
========================================== */

replaceExact(
  `onclick="\${
            isAdminUser(auth.uid) &&
            p.uid !== auth.uid
              ? \`adminDeletePost('\${p.id}')\`
              : \`deletePost('\${p.id}')\`
          }"`,

  'data-lsp-post-action="delete"'
);

console.log("[PATCH READY] DELETE_POST");

/* ==========================================
   PATCH 5 — POST ACTIONS
========================================== */

replaceExact(
  `onclick="likePost('\${p.id}')"`,

  'data-lsp-post-action="like"'
);

replaceExact(
  `onclick="toggleComments('\${p.id}')"`,

  'data-lsp-post-action="comment"'
);

replaceExact(
  `onclick="openGift('\${p.id}', '\${p.uid}')"`,

  'data-lsp-post-action="gift"'
);

replaceExact(
  `onclick="openGiftUsers('\${p.id}')"`,

  'data-lsp-post-action="gift-users"'
);

replaceExact(
  `onclick="sendComment('\${p.id}')"`,

  'data-lsp-post-action="send-comment"'
);

console.log("[PATCH READY] POST_ACTIONS");

/* ==========================================
   PATCH 6 — SAFE HTML IDS
========================================== */

for (const prefix of [
  "like_",
  "c_",
  "g_",
  "cm_",
  "ci_"
]) {

  replaceExact(

    'id="' + prefix + '${p.id}"',

    'id="' + prefix +
    '${lspSocialEscapeHTML(p.id)}"'

  );

}

console.log("[PATCH READY] SAFE_HTML_IDS=5");

/* ==========================================
   PATCH 7 — SAFE COUNTERS
========================================== */

replaceExact(
  '${p.likes?.length || 0}',

  '${Array.isArray(p.likes) ? p.likes.length : 0}'
);

replaceExact(
  '${p.comments?.length || 0}',

  '${Array.isArray(p.comments) ? p.comments.length : 0}'
);

replaceExact(
  '${p.gifts?.total || 0}',

  '${Math.max(0, Number(p.gifts?.total) || 0)}'
);

console.log("[PATCH READY] SAFE_COUNTERS=3");

/* ==========================================
   PATCH 8 — SAFE POST EVENT BINDING
========================================== */

replaceExact(
  "  if(top) feed.prepend(div);",

  `/* ==========================================
   SOCIAL SECURITY V1.0G.3B.3
   SAFE POST EVENT BINDING
========================================== */

  div.querySelectorAll(
    "[data-lsp-post-action]"
  ).forEach(element => {

    element.addEventListener("click", () => {

      switch (element.dataset.lspPostAction) {

        case "profile":

          openUserProfile(p.uid);

          break;

        case "edit":

          editPost(p.id);

          break;

        case "delete":

          if (
            isAdminUser(auth.uid) &&
            p.uid !== auth.uid
          ) {

            adminDeletePost(p.id);

          } else {

            deletePost(p.id);

          }

          break;

        case "like":

          likePost(p.id);

          break;

        case "comment":

          toggleComments(p.id);

          break;

        case "gift":

          openGift(p.id, p.uid);

          break;

        case "gift-users":

          openGiftUsers(p.id);

          break;

        case "send-comment":

          sendComment(p.id);

          break;

      }

    });

  });

  if(top) feed.prepend(div);`
);

console.log("[PATCH READY] SAFE_POST_EVENT_BINDING");

/* ==========================================
   VALIDATION
========================================== */

new vm.Script(source, {
  filename: "social.js"
});

console.log("[PASS] JAVASCRIPT_SYNTAX");

const afterCount = (
  source.match(/onclick\s*=/g) || []
).length;

if (
  beforeCount - afterCount !== 9 ||
  afterCount !== 20
) {

  throw new Error(
    "UNEXPECTED_ONCLICK_COUNT=" + afterCount
  );

}

console.log("[PASS] INLINE_HANDLERS_REMOVED=9");

/* ==========================================
   BACKUP BEFORE WRITE
========================================== */

const backupDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-social-g3b3-")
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
   APPLY PATCH
========================================== */

fs.writeFileSync(
  file,
  source.replace(/\n/g, newline),
  "utf8"
);

console.log("[UPDATED] " + file);

console.log("INLINE_BEFORE=" + beforeCount);

console.log("INLINE_AFTER=" + afterCount);

console.log(
  "[SUCCESS] V1.0G.3B.3 PATCH APPLIED"
);