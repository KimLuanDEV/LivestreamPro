"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V22.0D.3B.3B.1
   PROFILE WRITER COMMIT INTEGRATION

   REAL SQL COMMIT
   INDEPENDENT COMMIT VERIFICATION
   SYNTHETIC ACCOUNTS ONLY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const Module = require("node:module");
const { Client, Pool } = require("pg");

const VERSION = "V22.0D.3B.3B.3A";

const DATABASE = "lsp_integration_v22";
const USER = "lsp_restore_user";
const HOST = "dpg-dc654a0u01pc73b8oirg-a";

const LOCK = 30302222;

const PROFILE_HASH =
  "69fe9f84792566c6bfb50db7972210b2945fa0a9afbb29a07a906b1f89d363df";

const checks = [];

function pass(name) {
  checks.push(name);
  console.log("[CHECK]", name, "PASS");
}

function normalize(text) {
  return text.trim().replace(/\s+/g, " ");
}

function sha256(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

/* ==========================================
   ENVIRONMENT PROTECTION
========================================== */

function verifyEnvironment() {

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
    "V22_PROFILE_WRITER_ONLY"
  );

  assert.equal(
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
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
    process.env.LSP_DATABASE_URL,
    undefined
  );

  assert.equal(
    process.env.DATABASE_URL,
    undefined
  );

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(authority.jsonAuthoritative, true);
  assert.equal(authority.sqlAuthoritative, false);
  assert.equal(authority.runtimeWriterEnabled, false);
  assert.equal(authority.cutoverReady, false);

}

/* ==========================================
   EXACT DATABASE TARGET
========================================== */

function connectionOptions() {

  const url = new URL(process.env.RESTORE_URL);

  assert.ok(
    ["postgres:", "postgresql:"]
      .includes(url.protocol)
  );

  assert.equal(url.hostname, HOST);
  assert.equal(url.pathname, "/" + DATABASE);
  assert.equal(decodeURIComponent(url.username), USER);

  assert.ok(!url.port || url.port === "5432");
  assert.ok(url.password);
  assert.equal(url.search, "");
  assert.equal(url.hash, "");

  return {

    connectionString: url.toString(),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 3000,

    application_name: "LSP-Profile-Writer-Lab"

  };

}

async function verifyConnection(client) {

  const result = await client.query(`

    SELECT

      current_database() AS db,

      current_user AS username,

      session_user AS session_role,

      current_setting('fsync') AS fsync,

      (
        SELECT pg_get_userbyid(datdba)
        FROM pg_database
        WHERE datname = current_database()
      ) AS owner,

      COALESCE((
        SELECT ssl
        FROM pg_stat_ssl
        WHERE pid = pg_backend_pid()
      ), false) AS tls

  `);

  assert.deepEqual(result.rows[0], {

    db: DATABASE,
    username: USER,
    session_role: USER,
    fsync: "on",
    owner: USER,
    tls: true

  });

}

/* ==========================================
   VERIFY ALL PROJECT TABLES
========================================== */

async function inventory(client) {

  const result = await client.query(`

    SELECT
      n.nspname AS schema,
      c.relname AS name

    FROM pg_class c

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 4) = 'lsp_'
      AND c.relkind = 'r'

    ORDER BY n.nspname, c.relname

  `);

  assert.equal(result.rowCount, 28);

  const counts = {};

  for (const row of result.rows) {

    assert.match(row.schema, /^[a-z0-9_]+$/);
    assert.match(row.name, /^[a-z0-9_]+$/);

    const table = row.schema + "." + row.name;

    const count = await client.query(
      `SELECT COUNT(*)::int AS total FROM ${table}`
    );

    counts[table] = count.rows[0].total;

  }

  return counts;

}

function assertEmpty(counts) {

  assert.equal(Object.keys(counts).length, 28);

  for (const [table, count] of Object.entries(counts)) {

    assert.equal(
      count,
      0,
      "LAB_TABLE_NOT_EMPTY:" + table
    );

  }

}

/* ==========================================
   SAFE IN-MEMORY WRITER ADAPTER

   Original source remains unchanged.
   Only the lab connection and authority
   entry points are replaced.
========================================== */

function loadProfileModule(labPool, reader) {

  const filename =
    require.resolve("./lsp-profile-authority");

  assert.equal(require.cache[filename], undefined);

  let source = fs.readFileSync(filename, "utf8");

  assert.equal(
    sha256(source),
    PROFILE_HASH,
    "PROFILE_WRITER_SOURCE_CHANGED"
  );

  source = source.replace(/\r\n/g, "\n");

  function replaceOne(pattern, replacement) {

    const matches = source.match(
      new RegExp(pattern.source, "g")
    );

    assert.equal(
      matches?.length || 0,
      1,
      "PROFILE_LAB_PATCH_MISMATCH"
    );

    source = source.replace(pattern, replacement);

  }

  replaceOne(

    /  function assertAuthority\(\) \{[\s\S]*?\n  \}/,

    `  function assertAuthority() {
    module.verifyLabAuthority();
  }`

  );

  replaceOne(

    /  function getPool\(\) \{[\s\S]*?\n  \}/,

    `  function getPool() {
    module.verifyLabAuthority();
    pool = module.labPool;
    return pool;
  }`

  );

  replaceOne(

    /const PRODUCTION_DATABASE\s*=\s*"livestreampro";/,

    `const PRODUCTION_DATABASE = "${DATABASE}";`

  );

  replaceOne(

    /const PROFILE_WRITER\s*=\s*"lsp_profile_writer_v1";/,

    `const PROFILE_WRITER = "${USER}";`

  );

  const loaded = new Module(filename, module);

  loaded.filename = filename;
  loaded.paths = module.paths.slice();

  loaded.labPool = labPool;
  loaded.verifyLabAuthority = verifyEnvironment;

  const originalRequire =
    loaded.require.bind(loaded);

  loaded.require = function (name) {

    if (name === "./lsp-database") {

      return Object.freeze({
        query: reader
      });

    }

    if (name === "./r2-media-cleanup") {

      return Object.freeze({

        async verifyProfileMedia() {
          throw new Error(
            "PROFILE_LAB_EXTERNAL_MEDIA_BLOCKED"
          );
        }

      });

    }

    return originalRequire(name);

  };

  require.cache[filename] = loaded;

  try {

    loaded._compile(source, filename);
    loaded.loaded = true;

  } catch (error) {

    delete require.cache[filename];
    throw error;

  }

  return loaded.exports;

}

/* ==========================================
   MAIN LAB
========================================== */

async function main() {

  verifyEnvironment();

  const options = connectionOptions();

  const observer = new Client(options);

  let writerPool;
  let writer;
  let provider;

  let connected = false;
  let locked = false;
  let seedCommitAttempted = false;

  let commitChecks = 0;
let rollbackChecks = 0;

let simulateCommitRejected = false;

  const uid =
    "runtime-v6-" +
    crypto.randomBytes(16).toString("hex");

  const fixtureTables = [

    "lsp_runtime.relationships",

    "lsp_runtime.wallets",

    "lsp_accounts.credentials",

    "lsp_accounts.profiles"

  ];

  async function readProfile() {

    const result = await observer.query(`

      SELECT profile_data

      FROM lsp_accounts.profiles

      WHERE uid = $1

    `, [uid]);

    assert.equal(result.rowCount, 1);

    return result.rows[0].profile_data;

  }

  function project(p) {

    return {

      uid,

      name: p.name ?? null,

      bio: p.bio ?? null,

      avatar: p.avatar ?? null,

      cover: p.cover ?? null

    };

  }

  async function protectedSnapshot() {

    const result = await observer.query(`

      SELECT

        to_jsonb(w) AS wallet,

        to_jsonb(c) AS credentials,

        to_jsonb(r) AS relationships

      FROM lsp_runtime.wallets w

      JOIN lsp_accounts.credentials c
        ON c.uid = w.uid

      JOIN lsp_runtime.relationships r
        ON r.uid = w.uid

      WHERE w.uid = $1

    `, [uid]);

    assert.equal(result.rowCount, 1);

    return result.rows[0];

  }

  async function expectDenied(name, work, code) {

    const sqlBefore = await readProfile();
    const cacheBefore = provider.get(uid);

    await assert.rejects(

      work,

      error => {

        assert.equal(
          error.code || error.message,
          code
        );

        return true;

      }

    );

    assert.deepEqual(
      await readProfile(),
      sqlBefore
    );

    assert.deepEqual(
      provider.get(uid),
      cacheBefore
    );

    pass(name);

  }

  try {

    await observer.connect();

    connected = true;

    await verifyConnection(observer);

    const lock = await observer.query(
      "SELECT pg_try_advisory_lock($1) AS acquired",
      [LOCK]
    );

    assert.equal(lock.rows[0].acquired, true);

    locked = true;

    const peers = await observer.query(`

      SELECT COUNT(*)::int AS total

      FROM pg_stat_activity

      WHERE datname = current_database()
        AND pid <> pg_backend_pid()
        AND backend_type = 'client backend'

    `);

    assert.equal(peers.rows[0].total, 0);

    pass("ISOLATED_DATABASE_TARGET_VERIFIED");

    assertEmpty(await inventory(observer));

    pass("ALL_28_TABLES_EMPTY_BEFORE_TEST");

    /* ======================================
       CREATE SYNTHETIC ACCOUNT
    ====================================== */

    console.log("[LAB FIXTURE UID]", uid);

    const bcrypt = require("bcrypt");

    const passwordHash = await bcrypt.hash(
      crypto.randomBytes(32).toString("hex"),
      10
    );

    const securityHash = await bcrypt.hash(
      crypto.randomBytes(32).toString("hex"),
      10
    );

    const authVersion =
      crypto.randomBytes(32).toString("hex");

    await observer.query("BEGIN");

    await observer.query(
      "SET LOCAL synchronous_commit = on"
    );

    const registered = await observer.query(`

      SELECT lsp_accounts.register_account_v1(

        $1::text,
        $2::text,
        $3::text,
        $4::text

      ) AS result

    `, [

      uid,
      passwordHash,
      securityHash,
      authVersion

    ]);

    assert.equal(
      registered.rows[0]?.result?.created,
      true
    );

    assert.equal(
      registered.rows[0].result.uid,
      uid
    );

    const fixtureInventory =
      await inventory(observer);

    for (const [table, count] of
      Object.entries(fixtureInventory)) {

      assert.equal(

        count,

        fixtureTables.includes(table) ? 1 : 0,

        "UNEXPECTED_FIXTURE_TABLE:" + table

      );

    }

    seedCommitAttempted = true;

    const seeded = await observer.query("COMMIT");

    assert.equal(seeded.command, "COMMIT");

    pass("SYNTHETIC_ACCOUNT_COMMITTED");

    const protectedBefore = await protectedSnapshot();

    /* ======================================
       REAL WRITER CONNECTION POOL
    ====================================== */

    writerPool = new Pool({
      ...options,
      max: 1,
      idleTimeoutMillis: 10000
    });

    writerPool.on("error", () => {
      console.error("[LAB] WRITER_POOL_ERROR");
    });

    const labPool = {

      async connect() {

        verifyEnvironment();

        const client = await writerPool.connect();

        try {

          await verifyConnection(client);

        } catch (error) {

          client.release(true);
          throw error;

        }

        let outcome = null;

        return {

          async query(text, params = []) {

            const q = normalize(text);

            if (
              q === "BEGIN" ||
              q === "SET LOCAL synchronous_commit = on"
            ) {

              return client.query(text, params);

            }

            if (q === "ROLLBACK") {

              const result =
                await client.query(text, params);

              assert.equal(result.command, "ROLLBACK");

              rollbackChecks++;

              return result;

            }

            if (

              q.startsWith(
                "SELECT current_database() AS db,"
              ) &&

              q.includes("FROM pg_stat_ssl") &&

              params.length === 0

            ) {

              return client.query(text);

            }

            if (

              q ===

              "SELECT lsp_accounts.update_display_profile_v1( $1::text, $2::jsonb, $3::jsonb ) AS result"

            ) {

              assert.equal(params.length, 3);
              assert.equal(params[0], uid);

              const result =
                await client.query(text, params);

              outcome = result.rows[0]?.result;

              return result;

            }

            if (q === "COMMIT") {

              assert.ok(
                outcome?.profile?.uid === uid
              );

              const cacheBefore = provider.get(uid);

              /* Uncommitted data must remain
                 invisible to the observer. */

              assert.deepEqual(

                project(await readProfile()),

                cacheBefore

              );

               /* SIMULATE NON-COMMIT DATABASE RESPONSE */

if (simulateCommitRejected) {

  simulateCommitRejected = false;

  const rejected =
    await client.query("ROLLBACK");

  assert.equal(
    rejected.command,
    "ROLLBACK"
  );

  rollbackChecks++;

  return rejected;

}
               
              const result =
                await client.query("COMMIT");

              assert.equal(result.command, "COMMIT");

              /* Actual commit is visible
                 through the second connection. */

              assert.deepEqual(

                project(await readProfile()),

                project(outcome.profile)

              );

              /* Cache must not be published
                 before commit acknowledgement. */

              assert.deepEqual(

                provider.get(uid),

                cacheBefore

              );

              commitChecks++;

              return result;

            }

            throw new Error(
              "PROFILE_LAB_UNAPPROVED_QUERY"
            );

          },

          release(discard) {

            client.release(discard === true);

          }

        };

      },

      async end() {

        await writerPool.end();

        writerPool = null;

      }

    };

    /* ======================================
       LOAD REAL PROFILE MODULE
    ====================================== */

    const profileModule = loadProfileModule(

      labPool,

      async (text, params = []) => {

        const q = normalize(text);

        assert.equal(params.length, 0);

        assert.equal(

          q,

          "SELECT uid, jsonb_typeof(profile_data) AS data_type, profile_data->'name' AS name, profile_data->'bio' AS bio, profile_data->'avatar' AS avatar, profile_data->'cover' AS cover FROM lsp_accounts.profiles ORDER BY uid LIMIT 5001"

        );

        return observer.query(text);

      }

    );

    provider = profileModule.createProfileProvider();

    await provider.initialize();

    assert.deepEqual(
      provider.get(uid),
      project(await readProfile())
    );

    assert.equal(provider.stats().profiles, 1);

    writer = profileModule.createProfileWriter(provider);

    pass("REAL_PROFILE_CACHE_INITIALIZED");

    function update(changes, expected, authorized = true) {

      return writer.updateProfile({

        uid,
        changes,
        expected,

      assertAuthorized:
  typeof authorized === "function"
    ? authorized
    : () => authorized

      });

    }

    /* ======================================
       AUTHORIZATION REJECTION
    ====================================== */

    await expectDenied(

      "UNAUTHORIZED_PROFILE_WRITE_ROLLED_BACK",

      () => update(

        { name: "Unauthorized" },

        { name: provider.get(uid).name },

        false

      ),

      "PROFILE_AUTHORIZATION_DENIED"

    );

/* ======================================
   AUTHORIZATION REVOKED BEFORE COMMIT
====================================== */

let authorizationChecks = 0;

await expectDenied(

  "AUTHORIZATION_REVOKED_BEFORE_COMMIT",

  () => update(

    {
      name: "Revoked Session"
    },

    {
      name: provider.get(uid).name
    },

    () => {

      authorizationChecks++;

      return authorizationChecks === 1;

    }

  ),

  "PROFILE_AUTHORIZATION_DENIED"

);

assert.equal(
  authorizationChecks,
  2,
  "FINAL_AUTHORIZATION_NOT_VERIFIED"
);
     
    /* ======================================
       PROTECTED FIELD REJECTION
    ====================================== */

    await expectDenied(

      "PROTECTED_WALLET_FIELD_REJECTED",

      () => update(

        { coins: 999999 },

        { coins: null }

      ),

      "PROFILE_FIELD_NOT_EDITABLE"

    );

    /* ======================================
       VALID PROFILE UPDATE
    ====================================== */

    const initial = provider.get(uid);

    const changed = await update(

      {

        name: "SQL Writer Lab",

        bio: "Committed profile test"

      },

      {

        name: initial.name,

        bio: initial.bio

      }

    );

    assert.equal(changed.changed, true);

    assert.equal(changed.profile.name, "SQL Writer Lab");

    assert.equal(
      changed.profile.bio,
      "Committed profile test"
    );

    assert.deepEqual(

      provider.get(uid),

      project(await readProfile())

    );

    pass("PROFILE_TEXT_COMMIT_AND_CACHE_SYNC");

    /* ======================================
       OPTIMISTIC CONFLICT PROTECTION
    ====================================== */

    await expectDenied(

      "STALE_PROFILE_UPDATE_ROLLED_BACK",

      () => update(

        { name: "Stale Update" },

        { name: initial.name }

      ),

      "PROFILE_UPDATE_CONFLICT"

    );

    /* ======================================
       DEFAULT AVATAR AND COVER

       No external R2 access.
    ====================================== */

    const mediaBefore = provider.get(uid);

    await update(

      {

        avatar: "/icons/icon-192.png",

        cover: "/assets/default-cover-v2.jpg"

      },

      {

        avatar: mediaBefore.avatar,

        cover: mediaBefore.cover

      }

    );

    assert.equal(

      provider.get(uid).avatar,

      "/icons/icon-192.png"

    );

    assert.equal(

      provider.get(uid).cover,

      "/assets/default-cover-v2.jpg"

    );

    assert.deepEqual(

      provider.get(uid),

      project(await readProfile())

    );

    pass("DEFAULT_PROFILE_MEDIA_SQL_VERIFIED");

    /* ======================================
       NO-OP UPDATE
    ====================================== */

    const current = provider.get(uid);

    const unchanged = await update(

      { name: current.name },

      { name: current.name }

    );

    assert.equal(unchanged.changed, false);

    pass("IDENTICAL_PROFILE_UPDATE_IS_NOOP");


     /* ======================================
   COMMIT RESPONSE FAILURE PROTECTION
====================================== */

const beforeRejectedCommit =
  await readProfile();

const beforeRejectedCache =
  provider.get(uid);

simulateCommitRejected = true;

await assert.rejects(

  () => update(

    {
      name: "Rejected Commit"
    },

    {
      name: beforeRejectedCache.name
    }

  ),

  error => {

    assert.equal(

      error.code || error.message,

      "PROFILE_COMMIT_OUTCOME_UNKNOWN"

    );

    return true;

  }

);

assert.equal(
  simulateCommitRejected,
  false
);

assert.equal(
  provider.stats().ready,
  false,
  "CACHE_NOT_INVALIDATED_AFTER_COMMIT_FAILURE"
);

assert.deepEqual(

  await readProfile(),

  beforeRejectedCommit

);

pass("NON_COMMIT_RESPONSE_INVALIDATES_CACHE");


/* ======================================
   RECOVER CACHE FROM AUTHORITATIVE SQL
====================================== */

await provider.initialize();

assert.equal(
  provider.stats().ready,
  true
);

assert.deepEqual(

  provider.get(uid),

  beforeRejectedCache

);

assert.deepEqual(

  provider.get(uid),

  project(await readProfile())

);

pass("CACHE_RECOVERS_AFTER_COMMIT_FAILURE");
    /* ======================================
       OTHER ACCOUNT DATA PRESERVED
    ====================================== */

    assert.deepEqual(

      await protectedSnapshot(),

      protectedBefore

    );

    pass("WALLET_AUTH_AND_RELATIONSHIPS_UNCHANGED");

    provider.invalidate();

    assert.equal(provider.stats().ready, false);

    await provider.initialize();

    assert.deepEqual(

      provider.get(uid),

      project(await readProfile())

    );

    pass("PROFILE_CACHE_INVALIDATION_AND_RELOAD");

 assert.equal(commitChecks, 3);

assert.equal(rollbackChecks, 4);

    pass("REAL_COMMIT_AND_ROLLBACK_VERIFIED");

     /* ==========================================
   PROFILE SOCKET.IO INTEGRATION
========================================== */

await require(
  "./lsp-render-profile-socket-test"
).runProfileSocketTests({

  uid,

  provider,

  writer,

  readProfile,

  pass

});

/* One additional real profile commit. */

assert.equal(
  commitChecks,
  4,
  "UNEXPECTED_SOCKET_PROFILE_COMMIT_COUNT"
);

assert.equal(
  rollbackChecks,
  4,
  "UNEXPECTED_SOCKET_PROFILE_ROLLBACK_COUNT"
);

/* Profile socket cannot mutate protected data. */

assert.deepEqual(

  await protectedSnapshot(),

  protectedBefore

);

pass("SOCKET_PROTECTED_ACCOUNT_DATA_UNCHANGED");

  } finally {

    /* ======================================
       CLOSE WRITER BEFORE FIXTURE CLEANUP
    ====================================== */

    try {

      if (writer) {

        await writer.close();

      }

      if (writerPool) {

        await writerPool.end();

        writerPool = null;

      }

      if (connected && locked) {

        await observer.query("ROLLBACK");

        if (seedCommitAttempted) {

          await verifyConnection(observer);

          assert.match(
            uid,
            /^runtime-v6-[a-f0-9]{32}$/
          );

          await observer.query("BEGIN");

          try {

            /* Delete only this exact fixture.
               No TRUNCATE and no CASCADE. */

            for (const table of fixtureTables) {

              await observer.query(

                `DELETE FROM ${table} WHERE uid = $1`,

                [uid]

              );

            }

            assertEmpty(await inventory(observer));

            const cleanup =
              await observer.query("COMMIT");

            assert.equal(cleanup.command, "COMMIT");

          } catch (error) {

            await observer.query("ROLLBACK");

            throw error;

          }

        }

        assertEmpty(await inventory(observer));

        pass("ALL_28_TABLES_EMPTY_AFTER_CLEANUP");

      }

    } finally {

      if (connected) {

        if (locked) {

          await observer.query(

            "SELECT pg_advisory_unlock($1)",

            [LOCK]

          ).catch(() => {});

        }

        await observer.end();

      }

    }

  }

  console.log("\n[PROFILE WRITER REPORT]");

  console.log(JSON.stringify({

    version: VERSION,

    checksPassed: checks.length,

    databaseTarget: DATABASE,

    realSqlCommitVerified: true,

    independentCommitVerification: true,

    realProfileWriterLogicVerified: true,

    profileCacheSynchronizationVerified: true,

    optimisticConflictProtectionVerified: true,

    authorizationRollbackVerified: true,

     finalAuthorizationVerified: true,

nonCommitResponseRejected: true,

cacheInvalidationOnCommitFailure: true,

cacheRecoveryAfterCommitFailure: true,

     realProfileSocketTransportVerified: true,

profileSocketSqlCommitVerified: true,

sameAccountDeviceSyncVerified: true,

socketUidSpoofingProtectionVerified: true,

guestProfileMutationRejected: true,

revokedSocketMutationRejected: true,

socketProtectedAccountDataUnchanged: true,

actualServerProfileHandlerIntegrated: false,

    protectedAccountDataUnchanged: true,

    commitChecks,

    rollbackChecks,

    remainingSyntheticAccounts: 0,

    productionRestrictedRoleLoginVerified: false,

    productionDatabaseModified: false,

    productionCutover: false,

    status: "PASS_SQL_PROFILE_WRITER_INTEGRATION"

  }, null, 2));

}

main().catch(error => {

  console.error(

    "[PROFILE WRITER LAB FAIL]",

    JSON.stringify({

      code: error.code || error.name,

      constraint: error.constraint || null,

      table: error.table || null,

      message:

        /^[A-Z0-9_:. -]{1,160}$/.test(
          error.message || ""
        )

          ? error.message

          : "See failing check above"

    })

  );

  process.exitCode = 1;

});
