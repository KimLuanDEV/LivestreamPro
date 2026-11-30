"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.4A

   POSTGRESQL MANIFEST V6 POLICY

   18 HISTORICAL TABLES
   4 RUNTIME TABLES
========================================== */

const assert = require("node:assert/strict");

const VERSION = "V3.0I.4C.3G.4D.10B.4A";

const MANIFEST_VERSION = 6;

const TABLE_COUNT = 22;

const RUNTIME_TABLES = Object.freeze([

  Object.freeze([
    "lsp_runtime.wallets",
    'uid COLLATE "C"'
  ]),

  Object.freeze([
    "lsp_runtime.holds",
    'uid COLLATE "C", hold_id COLLATE "C"'
  ]),

  Object.freeze([
    "lsp_runtime.operations",
    "operation_id"
  ]),

  Object.freeze([
    "lsp_runtime.ledger",
    'uid COLLATE "C", revision'
  ])

]);

const TABLE_COUNTS = Object.freeze({

  1: 14,

  2: 15,

  3: 16,

  4: 17,

  5: 18,

  6: 22

});

const OPENING_BASELINE = Object.freeze({

  historicalFingerprint:
    "36e9c50889fea718ae9934d4751696c4ac137037e4fd8cafcb12541dada23f24",

  databaseFingerprint:
    "7788b16f548b1b2aa6e4b7495961d1a2fba0d6fa0885b5abdad066c18b1aac45",

  walletFingerprint:
    "2a74ff5f0f7056218d1f41dac69de22b71f60006432f12ab7ec24a1e3ccc800a",

  emptyTableFingerprint:
    "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945",

  wallets: 47,

  totals: Object.freeze({

    coins: "20640301",

    coin_received: "38648282",

    coin_deposit: "19681289",

    coin_sent: "184940929"

  })

});


/* ==========================================
   VALIDATION HELPERS
========================================== */

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}

function validManifestPair(version, count) {

  return (

    Number.isInteger(version) &&

    version >= 1 &&

    version <= MANIFEST_VERSION &&

    Number.isInteger(count) &&

    TABLE_COUNTS[version] === count

  );

}


/* ==========================================
   EXTEND MANIFEST V5 WITHOUT MUTATION
========================================== */

function extendV5Tables(tables) {

  ensure(

    Array.isArray(tables) &&

    tables.length === 18 &&

    tables.every(row =>

      Array.isArray(row) &&

      typeof row[0] === "string" &&

      typeof row[1] === "string"

    ),

    "INVALID_V5_TABLE_REGISTRY"

  );

  const result = [

    ...tables.map(row => [...row]),

    ...RUNTIME_TABLES.map(row => [...row])

  ];

  ensure(

    result.length === TABLE_COUNT &&

    new Set(

      result.map(row => row[0])

    ).size === TABLE_COUNT,

    "INVALID_V6_TABLE_INVENTORY"

  );

  return result;

}


/* ==========================================
   EXACT ARCHIVE TABLE DATA VALIDATION
========================================== */

function verifyToc(toc, tables) {

  ensure(

    typeof toc === "string" &&

    Array.isArray(tables) &&

    tables.length === TABLE_COUNT,

    "INVALID_V6_TOC_INPUT"

  );

  const expected = tables

    .map(row => row[0])

    .sort();

  const actual = [];

  for (const line of toc.split(/\r?\n/)) {

    const match = line.match(

      /^\s*\d+;\s+\d+\s+\d+\s+TABLE DATA\s+(\S+)\s+(\S+)(?:\s|$)/

    );

    if (match) {

      actual.push(

        match[1] + "." + match[2]

      );

    }

  }

  actual.sort();

  const missing = expected.filter(

    name => !actual.includes(name)

  );

  const unexpected = actual.filter(

    name => !expected.includes(name)

  );

  const duplicates = actual.filter(

    (name, index) =>

      actual.indexOf(name) !== index

  );

  ensure(

    missing.length === 0 &&

    unexpected.length === 0 &&

    duplicates.length === 0 &&

    actual.length === TABLE_COUNT,

    "MANIFEST_V6_TOC_MISMATCH"

  );

  return {

    expectedTables: TABLE_COUNT,

    actualTables: actual.length,

    missing,

    unexpected,

    duplicates

  };

}


/* ==========================================
   POLICY SELF TEST

   NO DATABASE CONNECTION
========================================== */

function selfTest() {

  const backup = require("./lsp-pg-backup");

  for (const version of [1, 2, 3, 4, 5]) {

    const tables = backup.manifestTables(version);

    assert.equal(

      tables.length,

      TABLE_COUNTS[version]

    );

    assert.ok(

      validManifestPair(version, tables.length)

    );

  }

  console.log("[CHECK] LEGACY_V1_V5_COUNTS PASS");

  const v5 = backup.manifestTables(5);

  const before = JSON.stringify(v5);

  const v6 = extendV5Tables(v5);

  assert.equal(v6.length, 22);

  assert.equal(JSON.stringify(v5), before);

  assert.deepEqual(v6.slice(0, 18), v5);

  console.log("[CHECK] HISTORICAL_18_TABLES_PASS");


  assert.equal(validManifestPair(6, 22), true);

  assert.equal(validManifestPair(6, 18), false);

  assert.equal(validManifestPair(5, 22), false);

  assert.equal(validManifestPair(7, 23), false);

  assert.equal(validManifestPair("6", 22), false);

  console.log("[CHECK] MANIFEST_PAIR_VALIDATION PASS");


  const lines = v6.map(([name], index) => {

    const [schema, table] = name.split(".");

    return `${index + 1}; 0 123 TABLE DATA ${schema} ${table} owner`;

  });

  assert.equal(

    verifyToc(lines.join("\n"), v6).actualTables,

    22

  );

  console.log("[CHECK] EXACT_V6_TOC PASS");


  assert.throws(() =>

    verifyToc(

      lines.slice(0, -1).join("\n"),

      v6

    ),

    { code: "MANIFEST_V6_TOC_MISMATCH" }

  );

  console.log("[CHECK] MISSING_TABLE_REJECTED PASS");


  assert.throws(() =>

    verifyToc(

      [...lines, lines[0]].join("\n"),

      v6

    ),

    { code: "MANIFEST_V6_TOC_MISMATCH" }

  );

  console.log("[CHECK] DUPLICATE_TABLE_REJECTED PASS");


  assert.throws(() =>

    verifyToc(

      [

        ...lines,

        "999; 0 123 TABLE DATA public unexpected owner"

      ].join("\n"),

      v6

    ),

    { code: "MANIFEST_V6_TOC_MISMATCH" }

  );

  console.log("[CHECK] UNEXPECTED_TABLE_REJECTED PASS");


  console.log(JSON.stringify({

    version: VERSION,

    manifestVersion: MANIFEST_VERSION,

    tablesVerified: TABLE_COUNT,

    historicalTables: 18,

    runtimeTables: 4,

    historicalRegistryPreserved: true,

    syntheticTocTested: true,

    actualV6ArchiveTested: false,

    manifestV6Activated: false,

    productionDataModified: false,

    status: "PASS_MANIFEST_V6_POLICY_SELF_TEST"

  }, null, 2));

}

module.exports = Object.freeze({

  VERSION,

  MANIFEST_VERSION,

  TABLE_COUNT,

  TABLE_COUNTS,

  RUNTIME_TABLES,

  OPENING_BASELINE,

  validManifestPair,

  extendV5Tables,

  verifyToc

});

if (require.main === module) {

  try {

    ensure(

      process.argv.length === 3 &&

      process.argv[2] === "--test",

      "INVALID_MODE"

    );

    selfTest();

  } catch (error) {

    process.exitCode = 1;

    console.error(

      "[MANIFEST V6] FAILED",

      error.code || error.name

    );

  }

}