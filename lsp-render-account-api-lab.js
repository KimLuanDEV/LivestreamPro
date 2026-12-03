"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V22.0D.3B.3C.2

   ACTUAL REGISTRATION & AUTHENTICATION API
   REAL POSTGRESQL COMMIT
   INDEPENDENT SQL READBACK
   SYNTHETIC ACCOUNTS ONLY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.3C.2";
const LOCK = 30302222;
const BRANCH = "lsp-application-lab-v22";

const HASHES = {
  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083",

  "lsp-render-account-writer-lab.js":
    "bb12ce96afb739ebdb97d51df6ad98f9eed5b83c7a956dfd4f9733e2cdef557c",

  "lsp-render-full-boot.js":
    "e9f346b37f0be588b200c6521c76def58bd32fa29a8764919f731cec1a34dcf5",

  "lsp-render-sql-auth-lab.js":
    "ac257607542dfbe4681cce8b93476648972887ea2c9fba5b014a935cad19b522"
};

const normalize = s =>
  s.trim().replace(/\s+/g, " ");

const secret = () =>
  crypto.randomBytes(24).toString("hex");

const digest = s =>
  crypto.createHash("sha256").update(s).digest("hex");

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));


/* ==========================================
   PINNED SOURCE & MODULE LOADER
========================================== */

function source(file) {

  const bytes = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.equal(
    digest(bytes),
    HASHES[file],
    "SOURCE_CHANGED:" + file
  );

  return bytes.toString("utf8");

}

function once(s, needle, replacement) {

  assert.equal(
    s.split(needle).length - 1,
    1,
    "PATCH_MISMATCH:" + needle.slice(0, 90)
  );

  return s.replace(needle, () => replacement);

}

function section(s, start, end, replacement) {

  const a = s.indexOf(start);
  const b = s.indexOf(end, a + start.length);

  assert.ok(
    a >= 0 && b > a,
    "SECTION_MISMATCH:" + start
  );

  assert.equal(
    s.indexOf(start, a + start.length),
    -1
  );

  return s.slice(0, a) +
    replacement +
    s.slice(b);

}

function compile(file, code, extra = {}, cache = false) {

  const filename = path.join(__dirname, file);
  const loaded = new Module(filename, module);

  loaded.filename = filename;
  loaded.paths = module.paths.slice();

  Object.assign(loaded, extra);

  if (cache) {

    assert.equal(require.cache[filename], undefined);

    require.cache[filename] = loaded;

  }

  try {

    loaded._compile(code, filename);
    loaded.loaded = true;

    return loaded.exports;

  } catch (error) {

    if (cache) delete require.cache[filename];

    throw error;

  }

}


/* ==========================================
   REUSE VERIFIED ACCOUNT WRITER LAB
========================================== */

let helpers;

function writerHelpers() {

  if (!helpers) {

    const file = "lsp-render-account-writer-lab.js";

    const code = once(
      source(file),
      "main().catch(error => {",
      "if (require.main === module) main().catch(error => {"
    );

    helpers = compile(file, code + `

module.exports = {
  loadWriter,
  verifyConnection,
  assertEmpty,
  verifySources
};

`);

  }

  return helpers;

}


/* ==========================================
   STRICT RENDER ISOLATION
========================================== */

function verifyMode(child = false) {

  const required = {

    RENDER_SERVICE_NAME: BRANCH,
    RENDER_SERVICE_TYPE: "worker",
    RENDER_GIT_BRANCH: BRANCH,

    LSP_APPLICATION_LAB: "V22_RENDER_ISOLATED",

    LSP_WALLET_AUTHORITY: "JSON",
    LSP_RUNTIME_WRITER_ENABLED: "false",
    LSP_PG_REQUIRED_MANIFEST: "10"

  };

  for (const [key, value] of Object.entries(required)) {

    assert.equal(
      process.env[key],
      value,
      "UNSAFE_ENV:" + key
    );

  }

  const forbiddenSecrets = [

    "LSP_DATABASE_URL",
    "DATABASE_URL",
    "LSP_ACCOUNT_CREATOR_PASSWORD",
    "LSP_AUTH_WRITER_PASSWORD",
    "LSP_PROFILE_WRITER_PASSWORD"

  ];

  for (const key of forbiddenSecrets) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_SECRET:" + key
    );

  }

  const forbiddenWriters = [

    "LSP_AUTH_SQL_WRITER_ENABLED",
    "LSP_PROFILE_SQL_WRITER_ENABLED",
    "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED",
    "LSP_ACCOUNT_CLOSURE_SQL_ENABLED",
    "LSP_SOCIAL_SQL_ENABLED",
    "LSP_CONTENT_SQL_ENABLED",
    "LSP_BANK_SQL_ENABLED",
    "LSP_MARKET_SQL_ENABLED",
    "LSP_SPIRIT_SQL_ENABLED",
    "LSP_DTP_SQL_ENABLED",
    "LSP_PK_SQL_RUNTIME_ENABLED"

  ];

  for (const key of forbiddenWriters) {

    assert.notEqual(
      process.env[key],
      "true",
      "UNSAFE_WRITER:" + key
    );

  }

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(authority.jsonAuthoritative, true);
  assert.equal(authority.sqlAuthoritative, false);
  assert.equal(authority.runtimeWriterEnabled, false);
  assert.equal(authority.cutoverReady, false);

  if (child) {

    assert.equal(
      process.env.LSP_FULL_BOOT_CHILD,
      "V22_RENDER_SYNTHETIC_ONLY"
    );

    assert.equal(process.env.LAB_ACCOUNT_API, "true");
    assert.equal(process.env.LAB_PROFILE_MUTATION, "false");

    assert.equal(process.env.LSP_AUTH_SQL_ENABLED, "true");
    assert.equal(process.env.LSP_PROFILE_SQL_READ_ENABLED, "true");
    assert.equal(process.env.LSP_ACCOUNT_SQL_REGISTRATION_ENABLED, "true");

    assert.match(
      process.env.LAB_SQL_UID,
      /^runtime-v6-[a-f0-9]{32}$/
    );

  }

}


/* ==========================================
   ISOLATED POSTGRESQL CONNECTION
========================================== */

function makeClient(url) {

  const value = require(
    "./lsp-render-sql-auth-lab"
  ).validateUrl(url);

  const { Client } = require("pg");

  return new Client({

    connectionString: value,

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 3000,
    idle_in_transaction_session_timeout: 30000,

    application_name: "LSP-V22-Account-API-Lab"

  });

}

async function peers(client) {

  const r = await client.query(`

    SELECT count(*)::int AS n
    FROM pg_stat_activity

    WHERE datname = current_database()

      AND backend_type = 'client backend'

      AND pid <> pg_backend_pid()

  `);

  return r.rows[0].n;

}


/* ==========================================
   PARENT OBSERVER & EXCLUSIVE LAB LOCK

   Parent owns cleanup even when the
   application child exits unsuccessfully.
========================================== */

async function openParent(url, uid) {

  verifyMode();

  assert.match(uid, /^runtime-v6-[a-f0-9]{32}$/);

  const h = writerHelpers();

  h.verifySources();

  const db = makeClient(url);

  db.on("error", () => {

    console.error(
      "[ACCOUNT API LAB] OBSERVER_CONNECTION_LOST"
    );

  });

  try {

    await db.connect();

    await h.verifyConnection(db);

    const r = await db.query(

      `SELECT
        pg_try_advisory_lock($1::bigint) AS locked,
        pg_backend_pid() AS pid`,

      [LOCK]

    );

    assert.equal(r.rows[0].locked, true, "LAB_BUSY");

    assert.equal(
      await peers(db),
      0,
      "OTHER_LAB_CONNECTIONS"
    );

    await h.assertEmpty(db);

    console.log(
      "[ACCOUNT API LAB] EMPTY_28_TABLES_AND_LOCK_VERIFIED"
    );

    let closing;

    return {

      db,
      uid,

      pid: r.rows[0].pid,

      cleanup() {

        if (!closing) {

          closing = (async () => {

            try {

              await h.verifyConnection(db);

              for (
                let i = 0;
                i < 20 && await peers(db);
                i++
              ) {

                await sleep(250);

              }

              assert.equal(
                await peers(db),
                0,
                "LAB_PEERS_STILL_CONNECTED"
              );

              await db.query("BEGIN");

              try {

                const tables = [

                  "lsp_accounts.trusted_devices",
                  "lsp_runtime.relationships",
                  "lsp_runtime.wallets",
                  "lsp_accounts.credentials",
                  "lsp_accounts.profiles"

                ];

                for (const table of tables) {

                  await db.query(

                    "DELETE FROM " +
                    table +
                    " WHERE uid = $1",

                    [uid]

                  );

                }

                await h.assertEmpty(db);

                const committed =
                  await db.query("COMMIT");

                assert.equal(
                  committed.command,
                  "COMMIT"
                );

              } catch (error) {

                await db.query("ROLLBACK")
                  .catch(() => {});

                throw error;

              }

              await h.assertEmpty(db);

              console.log(

                "[ACCOUNT API LAB] " +
                "ALL_28_TABLES_EMPTY_AFTER_CLEANUP PASS"

              );

            } finally {

              await db.end();

            }

          })();

        }

        return closing;

      }

    };

  } catch (error) {

    await db.end().catch(() => {});

    throw error;

  }

}


/* ==========================================
   CHILD DATABASE ADAPTER

   Separate read and write connections.
   No SAVEPOINT substitution.
========================================== */

let childGuard;

async function prepareChild() {

  verifyMode(true);

  const h = writerHelpers();

  h.verifySources();

  const uid = process.env.LAB_SQL_UID;

  const parentPid =
    Number(process.env.LAB_ACCOUNT_API_PARENT_PID);

  assert.ok(
    Number.isSafeInteger(parentPid) &&
    parentPid > 0
  );

  const reader =
    makeClient(process.env.LAB_SQL_URL);

  const writer =
    makeClient(process.env.LAB_SQL_URL);

  let ready = false;
  let busy = false;
  let discarded = false;

  try {

    for (const db of [reader, writer]) {

      db.on("error", () => {

        ready = false;

        process.exit(1);

      });

      await db.connect();

      await h.verifyConnection(db);

    }


    /* Verify parent still owns the exclusive lock. */

    async function verifyParentLock() {

      const lock = await reader.query(`

        SELECT count(*)::int AS n

        FROM pg_locks l

        JOIN pg_stat_activity a
          ON a.pid = l.pid

        WHERE l.locktype = 'advisory'

          AND l.classid = 0::oid

          AND l.objid = $1::oid

          AND l.objsubid = 1

          AND l.mode = 'ExclusiveLock'

          AND l.granted

          AND l.pid = $2::int

          AND a.datname = current_database()

          AND a.usename = current_user

      `, [LOCK, parentPid]);

      assert.equal(
        lock.rows[0].n,
        1,
        "PARENT_LOCK_MISSING"
      );

    }

    await verifyParentLock();

    ready = true;

    childGuard = () => {

      verifyMode(true);

      assert.ok(
        ready && !discarded,
        "LAB_WRITER_UNAVAILABLE"
      );

      return true;

    };


    /* ======================================
       STRICT WRITER SQL ALLOWLIST
    ====================================== */

    const regSql =
      "SELECT lsp_accounts.register_account_v1( $1::text, $2::text, $3::text, $4::text ) AS result";

    const authSql =
      "SELECT lsp_accounts.mutate_auth_v1( $1::text, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text ) AS result";

    const idSql =
      "SELECT current_database() AS db, current_user AS username, current_setting('fsync') AS fsync, COALESCE(( SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid() ), false) AS tls";

    const pool = {

      async connect() {

        childGuard();

        assert.equal(
          busy,
          false,
          "LAB_WRITER_BUSY"
        );

        busy = true;

        let active = false;
        let released = false;
        let action = null;

        return {

          async query(text, params = []) {

            assert.equal(released, false);

            const q = normalize(text);

            if (q === "ROLLBACK") {

              const r = await writer.query("ROLLBACK");

              active = false;

              console.log(
                "[ACCOUNT API SQL] ROLLBACK"
              );

              return r;

            }

            childGuard();

            if (q === "BEGIN") {

              assert.equal(active, false);

              await verifyParentLock();

              const r = await writer.query("BEGIN");

              active = true;

              return r;

            }

            assert.equal(active, true);

            if (

              q === idSql ||

              q === "SET LOCAL synchronous_commit = on"

            ) {

              assert.equal(params.length, 0);

              return writer.query(text);

            }

            if (q === regSql || q === authSql) {

              assert.equal(action, null);

              assert.equal(
                params[0],
                uid,
                "FOREIGN_UID_BLOCKED"
              );

              assert.equal(
                params.length,
                q === regSql ? 4 : 7
              );

              const next =
                q === regSql
                  ? "register"
                  : params[1];

              assert.ok([

                "register",
                "issue_device",
                "change_password",
                "change_security_code",
                "revoke_sessions"

              ].includes(next));

              const r =
                await writer.query(text, params);

              action = next;

              return r;

            }

            if (q === "COMMIT") {

              assert.ok(action);

              await verifyParentLock();

              const r =
                await writer.query("COMMIT");

              assert.equal(r.command, "COMMIT");

              active = false;

              console.log(
                "[ACCOUNT API SQL] COMMIT " + action
              );

              return r;

            }

            throw new Error(
              "UNAPPROVED_WRITER_SQL"
            );

          },

          release(discard = false) {

            if (released) return;

            released = true;
            busy = false;

            if (discard || active) {

              discarded = true;

              void writer.end().catch(() => {});

            }

          }

        };

      },

      async end() {

        // Connections remain owned by the Lab child.

      }

    };


    /* ======================================
       EXACT AUTHENTICATION READ QUERIES
    ====================================== */

    const authSource = fs.readFileSync(

      path.join(__dirname, "lsp-auth-runtime.js"),

      "utf8"

    );

    const authReads = new Set(

      [
        ...authSource.matchAll(
          /db\.query\(\s*`([\s\S]*?)`/g
        )
      ].map(m => normalize(m[1]))

    );

    assert.equal(authReads.size, 4);

    const accountReadLab = require(
      "./lsp-render-account-read-test"
    );

    accountReadLab.verifySources();

    const dbPath = require.resolve("./lsp-database");

    const original = require(dbPath);

    require.cache[dbPath].exports = Object.freeze({

      ...original,

      async query(text, params = []) {

        childGuard();

        assert.ok(Array.isArray(params));

        assert.match(text, /^\s*SELECT\b/i);

        assert.ok(!text.includes(";"));

        assert.ok(

          !/\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP|CREATE|GRANT|REVOKE|CALL|COPY)\b/i
            .test(text)

        );

        assert.ok(

          authReads.has(normalize(text)) ||

          accountReadLab.approvedReadQuery(text),

          "UNAPPROVED_READ_SQL"

        );

        return reader.query(text, params);

      },

      getPool() {

        throw new Error("INDEPENDENT_POOL_BLOCKED");

      },

      async close() {}

    });


    /* ======================================
       LOAD ACTUAL PINNED WRITERS
    ====================================== */

    h.loadWriter(

      "lsp-account-registration.js",

      pool,

      childGuard

    );

    h.loadWriter(

      "lsp-auth-writer.js",

      pool,

      childGuard

    );

    accountReadLab.installSocialReader();

    console.log(
      "[ACCOUNT API LAB] REAL_COMMIT_ADAPTER_READY"
    );

  } catch (error) {

    ready = false;

    await Promise.allSettled([

      reader.end(),
      writer.end()

    ]);

    throw error;

  }

}


/* ==========================================
   IN-MEMORY APPLICATION CONTROLLER

   server.js remains unchanged on disk.
========================================== */

function applicationSource() {

  let code = source("server.js");

  const end = code.indexOf(
    "ACCOUNT_AUTHORITY_CUTOVER_NOT_READY"
  );

  assert.ok(end > 0);

  let prefix = code.slice(0, end);

  for (const flag of [

    "LSP_AUTH_SQL_ENABLED",
    "LSP_PROFILE_SQL_READ_ENABLED",
    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED"

  ]) {

    prefix = once(

      prefix,

      '"' + flag + '",',

      "/* ACCOUNT API LAB ONLY */"

    );

  }

  code = prefix + code.slice(end);

  code = section(

    code,

    "function lspSqlAccountReady() {",

    "/* ==========================================\n   SQL LIFECYCLE AUTHORITY V21D.7D",

    `function lspSqlAccountReady() {

  return (

    lspLoginRuntimeReady() &&

    LSP_AUTH_SQL_ENABLED &&

    module.labReady()

  );

}

`

  );

  code = once(

    code,

    "!LSP_PROFILE_SQL_WRITER_ENABLED",

    "!module.labReady()"

  );

  return code;

}

function loadApplication() {

  childGuard();

  const code = applicationSource();

  console.log(
    "[ACCOUNT API LAB] IN_MEMORY_CONTROLLER_READY"
  );

  compile(

    "server.js",

    code,

    {
      labReady: childGuard
    },

    true

  );

}


/* ==========================================
   ACTUAL HTTP API TEST SUITE
========================================== */

async function runTests(ctx, {

  fixture,
  baseUrl,
  origin,
  pass

}) {

  const { db, uid } = ctx;

  const bcrypt = require("bcrypt");

  const password = fixture.password;
  const securityCode = secret();

  const nextPassword = secret();
  const nextCode = secret();


  /* Actual HTTP requests, not direct handler calls. */

  async function post(route, body, cookie = null) {

    const response = await fetch(baseUrl + route, {

      method: "POST",

      redirect: "error",

      signal: AbortSignal.timeout(10000),

      headers: {

        Origin: origin,

        "Content-Type": "application/json",

        ...(cookie ? { Cookie: cookie } : {})

      },

      body: JSON.stringify(body)

    });

    const data = await response.json();

    const session = response.headers
      .getSetCookie()
      .find(v => v.startsWith("lsp_spirit_sid="));

    return {

      status: response.status,

      data,

      cookie: session?.split(";")[0] || null

    };

  }

  function ok(r) {

    assert.equal(r.status, 200);

    assert.equal(r.data.ok, true);

  }


  /* Independent PostgreSQL credential readback. */

  async function credentials() {

    const r = await db.query(`

      SELECT

        credential_data->>'password'
          AS password,

        credential_data->>'securityCode'
          AS code,

        credential_data->>'authVersion'
          AS version

      FROM lsp_accounts.credentials

      WHERE uid = $1

    `, [uid]);

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }


  /* Protected account state. */

  async function snapshot() {

    const r = await db.query(`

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

    assert.equal(r.rowCount, 1);

    return r.rows[0];

  }

  async function activeDevices() {

    const r = await db.query(`

      SELECT token_digest

      FROM lsp_accounts.trusted_devices

      WHERE uid = $1

        AND revoked_at_ms IS NULL

    `, [uid]);

    return r.rows.map(row => row.token_digest);

  }

  async function login(p, code = null, token = null) {

    const r = await post("/api/login", {

      username: uid,

      password: p,

      securityCode: code,

      trustedToken: token

    });

    ok(r);

    assert.equal(r.data.profile.uid, uid);

    assert.match(
      r.data.trustedToken,
      /^[a-f0-9]{48}$/
    );

    assert.ok(
      r.cookie &&
      r.cookie.length > 20
    );

    assert.ok(

      (await activeDevices()).includes(

        digest(r.data.trustedToken)

      )

    );

    return r;

  }

  async function rejectOld(cookie) {

    const r = await post(

      "/api/auth/logout-all",

      {},

      cookie

    );

    assert.equal(r.status, 401);

    assert.equal(r.data.error, "AUTH_REQUIRED");

  }


  /* ======================================
     1. ACTUAL REGISTRATION
     COMMIT #1
  ====================================== */

  const reg = {

    username: uid,
    password,
    securityCode

  };

  ok(await post("/api/register", reg));

  const first = await credentials();

  assert.ok(

    await bcrypt.compare(password, first.password)

  );

  assert.ok(

    await bcrypt.compare(securityCode, first.code)

  );

  const protectedBefore = await snapshot();

  pass("REAL_REGISTRATION_API_COMMITTED_AND_READBACK");


  /* ======================================
     2. DUPLICATE REGISTRATION
     REAL ROLLBACK
  ====================================== */

  const duplicate =
    await post("/api/register", reg);

  assert.equal(duplicate.status, 200);

  assert.equal(duplicate.data.error, "exists");

  assert.deepEqual(await credentials(), first);

  assert.deepEqual(await snapshot(), protectedBefore);

  pass("DUPLICATE_REGISTRATION_API_REJECTED");


  /* ======================================
     3. ACTUAL PRELOGIN
  ====================================== */

  ok(await post("/api/prelogin", {

    username: uid,

    password

  }));

  pass("NEW_SQL_ACCOUNT_PRELOGIN_VERIFIED");


  /* ======================================
     4. PASSWORD + SECURITY CODE LOGIN
     COMMIT #2
  ====================================== */

  const a = await login(password, securityCode);

  assert.deepEqual(

    await activeDevices(),

    [digest(a.data.trustedToken)]

  );

  pass("ACTUAL_LOGIN_COOKIE_AND_DEVICE_DIGEST_VERIFIED");


  /* ======================================
     5. TRUSTED DEVICE LOGIN
     COMMIT #3
  ====================================== */

  const b = await login(

    password,

    null,

    a.data.trustedToken

  );

  assert.notEqual(

    b.data.trustedToken,

    a.data.trustedToken

  );

  assert.equal(

    (await credentials()).version,

    first.version

  );

  pass("ACTUAL_TRUSTED_DEVICE_LOGIN_COMMITTED");


  /* ======================================
     6. UNAUTHORIZED PASSWORD CHANGE
  ====================================== */

  const denied = await post(

    "/api/change-password",

    {

      username: uid,

      securityCode: secret(),

      newPassword: nextPassword

    }

  );

  assert.equal(denied.status, 403);

  assert.equal(denied.data.ok, false);

  assert.deepEqual(await credentials(), first);

  pass("WRONG_SECURITY_CODE_CANNOT_CHANGE_PASSWORD");


  /* ======================================
     7. ACTUAL PASSWORD CHANGE
     COMMIT #4
  ====================================== */

  const changed = await post(

    "/api/change-password",

    {

      username: uid,

      securityCode,

      newPassword: nextPassword

    }

  );

  ok(changed);

  assert.equal(changed.data.sessionsRevoked, true);

  const second = await credentials();

  assert.notEqual(second.version, first.version);

  assert.ok(

    await bcrypt.compare(nextPassword, second.password)

  );

  assert.equal(

    await bcrypt.compare(password, second.password),

    false

  );

  assert.equal(second.code, first.code);

  assert.deepEqual(await activeDevices(), []);

  const oldPassword = await post("/api/prelogin", {

    username: uid,

    password

  });

  assert.equal(oldPassword.status, 200);

  assert.equal(oldPassword.data.ok, false);

  pass("PASSWORD_API_COMMIT_AND_DEVICE_REVOCATION_VERIFIED");


  /* ======================================
     8. LOGIN WITH NEW PASSWORD
     COMMIT #5
  ====================================== */

  const c = await login(nextPassword, securityCode);

  await rejectOld(b.cookie);

  assert.equal(

    (await credentials()).version,

    second.version

  );

  pass("OLD_SESSION_REJECTED_AFTER_PASSWORD_CHANGE");


  /* ======================================
     9. REVOKED TRUSTED DEVICE
  ====================================== */

  const staleDevice = await post("/api/login", {

    username: uid,

    password: nextPassword,

    trustedToken: b.data.trustedToken

  });

  assert.equal(staleDevice.status, 200);

  assert.equal(staleDevice.data.error, "invalid");

  assert.equal(staleDevice.cookie, null);

  pass("REVOKED_DEVICE_LOGIN_REJECTED");


  /* ======================================
     10. ACTUAL SECURITY CODE CHANGE
     COMMIT #6
  ====================================== */

  const codeChange = await post(

    "/api/change-security-code",

    {

      currentCode: securityCode,

      newCode: nextCode,

      confirmCode: nextCode

    },

    c.cookie

  );

  ok(codeChange);

  assert.equal(
    codeChange.data.sessionsRevoked,
    true
  );

  const third = await credentials();

  assert.notEqual(third.version, second.version);

  assert.ok(

    await bcrypt.compare(nextCode, third.code)

  );

  assert.equal(

    await bcrypt.compare(securityCode, third.code),

    false

  );

  assert.equal(third.password, second.password);

  assert.deepEqual(await activeDevices(), []);

  pass("SECURITY_CODE_API_COMMIT_VERIFIED");


  /* ======================================
     11. LOGIN WITH NEW SECURITY CODE
     COMMIT #7
  ====================================== */

  const d = await login(nextPassword, nextCode);

  await rejectOld(c.cookie);

  assert.equal(

    (await credentials()).version,

    third.version

  );

  pass("OLD_SESSION_REJECTED_AFTER_SECURITY_CODE_CHANGE");


  /* ======================================
     12. ACTUAL GLOBAL SESSION REVOCATION
     COMMIT #8
  ====================================== */

  const logout = await post(

    "/api/auth/logout-all",

    {},

    d.cookie

  );

  ok(logout);

  assert.equal(logout.data.sessionsRevoked, true);

  const fourth = await credentials();

  assert.notEqual(fourth.version, third.version);

  assert.equal(fourth.password, third.password);

  assert.equal(fourth.code, third.code);

  assert.deepEqual(await activeDevices(), []);

  pass("GLOBAL_LOGOUT_API_COMMIT_VERIFIED");


  /* ======================================
     13. SESSION & PROTECTED DATA INTEGRITY
  ====================================== */

  await sleep(1800);

  await rejectOld(d.cookie);

  assert.deepEqual(await credentials(), fourth);

  assert.deepEqual(await snapshot(), protectedBefore);

  pass("SESSION_REVOKED_AND_PROTECTED_ACCOUNT_DATA_UNCHANGED");

}


/* ==========================================
   VERIFY REAL SQL COMMIT SEQUENCE
========================================== */

function verifyCommits(logTail) {

  const actual = [

    ...logTail.matchAll(

      /\[ACCOUNT API SQL\] COMMIT ([a-z_]+)/g

    )

  ].map(m => m[1]);

  assert.deepEqual(actual, [

    "register",

    "issue_device",

    "issue_device",

    "change_password",

    "issue_device",

    "change_security_code",

    "issue_device",

    "revoke_sessions"

  ]);

  assert.ok(

    logTail.includes("[ACCOUNT API SQL] ROLLBACK")

  );

}


/* ==========================================
   REUSE EXISTING FULL APPLICATION BOOT

   All changes are made in memory.
   Existing boot source remains unchanged.
========================================== */

function bootSource() {

  let s = source("lsp-render-full-boot.js");

  /* ======================================
     ISOLATION VERIFIER ENVIRONMENT
     EXPLICIT ALLOWLIST
     NO DATABASE CREDENTIALS
     NO PRODUCTION CONFIGURATION
  ====================================== */

  s = once(

    s,

    `const setupEnv = {

  ...process.env

};`,

    `const setupEnv = {

  PATH: process.env.PATH,

  RENDER: process.env.RENDER,

  RENDER_SERVICE_ID:
    process.env.RENDER_SERVICE_ID,

  RENDER_EXTERNAL_URL:
    process.env.RENDER_EXTERNAL_URL || "",

  RENDER_SERVICE_NAME:
    process.env.RENDER_SERVICE_NAME,

  RENDER_SERVICE_TYPE:
    process.env.RENDER_SERVICE_TYPE,

  RENDER_GIT_BRANCH:
    process.env.RENDER_GIT_BRANCH,

  LSP_APPLICATION_LAB:
    process.env.LSP_APPLICATION_LAB

};`

  );

  s = once(

    s,

    '"use strict";',

    '"use strict";\nconst accountApi = require("./lsp-render-account-api-lab");'

  );

  s = once(

    s,

    'process.argv[2] === "--sql-auth" ||',

    'process.argv[2] === "--account-api" ||'

  );

  s = once(

    s,

    'await require(\n\n    "./lsp-render-sql-auth-lab"\n\n  ).prepareSqlFixture();',

    'await accountApi.prepareChild();'

  );

  s = once(

    s,

    'require(\n\n    "./lsp-render-sql-auth-lab"\n\n  ).loadSqlAuthApplication();',

    'accountApi.loadApplication();'

  );

  s = once(

    s,

    '  try {\n\n    child = spawn(',

    `  let accountContext = null;

  try {

    accountContext = await accountApi.openParent(
      sqlUrl,
      fixture.uid
    );

    Object.assign(childEnv, {

      LAB_ACCOUNT_API: "true",

      LAB_ACCOUNT_API_PARENT_PID:
        String(accountContext.pid),

      LSP_ACCOUNT_SQL_REGISTRATION_ENABLED: "true"

    });

    child = spawn(`

  );

  s = once(

    s,

    '        __filename,',

    '        require.resolve("./lsp-render-account-api-lab"),'

  );

  s = once(

    s,

    ".slice(-20000)",

    ".slice(-200000)"

  );

  s = section(

    s,

    '/* ======================================\n   ACTUAL APPLICATION SQL AUTH TESTS',

    '    /* ====================================\n       APPLICATION STABILITY CHECK',

    `await accountApi.runTests(accountContext, {

  fixture,

  baseUrl: BASE_URL,

  origin: LAB_ORIGIN,

  pass

});

`

  );

  s = section(

    s,

    'if (SQL_AUTH_MODE) {\n\n  assert.equal(\n\n    forcedStop,',

    '    assert.deepEqual(\n\n      JSON.parse(',

    `assert.equal(forcedStop, false);

assert.equal(childExit.code, 0);

assert.ok(

  logTail.includes(
    "[ACCOUNT API LAB] REAL_COMMIT_ADAPTER_READY"
  )

);

assert.ok(

  logTail.includes(
    "[ACCOUNT API LAB] IN_MEMORY_CONTROLLER_READY"
  )

);

accountApi.verifyCommits(logTail);

pass("EIGHT_REAL_SQL_COMMITS_AND_ROLLBACK_VERIFIED");

await accountContext.cleanup();

pass("ALL_28_TABLES_EMPTY_AFTER_CLEANUP");

`

  );

  s = once(

    s,

    '    pass("SYNTHETIC_ACCOUNT_DATABASE_UNCHANGED");',

    `    pass("SYNTHETIC_ACCOUNT_DATABASE_UNCHANGED");

    console.log("\\n[ACCOUNT API REPORT]", JSON.stringify({

      version: "${VERSION}",

      checksPassed: checks.length,

      actualApplicationApiVerified: true,

      realSqlCommitCount: 8,

      independentReadbackVerified: true,

      savepointUsed: false,

      remainingSyntheticAccounts: 0,

      productionRestrictedRoleLoginVerified: false,

      productionCutover: false,

      status: "PASS_ACTUAL_ACCOUNT_API_COMMIT_INTEGRATION"

    }, null, 2));

    return;`

  );

  s = once(

    s,

    '  } finally {\n\n    await stopApplication();',

    `  } finally {

    await stopApplication();

    if (accountContext) {

      await accountContext.cleanup();

    }`

  );

  return s;

}


/* ==========================================
   MODULE EXPORTS
========================================== */

module.exports = {

  openParent,

  prepareChild,

  loadApplication,

  runTests,

  verifyCommits,

  bootSource,

  applicationSource

};


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  assert.ok(

    ["--account-api", "--child"]
      .includes(process.argv[2]),

    "INVALID_LAB_MODE"

  );

  verifyMode(process.argv[2] === "--child");

  source("lsp-render-sql-auth-lab.js");

  compile(

    "lsp-render-full-boot.js",

    bootSource()

  );

}
