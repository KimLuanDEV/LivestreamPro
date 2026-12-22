"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const crypto = require("node:crypto");

const express = require("express");
const { Server } = require("socket.io");

const {
  createGroupChat,
  attachGroupChatSocket
} = require("../lsp-group-chat");

const browserDeps = path.join(
  os.tmpdir(),
  "lsp-group-chat-browser-deps-v1",
  "node_modules",
  "playwright-core"
);

const { chromium } = require(browserDeps);

assert.equal(
  require(path.join(browserDeps, "package.json")).version,
  "1.66.1"
);

const publicDir = path.resolve(__dirname, "../public");

const source = fs.readFileSync(
  path.join(publicDir, "messages.html"),
  "utf8"
);

function extractElement(tag, id) {

  const pattern = new RegExp(
    "<" + tag +
    "\\b[^>]*\\bid=[\"']" + id +
    "[\"'][^>]*>[\\s\\S]*?<\\/" +
    tag + ">",
    "i"
  );

  const match = source.match(pattern);

  assert.ok(match, "HTML_ELEMENT_MISSING: " + id);

  return match[0];

}

const launchHTML = extractElement(
  "button",
  "lspGroupChatOpen"
);

const panelStartPattern =
  /<section\b[^>]*\bid=["']lspGroupChatPanel["'][^>]*>/i;

const panelStart = source.match(panelStartPattern);

assert.ok(
  panelStart,
  "GROUP_PANEL_START_MISSING"
);

const panelEndMarker =
  "<!-- END GROUP CHAT V1.0 -->";

const panelEnd = source.indexOf(
  panelEndMarker,
  panelStart.index
);

assert.ok(
  panelEnd > panelStart.index,
  "GROUP_PANEL_END_MISSING"
);

const panelHTML = source.slice(
  panelStart.index,
  panelEnd
).trim();

assert.ok(
  panelHTML.endsWith("</section>"),
  "GROUP_PANEL_INVALID_END"
);

const requiredPanelIds = [

  "lspGroupChatPanel",
  "lspGroupClose",
  "lspGroupCreate",
  "lspGroupInviteCount",
  "lspGroupInvitations",
  "lspGroupList",
  "lspGroupTitle",
  "lspGroupInviteMore",
  "lspGroupLeave",
  "lspGroupMessages",
  "lspGroupStatus",
  "lspGroupComposer",
  "lspGroupInput",
  "lspGroupMembers",
  "lspGroupPicker",
  "lspGroupPickerTitle",
  "lspGroupName",
  "lspGroupFriendList",
  "lspGroupPickerCancel",
  "lspGroupPickerConfirm"

];

for (const id of requiredPanelIds) {

  const pattern = new RegExp(
    "\\bid=[\"']" + id + "[\"']",
    "g"
  );

  assert.equal(
    [...panelHTML.matchAll(pattern)].length,
    1,
    "GROUP_PANEL_ID_INVALID: " + id
  );

}

console.log(
  "BROWSER_PANEL_DOM_CONTRACT=" +
  requiredPanelIds.length + "/20 PASS"
);
const users = Object.fromEntries(

  ["alice", "bob", "carol", "outsider"].map(uid => [

    uid,

    {
      profile: {
        name: uid,
        friends: [],
        blockedUsers: []
      }
    }

  ])

);

users.alice.profile.friends = ["bob", "carol"];
users.bob.profile.friends = ["alice"];
users.carol.profile.friends = ["alice"];

const sessions = new Map();
const contexts = new Set();
const browserErrors = [];

const app = express();
app.disable("x-powered-by");

const server = http.createServer(app);

const io = new Server(server, {

  serveClient: true,
  transports: ["websocket"],
  connectionStateRecovery: undefined

});

let enabled = true;
let browser;
let url;
let passed = 0;

const dir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-group-browser-")
);

function getIdentity(socket) {

  const uid = sessions.get(socket.data.token);

  if (
    !uid ||
    socket.data.authenticated !== true ||
    socket.data.uid !== uid
  ) {
    return null;
  }

  return { uid };

}

const runtime = createGroupChat({

  dataDir: dir,

  loadUsers: () => users,

  isDeleted: () => false,

  enabled: () => enabled,

  publish(uid) {

    for (const socket of io.sockets.sockets.values()) {

      if (getIdentity(socket)?.uid === uid) {

        socket.emit(
          "lsp-group-chat:changed",
          {}
        );

      }

    }

  }

});

io.use((socket, next) => {

  const token = socket.handshake.auth?.token;

  const uid = sessions.get(token);

  if (!uid) {

    return next(new Error("AUTH_REQUIRED"));

  }

  socket.data.token = token;
  socket.data.uid = uid;
  socket.data.authenticated = true;

  next();

});

io.on("connection", socket => {

  attachGroupChatSocket(
    socket,
    runtime,
    getIdentity
  );

});

const assets = [

  "lsp-group-chat.css",
  "lsp-group-chat.js",
  "lsp-group-chat-ui.js"

];

for (const name of assets) {

  app.get("/" + name, (req, res) => {

    res.sendFile(path.join(publicDir, name));

  });

}

app.get("/lab/:token", (req, res) => {

  const token = req.params.token;
  const uid = sessions.get(token);

  if (!uid) {

    return res.sendStatus(403);

  }

  res.set("Cache-Control", "no-store");

  res.type("html").send(`

<!DOCTYPE html>
<html lang="vi">

<head>

  <meta charset="UTF-8">

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1"
  >

  <title>Group Chat Browser LAB</title>

  <link
    rel="stylesheet"
    href="/lsp-group-chat.css"
  >

</head>

<body>

  ${launchHTML}

  ${panelHTML}

  <script src="/socket.io/socket.io.js"></script>

  <script>

    const auth = Object.freeze({
      uid: ${JSON.stringify(uid)}
    });

    const socket = io({

      auth: {
        token: ${JSON.stringify(token)}
      },

      transports: ["websocket"],

      reconnection: false

    });

  </script>

  <script src="/lsp-group-chat.js"></script>

  <script src="/lsp-group-chat-ui.js"></script>

</body>

</html>

  `);

});

async function test(name, fn) {

  await fn();

  passed++;

  console.log("[PASS]", name);

}

async function browserFor(uid, viewport) {

  assert.ok(Object.hasOwn(users, uid));

  const token = crypto.randomUUID();

  sessions.set(token, uid);

  const context = await browser.newContext({

    viewport: viewport || {
      width: 1440,
      height: 900
    },

    serviceWorkers: "block"

  });

  contexts.add(context);

  await context.route("**/*", route => {

    const target = new URL(route.request().url());

    if (target.origin !== url) {

      return route.abort();

    }

    return route.continue();

  });

  const page = await context.newPage();

  page.on("pageerror", err => {

    browserErrors.push(uid + ": " + err.message);

  });


  page.on("console", msg => {

    console.log(
      "[BROWSER_CONSOLE]",
      msg.type(),
      msg.text()
    );

  });

  page.on("pageerror", err => {

    console.log(
      "[BROWSER_ERROR]",
      err.message
    );

  });

  page.on("requestfailed", req => {

    console.log(
      "[REQUEST_FAILED]",
      req.url(),
      req.failure()?.errorText
    );

  });

  page.on("response", res => {

    if (res.status() >= 400) {

      console.log(
        "[HTTP_ERROR]",
        res.status(),
        res.url()
      );

    }

  });

  page.on("websocket", ws => {

    console.log("[WEBSOCKET_OPEN]", ws.url());

    ws.on("socketerror", err => {

      console.log("[WEBSOCKET_ERROR]", err);

    });

  });


  await page.goto(
    url + "/lab/" + token
  );

  try {

    await page.waitForFunction(
      expected => {

        return (
          window.LSPGroupChat?.isEnabled() === true &&
          window.LSPGroupChat?.getAccountUid() === expected
        );

      },
      uid,
      { timeout: 10000 }
    );

  } catch (err) {

    const diagnostic = await page.evaluate(() => ({

      socketLibrary: typeof io,

      socketAvailable: typeof socket !== "undefined",

      socketConnected:
        typeof socket !== "undefined"
          ? socket.connected
          : null,

      authAvailable: typeof auth !== "undefined",

      authUid:
        typeof auth !== "undefined"
          ? auth.uid
          : null,

      groupApiAvailable: !!window.LSPGroupChat,

      groupEnabled:
        window.LSPGroupChat?.isEnabled(),

      groupAccountUid:
        window.LSPGroupChat?.getAccountUid(),

      launchExists:
        !!document.getElementById("lspGroupChatOpen"),

      panelExists:
        !!document.getElementById("lspGroupChatPanel"),

      status:
        document.getElementById("lspGroupStatus")?.textContent

    }));

    console.log(
      "BROWSER_DIAGNOSTIC=" +
      JSON.stringify(diagnostic, null, 2)
    );

    console.log(
      "SERVER_SOCKET_COUNT=" +
      io.sockets.sockets.size
    );

    throw err;

  }

  return { uid, token, context, page };

}

async function main() {

  try {

    await new Promise((resolve, reject) => {

      server.once("error", reject);

      server.listen(0, "127.0.0.1", resolve);

    });

    url = "http://127.0.0.1:" +
      server.address().port;

    console.log("LAB_URL=" + url);

    browser = await chromium.launch({

      channel: "chrome",

      headless: true

    });

    let alice;
    let bob;
    let carol;
    let outsider;

    await test("REAL_BROWSER_FRONTEND_BOOT", async () => {

      alice = await browserFor("alice");

      assert.equal(

        await alice.page.title(),

        "Group Chat Browser LAB"

      );

    });

    await test("REAL_BROWSER_AUTHENTICATED_IDENTITY", async () => {

      assert.equal(

        await alice.page.evaluate(
          () => window.LSPGroupChat.getAccountUid()
        ),

        "alice"

      );

    });

    await test("REAL_BROWSER_GROUP_CHAT_LAUNCH", async () => {

      const launch = alice.page.locator(
        "#lspGroupChatOpen"
      );

      await launch.waitFor({
        state: "visible"
      });

      await launch.click();

      await alice.page.locator(
        "#lspGroupChatPanel"
      ).waitFor({
        state: "visible"
      });

    });

    await test("MULTI_BROWSER_ACCOUNT_ISOLATION", async () => {

      bob = await browserFor("bob");

      carol = await browserFor("carol");

      outsider = await browserFor("outsider");

      const accounts = [
        alice, bob, carol, outsider
      ];

      for (const account of accounts) {

        assert.equal(

          await account.page.evaluate(
            () => window.LSPGroupChat.getAccountUid()
          ),

          account.uid

        );

      }

      assert.equal(contexts.size, 4);

    });


    const groupName = "LivestreamPro Browser LAB";

    await test("UI_CREATE_GROUP_PICKER", async () => {

      await alice.page.locator(
        "#lspGroupCreate"
      ).click();

      await alice.page.locator(
        "#lspGroupPicker"
      ).waitFor({
        state: "visible"
      });

      await alice.page.locator(
        "#lspGroupName"
      ).fill(groupName);

      assert.equal(

        await alice.page.locator(
          "#lspGroupFriendList input[type=checkbox]"
        ).count(),

        2

      );

    });

    await test("UI_CREATE_GROUP_MULTI_INVITE", async () => {

      await alice.page.locator(
        '#lspGroupFriendList input[value="bob"]'
      ).check();

      await alice.page.locator(
        '#lspGroupFriendList input[value="carol"]'
      ).check();

      await alice.page.locator(
        "#lspGroupPickerConfirm"
      ).click();

      await alice.page.locator(
        "#lspGroupPicker"
      ).waitFor({
        state: "hidden"
      });

      await alice.page.locator(
        "#lspGroupList button"
      ).filter({
        hasText: groupName
      }).waitFor({
        state: "visible"
      });

      await alice.page.waitForFunction(
        name => {

          return document.getElementById(
            "lspGroupTitle"
          ).textContent === name;

        },
        groupName
      );

    });

    await test("UI_MULTI_USER_INVITATION_DELIVERY", async () => {

      for (const account of [bob, carol]) {

        await account.page.locator(
          "#lspGroupChatOpen"
        ).click();

        await account.page.locator(
          "#lspGroupInvitations .lsp-gc-invitation"
        ).filter({
          hasText: groupName
        }).waitFor({
          state: "visible"
        });

        assert.equal(

          await account.page.locator(
            "#lspGroupInviteCount"
          ).textContent(),

          "1"

        );

      }

    });

    await test("UI_MULTI_USER_ACCEPT_INVITATION", async () => {

      for (const account of [bob, carol]) {

        const invitation = account.page.locator(
          "#lspGroupInvitations .lsp-gc-invitation"
        ).filter({
          hasText: groupName
        });

        await invitation.getByRole(
          "button",
          { name: "Tham gia", exact: true }
        ).click();

        await account.page.locator(
          "#lspGroupComposer"
        ).waitFor({
          state: "visible"
        });

        await account.page.waitForFunction(
          name => {

            return document.getElementById(
              "lspGroupTitle"
            ).textContent === name;

          },
          groupName
        );

        await invitation.waitFor({
          state: "detached"
        });

      }

      await alice.page.waitForFunction(
        name => {

          return Array.from(
            document.querySelectorAll(
              "#lspGroupList button"
            )
          ).some(
            button =>
              button.textContent === name + " · 3"
          );

        },
        groupName
      );

    });

    async function sendFromUI(account, text) {

      const input = account.page.locator(
        "#lspGroupInput"
      );

      await input.fill(text);

      await account.page.locator(
        '#lspGroupComposer button[type="submit"]'
      ).click();

      await account.page.locator(
        "#lspGroupMessages"
      ).getByText(
        text,
        { exact: true }
      ).waitFor({
        state: "visible"
      });

      await account.page.waitForFunction(() => {

        return document.getElementById(
          "lspGroupInput"
        ).value === "";

      });

    }

    async function verifyMessageForAll(text) {

      for (const account of [alice, bob, carol]) {

        const message = account.page.locator(
          "#lspGroupMessages"
        ).getByText(
          text,
          { exact: true }
        );

        await message.waitFor({
          state: "visible"
        });

        assert.equal(
          await message.count(),
          1
        );

      }

    }

    await test("UI_ALICE_REALTIME_MESSAGE", async () => {

      const text = "Alice browser message";

      await sendFromUI(alice, text);

      await verifyMessageForAll(text);

    });

    await test("UI_BOB_REALTIME_MESSAGE", async () => {

      const text = "Bob browser message";

      await sendFromUI(bob, text);

      await verifyMessageForAll(text);

    });

    await test("UI_CAROL_REALTIME_MESSAGE", async () => {

      const text = "Carol browser message";

      await sendFromUI(carol, text);

      await verifyMessageForAll(text);

    });

    await test("UI_OUTSIDER_GROUP_ISOLATION", async () => {

      await outsider.page.locator(
        "#lspGroupChatOpen"
      ).click();

      await outsider.page.locator(
        "#lspGroupList .lsp-gc-empty"
      ).waitFor({
        state: "visible"
      });

      assert.equal(

        await outsider.page.locator(
          "#lspGroupList button"
        ).count(),

        0

      );

      assert.equal(

        await outsider.page.locator(
          "#lspGroupInvitations .lsp-gc-invitation"
        ).count(),

        0

      );

      assert.equal(

        await outsider.page.locator(
          "#lspGroupComposer"
        ).isVisible(),

        false

      );

      assert.equal(

        await outsider.page.locator(
          "#lspGroupMessages"
        ).getByText(
          "Alice browser message",
          { exact: true }
        ).count(),

        0

      );

    });

    await test("UI_MEMBER_MANAGEMENT_PERMISSIONS", async () => {

      assert.equal(
        await alice.page.locator(
          "#lspGroupInviteMore"
        ).isVisible(),
        true
      );

      assert.equal(
        await alice.page.locator(
          "#lspGroupMembers button"
        ).filter({
          hasText: "Xóa"
        }).count(),
        2
      );

      for (const account of [bob, carol]) {

        assert.equal(
          await account.page.locator(
            "#lspGroupInviteMore"
          ).isVisible(),
          false
        );

        assert.equal(
          await account.page.locator(
            "#lspGroupMembers button"
          ).count(),
          0
        );

      }

    });

    await test("UI_MOBILE_GROUP_LAYOUT", async () => {

      await bob.page.setViewportSize({
        width: 390,
        height: 844
      });

      const layout = await bob.page.evaluate(() => {

        const panel = document.getElementById(
          "lspGroupChatPanel"
        );

        const grid = panel.querySelector(
          ".lsp-gc-layout"
        );

        const rect = panel.getBoundingClientRect();

        return {

          width: rect.width,

          viewport: window.innerWidth,

          columns: getComputedStyle(grid)
            .gridTemplateColumns.trim().split(/\s+/).length,

          overflow: panel.scrollWidth > panel.clientWidth

        };

      });

      assert.ok(
        layout.width <= layout.viewport
      );

      assert.equal(layout.columns, 1);
      assert.equal(layout.overflow, false);

      await bob.page.locator(
        "#lspGroupComposer"
      ).waitFor({
        state: "visible"
      });

      await bob.page.locator(
        "#lspGroupInput"
      ).waitFor({
        state: "visible"
      });

    });

    await test("UI_MOBILE_REALTIME_MESSAGE", async () => {

      const text = "Mobile viewport message";

      await sendFromUI(bob, text);

      await verifyMessageForAll(text);

      await bob.page.setViewportSize({
        width: 1440,
        height: 900
      });

    });

    await test("UI_OWNER_REMOVE_MEMBER", async () => {

      const row = alice.page.locator(
        "#lspGroupMembers .lsp-gc-member"
      ).filter({
        hasText: "carol"
      });

      alice.page.once(
        "dialog",
        dialog => dialog.accept()
      );

      await row.getByRole(
        "button",
        { name: "Xóa", exact: true }
      ).click();

      await row.waitFor({
        state: "detached"
      });

      await alice.page.waitForFunction(
        name => {

          return Array.from(
            document.querySelectorAll(
              "#lspGroupList button"
            )
          ).some(
            button =>
              button.textContent === name + " · 2"
          );

        },
        groupName
      );

    });

    await test("UI_REMOVED_MEMBER_PRIVATE_STATE_CLEARED", async () => {

      await carol.page.locator(
        "#lspGroupComposer"
      ).waitFor({
        state: "hidden"
      });

      await carol.page.locator(
        "#lspGroupList button"
      ).filter({
        hasText: groupName
      }).waitFor({
        state: "detached"
      });

      assert.equal(
        await carol.page.locator(
          "#lspGroupMessages"
        ).getByText(
          "Alice browser message",
          { exact: true }
        ).count(),
        0
      );

    });

    await test("UI_OWNER_REINVITE_REMOVED_MEMBER", async () => {

      await alice.page.locator(
        "#lspGroupInviteMore"
      ).click();

      await alice.page.locator(
        "#lspGroupPicker"
      ).waitFor({
        state: "visible"
      });

      await alice.page.locator(
        '#lspGroupFriendList input[value="carol"]'
      ).check();

      await alice.page.locator(
        "#lspGroupPickerConfirm"
      ).click();

      await alice.page.locator(
        "#lspGroupPicker"
      ).waitFor({
        state: "hidden"
      });

      await carol.page.locator(
        "#lspGroupInvitations .lsp-gc-invitation"
      ).filter({
        hasText: groupName
      }).waitFor({
        state: "visible"
      });

    });

    await test("UI_DECLINE_GROUP_INVITATION", async () => {

      const invitation = carol.page.locator(
        "#lspGroupInvitations .lsp-gc-invitation"
      ).filter({
        hasText: groupName
      });

      await invitation.getByRole(
        "button",
        { name: "Từ chối", exact: true }
      ).click();

      await invitation.waitFor({
        state: "detached"
      });

      assert.equal(
        await carol.page.locator(
          "#lspGroupInviteCount"
        ).textContent(),
        "0"
      );

      assert.equal(
        await carol.page.locator(
          "#lspGroupComposer"
        ).isVisible(),
        false
      );

    });

    await test("UI_MEMBER_LEAVE_GROUP", async () => {

      bob.page.once(
        "dialog",
        dialog => dialog.accept()
      );

      await bob.page.locator(
        "#lspGroupLeave"
      ).click();

      await bob.page.locator(
        "#lspGroupComposer"
      ).waitFor({
        state: "hidden"
      });

      await bob.page.locator(
        "#lspGroupList button"
      ).filter({
        hasText: groupName
      }).waitFor({
        state: "detached"
      });

      await alice.page.waitForFunction(
        name => {

          return Array.from(
            document.querySelectorAll(
              "#lspGroupList button"
            )
          ).some(
            button =>
              button.textContent === name + " · 1"
          );

        },
        groupName
      );

    });


    await test("BROWSER_NO_UNHANDLED_SCRIPT_ERRORS", async () => {

      assert.deepEqual(browserErrors, []);

    });

  } finally {

    for (const context of contexts) {

      await context.close();

    }

    contexts.clear();

    if (browser) {

      await browser.close();

    }

    await new Promise(resolve => {

      io.close(resolve);

    });

    sessions.clear();

    fs.rmSync(dir, {

      recursive: true,

      force: true

    });

    assert.equal(server.listening, false);

    assert.equal(fs.existsSync(dir), false);

    assert.equal(io.sockets.sockets.size, 0);

    assert.equal(contexts.size, 0);

    console.log("BROWSER_LAB_RESOURCE_CLEANUP=PASS");

  }

assert.equal(passed, 21);

  console.log(
"GROUP_CHAT_BROWSER_ACCEPTANCE=" +
passed + "/21 PASS"
  );

}

main().catch(err => {

  console.error(err);

  process.exitCode = 1;

});