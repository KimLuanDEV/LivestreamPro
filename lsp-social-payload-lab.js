const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync(
  process.argv[2] || "server.js",
  "utf8"
);

const extract = name => {

  const start = source.indexOf(
    "function " + name + "("
  );

  assert.ok(start >= 0, name + " missing");

  const end = source.indexOf("\n}", start);

  assert.ok(end >= 0);

  return source.slice(start, end + 2);

};

const start = source.indexOf(
  "const LSP_SOCIAL_SCHEMA ="
);

const packetProtection = source.indexOf(
  "/* INSTALL SOCKET PACKET PROTECTION */",
  start
);

const packetCodes = source.indexOf(
  "const LSP_SOCKET_PACKET_CODES =",
  start
);

const end =
  packetCodes > start && packetCodes < packetProtection
    ? packetCodes
    : packetProtection;

assert.ok(start >= 0 && end > start);

const ctx = vm.createContext({

  console: { error() {} },

  lspSocialRestoreCommitted() {}

});

vm.runInContext(

  extract("lspIsSocketObjectPayload") + "\n" +
  extract("lspMarketInputInt") + "\n" +
  source.slice(start, end),

  ctx

);


const valid = {

  postId: "p_1",
  uid: "Test01",
  index: 0,
  commentIndex: 0,
  replyId: "r_1",
  childId: "c_1",
  text: "Hello",
  name: "Test",
  avatar: "/icons/icon-192.png",
  images: ["https://cdn.example.com/a.webp"],
  video: "",
  fromUid: "Test01",
  toUid: "Test02",
  giftId: "rose",
  coin: 10

};


let total = 0;
let passed = 0;

function check(name, test) {

  total++;

  return Promise.resolve()
    .then(test)
    .then(() => {

      passed++;
      console.log("[PASS]", name);

    }, err => {

      console.error(
        "[FAIL]",
        name,
        err.message
      );

      process.exitCode = 1;

    });

}


function harness(
  event,
  handler,
  authenticated = true
) {

  const calls = [];

  const socket = {

    data: {
      uid: "Test01",
      authenticated
    },

    on(name, fn) {
      this.receive = fn;
    },

    emit(name, data) {
      calls.push({ name, data });
    }

  };

  ctx.lspSocialOn(
    socket,
    event,
    handler
  );

  return { socket, calls };

}


(async () => {

  const schema = vm.runInContext(
    "Object.keys(LSP_SOCIAL_SCHEMA)",
    ctx
  );


  /* VALID EVENTS */

  for (const event of schema) {

    await check(
      "VALID_" + event,
      async () => {

        let ran = 0;

        const { socket, calls } =
          harness(event, () => ran++);

        await socket.receive(

(
  event === "lp-request-feed" ||
  event === "lp-request-my-posts"
)
  ? undefined
  : valid

        );

        assert.equal(ran, 1);
        assert.equal(calls.length, 0);

        assert.ok(

          source.includes(
            'lspSocialOn(socket, "' +
            event + '",'
          )

        );

      }
    );

  }


  /* INVALID PAYLOAD TESTS */

const invalid = [

  [
    "lp-request-feed",
    { ...valid }
  ],

  [
    "lp-request-my-posts",
    { ...valid }
  ],

    [
      "lp-reply",
      { ...valid, text: 123 }
    ],

    [
      "lp-comment",
      { ...valid, text: {} }
    ],

    [
      "lp-reply-child",
      { ...valid, text: [] }
    ],

    [
      "lp-comment",
      { ...valid, text: "  " }
    ],

    [
      "lp-like-comment",
      { ...valid, index: -1 }
    ],

    [
      "lp-delete-comment",
      { ...valid, index: 1.5 }
    ],

    [
      "lp-like-reply",
      { ...valid, commentIndex: "0" }
    ],

    [
      "lp-delete-reply-child",
      { ...valid, childId: {} }
    ],

    [
      "lp-post",
      { ...valid, images: [{}] }
    ],

    [
      "lp-edit-post",
      { ...valid, images: ["javascript:bad"] }
    ],

    [
      "lp-post",
      { ...valid, video: [] }
    ],

    [
      "lp-gift-post",
      { ...valid, coin: -10 }
    ],

    [
      "lp-gift-post",
      { ...valid, coin: 1.5 }
    ],

    [
      "lp-gift-post",
      { ...valid, fromUid: "Test02" }
    ],

    [
      "lp-like",
      { ...valid, uid: "Test02" }
    ],

    ["lp-like", null],

    ["lp-post", []]

  ];


  for (
    const [i, [event, body]]
      of invalid.entries()
  ) {

    await check(

      "REJECT_" + (i + 1) + "_" + event,

      async () => {

        let ran = 0;

        const { socket, calls } =
          harness(event, () => ran++);

        await socket.receive(body);

        assert.equal(ran, 0);

        assert.equal(calls.length, 1);

        assert.equal(
          calls[0].data.ok,
          false
        );

      }

    );

  }


  /* AUTHENTICATION TEST */

  await check("AUTH_REQUIRED", async () => {

    const { socket, calls } = harness(

      "lp-post",
      () => assert.fail(),
      false

    );

    await socket.receive(valid);

    assert.equal(
      calls[0].data.error,
      "AUTH_REQUIRED"
    );

  });


  /* EXCEPTION PROTECTION */

  for (const [name, handler] of [

    [
      "SYNC_EXCEPTION",

      () => {
        throw new Error("test");
      }
    ],

    [
      "ASYNC_REJECTION",

      async () => {
        throw new Error("test");
      }
    ]

  ]) {

    await check(name, async () => {

      const { socket, calls } =
        harness("lp-like", handler);

      await socket.receive(valid);

      assert.equal(

        calls[0].data.error,

        "SOCIAL_ACTION_UNCONFIRMED"

      );

    });

  }


  /* ACKNOWLEDGEMENT ERROR TEST */

  await check("ACK_ERROR", async () => {

    const { socket, calls } = harness(

      "lp-like",
      () => assert.fail()

    );

    let ack;

    await socket.receive(
      null,
      value => ack = value
    );

    assert.equal(ack.ok, false);

    assert.equal(calls.length, 0);

  });


  console.log(
    "TOTAL=" + passed + "/" + total
  );

})().catch(err => {

  console.error(err);
  process.exitCode = 1;

});