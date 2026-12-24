/* ==========================================
   LIVESTREAMPRO
   GROUP CHAT UI CONTROLLER V1.0
========================================== */

(function () {

  "use strict";

  const api = window.LSPGroupChat;

  if (!api) return;

  const $ = id => document.getElementById(id);

  const root = $("lspGroupChatPanel");
  const launch = $("lspGroupChatOpen");

if (!root || !launch) return;

/* ==========================================
   GROUP CHAT V1.1
   UNIFIED INBOX CONTROLLER
========================================== */

const inboxPrivateTab = $("lspInboxPrivateTab");
const inboxGroups = $("lspInboxGroups");
const inboxGroupList = $("lspInboxGroupList");
const inboxGroupInvites = $("lspInboxGroupInvites");
const inboxGroupStatus = $("lspInboxGroupStatus");
const inboxCreateGroup = $("lspInboxCreateGroup");
const inboxGroupSearch = $("lspInboxGroupSearch");

if (!inboxGroupSearch) {
  return;
}

let inboxSearchData = null;
const privateUserList = $("userList");

if (
  !inboxPrivateTab ||
  !inboxGroups ||
  !inboxGroupList ||
  !inboxGroupInvites ||
  !inboxGroupStatus ||
  !inboxCreateGroup ||
  !privateUserList
) return;

let inboxMode = "private";
let inboxGeneration = 0;

let activeId = null;
  let currentGroup = null;
  let opened = false;
  let busy = false;
  let generation = 0;
  let refreshPending = false;
  let refreshing = false;
  let refreshAgain = false;
 const pendingMessages = new Map();

let pendingAccountUid = null;
let replyDraft = null;

/* ===== V1.8 GROUP PUSH NAVIGATION STATE ===== */

let pendingGroupNavigation = null;
let groupNavigationGeneration = 0;

const GROUP_PUSH_UUID =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function clearGroupNavigation() {

  pendingGroupNavigation = null;

  groupNavigationGeneration++;

}


function clearPendingMessages() {

  pendingMessages.clear();

pendingAccountUid = null;
replyDraft = null;

}

function bindPendingAccount(uid) {

  if (typeof uid !== "string" || !uid) {
    return false;
  }

  if (
    pendingAccountUid !== null &&
    pendingAccountUid !== uid
  ) {
    clearPendingMessages();
  }

  pendingAccountUid = uid;

  return true;

}

function getPendingMessage(id) {

  const uid = api.getAccountUid();

  if (!uid || uid !== pendingAccountUid) {
    return null;
  }

  return pendingMessages.get(id) || null;

}





  /* ==========================================
     GROUP CHAT V1.1
     BILINGUAL TRANSLATION HELPER
  ========================================== */

  function gcT(key, fallback, params = {}) {

    return lspMessagesT(key, fallback, params);

  }

  function gcLocale() {

    return window.LSPi18n?.getLanguage() === "vi"
      ? "vi-VN"
      : "en-US";

  }

  const errors = Object.freeze({
    GROUP_MEDIA_UPLOAD_FAILED: ["groupChat.mediaUploadFailed","Upload failed. Try sending again."],
    GROUP_MEDIA_STALE: ["groupChat.mediaStale","Conversation changed. Select the attachment again."],
    GROUP_PHOTO_ERROR: ["groupChat.photoError","Cannot save this photo. Please try again."],

    MESSAGE_SEQUENCE_INVALID:
      ["groupChat.error.stateChanged", "The group state has changed."],

    MESSAGE_RETRY_EXPIRED:
      ["groupChat.error.retryInvalid", "The pending message is no longer eligible for retry."],

    MESSAGE_RETRY_UNCERTAIN:
      ["groupChat.error.retryUncertain", "The delivery result is uncertain. Please check the group history."],

    MESSAGE_CONFLICT:
      ["groupChat.error.retryConflict", "The pending message content does not match."],

    GROUP_DISABLED:
      ["groupChat.error.disabled", "Group chat is currently unavailable."],

    GROUP_OFFLINE:
      ["groupChat.error.offline", "You are offline."],

    GROUP_TIMEOUT:
      ["groupChat.error.timeout", "The request timed out. Please check before trying again."],

    GROUP_CONNECTION_CHANGED:
      ["groupChat.error.connectionChanged", "The connection has changed."],

    GROUP_DENIED:
      ["groupChat.error.accessDenied", "You cannot access this group."],

    INVITE_DENIED:
      ["groupChat.error.inviteDenied", "Unable to send the invitation."],

    GROUP_FULL:
      ["groupChat.error.groupFull", "The group has reached its member limit."],

    GROUP_LIMIT:
      ["groupChat.error.groupLimit", "You have reached the group limit."],

    INVALID_PAYLOAD:
      ["groupChat.error.invalidPayload", "Invalid information."],

    RATE_LIMIT:
      ["groupChat.error.rateLimit", "Too many requests. Please try again later."],

    AUTH_REQUIRED:
      ["groupChat.error.authRequired", "Please sign in again."],

    SESSION_EXPIRED:
      ["groupChat.error.sessionExpired", "Your session has expired."],

    GROUP_UNAVAILABLE:
      ["groupChat.error.disabled", "Group chat is currently unavailable."]

  });

  let currentStatusTranslation = null;

  function status(text = "") {

    currentStatusTranslation = null;

    $("lspGroupStatus").textContent = text;

  }

  function localizedStatus(key, fallback, params = {}) {

    currentStatusTranslation = {
      key,
      fallback,
      params: { ...params }
    };

    $("lspGroupStatus").textContent =
      gcT(key, fallback, params);

  }

  function showError(err) {

    const code = err?.message;

    const entry = Object.hasOwn(errors, code)
      ? errors[code]
      : [
          "groupChat.error.generic",
          "Something went wrong. Please try again."
        ];

    localizedStatus(entry[0], entry[1]);

  }



  function el(tag, className, text) {

    const node = document.createElement(tag);

    if (className) {
      node.className = className;
    }

    if (text !== undefined) {
      node.textContent = String(text);
    }

    return node;

  }




  /* ===== DYNAMIC LANGUAGE BINDING ===== */

  const gcLanguageBindings = new WeakMap();

  function bindLanguageText(node, renderText) {

    gcLanguageBindings.set(node, renderText);

    node.setAttribute(
      "data-lsp-gc-language",
      ""
    );

    const text = String(renderText());

    if (node.textContent !== text) {
      node.textContent = text;
    }

    return node;

  }

  function dynamicElement(tag, className, renderText) {

    return bindLanguageText(
      el(tag, className),
      renderText
    );

  }

  function refreshGroupLanguage() {

    updateMessageActionLanguage();
    for (const scope of [root, inboxGroups]) {

      const nodes = scope.querySelectorAll(
        "[data-lsp-gc-language]"
      );

      for (const node of nodes) {

        const renderText = gcLanguageBindings.get(node);

        if (!renderText) continue;

        const text = String(renderText());

        if (node.textContent !== text) {
          node.textContent = text;
        }

      }

    }

    if(messageAction)positionMessageMenu(messageAction.bubble);
    if (currentStatusTranslation) {

      const { key, fallback, params } =
        currentStatusTranslation;

      const node = $("lspGroupStatus");
      const text = gcT(key, fallback, params);

      if (node.textContent !== text) {
        node.textContent = text;
      }

    }

  }



  function localizedElement(
    tag,
    className,
    key,
    fallback
  ) {

    return dynamicElement(
      tag,
      className,
      () => gcT(key, fallback)
    );

  }

  function localizedButton(
    key,
    fallback,
    action,
    className = ""
  ) {

    const node = button(
      gcT(key, fallback),
      action,
      className
    );

    return bindLanguageText(
      node,
      () => gcT(key, fallback)
    );

  }



  function button(text, action, className = "") {

    const node = el(
      "button",
      "lsp-gc-button " + className,
      text
    );

    node.type = "button";
    node.addEventListener("click", action);

    return node;

  }


/* ===== UNIFIED INBOX TAB STATE ===== */

function setInboxMode(mode) {

  const isGroup =
    mode === "group" &&
    api.isEnabled() &&
    Boolean(api.getAccountUid());

  inboxGeneration++;
inboxSearchData = null;
inboxGroupSearch.value = "";

  gcLanguageBindings.delete(inboxGroupStatus);

  inboxGroupStatus.removeAttribute(
    "data-lsp-gc-language"
  );

  inboxGroupStatus.textContent = "";

  inboxMode = isGroup ? "group" : "private";

  document.body.classList.toggle(
    "lsp-inbox-group-mode",
    isGroup
  );

  inboxGroups.hidden = !isGroup;
  inboxPrivateTab.classList.toggle(
    "is-active",
    !isGroup
  );

  launch.classList.toggle(
    "is-active",
    isGroup
  );

  inboxPrivateTab.setAttribute(
    "aria-current",
    String(!isGroup)
  );

  launch.setAttribute(
    "aria-current",
    String(isGroup)
  );

  if (!isGroup) {

    inboxGroupList.replaceChildren();
    inboxGroupInvites.replaceChildren();
    inboxGroupStatus.textContent = "";

  }

}

function resetInboxGroups() {

  setInboxMode("private");

  inboxGroupList.replaceChildren();
  inboxGroupInvites.replaceChildren();
  inboxGroupStatus.textContent = "";

}




/* ===== V1.1 INBOX GROUP RENDERING ===== */

function createInboxGroupAvatar(name) {

  const avatar = el(
    "span",
    "lsp-inbox-group-avatar"
  );

  const initials = String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => Array.from(word)[0] || "")
    .join("")
    .toUpperCase();

  avatar.textContent = initials || "G";

  avatar.setAttribute("aria-hidden", "true");

  return avatar;

}



/* ===== V1.3 PROFILE AVATAR RENDERING ===== */

function attachProfileAvatar(avatar, value) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 2048 ||
    /[\u0000-\u0020\u007f\\]/.test(value)
  ) {
    return;
  }


  if (
  value !== "/icons/icon-192.png" &&
  !value.startsWith("/avatars/") &&
  !/^https?:\/\//i.test(value)
) {
  return;
}


  let source;

  try {
    const resolved =
      typeof fixMedia === "function"
        ? fixMedia(value)
        : value;

    const url = new URL(resolved, location.origin);

    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      return;
    }

    source = url.href;

  } catch {
    return;
  }

  const fallback = avatar.textContent;

  const image = document.createElement("img");

  image.className = "lsp-gc-profile-avatar-image";
  image.alt = "";
  image.draggable = false;
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";

  image.addEventListener("load", () => {
    if (image.naturalWidth > 0) {
      avatar.replaceChildren(image);
    }
  }, { once: true });

  image.addEventListener("error", () => {
    avatar.textContent = fallback;
  }, { once: true });

  image.src = source;
}


/* ==========================================
   GROUP CHAT V1.1 - SEARCH NORMALIZATION
========================================== */

// Group photos have their own lifecycle. Never reuse a previous group's pending load.
function paintGroupPhoto(node,group) {
  node.textContent = createInboxGroupAvatar(group.name).textContent;
  if (!group.groupAvatar) return;
  const img = document.createElement("img");
  img.alt = "";
  img.className = "gc14-photo";
  img.referrerPolicy = "no-referrer";
  img.onerror = () => {
    if (img.parentNode === node) node.textContent = createInboxGroupAvatar(group.name).textContent;
  };
  try {
    const url = new URL(group.groupAvatar);
    if (url.protocol !== "https:" || url.username || url.password ||
        !/^\/lsp-user-media-v31\/[a-f0-9]{64}\/avatar\/[a-f0-9-]{36}\.jpg$/.test(url.pathname) ||
        url.search || url.hash) return;
    img.src = url.href;
    node.replaceChildren(img);
  } catch {}
}
function inboxAvatar(group) {
  const a = createInboxGroupAvatar(group.name);
  paintGroupPhoto(a,group);
  return a;
}
function approvalBadge(group) {
  const b = dynamicElement("span","gc14-count",()=>gcT("groupChat.approvalCount","{count} to review",{count:group.approvalCount}));
  return b;
}
function normalizeInboxGroupSearch(value) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/\s+/gu, " ")
    .trim();

}

function matchesInboxGroupSearch(name, query) {

  const normalizedQuery =
    normalizeInboxGroupSearch(query);

  if (!normalizedQuery) {
    return true;
  }

  const normalizedName =
    normalizeInboxGroupSearch(name);

  return normalizedQuery
    .split(" ")
    .every(token =>
      normalizedName.includes(token)
    );

}


function renderInboxGroups(data) {

  const uid = api.getAccountUid();

  if (
    inboxMode !== "group" ||
    !api.isEnabled() ||
    !uid ||
    data.accountUid !== uid
  ) {
    resetInboxGroups();
    return;
  }

  inboxSearchData = data;

  const filteredGroups = data.groups.filter(
    group => matchesInboxGroupSearch(
      group.name,
      inboxGroupSearch.value
    )
  );

  inboxGroupList.replaceChildren();
  inboxGroupInvites.replaceChildren();

  for (const group of filteredGroups) {

    const row = el(
      "button",
      "lsp-inbox-group-row"
    );

    row.type = "button";

    const content = el(
      "span",
      "lsp-inbox-group-content"
    );

    content.append(

      el(
        "strong",
        "lsp-inbox-group-name",
        group.name
      ),

      dynamicElement(
        "span",
        "lsp-inbox-group-preview",
        () => gcT(
          "groupChat.memberCount",
          "{count} members",
          { count: group.memberCount }
        )
      )

    );

    row.append(

      inboxAvatar(group),

      content,

      el(
        "span",
        "lsp-inbox-group-arrow",
        "›"
      )

    );

    row.addEventListener("click", () => {

      openInboxGroup(group.id);

    });

    if (group.approvalCount) content.append(approvalBadge(group));
    inboxGroupList.append(row);

  }

  if (!filteredGroups.length) {

    const hasGroups = data.groups.length > 0;

    inboxGroupList.append(

      localizedElement(
        "div",
        "lsp-inbox-group-empty",

        hasGroups
          ? "groupChat.inbox.noResults"
          : "groupChat.inbox.empty",

        hasGroups
          ? "No matching groups found."
          : "You have no group chats yet."
      )

    );

  }

  if (data.invites.length) {

    const invitationButton = dynamicElement(

      "button",

      "lsp-inbox-invitation-link",

      () => gcT(
        "groupChat.invitationCount",
        "Group invitations ({count})",
        { count: data.invites.length }
      )

    );

    invitationButton.type = "button";

    invitationButton.addEventListener(
      "click",
      () => openInboxGroup()
    );

    inboxGroupInvites.append(invitationButton);

  }

}



/* ===== V1.1 INBOX TAB REFRESH ===== */



/* ===== V1.1 INBOX SEARCH CONTROLLER ===== */

inboxGroupSearch.addEventListener("input", () => {

  if (
    inboxMode !== "group" ||
    opened ||
    !api.isEnabled()
  ) {
    return;
  }

  const uid = api.getAccountUid();

  if (!uid) {
    resetInboxGroups();
    return;
  }

  if (!inboxSearchData) {
    return;
  }

  if (inboxSearchData.accountUid !== uid) {
    resetInboxGroups();
    return;
  }

  renderInboxGroups(inboxSearchData);

});



async function refreshInboxGroups() {

  if (
    inboxMode !== "group" ||
    !api.isEnabled() ||
    !api.getAccountUid()
  ) return;

  const token = ++inboxGeneration;
inboxSearchData = null;
  const uid = api.getAccountUid();

  const isCurrent = () => (
    inboxMode === "group" &&
    !opened &&
    inboxGeneration === token &&
    api.isEnabled() &&
    api.getAccountUid() === uid
  );

  bindLanguageText(
    inboxGroupStatus,
    () => gcT(
      "groupChat.inbox.loading",
      "Loading groups..."
    )
  );

  try {

    const data = await api.list();

    if (!isCurrent()) return;

    if (data.accountUid !== uid) {

      resetInboxGroups();
      return;

    }

    renderInboxGroups(data);

    gcLanguageBindings.delete(inboxGroupStatus);

    inboxGroupStatus.removeAttribute(
      "data-lsp-gc-language"
    );

    inboxGroupStatus.textContent = "";

  } catch (err) {

    if (!isCurrent()) return;

inboxSearchData = null;

    inboxGroupList.replaceChildren();
    inboxGroupInvites.replaceChildren();

    bindLanguageText(
      inboxGroupStatus,
      () => gcT(
        "groupChat.inbox.loadFailed",
        "Unable to load groups."
      )
    );

  }

}



/* ===== V1.8 GROUP PUSH NAVIGATION CONTROLLER ===== */

function validateGroupNavigation(groupId, targetUid) {

  if (
    typeof groupId !== "string" ||
    !GROUP_PUSH_UUID.test(groupId) ||
    typeof targetUid !== "string" ||
    !targetUid ||
    targetUid.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(targetUid)
  ) return false;

  const currentUid = api.getAccountUid();

  if (currentUid && currentUid !== targetUid) {
    return false;
  }

  return true;

}

function queueGroupNavigation(groupId, targetUid) {

  if (
    !validateGroupNavigation(groupId, targetUid)
  ) return false;

  clearGroupNavigation();

  pendingGroupNavigation = Object.freeze({
    groupId,
    targetUid
  });

  return true;

}

async function processGroupNavigation() {

  const request = pendingGroupNavigation;

  if (
    !request ||
    busy ||
    !api.isConnected() ||
    !api.isEnabled()
  ) return false;

  const uid = api.getAccountUid();

  if (!uid) return false;

  if (uid !== request.targetUid) {

    clearGroupNavigation();

    return false;

  }

  pendingGroupNavigation = null;

  const navigationToken =
    ++groupNavigationGeneration;

  const controllerToken = generation;

  const inboxToken = inboxGeneration;

  const isCurrent = () => (
    navigationToken === groupNavigationGeneration &&
    controllerToken === generation &&
    inboxToken === inboxGeneration &&
    api.isConnected() &&
    api.isEnabled() &&
    api.getAccountUid() === uid
  );

  try {

    const data = await api.list();

    if (!isCurrent()) return false;

    if (
      data.accountUid !== uid ||
      !Array.isArray(data.groups) ||
      !data.groups.some(
        group => group.id === request.groupId
      ) ||
      busy
    ) return false;

    if (inboxMode !== "group") {

      setInboxMode("group");

    }

    if (opened) {

      await selectGroup(request.groupId);

      return (
        navigationToken === groupNavigationGeneration &&
        api.getAccountUid() === uid &&
        opened &&
        activeId === request.groupId &&
        currentGroup?.id === request.groupId
      );

    }

    return openInboxGroup(request.groupId);

  } catch {

    return false;

  }

}

/* ===== END V1.8 GROUP PUSH NAVIGATION CONTROLLER ===== */






/* ===== V1.8 GROUP PUSH EVENT INTEGRATION ===== */

function readGroupNavigationUrl() {

  const url = new URL(window.location.href);

  if (!url.searchParams.has("openGroup")) return;

  const groupIds =
    url.searchParams.getAll("openGroup");

  const targetUids =
    url.searchParams.getAll("pushAccount");

  const hasPrivateNavigation =
    url.searchParams.has("openChat");

  url.searchParams.delete("openGroup");
  url.searchParams.delete("pushAccount");

  try {

    window.history.replaceState(
      window.history.state,
      "",
      url.pathname + url.search + url.hash
    );

  } catch {

    return;

  }

  if (
    hasPrivateNavigation ||
    groupIds.length !== 1 ||
    targetUids.length !== 1
  ) return;

  if (
    queueGroupNavigation(
      groupIds[0],
      targetUids[0]
    )
  ) {

    void processGroupNavigation();

  }

}

function handleGroupPushNavigation(event) {

  const worker = navigator.serviceWorker.controller;

  if (!worker || event.source !== worker) return;

  const data = event.data;

  if (!data) return;

  /* Legacy Service Worker compatibility */

  if (data.type === "open-group") {

    if (event.ports?.length) {

      event.ports[0].close();

      return;

    }

    if (
      queueGroupNavigation(
        data.groupId,
        data.targetUid
      )
    ) {

      void processGroupNavigation();

    }

    return;

  }

  if (data.type !== "open-group-prepare") return;

  const port = event.ports?.[0];

  if (!port) return;

  const groupId = data.groupId;

  const targetUid = data.targetUid;

  const accepted = validateGroupNavigation(
    groupId,
    targetUid
  );

  let settled = false;

  let timer = null;

  function finish() {

    if (settled) return false;

    settled = true;

    if (timer !== null) {
      clearTimeout(timer);
    }

    port.onmessage = null;

    port.close();

    return true;

  }

  if (accepted) {

    const navigationToken =
      groupNavigationGeneration;

    const controllerToken = generation;

    const inboxToken = inboxGeneration;

    port.onmessage = event => {

      if (settled) return;

      const commit = event.data;

      const authorized = (
        commit?.type === "open-group-commit" &&
        commit?.groupId === groupId &&
        commit?.targetUid === targetUid &&
        navigator.serviceWorker.controller === worker &&
        navigationToken === groupNavigationGeneration &&
        controllerToken === generation &&
        inboxToken === inboxGeneration &&
        validateGroupNavigation(groupId, targetUid)
      );

      if (!finish()) return;

      if (!authorized) return;

      if (
        queueGroupNavigation(groupId, targetUid)
      ) {

        void processGroupNavigation();

      }

    };

    timer = setTimeout(
      finish,
      2000
    );

  }

  try {

    port.postMessage({

      type: "open-group-ack",
      groupId,
      targetUid,
      accepted

    });

  } catch {

    finish();

    return;

  }

  if (!accepted) {

    finish();

  }

}



/* ===== END V1.8 GROUP PUSH EVENT INTEGRATION ===== */




function openInboxGroup(id = null) {

  if (
    inboxMode !== "group" ||
    !api.isEnabled() ||
    !api.getAccountUid() ||
    opened ||
    busy
  ) return false;

  inboxGeneration++;
inboxSearchData = null;
  opened = true;
  generation++;

  root.hidden = false;

  status();

  const uid = api.getAccountUid();

  if (id !== null) {

    selectGroup(id).then(() => {

      if (
        opened &&
        activeId === id &&
        api.getAccountUid() === uid
      ) {

        refresh();

      }

    });

  } else {

    refresh();

  }

  return true;

}



function clearGroup() {

    closeMessageActions();
    clearAttachment();
    renderedMessagesKey=null;
    closePicker();

    clearGroupInformation();

    clearGroupHeader();

    generation++;

activeId = null;
currentGroup = null;
replyDraft = null;
renderReplyComposer();


    bindLanguageText(
      $("lspGroupTitle"),
      () => gcT("groupChat.title", "Group Chat")
    );
    $("lspGroupMessages").replaceChildren();
    $("lspGroupMembers").replaceChildren();
    $("lspGroupInput").value = "";
    $("lspGroupComposer").hidden = true;
    $("lspGroupInviteMore").hidden = true;
    $("lspGroupLeave").hidden = true;

  }

  function renderList(data) {


  const uid = api.getAccountUid();

  if (!uid || !bindPendingAccount(uid)) {
    clearGroup();
    return;
  }

  const allowedGroups = new Set(
    data.groups.map(group => group.id)
  );

  for (const id of pendingMessages.keys()) {

    if (!allowedGroups.has(id)) {
      pendingMessages.delete(id);
    }

  }



    const groups = $("lspGroupList");
    const invites = $("lspGroupInvitations");

    groups.replaceChildren();
    invites.replaceChildren();

    if (!data.groups.length) {

      groups.append(
        localizedElement(
          "div",
          "lsp-gc-empty",
          "groupChat.inbox.empty",
          "You have no group chats yet."
        )
      );

    }

    for (const group of data.groups) {

      const row = button(
        group.name + " · " + group.memberCount,
        () => selectGroup(group.id),
        "lsp-gc-group"
      );

      if (group.id === activeId) {
        row.classList.add("active");
      }

      if (group.groupAvatar) {
        const small = inboxAvatar(group);
        small.className = "gc14-small";
        row.prepend(small);
      }
      if (group.approvalCount) row.append(approvalBadge(group));
      groups.append(row);

    }

    for (const invite of data.invites) {

const row = el("div", "lsp-gc-invitation");

const inviterLine = el(
  "div",
  "lsp-gc-inviter-line"
);

const inviterAvatar = createInboxGroupAvatar(
  invite.inviter
);

inviterAvatar.className = "lsp-gc-inviter-avatar";

attachProfileAvatar(
  inviterAvatar,
  invite.inviterAvatar
);

inviterLine.append(
  inviterAvatar,
  dynamicElement(
    "div",
    "lsp-gc-muted",
    () => gcT(
      "groupChat.invitedBy",
      "Invited by {name}",
      { name: invite.inviter }
    )
  )
);

row.append(
  el("strong", "", invite.name),
  inviterLine
);


      const actions = el("div", "lsp-gc-actions");

      actions.append(

        localizedButton(
          "groupChat.accept",
          "Accept",
          () => mutate(async () => {

            await api.accept(invite.id);

            await selectGroup(invite.id);

          }),
          "primary"
        ),

        localizedButton(
          "groupChat.decline",
          "Decline",
          () => mutate(async () => {

            await api.decline(invite.id);

          })
        )

      );

      row.append(actions);
      invites.append(row);

    }

    $("lspGroupInviteCount").textContent =
      String(data.invites.length);

    if (
      activeId &&
      !data.groups.some(g => g.id === activeId)
    ) {
      clearGroup();
    }

  }


// V1.5 attachment draft and upload live inside the active conversation.
const attachmentMimes=Object.freeze({
  "image/jpeg":"image","image/png":"image","image/webp":"image","image/gif":"image",
  "video/mp4":"video","video/webm":"video","video/quicktime":"video"
});
const mediaComposer=$("lspGroupComposer");
const attachButton=localizedButton("groupChat.attach","Attach photo or video",()=>{
  if(!busy && opened && activeId && !getPendingMessage(activeId)) filePicker.click();
},"gc15-attach");
attachButton.type="button";
const attachLabel=localizedElement("span","gc14-sr","groupChat.attach","Attach photo or video");
const clip=document.createElementNS("http://www.w3.org/2000/svg","svg");
clip.setAttribute("viewBox","0 0 24 24");
clip.setAttribute("aria-hidden","true");
const path=document.createElementNS("http://www.w3.org/2000/svg","path");
path.setAttribute("d","M21 11.5 12 20.5a6 6 0 0 1-8.5-8.5L14 1.5a4 4 0 0 1 5.7 5.7L9.2 17.7a2 2 0 1 1-2.8-2.8l9-9");
clip.append(path);attachButton.replaceChildren(clip,attachLabel);
gcLanguageBindings.delete(attachButton);
attachButton.removeAttribute("data-lsp-gc-language");
const filePicker=el("input","gc15-file");
filePicker.type="file";
filePicker.accept=Object.keys(attachmentMimes).join(",");
filePicker.hidden=true;
const mediaPreview=el("div","gc15-preview");
mediaPreview.hidden=true;
const previewVisual=el("div","gc15-preview-visual");
const previewName=el("span","gc15-filename");
const cancelDraft=localizedButton("groupChat.removeAttachment","Remove attachment",()=>{
  if(!busy && !getPendingMessage(activeId)){clearAttachment();renderAttachmentControls();attachButton.focus();}
},"gc15-remove");
cancelDraft.type="button";
mediaPreview.append(previewVisual,previewName,cancelDraft);
mediaComposer.prepend(mediaPreview,attachButton,filePicker);
/* ===== V1.7 REPLY COMPOSER ===== */

function replyComposerState(){
  const uid=api.getAccountUid();

  if(!opened || !activeId || !uid ||
     currentGroup?.id!==activeId) return null;

  const pending=getPendingMessage(activeId);

  const seq=pending
    ? pending.replyTo
    : replyDraft?.id===activeId && replyDraft?.uid===uid
      ? replyDraft.seq
      : undefined;

  if(!Number.isSafeInteger(seq) || seq<1) return null;

  const target=currentGroup.messages.find(
    m=>m.seq===seq && m.recalled!==true
  );

  return {seq,target,pending:!!pending};
}

function replyDescription(target){
  if(!target || target.unavailable){
    return gcT(
      "groupChat.replyUnavailable",
      "Original message unavailable"
    );
  }

  const text=typeof target.text==="string"
    ? target.text.slice(0,200)
    : "";

  const kind=target.media?.kind || target.kind;

  if(kind==="image"){
    return gcT("groupChat.replyPhoto","Photo")+
      (text?": "+text:"");
  }

  if(kind==="video"){
    return gcT("groupChat.replyVideo","Video")+
      (text?": "+text:"");
  }

  return text;
}

function replyHeadingText(){
  const state=replyComposerState();
  if(!state)return "";

  return gcT("groupChat.replyingTo","Replying to")+
    (state.target?" "+state.target.name:"");
}

function replySnippetText(){
  const state=replyComposerState();
  if(!state)return "";

  const text=replyDescription(state.target)
    .replace(/\s+/g," ")
    .trim();

  const chars=Array.from(text);

  return chars.length>80
    ? chars.slice(0,79).join("")+"\u2026"
    : text;
}

const replyPreview=el("div","gc17-reply-preview");
replyPreview.id="lspGroupReplyPreview";
replyPreview.hidden=true;

const replyCopy=el("div","gc17-reply-copy");
replyCopy.setAttribute("aria-live","polite");

const replyHeading=dynamicElement(
  "strong","gc17-reply-heading",replyHeadingText
);

const replySnippet=dynamicElement(
  "span","gc17-reply-snippet",replySnippetText
);

const cancelReply=button(
  "\u00d7",
  ()=>{
    if(busy || getPendingMessage(activeId))return;
    replyDraft=null;
    renderReplyComposer();
    $("lspGroupInput").focus();
  },
  "gc17-reply-cancel"
);

cancelReply.type="button";
cancelReply.id="lspGroupReplyCancel";

function replyCancelLabel(){
  const label=gcT(
    "groupChat.cancelReply",
    "Cancel reply"
  );

  cancelReply.setAttribute("aria-label",label);
  cancelReply.title=label;

  return "\u00d7";
}

cancelReply.textContent=replyCancelLabel();

bindLanguageText(
  cancelReply,
  replyCancelLabel
);
replyCopy.append(replyHeading,replySnippet);
replyPreview.append(replyCopy,cancelReply);
mediaComposer.prepend(replyPreview);

function renderReplyComposer(){
  const state=replyComposerState();

  replyPreview.hidden=!state;
  replyHeading.textContent=replyHeadingText();
  replySnippet.textContent=replySnippetText();

  cancelReply.hidden=!!state?.pending;
  cancelReply.disabled=busy;
}

function selectReply(seq){
  const uid=api.getAccountUid();

  if(!opened || busy || !activeId || !uid ||
     currentGroup?.id!==activeId ||
     getPendingMessage(activeId) ||
     !Number.isSafeInteger(seq) || seq<1){
    return false;
  }

  const target=currentGroup.messages.find(
    m=>m.seq===seq && m.recalled!==true
  );

  if(!target)return false;

  replyDraft=Object.freeze({
    id:activeId,uid,seq
  });

  renderReplyComposer();
  $("lspGroupInput").focus();

  return true;
}
let mediaDraft=null,uploadController=null,previewSource=null,renderedMessagesKey=null;
function clearAttachment(){
  if(uploadController)uploadController.abort();
  if(mediaDraft?.localURL)URL.revokeObjectURL(mediaDraft.localURL);
  mediaDraft=null;
  filePicker.value="";
  previewVisual.replaceChildren();
  previewSource=null;
  mediaPreview.hidden=true;
}
function renderAttachmentControls(){
  const pending=getPendingMessage(activeId);
  const selected=pending?.media || mediaDraft;
  attachButton.hidden=typeof api.sendMedia!=="function";
  attachButton.disabled=busy || !!pending || !activeId;
  mediaPreview.hidden=!selected;
  cancelDraft.hidden=!!pending;
  cancelDraft.disabled=busy;
  if(!selected){previewVisual.replaceChildren();previewSource=null;return;}
  previewName.textContent=selected.name;
  const src=selected.localURL || selected.url;
  if(src!==previewSource){
    const element=el(selected.kind==="video"?"video":"img","");
    if(selected.kind==="video"){element.muted=true;element.playsInline=true;element.preload="metadata";}
    else element.alt="";
    element.src=src;
    previewVisual.replaceChildren(element);
    previewSource=src;
  }
}
filePicker.onchange=()=>{
  const file=filePicker.files[0];
  filePicker.value="";
  if(!file || busy || !opened || !activeId || getPendingMessage(activeId) || !api.getAccountUid())return;
  const kind=attachmentMimes[file.type];
  const max=kind==="image"?5*1024*1024:20*1024*1024;
  if(!Object.hasOwn(attachmentMimes,file.type) || !file.size || file.size>max){
    localizedStatus("groupChat.mediaLimit","Choose a supported image up to 5 MB or video up to 20 MB.");
    return;
  }
  clearAttachment();
  mediaDraft={id:activeId,uid:api.getAccountUid(),name:file.name,kind,file,localURL:URL.createObjectURL(file),url:null};
  renderAttachmentControls();
  status();
};
function safeMediaURL(kind,value){
  try{
    if(!["image","video"].includes(kind) || typeof value!=="string")return "";
    const u=new URL(value);
    const ext=kind==="image"?"jpg|png|webp|gif":"mp4|webm|mov";
    const pattern=new RegExp("^/lsp-user-media-v31/[a-f0-9]{64}/chat-"+kind+"/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\\.("+ext+")$");
    return u.protocol==="https:" && !u.username && !u.password && !u.search && !u.hash && pattern.test(u.pathname)?u.href:"";
  }catch{return "";}
}
function renderMedia(media){
  const box=el("div","gc15-media");
  const url=safeMediaURL(media.kind,media.url);
  const fallback=()=>box.replaceChildren(localizedElement("span","","groupChat.mediaUnavailable","Attachment unavailable"));
  if(!url){fallback();return box;}
  if(media.kind==="video"){
    const video=el("video","");
    video.controls=true;video.playsInline=true;video.preload="metadata";
    video.onerror=fallback;video.src=url;box.append(video);
  }else{
    const link=el("a","");
    link.href=url;link.target="_blank";link.rel="noopener noreferrer";
    const img=el("img","");
    img.loading="lazy";img.referrerPolicy="no-referrer";
    img.alt=gcT("groupChat.openImage","Open image");
    img.onerror=fallback;img.src=url;link.append(img);box.append(link);
  }
  return box;
}
async function uploadAttachment(draft){
  if(draft.url)return draft.url;
  const form=new FormData();
  form.append(draft.kind,draft.file);
  const controller=new AbortController();
  uploadController=controller;
  localizedStatus("groupChat.mediaUploading","Uploading attachment…");
  try{
    const res=await fetch("/api/upload-chat-"+draft.kind,{method:"POST",
      headers:{"x-uid":draft.uid},credentials:"same-origin",body:form,
      signal:AbortSignal.any([controller.signal,AbortSignal.timeout(120000)])});
    if(!res.ok)throw Error();
    const result=await res.json();
    const url=safeMediaURL(draft.kind,result.url);
    if(!url)throw Error();
    draft.url=url;return url;
  }catch{
    if(controller.signal.aborted)throw Error("GROUP_MEDIA_STALE");
    throw Error("GROUP_MEDIA_UPLOAD_FAILED");
  }finally{if(uploadController===controller)uploadController=null;}
}

function renderPendingControl() {

  const composer = $("lspGroupComposer");

  let control = $("lspGroupDiscardPending");

  if (!control) {

    control = localizedButton(
      "groupChat.discardMessage",
      "Discard pending message",
      () => {

        if (busy || !opened || !activeId) return;

        const message = getPendingMessage(activeId);

        if (!message) return;

        const confirmed = window.confirm(
          gcT(
            "groupChat.discardWarning",
            "This message may already have been sent. Check the group history before discarding it. Do you want to discard the pending message?"
          )
        );

        if (!confirmed) return;

        pendingMessages.delete(message.id);

        $("lspGroupInput").value = "";

        renderPendingControl();

        localizedStatus(
          "groupChat.messageDiscarded",
          "Pending message discarded."
        );

      }
    );

    control.id = "lspGroupDiscardPending";
    control.type = "button";

    composer.append(control);

  }

  control.hidden = !getPendingMessage(activeId);
control.disabled = busy;
renderAttachmentControls();
renderReplyComposer();
}



/* ==========================================
   V1.1 CONVERSATION HEADER CONTROLLER
========================================== */


/* ==========================================
   GROUP CHAT V1.1 - INFORMATION CONTROLLER
========================================== */

// V1.4 controls live inside the existing Group Information panel.
const profileNode = $("lspGroupInfoAvatar");
const photoBox = el("div","gc14-photo-box");
profileNode.before(photoBox);
photoBox.append(profileNode);
const camera = el("button","gc14-camera");
camera.type = "button";
camera.hidden = true;
const cameraLabel = localizedElement("span","gc14-sr","groupChat.editPhoto","Edit group photo");
camera.append(cameraLabel);
const svgNS = "http://www.w3.org/2000/svg";
const camIcon = document.createElementNS(svgNS,"svg");
camIcon.setAttribute("viewBox","0 0 24 24");
camIcon.setAttribute("aria-hidden","true");
const camPath = document.createElementNS(svgNS,"path");
camPath.setAttribute("d","M3 7h4l2-3h6l2 3h4v13H3Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0");
camIcon.append(camPath);
camera.append(camIcon);
photoBox.append(camera);
const edit = el("div","gc14-editor");
edit.hidden = true;
photoBox.after(edit);
const fileInput = el("input","");
fileInput.type = "file";
fileInput.accept = "image/png,image/jpeg,image/webp";
fileInput.hidden = true;
const preview = el("img","gc14-preview");
preview.alt = "";
preview.hidden = true;
const notice = el("div","gc14-notice");
notice.setAttribute("role","status");
const requestsNode = el("div","gc14-requests");
const proposeBtn = localizedButton("groupChat.propose","Suggest friends",()=> {
  if (activeId && currentGroup?.canPropose) openPicker(activeId,true);
},"gc14-propose");
proposeBtn.hidden = true;
$("lspGroupInviteMore").after(proposeBtn);
$("lspGroupInviteMore").parentElement.after(notice,requestsNode);
let draftPhoto = null, draftURL = null, photoSession = 0;
function clearEdit() {
  photoSession++;
  edit.hidden = true;
  preview.hidden = true;
  preview.removeAttribute("src");
  fileInput.value = "";
  draftPhoto = null;
  if (draftURL) URL.revokeObjectURL(draftURL);
  draftURL = null;
}
function clearNotice() {
  gcLanguageBindings.delete(notice);
  notice.removeAttribute("data-lsp-gc-language");
  notice.textContent = "";
}
function canEditPhoto() {
  return opened && !root.hidden && !$("lspGroupInfoPanel").hidden &&
    api.isEnabled() && api.isConnected() && !!activeId && activeId === currentGroup?.id &&
    currentGroup.owner === true && currentGroup.members.some(m=>m.me && m.owner && m.uid===api.getAccountUid());
}
function infoAction(action) {
  const session = generation, account = api.getAccountUid(), id = activeId;
  if (!account || !id || !opened || busy || $("lspGroupInfoPanel").hidden) return;
  clearNotice();
  return mutate(async()=>{
    try { await action(); }
    catch(e) {
      if (opened && generation===session && account===api.getAccountUid() && activeId===id) {
        const [key,fallback] = Object.hasOwn(errors,e.message) ? errors[e.message] :
          ["groupChat.error.generic","Please try again."];
        bindLanguageText(notice,()=>gcT(key,fallback));
      }
    }
  });
}
camera.onclick = () => {
  if (!canEditPhoto() || busy) return;
  if (!edit.hidden) {clearEdit();return;}
  clearNotice();
  edit.hidden=false;
  savePhoto.hidden=true;
  removePhoto.hidden=!currentGroup.groupAvatar;
  choosePhoto.focus();
};
const choosePhoto = localizedButton("groupChat.choosePhoto","Choose photo",()=>{
  if (!busy && canEditPhoto()) fileInput.click();
});
const cancelPhoto = localizedButton("common.cancel","Cancel",()=>{
  if (!busy) {clearEdit();camera.focus();}
});
const savePhoto = localizedButton("groupChat.savePhoto","Save photo",()=>submitPhoto(false),"primary");
const removePhoto = localizedButton("groupChat.removePhoto","Remove photo",()=>submitPhoto(true),"danger");
edit.append(fileInput,preview,choosePhoto,savePhoto,removePhoto,cancelPhoto);
fileInput.onchange = async () => {
  const file = fileInput.files[0];
  if (!file || busy || edit.hidden || !canEditPhoto()) return;
  clearEdit(); clearNotice(); edit.hidden=false; savePhoto.hidden=true;
  const session = photoSession;
  try {
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>5242880) throw Error();
    const image = await createImageBitmap(file);
    const edge = Math.min(image.width,image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,512,512);
    ctx.drawImage(image,(image.width-edge)/2,(image.height-edge)/2,edge,edge,0,0,512,512);
    image.close();
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.88));
    if (!blob) throw Error();
    if (session!==photoSession || !canEditPhoto()) return;
    draftPhoto=blob;
    preview.src=draftURL=URL.createObjectURL(blob);
    preview.hidden=false;
    savePhoto.hidden=false;
    savePhoto.focus();
  } catch {
    if (session===photoSession) bindLanguageText(notice,()=>gcT("groupChat.photoLimit","Choose a JPG, PNG or WebP up to 5 MB."));
  }
};
function submitPhoto(remove) {
  if (busy || !canEditPhoto() || edit.hidden || (!remove && !draftPhoto)) return;
  if (remove && !confirm(gcT("groupChat.confirmPhoto","Remove the group photo?"))) return;
  const session=photoSession, id=activeId, account=api.getAccountUid();
  infoAction(async()=>{
    let url=null;
    if (!remove) {
      const fd=new FormData();
      fd.append("avatar",draftPhoto,"group.jpg");
      try {
        const response=await fetch("/api/upload-avatar",{method:"POST",headers:{"x-uid":account},body:fd,
          credentials:"same-origin",signal:AbortSignal.timeout(65000)});
        if (!response.ok) throw Error();
        url=(await response.json()).url;
        if (typeof url!=="string" || !url) throw Error();
      } catch {throw Error("GROUP_PHOTO_ERROR");}
    }
    if (session!==photoSession || id!==activeId || account!==api.getAccountUid() || !canEditPhoto()) return;
    await api.groupPhoto(id,url);
    if (session===photoSession) {clearEdit();camera.focus();}
  });
}
function renderGroupTools(group) {
  const owner = group.owner && group.members.some(m=>m.me && m.owner && m.uid===api.getAccountUid());
  camera.hidden = !owner || !api.groupPhoto;
  if (!owner) clearEdit();
  proposeBtn.hidden = !group.canPropose || !api.propose;
  requestsNode.replaceChildren();
  if (!group.requests?.length) return;
  requestsNode.append(owner ? localizedElement("h4","","groupChat.review","Requests to review") :
    localizedElement("h4","","groupChat.sent","Awaiting approval"));
  for (const q of group.requests) {
    const row=el("div","gc14-request"), avatar=createInboxGroupAvatar(q.name);
    avatar.className="gc14-small";
    attachProfileAvatar(avatar,q.avatar);
    const details=el("div","gc14-person");
    details.append(el("strong","",q.name));
    if (owner) details.append(dynamicElement("div","lsp-gc-muted",()=>gcT("groupChat.suggestedBy","Suggested by {name}",{name:q.byName})));
    const actions=el("div","gc14-decisions");
    const decide=op=>()=>{
      if (!row.isConnected || currentGroup?.id!==group.id || !currentGroup.requests?.some(x=>x.id===q.id)) return;
      infoAction(()=>api[op](group.id,q.id));
    };
    if (owner) actions.append(
      localizedButton("groupChat.approve","Approve",decide("approve"),"primary"),
      localizedButton("groupChat.reject","Decline",decide("reject")));
    else actions.append(localizedButton("groupChat.withdraw","Withdraw",decide("withdraw")));
    row.append(avatar,details,actions);
    requestsNode.append(row);
  }
}
function closeGroupInformation(restoreFocus = false) {
  clearEdit(); clearNotice();

  closeMemberActionMenu();

  const panel = $("lspGroupInfoPanel");
  const trigger = $("lspGroupInfoOpen");

  panel.hidden = true;

  root.classList.remove("lsp-gc-info-open");

  trigger.setAttribute("aria-expanded", "false");

  if (
    restoreFocus &&
    opened &&
    !trigger.hidden &&
    !root.hidden
  ) {
    trigger.focus();
  }

}

function clearGroupInformation() {
  requestsNode.replaceChildren();
  camera.hidden = proposeBtn.hidden = true;

  closeGroupInformation();

  const trigger = $("lspGroupInfoOpen");
  const avatar = $("lspGroupInfoAvatar");
  const name = $("lspGroupInfoName");
  const count = $("lspGroupInfoMemberCount");

  trigger.hidden = true;

  avatar.replaceChildren();

  name.textContent = "";

  gcLanguageBindings.delete(count);

  count.removeAttribute(
    "data-lsp-gc-language"
  );

  count.textContent = "";

  $("lspGroupInfoPanel").scrollTop = 0;

}

function renderGroupInformation(group) {

  const avatar = $("lspGroupInfoAvatar");
  const name = $("lspGroupInfoName");
  const count = $("lspGroupInfoMemberCount");

  paintGroupPhoto(avatar,group);
  renderGroupTools(group);

  name.textContent = group.name;

  bindLanguageText(
    count,
    () => gcT(
      "groupChat.memberCount",
      "{count} members",
      {
        count: group.members.length
      }
    )
  );

  $("lspGroupInfoOpen").hidden = false;

}

function openGroupInformation() {
  closeMessageActions();

  const uid = api.getAccountUid();

  if (
    !opened ||
    root.hidden ||
    busy ||
    !api.isEnabled() ||
    !uid ||
    !activeId ||
    !currentGroup ||
    currentGroup.id !== activeId ||
    !currentGroup.members.some(
      member =>
        member.me === true &&
        member.uid === uid
    )
  ) {
    return false;
  }

  const panel = $("lspGroupInfoPanel");
  const trigger = $("lspGroupInfoOpen");

  renderGroupInformation(currentGroup);

  panel.hidden = false;

  root.classList.add("lsp-gc-info-open");

  trigger.setAttribute("aria-expanded", "true");

  panel.scrollTop = 0;

  $("lspGroupInfoClose").focus();

  return true;

}




function clearGroupHeader() {

  const avatar = $("lspGroupHeaderAvatar");

  const memberCount = $("lspGroupHeaderMemberCount");

  if (avatar) {

    avatar.replaceChildren();

    const svg = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg"
    );

    svg.setAttribute("class", "msg-svg");

    svg.setAttribute("aria-hidden", "true");

    const use = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "use"
    );

    use.setAttribute("href", "#mi-users");

    svg.append(use);

    avatar.append(svg);

  }

  if (memberCount) {

    gcLanguageBindings.delete(memberCount);

    memberCount.removeAttribute(
      "data-lsp-gc-language"
    );

    memberCount.textContent = "";

    memberCount.hidden = true;

  }

}



function renderGroupHeader(group) {

  const avatar = $("lspGroupHeaderAvatar");

  const memberCount = $("lspGroupHeaderMemberCount");

  if (!avatar || !memberCount) {
    return;
  }

  paintGroupPhoto(avatar,group);

  bindLanguageText(
    memberCount,

    () => gcT(
      "groupChat.memberCount",
      "{count} members",
      {
        count: group.members.length
      }
    )
  );

  memberCount.hidden = false;

}


/* V1.6 - message actions. Uses only the authenticated Group Chat transport. */
const messageMenu=el("div","gc16-menu");
messageMenu.id="lspGroupMessageActions";
messageMenu.hidden=true;
messageMenu.setAttribute("role","menu");
root.append(messageMenu);
let messageAction=null, messagePress=null;
function clearMessagePress(){
  const press=messagePress;
  messagePress=null;

  if(!press)return;

  clearTimeout(press.timer);
  press.ctx.bubble.classList.remove("gc17-swiping");
  press.ctx.bubble.style.removeProperty("--gc17-swipe-x");
}
function closeMessageActions(restore=false){
  clearMessagePress();
  const prev=messageAction;messageAction=null;
  messageMenu.hidden=true;messageMenu.replaceChildren();
  if(prev?.trigger){
    prev.trigger.setAttribute("aria-expanded","false");
    if(restore && opened && !root.hidden && prev.trigger.isConnected)prev.trigger.focus({preventScroll:true});
  }
}
function liveMessage(ctx){
  if(!ctx || busy || !opened || root.hidden || !api.isEnabled() || !api.isConnected() ||
      !ctx.row.isConnected || generation!==ctx.generation || activeId!==ctx.id ||
      api.getAccountUid()!==ctx.uid || currentGroup?.id!==ctx.id ||
      !$( "lspGroupPicker").hidden || !$( "lspGroupInfoPanel").hidden ||
      !currentGroup.members.some(x=>x.me===true && x.uid===ctx.uid))return null;
  return currentGroup.messages.find(x=>x.seq===ctx.seq) || null;
}
function positionMessageMenu(anchor){
  const r=anchor.getBoundingClientRect(), win=window.visualViewport;
  const left=win?.offsetLeft||0,top=win?.offsetTop||0;
  const right=left+(win?.width||document.documentElement.clientWidth),bottom=top+(win?.height||window.innerHeight);
  messageMenu.style.maxWidth=Math.max(0,right-left-16)+"px";
  messageMenu.style.maxHeight=Math.max(0,bottom-top-16)+"px";
  const w=messageMenu.offsetWidth,h=messageMenu.offsetHeight;
  const x=Math.max(left+8,Math.min(r.right-w,right-w-8));
  let y=r.top-h-6;
  if(y<top+8)y=r.bottom+6;
  y=Math.max(top+8,Math.min(y,bottom-h-8));
  messageMenu.style.left=x+"px";messageMenu.style.top=y+"px";
}
function updateMessageActionLanguage(){
  const label=gcT("groupChat.messageActions","Message actions");
  messageMenu.setAttribute("aria-label",label);
  for(const trigger of root.querySelectorAll(".gc16-trigger"))trigger.setAttribute("aria-label",label);
}
function copyGroupMessage(text,valid){
  // Clipboard never goes through the transport. Fallback preserves the selection.
  const legacy=()=>{
    if(!valid())throw Error("COPY_STALE");
    const selection=document.getSelection(),ranges=[];
    if(selection)for(let i=0;i<selection.rangeCount;i++)ranges.push(selection.getRangeAt(i).cloneRange());
    const previous=document.activeElement,field=el("textarea","gc16-clipboard");
    field.value=text;field.readOnly=true;root.append(field);
    try{
      field.focus({preventScroll:true});field.select();field.setSelectionRange(0,text.length);
      if(!document.execCommand("copy"))throw Error("COPY_FAILED");
    }finally{
      field.remove();if(previous?.isConnected)previous.focus({preventScroll:true});
      if(selection){selection.removeAllRanges();for(const range of ranges)try{selection.addRange(range)}catch{}}
    }
  };
  if(typeof navigator.clipboard?.writeText==="function")return navigator.clipboard.writeText(text).catch(()=>legacy());
  try{legacy();return Promise.resolve()}catch(e){return Promise.reject(e)}
}
function activateMessageAction(ctx,op){
  const live=liveMessage(ctx);
  if(!live){closeMessageActions();return;}
closeMessageActions(op!=="reply");

if(op==="reply"){
  if(!live.recalled)selectReply(ctx.seq);
  return;
}

if(op==="copy"){
    if(live.recalled || typeof live.text!=="string" || !live.text.trim())return;
    copyGroupMessage(live.text,()=>!!liveMessage(ctx)).then(()=>{
      if(liveMessage(ctx))localizedStatus("groupChat.messageCopied","Message copied.");
    },()=>{
      if(liveMessage(ctx))localizedStatus("groupChat.messageCopyFailed","Unable to copy the message.");
    });
    return;
  }
  if(op==="recall" && (live.me!==true || live.recalled))return;
  if(op!=="recall" && op!=="delete")return;
  const confirmText=op==="recall"?gcT("groupChat.messageRecallConfirm","Recall this message for everyone?"):
    gcT("groupChat.messageDeleteConfirm","Delete this message for you only?");
  if(!window.confirm(confirmText) || !liveMessage(ctx))return;
  const call=op==="recall"?api.recallMessage:api.deleteMessage;
  mutate(()=>call(ctx.id,ctx.seq));
}
function openMessageActions(ctx){
  const live=liveMessage(ctx);
  if(!live)return false;
  closeMessageActions();messageAction=ctx;
  const add=(key,fallback,op,danger=false)=>{
    const b=localizedButton(key,fallback,()=>activateMessageAction(ctx,op), "gc16-action"+(danger?" gc16-danger":""));
    b.setAttribute("role","menuitem");messageMenu.append(b);
  };

if(!live.recalled && !getPendingMessage(ctx.id)){
  add("groupChat.messageReply","Reply","reply");
}


  if(!live.recalled && typeof live.text==="string" && live.text.trim())add("groupChat.messageCopy","Copy", "copy");
  if(live.me===true && !live.recalled)add("groupChat.messageRecall","Recall for everyone","recall",true);
  add("groupChat.messageDelete","Delete for me","delete",true);
  updateMessageActionLanguage();
  ctx.trigger.setAttribute("aria-expanded","true");
  messageMenu.hidden=false;positionMessageMenu(ctx.bubble);
  messageMenu.querySelector("button")?.focus({preventScroll:true});
  return true;
}
function installMessageActions(row,bubble,meta,message,group,uid){
  if(typeof api.recallMessage!=="function" || typeof api.deleteMessage!=="function" ||
     !Number.isSafeInteger(message.seq) || message.seq<1)return;
  const trigger=button("⋯",()=>openMessageActions(ctx),"gc16-trigger");
  trigger.setAttribute("aria-label",gcT("groupChat.messageActions","Message actions"));
  trigger.setAttribute("aria-haspopup","menu");trigger.setAttribute("aria-controls",messageMenu.id);
  trigger.setAttribute("aria-expanded","false");
  const ctx={id:group.id,seq:message.seq,uid,generation,row,bubble,trigger};
  meta.append(trigger);bubble.classList.add("gc16-actionable");
if(!message.recalled){
  bubble.classList.add("gc17-swipeable");
}
  // Right click works on images and text. Native video controls remain usable.

let suppressClick=false;

bubble.addEventListener("contextmenu",e=>{
  if(e.target.closest("video"))return;

  const fromPress=!!messagePress ||
    e.pointerType==="touch" ||
    e.sourceCapabilities?.firesTouchEvents;

  if(fromPress && (
    suppressClick ||
    messagePress?.mode==="swipe"
  )){
    e.preventDefault();
    e.stopPropagation();
    return;
  }

  if(openMessageActions(ctx)){
    if(fromPress)suppressClick=true;
    e.preventDefault();
    e.stopPropagation();
  }
});

bubble.addEventListener("pointerdown",e=>{
  suppressClick=false;

  if(e.pointerType==="mouse" ||
     e.button!==0 || !e.isPrimary ||
     e.target.closest("video,button,a,input"))return;

  const live=liveMessage(ctx);
  if(!live)return;

  clearMessagePress();

  const press={
    id:e.pointerId,
    x:e.clientX,
    y:e.clientY,
    ctx,
    timer:null,
    mode:"press",
    canReply:!live.recalled && !getPendingMessage(ctx.id),
    suppress:()=>{suppressClick=true;}
  };

  messagePress=press;

  press.timer=setTimeout(()=>{
    if(messagePress!==press || press.mode!=="press")return;
    if(openMessageActions(ctx))suppressClick=true;
  },500);
});


  bubble.addEventListener("click",e=>{
    if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}
  },true);
}


document.addEventListener("pointerup",e=>{
  const press=messagePress;
  if(!press || press.id!==e.pointerId)return;

  const dx=e.clientX-press.x;
  const dy=e.clientY-press.y;

  const activate=
    press.mode==="swipe" &&
    dx<=-64 &&
    Math.abs(dx)>=Math.abs(dy)*1.35;

  clearMessagePress();

  if(activate){
    const live=liveMessage(press.ctx);

    if(live && !live.recalled &&
       !getPendingMessage(press.ctx.id)){
      press.suppress();
      selectReply(press.ctx.seq);
    }
  }
},true);

document.addEventListener("pointercancel",e=>{
  if(messagePress?.id===e.pointerId){
    clearMessagePress();
  }
},true);

document.addEventListener("pointermove",e=>{
  const press=messagePress;
  if(!press || press.id!==e.pointerId)return;

  if(!liveMessage(press.ctx)){
    clearMessagePress();
    return;
  }

  const dx=e.clientX-press.x;
  const dy=e.clientY-press.y;

  if(press.mode==="press"){
    if(Math.hypot(dx,dy)<=10)return;

    clearTimeout(press.timer);

    if(!press.canReply ||
       dx>=0 ||
       Math.abs(dx)<=Math.abs(dy)*1.35){
      clearMessagePress();
      return;
    }

    press.mode="swipe";
    press.suppress();
    press.ctx.bubble.classList.add("gc17-swiping");
  }

  if(Math.abs(dy)>Math.max(24,Math.abs(dx)*0.8)){
    clearMessagePress();
    return;
  }

  const distance=Math.min(84,Math.max(0,-dx));

  press.ctx.bubble.style.setProperty(
    "--gc17-swipe-x",
    -distance+"px"
  );
},true);

document.addEventListener("pointerdown",e=>{
  // A new contact cancels the previous press; the bubble may start a fresh one.
  clearMessagePress();
  if(messageAction && !messageMenu.contains(e.target) && !messageAction.trigger.contains(e.target))closeMessageActions();
},true);
document.addEventListener("focusin",e=>{
  if(messageAction && !messageMenu.contains(e.target) && e.target!==messageAction.trigger)closeMessageActions();
});
document.addEventListener("keydown",e=>{
  if(!messageAction)return;
  if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();closeMessageActions(true);return;}
  if(e.key==="Tab"){closeMessageActions(true);return;}
  if(!["ArrowDown","ArrowUp","Home","End"].includes(e.key))return;
  e.preventDefault();
  const nodes=[...messageMenu.querySelectorAll("button")],i=nodes.indexOf(document.activeElement);
  const next=e.key==="Home"?0:e.key==="End"?nodes.length-1:(i+(e.key==="ArrowDown"?1:nodes.length-1))%nodes.length;
  nodes[next]?.focus({preventScroll:true});
},true);
// Scroll/resize can be queued by scrollIntoView, focus, image layout or status updates
// even after a valid menu opens. Keep the same action nodes during geometry changes.
function refreshMessageMenuGeometry(){
  if(!messageAction){
    // A late scroll/resize from scrollIntoView or layout is not a new touch gesture.
    // Real drag, release, cancellation, wheel, or invalidation stop the pending press.
    if(messagePress && !liveMessage(messagePress.ctx))clearMessagePress();
    return;
  }
  if(!liveMessage(messageAction)){closeMessageActions();return;}
  positionMessageMenu(messageAction.bubble);
}
$( "lspGroupMessages").addEventListener("scroll",refreshMessageMenuGeometry,{passive:true});
// A deliberate wheel/touch interaction outside the menu dismisses it; layout scroll does not.
$( "lspGroupMessages").addEventListener("wheel",()=>{
  if(messageAction)closeMessageActions();else clearMessagePress();
},{passive:true});
window.addEventListener("resize",refreshMessageMenuGeometry);
window.visualViewport?.addEventListener("resize",refreshMessageMenuGeometry);
window.visualViewport?.addEventListener("scroll",refreshMessageMenuGeometry);
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="hidden")closeMessageActions();
});



/* ===== V1.7 REPLY MESSAGE RENDERING ===== */

function visibleReplyProjection(group,message){
  const quote=message.reply;

  if(message.recalled || !quote ||
     quote.unavailable===true ||
     !Number.isSafeInteger(quote.seq) ||
     quote.seq<1 || quote.seq>=message.seq ||
     typeof quote.name!=="string" ||
     typeof quote.text!=="string"){
    return null;
  }

  const target=group.messages.find(
    m=>m.seq===quote.seq && m.recalled!==true
  );

  return target?quote:null;
}

function jumpToReply(id,uid,token,sourceSeq,targetSeq){
  if(!opened || root.hidden ||
     generation!==token || activeId!==id ||
     currentGroup?.id!==id ||
     api.getAccountUid()!==uid ||
     !api.isConnected() || !api.isEnabled()){
    return;
  }

  const source=currentGroup.messages.find(
    m=>m.seq===sourceSeq
  );

  const quote=source
    ? visibleReplyProjection(currentGroup,source)
    : null;

  if(!quote || quote.seq!==targetSeq){
    localizedStatus(
      "groupChat.replyUnavailable",
      "Original message unavailable"
    );
    return;
  }

  const messages=$("lspGroupMessages");

  const targetRow=messages.querySelector(
    '[data-gc17-seq="'+targetSeq+'"]'
  );

  if(!targetRow)return;

  const top=messages.scrollTop+
    targetRow.getBoundingClientRect().top-
    messages.getBoundingClientRect().top-
    (messages.clientHeight-targetRow.offsetHeight)/2;

  messages.scrollTop=Math.max(0,top);

  targetRow.classList.remove("gc17-reply-highlight");
  void targetRow.offsetWidth;
  targetRow.classList.add("gc17-reply-highlight");
}

function renderReplyQuote(group,message,uid){
  if(message.recalled || !Object.hasOwn(message,"reply")){
    return null;
  }

  const quote=visibleReplyProjection(group,message);

  if(!quote){
    return localizedElement(
      "div",
      "gc17-quote gc17-quote-unavailable",
      "groupChat.replyUnavailable",
      "Original message unavailable"
    );
  }

  const token=generation;

  const preview=el("button","gc17-quote");
  preview.type="button";

  const label=localizedElement(
    "span","gc14-sr",
    "groupChat.replyJump","Go to original message"
  );

  const name=el(
    "strong","gc17-quote-name",quote.name
  );

  const snippet=dynamicElement(
    "span","gc17-quote-text",
    ()=>replyDescription(quote)
  );

  preview.append(label,name,snippet);

  preview.addEventListener("click",event=>{
    event.preventDefault();
    event.stopPropagation();

    jumpToReply(
      group.id,uid,token,message.seq,quote.seq
    );
  });

  return preview;
}


function renderGroup(group) {

  const uid = api.getAccountUid();

  if (
    !uid ||
    !group.members.some(m => m.me === true && m.uid === uid) ||
    !Number.isSafeInteger(group.nextSeq) ||
    group.nextSeq < 1
  ) {
    clearGroup();
    localizedStatus(
      "groupChat.error.stateUnverified",
      "Unable to verify the group state."
    );
    return;
  }

  if (!bindPendingAccount(uid)) {
    clearGroup();
    return;
  }

  currentGroup = group;

  const pending = getPendingMessage(group.id);

  if (pending) {
    $("lspGroupInput").value = pending.text;
  }
    gcLanguageBindings.delete($("lspGroupTitle"));

    $("lspGroupTitle").removeAttribute(
      "data-lsp-gc-language"
    );

    $("lspGroupTitle").textContent = group.name;
    renderGroupHeader(group);

    renderGroupInformation(group);

    $("lspGroupComposer").hidden = false;
    $("lspGroupInviteMore").hidden = !group.owner;
    $("lspGroupLeave").hidden = false;

    const messages = $("lspGroupMessages");

    const nearBottom =
      messages.scrollHeight -
      messages.scrollTop -
      messages.clientHeight < 100;

    const messageKey=JSON.stringify([group.id,group.messages]);
    if(renderedMessagesKey!==messageKey){
    closeMessageActions();
    renderedMessagesKey=messageKey;
    messages.replaceChildren();

    for (const message of group.messages) {

      const row = el(
        "div",
        "lsp-gc-message" +
        (message.me ? " mine" : "")
      );


if(Number.isSafeInteger(message.seq) && message.seq>0){
  row.setAttribute("data-gc17-seq",String(message.seq));
}


            if (!message.me) {

        const avatar = createInboxGroupAvatar(
          message.name
        );

avatar.className = "lsp-gc-message-avatar";

attachProfileAvatar(avatar, message.avatar);

row.append(avatar);

      }

      const content = el(
        "div",
        "lsp-gc-message-content"
      );

      const bubble = el(
        "div",
        "lsp-gc-bubble"
      );

      if (!message.me) {

        content.append(
          el(
            "div",
            "lsp-gc-sender",
            message.name
          )
        );

      }

      if(message.recalled===true)bubble.append(localizedElement("div","lsp-gc-text gc16-recalled","groupChat.messageRecalled","Message recalled"));
else {
  const quote=renderReplyQuote(group,message,uid);
  if(quote)bubble.append(quote);

  if(message.media)bubble.append(renderMedia(message.media));
  if(message.text || !message.media)bubble.append(el("div","lsp-gc-text",message.text));
}
      const meta=el("div","gc16-meta");
      meta.append(
        dynamicElement(
          "div",
          "lsp-gc-time",
          () => new Date(message.time).toLocaleTimeString(
            gcLocale(),
            {
              hour: "2-digit",
              minute: "2-digit"
            }
          )
        )
      );
      installMessageActions(row,bubble,meta,message,group,uid);
      content.append(bubble,meta.childElementCount===1?meta.firstChild:meta);
      row.append(content);

      messages.append(row);
    }

    if (!group.messages.length) {

      messages.append(
        localizedElement(
          "div",
          "lsp-gc-empty",
          "groupChat.firstMessage",
          "Say hello to start the conversation!"
        )
      );

    }

    if (nearBottom) {
      messages.scrollTop = messages.scrollHeight;
    }
    }

    renderMembers(group);

renderPendingControl();



  }



  /* ===== GROUP MEMBER ACTION MENU ===== */

  let activeMemberActionMenu = null;

  function closeMemberActionMenu(
    restoreFocus = false
  ) {

    const active = activeMemberActionMenu;

    activeMemberActionMenu = null;

    if (!active) return;

    active.panel.hidden = true;

    active.trigger.setAttribute(
      "aria-expanded",
      "false"
    );

    if (
      restoreFocus &&
      active.trigger.isConnected &&
      !$("lspGroupInfoPanel").hidden
    ) {
      active.trigger.focus();
    }

  }



  /* ===== MEMBER ACTION MENU LIFECYCLE ===== */

  document.addEventListener(
    "click",
    event => {

      const active = activeMemberActionMenu;

      if (!active) return;

      if (
        active.trigger.contains(event.target) ||
        active.panel.contains(event.target)
      ) {
        return;
      }

      closeMemberActionMenu();

    },
    true
  );

  document.addEventListener(
    "keydown",
    event => {

      if (
        event.key !== "Escape" ||
        !activeMemberActionMenu
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      closeMemberActionMenu(true);

    },
    true
  );

  document.addEventListener(
    "focusin",
    event => {

      const active = activeMemberActionMenu;

      if (!active) return;

      if (
        active.trigger.contains(event.target) ||
        active.panel.contains(event.target)
      ) {
        return;
      }

      closeMemberActionMenu();

    }
  );





  /* ===== MEMBER ACTION MENU RESIZE RECOVERY ===== */

  window.addEventListener(
    "resize",
    () => {
      if (!activeMemberActionMenu) return;

      closeMemberActionMenu(true);
    }
  );


  function canManageGroupMember(
    groupId,
    targetUid,
    pending
  ) {

    const uid = api.getAccountUid();

    if (
      !opened ||
      root.hidden ||
      busy ||
      !api.isEnabled() ||
      !uid ||
      $("lspGroupInfoPanel").hidden ||
      activeId !== groupId ||
      !currentGroup ||
      currentGroup.id !== groupId ||
      currentGroup.owner !== true ||
      targetUid === uid
    ) {
      return false;
    }

    const ownerVerified =
      currentGroup.members.some(
        member =>
          member.uid === uid &&
          member.me === true &&
          member.owner === true
      );

    if (!ownerVerified) return false;

    if (pending) {

      return (currentGroup.pending || [])
        .some(invite =>
          invite.uid === targetUid
        );

    }

    return currentGroup.members.some(
      member =>
        member.uid === targetUid &&
        !member.me &&
        !member.owner
    );

  }

  function createMemberActionMenu(
    group,
    target,
    pending,
    action
  ) {

    const wrapper = el(
      "div",
      "lsp-gc-member-menu"
    );

    const token = generation;
    const accountUid = api.getAccountUid();

    const trigger = button(
      "⋯",
      () => {

        if (
          generation !== token ||
          api.getAccountUid() !== accountUid ||
          !wrapper.isConnected ||
          !canManageGroupMember(
            group.id,
            target.uid,
            pending
          )
        ) {
          closeMemberActionMenu();
          return;
        }

        if (
          activeMemberActionMenu?.trigger ===
          trigger
        ) {
          closeMemberActionMenu(true);
          return;
        }

        closeMemberActionMenu();

        panel.hidden = false;

        trigger.setAttribute(
          "aria-expanded",
          "true"
        );

        activeMemberActionMenu = {
          trigger,
          panel
        };

        item.focus();

      },
      "lsp-gc-member-menu-trigger"
    );

    trigger.setAttribute(
      "aria-expanded",
      "false"
    );

    bindLanguageText(
      trigger,
      () => {

        trigger.setAttribute(
          "aria-label",
          gcT(
            "groupChat.memberActions",
            "Member actions"
          ) + ": " + target.name
        );

        return "⋯";

      }
    );

    const panel = el(
      "div",
      "lsp-gc-member-menu-panel"
    );

    panel.hidden = true;

    const item = localizedButton(
      pending
        ? "groupChat.cancelInvite"
        : "groupChat.removeMember",
      pending
        ? "Cancel invitation"
        : "Remove member",
      () => {

        if (
          generation !== token ||
          api.getAccountUid() !== accountUid ||
          !wrapper.isConnected ||
          activeMemberActionMenu?.trigger !==
            trigger ||
          panel.hidden ||
          !canManageGroupMember(
            group.id,
            target.uid,
            pending
          )
        ) {
          closeMemberActionMenu();
          return;
        }

        closeMemberActionMenu(true);

        action();

      },
      "danger lsp-gc-member-menu-item"
    );

    panel.append(item);

    wrapper.append(trigger, panel);

    return wrapper;

  }





  function renderMembers(group) {

    closeMemberActionMenu();

    const members = $("lspGroupMembers");

    members.replaceChildren();

    for (const member of group.members) {

      const row = el(
        "div",
        "lsp-gc-member"
      );

      const avatar = createInboxGroupAvatar(
        member.name
      );

      avatar.className = "lsp-gc-member-avatar";
attachProfileAvatar(avatar, member.avatar);

      const details = el(
        "div",
        "lsp-gc-member-details"
      );

      const name = el(
        "span",
        "lsp-gc-member-name",
        member.name
      );

      const role = dynamicElement(
        "span",
        "lsp-gc-member-role",
        () => {

          const labels = [];

          labels.push(
            member.owner
              ? gcT(
                  "groupChat.owner",
                  "Group owner"
                )
              : gcT(
                  "groupChat.member",
                  "Member"
                )
          );

          if (member.me) {
            labels.push(
              gcT(
                "groupChat.you",
                "You"
              )
            );
          }

          return labels.join(" · ");

        }
      );

      if (member.owner) {
        role.classList.add(
          "lsp-gc-member-role-owner"
        );
      }

      details.append(name, role);

      row.append(avatar, details);

      if (
        group.owner === true &&
        !member.me &&
        !member.owner
      ) {

        const menu = createMemberActionMenu(
          group,
          member,
          false,
          () => {

            if (!confirm(
              gcT(
                "groupChat.removeConfirm",
                "Remove this member from the group?"
              )
            )) return;

            if (!canManageGroupMember(
              group.id,
              member.uid,
              false
            )) return;

            mutate(async () => {

              await api.remove(
                group.id,
                member.uid
              );

            });

          }
        );

        row.append(menu);

      }


      members.append(row);

    }

    for (const invite of group.pending || []) {

      const row = el(
        "div",
        "lsp-gc-member lsp-gc-member-pending"
      );

      const avatar = createInboxGroupAvatar(
        invite.name
      );

      avatar.className = "lsp-gc-member-avatar";
attachProfileAvatar(avatar, invite.avatar);
      const details = el(
        "div",
        "lsp-gc-member-details"
      );

      const name = el(
        "span",
        "lsp-gc-member-name",
        invite.name
      );

      const role = dynamicElement(
        "span",
        "lsp-gc-member-role lsp-gc-member-role-pending",
        () => gcT(
          "groupChat.pendingShort",
          "Pending"
        )
      );

      details.append(name, role);





      row.append(avatar, details);

      if (group.owner === true) {

        const menu = createMemberActionMenu(
          group,
          invite,
          true,
          () => {

            if (!canManageGroupMember(
              group.id,
              invite.uid,
              true
            )) return;

            mutate(async () => {

              await api.remove(
                group.id,
                invite.uid
              );

            });

          }
        );

        row.append(menu);

      }


      members.append(row);

    }

  }



  async function refresh() {

    if (!opened) return;

    if (busy) {
      refreshPending = true;
      return;
    }

    if (refreshing) {
      refreshAgain = true;
      return;
    }

    refreshing = true;

    const token = generation;

    try {

      const data = await api.list();

      if (!opened || token !== generation) return;

      const uid = api.getAccountUid();

      if (
        !uid ||
        data.accountUid !== uid
      ) {

        resetInboxGroups();
        closeGroupPanel();

        return;

      }

      renderList(data);

      if (inboxMode === "group") {

        renderInboxGroups(data);

      }

      if (activeId) {

        const id = activeId;
        const viewToken = generation;

        const group = await api.view(id);

        if (
          opened &&
          generation === viewToken &&
          activeId === id
        ) {
          renderGroup(group);
        }

      }

    } catch (err) {

      if (!opened || token !== generation) return;

      if (
        [
          "GROUP_DENIED",
          "AUTH_REQUIRED",
          "SESSION_EXPIRED",
          "GROUP_DISABLED"
        ].includes(err.message)
      ) {

        clearGroup();

        $("lspGroupList").replaceChildren();
        $("lspGroupInvitations").replaceChildren();

      }

      showError(err);

    } finally {

      refreshing = false;

      if (refreshAgain) {

        refreshAgain = false;

        if (opened) refresh();

      }

    }

  }

  async function selectGroup(id) {

    clearGroup();

    activeId = id;

    const token = generation;

    localizedStatus(
      "groupChat.loading",
      "Loading group..."
    );

    try {

      const group = await api.view(id);

      if (
        !opened ||
        token !== generation ||
        activeId !== id
      ) return;

      renderGroup(group);

      status();

      $("lspGroupMessages").scrollTop =
        $("lspGroupMessages").scrollHeight;

    } catch (err) {

      if (token !== generation) return;

      clearGroup();
      showError(err);

    }

  }

  async function mutate(action) {

    if (busy || !opened) return;

    closeMessageActions();
    closeMemberActionMenu();

busy = true;

renderPendingControl();

status();
    try {

      await action();

    } catch (err) {

      if (opened) showError(err);

    } finally {

busy = false;
refreshPending = false;

renderPendingControl();

      if (opened) await refresh();

      /* V1.8 RESUME PENDING GROUP NAVIGATION */

      await processGroupNavigation();

    }

  }


    /* ===== GROUP PICKER SESSION LIFECYCLE ===== */

  let pickerGeneration = 0;

  let pickerReturnFocus = null;

  function closePicker(restoreFocus = false) {

    pickerGeneration++;

    $("lspGroupPicker").hidden = true;

    $("lspGroupFriendSearch").oninput = null;

    $("lspGroupName").oninput = null;

    $("lspGroupFriendList").onchange = null;

    $("lspGroupPickerConfirm").onclick = null;

    $("lspGroupPickerConfirm").disabled = true;

    $("lspGroupFriendList").replaceChildren();

    $("lspGroupFriendSearch").value = "";

    $("lspGroupName").value = "";

    $("lspGroupPickerSelectedCount").textContent = "0/19";

    $("lspGroupPickerEmpty").hidden = true;

    const pickerStatus = $("lspGroupPickerStatus");

    gcLanguageBindings.delete(pickerStatus);

    pickerStatus.removeAttribute(
      "data-lsp-gc-language"
    );

    pickerStatus.hidden = true;

    pickerStatus.textContent = "";

    const target = pickerReturnFocus;

    pickerReturnFocus = null;

    if (
      restoreFocus &&
      opened &&
      target?.isConnected &&
      target.getClientRects().length
    ) {
      target.focus();
    }

  }

  /* ===== GROUP PICKER FOCUS BOUNDARY ===== */

  document.addEventListener(
    "keydown",
    event => {

      const picker = $("lspGroupPicker");

      if (
        event.key !== "Tab" ||
        !opened ||
        root.hidden ||
        picker.hidden
      ) return;

      const focusable = Array.from(
        picker.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]'
        )
      ).filter(node =>
        !node.disabled &&
        node.tabIndex >= 0 &&
        node.getClientRects().length > 0
      );

      if (!focusable.length) {

        event.preventDefault();

        return;

      }

      const first = focusable[0];

      const last = focusable[focusable.length - 1];

      const active = document.activeElement;

      if (!focusable.includes(active)) {

        event.preventDefault();

        (event.shiftKey ? last : first).focus();

        return;

      }

      if (event.shiftKey && active === first) {

        event.preventDefault();

        last.focus();

      } else if (!event.shiftKey && active === last) {

        event.preventDefault();

        first.focus();

      }

    },
    true
  );


  async function openPicker(id = null, proposing = false) {
    closeMessageActions();

    if (
      busy ||
      !opened ||
      !api.isConnected() ||
      !api.getAccountUid()
    ) return;

    function canUsePickerMode() {

      const uid = api.getAccountUid();

      return (
        api.isEnabled() &&
        Boolean(uid) &&
        (
          id === null ||
          (
            activeId === id &&
            currentGroup?.id === id &&
            (proposing ? currentGroup.canPropose === true && !currentGroup.owner : currentGroup.owner === true) &&
            currentGroup.members.some(member =>
              member.uid === uid &&
              member.me === true &&
              (proposing ? !member.owner : member.owner === true)
            )
          )
        )
      );

    }

    if (!canUsePickerMode()) return;

    const returnFocus = document.activeElement;

    closePicker();

    pickerReturnFocus = returnFocus;

    const token = generation;

    const session = pickerGeneration;

    const accountUid = api.getAccountUid();

    function isCurrentPicker() {

      return (
        opened &&
        generation === token &&
        pickerGeneration === session &&
        api.isConnected() &&
        api.getAccountUid() === accountUid &&
        canUsePickerMode()
      );

    }

    const picker = $("lspGroupPicker");
    const list = $("lspGroupFriendList");
    const name = $("lspGroupName");

    const search = $("lspGroupFriendSearch");
    const selectedCount = $("lspGroupPickerSelectedCount");
    const empty = $("lspGroupPickerEmpty");
    const pickerStatus = $("lspGroupPickerStatus");
    const confirmButton = $("lspGroupPickerConfirm");

    search.value = "";
    selectedCount.textContent = "0/19";

    empty.hidden = true;
    pickerStatus.hidden = true;
    pickerStatus.textContent = "";

    confirmButton.disabled = true;

    picker.hidden = true;

    list.replaceChildren();

    name.value = "";
    name.hidden = id !== null;

    try {

      const result = await api.friends(id);

      if (!isCurrentPicker()) return;

      for (const friend of result.friends) {

        const label = el("label", "lsp-gc-friend");

        const input = document.createElement("input");

        input.type = "checkbox";
        input.value = friend.uid;

        const friendName = String(friend.name || "");

        const initials = friendName
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map(part => Array.from(part)[0])
          .join("")
          .toUpperCase() || "?";

        const avatar = el(
          "span",
          "lsp-gc-picker-avatar",
          initials
        );

        avatar.setAttribute("aria-hidden", "true");
attachProfileAvatar(avatar, friend.avatar);
        label.append(
          input,
          avatar,
          el(
            "span",
            "lsp-gc-picker-friend-name",
            friendName
          )
        );
        list.append(label);

      }

      function normalizeFriendSearch(value) {

        return String(value || "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/đ/g, "d")
          .replace(/Đ/g, "D")
          .toLowerCase()
          .trim();

      }

      function updatePickerSelection() {

        const inputs = Array.from(
          list.querySelectorAll('input[type="checkbox"]')
        );

        const count = inputs.filter(
          input => input.checked
        ).length;

        selectedCount.textContent = count + "/19";

        for (const input of inputs) {

          input.disabled =
            count >= 19 && !input.checked;

        }

        confirmButton.disabled =
          busy ||
          count < 1 ||
          count > 19 ||
          (id === null && !name.value.trim());

      }

      function filterPickerFriends() {

        const query = normalizeFriendSearch(
          search.value
        );

        const rows = Array.from(
          list.querySelectorAll(".lsp-gc-friend")
        );

        let visible = 0;

        for (const row of rows) {

          const friendName = row.querySelector(
            ".lsp-gc-picker-friend-name"
          );

          row.hidden = !normalizeFriendSearch(
            friendName?.textContent
          ).includes(query);

          if (!row.hidden) visible++;

        }

        empty.hidden = visible !== 0;

        if (!visible) {

          bindLanguageText(
            empty,
            () => rows.length
              ? gcT(
                  "groupChat.noMatchingFriends",
                  "No matching friends found."
                )
              : gcT(
                  "groupChat.noEligibleFriends",
                  "No eligible friends to invite."
                )
          );

        }

      }

      search.oninput = filterPickerFriends;

      name.oninput = updatePickerSelection;

      list.onchange = updatePickerSelection;

      filterPickerFriends();

      updatePickerSelection();

      bindLanguageText(
        $("lspGroupPickerTitle"),
        () => proposing ? gcT("groupChat.propose","Suggest friends") : id !== null
          ? gcT(
              "groupChat.inviteMore",
              "Invite more members"
            )
          : gcT(
              "groupChat.create",
              "Create group"
            )
      );


      confirmButton.removeAttribute(
        "data-messages-i18n"
      );

      bindLanguageText(
        confirmButton,
        () => proposing ? gcT("groupChat.sendRequest","Request approval") : id === null
          ? gcT(
              "groupChat.create",
              "Create group"
            )
          : gcT(
              "groupChat.inviteMore",
              "Invite more members"
            )
      );

      $("lspGroupPickerConfirm").onclick = () => {

        if (busy || picker.hidden) return;

        if (!isCurrentPicker()) {

          if (pickerGeneration === session) {

            closePicker(true);

          }

          return;

        }

        const uids = Array.from(
          list.querySelectorAll("input:checked"),
          input => input.value
        );

        if (!uids.length || uids.length > 19) {

          localizedStatus(
            "groupChat.selectFriendLimit",
            "Please select between 1 and 19 friends."
          );

          return;

        }

        const groupName = name.value.trim();

        if (!id && !groupName) {

          localizedStatus(
            "groupChat.nameRequired",
            "Please enter a group name."
          );

          return;

        }

        confirmButton.disabled = true;

        gcLanguageBindings.delete(pickerStatus);

        pickerStatus.removeAttribute(
          "data-lsp-gc-language"
        );

        pickerStatus.hidden = true;

        pickerStatus.textContent = "";

        mutate(async () => {

          try {

          if (id) {

            if (proposing) await api.propose(id, uids);
            else await api.invite(id, uids);

          } else {

            const result = await api.create(
              groupName,
              uids
            );

            if (isCurrentPicker()) {

              closePicker();

              await selectGroup(result.id);

            }

          }

          if (isCurrentPicker()) {

            closePicker(true);

          }

          } catch (err) {

            if (isCurrentPicker() && !picker.hidden) {

              const code = err?.message;

              const entry = Object.hasOwn(errors, code)
                ? errors[code]
                : [
                    "groupChat.error.generic",
                    "Something went wrong. Please try again."
                  ];

              bindLanguageText(
                pickerStatus,
                () => gcT(entry[0], entry[1])
              );

              pickerStatus.hidden = false;

            }

          }

        }).finally(() => {

          if (
            isCurrentPicker() &&
            !picker.hidden
          ) {

            updatePickerSelection();

          }

        });

      };

      if (!isCurrentPicker()) return;

      picker.hidden = false;

      if (id === null) {
        name.focus();
      } else {
        search.focus();
      }

    } catch (err) {

      if (isCurrentPicker()) {

        closePicker(true);

        showError(err);

      }

    }
  }

$("lspGroupComposer").addEventListener("submit", event => {
  event.preventDefault();
  if(!activeId || !currentGroup || currentGroup.id!==activeId || busy || !opened)return;
  const uid=api.getAccountUid();
  if (!uid || !bindPendingAccount(uid)) {
    localizedStatus("groupChat.error.accountUnverified","Please verify your account again.");
    return;
  }
  const input=$("lspGroupInput"),text=input.value.trim(),id=activeId,token=generation;
let message=getPendingMessage(id);

const replyState=replyComposerState();
const replyTo=message ? message.replyTo : replyState?.seq;

if(!message && replyState && !replyState.target){
  localizedStatus(
    "groupChat.replyUnavailable",
    "Original message unavailable"
  );
  return;
}

const draft=mediaDraft;
  if((!text && !draft && !message?.media) || text.length>2000)return;
  if(message && message.text!==text){
    input.value=message.text;
    localizedStatus("groupChat.error.pendingMessage","Resolve the pending message before sending a new one.");
    return;
  }
  const sameConversation=()=>opened && generation===token && activeId===id &&
    api.getAccountUid()===uid && pendingAccountUid===uid && api.isConnected() && api.isEnabled();
  if(draft && (draft.uid!==uid || draft.id!==id)){clearAttachment();return;}
  mutate(async()=>{
    if(!sameConversation())return;
    if(!message){
      const clientId=api.createMessageId();
      let baseSeq=currentGroup.nextSeq,media;
      if(draft){
        let url;
        try {url=await uploadAttachment(draft);}
        catch(err){if(sameConversation())throw err;return;}
        if(!sameConversation() || mediaDraft!==draft)return;
        let latest;
        try {latest=await api.view(id);}
        catch(err){if(sameConversation())throw err;return;}
        if(!sameConversation() || mediaDraft!==draft)return;
        if(latest.id!==id || !latest.members.some(m=>m.me && m.uid===uid))throw Error("GROUP_DENIED");

if(replyTo!==undefined &&
   !latest.messages.some(m=>m.seq===replyTo && m.recalled!==true)){
  localizedStatus(
    "groupChat.replyUnavailable",
    "Original message unavailable"
  );
  return;
}


        baseSeq=latest.nextSeq;
        media=Object.freeze({url,kind:draft.kind,name:draft.name});
      }
      if(!Number.isSafeInteger(baseSeq) || baseSeq<1){
        localizedStatus("groupChat.error.reloadRequired","Please reload the group state.");
        return;
      }
message=Object.freeze({
  uid,id,text,clientId,baseSeq,
  ...(media?{media}:{}),
  ...(replyTo!==undefined?{replyTo}:{})
});

pendingMessages.set(id,message);
replyDraft=null;
      if(draft)clearAttachment();
      renderPendingControl();
    }
    if(!sameConversation() || pendingMessages.get(id)!==message)return;
const replyArgs=Object.hasOwn(message,"replyTo")
  ? [message.replyTo]
  : [];

if(message.media){
  await api.sendMedia(
    id,message.text,message.clientId,message.baseSeq,
    message.media.kind,message.media.url,...replyArgs
  );
}else{
  await api.send(
    id,message.text,message.clientId,message.baseSeq,...replyArgs
  );
}
    if(pendingAccountUid===uid && pendingMessages.get(id)===message)pendingMessages.delete(id);
    if(sameConversation() && input.value.trim()===message.text)input.value="";
  });
});

  $("lspGroupCreate").onclick = () => openPicker();

  /* ===== V1.1 INBOX CREATE GROUP ===== */

  inboxCreateGroup.onclick = () => {

    if (!openInboxGroup()) return;

    openPicker();

  };


  /* ===== V1.1 GROUP INFORMATION EVENTS ===== */

  $("lspGroupInfoOpen").onclick = () => {

    if (!$("lspGroupInfoPanel").hidden) {

      closeGroupInformation(true);

      return;

    }

    openGroupInformation();

  };

  $("lspGroupInfoClose").onclick = () => {

    closeGroupInformation(true);

  };



  $("lspGroupInviteMore").onclick = () => {

    if (activeId && currentGroup?.owner) {
      openPicker(activeId);
    }

  };

  $("lspGroupPickerCancel").onclick = () => {

    if (busy) return;

    closePicker(true);

  };

  $("lspGroupPickerClose").onclick = () => {

    if (busy) return;

    closePicker(true);

  };

  document.addEventListener(
    "keydown",
    event => {

      if (
        event.key !== "Escape" ||
        !opened ||
        $("lspGroupPicker").hidden
      ) return;

      event.preventDefault();

      event.stopImmediatePropagation();

      if (!busy) {

        closePicker(true);

      }

    },
    true
  );

  $("lspGroupLeave").onclick = () => {

    if (!activeId) return;

    if (!confirm(
      gcT(
        "groupChat.leaveConfirm",
        "Are you sure you want to leave this group?"
      )
    )) return;

    const id = activeId;
    const token = generation;

    mutate(async () => {

      await api.leave(id);

      if (generation === token) {
        clearGroup();
      }

    });

  };

  /* ===== V1.1 UNIFIED INBOX NAVIGATION ===== */

  inboxPrivateTab.onclick = () => {

    if (opened || busy) return;

    setInboxMode("private");

  };

  launch.onclick = () => {

    if (
      opened ||
      busy ||
      !api.isEnabled() ||
      !api.getAccountUid()
    ) return;

    if (inboxMode === "group") return;

    setInboxMode("group");

    refreshInboxGroups();

  };

  function closeGroupPanel() {

    opened = false;

    clearGroup();

    $("lspGroupList").replaceChildren();
    $("lspGroupInvitations").replaceChildren();

    $("lspGroupInviteCount").textContent = "0";

    root.hidden = true;

    status();

  }

  $("lspGroupClose").onclick = () => {

    closeGroupPanel();

    if (inboxMode === "group") {

      refreshInboxGroups();

    }

  };

  async function checkAvailability() {

    try {

      await api.list();

      launch.hidden = !api.isEnabled();

      /* V1.8 GROUP PUSH IDENTITY READY */

      if (
        api.isConnected() &&
        api.isEnabled() &&
        api.getAccountUid()
      ) {

        await processGroupNavigation();

      }

    } catch {

      launch.hidden = true;

      clearGroupNavigation();

    }

  }

  api.subscribe(type => {


if (
  type === "identity-lost" ||
  type === "disabled"
) {

  clearGroupNavigation();

  resetInboxGroups();

  clearPendingMessages();

  clearGroup();

  opened = false;

  root.hidden = true;
  launch.hidden = true;

  $("lspGroupList").replaceChildren();
  $("lspGroupInvitations").replaceChildren();
  $("lspGroupInviteCount").textContent = "0";

  return;

}




    if (type === "disconnected") {

      clearGroupNavigation();

      resetInboxGroups();

      closeGroupPanel();

      launch.hidden = true;

      return;

    }




    if (type === "connected") {

      checkAvailability();

      return;

    }

    if (inboxMode === "group" && !opened) {

      refreshInboxGroups();

      return;

    }

    if (opened) refresh();

  });

  /* ==========================================
     GROUP CHAT V1.1
     LANGUAGE CHANGE INTEGRATION
  ========================================== */

  window.addEventListener(
    "lsp:language-changed",
    refreshGroupLanguage
  );

  window.addEventListener(
    "lsp:account-context-changed",
    refreshGroupLanguage
  );

  window.addEventListener(
    "pageshow",
    refreshGroupLanguage
  );

  refreshGroupLanguage();

  launch.hidden = true;

  /* ===== V1.8 GROUP PUSH INITIALIZATION ===== */

  if ("serviceWorker" in navigator) {

    navigator.serviceWorker.addEventListener(
      "message",
      handleGroupPushNavigation
    );

  }

  readGroupNavigationUrl();

  /* ===== END V1.8 GROUP PUSH INITIALIZATION ===== */

  if (api.isConnected()) {
    checkAvailability();
  }

})();