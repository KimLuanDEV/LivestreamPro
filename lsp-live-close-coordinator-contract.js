"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5F.3B.4B
   ACTUAL COORDINATOR RUNTIME CONTRACT

   ACTUAL GENERATION STORE
   ACTUAL JOURNAL V3
   ACTUAL COORDINATOR
   SQL TRANSPORT TEST DOUBLE ONLY

   NO DATABASE CONNECTION
   NO APPLICATION BOOT
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");

/* ==========================================
   01 - ISOLATION GATE
========================================== */

assert.equal(process.platform, "linux");

assert.equal(
  process.cwd(),
  "/opt/render/project/src"
);

assert.equal(__dirname, process.cwd());

const EXPECTED_ENV = {

  RENDER: "true",

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE:
    "worker",

  RENDER_GIT_BRANCH:
    "lsp-application-lab-v22",

  LSP_APPLICATION_LAB:
    "V22_RENDER_ISOLATED",

  LSP_WALLET_AUTHORITY:
    "JSON",

  LSP_RUNTIME_WRITER_ENABLED:
    "false",

  LSP_PG_REQUIRED_MANIFEST:
    "10"

};

for (const [key, expected] of
  Object.entries(EXPECTED_ENV)) {

  assert.equal(
    process.env[key],
    expected,
    "UNSAFE_ENVIRONMENT:" + key
  );

}

for (const key of Object.keys(process.env)) {

  assert.ok(

    Object.hasOwn(EXPECTED_ENV, key) ||

    ["PATH", "HOME"].includes(key),

    "UNEXPECTED_ENVIRONMENT:" + key

  );

}

console.log("[ISOLATION GATE] PASS");

/* ==========================================
   02 - ACTUAL SOURCE BINDING
========================================== */

const PIN = {

  "lsp-live-close-coordinator.js":
    "e958673b4b64734c74660bd2b5b42b12b8dd03c7c4be2838002e653e4035a2c3",

  "lsp-live-generation-store.js":
    "c4ef7af7fb48711a9876bc50e2cc30fcfb2faaf0dae6e41e782fed27fb66a57f",

  "lsp-live-close-journal-v3.js":
    "0925e6d3ed4578a517510dc47a4d9707fd54e8078db893317982b5b915a83cbf",

  "lsp-live-close-notification-candidate.js":
    "e608c005b218e499ad69f0273b7ba3d3d507e078fe856e89d712a942541b144d"

};

for (const [name, expected] of
  Object.entries(PIN)) {

  const source = fs.readFileSync(

    path.join(__dirname, name),

    "utf8"

  ).replace(/\r\n/g, "\n");

  const actual = crypto
    .createHash("sha256")
    .update(source)
    .digest("hex");

  assert.equal(
    actual,
    expected,
    "SOURCE_CHANGED:" + name
  );

  console.log(
    "[ACTUAL SOURCE]",
    name,
    "MATCH"
  );

}

/* ==========================================
   03 - LOAD REAL RUNTIME MODULES
========================================== */

const { createGenerationStore } =
  require("./lsp-live-generation-store");

const {

  createLiveCloseCoordinator,

  createReceiptTransport

} = require("./lsp-live-close-coordinator");

let passed = 0;

function pass(name) {

  passed++;

  console.log(
    "[CONTRACT]",
    name,
    "PASS"
  );

}

/* ==========================================
   04 - ISOLATED REAL FILESYSTEM FIXTURE
========================================== */

async function scenario(name, mode, verify) {

  const root = fs.mkdtempSync(

    path.join(

      fs.realpathSync(os.tmpdir()),

      "lsp-coordinator-"

    )

  );

  try {

    const g = {

      roomId: "fixture-room",

      ownerUid: "fixture-host",

      liveStartTs: Date.now() - 1000

    };

    let allowed = true;
    let ready = true;
    let version = "fixture-auth-v1";

    const calls = [];

    const store = createGenerationStore({

      root,

      authorizeAdmission: () => true

    });

    store.start(g);

    assert.equal(
      store.isFenced(g.roomId),
      false
    );

    /* Only SQL transport is simulated. */

    const transport = {

      async prepare(intent) {

        calls.push("prepare");

        assert.equal(
          store.isFenced(g.roomId),
          true
        );

        assert.deepEqual(

          store.inspect(g).intent,

          {

            roomId: g.roomId,

            ownerUid: g.ownerUid,

            liveStartTs: g.liveStartTs,

            closeTime: intent.closeTime,

            operationId: intent.operationId,

            oldRevision: intent.oldRevision,

            revision: intent.revision

          }

        );

        if (mode === "auth-change") {

          version = "fixture-auth-v2";

        }

        return {

          ok: true,

          stage: "PREPARED",

          operationId: intent.operationId,

          requestId: intent.requestId,

          committed:
            mode !== "prepare-unconfirmed"

        };

      },

      async commit(intent) {

        calls.push("commit");

        assert.equal(
          store.isFenced(g.roomId),
          true
        );

        if (mode === "commit-unknown") {

          throw Object.assign(

            new Error("unknown"),

            {
              code:
                "LIVE_CLOSE_SQL_COMMIT_OUTCOME_UNKNOWN"
            }

          );

        }

        return {

          ok: true,

          stage: "COMMITTED",

          operationId: intent.operationId,

          requestId: intent.requestId,

          itemKey: "123",

          replayed: false,

          committed: true

        };

      },

      async observe(intent) {

        calls.push("observe");

        assert.equal(
          store.isFenced(g.roomId),
          true
        );

        return {

          stage: "COMMITTED",

          operationId: intent.operationId,

          requestId: intent.requestId,

          itemKey:

            mode === "bad-receipt"

              ? "999"

              : "123",

          committedAt:
            new Date().toISOString(),

          intent:
            JSON.parse(JSON.stringify(intent))

        };

      }

    };

    const coordinator =
      createLiveCloseCoordinator({

        generationStore: store,

        transport,

        authorizeClose: () => allowed,

        isCurrent: x =>

          x.roomId === g.roomId &&

          x.ownerUid === g.ownerUid &&

          x.liveStartTs === g.liveStartTs,

        getAccount: () => ({

          blocked: false,

          authVersion: version

        }),

        isRuntimeReady: () => ready

      });

    await verify({

      g,

      store,

      c: coordinator,

      calls,

      root,

      deny: () => {

        allowed = false;

      },

      allow: () => {

        allowed = true;

      },

      notReady: () => {

        ready = false;

      }

    });

    pass(name);

    // Delete successful synthetic fixtures only.

    fs.rmSync(root, {

      recursive: true,

      force: true

    });

  } catch (error) {

    console.error(
      "[FAILED FIXTURE PRESERVED]",
      root
    );

    throw error;

  }

}

/* ==========================================
   05 - ACTUAL RUNTIME CONTRACT
========================================== */

async function main() {

  /*
   * 01 - Recovery target must never be accepted
   * by the production SQL transport.
   */

  assert.throws(

    () => createReceiptTransport({

      host:
        "dpg-dc654a0u01pc73b8oirg-a",

      writerPassword:
        "x".repeat(32),

      observerPassword:
        "y".repeat(32)

    }),

    {
      code: "LIVE_CLOSE_UNSAFE_SQL_CONFIG"
    }

  );

  pass(
    "RECOVERY_HOST_REJECTED_BY_PRODUCTION_TRANSPORT"
  );

  /*
   * 02 - Single-flight, durable journal,
   * receipt readback and persistent fencing.
   */

  await scenario(

    "SINGLE_FLIGHT_DURABLE_INTENT_AND_FENCE",

    "ok",

    async ({ g, store, c, calls, root }) => {

      const a = c.close(g, {});

      const b = c.close(g, {});

      assert.equal(a, b);

      assert.throws(

        () => c.close({

          ...g,

          liveStartTs: g.liveStartTs + 1

        }, {}),

        {
          code: "LIVE_CLOSE_GENERATION_CONFLICT"
        }

      );

      const r = await a;

      assert.equal(

        r.status,

        "SQL_RECEIPT_VERIFIED_FENCED"

      );

      assert.equal(
        r.receiptVerified,
        true
      );

      assert.equal(
        r.completionConfirmed,
        false
      );

      assert.equal(
        r.automaticReplay,
        false
      );

      assert.equal(
        store.isFenced(g.roomId),
        true
      );

      assert.deepEqual(

        calls,

        ["prepare", "commit", "observe"]

      );

      assert.equal(

        c.status(g.roomId).operationId,

        r.intent.operationId

      );

      assert.equal(
        await c.close(g, {}),
        r
      );

      assert.deepEqual(

        calls,

        ["prepare", "commit", "observe"]

      );

      /*
       * Fresh store instance.
       * Not a process-crash simulation.
       */

      const restarted =
        createGenerationStore({

          root,

          authorizeAdmission: () => true

        });

      assert.equal(

        restarted.isFenced(g.roomId),

        true

      );

      assert.equal(

        restarted.inspect(g).intent.operationId,

        r.intent.operationId

      );

      assert.equal(

        restarted.inspect(g).admissionEligible,

        false

      );

      assert.throws(

        () => restarted.start({

          ...g,

          liveStartTs: g.liveStartTs + 1

        }),

        {
          code: "LIVE_GENERATION_ADMISSION_DENIED"
        }

      );

    }

  );

  /*
   * 03-06 - Fail-closed SQL boundaries.
   */

  const failures = [

    [

      "prepare-unconfirmed",

      "SQL_PREPARE",

      ["prepare"],

      "LIVE_CLOSE_PREPARE_UNCONFIRMED"

    ],

    [

      "auth-change",

      "SQL_COMMIT",

      ["prepare"],

      "LIVE_CLOSE_AUTH_VERSION_CHANGED"

    ],

    [

      "commit-unknown",

      "SQL_COMMIT",

      ["prepare", "commit"],

      "LIVE_CLOSE_SQL_COMMIT_OUTCOME_UNKNOWN"

    ],

    [

      "bad-receipt",

      "SQL_READBACK",

      ["prepare", "commit", "observe"],

      "LIVE_CLOSE_RECEIPT_PROOF_MISMATCH"

    ]

  ];

  for (const [

    mode,

    phase,

    expectedCalls,

    expectedCode

  ] of failures) {

    await scenario(

      mode,

      mode,

      async ({ g, store, c, calls }) => {

        const r = await c.close(g, {});

        assert.equal(
          r.status,
          "CLOSE_UNCONFIRMED"
        );

        assert.equal(r.phase, phase);

        assert.equal(r.code, expectedCode);

        assert.equal(
          r.completionConfirmed,
          false
        );

        assert.equal(
          r.automaticReplay,
          false
        );

        assert.equal(
          store.isFenced(g.roomId),
          true
        );

        assert.equal(
          await c.close(g, {}),
          r
        );

        assert.deepEqual(
          calls,
          expectedCalls
        );

      }

    );

  }

  /*
   * 07 - Runtime disabled.
   */

  await scenario(

    "RUNTIME_NOT_READY_NO_MUTATION",

    "ok",

    async ({
      g,
      store,
      c,
      calls,
      notReady
    }) => {

      notReady();

      assert.throws(

        () => c.close(g, {}),

        {
          code: "LIVE_CLOSE_RUNTIME_NOT_READY"
        }

      );

      assert.equal(
        store.isFenced(g.roomId),
        false
      );

      assert.deepEqual(calls, []);

      assert.equal(
        c.status(g.roomId),
        null
      );

    }

  );

  /*
   * 08 - Authorization denial regression.
   *
   * A rejected pre-persistence request
   * must not poison the room forever.
   */

  await scenario(

    "AUTH_DENIED_NO_MUTATION",

    "ok",

    async ({

      g,

      store,

      c,

      calls,

      deny,

      allow

    }) => {

      deny();

      const r = await c.close(g, {});

      assert.equal(

        r.code,

        "LIVE_CLOSE_AUTHORIZATION_DENIED"

      );

      assert.equal(
        store.isFenced(g.roomId),
        false
      );

      assert.deepEqual(calls, []);

      assert.equal(
        c.status(g.roomId),
        null
      );

      allow();

      const retry = await c.close(g, {});

      assert.equal(

        retry.status,

        "SQL_RECEIPT_VERIFIED_FENCED"

      );

      assert.deepEqual(

        calls,

        ["prepare", "commit", "observe"]

      );

    }

  );

  assert.equal(passed, 8);

  console.log("");

  console.log(
    "[OFFLINE CONTRACT]",
    passed + "/8 PASS"
  );

  console.log(
    "[SQL TRANSPORT] TEST DOUBLE ONLY"
  );

  console.log(
    "[DATABASE CONNECTIONS] 0"
  );

  console.log(
    "[ACTUAL SQL COMMITS] 0"
  );

  console.log(
    "[SERVER INTEGRATED] FALSE"
  );

  console.log(
    "[PRODUCTION MUTATION] NONE"
  );

  console.log(
    "[PRODUCTION CUTOVER] FALSE"
  );

}

main().catch(error => {

  console.error(
    "[CONTRACT FAILURE]",
    error
  );

  process.exitCode = 1;

});