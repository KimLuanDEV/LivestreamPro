
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const os = require("node:os");

const file = path.join(__dirname, "server.js");

const EXPECTED =
  "a9a90701ef8dd2f76e741a01bf7d4cff85fb0f120e87c8b29b2b1e90eb0769fd";

const hash = data =>
  crypto.createHash("sha256")
    .update(data)
    .digest("hex");

function main() {

  const original = fs.readFileSync(file);

  if (hash(original) !== EXPECTED) {
    throw new Error("SOURCE_HASH_MISMATCH");
  }

  console.log("[PASS] SOURCE_SHA256");

  const raw = original.toString("utf8");

  const eol = raw.includes("\r\n")
    ? "\r\n"
    : "\n";

  let source = raw.replace(/\r\n/g, "\n");

  function replaceOnce(label, before, after) {

    const index = source.indexOf(before);

    if (
      index < 0 ||
      source.indexOf(
        before,
        index + before.length
      ) >= 0
    ) {
      throw new Error(
        "PATCH_TARGET_INVALID: " + label
      );
    }

    source =
      source.slice(0, index) +
      after +
      source.slice(index + before.length);

    console.log("[PATCH READY] " + label);
  }

  /* ==========================================
     1. NOTIFICATION REFERENCE VALIDATOR
  ========================================== */

  const helper = `
/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0G.5A.3
   NOTIFICATION REFERENCE INTEGRITY
========================================== */

function lspNotificationReferenceValid(
  item,
  post
) {

  if (!item || !post) return false;

  if (String(post.id) !== item.postId) {
    return false;
  }

  switch (item.type) {

    case "new-post":
    case "post-like":
    case "post-gift":
      return true;

  }

  if (
    !lspNotificationValidId(item.targetId)
  ) {
    return false;
  }

  let actionId = "";

  if (
    item.type === "comment-reply" ||
    item.type === "reply-child"
  ) {

    try {

      const parts = JSON.parse(item.key);

      if (
        !Array.isArray(parts) ||
        parts.length !== 5 ||
        parts[0] !== item.type ||
        parts[1] !== item.actorUid ||
        parts[2] !== item.postId ||
        parts[3] !== item.targetId ||
        !lspNotificationValidId(parts[4])
      ) {
        return false;
      }

      actionId = parts[4];

    } catch {
      return false;
    }

  }

  const comments = Array.isArray(post.comments)
    ? post.comments
    : [];

  for (const comment of comments) {

    if (!comment) continue;

    const commentId = String(comment.id || "");

    const replies = Array.isArray(comment.replies)
      ? comment.replies
      : [];

    if (commentId === item.targetId) {

      if (item.type === "post-comment") {

        return comment.uid === item.actorUid;

      }

      if (item.type === "comment-like") {

        return true;

      }

      if (item.type === "comment-reply") {

        return replies.some(reply =>
          reply &&
          String(reply.id || "") === actionId &&
          reply.uid === item.actorUid
        );

      }

    }

    for (const reply of replies) {

      if (!reply) continue;

      const replyId = String(reply.id || "");

      const children = Array.isArray(reply.replies)
        ? reply.replies
        : [];

      if (replyId === item.targetId) {

        if (item.type === "reply-like") {

          return true;

        }

        if (item.type === "reply-child") {

          return children.some(child =>
            child &&
            String(child.id || "") === actionId &&
            child.uid === item.actorUid
          );

        }

      }

      if (item.type === "reply-child-like") {

        if (
          children.some(child =>
            child &&
            String(child.id || "") === item.targetId
          )
        ) {
          return true;
        }

      }

    }

  }

  return false;

}

`;

  replaceOnce(
    "REFERENCE_VALIDATOR",
    "function lspCanReadSocialNotification(",
    helper +
    "function lspCanReadSocialNotification("
  );

  /* ==========================================
     2. FILTER INVALID REFERENCES ON READ
  ========================================== */

  const readStart = source.indexOf(
    "function lspCanReadSocialNotification("
  );

  const readEnd = source.indexOf(
    "/* ===== SAFE CLIENT SNAPSHOT ===== */",
    readStart
  );

  if (readStart < 0 || readEnd < readStart) {
    throw new Error("READ_FUNCTION_NOT_FOUND");
  }

  const readBlock = source.slice(
    readStart,
    readEnd
  );

  const oldGuard = `  const post = getPost(item.postId);

  if (!post) {

    return false;

  }`;

  const newGuard = `  const post = getPost(item.postId);

  if (
    !post ||
    !lspNotificationReferenceValid(item, post)
  ) {

    return false;

  }`;

  if (!readBlock.includes(oldGuard)) {
    throw new Error("READ_GUARD_NOT_FOUND");
  }

  replaceOnce(
    "READ_REFERENCE_GUARD",
    readBlock,
    readBlock.replace(oldGuard, newGuard)
  );

  /* ==========================================
     3. PREFLIGHT
  ========================================== */

  new vm.Script(source, {
    filename: "server.js"
  });

  console.log("[PASS] JAVASCRIPT_SYNTAX");

  const helperCount = (
    source.match(
      /function lspNotificationReferenceValid\s*\(/g
    ) || []
  ).length;

  if (helperCount !== 1) {
    throw new Error("INVALID_HELPER_COUNT");
  }

  console.log("[PASS] REFERENCE_HELPER_COUNT=1");

  if (
    !source.includes(
      "!lspNotificationReferenceValid(item, post)"
    )
  ) {
    throw new Error("REFERENCE_GUARD_MISSING");
  }

  console.log("[PASS] READ_REFERENCE_GUARD");

  /* ==========================================
     4. PERSISTENT BACKUP
  ========================================== */

  const backupDir = path.join(
    os.homedir(),
    "Desktop",
    "LSP-Source-Backups"
  );

  fs.mkdirSync(backupDir, {
    recursive: true
  });

  const backup = path.join(
    backupDir,
    "server-before-g5a3-" + Date.now() + ".js"
  );

  fs.writeFileSync(backup, original, {
    flag: "wx"
  });

  if (
    hash(fs.readFileSync(backup)) !== EXPECTED
  ) {
    throw new Error("BACKUP_HASH_MISMATCH");
  }

  console.log("[PASS] BACKUP_VERIFIED");
  console.log("[BACKUP] " + backup);

  /* ==========================================
     5. SAFE SOURCE REPLACEMENT
  ========================================== */

  const output = Buffer.from(
    source.replace(/\n/g, eol),
    "utf8"
  );

  const temp =
    file + "." + crypto.randomUUID() + ".tmp";

  try {

    fs.writeFileSync(temp, output, {
      flag: "wx"
    });

    if (
      hash(fs.readFileSync(file)) !== EXPECTED
    ) {
      throw new Error(
        "SOURCE_CHANGED_DURING_PATCH"
      );
    }

    fs.renameSync(temp, file);

  } finally {

    if (fs.existsSync(temp)) {
      fs.unlinkSync(temp);
    }

  }

  if (
    hash(fs.readFileSync(file)) !== hash(output)
  ) {
    throw new Error("FINAL_HASH_MISMATCH");
  }

  console.log("[PASS] FINAL_HASH_VERIFIED");
  console.log("[FINAL SHA256] " + hash(output));

  console.log(
    "[SUCCESS] V1.0G.5A.3 PATCH APPLIED"
  );

}

try {
  main();
} catch (error) {
  console.error("[FAIL] " + error.message);
  process.exitCode = 1;
}
