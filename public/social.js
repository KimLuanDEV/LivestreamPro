
/* ==========================================
   I18N V1.0E - SOCIAL LOCALIZATION
========================================== */

function lspSocialT(key, fallback, params = {}) {

  const engine = window.LSPi18n;

  if (typeof engine?.t === "function") {

    return engine.t(key, params, fallback);

  }

  return String(fallback ?? "")
    .replace(/\{([a-zA-Z0-9_]+)\}/g,
      (full, name) => Object.hasOwn(params, name)
        ? String(params[name])
        : full
    );

}

function lspSocialLocale() {

  return window.LSPi18n?.getLanguage() === "vi"
    ? "vi-VN"
    : "en-GB";

}

function lspSocialTranslateElement(
  element,
  key,
  fallback
) {

  if (!element) return;

  element.setAttribute("data-i18n", key);

  element.textContent =
    lspSocialT(key, fallback);

}

(function initSocialLocalization() {

  const engine = window.LSPi18n;

  if (!engine) return;

  const selector = [
    "[data-i18n]",
    "[data-i18n-placeholder]",
    "[data-i18n-title]",
    "[data-i18n-aria-label]"
  ].join(",");

  function apply() {

    engine.apply(document);

  }

  window.addEventListener(
    "lsp:language-changed",
    apply
  );

  window.addEventListener(
    "lsp:account-context-changed",
    apply
  );

  /*
   * Only process explicitly marked UI elements.
   * Never scan or translate user-generated text.
   */

  const observer = new MutationObserver(records => {

    for (const record of records) {

      for (const node of record.addedNodes) {

        if (node.nodeType !== 1) continue;

        if (
          node.matches(selector) ||
          node.querySelector(selector)
        ) {

          engine.apply(node);

        }

      }

    }

  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  void engine.init().then(result => {

    if (result?.ok) {

      apply();

    }

  }).catch(() => {});

  window.addEventListener("pageshow", () => {

    void engine.init();

  });

})();

/* ==========================================
   LSP V1.2F2 - SHARED SOCKET
========================================== */

const socket = window.socket || io({
  transports: ["polling", "websocket"],
  upgrade: true
});

const feed = document.getElementById("lpFeed");
const auth = JSON.parse(localStorage.getItem("user_profile") || "{}");




/* ==========================================
   POST GIFTS - PREMIUM IMAGE COLLECTION
========================================== */

const POST_GIFTS = [

  {
    id: "rose",
    image: "/assets/social/gifts/rose.webp",
    coin: 10
  },

  {
    id: "beer",
    image: "/assets/social/gifts/beer.webp",
    coin: 20
  },

  {
    id: "cake",
    image: "/assets/social/gifts/cake.webp",
    coin: 50
  },

  {
    id: "diamond",
    image: "/assets/social/gifts/diamond.webp",
    coin: 100
  },

  {
    id: "rocket",
    image: "/assets/social/gifts/rocket.webp",
    coin: 200
  },

  {
    id: "crown",
    image: "/assets/social/gifts/crown.webp",
    coin: 500
  },

  {
    id: "car",
    image: "/assets/social/gifts/car.webp",
    coin: 1000
  },

  {
    id: "castle",
    image: "/assets/social/gifts/castle.webp",
    coin: 2000
  },

  {
    id: "sword",
    image: "/assets/social/gifts/sword.webp",
    coin: 5000
  },

  {
    id: "phoenix",
    image: "/assets/social/gifts/phoenix.webp",
    coin: 10000
  },

  {
    id: "dragon",
    image: "/assets/social/gifts/dragon.webp",
    coin: 20000
  }

];

let giftPostId = null;
let giftPostOwner = null;

let selectedPostGift = null;
let giftSendPending = false;


let composeImages = []; // 🔥 danh sách ảnh đang preview
let isPosting = false;

window.allUsers = {};

function isAdminUser(uid){
  // fallback cực quan trọng
  if (auth?.role === "admin") return true;

  return window.allUsers?.[uid]?.role === "admin";
}


function verifiedBadge(uid) {
  const u = window.allUsers?.[uid];

  if (!u) return "";

  if (u.role === "admin") {
    return `
      <span
        class="lp-verified"
        title="Verified Admin" data-i18n-title="social.ui.verifiedAdmin"
      >✔︎</span>
    `;
  }

  return "";
}


function refreshPostBadges(){
  document.querySelectorAll(".lp-post").forEach(post=>{
    const uid = post.dataset.uid;
    const nameEl = post.querySelector(".lp-post-name");
    if(!uid || !nameEl) return;

    const badge = verifiedBadge(uid);

    // xoá badge cũ nếu có
    const old = nameEl.querySelector(".lp-verified");
    if(old) old.remove();

    if(badge){
      nameEl.insertAdjacentHTML("beforeend", badge);
    }
  });
}



function refreshCommentBadges(){
  // COMMENT
  document.querySelectorAll(".lp-comment").forEach(c=>{
    const uid = c.dataset.uid;
    if(!uid) return;

    const nameEl = c.querySelector(".lp-cm-name");
    if(!nameEl) return;

    const badge = verifiedBadge(uid);

    const old = nameEl.querySelector(".lp-verified");
    if(old) old.remove();

    if(badge){
      nameEl.insertAdjacentHTML("beforeend", badge);
    }
  });

  // REPLY + REPLY CHILD
  document.querySelectorAll(".lp-reply").forEach(r=>{
    const uid = r.dataset.uid;
    if(!uid) return;

    const nameEl = r.querySelector("b");
    if(!nameEl) return;

    const badge = verifiedBadge(uid);

    const old = nameEl.querySelector(".lp-verified");
    if(old) old.remove();

    if(badge){
      nameEl.insertAdjacentHTML("beforeend", badge);
    }
  });
}


socket.on("all-users", list=>{
  list.forEach(u=>{
    window.allUsers[u.uid] = u;
  });


   // 🔥 FIX TÍCH XANH MẤT KHI RELOAD
  refreshPostBadges();
  refreshCommentBadges();   // ✔️ comment + reply
  
document.querySelectorAll(".lp-post").forEach(p=>{
  const id = p.dataset.id;
  const data = window.lpPostMap?.[id];
  if(!data) return;

  // 🔄 chỉ refresh badge + avatar người tặng
  const giftBox = p.querySelector(".lp-gift-users");
  if (giftBox && data.gifts?.byUser) {
    giftBox.innerHTML = `
      🎁
      ${Object.entries(data.gifts.byUser)
        .slice(0,3)
        .map(([uid,amt]) => `<span class="gift-user">${lspSocialEscapeHTML(amt)}💎</span>`)
        .join(" ")}
      ${Object.keys(data.gifts.byUser).length > 3 ? "…" : ""}
    `;
  }
});


// ===== 🔥 FIX: ADMIN HIỆN NÚT XOÁ SAU KHI LOAD all-users =====
if (isAdminUser(auth.uid)) {
  document.querySelectorAll(".lp-post").forEach(post => {
    const postUid = post.dataset.uid;
    const postId  = post.dataset.id;

    // chỉ thêm cho bài của người khác
    if (!postUid || postUid === auth.uid) return;

    // đã có tools thì bỏ qua
    if (post.querySelector(".lp-post-tools")) return;

    const head = post.querySelector(".lp-post-head");
    if (!head) return;

    const tools = document.createElement("div");
    tools.className = "lp-post-tools";
    const deleteBtn = document.createElement("span");

    deleteBtn.className = "lp-del";
    deleteBtn.textContent = "🗑";

    deleteBtn.addEventListener("click", () => {
      adminDeletePost(postId);
    });

    tools.appendChild(deleteBtn);

    head.appendChild(tools);
  });
}



});






if (auth.uid) {
  setInterval(() => {
    if (socket.connected) {
      socket.emit("auth-ping", {
        uid: auth.uid
      });
    }
  }, 20000);
}




const R2_PUBLIC_URL =
  "https://pub-a6a541cf3a9c4d0aa06613e3d1dc1c60.r2.dev";

const DEFAULT_AVATAR = "/icons/icon-192.png";

const LEGACY_DEFAULT_AVATAR =
  "https://i.ibb.co/GvJWn19q/icon-192.png";

function fixMedia(url) {

  if (typeof url !== "string" || !url.trim()) {
    return "";
  }

  url = url.trim();

  // Chuyển avatar mặc định cũ sang ảnh nội bộ
  if (
    url.startsWith(LEGACY_DEFAULT_AVATAR) ||
    url === "/icons/icon-192.png"
  ) {
    return DEFAULT_AVATAR;
  }

  // Giữ nguyên ảnh nội bộ
  if (
    url.startsWith("/assets/") ||
    url.startsWith("/icons/")
  ) {
    return url;
  }

  // Giữ nguyên hệ thống Cloudflare R2
  if (url.startsWith(location.origin + "/post-images/")) {
    return R2_PUBLIC_URL +
      url.replace(location.origin, "");
  }

  if (
    url.startsWith("/avatars/") ||
    url.startsWith("/covers/") ||
    url.startsWith("/post-images/")
  ) {
    return R2_PUBLIC_URL + url;
  }

  return url;
}

// Hàm dành riêng cho avatar
function fixAvatar(url) {
  return fixMedia(url) || DEFAULT_AVATAR;
}


/* ==========================================
   SOCIAL SECURITY V1.0F.2A
   SAFE HTML TEXT ENCODING
========================================== */

function lspSocialEscapeHTML(value) {

  return String(value ?? "")

    .replace(/&/g, "&amp;")

    .replace(/</g, "&lt;")

    .replace(/>/g, "&gt;")

    .replace(/"/g, "&quot;")

    .replace(/'/g, "&#39;");

}

/* ==========================================
   SOCIAL SECURITY V1.0F.2A
   SAFE MEDIA URL
========================================== */

function lspSocialSafeMediaURL(
  value,
  fallback = ""
) {

  if (

    typeof value !== "string" ||

    !value.trim()

  ) {

    return fallback;

  }

  try {

    const url = new URL(

      value.trim(),

      location.origin

    );

    if (

      url.protocol !== "https:" &&

      url.protocol !== "http:"

    ) {

      return fallback;

    }

    if (url.username || url.password) {

      return fallback;

    }

    return url.href;

  } catch {

    return fallback;

  }

}





function lspSocialAvatarHTML(value) {

  return lspSocialEscapeHTML(

    lspSocialSafeMediaURL(

      fixAvatar(value),

      DEFAULT_AVATAR

    )

  );

}



/* ==========================================
   SOCIAL SECURITY V1.0G.3A
   SAFE MEDIA HTML ENCODING
========================================== */

function lspSocialMediaHTML(value) {

  return lspSocialEscapeHTML(

    lspSocialSafeMediaURL(

      fixMedia(value),

      ""

    )

  );

}


function lspSocialSafeAvatarURL(value) {

  return lspSocialSafeMediaURL(

    fixAvatar(value),

    DEFAULT_AVATAR

  );

}



document.getElementById("meAvatar").src = lspSocialSafeAvatarURL(auth.avatar);





socket.on("profile-update", data => {
  const auth = JSON.parse(localStorage.getItem("user_profile") || "{}");

  if (data.avatar) {
    auth.avatar = data.avatar;
    localStorage.setItem("user_profile", JSON.stringify(auth));

    // update avatar góc đăng bài
    const me = document.getElementById("meAvatar");

 if (me) me.src = lspSocialSafeAvatarURL(data.avatar);


    // 🔥 UPDATE TOÀN BỘ FEED CŨ
    document.querySelectorAll(".lp-post").forEach(post => {

      if (post.dataset.uid === auth.uid) {
    const ava = post.querySelector(".lp-ava");
    if (ava) ava.src = lspSocialSafeAvatarURL(data.avatar);
  }

  post.querySelectorAll(".lp-comment").forEach(c => {
    if (c.dataset.uid === auth.uid) {
      const img = c.querySelector(".lp-cm-ava");
      if (img) img.src = lspSocialSafeAvatarURL(data.avatar);
    }
  });

  post.querySelectorAll(".lp-reply").forEach(r => {
    if (r.dataset.uid === auth.uid) {
      const img = r.querySelector("img");
      if (img) img.src = lspSocialSafeAvatarURL(data.avatar);
    }
  });

 

    });
  }

  if (data.name) {
    auth.name = data.name;
    localStorage.setItem("user_profile", JSON.stringify(auth));
  }
});


/* ==========================================
   SOCIAL SECURITY V1.0G.3B.1
   SAFE CHILD REPLY INPUT
========================================== */

function openReplyChild(postId, cIndex, replyId){

  const box = document.getElementById(
    `rp2_${replyId}`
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

  input.id = `ri2_${replyId}`;

  input.placeholder = lspSocialT("replies.placeholder", "Write a reply...");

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





function sendReplyChild(postId, cIndex, replyId){

  const commentId =
    lspSocialResolveCommentId(postId, cIndex);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

  const input = document.getElementById(`ri2_${replyId}`);
  if(!input || !input.value.trim()) return;

  socket.emit("lp-reply-child",{
    commentId,
    postId,
    commentIndex: cIndex,
    replyId,
    uid: auth.uid,
    name: auth.name,
    avatar: fixAvatar(auth.avatar),
    text: input.value
  });

  // clear text
  input.value = "";

  // 🔥 đóng box trả lời cấp 2
  const box = document.getElementById(`rp2_${replyId}`);
  if(box){
    const inputBox = box.querySelector(".lp-reply-box");
    if(inputBox) inputBox.remove();
  }
}



function likeReply(postId, cIndex, replyId){

  const commentId =
    lspSocialResolveCommentId(postId, cIndex);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

  socket.emit("lp-like-reply",{
    commentId,
    postId,
    commentIndex:cIndex,
    replyId,
    uid:auth.uid
  });
}

socket.on("lp-like-reply", ({ postId, commentIndex, replyId, likes })=>{
  const el = document.getElementById(`rl_${postId}_${commentIndex}_${replyId}`);

  if(el) el.textContent = likes;
});


/* ==========================================
   SOCIAL CONSISTENCY V1.0G.5A.1
   EXACT POST OWNERSHIP
========================================== */

function isPostOwner(postId) {

  if (!auth?.uid) return false;

  const post = lspSocialFindPost(postId);

  if (!post) return false;

  return post.dataset.uid === String(auth.uid);

}


function likePost(id){
  socket.emit("lp-like", {
    postId:id,
    uid: auth.uid
  });
}

socket.on("lp-like", ({ postId, likes })=>{
  const el = document.getElementById("like_"+postId);
  if(el) el.textContent = likes;
});

function toggleComments(id){
  document.getElementById("cm_"+id).classList.toggle("hidden");
}

function sendComment(id){
  const input = document.getElementById("ci_"+id);
  const text = input.value.trim();
  if(!text) return;

  socket.emit("lp-comment", {
    postId:id,
    uid:auth.uid,
    name:auth.name,
    avatar:auth.avatar,
    text
  });

  input.value="";
}


/* ==========================================
   SOCIAL SECURITY V1.0G.3B.1
   SAFE COMMENT REPLY INPUT
========================================== */

function openReply(postId, index){

  const box = document.getElementById(
    `rp_${postId}_${index}`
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

  input.id = `ri_${postId}_${index}`;

  input.placeholder = lspSocialT("replies.placeholder", "Write a reply...");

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




function sendReply(postId, index){

  const commentId =
    lspSocialResolveCommentId(postId, index);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

  const input = document.getElementById(`ri_${postId}_${index}`);
  const text = input.value.trim();
  if(!text) return;

  socket.emit("lp-reply",{
    commentId,
    postId,
    commentIndex:index,
    uid:auth.uid,
    name:auth.name,
    avatar:auth.avatar,
    text
  });

  // clear input
input.value="";

// 🔥 chỉ xóa input box, không xóa replies
const box = document.getElementById(`rp_${postId}_${index}`);
if(box){
  const inputBox = box.querySelector(".lp-reply-box");
  if(inputBox) inputBox.remove();
}


}


async function deleteComment(postId, index){

  const commentId =
    lspSocialResolveCommentId(postId, index);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

const ok = await showConfirmModal({
  title: lspSocialT("social.runtime.deleteComment", "Delete Comment"),
  body: lspSocialT("social.runtime.deleteCommentConfirm", "Are you sure you want to delete this comment?")
});
  if(!ok) return;

  if (
    lspSocialResolveCommentId(postId, index) !==
    commentId
  ) {
    requestSocialFeed();
    return;
  }

  socket.emit("lp-delete-comment", {
    commentId,
    postId,
    index,
    uid: auth.uid
  });
}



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

function likeComment(postId, index){

  const commentId =
    lspSocialResolveCommentId(postId, index);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

  socket.emit("lp-like-comment",{
    commentId,
    postId,
    index,
    uid: auth.uid
  });
}


async function deleteReply(postId, cIndex, replyId){

  const commentId =
    lspSocialResolveCommentId(postId, cIndex);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

const ok = await showConfirmModal({
  title: lspSocialT("social.runtime.deleteReply", "Delete Reply"),
  body: lspSocialT("social.runtime.deleteReplyConfirm", "Are you sure you want to delete this reply?")
});
  if(!ok) return;

  if (
    lspSocialResolveCommentId(postId, cIndex) !==
    commentId
  ) {
    requestSocialFeed();
    return;
  }

  socket.emit("lp-delete-reply",{
    commentId,
    postId,
    commentIndex:cIndex,
    replyId,
    uid:auth.uid
  });
}



async function deleteReplyChild(postId, cIndex, replyId, childId){

  const commentId =
    lspSocialResolveCommentId(postId, cIndex);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

const ok = await showConfirmModal({
  title: lspSocialT("social.runtime.deleteReply", "Delete Reply"),
  body: lspSocialT("social.runtime.deleteReplyConfirm", "Are you sure you want to delete this reply?")
});
  if(!ok) return;

  if (
    lspSocialResolveCommentId(postId, cIndex) !==
    commentId
  ) {
    requestSocialFeed();
    return;
  }

  socket.emit("lp-delete-reply-child",{
    commentId,
    postId,
    commentIndex:cIndex,
    replyId,
    childId,
    uid: auth.uid
  });
}



function likeReplyChild(postId, cIndex, replyId, childId){

  const commentId =
    lspSocialResolveCommentId(postId, cIndex);

  if (!commentId) {
    requestSocialFeed();
    return;
  }

  socket.emit("lp-like-reply-child",{
    commentId,
    postId,
    commentIndex: cIndex,
    replyId,
    childId,
    uid: auth.uid
  });
}


socket.on("social-name-sync", ({ uid, name }) => {
  document.querySelectorAll(".lp-post").forEach(post => {
    if (post.dataset.uid === uid) {
      const el = post.querySelector(".lp-post-name");
      if (el) el.textContent = name;
    }

    post.querySelectorAll(".lp-comment").forEach(c => {
      if (c.dataset.uid === uid) {
        const el = c.querySelector(".lp-cm-name");
        if (el) el.textContent = name;
      }
    });

    post.querySelectorAll(".lp-reply").forEach(r => {
      if (r.dataset.uid === uid) {
        const el = r.querySelector("b");
        if (el) el.textContent = name;
      }
    });
  });
});


socket.on("social-avatar-sync", ({ uid, avatar }) => {
  document.querySelectorAll(".lp-post").forEach(post => {
    if (post.dataset.uid === uid) {
      const img = post.querySelector(".lp-ava");
      if (img) img.src = lspSocialSafeAvatarURL(avatar);
    }

    post.querySelectorAll(".lp-comment").forEach(c => {
      if (c.dataset.uid === uid) {
        const img = c.querySelector(".lp-cm-ava");
        if (img) img.src = lspSocialSafeAvatarURL(avatar);
      }
    });

    post.querySelectorAll(".lp-reply").forEach(r => {
      if (r.dataset.uid === uid) {
        const img = r.querySelector("img");
        if (img) img.src = lspSocialSafeAvatarURL(avatar);
      }
    });
  });
});


socket.on("lp-like-reply-child", ({ postId, commentIndex, replyId, childId, likes })=>{
  const el = document.getElementById(`rcl_${postId}_${commentIndex}_${replyId}_${childId}`);
  if(el) el.textContent = likes;
});



/* =====================================
   ADMIN SOCIAL REALTIME UPDATES
===================================== */

socket.on("social-update", ({
  type,
  postId,
  commentId,
  replyId
}) => {

  if (type === "post-deleted") {
    const el = [...document.querySelectorAll(".lp-post")]
      .find(p => p.dataset.id === String(postId));

    if (el) el.remove();

    if (window.lpPostMap) {
      delete window.lpPostMap[postId];
    }

    return;
  }

  // Lấy lại bài và bình luận chính xác từ server
  if (
    type === "comment-deleted" ||
    type === "reply-deleted"
  ) {
    requestSocialFeed();
  }
});



socket.on("lp-delete-reply-child", ({ replyId, childId })=>{
  const box = document.getElementById(
    `rp2_${replyId}`
  );

  const el = box
    ? Array.from(box.children).find(
        item =>
          item.classList.contains("lp-reply") &&
          item.dataset.id === String(childId)
      )
    : null;
  if(el) el.remove();
});



socket.on("lp-delete-reply", ({ postId, commentIndex, replyId })=>{
  const box = document.getElementById(
    `rp_${postId}_${commentIndex}`
  );

  const el = box
    ? Array.from(box.children).find(
        item =>
          item.classList.contains("lp-reply") &&
          item.dataset.id === String(replyId)
      )
    : null;
  if(el) el.remove();
});




socket.on("lp-delete-comment", ({ postId, index }) => {
  // Đồng bộ lại bài và toàn bộ bình luận từ server.
  // Tránh lệch index của reply, like và nút xóa.
  requestSocialFeed();
});



socket.on("lp-like-comment", ({ postId, index, likes })=>{
  const el = document.getElementById(`cl_${postId}_${index}`);
  if(el) el.textContent = likes;
});


socket.on("lp-reply", ({ postId, commentIndex, reply }) => {

  const box = document.getElementById(
    `rp_${postId}_${commentIndex}`
  );

  if (!box || !reply) return;

  if (
    lspSocialHasRealtimeNode(
      box,
      "lp-reply",
      reply.id
    )
  ) {
    return;
  }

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

  if (
    lspSocialHasRealtimeNode(
      list,
      "lp-comment",
      comment.id
    )
  ) {
    return;
  }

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

  <div class="lp-cm-bubble">

    <div class="lp-cm-name"
         data-lsp-rt="profile"
         style="cursor:pointer">${lspSocialEscapeHTML(comment.name)} ${verifiedBadge(comment.uid)}</div>

    <div class="lp-cm-text">${lspSocialEscapeHTML(comment.text)}</div>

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


async function submitPost(){
  const text = postText.value.trim();
  const imageFiles = [...postImage.files];
  const videoFile = postVideo.files[0];

  if(!text && imageFiles.length === 0 && !videoFile) return;

  let imageUrls = [];
  let videoUrl = "";

  // 🔥 UPLOAD NHIỀU ẢNH
  for(const file of imageFiles){
    const fd = new FormData();
    fd.append("image", file);

    const r = await fetch("/api/upload-post-image", {
      method: "POST",
      body: fd
    });

    const data = await r.json();
    if(data.url) imageUrls.push(data.url);
  }

  // upload video (giữ nguyên)
  if(videoFile){
    const fd = new FormData();
    fd.append("video", videoFile);
    const r = await fetch("/api/upload-post-video", {
      method:"POST",
      body:fd
    });
    const data = await r.json();
    videoUrl = data.url;
  }

  const cur = JSON.parse(localStorage.getItem("user_profile"));

socket.emit("lp-post", {
  uid: cur.uid,
  name: cur.name,
  avatar: fixAvatar(cur.avatar),
  text,
  images: imageUrls,
  video: videoUrl,
  time: Date.now()
});


  // reset
  postText.value="";
  postImage.value="";
  postVideo.value="";

  clearComposeMedia(); // 🔥 đảm bảo preview luôn sạch

  return true;
}







/* =====================================
   SOCIAL FEED - FRIENDS + FOLLOW
===================================== */
function requestSocialFeed() {
  if (!auth.uid) return;

  socket.emit("lp-request-feed");
}

socket.on("lp-init", list => {
  if (!Array.isArray(list)) return;

  // Xóa feed cũ
  feed.replaceChildren();

  // Reset dữ liệu cache
  window.lpPostMap = {};

  // Hiển thị bài được phép xem
  list.forEach(post => {
    renderPost(post, false);
  });

  refreshPostBadges();
  refreshCommentBadges();
});

/* =====================================
   REFRESH ON SOCKET CONNECTION
===================================== */

socket.on("connect", () => {

  if (!auth.uid) return;

  // Fallback only when Shared Socket is unavailable.
  if (socket !== window.socket) {

    socket.emit("auth-login", {
      uid: auth.uid
    });
  }

  requestSocialFeed();
});

// Handle an already connected socket.
if (socket.connected && auth.uid) {

  requestSocialFeed();

}



/* ==========================================
   DAILY SOCIAL MISSION NOTIFICATION
========================================== */


/* ==========================================
   SOCIAL REWARD V2.0
   DAILY LIKE REWARD NOTIFICATION
========================================== */

socket.on("daily-social-reward", data => {

  const amount = Number(data?.amount);
  const dailyReward = Number(data?.dailyReward);

  if (![50, 100].includes(amount)) return;

  if (![50, 100].includes(dailyReward)) return;

  if (amount > dailyReward) return;

  if (dailyReward === 100) {

    showToast(
      lspSocialT("social.reward.completed", "+{amount} Diamonds! Daily reward completed (100/100)", { amount }),
      "success",
      4500
    );

    return;

  }

  showToast(
    lspSocialT("social.reward.progress", "+{amount} Diamonds! Daily reward: {progress}/100", { amount, progress: dailyReward }),
    "success",
    4500
  );

});





socket.on("lp-post", post=>{
  renderPost(post,true);
});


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

  if (
    lspSocialHasRealtimeNode(
      box,
      "lp-reply",
      child.id
    )
  ) {
    return;
  }

  const div = document.createElement("div");

  div.className = "lp-reply";

  div.dataset.id = String(child.id || "");

  div.dataset.uid = String(child.uid || "");

  div.style.marginLeft = "0px";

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


// ===== SOCIAL CONFIRM MODAL =====
function showConfirmModal({ title, body, input=false }) {
  return new Promise(resolve => {
    let modal = document.getElementById("socialConfirmModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "socialConfirmModal";
      modal.innerHTML = `
        <div class="scm-backdrop"></div>
        <div class="scm-box">
          <h3 id="scmTitle"></h3>
          <div id="scmBody"></div>
          <input id="scmInput" class="scm-input hidden" />
<div class="scm-actions">
  <button id="scmCancel" data-i18n="common.cancel">Cancel</button>
  <button id="scmOk" data-i18n="social.ui.ok">OK</button>
</div>
        </div>
      `;
      document.body.appendChild(modal);
    }

    const titleEl = modal.querySelector("#scmTitle");
    const bodyEl  = modal.querySelector("#scmBody");
    const inputEl = modal.querySelector("#scmInput");

    titleEl.textContent = title || lspSocialT("common.confirm", "Confirm");
    bodyEl.textContent = String(body ?? "");
    inputEl.classList.toggle("hidden", !input);
    inputEl.value = "";

    modal.classList.add("show");

    modal.querySelector("#scmOk").onclick = () => {
      modal.classList.remove("show");
      resolve(input ? inputEl.value : true);
    };
    modal.querySelector("#scmCancel").onclick = () => {
      modal.classList.remove("show");
      resolve(false);
    };
  });
}



async function adminDeleteComment(postId, commentId) {
const reason = await showConfirmModal({
  title: lspSocialT("social.runtime.adminDeleteComment", "Admin: Delete Comment"),
  body: lspSocialT("social.runtime.optionalReason", "Enter a reason (optional):"),
  input: true
});
  if(reason === false) return;

  await fetch("/api/admin/delete-comment", {
    method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({
      adminUid: auth.uid,
      postId,
      commentId,
      reason
    })
  });
}

async function adminDeleteReply(postId, commentId, replyId) {
const reason = await showConfirmModal({
  title: lspSocialT("social.runtime.adminDeleteReply", "Admin: Delete Reply"),
  body: lspSocialT("social.runtime.optionalReason", "Enter a reason (optional):"),
  input: true
});
  if(reason === false) return;

  await fetch("/api/admin/delete-comment", {
    method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({
      adminUid: auth.uid,
      postId,
      commentId,
      replyId,
      reason
    })
  });
}



/* ==========================================
   ADMIN DELETE POST - SECURE V2.0
========================================== */

async function adminDeletePost(postId) {

  const reason = await showConfirmModal({
    title: lspSocialT("social.runtime.adminDeletePost", "Admin: Delete Post"),
    body: lspSocialT("social.runtime.optionalDeleteReason", "Enter a reason for deletion (optional):"),
    input: true
  });

  if (reason === false) return;

  const ok = await showConfirmModal({
    title: lspSocialT("common.confirm", "Confirm"),
    body: lspSocialT("posts.deleteConfirmDescription", "Are you sure you want to delete this post?")
  });

  if (!ok) return;

  try {

    const res = await fetch(
      "/api/social/admin/delete-post",
      {
        method: "POST",

        credentials: "same-origin",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          postId,
          reason
        })
      }
    );

    const data = await res.json();

    if (res.status === 401) {

      showToast(
        lspSocialT("social.runtime.sessionExpired", "Session expired. Please sign in again."),
        "error"
      );

      return;

    }

    if (res.status === 403) {

      showToast(
        lspSocialT("social.runtime.adminRequired", "Admin permission required."),
        "error"
      );

      return;

    }

    if (!res.ok || !data.ok) {

      showToast(
        lspSocialT("social.runtime.deleteFailed", "Unable to delete the post."),
        "error"
      );

      return;

    }

    // REMOVE POST FROM CURRENT FEED
    const postEl = [
      ...document.querySelectorAll(".lp-post")
    ].find(
      el => el.dataset.id === String(postId)
    );

    if (postEl) {
      postEl.remove();
    }

    // CLEAR LOCAL CACHE
    if (window.lpPostMap) {
      delete window.lpPostMap[postId];
    }

    showToast(
      lspSocialT("posts.deleted", "Post deleted successfully."),
      "success"
    );

  } catch (error) {

    console.error(
      "[ADMIN DELETE POST]",
      error
    );

    showToast(
      lspSocialT("social.runtime.connectionError", "Connection error. Please try again."),
      "error"
    );

  }

}

async function deletePost(id){
const ok = await showConfirmModal({
  title: lspSocialT("social.runtime.deletePost", "Delete Post"),
  body: lspSocialT("posts.deleteConfirmDescription", "Are you sure you want to delete this post?")
});
  if(!ok) return;

  socket.emit("lp-delete", {
    postId: id,
    uid: auth.uid
  });
}


/* ==========================================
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

});


function lspSocialFindPost(postId) {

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

}

/* ==========================================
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

function renderPost(p, top=false){

    // ⛔⛔⛔ CHẶN RENDER TRÙNG BÀI VIẾT
  if (lspSocialFindPost(p.id)) {
    return;
  }

window.lpPostMap ||= {};
window.lpPostMap[p.id] = p;



  const div = document.createElement("div");
  div.className="lp-post";
  div.dataset.id = p.id;
  div.dataset.uid = p.uid;   // 🔥 rất quan trọng

const d = new Date(p.time);

const time = `
  ${d.toLocaleTimeString(lspSocialLocale(), {
    hour: "2-digit",
    minute: "2-digit"
  })}
  ·
  ${d.toLocaleDateString(lspSocialLocale())}
`;


  
  const isAdmin = window.allUsers?.[p.uid]?.role === "admin";

 div.innerHTML=`

 <div class="lp-post-inner">


<div class="lp-post-head">

  <!-- AVATAR -->
  <img
    class="lp-ava"
    src="${lspSocialAvatarHTML(p.avatar)}"
    loading="eager"
    decoding="async"
    data-lsp-post-action="profile"
    style="cursor:pointer"
  >

  <!-- AUTHOR INFORMATION -->
  <div class="lp-post-author">

    <div
      class="lp-post-name"
      data-lsp-post-action="profile"
      style="cursor:pointer"
    >
      ${lspSocialEscapeHTML(p.name)}

      ${isAdmin
        ? `<span class="lp-verified"
                 title="Verified Admin" data-i18n-title="social.ui.verifiedAdmin">✔︎</span>`
        : ``
      }
    </div>

    <div class="lp-post-time">
      ${time}
    </div>

  </div>

  <!-- EDIT / DELETE -->
  ${
    p.uid === auth.uid || isAdminUser(auth.uid)
    ? `
      <div class="lp-post-tools">

        ${p.uid === auth.uid
          ? `
            <span
              class="lp-edit"
              data-lsp-post-action="edit"
            >✏️</span>
          `
          : ``
        }

        <span
          class="lp-del"
          data-lsp-post-action="delete"
        >🗑</span>

      </div>
    `
    : ``
  }

</div>



<div class="lp-post-text">${lspSocialEscapeHTML(p.text).replace(/\n/g, "<br>")}</div>


${(Array.isArray(p.images) && p.images.length) ? `
<div class="lp-post-images fb-${Math.min(p.images.length, 5)}">

  ${p.images.slice(0,5).map((url, index) => `
<div
  class="fb-img img-${index}"
  data-lsp-image-index="${index}"
>

<img
  src="${lspSocialMediaHTML(url)}"
  loading="lazy"
  decoding="async"
  alt="Post image"
>

      ${
        index === 4 && p.images.length > 5
          ? `<div class="fb-more">+${p.images.length - 5}</div>`
          : ``
      }
    </div>
  `).join("")}

</div>
  ` : ""
}



${p.video ? `
<video class="lp-post-video" controls playsinline>
  <source
    src="${lspSocialMediaHTML(p.video)}"
    type="video/mp4"
  >
</video>` : ""}




<!-- ===== PREMIUM POST ACTIONS ===== -->

<div class="lp-actions">

  <!-- LIKE -->
  <button
    type="button"
    class="lp-action like"
    data-lsp-post-action="like"
  >
    <svg class="lp-i">
      <use href="#ls-heart"></use>
    </svg>

    <span data-i18n="social.like">Like</span>

    <b id="like_${lspSocialEscapeHTML(p.id)}">
      ${Array.isArray(p.likes) ? p.likes.length : 0}
    </b>
  </button>

  <!-- COMMENT -->
  <button
    type="button"
    class="lp-action"
    data-lsp-post-action="comment"
  >
    <svg class="lp-i">
      <use href="#ls-chat"></use>
    </svg>

    <span data-i18n="social.comment">Comment</span>

    <b id="c_${lspSocialEscapeHTML(p.id)}">
      ${Array.isArray(p.comments) ? p.comments.length : 0}
    </b>
  </button>

  <!-- GIFT -->
  <button
    type="button"
    class="lp-action gift"
    data-lsp-post-action="gift"
  >
    <svg class="lp-i">
      <use href="#ls-gift"></use>
    </svg>

    <span data-i18n="social.ui.gift">Gift</span>

    <b id="g_${lspSocialEscapeHTML(p.id)}">
      ${Math.max(0, Number(p.gifts?.total) || 0)}
    </b>
  </button>

</div>



${p.gifts?.byUser ? `
<div class="lp-gift-users"
     data-lsp-post-action="gift-users">
  🎁
  ${Object.entries(p.gifts.byUser)
    .slice(0,3)
    .map(([uid,amt]) => {

      const u = window.allUsers?.[uid];

const name = lspSocialEscapeHTML(

  u?.name || uid

);

const avatar = lspSocialAvatarHTML(

  u?.avatar

);

const amount = lspSocialEscapeHTML(

  amt

);

return `
  <span class="gift-user">
    <img src="${avatar}" />
    <b>${name}</b>
    <i>${amount}💎</i>
  </span>
`;
    }).join("")}

  ${Object.keys(p.gifts.byUser).length > 3
    ? "<span class='gift-more'>…</span>"
    : ""}
</div>
` : ``}






<div class="lp-comments hidden" id="cm_${lspSocialEscapeHTML(p.id)}">
  <div class="lp-comment-list"></div>

  <div class="lp-comment-box">
  <input
  id="ci_${lspSocialEscapeHTML(p.id)}"
  class="lp-comment-input"
  placeholder="Write a comment..." data-i18n-placeholder="social.ui.commentPlaceholder"
>
  <button class="lp-comment-send" data-lsp-post-action="send-comment">➤</button>
</div>
</div>

 </div>
`;



/* ==========================================
   SOCIAL SECURITY V1.0G.3A
   SAFE IMAGE LIGHTBOX EVENT BINDING
========================================== */

const safeLightboxImages = (

  Array.isArray(p.images)

    ? p.images

    : []

).map(url =>

  lspSocialSafeMediaURL(

    fixMedia(url),

    ""

  )

);


div.querySelectorAll(

  "[data-lsp-image-index]"

).forEach(element => {

  element.addEventListener("click", () => {

    const index = Number(

      element.dataset.lspImageIndex

    );

    if (

      !Number.isInteger(index) ||

      index < 0 ||

      index >= safeLightboxImages.length ||

      !safeLightboxImages[index]

    ) {

      return;

    }

    openFeedLightbox(

      safeLightboxImages,

      index

    );

  });

});


/* ==========================================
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

  if(top) feed.prepend(div);
  else feed.appendChild(div);

  // 🔥 Render lại comment đã có (khi reload)
if(Array.isArray(p.comments) && p.comments.length){
  const list = div.querySelector(".lp-comment-list");

  p.comments.forEach((comment, idx)=>{
    const c = document.createElement("div");


c.className="lp-comment";

c.dataset.index = idx;

c.dataset.uid = comment.uid;

c.dataset.id = String(comment.id || "");

    c.innerHTML = `
<img class="lp-cm-ava" src="${lspSocialAvatarHTML(comment.avatar)}"
     data-lsp-initial="profile"
     style="cursor:pointer">

<div class="lp-cm-body">

  <div class="lp-cm-bubble">

    <div class="lp-cm-name"
         data-lsp-initial="profile"
         style="cursor:pointer">${lspSocialEscapeHTML(comment.name)} ${verifiedBadge(comment.uid)}</div>

    <div class="lp-cm-text">${lspSocialEscapeHTML(comment.text)}</div>

  </div>

<div class="lp-cm-actions">
  <span class="cm-like" data-lsp-initial="like">
    ❤️ <b id="cl_${lspSocialEscapeHTML(p.id)}_${idx}">${Array.isArray(comment.likes) ? comment.likes.length : 0}</b>
  </span>
  <span data-lsp-initial="reply">💬</span>

 ${
  comment.uid === auth.uid || isAdminUser(auth.uid)
  ? `<span class="cm-del"
      data-lsp-initial="delete"
    >🗑</span>`
  : ``
}

</div>



        <div class="lp-replies" id="rp_${lspSocialEscapeHTML(p.id)}_${idx}"></div>
      </div>
    `;

    lspSocialBindInitialActions(c, {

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

    list.appendChild(c);

    // 🔥 render replies nếu có
    if(Array.isArray(comment.replies)){
      const box = c.querySelector(".lp-replies");
      comment.replies.forEach(r=>{
        const rdiv = document.createElement("div");
        rdiv.className="lp-reply";
        rdiv.dataset.id = r.id;   // 🔥 bắt buộc
        rdiv.dataset.uid = r.uid;


     rdiv.innerHTML=`
<img src="${lspSocialAvatarHTML(r.avatar)}">

  <div>
    <b>${lspSocialEscapeHTML(r.name)}</b> ${lspSocialEscapeHTML(r.text)}

<div class="lp-cm-actions">
  <span class="cm-like" data-lsp-initial="like">
    ❤️ <b id="rl_${lspSocialEscapeHTML(p.id)}_${idx}_${lspSocialEscapeHTML(r.id)}">${Array.isArray(r.likes) ? r.likes.length : 0}</b>
  </span>
  <span data-lsp-initial="reply">💬</span>

${
  r.uid === auth.uid ||
  p.uid === auth.uid ||
  isAdminUser(auth.uid)
    ? `<span class="cm-del"
        data-lsp-initial="delete">🗑</span>`
    : ``
}

</div>



    <div class="lp-replies" id="rp2_${lspSocialEscapeHTML(r.id)}"></div>
  </div>
`;

        lspSocialBindInitialActions(rdiv, {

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

        box.appendChild(rdiv);

        // 🔥 render reply-of-reply (cấp 2)
if(Array.isArray(r.replies)){
  const box2 = rdiv.querySelector(".lp-replies");

 r.replies.forEach(child=>{
  const c2 = document.createElement("div");
  c2.className="lp-reply";
  c2.dataset.id = child.id;   // 🔥 bắt buộc
  c2.dataset.uid = child.uid;

  c2.style.marginLeft = "0px";

  c2.innerHTML = `
<img src="${lspSocialAvatarHTML(child.avatar)}"
     data-lsp-initial="profile"
     style="cursor:pointer">


  <div>

   <b data-lsp-initial="profile"
   style="cursor:pointer">
  ${lspSocialEscapeHTML(child.name)}
  ${verifiedBadge(child.uid)}
</b>

${lspSocialEscapeHTML(child.text)}

    <div class="lp-cm-actions">
      <span class="cm-like"
        data-lsp-initial="like">
        ❤️ <b id="rcl_${lspSocialEscapeHTML(p.id)}_${idx}_${lspSocialEscapeHTML(r.id)}_${lspSocialEscapeHTML(child.id)}">
          ${Array.isArray(child.likes) ? child.likes.length : 0}
        </b>
      </span>

     
${
  child.uid === auth.uid
    ? `<span class="cm-del"
         data-lsp-initial="delete">🗑</span>`
    : ``
}

    </div>
  </div>
`;


  lspSocialBindInitialActions(c2, {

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

  box2.appendChild(c2);
});
}

      });
    }
  });
}
}


/* ==========================================
   SOCIAL TAB BAR
   LIVESTREAM PRO SMOOTH TRANSITION
========================================== */

document.querySelectorAll(".lp-tab").forEach(tab => {
  tab.classList.remove("active");
});

document.querySelector(
  '.lp-tab[data-tab="social"]'
)?.classList.add("active");


document.querySelectorAll(".lp-tab").forEach(tab => {

  tab.onclick = () => {

    const t = tab.dataset.tab;

    // Không tải lại trang hiện tại
    if (t === "social") return;

const routes = {

  market: {
    url: "/market.html",
    label: "Opening Market..."
  },

  lobby: {
    url: "/lobby.html",
    label: "Opening LIVE Lobby..."
  },

  messages: {
    url: "/messages.html",
    label: "Opening Messages..."
  },

  profile: {
    url: "/profile.html",
    label: "Opening your profile..."
  }

};

    const route = routes[t];

    if (!route) return;

    // Có hiệu ứng chung
    if (window.LSPTransition?.go) {

      LSPTransition.go(route.url, {
        label: route.label
      });

    } else {

      // Dự phòng khi file hiệu ứng chưa tải
      window.location.href = route.url;

    }

  };

});





socket.on("inbox-clear", ()=>{
  document.getElementById("msgBadge")?.classList.add("hidden");
});



// ===== COMPOSE COLLAPSE ON SCROLL =====
const compose = document.querySelector(".lp-compose");
const textarea = document.getElementById("postText");

let lastY = window.scrollY;

window.addEventListener("scroll", () => {
  const y = window.scrollY;

  // vuốt xuống → thu gọn
  if (y > lastY + 10) {
    compose.classList.add("compact");
  }
  // vuốt lên → mở lại
  else if (y < lastY - 10) {
    compose.classList.remove("compact");
  }

  lastY = y;
}, { passive: true });

// focus textarea → luôn mở
textarea?.addEventListener("focus", () => {
  compose.classList.remove("compact");
});



const postText = document.getElementById("postText");
const modal = document.getElementById("composeModal");
const modalTextarea = document.getElementById("postTextModal");

/* MỞ MODAL */
postText.addEventListener("pointerdown", e => {
  e.preventDefault();       // chặn focus
  postText.blur();          // đảm bảo KHÔNG bật keyboard
  openComposeModal();
});





let scrollTopBeforeModal = 0;

function openComposeModal(){

  scrollTopBeforeModal = window.scrollY;

  modal.classList.remove("hidden");

  updateComposeViewport();

  modalTextarea.value = postText.value;

  /* ==========================================
     SYNC AUTHOR PROFILE
  ========================================== */

  let currentProfile = {};

  try {
    currentProfile = JSON.parse(
      localStorage.getItem("user_profile") || "{}"
    );
  } catch {}

  const composeAvatar =
    document.getElementById("composeAvatar");

  const composeName =
    document.getElementById("composeName");

  if (composeAvatar) {

    composeAvatar.onerror = function(){

      this.onerror = null;
      this.src = "/icons/icon-192.png";

    };

    composeAvatar.src = lspSocialSafeAvatarURL(
      currentProfile.avatar
    );

  }

  if (composeName) {

    composeName.textContent =
      currentProfile.name ||
      currentProfile.uid ||
      "Your Profile";

  }

  toggleSubmitBtn();

/* LOCK BACKGROUND SCROLL */

document.documentElement.classList.add(
  "lp-compose-open"
);

document.body.classList.add(
  "lp-compose-open"
);

requestAnimationFrame(updateComposeViewport);


}


function closeComposeModal(){

  modalTextarea.blur();

  modal.classList.add("hidden");

  modal.classList.remove("keyboard-open");

  modal.style.removeProperty("height");
  modal.style.removeProperty("top");

  modal.style.removeProperty("--compose-height");
  modal.style.removeProperty("--compose-top");

  postText.value = modalTextarea.value;

  /* UNLOCK BACKGROUND */

  document.documentElement.classList.remove(
    "lp-compose-open"
  );

  document.body.classList.remove(
    "lp-compose-open"
  );

  window.scrollTo(0, scrollTopBeforeModal);

}

async function submitFromModal(){
  if(isPosting) return;

  isPosting = true;
  submitBtn.classList.add("loading");
  submitBtn.disabled = true;

  postText.value = modalTextarea.value;

try {
  await submitPost();

  showToast(lspSocialT("social.runtime.published", "✅ Post published successfully"));

} catch (e) {
  console.error(e);

  showToast(lspSocialT("social.runtime.publishFailed", "❌ Failed to publish the post"));
}

  clearComposeMedia();             // 🔥 reset preview
  modalTextarea.value = "";

  isPosting = false;
  submitBtn.classList.remove("loading");
  submitBtn.disabled = false;

  closeComposeModal();
}




const modalText = document.getElementById("postTextModal");
const submitBtn = document.querySelector(".lp-submit.icon");

function toggleSubmitBtn(){
  submitBtn.disabled = !modalText.value.trim();
}

modalText.addEventListener("input", toggleSubmitBtn);
toggleSubmitBtn();


const modalImage = document.getElementById("modalImage");
const modalVideo = document.getElementById("modalVideo");


modalImage?.addEventListener("change", () => {
  document.getElementById("postImage").files = modalImage.files;
});

modalVideo?.addEventListener("change", () => {
  document.getElementById("postVideo").files = modalVideo.files;
});


/* ==========================================
   CREATE POST - STABLE VIEWPORT V3.0
========================================== */

function updateComposeViewport() {

  const composeModal =
    document.getElementById("editPostModal") ||
    document.getElementById("composeModal");

  if (
    !composeModal ||
    composeModal.classList.contains("hidden")
  ) {
    return;
  }

  const viewport = window.visualViewport;

  const height = Math.round(
    viewport?.height || window.innerHeight
  );

  const top = Math.max(
    0,
    Math.round(viewport?.offsetTop || 0)
  );

  const active = document.activeElement;

  const editing =
    active &&
    composeModal.contains(active) &&
    active.matches("textarea, input");

  const keyboardOpen =
    editing &&
    window.innerHeight - height > 120;

  composeModal.classList.toggle(
    "keyboard-open",
    Boolean(keyboardOpen)
  );

  composeModal.style.setProperty(
    "--compose-height",
    `${height}px`
  );

  composeModal.style.setProperty(
    "--compose-top",
    `${top}px`
  );

}

/* VIEWPORT EVENTS */

let composeViewportFrame = 0;

function scheduleComposeViewport() {

  cancelAnimationFrame(composeViewportFrame);

  composeViewportFrame = requestAnimationFrame(
    updateComposeViewport
  );

}


window.visualViewport?.addEventListener(
  "resize",
  scheduleComposeViewport
);

window.visualViewport?.addEventListener(
  "scroll",
  scheduleComposeViewport
);

window.addEventListener(
  "resize",
  scheduleComposeViewport
);

window.addEventListener(
  "orientationchange",
  () => {
    setTimeout(updateComposeViewport, 400);
  }
);


document.addEventListener(
  "focusin",
  scheduleComposeViewport
);

document.addEventListener(
  "focusout",
  () => {
    setTimeout(updateComposeViewport, 350);
  }
);

const previewBox = document.getElementById("composePreview");
const previewImage = document.getElementById("previewImage");
const previewVideo = document.getElementById("previewVideo");

function showPreview(){
  previewBox.classList.remove("hidden");
}

function hidePreview(){
  previewBox.classList.add("hidden");
  previewImage.classList.add("hidden");
  previewVideo.classList.add("hidden");
}


function clearComposeMedia() {
  composeImages = [];

  // Chỉ xóa danh sách ảnh tạo động
  previewBox.querySelector(".lp-preview-grid")?.remove();

  // Giữ các phần tử HTML cố định
  previewImage.classList.add("hidden");
  previewImage.removeAttribute("src");

  previewVideo.pause();
  previewVideo.removeAttribute("src");
  previewVideo.load();
  previewVideo.classList.add("hidden");

  previewBox.classList.add("hidden");

  modalImage.value = "";
  modalVideo.value = "";
  postImage.value = "";
  postVideo.value = "";

  updateCenterMode();
}



/* ===== IMAGE PREVIEW ===== */
modalImage?.addEventListener("change", () => {
  const files = [...modalImage.files];
  if (!files.length) return;

  previewVideo.classList.add("hidden");
  previewImage.classList.add("hidden");

  files.forEach(file => {
    composeImages.push(file);
  });

  renderImagePreview();
});


/* ===== VIDEO PREVIEW ===== */
modalVideo?.addEventListener("change", () => {
  const file = modalVideo.files[0];
  if (!file) return;

  previewImage.classList.add("hidden");

  const url = URL.createObjectURL(file);
  previewVideo.src = url;
  previewVideo.classList.remove("hidden");

  showPreview();
});


const composeBody = document.querySelector(".lp-compose-body");

function updateCenterMode(){
  const hasImage =
    previewImage && !previewImage.classList.contains("hidden");
  const hasText =
    modalText && modalText.value.trim().length > 0;

  if (hasImage && !hasText) {
    composeBody.classList.add("center-image");
  } else {
    composeBody.classList.remove("center-image");
  }
}

/* gọi khi nhập text */
modalText.addEventListener("input", updateCenterMode);

/* gọi khi chọn ảnh */
modalImage?.addEventListener("change", () => {
  setTimeout(updateCenterMode, 50);
});



/* ==========================================
   CREATE POST - IOS RUBBER BAND FIX
========================================== */

let composeTouchY = 0;

modal.addEventListener("touchstart", e => {

  composeTouchY = e.touches[0].clientY;

}, { passive: true });


modal.addEventListener("touchmove", e => {

  if (e.touches.length !== 1) return;

  const currentY = e.touches[0].clientY;
  const deltaY = currentY - composeTouchY;

  composeTouchY = currentY;

  const scroller = e.target.closest(
    "textarea, .lp-compose-body"
  );

  if (!scroller) {

    if (e.cancelable) e.preventDefault();

    return;
  }

  const canScroll =
    scroller.scrollHeight >
    scroller.clientHeight + 1;

  const atTop =
    scroller.scrollTop <= 0;

  const atBottom =
    scroller.scrollTop +
    scroller.clientHeight >=
    scroller.scrollHeight - 1;

  if (
    !canScroll ||
    (atTop && deltaY > 0) ||
    (atBottom && deltaY < 0)
  ) {

    if (e.cancelable) e.preventDefault();

  }

}, { passive: false });


document.addEventListener("touchmove", e => {

  if (
    !modal.classList.contains("hidden") &&
    !modal.contains(e.target)
  ) {

    if (e.cancelable) e.preventDefault();

  }

}, { passive: false });

function renderImagePreview(){
  previewBox.classList.remove("hidden");
  previewBox.querySelector(".lp-preview-grid")?.remove();

  const grid = document.createElement("div");
  grid.className = "lp-preview-grid";

  composeImages.forEach((file, index) => {
    const wrap = document.createElement("div");
    wrap.className = "lp-preview-item";

    const img = document.createElement("img");
    img.src = URL.createObjectURL(file);

    const del = document.createElement("button");
    del.className = "lp-preview-remove";
    del.textContent = "✕";
    del.onclick = () => removePreviewImage(index);

   img.onclick = () => openImageLightboxByIndex(index);

wrap.appendChild(img);


    wrap.appendChild(del);
    grid.appendChild(wrap);
  });

  previewBox.appendChild(grid);

  // 🔥 sync lại FileList cho submit
  syncPostImageFiles();
}


function removePreviewImage(index){
  composeImages.splice(index, 1);

  if(composeImages.length === 0){
    clearComposeMedia();
    return;
  }

  renderImagePreview();
}


function syncPostImageFiles(){
  const dt = new DataTransfer();

  composeImages.forEach(file => {
    dt.items.add(file);
  });

  postImage.files = dt.files;
}


const imgLightbox = document.getElementById("imgLightbox");
const imgLightboxView = document.getElementById("imgLightboxView");

function openImageLightbox(src){
  imgLightboxView.src = src;
  imgLightbox.classList.remove("hidden");

  // 🔒 khóa scroll nền
  document.body.style.overflow = "hidden";
}

function closeImageLightbox(){
  imgLightbox.classList.add("hidden");
  imgLightboxView.src = "";
  document.body.style.overflow = "";

  feedImages = [];
  feedLightboxIndex = 0;

  updateIndicator(0, 0); // 🔥 ẩn indicator
}



// click nền → đóng
imgLightbox?.addEventListener("click", e => {
  if(e.target === imgLightbox){
    closeImageLightbox();
  }
});


let lightboxIndex = 0;

function openImageLightboxByIndex(index){
  if(!composeImages.length) return;

  lightboxIndex = (index + composeImages.length) % composeImages.length;

  const file = composeImages[lightboxIndex];
  const src = URL.createObjectURL(file);

  openImageLightbox(src);
  updateIndicator(lightboxIndex + 1, composeImages.length);

}

function nextLightboxImage(){
  openImageLightboxByIndex(lightboxIndex + 1);
  updateIndicator(lightboxIndex + 1, composeImages.length);
}


function prevLightboxImage(){
  openImageLightboxByIndex(lightboxIndex - 1);
  updateIndicator(lightboxIndex + 1, composeImages.length);
}



let touchStartX = 0;
let touchEndX = 0;

imgLightbox?.addEventListener("touchstart", e => {
  touchStartX = e.changedTouches[0].screenX;
},{ passive:true });

imgLightbox?.addEventListener("touchend", e => {
  touchEndX = e.changedTouches[0].screenX;
  handleSwipe();
},{ passive:true });

function handleSwipe(){
  const diff = touchEndX - touchStartX;
  if(Math.abs(diff) < 40) return;

  if(feedImages.length){
    if(diff < 0) nextFeedImage();
    else prevFeedImage();
  }else{
    if(diff < 0) nextLightboxImage();
    else prevLightboxImage();
  }
}



document.addEventListener("keydown", e => {
  if(imgLightbox.classList.contains("hidden")) return;

  if(e.key === "ArrowRight"){
    feedImages.length ? nextFeedImage() : nextLightboxImage();
  }

  if(e.key === "ArrowLeft"){
    feedImages.length ? prevFeedImage() : prevLightboxImage();
  }

  if(e.key === "Escape") closeImageLightbox();
});



let feedImages = [];
let feedLightboxIndex = 0;

function openFeedLightbox(images, index){
  if(!images || !images.length) return;

  feedImages = images;
  feedLightboxIndex = index;

  imgLightboxView.src = fixMedia(feedImages[feedLightboxIndex]);

  imgLightbox.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  updateIndicator(feedLightboxIndex + 1, feedImages.length);
}


function nextFeedImage(){
  if(!feedImages.length) return;

  feedLightboxIndex = (feedLightboxIndex + 1) % feedImages.length;
 imgLightboxView.src = fixMedia(feedImages[feedLightboxIndex]);


  updateIndicator(feedLightboxIndex + 1, feedImages.length);
}


function prevFeedImage(){
  if(!feedImages.length) return;

  feedLightboxIndex =
    (feedLightboxIndex - 1 + feedImages.length) % feedImages.length;

  imgLightboxView.src = fixMedia(feedImages[feedLightboxIndex]);

  updateIndicator(feedLightboxIndex + 1, feedImages.length);
}




const imgIndicator = document.getElementById("imgIndicator");


function updateIndicator(current, total){
  if(!imgIndicator) return;

  if(total <= 1){
    imgIndicator.textContent = "";
    imgIndicator.style.display = "none";
    return;
  }

  imgIndicator.textContent = `${current} / ${total}`;
  imgIndicator.style.display = "block";
}



function showToast(text, timeout = 2000){
  const toast = document.createElement("div");
  toast.className = "lp-toast";
  toast.textContent = text;

  document.body.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(()=> toast.remove(), 300);
  }, timeout);
}


/* ==========================================
   EDIT POST - CHAMPAGNE WHITE V6.1
   LIVESTREAM PRO
========================================== */

function editPost(postId){

  const postEl = document.querySelector(
    `.lp-post[data-id="${postId}"]`
  );

  if (
    !postEl ||
    document.getElementById("editPostModal")
  ) return;

  const cached = window.lpPostMap?.[postId];

  const oldImages = Array.isArray(cached?.images)
    ? [...cached.images]
    : [...postEl.querySelectorAll(".lp-post-images img")]
        .map(img => fixMedia(
          img.src.replace(location.origin, "")
        ));

  const oldText =
    postEl.querySelector(".lp-post-text")?.innerText || "";

  const scrollY = window.scrollY;

  const modal = document.createElement("div");

  modal.id = "editPostModal";
  modal.className = "lp-compose-modal";

  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute(
    "aria-labelledby",
    "editPostTitle"
  );

  modal.innerHTML = `

    <div class="lp-compose-sheet">

      <!-- HEADER -->

      <header class="lp-compose-header">

        <button
          type="button"
          class="lp-close"
          aria-label="Close" data-i18n-aria-label="common.close">

          <svg viewBox="0 0 24 24">
            <path d="M6 6l12 12M18 6L6 18"/>
          </svg>

        </button>

        <div
          id="editPostTitle"
          class="lp-header-title" data-i18n="social.ui.editPost">

          Edit Post

        </div>

        <button
          type="button"
          class="lp-submit icon"
          id="saveEdit"
          disabled>

          Save

        </button>

      </header>


      <!-- CONTENT -->

      <div class="lp-compose-body">

        <div class="lp-compose-author">

          <img
            class="lp-compose-avatar"
            alt="Profile">

          <div class="lp-compose-author-info">

            <div class="lp-compose-name"></div>

          </div>

        </div>


        <!-- TEXT EDITOR -->

<textarea
  id="editText"
  maxlength="5000"
  placeholder="Edit your post..." data-i18n-placeholder="social.ui.editPlaceholder"
  aria-label="Post content" data-i18n-aria-label="posts.contentLabel"
></textarea>

        <!-- IMAGE PREVIEW -->

        <div
          id="editImagePreview"
          class="lp-compose-preview hidden">

          <div class="lp-preview-grid"></div>

        </div>

      </div>


      <!-- FOOTER -->

      <footer class="lp-compose-footer">

        <div class="lp-compose-tools-grid">

          <label class="lp-tool tool-photo">

            <svg class="lp-i">
              <use href="#ls-image"></use>
            </svg>

            <span data-i18n="social.ui.photo">Photo</span>

            <input
              type="file"
              id="editImageInput"
              accept="image/*"
              multiple
              hidden>

          </label>

        </div>

      </footer>

    </div>

  `;


  /* AUTHOR INFORMATION */

  const avatar =
    modal.querySelector(".lp-compose-avatar");

  avatar.src =
    postEl.querySelector(".lp-post-head .lp-ava")?.src
    || "/icons/icon-192.png";

  avatar.onerror = () => {

    avatar.onerror = null;
    avatar.src = "/icons/icon-192.png";

  };

  modal.querySelector(".lp-compose-name").textContent =
    postEl.querySelector(".lp-post-name")?.innerText.trim()
    || auth.uid;


  /* ELEMENTS */

  const textarea = modal.querySelector("#editText");

  const saveBtn = modal.querySelector("#saveEdit");

  const closeBtn = modal.querySelector(".lp-close");

  const input = modal.querySelector("#editImageInput");

  const preview = modal.querySelector("#editImagePreview");

  const grid = preview.querySelector(".lp-preview-grid");

  textarea.value = oldText;

  let editImages = [...oldImages];

  let saving = false;


  /* CHECK CHANGES */

  function checkEditChanged(){

    const textChanged =
      textarea.value.trim() !== oldText.trim();

    const imageChanged =
      editImages.length !== oldImages.length ||
      editImages.some(
        (img, i) => img !== oldImages[i]
      );

    saveBtn.disabled =
      saving || !(textChanged || imageChanged);

  }


  /* RENDER IMAGES */

  function renderEditImages(){

    grid.replaceChildren();

    preview.classList.toggle(
      "hidden",
      !editImages.length
    );

    modal.querySelector(".lp-compose-body")
      .classList.toggle(
        "center-image",
        !!editImages.length
      );

    editImages.forEach((img, index) => {

      const wrap = document.createElement("div");

      wrap.className = "lp-preview-item";

      const picture = document.createElement("img");

      picture.src =
        typeof img === "string"
          ? fixMedia(img)
          : img.preview;

      picture.alt = "Post image";


      const remove = document.createElement("button");

      remove.type = "button";
      remove.className = "lp-preview-remove";
      remove.textContent = "✕";

      remove.setAttribute(
        "aria-label",
        "Remove photo"
      );

      remove.onclick = () => {

        if (saving) return;

        if (typeof img !== "string") {
          URL.revokeObjectURL(img.preview);
        }

        editImages.splice(index, 1);

        renderEditImages();
        checkEditChanged();

      };

      wrap.append(picture, remove);

      grid.appendChild(wrap);

    });

  }


  /* CLOSE EDIT */

  function closeEdit(){

    if (saving) return;

    textarea.blur();

    editImages.forEach(img => {

      if (typeof img !== "string") {
        URL.revokeObjectURL(img.preview);
      }

    });

    modal.remove();

    document.documentElement.classList.remove(
      "lp-compose-open"
    );

    document.body.classList.remove(
      "lp-compose-open"
    );

    window.scrollTo(0, scrollY);

  }

  textarea.addEventListener(
    "input",
    checkEditChanged
  );

  closeBtn.onclick = closeEdit;


  /* ADD IMAGES */

  input.onchange = () => {

    if (saving) return;

    [...input.files].forEach(file => {

      editImages.push({

        file,
        preview: URL.createObjectURL(file)

      });

    });

    input.value = "";

    renderEditImages();
    checkEditChanged();

  };


  /* SAVE POST */

  saveBtn.onclick = async () => {

    if (saving || saveBtn.disabled) return;

    const newText = textarea.value.trim();

    saving = true;

    checkEditChanged();

    closeBtn.disabled =
      input.disabled =
      textarea.readOnly = true;

    saveBtn.textContent = lspSocialT("posts.saving", "Saving…");

    try {

      const imageUrls = [];

      for (const img of editImages){

        if (typeof img === "string"){

          imageUrls.push(img);

        } else {

          const fd = new FormData();

          fd.append("image", img.file);

          const r = await fetch(
            "/api/upload-post-image",
            {
              method: "POST",
              body: fd
            }
          );

          const d = await r.json();

          if (!r.ok || !d.url) {
            throw new Error("Upload failed");
          }

          imageUrls.push(d.url);

        }

      }

      socket.emit("lp-edit-post", {

        postId,
        uid: auth.uid,
        text: newText,
        images: imageUrls

      });

      saving = false;

      closeEdit();

    } catch (error) {

      console.error(error);

      saving = false;

      closeBtn.disabled =
        input.disabled =
        textarea.readOnly = false;

      saveBtn.textContent = lspSocialT("common.save", "Save");

      checkEditChanged();

      showToast(lspSocialT("social.runtime.updateFailed", "Failed to update the post"));

    }

  };


  /* OPEN EDIT MODAL */

  document.body.appendChild(modal);

  renderEditImages();

  document.documentElement.classList.add(
    "lp-compose-open"
  );

  document.body.classList.add(
    "lp-compose-open"
  );

  updateComposeViewport();

  requestAnimationFrame(updateComposeViewport);

}


/* ==========================================
   SOCIAL - FULL MEDIA REALTIME SYNC V1.4.1
========================================== */

socket.on("lp-edit-post", ({
  postId,
  text,
  images,
  video,
  edited
}) => {

  if (postId == null) return;

  /* ===== UPDATE POST CACHE ===== */

  const cached = window.lpPostMap?.[postId];

  if (cached) {

    if (typeof text === "string") {
      cached.text = text;
    }

    if (Array.isArray(images)) {
      cached.images = [...images];
      delete cached.image;
    }

    if (typeof video === "string") {
      cached.video = video;
    }

    if (Number.isFinite(edited)) {
      cached.edited = edited;
    }

  }


  /* ===== FIND POST ELEMENT ===== */

  const postEl = Array.from(
    document.querySelectorAll(".lp-post")
  ).find(el =>
    el.dataset.id === String(postId)
  );

  if (!postEl) return;


  /* ===== SAFE MEDIA URL ===== */

  function safePostMedia(value) {

    if (
      typeof value !== "string" ||
      !value.trim()
    ) {
      return "";
    }

    try {

      const media = fixMedia(value.trim());

      if (!media) return "";

      const url = new URL(
        media,
        location.origin
      );

      if (
        url.protocol !== "https:" &&
        url.protocol !== "http:"
      ) {
        return "";
      }

      return url.href;

    } catch {

      return "";

    }

  }


  /* ===== UPDATE TEXT SAFELY ===== */

  const textEl = postEl.querySelector(
    ".lp-post-text"
  );

  if (textEl && typeof text === "string") {

    textEl.textContent = text;

    textEl.style.whiteSpace = "pre-wrap";

    textEl.style.overflowWrap = "anywhere";

  }


  /* ===== UPDATE IMAGES ===== */

  if (Array.isArray(images)) {

    postEl.querySelectorAll(
      ".lp-post-images, .lp-post-img"
    ).forEach(el => el.remove());

    const validImages = images
      .map(safePostMedia)
      .filter(Boolean);

    if (validImages.length && textEl) {

      const grid = document.createElement("div");

      grid.className =
        "lp-post-images fb-" +
        Math.min(validImages.length, 5);

      validImages.slice(0, 5).forEach(
        (url, index) => {

          const wrap =
            document.createElement("div");

          wrap.className =
            "fb-img img-" + index;

          const img =
            document.createElement("img");

          img.src = url;

          img.alt = "Post photo";

          img.loading = "lazy";

          wrap.appendChild(img);

          wrap.addEventListener("click", () => {

            openFeedLightbox(
              validImages,
              index
            );

          });

          if (
            index === 4 &&
            validImages.length > 5
          ) {

            const more =
              document.createElement("div");

            more.className = "fb-more";

            more.textContent =
              "+" + (validImages.length - 5);

            wrap.appendChild(more);

          }

          grid.appendChild(wrap);

        }
      );

      textEl.insertAdjacentElement(
        "afterend",
        grid
      );

    }

  }


  /* ===== UPDATE VIDEO ===== */

  if (typeof video === "string") {

    postEl.querySelectorAll(
      ".lp-post-video"
    ).forEach(el => {

      el.pause();

      el.removeAttribute("src");

      el.querySelectorAll("source")
        .forEach(source => source.remove());

      el.load();

      el.remove();

    });

    const videoUrl = safePostMedia(video);

    if (videoUrl) {

      const player =
        document.createElement("video");

      player.className = "lp-post-video";

      player.src = videoUrl;

      player.controls = true;

      player.playsInline = true;

      player.preload = "metadata";

      const anchor = postEl.querySelector(
        ".lp-post-images"
      ) || textEl;

      if (anchor) {

        anchor.insertAdjacentElement(
          "afterend",
          player
        );

      }

    }

  }


  /* ===== SUCCESS NOTIFICATION ===== */

  if (postEl.dataset.uid === auth.uid) {

    showToast(lspSocialT("social.runtime.updated", "Post updated successfully"));

  }

});


// ===== HIDE TOPBAR + COMPOSE ON SCROLL =====
const topbar = document.querySelector(".lp-topbar");
const composeBar = document.querySelector(".lp-compose");

let lastScrollY = window.scrollY;

window.addEventListener("scroll", () => {
  const curY = window.scrollY;

  // 🔽 Vuốt xuống → hiện
  if (curY < lastScrollY - 10) {
    topbar?.classList.remove("hide");
    composeBar?.classList.remove("hide");
  }
  // 🔼 Vuốt lên → ẩn
  else if (curY > lastScrollY + 10) {
    topbar?.classList.add("hide");
    composeBar?.classList.add("hide");
  }

  // 🧲 Ở đầu trang → luôn hiện
  if (curY < 20) {
    topbar?.classList.remove("hide");
    composeBar?.classList.remove("hide");
  }

  lastScrollY = curY;
}, { passive: true });


// 🔔 NHẬN THÔNG BÁO CÓ TIN NHẮN MỚI
/* ==========================================
   SOCIAL INBOX NOTIFICATION FIX V1.2F.1
   BADGE SYNC WITHOUT FALSE MESSAGE TOAST
========================================== */

// Chỉ đồng bộ số lượng thông báo chưa đọc.
socket.on("inbox-new", (data = {}) => {

  const count = data?.count;

  if (!Number.isSafeInteger(count) || count < 0) {
    return;
  }

  if (count === 0) {
    clearMessageBadge();
    return;
  }

  showMessageBadge(count);

});


// Xóa badge khi không còn tin chưa đọc.
socket.on("inbox-clear", () => {

  clearMessageBadge();

});


/* ==========================================
   REALTIME NEW MESSAGE NOTIFICATION
========================================== */

const lspSocialNotifiedMessages = new Set();

socket.on("private-message", (data = {}) => {

  if (!data?.from?.uid || !data.msgId || !auth.uid) {
    return;
  }

  const sender = String(data.from.uid);

  // Không hiện thông báo cho tin nhắn của chính mình.
  if (sender === String(auth.uid)) {
    return;
  }

  const key = JSON.stringify([
    sender,
    String(data.msgId)
  ]);

  // Không thông báo trùng lặp.
  if (lspSocialNotifiedMessages.has(key)) {
    return;
  }

  lspSocialNotifiedMessages.add(key);

  // Giới hạn bộ nhớ.
  if (lspSocialNotifiedMessages.size > 100) {

    lspSocialNotifiedMessages.delete(
      lspSocialNotifiedMessages.values().next().value
    );

  }

  // Chỉ hiện toast khi nhận tin nhắn realtime.
  showMessageToast();

});


/* ==========================================
   ACCURATE MESSAGE BADGE
========================================== */

function showMessageBadge(count) {

  const tab = document.querySelector(
    '.lp-tab[data-tab="messages"]'
  );

  if (!tab) return;

  if (!Number.isSafeInteger(count) || count <= 0) {

    clearMessageBadge();

    return;

  }

  let badge = tab.querySelector(".badge");

  if (!badge) {

    badge = document.createElement("div");

    badge.className = "badge";

    tab.appendChild(badge);

  }

  badge.textContent =
    count > 9 ? "9+" : String(count);

  Object.assign(badge.style, {

    width: "18px",
    height: "18px",
    borderRadius: "999px",
    fontSize: "11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "#fff"

  });

}

function showMessageToast(){
  // tránh spam nhiều toast
  if(document.querySelector(".msg-toast")) return;

  const div = document.createElement("div");
  div.className = "msg-toast";
 div.textContent = lspSocialT("social.runtime.newMessage", "💬 You have a new message");

  Object.assign(div.style,{
    position:"fixed",
    bottom:"90px",
    left:"50%",
    transform:"translateX(-50%)",
    background:"rgba(0,0,0,.85)",
    color:"#fff",
    padding:"10px 16px",
    borderRadius:"999px",
    fontSize:"14px",
    zIndex:10000,
    boxShadow:"0 0 14px rgba(255,59,107,.6)"
  });

  document.body.appendChild(div);

  setTimeout(()=>div.remove(),5000);
}

function clearMessageBadge(){
  const tab = document.querySelector('.lp-tab[data-tab="messages"]');
  const badge = tab?.querySelector(".badge");
  if(badge) badge.remove();
}





/* ==========================================
   SOCIAL LUXURY GIFT COLLECTION V2
========================================== */

const POST_GIFT_NAMES = {
  rose: "Rose",
  beer: "Cheers",
  cake: "Birthday Cake",
  diamond: "Diamond",
  rocket: "Rocket",
  crown: "Royal Crown",
  car: "Supercar",
  castle: "Royal Castle",
  sword: "Divine Sword",
  phoenix: "Phoenix",
  dragon: "Dragon"
};

function openGift(postId, ownerUid) {

  giftPostId = postId;
  giftPostOwner = ownerUid;

  selectedPostGift = null;

  const modal = document.getElementById("giftModal");
  const box = document.getElementById("giftList");

  if (!modal || !box) return;

  document.getElementById("giftCount").textContent =
    lspSocialT("social.gifts.count", "{count} GIFTS", { count: POST_GIFTS.length });

  // Generate gift collection

  box.innerHTML = "";

  POST_GIFTS.forEach(g => {

    const card = document.createElement("button");

    card.type = "button";
    card.className = "lp-gift-card";
    card.dataset.giftId = g.id;


const art = document.createElement("div");
art.className = "lp-gift-art";

const img = document.createElement("img");

img.src = g.image;
img.alt = POST_GIFT_NAMES[g.id] || g.id;

img.className = "lp-gift-image";

img.loading = "lazy";
img.decoding = "async";

img.draggable = false;

img.onerror = function() {
  this.onerror = null;
  this.style.display = "none";
  art.classList.add("lp-gift-art-missing");
};

art.appendChild(img);


    const name = document.createElement("span");
    name.className = "lp-gift-name";
    name.textContent =
      POST_GIFT_NAMES[g.id] || g.id;

    const price = document.createElement("span");
    price.className = "lp-gift-price";

    // Price comes from existing POST_GIFTS config
    price.textContent =
      `💎 ${Number(g.coin).toLocaleString("en-US")}`;

    card.append(art, name, price);

    card.addEventListener("click", () => {
      selectPostGift(g.id);
    });

    box.appendChild(card);

  });

  updateGiftSelection();

  modal.classList.remove("hidden");

}


/* ==========================================
   SELECT GIFT
========================================== */

function selectPostGift(giftId) {

  const gift = POST_GIFTS.find(
    g => g.id === giftId
  );

  if (!gift) return;

  selectedPostGift = gift;

  updateGiftSelection();

}


/* ==========================================
   UPDATE SELECTION
========================================== */

function updateGiftSelection() {

  const nameEl =
    document.getElementById("selectedGiftName");

  const costEl =
    document.getElementById("selectedGiftCost");

  const amountEl =
    document.getElementById("giftSendAmount");

  const sendBtn =
    document.getElementById("confirmGiftBtn");

  document.querySelectorAll(
    "#giftList .lp-gift-card"
  ).forEach(card => {

    const selected =
      selectedPostGift?.id === card.dataset.giftId;

    card.classList.toggle("selected", selected);

    card.setAttribute(
      "aria-pressed",
      String(selected)
    );

  });

  if (!selectedPostGift) {

    nameEl.textContent = lspSocialT("social.runtime.selectGift", "Select a gift");
    costEl.textContent = "—";
    amountEl.textContent = "";

    sendBtn.disabled = true;

    return;
  }

  const g = selectedPostGift;

nameEl.textContent =
  POST_GIFT_NAMES[g.id] || g.id;

  costEl.textContent =
    Number(g.coin).toLocaleString("en-US");

  amountEl.textContent =
    `· ${Number(g.coin).toLocaleString("en-US")} 💎`;

  sendBtn.disabled = giftSendPending;

}


/* ==========================================
   CONFIRM SEND
========================================== */

function confirmSelectedGift() {

  if (giftSendPending) return;

  if (!selectedPostGift) return;

  if (!giftPostId || !giftPostOwner) return;

  if (!socket.connected) {

    showToast(
      lspSocialT("posts.connectionLost", "Connection lost. Please try again."),
      "error"
    );

    return;
  }

  const g = selectedPostGift;

  sendGift(g.id, g.coin);

}


/* ==========================================
   SEND GIFT - KEEP EXISTING SOCKET EVENT
========================================== */

/* LSP V1.2C2 - PERSISTENT SOCIAL GIFT */

const LSP_GIFT_PENDING_PREFIX =
  "lsp.social.gift.v1:";

function lspGiftCurrentUid() {

  try {

    const uid = JSON.parse(
      localStorage.getItem("user_profile") || "{}"
    ).uid;

    return typeof uid === "string" &&
      uid === auth.uid &&
      uid &&
      !uid.startsWith("guest_")
        ? uid
        : null;

  } catch {

    return null;
  }
}

function lspGiftKey(body) {

  return LSP_GIFT_PENDING_PREFIX +
    encodeURIComponent(body.fromUid) +
    ":" +
    body.requestId;
}

function lspGiftReadPending(uid) {

  const prefix = LSP_GIFT_PENDING_PREFIX +
    encodeURIComponent(uid) + ":";

  const keys = [];

  for (let i = 0; i < localStorage.length; i++) {

    const key = localStorage.key(i);

    if (key?.startsWith(prefix)) {
      keys.push(key);
    }
  }

  const pending = [];

  for (const key of keys) {

    const raw = localStorage.getItem(key);

    if (raw === null) continue;

    const p = JSON.parse(raw);

    if (
      !p ||
      p.fromUid !== uid ||
      typeof p.postId !== "string" ||
      !p.postId ||
      typeof p.toUid !== "string" ||
      !p.toUid ||
      p.toUid === uid ||
      typeof p.giftId !== "string" ||
      !p.giftId ||
      !Number.isSafeInteger(p.coin) ||
      p.coin <= 0 ||
      typeof p.requestId !== "string" ||
      !/^\d{13}:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(p.requestId) ||
      lspGiftKey(p) !== key
    ) {
      throw new Error("INVALID_PENDING_GIFT");
    }

    pending.push(p);
  }

  return pending.sort(
    (a, b) =>
      a.requestId.localeCompare(b.requestId)
  );
}

function lspGiftPersist(body) {

  const key = lspGiftKey(body);

  const json = JSON.stringify(body);

  localStorage.setItem(key, json);

  if (localStorage.getItem(key) !== json) {

    throw new Error("GIFT_STORAGE_UNVERIFIED");
  }
}

function lspGiftSame(a, b) {

  return a && b &&
    a.requestId === b.requestId &&
    a.fromUid === b.fromUid &&
    a.toUid === b.toUid &&
    a.postId === b.postId &&
    a.giftId === b.giftId &&
    a.coin === b.coin;
}

function lspGiftClear(body) {

  const key = lspGiftKey(body);

  const raw = localStorage.getItem(key);

  if (raw === null) return;

  if (!lspGiftSame(JSON.parse(raw), body)) {

    throw new Error("GIFT_PENDING_CONFLICT");
  }

  localStorage.removeItem(key);

  if (localStorage.getItem(key) !== null) {

    throw new Error("GIFT_CLEAR_UNVERIFIED");
  }
}

function lspGiftAckState(body, answer) {

  if (
    !answer ||
    answer.requestId !== body.requestId
  ) {
    return "unknown";
  }

  const r = answer.receipt;

  if (
    answer.ok === true &&
    r &&
    r.postId === body.postId &&
    r.toUid === body.toUid &&
    r.giftId === body.giftId &&
    r.cost === body.coin &&
    Number.isSafeInteger(r.ts)
  ) {
    return "success";
  }

  if (
    answer.ok === false &&
    answer.definitive === true &&
    [
      "INVALID_GIFT_PRICE",
      "GIFT_TARGET_UNAVAILABLE",
      "GIFT_LIMIT",
      "INVALID_WALLET",
      "NOT_ENOUGH_COIN",
      "INVALID_GIFT_HISTORY"
    ].includes(answer.error)
  ) {
    return "rejected";
  }

  return "unknown";
}

function lspGiftRefreshPending() {

  const button =
    document.getElementById("lspGiftRetry");

  if (!button) return;

  const uid = lspGiftCurrentUid();

  button.hidden = true;

  if (!uid) return;

  try {

    const pending = lspGiftReadPending(uid);

    if (!pending.length) return;

    const p = pending[0];

    button.hidden = false;

    button.disabled =
      giftSendPending ||
      !socket.connected;

    button.textContent = giftSendPending
      ? lspSocialT("social.runtime.giftConfirming", "Confirming gift...")
      : lspSocialT("social.gifts.retry", "Retry pending gift ({count})", { count: pending.length }) + " · 💎 " +
        p.coin.toLocaleString("en-US");

  } catch {

    button.hidden = false;

    button.disabled = true;

    button.textContent =
      lspSocialT("social.runtime.giftRecoverySupportLabel", "Gift recovery needs support");
  }
}

function lspGiftDispatch(body) {

  if (
    giftSendPending ||
    !socket.connected ||
    lspGiftCurrentUid() !== body.fromUid
  ) {
    return;
  }

  try {

    const stored = JSON.parse(
      localStorage.getItem(lspGiftKey(body))
    );

    if (!lspGiftSame(stored, body)) {

      throw new Error("GIFT_NOT_PERSISTED");
    }

  } catch {

    showToast(
      lspSocialT("social.runtime.giftVerificationFailed", "Gift could not be verified. Nothing sent."),
      "error"
    );

    return;
  }

  giftSendPending = true;

  updateGiftSelection();

  lspGiftRefreshPending();

  function finish(err, answer) {

    giftSendPending = false;

    try {

      if (lspGiftCurrentUid() !== body.fromUid) {
        return;
      }

      const state = err
        ? "unknown"
        : lspGiftAckState(body, answer);

      if (state === "unknown") {

        if (
          giftPostId === body.postId &&
          giftPostOwner === body.toUid
        ) {
          closeGift();
        }

        showToast(
          answer?.error === "REQUEST_EXPIRED" ||
          answer?.error === "REQUEST_CONFLICT"
            ? lspSocialT("social.runtime.giftSupportReview", "Gift needs support review. Do not create a new gift.")
            : "Gift not confirmed. Retry the pending gift, not a new gift.",
          "warn",
          6000
        );

        return;
      }

      lspGiftClear(body);

      if (state === "success") {

        showToast(
          lspSocialT("social.runtime.giftSent", "Gift sent successfully!"),
          "success"
        );

        requestSocialFeed();

        if (
          giftPostId === body.postId &&
          giftPostOwner === body.toUid
        ) {
          closeGift();
        }

      } else {

        showToast(
          answer.error === "NOT_ENOUGH_COIN"
            ? lspSocialT("social.runtime.insufficientDiamonds", "Not enough diamonds.")
            : lspSocialT("social.runtime.giftRejected", "Gift was rejected."),
          "error"
        );
      }

    } catch {

      if (
        giftPostId === body.postId &&
        giftPostOwner === body.toUid
      ) {
        closeGift();
      }

      showToast(
        lspSocialT("social.runtime.giftConfirmationFailed", "Gift confirmation could not be saved. Retry the pending gift."),
        "warn",
        6000
      );

    } finally {

      updateGiftSelection();

      lspGiftRefreshPending();
    }
  }

  try {

    socket.timeout(8000).emit(
      "lp-gift-post",
      body,
      finish
    );

  } catch (error) {

    finish(error);
  }
}

function lspGiftRetry() {

  if (
    giftSendPending ||
    !socket.connected
  ) {
    return;
  }

  const uid = lspGiftCurrentUid();

  if (!uid) return;

  try {

    const p = lspGiftReadPending(uid)[0];

    if (!p) return;

    if (!window.confirm(

      "Retry the previous gift?\n" +
      "Gift: " + p.giftId +
      "\nRecipient: " + p.toUid +
      "\nDiamonds: " + p.coin +
      "\nThe same request ID will be reused."

    )) {
      return;
    }

    lspGiftDispatch(p);

  } catch {

    showToast(
      lspSocialT("social.runtime.giftRecoverySupport", "Gift recovery needs support."),
      "error"
    );
  }
}

function sendGift(giftId, coin) {

  if (
    giftSendPending ||
    !giftPostId ||
    !giftPostOwner ||
    !socket.connected
  ) {
    return;
  }

  const uid = lspGiftCurrentUid();

  if (!uid || uid === giftPostOwner) {
    return;
  }

  const gift = POST_GIFTS.find(
    g => g.id === giftId
  );

  if (
    !gift ||
    gift.coin !== Number(coin)
  ) {
    return;
  }

  try {

    // Resolve existing transactions first.

    if (lspGiftReadPending(uid).length) {

      closeGift();

      showToast(
        lspSocialT("social.runtime.giftPending", "Please resolve your pending gift first."),
        "warn",
        5000
      );

      lspGiftRefreshPending();

      return;
    }

    const body = {

      postId: giftPostId,

      toUid: giftPostOwner,

      fromUid: uid,

      giftId: gift.id,

      coin: gift.coin,

      requestId:
        Date.now() +
        ":" +
        crypto.randomUUID()
    };

    // Persist before sending.

    lspGiftPersist(body);

    lspGiftDispatch(body);

  } catch {

    showToast(
      lspSocialT("social.runtime.giftSaveFailed", "Could not save the gift. Nothing sent."),
      "error"
    );

    lspGiftRefreshPending();
  }
}

/* LSP V1.2C2 - END PERSISTENT SOCIAL GIFT */


/* ==========================================
   CLOSE GIFT COLLECTION
========================================== */

function closeGift() {

  document.getElementById("giftModal")
    ?.classList.add("hidden");

  selectedPostGift = null;

  giftPostId = null;
  giftPostOwner = null;

}



// 🔁 REALTIME UPDATE QUÀ + NGƯỜI TẶNG
socket.on("lp-gift-post", ({ postId, total, fromUid, amount }) => {

  // 1️⃣ cập nhật tổng quà
  const el = document.getElementById("g_" + postId);
  if (el) el.textContent = total;

  // 2️⃣ cập nhật cache post
  const post = window.lpPostMap?.[postId];
  if (!post) return;

  post.gifts ||= { total: 0, byUser: {} };
  post.gifts.total = total;

  // 3️⃣ cập nhật người tặng (realtime)
  if (fromUid && amount) {
    post.gifts.byUser[fromUid] =
      (post.gifts.byUser[fromUid] || 0) + amount;
  }

  // 4️⃣ update UI danh sách người tặng nếu đang mở
  const box = lspSocialFindPost(postId)
    ?.querySelector(".lp-gift-users");
  if (box) {
    box.innerHTML = `
      🎁
      ${Object.entries(post.gifts.byUser)
        .slice(0,3)
        .map(([uid,amt]) => `<span class="gift-user">${lspSocialEscapeHTML(amt)}💎</span>`)
        .join(" ")}
      ${Object.keys(post.gifts.byUser).length > 3 ? "…" : ""}
    `;
  }
});






/* ==========================================
   OPEN USER PROFILE
   SMOOTH PAGE TRANSITION
========================================== */

function openUserProfile(uid) {

  if (!uid) return;

  const url =
    "/profile.html?uid=" + encodeURIComponent(uid);

  if (window.LSPTransition?.go) {

    LSPTransition.go(url, {
      label: "Opening user profile..."
    });

  } else {

    window.location.href = url;

  }

}



socket.on("system-notify", data => {

  if (!data) return;

  // COIN TOP-UP
  if (data.type === "topup") {
    showToast(
      data.text || lspSocialT("wallet.coinsAdded", "Coins have been added to your account"),
      "success"
    );
    return;
  }

  // COIN DEDUCTION
  if (data.type === "withdraw") {
    notifyWithdraw(data);
  }

  // ACCOUNT LOCKED
  if (data.type === "lock") {

    showToast(
      data.reason || lspSocialT("account.locked", "Your account has been locked"),
      "error"
    );

    localStorage.removeItem("user_profile");
    localStorage.removeItem("login_uid");
    localStorage.removeItem("isGuest");

    setTimeout(() => {
      location.href = "/login.html";
    }, 2000);
  }

});



function showToast(text, type = "info", timeout = 3500){
  const box = document.getElementById("toast-container");
  if(!box) return;

  const icons = {
    info:"ℹ️",
    success:"✅",
    error:"❌",
    warn:"⚠️"
  };

  const div = document.createElement("div");
  div.className = `toast ${type}`;

const iconEl = document.createElement("span");

iconEl.className = "icon";

iconEl.textContent = icons[type] || "🔔";


const messageEl = document.createElement("span");

messageEl.className = "msg";

messageEl.textContent = String(text ?? "");


div.replaceChildren(

  iconEl,

  messageEl

);

  box.appendChild(div);

  setTimeout(()=>div.remove(), timeout);
}



function showWithdrawNotify(data) {

  const text =
    data.text ||
    lspSocialT("wallet.coinsDeducted", "Coins have been deducted from your account");

  openSysModal(text);

}

function notifyWithdraw(data) {

  const text =
    data?.text ||
    lspSocialT("wallet.coinsDeducted", "Coins have been deducted from your account");

  if (typeof openSysModal === "function") {
    openSysModal(text);
    return;
  }

  if (typeof showToast === "function") {
    showToast(text, "error", 5000);
    return;
  }

}



/* ==========================================
   SOCIAL - PREMIUM GIFT SENDERS V2
========================================== */

function openGiftUsers(postId) {

  const post = window.lpPostMap?.[postId];

  if (!post) return;

  const byUser = post.gifts?.byUser || {};

  const modal =
    document.getElementById("giftUserModal");

  const list =
    document.getElementById("giftUserList");

  const totalEl =
    document.getElementById("giftUsersTotal");

  const countEl =
    document.getElementById("giftUsersCount");

  if (!modal || !list || !totalEl || !countEl) {
    return;
  }

  // Lấy người đã tặng và tổng tiền từng người
  const users = Object.entries(byUser)
    .map(([uid, amount]) => ({
      uid,
      amount: Number(amount) || 0
    }))
    .filter(u => u.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = users.reduce(
    (sum, u) => sum + u.amount,
    0
  );

  totalEl.textContent =
    `${total.toLocaleString("en-US")} 💎`;

  countEl.textContent =
    users.length.toLocaleString("en-US");

  list.replaceChildren();

  if (!users.length) {

    const empty = document.createElement("div");
    empty.className = "lp-gift-senders-empty";

    empty.textContent =
      lspSocialT("social.runtime.giftSendersEmpty", "No gifts have been sent to this post yet.");

    list.appendChild(empty);

    modal.classList.remove("hidden");
    return;

  }

  users.forEach(({uid, amount}, index) => {

    const user = window.allUsers?.[uid];

    const name =
      user?.name || uid;

    const avatar = fixAvatar(user?.avatar);
 
    // CARD
    const card = document.createElement("button");

    card.type = "button";
    card.className = "lp-gift-sender-card";

    // AVATAR
    const img = document.createElement("img");

    img.className = "lp-gift-sender-avatar";
    img.src = avatar;
    img.alt = "";
    img.loading = "lazy";

  img.onerror = function() {
  this.onerror = null;
  this.src = DEFAULT_AVATAR;
};

    // INFO
    const info = document.createElement("div");
    info.className = "lp-gift-sender-info";

    const nameEl = document.createElement("div");
    nameEl.className = "lp-gift-sender-name";
    nameEl.textContent = name;

    const uidEl = document.createElement("div");
    uidEl.className = "lp-gift-sender-uid";
    uidEl.textContent = `UID ${uid}`;

    info.append(nameEl, uidEl);

    // RIGHT SIDE
    const right = document.createElement("div");
    right.className = "lp-gift-sender-right";

    const amountEl = document.createElement("div");
    amountEl.className = "lp-gift-sender-amount";

    amountEl.textContent =
      `${amount.toLocaleString("en-US")} 💎`;

    const rankEl = document.createElement("div");
    rankEl.className = "lp-gift-sender-rank";

    rankEl.textContent =
      `#${index + 1} SUPPORTER`;

    right.append(amountEl, rankEl);

    card.append(img, info, right);

    // Bấm vào xem hồ sơ người tặng
    card.addEventListener("click", () => {

      closeGiftUsers();

      openUserProfile(uid);

    });

    list.appendChild(card);

  });

  // Reset scroll mỗi lần mở
  list.scrollTop = 0;

  modal.classList.remove("hidden");

}


/* ==========================================
   CLOSE GIFT SENDERS
========================================== */

function closeGiftUsers() {

  const modal =
    document.getElementById("giftUserModal");

  modal?.classList.add("hidden");

}




function showForceLogoutModal(message){
  let modal = document.getElementById("forceLogoutModal");
  if(!modal){
    modal = document.createElement("div");
    modal.id = "forceLogoutModal";
    modal.innerHTML = `
      <div class="fl-backdrop"></div>
<div class="fl-box">

  <div class="fl-icon">🚫</div>

  <div class="fl-title" data-i18n="account.sessionEnded">
    Session Ended
  </div>

  <div class="fl-msg"></div>

  <div class="fl-sub" data-i18n="social.ui.forceLogoutRedirect">
    You will be redirected to the login page...
  </div>

</div>
    `;
    document.body.appendChild(modal);
  }

  modal.querySelector(".fl-msg").textContent = message;
  modal.classList.add("show");
}


socket.on("force-logout", (data) => {
  const msg = data?.message || lspSocialT("account.forceLogout", "You have been signed out");

  showForceLogoutModal(msg);

  // clear auth
  localStorage.removeItem("user_profile");
  localStorage.removeItem("login_uid");
  localStorage.removeItem("isGuest");

  // redirect sau 2s
  setTimeout(()=>{
    location.href = "/login.html";
  }, 3000);
});


/* ==========================================
   LSP V1.2A - SOCIAL ERROR FEEDBACK
========================================== */

socket.on("lp-action-error", data => {

  if (!data || data.ok !== false) return;

  const message =

    data.error === "SOCIAL_ACTION_UNCONFIRMED"

      ? lspSocialT("social.runtime.actionUnconfirmed", "Action could not be confirmed. Refresh before retrying.")

      : data.error === "AUTH_REQUIRED" ||
        data.error === "SOCIAL_ACTOR_MISMATCH"

        ? lspSocialT("social.runtime.signInAgain", "Please sign in again.")

        : lspSocialT("social.runtime.invalidRequest", "Invalid request. Please check your input.");

  showToast(
    message,
    "error",
    5000
  );

});


/* ==========================================
   LSP V1.2C2 - PENDING GIFT RECOVERY UI
========================================== */

document
  .getElementById("lspGiftRetry")
  ?.addEventListener("click", lspGiftRetry);

socket.on(
  "connect",
  lspGiftRefreshPending
);

socket.on(
  "disconnect",
  lspGiftRefreshPending
);

window.addEventListener(
  "storage",
  lspGiftRefreshPending
);

window.addEventListener(
  "pageshow",
  lspGiftRefreshPending
);

lspGiftRefreshPending();



/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0E.3
   CLIENT NOTIFICATION ENGINE
========================================== */

(() => {

  const bell =
    document.getElementById("lpNotificationBtn");

  const badge =
    document.getElementById("lpNotificationBadge");

  const dialog =
    document.getElementById("lpNotificationDialog");

  const list =
    document.getElementById("lpNotificationList");

  const closeBtn =
    document.getElementById("lpNotificationClose");

  const allBtn =
    document.getElementById("lpNotificationAll");

  const unreadBtn =
    document.getElementById("lpNotificationUnread");

  const readAllBtn =
    document.getElementById("lpNotificationReadAll");

  if (
    !bell ||
    !badge ||
    !dialog ||
    !list ||
    !closeBtn ||
    !allBtn ||
    !unreadBtn ||
    !readAllBtn ||
    !auth.uid
  ) {
    return;
  }


  /* ===== NOTIFICATION STATE ===== */

  const state = {

    items: [],

    unread: 0,

    filter: "all",

    loaded: false,

    busy: false,

    pendingRefresh: false,

    refreshTimer: null,

    retryTimer: null,

    retries: 0,

    generation: 0,

    error: ""

  };


  /* ===== NOTIFICATION TYPES ===== */

  const types = {

    "new-post": {
      icon: "📝",
      text: "shared a new post."
    },

    "post-like": {
      icon: "❤️",
      text: "liked your post."
    },

    "post-comment": {
      icon: "💬",
      text: "commented on your post."
    },

    "comment-like": {
      icon: "❤️",
      text: "liked your comment."
    },

    "comment-reply": {
      icon: "💬",
      text: "replied to your comment."
    },

    "reply-like": {
      icon: "❤️",
      text: "liked your reply."
    },

    "reply-child": {
      icon: "💬",
      text: "replied to your reply."
    },

    "reply-child-like": {
      icon: "❤️",
      text: "liked your reply."
    },

    "post-gift": {
      icon: "🎁",
      text: "sent a gift to your post."
    }

  };


  /* ==========================================
     ACCOUNT ISOLATION
  ========================================== */

  function sameAccount() {

    try {

      const current = JSON.parse(
        localStorage.getItem("user_profile") || "{}"
      );

      return (
        String(current.uid || "") ===
        String(auth.uid || "")
      );

    } catch {

      return false;

    }

  }


  /* ==========================================
     RELATIVE TIME
  ========================================== */

  function formatTime(value) {

    const time = Number(value);

    if (!Number.isFinite(time) || time <= 0) {
      return "";
    }

    const seconds = Math.max(
      0,
      Math.floor((Date.now() - time) / 1000)
    );

    if (seconds < 60) {
      return lspSocialT("social.runtime.justNow", "Just now");
    }

    if (seconds < 3600) {
      return lspSocialT("social.time.minutesAgo", "{count}m ago", { count: Math.floor(seconds / 60) });
    }

    if (seconds < 86400) {
      return lspSocialT("social.time.hoursAgo", "{count}h ago", { count: Math.floor(seconds / 3600) });
    }

    if (seconds < 604800) {
      return lspSocialT("social.time.daysAgo", "{count}d ago", { count: Math.floor(seconds / 86400) });
    }

    return new Date(time).toLocaleDateString(lspSocialLocale(),
      {
        day: "numeric",
        month: "short"
      }
    );

  }


  /* ==========================================
     SAFE AVATAR
  ========================================== */

  function safeAvatar(value) {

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

  }


  /* ==========================================
     UNREAD BADGE
  ========================================== */

  function renderBadge() {

    const count = state.unread;

    badge.hidden = count === 0;

    badge.textContent =
      count > 99 ? "99+" : String(count);

    bell.setAttribute(
      "aria-label",
      count > 0
        ? `Notifications, ${count} unread`
        : "Notifications"
    );

  }


  /* ==========================================
     EMPTY / LOADING / ERROR STATE
  ========================================== */

  function renderMessage(message) {

    const el = document.createElement("div");

    el.className = "lp-notification-empty";

    el.textContent = message;

    list.replaceChildren(el);

  }


  /* ==========================================
     NOTIFICATION ITEM
     SAFE DOM RENDERING
  ========================================== */

  function createItem(item) {

    const config = types[item.type];

    const row = document.createElement("button");

    row.type = "button";

    row.className = "lp-notification-item";

    row.dataset.notificationId = item.id;

    if (item.readAt === 0) {
      row.classList.add("is-unread");
    }


    /* ===== AVATAR ===== */

    const avatar = document.createElement("span");

    avatar.className = "lp-notification-avatar";

    const img = document.createElement("img");

    img.src = safeAvatar(item.actorAvatar);

    img.alt = "";

    img.loading = "lazy";

    img.referrerPolicy = "no-referrer";

    img.addEventListener("error", () => {

      img.src = "/icons/icon-192.png";

    }, { once: true });

    avatar.appendChild(img);


    /* ===== TYPE ICON ===== */

    const icon = document.createElement("span");

    icon.className = "lp-notification-type";

    icon.textContent = config.icon;

    icon.setAttribute("aria-hidden", "true");

    avatar.appendChild(icon);


    /* ===== CONTENT ===== */

    const content = document.createElement("span");

    content.className = "lp-notification-content";

    const text = document.createElement("span");

    text.className = "lp-notification-text";

    const name = document.createElement("strong");

    name.textContent = item.actorName || "User";

    text.appendChild(name);

    text.appendChild(
      document.createTextNode(" " + lspSocialT({"new-post":"social.runtime.newPost","post-like":"social.runtime.postLike","post-comment":"social.runtime.postComment","comment-like":"social.runtime.commentLike","comment-reply":"social.runtime.commentReply","reply-like":"social.runtime.replyLike","reply-child":"social.runtime.replyChild","reply-child-like":"social.runtime.replyLike","post-gift":"social.runtime.postGift"}[item.type], config.text))
    );


    /* ===== GIFT AMOUNT ===== */

    if (
      item.type === "post-gift" &&
      Number.isSafeInteger(item.amount) &&
      item.amount > 0
    ) {

      text.appendChild(
        document.createTextNode(
          " (" +
          item.amount.toLocaleString("en-US") +
          " 💎)"
        )
      );

    }


    /* ===== TIME ===== */

    const time = document.createElement("span");

    time.className = "lp-notification-time";

    time.textContent = formatTime(item.time);

    content.append(text, time);

    row.append(avatar, content);


    /* ===== UNREAD DOT ===== */

    if (item.readAt === 0) {

      const dot = document.createElement("span");

      dot.className = "lp-notification-dot";

      row.appendChild(dot);

    }


/* ===== OPEN NOTIFICATION ===== */

row.addEventListener("click", () => {

  if (state.busy) return;

  sendRequest(

    "lp-notification-open",

    {

      notificationId: item.id

    }

  );

});

    return row;

  }


  /* ==========================================
     RENDER NOTIFICATION LIST
  ========================================== */

  function renderList() {

    renderBadge();

    allBtn.classList.toggle(
      "active",
      state.filter === "all"
    );

    unreadBtn.classList.toggle(
      "active",
      state.filter === "unread"
    );

    allBtn.setAttribute(
      "aria-pressed",
      String(state.filter === "all")
    );

    unreadBtn.setAttribute(
      "aria-pressed",
      String(state.filter === "unread")
    );

    readAllBtn.disabled =
      state.busy ||
      state.unread === 0 ||
      !socket.connected;

    if (state.error) {

      renderMessage(state.error);

      return;

    }

    if (!state.loaded) {

      renderMessage(
        socket.connected
          ? lspSocialT("social.runtime.notificationLoading", "Loading notifications...")
          : lspSocialT("social.runtime.connecting", "Connecting...")
      );

      return;

    }

    const items = state.filter === "unread"

      ? state.items.filter(item => item.readAt === 0)

      : state.items;

    if (!items.length) {

      renderMessage(
        state.filter === "unread"
          ? lspSocialT("social.runtime.allCaughtUp", "You're all caught up")
          : lspSocialT("social.ui.notificationEmpty", "No notifications yet")
      );

      return;

    }

    const scrollTop = list.scrollTop;

    const fragment = document.createDocumentFragment();

    for (const item of items) {

      fragment.appendChild(
        createItem(item)
      );

    }

    list.replaceChildren(fragment);

    list.scrollTop = scrollTop;

  }


  /* ==========================================
     APPLY SERVER SNAPSHOT
  ========================================== */

  function applySnapshot(data) {

    if (
      !data ||
      data.ok !== true ||
      !Array.isArray(data.items)
    ) {

      return false;

    }

    state.items = data.items

      .filter(item =>

        item &&
        typeof item.id === "string" &&
        typeof item.postId === "string" &&
        Object.hasOwn(types, item.type) &&
        Number.isSafeInteger(item.time) &&
        Number.isSafeInteger(item.readAt)

      )

      .slice(0, 200)

      .sort((a, b) => b.time - a.time);

    state.unread = state.items.reduce(

      (total, item) =>

        total + (item.readAt === 0 ? 1 : 0),

      0

    );

    state.loaded = true;

    state.error = "";

    state.retries = 0;

    clearTimeout(state.retryTimer);

    return true;

  }


  /* ==========================================
     CONTROLLED RETRY
  ========================================== */

  function scheduleRetry() {

    if (
      !socket.connected ||
      !sameAccount() ||
      state.retries >= 4
    ) {

      return;

    }

    clearTimeout(state.retryTimer);

    const delay = Math.min(
      1000 * (2 ** state.retries),
      8000
    );

    state.retries++;

    state.retryTimer = setTimeout(() => {

      requestNotifications();

    }, delay);

  }


  /* ==========================================
     AUTHENTICATED SOCKET REQUEST
  ========================================== */

/* ==========================================
   SOCIAL NOTIFICATION CENTER V1.0F.1
   CLIENT POST NAVIGATION
========================================== */

function navigateNotification(data) {

  if (

    !data ||

    !data.post ||

    !sameAccount() ||

    !socket.connected

  ) {

    return false;

  }

  const postId = String(data.postId || "");

  const targetId = String(data.targetId || "");

  if (

    !postId ||

    String(data.post.id) !== postId

  ) {

    return false;

  }


  /* ===== FIND EXISTING POST ===== */

  let postElement = Array.from(

    feed.querySelectorAll(".lp-post")

  ).find(el =>

    el.dataset.id === postId

  );


  /* ===== REPLACE WITH SERVER SNAPSHOT ===== */

  if (postElement) {

    postElement.remove();

  }

  renderPost(data.post, true);


  postElement = Array.from(

    feed.querySelectorAll(".lp-post")

  ).find(el =>

    el.dataset.id === postId

  );

  if (!postElement) {

    return false;

  }


  /* ===== RESOLVE TARGET ELEMENT ===== */

  let target = postElement;

  if (targetId) {

    const comments =

      postElement.querySelector(".lp-comments");

    if (comments) {

      comments.classList.remove("hidden");

    }

    const matched = Array.from(

      postElement.querySelectorAll(
        ".lp-comment, .lp-reply"
      )

    ).find(el =>

      el.dataset.id === targetId

    );

    if (matched) {

      target = matched;

    }

  }


  /* ===== CLOSE NOTIFICATION CENTER ===== */

  if (dialog.open) {

    dialog.close();

  }


  /* ===== SCROLL AND HIGHLIGHT ===== */

  requestAnimationFrame(() => {

    requestAnimationFrame(() => {

      if (

        !sameAccount() ||

        !target.isConnected

      ) {

        return;

      }

      const reduceMotion = window.matchMedia(

        "(prefers-reduced-motion: reduce)"

      ).matches;

      target.scrollIntoView({

        behavior: reduceMotion
          ? "auto"
          : "smooth",

        block: "center"

      });

      target.classList.remove(
        "lp-notification-highlight"
      );

      void target.offsetWidth;

      target.classList.add(
        "lp-notification-highlight"
      );

      setTimeout(() => {

        target.classList.remove(
          "lp-notification-highlight"
        );

      }, 2600);

    });

  });

  return true;

}


  function sendRequest(event, payload = {}) {

    if (
      !socket.connected ||
      !sameAccount()
    ) {

      return;

    }

    if (state.busy) {

      if (event === "lp-notification-request") {
        state.pendingRefresh = true;
      }

      return;

    }

    state.busy = true;

    state.error = "";

    const generation = state.generation;

    readAllBtn.disabled = true;

    socket.timeout(8000).emit(

      event,

      payload,

      (error, response) => {

        if (
          generation !== state.generation ||
          !sameAccount()
        ) {

          return;

        }

        state.busy = false;

const success =
  !error && applySnapshot(response);


/* ===== NOTIFICATION NAVIGATION ===== */

if (event === "lp-notification-open") {

  if (success && response.navigation) {

    try {

      if (!navigateNotification(
        response.navigation
      )) {

        state.error =
          "Unable to open this post.";

      }

    } catch (navigationError) {

      console.error(
        "[NOTIFICATION NAVIGATION]",
        navigationError
      );

      state.error =
        "Unable to open this post.";

    }

  } else {

    state.error =
      "This post is no longer available.";

    scheduleRefresh(2000);

  }

  renderList();

  if (state.pendingRefresh) {

    state.pendingRefresh = false;

    scheduleRefresh(250);

  }

  return;

}


if (!success) {

          if (dialog.open) {

            state.error =
              "Unable to sync. Reconnecting...";

          }

          // Chỉ retry thao tác đọc danh sách.
          // Không tự động gửi lại mutation.

          scheduleRetry();

        }

        renderList();

        if (state.pendingRefresh) {

          state.pendingRefresh = false;

          scheduleRefresh(250);

        }

      }

    );

  }


  /* ==========================================
     REQUEST / REALTIME DEBOUNCE
  ========================================== */

  function requestNotifications() {

    sendRequest(
      "lp-notification-request",
      {}
    );

  }


  function scheduleRefresh(delay = 250) {

    clearTimeout(state.refreshTimer);

    state.refreshTimer = setTimeout(() => {

      requestNotifications();

    }, delay);

  }


  /* ==========================================
     OPEN / CLOSE NOTIFICATION CENTER
  ========================================== */

  bell.addEventListener("click", () => {

    if (!sameAccount()) return;

    if (!dialog.open) {

      dialog.showModal();

    }

    state.retries = 0;

    state.error = "";

    state.filter = "all";

    renderList();

    requestNotifications();

  });


  closeBtn.addEventListener("click", () => {

    dialog.close();

  });


  dialog.addEventListener("click", event => {

    if (event.target !== dialog) return;

    const rect = dialog.getBoundingClientRect();

    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    ) {

      dialog.close();

    }

  });


  /* ==========================================
     FILTER CONTROLS
  ========================================== */

  allBtn.addEventListener("click", () => {

    state.filter = "all";

    renderList();

  });


  unreadBtn.addEventListener("click", () => {

    state.filter = "unread";

    renderList();

  });


  /* ==========================================
     MARK ALL AS READ
  ========================================== */

  readAllBtn.addEventListener("click", () => {

    if (
      state.busy ||
      state.unread === 0
    ) {

      return;

    }

    sendRequest(
      "lp-notification-read-all",
      {}
    );

  });


  /* ==========================================
     RESET CLIENT STATE
  ========================================== */

  function resetState() {

    state.generation++;

    clearTimeout(state.refreshTimer);

    clearTimeout(state.retryTimer);

    state.items = [];

    state.unread = 0;

    state.loaded = false;

    state.busy = false;

    state.pendingRefresh = false;

    state.retries = 0;

    state.error = "";

    renderList();

  }


  /* ==========================================
     REALTIME NOTIFICATION SYNC
  ========================================== */

  socket.on("lp-notification-changed", () => {

    scheduleRefresh(250);

  });


  socket.on("connect", () => {

    state.retries = 0;

    scheduleRefresh(500);

  });


  socket.on("disconnect", () => {

    resetState();

  });


  /* ===== REFRESH AFTER SOCIAL FEED ===== */

  socket.on("lp-init", () => {

    scheduleRefresh(250);

  });


  /* ==========================================
     PAGE LIFECYCLE
  ========================================== */

  window.addEventListener("pageshow", () => {

    if (!sameAccount()) {

      resetState();

      return;

    }

    state.retries = 0;

    scheduleRefresh(250);

  });


  document.addEventListener(
    "visibilitychange",
    () => {

      if (document.visibilityState === "visible") {

        state.retries = 0;

        scheduleRefresh(250);

      }

    }
  );


  window.addEventListener("storage", event => {

    if (
      event.key === "user_profile" ||
      event.key === null
    ) {

      if (!sameAccount()) {

        resetState();

        if (dialog.open) {
          dialog.close();
        }

      }

    }

  });


  /* ==========================================
     INITIAL STARTUP
  ========================================== */

  renderList();

  if (socket.connected) {

    scheduleRefresh(500);

  }

})();