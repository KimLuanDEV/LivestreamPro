"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");

const source = fs.readFileSync(
  path.join(__dirname, "../public/lsp-group-chat-ui.js"),
  "utf8"
);

let passed = 0;

const tick = () =>
  new Promise(resolve => setImmediate(resolve));

async function settle() {
  for (let i = 0; i < 5; i++) {
    await tick();
  }
}

function fixture() {

  const nodes = new Map();
  const sent = [];

  let subscriber;
  let uid = "alice";
  let connected = true;
  let enabled = true;
  let confirmed = true;
  let sendMode = "success";
  let deferredSend = null;
  let availableGroups = ["g1", "g2"];

  class Element {

    constructor(tag = "div") {

      this.tagName = tag;
      this.children = [];
      this.handlers = new Map();

      this.value = "";
      this.textContent = "";
      this.className = "";
      this.hidden = false;
      this.disabled = false;

      this.scrollHeight = 0;
      this.scrollTop = 0;
      this.clientHeight = 0;

      this.classList = {
        add() {}
      };

    }

    set id(value) {
      this._id = value;
      nodes.set(value, this);
    }

    get id() {
      return this._id;
    }

    append(...children) {
      this.children.push(...children);
    }

    replaceChildren(...children) {
      this.children = children;
    }

    addEventListener(name, fn) {
      this.handlers.set(name, fn);
    }

    querySelectorAll() {
      return [];
    }

    fire(name) {

      const event = {
        preventDefault() {}
      };

      this.handlers.get(name)?.(event);

      this["on" + name]?.(event);

    }

  }

  const ids = [

    "lspGroupChatPanel",
    "lspGroupChatOpen",
    "lspGroupStatus",
    "lspGroupTitle",
    "lspGroupMessages",
    "lspGroupMembers",
    "lspGroupInput",
    "lspGroupComposer",
    "lspGroupInviteMore",
    "lspGroupLeave",
    "lspGroupList",
    "lspGroupInvitations",
    "lspGroupInviteCount",
    "lspGroupPicker",
    "lspGroupFriendList",
    "lspGroupName",
    "lspGroupPickerTitle",
    "lspGroupPickerConfirm",
    "lspGroupPickerCancel",
    "lspGroupCreate",
    "lspGroupClose"

  ];

  for (const id of ids) {
    const node = new Element();
    node.id = id;
  }

  const $ = id => nodes.get(id) || null;

  $("lspGroupChatPanel").hidden = true;
  $("lspGroupComposer").hidden = true;

  const api = {

    isConnected: () => connected,

    isEnabled: () => enabled,

    getAccountUid: () =>
      connected && enabled ? uid : null,

    subscribe(fn) {
      subscriber = fn;
    },

    async list() {

      if (!connected) {
        throw new Error("GROUP_OFFLINE");
      }

      return {

        ok: true,
        accountUid: uid,

        groups: availableGroups.map(id => ({
          id,
          name: id,
          owner: true,
          memberCount: 1
        })),

        invites: []

      };

    },

    async view(id) {

      if (!availableGroups.includes(id)) {
        throw new Error("GROUP_DENIED");
      }

      return {

        id,
        name: id,
        owner: true,
        nextSeq: 7,

        members: [{
          uid,
          name: uid,
          owner: true,
          me: true
        }],

        pending: [],
        messages: []

      };

    },

    createMessageId() {
      return crypto.randomUUID();
    },

    async send(id, text, clientId, baseSeq) {

      sent.push({
        id,
        text,
        clientId,
        baseSeq,
        uid
      });

      if (sendMode === "timeout") {
        throw new Error("GROUP_TIMEOUT");
      }

      if (sendMode === "uncertain") {
        throw new Error("MESSAGE_RETRY_UNCERTAIN");
      }

      if (sendMode === "deferred") {

        return new Promise((resolve, reject) => {
          deferredSend = { resolve, reject };
        });

      }

      return { ok: true, seq: baseSeq };

    }

  };

  const window = {

    LSPGroupChat: api,

    confirm() {
      return confirmed;
    }

  };

  vm.runInContext(

    source,

    vm.createContext({

      window,

      document: {

        getElementById: $,

        createElement(tag) {
          return new Element(tag);
        }

      },

      confirm: () => confirmed,

      console

    })

  );

  async function open() {

    $("lspGroupChatOpen").fire("click");

    await settle();

  }

  async function select(id) {

    const row = $("lspGroupList").children.find(
      node => node.textContent.startsWith(id + " ")
    );

    assert.ok(row, "Group row missing: " + id);

    row.fire("click");

    await settle();

  }

  async function submit(text) {

    $("lspGroupInput").value = text;

    $("lspGroupComposer").fire("submit");

    await settle();

  }

  return {

    $,
    sent,
    open,
    select,
    submit,

    mode(value) {
      sendMode = value;
    },

    confirm(value) {
      confirmed = value;
    },

    account(value) {
      uid = value;
    },

    groups(value) {
      availableGroups = value;
    },

    fire(type) {

      if (type === "disconnected") {
        connected = false;
      }

      if (type === "connected") {
        connected = true;
      }

      if (
        type === "identity-lost" ||
        type === "disabled"
      ) {
        enabled = false;
      }

      subscriber(type);

    },

    resolveSend() {

      assert.ok(deferredSend);

      deferredSend.resolve({
        ok: true,
        seq: 7
      });

    }

  };

}

async function test(name, fn) {

  await fn();

  passed++;

  console.log("[PASS]", name);

}

async function ready() {

  const f = fixture();

  await settle();
  await f.open();
  await f.select("g1");

  return f;

}

async function main() {

  await test("SEND_USES_VERIFIED_SEQUENCE", async () => {

    const f = await ready();

    await f.submit("hello");

    assert.equal(f.sent.length, 1);
    assert.equal(f.sent[0].baseSeq, 7);
    assert.equal(f.sent[0].uid, "alice");
    assert.equal(f.$("lspGroupInput").value, "");

  });

  await test("TIMEOUT_NO_AUTOMATIC_RETRY", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("hello");
    await settle();

    assert.equal(f.sent.length, 1);

    assert.equal(
      f.$("lspGroupInput").value,
      "hello"
    );

  });

  await test("RETRY_PRESERVES_CLIENT_ID_AND_SEQUENCE", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("hello");

    f.mode("success");

    await f.submit("hello");

    assert.equal(f.sent.length, 2);

    assert.deepEqual(
      f.sent[0],
      f.sent[1]
    );

  });

  await test("PENDING_MESSAGE_CANNOT_CHANGE_TEXT", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("original");
    await f.submit("replacement");

    assert.equal(f.sent.length, 1);

    assert.equal(
      f.$("lspGroupInput").value,
      "original"
    );

  });

  await test("PENDING_MESSAGE_ISOLATED_BY_GROUP", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("private g1");

    await f.select("g2");

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

    await f.select("g1");

    assert.equal(
      f.$("lspGroupInput").value,
      "private g1"
    );

  });

  await test("RECONNECT_RESTORES_SAME_PENDING_MESSAGE", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("reconnect");

    f.fire("disconnected");

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

    f.fire("connected");

    await settle();
    await f.select("g1");

    assert.equal(
      f.$("lspGroupInput").value,
      "reconnect"
    );

    f.mode("success");

    await f.submit("reconnect");

    assert.deepEqual(
      f.sent[0],
      f.sent[1]
    );

  });

  await test("ACCOUNT_CHANGE_CLEARS_PENDING_MESSAGE", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("alice private");

    f.fire("disconnected");

    f.account("bob");

    f.fire("connected");

    await settle();
    await f.select("g1");

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

  });

  await test("DISCARD_CANCEL_PRESERVES_PENDING", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("hello");

    f.confirm(false);

    f.$("lspGroupDiscardPending").fire("click");

    assert.equal(
      f.$("lspGroupInput").value,
      "hello"
    );

  });

  await test("DISCARD_CONFIRM_CLEARS_PENDING", async () => {

    const f = await ready();

    f.mode("uncertain");

    await f.submit("hello");

    f.confirm(true);

    f.$("lspGroupDiscardPending").fire("click");

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

    assert.equal(
      f.$("lspGroupDiscardPending").hidden,
      true
    );

    assert.equal(f.sent.length, 1);

  });

  await test("MEMBERSHIP_LOSS_CLEARS_PENDING", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("old membership");

    f.groups(["g2"]);

    f.fire("changed");

    await settle();

    f.groups(["g1", "g2"]);

    f.fire("changed");

    await settle();
    await f.select("g1");

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

  });

  await test("IDENTITY_LOST_CLEARS_PRIVATE_UI", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("private");

    f.fire("identity-lost");

    assert.equal(
      f.$("lspGroupChatPanel").hidden,
      true
    );

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

    assert.equal(
      f.$("lspGroupList").children.length,
      0
    );

  });

  await test("LATE_SEND_ACK_AFTER_LOGOUT_IGNORED", async () => {

    const f = await ready();

    f.mode("deferred");

    await f.submit("private");

    f.fire("identity-lost");

    f.resolveSend();

    await settle();

    assert.equal(
      f.$("lspGroupChatPanel").hidden,
      true
    );

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

    assert.equal(
      f.$("lspGroupMessages").children.length,
      0
    );

  });

  await test("FEATURE_DISABLED_CLEARS_UI", async () => {

    const f = await ready();

    f.mode("timeout");

    await f.submit("private");

    f.fire("disabled");

    assert.equal(
      f.$("lspGroupChatPanel").hidden,
      true
    );

    assert.equal(
      f.$("lspGroupChatOpen").hidden,
      true
    );

    assert.equal(
      f.$("lspGroupInput").value,
      ""
    );

  });

  console.log(
    "GROUP_CHAT_UI_TESTS=" +
    passed +
    "/13 PASS"
  );

}

main().catch(err => {

  console.error(err);

  process.exitCode = 1;

});