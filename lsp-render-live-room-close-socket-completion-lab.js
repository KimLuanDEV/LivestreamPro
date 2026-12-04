"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5C.3B.5B

   ACTUAL SOCKET.IO DURABLE COMPLETION
   INDEPENDENT LAB ADMISSION FENCE

   ACTUAL JOURNAL V3
   ACTUAL SOCKET TRANSPORT
   SYNTHETIC SQL / PK / VOICE ADAPTERS

   NO DATABASE CONNECTION
   NO AUTOMATIC REPLAY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");
const { spawnSync } = require("node:child_process");

const ROOT = "/opt/render/project/src";

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5C.3B.5B";

const BRIDGE =
  "lsp-render-live-room-close-sql-bridge-lab.js";

const DURABLE =
  "lsp-render-live-room-close-durable-completion-lab.js";

const PIN = Object.freeze({

  [BRIDGE]:
    "4ab960fc87e6b911f7a6590f1a94ea6d7f0ff601b4d81c113835e690d36b66ce",

  [DURABLE]:
    "1287af5b333f038321c3be238431dad8741ad361dfa70e6866ed830aecad238a",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  closeProgram:
    "0ad9d92e4c173a401ef59d5c39f560c0640a8becc8dddab02abcc8ef30cb8e64"

});

const ENV = Object.freeze({

  RENDER_SERVICE_NAME:
    "lsp-application-lab-v22",

  RENDER_SERVICE_TYPE: "worker",

  RENDER_GIT_BRANCH:
    "lsp-application-lab-v22",

  LSP_APPLICATION_LAB:
    "V22_RENDER_ISOLATED",

  LSP_WALLET_AUTHORITY: "JSON",

  LSP_RUNTIME_WRITER_ENABLED: "false",

  LSP_PG_REQUIRED_MANIFEST: "10",

  LAB_ADMIN_TOPUP_REPO_SHA:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  LAB_AGENT_HTTP_SHA:
    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

  LAB_AGENT_REALTIME_SHA:
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

});

const SCOPE =
  "ACTUAL_SOCKET_LAB_SYNTHETIC_RECEIPT";

const sha = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

let phase = "START";
let evidenceDir = null;
let active = null;

/* ==========================================
   01 - STRICT OFFLINE ISOLATION
========================================== */

function gate() {

  assert.equal(process.cwd(), ROOT);
  assert.equal(__dirname, ROOT);

  for (const [key, value] of Object.entries(ENV)) {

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

}

function childEnv() {

  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    ...ENV
  };

}

/* ==========================================
   02 - LOCKED SOURCE HELPERS
========================================== */

function pinned(name) {

  const raw = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(
    sha(raw),
    PIN[name],
    "SOURCE_CHANGED:" + name
  );

  return raw.toString("utf8");

}

function once(source, before, after) {

  assert.equal(
    source.split(before).length,
    2,
    "ANCHOR_CHANGED:" + sha(before)
  );

  return source.replace(
    before,
    () => after
  );

}

function prefix(source, anchor) {

  assert.equal(
    source.split(anchor).length,
    2,
    "ENTRYPOINT_ANCHOR_CHANGED"
  );

  return source.slice(
    0,
    source.indexOf(anchor)
  );

}

function compile(name, source, extra = {}) {

  const filename = path.join(ROOT, name);

  new vm.Script(Module.wrap(source));

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths = Module._nodeModulePaths(ROOT);

  Object.assign(m, extra);

  m._compile(source, filename);

  return m;

}

/* ==========================================
   03 - PRIVATE SOCKET FIXTURE
========================================== */

function fixtureGuard(dir) {

  assert.equal(
    fs.realpathSync(dir),
    dir
  );

  const parent = path.dirname(dir);

  assert.equal(
    path.dirname(parent),
    fs.realpathSync(os.tmpdir())
  );

  assert.match(
    path.basename(parent),
    /^lsp-close-sql-bridge-[a-zA-Z0-9]+$/
  );

  assert.match(
    path.basename(dir),
    /^case-\d+$/
  );

  for (const p of [parent, dir]) {

    const st = fs.lstatSync(p);

    assert.ok(st.isDirectory());

    assert.equal(
      st.uid,
      process.getuid()
    );

    assert.equal(st.mode & 0o077, 0);

  }

}

/* ==========================================
   04 - REUSE DURABLE MARKER ENGINE

   No inherited test suite execution.
   All transformations remain in RAM.
========================================== */

function loadMarkerEngine() {

  let s = prefix(
    pinned(DURABLE),
    "function readFresh(dir) {"
  );

  const start = "function fixtureGuard(dir) {";
  const end = "function syncDir(dir) {";

  assert.equal(s.split(start).length, 2);
  assert.equal(s.split(end).length, 2);

  const a = s.indexOf(start);
  const b = s.indexOf(end);

  assert.ok(b > a);

  s = s.slice(0, a) + `

function fixtureGuard(dir) {

  module.guard(dir);

  assert.deepEqual(
    readJson(path.join(dir, "completion-scope.json")),
    { scope: "${SCOPE}" }
  );

}

` + s.slice(b);

  /*
   * Actual bridge journal is in case-N,
   * not case-N/journal.
   */

  s = once(
    s,

    'const journal = path.join(dir, "journal");',

    "const journal = dir;"
  );

  assert.equal(
    s.split('"SYNTHETIC_LAB_ONLY"').length,
    3
  );

  s = s.replaceAll(
    '"SYNTHETIC_LAB_ONLY"',
    JSON.stringify(SCOPE)
  );

  /*
   * Require observed lifecycle postconditions
   * in addition to the operation binding.
   */

  s = once(
    s,

    "completedEffects: [...EFFECTS]",

    `completedEffects: [...EFFECTS],

    observations: {

      roomClosedEvents: 2,
      endedStatsEvents: 1,

      pkAdapterCalls: 1,
      voiceAdapterCalls: 1,

      membershipRemoved: true,
      roomRemoved: true

    }`
  );

  /*
   * Narrow fault injection capability.
   * Only the DONE marker link is injectable.
   */

  s = once(
    s,

    "fs.linkSync(temp, file);",

    "module.linkDone(temp, file);"
  );

  s += `

module.exports = {
  loadBinding,
  readJson,
  writeNew,
  discover,
  effectProof,
  persistDone,
  inspectStartup
};

`;

  return compile(DURABLE, s, {

    guard: fixtureGuard,

    linkDone(temp, file) {

      assert.ok(active);

      assert.equal(
        path.dirname(temp),
        active.c.dir
      );

      assert.equal(
        file,
        path.join(active.c.dir, "done.json")
      );

      /*
       * Independent proof:
       * marker cannot precede room removal.
       */

      assert.equal(
        active.c.rooms.has(active.c.roomId),
        false
      );

      assert.equal(active.fenced, true);

      active.linkAttempts++;

      if (active.options.failMarkerLink) {

        throw Object.assign(
          new Error("LAB_MARKER_LINK_EIO"),
          { code: "EIO" }
        );

      }

      fs.linkSync(temp, file);

    }

  }).exports;

}

/* ==========================================
   05 - PINNED ACTUAL SOCKET BRIDGE

   Capture actual generated close program.
   Never execute SQL bridge main().
========================================== */

function loadBridge() {

  let s = prefix(
    pinned(BRIDGE),
    '\nif (process.argv[2] === "--capture") {'
  );

  s = once(
    s,

    "  const m = compile(ASYNC, s);",

    `  s = module.extendHarness(s);

  const m = compile(ASYNC, s);`
  );

  s = once(
    s,

    "stop: buildCloseProgram(programs.stop)",

    "stop: module.verifyClose(buildCloseProgram(programs.stop))"
  );

  s += `

module.exports = {
  capturePrograms,
  loadBinding,
  buildHarness,
  evidencePath: () => evidenceDir
};

`;

  return compile(BRIDGE, s, {

    verifyClose(program) {

      assert.equal(
        sha(program),
        PIN.closeProgram,
        "GENERATED_CLOSE_PROGRAM_CHANGED"
      );

      return program;

    },

    extendHarness(source) {

      const result = once(

        source,

        "delayedDeletes.push(callback);",

        "delayedDeletes.push(module.wrapRemoval(callback));"

      );

      new vm.Script(Module.wrap(result));

      console.log(
        "[SOCKET COMPLETION HARNESS SHA256]",
        sha(result)
      );

      return result;

    }

  }).exports;

}

/* ==========================================
   06 - FRESH PROCESS STARTUP READBACK
========================================== */

function readFresh(dir) {

  const child = spawnSync(

    process.execPath,

    [
      __filename,
      "--inspect-fixture",
      dir
    ],

    {
      cwd: ROOT,

      env: childEnv(),

      encoding: "utf8",

      timeout: 30000,

      maxBuffer: 1024 * 1024

    }

  );

  assert.equal(child.error, undefined);
  assert.equal(child.signal, null);

  assert.equal(
    child.status,
    0,
    child.stderr
  );

  const result = JSON.parse(
    child.stdout.trim()
  );

  assert.notEqual(result.pid, process.pid);

  return result;

}

/* ==========================================
   07 - SYNTHETIC NOTIFICATION COMMIT

   No PostgreSQL driver.
   No Content Writer invocation.
========================================== */

function syntheticBridge(marker) {

  return {

    uid: "lab-host",

    authVersion: "lab-auth-v1",

    async append(args, intent, options) {

      assert.ok(active);

      const { c } = active;

      assert.equal(args.actorUid, intent.ownerUid);

      assert.equal(args.targetUid, intent.ownerUid);

      assert.equal(args.eventId, intent.eventId);

      assert.deepEqual(args.payload, intent.payload);

      assert.equal(args.assertAuthorized(), true);

      assert.deepEqual(
        marker.discover(c.dir, active.binding),
        intent
      );

      assert.equal(active.submissions, 0);

      active.submissions++;

      const itemKey = "101";

      marker.writeNew(

        path.join(c.dir, "receipt-proof.json"),

        {

          receipt: {

            status: "COMMITTED",

            intent,

            itemKey

          },

          inbox: {

            status: "PRESENT_MATCH",

            itemKey

          }

        }

      );

      /*
       * Simulate committed outcome
       * with lost acknowledgement.
       */

      if (options.noticeUnknown) {

        throw Object.assign(

          new Error(
            "CONTENT_COMMIT_OUTCOME_UNKNOWN"
          ),

          {
            code:
              "CONTENT_COMMIT_OUTCOME_UNKNOWN"
          }

        );

      }

      return {

        ok: true,

        committed: true,

        replayed: false,

        requestId: intent.requestId,

        itemKey

      };

    }

  };

}

/* ==========================================
   08 - INDEPENDENT ADMISSION PROBE

   LAB-ONLY Socket.IO event.
   Never creates or joins a real room.
========================================== */

function installProbe(state, marker, binding) {

  const { c } = state;

  c.host.serverSocket.on(

    "lab:completion-admission",

    (request, ack) => {

      if (typeof ack !== "function") return;

      let eligible = false;

      try {

        const intent = state.completedIntent;

        if (

          state.fenced === false &&

          intent &&

          request?.roomId === intent.roomId &&

          request?.operationId ===
            intent.operationId &&

          request?.ownerUid === intent.ownerUid &&

          request?.liveStartTs ===
            intent.liveStartTs &&

          request?.revision === intent.revision &&

          !c.rooms.has(c.roomId)

        ) {

          const observed = marker.inspectStartup(
            c.dir,
            binding
          );

          eligible =
            observed.status === "VERIFIED_LAB_DONE" &&
            observed.admissionEligible === true &&
            observed.operationId === intent.operationId;

        }

      } catch {

        eligible = false;

      }

      ack({

        eligible,

        productionAdmissionAllowed: false,

        notificationSubmissionAllowed: false

      });

    }

  );

}

async function probe(c, intent) {

  const result = await c.host.client

    .timeout(4000)

    .emitWithAck(
      "lab:completion-admission",
      intent
    );

  assert.equal(
    result.productionAdmissionAllowed,
    false
  );

  assert.equal(
    result.notificationSubmissionAllowed,
    false
  );

  return result.eligible;

}

/* ==========================================
   09 - OBSERVED LIFECYCLE POSTCONDITIONS
========================================== */

function countEffect(c, name) {

  return c.trace.filter(
    value => value === "effect:" + name
  ).length;

}

function getObservations(c) {

  return {

    roomClosedEvents:
      c.eventCount("room-closed"),

    endedStatsEvents:
      c.eventCount("live-ended-stats"),

    pkAdapterCalls:
      countEffect(c, "pk"),

    voiceAdapterCalls:
      countEffect(c, "voice"),

    membershipRemoved:

      !c.io.sockets.adapter.rooms.has(c.roomId) &&

      [c.host, c.viewer].every(
        connection =>
          !connection.serverSocket.rooms.has(c.roomId) &&
          connection.serverSocket.data.roomId === undefined
      ),

    roomRemoved:
      !c.rooms.has(c.roomId)

  };

}

/* ==========================================
   10 - DELAYED REMOVAL COMPLETION

   No duplicate callback execution.
   No marker before actual room removal.
   Fence survives marker write failure.
========================================== */

function wrapRemoval(callback, h, marker, binding) {

  assert.ok(active);

  const state = active;
  const { c } = state;

  const originalAttempt = h.getAttempt(c);

  const originalProof =
    c.room.lspClosePersistenceProof;

  const originalAdmission =
    originalAttempt.admission;

  let consumed = false;

  return async function completeRemoval() {

    if (consumed) {

      return {
        status: "DUPLICATE_CALLBACK_DENIED"
      };

    }

    consumed = true;

    try {

      assert.equal(state.fenced, true);

      assert.equal(
        c.rooms.get(c.roomId),
        c.room,
        "ROOM_GENERATION_CHANGED"
      );

      assert.equal(
        h.getAttempt(c),
        originalAttempt
      );

      assert.equal(
        c.room.lspClosePersistenceProof,
        originalProof
      );

      assert.equal(
        c.admissions.get(c.roomId),
        originalAdmission
      );

      assert.equal(
        originalAttempt.stage,
        "DONE"
      );

      /*
       * Existing DONE is only RAM lifecycle
       * progress, not durable completion.
       */

      const intent = marker.discover(
        c.dir,
        binding
      );

      assert.deepEqual(
        originalAttempt.notificationIntent,
        intent
      );

      assert.equal(
        originalAttempt.notificationResult.stage,
        "COMMITTED"
      );

      assert.equal(
        originalAttempt.notificationResult.requestId,
        intent.requestId
      );

      assert.equal(
        intent.ownerUid,
        originalAttempt.ownerUid
      );

      assert.equal(
        intent.liveStartTs,
        originalAttempt.liveStartTs
      );

      assert.equal(
        originalProof.operationId,
        intent.operationId
      );

      assert.equal(
        originalProof.revision,
        intent.revision
      );

      /*
       * Observe actual transport, events,
       * cleanup and synthetic adapter calls.
       */

      await h.assertFinished(c);

      /*
       * Recheck identity after async flush.
       */

      assert.equal(
        c.rooms.get(c.roomId),
        c.room
      );

      assert.equal(
        h.getAttempt(c),
        originalAttempt
      );

      assert.equal(
        c.admissions.get(c.roomId),
        originalAdmission
      );

      assert.equal(
        c.room.lspClosePersistenceProof,
        originalProof
      );

      assert.equal(
        c.room.lspLifecycleClosing,
        true
      );

      assert.equal(c.room.liveStartTs, null);
      assert.equal(c.room.broadcasterId, null);

      assert.equal(c.room.viewers.size, 0);

      assert.equal(
        c.room.viewerProfiles.size,
        0
      );

      assert.equal(
        countEffect(c, "pk-invites"),
        1
      );

      /*
       * Execute the actual inherited
       * generation-guarded removal callback.
       */

      state.removalCalls++;

      callback();

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

      const observed = getObservations(c);

      const effects = {

        ...marker.effectProof(intent),

        observations: observed

      };

      /*
       * Validate observed postconditions.
       */

      assert.deepEqual(
        effects,
        marker.effectProof(intent)
      );

      const receipt = marker.readJson(
        path.join(c.dir, "receipt-proof.json")
      );

      assert.deepEqual(
        receipt.receipt.intent,
        intent
      );

      assert.equal(
        receipt.receipt.itemKey,
        originalAttempt.notificationResult.itemKey
      );

      marker.writeNew(

        path.join(c.dir, "effect-proof.json"),

        effects

      );

      /*
       * Durable completion follows removal,
       * not the old RAM DONE assignment.
       */

      const done = marker.persistDone(
        c.dir,
        binding
      );

      assert.equal(done.created, true);
      assert.equal(done.marker.status, "DONE");

      const verified = marker.inspectStartup(
        c.dir,
        binding
      );

      assert.equal(
        verified.status,
        "VERIFIED_LAB_DONE"
      );

      assert.equal(
        verified.operationId,
        intent.operationId
      );

      /*
       * Fence is released only after
       * durable write and positive readback.
       */

      state.completedIntent =
        Object.freeze(intent);

      state.fenced = false;

      return {

        status: "DURABLE_DONE",

        operationId: intent.operationId

      };

    } catch (error) {

      state.fenced = true;

      state.completionError =
        error.code || error.name;

      return {

        status: "COMPLETION_BLOCKED",

        code: state.completionError

      };

    }

  };

}

/* ==========================================
   11 - INDEPENDENT NEW TEST SUITE
========================================== */

async function suite(harness, marker, binding) {

  const h = harness.exports;

  const checks = [];

  function pass(name) {

    assert.ok(!checks.includes(name));

    checks.push(name);

    console.log(
      "[5C.3B.5B]",
      name,
      "PASS"
    );

  }

  function noMarker(c) {

    assert.equal(
      fs.existsSync(
        path.join(c.dir, "done.json")
      ),
      false
    );

  }

  function startupFenced(result) {

    assert.equal(
      result.status,
      "RECOVERY_FENCED"
    );

    assert.equal(
      result.admissionEligible,
      false
    );

    assert.equal(
      result.notificationSubmissionAllowed,
      false
    );

  }

  async function runCase(name, options, test) {

    phase = name;

    await h.runCase(

      name,

      options,

      async c => {

        fixtureGuard(c.dir);

        marker.writeNew(

          path.join(
            c.dir,
            "completion-scope.json"
          ),

          { scope: SCOPE }

        );

        const state = {

          c,
          binding,
          options,

          fenced: true,

          submissions: 0,

          removalCalls: 0,

          linkAttempts: 0,

          completedIntent: null,

          completionError: null

        };

        assert.equal(active, null);

        active = state;

        installProbe(
          state,
          marker,
          binding
        );

        try {

          await test(c, state);

        } finally {

          active = null;

        }

      }

    );

  }

  harness.bridge =
    syntheticBridge(marker);

  harness.wrapRemoval = callback =>

    wrapRemoval(
      callback,
      h,
      marker,
      binding
    );

  /* ========================================
     CASE 01 - NORMAL SOCKET COMPLETION
  ======================================== */

  await runCase(

    "NORMAL_DURABLE_COMPLETION",

    { holdNotice: true },

    async (c, state) => {

      await c.stop();

      const attempt =
        h.assertWaitingForNotice(c);

      const intent =
        attempt.notificationIntent;

      noMarker(c);

      assert.equal(
        await probe(c, intent),
        false
      );

      pass(
        "PENDING_NOTIFICATION_RETAINS_DURABLE_FENCE"
      );

      /* 02 - Duplicate request while pending. */

      await c.stop();

      assert.equal(c.notice.calls, 1);

      assert.equal(state.submissions, 0);

      assert.equal(state.removalCalls, 0);

      noMarker(c);

      pass(
        "DUPLICATE_PENDING_STOP_CANNOT_CREATE_MARKER"
      );

      c.notice.release();

      assert.equal(
        await attempt.completion,
        true
      );

      assert.equal(attempt.stage, "DONE");

      assert.equal(state.submissions, 1);

      assert.equal(c.delayedDeletes.length, 1);

      assert.equal(
        c.rooms.get(c.roomId),
        c.room
      );

      noMarker(c);

      assert.equal(
        await probe(c, intent),
        false
      );

      pass(
        "RAM_DONE_BEFORE_REMOVAL_REMAINS_FENCED"
      );

      /* 04 - Actual socket lifecycle observed. */

      await h.assertFinished(c);

      const before = getObservations(c);

      assert.equal(
        before.roomClosedEvents,
        2
      );

      assert.equal(
        before.endedStatsEvents,
        1
      );

      assert.equal(
        before.membershipRemoved,
        true
      );

      assert.equal(before.roomRemoved, false);

      noMarker(c);

      pass(
        "OBSERVED_SOCKET_CLEANUP_ALONE_NOT_DURABLE_DONE"
      );

      /* Startup still blocked before callback. */

      startupFenced(readFresh(c.dir));

      /* 05 - Actual delayed removal. */

      const done =
        await c.delayedDeletes[0]();

      assert.equal(
        done.status,
        "DURABLE_DONE"
      );

      assert.equal(state.removalCalls, 1);
      assert.equal(state.linkAttempts, 1);

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

      assert.equal(

        marker.readJson(
          path.join(c.dir, "done.json")
        ).operationId,

        intent.operationId

      );

      pass(
        "ROOM_REMOVAL_PRECEDES_DURABLE_MARKER"
      );

      /* 06 - Matching operation probe only. */

      assert.equal(
        await probe(c, intent),
        true
      );

      assert.equal(

        await probe(c, {

          ...intent,

          operationId:
            crypto.randomUUID()

        }),

        false

      );

      assert.equal(

        await probe(c, {

          ...intent,

          liveStartTs:
            intent.liveStartTs + 1

        }),

        false

      );

      pass(
        "DURABLE_ADMISSION_MATCHES_BOUND_GENERATION"
      );

      /* 07 - Duplicate callback denied. */

      const markerBytes = fs.readFileSync(
        path.join(c.dir, "done.json")
      );

      assert.equal(

        (await c.delayedDeletes[0]()).status,

        "DUPLICATE_CALLBACK_DENIED"

      );

      assert.equal(state.removalCalls, 1);

      assert.equal(state.linkAttempts, 1);

      assert.equal(state.submissions, 1);

      assert.deepEqual(

        fs.readFileSync(
          path.join(c.dir, "done.json")
        ),

        markerBytes

      );

      pass(
        "DUPLICATE_REMOVAL_CANNOT_REPEAT_COMPLETION"
      );

      /* 08 - Fresh startup readback. */

      const fresh = readFresh(c.dir);

      assert.equal(
        fresh.status,
        "VERIFIED_LAB_DONE"
      );

      assert.equal(
        fresh.operationId,
        intent.operationId
      );

      assert.equal(
        fresh.admissionEligible,
        true
      );

      assert.equal(
        fresh.notificationSubmissionAllowed,
        false
      );

      assert.equal(
        fresh.productionAdmissionAllowed,
        false
      );

      pass(
        "FRESH_PROCESS_VERIFIES_OBSERVED_SOCKET_COMPLETION"
      );

    }

  );

  /* ========================================
     CASE 02 - UNKNOWN COMMIT ACK
  ======================================== */

  await runCase(

    "UNKNOWN_NOTIFICATION",

    { noticeUnknown: true },

    async (c, state) => {

      await c.stop();

      const attempt = h.getAttempt(c);

      assert.equal(
        await attempt.completion,
        false
      );

      assert.equal(attempt.stage, "BLOCKED");

      assert.equal(

        attempt.notificationResult.code,

        "CONTENT_COMMIT_OUTCOME_UNKNOWN"

      );

      const receipt = marker.readJson(
        path.join(c.dir, "receipt-proof.json")
      );

      assert.equal(
        receipt.receipt.status,
        "COMMITTED"
      );

      await c.stop();

      assert.equal(state.submissions, 1);

      assert.equal(c.delayedDeletes.length, 0);

      assert.equal(state.removalCalls, 0);

      noMarker(c);

      startupFenced(readFresh(c.dir));

      assert.equal(

        await probe(
          c,
          attempt.notificationIntent
        ),

        false

      );

      pass(
        "UNKNOWN_ACK_POSITIVE_RECEIPT_CANNOT_OPEN_FENCE"
      );

    }

  );

  /* ========================================
     CASE 03 - PARTIAL SIDE EFFECT FAILURE
  ======================================== */

  await runCase(

    "SIDE_EFFECT_FAILURE",

    { failEffect: "voice" },

    async (c, state) => {

      await c.stop();

      const attempt = h.getAttempt(c);

      assert.equal(
        await attempt.completion,
        false
      );

      assert.equal(attempt.stage, "BLOCKED");

      assert.equal(state.submissions, 1);

      assert.equal(
        countEffect(c, "pk"),
        1
      );

      assert.equal(
        countEffect(c, "voice"),
        1
      );

      assert.equal(c.delayedDeletes.length, 0);

      noMarker(c);

      startupFenced(readFresh(c.dir));

      assert.equal(

        await probe(
          c,
          attempt.notificationIntent
        ),

        false

      );

      pass(
        "PARTIAL_EFFECT_FAILURE_DENIES_DURABLE_DONE"
      );

    }

  );

  /* ========================================
     CASE 04 - GENERATION REPLACEMENT
  ======================================== */

  await runCase(

    "GENERATION_REPLACEMENT",

    {},

    async (c, state) => {

      await c.stop();

      const attempt = h.getAttempt(c);

      assert.equal(
        await attempt.completion,
        true
      );

      const replacement = {

        ownerUid: attempt.ownerUid,

        liveStartTs:
          attempt.liveStartTs + 1000,

        lspLifecycleClosing: false

      };

      /*
       * Synthetic replacement to verify
       * stale timer isolation.
       */

      c.rooms.set(
        c.roomId,
        replacement
      );

      const result =
        await c.delayedDeletes[0]();

      assert.equal(
        result.status,
        "COMPLETION_BLOCKED"
      );

      assert.equal(
        c.rooms.get(c.roomId),
        replacement
      );

      assert.equal(state.removalCalls, 0);

      assert.equal(state.linkAttempts, 0);

      assert.equal(state.fenced, true);

      noMarker(c);

      assert.equal(

        await probe(
          c,
          attempt.notificationIntent
        ),

        false

      );

      pass(
        "STALE_REMOVAL_CANNOT_COMPLETE_REPLACEMENT"
      );

    }

  );

  /* ========================================
     CASE 05 - MARKER LINK FAILURE
  ======================================== */

  await runCase(

    "MARKER_LINK_FAILURE",

    { failMarkerLink: true },

    async (c, state) => {

      await c.stop();

      const attempt = h.getAttempt(c);

      assert.equal(
        await attempt.completion,
        true
      );

      const result =
        await c.delayedDeletes[0]();

      assert.equal(
        result.status,
        "COMPLETION_BLOCKED"
      );

      assert.equal(result.code, "EIO");

      assert.equal(state.removalCalls, 1);

      assert.equal(state.linkAttempts, 1);

      assert.equal(
        c.rooms.has(c.roomId),
        false
      );

      assert.equal(state.fenced, true);

      noMarker(c);

      startupFenced(readFresh(c.dir));

      assert.equal(

        await probe(
          c,
          attempt.notificationIntent
        ),

        false

      );

      assert.equal(

        (await c.delayedDeletes[0]()).status,

        "DUPLICATE_CALLBACK_DENIED"

      );

      assert.equal(state.submissions, 1);

      assert.equal(state.linkAttempts, 1);

      pass(
        "REMOVED_ROOM_WITH_MARKER_EIO_REMAINS_FENCED"
      );

    }

  );

  assert.equal(checks.length, 12);

  return checks;

}

/* ==========================================
   12 - MAIN CONTROLLER
========================================== */

async function main() {

  gate();

  const [mode, dir] = process.argv.slice(2);

  assert.ok([

    "--check",

    "--inspect-fixture"

  ].includes(mode));

  const marker = loadMarkerEngine();

  if (mode === "--inspect-fixture") {

    assert.equal(process.argv.length, 4);

    const binding = marker.loadBinding();

    console.log(JSON.stringify(

      marker.inspectStartup(
        dir,
        binding
      )

    ));

    return;

  }

  assert.equal(process.argv.length, 3);

  phase = "SOURCE_PINS";

  pinned("server.js");

  const bridge = loadBridge();

  phase = "CAPTURE_PROGRAMS";

  const programs =
    bridge.capturePrograms();

  const binding =
    bridge.loadBinding();

  phase = "SOCKET_HARNESS";

  const harness =
    bridge.buildHarness(
      programs,
      binding
    );

  evidenceDir = bridge.evidencePath();

  const checks = await suite(
    harness,
    marker,
    binding
  );

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_SOCKET_DURABLE_COMPLETION",

    passed: checks.length,

    newIntegrationChecks:
      checks.length,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain: false,

    actualSocketTransport: true,

    actualJournalV3: true,

    actualRoomMembershipCleanup: true,

    actualRoomRemovalCallback: true,

    observedLifecycleMarkerVerified: true,

    independentLabAdmissionFenceVerified: true,

    freshProcessReadback: true,

    markerFailureRetainsFence: true,

    syntheticReceiptProof: true,

    syntheticPkAdapter: true,

    syntheticVoiceAdapter: true,

    actualPostgresCompletionVerified: false,

    actualSigkillCompletionVerified: false,

    productionJoinFenceIntegrated: false,

    multiRoomRevisionSafetyVerified: false,

    automaticReplay: false,

    databaseConnections: 0,

    actualNewBusinessCommits: 0,

    productionCutover: false,

    evidenceDir

  }, null, 2));

}

main().catch(error => {

  console.error(

    "[5C.3B.5B FAIL]",

    phase,

    error.code || error.name,

    error.stack || error.message

  );

  process.exitCode = 1;

}).finally(() => {

  if (evidenceDir) {

    console.log(

      "[SOCKET COMPLETION EVIDENCE RETAINED]",

      evidenceDir

    );

  }

});