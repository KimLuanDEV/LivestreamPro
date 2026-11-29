"use strict";

/* ==========================================
   LIVESTREAM PRO V3.0I.4B.2
   BACKUP MANIFEST COMPATIBILITY TEST
========================================== */

const assert = require("node:assert/strict");

const backup = require("./lsp-pg-backup");

let passed = 0;

function pass(name) {

  passed++;

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   MOCK DATABASE CLIENT
========================================== */

function mockClient(
  credentialsExists,
  trustedDevicesExists = false
) {

  return {

    async query(sql) {

      assert.ok(
        sql.includes(
          "lsp_accounts.credentials"
        )
      );

      assert.ok(
        sql.includes(
          "lsp_accounts.trusted_devices"
        )
      );

      return {

        rows: [{

          credentials_exists:
            credentialsExists,

          trusted_devices_exists:
            trustedDevicesExists

        }]

      };

    }

  };

}
/* ==========================================
   TEST RUNNER
========================================== */

async function main() {

  const original =
    process.env.LSP_PG_REQUIRED_MANIFEST;

  try {

    console.log(
      "[LSP MANIFEST V3 TEST] START"
    );


    /* 1. Manifest V1 inventory */

    assert.equal(
      backup.manifestTables(1).length,
      14
    );

    pass("LEGACY_14_TABLE_INVENTORY");


    /* 2. Manifest V2 inventory */

    assert.equal(
      backup.manifestTables(2).length,
      15
    );

    pass("EXTENDED_15_TABLE_INVENTORY");


    /* 3. Manifest V3 inventory */

    assert.equal(
      backup.manifestTables(3).length,
      16
    );

    assert.ok(

      backup.manifestTables(3)

        .some(([name]) =>

          name ===
            "lsp_accounts.credentials"

        )

    );

    pass("AUTHENTICATION_16_TABLE_INVENTORY");


    /* 4. Preserve original table order */

    assert.deepEqual(

      backup.manifestTables(3).slice(0, 15),

      backup.manifestTables(2)

    );

    assert.deepEqual(

      backup.manifestTables(2).slice(0, 14),

      backup.manifestTables(1)

    );

    pass("LEGACY_TABLE_ORDER_PRESERVED");


    /* 5. Original H.6B metadata */

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0H.6B"

      }),

      1

    );

    pass("LEGACY_METADATA_COMPATIBILITY");


    /* 6. Manifest V2 metadata */

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0I.3C.2",

        manifestVersion: 2

      }),

      2

    );

    pass("MANIFEST_V2_COMPATIBILITY");


    /* 7. Manifest V3 metadata */

    assert.equal(

      backup.readManifestVersion({

        version: "V3.0I.4B.2",

        manifestVersion: 3

      }),

      3

    );

    pass("MANIFEST_V3_COMPATIBILITY");


    /* 8. Incorrect metadata rejected */

    assert.throws(

      () => backup.readManifestVersion({

        version: "V3.0H.6B",

        manifestVersion: 3

      }),

      /UNSUPPORTED_BACKUP_VERSION/

    );

    assert.throws(

      () => backup.readManifestVersion({

        version: "V3.0I.4B.2",

        manifestVersion: 2

      }),

      /UNSUPPORTED_BACKUP_VERSION/

    );

    pass("INVALID_METADATA_VERSION_REJECTED");


    /* 9. Table count validation */

    assert.equal(
      backup.validManifestPair(1, 14),
      true
    );

    assert.equal(
      backup.validManifestPair(2, 15),
      true
    );

    assert.equal(
      backup.validManifestPair(3, 16),
      true
    );

    assert.equal(
      backup.validManifestPair(3, 15),
      false
    );

    assert.equal(
      backup.validManifestPair(2, 16),
      false
    );

assert.equal(
  backup.validManifestPair(4, 17),
  true
);

assert.equal(
  backup.validManifestPair(4, 16),
  false
);

assert.equal(
  backup.validManifestPair(5, 18),
  false
);

    pass("MANIFEST_TABLE_COUNT_VALIDATION");


    /* 10. Before credential migration */

    process.env.LSP_PG_REQUIRED_MANIFEST = "2";

    assert.equal(

      await backup.selectBackupManifest(

        mockClient(false)

      ),

      2

    );

    pass("AUTOMATIC_MANIFEST_V2_SELECTION");


    /* 11. After credential migration */

    assert.equal(

      await backup.selectBackupManifest(

        mockClient(true)

      ),

      3

    );

    pass("AUTOMATIC_MANIFEST_V3_SELECTION");


    /* 12. Reject schema downgrade */

    process.env.LSP_PG_REQUIRED_MANIFEST = "3";

    await assert.rejects(

      backup.selectBackupManifest(

        mockClient(false)

      ),

      /REQUIRED_BACKUP_MANIFEST_UNAVAILABLE/

    );

    pass("REQUIRED_MANIFEST_DOWNGRADE_REJECTED");


    /* 13. Required Manifest V3 */

    assert.equal(

      await backup.selectBackupManifest(

        mockClient(true)

      ),

      3

    );

    pass("REQUIRED_MANIFEST_V3_ACCEPTED");


    /* 14. Unknown configuration */

    process.env.LSP_PG_REQUIRED_MANIFEST = "99";

    assert.throws(

      () => backup.minimumManifest(),

      /INVALID_REQUIRED_MANIFEST/

    );

    pass("INVALID_MANIFEST_CONFIG_REJECTED");


    /* 15. Unknown manifest */

    assert.throws(

      () => backup.manifestTables(99),

      /UNKNOWN_BACKUP_MANIFEST/

    );

    pass("UNKNOWN_MANIFEST_REJECTED");



/* ==========================================
   16. MANIFEST V4 INVENTORY
========================================== */

assert.equal(
  backup.manifestTables(4).length,
  17
);

assert.deepEqual(

  backup.manifestTables(4).slice(0, 16),

  backup.manifestTables(3)

);

assert.deepEqual(

  backup.manifestTables(4)[16],

  [
    "lsp_accounts.trusted_devices",
    'uid COLLATE "C", token_digest COLLATE "C"'
  ]

);

pass("TRUSTED_DEVICE_17_TABLE_INVENTORY");


/* ==========================================
   17. MANIFEST V4 METADATA
========================================== */

assert.equal(

  backup.readManifestVersion({

    version: "V3.0I.4C.2",

    manifestVersion: 4

  }),

  4

);

assert.throws(

  () => backup.readManifestVersion({

    version: "V3.0I.4B.2",

    manifestVersion: 4

  }),

  /UNSUPPORTED_BACKUP_VERSION/

);

pass("MANIFEST_V4_METADATA_COMPATIBILITY");


/* ==========================================
   18. AUTOMATIC V4 SELECTION
========================================== */

process.env.LSP_PG_REQUIRED_MANIFEST = "3";

assert.equal(

  await backup.selectBackupManifest(

    mockClient(true, true)

  ),

  4

);

pass("AUTOMATIC_MANIFEST_V4_SELECTION");


/* ==========================================
   19. MISSING CREDENTIAL DEPENDENCY
========================================== */

await assert.rejects(

  backup.selectBackupManifest(

    mockClient(false, true)

  ),

  /TRUSTED_SCHEMA_DEPENDENCY_MISSING/

);

pass("ORPHAN_TRUSTED_SCHEMA_REJECTED");


/* ==========================================
   20. V4 DOWNGRADE PROTECTION
========================================== */

process.env.LSP_PG_REQUIRED_MANIFEST = "4";

await assert.rejects(

  backup.selectBackupManifest(

    mockClient(true, false)

  ),

  /REQUIRED_BACKUP_MANIFEST_UNAVAILABLE/

);

pass("MANIFEST_V4_DOWNGRADE_REJECTED");


/* ==========================================
   21. REQUIRED V4 ACCEPTED
========================================== */

assert.equal(
  backup.minimumManifest(),
  4
);

assert.equal(

  await backup.selectBackupManifest(

    mockClient(true, true)

  ),

  4

);

pass("REQUIRED_MANIFEST_V4_ACCEPTED");



    console.log(

      "\n[LSP MANIFEST V3 TEST]",

      `ALL ${passed} TESTS PASS`

    );

  } finally {

    if (original === undefined) {

      delete process.env
        .LSP_PG_REQUIRED_MANIFEST;

    } else {

      process.env
        .LSP_PG_REQUIRED_MANIFEST =
          original;

    }

  }

}


main().catch(() => {

  process.exitCode = 1;

  console.error(
    "[LSP MANIFEST V3 TEST] FAILED"
  );

});