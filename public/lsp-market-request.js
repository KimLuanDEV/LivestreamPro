/* ==========================================
   LSP MARKET REQUEST V1.1C.2
   CLIENT IDEMPOTENCY PROTECTION
========================================== */

(() => {

  const busy = new Set();

  window.lspMarketPost = async function(
    url,
    uid,
    payload
  ) {

    if (
      typeof uid !== "string" ||
      !uid
    ) {
      throw new Error(
        "MARKET_SIGN_IN_REQUIRED"
      );
    }

    const key =
      "lsp.market.pending.v1:" +
      encodeURIComponent(uid) +
      ":" +
      url;

    if (busy.has(key)) {
      throw new Error("MARKET_REQUEST_BUSY");
    }

    busy.add(key);

    const send = async () => {

      const body = JSON.stringify(payload);

      const bytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(body)
      );

      const hash = Array.from(
        new Uint8Array(bytes)
      )
        .map(n =>
          n.toString(16).padStart(2, "0")
        )
        .join("");

      const raw =
        localStorage.getItem(key);

      let pending;

      if (raw !== null) {

        pending = JSON.parse(raw);

        if (
          !pending ||
          typeof pending.id !== "string" ||
          pending.hash !== hash
        ) {
          throw new Error(
            "MARKET_PENDING_REQUIRES_REVIEW"
          );
        }

      } else {

        pending = {
          id: Date.now() + "." +
            crypto.randomUUID(),
          hash
        };

        localStorage.setItem(
          key,
          JSON.stringify(pending)
        );
      }

      const current = JSON.parse(
        localStorage.getItem("user_profile")
      );

      if (current?.uid !== uid) {
        throw new Error(
          "MARKET_ACCOUNT_CHANGED"
        );
      }

      const response = await fetch(url, {

        method: "POST",

        credentials: "same-origin",

        headers: {
          "Content-Type": "application/json",
          "x-uid": uid,
          "x-market-actor": uid,
          "x-market-request-id": pending.id
        },

        body
      });

      const data = await response.json();

      if (
        data?.marketRequestId === pending.id &&
        (
          (
            response.ok &&
            data.ok === true &&
            data.marketCommitted === true
          ) ||
          (
            response.status < 500 &&
            data.ok !== true &&
            data.marketCommitted === false
          )
        )
      ) {

        const saved = JSON.parse(
          localStorage.getItem(key)
        );

        if (saved?.id === pending.id) {
          localStorage.removeItem(key);
        }

        return data;
      }

      throw new Error(
        "MARKET_RESULT_UNCERTAIN"
      );
    };

    try {

      if (navigator.locks?.request) {

        return await navigator.locks.request(
          key,
          { ifAvailable: true },
          lock => {

            if (!lock) {
              throw new Error(
                "MARKET_REQUEST_BUSY"
              );
            }

            return send();
          }
        );
      }

      return await send();

    } finally {

      busy.delete(key);

    }
  };

})();