/* LSP ADMIN FINANCIAL CLIENT V1 */

window.LSPAdminFinancial = (() => {
  "use strict";

  const KEY = "lsp_admin_financial_pending_v1";
  const TTL = 7 * 86400000;


  async function getAuthenticatedActor() {
  const res = await fetch("/api/admin/auth/status", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000)
  });

  const data = await res.json();

  if (
    !res.ok ||
    data?.ok !== true ||
    data?.authenticated !== true ||
    typeof data.actorUid !== "string" ||
    !data.actorUid ||
    data.actorUid.length > 128
  ) {
    throw new Error("ADMIN_AUTH_REQUIRED");
  }

  return data.actorUid;
}


  async function submit(operation, payload) {
    if (
      !["deposit", "topup", "withdraw"].includes(operation)
    ) {
      throw new Error("INVALID_OPERATION");
    }

    const uid = operation === "deposit"
      ? payload.username
      : payload.targetUid;

    const amount = payload.amount;
    const note = payload.note ?? "";

    if (
      typeof uid !== "string" ||
      !uid ||
      uid.length > 128 ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > 1000000000 ||
      typeof note !== "string" ||
      new TextEncoder().encode(note).length > 2048
    ) {
      throw new Error("INVALID_TRANSACTION");
    }

    if (
      !window.isSecureContext ||
      !navigator.locks ||
      typeof crypto.randomUUID !== "function"
    ) {
      throw new Error("SECURE_BROWSER_REQUIRED");
    }

    return navigator.locks.request(
      KEY,
      { mode: "exclusive", ifAvailable: true },
      async lock => {
        if (!lock) {
          throw new Error("TRANSACTION_BUSY");
        }

const actorUid = await getAuthenticatedActor();

const fingerprint = JSON.stringify([
  actorUid, operation, uid, amount, note
]);
        const raw = localStorage.getItem(KEY);

        let pending;

        if (raw !== null) {
          pending = JSON.parse(raw);

          if (
            !pending ||
pending.version !== 2 ||
pending.actorUid !== actorUid ||
            typeof pending.fingerprint !== "string" ||
            typeof pending.requestId !== "string" ||
            !/^\d{13}\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
              pending.requestId
            )
          ) {
            throw new Error("INVALID_PENDING_RECORD");
          }

          const issuedAt = Number(
            pending.requestId.slice(0, 13)
          );

          if (
            Date.now() - issuedAt >= TTL ||
            issuedAt > Date.now() + 300000
          ) {
            throw new Error("PENDING_REQUEST_EXPIRED");
          }

          if (pending.fingerprint !== fingerprint) {
            throw new Error(
              "PREVIOUS_TRANSACTION_UNRESOLVED"
            );
          }

        } else {
pending = {
  version: 2,
  actorUid,
  fingerprint,
            requestId:
              Date.now() + "." + crypto.randomUUID()
          };

          localStorage.setItem(
            KEY,
            JSON.stringify(pending)
          );
        }

        const controller = new AbortController();

        const timer = setTimeout(
          () => controller.abort(),
          15000
        );

        try {
          const res = await fetch(
            "/api/admin/" + operation,
            {
              method: "POST",
              credentials: "same-origin",
              cache: "no-store",
              redirect: "error",
              signal: controller.signal,
              headers: {
                "Content-Type": "application/json"
              },
body: JSON.stringify({
  ...payload,
  expectedActorUid: actorUid,
  requestId: pending.requestId
})
            }
          );

const data = await res.json();

/* LSP ADMIN FINANCIAL DEFINITIVE ACK V1 */

const identityMatched =
  res.ok &&
  data?.requestId === pending.requestId &&
  data?.uid === uid &&
  data?.actorUid === actorUid;

const committed =
  identityMatched &&
  data.ok === true &&
  data.committed === true;

const rejected =
  identityMatched &&
  data.ok === false &&
  data.committed === false &&
  data.rejected === true &&
  data.final === true &&
  typeof data.error === "string";

if (!committed && !rejected) {
  throw new Error(
    data?.error || "TRANSACTION_UNCONFIRMED"
  );
}

const current = JSON.parse(
  localStorage.getItem(KEY) || "null"
);

if (
  current?.requestId !== pending.requestId ||
  current?.actorUid !== actorUid ||
  current?.fingerprint !== fingerprint
) {
  throw new Error("PENDING_RECORD_CHANGED");
}

localStorage.removeItem(KEY);

if (rejected) {
  const error = new Error(data.error);
  error.definitive = true;
  throw error;
}

return data;

        } finally {
          clearTimeout(timer);
        }
      }
    );
  }

function errorMessage(error) {
  const code = error?.message || "UNKNOWN_ERROR";

  const messages = {
    USER_NOT_FOUND: "Không tìm thấy tài khoản.",
    INVALID_BALANCE: "Số dư tài khoản không hợp lệ.",
    INSUFFICIENT_BALANCE: "Số dư không đủ.",
    INVALID_TRANSACTION: "Giao dịch không hợp lệ."
  };

  if (error?.definitive === true) {
    return (
      "Giao dịch đã bị từ chối. " +
      (messages[code] || code) +
      " Không có thay đổi số dư."
    );
  }

  return (
    "Giao dịch chưa được xác nhận: " +
    code +
    ". Không tạo giao dịch mới khi giao dịch cũ chưa được đối soát."
  );
}

  return Object.freeze({
    submit,
    errorMessage
  });

})();