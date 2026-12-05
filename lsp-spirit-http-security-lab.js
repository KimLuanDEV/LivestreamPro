"use strict";

// Reuse only the isolated setup (not the old tests).
const fs = require("node:fs");
const path = require("node:path");

const old = fs.readFileSync(
  path.join(__dirname, "lsp-spirit-transaction-lab.js"),
  "utf8"
).replace(/\r\n/g, "\n");

const cut = old.indexOf("function call(route,");

if (cut < 0) {
  throw new Error("LAB_SETUP_ANCHOR_MISSING");
}

new Function(
  "require",
  "__dirname",
  old.slice(0, cut) + "\n(" + run.toString() +
  ")().catch(e => { console.error(e); process.exitCode = 1; });"
)(require, __dirname);

async function run() {

  const http = require("node:http");
  let server;

  try {

    reset();

    const secret = crypto.randomBytes(32).toString("hex");
    const edge = crypto.randomBytes(32).toString("hex");
    const origin = "https://lab.invalid";

    process.env.LSP_EDGE_REQUIRED = "true";
    process.env.LSP_EDGE_SECRET = edge;
    process.env.LSP_MAINTENANCE = "false";

    // Real Express when installed; native HTTP adapter otherwise.
    let express;

    try {
      express = require("express");
    } catch (e) {
      if (e.code !== "MODULE_NOT_FOUND") throw e;
    }

    const chain = [];

    const app = express ? express() : {
      disable() {},

      use(fn) {
        chain.push(fn);
      },

      get(p, ...f) {
        this.route("GET", p, f);
      },

      post(p, ...f) {
        this.route("POST", p, f);
      },

      route(m, p, f) {
        chain.push((req, res, next) => {
          if (req.method !== m || req.path !== p) return next();

          let i = 0;
          const step = () => f[i++](req, res, step);

          step();
        });
      }
    };

    console.log(
      "[LSP HTTP MODE]",
      express ? "EXPRESS" : "NATIVE_ADAPTER"
    );

    if (express) app.set("trust proxy", 1);

    const securityAuth = require("./security-auth").createAuth({
      secret,
      loadUsers: () => vm.runInContext("loadUsers()", ctx),
      allowedOrigins: [origin]
    });

    Object.assign(ctx, {
      app,
      require,
      Buffer,
      Date,
      __dirname,
      SPIRIT_SECRET: secret,
      securityAuth,
      securityFirewall: require("./security-firewall"),
      securityIDS: require("./security-ids"),
      LSP_ALLOWED_ORIGINS: new Set([origin])
    });

    vm.runInContext(
      section(
        "const LSP_EDGE_SECRET =",
        'console.log(\n  "[EDGE SECURITY]"'
      ),
      ctx
    );

    vm.runInContext(
      section(
        "const LSP_MAINTENANCE =",
        "app.use(express.json());"
      ),
      ctx
    );

    if (express) {

      app.use(express.json());

    } else {

      app.use(async (req, res, next) => {
        try {
          let raw = "";

          for await (const chunk of req) {
            raw += chunk;

            if (Buffer.byteLength(raw) > 102400) {
              return res.status(413).json({ ok: false });
            }
          }

          req.body = raw ? JSON.parse(raw) : {};

          next();

        } catch {
          res.status(400).json({ ok: false });
        }
      });

    }

    vm.runInContext(
      section(
        "function spiritSign(value)",
        "/* ==========================================\n   VERIFIED TRANSFER IDENTITY"
      ),
      ctx
    );

    // Register actual Spirit route bodies with actual authentication.
    for (const [p, handler] of Object.entries(routes)) {

      app[p.endsWith("/state") ? "get" : "post"](
        p,
        ctx.spiritAuth,
        handler
      );

    }

    server = http.createServer(
      express ? app : (req, res) => {

        req.path = new URL(
          req.url,
          "http://127.0.0.1"
        ).pathname;

        req.originalUrl = req.url;
        req.get = k => req.headers[k.toLowerCase()];
        req.accepts = () => "json";

        res.status = n => {
          res.statusCode = n;
          return res;
        };

        res.set = (k, v) => {
          res.setHeader(k, v);
          return res;
        };

        res.json = x => {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(x));
          return res;
        };

        res.send = x => {
          res.end(x);
          return res;
        };

        let i = 0;

        function next() {

          if (i === chain.length) {
            return res.status(404).json({ ok: false });
          }

          chain[i++](req, res, next);

        }

        next();
      }
    );

    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const url =
      "http://127.0.0.1:" + server.address().port;

    const token = uid => "lsp_spirit_sid=" +
      vm.runInContext(
        "spiritCreateSession(" + JSON.stringify(uid) + ")",
        ctx
      );

    const U = token("u");
    const V = token("v");

    const scope = uid => crypto
      .createHash("sha256")
      .update(uid)
      .digest("hex");

    const request = {
      type: "dragon",
      requestId: crypto.randomUUID(),
      purchaseScope: scope("u")
    };

    const lookup = {
      purchaseScope: scope("u"),
      requests: [{
        kind: "purchase",
        type: "dragon",
        requestId: request.requestId
      }]
    };

    const bytes = () => fs.readFileSync(file, "utf8");

    async function call(p, body, overrides = {}) {

      const headers = {
        cookie: U,
        origin,
        "x-lsp-edge-secret": edge,
        "cf-connecting-ip": "192.0.2.10",
        "content-type": "application/json",
        ...overrides
      };

      for (const k of Object.keys(headers)) {
        if (headers[k] === null) delete headers[k];
      }

      const res = await fetch(url + "/api/spirit/" + p, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined
          ? undefined
          : JSON.stringify(body),
        signal: AbortSignal.timeout(5000)
      });

      return {
        status: res.status,
        data: await res.json(),
        cache: res.headers.get("cache-control")
      };

    }

    let n = 0;

    async function check(name, fn) {
      await fn();
      n++;
      console.log("[PASS]", name);
    }

    async function denied(name, p, b, h, status, error) {

      await check(name, async () => {

        const before = bytes();
        const out = await call(p, b, h);

        assert.equal(out.status, status);
        assert.equal(out.data.error, error);
        assert.equal(bytes(), before);
        assert.equal(out.cache, "no-store");

      });

    }

    /* ==========================================
       SESSION & SECURITY
    ========================================== */

    for (const p of [
      "state",
      "buy",
      "care",
      "release",
      "receipts"
    ]) {

      await denied(
        "NO_SESSION_" + p,
        p,
        p === "state" ? undefined : {},
        { cookie: null },
        401,
        "AUTH_REQUIRED"
      );

    }

    await denied(
      "EDGE_REQUIRED",
      "receipts",
      lookup,
      { "x-lsp-edge-secret": null },
      403,
      "EDGE_ACCESS_DENIED"
    );

    await denied(
      "FORGED_IDENTITY",
      "receipts",
      lookup,
      { "x-uid": "v" },
      403,
      "UID_MISMATCH"
    );

    await denied(
      "FORGED_COOKIE",
      "receipts",
      lookup,
      { cookie: U + "x" },
      401,
      "AUTH_REQUIRED"
    );

    await denied(
      "DUPLICATE_COOKIE",
      "receipts",
      lookup,
      { cookie: U + "; " + V },
      401,
      "AUTH_REQUIRED"
    );

    await denied(
      "FOREIGN_ORIGIN",
      "receipts",
      lookup,
      { origin: "https://other.invalid" },
      403,
      "INVALID_ORIGIN"
    );

    await denied(
      "MISSING_ORIGIN",
      "receipts",
      lookup,
      { origin: null },
      403,
      "INVALID_ORIGIN"
    );

    await denied(
      "CROSS_SITE",
      "receipts",
      lookup,
      { "sec-fetch-site": "cross-site" },
      403,
      "CROSS_SITE_REQUEST"
    );

    await denied(
      "ACCOUNT_SCOPE_MISMATCH",
      "receipts",
      lookup,
      { cookie: V },
      409,
      "SPIRIT_RECOVERY_ACCOUNT_CHANGED"
    );

    await denied(
      "BUY_SCOPE_MISMATCH",
      "buy",
      request,
      { cookie: V },
      409,
      "PURCHASE_ACCOUNT_CHANGED"
    );

    await denied(
      "BATCH_LIMIT",
      "receipts",
      {
        ...lookup,
        requests: Array(33).fill(lookup.requests[0])
      },
      {},
      400,
      "INVALID_SPIRIT_RECOVERY_REQUEST"
    );

    await check("EXPIRED_SESSION", async () => {

      const payload = Buffer.from(JSON.stringify({
        uid: "u",
        exp: Date.now() - 1000,
        nonce: crypto.randomBytes(16).toString("hex"),
        ver: "legacy"
      })).toString("base64url");

      const expired =
        "lsp_spirit_sid=" + payload + "." +
        crypto.createHmac("sha256", secret)
          .update(payload)
          .digest("base64url");

      const before = bytes();

      const out = await call(
        "receipts",
        lookup,
        { cookie: expired }
      );

      assert.equal(out.status, 401);
      assert.equal(out.data.error, "AUTH_REQUIRED");
      assert.equal(bytes(), before);

    });

    /* ==========================================
       PURCHASE & RECEIPT RECOVERY
    ========================================== */

    let petId;

    await check("HTTP_PURCHASE_COMMIT_AND_REPLAY", async () => {

      const before = read().u.profile.coins;
      const out = await call("buy", request);

      assert.equal(out.status, 200);
      assert.equal(out.data.replayed, false);

      petId = out.data.purchaseReceipt.petId;

      assert.equal(
        read().u.profile.coins,
        before - out.data.purchaseReceipt.price
      );

      const snapshot = bytes();
      const replay = await call("buy", request);

      assert.equal(replay.status, 200);
      assert.equal(replay.data.replayed, true);
      assert.equal(bytes(), snapshot);

    });

    await check("RECEIPT_READ_ONLY_AND_ISOLATED", async () => {

      const snapshot = bytes();

      const own = await call("receipts", lookup);

      assert.equal(own.status, 200);
      assert.equal(own.data.results[0].status, "committed");
      assert.equal(own.data.results[0].receipt.petId, petId);

      const other = await call(
        "receipts",
        {
          ...lookup,
          purchaseScope: scope("v")
        },
        { cookie: V }
      );

      assert.equal(other.status, 200);
      assert.equal(other.data.results[0].status, "unknown");
      assert.equal(other.data.results[0].receipt, undefined);
      assert.equal(bytes(), snapshot);

    });

    await check("HTTP_STATE_WITH_VERIFIED_IDENTITY", async () => {

      const out = await call("state");

      assert.equal(out.status, 200);
      assert.equal(out.cache, "no-store");
      assert.equal(out.data.purchaseScope, scope("u"));

      assert.ok(
        out.data.pets.some(p => p.id === petId)
      );

      assert.equal(out.data.spiritPurchaseReceipts, undefined);
      assert.equal(out.data.spiritActionReceipts, undefined);

    });

    /* ==========================================
       CARE & RELEASE
    ========================================== */

    await check("HTTP_CARE_COMMIT_AND_REPLAY", async () => {

      const body = {
        id: petId,
        action: "feed",
        requestId: crypto.randomUUID(),
        purchaseScope: scope("u")
      };

      const out = await call("care", body);

      assert.equal(out.status, 200);
      assert.equal(out.data.replayed, false);

      assert.equal(
        read().u.spiritActionReceipts[body.requestId].petId,
        petId
      );

      const snapshot = bytes();
      const replay = await call("care", body);

      assert.equal(replay.status, 200);
      assert.equal(replay.data.replayed, true);
      assert.equal(bytes(), snapshot);

    });

    await check("RELEASE_AND_RECOVER_WITHOUT_PET", async () => {

      const body = {
        id: petId,
        requestId: crypto.randomUUID(),
        purchaseScope: scope("u")
      };

      const out = await call("release", body);

      assert.equal(out.status, 200);
      assert.equal(out.data.pets.length, 0);

      const snapshot = bytes();

      const recovered = await call("receipts", {
        purchaseScope: scope("u"),
        requests: [
          ...lookup.requests,
          {
            kind: "action",
            requestId: body.requestId,
            petId,
            action: "release"
          }
        ]
      });

      assert.equal(recovered.status, 200);

      assert.deepEqual(
        recovered.data.results.map(x => x.status),
        ["committed", "committed"]
      );

      assert.equal(bytes(), snapshot);

    });

    /* ==========================================
       WRITE FAILURE & RECOVERY
    ========================================== */

    for (const boundary of ["before", "after"]) {

      await check("HTTP_WRITE_FAILURE_" + boundary, async () => {

        const body = {
          ...request,
          requestId: crypto.randomUUID()
        };

        const query = {
          ...lookup,
          requests: [{
            ...lookup.requests[0],
            requestId: body.requestId
          }]
        };

        const before = bytes();

        fault = boundary;

        let out;

        try {
          out = await call("buy", body);
        } finally {
          fault = "";
        }

        assert.ok(out.status >= 400);

        const recovered = await call("receipts", query);

        assert.equal(recovered.status, 200);

        assert.equal(
          recovered.data.results[0].status,
          boundary === "before" ? "unknown" : "committed"
        );

        if (boundary === "before") {
          assert.equal(bytes(), before);
        }

        const balance = read().u.profile.coins;

        const retry = await call("buy", body);

        assert.equal(retry.status, 200);
        assert.equal(retry.data.replayed, boundary === "after");

        assert.equal(
          read().u.profile.coins,
          balance - (
            boundary === "before"
              ? retry.data.purchaseReceipt.price
              : 0
          )
        );

      });

    }

    /* ==========================================
       AUTH CACHE SYNCHRONIZATION
    ========================================== */

    await check("AUTH_REVOCATION_AFTER_SAVE", async () => {

      vm.runInContext(
        "(()=>{const d=loadUsers(); securityAuth.revokeAccount(d.u); saveUsers(d,true,true);})()",
        ctx
      );

      const before = bytes();

      const out = await call("receipts", lookup);

      assert.equal(out.status, 401);
      assert.equal(bytes(), before);

      assert.equal(
        (
          await call(
            "receipts",
            lookup,
            { cookie: token("u") }
          )
        ).status,
        200
      );

    });

    await check("BLOCKED_ACCOUNT_AFTER_SAVE", async () => {

      vm.runInContext(
        "(()=>{const d=loadUsers(); d.v.profile.accountBlocked=true; saveUsers(d,true,true);})()",
        ctx
      );

      const before = bytes();

      const out = await call(
        "state",
        undefined,
        { cookie: V }
      );

      assert.equal(out.status, 401);
      assert.equal(bytes(), before);

    });

    assert.equal(n, 25);

    console.log(
      "[LSP SPIRIT HTTP SECURITY LAB] " +
      n +
      "/25 PASS"
    );

  } finally {

    if (server?.listening) {

      server.closeAllConnections();

      await new Promise(
        resolve => server.close(resolve)
      );

    }

    fs.rmSync(dir, {
      recursive: true,
      force: true
    });

  }

}