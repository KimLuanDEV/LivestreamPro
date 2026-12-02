"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V22.0D.3B.3C.1

   REGISTRATION & AUTHENTICATION WRITER
   REAL POSTGRESQL COMMIT
   INDEPENDENT SQL READBACK
   SYNTHETIC ACCOUNTS ONLY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const Module = require("node:module");

const bcrypt = require("bcrypt");
const { Client } = require("pg");

const VERSION = "V22.0D.3B.3C.1";

const DATABASE = "lsp_integration_v22";
const HOST = "dpg-dc654a0u01pc73b8oirg-a";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const SOURCE_HASHES = {

  "lsp-account-registration.js":
    "5a3bafe59f21d7c24fc7fc93fcc84b3f6d8f6620acfb96430893d748358c8b4c",

  "lsp-auth-writer.js":
    "7231575afe37bab74c5c1574c71b688827c836a8be61e29c05ac7e344038313b",

  "lsp-auth-runtime.js":
    "70cab6a21390087c094b51f05113a7496d2088892319d6c6909624f330392169"

};

const checks = [];

function pass(name) {

  checks.push(name);

  console.log(
    "[CHECK]",
    name,
    "PASS"
  );

}

function normalize(text) {

  return text.trim().replace(/\s+/g, " ");

}

function randomSecret() {

  return crypto.randomBytes(24).toString("hex");

}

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
    "V22_ACCOUNT_WRITER_ONLY"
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
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  for (const key of [

    "LSP_DATABASE_URL",
    "DATABASE_URL",
    "LSP_ACCOUNT_CREATOR_PASSWORD",
    "LSP_AUTH_WRITER_PASSWORD",
    "LSP_PROFILE_WRITER_PASSWORD"

  ]) {

    assert.equal(
      process.env[key],
      undefined
    );

  }

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(authority.jsonAuthoritative, true);
  assert.equal(authority.sqlAuthoritative, false);
  assert.equal(authority.runtimeWriterEnabled, false);
  assert.equal(authority.cutoverReady, false);

}

/* ==========================================
   SOURCE FINGERPRINT VERIFICATION
========================================== */

function verifySources() {

  for (const [file, expected] of
    Object.entries(SOURCE_HASHES)) {

    const actual = crypto
      .createHash("sha256")
      .update(fs.readFileSync(file))
      .digest("hex");

    assert.equal(
      actual,
      expected,
      "ACCOUNT_WRITER_SOURCE_CHANGED:" + file
    );

  }

  pass("ACCOUNT_WRITER_SOURCE_FINGERPRINTS_VERIFIED");

}

/* ==========================================
   STRICT ISOLATED DATABASE TARGET
========================================== */

function connectionOptions() {

  verifyMode();

  const url = new URL(
    process.env.RESTORE_URL
  );

  assert.ok(
    ["postgres:", "postgresql:"]
      .includes(url.protocol)
  );

  assert.equal(url.hostname, HOST);
  assert.equal(url.pathname, "/" + DATABASE);

  assert.equal(
    decodeURIComponent(url.username),
    USER
  );

  assert.ok(url.password);

  assert.ok(
    !url.port || url.port === "5432"
  );

  assert.equal(url.search, "");
  assert.equal(url.hash, "");

  return {

    host: HOST,
    port: 5432,
    database: DATABASE,
    user: USER,

    password:
      decodeURIComponent(url.password),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,

    statement_timeout: 10000,

    lock_timeout: 3000,

    idle_in_transaction_session_timeout: 30000,

    application_name:
      "LSP-V22-Account-Writer-Lab"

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

  assert.deepEqual(

    result.rows[0],

    {
      db: DATABASE,
      username: USER,
      session_role: USER,
      fsync: "on",
      owner: USER,
      tls: true
    }

  );

}

/* ==========================================
   INVENTORY — ALL 28 PROJECT TABLES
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

    ORDER BY
      n.nspname,
      c.relname

  `);

  assert.equal(result.rowCount, 28);

  const output = {};

  for (const row of result.rows) {

    assert.match(
      row.schema,
      /^lsp_[a-z0-9_]+$/
    );

    assert.match(
      row.name,
      /^[a-z0-9_]+$/
    );

    const table =
      row.schema + "." + row.name;

    const count = await client.query(

      "SELECT count(*)::int AS total FROM " +
      table

    );

    output[table] =
      count.rows[0].total;

  }

  return output;

}

async function assertEmpty(client) {

  const counts = await inventory(client);

  assert.ok(

    Object.values(counts)
      .every(value => value === 0),

    "ACCOUNT_WRITER_DATABASE_NOT_EMPTY"

  );

}

/* ==========================================
   STRICT IN-MEMORY WRITER LOADER
========================================== */

function replaceOne(source, pattern, replacement) {

  assert.equal(

    [
      ...source.matchAll(
        new RegExp(pattern.source, "g")
      )
    ].length,

    1,

    "ACCOUNT_WRITER_PATCH_MISMATCH"

  );

  return source.replace(
    pattern,
    replacement
  );

}

function loadWriter(filename, labPool, guard) {

  const resolved = require.resolve(
    "./" + filename
  );

  assert.equal(
    require.cache[resolved],
    undefined
  );

  const bytes = fs.readFileSync(resolved);

  assert.equal(

    crypto.createHash("sha256")
      .update(bytes)
      .digest("hex"),

    SOURCE_HASHES[filename]

  );

  let source = bytes
    .toString("utf8")
    .replace(/\r\n/g, "\n");

  source = replaceOne(

    source,

    /  function assertAuthority\(\) \{[\s\S]*?\n  \}/,

    `  function assertAuthority() {
    module.labGuard();
  }`

  );

  source = replaceOne(

    source,

    /  function getPool\(\) \{[\s\S]*?\n  \}/,

    `  function getPool() {
    module.labGuard();
    pool = module.labPool;
    return pool;
  }`

  );

  source = replaceOne(

    source,

    /const DATABASE\s*=\s*"livestreampro";/,

    `const DATABASE = "${DATABASE}";`

  );

  source = replaceOne(

    source,

    /const ROLE\s*=\s*"lsp_[a-z0-9_]+";/,

    `const ROLE = "${USER}";`

  );

  const loaded = new Module(
    resolved,
    module
  );

  loaded.filename = resolved;
  loaded.paths = module.paths.slice();

  loaded.labGuard = guard;
  loaded.labPool = labPool;

  require.cache[resolved] = loaded;

  try {

    loaded._compile(source, resolved);

    loaded.loaded = true;

  } catch (error) {

    delete require.cache[resolved];

    throw error;

  }

  return loaded.exports;

}

/* ==========================================
   MAIN INTEGRATION LAB
========================================== */

async function main() {

  verifyMode();
  verifySources();

  const options = connectionOptions();

  const observer = new Client(options);
  const writerConnection = new Client(options);

  const uid =
    "runtime-v6-" +
    crypto.randomBytes(16).toString("hex");

  let observerConnected = false;
  let writerConnected = false;
  let locked = false;
  let fixtureAttempted = false;
  let writerActive = false;
  let writerDiscarded = false;
  let commitChecks = 0;
  let rollbackChecks = 0;

  function guard() {

    verifyMode();

    assert.equal(locked, true);
    assert.equal(writerConnected, true);
    assert.equal(writerDiscarded, false);

  }

  async function snapshot() {

    const result = await observer.query(`

      SELECT
        to_jsonb(w) AS wallet,
        to_jsonb(p) AS profile,
        to_jsonb(r) AS relationships

      FROM lsp_runtime.wallets w

      JOIN lsp_accounts.profiles p
        ON p.uid = w.uid

      JOIN lsp_runtime.relationships r
        ON r.uid = w.uid

      WHERE w.uid = $1

    `, [uid]);

    assert.equal(result.rowCount, 1);

    return result.rows[0];

  }

  try {

    await observer.connect();

    observerConnected = true;

    await verifyConnection(observer);

    const lock = await observer.query(

      "SELECT pg_try_advisory_lock($1) AS locked",

      [LOCK]

    );

    assert.equal(
      lock.rows[0].locked,
      true
    );

    locked = true;

    const peers = await observer.query(`

      SELECT count(*)::int AS total
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND backend_type = 'client backend'
        AND pid <> pg_backend_pid()

    `);

    assert.equal(
      peers.rows[0].total,
      0,
      "ACCOUNT_WRITER_OTHER_CONNECTIONS_PRESENT"
    );

    pass("ISOLATED_DATABASE_TARGET_VERIFIED");

    await assertEmpty(observer);

    pass("ALL_28_TABLES_EMPTY_BEFORE_TEST");

    await writerConnection.connect();

    writerConnected = true;

    await verifyConnection(writerConnection);

    /* ======================================
       STRICT WRITER SQL ALLOWLIST
    ====================================== */

    const registrationSql =

      "SELECT lsp_accounts.register_account_v1( $1::text, $2::text, $3::text, $4::text ) AS result";

    const authSql =

      "SELECT lsp_accounts.mutate_auth_v1( $1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text ) AS result";

    const identitySql =

      "SELECT current_database() AS db, current_user AS username, current_setting('fsync') AS fsync, COALESCE(( SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid() ), false) AS tls";

    const labPool = {

      async connect() {

        guard();

        assert.equal(writerActive, false);

        writerActive = true;

        let transaction = false;
        let released = false;
        let mutation = false;

        return {

          async query(text, params = []) {

            guard();

            assert.equal(released, false);

            const q = normalize(text);

            if (q === "BEGIN") {

              assert.equal(transaction, false);

              const result =
                await writerConnection.query(text);

              transaction = true;

              return result;

            }

            if (q === "ROLLBACK") {

              const result =
                await writerConnection.query(text);

              transaction = false;

              rollbackChecks++;

              return result;

            }

            assert.equal(
              transaction,
              true
            );

            if (
              q === "SET LOCAL synchronous_commit = on" ||
              q === identitySql
            ) {

              assert.equal(params.length, 0);

              return writerConnection.query(text);

            }

            if (
              q === registrationSql ||
              q === authSql
            ) {

              assert.equal(params[0], uid);

              assert.equal(mutation, false);

              if (q === registrationSql) {

                assert.equal(params.length, 4);

                fixtureAttempted = true;

              } else {

                assert.equal(params.length, 7);

                assert.ok(

                  [
                    "issue_device",
                    "change_password",
                    "change_security_code",
                    "revoke_sessions"
                  ].includes(params[1])

                );

              }

              const result =
                await writerConnection.query(
                  text,
                  params
                );

              mutation = true;

              return result;

            }

            if (q === "COMMIT") {

              assert.equal(mutation, true);

              const committed =
                await writerConnection.query(
                  "COMMIT"
                );

              assert.equal(
                committed.command,
                "COMMIT"
              );

              transaction = false;

              commitChecks++;

              return committed;

            }

            throw new Error(
              "ACCOUNT_WRITER_UNAPPROVED_SQL"
            );

          },

          release(discard = false) {

            if (released) return;

            released = true;

            if (discard || transaction) {

              writerDiscarded = true;

            }

            writerActive = false;

          }

        };

      },

      async end() {

        /* Connection owned by Lab. */

      }

    };

    /* ======================================
       ACTUAL AUTH RUNTIME READER

       Only the pinned readLoginState query
       is permitted.
    ====================================== */

    const authRuntimeSource =
      fs.readFileSync(
        "lsp-auth-runtime.js",
        "utf8"
      );

    const loginStart =
      authRuntimeSource.indexOf(
        "async function readLoginState("
      );

    const loginEnd =
      authRuntimeSource.indexOf(
        "async function verifyPassword(",
        loginStart
      );

    assert.ok(
      loginStart >= 0 &&
      loginEnd > loginStart
    );

    const loginSection =
      authRuntimeSource.slice(
        loginStart,
        loginEnd
      );

    const loginQuery =
      loginSection.match(
        /db\.query\(\s*`([\s\S]*?)`/
      );

    assert.ok(loginQuery);

    const approvedLoginQuery =
      normalize(loginQuery[1]);

    assert.match(
      approvedLoginQuery,
      /^SELECT\b/i
    );

    assert.ok(
      !approvedLoginQuery.includes(";")
    );

    const databasePath =
      require.resolve("./lsp-database");

    require(databasePath);

    require.cache[databasePath].exports =
      Object.freeze({

        async query(text, params = []) {

          guard();

          assert.equal(
            normalize(text),
            approvedLoginQuery
          );

          assert.equal(params[0], uid);

          assert.equal(params.length, 2);

          return observer.query(
            text,
            params
          );

        },

        getPool() {

          throw new Error(
            "ACCOUNT_WRITER_INDEPENDENT_POOL_BLOCKED"
          );

        },

        async close() {}

      });

    const registration = loadWriter(

      "lsp-account-registration.js",

      labPool,

      guard

    ).createRegistrationService();

    const auth = loadWriter(

      "lsp-auth-writer.js",

      labPool,

      guard

    ).createAuthWriter();

    const runtime =
      require("./lsp-auth-runtime");

    pass("ACTUAL_REGISTRATION_AND_AUTH_WRITERS_LOADED");

    /* ======================================
       SYNTHETIC ACCOUNT DATA
    ====================================== */

    const password = randomSecret();
    const securityCode = randomSecret();

    const nextPassword = randomSecret();
    const nextSecurityCode = randomSecret();

    const [

      passwordHash,
      securityHash,
      nextPasswordHash,
      nextSecurityHash

    ] = await Promise.all([

      bcrypt.hash(password, 10),

      bcrypt.hash(securityCode, 10),

      bcrypt.hash(nextPassword, 10),

      bcrypt.hash(nextSecurityCode, 10)

    ]);

    function register(authorized = true) {

      return registration.registerAccount({

        uid,

        passwordHash,

        securityHash,

        assertAuthorized: () => authorized

      });

    }

    async function verifyLogin(
      passcode,
      code,
      token = null
    ) {

      return runtime.verifyLogin({

        uid,

        password: passcode,

        securityCode: code,

        trustedToken: token

      });

    }

    /* ======================================
       REGISTRATION AUTHORIZATION
    ====================================== */

    await assert.rejects(

      () => register(false),

      error =>

        /^ACCOUNT_.*AUTHORIZATION.*DENIED$/
          .test(error.code || "")

    );

    await assertEmpty(observer);

    assert.equal(commitChecks, 0);

    pass("UNAUTHORIZED_REGISTRATION_REJECTED");

    /* ======================================
       REAL ACCOUNT REGISTRATION COMMIT
    ====================================== */

    const created = await register();

    assert.equal(created.ok, true);
    assert.equal(created.created, true);
    assert.equal(created.uid, uid);

    assert.equal(commitChecks, 1);

    const protectedBefore = await snapshot();

    const wallet = await observer.query(`

      SELECT coins::text
      FROM lsp_runtime.wallets
      WHERE uid = $1

    `, [uid]);

    assert.equal(wallet.rowCount, 1);
    assert.equal(wallet.rows[0].coins, "0");

    pass("ATOMIC_ACCOUNT_REGISTRATION_COMMITTED");

    /* ======================================
       INDEPENDENT CREDENTIAL READBACK
    ====================================== */

    const initial = await verifyLogin(
      password,
      securityCode
    );

    assert.equal(initial.ok, true);
    assert.equal(initial.uid, uid);

    assert.match(
      initial.authVersion,
      /^[a-f0-9]{64}$/
    );

    pass("NEW_ACCOUNT_CREDENTIALS_VERIFIED");

    /* ======================================
       DUPLICATE ACCOUNT PROTECTION
    ====================================== */

    await assert.rejects(

      () => register(),

      { code: "ACCOUNT_ALREADY_EXISTS" }

    );

    assert.equal(commitChecks, 1);

    assert.deepEqual(
      await snapshot(),
      protectedBefore
    );

    pass("DUPLICATE_REGISTRATION_REJECTED");

    /* ======================================
       WRONG PASSWORD REJECTION
    ====================================== */

    const wrong = await auth.loginAndIssueDevice({

      uid,

      password: randomSecret(),

      securityCode,

      trustedToken: null,

      assertAuthorized: () => true

    });

    assert.equal(wrong.ok, false);

    assert.equal(
      Object.hasOwn(wrong, "trustedToken"),
      false
    );

    assert.equal(commitChecks, 1);

    pass("WRONG_PASSWORD_CANNOT_ISSUE_DEVICE");

    /* ======================================
       TRUSTED DEVICE ISSUE
    ====================================== */

    const device = await auth.loginAndIssueDevice({

      uid,

      password,

      securityCode,

      trustedToken: null,

      assertAuthorized: () => true

    });

    assert.equal(device.ok, true);

    assert.match(
      device.trustedToken,
      /^[a-f0-9]{48}$/
    );

    assert.equal(
      device.authVersion,
      initial.authVersion
    );

    assert.equal(commitChecks, 2);

    pass("TRUSTED_DEVICE_ISSUE_COMMITTED");

    const digest = crypto
      .createHash("sha256")
      .update(device.trustedToken)
      .digest("hex");

    const stored = await observer.query(`

      SELECT token_digest
      FROM lsp_accounts.trusted_devices
      WHERE uid = $1
        AND revoked_at_ms IS NULL

    `, [uid]);

    assert.equal(stored.rowCount, 1);

    assert.equal(
      stored.rows[0].token_digest,
      digest
    );

    assert.notEqual(
      stored.rows[0].token_digest,
      device.trustedToken
    );

    pass("TRUSTED_DEVICE_DIGEST_ONLY_STORED");

    /* ======================================
       TRUSTED DEVICE LOGIN
    ====================================== */

    const trusted = await verifyLogin(

      password,

      null,

      device.trustedToken

    );

    assert.equal(trusted.ok, true);

    assert.equal(
      trusted.verifiedByTrustedDevice,
      true
    );

    pass("TRUSTED_DEVICE_LOGIN_VERIFIED");

    /* ======================================
       UNAUTHORIZED AUTH MUTATION
    ====================================== */

    await assert.rejects(

      () => auth.mutateVerifiedCredential({

        uid,

        action: "revoke_sessions",

        expectedVersion:
          initial.authVersion,

        assertAuthorized: () => false

      }),

      { code: "AUTH_AUTHORIZATION_DENIED" }

    );

    assert.equal(commitChecks, 2);

    assert.equal(

      (await verifyLogin(
        password,
        securityCode
      )).authVersion,

      initial.authVersion

    );

    pass("UNAUTHORIZED_AUTH_MUTATION_ROLLED_BACK");

    /* ======================================
       PASSWORD CHANGE
    ====================================== */

    const passwordChange =
      await auth.mutateVerifiedCredential({

        uid,

        action: "change_password",

        expectedVersion:
          initial.authVersion,

        newHash: nextPasswordHash,

        assertAuthorized: () => true

      });

    assert.equal(
      passwordChange.sessionsRevoked,
      true
    );

    assert.notEqual(

      passwordChange.authVersion,

      initial.authVersion

    );

    assert.equal(

      (await verifyLogin(
        password,
        securityCode
      )).ok,

      false

    );

    const passwordVerified =
      await verifyLogin(
        nextPassword,
        securityCode
      );

    assert.equal(passwordVerified.ok, true);

    assert.equal(

      passwordVerified.authVersion,

      passwordChange.authVersion

    );

    assert.equal(commitChecks, 3);

    pass("PASSWORD_CHANGE_COMMITTED");

    /* ======================================
       OLD TRUSTED DEVICE REVOKED
    ====================================== */

    const revokedDevice =
      await verifyLogin(

        nextPassword,

        null,

        device.trustedToken

      );

    assert.equal(revokedDevice.ok, false);

    pass("PASSWORD_CHANGE_REVOKES_TRUSTED_DEVICE");

    /* ======================================
       SECURITY CODE CHANGE
    ====================================== */

    const securityChange =
      await auth.mutateVerifiedCredential({

        uid,

        action: "change_security_code",

        expectedVersion:
          passwordChange.authVersion,

        newHash: nextSecurityHash,

        assertAuthorized: () => true

      });

    assert.equal(
      securityChange.sessionsRevoked,
      true
    );

    assert.notEqual(

      securityChange.authVersion,

      passwordChange.authVersion

    );

    assert.equal(

      (await verifyLogin(
        nextPassword,
        securityCode
      )).ok,

      false

    );

    assert.equal(

      (await verifyLogin(
        nextPassword,
        nextSecurityCode
      )).ok,

      true

    );

    assert.equal(commitChecks, 4);

    pass("SECURITY_CODE_CHANGE_COMMITTED");

    /* ======================================
       GLOBAL SESSION REVOCATION
    ====================================== */

    const revoked =
      await auth.mutateVerifiedCredential({

        uid,

        action: "revoke_sessions",

        expectedVersion:
          securityChange.authVersion,

        assertAuthorized: () => true

      });

    assert.equal(revoked.sessionsRevoked, true);

    assert.notEqual(

      revoked.authVersion,

      securityChange.authVersion

    );

    const latest = await verifyLogin(

      nextPassword,

      nextSecurityCode

    );

    assert.equal(latest.ok, true);

    assert.equal(

      latest.authVersion,

      revoked.authVersion

    );

    assert.equal(commitChecks, 5);

    pass("GLOBAL_SESSION_REVOCATION_COMMITTED");

    /* ======================================
       PROTECTED ACCOUNT INTEGRITY
    ====================================== */

    assert.deepEqual(

      await snapshot(),

      protectedBefore

    );

    pass("PROFILE_WALLET_RELATIONSHIPS_UNCHANGED");

    assert.equal(commitChecks, 5);

    assert.ok(rollbackChecks >= 2);

    pass("REAL_SQL_COMMIT_AND_ROLLBACK_VERIFIED");

    await registration.close();
    await auth.close();

  } finally {

    /* End the writer connection first. */

    try {

      if (writerConnected) {

        await writerConnection.end();

        writerConnected = false;

      }

    } finally {

      if (observerConnected) {

        try {

          if (locked && fixtureAttempted) {

            /* =================================
               DELETE THIS SYNTHETIC UID ONLY
            ================================= */

            await verifyConnection(observer);

            assert.match(
              uid,
              /^runtime-v6-[a-f0-9]{32}$/
            );

            await observer.query("BEGIN");

            try {

              for (const table of [

                "lsp_accounts.trusted_devices",

                "lsp_runtime.relationships",

                "lsp_runtime.wallets",

                "lsp_accounts.credentials",

                "lsp_accounts.profiles"

              ]) {

                await observer.query(

                  "DELETE FROM " +
                  table +
                  " WHERE uid = $1",

                  [uid]

                );

              }

              await assertEmpty(observer);

              const cleaned =
                await observer.query("COMMIT");

              assert.equal(
                cleaned.command,
                "COMMIT"
              );

            } catch (error) {

              await observer.query(
                "ROLLBACK"
              ).catch(() => {});

              throw error;

            }

            await assertEmpty(observer);

            pass("ALL_28_TABLES_EMPTY_AFTER_CLEANUP");

          }

        } finally {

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

  }

  console.log("\n[ACCOUNT WRITER REPORT]");

  console.log(JSON.stringify({

    version: VERSION,

    checksPassed: checks.length,

    databaseTarget: DATABASE,

    actualRegistrationWriterVerified: true,

    actualAuthenticationWriterVerified: true,

    realSqlCommitVerified: true,

    independentReadbackVerified: true,

    passwordChangeVerified: true,

    securityCodeChangeVerified: true,

    trustedDeviceIssueVerified: true,

    trustedDeviceRevocationVerified: true,

    globalSessionVersionRotationVerified: true,

    protectedAccountDataUnchanged: true,

    commitChecks,

    rollbackChecks,

    remainingSyntheticAccounts: 0,

    actualApplicationApiVerified: false,

    productionRestrictedRoleLoginVerified: false,

    productionCutover: false,

    status: "PASS_ACCOUNT_WRITER_INTEGRATION"

  }, null, 2));

}

main().catch(error => {

  console.error(

    "[ACCOUNT WRITER FAIL]",

    JSON.stringify({

      code: error.code || error.name,

      schema: error.schema || null,

      table: error.table || null,

      constraint: error.constraint || null,

      checksPassed: checks.length,

      lastPassed: checks.at(-1) || null

    })

  );

  process.exitCode = 1;

});
