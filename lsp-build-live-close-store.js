"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22 - 5F.3B.1

   EXACT LIVE CLOSE JOURNAL MATERIALIZATION

   NO DATABASE CONNECTION
   NO APPLICATION BOOT
   NO BUSINESS MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const ROOT = process.cwd();

const PIN = Object.freeze({

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-content-writer.js":
    "53d190cc295d6c1d1aebefe13e3cb063e6e3d856772b628dd43186a442ba618b",

  "lsp-live-state-journal-candidate.js":
    "edd9c33962a6ac55effda735339a02e1fdb9c6b3da945d1f75f58d348bd9edea",

  "lsp-live-close-notification-candidate.js":
    "e608c005b218e499ad69f0273b7ba3d3d507e078fe856e89d712a942541b144d",

  "lsp-render-live-room-persistence-journal-finalization-lab.js":
    "d25932e4b2dc906952dc36bda3b329a8c81eb67432ab67212d3c9127b3796b08",

  "lsp-render-live-room-close-intent-binding-lab.js":
    "ce1d233516e6ab5d34ade23426ee3f1495fcbe59e04fd981812364886cde56b1"

});

const EXPECTED =
  "0925e6d3ed4578a517510dc47a4d9707fd54e8078db893317982b5b915a83cbf";

const hash = bytes =>
  crypto.createHash("sha256")
    .update(bytes)
    .digest("hex");

const sources = new Map();

/* ==========================================
   01 - VERIFY SOURCE FINGERPRINTS

   Normalize Windows CRLF to LF.
   Never modify inherited files.
========================================== */

for (const [name, expected] of Object.entries(PIN)) {

  const bytes = Buffer.from(

    fs.readFileSync(
      path.join(ROOT, name),
      "utf8"
    ).replace(/\r\n/g, "\n"),

    "utf8"

  );

  assert.equal(

    hash(bytes),

    expected,

    "SOURCE_PIN_CHANGED:" + name

  );

  sources.set(name, bytes);

  console.log("[SOURCE PIN]", name, "PASS");

}

/* ==========================================
   02 - EXACT SOURCE TRANSFORMATION
========================================== */

function once(source, before, after) {

  assert.equal(

    source.split(before).length,

    2,

    "SOURCE_ANCHOR_CHANGED"

  );

  return source.replace(
    before,
    () => after
  );

}

const BINDING =
  "lsp-render-live-room-close-intent-binding-lab.js";

let source =
  sources.get(BINDING).toString("utf8");

/*
 * Modify the generator in memory only.
 * Allow generation from Windows.
 */

source = once(

  source,

  'const ROOT = "/opt/render/project/src";',

  'const ROOT = __dirname;'

);

/*
 * Capture the exact already-verified overlay.
 */

source = once(

  source,

  "    overlaySha: sha(s)",

  "    overlaySha: sha(s),\n    generatedSource: s"

);

/* ==========================================
   03 - READ-ONLY PINNED SOURCE PROVIDER
========================================== */

const readPinned = Object.freeze({

  readFileSync(file) {

    const name = path.basename(file);

    assert.equal(

      path.resolve(file),

      path.join(ROOT, name)

    );

    assert.ok(

      sources.has(name),

      "UNPINNED_SOURCE:" + name

    );

    return Buffer.from(sources.get(name));

  }

});

function buildRequire(name) {

  if (name === "node:fs") {
    return readPinned;
  }

  assert.ok(

    [
      "node:assert/strict",
      "node:path",
      "node:os",
      "node:crypto",
      "node:vm"
    ].includes(name),

    "UNEXPECTED_REQUIRE:" + name

  );

  return require(name);

}

/* ==========================================
   04 - GENERATE EXACT JOURNAL V3

   Do not execute inherited main().
========================================== */

const mod = { exports: {} };

vm.compileFunction(

  source +
    "\nmodule.exports.build = build;\n",

  ["require", "module", "__dirname"]

)(buildRequire, mod, ROOT);

const result = mod.exports.build();

const generated = result.generatedSource;

assert.equal(result.overlaySha, EXPECTED);

assert.equal(

  hash(generated),

  EXPECTED,

  "GENERATED_JOURNAL_PIN_CHANGED"

);

console.log("[JOURNAL V3 OVERLAY] MATCH");

/* ==========================================
   05 - VERIFY MODULE CONTRACT

   Do not instantiate journal storage.
========================================== */

const verify = { exports: {} };

vm.compileFunction(

  generated,

  ["module"]

)(verify);

assert.equal(

  typeof verify.exports.createJournalLiveStateV3,

  "function"

);

console.log("[MODULE EXPORT] PASS");

/* ==========================================
   06 - MATERIALIZE INDEPENDENT MODULE

   Never overwrite conflicting source.
========================================== */

const destination = path.join(

  ROOT,

  "lsp-live-close-journal-v3.js"

);

if (fs.existsSync(destination)) {

  assert.equal(

    hash(fs.readFileSync(destination)),

    EXPECTED,

    "EXISTING_OUTPUT_CONFLICT"

  );

  console.log("[OUTPUT ALREADY VERIFIED]");

} else {

  const fd = fs.openSync(

    destination,

    "wx",

    0o600

  );

  try {

    fs.writeFileSync(fd, generated);

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

}

assert.equal(

  hash(fs.readFileSync(destination)),

  EXPECTED

);

/* ==========================================
   07 - FINAL RESULT
========================================== */

console.log(JSON.stringify({

  status:
    "PASS_EXACT_RUNTIME_JOURNAL_MATERIALIZATION",

  output:
    "lsp-live-close-journal-v3.js",

  sha256: EXPECTED,

  inheritedSourcesVerified: sources.size,

  inheritedSourcesModified: false,

  serverModified: false,

  storageInstantiated: false,

  applicationStarted: false,

  databaseConnections: 0,

  actualNewBusinessCommits: 0,

  productionRuntimeIntegrated: false,

  productionCutover: false

}, null, 2));