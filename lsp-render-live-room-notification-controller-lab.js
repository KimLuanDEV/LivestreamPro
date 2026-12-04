"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.2A

   NOTIFICATION CONTROLLER PREFLIGHT

   SYNTHETIC WRITER
   NO DATABASE CONNECTION
   NO PRODUCTION MUTATION
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.2A";

const ROOT = "/opt/render/project/src";

const CANDIDATE =
  "lsp-live-close-notification-candidate.js";

const sha = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const ENV = Object.freeze({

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

});

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-content-writer.js":
    "53d190cc295d6c1d1aebefe13e3cb063e6e3d856772b628dd43186a442ba618b",

  "lsp-render-agent-notification-lab.js":
    "7312fb9bee323756d7892afa2071b063a3412a9cd10c55d250dc1128bec41694",

  "lsp-render-live-room-close-reconciliation-lab.js":
    "ff4d3b3fa448deb0517770b3c2655621b49b74fd58eb8609f56e8e3dd4b3b7f7"

});

let phase = "START";

let createController;

let candidateSha;

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

/* ==========================================
   STRICT ISOLATION GATE
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);

  assert.equal(__dirname, ROOT);

  assert.deepEqual(

    process.argv.slice(2),

    ["--check"]

  );

  for (const [key, value] of
    Object.entries(ENV)) {

    assert.equal(

      process.env[key],

      value,

      "UNSAFE_ENV:" + key

    );

  }

  for (const key of Object.keys(process.env)) {

    assert.ok(

      Object.hasOwn(ENV, key) ||

      ["PATH", "HOME"].includes(key),

      "ENV_NOT_ALLOWED:" + key

    );

  }

  console.log("[5C.2A OFFLINE GATE] PASS");

}

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2
  );

  assert.equal(
    source.split(end).length,
    2
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}

/* ==========================================
   SOURCE CONTRACT VERIFICATION
========================================== */

function prepare() {

  phase = "SOURCE_CONTRACT";

  for (const [name, expected] of
    Object.entries(PIN)) {

    assert.equal(

      sha(fs.readFileSync(
        path.join(ROOT, name)
      )),

      expected,

      "SOURCE_PIN_CHANGED:" + name

    );

    console.log(

      "[SOURCE PIN]",

      name,

      "MATCH"

    );

  }

  const writer = fs.readFileSync(

    path.join(ROOT, "lsp-content-writer.js"),

    "utf8"

  );

  const transaction = section(

    writer,

    "  async function transaction(",

    "  async function writePost("

  );

  assert.equal(

    sha(transaction),

    "33f11906b7a4586115425dfb85783d221309d74a95b0dbc0f18b7f3f14172860"

  );

  const append = section(

    writer,

    "async function appendNotification({",

    "async function controlMessage({"

  );

  assert.equal(

    sha(append),

    "f4f75a4a622ac27f89dcd1d3faabfc5c624a50b39291a59ecae9a155313ff614"

  );

  const queries = [

    ...append.matchAll(
      /client\.query\(\s*`([\s\S]*?)`/g
    )

  ];

  assert.equal(queries.length, 1);

  assert.equal(

    sha(

      queries[0][1]
        .trim()
        .replace(/\s+/g, " ")

    ),

    "decae528b3d48dc804b92c9d4a6741ba050d9e9f6ba532ee77c513061427f62e"

  );

  console.log(
    "[CONTENT WRITER CONTRACT] MATCH"
  );

  candidateSha = sha(

    fs.readFileSync(
      path.join(ROOT, CANDIDATE)
    )

  );

  console.log(

    "[NOTIFICATION CANDIDATE SHA256]",

    candidateSha

  );

  /*
   * Candidate discovery in fixture-only mode.
   *
   * Lock this SHA before actual SQL runtime.
   */

  createController = require(
    "./" + CANDIDATE
  ).createController;

  assert.equal(
    typeof createController,
    "function"
  );

}

/* ==========================================
   SYNTHETIC WRITER FIXTURE
========================================== */

function fixture() {

  const input = {

    roomId: "lab-room",

    ownerUid: "lab-host",

    liveStartTs: 1700000000000,

    closeTime: 1700000001000,

    operationId: crypto.randomUUID(),

    oldRevision: "a".repeat(64),

    revision: "b".repeat(64)

  };

  const f = {

    input,

    current: true,

    account: {

      blocked: false,

      authVersion: "lab-auth-1"

    },

    calls: 0,

    emits: 0

  };

  f.ack = (extra = {}) => ({

    ok: true,

    committed: true,

    requestId: f.intent.requestId,

    itemKey: "123",

    replayed: false,

    ...extra

  });

  f.writer = async () => f.ack();

  f.emitter = async () => {};

  f.controller = createController({

    isCurrent: () => f.current,

    getAccount: uid => {

      assert.equal(uid, input.ownerUid);

      return f.account;

    },

    append: args => {

      f.calls++;

      assert.equal(
        args.actorUid,
        input.ownerUid
      );

      assert.equal(
        args.targetUid,
        input.ownerUid
      );

      assert.equal(
        args.eventId,
        f.intent.eventId
      );

      assert.equal(
        args.payload,
        f.intent.payload
      );

      assert.equal(
        args.assertAuthorized(),
        true
      );

      return f.writer(args);

    },

    emit: (uid, event) => {

      assert.equal(uid, input.ownerUid);

      assert.equal(event, "inbox-new");

      f.emits++;

      return f.emitter();

    }

  });

  f.intent = f.controller.prepare(input);

  f.submit = () =>
    f.controller.submit(f.intent);

  return f;

}

/* ==========================================
   NOTIFICATION CONTROLLER TEST SUITE
========================================== */

async function suite() {

  let count = 0;

  async function check(name, fn) {

    phase = name;

    await fn();

    count++;

    console.log(

      "[5C.2A]",

      name,

      "PASS"

    );

  }

  /* 01 - Stable intent */

  await check(

    "STABLE_INTENT_AND_PAYLOAD_CONFLICT",

    () => {

      const f = fixture();

      assert.equal(

        f.controller.prepare({
          ...f.input
        }),

        f.intent

      );

      assert.throws(

        () => f.controller.prepare({

          ...f.input,

          closeTime: f.input.closeTime + 1

        }),

        { code: "NOTICE_INTENT_CONFLICT" }

      );

    }

  );

  /* 02 - Generation isolation */

  await check(

    "NEW_GENERATION_NEW_EVENT_ID",

    () => {

      const f = fixture();

      const next = f.controller.prepare({

        ...f.input,

        operationId: crypto.randomUUID(),

        liveStartTs: f.input.liveStartTs + 1

      });

      assert.notEqual(
        next.eventId,
        f.intent.eventId
      );

      assert.notEqual(
        next.requestId,
        f.intent.requestId
      );

    }

  );

  /* 03 - Reject untrusted intent */

  await check(

    "FORGED_INTENT_DENIED",

    () => {

      const f = fixture();

      assert.throws(

        () => f.controller.submit({

          ...f.intent

        }),

        {

          code: "NOTICE_INTENT_NOT_REGISTERED"

        }

      );

      assert.equal(f.calls, 0);

    }

  );

  /* 04 - Authorization */

  await check(

    "AUTHORITY_DENIED_BEFORE_WRITE",

    async () => {

      const f = fixture();

      f.account = {

        ...f.account,

        blocked: true

      };

      assert.equal(

        (await f.submit()).stage,

        "BLOCKED"

      );

      assert.equal(f.calls, 0);

      assert.equal(f.emits, 0);

    }

  );

  /* 05 - Stale room generation */

  await check(

    "STALE_GENERATION_DENIED",

    async () => {

      const f = fixture();

      f.current = false;

      assert.equal(

        (await f.submit()).stage,

        "BLOCKED"

      );

      assert.equal(f.calls, 0);

    }

  );

  /* 06 - Concurrent requests share COMMIT */

  await check(

    "CONCURRENT_SUBMISSION_WAIT_FOR_COMMIT",

    async () => {

      const f = fixture();

      let release;

      f.writer = () => new Promise(resolve => {

        release = resolve;

      });

      const a = f.submit();

      const b = f.submit();

      assert.equal(a, b);

      await Promise.resolve();

      assert.equal(

        f.controller.stage(
          f.intent.operationId
        ),

        "IN_FLIGHT"

      );

      assert.equal(f.calls, 1);

      assert.equal(f.emits, 0);

      release(f.ack());

      assert.equal(

        (await a).stage,

        "COMMITTED"

      );

      assert.equal(await b, await a);

      assert.equal(f.emits, 1);

      assert.equal(
        await f.submit(),
        await a
      );

      assert.equal(f.calls, 1);

    }

  );

  /* 07 - SQL replay result */

  await check(

    "CONFIRMED_REPLAY_NO_DUPLICATE_EMIT",

    async () => {

      const f = fixture();

      f.writer = async () =>
        f.ack({ replayed: true });

      assert.equal(

        (await f.submit()).stage,

        "COMMITTED"

      );

      assert.equal(f.emits, 0);

    }

  );

  /* 08 - Unknown transaction outcome */

  await check(

    "UNKNOWN_COMMIT_NO_RETRY",

    async () => {

      const f = fixture();

      f.writer = async () =>

        deny("CONTENT_COMMIT_OUTCOME_UNKNOWN");

      const r = await f.submit();

      assert.equal(r.stage, "UNCONFIRMED");

      assert.equal(

        r.code,

        "CONTENT_COMMIT_OUTCOME_UNKNOWN"

      );

      assert.equal(await f.submit(), r);

      assert.equal(f.calls, 1);

      assert.equal(f.emits, 0);

    }

  );

  /* 09 - Invalid COMMIT proof */

  await check(

    "INVALID_COMMIT_PROOF_NO_RETRY",

    async () => {

      const f = fixture();

      f.writer = async () =>

        f.ack({ requestId: "wrong" });

      const r = await f.submit();

      assert.equal(r.stage, "UNCONFIRMED");

      assert.equal(await f.submit(), r);

      assert.equal(f.calls, 1);

      assert.equal(f.emits, 0);

    }

  );

  /* 10 - Authority changed after COMMIT */

  await check(

    "AUTHORITY_CHANGED_AFTER_COMMIT_NO_EMIT",

    async () => {

      const f = fixture();

      f.writer = async args => {

        f.account = {

          ...f.account,

          authVersion: "lab-auth-2"

        };

        assert.equal(

          args.assertAuthorized(),

          false

        );

        return f.ack();

      };

      assert.equal(

        (await f.submit()).stage,

        "COMMITTED"

      );

      assert.equal(f.emits, 0);

    }

  );

  /* 11 - Realtime failure must not replay SQL */

  await check(

    "EMIT_FAILURE_DOES_NOT_REPLAY_COMMIT",

    async () => {

      const f = fixture();

      f.emitter = async () =>

        deny("EMIT_FAILED");

      const r = await f.submit();

      assert.equal(r.stage, "COMMITTED");

      assert.equal(

        r.delivery,

        "EMIT_UNCONFIRMED"

      );

      assert.equal(await f.submit(), r);

      assert.equal(f.calls, 1);

      assert.equal(f.emits, 1);

    }

  );

  assert.equal(count, 11);

  return count;

}

/* ==========================================
   MAIN
========================================== */

async function main() {

  gate();

  prepare();

  const count = await suite();

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_NOTIFICATION_CONTROLLER_PREFLIGHT",

    passed: count,

    expected: 11,

    notificationCandidateSha256:
      candidateSha,

    notificationCandidateDiscovered: true,

    notificationCandidateLocked: false,

    stableEventIdVerified: true,

    stablePayloadVerified: true,

    concurrentSubmissionVerified: true,

    commitConfirmationContractVerified: true,

    unknownOutcomeRetryBlocked: true,

    replayEventSuppressed: true,

    syntheticWriter: true,

    actualNotificationWriterExecuted: false,

    actualSqlIdempotencyVerified: false,

    actualSqlReceiptReconciliationVerified: false,

    durableIntentRestartVerified: false,

    closeRoomAsyncIntegrationVerified: false,

    newPreflightChecks: count,

    newIntegrationChecks: 0,

    inheritedRegressionCountedAgain: false,

    databaseConnections: 0,

    newBusinessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

}

main().catch(error => {

  console.error(

    "[5C.2A FAIL]",

    phase,

    error.stack || error.message

  );

  process.exitCode = 1;

});
