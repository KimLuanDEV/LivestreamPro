"use strict";

/* ==========================================
   LIVESTREAM PRO ACCOUNT LIFECYCLE

   V3.0I.4C.3G.4D.10B.21D.5

   SQL CLOSURE PREFLIGHT
   RESTRICTED LIFECYCLE INSTALLATION
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const crypto = require("node:crypto");
const { Pool } = require("pg");

const db = require("./lsp-database");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21D.5";

const ROLE =
  "lsp_account_lifecycle_v1";

const FUNCTION =
  "lsp_accounts.set_account_block_v1" +
  "(text,boolean,text,text)";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   ACCOUNT CLOSURE SQL PREFLIGHT

   READ ONLY

   Never authorizes permanent deletion.
========================================== */

async function inspectClosure(uid) {

  ensure(

    typeof uid === "string" &&

    uid.length > 0 &&

    uid.length <= 128,

    "LIFECYCLE_INVALID_UID"

  );


  const result = await db.query(`

    SELECT

      p.uid,

      c.authorization_data->'account'
        AS account_auth,

      c.authorization_data->'profile'
        AS profile_auth,

      w.uid IS NOT NULL
        AS wallet_exists,

      w.coins = 0
        AS coins_clear,

      w.coin_received = 0
        AS withdrawal_clear,


      EXISTS (

        SELECT 1

        FROM lsp_runtime.holds h

        WHERE h.uid = p.uid

          AND h.status NOT IN (

            'finalized',

            'released'

          )

      ) AS unresolved_holds,


/* SPIRIT BEAST SQL LIFECYCLE V21F.9D */

COALESCE(

  (
    SELECT o.receipt->'pets'

    FROM lsp_runtime.operations o

    WHERE o.actor_scope = 'spirit:user:' || p.uid

      AND o.operation_type IN (

        'spirit.runtime.buy',
        'spirit.runtime.care',
        'spirit.runtime.release',
        'spirit.runtime.tick'

      )

    ORDER BY
      (o.receipt->>'spiritRevision')::bigint DESC

    LIMIT 1
  ),

  (
    SELECT o.receipt->'spiritBeasts'

    FROM lsp_runtime.operations o

    WHERE o.actor_scope = 'archive:spirit:' || p.uid

      AND o.operation_type = 'legacy.spirit.archive'

      AND o.request_id = 'spirit-snapshot-v1'
  ),

  '[]'::jsonb

) AS spirit_beasts,

      EXISTS (

        SELECT 1

        FROM lsp_runtime.ledger l

        WHERE l.uid = p.uid

      ) AS ledger_history,


      EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(

          sha256(
            convert_to(p.uid, 'UTF8')
          ),

          'hex'

        )

      ) AS tombstone_exists


    FROM lsp_accounts.profiles p

    LEFT JOIN lsp_accounts.credentials c
      ON c.uid = p.uid

    LEFT JOIN lsp_runtime.wallets w
      ON w.uid = p.uid

    WHERE p.uid = $1

  `, [uid]);


  if (!result.rowCount) {

    return {

      uid,

      exists: false,

      closureReady: false,

      blockers: [
        "ACCOUNT_NOT_FOUND"
      ]

    };

  }


  const row = result.rows[0];

  const blockers = [];



/* SPIRIT ACCOUNT CLOSURE PROTECTION */

if (!Array.isArray(row.spirit_beasts)) {

  blockers.push(
    "INVALID_SPIRIT_HABITAT"
  );

} else if (row.spirit_beasts.length > 0) {

  blockers.push(
    "SPIRIT_HABITAT_NOT_EMPTY"
  );

}

  /* ========================================
     PROTECTED ACCOUNT
  ======================================== */

  function ordinaryRole(value) {

    if (!value ||
        typeof value !== "object" ||
        Array.isArray(value)) {

      return false;

    }

    if (

      Object.hasOwn(value, "role") &&

      value.role !== "user"

    ) {

      return false;

    }

    if (

      Object.hasOwn(value, "roles") &&

      (

        !Array.isArray(value.roles) ||

        value.roles.some(role =>
          role !== "user"
        )

      )

    ) {

      return false;

    }

    return true;

  }


  if (

    !ordinaryRole(row.account_auth) ||

    !ordinaryRole(row.profile_auth)

  ) {

    blockers.push(
      "PROTECTED_OR_INVALID_ACCOUNT"
    );

  }


  if (

    row.profile_auth?.accountBlocked

      !== true

  ) {

    blockers.push(
      "ACCOUNT_MUST_BE_LOCKED"
    );

  }


  if (!row.wallet_exists) {

    blockers.push(
      "WALLET_MISSING"
    );

  }


  if (row.coins_clear !== true) {

    blockers.push(
      "COINS_NOT_ZERO"
    );

  }


  if (row.withdrawal_clear !== true) {

    blockers.push(
      "WITHDRAWAL_BALANCE_NOT_ZERO"
    );

  }


  if (row.unresolved_holds) {

    blockers.push(
      "UNRESOLVED_WALLET_HOLDS"
    );

  }


  if (row.tombstone_exists) {

    blockers.push(
      "TOMBSTONE_CONFLICT"
    );

  }


  /* ========================================
     FINAL CLOSURE IS INTENTIONALLY DISABLED
  ======================================== */

  return Object.freeze({

    uid,

    exists: true,

    blocked:

      row.profile_auth?.accountBlocked
        === true,

    sqlPreflightPassed:
      blockers.length === 0,

    hasLedgerHistory:
      row.ledger_history === true,

    blockers,

    closureReady: false,

    permanentClosureEnabled: false,

    requiresExternalReconciliation: true,

    financialDataModified: false,

    spiritBeasts: Array.isArray(row.spirit_beasts)

  ? row.spirit_beasts.length

  : null,
  

  });

}


/* ==========================================
   PRODUCTION INSTALLATION
   DDL ONLY
========================================== */

async function install() {

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(
    authority.jsonAuthoritative,
    true
  );

  assert.equal(
    authority.runtimeWriterEnabled,
    false
  );


  for (const key of [

    "LSP_PROFILE_SQL_READ_ENABLED",

    "LSP_PROFILE_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",

    "LSP_AUTH_SQL_ENABLED",

    "LSP_AUTH_SQL_WRITER_ENABLED",

    "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED"

  ]) {

    assert.notEqual(
      process.env[key],
      "true"
    );

  }


  const guard = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {
      signal: AbortSignal.timeout(5000)
    }

  );

  assert.equal(guard.ok, true);

  assert.equal(

    (await guard.json()).mode,

    "WALLET_MIGRATION_EXCLUSIVE"

  );

  pass("MAINTENANCE_GUARD");


  /* ========================================
     DATABASE TARGET
  ======================================== */

  const target = new URL(

    process.env.LSP_DATABASE_URL

  );

  assert.equal(

    target.hostname,

    "dpg-dc60omt6e07s73cdusbg-a"

  );

  assert.equal(

    decodeURIComponent(
      target.pathname.slice(1)
    ),

    "livestreampro"

  );

  assert.ok(

    !target.port ||

    target.port === "5432"

  );


  const client =
    await db.getPool().connect();

  let discard = false;

  let commitAttempted = false;

  try {

    await client.query("BEGIN");

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );


    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    assert.deepEqual(

      identity.rows[0],

      {

        db: "livestreampro",

        fsync: "on",

        tls: true

      }

    );

    pass("PRODUCTION_DATABASE_TARGET");


    /* ======================================
       MIGRATION AND BACKUP LOCKS
    ====================================== */

    for (const id of [303001, 303007]) {

      const result = await client.query(`

        SELECT pg_try_advisory_xact_lock(

          $1::bigint

        ) AS locked

      `, [id]);

      assert.equal(

        result.rows[0].locked,

        true

      );

    }


    /* ======================================
       DUPLICATE INSTALL PROTECTION
    ====================================== */

    const existing = await client.query(`

      SELECT

        EXISTS (

          SELECT 1

          FROM pg_roles

          WHERE rolname = $1

        ) AS role_exists,

        to_regprocedure($2)
          IS NOT NULL AS function_exists

    `, [ROLE, FUNCTION]);

    assert.equal(
      existing.rows[0].role_exists,
      false
    );

    assert.equal(
      existing.rows[0].function_exists,
      false
    );


    /* ======================================
       INSTALL DDL
    ====================================== */

    await client.query(

      fs.readFileSync(

        path.join(

          __dirname,

          "lsp-account-lifecycle.sql"

        ),

        "utf8"

      )

    );

    pass("LIFECYCLE_FUNCTION_INSTALLED");


    /* ======================================
       ROLE RESTRICTIONS
    ====================================== */

    const role = await client.query(`

      SELECT

        rolcanlogin,

        rolsuper,

        rolcreatedb,

        rolcreaterole,

        rolinherit,

        rolreplication,

        rolbypassrls

      FROM pg_roles

      WHERE rolname = $1

    `, [ROLE]);

    assert.equal(role.rowCount, 1);

    assert.ok(

      Object.values(role.rows[0])
        .every(value => value === false)

    );


    const membership = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM pg_auth_members m

      JOIN pg_roles r

        ON r.oid = m.member

      WHERE r.rolname = $1

    `, [ROLE]);

    assert.equal(

      membership.rows[0].total,

      0

    );

    pass("RESTRICTED_LIFECYCLE_ROLE");


    /* ======================================
       DENY DIRECT PROJECT TABLE ACCESS
    ====================================== */

    const tables = await client.query(`

      SELECT c.oid

      FROM pg_class c

      JOIN pg_namespace n

        ON n.oid = c.relnamespace

      WHERE left(n.nspname, 4) = 'lsp_'

        AND c.relkind IN (
          'r', 'p', 'v', 'm', 'f'
        )

        AND (

          has_table_privilege(

            $1,

            c.oid,

            'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'

          )

          OR has_any_column_privilege(

            $1,

            c.oid,

            'SELECT,INSERT,UPDATE,REFERENCES'

          )

        )

    `, [ROLE]);

    assert.equal(tables.rowCount, 0);

    pass("DIRECT_PROJECT_TABLE_ACCESS_DENIED");


    /* ======================================
       FUNCTION PRIVILEGE ISOLATION
    ====================================== */

    const functions = await client.query(`

      SELECT

        p.oid = to_regprocedure($2)
          AS expected

      FROM pg_proc p

      JOIN pg_namespace n

        ON n.oid = p.pronamespace

      WHERE left(n.nspname, 4) = 'lsp_'

        AND has_schema_privilege(

          $1, n.oid, 'USAGE'

        )

        AND has_function_privilege(

          $1, p.oid, 'EXECUTE'

        )

    `, [ROLE, FUNCTION]);

    assert.equal(functions.rowCount, 1);

    assert.equal(

      functions.rows[0].expected,

      true

    );


    const publicAccess =

      await client.query(`

        SELECT EXISTS (

          SELECT 1

          FROM pg_proc p

          CROSS JOIN LATERAL aclexplode(

            COALESCE(

              p.proacl,

              acldefault('f', p.proowner)

            )

          ) acl

          WHERE p.oid = to_regprocedure($1)

            AND acl.grantee = 0

            AND acl.privilege_type = 'EXECUTE'

        ) AS allowed

      `, [FUNCTION]);

    assert.equal(

      publicAccess.rows[0].allowed,

      false

    );

    pass("LIFECYCLE_FUNCTION_PRIVILEGE_ISOLATED");


    const schemas = await client.query(`

      SELECT oid

      FROM pg_namespace

      WHERE left(nspname, 4) = 'lsp_'

        AND has_schema_privilege(

          $1, oid, 'CREATE'

        )

    `, [ROLE]);

    assert.equal(schemas.rowCount, 0);

    pass("PROJECT_SCHEMA_CREATE_DENIED");


    commitAttempted = true;

    const committed =
      await client.query("COMMIT");

    assert.equal(

      committed.command,

      "COMMIT"

    );

    pass("LIFECYCLE_DDL_COMMITTED");


    console.log(JSON.stringify({

      version: VERSION,

      lifecycleFunctionInstalled: true,

      writerLoginEnabled: false,

      directTableAccess: false,

      additionalTables: 0,

      accountsLocked: 0,

      accountsUnlocked: 0,

      accountsDeleted: 0,

      tombstonesModified: 0,

      walletModified: false,

      productionLifecycleEnabled: false,

      permanentClosureEnabled: false,

      status:
        "PASS_ACCOUNT_LIFECYCLE_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      discard = true;

      throw Object.assign(

        new Error(
          "LIFECYCLE_DDL_COMMIT_UNKNOWN"
        ),

        {

          code:
            "LIFECYCLE_DDL_COMMIT_UNKNOWN"

        }

      );

    }

    try {

      await client.query("ROLLBACK");

    } catch {

      discard = true;

    }

    throw error;

  } finally {

    client.release(discard);

  }

}


/* ==========================================
   EXPORT
========================================== */


/* ==========================================
   ACCOUNT LIFECYCLE RUNTIME V21D.7D
========================================== */

function validateLifecycleUid(uid) {
  ensure(
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    uid.trim() === uid &&
    !/[\x00-\x1f\x7f]/.test(uid),
    "LIFECYCLE_INVALID_UID"
  );
}


/* ==========================================
   READ CURRENT ACCOUNT LIFECYCLE STATE
========================================== */

async function readLifecycleState(uid) {

  validateLifecycleUid(uid);

  const result = await db.query(`
    SELECT
      c.uid,

      COALESCE(
        NULLIF(c.credential_data->>'authVersion', ''),
        'legacy'
      ) AS auth_version,

      c.authorization_data->'account'->>'role'
        AS role,

      COALESCE(
        c.authorization_data->'profile'->'accountBlocked',
        'false'::jsonb
      ) AS blocked

    FROM lsp_accounts.credentials c

    JOIN lsp_accounts.profiles p
      ON p.uid = c.uid

    WHERE c.uid = $1

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = c.uid
      )

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_deletion_stage.tombstones t
        WHERE t.uid_hash = encode(
          sha256(convert_to(c.uid, 'UTF8')),
          'hex'
        )
      )

  `, [uid]);

  if (!result.rowCount) return null;

  ensure(
    result.rowCount === 1,
    "LIFECYCLE_DUPLICATE_ACCOUNT"
  );

  const row = result.rows[0];

  ensure(
    typeof row.blocked === "boolean" &&
    typeof row.auth_version === "string" &&
    row.auth_version.length > 0 &&
    row.auth_version.length <= 256,
    "LIFECYCLE_INVALID_ACCOUNT_STATE"
  );

  return Object.freeze({
    uid: row.uid,
    role: row.role || "user",
    blocked: row.blocked,
    authVersion: row.auth_version
  });

}


/* ==========================================
   DURABLE ADMIN AUDIT JOURNAL

   Separate from users.json.
   No credential hashes or trusted tokens.
========================================== */

const LIFECYCLE_AUDIT_FILE =
  "/opt/render/project/data/account-lifecycle-audit.jsonl";

function appendLifecycleAudit(event) {

  const fd = fs.openSync(
    LIFECYCLE_AUDIT_FILE,

    fs.constants.O_WRONLY |
    fs.constants.O_CREAT |
    fs.constants.O_APPEND |
    (fs.constants.O_NOFOLLOW || 0),

    0o600
  );

  try {

    const stat = fs.fstatSync(fd);

    ensure(
      stat.isFile() &&
      (stat.mode & 0o077) === 0,
      "LIFECYCLE_UNSAFE_AUDIT_FILE"
    );

    fs.writeFileSync(
      fd,
      JSON.stringify({
        ...event,
        ts: Date.now()
      }) + "\n",
      "utf8"
    );

    fs.fsyncSync(fd);

  } finally {
    fs.closeSync(fd);
  }

  const directory = fs.openSync(
    path.dirname(LIFECYCLE_AUDIT_FILE),
    "r"
  );

  try {
    fs.fsyncSync(directory);
  } finally {
    fs.closeSync(directory);
  }

}


/* ==========================================
   RESTRICTED LIFECYCLE WRITER
========================================== */

function createLifecycleWriter() {

  let pool = null;

  const pending = new Set();

  function assertAuthority() {

    const wallet =
      require("./lsp-wallet-authority").status();

    ensure(
      process.env.LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED === "true" &&
      process.env.LSP_AUTH_SQL_ENABLED === "true" &&
      process.env.LSP_AUTH_SQL_WRITER_ENABLED === "true" &&
            ["7", "10"].includes(
        process.env.LSP_PG_REQUIRED_MANIFEST
      ) &&
      wallet.sqlAuthoritative === true &&
      wallet.runtimeWriterEnabled === true &&
      wallet.cutoverReady === true,
      "ACCOUNT_LIFECYCLE_SQL_DISABLED"
    );

  }


  function getPool() {

    if (pool) return pool;

    const url = new URL(
      process.env.LSP_DATABASE_URL
    );

    ensure(
      url.hostname === "dpg-dc60omt6e07s73cdusbg-a" &&
      url.pathname === "/livestreampro" &&
      (!url.port || url.port === "5432"),
      "UNSAFE_LIFECYCLE_DATABASE_TARGET"
    );

    const password =
      process.env.LSP_ACCOUNT_LIFECYCLE_PASSWORD;

    ensure(
      typeof password === "string" &&
      /^[\x21-\x7e]{32,128}$/.test(password),
      "INVALID_LIFECYCLE_WRITER_PASSWORD"
    );

    const ssl = {
      rejectUnauthorized: true
    };

    if (process.env.LSP_PG_CA_PEM) {
      ssl.ca = process.env.LSP_PG_CA_PEM
        .replace(/\\n/g, "\n");
    }

    pool = new Pool({
      host: url.hostname,
      port: 5432,
      database: "livestreampro",
      user: ROLE,
      password,
      ssl,

      max: 2,

      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 10000,
      statement_timeout: 5000,
      lock_timeout: 3000,
      idle_in_transaction_session_timeout: 10000,

      application_name:
        "LSP-Account-Lifecycle-Writer"
    });

    pool.on("error", () => {
      console.error(
        "[ACCOUNT LIFECYCLE] IDLE_CONNECTION_ERROR"
      );
    });

    return pool;

  }


  /* ========================================
     ATOMIC ACCOUNT LOCK / UNLOCK
  ======================================== */

  async function setAccountBlock({
    uid,
    actorUid,
    blocked,
    reason = "",
    expectedVersion,
    assertAuthorized
  }) {

    assertAuthority();

    validateLifecycleUid(uid);
    validateLifecycleUid(actorUid);

    ensure(
      uid !== actorUid &&
      typeof blocked === "boolean" &&
      typeof reason === "string" &&
      reason.length <= 500 &&
      typeof expectedVersion === "string" &&
      expectedVersion.length > 0 &&
      expectedVersion.length <= 256 &&
      typeof assertAuthorized === "function",
      "LIFECYCLE_INVALID_REQUEST"
    );

    ensure(
      !pending.has(uid),
      "LIFECYCLE_UPDATE_BUSY"
    );

    pending.add(uid);

    const operationId = crypto.randomUUID();

    const newVersion = crypto
      .randomBytes(32)
      .toString("hex");

    const audit = {
      operationId,
      uid,
      by: actorUid,
      action: blocked ? "lock" : "unlock",
      reason
    };

    let client;
    let discard = false;
    let commitAttempted = false;
    let intentRecorded = false;

    try {

      client = await getPool().connect();

      await client.query("BEGIN");

      await client.query(
        "SET LOCAL synchronous_commit = on"
      );

      const identity = await client.query(`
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

      const row = identity.rows[0];

      ensure(
        row.db === "livestreampro" &&
        row.username === ROLE &&
        row.fsync === "on" &&
        row.tls === true,
        "UNSAFE_LIFECYCLE_CONNECTION"
      );

      assertAuthority();

      ensure(
        assertAuthorized() === true,
        "LIFECYCLE_AUTHORIZATION_DENIED"
      );


      /* Persist admin intent before SQL mutation */

      appendLifecycleAudit({
        ...audit,
        status: "pending"
      });

      intentRecorded = true;


      const result = await client.query(`
        SELECT lsp_accounts.set_account_block_v1(
          $1::text,
          $2::boolean,
          $3::text,
          $4::text
        ) AS result
      `, [
        uid,
        blocked,
        expectedVersion,
        newVersion
      ]);

      const outcome = result.rows[0]?.result;

      ensure(
        result.rowCount === 1 &&
        outcome?.ok === true &&
        outcome.uid === uid &&
        outcome.blocked === blocked &&
        typeof outcome.changed === "boolean",
        "INVALID_LIFECYCLE_RESULT"
      );

      if (outcome.changed) {

        ensure(
          outcome.authVersion === newVersion &&
          outcome.sessionsRevoked === true,
          "LIFECYCLE_REVOCATION_NOT_CONFIRMED"
        );

      } else {

        ensure(
          outcome.authVersion === expectedVersion,
          "LIFECYCLE_VERSION_MISMATCH"
        );

      }

      commitAttempted = true;

      const committed = await client.query("COMMIT");

      ensure(
        committed.command === "COMMIT",
        "LIFECYCLE_COMMIT_NOT_CONFIRMED"
      );


      /* Record confirmed result */

      appendLifecycleAudit({
        ...audit,
        status: "committed",
        changed: outcome.changed,
        blocked: outcome.blocked
      });

      return Object.freeze({
        ...outcome,
        operationId
      });

    } catch (error) {

      if (commitAttempted) {

        discard = true;

        try {
          appendLifecycleAudit({
            ...audit,
            status: "unknown"
          });
        } catch {}

        throw Object.assign(
          new Error("LIFECYCLE_COMMIT_OUTCOME_UNKNOWN"),
          {
            code: "LIFECYCLE_COMMIT_OUTCOME_UNKNOWN",
            operationId
          }
        );

      }

      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch {
          discard = true;
        }
      }

      if (intentRecorded) {
        try {
          appendLifecycleAudit({
            ...audit,
            status: "aborted"
          });
        } catch {}
      }

      if (
        error.code === "P0001" &&
        /^LIFECYCLE_[A-Z0-9_]+$/.test(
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

      client?.release(discard);

      pending.delete(uid);

    }

  }


  function stats() {
    return {
      poolCreated: pool !== null,
      activeUpdates: pending.size
    };
  }


  async function close() {

    if (!pool) return;

    await pool.end();

    pool = null;

  }


  return Object.freeze({
    setAccountBlock,
    stats,
    close
  });

}



module.exports = Object.freeze({

  VERSION,

  inspectClosure,

  readLifecycleState,

  createLifecycleWriter

});

/* ==========================================
   INSTALL COMMAND
========================================== */

if (require.main === module) {

  if (process.argv[2] !== "--install") {

    console.error(

      "Usage: node lsp-account-lifecycle.js --install"

    );

    process.exitCode = 1;

  } else {

    install()

      .catch(error => {

        process.exitCode = 1;

        console.error(

          "[ACCOUNT LIFECYCLE] FAILED",

          error.code || error.name

        );

      })

      .finally(async () => {

        await db.close();

      });

  }

}

