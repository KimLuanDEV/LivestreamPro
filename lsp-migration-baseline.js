"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.5

   CENTRALIZED BASELINE REGISTRY V2.0
========================================== */

const VERSION = "V3.0I.4C.3G.4D.9E";

/*
 * WALLET_RECONCILIATION is registered.
 * Activate only after isolated restore PASS
 * and repository compatibility review.
 */

const ACTIVE_REVISION = "SOCIAL_RECONCILIATION";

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

  }),

SOCIAL_RECONCILIATION: Object.freeze({

  tables14:
    "d3805097ae49a5f6a66119a7cdd2a28028fb71fdaf1f32b9b93649ceca46f1b9",

  tables15:
    "58ef5d24cebc7a57b47eb285d3d0beab973254c6519dc178e8f629907a8779f9",

  tables16:
    "4e093c0d787902f4834728dd57da52c6de904b789d946a8bd5561f9649825443",

  tables17:
    "8cb0289783f14798572562bd9cac948c180b70feb3dabac3f82e9a13c89f0bcf",

  tables18:
    "fb7788620b428b1b2450d6ff7023a1a8c665b8a10e427279c5d4228bc252e576"

}),

GAME_RECONCILIATION: Object.freeze({

  tables14:
    "e2e3a5f89645ca0345619aa688494c7ad61e81d52f14ec8ea2cd2ad0a9508766",

  tables15:
    "02d947751fc39a84f7a087104af05cea36aeca17b41e19915d74933140d42111",

  tables16:
    "84040e48d01425d80223bfa093fad76a81326e5b1669abfa9ed53fd3b73c676f",

  tables17:
    "7cb53545c1e3499f29f4b1ce971f7e83f37e8069e220299f3cbf7c5785334907",

  tables18:
    "36e9c50889fea718ae9934d4751696c4ac137037e4fd8cafcb12541dada23f24"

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


/* ==========================================
   APPROVED SOCIAL RECONCILIATION
========================================== */

const SOCIAL_APPROVAL = Object.freeze({

  requestId:
    "migration-social-reconcile-v3",

  classification:
    "authoritative_social_snapshot_reconciliation",

  beforeRevision:
    "WALLET_RECONCILIATION",

  afterRevision:
    "SOCIAL_RECONCILIATION",

  before:
    REVISIONS.WALLET_RECONCILIATION.tables18,

  after:
    REVISIONS.SOCIAL_RECONCILIATION.tables18,

  commitJournalSha256:
    "f2c7e41f02c500b31219486b7e54c490b5700a802395f9082241d8baf5e125f2",

  sourceProjectionHash:
    "f5379f01ca1cd5b6bd7165a6557a52636f384b7c5dcce4a4dc6574dfaa422bf8",

  comparisonDigest:
    "d0eee94b448012f788665c252a4ca647a7e639bcd287d7a37babf417e223b9d1",

  protectedAccountFingerprint:
    "912af02cff81fa49dd327045989bb36559f244ce7898d91b078b7665e71449c8",

  sourceHashes: Object.freeze({

    "users.json":
      "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4",

    "social_posts.json":
      "154a2f8cd02b1fdfdcb12cd41ac951ea8c6fca549634efd46ae013dc97725b9f",

    "inbox.json":
      "0f277267f644a90507604c44bd77973812cc148283aa432d1c2f275b5e39da4d"

  }),

  beforeSocialManifest:
    "6d067231fcfc98623cf56c8fcf0670bcd354aa6529eeed1c81da0ac1dfca9dc2",

  afterSocialManifest:
    "a8009b24cef4c2c8212974ad16c6f3c8e41e112a26586e3a92b87799d0c217c8",

  records: Object.freeze({

    accounts: 47,

    relationships: 47,

    edges: 45,

    posts: 76,

    inbox_owners: 14,

    inbox_items: 632

  }),

  affectedAccounts: 2,

  addedFriendEdges: 2,

  changedTables: Object.freeze([

    "lsp_migration.accounts",

    "lsp_social_stage.relationships",

    "lsp_social_stage.edges",

    "lsp_social_stage.posts",

    "lsp_social_stage.inbox_items",

    "lsp_social_stage.snapshot"

  ]),

  changedTableCount: 6,

  protectedTableCount: 12,

  socialMismatches: 0,

  financialDataPreserved: true,

  inboxStableIdentityVerified: false,

  historicalFinancialEvidenceStatus:
    "INCOMPLETE",

  synchronizationCommitted: true

});



/* ==========================================
   APPROVED GAME RECONCILIATION

   V3.0I.4C.3G.4D.9E
========================================== */

const GAME_APPROVAL = Object.freeze({

  requestId:
    "migration-game-reconcile-v3",

  classification:
    "append_only_immutable_game_snapshot",

  beforeRevision:
    "SOCIAL_RECONCILIATION",

  afterRevision:
    "GAME_RECONCILIATION",

  before:
    REVISIONS.SOCIAL_RECONCILIATION.tables18,

  after:
    REVISIONS.GAME_RECONCILIATION.tables18,

  commitJournalSha256:
    "10c6d1adfe2c0201a1cb501f4eed783585fbd0581de3683018fc29107b8a9ae5",

  comparisonDigest:
    "b3f5548b92ec606d7c79f0414559eb02b5a931d8225ea43f291c87515295cc4e",

  originalSnapshot: Object.freeze({

    snapshotId:
      "62ab5ecec01a65437fbba7987a160786ad3435c8835afb3c2b94e63df64130c0",

    files: 17,

    totalBytes: "10000379"

  }),

  appendedSnapshot: Object.freeze({

    snapshotId:
      "1738135b5f8346ccc8606a3dd1b6bf5383a91288d49329c82a6a37eba121a942",

    files: 17,

    totalBytes: "10286403"

  }),

  combinedInventory: Object.freeze({

    snapshots: 2,

    files: 34,

    bytes: "20286782"

  }),

  originalSnapshotTableDigest:
    "ba95d2d63ff94a8d1919d4c7232f1ff03969acc1b3b4243ce1610ae0a3d17275",

  originalFileTableDigest:
    "59e7ca4630ec16cb0b1e8e52ebc29b4bc05bad1cbbbe426f87e0e4d95fa7f6cd",

  committedSnapshotTableDigest:
    "3f3712e54ae09780075dbecac19cdc6e6a8d3423321fbfa11c65a42d3dfff816",

  committedFileTableDigest:
    "ecddfa640f7f1c5f31cffac19070865b8cafe6bce1a2eef54342b25524886a0a",

  changedFiles: Object.freeze([

    "dtp_history.json",

    "dtp_round_count.json",

    "time_race_history.json",

    "time_race_round_count.json",

    "wheel8_history.json",

    "wheel8_round_count.json",

    "wheel8_user_history.json"

  ]),

  changedTables: Object.freeze([

    "lsp_game_stage.snapshots",

    "lsp_game_stage.files"

  ]),

  changedTableCount: 2,

  protectedTableCount: 16,

  precommitPgBackup: Object.freeze({

    filename:
      "lsp-pg-2026-11-30T14-50-10-304Z-de6866c1e75c34ab01a31fd3e46de37d.lspenc",

    sha256:
      "aba7d13b655397425f58d6ce1499a3704456b9b0a1e69f9e5c21387688c8b455",

    bytes: 2608869

  }),

  precommitJsonBackup: Object.freeze({

    filename:
      "hourly-2026-11-30T15-54-18-525Z.lspbak",

    sha256:
      "a557d3c447e86d55d0bc67eb2fcd7771792a8243ed3549b59bc17251dfb3754f",

    bytes: 157975

  }),

  capacityTest: Object.freeze({

    dumpBytes: 5082120,

    maxDumpBytes: 33554432,

    tablesVerified: 18,

    exactTocVerified: true

  }),

  originalSnapshotPreserved: true,

  sourceMismatches: 0,

  financialDataPreserved: true,

  walletModified: false,

  activeRoundStateVerified: false,

  settlementIntegrityVerified: false,

  settlementReplayed: false,

  historicalFinancialEvidenceStatus:
    "INCOMPLETE",

  synchronizationCommitted: true

});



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

SOCIAL_APPROVAL,

GAME_APPROVAL,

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


      committedSocialRevision:
  "SOCIAL_RECONCILIATION",

socialRevisionActivated:

  ACTIVE_REVISION ===
    "SOCIAL_RECONCILIATION",

socialApproval:
  SOCIAL_APPROVAL,

  committedGameRevision:
  "GAME_RECONCILIATION",

gameRevisionActivated:

  ACTIVE_REVISION ===
    "GAME_RECONCILIATION",

gameApproval:
  GAME_APPROVAL,

  

    databaseVerified: false,

    productionCutover: false

  }, null, 2));

}