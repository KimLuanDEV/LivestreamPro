"use strict";

/* ==========================================
   LIVESTREAM PRO PROFILE SOCKET RUNTIME

   V22.0D.3B.3B.3A

   VERIFIED SOCKET IDENTITY
   SQL PROFILE WRITER
   POST-COMMIT MULTI-DEVICE SYNC
   NO USERS.JSON ACCESS
========================================== */

const {
  normalizeTextPatch
} = require("./lsp-profile-runtime");

const VERSION = "V22.0D.3B.3B.3A";

const FIELDS = [
  "name",
  "bio",
  "avatar",
  "cover"
];

function ensure(ok, code) {

  if (!ok) {
    throw Object.assign(
      new Error(code),
      { code }
    );
  }

}

function createProfileSocketRuntime({
  writer,
  provider,
  getIdentity,
  isReady,
  getPeers
}) {

  ensure(
    typeof writer?.updateProfile === "function" &&
    typeof provider?.get === "function" &&
    typeof getIdentity === "function" &&
    typeof isReady === "function" &&
    typeof getPeers === "function",
    "PROFILE_INVALID_RUNTIME_CONFIGURATION"
  );

  /* ========================================
     VERIFIED IDENTITY
  ======================================== */

  function identityOf(socket) {

    if (
      !socket?.connected ||
      socket.data?.authenticated !== true
    ) {
      return null;
    }

    const identity = getIdentity(socket);

    if (
      !identity ||
      typeof identity.uid !== "string" ||
      !identity.uid ||
      socket.data.uid !== identity.uid ||
      typeof identity.authVersion !== "string" ||
      !identity.authVersion
    ) {
      return null;
    }

    return identity;

  }

  function authorized(socket, identity) {

    if (isReady() !== true) return false;

    const latest = identityOf(socket);

    return (
      latest?.uid === identity.uid &&
      latest.authVersion === identity.authVersion
    );

  }

  /* ========================================
     SAFE DISPLAY PROFILE
  ======================================== */

  function project(uid, profile) {

    ensure(
      profile &&
      typeof profile === "object",
      "PROFILE_NOT_FOUND"
    );

    const result = { uid };

    for (const key of FIELDS) {

      const value = profile[key] ?? null;

      ensure(
        value === null ||
        typeof value === "string",
        "PROFILE_INVALID_VALUE"
      );

      result[key] = value;

    }

    return result;

  }

  /* ========================================
     EDITABLE FIELD PATCH
  ======================================== */

  function buildPatch(data, current) {

    ensure(
      data &&
      typeof data === "object" &&
      !Array.isArray(data),
      "PROFILE_INVALID_REQUEST"
    );

    const textPatch = {};

    if (Object.hasOwn(data, "name")) {

      textPatch.name = data.name;

    }

    if (Object.hasOwn(data, "bio")) {

      textPatch.bio = data.bio;

    }

    const patch = normalizeTextPatch(
      textPatch
    );

    for (const key of ["avatar", "cover"]) {

      if (!Object.hasOwn(data, key)) {
        continue;
      }

      const value = data[key];

      ensure(
        typeof value === "string" &&
        value.length > 0 &&
        value.length <= 2048,
        "INVALID_PROFILE_MEDIA"
      );

      patch[key] = value;

    }

    const changes = {};
    const expected = {};

    for (const key of FIELDS) {

      if (
        Object.hasOwn(patch, key) &&
        patch[key] !== current[key]
      ) {

        changes[key] = patch[key];

        expected[key] =
          current[key] ?? null;

      }

    }

    return {
      changes,
      expected
    };

  }

  /* ========================================
     MULTI-DEVICE SYNC

     Never trust UID supplied by client.
     Never overwrite wallet or account role.
  ======================================== */

  function syncPeers(socket, identity, profile) {

    const peers = new Set([
      socket,
      ...getPeers(identity.uid)
    ]);

    for (const peer of peers) {

      if (!authorized(peer, identity)) {
        continue;
      }

      peer.data.profile ||= {};

      for (const key of FIELDS) {

        peer.data.profile[key] =
          profile[key];

      }

      if (peer !== socket) {

        peer.emit(
          "profile-sync",
          profile
        );

      }

    }

  }

  /* ========================================
     PROFILE SOCKET MUTATION
  ======================================== */

  async function handle(socket, data) {

    let result;
    let identity;

    try {

      identity = identityOf(socket);

      ensure(
        identity,
        "PROFILE_AUTHORIZATION_DENIED"
      );

      ensure(
        authorized(socket, identity),
        "PROFILE_SQL_RUNTIME_NOT_READY"
      );

      const current = project(
        identity.uid,
        provider.get(identity.uid)
      );

      const {
        changes,
        expected
      } = buildPatch(data, current);

      if (Object.keys(changes).length) {

        result = await writer.updateProfile({

          uid: identity.uid,

          changes,

          expected,

          assertAuthorized: () =>
            authorized(socket, identity)

        });

      } else {

        result = {

          changed: false,

          profile: current

        };

      }

      ensure(
        result?.profile?.uid === identity.uid &&
        typeof result.changed === "boolean",
        "PROFILE_INVALID_WRITER_RESPONSE"
      );

    } catch (error) {

      const raw = String(
        error?.code ||
        error?.message ||
        ""
      );

      const code =
        /^(PROFILE_|INVALID_PROFILE_)[A-Z0-9_]{1,64}$/
          .test(raw)
          ? raw
          : "PROFILE_UPDATE_FAILED";

      if (socket.connected) {

        socket.emit("profile-update-fail", {
          ok: false,
          code
        });

      }

      return {
        ok: false,
        code
      };

    }

    /* ======================================
       POST-COMMIT SYNCHRONIZATION

       Notification failure must not turn
       a committed SQL write into a false
       transaction failure.
    ====================================== */

    const profile = project(
      identity.uid,
      result.profile
    );

    let syncFailed = false;

    try {

      syncPeers(
        socket,
        identity,
        profile
      );

    } catch {

      syncFailed = true;

      console.warn(
        "[PROFILE SOCKET] POST_COMMIT_SYNC_FAILED"
      );

    }

    const response = {

      ok: true,

      changed: result.changed,

      profile,

      syncFailed

    };

    if (authorized(socket, identity)) {

      socket.emit(
        "profile-update-ok",
        response
      );

    }

    return response;

  }

  return Object.freeze({
    handle
  });

}

module.exports = Object.freeze({
  VERSION,
  createProfileSocketRuntime
});
