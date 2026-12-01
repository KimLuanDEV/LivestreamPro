"use strict";

/* ==========================================
   LIVESTREAM PRO POST MUTATION ENGINE
   V21E.6C.1
========================================== */

const crypto = require("node:crypto");

const EVENTS = Object.freeze([

  "lp-edit-post",
  "lp-delete",

  "lp-like",
  "lp-comment",
  "lp-reply",
  "lp-reply-child",

  "lp-like-comment",
  "lp-like-reply",
  "lp-like-reply-child",

  "lp-delete-comment",
  "lp-delete-reply",
  "lp-delete-reply-child"

]);

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

function getArray(object, field) {

  if (object[field] == null) {
    object[field] = [];
  }

  ensure(
    Array.isArray(object[field]),
    "CONTENT_INVALID_COLLECTION"
  );

  return object[field];

}

function findById(list, id) {

  ensure(
    typeof id === "string" &&
    id.length >= 1 &&
    id.length <= 128,
    "CONTENT_STABLE_ID_REQUIRED"
  );

  const matches = list.filter(
    item => item?.id === id
  );

  ensure(
    matches.length === 1,
    "CONTENT_ITEM_NOT_FOUND_OR_AMBIGUOUS"
  );

  return matches[0];

}

function setLike(item, actorUid, liked) {

  ensure(
    typeof liked === "boolean",
    "CONTENT_LIKE_STATE_REQUIRED"
  );

  const likes = getArray(item, "likes");

  item.likes = likes.filter(
    uid => uid !== actorUid
  );

  if (liked) {
    item.likes.push(actorUid);
  }

}

function appendComment(
  list,
  event,
  postId,
  actor,
  data
) {

  ensure(
    typeof data.requestId === "string" &&
    /^[A-Za-z0-9_-]{16,128}$/
      .test(data.requestId),
    "CONTENT_REQUEST_ID_REQUIRED"
  );

  ensure(
    typeof data.text === "string" &&
    data.text.trim().length > 0,
    "CONTENT_EMPTY_COMMENT"
  );

  const text = data.text.trim().slice(0, 200);

  const id = crypto
    .createHash("sha256")
    .update(JSON.stringify([
      actor.uid,
      postId,
      event,
      data.commentId || "",
      data.replyId || "",
      data.requestId
    ]))
    .digest("hex");

  const existing = list.find(
    item => item?.id === id
  );

  if (existing) {

    ensure(
      existing.uid === actor.uid &&
      existing.text === text,
      "CONTENT_REQUEST_ID_CONFLICT"
    );

    return;

  }

  list.push({

    id,

    uid: actor.uid,

    name: String(actor.name || "User").slice(0, 50),

    avatar: String(actor.avatar || ""),

    text,

    time: Date.now(),

    likes: [],

    replies: []

  });

}

function removeOwnedItem(
  list,
  item,
  post,
  actor
) {

  ensure(
    item.uid === actor.uid ||
    post.uid === actor.uid,
    "CONTENT_PERMISSION_DENIED"
  );

  list.splice(list.indexOf(item), 1);

}


/* ==========================================
   BUILD SERVER-CONTROLLED POST MUTATION
========================================== */

function buildMutation({
  event,
  current,
  actor,
  data
}) {

  ensure(
    EVENTS.includes(event) &&
    current?.post &&
    actor?.uid &&
    data &&
    typeof data === "object",
    "CONTENT_INVALID_ACTION"
  );

  const post = structuredClone(current.post);

  ensure(
    data.postId === post.id,
    "CONTENT_POST_ID_MISMATCH"
  );

  const owner = post.uid === actor.uid;

  const revision = current.revision;

  ensure(
    Number.isSafeInteger(revision) &&
    revision >= 0,
    "CONTENT_INVALID_REVISION"
  );

  /* Protect edits/deletes against stale UI */

  if (
    event === "lp-edit-post" ||
    event === "lp-delete" ||
    event.startsWith("lp-delete-")
  ) {

    ensure(
      data.expectedRevision === revision,
      "CONTENT_REVISION_CONFLICT"
    );

  }


  /* EDIT POST */

  if (event === "lp-edit-post") {

    ensure(owner, "CONTENT_PERMISSION_DENIED");

    ensure(
      typeof data.text === "string",
      "CONTENT_INVALID_TEXT"
    );

    /*
      Media changes remain disabled until
      owned R2 references are validated.
    */

    if (data.images !== undefined) {

      ensure(
        require("node:util").isDeepStrictEqual(
          data.images,
          post.images || []
        ),
        "CONTENT_MEDIA_EDIT_NOT_READY"
      );

    }

    post.text = data.text.slice(0, 500);

    post.edited = Date.now();

    return {
      action: "edit",
      expectedRevision: revision,
      payload: post
    };

  }


  /* DELETE POST */

  if (event === "lp-delete") {

    ensure(
      owner || actor.role === "admin",
      "CONTENT_PERMISSION_DENIED"
    );

    return {
      action: "delete",
      expectedRevision: revision,
      payload: null
    };

  }


  /* POST LIKE / COMMENT */

  if (event === "lp-like") {

    setLike(post, actor.uid, data.liked);

  } else if (event === "lp-comment") {

    appendComment(
      getArray(post, "comments"),
      event,
      post.id,
      actor,
      data
    );

  } else {

    const comments = getArray(post, "comments");

    const comment = findById(
      comments,
      data.commentId
    );

    switch (event) {

      case "lp-like-comment":

        setLike(
          comment,
          actor.uid,
          data.liked
        );

        break;

      case "lp-delete-comment":

        removeOwnedItem(
          comments,
          comment,
          post,
          actor
        );

        break;

      case "lp-reply":

        appendComment(
          getArray(comment, "replies"),
          event,
          post.id,
          actor,
          data
        );

        break;

      default: {

        const replies =
          getArray(comment, "replies");

        const reply = findById(
          replies,
          data.replyId
        );

        switch (event) {

          case "lp-like-reply":

            setLike(
              reply,
              actor.uid,
              data.liked
            );

            break;

          case "lp-delete-reply":

            removeOwnedItem(
              replies,
              reply,
              post,
              actor
            );

            break;

          case "lp-reply-child":

            appendComment(
              getArray(reply, "replies"),
              event,
              post.id,
              actor,
              data
            );

            break;

          default: {

            const children =
              getArray(reply, "replies");

            const child = findById(
              children,
              data.childId
            );

            if (event === "lp-like-reply-child") {

              setLike(
                child,
                actor.uid,
                data.liked
              );

            } else if (
              event === "lp-delete-reply-child"
            ) {

              removeOwnedItem(
                children,
                child,
                post,
                actor
              );

            } else {

              throw new Error(
                "CONTENT_UNSUPPORTED_ACTION"
              );

            }

          }

        }

      }

    }

  }

  return {

    action: "interact",

    expectedRevision: revision,

    payload: post

  };

}

module.exports = Object.freeze({
  EVENTS,
  buildMutation
});