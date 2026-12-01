"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.21D.3

   SQL AUTHENTICATION RUNTIME
   PASSWORD VERIFICATION
   SECURITY CODE VERIFICATION
   TRUSTED DEVICE DIGEST
   SESSION ACCOUNT PROVIDER
========================================== */

const crypto = require("node:crypto");

const bcrypt = require("bcrypt");

const {
  isDeepStrictEqual
} = require("node:util");

const db = require("./lsp-database");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21D.3";

const MAX_ACCOUNTS = 5000;


/* ==========================================
   SAFE HELPERS
========================================== */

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

    uid.length > 0 &&

    uid.length <= 128 &&

    uid.trim() === uid &&

    !/[\u0000-\u001f\u007f]/.test(uid)

  );

}


function validSecret(value) {

  return (

    typeof value === "string" &&

    value.length > 0 &&

    Buffer.byteLength(value, "utf8") <= 72

  );

}


function validHash(value) {

  return (

    typeof value === "string" &&

    /^\$2[aby]\$(0[4-9]|[12][0-9]|3[01])\$[./A-Za-z0-9]{53}$/
      .test(value)

  );

}


/* ==========================================
   TRUSTED DEVICE DIGEST
   NEVER STORE RAW TOKEN IN SQL
========================================== */

function digestTrustedToken(token) {

  if (

    typeof token !== "string" ||

    !/^[a-f0-9]{48}$/.test(token)

  ) {

    return null;

  }

  return crypto

    .createHash("sha256")

    .update(token, "utf8")

    .digest("hex");

}


/* ==========================================
   SAFE SESSION PROJECTION
========================================== */

function projectSessionAccount(row) {

  ensure(

    typeof row.uid === "string" &&

    row.uid.length > 0 &&

    row.uid.length <= 256,

    "INVALID_AUTH_UID"

  );

  ensure(

    row.role === null ||

    typeof row.role === "string",

    "INVALID_AUTH_ROLE"

  );

  ensure(

    row.blocked === null ||

    typeof row.blocked === "boolean",

    "INVALID_AUTH_BLOCK_STATUS"

  );

  ensure(

    row.auth_version === null ||

    typeof row.auth_version === "string",

    "INVALID_AUTH_VERSION"

  );

  return Object.freeze({

    uid: row.uid,

    role: row.role || "user",

    blocked: row.blocked === true,

    authVersion:

      row.auth_version || "legacy"

  });

}


/* ==========================================
   PRIVATE CREDENTIAL READER

   Never expose this function to HTTP clients.
========================================== */

async function readLoginState(
  uid,
  trustedDigest = null
) {

  if (!validUid(uid)) return null;

  const result = await db.query(`

    SELECT

      c.uid,

      c.credential_data->'password'
        AS password_hash,

      c.credential_data->'securityCode'
        AS security_hash,

      c.credential_data->'authVersion'
        AS auth_version,

      c.authorization_data->'account'->'role'
        AS role,

      c.authorization_data->'profile'->'accountBlocked'
        AS blocked,

      d.expires_at_ms::text
        AS trusted_expires

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid = c.uid

    LEFT JOIN lsp_accounts.trusted_devices d

      ON d.uid = c.uid

      AND d.token_digest = $2::text

      AND d.revoked_at_ms IS NULL

      AND d.expires_at_ms >

        FLOOR(

          EXTRACT(
            EPOCH FROM clock_timestamp()
          ) * 1000

        )::bigint

    WHERE c.uid = $1

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(

          sha256(
            convert_to(c.uid, 'UTF8')
          ),

          'hex'

        )

      )

  `, [

    uid,

    trustedDigest

  ]);

  if (result.rowCount === 0) {

    return null;

  }

  ensure(

    result.rowCount === 1,

    "DUPLICATE_AUTH_ACCOUNT"

  );

  const row = result.rows[0];

  ensure(

    validHash(row.password_hash) &&

    validHash(row.security_hash),

    "INVALID_SQL_CREDENTIAL_HASH"

  );

  return {

    account: projectSessionAccount(row),

    passwordHash: row.password_hash,

    securityHash: row.security_hash,

    trustedExpires: row.trusted_expires

  };

}


/* ==========================================
   SQL PRELOGIN VERIFICATION
========================================== */

async function verifyPassword(uid, password) {

  if (

    !validUid(uid) ||

    !validSecret(password)

  ) {

    return { ok: false };

  }

  const initial = await readLoginState(uid);

  if (!initial || initial.account.blocked) {

    return { ok: false };

  }

  const verified = await bcrypt.compare(

    password,

    initial.passwordHash

  );

  if (!verified) {

    return { ok: false };

  }


  /* Reject changes made during bcrypt */

  const latest = await readLoginState(uid);

  if (

    !latest ||

    latest.account.blocked ||

    !isDeepStrictEqual(initial, latest)

  ) {

    return { ok: false };

  }

  return {

    ok: true

  };

}


/* ==========================================
   SQL LOGIN VERIFICATION

   PASSWORD + SECURITY CODE
   OR PASSWORD + VALID TRUSTED DEVICE

   Does not issue sessions or tokens.
========================================== */

async function verifyLogin({

  uid,

  password,

  securityCode,

  trustedToken

}) {

  if (

    !validUid(uid) ||

    !validSecret(password)

  ) {

    return { ok: false };

  }

  const digest =
    digestTrustedToken(trustedToken);

  const initial =

    await readLoginState(uid, digest);

  if (!initial || initial.account.blocked) {

    return { ok: false };

  }


  /* Verify password first */

  const passwordOk = await bcrypt.compare(

    password,

    initial.passwordHash

  );

  if (!passwordOk) {

    return { ok: false };

  }


  /* Verify security code */

  let securityCodeOk = false;

  if (validSecret(securityCode)) {

    securityCodeOk = await bcrypt.compare(

      securityCode,

      initial.securityHash

    );

  }


  /* Trusted device fallback */

  if (

    !securityCodeOk &&

    !initial.trustedExpires

  ) {

    return { ok: false };

  }


  /* ========================================
     REVALIDATE AFTER ASYNC BCRYPT
  ======================================== */

  const latest = await readLoginState(

    uid,

    digest

  );

  if (

    !latest ||

    latest.account.blocked ||

    latest.passwordHash !==
      initial.passwordHash ||

    latest.securityHash !==
      initial.securityHash ||

    !isDeepStrictEqual(

      latest.account,

      initial.account

    )

  ) {

    return { ok: false };

  }


  /* Recheck token expiration / revocation */

  if (

    !securityCodeOk &&

    (

      !latest.trustedExpires ||

      Number(latest.trustedExpires)
        <= Date.now()

    )

  ) {

    return { ok: false };

  }


  return Object.freeze({

    ok: true,

    uid,

    role: latest.account.role,

    authVersion:
      latest.account.authVersion,

    verifiedBySecurityCode:
      securityCodeOk,

    verifiedByTrustedDevice:
      !securityCodeOk

  });

}


/* ==========================================
   SQL TRUSTED DEVICE CHECK

   No password hashes returned.
   No expired-token deletion.
========================================== */

async function checkTrusted(uid, token) {

  const digest = digestTrustedToken(token);

  if (!validUid(uid) || !digest) {

    return false;

  }

  const result = await db.query(`

    SELECT EXISTS (

      SELECT 1

      FROM lsp_accounts.trusted_devices d

      JOIN lsp_accounts.credentials c
        ON c.uid = d.uid

      JOIN lsp_accounts.profiles p
        ON p.uid = d.uid

      WHERE d.uid = $1

        AND d.token_digest = $2

        AND d.revoked_at_ms IS NULL

        AND d.expires_at_ms >

          FLOOR(

            EXTRACT(
              EPOCH FROM clock_timestamp()
            ) * 1000

          )::bigint

        AND COALESCE(

          c.authorization_data
            ->'profile'
            ->'accountBlocked',

          'false'::jsonb

        ) = 'false'::jsonb

        AND NOT EXISTS (

          SELECT 1

          FROM lsp_deletion_stage.tombstones t

          WHERE t.uid_hash = encode(

            sha256(
              convert_to(d.uid, 'UTF8')
            ),

            'hex'

          )

        )

    ) AS valid

  `, [

    uid,

    digest

  ]);

  return result.rows[0]?.valid === true;

}


/* ==========================================
   SQL SESSION ACCOUNT SNAPSHOT

   NO PASSWORD HASHES IN SESSION CACHE
   NO SECURITY CODES
   NO TRUSTED TOKENS
   NO FINANCIAL DATA
========================================== */

async function loadSessionAccounts() {

  const result = await db.query(`

    SELECT

      c.uid,

      c.authorization_data->'account'->'role'
        AS role,

      c.authorization_data->'profile'->'accountBlocked'
        AS blocked,

      c.credential_data->'authVersion'
        AS auth_version

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid = c.uid

    WHERE NOT EXISTS (

      SELECT 1

      FROM lsp_deletion_stage.tombstones t

      WHERE t.uid_hash = encode(

        sha256(
          convert_to(c.uid, 'UTF8')
        ),

        'hex'

      )

    )

    ORDER BY c.uid COLLATE "C"

    LIMIT $1

  `, [MAX_ACCOUNTS + 1]);

  ensure(

    result.rows.length <= MAX_ACCOUNTS,

    "AUTH_ACCOUNT_LIMIT_EXCEEDED"

  );

  const accounts = new Map();

  for (const row of result.rows) {

    ensure(

      !accounts.has(row.uid),

      "DUPLICATE_AUTH_UID"

    );

    accounts.set(

      row.uid,

      projectSessionAccount(row)

    );

  }

  return accounts;

}


/* ==========================================
   SESSION AUTHORITY RAM PROVIDER
========================================== */

function createSessionProvider() {

  let snapshot = null;

  let loading = null;

  let expiresAt = 0;

  let generation = 0;

  let sqlLoads = 0;

  const TTL = 3000;


  function invalidate() {

    generation++;

    snapshot = null;

    expiresAt = 0;

  }


  function refresh() {

    if (loading) return loading;

    const currentGeneration = generation;

    sqlLoads++;

    loading = (async () => {

      try {

        const startedAt = Date.now();

        const next =

          await loadSessionAccounts();

        ensure(

          currentGeneration === generation,

          "AUTH_SNAPSHOT_INVALIDATED"

        );

        snapshot = next;

        expiresAt = startedAt + TTL;

        ensure(

          Date.now() < expiresAt,

          "AUTH_SNAPSHOT_EXPIRED"

        );

        return stats();

      } catch (error) {

        invalidate();

        throw error;

      }

    })().finally(() => {

      loading = null;

    });

    return loading;

  }


  function get(uid) {

    if (

      !snapshot ||

      Date.now() >= expiresAt

    ) {

      return null;

    }

    return snapshot.get(uid) || null;

  }


  function stats() {

    return {

      ready:

        snapshot !== null &&

        Date.now() < expiresAt,

      accounts: snapshot?.size || 0,

      expiresAt,

      sqlLoads

    };

  }


  return Object.freeze({

    refresh,

    get,

    invalidate,

    stats

  });

}


/* ==========================================
   MODULE EXPORTS
========================================== */


/* ==========================================
   SQL LOGIN PROFILE V21D.7B
   PROFILE + AUTHORIZATION + WALLET
   NEVER RETURN CREDENTIAL HASHES
========================================== */

async function readLoginProfile(uid, authVersion) {

  ensure(validUid(uid), "INVALID_AUTH_UID");

  ensure(
    typeof authVersion === "string" &&
    authVersion.length > 0 &&
    authVersion.length <= 256,
    "INVALID_AUTH_VERSION"
  );

  const result = await db.query(`

    SELECT
      p.uid,
      p.profile_data,

      c.authorization_data->'account'->'role'
        AS role,

      c.authorization_data->'account'->'roles'
        AS roles,

      w.coins::text,
      w.coin_received::text,
      w.coin_deposit::text,
      w.coin_sent::text

    FROM lsp_accounts.profiles p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    JOIN lsp_runtime.wallets w
      ON w.uid = p.uid

    WHERE p.uid = $1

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

  `, [uid, authVersion]);

  if (!result.rowCount) return null;

  ensure(
    result.rowCount === 1,
    "DUPLICATE_LOGIN_PROFILE"
  );

  const row = result.rows[0];

  ensure(
    row.profile_data &&
    typeof row.profile_data === "object" &&
    !Array.isArray(row.profile_data) &&
    row.profile_data.uid === uid,
    "INVALID_LOGIN_PROFILE"
  );

  function amount(value) {

    const number = Number(value);

    ensure(
      typeof value === "string" &&
      /^[0-9]+$/.test(value) &&
      Number.isSafeInteger(number) &&
      number >= 0,
      "INVALID_LOGIN_WALLET"
    );

    return number;

  }

  const role = row.role ?? "user";
  const roles = row.roles ?? [];

  ensure(
    typeof role === "string" &&
    Array.isArray(roles) &&
    roles.every(value => typeof value === "string"),
    "INVALID_LOGIN_AUTHORIZATION"
  );

  const profile = { uid };

  for (const field of [
    "name",
    "avatar",
    "cover",
    "bio",
    "level",
    "exp",
    "verified",
    "showTopName"
  ]) {

    if (Object.hasOwn(row.profile_data, field)) {

      profile[field] = row.profile_data[field];

    }

  }

  return Object.freeze({

    ...profile,

    coins: amount(row.coins),

    coinReceived: amount(row.coin_received),

    coinDeposit: amount(row.coin_deposit),

    coinSent: amount(row.coin_sent),

    accountBlocked: false,

    role,

    roles: [...roles]

  });

}


/* ==========================================
   SQL CREDENTIAL MUTATION VERIFICATION
   V21D.7C
========================================== */

async function verifySecurityCodeForMutation({
  uid,
  securityCode,
  expectedVersion = null,
  verifyCode
}) {

  ensure(validUid(uid), "INVALID_AUTH_UID");

  ensure(
    validSecret(securityCode),
    "INVALID_SECURITY_CODE"
  );

  ensure(
    typeof verifyCode === "function",
    "SECURITY_VERIFIER_REQUIRED"
  );

  const initial = await readLoginState(uid);

  if (!initial || initial.account.blocked) {
    return {
      ok: false,
      error: "ACCOUNT_UNAVAILABLE"
    };
  }

  if (
    expectedVersion !== null &&
    initial.account.authVersion !== expectedVersion
  ) {
    return {
      ok: false,
      error: "AUTH_VERSION_CONFLICT"
    };
  }

  /* Preserve existing rate-limit protection */

  const verification = await verifyCode(
    uid,
    securityCode,
    initial.securityHash
  );

  if (verification?.ok !== true) {

    return {
      ok: false,
      error:
        verification?.error ||
        "INVALID_SECURITY_CODE",

      retryAfter:
        verification?.retryAfter || null
    };

  }

  /* Recheck credentials after asynchronous bcrypt */

  const latest = await readLoginState(uid);

  if (
    !latest ||
    latest.account.blocked ||
    !isDeepStrictEqual(initial, latest)
  ) {
    return {
      ok: false,
      error: "AUTH_VERSION_CONFLICT"
    };
  }

  return Object.freeze({
    ok: true,
    uid,
    authVersion: latest.account.authVersion
  });

}

module.exports = Object.freeze({

  VERSION,

  digestTrustedToken,

  verifyPassword,

  verifyLogin,

  checkTrusted,

loadSessionAccounts,

readLoginProfile,

verifySecurityCodeForMutation,

createSessionProvider

});