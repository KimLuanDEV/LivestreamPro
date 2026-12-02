"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE

   V22.0D.3B.3B.3

   ACTUAL PROFILE WRITER
   ISOLATED SAVEPOINT ADAPTER
   SERIALIZED SQL ACCESS
   FINAL OUTER ROLLBACK

   LAB ONLY
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const Module = require("node:module");

const PROFILE_HASH =
  "69fe9f84792566c6bfb50db7972210b2945fa0a9afbb29a07a906b1f89d363df";

const SAVEPOINT = "lsp_profile_mutation_lab";

function normalize(text) {
  return text.trim().replace(/\s+/g, " ");
}

function replaceOne(source, pattern, replacement) {

  const matches = source.match(
    new RegExp(pattern.source, "g")
  );

  assert.equal(
    matches?.length || 0,
    1,
    "PROFILE_MUTATION_PATCH_MISMATCH"
  );

  return source.replace(pattern, replacement);

}

/* ==========================================
   STRICT LAB ENVIRONMENT
========================================== */

function verifyMode() {

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.LSP_APPLICATION_LAB,
    "V22_RENDER_ISOLATED"
  );

  assert.equal(
    process.env.LAB_PROFILE_MUTATION,
    "true"
  );

  assert.equal(
    process.env.LAB_ACCOUNT_READ,
    "true"
  );

  assert.equal(
    process.env.LSP_WALLET_AUTHORITY,
    "JSON"
  );

  assert.equal(
    process.env.LSP_RUNTIME_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_PROFILE_SQL_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_AUTH_SQL_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  assert.equal(
    process.env.LSP_DATABASE_URL,
    undefined
  );

  assert.equal(
    process.env.DATABASE_URL,
    undefined
  );

  const url = new URL(
    process.env.LAB_SQL_URL
  );

  assert.equal(
    url.hostname,
    "dpg-dc654a0u01pc73b8oirg-a"
  );

  assert.equal(
    url.pathname,
    "/lsp_integration_v22"
  );

  assert.equal(
    decodeURIComponent(url.username),
    "lsp_restore_user"
  );

  assert.equal(url.search, "");
  assert.equal(url.hash, "");

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(authority.jsonAuthoritative, true);
  assert.equal(authority.sqlAuthoritative, false);
  assert.equal(authority.runtimeWriterEnabled, false);
  assert.equal(authority.cutoverReady, false);

}

/* ==========================================
   SINGLE CONNECTION SERIALIZATION
========================================== */

function create({
  client,
  uid,
  isOpen
}) {

  verifyMode();

  assert.match(
    uid,
    /^runtime-v6-[a-f0-9]{32}$/
  );

  assert.equal(
    uid,
    process.env.LAB_SQL_UID
  );

  let tail = Promise.resolve();

  let poisoned = false;
  let stopping = false;

  async function acquire() {

    let unlock;

    const previous = tail;

    tail = new Promise(resolve => {
      unlock = resolve;
    });

    await previous;

    return unlock;

  }

  function guard() {

    verifyMode();

    assert.equal(
      isOpen(),
      true,
      "PROFILE_OUTER_TRANSACTION_CLOSED"
    );

    assert.equal(
      stopping,
      false,
      "PROFILE_LAB_STOPPING"
    );

    assert.equal(
      poisoned,
      false,
      "PROFILE_LAB_TRANSACTION_POISONED"
    );

  }

  async function read(text, params = []) {

    guard();

    const unlock = await acquire();

    try {

      guard();

      return await client.query(text, params);

    } finally {

      unlock();

    }

  }

  async function stop() {

    stopping = true;

    const unlock = await acquire();

    unlock();

  }

  /* ========================================
     SAVEPOINT CONNECTION ADAPTER
  ======================================== */

  const labPool = {

    async connect() {

      guard();

      const unlock = await acquire();

      try {

        guard();

      } catch (error) {

        unlock();

        throw error;

      }

      let active = false;
      let released = false;
      let mutationExecuted = false;

      return {

        async query(text, params = []) {

          assert.equal(released, false);

          const q = normalize(text);

          /* BEGIN becomes a nested savepoint. */

          if (q === "BEGIN") {

            guard();

            assert.equal(active, false);

            const result = await client.query(
              "SAVEPOINT " + SAVEPOINT
            );

            assert.equal(
              result.command,
              "SAVEPOINT"
            );

            active = true;

            return result;

          }

          assert.equal(
            active,
            true,
            "PROFILE_SAVEPOINT_REQUIRED"
          );

          /* Allow rollback even during shutdown. */

          if (q === "ROLLBACK") {

            await client.query(
              "ROLLBACK TO SAVEPOINT " +
              SAVEPOINT
            );

            await client.query(
              "RELEASE SAVEPOINT " +
              SAVEPOINT
            );

            active = false;

            console.log(
              "[PROFILE MUTATION LAB] SAVEPOINT_ROLLBACK"
            );

            return { command: "ROLLBACK" };

          }

          guard();

          if (
            q ===
            "SET LOCAL synchronous_commit = on"
          ) {

            return client.query(text);

          }

          /* Actual Profile Writer identity query. */

          if (

            q ===

            "SELECT current_database() AS db, current_user AS username, current_setting('fsync') AS fsync, COALESCE(( SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid() ), false) AS tls"

          ) {

            assert.equal(params.length, 0);

            return client.query(text);

          }

          /* Only the approved profile SQL function. */

          if (

            q ===

            "SELECT lsp_accounts.update_display_profile_v1( $1::text, $2::jsonb, $3::jsonb ) AS result"

          ) {

            assert.equal(params.length, 3);

            assert.equal(
              params[0],
              uid,
              "PROFILE_LAB_FOREIGN_UID_BLOCKED"
            );

            assert.equal(
              mutationExecuted,
              false
            );

            const patch = JSON.parse(params[1]);
            const expected = JSON.parse(params[2]);

            const keys = Object.keys(patch);

            assert.ok(keys.length > 0);

            assert.ok(
              keys.every(key =>
                ["name", "bio"].includes(key)
              ),
              "PROFILE_LAB_TEXT_FIELDS_ONLY"
            );

            assert.deepEqual(
              Object.keys(expected).sort(),
              keys.sort()
            );

            const result =
              await client.query(text, params);

            assert.equal(result.rowCount, 1);

            assert.equal(
              result.rows[0]?.result?.profile?.uid,
              uid
            );

            mutationExecuted = true;

            console.log(
              "[PROFILE MUTATION LAB] REAL_SQL_FUNCTION_EXECUTED"
            );

            return result;

          }

          /* Release only the nested savepoint.
             Never commit the outer transaction. */

          if (

            q ===
            "RELEASE SAVEPOINT " + SAVEPOINT

          ) {

            assert.equal(
              mutationExecuted,
              true
            );

            const result =
              await client.query(text);

            assert.equal(
              result.command,
              "RELEASE"
            );

            active = false;

            console.log(
              "[PROFILE MUTATION LAB] SAVEPOINT_RELEASED"
            );

            return result;

          }

          throw new Error(
            "PROFILE_LAB_UNAPPROVED_QUERY"
          );

        },

        release(discard = false) {

          if (released) return;

          released = true;

          if (active || discard) {

            poisoned = true;

          }

          unlock();

        }

      };

    },

    async end() {

      /* Outer connection belongs to Auth Lab. */

    }

  };

  /* ========================================
     LOAD ACTUAL PROFILE WRITER IN MEMORY
  ======================================== */

  function install() {

    guard();

    const filename = require.resolve(
      "./lsp-profile-authority"
    );

    assert.equal(
      require.cache[filename],
      undefined,
      "PROFILE_MODULE_ALREADY_LOADED"
    );

    const original = fs.readFileSync(filename);

    assert.equal(

      crypto.createHash("sha256")
        .update(original)
        .digest("hex"),

      PROFILE_HASH,

      "PROFILE_MUTATION_SOURCE_CHANGED"

    );

    let source = original
      .toString("utf8")
      .replace(/\r\n/g, "\n");

    source = replaceOne(

      source,

      /  function assertAuthority\(\) \{[\s\S]*?\n  \}/,

      `  function assertAuthority() {
    module.profileLabGuard();
  }`

    );

    source = replaceOne(

      source,

      /  function getPool\(\) \{[\s\S]*?\n  \}/,

      `  function getPool() {
    module.profileLabGuard();
    pool = module.profileLabPool;
    return pool;
  }`

    );

    source = replaceOne(

      source,

      /const PRODUCTION_DATABASE\s*=\s*"livestreampro";/,

      'const PRODUCTION_DATABASE = "lsp_integration_v22";'

    );

    source = replaceOne(

      source,

      /const PROFILE_WRITER\s*=\s*"lsp_profile_writer_v1";/,

      'const PROFILE_WRITER = "lsp_restore_user";'

    );

    /* Explicitly test SAVEPOINT release.
       Do not manufacture a COMMIT response. */

    source = replaceOne(

      source,

      /await client\.query\("COMMIT"\)/,

      `await client.query("RELEASE SAVEPOINT ${SAVEPOINT}")`

    );

    source = replaceOne(

      source,

      /committed\.command === "COMMIT"/,

      'committed.command === "RELEASE"'

    );

    const loaded = new Module(filename, module);

    loaded.filename = filename;

    loaded.paths = module.paths.slice();

    loaded.profileLabGuard = guard;

    loaded.profileLabPool = labPool;

    require.cache[filename] = loaded;

    try {

      loaded._compile(source, filename);

      loaded.loaded = true;

    } catch (error) {

      delete require.cache[filename];

      throw error;

    }

    console.log(
      "[PROFILE MUTATION LAB] ACTUAL_WRITER_ADAPTER_READY"
    );

  }

  return Object.freeze({

    read,

    stop,

    install

  });

}

/* ==========================================
   PATCH ONLY PROFILE SOCKET READINESS

   All unrelated SQL writers remain disabled.
========================================== */

function patchServer(source) {

  verifyMode();

  const start = source.indexOf(
    "function lspSqlProfileSocketReady() {"
  );

  const end = source.indexOf(
    "function lspGetSqlProfileSocketIdentity(socket) {",
    start
  );

  assert.ok(
    start >= 0 && end > start,
    "PROFILE_CONTROLLER_NOT_FOUND"
  );

  assert.ok(
    source.includes(
      "function lspLabAccountReadReady()"
    ),
    "ACCOUNT_READ_LAB_GUARD_MISSING"
  );

  let section = source.slice(start, end);

  section = replaceOne(

    section,

    /lspSqlAccountReady\(\)\s*&&/,

    "lspLabAccountReadReady() &&"

  );

  section = replaceOne(

    section,

    /LSP_PROFILE_SQL_WRITER_ENABLED\s*&&/,

    'process.env.LAB_PROFILE_MUTATION === "true" &&'

  );

  console.log(
    "[PROFILE MUTATION LAB] SCOPED_PROFILE_CONTROLLER_READY"
  );

  return (

    source.slice(0, start) +

    section +

    source.slice(end)

  );

}

module.exports = Object.freeze({

  create,

  patchServer

});
