/* ==========================================
   LSP SOCIAL SECURITY PATCH V1.0G.3B.1
   ADMIN DELETE & REPLY INPUT SECURITY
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

let source = original;

const newline = original.includes("\r\n")
  ? "\r\n"
  : "\n";

function replaceOnce(name, pattern, replacement) {

  const matches = [...source.matchAll(pattern)];

  if (matches.length !== 1) {
    throw new Error(
      name + ": EXPECTED_1_MATCH, FOUND_" +
      matches.length
    );
  }

  source = source.replace(
    pattern,
    () => replacement.replace(/\r?\n/g, newline)
  );

  console.log("[PATCH READY] " + name);
}

/* ==========================================
   PATCH 1 — ADMIN DELETE
========================================== */

replaceOnce(
  "ADMIN_DELETE_SAFE",

  /tools\.innerHTML\s*=\s*`\s*<span class="lp-del"\s*onclick="adminDeletePost\('\$\{postId\}'\)">🗑<\/span>\s*`;/g,

  `const deleteBtn = document.createElement("span");

    deleteBtn.className = "lp-del";
    deleteBtn.textContent = "🗑";

    deleteBtn.addEventListener("click", () => {
      adminDeletePost(postId);
    });

    tools.appendChild(deleteBtn);`
);

/* ==========================================
   PATCH 2 — CHILD REPLY INPUT
========================================== */

replaceOnce(
  "CHILD_REPLY_DOM",

  /function openReplyChild\(postId,\s*cIndex,\s*replyId\)\s*\{[\s\S]*?(?=\r?\n\s*function sendReplyChild\()/g,

  `/* ==========================================
   SOCIAL SECURITY V1.0G.3B.1
   SAFE CHILD REPLY INPUT
========================================== */

function openReplyChild(postId, cIndex, replyId){

  const box = document.getElementById(
    \`rp2_\${replyId}\`
  );

  if (!box) return;

  const exist = box.querySelector(
    ".lp-reply-box"
  );

  if (exist) {
    exist.remove();
    return;
  }

  const div = document.createElement("div");

  div.className = "lp-reply-box";

  const input = document.createElement("input");

  input.id = \`ri2_\${replyId}\`;

  input.placeholder = "Write a reply...";

  const button = document.createElement("button");

  button.type = "button";

  button.textContent = "➤";

  button.addEventListener("click", () => {
    sendReplyChild(postId, cIndex, replyId);
  });

  div.appendChild(input);
  div.appendChild(button);

  box.appendChild(div);
}

`
);

/* ==========================================
   PATCH 3 — COMMENT REPLY INPUT
========================================== */

replaceOnce(
  "COMMENT_REPLY_DOM",

  /function openReply\(postId,\s*index\)\s*\{[\s\S]*?(?=\r?\n\s*function sendReply\()/g,

  `/* ==========================================
   SOCIAL SECURITY V1.0G.3B.1
   SAFE COMMENT REPLY INPUT
========================================== */

function openReply(postId, index){

  const box = document.getElementById(
    \`rp_\${postId}_\${index}\`
  );

  if (!box) return;

  const exist = box.querySelector(
    ".lp-reply-box"
  );

  if (exist) {
    exist.remove();
    return;
  }

  const div = document.createElement("div");

  div.className = "lp-reply-box";

  const input = document.createElement("input");

  input.id = \`ri_\${postId}_\${index}\`;

  input.placeholder = "Write a reply...";

  const button = document.createElement("button");

  button.type = "button";

  button.textContent = "➤";

  button.addEventListener("click", () => {
    sendReply(postId, index);
  });

  div.appendChild(input);
  div.appendChild(button);

  box.appendChild(div);
}

`
);

/* ==========================================
   VALIDATION BEFORE WRITE
========================================== */

new vm.Script(source, {
  filename: "social.js"
});

console.log("[PASS] JAVASCRIPT_SYNTAX");

const beforeCount =
  (original.match(/onclick\s*=/g) || []).length;

const afterCount =
  (source.match(/onclick\s*=/g) || []).length;

if (beforeCount - afterCount !== 3) {

  throw new Error(
    "UNEXPECTED_INLINE_HANDLER_COUNT"
  );

}

console.log("[PASS] INLINE_HANDLERS_REMOVED=3");

/* ==========================================
   BACKUP ORIGINAL FILE
========================================== */

const backupDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-social-g3b1-")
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
   WRITE PATCH
========================================== */

fs.writeFileSync(file, source, "utf8");

console.log("[UPDATED] " + file);

console.log("INLINE_BEFORE=" + beforeCount);
console.log("INLINE_AFTER=" + afterCount);

console.log(
  "[SUCCESS] V1.0G.3B.1 PATCH APPLIED"
);