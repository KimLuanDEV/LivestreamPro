"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3F

   CENTRALIZED BASELINE REGISTRY
========================================== */

const VERSION = "V3.0I.4C.3F";

/*
 * Chỉ thay đổi ACTIVE_REVISION sau khi
 * migration đã COMMIT và được xác minh.
 */

const ACTIVE_REVISION = "PROFILE_DELTA";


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
      "1760a60483dcf8875453acc6ab629b61c7b6b8daf89b2e1ffa72e400968b2221"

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
   VALIDATION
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
    tableCount > 17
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

    databaseVerified: false,

    productionCutover: false

  }, null, 2));

}