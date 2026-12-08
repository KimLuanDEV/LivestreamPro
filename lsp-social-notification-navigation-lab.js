/* ==========================================
   LSP SOCIAL NOTIFICATION CENTER
   V1.0G.3C.2 — NAVIGATION LAB
========================================== */

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  "public/social.js",
  "utf8"
);

function extractFunction(name) {

  const start = source.indexOf(
    "function " + name + "("
  );

  if (start < 0) {
    throw new Error("FUNCTION_NOT_FOUND: " + name);
  }

  for (let end = start; end < source.length; end++) {

    if (source[end] !== "}") continue;

    const candidate = source.slice(start, end + 1);

    try {

      new vm.Script("(" + candidate + "\n)");

      console.log("[EXTRACT PASS] " + name);

      return candidate;

    } catch {}

  }

  throw new Error("EXTRACT_FAILED: " + name);

}

/* ==========================================
   SIMULATED DOM
========================================== */

function makeElement(id) {

  const classes = new Set();

  return {

    dataset: {
      id: String(id)
    },

    isConnected: true,

    offsetWidth: 100,

    scrollCalls: [],

    classList: {

      add(name) {
        classes.add(name);
      },

      remove(name) {
        classes.delete(name);
      },

      contains(name) {
        return classes.has(name);
      }

    },

    scrollIntoView(options) {
      this.scrollCalls.push(options);
    }

  };

}

let posts;
let frames;
let timers;
let accountAllowed;
let reduceMotion;
let renderCalls;
let renderDisabled;
let closeCalls;
let socket;
let dialog;

function makePost(post) {

  const element = makeElement(post.id);

  const comments = makeElement("comments");

  comments.classList.add("hidden");

  const targets = [];

  for (const comment of post.comments || []) {

    targets.push(makeElement(comment.id));

    for (const reply of comment.replies || []) {

      targets.push(makeElement(reply.id));

      for (const child of reply.replies || []) {

        targets.push(makeElement(child.id));

      }

    }

  }

  element.comments = comments;
  element.targets = targets;

  element.querySelector = selector => {

    if (selector === ".lp-comments") {
      return comments;
    }

    return null;

  };

  element.querySelectorAll = selector => {

    assert.equal(
      selector,
      ".lp-comment, .lp-reply"
    );

    return targets;

  };

  element.remove = () => {

    element.isConnected = false;

    for (const target of targets) {
      target.isConnected = false;
    }

    posts = posts.filter(p => p !== element);

  };

  return element;

}

/* ==========================================
   VM CONTEXT
========================================== */

const context = vm.createContext({

  console,

  sameAccount: () => accountAllowed,

  feed: {

    querySelectorAll(selector) {

      assert.equal(selector, ".lp-post");

      return posts;

    }

  },

  renderPost(post, top) {

    renderCalls++;

    if (renderDisabled) return;

    const element = makePost(post);

    if (top) posts.unshift(element);
    else posts.push(element);

  },

  requestAnimationFrame(handler) {

    frames.push(handler);

    return frames.length;

  },

  setTimeout(handler, delay) {

    timers.push({ handler, delay });

    return timers.length;

  },

  window: {

    matchMedia(query) {

      assert.equal(
        query,
        "(prefers-reduced-motion: reduce)"
      );

      return {
        matches: reduceMotion
      };

    }

  }

});

vm.runInContext(
  extractFunction("navigateNotification"),
  context
);

/* ==========================================
   FIXTURES
========================================== */

function reset() {

  posts = [];
  frames = [];
  timers = [];

  accountAllowed = true;
  reduceMotion = false;

  renderCalls = 0;
  renderDisabled = false;
  closeCalls = 0;

  socket = {
    connected: true
  };

  dialog = {

    open: true,

    close() {

      this.open = false;

      closeCalls++;

    }

  };

  context.socket = socket;
  context.dialog = dialog;

}

function payload(targetId = "") {

  return {

    postId: "post-1",

    targetId,

    post: {

      id: "post-1",

      uid: "Alice",

      text: "Notification test post",

      comments: [

        {

          id: "comment-1",

          replies: [

            {

              id: "reply-1",

              replies: [

                {
                  id: "child-1"
                }

              ]

            }

          ]

        },

        {

          id: "comment-2",

          replies: []

        }

      ]

    }

  };

}

function navigate(data = payload()) {

  return context.navigateNotification(data);

}

function flushFrames() {

  let guard = 0;

  while (frames.length) {

    if (++guard > 20) {

      throw new Error("FRAME_LOOP");

    }

    frames.shift()();

  }

}

function currentPost() {

  return posts.find(
    p => p.dataset.id === "post-1"
  );

}

function findTarget(id) {

  return currentPost().targets.find(
    element => element.dataset.id === id
  );

}

let passed = 0;
let failed = 0;

function test(name, handler) {

  reset();

  try {

    handler();

    passed++;

    console.log("[PASS] " + name);

  } catch (error) {

    failed++;

    console.log(
      "[FAIL] " + name + " — " + error.message
    );

  }

}

/* ==========================================
   GROUP 1 — INPUT VALIDATION
========================================== */

console.log("\n===== INPUT VALIDATION =====");

test("NULL_NAVIGATION_REJECTED", () => {

  assert.equal(navigate(null), false);
  assert.equal(renderCalls, 0);

});

test("MISSING_POST_REJECTED", () => {

  assert.equal(
    navigate({ postId: "post-1" }),
    false
  );

  assert.equal(renderCalls, 0);

});

test("EMPTY_POST_ID_REJECTED", () => {

  const data = payload();

  data.postId = "";

  assert.equal(navigate(data), false);

});

test("MISMATCHED_POST_ID_REJECTED", () => {

  const data = payload();

  data.post.id = "different-post";

  assert.equal(navigate(data), false);
  assert.equal(renderCalls, 0);

});

test("ACCOUNT_CHANGED_REJECTED", () => {

  accountAllowed = false;

  assert.equal(navigate(), false);
  assert.equal(renderCalls, 0);

});

test("DISCONNECTED_SOCKET_REJECTED", () => {

  socket.connected = false;

  assert.equal(navigate(), false);
  assert.equal(renderCalls, 0);

});

/* ==========================================
   GROUP 2 — POST NAVIGATION
========================================== */

console.log("\n===== POST NAVIGATION =====");

test("POST_NOT_IN_FEED_INSERTED", () => {

  assert.equal(posts.length, 0);

  assert.equal(navigate(), true);

  assert.equal(posts.length, 1);

  assert.equal(currentPost().dataset.id, "post-1");

});

test("EXISTING_POST_REPLACED", () => {

  const old = makePost(payload().post);

  posts.push(old);

  assert.equal(navigate(), true);

  assert.equal(old.isConnected, false);

  assert.notEqual(currentPost(), old);

});

test("NO_DUPLICATE_POST", () => {

  navigate();
  navigate();

  assert.equal(posts.length, 1);

});

test("POST_INSERTED_AT_TOP", () => {

  posts.push(
    makePost({ id: "another-post" })
  );

  navigate();

  assert.equal(posts[0].dataset.id, "post-1");

});

test("OTHER_POSTS_PRESERVED", () => {

  const other = makePost({
    id: "another-post"
  });

  posts.push(other);

  navigate();

  assert.ok(posts.includes(other));

});

test("RENDER_FAILURE_HANDLED", () => {

  renderDisabled = true;

  assert.equal(navigate(), false);

  assert.equal(closeCalls, 0);

  assert.equal(frames.length, 0);

});

/* ==========================================
   GROUP 3 — TARGET NAVIGATION
========================================== */

console.log("\n===== TARGET NAVIGATION =====");

test("POST_TARGET_SCROLL", () => {

  navigate();

  flushFrames();

  assert.equal(
    currentPost().scrollCalls.length,
    1
  );

});

test("COMMENT_TARGET_SCROLL", () => {

  navigate(payload("comment-1"));

  flushFrames();

  assert.equal(
    findTarget("comment-1").scrollCalls.length,
    1
  );

  assert.equal(
    currentPost().scrollCalls.length,
    0
  );

});

test("SECOND_COMMENT_TARGET_SCROLL", () => {

  navigate(payload("comment-2"));

  flushFrames();

  assert.equal(
    findTarget("comment-2").scrollCalls.length,
    1
  );

});

test("REPLY_TARGET_SCROLL", () => {

  navigate(payload("reply-1"));

  flushFrames();

  assert.equal(
    findTarget("reply-1").scrollCalls.length,
    1
  );

});

test("CHILD_REPLY_TARGET_SCROLL", () => {

  navigate(payload("child-1"));

  flushFrames();

  assert.equal(
    findTarget("child-1").scrollCalls.length,
    1
  );

});

test("COMMENT_PANEL_OPENED", () => {

  navigate(payload("comment-1"));

  assert.equal(

    currentPost().comments.classList.contains(
      "hidden"
    ),

    false

  );

});

test("POST_ONLY_KEEPS_COMMENTS_CLOSED", () => {

  navigate();

  assert.equal(

    currentPost().comments.classList.contains(
      "hidden"
    ),

    true

  );

});

test("MISSING_TARGET_FALLBACK_TO_POST", () => {

  assert.equal(
    navigate(payload("deleted-comment")),
    true
  );

  flushFrames();

  assert.equal(
    currentPost().scrollCalls.length,
    1
  );

});

test("TARGET_ID_WITH_SPECIAL_CHARACTERS", () => {

  const data = payload();

  const specialId = 'comment["test"]#1';

  data.post.comments[0].id = specialId;
  data.targetId = specialId;

  assert.equal(navigate(data), true);

  flushFrames();

  assert.equal(
    findTarget(specialId).scrollCalls.length,
    1
  );

});

/* ==========================================
   GROUP 4 — DIALOG & VISUAL BEHAVIOR
========================================== */

console.log("\n===== DIALOG AND VISUAL =====");

test("NOTIFICATION_DIALOG_CLOSED", () => {

  navigate();

  assert.equal(dialog.open, false);

  assert.equal(closeCalls, 1);

});

test("ALREADY_CLOSED_DIALOG_SAFE", () => {

  dialog.open = false;

  assert.equal(navigate(), true);

  assert.equal(closeCalls, 0);

});

test("DOUBLE_ANIMATION_FRAME", () => {

  navigate();

  assert.equal(
    currentPost().scrollCalls.length,
    0
  );

  frames.shift()();

  assert.equal(
    currentPost().scrollCalls.length,
    0
  );

  frames.shift()();

  assert.equal(
    currentPost().scrollCalls.length,
    1
  );

});

test("SMOOTH_SCROLL_DEFAULT", () => {

  navigate();

  flushFrames();

  assert.equal(
    currentPost().scrollCalls[0].behavior,
    "smooth"
  );

});

test("REDUCED_MOTION_SUPPORTED", () => {

  reduceMotion = true;

  navigate();

  flushFrames();

  assert.equal(
    currentPost().scrollCalls[0].behavior,
    "auto"
  );

});

test("SCROLL_CENTER_ALIGNMENT", () => {

  navigate();

  flushFrames();

  assert.equal(
    currentPost().scrollCalls[0].block,
    "center"
  );

});

test("HIGHLIGHT_APPLIED", () => {

  navigate(payload("reply-1"));

  flushFrames();

  assert.ok(

    findTarget("reply-1").classList.contains(
      "lp-notification-highlight"
    )

  );

});

test("HIGHLIGHT_DURATION_2600MS", () => {

  navigate();

  flushFrames();

  assert.equal(timers.length, 1);

  assert.equal(timers[0].delay, 2600);

});

test("HIGHLIGHT_AUTOMATICALLY_REMOVED", () => {

  navigate();

  flushFrames();

  timers[0].handler();

  assert.equal(

    currentPost().classList.contains(
      "lp-notification-highlight"
    ),

    false

  );

});

/* ==========================================
   GROUP 5 — RACE CONDITION SAFETY
========================================== */

console.log("\n===== RACE CONDITION SAFETY =====");

test("ACCOUNT_CHANGE_BEFORE_SCROLL", () => {

  navigate();

  accountAllowed = false;

  flushFrames();

  assert.equal(
    currentPost().scrollCalls.length,
    0
  );

  assert.equal(timers.length, 0);

});

test("REMOVED_POST_BEFORE_SCROLL", () => {

  navigate();

  const old = currentPost();

  old.remove();

  flushFrames();

  assert.equal(old.scrollCalls.length, 0);

});

test("REMOVED_TARGET_BEFORE_SCROLL", () => {

  navigate(payload("child-1"));

  const target = findTarget("child-1");

  target.isConnected = false;

  flushFrames();

  assert.equal(target.scrollCalls.length, 0);

});

test("REPEATED_NAVIGATION_OLD_TARGET_IGNORED", () => {

  navigate(payload("comment-1"));

  const old = findTarget("comment-1");

  navigate(payload("child-1"));

  flushFrames();

  assert.equal(old.scrollCalls.length, 0);

  assert.equal(
    findTarget("child-1").scrollCalls.length,
    1
  );

});

/* ==========================================
   FINAL RESULT
========================================== */

console.log("\n===== FINAL RESULT =====");

console.log("PASSED=" + passed);
console.log("FAILED=" + failed);

console.log(
  "TOTAL=" + passed + "/" + (passed + failed)
);

console.log("PRODUCTION_SERVER_STARTED=false");
console.log("PRODUCTION_DATA_MODIFIED=false");
console.log("REAL_SOCKET_CONNECTION=false");
console.log("DOM_MODE=SIMULATED");

if (failed) {

  process.exitCode = 1;

}