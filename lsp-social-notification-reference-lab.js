
"use strict";

const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  "server.js",
  "utf8"
);

function extract(name) {

  const start = source.indexOf(
    "function " + name + "("
  );

  assert.ok(start >= 0, name + " missing");

  for (
    let end = source.indexOf("}", start);
    end >= 0;
    end = source.indexOf("}", end + 1)
  ) {

    const candidate = source.slice(
      start,
      end + 1
    );

    try {

      new vm.Script("(" + candidate + "\n)");

      return candidate;

    } catch {}

  }

  throw new Error("EXTRACT_FAILED: " + name);
}

const ctx = vm.createContext({});

vm.runInContext(

  extract("lspNotificationValidId") + "\n" +
  extract("lspNotificationReferenceValid"),

  ctx

);

function makePost() {

  return {

    id: "post-1",
    uid: "Alice",

    comments: [

      {
        id: "comment-1",
        uid: "Bob",

        replies: [

          {
            id: "reply-1",
            uid: "Carol",

            replies: [

              {
                id: "child-1",
                uid: "Bob"
              }

            ]

          }

        ]

      }

    ]

  };

}

function item(
  type,
  targetId = "",
  actorUid = "Bob",
  actionId = ""
) {

  return {

    type,
    targetId,
    actorUid,

    postId: "post-1",

    key: JSON.stringify([
      type,
      actorUid,
      "post-1",
      targetId,
      actionId
    ])

  };

}

let total = 0;
let passed = 0;

function test(name, notification, post, expected) {

  total++;

  try {

    assert.equal(

      ctx.lspNotificationReferenceValid(
        notification,
        post
      ),

      expected

    );

    passed++;
    console.log("[PASS] " + name);

  } catch (error) {

    console.error(
      "[FAIL] " + name,
      error.message
    );

    process.exitCode = 1;

  }

}

console.log("===== VALID REFERENCES =====");

test(
  "NEW_POST",
  item("new-post"),
  makePost(),
  true
);

test(
  "POST_LIKE",
  item("post-like"),
  makePost(),
  true
);

test(
  "POST_GIFT",
  item("post-gift"),
  makePost(),
  true
);

test(
  "POST_COMMENT",
  item("post-comment", "comment-1"),
  makePost(),
  true
);

test(
  "COMMENT_LIKE",
  item("comment-like", "comment-1"),
  makePost(),
  true
);

test(
  "COMMENT_REPLY",
  item(
    "comment-reply",
    "comment-1",
    "Carol",
    "reply-1"
  ),
  makePost(),
  true
);

test(
  "REPLY_LIKE",
  item("reply-like", "reply-1"),
  makePost(),
  true
);

test(
  "REPLY_CHILD",
  item(
    "reply-child",
    "reply-1",
    "Bob",
    "child-1"
  ),
  makePost(),
  true
);

test(
  "REPLY_CHILD_LIKE",
  item("reply-child-like", "child-1"),
  makePost(),
  true
);

console.log("===== INVALID REFERENCES =====");

test(
  "DELETED_POST",
  item("post-like"),
  null,
  false
);

test(
  "WRONG_POST_ID",
  item("post-like"),
  { ...makePost(), id: "post-2" },
  false
);

test(
  "DELETED_COMMENT",
  item("post-comment", "missing"),
  makePost(),
  false
);

test(
  "DELETED_COMMENT_LIKE_TARGET",
  item("comment-like", "missing"),
  makePost(),
  false
);

test(
  "DELETED_REPLY",
  item("reply-like", "missing"),
  makePost(),
  false
);

test(
  "DELETED_CHILD",
  item("reply-child-like", "missing"),
  makePost(),
  false
);

test(
  "DELETED_REPLY_ACTION",
  item(
    "comment-reply",
    "comment-1",
    "Carol",
    "missing"
  ),
  makePost(),
  false
);

test(
  "DELETED_CHILD_ACTION",
  item(
    "reply-child",
    "reply-1",
    "Bob",
    "missing"
  ),
  makePost(),
  false
);

test(
  "WRONG_COMMENT_ACTOR",
  item("post-comment", "comment-1", "Carol"),
  makePost(),
  false
);

test(
  "WRONG_REPLY_ACTOR",
  item(
    "comment-reply",
    "comment-1",
    "Bob",
    "reply-1"
  ),
  makePost(),
  false
);

test(
  "WRONG_CHILD_ACTOR",
  item(
    "reply-child",
    "reply-1",
    "Carol",
    "child-1"
  ),
  makePost(),
  false
);

test(
  "INVALID_ACTION_KEY",
  {
    ...item("comment-reply", "comment-1"),
    key: "invalid"
  },
  makePost(),
  false
);

test(
  "WRONG_TARGET_LEVEL",
  item("comment-like", "reply-1"),
  makePost(),
  false
);

test(
  "EMPTY_TARGET",
  item("comment-like"),
  makePost(),
  false
);

test(
  "UNKNOWN_TYPE",
  item("unknown", "comment-1"),
  makePost(),
  false
);

test(
  "MISSING_COMMENT_ARRAY",
  item("comment-like", "comment-1"),
  { id: "post-1" },
  false
);

console.log("===== FINAL RESULT =====");

console.log(
  "TOTAL=" + passed + "/" + total
);

console.log("PRODUCTION_SERVER_STARTED=false");
console.log("PRODUCTION_DATA_MODIFIED=false");
