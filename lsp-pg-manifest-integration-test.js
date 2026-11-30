"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.3B.2

   BACKUP MANIFEST INTEGRATION TEST
   NO DATABASE WRITES
========================================== */

const assert = require("node:assert/strict");

const backup = require("./lsp-pg-backup");
const policy = require("./lsp-pg-manifest-v5");

const VERSION = "V3.0I.4C.3G.3B.2";

let tests = 0;

function test(name, handler) {

  handler();

  tests++;

  console.log("[CHECK]", name, "PASS");

}


function main() {

  test("CURRENT_MANIFEST_V5", () => {

    assert.equal(
      backup.CURRENT_MANIFEST,
      5
    );

  });


  test("ALL_MANIFEST_TABLE_COUNTS", () => {

    for (let version = 1; version <= 5; version++) {

      assert.equal(

        backup.manifestTables(version).length,

        version + 13

      );
    }

  });


  test("ALL_MANIFEST_PAIRS", () => {

    for (let version = 1; version <= 5; version++) {

      assert.equal(

        backup.validManifestPair(
          version,
          version + 13
        ),

        true

      );
    }

  });


  test("INVALID_MANIFEST_PAIRS_BLOCKED", () => {

    for (let version = 1; version <= 5; version++) {

      assert.equal(

        backup.validManifestPair(
          version,
          version + 12
        ),

        false

      );
    }

    assert.equal(
      backup.validManifestPair(6, 19),
      false
    );

    assert.equal(
      backup.validManifestPair("5", 18),
      false
    );

  });


  test("HISTORICAL_TABLE_ORDER_PRESERVED", () => {

    const current =
      backup.manifestTables(5);

    for (let version = 1; version <= 4; version++) {

      assert.deepEqual(

        current.slice(0, version + 13),

        backup.manifestTables(version)

      );

    }

  });


  test("COUNTER_AUDIT_TABLE_REGISTERED", () => {

    assert.deepEqual(

      backup.manifestTables(5)[17],

      policy.COUNTER_TABLE

    );

  });


  test("LEGACY_V1_METADATA", () => {

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0H.6B"

      }),

      1

    );

  });


  test("LEGACY_V2_METADATA", () => {

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0I.3C.2",

        manifestVersion: 2

      }),

      2

    );

  });


  test("LEGACY_V3_METADATA", () => {

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0I.4B.2",

        manifestVersion: 3

      }),

      3

    );

  });


  test("LEGACY_V4_METADATA", () => {

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0I.4C.2",

        manifestVersion: 4

      }),

      4

    );

  });


  test("CURRENT_V5_METADATA", () => {

    assert.equal(

      backup.readManifestVersion({

        version: backup.VERSION,

        manifestVersion: 5

      }),

      5

    );

  });


  test("WRONG_VERSION_PAIR_BLOCKED", () => {

    assert.throws(

      () => backup.readManifestVersion({

        version: "V3.0I.4C.2",

        manifestVersion: 5

      })

    );

    assert.throws(

      () => backup.readManifestVersion({

        version: backup.VERSION,

        manifestVersion: 4

      })

    );

  });


  test("UNKNOWN_METADATA_VERSION_BLOCKED", () => {

    assert.throws(

      () => backup.readManifestVersion({

        version: "UNKNOWN",

        manifestVersion: 5

      })

    );

  });


  test("UNKNOWN_MANIFEST_TABLES_BLOCKED", () => {

    assert.throws(

      () => backup.manifestTables(6)

    );

  });


  test("MINIMUM_MANIFEST_COMPATIBILITY", () => {

    const previous =
      process.env.LSP_PG_REQUIRED_MANIFEST;

    try {

      for (const version of [2, 3, 4, 5]) {

        process.env.LSP_PG_REQUIRED_MANIFEST =
          String(version);

        assert.equal(

          backup.minimumManifest(),

          version

        );

      }

      process.env.LSP_PG_REQUIRED_MANIFEST = "6";

      assert.throws(
        () => backup.minimumManifest()
      );

    } finally {

      if (previous === undefined) {

        delete process.env.LSP_PG_REQUIRED_MANIFEST;

      } else {

        process.env.LSP_PG_REQUIRED_MANIFEST =
          previous;

      }

    }

  });


  console.log(

    "\n[BACKUP MANIFEST INTEGRATION REPORT]"

  );

  console.log(JSON.stringify({

    version: VERSION,

    backupEngineVersion: backup.VERSION,

    currentManifest: backup.CURRENT_MANIFEST,

    supportedManifestVersions: [1, 2, 3, 4, 5],

    testsPassed: tests,

    legacyMetadataCompatible: true,

    historicalTableOrderPreserved: true,

    manifestV5Registered: true,

    databaseRowsModified: false,

    backupV5Created: false,

    restoreVerified: false,

    productionCutover: false,

    status: "PASS_MANIFEST_V5_INTEGRATION"

  }, null, 2));

}


try {

  main();

} catch (error) {

  process.exitCode = 1;

  console.error(

    "[MANIFEST INTEGRATION] FAILED",

    error.code || "INTEGRATION_TEST_FAILED"

  );

}