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

function clearPendingMessages() {

  pendingMessages.clear();

  pendingAccountUid = null;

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

  const errors = {

MESSAGE_SEQUENCE_INVALID:
  "Trạng thái nhóm đã thay đổi.",

MESSAGE_RETRY_EXPIRED:
  "Tin nhắn chờ không còn đủ điều kiện gửi lại.",

MESSAGE_RETRY_UNCERTAIN:
  "Chưa xác định được kết quả gửi. Vui lòng kiểm tra lịch sử nhóm.",

MESSAGE_CONFLICT:
  "Nội dung tin nhắn chờ không khớp.",


    GROUP_DISABLED: "Chat nhóm chưa được kích hoạt.",
    GROUP_OFFLINE: "Mất kết nối. Vui lòng thử lại.",
    GROUP_TIMEOUT: "Máy chủ chưa phản hồi.",
    GROUP_CONNECTION_CHANGED: "Kết nối đã thay đổi.",
    GROUP_DENIED: "Bạn không còn quyền truy cập nhóm.",
    INVITE_DENIED: "Không thể gửi lời mời.",
    GROUP_FULL: "Nhóm đã đủ thành viên.",
    GROUP_LIMIT: "Đã đạt giới hạn số nhóm.",
    INVALID_PAYLOAD: "Thông tin không hợp lệ.",
    RATE_LIMIT: "Thao tác quá nhanh. Vui lòng thử lại sau.",
    AUTH_REQUIRED: "Vui lòng đăng nhập lại.",
    SESSION_EXPIRED: "Phiên đăng nhập đã hết hạn.",
    GROUP_UNAVAILABLE: "Chat nhóm tạm thời không khả dụng."
  };

  function status(text = "") {

    $("lspGroupStatus").textContent = text;

  }

  function showError(err) {

    status(
      errors[err?.message] ||
      "Không thể thực hiện thao tác."
    );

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

  function clearGroup() {

    generation++;

    activeId = null;
    currentGroup = null;


    $("lspGroupTitle").textContent = "Chat nhóm";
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
        el("div", "lsp-gc-empty", "Bạn chưa có nhóm chat.")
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

      groups.append(row);

    }

    for (const invite of data.invites) {

      const row = el("div", "lsp-gc-invitation");

      row.append(
        el("strong", "", invite.name),
        el(
          "div",
          "lsp-gc-muted",
          invite.inviter + " đã mời bạn"
        )
      );

      const actions = el("div", "lsp-gc-actions");

      actions.append(

        button("Tham gia", () => mutate(async () => {

          await api.accept(invite.id);

          await selectGroup(invite.id);

        }), "primary"),

        button("Từ chối", () => mutate(async () => {

          await api.decline(invite.id);

        }))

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


function renderPendingControl() {

  const composer = $("lspGroupComposer");

  let control = $("lspGroupDiscardPending");

  if (!control) {

    control = button(
      "Hủy tin nhắn chờ",
      () => {

        if (busy || !opened || !activeId) return;

        const message = getPendingMessage(activeId);

        if (!message) return;

        const confirmed = window.confirm(
          "Tin nhắn có thể đã được gửi. " +
          "Hãy kiểm tra lịch sử nhóm trước khi hủy. " +
          "Bạn có muốn bỏ tin nhắn đang chờ không?"
        );

        if (!confirmed) return;

        pendingMessages.delete(message.id);

        $("lspGroupInput").value = "";

        renderPendingControl();

        status("Đã bỏ tin nhắn chờ.");

      }
    );

    control.id = "lspGroupDiscardPending";
    control.type = "button";

    composer.append(control);

  }

  control.hidden = !getPendingMessage(activeId);
  control.disabled = busy;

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
    status("Không thể xác minh trạng thái nhóm.");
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

    $("lspGroupTitle").textContent = group.name;

    $("lspGroupComposer").hidden = false;
    $("lspGroupInviteMore").hidden = !group.owner;
    $("lspGroupLeave").hidden = false;

    const messages = $("lspGroupMessages");

    const nearBottom =
      messages.scrollHeight -
      messages.scrollTop -
      messages.clientHeight < 100;

    messages.replaceChildren();

    for (const message of group.messages) {

      const row = el(
        "div",
        "lsp-gc-message" +
        (message.me ? " mine" : "")
      );

      const bubble = el("div", "lsp-gc-bubble");

      if (!message.me) {

        bubble.append(
          el("div", "lsp-gc-sender", message.name)
        );

      }

      bubble.append(

        el("div", "lsp-gc-text", message.text),

        el(
          "div",
          "lsp-gc-time",
          new Date(message.time).toLocaleTimeString(
            "vi-VN",
            {
              hour: "2-digit",
              minute: "2-digit"
            }
          )
        )

      );

      row.append(bubble);
      messages.append(row);

    }

    if (!group.messages.length) {

      messages.append(
        el(
          "div",
          "lsp-gc-empty",
          "Hãy gửi lời chào đầu tiên!"
        )
      );

    }

    if (nearBottom) {
      messages.scrollTop = messages.scrollHeight;
    }

    renderMembers(group);

renderPendingControl();



  }

  function renderMembers(group) {

    const members = $("lspGroupMembers");

    members.replaceChildren();

    for (const member of group.members) {

      const row = el("div", "lsp-gc-member");

      let name = member.name;

      if (member.owner) name += " · Trưởng nhóm";
      if (member.me) name += " · Bạn";

      row.append(el("span", "", name));

      if (group.owner && !member.me) {

        row.append(

          button("Xóa", () => {

            if (!confirm(
              "Xóa thành viên này khỏi nhóm?"
            )) return;

            mutate(async () => {

              await api.remove(group.id, member.uid);

            });

          }, "danger")

        );

      }

      members.append(row);

    }

    for (const invite of group.pending || []) {

      const row = el("div", "lsp-gc-member");

      row.append(

        el(
          "span",
          "lsp-gc-muted",
          invite.name + " · Đang chờ"
        ),

        button("Hủy mời", () => {

          mutate(async () => {

            await api.remove(group.id, invite.uid);

          });

        })

      );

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

      renderList(data);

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

    status("Đang tải nhóm...");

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

    }

  }

  async function openPicker(id = null) {

    if (busy || !opened) return;

    const token = generation;

    const picker = $("lspGroupPicker");
    const list = $("lspGroupFriendList");
    const name = $("lspGroupName");

    picker.hidden = true;

    list.replaceChildren();

    name.value = "";
    name.hidden = id !== null;

    try {

      const result = await api.friends(id);

      if (
        !opened ||
        generation !== token ||
        (id !== null && activeId !== id)
      ) return;

      for (const friend of result.friends) {

        const label = el("label", "lsp-gc-friend");

        const input = document.createElement("input");

        input.type = "checkbox";
        input.value = friend.uid;

        label.append(
          input,
          el("span", "", friend.name)
        );

        list.append(label);

      }

      if (!result.friends.length) {

        list.append(
          el(
            "div",
            "lsp-gc-empty",
            "Không có bạn bè phù hợp để mời."
          )
        );

      }

      $("lspGroupPickerTitle").textContent =
        id ? "Mời thêm thành viên" : "Tạo nhóm chat";

      $("lspGroupPickerConfirm").onclick = () => {

        if (
          !opened ||
          generation !== token ||
          (id !== null && activeId !== id)
        ) {
          picker.hidden = true;
          return;
        }

        const uids = Array.from(
          list.querySelectorAll("input:checked"),
          input => input.value
        );

        if (!uids.length || uids.length > 19) {

          status("Vui lòng chọn từ 1 đến 19 bạn bè.");

          return;

        }

        const groupName = name.value.trim();

        if (!id && !groupName) {

          status("Vui lòng nhập tên nhóm.");

          return;

        }

        mutate(async () => {

          if (id) {

            await api.invite(id, uids);

          } else {

            const result = await api.create(
              groupName,
              uids
            );

            if (
              opened &&
              generation === token
            ) {
              await selectGroup(result.id);
            }

          }

          picker.hidden = true;

        });

      };

      picker.hidden = false;

    } catch (err) {

      if (opened && generation === token) {
        showError(err);
      }

    }

  }

$("lspGroupComposer").addEventListener("submit", event => {

  event.preventDefault();

  if (
    !activeId ||
    !currentGroup ||
    currentGroup.id !== activeId ||
    busy ||
    !opened
  ) return;

  const uid = api.getAccountUid();

  if (!uid || !bindPendingAccount(uid)) {
    status("Vui lòng xác minh lại tài khoản.");
    return;
  }

  const input = $("lspGroupInput");
  const text = input.value.trim();

  if (!text || text.length > 2000) return;

  const id = activeId;
  const token = generation;

  let message = getPendingMessage(id);

  if (message && message.text !== text) {

    input.value = message.text;

    status(
      "Cần xử lý tin nhắn đang chờ trước khi gửi tin nhắn mới."
    );

    return;

  }

  if (!message) {

    const baseSeq = currentGroup.nextSeq;

    if (
      !Number.isSafeInteger(baseSeq) ||
      baseSeq < 1
    ) {
      status("Vui lòng tải lại trạng thái nhóm.");
      return;
    }

    try {

      message = Object.freeze({
        uid,
        id,
        text,
        clientId: api.createMessageId(),
        baseSeq
      });

    } catch (err) {

      showError(err);
      return;

    }

    pendingMessages.set(id, message);

  }

  mutate(async () => {

    if (
      api.getAccountUid() !== message.uid ||
      pendingAccountUid !== message.uid ||
      pendingMessages.get(id) !== message
    ) {
      throw new Error("AUTH_REQUIRED");
    }

    await api.send(
      message.id,
      message.text,
      message.clientId,
      message.baseSeq
    );

    if (
      pendingAccountUid === message.uid &&
      pendingMessages.get(id) === message
    ) {
      pendingMessages.delete(id);
    }

    if (
      opened &&
      generation === token &&
      activeId === id &&
      api.getAccountUid() === message.uid
    ) {

      if (input.value.trim() === message.text) {
        input.value = "";
      }

    }

  });

});

  $("lspGroupCreate").onclick = () => openPicker();

  $("lspGroupInviteMore").onclick = () => {

    if (activeId && currentGroup?.owner) {
      openPicker(activeId);
    }

  };

  $("lspGroupPickerCancel").onclick = () => {

    $("lspGroupPicker").hidden = true;

  };

  $("lspGroupLeave").onclick = () => {

    if (!activeId) return;

    if (!confirm("Bạn muốn rời nhóm này?")) return;

    const id = activeId;
    const token = generation;

    mutate(async () => {

      await api.leave(id);

      if (generation === token) {
        clearGroup();
      }

    });

  };

  launch.onclick = () => {

    if (opened) return;

    opened = true;
    generation++;

    root.hidden = false;

    status();

    refresh();

  };

  $("lspGroupClose").onclick = () => {

    opened = false;

    clearGroup();

    $("lspGroupPicker").hidden = true;
    $("lspGroupFriendList").replaceChildren();
    $("lspGroupList").replaceChildren();
    $("lspGroupInvitations").replaceChildren();

    root.hidden = true;

    status();

  };

  async function checkAvailability() {

    try {

      await api.list();

      launch.hidden = !api.isEnabled();

    } catch {

      launch.hidden = true;

    }

  }

  api.subscribe(type => {


if (
  type === "identity-lost" ||
  type === "disabled"
) {

  clearPendingMessages();

  clearGroup();

  opened = false;

  root.hidden = true;
  launch.hidden = true;

  $("lspGroupPicker").hidden = true;
  $("lspGroupFriendList").replaceChildren();
  $("lspGroupList").replaceChildren();
  $("lspGroupInvitations").replaceChildren();
  $("lspGroupInviteCount").textContent = "0";
  $("lspGroupName").value = "";

  return;

}


    if (type === "disconnected") {

      generation++;

      launch.hidden = true;

      clearGroup();

      $("lspGroupPicker").hidden = true;
      $("lspGroupFriendList").replaceChildren();
      $("lspGroupList").replaceChildren();
      $("lspGroupInvitations").replaceChildren();

      if (opened) status("Đang kết nối lại...");

      return;

    }

    if (type === "connected") {

      checkAvailability();

    }

    if (opened) refresh();

  });

  launch.hidden = true;

  if (api.isConnected()) {
    checkAvailability();
  }

})();