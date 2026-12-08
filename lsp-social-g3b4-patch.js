/* ==========================================
   LSP SOCIAL SECURITY V1.0G.3B.4
   INITIAL COMMENT & NESTED REPLY SECURITY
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

if (beforeCount !== 20) {

  throw new Error(
    "EXPECTED_20_ONCLICK_FOUND_" + beforeCount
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
   PATCH 1 — SAFE REPLY LOOKUP
========================================== */

replaceExact(

  'const el = document.querySelector(`#rp2_${replyId} .lp-reply[data-id="${childId}"]`);',

  `const box = document.getElementById(
    \`rp2_\${replyId}\`
  );

  const el = box
    ? Array.from(box.children).find(
        item =>
          item.classList.contains("lp-reply") &&
          item.dataset.id === String(childId)
      )
    : null;`

);

replaceExact(

  'const el = document.querySelector(`#rp_${postId}_${commentIndex} .lp-reply[data-id="${replyId}"]`);',

  `const box = document.getElementById(
    \`rp_\${postId}_\${commentIndex}\`
  );

  const el = box
    ? Array.from(box.children).find(
        item =>
          item.classList.contains("lp-reply") &&
          item.dataset.id === String(replyId)
      )
    : null;`

);

replaceExact(

  'const box2 = rdiv.querySelector(`#rp2_${r.id}`);',

  'const box2 = rdiv.querySelector(".lp-replies");'

);

console.log("[PATCH READY] SAFE_REPLY_SELECTORS=3");

/* ==========================================
   PATCH 2 — INITIAL COMMENT HANDLERS
========================================== */

replaceExact(

  `onclick="openUserProfile('\${comment.uid}')"`,

  'data-lsp-initial="profile"',

  2

);

replaceExact(

  `onclick="likeComment('\${p.id}',\${idx})"`,

  'data-lsp-initial="like"'

);

replaceExact(

  `onclick="openReply('\${p.id}',\${idx})"`,

  'data-lsp-initial="reply"'

);

replaceExact(

  `onclick="\${
        isAdminUser(auth.uid) && comment.uid !== auth.uid
          ? \`adminDeleteComment('\${p.id}','\${comment.id}')\`
          : \`deleteComment('\${p.id}',\${idx})\`
      }"`,

  'data-lsp-initial="delete"'

);

console.log("[PATCH READY] COMMENT_INLINE_REMOVED=5");

/* ==========================================
   PATCH 3 — INITIAL REPLY HANDLERS
========================================== */

replaceExact(

  `onclick="likeReply('\${p.id}',\${idx},'\${r.id}')"`,

  'data-lsp-initial="like"'

);

replaceExact(

  `onclick="openReplyChild('\${p.id}',\${idx},'\${r.id}')"`,

  'data-lsp-initial="reply"'

);

replaceExact(

  `onclick="\${
          isAdminUser(auth.uid) && r.uid !== auth.uid
            ? \`adminDeleteReply('\${p.id}','\${comment.id || ""}','\${r.id}')\`
            : \`deleteReply('\${p.id}',\${idx},'\${r.id}')\`
        }"`,

  'data-lsp-initial="delete"'

);

console.log("[PATCH READY] REPLY_INLINE_REMOVED=3");

/* ==========================================
   PATCH 4 — INITIAL CHILD REPLY HANDLERS
========================================== */

replaceExact(

  `onclick="openUserProfile('\${child.uid}')"`,

  'data-lsp-initial="profile"',

  2

);

replaceExact(

  `onclick="likeReplyChild('\${p.id}',\${idx},'\${r.id}','\${child.id}')"`,

  'data-lsp-initial="like"'

);

replaceExact(

  `onclick="deleteReplyChild(
           '\${p.id}',
           \${idx},
           '\${r.id}',
           '\${child.id}'
         )"`,

  'data-lsp-initial="delete"'

);

console.log("[PATCH READY] CHILD_INLINE_REMOVED=4");

/* ==========================================
   PATCH 5 — SAFE HTML IDS
========================================== */

const ids = [

  [
    'id="cl_${p.id}_${idx}"',
    'id="cl_${lspSocialEscapeHTML(p.id)}_${idx}"'
  ],

  [
    'id="rp_${p.id}_${idx}"',
    'id="rp_${lspSocialEscapeHTML(p.id)}_${idx}"'
  ],

  [
    'id="rl_${p.id}_${idx}_${r.id}"',
    'id="rl_${lspSocialEscapeHTML(p.id)}_${idx}_${lspSocialEscapeHTML(r.id)}"'
  ],

  [
    'id="rp2_${r.id}"',
    'id="rp2_${lspSocialEscapeHTML(r.id)}"'
  ],

  [
    'id="rcl_${p.id}_${idx}_${r.id}_${child.id}"',
    'id="rcl_${lspSocialEscapeHTML(p.id)}_${idx}_${lspSocialEscapeHTML(r.id)}_${lspSocialEscapeHTML(child.id)}"'
  ]

];

for (const [oldText, newText] of ids) {

  replaceExact(oldText, newText);

}

console.log("[PATCH READY] SAFE_NESTED_HTML_IDS=5");

/* ==========================================
   PATCH 6 — SAFE LIKE COUNTERS
========================================== */

replaceExact(

  '${comment.likes?.length || 0}',

  '${Array.isArray(comment.likes) ? comment.likes.length : 0}'

);

replaceExact(

  '${r.likes?.length||0}',

  '${Array.isArray(r.likes) ? r.likes.length : 0}'

);

replaceExact(

  '${child.likes?.length || 0}',

  '${Array.isArray(child.likes) ? child.likes.length : 0}'

);

console.log("[PATCH READY] SAFE_LIKE_COUNTERS=3");

/* ==========================================
   PATCH 7 — SAFE ARRAY VALIDATION
========================================== */

replaceExact(

  'if(p.comments && p.comments.length){',

  'if(Array.isArray(p.comments) && p.comments.length){'

);

replaceExact(

  'if(comment.replies){',

  'if(Array.isArray(comment.replies)){'

);

replaceExact(

  'if(r.replies){',

  'if(Array.isArray(r.replies)){'

);

console.log("[PATCH READY] SAFE_NESTED_ARRAYS=3");

/* ==========================================
   PATCH 8 — SHARED SAFE EVENT BINDER
========================================== */

replaceExact(

  'function renderPost(p, top=false){',

  `/* ==========================================
   SOCIAL SECURITY V1.0G.3B.4
   SAFE INITIAL COMMENT EVENT BINDING
========================================== */

function lspSocialBindInitialActions(root, actions) {

  root.querySelectorAll(
    "[data-lsp-initial]"
  ).forEach(element => {

    const action = element.dataset.lspInitial;

    if (
      !Object.prototype.hasOwnProperty.call(
        actions,
        action
      )
    ) {
      return;
    }

    const handler = actions[action];

    if (typeof handler !== "function") return;

    element.addEventListener("click", handler);

  });

}

function renderPost(p, top=false){`

);

console.log("[PATCH READY] SAFE_INITIAL_EVENT_BINDER");

/* ==========================================
   PATCH 9 — BIND INITIAL COMMENT
========================================== */

replaceExact(

  '    list.appendChild(c);',

  `    lspSocialBindInitialActions(c, {

      profile: () => {
        openUserProfile(comment.uid);
      },

      like: () => {
        likeComment(p.id, idx);
      },

      reply: () => {
        openReply(p.id, idx);
      },

      delete: () => {

        if (
          isAdminUser(auth.uid) &&
          comment.uid !== auth.uid
        ) {

          adminDeleteComment(
            p.id,
            comment.id
          );

        } else {

          deleteComment(p.id, idx);

        }

      }

    });

    list.appendChild(c);`

);

console.log("[PATCH READY] INITIAL_COMMENT_BINDING");

/* ==========================================
   PATCH 10 — BIND INITIAL REPLY
========================================== */

replaceExact(

  '        box.appendChild(rdiv);',

  `        lspSocialBindInitialActions(rdiv, {

          like: () => {

            likeReply(
              p.id,
              idx,
              r.id
            );

          },

          reply: () => {

            openReplyChild(
              p.id,
              idx,
              r.id
            );

          },

          delete: () => {

            if (
              isAdminUser(auth.uid) &&
              r.uid !== auth.uid
            ) {

              adminDeleteReply(
                p.id,
                comment.id || "",
                r.id
              );

            } else {

              deleteReply(
                p.id,
                idx,
                r.id
              );

            }

          }

        });

        box.appendChild(rdiv);`

);

console.log("[PATCH READY] INITIAL_REPLY_BINDING");

/* ==========================================
   PATCH 11 — BIND INITIAL CHILD REPLY
========================================== */

replaceExact(

  '  box2.appendChild(c2);',

  `  lspSocialBindInitialActions(c2, {

    profile: () => {

      openUserProfile(child.uid);

    },

    like: () => {

      likeReplyChild(
        p.id,
        idx,
        r.id,
        child.id
      );

    },

    delete: () => {

      deleteReplyChild(
        p.id,
        idx,
        r.id,
        child.id
      );

    }

  });

  box2.appendChild(c2);`

);

console.log("[PATCH READY] INITIAL_CHILD_BINDING");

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

const remainingHTML = (
  source.match(/\bonclick\s*=\s*["']/g) || []
).length;

const remainingJS = (
  source.match(/\.onclick\s*=/g) || []
).length;

if (beforeCount - afterCount !== 12) {

  throw new Error(
    "EXPECTED_12_REMOVED_FOUND_" +
    (beforeCount - afterCount)
  );

}

if (afterCount !== 8) {

  throw new Error(
    "EXPECTED_8_REMAINING_FOUND_" + afterCount
  );

}

if (remainingHTML !== 0) {

  throw new Error(
    "HTML_INLINE_HANDLER_REMAINS"
  );

}

if (remainingJS !== 8) {

  throw new Error(
    "UNEXPECTED_JS_HANDLER_COUNT"
  );

}

console.log("[PASS] INLINE_HANDLERS_REMOVED=12");
console.log("[PASS] HTML_INLINE_REMAINING=0");
console.log("[PASS] JS_HANDLERS_PRESERVED=8");

/* ==========================================
   BACKUP BEFORE WRITE
========================================== */

const backupDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-social-g3b4-")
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
console.log("HTML_INLINE_REMAINING=" + remainingHTML);
console.log("JS_HANDLERS_PRESERVED=" + remainingJS);

console.log(
  "[SUCCESS] V1.0G.3B.4 PATCH APPLIED"
);