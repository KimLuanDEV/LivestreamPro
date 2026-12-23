/* ==========================================
   LIVESTREAMPRO
   GROUP CHAT FRONTEND ENGINE V1.0
========================================== */

(function () {

  "use strict";

  if (window.LSPGroupChat) return;

  // Reuse the existing Private Messages socket.
  const transport =
    typeof socket !== "undefined"
      ? socket
      : window.socket;

  if (!transport) return;

  const REQUEST_EVENT = "lsp-group-chat:request";
  const CHANGED_EVENT = "lsp-group-chat:changed";

  const listeners = new Set();

  let generation = 0;
  let refreshTimer = null;
  let enabled = false;
let accountUid = null;
let terminated = false;
  function error(code) {
    return new Error(code);
  }


function revokeIdentity() {

  if (terminated) return;

  terminated = true;
  generation++;

  accountUid = null;
  enabled = false;

  cancelRefresh();

  notify("identity-lost");

}


  function request(op, fields = {}) {

    return new Promise((resolve, reject) => {

if (terminated) {
  reject(error("AUTH_REQUIRED"));
  return;
}


      if (!transport.connected) {
        reject(error("GROUP_OFFLINE"));
        return;
      }



if (
  op !== "list" &&
  (!enabled || !accountUid)
) {
  reject(error("AUTH_REQUIRED"));
  return;
}


      const currentGeneration = generation;

      transport.timeout(10000).emit(
        REQUEST_EVENT,

        {
          ...fields,
          op
        },

        (err, result) => {

          if (generation !== currentGeneration) {
            reject(error("GROUP_CONNECTION_CHANGED"));
            return;
          }

          if (err) {
            reject(error("GROUP_TIMEOUT"));
            return;
          }

if (!result || result.ok !== true) {

  const code =
    typeof result?.error === "string"
      ? result.error
      : "GROUP_UNAVAILABLE";

  if (
    code === "AUTH_REQUIRED" ||
    code === "SESSION_EXPIRED"
  ) {
    revokeIdentity();
  }

  if (code === "GROUP_DISABLED") {

    enabled = false;
    accountUid = null;

    generation++;

    cancelRefresh();

    notify("disabled");

  }

  reject(error(code));

  return;

}

if (terminated) {
  reject(error("AUTH_REQUIRED"));
  return;
}

resolve(result);

        }

      );

    });

  }

  function notify(type) {

    for (const listener of [...listeners]) {

      try {
        listener(type);
      } catch (err) {
        console.error(
          "[GROUP CHAT UI]",
          err.name
        );
      }

    }

  }

  function cancelRefresh() {

    if (refreshTimer !== null) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }

  }

  function scheduleRefresh() {

    cancelRefresh();

    refreshTimer = setTimeout(() => {

      refreshTimer = null;

      if (transport.connected) {
        notify("changed");
      }

    }, 250);

  }

  async function list() {

    try {
const result = await request("list");

const expectedUid =
  typeof auth !== "undefined"
    ? auth.uid
    : null;

if (
  terminated ||
  typeof result.accountUid !== "string" ||
  !result.accountUid ||
  result.accountUid !== expectedUid
) {

  accountUid = null;
  enabled = false;
  terminated = true;
  generation++;

  notify("identity-lost");

  throw error("AUTH_REQUIRED");

}

accountUid = result.accountUid;
enabled = true;

return result;

    } catch (err) {

      if (
        err.message === "GROUP_DISABLED" ||
        err.message === "AUTH_REQUIRED" ||
        err.message === "SESSION_EXPIRED"
      ) {
        enabled = false;
      }

      throw err;

    }

  }

  transport.on(CHANGED_EVENT, scheduleRefresh);

  transport.on("connect", () => {

    generation++;

    enabled = false;
accountUid = null;

    cancelRefresh();

    notify("connected");

  });

  transport.on("disconnect", () => {

    generation++;

    enabled = false;
accountUid = null;

    cancelRefresh();

    notify("disconnected");

  });


transport.on("force-logout", revokeIdentity);

  function subscribe(listener) {

    if (typeof listener !== "function") {
      throw error("GROUP_INVALID_LISTENER");
    }

    listeners.add(listener);

    return () => listeners.delete(listener);

  }

  window.LSPGroupChat = Object.freeze({

    version: "1.0",

    isConnected() {
      return transport.connected === true;
    },

    isEnabled() {
      return enabled;
    },


getAccountUid() {

  return enabled && !terminated
    ? accountUid
    : null;

},


    subscribe,

    list,

    view(id) {
      return request("view", { id });
    },

    friends(id = null) {
      return request("friends", { id });
    },

    create(name, uids) {
      return request("create", {
        name,
        uids
      });
    },

    invite(id, uids) {
      return request("invite", {
        id,
        uids
      });
    },

    propose(id, uids) { return request("propose", {id,uids}); },
    approve(id, requestId) { return request("approve", {id,requestId}); },
    reject(id, requestId) { return request("reject", {id,requestId}); },
    withdraw(id, requestId) { return request("withdraw", {id,requestId}); },
    groupPhoto(id, url) { return request("groupPhoto", {id,url}); },

    accept(id) {
      return request("accept", { id });
    },

    decline(id) {
      return request("decline", { id });
    },

    leave(id) {
      return request("leave", { id });
    },

    remove(id, uid) {
      return request("remove", {
        id,
        uid
      });
    },

    createMessageId() {

      if (
        typeof window.crypto?.randomUUID
          !== "function"
      ) {
        throw error("GROUP_CRYPTO_UNAVAILABLE");
      }

      return window.crypto.randomUUID();

    },

recallMessage(id,seq) {
  if(!Number.isSafeInteger(seq) || seq<1)return Promise.reject(error("INVALID_PAYLOAD"));
  return request("recallMessage",{id,seq});
},
deleteMessage(id,seq) {
  if(!Number.isSafeInteger(seq) || seq<1)return Promise.reject(error("INVALID_PAYLOAD"));
  return request("deleteMessage",{id,seq});
},
sendMedia(id,text,clientId,baseSeq,kind,url,replyTo) {
  if (!Number.isSafeInteger(baseSeq) || baseSeq<1) {
    return Promise.reject(error("MESSAGE_SEQUENCE_INVALID"));
  }

  if (replyTo !== undefined &&
      (!Number.isSafeInteger(replyTo) || replyTo < 1)) {
    return Promise.reject(error("INVALID_PAYLOAD"));
  }

  return request("sendMedia",{
    id,text,clientId,baseSeq,kind,url,
    ...(replyTo !== undefined ? {replyTo} : {})
  });
},

send(id, text, clientId, baseSeq, replyTo) {

  if (
    !Number.isSafeInteger(baseSeq) ||
    baseSeq < 1
  ) {
    return Promise.reject(
      error("MESSAGE_SEQUENCE_INVALID")
    );
  }

  if (replyTo !== undefined &&
      (!Number.isSafeInteger(replyTo) || replyTo < 1)) {
    return Promise.reject(error("INVALID_PAYLOAD"));
  }

  return request("send", {
    id,
    text,
    clientId,
    baseSeq,
    ...(replyTo !== undefined ? {replyTo} : {})
  });

}

  });

})();