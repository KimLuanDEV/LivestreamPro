
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  process.argv[2] || "public/social.js",
  "utf8"
);

const a = source.indexOf(
  "/* LSP V1.2C2 - PERSISTENT SOCIAL GIFT */"
);

const b = source.indexOf(
  "/* LSP V1.2C2 - END PERSISTENT SOCIAL GIFT */",
  a
);

assert.ok(a >= 0 && b > a);

const engine = source.slice(a, b);

function harness(
  map = new Map(),
  uid = "buyer"
) {

  let sent = [];
  let cb;
  let failWrite = false;
  let failClear = false;
  let refreshes = 0;

  const button = {};

  map.set(
    "user_profile",
    JSON.stringify({ uid })
  );

  const c = vm.createContext({

    auth: { uid },
    crypto,
    Date,

    POST_GIFTS: [
      { id: "rose", coin: 10 }
    ],

    giftSendPending: false,
    giftPostId: "p1",
    giftPostOwner: "seller",

    document: {
      getElementById: () => button
    },

    window: {
      confirm: () => true
    },

    localStorage: {

      get length() {
        return map.size;
      },

      key: i =>
        [...map.keys()][i] ?? null,

      getItem: k =>
        map.get(k) ?? null,

      setItem(k, v) {

        if (failWrite) {
          throw Error("storage");
        }

        map.set(k, v);
      },

      removeItem(k) {

        if (failClear) {
          throw Error("storage");
        }

        map.delete(k);
      }
    },

    socket: {

      connected: true,

      timeout() {
        return this;
      },

      emit(event, body, ack) {

        assert.equal(
          event,
          "lp-gift-post"
        );

        assert.equal(
          map.get(c.lspGiftKey(body)),
          JSON.stringify(body)
        );

        sent.push(body);

        cb = ack;
      }
    },

    updateGiftSelection() {},

    showToast() {},

    closeGift() {},

    requestSocialFeed() {
      refreshes++;
    }
  });

  vm.runInContext(engine, c);

  return {

    c,
    map,
    sent,
    button,

    send: () =>
      c.sendGift("rose", 10),

    retry: () =>
      c.lspGiftRetry(),

    pending: () =>
      c.lspGiftReadPending(uid),

    ack: (value, err = null) =>
      cb(err, value),

    success: (body = sent.at(-1)) => ({

      ok: true,

      requestId: body.requestId,

      receipt: {

        postId: body.postId,

        toUid: body.toUid,

        giftId: body.giftId,

        cost: body.coin,

        ts: Date.now()
      }
    }),

    failWrite: () =>
      failWrite = true,

    failClear: () =>
      failClear = true,

    refreshes: () =>
      refreshes
  };
}

let total = 0;
let pass = 0;

function test(name, fn) {

  total++;

  try {

    fn();

    pass++;

    console.log("[PASS]", name);

  } catch (e) {

    process.exitCode = 1;

    console.error(
      "[FAIL]",
      name,
      e.message
    );
  }
}

test("PERSIST_BEFORE_EMIT", () => {

  const h = harness();

  h.send();

  assert.equal(h.sent.length, 1);

  assert.equal(h.pending().length, 1);
});

test("ACK_SUCCESS_CLEARS_AND_REFRESHES", () => {

  const h = harness();

  h.send();

  h.ack(h.success());

  assert.equal(h.pending().length, 0);

  assert.equal(h.refreshes(), 1);
});

test("DOUBLE_CLICK_BLOCKED", () => {

  const h = harness();

  h.send();

  h.send();

  assert.equal(h.sent.length, 1);
});

test("TIMEOUT_REUSES_ID", () => {

  const h = harness();

  h.send();

  h.ack(null, Error("timeout"));

  h.send();

  assert.equal(h.sent.length, 1);

  h.retry();

  assert.equal(
    h.sent[0].requestId,
    h.sent[1].requestId
  );
});

test("RELOAD_REUSES_ID", () => {

  const h = harness();

  h.send();

  const other = harness(h.map);

  assert.equal(other.sent.length, 0);

  other.retry();

  assert.equal(
    other.sent[0].requestId,
    h.sent[0].requestId
  );

  other.ack(other.success());

  assert.equal(
    other.pending().length,
    0
  );
});

test("WRONG_RECEIPT_RETAINS", () => {

  const h = harness();

  h.send();

  const r = h.success();

  r.receipt.cost = 20;

  h.ack(r);

  assert.equal(h.pending().length, 1);
});

test("WRONG_REQUEST_ID_RETAINS", () => {

  const h = harness();

  h.send();

  h.ack({

    ...h.success(),

    requestId: "wrong"
  });

  assert.equal(h.pending().length, 1);
});

test("DEFINITIVE_REJECTION_CLEARS", () => {

  const h = harness();

  h.send();

  h.ack({

    ok: false,

    requestId: h.sent[0].requestId,

    definitive: true,

    error: "NOT_ENOUGH_COIN"
  });

  assert.equal(h.pending().length, 0);
});

for (const error of [

  "REQUEST_EXPIRED",
  "REQUEST_CONFLICT",
  "INVALID_ACCOUNT",
  "AUTH_REQUIRED",
  "SOCIAL_ACTION_UNCONFIRMED"

]) {

  test("RETAIN_" + error, () => {

    const h = harness();

    h.send();

    h.ack({

      ok: false,

      requestId: h.sent[0].requestId,

      definitive: true,

      error
    });

    assert.equal(
      h.pending().length,
      1
    );
  });
}

test("ACCOUNT_SWITCH_ISOLATION", () => {

  const h = harness();

  h.send();

  const other = harness(h.map, "other");

  other.retry();

  assert.equal(other.sent.length, 0);

  h.ack(h.success());

  assert.equal(h.pending().length, 1);
});

test("STORAGE_FAILURE_NO_SEND", () => {

  const h = harness();

  h.failWrite();

  h.send();

  assert.equal(h.sent.length, 0);
});

test("CLEAR_FAILURE_RETAINS", () => {

  const h = harness();

  h.send();

  h.failClear();

  h.ack(h.success());

  assert.equal(h.pending().length, 1);
});

test("OFFLINE_NO_SEND", () => {

  const h = harness();

  h.c.socket.connected = false;

  h.send();

  assert.equal(h.sent.length, 0);
});

test("MULTIPLE_PENDING_NO_OVERWRITE", () => {

  const h = harness();

  h.send();

  const second = {

    ...h.sent[0],

    requestId:
      Date.now() +
      ":" +
      crypto.randomUUID()
  };

  h.c.lspGiftPersist(second);

  assert.equal(h.pending().length, 2);

  h.ack(h.success());

  assert.equal(h.pending().length, 1);

  assert.equal(
    h.pending()[0].requestId,
    second.requestId
  );
});

console.log(
  "TOTAL=" + pass + "/" + total
);
