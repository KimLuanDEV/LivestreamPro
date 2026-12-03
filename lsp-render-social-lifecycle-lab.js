"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V22.0D.3B.3D

   SOCIAL & ACCOUNT LIFECYCLE
   ACTUAL WRITER COMMIT INTEGRATION

   SYNTHETIC ACCOUNTS ONLY
   INDEPENDENT SQL READBACK
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.3D";
const BRANCH = "lsp-application-lab-v22";

const DATABASE = "lsp_integration_v22";
const HOST = "dpg-dc654a0u01pc73b8oirg-a";
const USER = "lsp_restore_user";

const LOCK = 30302222;

const HASHES = Object.freeze({

  "lsp-social-authority.js":
    "c3a2e766b36c3ae88653a2f4037c880bc803aa048f8f7208615c17249e34a0c0",

  "lsp-social-runtime.js":
    "74c746fc135c6b08863228575f3d3ca03562ee9a3c397b3747171a1136b129fb",

  "lsp-content-reader.js":
    "29c3d25d986524b273b0663a26abf111a10bc5af9b516b7f670114cdc238009b",

  "lsp-content-writer.js":
    "53d190cc295d6c1d1aebefe13e3cb063e6e3d856772b628dd43186a442ba618b",

  "lsp-post-mutation.js":
    "db63850981ed33adc39e96a004bae1f35303c9b51a341b91a679508fdd3e5f74",

  "lsp-account-lifecycle.js":
    "a1fd25701249e759a509753ce31cf754b8ce6f850911db42840f3005d33781ff",

  "lsp-account-closure.js":
    "cd63bf80802b84c58f7630d08f4bcf3c77de9af6eefed25e380ab0207a90c5ea",

  "lsp-render-account-writer-lab.js":
    "bb12ce96afb739ebdb97d51df6ad98f9eed5b83c7a956dfd4f9733e2cdef557c",

  "server.js":
    "ac8374c1baa908d41db9d55f77a9f05f0478c71cdcdd7ccd4a78a3e2416c9083"

});

const checks = [];

const normalize = value =>
  value.trim().replace(/\s+/g, " ");

const random = () =>
  crypto.randomBytes(32).toString("hex");

const syntheticUid = () =>
  "runtime-v6-" +
  crypto.randomBytes(16).toString("hex");

function pass(name) {

  checks.push(name);

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   SOURCE VERIFICATION
========================================== */

function source(file) {

  const bytes = fs.readFileSync(
    path.join(__dirname, file)
  );

  const hash = crypto
    .createHash("sha256")
    .update(bytes)
    .digest("hex");

  assert.equal(
    hash,
    HASHES[file],
    "SOURCE_CHANGED:" + file
  );

  return bytes.toString("utf8");

}

function verifySources() {

  for (const file of Object.keys(HASHES)) {

    source(file);

  }

  pass("SOCIAL_LIFECYCLE_SOURCE_FINGERPRINTS");

}

function replaceOne(code, pattern, replacement) {

  const matches = [
    ...code.matchAll(
      new RegExp(pattern.source, "g")
    )
  ];

  assert.equal(
    matches.length,
    1,
    "SOURCE_PATCH_MISMATCH:" + pattern.source
  );

  return code.replace(
    pattern,
    () => replacement
  );

}


/* ==========================================
   STRICT LAB ENVIRONMENT
========================================== */

function verifyMode() {

  const required = {

    RENDER: "true",

    RENDER_SERVICE_NAME: BRANCH,
    RENDER_SERVICE_TYPE: "worker",
    RENDER_GIT_BRANCH: BRANCH,

    LSP_APPLICATION_LAB:
      "V22_SOCIAL_LIFECYCLE_ONLY",

    LSP_WALLET_AUTHORITY: "JSON",

    LSP_RUNTIME_WRITER_ENABLED: "false",

    LSP_PG_REQUIRED_MANIFEST: "10"

  };

  for (const [key, expected] of
    Object.entries(required)) {

    assert.equal(
      process.env[key],
      expected,
      "UNSAFE_ENV:" + key
    );

  }

  assert.ok(process.env.RENDER_SERVICE_ID);

  assert.equal(
    process.env.RENDER_EXTERNAL_URL || "",
    ""
  );

  const allowed = new Set([

    ...Object.keys(required),

    "RENDER_SERVICE_ID",
    "RENDER_EXTERNAL_URL",
    "RESTORE_URL",
    "PATH"

  ]);

  for (const key of Object.keys(process.env)) {

    assert.ok(
      allowed.has(key),
      "UNEXPECTED_ENV:" + key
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
   VERIFIED RECOVERY DATABASE
========================================== */

function connectionOptions() {

  verifyMode();

  const url = new URL(process.env.RESTORE_URL);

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

    idle_in_transaction_session_timeout:
      30000,

    application_name:
      "LSP-V22-Social-Lifecycle-Lab"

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

async function assertEmpty(client) {

  const result = await client.query(`

    SELECT

      n.nspname AS schema,
      c.relname AS name,
      c.relkind AS kind

    FROM pg_class c

    JOIN pg_namespace n
      ON n.oid = c.relnamespace

    WHERE left(n.nspname, 3) <> 'pg_'

      AND n.nspname <> 'information_schema'

      AND c.relkind IN ('r','p','f','m')

  `);

  assert.equal(result.rowCount, 28);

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

    const count = await client.query(

      `SELECT count(*)::int AS n
       FROM "${row.schema}"."${row.name}"`

    );

    assert.equal(

      count.rows[0].n,

      0,

      "LAB_TABLE_NOT_EMPTY:" +
      row.schema + "." + row.name

    );

  }

}


/* ==========================================
   REQUIRED MANIFEST FUNCTIONS
========================================== */

async function verifyFunctions(client) {

  const required = [

    "lsp_accounts.register_account_v1(text,text,text,text)",

    "lsp_runtime.mutate_relationship_v1(text,text,text,text)",

    "lsp_runtime.write_post_v1(text,text,text,text,bigint,jsonb)",

    "lsp_runtime.write_inbox_item_v1(text,text,text,text,bigint,bigint,text,jsonb)",

    "lsp_accounts.set_account_block_v1(text,boolean,text,text)"

  ];

  for (const signature of required) {

    const result = await client.query(

      `SELECT to_regprocedure($1)
         IS NOT NULL AS present`,

      [signature]

    );

    assert.equal(

      result.rows[0].present,

      true,

      "MISSING_MANIFEST_FUNCTION:" +
      signature

    );

  }

  pass("REQUIRED_MANIFEST_FUNCTIONS_VERIFIED");

}


/* ==========================================
   PINNED SOURCE SQL EXTRACTION
========================================== */

function extractQueries(file, receiver) {

  const pattern = new RegExp(

    "\\b" + receiver +
    "\\.query\\(\\s*`([\\s\\S]*?)`",

    "g"

  );

  return [

    ...source(file).matchAll(pattern)

  ].map(match => normalize(match[1]));

}


/* ==========================================
   ACTUAL MODULE LOADER

   Changes only the process-local copy.

   Production source remains unchanged.
========================================== */

function loadModule(file, {

  guard,
  pool,
  reader,
  readOnly,
  auditFile

}) {

  let code = source(file);

  const writers = new Set([

    "lsp-social-authority.js",
    "lsp-content-writer.js",
    "lsp-account-lifecycle.js"

  ]);

  if (writers.has(file)) {

    code = replaceOne(

      code,

      /  function assertAuthority\(\) \{[\s\S]*?\n  \}/,

      `  function assertAuthority() {
        module.labGuard();
      }`

    );

    code = replaceOne(

      code,

      /  function getPool\(\) \{[\s\S]*?\n  \}/,

      `  function getPool() {
        module.labGuard();
        pool = module.labPool;
        return pool;
      }`

    );

    code = replaceOne(

      code,

      /const ROLE\s*=\s*"lsp_[a-z0-9_]+";/,

      `const ROLE = "${USER}";`

    );

    if (file === "lsp-account-lifecycle.js") {

      code = replaceOne(

        code,

        /row\.db === "livestreampro"/,

        `row.db === "${DATABASE}"`

      );

      code = replaceOne(

        code,

        /const LIFECYCLE_AUDIT_FILE\s*=\s*"[^"]+";/,

        "const LIFECYCLE_AUDIT_FILE = " +
        JSON.stringify(auditFile) + ";"

      );

    } else {

      code = replaceOne(

        code,

        /const DATABASE\s*=\s*"livestreampro";/,

        `const DATABASE = "${DATABASE}";`

      );

    }

  }

  if (file === "lsp-social-authority.js") {

    code = replaceOne(

      code,

      /function verifyTarget\(\) \{[\s\S]*?\n\}/,

      `function verifyTarget() {
        module.labGuard();
      }`

    );

  }

  if (file === "lsp-content-reader.js") {

    code = replaceOne(

      code,

      /function assertAuthority\(\) \{[\s\S]*?\n\}/,

      `function assertAuthority() {
        module.labGuard();
      }`

    );

  }

  const filename = path.join(__dirname, file);

  const loaded = new Module(filename, module);

  loaded.filename = filename;
  loaded.paths = module.paths.slice();

  loaded.labGuard = guard;
  loaded.labPool = pool;

  const originalRequire =
    loaded.require.bind(loaded);

  loaded.require = function (name) {

    if (name === "./lsp-database") {

      return reader;

    }

    if (name === "./lsp-runtime-read-integrity") {

      return { readOnly };

    }

    if (name === "pg") {

      return {

        Pool: class {

          constructor() {

            throw new Error(
              "INDEPENDENT_DATABASE_POOL_BLOCKED"
            );

          }

        }

      };

    }

    return originalRequire(name);

  };

  loaded._compile(code, filename);
  loaded.loaded = true;

  return loaded.exports;

}


/* ==========================================
   PINNED SQL FUNCTION DEFINITIONS
   V22 SOCIAL LIFECYCLE LAB ONLY
========================================== */

const SQL_FUNCTIONS = Object.freeze([

  {
    name: "lsp_runtime.mutate_relationship_v1",

    args: "text,text,text,text",

    hash:
      "adcf67a2abb0fca144f28aec05118d8801c60c9e0ab9e29068680ab54b3752a1",

    temporary:
      "lsp_lab_mutate_relationship_v1",

    guardError:
      "SOCIAL_UNSAFE_DATABASE"
  },

  {
    name: "lsp_runtime.write_post_v1",

    args:
      "text,text,text,text,bigint,jsonb",

    hash:
      "991729de4cb8995a458627b5a428de54f3566e9cf9d65742ceb17c4daa9534aa",

    temporary:
      "lsp_lab_write_post_v1",

    guardError:
      "CONTENT_UNSAFE_DATABASE"
  },

  {
    name: "lsp_runtime.write_inbox_item_v1",

    args:
      "text,text,text,text,bigint,bigint,text,jsonb",

    hash:
      "bf4409fdde75300f5a5a8d4d9302176255cd505f6957baac632f9b190eff9a4b",

    temporary:
      "lsp_lab_write_inbox_item_v1",

    guardError:
      "INBOX_UNSAFE_DATABASE"
  },

  {
    name: "lsp_accounts.set_account_block_v1",

    args: "text,boolean,text,text",

    hash:
      "c573c08052c383daad3e095e02207db81ccbaab6f8d94db35c992954cb96fb09",

    temporary: null,

    guardError: null
  }

]);


/* ==========================================
   VERIFY ACTUAL SQL FUNCTION SOURCE
========================================== */

async function readPinnedSql(client, spec) {

  const signature =
    spec.name + "(" + spec.args + ")";

  const result = await client.query(`

    SELECT

      pg_get_functiondef(p.oid)
        AS definition,

      pg_get_userbyid(p.proowner)
        AS owner,

      p.prosecdef
        AS security_definer,

      p.proconfig
        AS configuration

    FROM pg_proc p

    WHERE p.oid = to_regprocedure($1)

  `, [signature]);

  assert.equal(

    result.rowCount,

    1,

    "PINNED_SQL_FUNCTION_MISSING:" +
    signature

  );

  const row = result.rows[0];

  assert.equal(row.owner, USER);

  assert.equal(
    row.security_definer,
    true
  );

  assert.deepEqual(

    row.configuration,

    ["search_path=pg_catalog, pg_temp"]

  );

  const actual = crypto
    .createHash("sha256")
    .update(row.definition)
    .digest("hex");

  assert.equal(

    actual,

    spec.hash,

    "SQL_FUNCTION_FINGERPRINT_CHANGED:" +
    signature

  );

  return row.definition;

}


async function verifyOriginalSql(client) {

  for (const spec of SQL_FUNCTIONS) {

    await readPinnedSql(
      client,
      spec
    );

  }

}


/* ==========================================
   SESSION-LOCAL SQL FUNCTION ADAPTER

   Never replace original restored functions.
   Never execute Production DDL.

   All temporary functions are explicitly
   qualified with pg_temp.
========================================== */

async function installLabSqlFunctions(client) {

  verifyMode();

  await verifyConnection(client);

  const definitions = new Map();

  for (const spec of SQL_FUNCTIONS) {

    const definition =
      await readPinnedSql(client, spec);

    definitions.set(
      spec.name,
      definition
    );

  }

  pass("ALL_4_SQL_FUNCTION_FINGERPRINTS_VERIFIED");

  const aliases = new Map();

  await client.query("BEGIN");

  try {

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    /* Initialize session-local schema. */

    await client.query(`

      CREATE TEMP TABLE
        lsp_social_lab_session_marker (

          marker boolean NOT NULL

        )

      ON COMMIT DROP

    `);

    for (const spec of SQL_FUNCTIONS) {

      if (!spec.temporary) {

        console.log(

          "[LAB SQL] ORIGINAL FUNCTION RETAINED",

          spec.name

        );

        continue;

      }

      const original =
        definitions.get(spec.name);

      const header =

        "CREATE OR REPLACE FUNCTION " +

        spec.name +

        "(";

      assert.ok(

        original.startsWith(header),

        "SQL_FUNCTION_HEADER_MISMATCH:" +
        spec.name

      );

      const guardPattern =
        /IF\s+current_database\(\)\s*<>\s*'livestreampro'\s+THEN/g;

      const matches = [
        ...original.matchAll(guardPattern)
      ];

      assert.equal(

        matches.length,

        1,

        "SQL_DATABASE_GUARD_MISMATCH:" +
        spec.name

      );

      assert.ok(

        original.includes(

          "RAISE EXCEPTION '" +

          spec.guardError +

          "'"

        ),

        "SQL_GUARD_ERROR_MISMATCH"

      );


      /* ==================================
         Copy function under temporary name.
         Only target guard is changed.
      ================================== */

      let temporary =

        "CREATE FUNCTION pg_temp." +

        spec.temporary +

        "(" +

        original.slice(header.length);


      temporary = temporary.replace(

        guardPattern,

        `IF current_database() <> 'lsp_integration_v22'

           OR session_user <> 'lsp_restore_user'

           OR current_user <> 'lsp_restore_user'

         THEN`

      );

      assert.ok(

        !temporary.includes(

          "CREATE OR REPLACE FUNCTION"

        )

      );

      await client.query(temporary);


      /* Remove default PUBLIC execution. */

      const signature =

        "pg_temp." +

        spec.temporary +

        "(" + spec.args + ")";

      await client.query(

        "REVOKE ALL ON FUNCTION " +

        signature +

        " FROM PUBLIC"

      );


      /* Verify actual temporary function. */

      const verify = await client.query(`

        SELECT

          p.pronamespace =
            pg_my_temp_schema()
            AS session_local,

          pg_get_userbyid(p.proowner)
            AS owner,

          p.prosecdef
            AS security_definer,

          p.proconfig
            AS configuration

        FROM pg_proc p

        WHERE p.oid = to_regprocedure($1)

      `, [signature]);

      assert.equal(
        verify.rowCount,
        1
      );

      assert.deepEqual(

        verify.rows[0],

        {

          session_local: true,

          owner: USER,

          security_definer: true,

          configuration: [
            "search_path=pg_catalog, pg_temp"
          ]

        }

      );

      aliases.set(

        spec.name,

        "pg_temp." + spec.temporary

      );

      console.log(

        "[LAB SQL] TEMPORARY FUNCTION VERIFIED",

        spec.temporary

      );

    }

    assert.equal(aliases.size, 3);

    const result =
      await client.query("COMMIT");

    assert.equal(
      result.command,
      "COMMIT"
    );

  } catch (error) {

    await client.query("ROLLBACK")
      .catch(() => {});

    throw error;

  }

  await verifyOriginalSql(client);

  pass("THREE_SESSION_LOCAL_SQL_FUNCTIONS_READY");

  pass("ORIGINAL_SQL_FUNCTIONS_UNCHANGED");

  return aliases;

}


/* ==========================================
   EXACT SQL FUNCTION ROUTING
========================================== */

function routeLabSql(text, aliases) {

  const q = normalize(text);

  for (const [original, temporary]
    of aliases) {

    if (

      q.startsWith(

        "SELECT " + original + "("

      )

    ) {

      const needle = original + "(";

      assert.equal(

        text.split(needle).length - 1,

        1,

        "LAB_SQL_ROUTING_MISMATCH"

      );

      return text.replace(

        needle,

        temporary + "("

      );

    }

  }

  return text;

}


/* ==========================================
   MAIN INTEGRATION LAB
========================================== */

async function main() {

  verifyMode();
  verifySources();

  const { Client } = require("pg");
  const bcrypt = require("bcrypt");

  const options = connectionOptions();

  const observer = new Client(options);
  const writer = new Client(options);

  const a = syntheticUid();
  const b = syntheticUid();

  const uids = [a, b];

  const versionA = random();
  let versionB = random();

  const postId = "lab-post-" + random();

  const auditDir = fs.mkdtempSync(

    path.join(os.tmpdir(), "lsp-social-v22-")

  );

  const auditFile = path.join(
    auditDir,
    "lifecycle.jsonl"
  );

  let locked = false;
  let seeded = false;
  let ready = false;
  let poisoned = false;
  let busy = false;

  let observerConnected = false;
  let writerConnected = false;

  let commits = 0;
  let rollbacks = 0;

  function guard() {

    verifyMode();

    assert.ok(
      ready && locked && !poisoned,
      "LAB_ADAPTER_NOT_READY"
    );

  }

  observer.on("error", () => {
    poisoned = true;
  });

  writer.on("error", () => {
    poisoned = true;
  });

  try {

    await observer.connect();
    observerConnected = true;

    await verifyConnection(observer);

    const lock = await observer.query(

      `SELECT pg_try_advisory_lock($1::bigint)
         AS locked`,

      [LOCK]

    );

    assert.equal(
      lock.rows[0].locked,
      true,
      "INTEGRATION_LAB_BUSY"
    );

    locked = true;

    const peers = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

        AND pid <> pg_backend_pid()

    `);

    assert.equal(peers.rows[0].n, 0);

    await assertEmpty(observer);

    pass("ISOLATED_DATABASE_AND_EMPTY_28_TABLES");

    await verifyFunctions(observer);

    await writer.connect();
    writerConnected = true;

    await verifyConnection(writer);


    /* ======================================
       SESSION-LOCAL SQL ADAPTER

       SQL definitions verified before
       creating any synthetic account.
    ====================================== */

    const labSqlAliases =
      await installLabSqlFunctions(writer);


    /* ======================================
       TWO COMMITTED SYNTHETIC FIXTURES
       Fixture setup is not a business COMMIT.
    ====================================== */

    const passwordHash =
      await bcrypt.hash(random(), 10);

    const securityHash =
      await bcrypt.hash(random(), 10);

    seeded = true;

    await writer.query("BEGIN");

    try {

      await writer.query(
        "SET LOCAL synchronous_commit = on"
      );

      for (const [uid, version] of [

        [a, versionA],
        [b, versionB]

      ]) {

        const result = await writer.query(`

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
          version

        ]);

        assert.equal(
          result.rows[0]?.result?.ok,
          true
        );

        assert.equal(
          result.rows[0].result.uid,
          uid
        );

      }

      const commit = await writer.query("COMMIT");

      assert.equal(commit.command, "COMMIT");

    } catch (error) {

      await writer.query("ROLLBACK")
        .catch(() => {});

      throw error;

    }

    const accounts = await observer.query(`

      SELECT uid
      FROM lsp_accounts.credentials
      ORDER BY uid

    `);

    assert.deepEqual(

      accounts.rows.map(row => row.uid),

      [...uids].sort()

    );

    pass("TWO_SYNTHETIC_ACCOUNTS_COMMITTED");

    ready = true;


    /* ======================================
       STRICT QUERY ALLOWLIST
    ====================================== */

    const writerQueries = new Set();

    const readerQueries = new Set();

    const writerFiles = [

      "lsp-social-authority.js",
      "lsp-content-writer.js",
      "lsp-account-lifecycle.js"

    ];

    for (const file of writerFiles) {

      for (const q of extractQueries(
        file, "client"
      )) {

        if (

          q.startsWith(
            "SELECT lsp_runtime.mutate_relationship_v1("
          ) ||

          q.startsWith(
            "SELECT lsp_runtime.write_post_v1("
          ) ||

          q.startsWith(
            "SELECT lsp_runtime.write_inbox_item_v1("
          ) ||

          q.startsWith(
            "SELECT lsp_accounts.set_account_block_v1("
          ) ||

          q.startsWith(
            "SELECT pg_advisory_xact_lock("
          ) ||

          q.startsWith(
            "SELECT current_database() AS db,"
          )

        ) {

          writerQueries.add(q);

        }

      }

    }

    for (const file of [

      "lsp-content-reader.js",
      "lsp-content-writer.js",
      "lsp-account-lifecycle.js"

    ]) {

      for (const q of extractQueries(file, "db")) {

        if (q.startsWith("SELECT ")) {

          readerQueries.add(q);

        }

      }

    }

    const relationshipRead = extractQueries(

      "lsp-social-authority.js",
      "client"

    ).find(q =>

      q.includes("FROM lsp_runtime.relationships") &&

      q.includes('ORDER BY uid COLLATE "C"')

    );

    assert.ok(relationshipRead);

    readerQueries.add(relationshipRead);


    /* ======================================
       INDEPENDENT READ CONNECTION
    ====================================== */

    async function approvedRead(text, params = []) {

      guard();

      assert.ok(

        readerQueries.has(normalize(text)),

        "UNAPPROVED_READER_SQL"

      );

      for (const value of params) {

        if (

          typeof value === "string" &&

          value.startsWith("runtime-v6-")

        ) {

          assert.ok(uids.includes(value));

        }

      }

      return observer.query(text, params);

    }

    const readClient = {

      query: approvedRead

    };

    const reader = {

      async query(text, params = []) {

        guard();

        await observer.query("BEGIN READ ONLY");

        try {

          return await approvedRead(text, params);

        } finally {

          await observer.query("ROLLBACK");

        }

      },

      getPool() {

        guard();

        return readClient;

      }

    };

    async function readOnly(
      connection,
      expectedDb,
      callback
    ) {

      guard();

      assert.equal(connection, readClient);
      assert.equal(expectedDb, DATABASE);

      await observer.query("BEGIN READ ONLY");

      try {

        await verifyConnection(observer);

        return await callback(readClient);

      } finally {

        await observer.query("ROLLBACK");

      }

    }


    /* ======================================
       REAL COMMIT WRITER ADAPTER
    ====================================== */

    const pool = {

      async connect() {

        guard();

        assert.equal(
          busy,
          false,
          "LAB_WRITER_BUSY"
        );

        busy = true;

        let active = false;
        let released = false;

        return {

          async query(text, params = []) {

            assert.equal(released, false);

            const q = normalize(text);

            if (q === "ROLLBACK") {

              const result =
                await writer.query("ROLLBACK");

              active = false;

              rollbacks++;

              console.log("[SOCIAL SQL] ROLLBACK");

              return result;

            }

            guard();

            if (q === "BEGIN") {

              assert.equal(active, false);

              await verifyConnection(writer);

              const result =
                await writer.query("BEGIN");

              active = true;

              return result;

            }

            assert.equal(active, true);

            if (
              q ===
              "SET LOCAL synchronous_commit = on"
            ) {

              return writer.query(text);

            }

            if (q === "COMMIT") {

              const result =
                await writer.query("COMMIT");

              assert.equal(
                result.command,
                "COMMIT"
              );

              active = false;

              commits++;

              console.log(
                "[SOCIAL SQL] COMMIT",
                commits
              );

              return result;

            }

            assert.ok(

              writerQueries.has(q),

              "UNAPPROVED_WRITER_SQL"

            );

            for (const value of params) {

              if (

                typeof value === "string" &&

                value.startsWith("runtime-v6-")

              ) {

                assert.ok(uids.includes(value));

              }

            }

            if (
              q.includes("mutate_relationship_v1(")
            ) {

              assert.ok(uids.includes(params[0]));
              assert.ok(uids.includes(params[1]));

            }

            if (
              q.includes("set_account_block_v1(")
            ) {

              assert.ok(uids.includes(params[0]));

            }

            if (
              q.includes("write_post_v1(")
            ) {

              assert.ok(uids.includes(params[0]));

              assert.ok([

                "create",
                "edit",
                "interact",
                "delete"

              ].includes(params[2]));

              assert.equal(params[3], postId);

            }

            if (
              q.includes("write_inbox_item_v1(")
            ) {

              assert.ok(uids.includes(params[0]));
              assert.ok(uids.includes(params[2]));

            }


            /* ==================================
               ROUTE VERIFIED BUSINESS SQL ONLY

               Original query allowlist and
               synthetic UID checks already ran.
            ================================== */

            const labSql = routeLabSql(

              text,

              labSqlAliases

            );

            return writer.query(

              labSql,

              params

            );

          },

          release(discard = false) {

            if (released) return;

            released = true;

            if (discard || active) {

              poisoned = true;

            }

            busy = false;

          }

        };

      },

      async end() {}

    };


    /* ======================================
       LOAD ACTUAL WRITER MODULES
    ====================================== */

    const configuration = {

      guard,
      pool,
      reader,
      readOnly,
      auditFile

    };

    const social = loadModule(

      "lsp-social-authority.js",

      configuration

    );

    const content = loadModule(

      "lsp-content-writer.js",

      configuration

    );

    const contentReader = loadModule(

      "lsp-content-reader.js",

      configuration

    );

    const lifecycle = loadModule(

      "lsp-account-lifecycle.js",

      configuration

    );

    const closure = loadModule(

      "lsp-account-closure.js",

      configuration

    );

    const postMutation = require(
      "./lsp-post-mutation"
    );

    const provider =
      social.createRelationshipProvider({

        ttlMs: 10000

      });

    const socialWriter =
      social.createSocialWriter({

        provider,

        isRuntimeReady: () => true

      });

    const contentWriter =
      content.createContentWriter({

        isRuntimeReady: () => true

      });

    const lifecycleWriter =
      lifecycle.createLifecycleWriter();

    pass("ACTUAL_SOCIAL_CONTENT_LIFECYCLE_WRITERS_LOADED");

    const authorized = () => true;
    const denied = () => false;

    async function protectedAccounts() {

      const result = await observer.query(`

        SELECT

          p.uid,

          to_jsonb(p) AS profile,

          to_jsonb(w) AS wallet

        FROM lsp_accounts.profiles p

        JOIN lsp_runtime.wallets w
          ON w.uid = p.uid

        ORDER BY p.uid

      `);

      assert.equal(result.rowCount, 2);

      return result.rows;

    }

    const protectedBefore =
      await protectedAccounts();


    /* ======================================
       SOCIAL RELATIONSHIP INTEGRATION
    ====================================== */

    async function relationship(
      actor,
      target,
      action,
      version,
      authorize = authorized
    ) {

      const result = await socialWriter.mutate({

        actorUid: actor,
        targetUid: target,

        action,

        expectedVersion: version,

        assertAuthorized: authorize

      });

      assert.equal(result.ok, true);
      assert.equal(result.committed, true);

/* ======================================
   VERIFY RELATIONSHIP CACHE INVALIDATION
====================================== */

const invalidated = provider.stats();

assert.equal(
  invalidated.ready,
  false,
  "RELATIONSHIP_CACHE_NOT_INVALIDATED"
);

assert.equal(
  invalidated.activeMutations,
  0,
  "RELATIONSHIP_MUTATION_NOT_RELEASED"
);

/* Reload committed SQL relationship state. */

await provider.refresh();

const refreshed = provider.stats();

assert.equal(
  refreshed.ready,
  true,
  "RELATIONSHIP_CACHE_NOT_READY"
);

assert.equal(
  refreshed.accounts,
  2,
  "RELATIONSHIP_CACHE_ACCOUNT_COUNT_MISMATCH"
);

return provider.getRelationship(actor, target);

    }

    await provider.refresh();

    assert.equal(
      provider.getRelationship(a, b).friends,
      false
    );

    provider.invalidate();

    const loadsBefore = provider.stats().sqlLoads;

    await Promise.all(

      Array.from(
        { length: 20 },
        () => provider.refresh()
      )

    );

    assert.equal(

      provider.stats().sqlLoads,

      loadsBefore + 1

    );

    pass("RELATIONSHIP_CACHE_SINGLE_FLIGHT");

    await assert.rejects(

      socialWriter.mutate({

        actorUid: a,
        targetUid: b,
        action: "request",

        expectedVersion: versionA,

        assertAuthorized: denied

      }),

      { code: "SOCIAL_AUTHORIZATION_DENIED" }

    );

    pass("UNAUTHORIZED_RELATIONSHIP_MUTATION_REJECTED");

    let result = await relationship(
      a, b, "request", versionA
    );

    assert.equal(result.following, true);
    assert.equal(result.canDiscover, true);
    assert.equal(result.canChat, false);

    assert.equal(

      provider.getRelationship(b, a)
        .incomingRequest,

      true

    );

    pass("FOLLOW_REQUEST_COMMITTED");

    result = await relationship(
      a, b, "cancel", versionA
    );

    assert.equal(result.following, false);

    pass("CANCEL_REQUEST_COMMITTED");

    await relationship(
      a, b, "request", versionA
    );

    result = await relationship(
      b, a, "reject", versionB
    );

    assert.equal(result.incomingRequest, false);

    pass("REJECT_REQUEST_COMMITTED");

    await relationship(
      a, b, "request", versionA
    );

    result = await relationship(
      b, a, "accept", versionB
    );

    assert.equal(result.friends, true);
    assert.equal(result.canChat, true);

    assert.equal(

      provider.getRelationship(a, b).friends,

      true

    );

    pass("MUTUAL_FRIENDSHIP_COMMITTED");


    /* ======================================
       POST WRITER + POST MUTATION ENGINE
    ====================================== */

    const initialPost = {

      id: postId,
      uid: a,

      name: "Synthetic Lab",

      text: "Social integration test",

      time: Date.now(),

      images: [],
      video: "",

      likes: [],
      comments: []

    };

    const created = await contentWriter.writePost({

      actorUid: a,

      authVersion: versionA,

      action: "create",

      postId,

      expectedRevision: null,

      payload: initialPost,

      assertAuthorized: authorized

    });

    assert.equal(created.committed, true);

    let current =
      await contentReader.readPost(postId);

    assert.equal(
      current.post.text,
      initialPost.text
    );

    pass("POST_CREATE_COMMIT_AND_READBACK");

    async function mutatePost(
      event,
      uid,
      version,
      data
    ) {

      const before =
        await contentReader.readPost(postId);

      const mutation = postMutation.buildMutation({

        event,

        current: before,

        actor: {

          uid,
          name: "Synthetic Lab",
          avatar: "",
          role: "user"

        },

        data: {

          postId,
          ...data

        }

      });

      const outcome = await contentWriter.writePost({

        actorUid: uid,

        authVersion: version,

        postId,

        ...mutation,

        assertAuthorized: authorized

      });

      assert.equal(outcome.committed, true);

      return contentReader.readPost(postId);

    }

    current = await mutatePost(

      "lp-like",
      b,
      versionB,

      { liked: true }

    );

    assert.ok(current.post.likes.includes(b));

    pass("POST_LIKE_COMMITTED");

    const commentRequest = random();

    current = await mutatePost(

      "lp-comment",
      b,
      versionB,

      {

        requestId: commentRequest,

        text: "Synthetic comment"

      }

    );

    assert.equal(current.post.comments.length, 1);

    assert.equal(
      current.post.comments[0].uid,
      b
    );

    pass("POST_COMMENT_COMMITTED");

    current = await mutatePost(

      "lp-comment",
      b,
      versionB,

      {

        requestId: commentRequest,

        text: "Synthetic comment"

      }

    );

    assert.equal(current.post.comments.length, 1);

    pass("POST_COMMENT_REPLAY_NO_DUPLICATE");

    const revisionBeforeEdit = current.revision;

    await assert.rejects(

      mutatePost(

        "lp-edit-post",
        b,
        versionB,

        {

          text: "Unauthorized edit",

          expectedRevision: revisionBeforeEdit

        }

      ),

      { code: "CONTENT_PERMISSION_DENIED" }

    );

    pass("FOREIGN_POST_EDIT_REJECTED");

    current = await mutatePost(

      "lp-edit-post",
      a,
      versionA,

      {

        text: "Edited synthetic post",

        expectedRevision: revisionBeforeEdit

      }

    );

    assert.equal(
      current.post.text,
      "Edited synthetic post"
    );

    assert.ok(
      current.revision > revisionBeforeEdit
    );

    pass("OWNER_POST_EDIT_COMMITTED");

    await assert.rejects(

      mutatePost(

        "lp-edit-post",
        a,
        versionA,

        {

          text: "Stale edit",

          expectedRevision: revisionBeforeEdit

        }

      ),

      { code: "CONTENT_REVISION_CONFLICT" }

    );

    pass("STALE_POST_REVISION_REJECTED");


    /* ======================================
       PRIVATE MESSAGE ATOMIC INBOX
    ====================================== */

    const messageInput = {

      actorUid: a,

      targetUid: b,

      authVersion: versionA,

      requestId: random(),

      text: "Synthetic private message",

      assertAuthorized: authorized

    };

    const sent = await contentWriter
      .sendPrivateMessage(messageInput);

    assert.equal(sent.committed, true);
    assert.equal(sent.replayed, false);

    const msgId = sent.message.id;

    async function messageCopies() {

      const result = await observer.query(`

        SELECT uid, payload

        FROM lsp_runtime.inbox_items

        WHERE uid = ANY($1::text[])

          AND payload->>'id' = $2

        ORDER BY uid

      `, [uids, msgId]);

      return result.rows;

    }

    let copies = await messageCopies();

    assert.equal(copies.length, 2);

    assert.ok(

      copies.every(row =>

        row.payload.from === a &&

        row.payload.to === b &&

        row.payload.text === messageInput.text

      )

    );

    pass("PRIVATE_MESSAGE_TWO_COPIES_COMMITTED");

    const replay = await contentWriter
      .sendPrivateMessage(messageInput);

    assert.equal(replay.replayed, true);

    assert.deepEqual(
      await messageCopies(),
      copies
    );

    pass("MESSAGE_REPLAY_NO_DUPLICATE");

    await assert.rejects(

      contentWriter.sendPrivateMessage({

        ...messageInput,

        text: "Conflicting payload"

      }),

      { code: "INBOX_REQUEST_CONFLICT" }

    );

    assert.deepEqual(
      await messageCopies(),
      copies
    );

    pass("MESSAGE_REQUEST_CONFLICT_ROLLED_BACK");

    const incoming =
      await contentReader.readIncomingMessage({

        uid: b,

        peer: a,

        authVersion: versionB,

        msgId

      });

    assert.equal(
      incoming.item.id,
      msgId
    );

    pass("AUTHORIZED_INCOMING_MESSAGE_READ");

    const seen = await contentWriter
      .controlMessage({

        actorUid: b,

        authVersion: versionB,

        peer: a,

        msgId,

        action: "seen_message",

        assertAuthorized: authorized

      });

    assert.equal(seen.committed, true);

    copies = await messageCopies();

    assert.equal(

      copies.find(row => row.uid === b)
        .payload.seen,

      true

    );

    pass("MESSAGE_SEEN_COMMITTED");

    const revoked = await contentWriter
      .controlMessage({

        actorUid: a,

        authVersion: versionA,

        peer: b,

        msgId,

        action: "revoke_message",

        assertAuthorized: authorized

      });

    assert.equal(revoked.committed, true);

    copies = await messageCopies();

    assert.equal(copies.length, 2);

    assert.ok(

      copies.every(
        row => row.payload.revoked === true
      )

    );

    pass("MESSAGE_REVOCATION_COMMITTED");


    /* ======================================
       BLOCK / UNBLOCK / REMOVE
    ====================================== */

    result = await relationship(
      a, b, "block", versionA
    );

    assert.equal(result.blockedByViewer, true);
    assert.equal(result.friends, false);
    assert.equal(result.canChat, false);

    pass("BLOCK_REMOVES_FRIENDSHIP");

    await assert.rejects(

      contentWriter.sendPrivateMessage({

        ...messageInput,

        requestId: random()

      }),

      { code: "INBOX_CHAT_PERMISSION_DENIED" }

    );

    pass("BLOCKED_PRIVATE_MESSAGE_ROLLED_BACK");

    result = await relationship(
      a, b, "unblock", versionA
    );

    assert.equal(result.blockedByViewer, false);
    assert.equal(result.friends, false);

    pass("UNBLOCK_COMMITTED");

    await relationship(
      a, b, "request", versionA
    );

    await relationship(
      b, a, "accept", versionB
    );

    result = await relationship(
      a, b, "remove", versionA
    );

    assert.equal(result.friends, false);

    pass("REMOVE_FRIENDSHIP_COMMITTED");


    /* ======================================
       LIFECYCLE LOCK / UNLOCK
    ====================================== */

    async function lifecycleState() {

      return lifecycle.readLifecycleState(b);

    }

    const beforeLock = await lifecycleState();

    assert.equal(beforeLock.blocked, false);

    const lifecycleInput = {

      uid: b,

      actorUid: a,

      blocked: true,

      reason: "Synthetic lifecycle test",

      expectedVersion: versionB,

      assertAuthorized: authorized

    };

    await assert.rejects(

      lifecycleWriter.setAccountBlock({

        ...lifecycleInput,

        assertAuthorized: denied

      }),

      { code: "LIFECYCLE_AUTHORIZATION_DENIED" }

    );

    assert.deepEqual(
      await lifecycleState(),
      beforeLock
    );

    pass("UNAUTHORIZED_LIFECYCLE_ROLLED_BACK");

    const lockResult = await lifecycleWriter
      .setAccountBlock(lifecycleInput);

    assert.equal(lockResult.ok, true);
    assert.equal(lockResult.blocked, true);
    assert.equal(lockResult.sessionsRevoked, true);

    let state = await lifecycleState();

    assert.equal(state.blocked, true);

    assert.notEqual(
      state.authVersion,
      versionB
    );

    versionB = state.authVersion;

    pass("ACCOUNT_LOCK_COMMIT_AND_VERSION_ROTATION");


    /* ======================================
       ACCOUNT CLOSURE SAFETY PREFLIGHT
    ====================================== */

    const preflight =
      await lifecycle.inspectClosure(b);

    assert.equal(preflight.exists, true);
    assert.equal(preflight.blocked, true);

    assert.equal(
      preflight.permanentClosureEnabled,
      false
    );

    assert.equal(
      preflight.financialDataModified,
      false
    );

    assert.equal(preflight.closureReady, false);

    await assert.rejects(

      closure.closeProductionAccount(),

      {

        code:
          "PRODUCTION_ACCOUNT_CLOSURE_NOT_READY"

      }

    );

    pass("PERMANENT_CLOSURE_REMAINS_DISABLED");

    const unlock = await lifecycleWriter
      .setAccountBlock({

        ...lifecycleInput,

        blocked: false,

        expectedVersion: versionB

      });

    assert.equal(unlock.ok, true);
    assert.equal(unlock.blocked, false);
    assert.equal(unlock.sessionsRevoked, true);

    state = await lifecycleState();

    assert.equal(state.blocked, false);

    assert.notEqual(
      state.authVersion,
      versionB
    );

    versionB = state.authVersion;

    pass("ACCOUNT_UNLOCK_COMMIT_AND_VERSION_ROTATION");


    /* ======================================
       DURABLE LIFECYCLE AUDIT
    ====================================== */

    const audit = fs.readFileSync(

      auditFile,

      "utf8"

    ).trim().split("\n").map(JSON.parse);

    assert.equal(audit.length, 4);

    for (let i = 0; i < audit.length; i += 2) {

      const pending = audit[i];

      const committed = audit[i + 1];

      assert.equal(pending.uid, b);

      assert.equal(pending.status, "pending");

      assert.equal(committed.status, "committed");

      assert.equal(

        pending.operationId,

        committed.operationId

      );

    }

    pass("LIFECYCLE_DURABLE_AUDIT_VERIFIED");


    /* ======================================
       DELETE POST AND PROTECTED DATA
    ====================================== */

    current = await contentReader.readPost(postId);

    const deleted = await mutatePost(

      "lp-delete",
      a,
      versionA,

      {

        expectedRevision: current.revision

      }

    );

    assert.equal(deleted, null);

    const storedPost = await observer.query(`

      SELECT deleted_at IS NOT NULL AS deleted

      FROM lsp_runtime.posts

      WHERE post_id = $1

    `, [postId]);

    assert.equal(storedPost.rowCount, 1);
    assert.equal(storedPost.rows[0].deleted, true);

    pass("POST_DELETE_COMMITTED");

    assert.deepEqual(

      await protectedAccounts(),

      protectedBefore

    );

    pass("PROFILE_AND_WALLET_UNCHANGED");

    const financial = await observer.query(`

      SELECT

        (
          SELECT count(*)::int
          FROM lsp_runtime.ledger
        ) AS ledger,

        (
          SELECT count(*)::int
          FROM lsp_runtime.operations
        ) AS operations,

        (
          SELECT count(*)::int
          FROM lsp_runtime.holds
        ) AS holds

    `);

    assert.deepEqual(financial.rows[0], {

      ledger: 0,
      operations: 0,
      holds: 0

    });

    pass("NO_FINANCIAL_SIDE_EFFECTS");

    assert.ok(commits > 0);
    assert.ok(rollbacks >= 3);

    pass("REAL_SQL_COMMIT_AND_ROLLBACK_VERIFIED");

    await socialWriter.close();
    await contentWriter.close();
    await lifecycleWriter.close();

  } finally {

    ready = false;

    if (writerConnected) {

      await writer.end();

    }

    if (observerConnected) {

      try {

        if (locked && seeded) {

          verifyMode();

          await verifyConnection(observer);

          await observer.query("BEGIN");

          try {

            await observer.query(
              "SET LOCAL synchronous_commit = on"
            );

            await observer.query(`

              DELETE FROM lsp_runtime.posts

              WHERE post_id = $1

                AND owner_uid = $2

            `, [postId, a]);

            const cleanup = [

              "lsp_runtime.inbox_items",

              "lsp_runtime.inbox_owners",

              "lsp_accounts.trusted_devices",

              "lsp_runtime.relationships",

              "lsp_runtime.wallets",

              "lsp_accounts.credentials",

              "lsp_accounts.profiles"

            ];

            for (const table of cleanup) {

              await observer.query(

                "DELETE FROM " + table +

                " WHERE uid = ANY($1::text[])",

                [uids]

              );

            }

            await assertEmpty(observer);

            const commit =
              await observer.query("COMMIT");

            assert.equal(
              commit.command,
              "COMMIT"
            );

          } catch (error) {

            await observer.query("ROLLBACK")
              .catch(() => {});

            throw error;

          }
          await assertEmpty(observer);

          pass("ALL_28_TABLES_EMPTY_AFTER_CLEANUP");


          /* Verify restored functions were
             never modified by the Lab. */

          await verifyOriginalSql(observer);

          pass("ALL_4_ORIGINAL_SQL_FUNCTIONS_UNCHANGED");


          /* Confirm temporary function cleanup
             after writer connection closed. */

          let remaining = -1;

          for (let attempt = 0; attempt < 20; attempt++) {

            const result = await observer.query(`

              SELECT count(*)::int AS total

              FROM pg_proc p

              JOIN pg_namespace n

                ON n.oid = p.pronamespace

              WHERE left(n.nspname, 8) = 'pg_temp_'

                AND p.proname = ANY($1::text[])

            `, [

              SQL_FUNCTIONS

                .filter(spec => spec.temporary)

                .map(spec => spec.temporary)

            ]);

            remaining = result.rows[0].total;

            if (remaining === 0) break;

            await new Promise(resolve =>

              setTimeout(resolve, 100)

            );

          }

          assert.equal(

            remaining,

            0,

            "TEMPORARY_SQL_FUNCTIONS_REMAIN"

          );

          pass("ALL_TEMPORARY_SQL_FUNCTIONS_REMOVED");

        }

      } finally {

        await observer.end();

      }

    }

    fs.rmSync(auditDir, {

      recursive: true,

      force: true

    });

  }

  console.log(

    "\n[SOCIAL LIFECYCLE REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      actualSocialWriterVerified: true,

      actualContentWriterVerified: true,

      actualLifecycleWriterVerified: true,

      relationshipCacheVerified: true,

      actualApplicationApiVerified: false,

      realSqlCommitCount: commits,

      realSqlRollbackCount: rollbacks,

      independentReadbackVerified: true,

      permanentClosureVerified: false,

      productionClosureEnabled: false,

      productionRestrictedRoleLoginVerified: false,

      savepointUsed: false,

      financialDataModified: false,

      remainingSyntheticAccounts: 0,

      productionCutover: false,

      status:
        "PASS_SOCIAL_CONTENT_LIFECYCLE_WRITER_INTEGRATION"

    }, null, 2)

  );

}

if (require.main === module) {

  main().catch(error => {

    process.exitCode = 1;

    console.error(

      "[SOCIAL LIFECYCLE LAB FAIL]",

      error.code || error.name,

      error.message

    );

    console.error(error.stack);

  });

}
