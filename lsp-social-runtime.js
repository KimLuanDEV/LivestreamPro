"use strict";

/* ==========================================
   LIVESTREAM PRO SOCIAL RUNTIME
   V21E.2 - UNIFIED RELATIONSHIP REPOSITORY
========================================== */

const ACTIONS = Object.freeze([
  "request",
  "accept",
  "reject",
  "cancel",
  "remove",
  "block",
  "unblock"
]);

const FIELDS = Object.freeze([
  "friends",
  "friendRequests",
  "blockedUsers"
]);

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

function validUid(uid) {
  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    uid.trim() === uid &&
    !/[\x00-\x1f\x7f]/.test(uid)
  );
}

function validateRequest(actorUid, targetUid, action) {
  ensure(
    validUid(actorUid) &&
    validUid(targetUid) &&
    actorUid !== targetUid &&
    ACTIONS.includes(action),
    "SOCIAL_INVALID_REQUEST"
  );
}


/* ==========================================
   RELATIONSHIP STATE
========================================== */

function readState(profile) {

  const state = {};

  for (const field of FIELDS) {

    const list = profile[field] ?? [];

    ensure(
      Array.isArray(list) &&
      list.every(validUid),
      "SOCIAL_INVALID_RELATIONSHIP_STATE"
    );

    state[field] = [...list];

  }

  return state;
}

function add(list, uid) {
  return list.includes(uid)
    ? list
    : [...list, uid];
}

function remove(list, uid) {
  return list.filter(value => value !== uid);
}


/* ==========================================
   LEGACY RELATIONSHIP TRANSACTION

   Synchronous until JSON authority is retired.
========================================== */

function mutateLegacy({
  users,
  actorUid,
  targetUid,
  action
}) {

  validateRequest(actorUid, targetUid, action);

  const actor = Object.hasOwn(users, actorUid)
    ? users[actorUid]
    : null;

  const target = Object.hasOwn(users, targetUid)
    ? users[targetUid]
    : null;

  ensure(
    actor?.profile &&
    target?.profile,
    "SOCIAL_ACCOUNT_NOT_FOUND"
  );

  ensure(
    !actor.profile.accountBlocked,
    "SOCIAL_AUTH_REQUIRED"
  );

  const a = readState(actor.profile);
  const b = readState(target.profile);

  const beforeA = JSON.stringify(a);
  const beforeB = JSON.stringify(b);

  const mutualFriends =
    a.friends.includes(targetUid) &&
    b.friends.includes(actorUid);

  const blocked =
    a.blockedUsers.includes(targetUid) ||
    b.blockedUsers.includes(actorUid);

  if (["request", "accept"].includes(action)) {

    ensure(
      !blocked &&
      !target.profile.accountBlocked,
      "SOCIAL_RELATIONSHIP_BLOCKED"
    );

  }

  let status;

  switch (action) {

    case "request":

      if (mutualFriends) {
        status = "friends";
      } else {
        b.friendRequests = add(
          b.friendRequests,
          actorUid
        );

        status = "pending";
      }

      break;


    case "accept":

      ensure(
        a.friendRequests.includes(targetUid) ||
        mutualFriends,
        "SOCIAL_REQUEST_NOT_FOUND"
      );

      a.friends = add(a.friends, targetUid);
      b.friends = add(b.friends, actorUid);

      a.friendRequests = remove(
        a.friendRequests,
        targetUid
      );

      b.friendRequests = remove(
        b.friendRequests,
        actorUid
      );

      status = "friends";

      break;


    case "reject":

      a.friendRequests = remove(
        a.friendRequests,
        targetUid
      );

      status = "rejected";

      break;


    case "cancel":

      b.friendRequests = remove(
        b.friendRequests,
        actorUid
      );

      status = "cancelled";

      break;


    case "remove":

      a.friends = remove(a.friends, targetUid);
      b.friends = remove(b.friends, actorUid);

      status = "removed";

      break;


    case "block":

      a.blockedUsers = add(
        a.blockedUsers,
        targetUid
      );

      a.friends = remove(a.friends, targetUid);
      b.friends = remove(b.friends, actorUid);

      a.friendRequests = remove(
        a.friendRequests,
        targetUid
      );

      b.friendRequests = remove(
        b.friendRequests,
        actorUid
      );

      status = "blocked";

      break;


    case "unblock":

      a.blockedUsers = remove(
        a.blockedUsers,
        targetUid
      );

      status = "unblocked";

      break;

  }


  /* Persist only actual changes */

  const actorChanged =
    beforeA !== JSON.stringify(a);

  const targetChanged =
    beforeB !== JSON.stringify(b);

  if (actorChanged) {
    Object.assign(actor.profile, a);
  }

  if (targetChanged) {
    Object.assign(target.profile, b);
  }

  return Object.freeze({

    ok: true,

    actorUid,

    targetUid,

    status,

    changed: actorChanged || targetChanged,

    actorProfile: Object.freeze({

      name: actor.profile.name || actorUid,

      avatar: actor.profile.avatar || ""

    })

  });

}


/* ==========================================
   SQL RELATIONSHIP REPOSITORY

   Uses verified V21E.1 SQL function.
   Recovery laboratory only.
========================================== */

async function createLabRepository(client) {

  const identity = await client.query(`
    SELECT
      current_database() AS db,
      session_user AS username
  `);

  ensure(
    identity.rows[0]?.db === "lsp_restore_account_v7" &&
    identity.rows[0]?.username === "lsp_restore_user",
    "SOCIAL_UNSAFE_LAB_TARGET"
  );

  async function mutate({
    actorUid,
    targetUid,
    action,
    expectedVersion
  }) {

    validateRequest(actorUid, targetUid, action);

    ensure(
      typeof expectedVersion === "string" &&
      expectedVersion.length > 0 &&
      expectedVersion.length <= 256,
      "SOCIAL_INVALID_AUTH_VERSION"
    );

    const result = await client.query(`
      SELECT lsp_runtime.mutate_relationship_lab_v1(
        $1::text,
        $2::text,
        $3::text,
        $4::text
      ) AS result
    `, [
      actorUid,
      targetUid,
      action,
      expectedVersion
    ]);

    const outcome = result.rows[0]?.result;

    ensure(
      result.rowCount === 1 &&
      outcome?.ok === true &&
      outcome.actorUid === actorUid &&
      outcome.targetUid === targetUid &&
      typeof outcome.changed === "boolean",
      "SOCIAL_INVALID_SQL_RESULT"
    );

    return Object.freeze(outcome);

  }

  return Object.freeze({ mutate });

}


module.exports = Object.freeze({
  VERSION: "V21E.2",
  ACTIONS,
  FIELDS,
  mutateLegacy,
  createLabRepository
});