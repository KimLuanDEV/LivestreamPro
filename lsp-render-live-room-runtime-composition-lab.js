"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.1

   PROTECTED APPLICATION COMPOSITION
   PINNED LIVE ROOM ADAPTER
   EXISTING CONTROLLER WIRING

   NO APPLICATION BOOT
   NO DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const {
  execFileSync
} = require("node:child_process");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.1";

const ADAPTER =
  "lsp-render-live-room-account-adapter-lab.js";

const WIRING =
  "lsp-render-gift-pk-controller-wiring-lab.js";

const ZERO =
  "lsp-render-gift-pk-zero-boot-lab.js";

const PIN = Object.freeze({

  server:
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  baseline:
    "67080a1172ad906b0c2b64a22f0e1c2d191ba362318f973868dfa16b39798587",

  adapter:
    "17ef2ed06f880414c1d5517f1b49cf32db250fe9d996cdfd1a24050fe6740af3",

  adapterApplication:
    "62245bf73dacb7cfcec5839fa44e1502cd148605841cb58a631a0736cd05c6b1",

  viewer:
    "5f28c32cbaecfe4d82f894c563240ddab51d0b15a846a58ce7a1c17f562954c2",

  patchedViewer:
    "5e29ef5f1589ce8a28e6a45fbccb97ea7381ace5c6cf5669338e1b5ace892796",

  accountHelper:
    "96461acc17f8719d70d26549a1154bef55a6e19d49d5f51b6f32bbe964236b24",

  wiring:
    "d088eac9c7b8543dd27529d4754ff9546b9a917a7534f25d3ff2589cb71afcb1",

  zero:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  wiredAccount:
    "bbcc6df7302f48d8bb513eb4bf527553920f8319ce3244900e4501581e858837",

  wiredBoot:
    "271bf401b0ea98ffeac55d246337a26cd927930c6e5e11a80cd9121538a3e44d",

  giftPkApplication:
    "58b020ea20b64b3ec706f55d63a1b3a9b461972118c1e6c4af4f4ceeb3addc4a"

});

const START =
  'socket.on("viewer-join", ({ roomId, profile }) => {';

const PATCHED_START =
  'socket.on("viewer-join", async (data = {}) => {';

const END =
  'socket.on("viewer-mini-mode"';

const ACCOUNT_START =
  "async function lspReadLiveJoinAccount(includeWallet = false)";

const ACCOUNT_END =
  'socket.on("room-generate-id"';

const ACCESS_START =
  "function canAccessLiveRoomById(room, uid, db)";

const ACCESS_END =
  "function canAccessFriendLiveRoom(";

const checks = [];

let phase = "START";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");


function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[LIVE ROOM COMPOSITION]",
    name,
    "PASS"
  );

}


function readPinned(name, expected) {

  const file = path.join(__dirname, name);

  const bytes = fs.readFileSync(file);

  assert.equal(
    hash(bytes),
    expected,
    "PINNED_SOURCE_CHANGED"
  );

  return bytes.toString("utf8");

}


function replaceOnce(source, before, after) {

  assert.equal(
    source.split(before).length,
    2,
    "COMPOSITION_ANCHOR_CHANGED"
  );

  return source.replace(
    before,
    () => after
  );

}


function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2,
    "SECTION_START_NOT_UNIQUE"
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}


function syntax(source) {

  new vm.Script(
    Module.wrap(source)
  );

}


/* ==========================================
   INHERITED OFFLINE SAFETY GUARDS

   Verify completed gate-clear receipt.
   Never rerun old Auth/Registration COMMIT.
========================================== */

function verifyInherited() {

  phase = "INHERITED_OFFLINE_VERIFICATION";

  readPinned(
    "lsp-render-live-room-baseline-lab.js",
    PIN.baseline
  );

  readPinned(ADAPTER, PIN.adapter);

  readPinned(WIRING, PIN.wiring);

  readPinned(ZERO, PIN.zero);

  execFileSync(

    process.execPath,

    [
      path.join(__dirname, ADAPTER),
      "--check"
    ],

    {

      cwd: __dirname,

      env: process.env,

      stdio: "inherit",

      timeout: 60000

    }

  );

}


/* ==========================================
   LOAD VERIFIED ADAPTER HANDLER

   Reuse completed 4D.2A.
   Never regenerate adapter behavior.
========================================== */

function loadAdapter() {

  phase = "PINNED_ADAPTER_HANDLER";

  const source = readPinned(
    "server.js",
    PIN.server
  );

  readPinned(ADAPTER, PIN.adapter);

  const adapter = require(

    path.join(__dirname, ADAPTER)

  );

  const patched =
    adapter.patchApplication(source);

  assert.equal(
    hash(patched),
    PIN.adapterApplication
  );

  const originalHandler = section(
    source,
    START,
    END
  );

  const patchedHandler = section(
    patched,
    PATCHED_START,
    END
  );

  assert.equal(
    hash(originalHandler),
    PIN.viewer
  );

  assert.equal(
    hash(patchedHandler),
    PIN.patchedViewer
  );

  return Object.freeze({

    source,

    originalHandler,

    patchedHandler

  });

}


/* ==========================================
   COMPOSE WITH VERIFIED GIFT PK APPLICATION

   Preserve every byte outside viewer-join.
========================================== */

function compose(application) {

  const adapter = loadAdapter();

  assert.equal(
    hash(application),
    PIN.giftPkApplication,
    "GIFT_PK_APPLICATION_CHANGED"
  );

  const original = section(
    application,
    START,
    END
  );

  assert.equal(
    original,
    adapter.originalHandler,
    "GENERATED_VIEWER_HANDLER_CHANGED"
  );

  const result = replaceOnce(

    application,

    original,

    adapter.patchedHandler

  );

  syntax(result);

  return result;

}


/* ==========================================
   WIRING OVERLAY

   Preserve existing appSource validation.

   Only transform its verified return value.
========================================== */

function loadComposedWiring() {

  phase = "CONTROLLER_WIRING_OVERLAY";

  let source = readPinned(
    WIRING,
    PIN.wiring
  );

  source = replaceOnce(

    source,

    "return bridge.application;",

    `return module.liveRoomCompose(
      bridge.application
    );`

  );

  syntax(source);

  const filename =
    path.join(__dirname, WIRING);

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.liveRoomCompose = compose;

  m._compile(source, filename);

  return Object.freeze({

    api: m.exports,

    overlaySha256: hash(source)

  });

}


/* ==========================================
   PROVIDER SOURCE INVENTORY

   Source capabilities only.
   Does not assert actual provider readiness.
========================================== */

function providerInventory(application) {

  const names = [

    "function lspSqlAccountReady(",

    "function lspSocialRuntimeReady(",

    "function lspSocialSqlRequested(",

    "function lspGetSqlSocialAccount(",

    "function lspGetSqlRelationship(",

    "async function startSqlSocialProvider(",

    "async function lspGameHistoryAccountValid("

  ];

  const inventory = {};

  for (const name of names) {

    const index =
      application.indexOf(name);

    inventory[name] = {

      present: index >= 0,

      line: index >= 0

        ? application
          .slice(0, index)
          .split("\n").length

        : null

    };

  }

  return inventory;

}


/* ==========================================
   PROTECTED COMPOSITION PREFLIGHT
========================================== */

function check() {

  phase = "LOAD_EXISTING_WIRING";

  const originalWiring = require(

    path.join(__dirname, WIRING)

  );

  const loaded =
    originalWiring.loadFoundation();

  const baseApplication =
    loaded.contracts.bridge.application;

  assert.equal(
    hash(baseApplication),
    PIN.giftPkApplication
  );

  const expected =
    compose(baseApplication);


  phase = "BUILD_PROTECTED_COMPOSED_WIRING";

  const overlay =
    loadComposedWiring();

  const scope =
    loaded.foundation.createScope({

      uids: [

        "runtime-v6-" + "a".repeat(32),

        "runtime-v6-" + "b".repeat(32)

      ],

      rooms: [],

      rounds: [

        "a707c101-0000-4000-8000-000000000001"

      ]

    });

  /*
   * No privateUrl is provided.
   * No provider is connected to PostgreSQL.
   */

  const wired =
    overlay.api.buildWiring({

      loaded,

      scope

    });

  assert.equal(

    hash(wired.accountCode),

    PIN.wiredAccount

  );

  assert.equal(

    hash(wired.bootCode),

    PIN.wiredBoot

  );

  const actual =
    wired.applicationSource();

  assert.equal(actual, expected);

  syntax(actual);

  pass("PROTECTED_WIRING_COMPOSITION");


  phase = "EXACT_VIEWER_HANDLER";

  const originalViewer = section(

    baseApplication,

    START,

    END

  );

  const actualViewer = section(

    actual,

    PATCHED_START,

    END

  );

  assert.equal(

    hash(actualViewer),

    PIN.patchedViewer

  );

  assert.equal(

    actual.includes(START),

    false

  );

  pass("COMPOSED_VIEWER_HANDLER_EXACT");


  phase = "NON_VIEWER_SOURCE_PRESERVATION";

  const restored = replaceOnce(

    actual,

    actualViewer,

    originalViewer

  );

  assert.equal(

    restored,

    baseApplication

  );

  assert.equal(

    hash(restored),

    PIN.giftPkApplication

  );

  pass("NON_VIEWER_SOURCE_BYTE_EXACT");


  phase = "ACCOUNT_AND_ACCESS_CONTRACTS";

  const accountHelper = section(

    actual,

    ACCOUNT_START,

    ACCOUNT_END

  );

  assert.equal(

    hash(accountHelper),

    PIN.accountHelper

  );

  const originalServer = readPinned(

    "server.js",

    PIN.server

  );

  assert.equal(

    section(
      actual,
      ACCESS_START,
      ACCESS_END
    ),

    section(
      originalServer,
      ACCESS_START,
      ACCESS_END
    )

  );

  assert.deepEqual(

    wired.status(),

    {

      runtimeInstallAttempts: 0,

      runtimeReady: false

    }

  );

  pass("COMPOSED_ACCOUNT_ACCESS_CONTRACTS");


  assert.equal(checks.length, 4);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_PROTECTED_LIVE_ROOM_COMPOSITION",

    passed: checks.length,

    expected: 4,

    baseApplicationSha256:
      hash(baseApplication),

    composedApplicationSha256:
      hash(actual),

    composedWiringSha256:
      overlay.overlaySha256,

    viewerHandlerSha256:
      hash(actualViewer),

    accountCodeSha256:
      hash(wired.accountCode),

    bootCodeSha256:
      hash(wired.bootCode),

    nonViewerSourceUnchanged: true,

    accountHelperUnchanged: true,

    accessHelperUnchanged: true,

    providerSourceInventory:
      providerInventory(actual),

    runtimeInstallAttempts: 0,

    runtimeReady: false,

    databaseConnected: false,

    applicationStarted: false,

    adapterInstalled: false,

    actualWriterEnabled: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}


/* ==========================================
   PRIVATE EXPORTS
========================================== */

module.exports = Object.freeze({

  compose,

  loadComposedWiring

});


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  try {

    assert.equal(
      process.argv.length,
      3
    );

    assert.equal(
      process.argv[2],
      "--check"
    );

    verifyInherited();

    check();

  } catch (error) {

    console.error(JSON.stringify({

      version: VERSION,

      status:
        "LIVE_ROOM_COMPOSITION_STOPPED",

      phase,

      code:

        /^[A-Z][A-Z0-9_]{0,100}$/.test(
          error?.code || ""
        )

          ? error.code

          : "CHECK_FAILED",

      completedChecks: checks,

      automaticRetryAllowed: false,

      productionCutover: false

    }, null, 2));

    process.exitCode = 1;

  }

}