"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.21C.4

   UNIFIED PROFILE AUTHORITY
   SQL SNAPSHOT + RAM PROVIDER
========================================== */

const database = require("./lsp-database");

const { Pool } = require("pg");

const runtime = require("./lsp-profile-runtime");

const media = require("./r2-media-cleanup");

const VERSION = "V3.0I.4C.3G.4D.10B.21C.4";

const FIELDS = Object.freeze([
  "name",
  "bio",
  "avatar",
  "cover"
]);

const MAX_PROFILES = 5000;

const DEFAULT_AVATAR = "/icons/icon-192.png";

const DEFAULT_COVER = "/assets/default-cover-v2.jpg";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


function validateUid(uid) {

  ensure(

    typeof uid === "string" &&

    uid.length > 0 &&

    uid.length <= 256 &&

    uid.trim() === uid &&

    !/[\u0000-\u001f\u007f]/.test(uid),

    "INVALID_PROFILE_UID"

  );

}


/* ==========================================
   SAFE DISPLAY PROFILE
========================================== */

function project(uid, input) {

  validateUid(uid);

  ensure(

    input &&
    typeof input === "object" &&
    !Array.isArray(input),

    "INVALID_PROFILE_DATA"

  );

  const profile = { uid };

  for (const key of FIELDS) {

    const value = input[key] ?? null;

    ensure(

      value === null ||
      typeof value === "string",

      "INVALID_PROFILE_FIELD"

    );

    profile[key] = value;

  }

  return Object.freeze(profile);

}


/* ==========================================
   UNIFIED RAM PROFILE PROVIDER
========================================== */

function createProfileProvider() {

  let snapshot = null;

  let generation = 0;


  let loading = null;

  let loadedAt = 0;

  let sqlLoads = 0;

  let cacheReads = 0;


  /* ========================================
     SINGLE FLIGHT SNAPSHOT LOAD
  ======================================== */

  function initialize() {

    if (snapshot) {

      return Promise.resolve(stats());

    }

    if (loading) {

      return loading;

    }

    const currentGeneration = generation;

    loading = (async () => {

      sqlLoads++;

      const result = await database.query(`

        SELECT

          uid,

          jsonb_typeof(profile_data) AS data_type,

          profile_data->'name' AS name,

          profile_data->'bio' AS bio,

          profile_data->'avatar' AS avatar,

          profile_data->'cover' AS cover

        FROM lsp_accounts.profiles

        ORDER BY uid

        LIMIT ${MAX_PROFILES + 1}

      `);

      ensure(

        result.rows.length <= MAX_PROFILES,

        "PROFILE_CACHE_LIMIT_EXCEEDED"

      );

      const next = new Map();

      for (const row of result.rows) {

        ensure(

          row.data_type === "object" &&

          !next.has(row.uid),

          "INVALID_SQL_PROFILE_SNAPSHOT"

        );

        next.set(

          row.uid,

          project(row.uid, row)

        );

      }

      ensure(

  currentGeneration === generation,

  "PROFILE_SNAPSHOT_INVALIDATED"

);



      snapshot = next;

      loadedAt = Date.now();

      return stats();

    })().finally(() => {

      loading = null;

    });

    return loading;

  }


  /* ========================================
     SYNCHRONOUS RAM READ
  ======================================== */

  function get(uid) {

    validateUid(uid);

    ensure(

      snapshot !== null,

      "PROFILE_CACHE_NOT_READY"

    );

    cacheReads++;

    return snapshot.get(uid) || null;

  }


  /* ========================================
     MERGE DISPLAY PROFILE ONLY
  ======================================== */

  function overlay(uid, legacyProfile) {

    const sqlProfile = get(uid);

    ensure(

      sqlProfile !== null,

      "SQL_PROFILE_NOT_FOUND"

    );

    const result = {

      ...legacyProfile

    };

    for (const key of FIELDS) {

      result[key] = sqlProfile[key];

    }

    return result;

  }


  /* ========================================
     CACHE COMMIT

     Call only AFTER confirmed SQL COMMIT.
  ======================================== */

  function publish(uid, profile) {

    ensure(

      snapshot !== null,

      "PROFILE_CACHE_NOT_READY"

    );

    ensure(

      snapshot.has(uid),

      "SQL_PROFILE_NOT_FOUND"

    );

    ensure(

      profile?.uid === uid,

      "PROFILE_UID_MISMATCH"

    );

    const value = project(uid, profile);

    snapshot.set(uid, value);

    return value;

  }


  /* ========================================
     FAIL CLOSED
  ======================================== */

function invalidate() {

  generation++;

  snapshot = null;

  loadedAt = 0;

}


  function stats() {

    return {

      version: VERSION,

      ready: snapshot !== null,

      profiles: snapshot?.size || 0,

      loadedAt,

      sqlLoads,

      cacheReads

    };

  }


  return Object.freeze({

    initialize,

    get,

    overlay,

    publish,

    invalidate,

    stats

  });

}


/* ==========================================
   PRODUCTION PROFILE WRITER
========================================== */

const PRODUCTION_HOST =
  "dpg-dc60omt6e07s73cdusbg-a";

const PRODUCTION_DATABASE =
  "livestreampro";

const PROFILE_WRITER =
  "lsp_profile_writer_v1";


function createProfileWriter(provider) {

  let pool = null;

  const pending = new Set();


  /* ========================================
     AUTHORITY PROTECTION
  ======================================== */

  function assertAuthority() {

    const wallet = require("./lsp-wallet-authority").status();

    ensure(

      process.env.LSP_PROFILE_SQL_READ_ENABLED
        === "true" &&

      process.env.LSP_PROFILE_SQL_WRITER_ENABLED
        === "true" &&

      wallet.sqlAuthoritative === true &&
      wallet.runtimeWriterEnabled === true &&
      wallet.cutoverReady === true,

      "PROFILE_SQL_WRITER_DISABLED"

    );

  }


  /* ========================================
     DEDICATED CONNECTION POOL
  ======================================== */

  function getPool() {

    if (pool) return pool;

    const url = new URL(

      process.env.LSP_DATABASE_URL

    );

    ensure(

      url.hostname === PRODUCTION_HOST &&

      decodeURIComponent(
        url.pathname.slice(1)
      ) === PRODUCTION_DATABASE &&

      (!url.port || url.port === "5432"),

      "UNSAFE_PROFILE_DATABASE_TARGET"

    );

    const password =
      process.env.LSP_PROFILE_WRITER_PASSWORD;

    ensure(

      typeof password === "string" &&

      /^[\x21-\x7e]{32,128}$/.test(password),

      "INVALID_PROFILE_WRITER_PASSWORD"

    );

    pool = new Pool({

      host: PRODUCTION_HOST,

      port: 5432,

      database: PRODUCTION_DATABASE,

      user: PROFILE_WRITER,

      password,

      ssl: {

        rejectUnauthorized: false

      },

      max: 2,

      connectionTimeoutMillis: 3000,

      idleTimeoutMillis: 10000,

      statement_timeout: 5000,

      lock_timeout: 3000,

      idle_in_transaction_session_timeout: 10000,

      application_name:

        "LSP-Production-Profile-Writer"

    });

    pool.on("error", () => {

      console.error(

        "[LSP PROFILE WRITER] IDLE_CONNECTION_ERROR"

      );

    });

    return pool;

  }


  /* ========================================
     DATABASE IDENTITY VERIFICATION
  ======================================== */

  async function verifyConnection(client) {

    const result = await client.query(`

      SELECT

        current_database() AS db,

        current_user AS username,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    const row = result.rows[0];

    ensure(

      row.db === PRODUCTION_DATABASE &&

      row.username === PROFILE_WRITER &&

      row.fsync === "on" &&

      row.tls === true,

      "UNSAFE_PROFILE_WRITER_CONNECTION"

    );

  }


  /* ========================================
     NORMALIZE PROFILE PATCH
  ======================================== */

  function normalizePatch(input) {

    ensure(

      input &&

      typeof input === "object" &&

      !Array.isArray(input),

      "INVALID_PROFILE_PATCH"

    );

    const patch = {};

    for (const [key, value] of

      Object.entries(input)

    ) {

      ensure(

        FIELDS.includes(key),

        "PROFILE_FIELD_NOT_EDITABLE"

      );

      if (key === "name" || key === "bio") {

        Object.assign(

          patch,

          runtime.normalizeTextPatch({

            [key]: value

          })

        );

        continue;

      }

      ensure(

        typeof value === "string" &&

        value.length > 0 &&

        value.length <= 2048,

        "INVALID_PROFILE_MEDIA"

      );

      patch[key] = value;

    }

    ensure(

      Object.keys(patch).length > 0,

      "EMPTY_PROFILE_PATCH"

    );

    return patch;

  }


  /* ========================================
     ATOMIC PROFILE UPDATE
  ======================================== */

  async function updateProfile({

    uid,

    changes,

    expected,

    assertAuthorized

  }) {

    assertAuthority();

    validateUid(uid);

    ensure(

      provider.stats().ready &&

      provider.get(uid),

      "PROFILE_CACHE_NOT_READY"

    );

    ensure(

      typeof assertAuthorized === "function",

      "PROFILE_AUTHORIZATION_REQUIRED"

    );

    ensure(

      !pending.has(uid),

      "PROFILE_UPDATE_BUSY"

    );

    pending.add(uid);

    let client;

    let discard = false;

    let commitAttempted = false;

    let began = false;

    try {

      const patch = normalizePatch(changes);

      const keys = Object.keys(patch);

      ensure(

        expected &&

        typeof expected === "object" &&

        !Array.isArray(expected) &&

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

      const expectedJson = JSON.stringify(expected);


      /* ====================================
         R2 MEDIA OWNERSHIP VERIFICATION
      ==================================== */

      for (const kind of ["avatar", "cover"]) {

        if (!Object.hasOwn(patch, kind)) {

          continue;

        }

        const defaultValue =

          kind === "avatar"

            ? DEFAULT_AVATAR

            : DEFAULT_COVER;

        if (patch[kind] === defaultValue) {

          continue;

        }

        await media.verifyProfileMedia(

          uid,

          kind,

          patch[kind]

        );

      }


      client = await getPool().connect();

      await client.query("BEGIN");

      began = true;

      await client.query(

        "SET LOCAL synchronous_commit = on"

      );

      await verifyConnection(client);


      /* Final application authorization */

      assertAuthority();

      ensure(

        assertAuthorized() === true,

        "PROFILE_AUTHORIZATION_DENIED"

      );


      /* ====================================
         EXECUTE RESTRICTED SQL FUNCTION
      ==================================== */

      const result = await client.query(`

        SELECT

          lsp_accounts.update_display_profile_v1(

            $1::text,

            $2::jsonb,

            $3::jsonb

          ) AS result

      `, [

        uid,

        JSON.stringify(patch),

        expectedJson

      ]);

      const outcome = result.rows[0]?.result;

      ensure(

        result.rowCount === 1 &&

        typeof outcome?.changed === "boolean" &&

        outcome.profile?.uid === uid,

        "INVALID_PROFILE_WRITER_RESPONSE"

      );

      const nextProfile = project(

        uid,

        outcome.profile

      );


      /* ====================================
         COMMIT BEFORE RAM UPDATE
      ==================================== */

       /* FINAL AUTHORIZATION BEFORE COMMIT */

      assertAuthority();

      ensure(
        assertAuthorized() === true,
        "PROFILE_AUTHORIZATION_DENIED"
      );

      /* CONFIRM DATABASE COMMIT */

      commitAttempted = true;

      const committed = await client.query("COMMIT");

      ensure(
        committed.command === "COMMIT",
        "PROFILE_COMMIT_NOT_CONFIRMED"
      );

      began = false;

      provider.publish(

        uid,

        nextProfile

      );

      return {

        changed: outcome.changed,

        profile: nextProfile

      };

    } catch (error) {

      if (commitAttempted) {

        discard = true;

        provider.invalidate();

        throw Object.assign(

          new Error("PROFILE_COMMIT_OUTCOME_UNKNOWN"),

          {

            code: "PROFILE_COMMIT_OUTCOME_UNKNOWN"

          }

        );

      }

      if (client && began) {

        try {

          await client.query("ROLLBACK");

        } catch {

          discard = true;

        }

      }

      if (

        error?.code === "P0001" &&

        /^PROFILE_[A-Z0-9_]{1,64}$/.test(

          error.message || ""

        )

      ) {

        throw Object.assign(

          new Error(error.message),

          { code: error.message }

        );

      }

      throw error;

    } finally {

      if (client) {

        client.release(discard);

      }

      pending.delete(uid);

    }

  }


  /* ========================================
     WRITER STATISTICS
  ======================================== */

  function stats() {

    return {

      enabled:

        process.env.LSP_PROFILE_SQL_WRITER_ENABLED

          === "true",

      activeUpdates: pending.size,

      poolCreated: pool !== null

    };

  }


  async function close() {

    if (!pool) return;

    await pool.end();

    pool = null;

  }


  return Object.freeze({

    updateProfile,

    stats,

    close

  });

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = Object.freeze({

  VERSION,

  FIELDS,

  createProfileProvider,

  createProfileWriter

});
