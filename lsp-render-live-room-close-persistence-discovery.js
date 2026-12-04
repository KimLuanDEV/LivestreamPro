"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3A

   CLOSE ROOM PERSISTENCE SOURCE DISCOVERY

   OFFLINE ONLY
   NO DATABASE CONNECTION
   NO STORAGE MUTATION
   NO APPLICATION BOOT
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const vm = require("node:vm");
const Module = require("node:module");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.3B.3B.5B.3A";

const ROOT = "/opt/render/project/src";

const MEMBERSHIP =
  "lsp-render-live-room-membership-lab.js";

const V2 =
  "lsp-live-state-journal-candidate.js";

const GEN =
  "lsp-render-live-room-persistence-journal-finalization-lab.js";

const FINALIZATION_RUNTIME =
  "lsp-render-live-room-persistence-journal-finalization-runtime-lab.js";

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  [MEMBERSHIP]:
    "060d31990575d500a27abb197736570d78de24f4cfa8ca6e42b7babd0bbbdebc",

  "lsp-render-live-room-live-stop-lab.js":
    "7105a528ea9da81682cb3bceaf69621172c4bec814793ab58a17bc017b7ff2bb",

  "lsp-render-live-room-host-recovery-lab.js":
    "14c0daa5162b5c46d55444863f6cebd410135ada8282331aa2467318681c7404",

  [V2]:
    "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea",

  [GEN]:
    "d25932e4b2dc906952dc36bda3b329a8c81eb67432ab67212d3c9127b3796b08",

  [FINALIZATION_RUNTIME]:
    "05676c8afee9be52222e510a38d192c0684a81e1b0c6abc15b6d2b4acdd7140c"

});

const GENERATED = Object.freeze({

  membershipStop:
    "0607775247c64dc5ef24ea98d2acd5008ebba861c746caa05562c57e82d619bf",

  membershipJoin:
    "5258255634170796b00de8387e68ddb8c88330849ab2b4d6042af58b6b2ce697",

  membershipCombined:
    "73745314620c3bcf15034a860ea3c7172a3d909acafcd9e40939d627bf7297f0",

  journalV3:
    "1e09a315c958a9e10bbceb4e533f27f0af3b965ed8f147af65c79c3c1dba20b5"

});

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
    "10",

  LAB_ADMIN_TOPUP_REPO_SHA:
    "f302097befeb838db5d7250e4b30941a9d008f28a18c75ed9865513527452803",

  LAB_AGENT_HTTP_SHA:
    "1fa523a76485db06219ddc0337cf3f6bba0269f3abc4fa4a2337cbdb1f72783a",

  LAB_AGENT_REALTIME_SHA:
    "359169399a4b4a0c0910a7fb99fac508c58e981997bfd1b358696fe04067c2b7"

});

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

let phase = "START";

let captured = null;
let completed = false;

/* ==========================================
   STRICT OFFLINE GATE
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

}

/* ==========================================
   SOURCE FINGERPRINT
========================================== */

function pinned(name) {

  assert.ok(Object.hasOwn(PIN, name));

  const bytes = fs.readFileSync(
    path.join(ROOT, name)
  );

  assert.equal(

    hash(bytes),

    PIN[name],

    "SOURCE_PIN_CHANGED:" + name

  );

  return bytes;

}

function once(source, before, after) {

  assert.equal(

    source.split(before).length,

    2,

    "SOURCE_ANCHOR_CHANGED:" + hash(before)

  );

  return source.replace(
    before,
    () => after
  );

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

function printSource(name, source) {

  console.log(
    "\n========== BEGIN " + name + " =========="
  );

  console.log("[SHA256]", hash(source));

  console.log(source);

  console.log(
    "========== END " + name + " ==========\n"
  );

}

/* ==========================================
   REGENERATE PINNED JOURNAL V3

   Do not instantiate storage.
   Do not call removeRoom.
========================================== */

function buildJournalV3() {

  phase = "JOURNAL_V3_SOURCE";

  const mod = { exports: {} };

  vm.compileFunction(

    pinned(GEN).toString("utf8"),

    ["require", "module", "__dirname"]

  )(require, mod, ROOT);

  assert.equal(

    typeof mod.exports.buildCandidate,

    "function"

  );

  const source = mod.exports.buildCandidate(
    pinned(V2)
  );

  assert.equal(

    hash(source),

    GENERATED.journalV3,

    "JOURNAL_V3_GENERATED_PIN_CHANGED"

  );

  vm.compileFunction(source, ["module"]);

  console.log(
    "[JOURNAL V3 GENERATED PIN] MATCH"
  );

  return source;

}

/* ==========================================
   CAPTURE ACTUAL MEMBERSHIP SOURCE

   Modify controller source in memory only.
   Inherited --check mode remains unchanged.
========================================== */

function captureMembership() {

  phase = "MEMBERSHIP_SOURCE";

  let source = pinned(MEMBERSHIP)
    .toString("utf8");

  source = once(

    source,

    "  m.prepareMembership =\n    prepareMembership;",

    `  m.prepareMembership = (recovery, stopSource) => {

    prepareMembership(recovery, stopSource);

    module.captureSources(

      stopCandidate,

      joinCandidate

    );

  };`

  );

  new vm.Script(Module.wrap(source));

  const filename =
    path.join(ROOT, MEMBERSHIP);

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths = Module._nodeModulePaths(ROOT);

  m.captureSources = (stop, join) => {

    assert.equal(captured, null);

    assert.equal(typeof stop, "string");
    assert.equal(typeof join, "string");

    assert.equal(

      hash(stop),

      GENERATED.membershipStop,

      "MEMBERSHIP_STOP_PIN_CHANGED"

    );

    assert.equal(

      hash(join),

      GENERATED.membershipJoin,

      "MEMBERSHIP_JOIN_PIN_CHANGED"

    );

    assert.equal(

      hash(JSON.stringify([stop, join])),

      GENERATED.membershipCombined,

      "MEMBERSHIP_COMBINED_PIN_CHANGED"

    );

    captured = Object.freeze({
      stop,
      join
    });

  };

  m._compile(source, filename);

  assert.equal(
    process.exitCode || 0,
    0
  );

  assert.ok(
    captured,
    "MEMBERSHIP_SOURCE_NOT_CAPTURED"
  );

  console.log(
    "[MEMBERSHIP GENERATED SOURCES] MATCH"
  );

  return captured;

}

/* ==========================================
   ACTUAL CLOSE ROOM SOURCE DISCOVERY
========================================== */

function discover(journal, membership) {

  phase = "CLOSE_ROOM_DISCOVERY";

  const close = section(

    membership.stop,

    'function closeRoom(roomId, reason = "host_left") {',

    'socket.on("live-stop", (data = {}) => {'

  );

  const stop = section(

    membership.stop,

    'socket.on("live-stop", (data = {}) => {',

    "return closeRoom;"

  );

  printSource(
    "ACTUAL_MEMBERSHIP_CLOSE_ROOM",
    close
  );

  printSource(
    "ACTUAL_MEMBERSHIP_LIVE_STOP",
    stop
  );

  printSource(
    "ACTUAL_GENERATED_JOURNAL_V3",
    journal
  );

  /*
   * Inspect existing closing-room fences.
   */

  const joinLines =
    membership.join.split("\n");

  const indices = new Set();

  for (let i = 0; i < joinLines.length; i++) {

    if (

      /lspLifecycleClosing|room_closing/
        .test(joinLines[i])

    ) {

      for (

        let n = Math.max(0, i - 8);

        n <= Math.min(
          joinLines.length - 1,
          i + 8
        );

        n++

      ) {

        indices.add(n);

      }

    }

  }

  console.log(
    "\n========== JOIN FENCE REFERENCES =========="
  );

  for (const i of [...indices].sort((a, b) => a - b)) {

    console.log(
      `${i + 1}: ${joinLines[i]}`
    );

  }

  /*
   * Inspect production source references.
   * Read only. Never execute server.js.
   */

  const serverLines = pinned("server.js")
    .toString("utf8")
    .split("\n");

  console.log(
    "\n========== SERVER BOUNDARY REFERENCES =========="
  );

  for (let i = 0; i < serverLines.length; i++) {

    if (

      /\b(?:closeRoom|loadLiveState|saveLiveState)\s*\(/
        .test(serverLines[i])

    ) {

      console.log(
        `${i + 1}: ${serverLines[i]}`
      );

    }

  }

}

/* ==========================================
   MAIN
========================================== */

function main() {

  phase = "GATE";

  gate();

  console.log("[OFFLINE GATE] PASS");

  phase = "SOURCE_PINS";

  for (const name of Object.keys(PIN)) {

    pinned(name);

    console.log(
      "[SOURCE PIN]",
      name,
      "MATCH"
    );

  }

  const journal = buildJournalV3();

  const membership = captureMembership();

  discover(journal, membership);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "CLOSE_PERSISTENCE_SOURCE_DISCOVERED",

    membershipStopSha256:
      GENERATED.membershipStop,

    membershipJoinSha256:
      GENERATED.membershipJoin,

    membershipCombinedSha256:
      GENERATED.membershipCombined,

    journalV3Sha256:
      GENERATED.journalV3,

    closePersistenceOverlayGenerated:
      false,

    closePersistenceOverlayLocked:
      false,

    newIntegrationChecks: 0,

    newPreflightChecks: 0,

    inheritedRegressionCountedAgain:
      false,

    storageMutation: false,

    databaseConnections: 0,

    newBusinessCommits: 0,

    actualWriterEnabled: false,

    fullApplicationBoot: false,

    productionCutover: false

  }, null, 2));

  completed = true;

}

process.once("beforeExit", () => {

  if (!completed) {

    process.exitCode = 1;

  }

});

try {

  main();

} catch (error) {

  console.error(

    "[5B.3A DISCOVERY FAIL]",

    phase,

    error.stack || error.message

  );

  process.exitCode = 1;

}
