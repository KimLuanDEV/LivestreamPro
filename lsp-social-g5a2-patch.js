
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const os = require("node:os");

const file = path.join(__dirname, "public/social.js");

const hash = data =>
  crypto.createHash("sha256").update(data).digest("hex");

const expected =
  "f0e2d9caec1fae67d29e10d8bb03a035a03c9ec9b725355255ad0f22a9fee68c";

function main() {

  const original = fs.readFileSync(file);

  if (hash(original) !== expected) {
    throw new Error("SOURCE_HASH_MISMATCH");
  }

  console.log("[PASS] SOURCE_SHA256");

  const raw = original.toString("utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";

  let source = raw.replace(/\r\n/g, "\n");

  function replaceOnce(before, after) {

    const first = source.indexOf(before);

    if (
      first < 0 ||
      source.indexOf(before, first + before.length) >= 0
    ) {
      throw new Error("PATCH_TARGET_INVALID: " + before);
    }

    source =
      source.slice(0, first) +
      after +
      source.slice(first + before.length);
  }

  /* ==========================================
     COMMENT ID INTEGRITY
  ========================================== */

  const helper = `
/* ==========================================
   SOCIAL CONSISTENCY V1.0G.5A.2
   COMMENT ID INTEGRITY
========================================== */

function lspSocialResolveCommentId(postId, index) {

  if (
    !Number.isSafeInteger(index) ||
    index < 0
  ) {
    return null;
  }

  const post = lspSocialFindPost(postId);

  if (!post) return null;

  const list = post.querySelector(".lp-comment-list");

  if (!list) return null;

  const node = Array.from(list.children).find(
    item =>
      item.classList.contains("lp-comment") &&
      item.dataset.index === String(index)
  );

  const id = node?.dataset.id;

  if (
    typeof id !== "string" ||
    !id.trim() ||
    id.length > 256
  ) {
    return null;
  }

  return id;
}

`;

  replaceOnce(
    "function likeComment(postId, index){",
    helper + "function likeComment(postId, index){"
  );

  const actions = [

    ["sendReplyChild", "cIndex", "lp-reply-child"],

    ["likeReply", "cIndex", "lp-like-reply"],

    ["sendReply", "index", "lp-reply"],

    ["deleteComment", "index", "lp-delete-comment"],

    ["likeComment", "index", "lp-like-comment"],

    ["deleteReply", "cIndex", "lp-delete-reply"],

    ["deleteReplyChild", "cIndex", "lp-delete-reply-child"],

    ["likeReplyChild", "cIndex", "lp-like-reply-child"]

  ];

  for (const [name, index, event] of actions) {

    const signature = new RegExp(
      "function\\s+" + name +
      "\\s*\\([^)]*\\)\\s*\\{"
    );

    const match = source.match(signature);

    if (!match) {
      throw new Error("FUNCTION_NOT_FOUND: " + name);
    }

    replaceOnce(
      match[0],
      match[0] + `

  const commentId =
    lspSocialResolveCommentId(postId, ${index});

  if (!commentId) {
    requestSocialFeed();
    return;
  }
`
    );

    const emitPattern = new RegExp(
      'socket\\.emit\\("' + event +
      '"\\s*,\\s*\\{'
    );

    const emit = source.match(emitPattern);

    if (!emit) {
      throw new Error("EVENT_NOT_FOUND: " + event);
    }

    replaceOnce(
      emit[0],
      emit[0] + "\n    commentId,"
    );

    console.log("[PATCH READY] " + name);
  }

  /* Preserve original ID during confirmation. */

  for (const [name, index, event] of actions) {

    if (!name.startsWith("delete")) continue;

    const pattern = new RegExp(
      'socket\\.emit\\("' + event +
      '"\\s*,\\s*\\{'
    );

    const match = source.match(pattern);

    replaceOnce(
      match[0],
      `if (
    lspSocialResolveCommentId(postId, ${index}) !==
    commentId
  ) {
    requestSocialFeed();
    return;
  }

  ` + match[0]
    );

    console.log("[PASS] CONFIRMATION_GUARD_" + name);
  }

  new vm.Script(source);

  console.log("[PASS] JAVASCRIPT_SYNTAX");

  const count = (
    source.match(
      /lspSocialResolveCommentId\s*\(/g
    ) || []
  ).length;

  if (count !== 12) {
    throw new Error("INVALID_COMMENT_ID_GUARD_COUNT");
  }

  console.log("[PASS] COMMENT_ID_GUARDS=12");

  if (/\bonclick\s*=\s*["']/i.test(source)) {
    throw new Error("HTML_INLINE_HANDLER_FOUND");
  }

  console.log("[PASS] HTML_INLINE_REMAINING=0");

  const backupDir = path.join(
    os.homedir(),
    "Desktop",
    "LSP-Source-Backups"
  );

  fs.mkdirSync(backupDir, { recursive: true });

  const backup = path.join(
    backupDir,
    "social-before-g5a2-" + Date.now() + ".js"
  );

  fs.writeFileSync(backup, original, { flag: "wx" });

  if (hash(fs.readFileSync(backup)) !== expected) {
    throw new Error("BACKUP_HASH_MISMATCH");
  }

  console.log("[BACKUP] " + backup);

  const output = Buffer.from(
    source.replace(/\n/g, eol),
    "utf8"
  );

  const temp = file + "." + crypto.randomUUID() + ".tmp";

  try {

    fs.writeFileSync(temp, output, { flag: "wx" });

    if (hash(fs.readFileSync(file)) !== expected) {
      throw new Error("SOURCE_CHANGED_DURING_PATCH");
    }

    fs.renameSync(temp, file);

  } finally {

    if (fs.existsSync(temp)) fs.unlinkSync(temp);

  }

  if (hash(fs.readFileSync(file)) !== hash(output)) {
    throw new Error("FINAL_HASH_MISMATCH");
  }

  console.log("[PASS] FINAL_HASH_VERIFIED");
  console.log("[FINAL SHA256] " + hash(output));
  console.log("[SUCCESS] V1.0G.5A.2 PATCH APPLIED");

}

try {
  main();
} catch (error) {
  console.error("[FAIL] " + error.message);
  process.exitCode = 1;
}
