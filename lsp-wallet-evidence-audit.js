"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.1B

   FINANCIAL TRANSACTION EVIDENCE AUDIT

   READ ONLY
   NO WALLET MODIFICATION
   NO LEDGER MODIFICATION
========================================== */

const fs = require("node:fs");
const path = require("node:path");

const {
  isDeepStrictEqual: equal,
  TextDecoder
} = require("node:util");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const registry = require("./lsp-migration-baseline");

const {
  readSource,
  readDatabase,
  verifyOpeningLedger,
  verifyTombstones,
  analyzeWalletDrift,
  arrayDelta,
  amount,
  accountRef,
  sameStat,
  sha256
} = require("./lsp-wallet-drift-audit");

const VERSION = "V3.0I.4C.3G.1B";

const DATA_DIR = "/opt/render/project/data";

const SOURCE_HASH =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const MAX_BYTES = 32 * 1024 * 1024;

const FIELDS = [
  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"
];


/* ==========================================
   HELPERS
========================================== */

function ensure(condition, code) {
  if (!condition) {
    throw new Error(code);
  }
}

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function list(value) {
  if (value === undefined) return [];

  ensure(
    Array.isArray(value),
    "INVALID_HISTORY_ARRAY"
  );

  return value;
}

function zero() {
  return Object.fromEntries(
    FIELDS.map(field => [field, 0n])
  );
}

function add(target, source) {
  for (const field of FIELDS) {
    target[field] += source[field];
  }
}


/* ==========================================
   STABLE FILE READER
========================================== */

function readFile(filename) {
  const file = path.join(DATA_DIR, filename);

  const fd = fs.openSync(
    file,
    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW
  );

  let raw;

  try {
    const before = fs.fstatSync(fd, {
      bigint: true
    });

    ensure(
      before.isFile() &&
      before.size > 0n &&
      before.size <= BigInt(MAX_BYTES),
      "INVALID_EVIDENCE_FILE"
    );

    raw = fs.readFileSync(fd);

    const after = fs.fstatSync(fd, {
      bigint: true
    });

    const current = fs.lstatSync(file, {
      bigint: true
    });

    ensure(
      sameStat(before, after) &&
      sameStat(after, current) &&
      raw.length === Number(before.size),
      "EVIDENCE_FILE_CHANGED_DURING_READ"
    );

    return {
      digest: sha256(raw),
      data: JSON.parse(
        new TextDecoder("utf-8", {
          fatal: true
        }).decode(raw)
      )
    };

  } finally {
    if (raw) raw.fill(0);

    fs.closeSync(fd);
  }
}


/* ==========================================
   BUILD TRANSFER REQUEST INDEX
========================================== */

function requestIndex(accounts) {
  const result = new Map();

  for (const [uid, account] of accounts) {

    for (const row of list(
      account.root.transferRequests
    )) {

      ensure(
        isObject(row) &&
        typeof row.id === "string" &&
        row.id.length > 0 &&
        row.fromUid === uid &&
        typeof row.toUid === "string" &&
        row.toUid !== uid &&

        ["pending", "approved", "rejected"]
          .includes(row.status),

        "INVALID_TRANSFER_REQUEST"
      );

      ensure(
        !result.has(row.id),
        "DUPLICATE_TRANSFER_REQUEST_ID"
      );

      const value = amount(row.amount);

      ensure(
        value > 0n,
        "INVALID_TRANSFER_AMOUNT"
      );

      result.set(row.id, {
        id: row.id,
        fromUid: uid,
        toUid: row.toUid,
        amount: value,
        status: row.status,
        createdAt: row.createdAt,
        processedAt: row.processedAt
      });
    }
  }

  return result;
}


/* ==========================================
   VERIFY APPROVED TRANSFER HISTORY
========================================== */

function matchingHistory(
  accounts,
  uid,
  request,
  type,
  peer
) {
  const account = accounts.get(uid);

  if (!account) return false;

  const matches = list(
    account.root.transferHistory
  ).filter(row =>
    row?.id === request.id
  );

  if (matches.length !== 1) {
    return false;
  }

  const row = matches[0];

  try {
    return (
      row.type === type &&
      row.uid === peer &&
      row.status === "approved" &&
      amount(row.amount) === request.amount &&
      Number(row.time) ===
        Number(request.processedAt)
    );

  } catch {
    return false;
  }
}


/* ==========================================
   TRANSFER FINANCIAL STATE

   Pending:
     sender coins held

   Approved:
     sender coins held
     sender coinSent increased
     recipient coins credited

   Rejected:
     hold refunded
========================================== */

function transferEffect(request, uid) {
  const result = zero();

  if (!request) return result;

  if (request.status === "rejected") {
    return result;
  }

  if (request.fromUid === uid) {
    result.coins -= request.amount;

    if (request.status === "approved") {
      result.coinSent += request.amount;
    }
  }

  if (
    request.toUid === uid &&
    request.status === "approved"
  ) {
    result.coins += request.amount;
  }

  return result;
}


/* ==========================================
   TRANSFER DELTA RECONCILIATION
========================================== */

function auditTransfers(source, previous) {

  const current = requestIndex(source);
  const old = requestIndex(previous);

  const effects = new Map(
    [...source.keys()].map(uid => [
      uid,
      zero()
    ])
  );

  const summary = {
    sourceRequests: current.size,
    stagingRequests: old.size,

    newRequests: 0,
    statusTransitions: 0,

    newApproved: 0,
    newPending: 0,
    newRejected: 0,

    approvedHistoryPaired: 0,
    approvedHistoryUnpaired: 0,

    removedRequests: 0,
    removedPendingRequests: 0,

    invalidTransitions: 0,
    immutableFieldConflicts: 0,
    missingAccountReferences: 0,

    candidateApprovedAmount: 0n,

    unresolvedPendingCount: 0,
    unresolvedPendingAmount: 0n
  };


  for (const [id, request] of current) {

    if (request.status === "pending") {
      summary.unresolvedPendingCount++;

      summary.unresolvedPendingAmount +=
        request.amount;
    }

    const before = old.get(id);

    if (before) {
      if (
        before.fromUid !== request.fromUid ||
        before.toUid !== request.toUid ||
        before.amount !== request.amount ||
        before.createdAt !== request.createdAt
      ) {
        summary.immutableFieldConflicts++;
        continue;
      }

      if (before.status === request.status) {
        continue;
      }

      if (before.status !== "pending") {
        summary.invalidTransitions++;
        continue;
      }

      summary.statusTransitions++;

    } else {
      summary.newRequests++;

      if (request.status === "approved") {
        summary.newApproved++;
      }

      if (request.status === "pending") {
        summary.newPending++;
      }

      if (request.status === "rejected") {
        summary.newRejected++;
      }
    }

    if (
      !source.has(request.fromUid) ||
      !source.has(request.toUid)
    ) {
      summary.missingAccountReferences++;
      continue;
    }

    if (request.status === "approved") {
      const senderMatches = matchingHistory(
        source,
        request.fromUid,
        request,
        "send",
        request.toUid
      );

      const recipientMatches = matchingHistory(
        source,
        request.toUid,
        request,
        "receive",
        request.fromUid
      );

      if (senderMatches && recipientMatches) {
        summary.approvedHistoryPaired++;
      } else {
        summary.approvedHistoryUnpaired++;
      }

      summary.candidateApprovedAmount +=
        request.amount;
    }

    /*
     * Difference between lifecycle states.
     * Never deduct the original hold twice.
     */

    for (const uid of [
      request.fromUid,
      request.toUid
    ]) {

      const newEffect =
        transferEffect(request, uid);

      const oldEffect =
        transferEffect(before, uid);

      for (const field of FIELDS) {
        effects.get(uid)[field] +=

          newEffect[field] -
          oldEffect[field];
      }
    }
  }


  /* Missing requests are NOT presumed refunded. */

  for (const [id, request] of old) {

    if (!current.has(id)) {
      summary.removedRequests++;

      if (request.status === "pending") {
        summary.removedPendingRequests++;
      }
    }
  }

  return {
    summary,
    effects
  };
}


/* ==========================================
   SOCIAL POST INDEX
========================================== */

function postIndex(posts) {
  ensure(
    Array.isArray(posts),
    "INVALID_SOCIAL_POSTS"
  );

  const result = new Map();

  for (const post of posts) {
    ensure(
      isObject(post) &&
      typeof post.id === "string" &&
      typeof post.uid === "string" &&
      !result.has(post.id),

      "INVALID_SOCIAL_POST_IDENTITY"
    );

    result.set(post.id, post);
  }

  return result;
}


/* ==========================================
   DAILY MISSION EVIDENCE
========================================== */

function auditMission(
  uid,
  current,
  previous,
  posts
) {

  const a =
    current.profile.dailyMissions?.socialPost;

  const b =
    previous.profile.dailyMissions?.socialPost;

  const result = {
    changed: !equal(a, b),
    newMissionDay: false,
    postMatched: false,
    candidateReward: 0n
  };

  if (!result.changed || !isObject(a)) {
    return result;
  }

  result.newMissionDay =
    typeof a.day === "string" &&
    a.day !== b?.day;

  const post = posts.get(a.postId);

  result.postMatched = post?.uid === uid;

  if (
    result.newMissionDay &&
    result.postMatched &&
    a.reward === 100 &&
    Number.isFinite(Date.parse(a.completedAt))
  ) {
    result.candidateReward = 100n;
  }

  return result;
}


/* ==========================================
   SOCIAL POST GIFT EVIDENCE

   Compare cumulative byUser amounts.
   Deleted posts and decreasing totals
   remain unresolved.
========================================== */

function auditPostGifts(
  accounts,
  currentPosts,
  oldPosts
) {
  const effects = new Map(
    [...accounts.keys()].map(uid => [
      uid,
      zero()
    ])
  );

  const summary = {
    changedGiftPairs: 0,
    candidateGiftAmount: 0n,
    removedPosts: 0,
    decreases: 0,
    invalidReferences: 0
  };

  for (const id of oldPosts.keys()) {
    if (!currentPosts.has(id)) {
      summary.removedPosts++;
    }
  }

  for (const [id, post] of currentPosts) {

    const previous = oldPosts.get(id);

    if (previous && previous.uid !== post.uid) {
      summary.invalidReferences++;
      continue;
    }

    const current =
      post.gifts?.byUser ?? {};

    const old =
      previous?.gifts?.byUser ?? {};

    ensure(
      isObject(current) &&
      isObject(old),
      "INVALID_POST_GIFT_CONTAINER"
    );

    const senders = new Set([
      ...Object.keys(current),
      ...Object.keys(old)
    ]);

    for (const sender of senders) {

      const delta =

        amount(
          Object.hasOwn(current, sender)
            ? current[sender]
            : 0
        ) -

        amount(
          Object.hasOwn(old, sender)
            ? old[sender]
            : 0
        );

      if (delta === 0n) continue;

      if (delta < 0n) {
        summary.decreases++;
        continue;
      }

      if (
        sender === post.uid ||
        !accounts.has(sender) ||
        !accounts.has(post.uid)
      ) {
        summary.invalidReferences++;
        continue;
      }

      effects.get(sender).coins -= delta;
      effects.get(sender).coinSent += delta;

      effects.get(post.uid).coinReceived += delta;

      summary.changedGiftPairs++;
      summary.candidateGiftAmount += delta;
    }
  }

  return {
    summary,
    effects
  };
}


/* ==========================================
   WHEEL8 ARCHIVED EVIDENCE
========================================== */

async function readArchivedWheel8(client) {

  const result = await client.query(`
    SELECT
      payload,
      sha256
    FROM lsp_game_stage.files
    WHERE filename = 'wheel8_user_history.json'
  `);

  ensure(
    result.rows.length === 1,
    "WHEEL8_ARCHIVE_SELECTION_REQUIRED"
  );

  const row = result.rows[0];

  ensure(
    Buffer.isBuffer(row.payload) &&
    row.payload.length <= MAX_BYTES &&
    sha256(row.payload) === row.sha256,

    "WHEEL8_ARCHIVE_INTEGRITY_FAILED"
  );

  const data = JSON.parse(
    new TextDecoder("utf-8", {
      fatal: true
    }).decode(row.payload)
  );

  ensure(
    isObject(data),
    "INVALID_WHEEL8_ARCHIVE"
  );

  return data;
}


/* ==========================================
   WHEEL8 HISTORY DELTA

   Nominal results only.
   Never treat win as actual cash credit.
========================================== */

function auditWheel8(
  uid,
  current,
  previous,
  account,
  oldAccount
) {
  const delta = arrayDelta(

    list(
      Object.hasOwn(current, uid)
        ? current[uid]
        : undefined
    ),

    list(
      Object.hasOwn(previous, uid)
        ? previous[uid]
        : undefined
    )

  );

  let addedBets = 0n;
  let nominalWins = 0n;
  let invalidRecords = 0;

  const rounds = new Set();

  for (const row of delta.added) {

    try {
      ensure(
        isObject(row) &&
        row.roundId !== undefined &&
        Number.isSafeInteger(Number(row.ts)) &&
        Number(row.ts) > 0,
        "INVALID_WHEEL8_RECORD"
      );

      const bet = amount(row.bet);
      const win = amount(row.win);

      ensure(
        bet > 0n,
        "INVALID_WHEEL8_BET"
      );

      addedBets += bet;
      nominalWins += win;

      rounds.add(
        JSON.stringify([
          row.roundId,
          row.ts
        ])
      );

    } catch {
      invalidRecords++;
    }
  }

  const offer =
    account.root.wheel8DoubleOffer;

  const oldOffer =
    oldAccount.root.wheel8DoubleOffer;

  const offerChanged =
    !equal(offer, oldOffer);

  let latestOfferReward = null;

  if (
    offerChanged &&
    offer?.status === "completed"
  ) {
    latestOfferReward =
      amount(offer.reward);
  }

  return {
    addedRecords: delta.added.length,
    removedRecords: delta.removed,
    observedRoundGroups: rounds.size,
    invalidRecords,

    observedAddedBets: addedBets,

    observedNominalWins: nominalWins,

    nominalNet:
      nominalWins - addedBets,

    doubleOfferChanged: offerChanged,

    latestOfferPending:
      offer?.status === "pending",

    latestCompletedOfferReward:
      latestOfferReward,

    actualPayoutVerified: false,

    completeGameHistory: false
  };
}


/* ==========================================
   MAIN READ ONLY AUDIT
========================================== */

async function main() {

  console.log(
    "[LSP WALLET EVIDENCE " + VERSION + "] START"
  );

  let client;
  let transaction = false;

  try {
    ensure(
      process.argv[2] === "--audit",

      "READ_ONLY_AUDIT_REQUIRED"
    );

    ensure(
      registry.ACTIVE_REVISION === "PROFILE_DELTA",

      "UNEXPECTED_BASELINE_REVISION"
    );

    const source = readSource();

    ensure(
      source.digest === SOURCE_HASH,

      "WALLET_SOURCE_CHANGED_REAUDIT_REQUIRED"
    );

    const wheelFile =
      readFile("wheel8_user_history.json");

    const postFile =
      readFile("social_posts.json");

    ensure(
      isObject(wheelFile.data),
      "INVALID_WHEEL8_SOURCE"
    );

    pass("APPROVED_SOURCE_SNAPSHOT");

    await db.healthCheck();

    client = await db.getPool().connect();

    await client.query(
      "BEGIN ISOLATION LEVEL " +
      "REPEATABLE READ READ ONLY"
    );

    transaction = true;

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const integrity =
      await backup.fingerprintPrefix(client, 4)


ensure(
  backup.minimumManifest() === 5 &&

  integrity.tables.length === 17 &&

  integrity.inventoryManifestVersion === 5 &&

  integrity.inventoryTablesVerified === 18 &&

  integrity.fullDatabaseFingerprint ===
    "29c3f08c34c1be248a5ef985abd67e8d647e7b80314223aea9886c9583f04101",

  "FINANCIAL_EVIDENCE_V18_BASELINE_MISMATCH"
);

pass("FINANCIAL_EVIDENCE_V18_BASELINE");

    ensure(
      integrity.tables.length === 17 &&
      integrity.databaseFingerprint ===
        registry.getBaseline(17),

      "EVIDENCE_BASELINE_MISMATCH"
    );

    pass("APPROVED_DATABASE_BASELINE");

    const pg = await readDatabase(client);

    verifyOpeningLedger(source, pg);

    await verifyTombstones(client);

    const drift =
      analyzeWalletDrift(source, pg);


    const transfer = auditTransfers(
      source.accounts,
      pg.accounts
    );

    const oldPostsResult = await client.query(`
      SELECT payload
      FROM lsp_social_stage.posts
      ORDER BY position
    `);

    const oldPosts = postIndex(
      oldPostsResult.rows.map(
        row => row.payload
      )
    );

    const currentPosts =
      postIndex(postFile.data);

    const postGifts = auditPostGifts(
      source.accounts,
      currentPosts,
      oldPosts
    );

    const archivedWheel8 =
      await readArchivedWheel8(client);

    pass("WHEEL8_ARCHIVE_INTEGRITY");


    const accounts = [];

    const residualTotals = zero();

    for (const [uid, current]
      of source.accounts) {

      const previous = pg.accounts.get(uid);

      const mission = auditMission(
        uid,
        current,
        previous,
        currentPosts
      );

      const evidence = zero();

      add(
        evidence,
        transfer.effects.get(uid)
      );

      add(
        evidence,
        postGifts.effects.get(uid)
      );

      evidence.coins +=
        mission.candidateReward;

      const actual = zero();
      const residual = zero();

      for (const field of FIELDS) {
        actual[field] =

          current.wallet[field] -
          previous.wallet[field];

        residual[field] =

          actual[field] -
          evidence[field];
      }

      add(residualTotals, residual);

      const wheel8 = auditWheel8(
        uid,
        wheelFile.data,
        archivedWheel8,
        current,
        previous
      );

      const relevant =

        FIELDS.some(field =>
          actual[field] !== 0n ||
          evidence[field] !== 0n
        ) ||

        mission.changed ||

        wheel8.addedRecords > 0 ||

        wheel8.doubleOfferChanged;

      if (!relevant) continue;

      accounts.push({
        accountRef: accountRef(uid),

        actualWalletDelta: actual,

        candidateTransferEffect:
          transfer.effects.get(uid),

        candidatePostGiftEffect:
          postGifts.effects.get(uid),

        dailyMission: mission,

        candidateEvidenceTotal:
          evidence,

        residualAfterCandidateEvidence:
          residual,

        wheel8,

        financialCauseVerified: false
      });
    }

    pass("FINANCIAL_EVIDENCE_ANALYZED");


    await client.query("ROLLBACK");

    transaction = false;


    ensure(
      readSource().digest === source.digest &&

      readFile("wheel8_user_history.json").digest ===
        wheelFile.digest &&

      readFile("social_posts.json").digest ===
        postFile.digest,

      "EVIDENCE_SOURCE_CHANGED"
    );

    pass("EVIDENCE_SOURCE_STABILITY");


    console.log(
      "\n[WALLET TRANSACTION EVIDENCE REPORT]"
    );

    console.log(JSON.stringify({

      version: VERSION,

      mode: "READ_ONLY",

      sourceSnapshotSha256:
        source.digest,

      databaseFingerprint:
        integrity.databaseFingerprint,

      walletsCompared:
        drift.accounts,

      walletDelta:
        drift.netDelta,

      transfers:
        transfer.summary,

      postGifts:
        postGifts.summary,

      residualAfterCandidateEvidence:
        residualTotals,

      accountEvidence:
        accounts,

      sourceStable: true,

      wheel8NominalNetIncludedInResidual:
        false,

      transactionCoverageComplete:
        false,

      financialCauseVerified:
        false,

      walletModified:
        false,

      ledgerModified:
        false,

      jsonFilesModified:
        false,

      productionCutover:
        false,

      status:
        "PASS_WALLET_EVIDENCE_AUDIT"

    }, (_, value) =>

      typeof value === "bigint"
        ? value.toString()
        : value

    , 2));

  } catch (error) {

    process.exitCode = 1;

    const code = String(
      error?.code ||
      error?.message ||
      "EVIDENCE_AUDIT_FAILED"
    );

    console.error(
      "[WALLET EVIDENCE] FAILED",

      /^[A-Z0-9_]{1,100}$/.test(code)
        ? code
        : "EVIDENCE_AUDIT_FAILED"
    );

  } finally {

    if (client) {

      if (transaction) {
        try {
          await client.query("ROLLBACK");
        } catch {}
      }

      client.release(true);
    }

    await db.close();

    console.log(
      "[LSP DATABASE] POOL CLOSED"
    );
  }
}

if (require.main === module) {
  main().catch(() => {
    process.exitCode = 1;

    console.error(
      "[WALLET EVIDENCE] FATAL_ERROR"
    );
  });
}