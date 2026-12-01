"use strict";

/* ==========================================
   LIVESTREAM PRO PROFILE RUNTIME

   V3.0I.4C.3G.4D.10B.21C.1

   FIELD VALIDATION
   ATOMIC PROFILE UPDATE
   OPTIMISTIC CONFLICT PROTECTION
========================================== */

const VERSION = "V3.0I.4C.3G.4D.10B.21C.1";

const EDITABLE = new Set([
  "name",
  "bio"
]);

function ensure(ok, code) {

  if (!ok) {

    const error = new Error(code);
    error.code = code;

    throw error;

  }

}

function isObject(value) {

  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );

}


/* ==========================================
   NORMALIZE EDITABLE PROFILE FIELDS
========================================== */

function normalizeTextPatch(input) {

  ensure(
    isObject(input),
    "INVALID_PROFILE_PATCH"
  );

  const patch = {};

  for (const key of Object.keys(input)) {

    ensure(
      EDITABLE.has(key),
      "PROFILE_FIELD_NOT_EDITABLE"
    );

    const value = input[key];

    ensure(
      typeof value === "string",
      "INVALID_PROFILE_VALUE"
    );

    if (key === "name") {

      const name = value.trim().slice(0, 20);

      ensure(
        name.length > 0,
        "INVALID_PROFILE_NAME"
      );

      patch.name = name;

    }

    if (key === "bio") {

      patch.bio = value.slice(0, 500);

    }

  }

  return patch;

}


/* ==========================================
   EXPECTED FIELD VALUES

   Protect against stale updates.
========================================== */

function validateExpected(expected, keys) {

  ensure(
    isObject(expected),
    "EXPECTED_PROFILE_REQUIRED"
  );

  ensure(

    Object.keys(expected).length === keys.length &&

    keys.every(key =>

      Object.hasOwn(expected, key) &&

      (
        expected[key] === null ||
        typeof expected[key] === "string"
      )

    ),

    "INVALID_EXPECTED_PROFILE"

  );

}


/* ==========================================
   SAFE PROFILE PROJECTION
========================================== */

function project(uid, profile) {

  return {

    uid,

    name: profile.name ?? null,

    bio: profile.bio ?? null

  };

}


/* ==========================================
   RECOVERY LAB PROFILE REPOSITORY

   Production writes are not enabled.
========================================== */

function createLabProfileRepository(pool) {

  const runtime = require(
    "./lsp-runtime-transaction"
  );

  function validateUid(uid) {

    ensure(

      typeof uid === "string" &&

      /^runtime-v6-[a-f0-9]{32}$/.test(uid),

      "LAB_UID_REQUIRED"

    );

  }

  async function run(work) {

    return runtime.transaction(

      pool,

      async client => {

        const result = await client.query(`

          SELECT current_database() AS db

        `);

        ensure(

          result.rows[0].db ===
            "lsp_recovery_lab_v1",

          "LAB_DATABASE_REQUIRED"

        );

        return work(client);

      }

    );

  }


  /* ========================================
     READ PROFILE
  ======================================== */

  async function getProfile(uid) {

    validateUid(uid);

    return run(async client => {

      const result = await client.query(`

        SELECT profile_data

        FROM lsp_accounts.profiles

        WHERE uid = $1

      `, [uid]);

      if (!result.rowCount) return null;

      const profile = result.rows[0].profile_data;

      ensure(
        isObject(profile),
        "INVALID_PROFILE_DATA"
      );

      return project(uid, profile);

    });

  }


  /* ========================================
     ATOMIC PROFILE PATCH
  ======================================== */

  async function updateProfile(input) {

    const {

      uid,

      changes,

      expected

    } = input;

    validateUid(uid);

    const patch = normalizeTextPatch(changes);

    const keys = Object.keys(patch);

    ensure(
      keys.length > 0,
      "EMPTY_PROFILE_PATCH"
    );

    validateExpected(expected, keys);

    return run(async client => {

      const current = await client.query(`

        SELECT profile_data

        FROM lsp_accounts.profiles

        WHERE uid = $1

        FOR UPDATE

      `, [uid]);

      ensure(
        current.rowCount === 1,
        "PROFILE_NOT_FOUND"
      );

      const profile =
        current.rows[0].profile_data;

      ensure(
        isObject(profile),
        "INVALID_PROFILE_DATA"
      );

      /* Same desired state: no extra write */

      const unchanged = keys.every(

        key => profile[key] === patch[key]

      );

      if (unchanged) {

        return {

          changed: false,

          profile: project(uid, profile)

        };

      }

      /* Reject stale client values */

      for (const key of keys) {

        ensure(

          (profile[key] ?? null) === expected[key],

          "PROFILE_UPDATE_CONFLICT"

        );

      }

      /* Merge only supplied editable fields */

      const updated = await client.query(`

        UPDATE lsp_accounts.profiles

        SET profile_data =
          profile_data || $2::jsonb

        WHERE uid = $1

        RETURNING profile_data

      `, [

        uid,

        JSON.stringify(patch)

      ]);

      ensure(
        updated.rowCount === 1,
        "PROFILE_UPDATE_FAILED"
      );

      return {

        changed: true,

        profile: project(

          uid,

          updated.rows[0].profile_data

        )

      };

    });

  }

  return Object.freeze({

    getProfile,

    updateProfile

  });

}

/* ==========================================
   V21C.2 - SQL PROFILE READ PROVIDER

   PRODUCTION READ ONLY
   NO WALLET ACCESS
   NO PROFILE WRITES
========================================== */

function validateProfileUid(uid) {

  ensure(

    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 256,

    "INVALID_PROFILE_UID"

  );

}


/* ==========================================
   PRODUCTION DISPLAY PROFILE
========================================== */

async function getSqlDisplayProfile(uid) {

  validateProfileUid(uid);

  const database = require("./lsp-database");

  const result = await database.query(`

    SELECT

      uid,

      jsonb_typeof(profile_data) AS data_type,

      profile_data->'name' AS name,

      profile_data->'bio' AS bio,

      profile_data->'avatar' AS avatar,

      profile_data->'cover' AS cover

    FROM lsp_accounts.profiles

    WHERE uid = $1

  `, [uid]);

  if (!result.rowCount) return null;

  const row = result.rows[0];

  ensure(

    result.rowCount === 1 &&
    row.data_type === "object",

    "INVALID_PROFILE_DATA"

  );

  const profile = { uid };

  for (const field of [

    "name",

    "bio",

    "avatar",

    "cover"

  ]) {

    const value = row[field];

    ensure(

      value === null ||
      typeof value === "string",

      "INVALID_PROFILE_DATA"

    );

    profile[field] = value;

  }

  return profile;

}


/* ==========================================
   SQL MEDIA REFERENCE PROTECTION
========================================== */

async function hasSqlProfileMediaReference(key) {

  ensure(

    typeof key === "string" &&

    key.startsWith("lsp-user-media-v31/") &&

    key.length <= 512,

    "INVALID_MEDIA_REFERENCE_KEY"

  );

  const database = require("./lsp-database");

  const result = await database.query(`

    SELECT

      jsonb_typeof(profile_data) AS data_type,

      profile_data->'avatar' AS avatar,

      profile_data->'cover' AS cover

    FROM lsp_accounts.profiles

  `);

  function contains(value) {

    if (value === null) return false;

    ensure(

      typeof value === "string",

      "INVALID_PROFILE_MEDIA_DATA"

    );

    let text = value;

    for (let i = 0; i < 3; i++) {

      if (text.includes(key)) {

        return true;

      }

      text = text.replace(

        /%([a-f0-9]{2})/gi,

        (_, hex) =>

          String.fromCharCode(
            parseInt(hex, 16)
          )

      );

    }

    return false;

  }

  for (const row of result.rows) {

    ensure(

      row.data_type === "object",

      "INVALID_PROFILE_DATA"

    );

    if (

      contains(row.avatar) ||

      contains(row.cover)

    ) {

      return true;

    }

  }

  return false;

}


/* ==========================================
   MODULE EXPORT
========================================== */

module.exports = Object.freeze({

  VERSION,

  normalizeTextPatch,

  createLabProfileRepository,

  getSqlDisplayProfile,

  hasSqlProfileMediaReference

});