"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.5

   CENTRALIZED BASELINE REGISTRY V2.0
========================================== */

const VERSION = "V3.0I.4C.3G.4D.6B";

/*
 * WALLET_RECONCILIATION is registered.
 * Activate only after isolated restore PASS
 * and repository compatibility review.
 */

const ACTIVE_REVISION = "WALLET_RECONCILIATION";

/* ==========================================
   VERIFIED BASELINE HISTORY
========================================== */

const REVISIONS = Object.freeze({

  AUTH_RECOVERY: Object.freeze({

    tables15:
      "9d045a80d353d840344ed9ccf015f4af47c9e2305ec2c30dfd4f9a25c3472768",

    tables16:
      "7dd4ae1dd915da3933c6a82eadf337bed7278c2c5edf2abb23bc5a1418317a10",

    tables17:
      "ec41ac8f04821fa693df31ff92361a201e30f297f6b5ac9cf49c615f085b6382"

  }),

  PROFILE_DELTA: Object.freeze({

    tables14:
      "c0661dc936fd1633f9c0eb89c48bf99b1a4242164f6885eaf82af491ee13c08b",

    tables15:
      "85f61fe0fb77a4d59089bbddd4c8973dee614281e38c09d617e06d5f9bcc4c42",

    tables16:
      "aac97d37e5c16c0405018d8c7bc22911b58690776e50bd7ff7f6d58ac6bfaca2",

    tables17:
      "1760a60483dcf8875453acc6ab629b61c7b6b8daf89b2e1ffa72e400968b2221",

    tables18:
      "29c3f08c34c1be248a5ef985abd67e8d647e7b80314223aea9886c9583f04101"

  }),

  WALLET_RECONCILIATION: Object.freeze({

    tables14:
      "8f21e3f58f0741b548e4dadd0fbaf41934d5ce7d409696003f46de2ed8551453",

    tables15:
      "c6dfab3c5fcff4e5cd3715f087d40f581278c85189ec1f794b407cbc7ca8dbce",

    tables16:
      "d8d65ee3b00d4a7bdc45109efe859bc6b52a98f31f0c0b963c623ba137ec71ff",

    tables17:
      "7b0c158f522728ed3233af9989f9877506c519b9e9cd9962a81eecc8bb8a2ee6",

    tables18:
      "529c02d0a7235c1c5f23ac3178759f1d2bc365e02df54aa3ff79f497f8eed7f9"

  })

});


/* ==========================================
   APPROVED PROFILE MIGRATION
========================================== */

const PROFILE_APPROVAL = Object.freeze({

  sourceSnapshotSha256:
    "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4",

  beforeRevision: "AUTH_RECOVERY",

  afterRevision: "PROFILE_DELTA",

  before:
    REVISIONS.AUTH_RECOVERY.tables17,

  after:
    REVISIONS.PROFILE_DELTA.tables17

});


/* ==========================================
   APPROVED WALLET RECONCILIATION
========================================== */

const WALLET_APPROVAL = Object.freeze({

  requestId:
    "migration-reconcile-v3-profile-delta",

  classification:
    "legacy_snapshot_reconciliation",

  sourceSnapshotSha256:
    "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4",

  adjustmentPlanSha256:
    "52beac6141444fcb26b0fd426b31065eda6bf436d3487e629e5f37ed42136e3f",

  commitJournalSha256:
    "fb5b89a065cc29ca45323136e6d71fa72aefa4da6c5e08b35cf4e5daffd5ab56",

  beforeRevision: "PROFILE_DELTA",

  afterRevision: "WALLET_RECONCILIATION",

  before:
    REVISIONS.PROFILE_DELTA.tables18,

  after:
    REVISIONS.WALLET_RECONCILIATION.tables18,

  wallets: 47,

  affectedWallets: 4,

  openingLedgerRecords: 47,

  adjustmentLedgerRecords: 3,

  counterAuditRecords: 4,

  financialTotals: Object.freeze({

    coins: "20640301",

    coinDeposit: "19681289",

    coinSent: "184940929",

    coinReceived: "38648282"

  }),

  evidenceStatus: "incomplete",

  financialCauseVerified: false,

  transactionCoverageComplete: false,

  synchronizationCommitted: true

});


/* ==========================================
   BASELINE VALIDATION
========================================== */

function getBaseline(

  tableCount,

  revision = ACTIVE_REVISION

) {

  if (!Object.hasOwn(REVISIONS, revision)) {

    throw new Error(
      "UNKNOWN_BASELINE_REVISION"
    );

  }

  if (

    !Number.isInteger(tableCount) ||

    tableCount < 14 ||

    tableCount > 18

  ) {

    throw new Error(
      "INVALID_BASELINE_TABLE_COUNT"
    );

  }

  const value =
    REVISIONS[revision]["tables" + tableCount];

  if (

    typeof value !== "string" ||

    !/^[a-f0-9]{64}$/.test(value)

  ) {

    throw new Error(
      "BASELINE_NOT_AVAILABLE"
    );

  }

  return value;

}


/* ==========================================
   PUBLIC INTERFACE
========================================== */

module.exports = Object.freeze({

  VERSION,

  ACTIVE_REVISION,

  REVISIONS,

  PROFILE_APPROVAL,

  WALLET_APPROVAL,

  getBaseline

});


/* ==========================================
   CLI STATUS
========================================== */

if (require.main === module) {

  console.log(JSON.stringify({

    version: VERSION,

    activeRevision: ACTIVE_REVISION,

    activeBaselines:
      REVISIONS[ACTIVE_REVISION],

    registeredRevisions:
      Object.keys(REVISIONS),

    committedWalletRevision:
      "WALLET_RECONCILIATION",

    walletRevisionActivated:
      ACTIVE_REVISION ===
        "WALLET_RECONCILIATION",

    walletApproval:
      WALLET_APPROVAL,

    databaseVerified: false,

    productionCutover: false

  }, null, 2));

}