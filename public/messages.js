
/* ==========================================
   LIVESTREAM PRO
   PRIVATE MESSAGES I18N V1.0G
========================================== */

function lspMessagesT(key, fallback, params = {}) {

  const safeFallback = () =>
    String(fallback).replace(
      /\{(\w+)\}/g,
      (_, name) => String(params[name] ?? "")
    );

  try {

    if (typeof window.LSPi18n?.t === "function") {

      return window.LSPi18n.t(
        key,
        params,
        fallback
      );

    }

  } catch {}

  return safeFallback();

}

(function initMessagesLocalization() {

  "use strict";

  const attrs = [
    "placeholder",
    "title",
    "aria-label",
    "alt"
  ];

  const selector = [

    "[data-messages-i18n]",

    ...attrs.map(
      attr => "[data-messages-" + attr + "]"
    )

  ].join(",");

  function updateElement(el) {

    const key =
      el.getAttribute("data-messages-i18n");

    if (key) {

      const value = lspMessagesT(
        key,
        el.textContent
      );

      if (el.textContent !== value) {

        el.textContent = value;

      }

    }

    for (const attribute of attrs) {

      const attrKey = el.getAttribute(
        "data-messages-" + attribute
      );

      if (!attrKey) continue;

      const value = lspMessagesT(
        attrKey,
        el.getAttribute(attribute) || ""
      );

      if (el.getAttribute(attribute) !== value) {

        el.setAttribute(attribute, value);

      }

    }

  }

  function translate(root) {

    if (!root) return;

    if (
      root instanceof Element &&
      root.matches(selector)
    ) {

      updateElement(root);

    }

    root.querySelectorAll?.(selector)
      .forEach(updateElement);

  }

  function refresh() {

    translate(document);

    const input =
      document.getElementById("msgInput");

    if (
      input &&
      !input.disabled
    ) {

      input.placeholder = lspMessagesT(
        "messages.v10g.messagePlaceholder",
        "Message..."
      );

    }

    const title =
      document.getElementById("chatTitle");

    const modal =
      document.getElementById("chatModal");

    /*
     * Only localize the initial title.
     * Never replace the actual conversation name.
     */

    if (
      title &&
      modal?.classList.contains("hidden") &&
      !title.children.length &&
      ["Conversation", "Cuộc trò chuyện"]
        .includes(title.textContent.trim()) &&
      !title.dataset.messagesOpened
    ) {

      title.textContent = lspMessagesT(
        "messages.v10g.conversation",
        "Conversation"
      );

    }

    const ok =
      document.getElementById("sysOk");

    const cancel =
      document.getElementById("sysCancel");

    const sysModal =
      document.getElementById("sysModal");

    if (sysModal?.classList.contains("hidden")) {

      if (ok) {

        ok.textContent = lspMessagesT(
          "messages.v10g.ok",
          "OK"
        );

      }

      if (cancel) {

        cancel.textContent = lspMessagesT(
          "messages.v10g.cancel",
          "Cancel"
        );

      }

    }

  }

  async function start() {

    const engine = window.LSPi18n;

    if (!engine) return;

    await engine.init();

    refresh();

    const observer = new MutationObserver(records => {

      for (const record of records) {

        for (const node of record.addedNodes) {

          if (
            node.nodeType === Node.ELEMENT_NODE
          ) {

            translate(node);

          }

        }

      }

    });

    observer.observe(document.body, {

      subtree: true,

      childList: true

    });

    window.addEventListener(
      "lsp:language-changed",
      refresh
    );

    window.addEventListener(
      "lsp:account-context-changed",
      refresh
    );

    window.addEventListener(
      "pageshow",
      refresh
    );

  }

  if (document.readyState === "loading") {

    document.addEventListener(
      "DOMContentLoaded",
      () => start().catch(console.error),
      { once: true }
    );

  } else {

    start().catch(console.error);

  }

})();

const socket = window.socket || io();

const auth = JSON.parse(localStorage.getItem("user_profile") || "{}");
const sysModal = document.getElementById("sysModal");
const sysText = document.getElementById("sysText");
const sysOk = document.getElementById("sysOk");
const sysCancel = document.getElementById("sysCancel");




let currentTargetUID = null;
let currentTarget = null;
let allUsers = [];
let onlineSet = new Set();

// ❌ HUỶ UPLOAD
let currentUploadXHR = null;
let currentUploadMsgId = null;

// 🔒 CHỐNG RENDER TRÙNG TIN NHẮN
const renderedMsgIds = new Set();


/* ==========================================
   PRIVATE CHAT V2.1
   MESSAGE INTERACTION STATE
========================================== */

let lspReplyTarget = null;

const lspLikePending = new Map();

const lspRevokePending = new Map();

let lspMessageActionOverlay = null;


const R2_PUBLIC_URL = "https://pub-a6a541cf3a9c4d0aa06613e3d1dc1c60.r2.dev";


function isMyFriend(uid){
  return Array.isArray(auth?.friends) && auth.friends.includes(uid);
}


function isAdmin(){
  return auth?.role === "admin";
}

function canShowUserInList(u){

  if (!u || !u.uid || u.uid === auth.uid) return false;

  // 👑 ADMIN luôn thấy mọi user
  if (isAdmin()) return true;

  // 👑 USER luôn thấy ADMIN
  if (u.role === "admin") return true;

  // 👤 USER thường → chỉ thấy bạn bè
  return isMyFriend(u.uid);
}


function fixMedia(url){
  if (!url) return "";

  // legacy absolute URL
  if (url.startsWith(location.origin + "/avatars/")) {
    return R2_PUBLIC_URL + url.replace(location.origin, "");
  }

  if (url.startsWith("/avatars/")) {
    return R2_PUBLIC_URL + url;
  }

  return url;
}



/* ==========================================
   LSP HARDENING V1.0F.4A
   SAFE CHAT CONTENT
========================================== */

function lspEscapeHTML(value) {

  return String(value ?? "")

    .replace(/&/g, "&amp;")

    .replace(/</g, "&lt;")

    .replace(/>/g, "&gt;")

    .replace(/"/g, "&quot;")

    .replace(/'/g, "&#39;");

}


function lspSafeChatURL(value) {

  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    return "";
  }

  try {

    const url = new URL(
      value,
      location.origin
    );

    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return "";
    }

    return url.href;

  } catch {

    return "";

  }

}


async function loadAllUsers(){
  const res = await fetch("/api/all-users");
  allUsers = await res.json();
  renderUserList();
}

loadAllUsers();



// 🔔 NHẬN YÊU CẦU MỞ CHAT TỪ PUSH (SERVICE WORKER)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", async e => {
    if (e.data?.type === "open-chat" && e.data.fromUid) {
      await openChatByUid(e.data.fromUid);
    }
  });
}




function chatKey(){
  if(!auth?.uid || !currentTargetUID) return null;

  const a = auth.uid;
  const b = currentTargetUID;

  return a < b
    ? "chat_" + a + "_" + b
    : "chat_" + b + "_" + a;
}



function getChatKeyByUID(peer){
  if(!auth?.uid || !peer) return null;
  return auth.uid < peer
    ? "chat_" + auth.uid + "_" + peer
    : "chat_" + peer + "_" + auth.uid;
}



/* ==========================================
   CHAT CLEAR HISTORY PROTECTION V2.0
========================================== */

function getChatClearKey(peer) {

  return "lsp_chat_clear_" +
    JSON.stringify([
      String(auth.uid),
      String(peer)
    ]);

}

function getChatClearTime(peer) {

  return Number(
    localStorage.getItem(
      getChatClearKey(peer)
    ) || 0
  );

}

function isDeletedChatMessage(peer, time, msgId) {

  const clearTime = getChatClearTime(peer);

  if (!clearTime) return false;

  const messageTime = Number(
    time || String(msgId || "").split("_")[0]
  );

  return (
    !Number.isFinite(messageTime) ||
    messageTime <= clearTime
  );

}


/* ==========================================
   PRIVATE CHAT V2.1C.2
   CLIENT REACTION REVISION ENGINE
========================================== */



/* ==========================================
   PRIVATE CHAT V2.1C.3C
   EARLY REACTION BUFFER
========================================== */

const LSP_EARLY_REACTION_MAX = 500;

const LSP_EARLY_REACTION_TTL = 120000;

const lspEarlyReactionBuffer = new Map();

/* ==========================================
   PRIVATE CHAT V2.1C.3D
   EARLY REVOCATION BUFFER
========================================== */

const LSP_EARLY_REVOKE_MAX = 500;

const LSP_EARLY_REVOKE_TTL = 600000;

const lspEarlyRevocationBuffer = new Map();


function lspBufferEarlyRevocation(
  msgId,
  fromUid,
  toUid
) {

  if (
    !auth?.uid ||
    !msgId ||
    typeof fromUid !== "string" ||
    typeof toUid !== "string" ||
    fromUid === toUid ||
    (
      auth.uid !== fromUid &&
      auth.uid !== toUid
    )
  ) {

    return false;

  }

  const now = Date.now();

  for (const [key, expiresAt] of
    lspEarlyRevocationBuffer) {

    if (now >= expiresAt) {

      lspEarlyRevocationBuffer.delete(key);

    }

  }

  const key = lspEarlyReactionKey(

    fromUid,

    toUid,

    msgId

  );


  /* REMOVE OBSOLETE EARLY REACTION */

  lspEarlyReactionBuffer.delete(key);


  if (

    !lspEarlyRevocationBuffer.has(key) &&

    lspEarlyRevocationBuffer.size >=
      LSP_EARLY_REVOKE_MAX

  ) {

    const oldest =
      lspEarlyRevocationBuffer.keys().next().value;

    lspEarlyRevocationBuffer.delete(oldest);

  }

  lspEarlyRevocationBuffer.set(

    key,

    now + LSP_EARLY_REVOKE_TTL

  );

  return true;

}


function lspConsumeEarlyRevocation(message) {

  if (!message?.id || !auth?.uid) {

    return false;

  }

  const key = lspEarlyReactionKey(

    message.from,

    message.to,

    message.id

  );

  const expiresAt =
    lspEarlyRevocationBuffer.get(key);

  if (!expiresAt) {

    return false;

  }

  if (Date.now() >= expiresAt) {

    lspEarlyRevocationBuffer.delete(key);

    return false;

  }

  message.text = "__REVOKED__";

  message.revoked = true;

  message.likes = [];

  message.replyTo = null;

  lspEarlyReactionBuffer.delete(key);

  return true;

}


function lspEarlyReactionKey(
  from,
  to,
  msgId
) {

  return JSON.stringify([
    auth?.uid,
    from,
    to,
    msgId
  ]);

}


function lspCleanupEarlyReactions() {

  const now = Date.now();

  for (const [key, entry] of
    lspEarlyReactionBuffer) {

    if (now >= entry.expiresAt) {

      lspEarlyReactionBuffer.delete(key);

    }

  }

}


function lspBufferEarlyReaction(data) {

  if (
    !auth?.uid ||
    !data?.msgId ||
    !Array.isArray(data.likes) ||
    typeof data.fromUid !== "string" ||
    typeof data.toUid !== "string" ||
    data.fromUid === data.toUid ||
    (
      data.fromUid !== auth.uid &&
      data.toUid !== auth.uid
    )
  ) {

    return;

  }

  lspCleanupEarlyReactions();

  const key = lspEarlyReactionKey(

    data.fromUid,

    data.toUid,

    data.msgId

  );


    /* REVOCATION ALWAYS WINS */

  const revokedUntil =
    lspEarlyRevocationBuffer.get(key);

  if (
    revokedUntil &&
    Date.now() < revokedUntil
  ) {

    return;

  }


  const previous =
    lspEarlyReactionBuffer.get(key);

  const version = lspChatLikesVersion(
    data.likesVersion
  );

  if (
    previous &&
    previous.likesVersion >= version
  ) {

    return;

  }

  if (
    !previous &&
    lspEarlyReactionBuffer.size >=
      LSP_EARLY_REACTION_MAX
  ) {

    const oldest =
      lspEarlyReactionBuffer.keys().next().value;

    lspEarlyReactionBuffer.delete(oldest);

  }

  lspEarlyReactionBuffer.set(key, {

    likesVersion: version,

    likes: [...new Set(

      data.likes.filter(uid =>

        uid === data.fromUid ||
        uid === data.toUid

      )

    )].sort(),

    expiresAt:

      Date.now() + LSP_EARLY_REACTION_TTL

  });

}


function lspConsumeEarlyReaction(message) {

  if (!message?.id || !auth?.uid) {

    return false;

  }

  const key = lspEarlyReactionKey(

    message.from,

    message.to,

    message.id

  );

  const entry =
    lspEarlyReactionBuffer.get(key);

  if (!entry) {

    return false;

  }

  lspEarlyReactionBuffer.delete(key);

  if (Date.now() >= entry.expiresAt) {

    return false;

  }

  if (
    message.revoked ||
    message.text === "__REVOKED__"
  ) {

    return false;

  }

  return lspMergeChatLikes(
    message,
    entry
  );

}


function lspChatLikesVersion(value) {

  return (

    Number.isSafeInteger(value) &&

    value >= 0

  ) ? value : 0;

}


function lspMergeChatLikes(message, incoming) {

  if (
    !message ||
    !incoming ||
    !Array.isArray(incoming.likes)
  ) {

    return false;

  }


  /* REVOKED MESSAGE IS TERMINAL */

  if (

    message.revoked ||

    message.text === "__REVOKED__"

  ) {

    return false;

  }


  const currentVersion =

    lspChatLikesVersion(
      message.likesVersion
    );


  const incomingVersion =

    lspChatLikesVersion(
      incoming.likesVersion
    );


  /* REJECT STALE SERVER STATE */

  if (
    incomingVersion < currentVersion
  ) {

    return false;

  }


  const nextLikes = [...new Set(

    incoming.likes.filter(uid =>

      uid === message.from ||

      uid === message.to

    )

  )].sort();


  const currentLikes =

    Array.isArray(message.likes)

      ? [...new Set(message.likes)].sort()

      : [];


  const sameLikes =

    currentLikes.length === nextLikes.length &&

    currentLikes.every((value, index) =>

      value === nextLikes[index]

    );


  /* REJECT CONFLICTING VERSIONED SNAPSHOT */

  if (

    currentVersion > 0 &&

    incomingVersion === currentVersion &&

    !sameLikes

  ) {

    return false;

  }


  /* DUPLICATE UPDATE */

  if (

    Array.isArray(message.likes) &&

    sameLikes &&

    currentVersion === incomingVersion

  ) {

    return false;

  }


  message.likes = nextLikes;

  message.likesVersion = incomingVersion;

  return true;

}



/* ==========================================
   PRIVATE CHAT V2.1H
   CHRONOLOGICAL MESSAGE ORDER ENGINE
========================================== */

function lspChatMessageTimestamp(message) {

  const time = Number(message?.time);

  if (
    Number.isFinite(time) &&
    time > 0
  ) {

    return time;

  }

  /* FALLBACK TO MESSAGE ID TIMESTAMP */

  const idTime = Number(
    String(message?.id || "").split("_")[0]
  );

  if (
    Number.isFinite(idTime) &&
    idTime > 0
  ) {

    return idTime;

  }

  return 0;

}


function lspSortChatMessages(messages) {

  if (!Array.isArray(messages)) {

    return [];

  }

  return messages.sort((a, b) => {

    const timeA =
      lspChatMessageTimestamp(a);

    const timeB =
      lspChatMessageTimestamp(b);

    return timeA - timeB;

  });

}




function saveChat(msg) {

  if (!msg?.id || !msg.peer) return;

  // Không lưu lại tin nhắn đã xóa
  if (
    isDeletedChatMessage(
      msg.peer,
      msg.time,
      msg.id
    )
  ) {
    return;
  }

  const key = getChatKeyByUID(msg.peer);

  if (!key) return;

  const arr = JSON.parse(
    localStorage.getItem(key) || "[]"
  );

  /* CONVERSATION SCOPED MESSAGE IDENTITY */

  const exist = arr.find(m =>

    m.id === msg.id &&

    m.from === msg.from &&

    m.to === msg.to

  );


  /* APPLY EARLY REVOCATION BEFORE MERGE */

  lspConsumeEarlyRevocation(msg);

/* ==========================================
   LSP SERVER HARDENING V1.0C.5
   CLIENT INBOX STATE MERGE
========================================== */

if (exist) {

  let changed = false;

  /* PRIVATE CHAT V2.1C.2 - REVISION MERGE */

  if (lspMergeChatLikes(exist, msg)) {

    changed = true;

  }

  if (
    Object.prototype.hasOwnProperty.call(
      msg,
      "replyTo"
    ) &&
    !exist.revoked
  ) {

    exist.replyTo = msg.replyTo || null;

    changed = true;

  }


  if (
    msg.revoked ||
    msg.text === "__REVOKED__"
  ) {

    exist.text = "__REVOKED__";

exist.revoked = true;

exist.likes = [];

exist.replyTo = null;

changed = true;

  }


  if (
    msg.seen === true &&
    exist.seen !== true
  ) {

    exist.seen = true;

    changed = true;

  }


  if (changed) {

    localStorage.setItem(
      key,
      JSON.stringify(arr)
    );

  }

  return;

}

  /* NORMALIZE NEW MESSAGE METADATA */

  msg.likesVersion = lspChatLikesVersion(
    msg.likesVersion
  );

  if (
    msg.revoked ||
    msg.text === "__REVOKED__"
  ) {

    msg.revoked = true;

    msg.text = "__REVOKED__";

    msg.likes = [];

    msg.replyTo = null;

  } else {

    msg.likes = [...new Set(

      Array.isArray(msg.likes)

        ? msg.likes.filter(uid =>

            uid === msg.from ||
            uid === msg.to

          )

        : []

    )].sort();

  }

  /* APPLY EARLY REALTIME REACTION */

  if (!lspConsumeEarlyRevocation(msg)) {

    lspConsumeEarlyReaction(msg);

  }

  arr.push(msg);

  /* PRIVATE CHAT V2.1H - ORDER PROTECTION */

  lspSortChatMessages(arr);

  localStorage.setItem(
    key,
    JSON.stringify(arr)
  );

}

// 🔄 SYNC INBOX TỪ SERVER (CHỐNG MẤT TIN)
async function syncInboxFromServer() {
  if (!auth?.uid) return;

  const res = await fetch("/api/inbox", {
    headers: { "x-uid": auth.uid }
  });

  if (!res.ok) {

    throw new Error(
      "INBOX_HTTP_ERROR_" + res.status
    );

  }

  const data = await res.json();

  if (
    !data.ok ||
    !Array.isArray(data.list)
  ) {

    throw new Error(
      "INBOX_INVALID_RESPONSE"
    );

  }

  data.list.forEach(m => {
    if (!m.id || !m.from || !m.to) return;

    const peer = m.from === auth.uid ? m.to : m.from;

saveChat({
  id: m.id,
  from: m.from,
  to: m.to,
  text: m.text,
  time: m.time,
  peer,

  seen:
    m.seen === true ||
    m.from === auth.uid,

  revoked:
    m.revoked === true ||
    m.text === "__REVOKED__",

   likes:
     Array.isArray(m.likes)
       ? m.likes
       : [],

   likesVersion:
     lspChatLikesVersion(m.likesVersion),

   replyTo:
     m.replyTo || null
});
  });
}




function loadChat(){
  renderedMsgIds.clear(); // 🔥 reset chống trùng khi đổi chat

  const key = chatKey();
  if(!key) return;

let arr = JSON.parse(
  localStorage.getItem(key) || "[]"
);

// Không hiển thị tin nhắn đã xóa
arr = arr.filter(m => {

  return !isDeletedChatMessage(
    currentTargetUID,
    m.time,
    m.id
  );

});

// 🔥 DEDUPE THEO msgId (CỰC KỲ QUAN TRỌNG)
const map = new Map();
arr.forEach(m => {
  if (!m?.id) return;

  // ưu tiên bản revoked
  if (!map.has(m.id) || m.revoked) {
    map.set(m.id, m);
  }
});

arr = [...map.values()];

/* ==========================================
   PRIVATE CHAT V2.1H
   REPAIR EXISTING MESSAGE ORDER
========================================== */

arr = lspSortChatMessages(arr);

/* SAVE DEDUPLICATED AND SORTED HISTORY */

localStorage.setItem(
  key,
  JSON.stringify(arr)
);

chatBox.innerHTML = "";

arr.forEach(m => {
  const isMe = m.from === auth.uid;
  const text = m.revoked ? "__REVOKED__" : m.text;

pushMsg(
  isMe ? "You" : currentTarget.name,
  text,
  isMe,
  m.id,
  "",
  isMe ? auth.avatar : currentTarget.avatar,
  m.time
);


});

}





function showModal(text, okText=lspMessagesT("messages.v10g.ok", "OK"), cancelText=null){
  return new Promise(resolve=>{
    sysText.textContent = text;
    sysOk.textContent = okText;
    sysCancel.style.display = cancelText ? "block" : "none";
    sysCancel.textContent = cancelText || "";

    sysModal.classList.remove("hidden");

    sysOk.onclick = () => {
      sysModal.classList.add("hidden");
      resolve(true);
    };
    sysCancel.onclick = () => {
      sysModal.classList.add("hidden");
      resolve(false);
    };
  });
}




/* ==========================================
   PRIVATE CHAT V2.1A
   RECONNECT INBOX RECOVERY
========================================== */

let lspChatRecoveryTimer = null;

let lspChatRecoveryGeneration = 0;

socket.on("disconnect", () => {

  lspChatRecoveryGeneration++;

  clearTimeout(lspChatRecoveryTimer);

  lspChatRecoveryTimer = null;

  lspLikePending.clear();

  lspRevokePending.clear();

});

socket.on("connect", () => {

  offlineHandled = false;

  if (auth?.uid && socket !== window.socket) {

    socket.emit("auth-login", {
      uid: auth.uid
    });

  }

  clearTimeout(lspChatRecoveryTimer);

  const generation =
    ++lspChatRecoveryGeneration;

  lspChatRecoveryTimer = setTimeout(
    async () => {

      lspChatRecoveryTimer = null;

      if (
        !socket.connected ||
        !auth?.uid ||
        generation !== lspChatRecoveryGeneration
      ) {
        return;
      }

      try {

        await syncInboxFromServer();

        if (
          !socket.connected ||
          generation !== lspChatRecoveryGeneration
        ) {
          return;
        }

        if (
          !currentTargetUID ||
          chatModal.classList.contains("hidden")
        ) {

          renderUserList();

          return;

        }

        const distanceFromBottom =

          chatBox.scrollHeight -

          chatBox.scrollTop -

          chatBox.clientHeight;

        const nearBottom =
          distanceFromBottom < 100;

        const previousScrollTop =
          chatBox.scrollTop;

        lspCloseMessageActions();

        loadChat();

        if (nearBottom) {

          scrollChatToBottom(false);

        } else {

          chatBox.scrollTop =
            previousScrollTop;

        }

        renderUserList();

        console.info(
          "[PRIVATE CHAT] Reconnect recovery completed"
        );

      } catch (error) {

        console.warn(
          "[PRIVATE CHAT] Reconnect recovery failed",
          error
        );

      }

    },
    1000
  );

});





const userList = document.getElementById("userList");
const chatBox = document.getElementById("chatBox");
const chatTitle = document.getElementById("chatTitle");
// 🔽 NÚT KÉO XUỐNG CUỐI CHAT
const btnScrollBottom = document.getElementById("btnScrollBottom");

// bấm nút → về cuối
btnScrollBottom.onclick = () => {
  scrollChatToBottom(true);
  btnScrollBottom.classList.add("hidden");
};

// theo dõi scroll để hiện / ẩn nút
chatBox.addEventListener("scroll", () => {
  const nearBottom =
    chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 80;

  if (nearBottom) {
    btnScrollBottom.classList.add("hidden");
  } else {
    btnScrollBottom.classList.remove("hidden");
  }
});


socket.on("active-users", ({ online }) => {
  onlineSet = new Set(online || []);
  if (allUsers.length) {
    renderUserList();
  }
});

// 💸 THÔNG BÁO USER ĐÃ CHUYỂN KHOẢN (CHO ĐẠI LÝ)
socket.on("topup-user-waiting", ({ fromUid, time }) => {
  if (!fromUid) return;

  // 🔔 toast realtime
showToast(
  lspMessagesT("messages.v10g.transferNotice", "💸 {uid} has sent a transfer. Please verify it.", { uid: fromUid }),
  "success",
  6000
);

  // 🔴 hiện chấm đỏ inbox
  if (typeof showInboxDot === "function") {
    showInboxDot(1);
  }

  // 📥 thêm system message vào khung chat (nếu đang mở)
  const box = document.getElementById("chatBox");
  if (box) {
    const div = document.createElement("div");
    div.className = "chat-system";
    div.textContent = lspMessagesT("messages.v10g.transferSystem", "💸 {uid} has sent a transfer", { uid: fromUid });
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  // 👉 (tuỳ chọn) mở chat user luôn
  // openChatByUid(fromUid);
});




/* ==========================================
   PRIVATE CHAT V2.1
   SEND TEXT WITH REPLY SUPPORT
========================================== */

document.getElementById("sendBtn").onclick = () => {

  if (currentUploadXHR) return;

  const input = document.getElementById(
    "msgInput"
  );

  const txt = input.value.trim();

  if (!txt || !currentTarget) return;

  const peer = currentTargetUID;

  const msgId =

    Date.now() + "_" +

    Math.random().toString(36).slice(2);

  const replyTo =

    lspReplyTarget?.peer === peer

      ? lspReplyTarget.id

      : null;

  if (replyTo) {

    const original = lspFindChatMessage(
      peer,
      replyTo
    );

    if (
      !original ||
      original.revoked ||
      original.text === "__REVOKED__"
    ) {

      lspCancelChatReply();

      showToast(
        lspMessagesT("messages.v10g.originalUnavailableNotice", "Original message is unavailable."),
        "error"
      );

      return;

    }

    if (!socket.connected) {

      showToast(
        lspMessagesT("messages.v10g.connectionUnavailable", "Connection unavailable."),
        "error"
      );

      return;

    }

  }

  const time = Date.now();

  /* SAVE BEFORE RENDER */

  saveChat({

    id: msgId,

    from: auth.uid,

    to: peer,

    text: txt,

    time,

    peer,

    seen: true,

    likes: [],

    replyTo

  });

  pushMsg(

    "You",

    txt,

    true,

    msgId,

    "⏳",

    auth.avatar,

    time

  );

  /* SEND TO SERVER */

  socket.emit("private-message", {

    to: peer,

    text: txt,

    msgId,

    replyTo

  });

  lspCancelChatReply();

  input.value = "";

  input.style.height = "42px";

  input.dispatchEvent(
    new Event("input")
  );

  input.focus({
    preventScroll: true
  });

};



/* ==========================================
   LSP HARDENING V1.0F.4A
   REALTIME INBOX CONSISTENCY
========================================== */

socket.on("private-message", ({
  from,
  text,
  msgId,
  time,
  likes,
  likesVersion,
  replyTo
} = {}) => {

  const peer = from?.uid;

  if (
    !auth?.uid ||
    typeof peer !== "string" ||
    !msgId
  ) {
    return;
  }

  if (
    isDeletedChatMessage(
      peer,
      time,
      msgId
    )
  ) {
    return;
  }

  const isCurrent =

    !chatModal.classList.contains("hidden") &&

    String(currentTargetUID) === peer;


  /* ALWAYS PERSIST INCOMING MESSAGE */

saveChat({

  id: msgId,

  from: peer,

  to: auth.uid,

  text,

  time: time ?? Date.now(),

  peer,

  seen: isCurrent,

   likes:
     Array.isArray(likes)
       ? likes
       : [],

   likesVersion:
     lspChatLikesVersion(likesVersion),

   replyTo:
     replyTo || null

});


  /* CURRENT CONVERSATION */

  if (isCurrent) {

    pushMsg(

      from.name,

      text,

      false,

      msgId,

      "",

      from.avatar,

      time

    );

    socket.emit("msg-seen", {
      to: peer,
      msgId
    });

    return;

  }


  /* OTHER CONVERSATIONS */

  showInboxDot(1);

  showMessageToast({

    name: from.name,

    text,

    avatar: from.avatar,

    uid: peer

  });

  renderUserList();

});



/* PRIVATE CHAT V2.1 - REPLY REJECTION */

socket.on(
  "chat-reply-error",
  ({ msgId } = {}) => {

    if (!msgId) return;

    for (const peer of allUsers.map(u => u.uid)) {

      const key = getChatKeyByUID(peer);

      if (!key) continue;

      const list = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      const index = list.findIndex(m =>

        m.id === msgId &&

        m.from === auth.uid &&

        m.to === peer

      );

      if (index === -1) continue;

      const failed = list[index];

      list.splice(index, 1);

      localStorage.setItem(
        key,
        JSON.stringify(list)
      );

      if (peer === currentTargetUID) {

        lspFindMessageElement(
          msgId
        )?.remove();

        renderedMsgIds.delete(msgId);

        const input = document.getElementById(
          "msgInput"
        );

        if (!input.value.trim()) {

          input.value = failed.text || "";

          input.dispatchEvent(
            new Event("input")
          );

        }

      }

      break;

    }

    showToast(
      lspMessagesT("messages.v10g.replyUnavailable", "Unable to reply. Original message is unavailable."),
      "error"
    );

  }
);


socket.on("msg-status", ({ msgId, status }) => {
  const el = document.querySelector(`[data-msg-id="${msgId}"] .msg-status`);
  if(!el) return;

  if(status === "delivered") el.textContent = "✓";
  if(status === "seen") el.textContent = "👁";
});



/* ==========================================
   LIVESTREAM PRO PRIVATE CHAT V2.1
   MESSAGE INTERACTION ENGINE
========================================== */

function lspFindChatMessage(peer, msgId) {

  const key = getChatKeyByUID(peer);

  if (!key || !msgId) return null;

  const list = JSON.parse(
    localStorage.getItem(key) || "[]"
  );

  return list.find(m =>

    String(m.id) === String(msgId) &&

    (
      (m.from === auth.uid && m.to === peer) ||
      (m.from === peer && m.to === auth.uid)
    )

  ) || null;

}


/* MESSAGE PREVIEW */

function lspChatMessagePreview(text) {

  const value = String(text || "");

  if (value === "__REVOKED__") {
    return lspMessagesT("messages.v10g.unsent", "This message was unsent");
  }

  if (value.startsWith("/img ")) {
    return lspMessagesT("messages.v10g.photoPreview", "📷 Photo");
  }

  if (value.startsWith("/video ")) {
    return lspMessagesT("messages.v10g.videoPreview", "🎬 Video");
  }

  if (value.startsWith("/album ")) {
    return lspMessagesT("messages.v10g.albumPreview", "🖼 Photo album");
  }

  if (value.startsWith("/location ")) {
    return lspMessagesT("messages.v10g.locationPreview", "📍 Location");
  }

  return value.slice(0, 180);

}


/* FIND MESSAGE ELEMENT */

function lspFindMessageElement(msgId) {

  return Array.from(

    chatBox.querySelectorAll(
      ".chat-line[data-msg-id]"
    )

  ).find(el =>

    el.dataset.msgId === String(msgId)

  ) || null;

}


/* CLOSE MESSAGE ACTION MENU */

function lspCloseMessageActions() {

  lspMessageActionOverlay?.remove();

  lspMessageActionOverlay = null;

}


/* CANCEL REPLY */

function lspCancelChatReply() {

  lspReplyTarget = null;

  document.getElementById(
    "lspChatReplyBar"
  ).classList.add("hidden");

  document.getElementById(
    "lspChatReplyName"
  ).textContent = "";

  document.getElementById(
    "lspChatReplyText"
  ).textContent = "";

}


/* START REPLY */

function lspStartChatReply(peer, msgId) {

  if (peer !== currentTargetUID) return;

  const message = lspFindChatMessage(
    peer,
    msgId
  );

  if (
    !message ||
    message.revoked ||
    message.text === "__REVOKED__"
  ) {
    return;
  }

  lspCloseMessageActions();

  lspReplyTarget = {
    peer,
    id: message.id
  };

  const name =
    message.from === auth.uid
      ? lspMessagesT("messages.v10g.you", "You")
      : currentTarget?.name || lspMessagesT("messages.v10g.friend", "Friend");

  document.getElementById(
    "lspChatReplyName"
  ).textContent = lspMessagesT("messages.v10g.replyingTo", "Replying to {name}", { name });

  document.getElementById(
    "lspChatReplyText"
  ).textContent = lspChatMessagePreview(
    message.text
  );

  document.getElementById(
    "lspChatReplyBar"
  ).classList.remove("hidden");

  document.getElementById(
    "msgInput"
  ).focus({
    preventScroll: true
  });

}


/* CANCEL REPLY BUTTON */

document.getElementById(
  "lspChatReplyCancel"
).addEventListener(
  "click",
  lspCancelChatReply
);


/* JUMP TO ORIGINAL MESSAGE */

function lspJumpToMessage(msgId) {

  const el = lspFindMessageElement(msgId);

  if (!el) {

    showToast(
      lspMessagesT("messages.v10g.originalUnavailableNotice", "Original message is unavailable."),
      "error"
    );

    return;

  }

  el.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  el.classList.remove(
    "lsp-message-highlight"
  );

  void el.offsetWidth;

  el.classList.add(
    "lsp-message-highlight"
  );

  setTimeout(() => {

    el.classList.remove(
      "lsp-message-highlight"
    );

  }, 1600);

}


/* RENDER REPLY QUOTE */

function lspRenderMessageQuote(
  row,
  peer,
  replyTo
) {

  row.querySelector(
    ".lsp-message-quote"
  )?.remove();

  if (!replyTo) return;

  const original = lspFindChatMessage(
    peer,
    replyTo
  );

  const quote = document.createElement(
    "button"
  );

  quote.type = "button";

  quote.className = "lsp-message-quote";

  quote.dataset.replyTo = String(replyTo);

  const name = document.createElement(
    "span"
  );

  name.className = "lsp-quote-name";

  name.textContent = original

    ? original.from === auth.uid

      ? lspMessagesT("messages.v10g.you", "You")

      : currentTarget?.name || lspMessagesT("messages.v10g.friend", "Friend")

    : lspMessagesT("messages.v10g.originalMessage", "Original message");

  const content = document.createElement(
    "span"
  );

  content.className = "lsp-quote-text";

  content.textContent = original

    ? lspChatMessagePreview(
        original.text
      )

    : lspMessagesT("messages.v10g.originalUnavailable", "Original message is unavailable");

  quote.append(name, content);

  quote.addEventListener("click", e => {

    e.stopPropagation();

    lspJumpToMessage(replyTo);

  });

  row.prepend(quote);

}


/* RENDER HEART BADGE */

/* ==========================================
   PRIVATE CHAT V2.1E
   FLOATING HEART RENDER ENGINE
========================================== */

function lspRenderMessageHeart(
  row,
  peer,
  msgId,
  likes
) {

  /* REMOVE PREVIOUS BADGE */

  row.querySelector(
    ".lsp-message-heart"
  )?.remove();

  row.querySelectorAll(
    ".lsp-heart-anchor"
  ).forEach(element => {

    element.classList.remove(
      "lsp-heart-anchor"
    );

  });

  row.classList.remove(
    "lsp-has-heart"
  );

  /* PRIVATE CHAT V2.1G - QUICK LIKE */

  if (
    !Array.isArray(likes) ||
    row.querySelector(".msg-revoked")
  ) {

    return;

  }

  const isQuickLike =
    likes.length === 0 &&
    row.classList.contains(
      "lsp-quick-like-target"
    );

  if (!likes.length && !isQuickLike) {

    return;

  }
  /* FIND ORIGINAL MESSAGE CONTENT */

  const bubble = row.querySelector(
    ".bubble-text"
  );

  const anchor = bubble

    ? bubble.parentElement

    : row.querySelector(
        ".chat-media, " +
        ".chat-album, " +
        ".chat-location"
      );

  if (!anchor) {

    return;

  }

  /* ENABLE FLOATING POSITION */

  anchor.classList.add(
    "lsp-heart-anchor"
  );

  row.classList.add(
    "lsp-has-heart"
  );

  /* CREATE COMPACT HEART */

  const badge = document.createElement(
    "button"
  );

  badge.type = "button";

  badge.className =
    "lsp-message-heart";

      /* QUICK LIKE VISUAL STATE */

  badge.classList.toggle(
    "is-quick-like",
    isQuickLike
  );


  const isLiked =
    likes.includes(auth.uid);

  badge.classList.toggle(
    "is-liked",
    isLiked
  );

  /* PREMIUM HEART ICON */

  badge.innerHTML = `
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="
        M12 21
        L10.55 19.68
        C5.4 15
        2 11.92
        2 8.15
        C2 5.07
        4.42 2.65
        7.5 2.65
        C9.24 2.65
        10.91 3.46
        12 4.74
        C13.09 3.46
        14.76 2.65
        16.5 2.65
        C19.58 2.65
        22 5.07
        22 8.15
        C22 11.92
        18.6 15
        13.45 19.69
        Z
      "/>
    </svg>
  `;

  /* SHOW COUNT ONLY WHEN BOTH USERS LIKE */

  if (likes.length > 1) {

    const count = document.createElement(
      "span"
    );

    count.className =
      "lsp-heart-count";

    count.textContent =
      String(likes.length);

    badge.appendChild(count);

  }

  /* ACCESSIBILITY */

  badge.setAttribute(
    "aria-label",

    isLiked
      ? lspMessagesT("messages.v10g.removeLike", "Remove like")
      : lspMessagesT("messages.v10g.like", "Like message")
  );

  badge.setAttribute(
    "aria-pressed",
    String(isLiked)
  );

  /* KEEP EXISTING REACTION ENGINE */

  badge.addEventListener(
    "click",
    e => {

      e.stopPropagation();

      lspToggleMessageLike(
        peer,
        msgId
      );

    }
  );

  /* ATTACH HEART TO MESSAGE */

  anchor.appendChild(badge);

}


/* ==========================================
   PRIVATE CHAT V2.1G
   LATEST MESSAGE QUICK LIKE ENGINE
========================================== */

function lspRefreshQuickLikeTargets() {

  if (!currentTargetUID) return;

  const peer = currentTargetUID;

  const rows = Array.from(
    chatBox.querySelectorAll(
      ".chat-line[data-msg-id]"
    )
  );

  const previousTargets = rows.filter(row =>

    row.classList.contains(
      "lsp-quick-like-target"
    )

  );

  const nextTargets = new Set();

  /* FIND LATEST VALID MESSAGE ON EACH SIDE */

  for (const side of ["me", "other"]) {

    for (let i = rows.length - 1; i >= 0; i--) {

      const row = rows[i];

      if (
        !row.classList.contains(side) ||
        !row.dataset.msgId ||
        row.querySelector(".msg-revoked") ||
        row.querySelector(".upload-ring")
      ) {

        continue;

      }

      const content = row.querySelector(
        ".bubble-text, " +
        ".chat-media, " +
        ".chat-album, " +
        ".chat-location"
      );

      if (!content) continue;

      const message = lspFindChatMessage(
        peer,
        row.dataset.msgId
      );

      if (
        !message ||
        message.revoked ||
        message.text === "__REVOKED__"
      ) {

        continue;

      }

      nextTargets.add(row);

      break;

    }

  }

  /* UPDATE ONLY AFFECTED MESSAGES */

  const affectedRows = new Set([
    ...previousTargets,
    ...nextTargets
  ]);

  for (const row of affectedRows) {

    const shouldShow =
      nextTargets.has(row);

    const wasTarget =
      row.classList.contains(
        "lsp-quick-like-target"
      );

    if (wasTarget === shouldShow) {

      continue;

    }

    row.classList.toggle(
      "lsp-quick-like-target",
      shouldShow
    );

    const message = lspFindChatMessage(
      peer,
      row.dataset.msgId
    );

    lspRenderMessageHeart(

      row,

      peer,

      row.dataset.msgId,

      Array.isArray(message?.likes)
        ? message.likes
        : []

    );

  }

}


/* APPLY SERVER LIKE UPDATE */

function lspApplyMessageLike(data) {

  if (
    !data ||
    !Array.isArray(data.likes) ||
    !data.msgId
  ) {
    return;
  }

  if (
    data.fromUid !== auth.uid &&
    data.toUid !== auth.uid
  ) {
    return;
  }

  const peer =

    data.fromUid === auth.uid

      ? data.toUid

      : data.fromUid;

  const key = getChatKeyByUID(peer);

  if (!key) return;

  const list = JSON.parse(
    localStorage.getItem(key) || "[]"
  );

  const message = list.find(m =>

    m.id === data.msgId &&

    m.from === data.fromUid &&

    m.to === data.toUid

  );

  /* BUFFER REACTION BEFORE MESSAGE ARRIVAL */

  if (!message) {

    lspBufferEarlyReaction(data);

    return;

  }

  /* REVOCATION ALWAYS WINS */

  if (
    message.revoked ||
    message.text === "__REVOKED__"
  ) {

    return;

  }

  /* ==========================================
     PRIVATE CHAT V2.1C.2
     STALE REACTION UPDATE PROTECTION
  ========================================== */

  const changed = lspMergeChatLikes(
    message,
    data
  );

  if (!changed) {

    return;

  }

  localStorage.setItem(
    key,
    JSON.stringify(list)
  );

  if (peer !== currentTargetUID) {
    return;
  }

  const row = lspFindMessageElement(
    data.msgId
  );

  if (row) {

    lspRenderMessageHeart(
      row,
      peer,
      data.msgId,
      message.likes
    );

  }

}


/* REALTIME LIKE LISTENER */

socket.on(
  "chat-message-like-update",
  lspApplyMessageLike
);


/* TOGGLE HEART */

function lspToggleMessageLike(peer, msgId) {

  if (peer !== currentTargetUID) return;

  const message = lspFindChatMessage(
    peer,
    msgId
  );

  if (
    !message ||
    message.revoked ||
    message.text === "__REVOKED__"
  ) {
    return;
  }

  if (!socket.connected) {

    showToast(
      lspMessagesT("messages.v10g.connectionUnavailable", "Connection unavailable."),
      "error"
    );

    return;

  }

  const pendingKey = JSON.stringify([
    peer,
    msgId
  ]);

  if (lspLikePending.has(pendingKey)) {
    return;
  }

  const likes = Array.isArray(message.likes)
    ? message.likes
    : [];

  const requestToken = Symbol(
    "chat-like-request"
  );

  lspLikePending.set(
    pendingKey,
    requestToken
  );

  socket.timeout(8000).emit(

    "chat-message-like",

    {
      peer,
      msgId: String(msgId),
      liked: !likes.includes(auth.uid)
    },

    (error, result) => {

      /* IGNORE ACK FROM AN OLD REQUEST */

      if (

        lspLikePending.get(pendingKey) !==

        requestToken

      ) {

        return;

      }

      lspLikePending.delete(pendingKey);

      if (error || !result?.ok) {

        showToast(
          lspMessagesT("messages.v10g.likeFailed", "Unable to update message like."),
          "error"
        );

        return;

      }

      lspApplyMessageLike(result);

    }

  );

}



/* ==========================================
   PRIVATE CHAT - COPY MESSAGE V1.0
========================================== */

function lspCanCopyMessage(message) {

  return Boolean(
    message &&
    !message.revoked &&
    typeof message.text === "string" &&
    message.text.trim() &&
    message.text !== "__REVOKED__" &&
    !/^\/(img|video|album|location) /.test(
      message.text
    )
  );

}

async function lspCopyChatMessage(peer, msgId) {

  try {

    if (peer !== currentTargetUID) return;

    const message = lspFindChatMessage(
      peer,
      msgId
    );

    if (!lspCanCopyMessage(message)) return;

    if (
      isDeletedChatMessage(
        peer,
        message.time,
        message.id
      )
    ) return;

    const text = message.text;

    if (
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {

      await navigator.clipboard.writeText(text);

    } else {

      const input = document.createElement("textarea");

      input.value = text;
      input.readOnly = true;
      input.style.position = "fixed";
      input.style.opacity = "0";
      input.style.pointerEvents = "none";

      const previousFocus = document.activeElement;

      document.body.appendChild(input);

      try {

        input.focus();
        input.select();
        input.setSelectionRange(0, text.length);

        if (!document.execCommand("copy")) {
          throw new Error("COPY_FAILED");
        }

      } finally {

        input.remove();
        previousFocus?.focus();

      }

    }

    showToast(
      lspMessagesT(
        "messages.v10g.copySuccess",
        "Message copied"
      ),
      "success",
      1800
    );

  } catch {

    showToast(
      lspMessagesT(
        "messages.v10g.copyFailed",
        "Unable to copy message"
      ),
      "error"
    );

  }

}



/* ACTION MENU ICONS */

const LSP_CHAT_ACTION_ICONS = {

  copy: `
    <svg viewBox="0 0 24 24">
      <rect x="8" y="8" width="12"
            height="12" rx="2"/>
      <path d="M16 8V6a2 2 0 0 0-2-2H6
               a2 2 0 0 0-2 2v8
               a2 2 0 0 0 2 2h2"/>
    </svg>
  `,


  heart: `
    <svg viewBox="0 0 24 24">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/>
    </svg>
  `,

  reply: `
    <svg viewBox="0 0 24 24">
      <path d="m9 10-5 5 5 5"/>
      <path d="M4 15h10a6 6 0 0 0 0-12"/>
    </svg>
  `,

  unsend: `
    <svg viewBox="0 0 24 24">
      <path d="M3 6h18"/>
      <path d="M8 6V3h8v3"/>
      <path d="m5 6 1 15h12l1-15"/>
      <path d="M10 10v7"/>
      <path d="M14 10v7"/>
    </svg>
  `

};


/* OPEN MESSAGE ACTION MENU */

function lspOpenMessageActions(
  row,
  peer,
  msgId
) {

  if (peer !== currentTargetUID) return;

  const message = lspFindChatMessage(
    peer,
    msgId
  );

  if (
    !message ||
    message.revoked ||
    message.text === "__REVOKED__"
  ) {
    return;
  }

  lspCloseMessageActions();

  const overlay = document.createElement(
    "div"
  );

  overlay.id = "lspMessageActionOverlay";

  const menu = document.createElement(
    "div"
  );

  menu.id = "lspMessageActionMenu";

  const liked =

    Array.isArray(message.likes) &&

    message.likes.includes(auth.uid);

  function addAction(
    icon,
    label,
    className,
    callback
  ) {

    const button = document.createElement(
      "button"
    );

    button.type = "button";

    button.className = className;

    button.innerHTML =
      LSP_CHAT_ACTION_ICONS[icon];

    const title = document.createElement(
      "span"
    );

    title.textContent = label;

    button.appendChild(title);

    button.addEventListener(
      "click",
      e => {

        e.stopPropagation();

        lspCloseMessageActions();

        callback();

      }
    );

    menu.appendChild(button);

  }

  addAction(

    "heart",

    liked ? lspMessagesT("messages.v10g.removeLike", "Remove like") : lspMessagesT("messages.v10g.like", "Like message"),

    "lsp-action-heart",

    () => lspToggleMessageLike(
      peer,
      msgId
    )

  );

  addAction(

    "reply",

    lspMessagesT("messages.v10g.reply", "Reply"),

    "lsp-action-reply",

    () => lspStartChatReply(
      peer,
      msgId
    )

  );


    /* COPY TEXT MESSAGE */

  if (lspCanCopyMessage(message)) {

    addAction(

      "copy",

      lspMessagesT(
        "messages.v10g.copy",
        "Copy message"
      ),

      "lsp-action-copy",

      () => lspCopyChatMessage(
        peer,
        msgId
      )

    );

  }

  /* UNSEND ONLY OWN MESSAGE */

  if (message.from === auth.uid) {

    addAction(

      "unsend",

      lspMessagesT("messages.v10g.unsend", "Unsend"),

      "lsp-action-unsend",

      () => {

        if (peer === currentTargetUID) {

          confirmRevoke(msgId);

        }

      }

    );

  }

  overlay.appendChild(menu);

  document.body.appendChild(overlay);

  lspMessageActionOverlay = overlay;

  overlay.addEventListener("click", e => {

    if (e.target === overlay) {

      lspCloseMessageActions();

    }

  });

  /* POSITION MENU NEAR MESSAGE */

  const bubble = row.querySelector(
    ".bubble-text, .chat-media, " +
    ".chat-album, .chat-location"
  ) || row;

  const rect = bubble.getBoundingClientRect();

  const width = menu.offsetWidth;

  const height = menu.offsetHeight;

  const viewport = window.visualViewport;

  const topLimit =
    (viewport?.offsetTop || 0) + 10;

  const bottomLimit =
    (viewport?.offsetTop || 0) +
    (viewport?.height || window.innerHeight) -
    10;

  let left =

    message.from === auth.uid

      ? rect.right - width

      : rect.left;

  left = Math.max(

    12,

    Math.min(
      left,
      window.innerWidth - width - 12
    )

  );

  let top = rect.bottom + 8;

  if (top + height > bottomLimit) {

    top = rect.top - height - 8;

  }

  top = Math.max(
    topLimit,
    Math.min(top, bottomLimit - height)
  );

  menu.style.left = left + "px";

  menu.style.top = top + "px";

}


/* CLOSE MENU WITH ESCAPE ON PC */

document.addEventListener(
  "keydown",
  e => {

    if (e.key === "Escape") {

      lspCloseMessageActions();

    }

  }
);


/* ==========================================
   LONG PRESS + SWIPE TO REPLY
========================================== */

function lspBindMessageGestures(
  row,
  peer,
  msgId
) {

  if (!msgId) return;

  let timer = null;

  let startX = 0;

  let startY = 0;

  let swipeX = 0;

  let active = false;

  let longPressed = false;

  let suppressClickUntil = 0;

  const arrow = document.createElement(
    "span"
  );

  arrow.className = "lsp-swipe-arrow";

  arrow.textContent = "↶";

  arrow.setAttribute(
    "aria-hidden",
    "true"
  );

  row.appendChild(arrow);

  function clearPressTimer() {

    clearTimeout(timer);

    timer = null;

  }

  function resetGesture() {

    clearPressTimer();

    active = false;

    swipeX = 0;

    row.classList.remove(
      "lsp-swipe-active"
    );

    row.style.transform = "";

  }

  function isInteractive(target) {

    return target.closest(
      "button, a, input, textarea, video"
    );

  }

  /* PC RIGHT CLICK */

  row.oncontextmenu = e => {

    if (isInteractive(e.target)) return;

    e.preventDefault();

    resetGesture();

    lspOpenMessageActions(
      row,
      peer,
      msgId
    );

  };

  /* MOBILE TOUCH START */

  row.addEventListener(

    "touchstart",

    e => {

      if (
        e.touches.length !== 1 ||
        isInteractive(e.target)
      ) {
        return;
      }

      clearPressTimer();

      startX = e.touches[0].clientX;

      startY = e.touches[0].clientY;

      swipeX = 0;

      active = true;

      longPressed = false;

      timer = setTimeout(() => {

        if (
          !active ||
          !row.isConnected ||
          peer !== currentTargetUID
        ) {
          return;
        }

        longPressed = true;

        active = false;

        suppressClickUntil =
          Date.now() + 700;

        navigator.vibrate?.(15);

        lspOpenMessageActions(
          row,
          peer,
          msgId
        );

      }, 500);

    },

    { passive: true }

  );

  /* MOBILE SWIPE MOVEMENT */

  row.addEventListener(

    "touchmove",

    e => {

      if (
        !active ||
        longPressed ||
        e.touches.length !== 1
      ) {

        resetGesture();

        return;

      }

      const dx =
        e.touches[0].clientX - startX;

      const dy =
        e.touches[0].clientY - startY;

      if (
        Math.abs(dx) > 8 ||
        Math.abs(dy) > 8
      ) {

        clearPressTimer();

      }

      /* ALLOW NORMAL VERTICAL SCROLL */

      if (
        Math.abs(dy) > 12 &&
        Math.abs(dy) > Math.abs(dx)
      ) {

        resetGesture();

        return;

      }

      if (
        dx > 12 &&
        dx > Math.abs(dy) * 1.4
      ) {

        if (e.cancelable) {

          e.preventDefault();

        }

        swipeX = Math.min(dx, 76);

        row.classList.add(
          "lsp-swipe-active"
        );

        row.style.transform =
          `translateX(${swipeX}px)`;

      } else {

        swipeX = 0;

        row.style.transform = "";

        row.classList.remove(
          "lsp-swipe-active"
        );

      }

    },

    { passive: false }

  );

  /* MOBILE TOUCH END */

  row.addEventListener(

    "touchend",

    () => {

      const shouldReply =

        active &&

        !longPressed &&

        swipeX >= 55;

      if (shouldReply || longPressed) {

        suppressClickUntil =
          Date.now() + 700;

      }

      resetGesture();

      if (shouldReply) {

        navigator.vibrate?.(15);

        lspStartChatReply(
          peer,
          msgId
        );

      }

      longPressed = false;

    },

    { passive: true }

  );

  row.addEventListener(

    "touchcancel",

    resetGesture,

    { passive: true }

  );

  /* PREVENT IMAGE VIEWER AFTER LONG PRESS */

  row.addEventListener(

    "click",

    e => {

      if (
        Date.now() < suppressClickUntil
      ) {

        e.preventDefault();

        e.stopImmediatePropagation();

      }

    },

    true

  );

}



function pushMsg(
  name,
  text,
  isMe = false,
  msgId = null,
  status = "",
  avatar = "",
  time = null
) {



  if (msgId && renderedMsgIds.has(msgId)) return;
  if (msgId) renderedMsgIds.add(msgId);

  const div = document.createElement("div");
  div.className = "chat-line " + (isMe ? "me" : "other");
  div.dataset.msgId = msgId || "";


if (text === "__REVOKED__") {
  div.innerHTML = `
    <div class="msg-revoked">
      <span data-messages-i18n="messages.v10g.unsentBadge">🚫 This message was unsent</span>
    </div>
  `;






const nearBottom =
  chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 80;

chatBox.appendChild(div);

if (nearBottom) {
  scrollChatToBottom(true);
} else {
  btnScrollBottom.classList.remove("hidden"); // 🔔 có tin mới
}


  return;
}


  let html = "";





  // 🖼️ IMAGE → KHÔNG BUBBLE
  if (text?.startsWith("/img ")) {

   let url = text.slice(5);

// 🔥 FIX LEGACY PATH (/chat-images)
if (url.startsWith("/chat-images/")) {
  url = url.replace(
    "/chat-images/",
    R2_PUBLIC_URL + "/chat/images/"
  );
}


    html = `
      <div class="chat-media ${isMe ? "me" : "other"}">
       <img src="${lspEscapeHTML(lspSafeChatURL(url))}" class="chat-img">
      </div>
    `;
  }

  

  // 🎥 VIDEO → KHÔNG BUBBLE
  else if (text?.startsWith("/video ")) {
    const url = text.slice(7);

    html = `
      <div class="chat-media ${isMe ? "me" : "other"}">
        <video src="${lspEscapeHTML(lspSafeChatURL(url))}" controls playsinline class="chat-video"></video>
      </div>
    `;
  }

// 🖼️ ALBUM + INDICATOR
else if (text?.startsWith("/album ")) {

  const urls = text.slice(7)

    .split("|")

    .map(lspSafeChatURL)

    .filter(Boolean);

  const total = urls.length;

  const showUrls = urls.slice(0, 4);

  html = `
   <div class="chat-album ${isMe ? "me" : "other"} ${total === 1 ? "lsp-album-single" : "lsp-album-multiple"}">

      ${showUrls.map((url, index) => {

        const isLast =
          index === 3 && total > 4;

        return `
          <div
            class="album-item"
            data-album-index="${index}"
          >
            <img
              src="${lspEscapeHTML(url)}"
              class="album-img"
            >

            ${isLast
              ? `<div class="album-more">+${total - 3}</div>`
              : ""
            }

          </div>
        `;

      }).join("")}

    </div>
  `;

}

// 📍 LOCATION


else if (text?.startsWith("/location ")) {
  const raw = text.slice(10);
  const [coords, url] = raw.split("|");

  html = `
    <div class="chat-location ${isMe ? "me" : "other"}">
      <div class="location-card">
        <div class="location-icon">📍</div>
        <div class="location-text">
          <div class="location-title"><span data-messages-i18n="messages.v10g.currentLocation">Current Location</span></div>
          <div class="location-coords">${lspEscapeHTML(coords)}</div>
        </div>
        <a
  href="${lspEscapeHTML(lspSafeChatURL(url))}"
  target="_blank"
  rel="noopener noreferrer"
  class="location-open"
>
          <span data-messages-i18n="messages.v10g.openMap">Open Map</span>
        </a>
      </div>
    </div>
  `;
}




// TEXT MESSAGE - COMPACT LAYOUT
else {
  const safeText = String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  html = `<div><span class="bubble-text ${isMe ? "me" : "other"}">${safeText}</span></div>`;
}

// ==========================================
// CHAT - ORIGINAL MESSAGE TIMESTAMP
// ==========================================

// Ưu tiên timestamp đã lưu.
// Tin nhắn cũ thiếu time: thử lấy timestamp từ msgId.
const idTimestamp =
  typeof msgId === "string"
    ? msgId.split("_")[0]
    : null;

const rawTimestamp = time ?? idTimestamp;

const timestamp =
  rawTimestamp === null || rawTimestamp === ""
    ? NaN
    : Number(rawTimestamp);

const validTime =
  Number.isFinite(timestamp) &&
  timestamp > 946684800000 &&
  timestamp <= Date.now() + 300000;

const formattedTime = validTime
  ? new Date(timestamp).toLocaleString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    })
  : "--";

/* Lưu thời gian gốc để phân nhóm tin nhắn */

div.dataset.chatTimestamp =
  validTime ? String(timestamp) : "";

div.innerHTML = `
  ${html}

  <div class="chat-time">
    ${formattedTime}

    ${
      isMe
        ? `<span class="msg-status">${status}</span>`
        : ""
    }
  </div>
`;




/* SAFE ALBUM EVENT BINDING */

if (text?.startsWith("/album ")) {

  const urls = text.slice(7)

    .split("|")

    .map(lspSafeChatURL)

    .filter(Boolean);

  div.querySelectorAll(
    "[data-album-index]"
  ).forEach(item => {

    item.addEventListener("click", () => {

      openAlbumZoom(

        urls,

        Number(item.dataset.albumIndex)

      );

    });

  });

}


/* ==========================================
   PRIVATE CHAT V2.1
   BIND MESSAGE INTERACTIONS
========================================== */

if (msgId && currentTargetUID) {

  const peer = currentTargetUID;

  const message = lspFindChatMessage(
    peer,
    msgId
  );

  lspBindMessageGestures(
    div,
    peer,
    msgId
  );

  lspRenderMessageHeart(
    div,
    peer,
    msgId,
    message?.likes || []
  );

  lspRenderMessageQuote(
    div,
    peer,
    message?.replyTo || null
  );

}


  chatBox.appendChild(div);

  /* PRIVATE CHAT V2.1G - QUICK LIKE */

  lspRefreshQuickLikeTargets();

  chatBox.scrollTop = chatBox.scrollHeight;
}





const chatModal = document.getElementById("chatModal");


function renderUserList(){
  userList.innerHTML = "";

  const adminMode = isAdmin();

  // 1️⃣ ADMIN: xem toàn bộ user
  // 2️⃣ USER THƯỜNG: chỉ xem bạn bè
  const usersToShow = allUsers.filter(u =>
    u &&
    u.uid &&
    u.name &&
    canShowUserInList(u)
  );

  // nếu không có ai
if (!usersToShow.length) {

  userList.innerHTML = `
    <div class="empty">
      ${
        adminMode
          ? "<span data-messages-i18n=\"messages.v10g.noUsers\">No users available yet.</span>"
          : "<span data-messages-i18n=\"messages.v10g.noFriends\">No friends yet.</span><br><small><span data-messages-i18n=\"messages.v10g.addFriends\">Add friends to start chatting.</span></small>"
      }
    </div>
  `;

  return;
}

  // sort: online trước
usersToShow.sort((a,b)=>{

  if(a.role === "admin") return -1
  if(b.role === "admin") return 1

  const ao = onlineSet.has(a.uid)
  const bo = onlineSet.has(b.uid)

  return bo - ao
})

  usersToShow.forEach(u => {
    const isOnline = onlineSet.has(u.uid);

    const div = document.createElement("div");
    div.className = "msg-user " + (isOnline ? "online" : "offline");

    div.innerHTML = `
      <img class="msg-ava" src="${lspEscapeHTML(lspSafeChatURL(fixMedia(String(u.avatar || ""))))}">

      <div class="msg-uinfo">
        <div class="msg-uname">
          ${lspEscapeHTML(u.name)}
          ${u.role === "admin"
            ? `<span class="tick-blue" title="Verified Admin" data-messages-title="messages.v10g.verifiedAdmin">✔︎</span>`
            : ""
          }

          ${countUnread(u.uid) > 0
            ? `<span class="msg-badge">
                ${countUnread(u.uid) > 9 ? "9+" : countUnread(u.uid)}
              </span>`
            : ""
          }
        </div>
<span
  class="msg-ustatus ${isOnline ? "on" : "off"}"
  role="img"
  aria-label="${isOnline ? lspMessagesT("messages.v10g.online", "Online") : lspMessagesT("messages.v10g.offline", "Offline")}">
</span>

      </div>
    `;

    div.onclick = () => {
      currentTarget = u;
      currentTargetUID = u.uid;

      chatTitle.dataset.messagesOpened = "1";
      chatTitle.innerHTML = `
        ${lspEscapeHTML(u.name)}
        ${u.role === "admin" ? `
          <span class="tick-blue" title="Verified Admin" data-messages-title="messages.v10g.verifiedAdmin">
            <svg viewBox="0 0 24 24" width="10" height="10" fill="white">
              <path d="M9 16.2l-3.5-3.5L4 14.2l5 5 12-12-1.4-1.4z"/>
            </svg>
          </span>
        ` : ``}
      `;

      document.getElementById("chatHeaderAvatar").src =
        fixMedia(u.avatar) || "";

      openChat();
    };

    userList.appendChild(div);
  });

  // Áp dụng lại bộ lọc khi danh sách cập nhật
  filterMessageUsers();
}




// 🔥 MỞ MODAL CHAT THEO UID (DÙ TỪ PUSH / URL)

async function openChatByUid(uid) {
  if (!uid) return;

  if (!allUsers.length) {
    await loadAllUsers();
  }

  const u = allUsers.find(x => x.uid === uid);
  if (!u) return;

  currentTarget = u;
  currentTargetUID = u.uid;

  // ✅ SET TÊN ĐÚNG THEO HTML
  chatTitle.dataset.messagesOpened = "1";
      chatTitle.innerHTML = `
    ${lspEscapeHTML(u.name)}
    ${u.verified ? `
      <span class="tick-blue">
        <svg viewBox="0 0 24 24" width="10" height="10" fill="white">
          <path d="M9 16.2l-3.5-3.5L4 14.2l5 5 12-12-1.4-1.4z"/>
        </svg>
      </span>
    ` : ``}
  `;

  // ✅ SET AVATAR
  document.getElementById("chatHeaderAvatar").src =
    fixMedia(u.avatar) || "";

  await openChat(); // sync + load + seen
}


async function openChat(){

lspCancelChatReply();

lspCloseMessageActions();


  document.documentElement.classList.add(
    "private-chat-open"
  );

  document.body.classList.add(
    "private-chat-open"
  );

  chatViewportBase =
    window.visualViewport?.height ||
    window.innerHeight;

  chatModal.classList.remove("hidden");

  syncLuxuryChatViewport();

  try {

    await syncInboxFromServer();

  } catch (error) {

    console.warn(

      "[PRIVATE CHAT] Inbox sync failed",

      error

    );

  }

  if (chatModal.classList.contains("hidden")) {
    return;
  }

  loadChat();

  scrollChatToBottom(true);

  if (currentTargetUID) {

    markPeerSeen(currentTargetUID);

    socket.emit("msg-seen-all", {
      peer: currentTargetUID
    });

  }


}


function markPeerSeen(peer){
  const key =
    auth.uid < peer
      ? "chat_" + auth.uid + "_" + peer
      : "chat_" + peer + "_" + auth.uid;

  const arr = JSON.parse(localStorage.getItem(key) || "[]");
  let changed = false;

  arr.forEach(m=>{
    if (!m.seen && m.from === peer) {
      m.seen = true;
      changed = true;
    }
  });

  if (changed) {
    localStorage.setItem(key, JSON.stringify(arr));
    renderUserList(); // 🔄 update badge
  }
}

function countUnread(peer){
  const key =
    auth.uid < peer
      ? "chat_" + auth.uid + "_" + peer
      : "chat_" + peer + "_" + auth.uid;

  const arr = JSON.parse(localStorage.getItem(key) || "[]");
  return arr.filter(m => !m.seen && m.from === peer).length;
}



function closeChat(){

lspCancelChatReply();

lspCloseMessageActions();

  msgInput.blur();

  chatModal.classList.add("hidden");

  chatModal.classList.remove(
    "keyboard-open"
  );

  chatModal.style.removeProperty("--lux-vh");
  chatModal.style.removeProperty("--lux-top");

  document.documentElement.classList.remove(
    "private-chat-open"
  );

  document.body.classList.remove(
    "private-chat-open"
  );

  currentTarget = null;

}





// 🔔 THÔNG BÁO CÓ TIN NHẮN MỚI Ở SẢNH MESSAGES
socket.on("inbox-new", (data = {}) => {
  showInboxDot(data.count);
});


socket.on("inbox-clear", () => {

  clearInboxDot();

});



function showInboxDot(count){
  const dot = document.querySelector(".msg-title .dot");
  if(!dot) return;

  dot.classList.add("active");

  // nếu muốn hiện số (tuỳ chọn)
  if(count && count > 0){
    dot.textContent = count > 9 ? "9+" : count;
  }
}

function clearInboxDot(){
  const dot = document.querySelector(".msg-title .dot");
  if(!dot) return;

  dot.classList.remove("active");
  dot.textContent = "";
}


// 🔔 TOAST TIN NHẮN (MESSAGES)
function showMessageToast({ name, text, avatar, uid }) {
  // tránh spam nhiều toast cùng lúc
  if (document.querySelector(".msg-toast")) return;

  const div = document.createElement("div");
  div.className = "msg-toast";

div.innerHTML = `
  <img class="toast-ava">

  <div class="toast-body">
    <div class="toast-name"></div>
    <div class="toast-text"></div>
  </div>
`;

div.querySelector(".toast-ava").src =

  lspSafeChatURL(
    fixMedia(String(avatar || ""))
  ) || "/icons/icon-192.png";

div.querySelector(".toast-name").textContent =
  String(name ?? "");

div.querySelector(".toast-text").textContent =
  String(text ?? "");

  Object.assign(div.style, {
    position: "fixed",
    left: "50%",
    bottom: "90px",
    transform: "translateX(-50%)",

    background: "#FFFFFF",
    color: "#29251D",

    borderRadius: "14px",
    padding: "10px 14px",
    display: "flex",
    gap: "10px",
    alignItems: "center",
    maxWidth: "90%",
    zIndex: 9999,
    boxShadow: "0 6px 25px rgba(112,85,28,.15)",
    border: "1px solid #EAE0C8",
    cursor: "pointer"
  });

  div.querySelector(".toast-ava").style.cssText = `
    width:36px;height:36px;border-radius:50%;object-fit:cover
  `;

div.onclick = async () => {
  const u = allUsers.find(x => x.uid === uid);
  if (u) {
    currentTarget = u;
    currentTargetUID = u.uid;
    await openChat(); // 🔥 openChat đã tự sync + load
  }
  div.remove();
};


  document.body.appendChild(div);

  setTimeout(() => div.remove(), 2500);
}




socket.on("msg-blocked", ({ reason }) => {

  if (reason === "not_friend") {

    if (currentTarget?.role === "admin") return;

    showModal(
      lspMessagesT("messages.v10g.friendsOnly", "You can only send messages to people you are friends with.")
    );

  }

});


function uploadChatFileWithProgress(file, type, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    currentUploadXHR = xhr; // 🔥 lưu để huỷ

    const fd = new FormData();
    fd.append(type, file);

    xhr.open(
      "POST",
      type === "image"
        ? "/api/upload-chat-image"
        : "/api/upload-chat-video"
    );

    xhr.upload.onprogress = e => {
      if (e.lengthComputable && onProgress) {
        let percent = Math.round((e.loaded / e.total) * 100);
        if (percent > 95) percent = 95; // 🧠 giữ 95%
        onProgress(percent);
      }
    };

    xhr.onload = () => {
      try {
        onProgress && onProgress(100); // ✅ server xong
        resolve(JSON.parse(xhr.responseText));
      } catch {
        reject();
      } finally {
        currentUploadXHR = null;
        currentUploadMsgId = null;
      }
    };

    xhr.onerror = () => {
      reject();
      currentUploadXHR = null;
      currentUploadMsgId = null;
    };

    xhr.onabort = () => {
      reject("aborted");
      currentUploadXHR = null;
      currentUploadMsgId = null;
    };

    xhr.send(fd);
  });
}




function pushUploadProgress(msgId) {
  const div = document.createElement("div");
  div.className = "chat-line me";
  div.dataset.msgId = msgId;

  div.innerHTML = `
    <div class="upload-ring" id="ring-${msgId}">
      <span id="ring-text-${msgId}">0%</span>
    </div>
  `;

  chatBox.appendChild(div);
  scrollChatToBottom(true);
}


function updateUploadProgress(msgId, percent) {
  const ring = document.getElementById(`ring-${msgId}`);
  const text = document.getElementById(`ring-text-${msgId}`);
  if (!ring || !text) return;

  ring.style.background =
    `conic-gradient(#00eaff ${percent * 3.6}deg, rgba(255,255,255,.15) 0deg)`;

  text.textContent = percent + "%";
}







const msgInput = document.getElementById("msgInput");
const sendBtn = document.getElementById("sendBtn");


msgInput.addEventListener("input", () => {

  msgInput.style.height = "42px";

  const nextHeight = Math.max(
    42,
    Math.min(msgInput.scrollHeight + 2, 110)
  );

  msgInput.style.height = nextHeight + "px";

  sendBtn.style.opacity =
    msgInput.value.trim() ? "1" : "0.45";

});

function openImgZoom(url) {
  const modal = document.getElementById("imgZoom");
  const img = document.getElementById("imgZoomView");
  img.src = url;
  modal.classList.remove("hidden");
}





  let zoomImages = [];
let zoomIndex = 0;

// mở viewer với danh sách ảnh
function openAlbumZoom(urls, index = 0) {
  zoomImages = urls;
  zoomIndex = index;

  const modal = document.getElementById("imgZoom");
  modal.classList.remove("hidden");

  renderZoomImage();
}

// render ảnh + indicator
function renderZoomImage() {
  const img = document.getElementById("imgZoomView");
  const ind = document.getElementById("imgZoomIndicator");

  img.src = zoomImages[zoomIndex];
  ind.textContent = `${zoomIndex + 1} / ${zoomImages.length}`;
}

// điều hướng
function nextImg() {
  if (!zoomImages.length) return;

  zoomIndex = (zoomIndex + 1) % zoomImages.length;
  renderZoomImage();
}

function prevImg() {
  if (!zoomImages.length) return;

  zoomIndex =
    (zoomIndex - 1 + zoomImages.length) % zoomImages.length;
  renderZoomImage();
}



// phím ← →
window.addEventListener("keydown", e => {
  const modal = document.getElementById("imgZoom");
  if (modal.classList.contains("hidden")) return;

  if (e.key === "ArrowRight") nextImg();
  if (e.key === "ArrowLeft") prevImg();
  if (e.key === "Escape")
    modal.classList.add("hidden");
});

// 👉 SWIPE MOBILE
let touchStartX = 0;

document
  .getElementById("imgZoomView")
  .addEventListener("touchstart", e => {
    touchStartX = e.touches[0].clientX;
  });

document
  .getElementById("imgZoomView")
  .addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (dx > 50) prevImg();
    if (dx < -50) nextImg();
  });


  function scrollChatToBottom(force = false) {
  if (!chatBox) return;

  // đợi DOM render xong (rất quan trọng)
  requestAnimationFrame(() => {
    chatBox.scrollTop = chatBox.scrollHeight;
  });
}



const imgZoom = document.getElementById("imgZoom");
const imgZoomBackdrop = imgZoom.querySelector(".img-zoom-backdrop");
const imgZoomInner = imgZoom.querySelector(".img-zoom-inner");

// 👉 Click RA NGOÀI → đóng
imgZoomBackdrop.addEventListener("click", () => {
  imgZoom.classList.add("hidden");
});

// 👉 Click BÊN TRONG (ảnh, nút) → KHÔNG đóng
imgZoomInner.addEventListener("click", e => {
  e.stopPropagation();
});


function closeImgZoom() {
  document.getElementById("imgZoom").classList.add("hidden");
}


async function confirmRevoke(msgId) {

  const peer = currentTargetUID;

  if (!peer || !auth?.uid) return;

  const ok = await showModal(

    lspMessagesT("messages.v10g.unsendConfirm", "Unsend this message?"),

    lspMessagesT("messages.v10g.unsend", "Unsend"),

    lspMessagesT("messages.v10g.cancel", "Cancel")

  );

  if (!ok) return;

  revokeMessage(msgId, peer);

}

/* ==========================================
   LSP HARDENING V1.0E.5
   CONVERSATION SCOPED REVOCATION
========================================== */

function lspApplyLocalRevoke(msgId, fromUid, toUid) {


  /* VERIFY MESSAGE IDENTITY */

  if (

    !msgId ||

    !auth?.uid ||

    typeof fromUid !== "string" ||

    typeof toUid !== "string"

  ) {

    return false;

  }


  const uid = String(auth.uid);


  /* CURRENT ACCOUNT MUST BE A PARTICIPANT */

  if (

    uid !== fromUid &&

    uid !== toUid

  ) {

    return false;

  }


  const peer =

    uid === fromUid

      ? toUid

      : fromUid;


  const key = getChatKeyByUID(peer);

  if (!key) return false;


    /* REMEMBER REVOCATION BEFORE CACHE LOOKUP */

  lspBufferEarlyRevocation(

    msgId,

    fromUid,

    toUid

  );


  /* LOAD ONLY THE MATCHING CONVERSATION */

  const arr = JSON.parse(

    localStorage.getItem(key) || "[]"

  );


  if (!Array.isArray(arr)) {

    return false;

  }


  let changed = false;


  for (const m of arr) {

    if (

      m?.id === msgId &&

      m.from === fromUid &&

      m.to === toUid

    ) {

m.text = "__REVOKED__";

m.revoked = true;

m.likes = [];

m.replyTo = null;

changed = true;

    }

  }


  if (!changed) return false;


  /* PERSIST CORRECT CONVERSATION */

  localStorage.setItem(

    key,

    JSON.stringify(arr)

  );


  /* UPDATE UI ONLY FOR THE OPEN CONVERSATION */

  if (String(currentTargetUID) === peer) {


    const el = Array.from(

      chatBox.querySelectorAll("[data-msg-id]")

    ).find(

      item => item.dataset.msgId === String(msgId)

    );


if (el) {

  el.innerHTML = `

    <div class="msg-revoked">

      <span data-messages-i18n="messages.v10g.unsentBadge">🚫 This message was unsent</span>

    </div>

  `;

  el.oncontextmenu = null;

  el.style.transform = "";

  el.classList.remove(
    "lsp-swipe-active"
  );

  /* PRIVATE CHAT V2.1G - REVOKED CLEANUP */

  el.classList.remove(
    "lsp-quick-like-target",
    "lsp-has-heart"
  );

  lspRefreshQuickLikeTargets();

}

/* UPDATE REPLY QUOTES */

chatBox.querySelectorAll(
  ".lsp-message-quote"
).forEach(quote => {

  if (
    quote.dataset.replyTo === String(msgId)
  ) {

    const content = quote.querySelector(
      ".lsp-quote-text"
    );

    if (content) {

      content.textContent =
        lspMessagesT("messages.v10g.unsent", "This message was unsent");

    }

  }

});

/* CANCEL ACTIVE REPLY IF ORIGINAL WAS UNSENT */

if (
  lspReplyTarget?.peer === peer &&
  String(lspReplyTarget.id) === String(msgId)
) {

  lspCancelChatReply();

}

lspCloseMessageActions();

  }


  return true;

}


/* ==========================================
   REQUEST OWN MESSAGE REVOCATION
========================================== */

/* ==========================================
   PRIVATE CHAT V2.1C.3C
   CLIENT REVOCATION ACK PROTECTION
========================================== */



function revokeMessage(
  msgId,
  peer = currentTargetUID
) {

  if (
    !peer ||
    !auth?.uid ||
    !msgId
  ) {

    return;

  }

  if (!socket.connected) {

    showToast(
      lspMessagesT("messages.v10g.connectionRetry", "Connection unavailable. Please try again."),
      "error"
    );

    return;

  }

  const ownerUid = auth.uid;

  const targetUid = String(peer);

  const message = lspFindChatMessage(
    targetUid,
    msgId
  );

  if (
    !message ||
    message.from !== ownerUid ||
    message.to !== targetUid ||
    message.revoked ||
    message.text === "__REVOKED__"
  ) {

    return;

  }

  const pendingKey = JSON.stringify([
    ownerUid,
    targetUid,
    msgId
  ]);

  if (lspRevokePending.has(pendingKey)) {

    return;

  }

  const requestToken = Symbol(
    "chat-revoke-request"
  );

  lspRevokePending.set(
    pendingKey,
    requestToken
  );

  socket.timeout(8000).emit(

    "revoke-message",

    {
      msgId,
      to: targetUid
    },

    (error, result) => {

      if (

        lspRevokePending.get(pendingKey) !==

        requestToken

      ) {

        return;

      }

      lspRevokePending.delete(pendingKey);

      if (auth?.uid !== ownerUid) {

        return;

      }

      if (error || !result?.ok) {

        const latest = lspFindChatMessage(
          targetUid,
          msgId
        );

        if (
          latest?.revoked ||
          latest?.text === "__REVOKED__"
        ) {

          return;

        }

        showToast(
          lspMessagesT("messages.v10g.unsendFailed", "Unable to confirm unsend. Please try again."),
          "error"
        );

        return;

      }

      /* VERIFY ACK MESSAGE IDENTITY */

      if (
        result.msgId !== msgId ||
        result.fromUid !== ownerUid ||
        result.toUid !== targetUid
      ) {

        return;

      }

      lspApplyLocalRevoke(

        result.msgId,

        result.fromUid,

        result.toUid

      );

    }

  );

}
/* ==========================================
   RECEIVE VERIFIED REVOCATION
========================================== */

socket.on("revoke-message", (payload) => {

  if (

    !payload ||

    typeof payload !== "object"

  ) {

    return;

  }


  lspApplyLocalRevoke(

    payload.msgId,

    payload.fromUid,

    payload.toUid

  );

});


/* ==========================================
   CLEAR CONVERSATION HISTORY V2.0
========================================== */

async function confirmClearMyMessages() {

  if (!currentTargetUID) return;

  const peer = currentTargetUID;

  const ok = await showModal(

    lspMessagesT("messages.v10g.deleteHistoryConfirm", "Delete this conversation history?\nThis action only affects your chat history on this device."),

    lspMessagesT("messages.v10g.deleteHistory", "Delete History"),

    lspMessagesT("messages.v10g.cancel", "Cancel")

  );

  if (!ok) return;

  clearMyMessages(peer);

}


function clearMyMessages(peer) {

  if (!auth?.uid || !peer) return;

  const key = getChatKeyByUID(peer);

  if (!key) return;

  /* ======================================
     SAVE CLEAR TIMESTAMP
  ====================================== */

  localStorage.setItem(

    getChatClearKey(peer),

    String(Date.now())

  );

  /* ======================================
     REMOVE LOCAL CHAT HISTORY
  ====================================== */

  localStorage.removeItem(key);

  /* ======================================
     RESET CURRENT CHAT
  ====================================== */

  if (currentTargetUID === peer) {

    renderedMsgIds.clear();

    chatBox.innerHTML = "";

    btnScrollBottom.classList.add("hidden");

  }

  clearInboxDot();

  renderUserList();

  console.log(
    "[CHAT] Conversation history cleared:",
    peer
  );

}


socket.on("peer-cleared-my-messages", ({ by }) => {
  // 🔥 NẾU CHÍNH MÌNH LÀ NGƯỜI BẤM CLEAR → BỎ QUA
  if (by === auth.uid) return;

  const me = auth.uid;
  if(!me || !by) return;

  const key =
    me < by ? `chat_${me}_${by}` : `chat_${by}_${me}`;

  let arr = JSON.parse(localStorage.getItem(key) || "[]");

  // ❌ xóa tin của người kia
  arr = arr.filter(m => m.from !== by);
  localStorage.setItem(key, JSON.stringify(arr));

  // ❌ chỉ render nếu đang mở chat
  if (currentTargetUID === by) {
    renderedMsgIds.clear();
    chatBox.innerHTML = "";

    arr.forEach(m => {
      const isMe = m.from === me;
pushMsg(
  isMe ? "You" : currentTarget.name,
  m.revoked ? "__REVOKED__" : m.text,
  isMe,
  m.id,
  "",
  isMe ? auth.avatar : currentTarget.avatar,
  m.time
);
    });
  }

  renderUserList();
});





document.getElementById("btnLocation").onclick = async () => {
  if (!currentTarget) return;

  if (!navigator.geolocation) {
    showModal(lspMessagesT("messages.v10g.locationUnsupported", "Your device does not support location services."));
    return;
  }

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);

      const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;

      const text = `/location ${lat},${lng}|${mapUrl}`;

      const msgId =
        Date.now() + "_" + Math.random().toString(36).slice(2);

      socket.emit("private-message", {
        to: currentTarget.uid,
        text,
        msgId
      });

      pushMsg("You", text, true, msgId, "✓");

      saveChat({
        id: msgId,
        from: auth.uid,
        to: currentTarget.uid,
        text,
        time: Date.now(),
        peer: currentTarget.uid,
        seen: true
      });
    },
    err => {
      showModal(lspMessagesT("messages.v10g.locationFailed", "Unable to get your current location."));
    },
    {
      enableHighAccuracy: true,
      timeout: 10000
    }
  );
};


function setTextSendingDisabled(disabled) {

  msgInput.disabled = disabled;
  sendBtn.disabled = disabled;

  msgInput.style.opacity = disabled ? "0.5" : "1";
  sendBtn.style.opacity = disabled ? "0.4" : "1";

  if (disabled) {

    msgInput.placeholder = lspMessagesT("messages.v10g.uploading", "Uploading... Please wait");

  } else {

    msgInput.placeholder = lspMessagesT("messages.v10g.typeMessage", "Type a message...");

  }
}




function setToolLoading(btn, loading=true){
  if(!btn) return;
  btn.classList.toggle("is-loading", loading);
}

const btnImage = document.getElementById("btnImage");
const imgInput = document.getElementById("imgInput");

btnImage.onclick = () => {
  if (currentUploadXHR) {
    currentUploadXHR.abort(); // ❌ huỷ upload

    if (currentUploadMsgId) {
      document
        .querySelector(`[data-msg-id="${currentUploadMsgId}"]`)
        ?.remove();
    }

    showToolCancelled(btnImage); // 🔥 HIỆN “Đã huỷ”
    return;
  }

  imgInput.click();
  setTextSendingDisabled(false); // 🔓 mở gửi text khi huỷ

};



imgInput.onchange = async e => {
  if (!currentTarget) return;

  const files = Array.from(e.target.files);
  if (!files.length) return;

  const msgId = Date.now() + "_" + Math.random().toString(36).slice(2);
  currentUploadMsgId = msgId;
  pushUploadProgress(msgId);
  setTextSendingDisabled(true); // ⛔ khoá gửi text

  const urls = [];

  let imgStartTime = Date.now();

  for (const file of files) {
    const { url } = await uploadChatFileWithProgress(
  file,
  "image",
p => {
  const { speedMB, etaSec } = calcSpeedETA(
    imgStartTime,
    file.size * (p / 100),
    file.size
  );

  updateUploadProgress(msgId, p);
  updateToolProgress(btnImage, p, "image", { speedMB, etaSec });
}
);
    urls.push(url);
  }

  // 🔥 XÓA PROGRESS
  document.querySelector(`[data-msg-id="${msgId}"]`)?.remove();
  setTextSendingDisabled(false); // 🔓 mở gửi text
  const text = "/album " + urls.join("|");

  pushMsg("You", text, true, msgId, "✓");
  saveChat({
    id: msgId,
    from: auth.uid,
    to: currentTarget.uid,
    text,
    time: Date.now(),
    peer: currentTarget.uid,
    seen: true
  });

  socket.emit("private-message", { to: currentTarget.uid, msgId, text });
  e.target.value = "";
};


const btnVideo = document.getElementById("btnVideo");
const videoInput = document.getElementById("videoInput");

btnVideo.onclick = () => {
  if (currentUploadXHR) {
    currentUploadXHR.abort(); // ❌ huỷ upload

    if (currentUploadMsgId) {
      document
        .querySelector(`[data-msg-id="${currentUploadMsgId}"]`)
        ?.remove();
    }

    showToolCancelled(btnVideo); // 🔥 HIỆN “Đã huỷ”
    return;
  }

  videoInput.click();
  setTextSendingDisabled(false); // 🔓 mở gửi text khi huỷ

};



videoInput.onchange = async e => {
  if (!currentTarget) return;

  const file = e.target.files[0];
  if (!file) return;

  const msgId = Date.now() + "_" + Math.random().toString(36).slice(2);
  currentUploadMsgId = msgId;


  // 1️⃣ Hiện progress ring
  pushUploadProgress(msgId);
  setTextSendingDisabled(true); // ⛔ khoá gửi text

const videoStartTime = Date.now();

  // 2️⃣ Upload video + %
  const { url } = await uploadChatFileWithProgress(
  file,
  "video",
p => {
  const { speedMB, etaSec } = calcSpeedETA(
    videoStartTime,
    file.size * (p / 100),
    file.size
  );

  updateUploadProgress(msgId, p);
  updateToolProgress(btnVideo, p, "video", { speedMB, etaSec });
}

);


  // 3️⃣ Xóa progress
  document.querySelector(`[data-msg-id="${msgId}"]`)?.remove();
  setTextSendingDisabled(false); // 🔓 mở gửi text
  const text = "/video " + url;

  pushMsg("You", text, true, msgId, "✓");

  saveChat({
    id: msgId,
    from: auth.uid,
    to: currentTarget.uid,
    text,
    time: Date.now(),
    peer: currentTarget.uid,
    seen: true
  });

  socket.emit("private-message", { to: currentTarget.uid, msgId, text });
  e.target.value = "";
};



const btnLocation = document.getElementById("btnLocation");

btnLocation.onclick = () => {
  if (!currentTarget) return;

  setToolLoading(btnLocation, true);

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const url = `https://www.google.com/maps?q=${lat},${lng}`;
      const text = `/location ${lat},${lng}|${url}`;
      const msgId = Date.now() + "_" + Math.random().toString(36).slice(2);

      pushMsg("You", text, true, msgId, "✓");
      saveChat({ id: msgId, from: auth.uid, to: currentTarget.uid, text, time: Date.now(), peer: currentTarget.uid, seen:true });
      socket.emit("private-message", { to: currentTarget.uid, msgId, text });
    },
    () => showModal(lspMessagesT("messages.v10g.locationFailed", "Unable to get your current location.")),
    { enableHighAccuracy:true, timeout:10000 }
  );

  setTimeout(()=>setToolLoading(btnLocation,false),1200);
};



function showToolCancelled(btn) {
  if (!btn) return;

  const icon = btn.querySelector(".tool-icon");

  btn.classList.add("uploading");
  btn.style.setProperty("--deg", "360deg");

  icon.innerHTML = `
    <div style="color:#ff5a5a;font-size:16px;text-shadow:0 0 8px #ff5a5a">
      ✕
    </div>
    <div class="tool-sub"><span data-messages-i18n="messages.v10g.cancelled">Cancelled</span></div>
  `;

  setTimeout(() => {
    btn.classList.remove("uploading", "image", "video");
    icon.innerHTML = restoreMessageToolIcon(btn);
  }, 700);
}





function updateToolProgress(btn, percent, type, stats = {}) {
  if (!btn) return;

  btn.classList.add("uploading", type);
  btn.style.setProperty("--deg", percent * 3.6 + "deg");

  const icon = btn.querySelector(".tool-icon");

  // 🟡 95% → đang xử lý server
  if (percent === 95) {
    icon.innerHTML = `
      <div>95%</div>
      <div class="tool-sub"><span data-messages-i18n="messages.v10g.processing">Processing...</span></div>
    `;
    return;
  }

  // ⏱ Upload bình thường
  if (percent < 95) {
    icon.innerHTML = `
      <div>${percent}%</div>
      ${
        stats.speedMB
          ? `<div class="tool-sub">${stats.speedMB} MB/s • ~${stats.etaSec}s</div>`
          : ""
      }
    `;
    return;
  }

  // 🟢 100% → tick ✓
  if (percent >= 100) {
    icon.innerHTML = `
      <div style="color:#2dff7a;font-size:16px;text-shadow:0 0 8px #2dff7a">
        ✓
      </div>
    `;

    // giữ tick 600ms rồi reset
    setTimeout(() => {
      btn.classList.remove("uploading", "image", "video");
      icon.innerHTML = restoreMessageToolIcon(btn);
    }, 600);
  }
}






function calcSpeedETA(startTime, loaded, total) {
  const now = Date.now();
  const elapsed = (now - startTime) / 1000; // giây
  if (elapsed <= 0) return { speed: 0, eta: 0 };

  const speed = loaded / elapsed; // bytes/s
  const remaining = total - loaded;
  const eta = remaining / speed;

  return {
    speedMB: (speed / 1024 / 1024).toFixed(1),
    etaSec: Math.max(0, Math.ceil(eta))
  };
}




socket.on("system-notify", data => {

  if (!data) return;

  // COIN TOP-UP
  if (data.type === "topup") {

    showToast(
      data.text || lspMessagesT("messages.v10g.topup", "Coins have been added to your account."),
      "success"
    );

    return;
  }

  // COIN WITHDRAWAL NOTIFICATION
  if (data.type === "withdraw") {
    notifyWithdraw(data);
  }

  // ACCOUNT LOCKED
  if (data.type === "lock") {

    showToast(
      data.reason || lspMessagesT("messages.v10g.accountLocked", "Your account has been locked."),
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
  div.innerHTML = `
    <span class="icon">${icons[type] || "🔔"}</span>
    <span class="msg">${lspEscapeHTML(text)}</span>
  `;

  box.appendChild(div);

  setTimeout(()=>div.remove(), timeout);
}



function showWithdrawNotify(data){
  const text =
    data.text ||
lspMessagesT("messages.v10g.withdraw", "Coins have been deducted from your account.");

  openSysModal(text);
}


function notifyWithdraw(data){
  const text =
data?.text ||
lspMessagesT("messages.v10g.withdraw", "Coins have been deducted from your account.");

  // ưu tiên modal nếu tồn tại
  if (typeof openSysModal === "function") {
    openSysModal(text);
    return;
  }

  // fallback toast
  if (typeof showToast === "function") {
    showToast(text, "error", 5000);
    return;
  }

  // fallback cuối cùng
  alert(text);
}



// 🔁 MỞ CHAT TỰ ĐỘNG NẾU LOAD TỪ PUSH (URL)
const qs = new URLSearchParams(location.search);
const openUid = qs.get("openChat");

if (openUid) {
  setTimeout(() => {
    openChatByUid(openUid);
  }, 500);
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

  <div class="fl-title">
    <span data-messages-i18n="messages.v10g.sessionEnded">Session Ended</span>
  </div>

  <div class="fl-msg"></div>

  <div class="fl-sub">
    <span data-messages-i18n="messages.v10g.redirectLogin">You will be redirected to the login page...</span>
  </div>

</div>
    `;
    document.body.appendChild(modal);
  }

  modal.querySelector(".fl-msg").textContent = message;
  modal.classList.add("show");
}


socket.on("force-logout", (data) => {
  const msg =
  data?.message || lspMessagesT("messages.v10g.signedOut", "You have been signed out.");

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




/* ===== LUXURY MESSAGE SEARCH ===== */

function filterMessageUsers() {
  const input = document.getElementById("msgUserSearch");
  const noResults = document.getElementById("msgNoResults");

  if (!input || !userList) return;

  const keyword = input.value
    .trim()
    .toLocaleLowerCase("vi-VN");

  let visible = 0;

  userList.querySelectorAll(".msg-user").forEach(card => {
    const name = card.querySelector(".msg-uname")
      ?.textContent
      .toLocaleLowerCase("vi-VN") || "";

    const match = name.includes(keyword);

    card.style.display = match ? "" : "none";

    if (match) visible++;
  });

  if (noResults) {
    const hasCards =
      userList.querySelectorAll(".msg-user").length > 0;

    noResults.hidden =
      !keyword || !hasCards || visible > 0;
  }
}

document.getElementById("msgUserSearch")
  ?.addEventListener("input", filterMessageUsers);




  
function restoreMessageToolIcon(btn) {
  const iconId = btn.id === "btnImage"
    ? "mi-image"
    : "mi-video";

  return `
    <svg class="msg-svg" aria-hidden="true">
      <use href="#${iconId}"></use>
    </svg>
  `;
}



/* ==========================================
   PRIVATE CHAT - VIEWPORT V4.0
========================================== */

let chatViewportBase = window.innerHeight;
let chatViewportFrame = 0;

function syncLuxuryChatViewport() {

  if (
    !chatModal ||
    chatModal.classList.contains("hidden")
  ) {
    return;
  }

  const viewport = window.visualViewport;

const rawHeight = Math.round(
  viewport?.height || window.innerHeight
);

const iosViewportFix =
  document.documentElement.classList.contains(
    "msg-ios-viewport-fix"
  );

const viewportBase = Number(
  document.documentElement.dataset.msgViewportBase || 0
);

const height =
  iosViewportFix &&
  viewportBase > 0 &&
  Math.abs(rawHeight - viewportBase) <= 3
    ? screen.height
    : rawHeight;

  const top = Math.max(
    0,
    Math.round(viewport?.offsetTop || 0)
  );

  const editing =
    document.activeElement === msgInput;

  const keyboardOpen =
    editing && chatViewportBase - height > 100;

  if (!editing && height >= chatViewportBase - 30) {
    chatViewportBase = height;
  }

  chatModal.style.setProperty(
    "--lux-vh",
    `${height}px`
  );

  chatModal.style.setProperty(
    "--lux-top",
    `${top}px`
  );

  chatModal.classList.toggle(
    "keyboard-open",
    keyboardOpen
  );

}
function requestChatViewportUpdate() {

  cancelAnimationFrame(chatViewportFrame);

  chatViewportFrame = requestAnimationFrame(
    syncLuxuryChatViewport
  );

}

if (window.visualViewport) {

  window.visualViewport.addEventListener(
    "resize",
    requestChatViewportUpdate
  );

  window.visualViewport.addEventListener(
    "scroll",
    requestChatViewportUpdate
  );

}

window.addEventListener(
  "resize",
  requestChatViewportUpdate
);

msgInput.addEventListener("focus", () => {
  requestChatViewportUpdate();
});

msgInput.addEventListener("blur", () => {
  requestChatViewportUpdate();
});


/* ==========================================
   LIVESTREAM PRO
   SMART CHAT TIMESTAMP V1.0
========================================== */

// Khoảng nghỉ để kết thúc nhóm tin nhắn

const CHAT_TIME_GROUP_MS = 3 * 60 * 1000;

let chatTimestampTimer = null;


/* ==========================================
   UPDATE MESSAGE TIMESTAMP GROUPS
========================================== */

function refreshChatTimestamps() {

  clearTimeout(chatTimestampTimer);

  chatTimestampTimer = null;

  const messages = Array.from(chatBox.children)
    .filter(el =>
      el.classList.contains("chat-line") &&
      el.querySelector(".chat-time")
    );

  if (!messages.length) return;

  const now = Date.now();

  messages.forEach((message, index) => {

    const timeEl =
      message.querySelector(".chat-time");

    const currentTime = Number(
      message.dataset.chatTimestamp
    );

    const nextMessage =
      messages[index + 1];

    const nextTime = Number(
      nextMessage?.dataset.chatTimestamp || 0
    );

    let showTime = false;


    /* Tin nhắn không có thời gian hợp lệ */

    if (!currentTime) {

      timeEl.classList.add("time-group-hidden");

      return;

    }


    /* ======================================
       CÁC NHÓM TIN NHẮN TRƯỚC ĐÓ
    ====================================== */

    if (nextMessage) {

      const gap = nextTime - currentTime;

      // Chỉ hiện thời gian ở cuối nhóm

      showTime =
        nextTime > 0 &&
        gap >= CHAT_TIME_GROUP_MS;

    }


    /* ======================================
       TIN NHẮN CUỐI CÙNG
    ====================================== */

    else {

      const elapsed = now - currentTime;

      showTime =
        elapsed >= CHAT_TIME_GROUP_MS;


      // Chưa đủ 3 phút: tự động cập nhật sau

      if (!showTime) {

        const remaining =
          CHAT_TIME_GROUP_MS - elapsed;

        chatTimestampTimer = setTimeout(() => {

          refreshChatTimestamps();

          const nearBottom =
            chatBox.scrollHeight -
            chatBox.scrollTop -
            chatBox.clientHeight < 80;

          if (
            nearBottom &&
            !chatModal.classList.contains("hidden")
          ) {

            scrollChatToBottom(true);

          }

        }, Math.max(100, remaining + 50));

      }

    }


    /* SHOW / HIDE */

    timeEl.classList.toggle(
      "time-group-hidden",
      !showTime
    );

  });

}


/* ==========================================
   REALTIME MESSAGE OBSERVER
========================================== */

const chatTimestampObserver =
  new MutationObserver(() => {

    refreshChatTimestamps();

  });

chatTimestampObserver.observe(chatBox, {

  childList: true,

  subtree: true

});


/* INITIAL UPDATE */

refreshChatTimestamps();


/* REFRESH WHEN RETURNING TO APP */

document.addEventListener(
  "visibilitychange",
  () => {

    if (!document.hidden) {

      refreshChatTimestamps();

    }

  }
);



/* ==========================================
   LIVESTREAM PRO
   MESSAGES PREMIUM BOTTOM BAR V6.0
   SMOOTH PAGE NAVIGATION
========================================== */

(function initMessagesBottomBar() {

  const nav = document.querySelector(
    ".msg-bottom-bar"
  );

  if (!nav) return;

  const routes = {

    social: {
      url: "/social.html",
      label: "Opening News Feed..."
    },

    market: {
      url: "/market.html",
      label: "Opening Market..."
    },

    lobby: {
      url: "/lobby.html",
      label: "Opening LIVE Lobby..."
    },

    profile: {
      url: "/profile.html",
      label: "Opening your profile..."
    }

  };


  nav.querySelectorAll(".msg-nav-item")
    .forEach(tab => {

      tab.addEventListener("click", () => {

        const type = tab.dataset.tab;

        // Đang ở trang Messages
        if (type === "messages") return;

        const route = routes[type];

        if (!route) return;


        // Hiệu ứng chuyển trang Livestream Pro

        if (
          window.LSPTransition &&
          typeof window.LSPTransition.go === "function"
        ) {

          window.LSPTransition.go(route.url, {
            label: route.label
          });

        } else {

          // Dự phòng khi script hiệu ứng chưa tải

          window.location.href = route.url;

        }

      });

    });

})();