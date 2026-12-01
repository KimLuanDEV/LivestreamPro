"use strict";

/* ==========================================
   LIVESTREAM PRO WHEEL8 SQL READ ADAPTER

   V3.0I.4C.3G.4D.10B.21B.2

   OFFLINE RECONCILIATION ONLY
========================================== */

const crypto = require("node:crypto");

const VERSION = "V3.0I.4C.3G.4D.10B.21B.2";

const SNAPSHOT_ID =
  "1738135b5f8346ccc8606a3dd1b6bf5383a91288d49329c82a6a37eba121a942";

const HISTORY_FILES = Object.freeze([

  "wheel8_user_history.json",

  "wheel8_history.json",

  "wheel8_round_count.json"

]);

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}

function sha256(buffer) {

  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");

}


/* ==========================================
   VERIFIED SQL READ ADAPTER
========================================== */

function createWheel8ReadAdapter(client) {

  /* ========================================
     REQUIRE READ-ONLY TRANSACTION
  ======================================== */

  async function assertReadOnly() {

    const result = await client.query(`

      SELECT
        current_database() AS db,

        current_setting(
          'transaction_read_only'
        ) AS read_only,

        current_setting(
          'transaction_isolation'
        ) AS isolation

    `);

    const row = result.rows[0];

    ensure(
      row.db === "livestreampro",
      "INVALID_DATABASE_TARGET"
    );

    ensure(
      row.read_only === "on",
      "READ_ONLY_TRANSACTION_REQUIRED"
    );

    ensure(
      row.isolation === "repeatable read",
      "CONSISTENT_SNAPSHOT_REQUIRED"
    );

  }


  /* ========================================
     READ SQL WALLET SNAPSHOT
  ======================================== */

  async function readWallets() {

    await assertReadOnly();

    const result = await client.query(`

      SELECT

        uid,

        coins::text,

        coin_received::text,

        coin_sent::text,

        coin_deposit::text,

        opening_coins::text,

        opening_received::text,

        opening_sent::text,

        opening_deposit::text,

        revision::text

      FROM lsp_runtime.wallets

      ORDER BY uid COLLATE "C"

    `);

    return result.rows;

  }


  /* ========================================
     READ ARCHIVED WHEEL8 FILES
  ======================================== */

  async function readArchive() {

    await assertReadOnly();

    const result = await client.query(`

      SELECT

        filename,

        sha256,

        byte_count,

        payload

      FROM lsp_game_stage.files

      WHERE snapshot_id = $1

        AND filename = ANY($2::text[])

      ORDER BY filename COLLATE "C"

    `, [

      SNAPSHOT_ID,

      HISTORY_FILES

    ]);

    ensure(
      result.rowCount === HISTORY_FILES.length,
      "WHEEL8_ARCHIVE_INCOMPLETE"
    );

    const files = new Map();

    for (const row of result.rows) {

      ensure(
        HISTORY_FILES.includes(row.filename),
        "UNEXPECTED_ARCHIVE_FILE"
      );

      ensure(
        Buffer.isBuffer(row.payload),
        "INVALID_ARCHIVE_PAYLOAD"
      );

      ensure(
        row.payload.length ===
          Number(row.byte_count),
        "ARCHIVE_SIZE_MISMATCH"
      );

      ensure(
        sha256(row.payload) === row.sha256,
        "ARCHIVE_CHECKSUM_MISMATCH"
      );

      files.set(row.filename, {

        bytes: row.payload.length,

        sha256: row.sha256,

        data: JSON.parse(
          row.payload.toString("utf8")
        )

      });

    }

    return files;

  }


  /* ========================================
     READ USER HISTORY FROM SQL ARCHIVE
  ======================================== */

  async function readUserHistory(uid) {

    ensure(
      typeof uid === "string" &&
      uid.length > 0 &&
      uid.length <= 128,
      "INVALID_UID"
    );

    const archive = await readArchive();

    const users = archive.get(
      "wheel8_user_history.json"
    ).data;

    ensure(
      users &&
      typeof users === "object" &&
      !Array.isArray(users),
      "INVALID_ARCHIVED_USER_HISTORY"
    );

    if (!Object.hasOwn(users, uid)) {

      return [];

    }

    ensure(
      Array.isArray(users[uid]),
      "INVALID_USER_HISTORY"
    );

    return structuredClone(users[uid]);

  }


  /* ========================================
     READ ARCHIVED ROUND HISTORY
  ======================================== */

  async function readRoundHistory() {

    const archive = await readArchive();

    const history = archive.get(
      "wheel8_history.json"
    ).data;

    ensure(
      Array.isArray(history),
      "INVALID_ARCHIVED_ROUND_HISTORY"
    );

    return structuredClone(history);

  }


  /* ========================================
     READ ARCHIVED ROUND COUNTER
  ======================================== */

  async function readRoundCounter() {

    const archive = await readArchive();

    const counter = archive.get(
      "wheel8_round_count.json"
    ).data;

    ensure(

      Number.isSafeInteger(counter?.count) &&

      counter.count >= 0 &&

      Number.isSafeInteger(counter?.dayTs) &&

      counter.dayTs >= 0,

      "INVALID_ARCHIVED_ROUND_COUNTER"

    );

    return structuredClone(counter);

  }


  return Object.freeze({

    readWallets,

    readArchive,

    readUserHistory,

    readRoundHistory,

    readRoundCounter

  });

}

module.exports = Object.freeze({

  VERSION,

  SNAPSHOT_ID,

  HISTORY_FILES,

  createWheel8ReadAdapter

});