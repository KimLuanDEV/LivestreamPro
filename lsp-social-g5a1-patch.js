
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const os = require("node:os");

const filename = path.join(
  __dirname,
  "public",
  "social.js"
);

const EXPECTED_SHA256 =
  "3982ca4f638bd3bff8529ba5fbbdc6c8a5e8eb0d34eab3ea4df6e5d3ba7d8648";

function sha256(data) {
  return crypto
    .createHash("sha256")
    .update(data)
    .digest("hex");
}

function main() {

  const original = fs.readFileSync(filename);

  const originalHash = sha256(original);

  console.log("[SOURCE] " + filename);
  console.log("[SHA256] " + originalHash);

  if (originalHash !== EXPECTED_SHA256) {
    throw new Error(
      "SOURCE_HASH_MISMATCH: Wrong social.js version"
    );
  }

  console.log("[PASS] SOURCE_SHA256");

  const originalText = original.toString("utf8");

  const eol = originalText.includes("\r\n")
    ? "\r\n"
    : "\n";

  let source = originalText.replace(/\r\n/g, "\n");

  function replaceOnce(label, before, after) {

    const first = source.indexOf(before);

    if (first === -1) {
      throw new Error(
        "PATCH_TARGET_NOT_FOUND: " + label
      );
    }

    if (
      source.indexOf(
        before,
        first + before.length
      ) !== -1
    ) {
      throw new Error(
        "PATCH_TARGET_NOT_UNIQUE: " + label
      );
    }

    source =
      source.slice(0, first) +
      after +
      source.slice(first + before.length);

    console.log("[PATCH READY] " + label);
  }

  /* ==========================================
     1. EXACT POST OWNERSHIP
  ========================================== */

  replaceOnce(
    "EXACT_POST_OWNERSHIP",

`function isPostOwner(postId){

  const el = Array.from(
    document.querySelectorAll(".lp-post")
  ).find(post =>
    post.dataset.id === String(postId)
  );

  return el && el.querySelector(".lp-del");

}`,

`/* ==========================================
   SOCIAL CONSISTENCY V1.0G.5A.1
   EXACT POST OWNERSHIP
========================================== */

function isPostOwner(postId) {

  if (!auth?.uid) return false;

  const post = lspSocialFindPost(postId);

  if (!post) return false;

  return post.dataset.uid === String(auth.uid);

}`
  );

  /* ==========================================
     2. REALTIME NODE DEDUPLICATION
  ========================================== */

  replaceOnce(
    "REALTIME_DEDUPLICATION_HELPER",

`function lspSocialFindPost(postId) {

  return Array.from(
    document.querySelectorAll(".lp-post")
  ).find(post =>
    post.dataset.id === String(postId)
  ) || null;

}`,

`function lspSocialFindPost(postId) {

  return Array.from(
    document.querySelectorAll(".lp-post")
  ).find(post =>
    post.dataset.id === String(postId)
  ) || null;

}

/* ==========================================
   SOCIAL CONSISTENCY V1.0G.5A.1
   REALTIME NODE DEDUPLICATION
========================================== */

function lspSocialHasRealtimeNode(
  container,
  className,
  itemId
) {

  if (
    !container ||
    typeof itemId !== "string" ||
    !itemId.trim()
  ) {
    return false;
  }

  return Array.from(container.children).some(
    element =>
      element.classList.contains(className) &&
      element.dataset.id === itemId
  );

}`
  );

  /* ==========================================
     3. REALTIME COMMENT
  ========================================== */

  replaceOnce(
    "COMMENT_DEDUPLICATION",

`  if (!list) return;

  const idx = list.children.length;`,

`  if (!list) return;

  if (
    lspSocialHasRealtimeNode(
      list,
      "lp-comment",
      comment.id
    )
  ) {
    return;
  }

  const idx = list.children.length;`
  );

  /* ==========================================
     4. REALTIME REPLY
  ========================================== */

  replaceOnce(
    "REPLY_DEDUPLICATION",

`  if (!box || !reply) return;

  const div = document.createElement("div");`,

`  if (!box || !reply) return;

  if (
    lspSocialHasRealtimeNode(
      box,
      "lp-reply",
      reply.id
    )
  ) {
    return;
  }

  const div = document.createElement("div");`
  );

  /* ==========================================
     5. REALTIME CHILD REPLY
  ========================================== */

  replaceOnce(
    "CHILD_REPLY_DEDUPLICATION",

`  if (!box || !child) return;

  const div = document.createElement("div");`,

`  if (!box || !child) return;

  if (
    lspSocialHasRealtimeNode(
      box,
      "lp-reply",
      child.id
    )
  ) {
    return;
  }

  const div = document.createElement("div");`
  );

  /* ==========================================
     6. POST DELETE CACHE SYNCHRONIZATION
  ========================================== */

  replaceOnce(
    "POST_DELETE_CACHE_SYNCHRONIZATION",

`socket.on("lp-delete", ({ postId })=>{
  const el = lspSocialFindPost(postId);
  if(el) el.remove();
});`,

`/* ==========================================
   SOCIAL CONSISTENCY V1.0G.5A.1
   POST DELETE CACHE SYNCHRONIZATION
========================================== */

socket.on("lp-delete", ({ postId }) => {

  if (
    typeof postId !== "string" ||
    !postId.trim()
  ) {
    return;
  }

  if (
    window.lpPostMap &&
    Object.hasOwn(window.lpPostMap, postId)
  ) {
    delete window.lpPostMap[postId];
  }

  const el = lspSocialFindPost(postId);

  if (el) {
    el.remove();
  }

});`
  );

  /* ==========================================
     PREFLIGHT VALIDATION
  ========================================== */

  new vm.Script(source, {
    filename: "social.js"
  });

  console.log("[PASS] JAVASCRIPT_SYNTAX");

  const helperCount = (
    source.match(
      /lspSocialHasRealtimeNode\s*\(/g
    ) || []
  ).length;

  if (helperCount !== 4) {
    throw new Error(
      "INVALID_DEDUPLICATION_COUNT"
    );
  }

  console.log("[PASS] DEDUPLICATION_COUNT=4");

  if (
    !source.includes(
      "return post.dataset.uid === String(auth.uid);"
    )
  ) {
    throw new Error("OWNERSHIP_CHECK_MISSING");
  }

  console.log("[PASS] EXACT_OWNERSHIP");

  if (
    !source.includes(
      "delete window.lpPostMap[postId];"
    )
  ) {
    throw new Error("CACHE_DELETE_MISSING");
  }

  console.log("[PASS] CACHE_DELETE");

  if (
    /\bonclick\s*=\s*["']/i.test(source)
  ) {
    throw new Error("HTML_INLINE_HANDLER_FOUND");
  }

  console.log("[PASS] HTML_INLINE_REMAINING=0");

  /* ==========================================
     PERSISTENT BACKUP
  ========================================== */

  const backupDir = path.join(
    os.homedir(),
    "Desktop",
    "LSP-Source-Backups"
  );

  fs.mkdirSync(backupDir, {
    recursive: true
  });

  const backupFile = path.join(
    backupDir,
    "social-before-g5a1-" +
      Date.now() +
      ".js"
  );

  fs.writeFileSync(
    backupFile,
    original,
    { flag: "wx" }
  );

  if (
    sha256(fs.readFileSync(backupFile)) !==
    originalHash
  ) {
    throw new Error("BACKUP_HASH_MISMATCH");
  }

  console.log("[PASS] BACKUP_VERIFIED");
  console.log("[BACKUP] " + backupFile);

  /* ==========================================
     SAFE SOURCE REPLACEMENT
  ========================================== */

  const output = Buffer.from(
    source.replace(/\n/g, eol),
    "utf8"
  );

  const tempFile =
    filename + ".g5a1-" +
    crypto.randomUUID() + ".tmp";

  try {

    fs.writeFileSync(
      tempFile,
      output,
      { flag: "wx" }
    );

    if (
      sha256(fs.readFileSync(filename)) !==
      originalHash
    ) {
      throw new Error(
        "SOURCE_CHANGED_DURING_PATCH"
      );
    }

    fs.renameSync(tempFile, filename);

  } finally {

    if (fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }

  }

  const finalData = fs.readFileSync(filename);

  if (sha256(finalData) !== sha256(output)) {
    throw new Error("FINAL_HASH_MISMATCH");
  }

  console.log("[PASS] FINAL_HASH_VERIFIED");

  console.log(
    "[FINAL SHA256] " + sha256(finalData)
  );

  console.log(
    "[FINAL LINES] " +
    finalData.toString("utf8")
      .split(/\r?\n/).length
  );

  console.log("[UPDATED] " + filename);

  console.log(
    "[SUCCESS] V1.0G.5A.1 PATCH APPLIED"
  );

}

try {

  main();

} catch (error) {

  console.error("[FAIL] " + error.message);

  process.exitCode = 1;

}
