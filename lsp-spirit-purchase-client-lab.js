
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

/* ==========================================
   V1.6C CLIENT LAB - HTML PATH RESOLUTION
========================================== */

const htmlPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(
      __dirname,
      "public",
      "game-spirit-beast.html"
    );

assert.ok(
  fs.existsSync(htmlPath),
  "SPIRIT_HTML_NOT_FOUND: " + htmlPath
);

console.log(
  "[LSP SPIRIT CLIENT LAB] HTML:",
  htmlPath
);

const html = fs.readFileSync(
  htmlPath,
  "utf8"
).replace(/\r\n/g, "\n");


function section(a, b) {

  const i = html.indexOf(a);

  const j = html.indexOf(
    b,
    i + a.length
  );

  assert.ok(
    i >= 0 && j > i,
    "CLIENT_ANCHOR_MISSING"
  );

  return html.slice(i, j);

}


const source = section(

  "async function request(url, data) {",

  "function applyState(result)"

) + "\n" + section(

  "async function executeSpiritAction(scope, id, action)",

  "function makeCard(pet)"

);


const data = new Map();

const A = "a".repeat(64);
const B = "b".repeat(64);

const kind = {
  name: "Azure Dragon",
  price: 10000
};

let calls;
let dialog;
let errors;
let ctx;
let reply;
let storageFail;
let passed = 0;


/* LOCAL STORAGE SIMULATION */

const localStorage = {

  get length() {
    return data.size;
  },

  key(i) {
    return [...data.keys()][i] || null;
  },

  getItem(k) {
    return data.get(k) ?? null;
  },

  setItem(k, v) {

    if (storageFail) {
      throw Error("STORAGE_BLOCKED");
    }

    data.set(k, v);

  },

  removeItem(k) {
    data.delete(k);
  }

};


function success(body) {

  return {

    ok: true,

    purchaseScope: body.purchaseScope,

    purchaseReceipt: {
      requestId: body.requestId,
      type: body.type
    }

  };

}


function boot(scope = A) {

  ctx = vm.createContext({

    crypto,

    localStorage,

    busy: false,

    gameState: {
      purchaseScope: scope
    },

    formatNum: n => String(n),

    openDialog: (title, message, action) => {

      dialog = { message, action };

    },

    showError: e => errors.push(e.message),

    applyState: state => {

      ctx.gameState = state;

    },

    fetch: async (url, options) => {

      const body = JSON.parse(options.body);

      calls.push(body);

      assert.equal(
        options.cache,
        "no-store"
      );

      const out = await reply(body);

      return {

        status: out.status || 200,

        ok: !out.status || out.status < 400,

        headers: {
          get: () => "application/json"
        },

        json: async () => out.result

      };

    }

  });

  vm.runInContext(source, ctx);

}


function reset() {

  data.clear();

  calls = [];
  errors = [];
  dialog = null;

  storageFail = false;

  reply = async body => ({
    result: success(body)
  });

  boot();

}


function confirm() {

  ctx.confirmSpiritPurchase("dragon", kind);

  assert.ok(dialog);

  return dialog.action();

}


async function test(name, fn) {

  await fn();

  passed++;

  console.log("[PASS]", name);

}


(async () => {

  await test("PERSIST_BEFORE_SEND_AND_CLEAR", async () => {

    reset();

    reply = async body => {

      assert.ok(
        data.has(
          "lsp.spirit.buy.v1:" +
          A + ":" +
          body.requestId
        )
      );

      return {
        result: success(body)
      };

    };

    await confirm();

    assert.equal(calls.length, 1);
    assert.equal(data.size, 0);

  });


  await test("NETWORK_LOSS_RELOAD_SAME_ID", async () => {

    reset();

    reply = async () => {
      throw Error("NETWORK_LOST");
    };

    await confirm();

    const id = calls[0].requestId;

    assert.equal(data.size, 1);

    boot();

    reply = async body => ({
      result: success(body)
    });

    ctx.confirmSpiritPurchase("dragon", kind);

    assert.ok(
      dialog.message.includes("unconfirmed")
    );

    await dialog.action();

    assert.equal(calls[1].requestId, id);
    assert.equal(data.size, 0);

  });


  await test("DEFINITIVE_REJECTION_REUSES_ID", async () => {

    reset();

    reply = async body => ({

      status: 400,

      result: {

        ok: false,

        purchaseOutcome: "rejected",

        requestId: body.requestId,

        purchaseScope: body.purchaseScope

      }

    });

    await confirm();

    const id = calls[0].requestId;

    assert.equal(data.size, 1);

    reply = async body => ({
      result: success(body)
    });

    await confirm();

    assert.equal(calls[1].requestId, id);
    assert.equal(data.size, 0);

  });


  await test("WRONG_RECEIPT_RETAINS", async () => {

    reset();

    reply = async body => ({

      result: {

        ...success(body),

        purchaseReceipt: {

          requestId: crypto.randomUUID(),

          type: body.type

        }

      }

    });

    await confirm();

    assert.equal(data.size, 1);

  });


  await test("ACCOUNT_CHANGE_NO_SEND", async () => {

    reset();

    ctx.confirmSpiritPurchase("dragon", kind);

    ctx.gameState = {
      purchaseScope: B
    };

    await dialog.action();

    assert.equal(calls.length, 0);
    assert.equal(data.size, 0);

  });


  await test("STORAGE_FAILURE_NO_SEND", async () => {

    reset();

    storageFail = true;

    await confirm();

    assert.equal(calls.length, 0);
    assert.ok(errors.length);

  });


  await test("ACCOUNT_PENDING_ISOLATION", async () => {

    reset();

    reply = async () => {
      throw Error("NETWORK_LOST");
    };

    await confirm();

    const id = calls[0].requestId;

    boot(B);

    reply = async body => ({
      result: success(body)
    });

    await confirm();

    assert.notEqual(calls[1].requestId, id);

    assert.equal(calls[1].purchaseScope, B);

    assert.equal(data.size, 1);

  });


  await test("CONFLICT_RETAINS_PENDING", async () => {

    reset();

    reply = async () => ({

      status: 409,

      result: {

        ok: false,

        error: "PURCHASE_REQUEST_CONFLICT"

      }

    });

    await confirm();

    assert.equal(data.size, 1);

  });



  /* ==========================================
   V1.6D CLIENT ACTION RECOVERY LAB
========================================== */

function actionSuccess(body) {

  return {

    result: {

      ok: true,

      purchaseScope: body.purchaseScope,

      actionReceipt: {

        requestId: body.requestId,

        petId: body.id,

        action: body.action,

        committedAt: Date.now()

      }

    }

  };

}


await test("ACTION_PERSIST_BEFORE_SEND", async () => {

  reset();

  reply = async body => {

    assert.equal(data.size, 1);

    assert.equal(

      JSON.parse([...data.values()][0]).requestId,

      body.requestId

    );

    return actionSuccess(body);

  };

  await ctx.executeSpiritAction(A, "p", "feed");

  assert.equal(calls.length, 1);

  assert.equal(data.size, 0);

});


await test("ACTION_NETWORK_LOSS_RELOAD", async () => {

  for (const action of ["feed", "release"]) {

    reset();

    reply = async () => {

      throw Error("NETWORK_LOST");

    };

    await ctx.executeSpiritAction(A, "p", action);

    assert.equal(data.size, 1);

    boot();

    reply = async body => actionSuccess(body);

    await ctx.executeSpiritAction(A, "p", action);

    assert.equal(

      calls[0].requestId,

      calls[1].requestId

    );

    assert.equal(data.size, 0);

  }

});


await test("ACTION_MISMATCH_RECEIPT_RETAINED", async () => {

  reset();

  reply = async body => {

    const out = actionSuccess(body);

    out.result.actionReceipt.petId = "other";

    return out;

  };

  await ctx.executeSpiritAction(A, "p", "clean");

  assert.equal(data.size, 1);

});


await test("ACTION_SCOPE_AND_STORAGE_GUARD", async () => {

  reset();

  await ctx.executeSpiritAction(B, "p", "release");

  storageFail = true;

  await ctx.executeSpiritAction(A, "p", "release");

  assert.equal(calls.length, 0);

  assert.equal(data.size, 0);

});


await test("ACTION_EXPLICIT_REJECTION_NEW_ID", async () => {

  reset();

  reply = async body => ({

    status: 400,

    result: {

      ok: false,

      actionOutcome: "rejected",

      purchaseScope: body.purchaseScope,

      requestId: body.requestId,

      petId: body.id,

      action: body.action

    }

  });

  await ctx.executeSpiritAction(A, "p", "rest");

  assert.equal(data.size, 0);

  reply = async body => actionSuccess(body);

  await ctx.executeSpiritAction(A, "p", "rest");

  assert.notEqual(

    calls[0].requestId,

    calls[1].requestId

  );

});


await test("ACTION_UNKNOWN_FAILURE_RETAINED", async () => {

  reset();

  for (const status of [409, 500, 503]) {

    reply = async () => ({

      status,

      result: {
        ok: false
      }

    });

    await ctx.executeSpiritAction(A, "p", "release");

    assert.equal(data.size, 1);

  }

  assert.equal(

    new Set(calls.map(x => x.requestId)).size,

    1

  );

});


await test("ACTION_ACCOUNT_ISOLATION", async () => {

  reset();

  reply = async () => {

    throw Error("NETWORK_LOST");

  };

  await ctx.executeSpiritAction(A, "p", "feed");

  boot(B);

  reply = async body => actionSuccess(body);

  await ctx.executeSpiritAction(B, "p", "feed");

  assert.notEqual(

    calls[0].requestId,

    calls[1].requestId

  );

  assert.equal(calls[1].purchaseScope, B);

  assert.equal(data.size, 1);

});


console.log(

  `[LSP SPIRIT V1.6D CLIENT LAB] ${passed}/15 PASS`

);

})().catch(error => {

  console.error(error);

  process.exitCode = 1;

});
