"use strict";

/* ==========================================
   LIVESTREAM PRO ACCOUNT READ AUTHORITY
   V3.0I.4C.3G.4D.10B.21D.7E
========================================== */

const db = require("./lsp-database");

const VERSION = "V3.0I.4C.3G.4D.10B.21D.7E";
const MAX_ACCOUNTS = 5000;

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(
      new Error(code),
      { code }
    );
  }
}

function validUid(uid) {
  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    uid.trim() === uid &&
    !/[\x00-\x1f\x7f]/.test(uid)
  );
}

function safeAmount(value) {
  const number = Number(value);

  ensure(
    typeof value === "string" &&
    /^[0-9]+$/.test(value) &&
    Number.isSafeInteger(number) &&
    number >= 0,
    "ACCOUNT_INVALID_WALLET_AMOUNT"
  );

  return number;
}


/* ==========================================
   PUBLIC ACCOUNT DIRECTORY

   No credentials
   No trusted tokens
   No wallet balances
   No private profile data
========================================== */

async function readDirectory() {

  const result = await db.query(`

    SELECT
      p.uid,

      p.profile_data->'name' AS name,
      p.profile_data->'avatar' AS avatar,
      p.profile_data->'cover' AS cover,
      p.profile_data->'bio' AS bio,
      p.profile_data->'level' AS level,
      p.profile_data->'verified' AS verified,

      c.authorization_data->'account'->'role'
        AS role,

      c.authorization_data->'account'->'roles'
        AS roles

    FROM lsp_accounts.profiles p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    WHERE NOT EXISTS (
      SELECT 1
      FROM lsp_accounts.closures x
      WHERE x.uid = p.uid
    )

    AND NOT EXISTS (
      SELECT 1
      FROM lsp_deletion_stage.tombstones t

      WHERE t.uid_hash = encode(
        sha256(convert_to(p.uid, 'UTF8')),
        'hex'
      )
    )

    ORDER BY p.uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);

  ensure(
    result.rows.length <= MAX_ACCOUNTS,
    "ACCOUNT_DIRECTORY_LIMIT_EXCEEDED"
  );

  const seen = new Set();

  return result.rows.map(row => {

    ensure(
      validUid(row.uid) &&
      !seen.has(row.uid),
      "INVALID_ACCOUNT_DIRECTORY_UID"
    );

    seen.add(row.uid);

    const role = row.role ?? "user";
    const roles = row.roles ?? [];

    ensure(
      typeof role === "string" &&
      Array.isArray(roles) &&
      roles.every(value => typeof value === "string"),
      "INVALID_ACCOUNT_DIRECTORY_ROLE"
    );

    return Object.freeze({

      uid: row.uid,

      name:
        typeof row.name === "string" && row.name
          ? row.name
          : row.uid,

      avatar:
        typeof row.avatar === "string"
          ? row.avatar
          : "",

      cover:
        typeof row.cover === "string"
          ? row.cover
          : "",

      bio:
        typeof row.bio === "string"
          ? row.bio
          : "",

      level:
        Number.isSafeInteger(row.level) &&
        row.level >= 1
          ? row.level
          : 1,

      verified: row.verified === true,

      role,

      roles: Object.freeze([...roles])

    });

  });

}


/* ==========================================
   VERIFIED ACCOUNT WALLET READER
========================================== */

async function readOwnWallet(uid, authVersion) {

  ensure(validUid(uid), "ACCOUNT_INVALID_UID");

  ensure(
    typeof authVersion === "string" &&
    authVersion.length >= 1 &&
    authVersion.length <= 256,
    "ACCOUNT_INVALID_AUTH_VERSION"
  );

  const result = await db.query(`

    SELECT
      w.uid,
      w.coins::text,
      w.coin_received::text,
      w.coin_deposit::text,
      w.coin_sent::text,
      w.revision::text

    FROM lsp_runtime.wallets w

    JOIN lsp_accounts.credentials c
      ON c.uid = w.uid

    JOIN lsp_accounts.profiles p
      ON p.uid = w.uid

    WHERE w.uid = $1

      AND COALESCE(
        NULLIF(c.credential_data->>'authVersion', ''),
        'legacy'
      ) = $2

      AND COALESCE(
        c.authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) = 'false'::jsonb

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = w.uid
      )

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(
          sha256(convert_to(w.uid, 'UTF8')),
          'hex'
        )
      )

  `, [uid, authVersion]);

  if (!result.rowCount) return null;

  ensure(
    result.rowCount === 1,
    "ACCOUNT_DUPLICATE_WALLET"
  );

  const row = result.rows[0];

  return Object.freeze({

    uid: row.uid,

    coins: safeAmount(row.coins),

    coinReceived: safeAmount(row.coin_received),

    coinDeposit: safeAmount(row.coin_deposit),

    coinSent: safeAmount(row.coin_sent),

    revision: safeAmount(row.revision)

  });

}


module.exports = Object.freeze({
  VERSION,
  readDirectory,
  readOwnWallet
});