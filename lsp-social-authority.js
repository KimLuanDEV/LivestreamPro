"use strict";

/* ==========================================
   LIVESTREAM PRO SOCIAL AUTHORITY
   V21E.4

   POSTGRESQL RELATIONSHIP CACHE
   RESTRICTED TRANSACTION WRITER
========================================== */

const { Pool } = require("pg");
const { performance } = require("node:perf_hooks");

const db = require("./lsp-database");

const { readOnly } = require(
  "./lsp-runtime-read-integrity"
);

const VERSION = "V21E.4";

const HOST = "dpg-dc60omt6e07s73cdusbg-a";
const DATABASE = "livestreampro";
const ROLE = "lsp_social_writer_v1";

const MAX_ACCOUNTS = 5000;

const ACTIONS = Object.freeze([
  "request",
  "accept",
  "reject",
  "cancel",
  "remove",
  "block",
  "unblock"
]);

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
    uid.length >= 1 &&
    uid.length <= 128 &&
    uid.trim() === uid &&
    !/[\x00-\x1f\x7f]/.test(uid)
  );

}

function verifyTarget() {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(
    url.hostname === HOST &&
    url.pathname === "/" + DATABASE &&
    (!url.port || url.port === "5432"),
    "SOCIAL_UNSAFE_DATABASE_TARGET"
  );

}


/* ==========================================
   VALIDATE RELATIONSHIP ARRAYS
========================================== */

function validateMembers(uid, members) {

  ensure(
    Array.isArray(members) &&
    members.every(validUid) &&
    !members.includes(uid) &&
    new Set(members).size === members.length,
    "SOCIAL_INVALID_RELATIONSHIP_MEMBERS"
  );

  return Object.freeze([...members]);

}


/* ==========================================
   READ AUTHORITATIVE RELATIONSHIP SNAPSHOT

   Existing database pool.
   Read-only transaction.
========================================== */

async function readRelationshipSnapshot() {

  verifyTarget();

  return readOnly(
    db.getPool(),
    DATABASE,

    async client => {

      const result = await client.query(`

        SELECT

          uid,
          friends,
          incoming_requests,
          blocked_users,
          revision::text

        FROM lsp_runtime.relationships

        ORDER BY uid COLLATE "C"

        LIMIT $1

      `, [MAX_ACCOUNTS + 1]);

      ensure(
        result.rows.length <= MAX_ACCOUNTS,
        "SOCIAL_ACCOUNT_LIMIT_EXCEEDED"
      );

      const snapshot = new Map();

      for (const row of result.rows) {

        ensure(
          validUid(row.uid) &&
          !snapshot.has(row.uid),
          "SOCIAL_INVALID_ACCOUNT"
        );

        const revision = Number(row.revision);

        ensure(
          /^[0-9]+$/.test(row.revision) &&
          Number.isSafeInteger(revision) &&
          revision >= 0,
          "SOCIAL_INVALID_REVISION"
        );

        snapshot.set(
          row.uid,

          Object.freeze({

            uid: row.uid,

            friends: validateMembers(
              row.uid,
              row.friends
            ),

            friendRequests: validateMembers(
              row.uid,
              row.incoming_requests
            ),

            blockedUsers: validateMembers(
              row.uid,
              row.blocked_users
            ),

            revision

          })
        );

      }


      /* Verify relationship references */

      for (const account of snapshot.values()) {

        for (const target of [

          ...account.friends,

          ...account.friendRequests,

          ...account.blockedUsers

        ]) {

          ensure(
            snapshot.has(target),
            "SOCIAL_MISSING_RELATIONSHIP_TARGET"
          );

        }

        for (const friend of account.friends) {

          ensure(
            snapshot.get(friend)
              .friends.includes(account.uid),
            "SOCIAL_ASYMMETRIC_FRIENDSHIP"
          );

        }

      }

      return snapshot;

    }

  );

}


/* ==========================================
   RAM RELATIONSHIP PROVIDER

   TTL protection
   Single-flight loading
   Generation-based invalidation
   No JSON fallback
========================================== */

function createRelationshipProvider({

  ttlMs = 3000

} = {}) {

  ensure(
    Number.isSafeInteger(ttlMs) &&
    ttlMs >= 500 &&
    ttlMs <= 10000,
    "SOCIAL_INVALID_CACHE_TTL"
  );

  let snapshot = null;
  let loadedAt = 0;
  let generation = 0;
  let loading = null;
  let suspended = 0;

  const metrics = {

    sqlLoads: 0,

    cacheReads: 0,

    coalescedLoads: 0,

    invalidations: 0,

    failedLoads: 0

  };


  function invalidate() {

    generation++;

    snapshot = null;

    loadedAt = 0;

    metrics.invalidations++;

  }


  function isReady() {

    return (
      suspended === 0 &&
      snapshot !== null &&
      performance.now() - loadedAt < ttlMs
    );

  }


  async function refresh() {

    ensure(
      suspended === 0,
      "SOCIAL_CACHE_WRITE_IN_PROGRESS"
    );

    if (isReady()) {
      return snapshot.size;
    }

    if (
      loading &&
      loading.generation === generation
    ) {

      metrics.coalescedLoads++;

      return loading.promise;

    }

    const current = generation;

    const startedAt = performance.now();

    const entry = {

      generation: current,

      promise: null

    };

    entry.promise = (async () => {

      metrics.sqlLoads++;

      try {

        const next =
          await readRelationshipSnapshot();

        ensure(
          current === generation &&
          suspended === 0,
          "SOCIAL_SNAPSHOT_INVALIDATED"
        );

        ensure(
          performance.now() - startedAt < ttlMs,
          "SOCIAL_SNAPSHOT_TOO_OLD"
        );

        snapshot = next;

        loadedAt = startedAt;

        return next.size;

      } catch (error) {

        metrics.failedLoads++;

        throw error;

      } finally {

        if (loading === entry) {
          loading = null;
        }

      }

    })();

    loading = entry;

    return entry.promise;

  }


  /* ========================================
     SYNCHRONOUS RAM READ
  ======================================== */

  function get(uid) {

    ensure(
      validUid(uid),
      "SOCIAL_INVALID_UID"
    );

    ensure(
      isReady(),
      "SOCIAL_CACHE_UNAVAILABLE"
    );

    metrics.cacheReads++;

    return snapshot.get(uid) || null;

  }


  /* ========================================
     READ BOTH ACCOUNTS FROM ONE SNAPSHOT
  ======================================== */

  function getRelationship(viewerUid, targetUid) {

    const viewer = get(viewerUid);

    const target = get(targetUid);

    if (!viewer || !target) {
      return null;
    }

    const blockedByViewer =
      viewer.blockedUsers.includes(targetUid);

    const blockedByTarget =
      target.blockedUsers.includes(viewerUid);

    const friends =
      viewer.friends.includes(targetUid) &&
      target.friends.includes(viewerUid);

    const following =
      target.friendRequests.includes(viewerUid);

    const incomingRequest =
      viewer.friendRequests.includes(targetUid);

    return Object.freeze({

      friends,

      following,

      incomingRequest,

      blockedByViewer,

      blockedByTarget,

      canDiscover:

        !blockedByViewer &&
        !blockedByTarget &&
        (friends || following),

      canChat:

        !blockedByViewer &&
        !blockedByTarget &&
        friends

    });

  }


  /* ========================================
     SUSPEND CACHE DURING MUTATION
  ======================================== */

  function beginMutation() {

    suspended++;

    invalidate();

    let released = false;

    return function release() {

      if (released) return;

      released = true;

      invalidate();

      suspended--;

    };

  }


  function stats() {

    return {

      version: VERSION,

      ready: isReady(),

      accounts: snapshot?.size || 0,

      ttlMs,

      activeMutations: suspended,

      ...metrics

    };

  }


  return Object.freeze({

    refresh,

    get,

    getRelationship,

    invalidate,

    beginMutation,

    stats

  });

}


/* ==========================================
   RESTRICTED PRODUCTION SOCIAL WRITER
========================================== */

function createSocialWriter({

  provider,

  isRuntimeReady = () => false

} = {}) {

  ensure(
    provider &&
    typeof provider.beginMutation === "function" &&
    typeof provider.invalidate === "function" &&
    typeof isRuntimeReady === "function",
    "SOCIAL_INVALID_WRITER_CONFIGURATION"
  );

  let pool = null;
  let busy = false;
  let closing = false;


  /* ========================================
     AUTHORITY PROTECTION
  ======================================== */

  function assertAuthority() {

    const wallet = require(
      "./lsp-wallet-authority"
    ).status();

    ensure(

      !closing &&

      process.env.LSP_SOCIAL_SQL_ENABLED
        === "true" &&

      process.env.LSP_AUTH_SQL_ENABLED
        === "true" &&

      process.env.LSP_AUTH_SQL_WRITER_ENABLED
        === "true" &&

      ["8", "10"].includes(
        process.env.LSP_PG_REQUIRED_MANIFEST
      ) &&
       
      wallet.sqlAuthoritative === true &&

      wallet.runtimeWriterEnabled === true &&

      wallet.cutoverReady === true &&

      isRuntimeReady() === true,

      "SOCIAL_SQL_WRITER_DISABLED"

    );

  }


  /* ========================================
     LAZY RESTRICTED CONNECTION POOL
  ======================================== */

  function getPool() {

    if (pool) return pool;

    verifyTarget();

    const password =
      process.env.LSP_SOCIAL_WRITER_PASSWORD;

    ensure(
      typeof password === "string" &&
      /^[\x21-\x7e]{32,128}$/.test(password),
      "SOCIAL_INVALID_WRITER_PASSWORD"
    );

    const ssl = {
      rejectUnauthorized: true
    };

    if (process.env.LSP_PG_CA_PEM) {

      ssl.ca = process.env.LSP_PG_CA_PEM
        .replace(/\\n/g, "\n");

    }

    pool = new Pool({

      host: HOST,

      port: 5432,

      database: DATABASE,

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
        "LSP-Social-Runtime-Writer"

    });

    pool.on("error", () => {

      console.error(
        "[SOCIAL WRITER] IDLE_CONNECTION_ERROR"
      );

    });

    return pool;

  }


  /* ========================================
     ATOMIC RELATIONSHIP MUTATION
  ======================================== */

  async function mutate({

    actorUid,

    targetUid,

    action,

    expectedVersion,

    assertAuthorized

  }) {

    assertAuthority();

    ensure(

      validUid(actorUid) &&

      validUid(targetUid) &&

      actorUid !== targetUid &&

      ACTIONS.includes(action) &&

      typeof expectedVersion === "string" &&

      expectedVersion.length > 0 &&

      expectedVersion.length <= 256 &&

      typeof assertAuthorized === "function",

      "SOCIAL_INVALID_MUTATION"

    );

    ensure(
      assertAuthorized() === true,
      "SOCIAL_AUTHORIZATION_DENIED"
    );

    ensure(
      !busy,
      "SOCIAL_WRITE_BUSY"
    );

    busy = true;

    let releaseCache;

    let client;

    let transaction = false;

    let commitAttempted = false;

    let discard = false;

    try {

      releaseCache = provider.beginMutation();

      client = await getPool().connect();

      await client.query("BEGIN");

      transaction = true;

      await client.query(
        "SET LOCAL synchronous_commit = on"
      );


      /* Verify actual database and restricted role */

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

        row?.db === DATABASE &&

        row.username === ROLE &&

        row.fsync === "on" &&

        row.tls === true,

        "SOCIAL_UNSAFE_WRITER_CONNECTION"

      );


      /* Final authority check before SQL mutation */

      assertAuthority();

      ensure(
        assertAuthorized() === true,
        "SOCIAL_AUTHORIZATION_DENIED"
      );


      const result = await client.query(`

        SELECT lsp_runtime.mutate_relationship_v1(

          $1::text,

          $2::text,

          $3::text,

          $4::text

        ) AS result

      `, [

        actorUid,

        targetUid,

        action,

        expectedVersion

      ]);

      const outcome = result.rows[0]?.result;


      /* Validate SQL response */

      const expectedStatuses = {

        request: ["pending", "friends"],

        accept: ["friends"],

        reject: ["rejected"],

        cancel: ["cancelled"],

        remove: ["removed"],

        block: ["blocked"],

        unblock: ["unblocked"]

      };

      ensure(

        result.rowCount === 1 &&

        outcome?.ok === true &&

        outcome.actorUid === actorUid &&

        outcome.targetUid === targetUid &&

        typeof outcome.changed === "boolean" &&

        expectedStatuses[action]
          .includes(outcome.status) &&

        Number.isSafeInteger(
          outcome.actorRevision
        ) &&

        outcome.actorRevision >= 0 &&

        Number.isSafeInteger(
          outcome.targetRevision
        ) &&

        outcome.targetRevision >= 0,

        "SOCIAL_INVALID_SQL_RESULT"

      );


      /* Revalidate before committing */

      assertAuthority();

      ensure(
        assertAuthorized() === true,
        "SOCIAL_AUTHORIZATION_DENIED"
      );


      /* Confirm durable transaction */

      commitAttempted = true;

      const committed =
        await client.query("COMMIT");

      ensure(
        committed.command === "COMMIT",
        "SOCIAL_COMMIT_NOT_CONFIRMED"
      );

      transaction = false;

      return Object.freeze({

        ...outcome,

        committed: true

      });

    } catch (error) {

      if (commitAttempted) {

        discard = true;

        throw Object.assign(

          new Error("SOCIAL_COMMIT_OUTCOME_UNKNOWN"),

          {
            code: "SOCIAL_COMMIT_OUTCOME_UNKNOWN"
          }

        );

      }

      if (client && transaction) {

        try {

          await client.query("ROLLBACK");

        } catch {

          discard = true;

        }

      }

      if (

        error.code === "P0001" &&

        /^SOCIAL_[A-Z0-9_]+$/.test(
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

      try {

        client?.release(discard);

      } finally {

        releaseCache?.();

        busy = false;

      }

    }

  }


  function stats() {

    return {

      version: VERSION,

      poolCreated: pool !== null,

      activeMutations: busy ? 1 : 0

    };

  }


  async function close() {

    ensure(
      !busy,
      "SOCIAL_WRITE_IN_PROGRESS"
    );

    closing = true;

    provider.invalidate();

    if (pool) {

      await pool.end();

      pool = null;

    }

  }


  return Object.freeze({

    mutate,

    stats,

    close

  });

}


module.exports = Object.freeze({

  VERSION,

  readRelationshipSnapshot,

  createRelationshipProvider,

  createSocialWriter

});
