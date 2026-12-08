/* ==========================================
   LSP SOCIAL SECURITY PATCH V1.0G.3B.2
   REALTIME COMMENT & REPLY SECURITY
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

function replaceHandler(event, replacement) {

  const marker = 'socket.on("' + event + '",';

  const start = source.indexOf(marker);

  if (
    start < 0 ||
    source.indexOf(marker, start + marker.length) >= 0
  ) {
    throw new Error(
      "HANDLER_NOT_UNIQUE: " + event
    );
  }

  const tail = source.slice(start);

  const endings = tail.matchAll(
    /\r?\n\}\);/g
  );

  let end = -1;

  for (const match of endings) {

    const candidate = tail.slice(
      0,
      match.index + match[0].length
    );

    try {

      new vm.Script(candidate);

      end = start + candidate.length;

      break;

    } catch {}

  }

  if (end < 0) {
    throw new Error(
      "HANDLER_END_NOT_FOUND: " + event
    );
  }

  const previous = source.slice(start, end);

  const oldCount = (
    previous.match(/onclick\s*=/g) || []
  ).length;

  const expected = {
    "lp-reply": 5,
    "lp-comment": 5,
    "lp-reply-child": 4
  }[event];

  if (oldCount !== expected) {

    throw new Error(
      event + ": EXPECTED_" + expected +
      "_HANDLERS_FOUND_" + oldCount
    );

  }

  source =
    source.slice(0, start) +
    replacement.trim().replace(/\r?\n/g, newline) +
    source.slice(end);

  console.log(
    "[PATCH READY] " + event +
    " REMOVED=" + oldCount
  );

}

/* ==========================================
   PATCH 1 — REALTIME REPLY
========================================== */

replaceHandler("lp-reply", function () {
/*
socket.on("lp-reply", ({ postId, commentIndex, reply }) => {

  const box = document.getElementById(
    `rp_${postId}_${commentIndex}`
  );

  if (!box || !reply) return;

  const div = document.createElement("div");

  div.className = "lp-reply";

  div.dataset.id = String(reply.id || "");

  div.dataset.uid = String(reply.uid || "");

  div.innerHTML = `
    <img data-lsp-rt="profile"
         src="${lspSocialAvatarHTML(reply.avatar)}"
         style="cursor:pointer">

    <div>

      <b data-lsp-rt="profile"
         style="cursor:pointer">

        ${lspSocialEscapeHTML(reply.name)}
        ${verifiedBadge(reply.uid)}

      </b>

      ${lspSocialEscapeHTML(reply.text)}

      <div class="lp-cm-actions">

        <span class="cm-like"
              data-lsp-rt="like">

          ❤️ <b data-lsp-rt-count></b>

        </span>

        <span data-lsp-rt="reply">💬</span>

        ${
          reply.uid === auth.uid ||
          isAdminUser(auth.uid)

          ? `<span class="cm-del"
                   data-lsp-rt="delete">🗑</span>`

          : ""
        }

      </div>

      <div class="lp-replies"
           data-lsp-rt-replies></div>

    </div>
  `;

  const count = div.querySelector(
    "[data-lsp-rt-count]"
  );

  count.id =
    `rl_${postId}_${commentIndex}_${reply.id}`;

  count.textContent =
    Array.isArray(reply.likes)
      ? reply.likes.length
      : 0;

  div.querySelector(
    "[data-lsp-rt-replies]"
  ).id = `rp2_${reply.id}`;

  div.querySelectorAll(
    '[data-lsp-rt="profile"]'
  ).forEach(el => {

    el.addEventListener("click", () => {
      openUserProfile(reply.uid);
    });

  });

  div.querySelector(
    '[data-lsp-rt="like"]'
  ).addEventListener("click", () => {

    likeReply(
      postId,
      commentIndex,
      reply.id
    );

  });

  div.querySelector(
    '[data-lsp-rt="reply"]'
  ).addEventListener("click", () => {

    openReplyChild(
      postId,
      commentIndex,
      reply.id
    );

  });

  div.querySelector(
    '[data-lsp-rt="delete"]'
  )?.addEventListener("click", () => {

    if (
      isAdminUser(auth.uid) &&
      reply.uid !== auth.uid
    ) {

      adminDeleteReply(
        postId,
        window.lpPostMap?.[postId]
          ?.comments?.[commentIndex]?.id || "",
        reply.id
      );

    } else {

      deleteReply(
        postId,
        commentIndex,
        reply.id
      );

    }

  });

  box.appendChild(div);

});
*/
}.toString().split("/*")[1].split("*/")[0]);

/* ==========================================
   PATCH 2 — REALTIME COMMENT
========================================== */

replaceHandler("lp-comment", function () {
/*
socket.on("lp-comment", ({
  postId,
  postOwnerUid,
  comment,
  count
}) => {

  if (!comment) return;

  const cachedPost = window.lpPostMap?.[postId];

  if (cachedPost) {

    cachedPost.comments ||= [];

    if (!cachedPost.comments.some(
      c => c.id && c.id === comment.id
    )) {

      cachedPost.comments.push(comment);

    }

  }

  const countEl = document.getElementById(
    "c_" + postId
  );

  if (countEl) {
    countEl.textContent = count;
  }

  const list = document.getElementById(
    `cm_${postId}`
  )?.querySelector(".lp-comment-list");

  if (!list) return;

  const idx = list.children.length;

  const div = document.createElement("div");

  div.className = "lp-comment";

  div.dataset.index = idx;

  div.dataset.id = String(comment.id || "");

  div.dataset.uid = String(comment.uid || "");

  div.innerHTML = `

    <img class="lp-cm-ava"
         src="${lspSocialAvatarHTML(comment.avatar)}"
         data-lsp-rt="profile"
         style="cursor:pointer">

    <div class="lp-cm-body">

      <div class="lp-cm-name"
           data-lsp-rt="profile"
           style="cursor:pointer">

        ${lspSocialEscapeHTML(comment.name)}
        ${verifiedBadge(comment.uid)}

      </div>

      <div class="lp-cm-text">
        ${lspSocialEscapeHTML(comment.text)}
      </div>

      <div class="lp-cm-actions">

        <span class="cm-like"
              data-lsp-rt="like">

          ❤️ <b data-lsp-rt-count></b>

        </span>

        <span data-lsp-rt="reply">💬</span>

        ${
          comment.uid === auth.uid ||
          isAdminUser(auth.uid)

          ? `<span class="cm-del"
                   data-lsp-rt="delete">🗑</span>`

          : ""
        }

      </div>

      <div class="lp-replies"
           data-lsp-rt-replies></div>

    </div>
  `;

  const likeCount = div.querySelector(
    "[data-lsp-rt-count]"
  );

  likeCount.id = `cl_${postId}_${idx}`;

  likeCount.textContent =
    Array.isArray(comment.likes)
      ? comment.likes.length
      : 0;

  div.querySelector(
    "[data-lsp-rt-replies]"
  ).id = `rp_${postId}_${idx}`;

  div.querySelectorAll(
    '[data-lsp-rt="profile"]'
  ).forEach(el => {

    el.addEventListener("click", () => {
      openUserProfile(comment.uid);
    });

  });

  div.querySelector(
    '[data-lsp-rt="like"]'
  ).addEventListener("click", () => {

    likeComment(postId, idx);

  });

  div.querySelector(
    '[data-lsp-rt="reply"]'
  ).addEventListener("click", () => {

    openReply(postId, idx);

  });

  div.querySelector(
    '[data-lsp-rt="delete"]'
  )?.addEventListener("click", () => {

    if (
      isAdminUser(auth.uid) &&
      comment.uid !== auth.uid
    ) {

      adminDeleteComment(
        postId,
        comment.id
      );

    } else {

      deleteComment(postId, idx);

    }

  });

  list.appendChild(div);

});
*/
}.toString().split("/*")[1].split("*/")[0]);

/* ==========================================
   PATCH 3 — REALTIME CHILD REPLY
========================================== */

replaceHandler("lp-reply-child", function () {
/*
socket.on("lp-reply-child", ({
  postId,
  commentIndex,
  replyId,
  child
}) => {

  const box = document.getElementById(
    `rp2_${replyId}`
  );

  if (!box || !child) return;

  const div = document.createElement("div");

  div.className = "lp-reply";

  div.dataset.id = String(child.id || "");

  div.dataset.uid = String(child.uid || "");

  div.style.marginLeft = "16px";

  div.innerHTML = `

    <img src="${lspSocialAvatarHTML(child.avatar)}"
         data-lsp-rt="profile"
         style="cursor:pointer">

    <div>

      <b data-lsp-rt="profile"
         style="cursor:pointer">

        ${lspSocialEscapeHTML(child.name)}
        ${verifiedBadge(child.uid)}

      </b>

      ${lspSocialEscapeHTML(child.text)}

      <div class="lp-cm-actions">

        <span class="cm-like"
              data-lsp-rt="like">

          ❤️ <b data-lsp-rt-count></b>

        </span>

        ${
          child.uid === auth.uid ||
          isPostOwner(postId)

          ? `<span class="cm-del"
                   data-lsp-rt="delete">🗑</span>`

          : ""
        }

      </div>

    </div>
  `;

  const count = div.querySelector(
    "[data-lsp-rt-count]"
  );

  count.id =
    `rcl_${postId}_${commentIndex}_${replyId}_${child.id}`;

  count.textContent =
    Array.isArray(child.likes)
      ? child.likes.length
      : 0;

  div.querySelectorAll(
    '[data-lsp-rt="profile"]'
  ).forEach(el => {

    el.addEventListener("click", () => {
      openUserProfile(child.uid);
    });

  });

  div.querySelector(
    '[data-lsp-rt="like"]'
  ).addEventListener("click", () => {

    likeReplyChild(
      postId,
      commentIndex,
      replyId,
      child.id
    );

  });

  div.querySelector(
    '[data-lsp-rt="delete"]'
  )?.addEventListener("click", () => {

    deleteReplyChild(
      postId,
      commentIndex,
      replyId,
      child.id
    );

  });

  box.appendChild(div);

});
*/
}.toString().split("/*")[1].split("*/")[0]);

/* ==========================================
   PATCH 4 — SAFE POST OWNER LOOKUP
========================================== */

const ownerPattern =
  /function isPostOwner\(postId\)\s*\{[\s\S]*?\r?\n\}/g;

const ownerMatches = [
  ...source.matchAll(ownerPattern)
];

if (ownerMatches.length !== 1) {

  throw new Error(
    "POST_OWNER_FUNCTION_NOT_UNIQUE"
  );

}

source = source.replace(
  ownerPattern,
  () => `function isPostOwner(postId){

  const el = Array.from(
    document.querySelectorAll(".lp-post")
  ).find(post =>
    post.dataset.id === String(postId)
  );

  return el && el.querySelector(".lp-del");

}`.replace(/\r?\n/g, newline)
);

console.log("[PATCH READY] SAFE_POST_OWNER_LOOKUP");

/* ==========================================
   VALIDATION BEFORE WRITE
========================================== */

new vm.Script(source, {
  filename: "social.js"
});

console.log("[PASS] JAVASCRIPT_SYNTAX");

const beforeCount = (
  original.match(/onclick\s*=/g) || []
).length;

const afterCount = (
  source.match(/onclick\s*=/g) || []
).length;

if (beforeCount - afterCount !== 14) {

  throw new Error(
    "UNEXPECTED_INLINE_HANDLER_COUNT"
  );

}

console.log(
  "[PASS] INLINE_HANDLERS_REMOVED=14"
);

/* ==========================================
   BACKUP ORIGINAL FILE
========================================== */

const backupDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-social-g3b2-")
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
   WRITE UPDATED FILE
========================================== */

fs.writeFileSync(file, source, "utf8");

console.log("[UPDATED] " + file);

console.log("INLINE_BEFORE=" + beforeCount);

console.log("INLINE_AFTER=" + afterCount);

console.log(
  "[SUCCESS] V1.0G.3B.2 PATCH APPLIED"
);