"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.3B

   BACKUP MANIFEST V5 POLICY

   BACKWARD COMPATIBILITY
   STRICT TABLE INVENTORY
   FAIL CLOSED
========================================== */

const assert = require("node:assert/strict");

const VERSION = "V3.0I.4C.3G.3B";

const CURRENT_MANIFEST = 5;

const TABLE_COUNTS = Object.freeze({

  1: 14,
  2: 15,
  3: 16,
  4: 17,
  5: 18

});

const COUNTER_TABLE = Object.freeze([

  "lsp_wallet_stage.counter_audit",

  'uid COLLATE "C", ' +
  'request_id COLLATE "C", ' +
  'field COLLATE "C"'

]);


/* ==========================================
   HELPERS
========================================== */

function ensure(condition, code) {

  if (!condition) {

    const error = new Error(code);

    error.code = code;

    throw error;
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}


/* ==========================================
   MANIFEST VERSION VALIDATION
========================================== */

function validManifestPair(version, tables) {

  return (

    Number.isInteger(version) &&

    Number.isInteger(tables) &&

    Object.hasOwn(TABLE_COUNTS, version) &&

    TABLE_COUNTS[version] === tables

  );
}

function requiredTables(version) {

  ensure(

    Number.isInteger(version) &&

    Object.hasOwn(TABLE_COUNTS, version),

    "UNSUPPORTED_BACKUP_MANIFEST"

  );

  return TABLE_COUNTS[version];
}


/* ==========================================
   MINIMUM REQUIRED MANIFEST

   Preserve previous default: V2
   Render currently requires V4.
========================================== */

function minimumManifest(

  value = process.env.LSP_PG_REQUIRED_MANIFEST

) {

  const raw = value ?? "2";

  ensure(

    typeof raw === "string" &&

    /^[2345]$/.test(raw),

    "INVALID_REQUIRED_BACKUP_MANIFEST"

  );

  return Number(raw);
}


/* ==========================================
   EXTEND EXISTING V4 TABLE INVENTORY

   Never reorder historical tables.
========================================== */

function extendV4Tables(existing) {

  ensure(

    Array.isArray(existing) &&

    existing.length === 17 &&

    existing.every(item =>

      Array.isArray(item) &&

      typeof item[0] === "string" &&

      typeof item[1] === "string"

    ),

    "INVALID_EXISTING_V4_MANIFEST"

  );

  const names = existing.map(
    item => item[0]
  );

  ensure(

    new Set(names).size === 17 &&

    !names.includes(COUNTER_TABLE[0]),

    "INVALID_EXISTING_TABLE_INVENTORY"

  );

  ensure(

    names.includes("lsp_accounts.profiles") &&

    names.includes("lsp_accounts.credentials") &&

    names.includes("lsp_accounts.trusted_devices") &&

    names.includes("lsp_wallet_stage.wallets") &&

    names.includes("lsp_wallet_stage.ledger"),

    "MANIFEST_DEPENDENCY_MISSING"

  );

  return Object.freeze([

    ...existing.map(item =>

      Object.freeze([...item])

    ),

    COUNTER_TABLE

  ]);
}


/* ==========================================
   SELECT MANIFEST FROM DATABASE STRUCTURE
========================================== */

function selectManifest(flags, required) {

  ensure(

    flags &&

    typeof flags.profiles === "boolean" &&

    typeof flags.credentials === "boolean" &&

    typeof flags.trustedDevices === "boolean" &&

    typeof flags.counterAudit === "boolean",

    "INVALID_MANIFEST_INVENTORY_FLAGS"

  );

  ensure(

    Number.isInteger(required) &&

    required >= 2 &&

    required <= CURRENT_MANIFEST,

    "INVALID_REQUIRED_BACKUP_MANIFEST"

  );

  ensure(

    !flags.credentials ||
    flags.profiles,

    "CREDENTIAL_PROFILE_DEPENDENCY_MISSING"

  );

  ensure(

    !flags.trustedDevices ||
    flags.credentials,

    "TRUSTED_CREDENTIAL_DEPENDENCY_MISSING"

  );

  ensure(

    !flags.counterAudit ||
    flags.trustedDevices,

    "COUNTER_MANIFEST_DEPENDENCY_MISSING"

  );

  let selected = 1;

  if (flags.profiles) {
    selected = 2;
  }

  if (flags.credentials) {
    selected = 3;
  }

  if (flags.trustedDevices) {
    selected = 4;
  }

  if (flags.counterAudit) {
    selected = 5;
  }

  ensure(

    selected >= required,

    "REQUIRED_BACKUP_MANIFEST_UNAVAILABLE"

  );

  return selected;
}


/* ==========================================
   EXACT INVENTORY VERIFICATION

   Reject missing, duplicate or unexpected
   project tables.
========================================== */

function verifyInventory(expected, actual) {

  ensure(

    Array.isArray(expected) &&

    Array.isArray(actual),

    "INVALID_MANIFEST_INVENTORY"

  );

  const expectedNames =
    expected.map(item => item[0]);

  ensure(

    new Set(expectedNames).size ===
      expectedNames.length &&

    new Set(actual).size === actual.length,

    "DUPLICATE_MANIFEST_TABLE"

  );

  ensure(

    expectedNames.length === actual.length &&

    expectedNames.every(name =>
      actual.includes(name)
    ),

    "PROJECT_TABLE_INVENTORY_MISMATCH"

  );

  return true;
}


/* ==========================================
   BACKUP METADATA VALIDATION
========================================== */

function validateMetadata(
  metadata,
  expectedTables
) {

  ensure(

    metadata &&

    validManifestPair(

      metadata.manifestVersion,

      metadata.tablesVerified

    ),

    "INVALID_BACKUP_MANIFEST_PAIR"

  );

  ensure(

    Array.isArray(expectedTables) &&

    Array.isArray(metadata.tableDigests) &&

    expectedTables.length ===
      metadata.tablesVerified &&

    metadata.tableDigests.length ===
      metadata.tablesVerified,

    "BACKUP_TABLE_MANIFEST_INVALID"

  );

  for (let i = 0; i < expectedTables.length; i++) {

    const row = metadata.tableDigests[i];

    ensure(

      row &&

      row.name === expectedTables[i][0] &&

      Number.isSafeInteger(row.records) &&

      row.records >= 0 &&

      /^[a-f0-9]{64}$/.test(row.digest),

      "BACKUP_TABLE_DIGEST_INVALID"

    );
  }

  return true;
}


/* ==========================================
   READ DATABASE INVENTORY

   Caller supplies a PostgreSQL client.
   SELECT ONLY.
========================================== */

async function detectManifest(
  client,
  required = minimumManifest()
) {

  const result = await client.query(`

    SELECT

      to_regclass(
        'lsp_accounts.profiles'
      ) IS NOT NULL AS profiles,

      to_regclass(
        'lsp_accounts.credentials'
      ) IS NOT NULL AS credentials,

      to_regclass(
        'lsp_accounts.trusted_devices'
      ) IS NOT NULL AS trusted_devices,

      to_regclass(
        'lsp_wallet_stage.counter_audit'
      ) IS NOT NULL AS counter_audit

  `);

  ensure(

    result.rows.length === 1,

    "MANIFEST_DETECTION_FAILED"

  );

  const row = result.rows[0];

  const flags = {

    profiles: row.profiles,

    credentials: row.credentials,

    trustedDevices: row.trusted_devices,

    counterAudit: row.counter_audit

  };

  const manifestVersion = selectManifest(
    flags,
    required
  );

  return {

    flags,

    manifestVersion,

    tablesVerified:
      requiredTables(manifestVersion),

    requiredManifestVersion:
      required,

    requiredTableCount:
      requiredTables(required)

  };
}


/* ==========================================
   SELF TEST
========================================== */

function selfTest() {

  let tests = 0;

  function test(name, handler) {

    handler();

    tests++;

    pass(name);
  }

  const v4 = {

    profiles: true,

    credentials: true,

    trustedDevices: true,

    counterAudit: false

  };

  const v5 = {

    ...v4,

    counterAudit: true

  };


  test("ALL_LEGACY_MANIFEST_PAIRS", () => {

    for (const version of [1, 2, 3, 4]) {

      assert.equal(

        validManifestPair(
          version,
          version + 13
        ),

        true

      );
    }
  });


  test("MANIFEST_V5_PAIR", () => {

    assert.equal(
      validManifestPair(5, 18),
      true
    );
  });


  test("INVALID_V5_PAIR_BLOCKED", () => {

    assert.equal(
      validManifestPair(5, 17),
      false
    );
  });


  test("UNKNOWN_MANIFEST_BLOCKED", () => {

    assert.equal(
      validManifestPair(6, 19),
      false
    );
  });


  test("STRICT_MANIFEST_TYPES", () => {

    assert.equal(
      validManifestPair("5", 18),
      false
    );

    assert.equal(
      validManifestPair(5, "18"),
      false
    );
  });


  test("MINIMUM_V4_SUPPORTED", () => {

    assert.equal(
      minimumManifest("4"),
      4
    );
  });


  test("MINIMUM_V5_SUPPORTED", () => {

    assert.equal(
      minimumManifest("5"),
      5
    );
  });


  test("INVALID_MINIMUM_BLOCKED", () => {

    assert.throws(

      () => minimumManifest("6"),

      /INVALID_REQUIRED_BACKUP_MANIFEST/

    );
  });


  test("V4_DATABASE_SELECTION", () => {

    assert.equal(
      selectManifest(v4, 4),
      4
    );
  });


  test("V5_AUTOMATIC_SELECTION", () => {

    assert.equal(
      selectManifest(v5, 4),
      5
    );
  });


  test("V5_REQUIRED_SELECTION", () => {

    assert.equal(
      selectManifest(v5, 5),
      5
    );
  });


  test("V5_MISSING_TABLE_BLOCKED", () => {

    assert.throws(

      () => selectManifest(v4, 5),

      /REQUIRED_BACKUP_MANIFEST_UNAVAILABLE/

    );
  });


  test("COUNTER_DEPENDENCY_BLOCKED", () => {

    assert.throws(

      () => selectManifest({

        ...v5,

        trustedDevices: false

      }, 4),

      /COUNTER_MANIFEST_DEPENDENCY_MISSING/

    );
  });


  test("TRUSTED_DEPENDENCY_BLOCKED", () => {

    assert.throws(

      () => selectManifest({

        ...v4,

        credentials: false

      }, 4),

      /TRUSTED_CREDENTIAL_DEPENDENCY_MISSING/

    );
  });


  test("EXACT_INVENTORY_ACCEPTED", () => {

    assert.equal(

      verifyInventory(

        [["a.test", "uid"]],

        ["a.test"]

      ),

      true

    );
  });


  test("UNEXPECTED_TABLE_BLOCKED", () => {

    assert.throws(

      () => verifyInventory(

        [["a.test", "uid"]],

        ["a.test", "a.unknown"]

      ),

      /PROJECT_TABLE_INVENTORY_MISMATCH/

    );
  });


  test("MISSING_TABLE_BLOCKED", () => {

    assert.throws(

      () => verifyInventory(

        [["a.test", "uid"]],

        []

      ),

      /PROJECT_TABLE_INVENTORY_MISMATCH/

    );
  });


  test("DUPLICATE_TABLE_BLOCKED", () => {

    assert.throws(

      () => verifyInventory(

        [["a.test", "uid"]],

        ["a.test", "a.test"]

      ),

      /DUPLICATE_MANIFEST_TABLE/

    );
  });


  test("V4_TO_V5_PREFIX_PRESERVATION", () => {

    const backup = require("./lsp-pg-backup");

    const original = backup.manifestTables(4);

    const extended = extendV4Tables(original);

    assert.equal(original.length, 17);

    assert.equal(extended.length, 18);

    assert.deepEqual(

      extended.slice(0, 17),

      original

    );

    assert.deepEqual(

      extended[17],

      COUNTER_TABLE

    );
  });


  test("V5_METADATA_VALIDATION", () => {

    const backup = require("./lsp-pg-backup");

    const tables = extendV4Tables(
      backup.manifestTables(4)
    );

    const metadata = {

      manifestVersion: 5,

      tablesVerified: 18,

      tableDigests: tables.map(([name]) => ({

        name,

        records: 0,

        digest: "a".repeat(64)

      }))

    };

    assert.equal(

      validateMetadata(metadata, tables),

      true

    );

    metadata.tableDigests.reverse();

    assert.throws(

      () => validateMetadata(metadata, tables),

      /BACKUP_TABLE_DIGEST_INVALID/

    );
  });


  console.log(
    "\n[BACKUP MANIFEST V5 POLICY REPORT]"
  );

  console.log(JSON.stringify({

    version: VERSION,

    supportedPolicyVersions: [1, 2, 3, 4, 5],

    testsPassed: tests,

    tableCounts: TABLE_COUNTS,

    currentTargetManifest: CURRENT_MANIFEST,

    activeBackupEngineModified: false,

    backupV5Created: false,

    restoreVerified: false,

    databaseRowsModified: false,

    productionCutover: false,

    status: "PASS_MANIFEST_V5_POLICY"

  }, null, 2));
}


/* ==========================================
   SHARED MODULE API
========================================== */

module.exports = Object.freeze({

  VERSION,

  CURRENT_MANIFEST,

  COUNTER_TABLE,

  validManifestPair,

  requiredTables,

  minimumManifest,

  extendV4Tables,

  selectManifest,

  verifyInventory,

  validateMetadata,

  detectManifest

});


/* ==========================================
   SAFE CLI INITIALIZATION

   Prevent circular require during module
   initialization.

   Keep frozen exports protected.
========================================== */

if (require.main === module) {

  setImmediate(() => {

    try {

      ensure(

        process.argv[2] === "--test",

        "INVALID_MANIFEST_POLICY_COMMAND"

      );

      selfTest();

    } catch (error) {

      process.exitCode = 1;

      console.error(

        "[MANIFEST V5] FAILED",

        error.code ||
          "MANIFEST_POLICY_TEST_FAILED"

      );

      console.error(
        "[ERROR NAME]",
        error.name
      );

      console.error(
        "[ERROR MESSAGE]",
        error.message
      );

      console.error(
        "[ERROR STACK]",
        error.stack
      );

    }

  });

}