"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE

   V22.0D.3B.1

   SQL AUTHENTICATION APPLICATION LAB

   SYNTHETIC DATABASE ONLY
   SINGLE TRANSACTION
   NO COMMIT
   NO FINANCIAL WRITER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const accountReadLab = require(

  "./lsp-render-account-read-test"

);
const TARGET = Object.freeze({

  host: "dpg-dc654a0u01pc73b8oirg-a",

  database: "lsp_integration_v22",

  user: "lsp_restore_user",

  port: 5432

});

const SERVER_SHA256 =

"ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083";


/* ==========================================
   STRICT RENDER LAB IDENTITY
========================================== */

function verifyRenderLab() {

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

}


/* ==========================================
   STRICT DATABASE URL VALIDATION
========================================== */

function validateUrl(value) {

  let url;

  try {

    url = new URL(value);

  } catch {

    throw new Error(
      "INVALID_SQL_LAB_URL"
    );

  }

  assert.ok(

    ["postgres:", "postgresql:"]
      .includes(url.protocol)

  );

  assert.equal(

    url.hostname,

    TARGET.host

  );

  assert.equal(

    url.pathname,

    "/" + TARGET.database

  );

  assert.equal(

    decodeURIComponent(url.username),

    TARGET.user

  );

  assert.ok(

    !!url.password &&

    (!url.port ||
      Number(url.port) === TARGET.port) &&

    !url.search &&

    !url.hash,

    "UNSAFE_SQL_LAB_URL"

  );

  return url.toString();

}


/* ==========================================
   ISOLATED DATABASE CLIENT
========================================== */

function createClient(url) {

  verifyRenderLab();

  const connectionString =
    validateUrl(url);

  const { Client } = require("pg");

  return new Client({

    connectionString,

    ssl: {

      rejectUnauthorized: false

    },

    application_name:

      "LSP-V22-SQL-AUTH-APPLICATION-LAB",

    connectionTimeoutMillis: 5000,

    statement_timeout: 5000,

    lock_timeout: 3000,

    idle_in_transaction_session_timeout:
      90000

  });

}


/* ==========================================
   VERIFY ACTUAL DATABASE IDENTITY
========================================== */

async function verifyIdentity(client) {

  const result = await client.query(`

    SELECT

      current_database() AS database,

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

      database: TARGET.database,

      username: TARGET.user,

      session_role: TARGET.user,

      fsync: "on",

      owner: TARGET.user,

      tls: true

    }

  );

}


/* ==========================================
   EXCLUSIVE TRANSACTION LOCK
========================================== */

async function lockLab(client) {

  const result = await client.query(`

    SELECT pg_try_advisory_xact_lock(

      30302222::bigint

    ) AS locked

  `);

  assert.equal(

    result.rows[0].locked,

    true,

    "INTEGRATION_LAB_BUSY"

  );

}


/* ==========================================
   VERIFY ALL 28 TABLES EMPTY
========================================== */

async function verifyEmpty(client) {

  const result = await client.query(`

    SELECT

      n.nspname AS schema,

      c.relname AS name,

      c.relkind AS kind

    FROM pg_class c

    JOIN pg_namespace n

      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 3) <> 'pg_'

      AND n.nspname <>
        'information_schema'

      AND c.relkind IN ('r','p','f','m')

    ORDER BY n.nspname, c.relname

  `);

  assert.equal(

    result.rowCount,

    28,

    "UNEXPECTED_LAB_TABLE_COUNT"

  );

  for (const row of result.rows) {

    assert.equal(row.kind, "r");

    assert.match(

      row.schema,

      /^lsp_[a-z0-9_]+$/

    );

    assert.match(

      row.name,

      /^[a-z0-9_]+$/

    );

    const table =

      '"' + row.schema + '"."' +

      row.name + '"';

    const count = await client.query(

      "SELECT COUNT(*)::int AS total " +

      "FROM " + table

    );

    assert.equal(

      count.rows[0].total,

      0,

      "LAB_TABLE_NOT_EMPTY:" +
        row.schema + "." + row.name

    );

  }

}


/* ==========================================
   CREATE SYNTHETIC SQL FIXTURE

   Never commit this transaction.
========================================== */

async function prepareSqlFixture() {

  verifyRenderLab();

  const uid = process.env.LAB_SQL_UID;

  const password =
    process.env.LAB_SQL_PASSWORD;

  const authVersion =
    process.env.LAB_SQL_AUTH_VERSION;

  assert.match(

    uid,

    /^runtime-v6-[a-f0-9]{32}$/

  );

  assert.match(

    password,

    /^[a-f0-9]{64}$/

  );

  assert.match(

    authVersion,

    /^[a-f0-9]{64}$/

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

    process.env.LSP_AUTH_SQL_ENABLED,

    "true"

  );

  const client = createClient(

    process.env.LAB_SQL_URL

  );

  let closing = null;

  let transactionStarted = false;

  let sqlReads = 0;

   let profileMutationLab = null;

  async function close() {

    if (closing) return closing;

    closing = (async () => {

      try {

if (profileMutationLab) {

  await profileMutationLab.stop();

}
         
        if (transactionStarted) {

          await client.query(
            "ROLLBACK"
          );

          transactionStarted = false;

          console.log(
            "[SQL AUTH LAB] ROLLBACK COMPLETE"
          );

        }

      } finally {

        await client.end();

      }

    })();

    return closing;

  }

  client.on("error", () => {

    console.error(

      "[SQL AUTH LAB] CONNECTION_LOST"

    );

    process.exit(1);

  });


  try {

    await client.connect();

    await verifyIdentity(client);

    await client.query("BEGIN");

    transactionStarted = true;

    await lockLab(client);

    await verifyEmpty(client);

    console.log(

      "[SQL AUTH LAB] EMPTY_DATABASE_VERIFIED"

    );

    const bcrypt = require("bcrypt");

    const passwordHash =
      await bcrypt.hash(password, 10);

    const securityHash =
      await bcrypt.hash(

        crypto.randomBytes(32)
          .toString("hex"),

        10

      );

    const result = await client.query(`

      SELECT

        lsp_accounts.register_account_v1(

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

    const account =
      result.rows[0]?.result;

    assert.equal(account?.ok, true);

    assert.equal(account.created, true);

    assert.equal(account.uid, uid);

    console.log(

      "[SQL AUTH LAB] SYNTHETIC_ACCOUNT_CREATED"

    );

     /* ======================================
   ACCOUNT READ FIXTURES
====================================== */

/* ==========================================
   ACCOUNT READ FIXTURE DIAGNOSTICS
   V22.0D.3B.2B.2C
========================================== */

if (process.env.LAB_ACCOUNT_READ === "true") {

  try {

    await accountReadLab.seedReadFixtures(
      client,
      uid,
      authVersion,
      passwordHash,
      securityHash
    );

  } catch (error) {

    console.error(

      "[ACCOUNT READ FIXTURE FAILED]",

      JSON.stringify({

        code: error.code || null,

        schema: error.schema || null,

        table: error.table || null,

        column: error.column || null,

        constraint: error.constraint || null

      })

    );

    throw error;

  }

}

    /* ====================================
       DATABASE ADAPTER

       All application SQL requests use
       the same uncommitted transaction.

       Independent pools are prohibited.
    ==================================== */

/* ==========================================
   OPTIONAL PROFILE MUTATION TRANSACTION
========================================== */

if (
  process.env.LAB_PROFILE_MUTATION === "true"
) {

  profileMutationLab = require(
    "./lsp-render-profile-mutation-lab"
  ).create({

    client,

    uid,

    isOpen: () => transactionStarted

  });

}

function queryApplicationRead(text, params) {

  if (profileMutationLab) {

    return profileMutationLab.read(
      text,
      params
    );

  }

  return client.query(text, params);

}
     
    const databasePath = require.resolve(

      "./lsp-database"

    );

    require(databasePath);

    const original =

      require.cache[databasePath].exports;

    const adapter = Object.freeze({

      ...original,

      async query(text, params = []) {

        assert.equal(

          transactionStarted,

          true,

          "SQL_LAB_TRANSACTION_CLOSED"

        );

        assert.equal(

          typeof text,

          "string"

        );

        assert.ok(Array.isArray(params));

        assert.match(

          text,

          /^\s*SELECT\b/i,

          "SQL_LAB_READ_ONLY"

        );

        assert.ok(

          !text.includes(";"),

          "SQL_LAB_MULTIPLE_STATEMENTS_BLOCKED"

        );

 /* ======================================
   SQL AUTH & LOGIN PROFILE READS
====================================== */

/* ======================================
   EXACT ACCOUNT READ QUERY ALLOWLIST
====================================== */

if (process.env.LAB_ACCOUNT_READ === "true") {

  const approved =

    accountReadLab.approvedReadQuery(text);

  if (approved) {

    const result =

      await queryApplicationRead(text, params);

    sqlReads++;

    console.log(

      "[ACCOUNT READ LAB] APPROVED_SQL_READ",

      approved

    );

    return result;

  }

}
         
const authQuery =

  /\bFROM\s+lsp_accounts\.(credentials|trusted_devices)\b/i

    .test(text);

const profileQuery =

  /\bFROM\s+lsp_accounts\.profiles\b/i

    .test(text);

assert.ok(

  authQuery || profileQuery,

  "SQL_LAB_UNSUPPORTED_QUERY"

);

if (profileQuery) {

  assert.ok(

    params.includes(uid),

    "SQL_PROFILE_FIXTURE_UID_REQUIRED"

  );

}

assert.ok(

  !/\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP|CREATE|GRANT|REVOKE|CALL|COPY)\b/i

    .test(text),

  "SQL_LAB_MUTATION_REJECTED"

);

        const result =

          await queryApplicationRead(text, params);

        sqlReads++;

        console.log(

          "[SQL AUTH LAB] SQL_READ_OK",

          sqlReads

        );

        return result;

      },

      getPool() {

        throw new Error(

          "SQL_LAB_INDEPENDENT_POOL_BLOCKED"

        );

      },

      close

    });

    require.cache[databasePath].exports =
      adapter;

     if (profileMutationLab) {

  profileMutationLab.install();

}

     if (process.env.LAB_ACCOUNT_READ === "true") {

  accountReadLab.installSocialReader();

}
     
    console.log(

      "[SQL AUTH LAB] TRANSACTION_ADAPTER_READY"

    );

    return Object.freeze({

      close

    });

  } catch (error) {

    await close().catch(() => {});

    throw error;

  }

}


/* ==========================================
   LOAD APPLICATION WITH LAB-ONLY GUARD

   server.js remains unchanged on disk.

   Only the authentication flag is removed
   from the initial startup deny-list.

   All wallet and writer guards remain.
========================================== */

function loadSqlAuthApplication() {

  verifyRenderLab();

  assert.equal(

    process.env.LSP_AUTH_SQL_ENABLED,

    "true"

  );

  assert.equal(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "false"

  );

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY,

    "JSON"

  );

  const filename = path.join(

    __dirname,

    "server.js"

  );

  const source =
    fs.readFileSync(filename, "utf8");

  const digest = crypto

    .createHash("sha256")

    .update(source)

    .digest("hex");

  assert.equal(

    digest,

    SERVER_SHA256,

    "APPLICATION_SOURCE_CHANGED"

  );

  const guardEnd = source.indexOf(

    "ACCOUNT_AUTHORITY_CUTOVER_NOT_READY"

  );

  assert.ok(guardEnd > 0);

  const prefix =
    source.slice(0, guardEnd);

  const needle =
    '"LSP_AUTH_SQL_ENABLED",';

  assert.equal(

    prefix.split(needle).length - 1,

    1,

    "AUTH_STARTUP_GUARD_PATTERN_CHANGED"

  );

  let patched =

    prefix.replace(

      needle,

      '/* LAB SQL AUTH ONLY */'

    ) +

    source.slice(guardEnd);

/* ======================================
   SQL SOCKET AUTHORITY LAB

   Only the verified synthetic account
   may enter the SQL login-profile path.

   Do not modify global writer readiness.
====================================== */

const socketStartMarker =

  "io.use(async (socket, next) => {";

const socketEndMarker =

  "SOCKET SESSION LIFECYCLE PROTECTION";


const socketStart =

  patched.indexOf(socketStartMarker);

const socketEnd =

  patched.indexOf(

    socketEndMarker,

    socketStart

  );

assert.ok(

  socketStart >= 0 &&

  socketEnd > socketStart,

  "SOCKET_AUTH_MIDDLEWARE_NOT_FOUND"

);

const socketSection =

  patched.slice(

    socketStart,

    socketEnd

  );

const readinessNeedle =

  "if (!lspSqlAccountReady()) {";

assert.equal(

  socketSection.split(

    readinessNeedle

  ).length - 1,

  1,

  "SOCKET_READINESS_PATTERN_CHANGED"

);

const socketPatched =

  socketSection.replace(

    readinessNeedle,

    `if (

      !lspSqlAccountReady() &&

      uid !== process.env.LAB_SQL_UID

    ) {`

  );

patched =

  patched.slice(0, socketStart) +

  socketPatched +

  patched.slice(socketEnd);

console.log(

  "[SQL AUTH LAB] SOCKET_FIXTURE_GUARD_APPLIED"

);


/* ======================================
   LAB SOCKET IDENTITY OBSERVER

   Uses real application functions.
   Available only in the in-memory
   synthetic test application.
====================================== */

patched += `

io.on("connection", socket => {

  socket.on(

    "lsp-lab:identity",

    (claimedUid, ack) => {

      if (typeof ack !== "function") {

        return;

      }

      const identity =

        lspVerifiedSocketIdentity(socket);

      if (!identity) {

        return ack({

          ok: false,

          authenticated:

            socket.data.authenticated === true,

          uid:

            socket.data.uid || null,

          role:

            socket.data.accountRole || "guest",

          profileUid:

            socket.data.profile?.uid || null,

          bound: false

        });

      }

      if (

        identity.uid !==

          process.env.LAB_SQL_UID

      ) {

        return ack({

          ok: false,

          error: "UNEXPECTED_LAB_IDENTITY"

        });

      }

      const bound =

        bindSocketToUser(

          claimedUid,

          socket

        );

      return ack({

        ok: bound === true,

        authenticated:

          socket.data.authenticated === true,

        uid: identity.uid,

        role: identity.role,

        profileUid:

          socket.data.profile?.uid || null,

        bound: bound === true

      });

    }

  );

});

`;

   /* ======================================
   ACCOUNT READ APPLICATION GUARDS
====================================== */

if (process.env.LAB_ACCOUNT_READ === "true") {

  patched = accountReadLab.patchServer(

    patched

  );

}

   /* ==========================================
   OPTIONAL PROFILE MUTATION CONTROLLER
========================================== */

if (
  process.env.LAB_PROFILE_MUTATION === "true"
) {

  patched = require(
    "./lsp-render-profile-mutation-lab"
  ).patchServer(patched);

}
   
  const Module = require("node:module");

  const loaded = new Module(

    filename,

    module

  );

  loaded.filename = filename;

  loaded.paths = module.paths.slice();

  require.cache[filename] = loaded;

  console.log(

    "[SQL AUTH LAB] AUTH_ONLY_GUARD_APPLIED"

  );

  loaded._compile(

    patched,

    filename

  );

  loaded.loaded = true;

}


/* ==========================================
   POST-PROCESS ROLLBACK VERIFICATION
========================================== */

async function verifyRollback(url) {

  const client = createClient(url);

  try {

    await client.connect();

    await verifyIdentity(client);

    await client.query(

      "BEGIN READ ONLY"

    );

    await lockLab(client);

    await verifyEmpty(client);

    await client.query("ROLLBACK");

    return true;

  } finally {

    await client.end();

  }

}


module.exports = Object.freeze({

  verifyRenderLab,

  validateUrl,

  prepareSqlFixture,

  loadSqlAuthApplication,

  verifyRollback

});
