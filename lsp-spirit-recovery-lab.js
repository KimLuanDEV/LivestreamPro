"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const { spawnSync } =
  require("node:child_process");

const root = __dirname;

const lab = fs.readFileSync(
  path.join(root, "lsp-spirit-transaction-lab.js"),
  "utf8"
).replace(/\r\n/g, "\n");

const anchor = "/* TEST SUITE */";

assert.ok(lab.includes(anchor));


/* ==========================================
   ACTUAL SOURCE HARNESS
========================================== */

function harness(dir, crash = "") {

  let code = lab.slice(
    0,
    lab.indexOf(anchor)
  );

  function inject(old, next) {

    assert.equal(
      code.split(old).length,
      2,
      "LAB_ANCHOR_CHANGED"
    );

    code = code.replace(old, () => next);

  }

  inject(
    'const dir = fs.mkdtempSync(\n  path.join(os.tmpdir(), "lsp-spirit-")\n);',
    "const dir = labDir;"
  );

  inject(
    "disk.renameSync = (a, b) => {",
    'disk.renameSync = (a, b) => { if (crashAt === "before") kill();'
  );

  inject(
    "fs.renameSync(a, b);",
    'fs.renameSync(a, b); if (crashAt === "after") kill();'
  );

  inject(
    "let events;",
    "let events = [];"
  );

  inject(
    "const res = {",
    "const res = { set() { return this; },"
  );

  inject(
    "result = x;",
    'if (crashAt === "response" && x.ok) kill(); result = x;'
  );

  return new Function(

    "require",
    "__dirname",
    "labDir",
    "crashAt",
    "kill",

    code +
    "\nreturn {boot, reset, call, pet, read, u, file, T, H, stats: () => version.getStats()};"

  )(

    require,
    root,
    dir,
    crash,

    () => {

      fs.writeSync(
        1,
        "CRASH_BOUNDARY " + crash + "\n"
      );

      process.kill(
        process.pid,
        "SIGKILL"
      );

      throw Error("KILL_FAILED");

    }

  );

}


/* ==========================================
   SYNTHETIC REQUEST IDENTITIES
========================================== */

const scope = uid =>
  crypto.createHash("sha256")
    .update(uid)
    .digest("hex");

const ID =
  "00000000-0000-4000-8000-000000000001";

const query = (
  kind,
  extra,
  requestId = ID
) => ({
  kind,
  requestId,
  ...extra
});

const purchase = query(
  "purchase",
  { type: "dragon" }
);

const action = name => query(
  "action",
  {
    petId: "p",
    action: name
  }
);

const lookup = (
  h,
  requests,
  uid = "u",
  s = scope(uid)
) => h.call(
  "receipts",
  {
    purchaseScope: s,
    requests
  },
  uid
);

const body = op =>

  op === "buy"
    ? {
        type: "dragon",
        requestId: ID
      }

    : op === "state"
      ? {}

      : {
          id: "p",
          action: "feed",
          requestId: ID
        };


/* ==========================================
   REAL CHILD PROCESS
========================================== */

if (process.argv[2] === "--child") {

  const [
    ,
    ,
    ,
    dir,
    op,
    crash
  ] = process.argv;

  assert.equal(
    path.dirname(dir),
    os.tmpdir()
  );

  assert.ok(
    path.basename(dir).startsWith("lsp-spirit-f-")
  );

  const h = harness(dir, crash);

  h.boot();

  const out = h.call(
    op,
    body(op)
  );

  assert.equal(
    out.status,
    200,
    JSON.stringify(out)
  );

  console.log(JSON.stringify(out));

  process.exit(0);

}


let passed = 0;

async function test(name, fn) {

  await fn();

  passed++;

  console.log("[PASS]", name);

}


/* ==========================================
   TEST SUITE
========================================== */

async function main() {

  const dir = fs.mkdtempSync(

    path.join(
      os.tmpdir(),
      "lsp-spirit-f-"
    )

  );

  try {

    const h = harness(dir);


    /* 1. READ-ONLY RECEIPT LOOKUP */

    await test(
      "LOOKUP_READ_ONLY_AND_SCOPE",
      () => {

        h.reset();

        assert.equal(
          h.call("buy", body("buy")).status,
          200
        );

        const old = fs.readFileSync(
          h.file,
          "utf8"
        );

        const commits = h.stats().commits;

        const r = lookup(h, [

          purchase,

          query(
            "purchase",
            { type: "fox" }
          ),

          query(
            "purchase",
            { type: "dragon" },
            crypto.randomUUID()
          )

        ]);

        assert.equal(r.status, 200);

        assert.deepEqual(

          Array.from(
            r.result.results,
            x => x.status
          ),

          [
            "committed",
            "conflict",
            "unknown"
          ]

        );

        assert.equal(

          lookup(h, [purchase], "v")
            .result.results[0].status,

          "unknown"

        );

        assert.equal(
          lookup(
            h,
            [purchase],
            "v",
            scope("u")
          ).status,
          409
        );

        assert.equal(
          lookup(h, []).status,
          400
        );

        assert.equal(
          lookup(h, Array(33).fill(purchase)).status,
          400
        );

        assert.equal(
          lookup(h, [{
            ...purchase,
            requestId: "__proto__"
          }]).status,
          400
        );

        assert.equal(
          h.stats().commits,
          commits
        );

        assert.equal(
          fs.readFileSync(h.file, "utf8"),
          old
        );

      }
    );


    /* 2. RECEIPT SURVIVES RELEASE */

    await test(
      "RELEASED_PET_AND_PURCHASE_RECEIPT",
      () => {

        h.reset();

        const b = h.call(
          "buy",
          body("buy")
        ).result.purchaseReceipt;

        const releaseId =
          crypto.randomUUID();

        h.call("release", {
          id: b.petId,
          requestId: releaseId
        });

        h.boot();

        const r = lookup(h, [

          purchase,

          query(
            "action",
            {
              petId: b.petId,
              action: "release"
            },
            releaseId
          )

        ]);

        assert.deepEqual(

          Array.from(
            r.result.results,
            x => x.status
          ),

          ["committed", "committed"]

        );

        assert.equal(
          h.u().spiritBeasts.length,
          0
        );

        assert.equal(
          h.u().profile.coins,
          90000
        );

      }
    );


    /* 3. CORRUPTION FAIL CLOSED */

    await test(
      "CORRUPT_RECEIPT_AND_STORAGE_FAIL_CLOSED",
      () => {

        h.reset();

        const db = h.read();

        db.u.spiritPurchaseReceipts = {

          [ID]: {
            requestId: ID
          }

        };

        fs.writeFileSync(
          h.file,
          JSON.stringify(db)
        );

        assert.equal(
          lookup(h, [purchase])
            .result.results[0].status,
          "invalid"
        );

        db.u.spiritPurchaseReceipts = [];

        fs.writeFileSync(
          h.file,
          JSON.stringify(db)
        );

        assert.equal(
          lookup(h, [purchase]).status,
          503
        );

        fs.writeFileSync(h.file, "{");

        assert.equal(
          lookup(h, [purchase]).status,
          503
        );

      }
    );


    /* 4. LARGE RECEIPT RETENTION */

    await test(
      "RETENTION_10000_OLD_RECEIPTS_NO_PRUNING",
      () => {

        h.reset();

        const db = h.read();

        db.u.spiritActionReceipts = {};

        for (let i = 0; i < 10000; i++) {

          const id = crypto.randomUUID();

          db.u.spiritActionReceipts[id] = {
            requestId: id,
            petId: "p",
            action: "feed",
            committedAt: 1
          };

        }

        const oldest = Object.keys(
          db.u.spiritActionReceipts
        )[0];

        fs.writeFileSync(
          h.file,
          JSON.stringify(db)
        );

        assert.equal(
          h.call("buy", body("buy")).status,
          200
        );

        h.boot();

        assert.equal(

          lookup(h, [
            query(
              "action",
              {
                petId: "p",
                action: "feed"
              },
              oldest
            )
          ]).result.results[0].status,

          "committed"

        );

        assert.equal(
          Object.keys(h.u().spiritActionReceipts).length,
          10000
        );

        const before = fs.readFileSync(
          h.file,
          "utf8"
        );

        const report = spawnSync(

          process.execPath,

          [
            path.join(
              root,
              "lsp-spirit-receipt-audit.js"
            ),
            h.file
          ],

          {
            encoding: "utf8",
            timeout: 10000
          }

        );

        assert.equal(
          report.status,
          0,
          report.stderr
        );

        const metrics =
          JSON.parse(report.stdout);

        assert.equal(metrics.purchases, 1);
        assert.equal(metrics.actions, 10000);
        assert.equal(metrics.warning, true);

        assert.equal(
          fs.readFileSync(h.file, "utf8"),
          before
        );

      }
    );


    /* ======================================
       5–16. ACTUAL PROCESS CRASH MATRIX
    ====================================== */

    for (const op of [
      "buy",
      "care",
      "release",
      "state"
    ]) {

      for (const boundary of [
        "before",
        "after",
        "response"
      ]) {

        await test(

          "PROCESS_CRASH_" + op + "_" + boundary,

          () => {

            const p = h.pet({

              nextRewardAt: h.T + h.H

            });

            const dying = h.pet({

              lastFedAt: h.T - 7 * h.H,

              lastCleanAt: h.T - 7 * h.H,

              nextRewardAt: h.T - h.H

            });

            h.reset(

              op === "buy"
                ? []
                : [op === "state" ? dying : p]

            );

            const before = fs.readFileSync(
              h.file,
              "utf8"
            );

            const run = crash => spawnSync(

              process.execPath,

              [
                __filename,
                "--child",
                dir,
                op,
                crash
              ],

              {
                cwd: root,
                encoding: "utf8",
                timeout: 10000
              }

            );

            /* KILL FIRST PROCESS */

            const stopped = run(boundary);

            assert.ok(
              !stopped.error,
              String(stopped.error)
            );

            assert.match(
              stopped.stdout,
              new RegExp(
                "CRASH_BOUNDARY " + boundary
              )
            );

            if (process.platform !== "win32") {

              assert.equal(
                stopped.signal,
                "SIGKILL"
              );

            } else {

              assert.notEqual(
                stopped.status,
                0
              );

            }

            const snapshot = fs.readFileSync(
              h.file,
              "utf8"
            );

            if (boundary === "before") {

              assert.equal(
                snapshot,
                before
              );

            } else {

              assert.notEqual(
                snapshot,
                before
              );

            }

            /* START A NEW PROCESS */

            const recovered = run("");

            assert.equal(
              recovered.status,
              0,
              recovered.stderr
            );

            const result = JSON.parse(
              recovered.stdout.trim()
            ).result;

            const u = h.u();

            assert.equal(

              u.profile.coins,

              op === "buy"
                ? 90000
                : op === "state"
                  ? 100130
                  : 100000

            );

            if (op === "buy") {

              assert.equal(
                u.spiritBeasts.length,
                1
              );

              assert.equal(
                Object.keys(u.spiritPurchaseReceipts).length,
                1
              );

            } else if (op === "care") {

              assert.equal(
                u.spiritBeasts[0].lastFedAt,
                h.T
              );

              assert.equal(
                Object.keys(u.spiritActionReceipts).length,
                1
              );

            } else {

              assert.equal(
                u.spiritBeasts.length,
                0
              );

              if (op === "release") {

                assert.equal(
                  Object.keys(u.spiritActionReceipts).length,
                  1
                );

              }

            }

            if (op !== "state") {

              assert.equal(
                result.replayed,
                boundary !== "before"
              );

              h.boot();

              assert.equal(

                lookup(h, [

                  op === "buy"
                    ? purchase
                    : action(
                        op === "release"
                          ? "release"
                          : "feed"
                      )

                ]).result.results[0].status,

                "committed"

              );

            }

            if (boundary !== "before") {

              assert.equal(
                fs.readFileSync(h.file, "utf8"),
                snapshot
              );

            }

          }

        );

      }

    }


    /* ======================================
       CLIENT RECOVERY HARNESS
    ====================================== */

    const html = fs.readFileSync(

      path.join(
        root,
        "public/game-spirit-beast.html"
      ),

      "utf8"

    );

    const source = html.slice(

      html.indexOf(
        "function spiritPendingPrefix("
      ),

      html.indexOf(
        "function makeCard(pet)"
      )

    );

    const A = scope("u");
    const B = scope("v");

    const key =
      "lsp.spirit.action.v1:" +
      A +
      ":p:release";

    const raw = JSON.stringify({

      requestId: ID,
      petId: "p",
      action: "release"

    });

    const purchaseKey =
      "lsp.spirit.buy.v1:" +
      A +
      ":" +
      ID;

    const purchaseRaw = JSON.stringify({

      requestId: ID,
      type: "dragon",
      createdAt: 1

    });

    const state = s => ({

      purchaseScope: s,
      pets: []

    });

    const receipt = {

      kind: "action",

      requestId: ID,

      status: "committed",

      receipt: {

        requestId: ID,

        petId: "p",

        action: "release",

        committedAt: 1

      }

    };

    const buyReceipt = {

      kind: "purchase",

      requestId: ID,

      status: "committed",

      receipt: {

        requestId: ID,

        petId: crypto.randomUUID(),

        type: "dragon",

        price: 10000,

        committedAt: 1

      }

    };


    function client(reply) {

      const data = new Map([

        [key, raw],

        [purchaseKey, purchaseRaw]

      ]);

      const calls = [];

      const c = vm.createContext({

        busy: false,

        gameState: state(A),

        AbortController,

        setTimeout,

        clearTimeout,

        localStorage: {

          get length() {

            return data.size;

          },

          key: i => [...data.keys()][i],

          getItem: k => data.get(k) ?? null,

          removeItem: k => data.delete(k)

        },

        applyState: s => {

          c.gameState = s;

        },

        request: async (url, body, signal) => {

          calls.push(url);

          assert.ok([

            "/api/spirit/receipts",

            "/api/spirit/state"

          ].includes(url));

          return reply(

            url,
            body,
            data,
            c,
            signal

          );

        }

      });

      vm.runInContext(source, c);

      return {

        c,
        data,
        calls

      };

    }


    const results = list => ({

      purchaseScope: A,

      results: list

    });


    /* 17. RECOVER WITHOUT VISIBLE PET */

    await test(
      "CLIENT_RECOVERY_WITHOUT_VISIBLE_PET",
      async () => {

        const {
          c,
          data,
          calls
        } = client(

          url => url.endsWith("/state")

            ? state(A)

            : results([receipt, buyReceipt])

        );

        await c.syncSpiritState();

        assert.equal(data.size, 0);

        assert.equal(
          c.gameState.pets.length,
          0
        );

        assert.deepEqual(calls, [

          "/api/spirit/state",

          "/api/spirit/receipts",

          "/api/spirit/state"

        ]);

        assert.equal(c.busy, false);

      }
    );


    /* 18. UNKNOWN OR CONFLICT RETAINED */

    await test(
      "CLIENT_UNKNOWN_CONFLICT_BAD_RECEIPT_RETAINED",
      async () => {

        for (const bad of [

          {
            ...receipt,
            status: "unknown"
          },

          {
            ...receipt,
            status: "conflict"
          },

          {
            ...receipt,
            receipt: {
              ...receipt.receipt,
              petId: "wrong"
            }
          }

        ]) {

          const { c, data } = client(

            () => results([

              bad,

              {
                ...buyReceipt,
                status: "unknown"
              }

            ])

          );

          await c.reconcileSpiritPending(A);

          assert.equal(data.size, 2);

        }

      }
    );


    /* 19. ACCOUNT AND RECORD ISOLATION */

    await test(
      "CLIENT_ACCOUNT_CHANGE_AND_REPLACED_RECORD",
      async () => {

        const x = client(

          (url, body, data) => {

            if (url.endsWith("/state")) {
              return state(B);
            }

            return results([
              receipt,
              buyReceipt
            ]);

          }

        );

        await x.c.reconcileSpiritPending(A);

        assert.equal(x.data.size, 2);

        const y = client(

          (url, body, data) => {

            if (url.endsWith("/state")) {
              return state(A);
            }

            data.set(key, "new");

            return results([
              receipt,
              buyReceipt
            ]);

          }

        );

        await y.c.reconcileSpiritPending(A);

        assert.equal(
          y.data.get(key),
          "new"
        );

        assert.equal(
          y.data.has(purchaseKey),
          false
        );

      }
    );


    /* 20. NETWORK FAILURE */

    await test(
      "CLIENT_NETWORK_LOSS_AND_BUSY_GUARD",
      async () => {

        const x = client(

          url => {

            if (url.endsWith("/state")) {
              return state(A);
            }

            throw Error("NETWORK_LOST");

          }

        );

        await x.c.syncSpiritState();

        assert.equal(x.data.size, 2);
        assert.equal(x.c.busy, false);

        x.c.busy = true;

        const n = x.calls.length;

        await x.c.syncSpiritState();

        assert.equal(
          x.calls.length,
          n
        );

      }
    );


    /* 21. BOUNDED ACCOUNT RECOVERY */

    await test(
      "CLIENT_OTHER_ACCOUNT_AND_BATCH_LIMIT",
      async () => {

        const { c, data } = client(

          () => {

            throw Error("UNEXPECTED_SEND");

          }

        );

        const foreignKey =
          "lsp.spirit.action.v1:" +
          B +
          ":p:release";

        data.set(foreignKey, raw);

        data.set(
          "lsp.spirit.buy.v1:" + A + ":malformed",
          "{"
        );

        for (let i = 0; i < 40; i++) {

          const id = crypto.randomUUID();

          data.set(

            "lsp.spirit.buy.v1:" + A + ":" + id,

            JSON.stringify({

              requestId: id,

              type: "dragon",

              createdAt: 1

            })

          );

        }

        const first =
          c.spiritRecoveryBatch(A);

        const second =
          c.spiritRecoveryBatch(A);

        assert.equal(first.length, 32);

        assert.equal(second.length, 32);

        const keys = new Set(

          [...first, ...second].map(x => x.key)

        );

        assert.equal(keys.size, 42);

        assert.equal(
          keys.has(foreignKey),
          false
        );

        assert.equal(data.size, 44);

      }
    );


    /* 22. STATE FAILURE RETAINS PENDING */

    await test(
      "CLIENT_STATE_READ_FAILURE_RETAINS_PENDING",
      async () => {

        const { c, data } = client(

          url => {

            if (url.endsWith("/state")) {

              throw Error("STATE_UNAVAILABLE");

            }

            return results([
              receipt,
              buyReceipt
            ]);

          }

        );

        await assert.rejects(

          c.reconcileSpiritPending(A),

          /STATE_UNAVAILABLE/

        );

        assert.equal(data.size, 2);

      }
    );


    /* 23. RECOVERY TIMEOUT */

    await test(
      "CLIENT_RECOVERY_ABORT_SIGNAL",
      async () => {

        let captured;

        const x = client(

          (url, body, data, c, signal) => {

            if (url.endsWith("/state")) {

              return state(A);

            }

            captured = signal;

            return new Promise(

              (resolve, reject) => {

                signal.addEventListener(

                  "abort",

                  () => reject(Error("ABORTED"))

                );

              }

            );

          }

        );

        x.c.setTimeout =
          fn => setTimeout(fn, 5);

        await x.c.syncSpiritState();

        assert.ok(
          captured instanceof AbortSignal
        );

        assert.equal(
          captured.aborted,
          true
        );

        assert.equal(x.data.size, 2);

        assert.equal(x.c.busy, false);

      }
    );


    console.log(

      "[LSP SPIRIT V1.6F LAB] " +
      passed +
      "/23 PASS"

    );

  } finally {

    fs.rmSync(dir, {

      recursive: true,

      force: true

    });

  }

}

main().catch(error => {

  console.error(error);

  process.exitCode = 1;

});