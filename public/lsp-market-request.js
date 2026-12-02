"use strict";

/* ==========================================
   MARKET PERSISTENT REQUEST ID V1.0
========================================== */

window.lspMarketRequest = async function (
  url,
  options,
  adminActorUid = null
) {

  function failure(error) {

    return new Response(

      JSON.stringify({

        ok: false,

        error,

        message: "Please retry the same operation."

      }),

      {

        status: 503,

        headers: {

          "Content-Type": "application/json"

        }

      }

    );

  }

  try {

    const me = JSON.parse(

      localStorage.getItem("user_profile") || "{}"

    );

    const adminRequest =
  url.startsWith("/api/admin/market/");

const uid = adminRequest
  ? adminActorUid
  : me.uid;

    if (

      !uid ||

      !crypto.randomUUID ||

      !crypto.subtle ||

      !navigator.locks

    ) {

      return failure("SECURE_REQUEST_UNAVAILABLE");

    }

    const payload = JSON.parse(options.body);

    const scope =

      "lsp-market-pending-v1:" +

      encodeURIComponent(uid) +

      ":" + url;

    return await navigator.locks.request(

      scope,

      { ifAvailable: true },

      async lock => {

        if (!lock) {

          return failure("MARKET_REQUEST_BUSY");

        }

        const bytes = new TextEncoder().encode(

          JSON.stringify([uid, url, payload])

        );

        const digest = await crypto.subtle.digest(
          "SHA-256",
          bytes
        );

        const hash = Array.from(

          new Uint8Array(digest),

          byte => byte.toString(16).padStart(2, "0")

        ).join("");

        const existing = JSON.parse(

          localStorage.getItem(scope) || "null"

        );

        if (

          existing &&

          existing.hash !== hash

        ) {

          return failure(

            "PREVIOUS_MARKET_REQUEST_UNRESOLVED"

          );

        }

        const pending = existing || {

          hash,

          requestId: crypto.randomUUID()

        };

        localStorage.setItem(

          scope,

          JSON.stringify(pending)

        );

        const headers = new Headers(
          options.headers || {}
        );

        headers.set("Content-Type", "application/json");
        if (adminRequest) {

  headers.delete("x-uid");

} else {

  headers.set("x-uid", uid);

}
        headers.set("x-lsp-market-runtime", "sql-v1");

        const response = await fetch(url, {

          ...options,

          method: "POST",

          headers,

          credentials: "same-origin",

          signal: AbortSignal.timeout(20000),

          body: JSON.stringify({

            ...payload,

            expectedActorUid: uid,

            requestId: pending.requestId

          })

        });

        const data = await response.clone()
          .json()
          .catch(() => null);

        if (

          (
            response.ok &&
            data?.ok === true &&
            data.requestId === pending.requestId
          ) ||

          (
            data?.ok === false &&
            data.retryWithSameRequestId === false
          )

        ) {

          localStorage.removeItem(scope);

        }

        return response;

      }

    );

  } catch {

    // Preserve request ID if the network
    // disconnects before confirmation.

    return failure("MARKET_REQUEST_UNCONFIRMED");

  }

};