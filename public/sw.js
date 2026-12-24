/* ==========================================
   LIVESTREAM PRO
   SECURE PUSH SERVICE WORKER V3.0
========================================== */

self.addEventListener("install", event => {

  event.waitUntil(self.skipWaiting());

});

self.addEventListener("activate", event => {

  event.waitUntil(self.clients.claim());

});


/* ==========================================
   VERIFY CURRENT ACCOUNT
========================================== */

async function getCurrentPushAccount() {

  try {

    const response = await fetch(
      "/api/push-current-account",
      {
        method: "GET",
        credentials: "include",
        cache: "no-store"
      }
    );

    if (!response.ok) return null;

    const result = await response.json();

    if (!result.ok || !result.uid) return null;

    return String(result.uid);

  } catch (error) {

    return null;

  }

}


/* ==========================================
   SECURE PUSH NOTIFICATION
========================================== */

self.addEventListener("push", event => {

  event.waitUntil((async () => {

    if (!event.data) return;

    let data;

    try {

      data = event.data.json();

    } catch {

      return;

    }

    const targetUid = String(
      data.targetUid || ""
    );

    // Reject notifications without account identity
    if (!targetUid) return;

    const currentUid =
      await getCurrentPushAccount();

    // Reject notifications from previous accounts
    if (
      !currentUid ||
      currentUid !== targetUid
    ) {

      console.log(
        "[PUSH] Account mismatch - ignored"
      );

      return;

    }

/* ==========================================
   ANTI-DUPLICATE NOTIFICATION V3.0
========================================== */

const title =
  data.title || "Livestream Pro";

const msgId =
  data.data?.msgId || null;

const fromUid =
  data.data?.fromUid || null;

const notificationTag =
  msgId
    ? `lsp-chat-${targetUid}-${fromUid}-${msgId}`
    : data.tag
      ? `lsp-${targetUid}-${data.tag}`
      : null;

const options = {

  body: data.body || "",

  icon: "/icons/icon-192.png",

  badge: "/icons/icon-192.png",

  renotify: false,

  ...(notificationTag
    ? { tag: notificationTag }
    : {}),

  data: {

    targetUid,

    msgId,

    url: data.url || "/messages.html",

    type: data.data?.type || null,

    fromUid

  }

};

await self.registration.showNotification(
  title,
  options
);

  })());

});


/* ==========================================
   SECURE NOTIFICATION CLICK
========================================== */


/* ===== V1.8 GROUP NAVIGATION ACK ===== */


function requestGroupNavigationAck(
  client,
  groupId,
  targetUid
) {

  return new Promise(resolve => {

    let channel;

    try {

      channel = new MessageChannel();

    } catch {

      resolve(false);

      return;

    }

    let settled = false;

    let verifying = false;

    let timer = null;

    function finish(committed) {

      if (settled) return;

      settled = true;

      if (timer !== null) {
        clearTimeout(timer);
      }

      channel.port1.onmessage = null;
      channel.port1.close();

      resolve(committed === true);

    }

    channel.port1.onmessage = async event => {

      if (settled || verifying) return;

      const data = event.data;

      if (
        data?.type !== "open-group-ack" ||
        data?.groupId !== groupId ||
        data?.targetUid !== targetUid ||
        data?.accepted !== true
      ) {

        finish(false);

        return;

      }

      verifying = true;

      try {

        const verifiedUid =
          await getCurrentPushAccount();

        if (settled) return;

        if (
          !verifiedUid ||
          verifiedUid !== targetUid
        ) {

          finish(false);

          return;

        }

        channel.port1.postMessage({

          type: "open-group-commit",
          groupId,
          targetUid

        });

        finish(true);

      } catch {

        finish(false);

      }

    };

    timer = setTimeout(
      () => finish(false),
      1000
    );

    try {

      client.postMessage(
        {
          type: "open-group-prepare",
          groupId,
          targetUid
        },
        [channel.port2]
      );

    } catch {

      channel.port2.close();

      finish(false);

    }

  });

}


/* ===== END V1.8 GROUP NAVIGATION ACK ===== */


self.addEventListener(
  "notificationclick",
  event => {

    event.notification.close();

    event.waitUntil((async () => {

      const {
        targetUid,
        url,
        type,
        fromUid
      } = event.notification.data || {};

      const currentUid =
        await getCurrentPushAccount();

      // Prevent opening notifications of old accounts
      if (
        !currentUid ||
        currentUid !== targetUid
      ) {
        return;
      }

      const clientList =
        await self.clients.matchAll({

          type: "window",

          includeUncontrolled: true

        });

      if (type === "chat" && fromUid) {

        for (const client of clientList) {

          if (client.url.includes("/messages")) {

            await client.focus();

            client.postMessage({

              type: "open-chat",

              fromUid

            });

            return;

          }

        }

        return self.clients.openWindow(
          `/messages.html?openChat=${encodeURIComponent(fromUid)}`
        );

      }

    /* ===== V1.8 GROUP NOTIFICATION NAVIGATION ===== */

    if (type === "group-chat") {

      let destination;

      try {

        destination = new URL(
          url,
          self.location.origin
        );

      } catch {

        return;

      }

      if (
        destination.origin !== self.location.origin ||
        destination.pathname !== "/messages.html"
      ) return;

      const groupIds =
        destination.searchParams.getAll("openGroup");

      if (groupIds.length !== 1) return;

      const groupId = groupIds[0];

      const validGroupId =
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

      if (!validGroupId.test(groupId)) return;

      const groupUrl =
        "/messages.html?openGroup=" +
        encodeURIComponent(groupId) +
        "&pushAccount=" +
        encodeURIComponent(currentUid);

      for (const client of clientList) {

        let clientUrl;

        try {

          clientUrl = new URL(client.url);

        } catch {

          continue;

        }

        if (
          clientUrl.origin !== self.location.origin ||
          clientUrl.pathname !== "/messages.html"
        ) continue;

        let focused = false;

        try {

          await client.focus();

          focused = true;

        } catch {

          // Client may have closed or lost focus permission.

        }

        if (!focused) continue;

        const committed =
          await requestGroupNavigationAck(
            client,
            groupId,
            currentUid
          );

        if (committed) return;

        /* V1.8 LEGACY CONTROLLER FALLBACK */

        const verifiedUid =
          await getCurrentPushAccount();

        if (
          !verifiedUid ||
          verifiedUid !== currentUid
        ) return;

        return self.clients.openWindow(
          groupUrl
        );

      }

      /* V1.8 COLD CLIENT ACCOUNT REVALIDATION */

      const verifiedUid =
        await getCurrentPushAccount();

      if (
        !verifiedUid ||
        verifiedUid !== currentUid
      ) return;

      return self.clients.openWindow(groupUrl);

    }

    /* ===== END V1.8 GROUP NOTIFICATION NAVIGATION ===== */



      const destination = new URL(
        url || "/messages.html",
        self.location.origin
      );

      if (
        destination.origin !==
        self.location.origin
      ) {
        return;
      }

      return self.clients.openWindow(
        destination.href
      );

    })());

  }
);