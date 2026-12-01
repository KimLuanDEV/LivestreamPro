"use strict";

/* ==========================================
   LIVESTREAM PRO WHEEL8 HISTORY RUNTIME

   V3.0I.4C.3G.4D.10B.21B.3

   VERIFIED HISTORICAL ARCHIVE
   READ ONLY / SINGLE FLIGHT / PAGINATION
========================================== */

const crypto = require("node:crypto");

const {
  SNAPSHOT_ID,
  createWheel8ReadAdapter
} = require("./lsp-wheel8-read-adapter");

const VERSION = "V3.0I.4C.3G.4D.10B.21B.3";

const DAY = 86400000;
const VN_OFFSET = 7 * 60 * 60 * 1000;

const EXPECTED_HASHES = Object.freeze({

  "wheel8_user_history.json":
    "9835cd93fff3f22cb1686ab1fe00153c1f71bdc9c9fb286e97300cb788cddcf9",

  "wheel8_history.json":
    "311c2b1ef2b8b5b895d66483d0378196379d022fec9175a7c225cf7c1c161561",

  "wheel8_round_count.json":
    "61f69137854b43aa5df9a260cb3b08cba355b94ba9cad9c455881ccd7ee45085"

});

function ensure(ok, code) {

  if (!ok) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }

}

function sha(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}

function getDayTs(ts) {

  ensure(
    Number.isSafeInteger(ts) && ts >= 0,
    "INVALID_HISTORY_TIMESTAMP"
  );

  return Math.floor(
    (ts + VN_OFFSET) / DAY
  ) * DAY - VN_OFFSET;

}


/* ==========================================
   LOAD VERIFIED SQL ARCHIVE
========================================== */

async function loadVerifiedArchive(pool) {

  const client = await pool.connect();

  let discard = false;

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    await client.query(
      "SET LOCAL statement_timeout = '10s'"
    );

    const reader =
      createWheel8ReadAdapter(client);

    const archive =
      await reader.readArchive();

    for (const [name, expected] of
      Object.entries(EXPECTED_HASHES)) {

      ensure(
        archive.get(name)?.sha256 === expected,
        "WHEEL8_ARCHIVE_BASELINE_MISMATCH"
      );

    }

    await client.query("COMMIT");

    return archive;

  } catch (error) {

    try {

      await client.query("ROLLBACK");

    } catch {

      discard = true;

    }

    throw error;

  } finally {

    client.release(discard);

  }

}


/* ==========================================
   HISTORY RUNTIME
========================================== */

function createHistoryRuntime(loadArchive) {

  let cache = null;
  let inFlight = null;

  const counters = {

    loads: 0,

    hits: 0,

    coalesced: 0,

    failures: 0

  };


  /* SINGLE FLIGHT CACHE */

  async function getArchive() {

    if (cache) {

      counters.hits++;

      return cache;

    }

    if (inFlight) {

      counters.coalesced++;

      return inFlight;

    }

    counters.loads++;

    inFlight = Promise.resolve()

      .then(loadArchive)

      .then(archive => {

        ensure(
          archive instanceof Map,
          "INVALID_HISTORY_ARCHIVE"
        );

        cache = structuredClone(archive);

        return cache;

      })

      .catch(error => {

        counters.failures++;

        throw error;

      })

      .finally(() => {

        inFlight = null;

      });

    return inFlight;

  }


  /* STABLE ARCHIVE RECORD ID */

  function recordId(kind, uid, index) {

    return sha(JSON.stringify([

      SNAPSHOT_ID,

      kind,

      uid,

      index

    ]));

  }


  /* PROJECT USER HISTORY */

  function projectUser(row, uid, index) {

    const dayTs = getDayTs(row.ts);

    return {

      recordId: recordId("my", uid, index),

      legacyRoundKey:
        `${dayTs}:${row.roundId}`,

      roundId: row.roundId,

      dayTs,

      slot: row.slot,

      bet: row.bet,

      win: row.win,

      multiplier: row.multiplier,

      winSlot: row.winSlot,

      event: row.event ?? null,

      ts: row.ts,

      source: "legacy-archive"

    };

  }


  /* PROJECT ROUND HISTORY */

  function projectRound(row, index) {

    return {

      recordId: recordId("rounds", null, index),

      roundId: row.roundId,

      eventDayTs: getDayTs(row.ts),

      slot: row.slot,

      multi: row.multi,

      slots: Array.isArray(row.slots)

        ? [...row.slots]

        : [row.slot],

      event: row.event ?? null,

      ts: row.ts,

      source: "legacy-archive"

    };

  }


  /* ========================================
     PAGINATED HISTORY READER
  ======================================== */

  async function readPage(input) {

    const {

      kind,

      uid = null,

      offset = 0,

      limit = 50

    } = input;

    ensure(

      ["my", "rounds"].includes(kind),

      "INVALID_HISTORY_KIND"

    );

    ensure(

      Number.isSafeInteger(offset) &&

      offset >= 0 &&

      offset <= 100000,

      "INVALID_HISTORY_OFFSET"

    );

    ensure(

      Number.isSafeInteger(limit) &&

      limit >= 1 &&

      limit <= 100,

      "INVALID_HISTORY_LIMIT"

    );

    if (kind === "my") {

      ensure(

        typeof uid === "string" &&

        uid.length > 0 &&

        uid.length <= 128,

        "INVALID_UID"

      );

    }

    const archive = await getArchive();

    let source;

    if (kind === "my") {

      const users = archive.get(
        "wheel8_user_history.json"
      ).data;

      source = Object.hasOwn(users, uid)

        ? users[uid]

        : [];

    } else {

      source = archive.get(
        "wheel8_history.json"
      ).data;

    }

    ensure(

      Array.isArray(source),

      "INVALID_HISTORY_RECORDS"

    );

    const records = source

      .slice(offset, offset + limit)

      .map((row, index) =>

        kind === "my"

          ? projectUser(
              row, uid, offset + index
            )

          : projectRound(
              row, offset + index
            )

      );

    return {

      version: VERSION,

      snapshotId: SNAPSHOT_ID,

      source: "legacy-archive",

      historical: true,

      kind,

      total: source.length,

      offset,

      limit,

      hasMore:
        offset + records.length < source.length,

      records

    };

  }


  return Object.freeze({

    readPage,

    stats() {

      return {

        ...counters,

        cached: cache !== null,

        loading: inFlight !== null

      };

    }

  });

}

module.exports = Object.freeze({

  VERSION,

  createHistoryRuntime,

  loadVerifiedArchive

});