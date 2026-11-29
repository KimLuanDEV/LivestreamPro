/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0B

   POSTGRESQL FOUNDATION
   SECURE CONNECTION POOL
========================================== */

"use strict";

const { Pool } = require("pg");
const { performance } = require("node:perf_hooks");


/* ==========================================
   DATABASE CONFIGURATION
========================================== */

const VERSION = "V3.0B";

let pool = null;

let closing = null;

const metrics = {

  queries: 0,

  successful: 0,

  failed: 0,

  active: 0,

  peakActive: 0,

  totalMs: 0,

  maxMs: 0,

  idleErrors: 0

};


/* ==========================================
   SAFE DATABASE ERROR CODE
========================================== */

function safeError(error) {

  const code = String(

    error?.code || "DATABASE_ERROR"

  );

  return /^[A-Z0-9_]{1,64}$/.test(code)

    ? code

    : "DATABASE_ERROR";

}


/* ==========================================
   VALIDATE CONNECTION SETTINGS
========================================== */

function getConfig() {

  const connectionString = String(

    process.env.LSP_DATABASE_URL || ""

  ).trim();

  if (!connectionString) {

    throw new Error(
      "LSP_DATABASE_URL_MISSING"
    );

  }

  let url;

  try {

    url = new URL(connectionString);

  } catch {

    throw new Error(
      "INVALID_DATABASE_URL"
    );

  }

  if (

    !["postgres:", "postgresql:"]
      .includes(url.protocol) ||

    !url.hostname ||

    !url.username ||

    !url.password ||

    url.pathname.length < 2 ||

    url.search ||

    url.hash

  ) {

    throw new Error(
      "INVALID_DATABASE_CONFIG"
    );

  }


  /* RENDER INTERNAL HOST ONLY */

  if (!/^dpg-[a-z0-9-]+$/i.test(
    url.hostname
  )) {

    throw new Error(
      "RENDER_INTERNAL_DATABASE_REQUIRED"
    );

  }


  /* CONNECTION LIMIT */

  const max = Number(

    process.env.LSP_DB_POOL_MAX || 5

  );

  if (

    !Number.isInteger(max) ||

    max < 1 ||

    max > 20

  ) {

    throw new Error(
      "INVALID_DATABASE_POOL_SIZE"
    );

  }


  return {

    connectionString,

    max,

    min: 0,

    idleTimeoutMillis: 30000,

    connectionTimeoutMillis: 5000,

    statement_timeout: 5000,

    lock_timeout: 3000,

    idle_in_transaction_session_timeout:
      10000,

    keepAlive: true,

    application_name:
      "LivestreamPro-V3",

    /*
      Render internal TLS uses
      self-signed certificates.

      Private internal hostname only.
    */

    ssl: {

      rejectUnauthorized: false

    }

  };

}


/* ==========================================
   CREATE SINGLE CONNECTION POOL
========================================== */

function getPool() {

  if (closing) {

    throw new Error(
      "DATABASE_POOL_CLOSING"
    );

  }

  if (pool) return pool;

  pool = new Pool(
    getConfig()
  );


  /* HANDLE IDLE CONNECTION ERRORS */

  pool.on("error", error => {

    metrics.idleErrors++;

    console.error(

      "[LSP DATABASE]",

      "IDLE_CONNECTION_ERROR",

      safeError(error)

    );

  });

  return pool;

}


/* ==========================================
   ASYNC DATABASE QUERY
========================================== */

async function query(text, params = []) {

  if (

    typeof text !== "string" ||

    !text.trim() ||

    !Array.isArray(params)

  ) {

    throw new Error(
      "INVALID_DATABASE_QUERY"
    );

  }

  const db = getPool();

  const start = performance.now();

  metrics.queries++;

  metrics.active++;

  metrics.peakActive = Math.max(

    metrics.peakActive,

    metrics.active

  );

  try {

    const result = await db.query(

      text,

      params

    );

    metrics.successful++;

    return result;

  } catch (error) {

    metrics.failed++;

    throw error;

  } finally {

    const elapsed =
      performance.now() - start;

    metrics.active--;

    metrics.totalMs += elapsed;

    metrics.maxMs = Math.max(

      metrics.maxMs,

      elapsed

    );

  }

}


/* ==========================================
   DATABASE HEALTH CHECK
========================================== */

async function healthCheck() {

  const start = performance.now();

  const result = await query(`

    SELECT

      1 AS healthy,

      current_setting(
        'server_version'
      ) AS version,

      COALESCE(

        (
          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()
        ),

        false

      ) AS encrypted

  `);

  const row = result.rows[0];

  if (row?.healthy !== 1) {

    throw new Error(
      "DATABASE_HEALTH_CHECK_FAILED"
    );

  }

  if (row.encrypted !== true) {

    throw new Error(
      "DATABASE_TLS_REQUIRED"
    );

  }

  return {

    ok: true,

    engine: VERSION,

    postgresVersion: row.version,

    encrypted: row.encrypted,

    latencyMs: Number(

      (
        performance.now() - start
      ).toFixed(3)

    )

  };

}


/* ==========================================
   DATABASE PERFORMANCE STATISTICS
========================================== */

function stats() {

  const completed =

    metrics.successful +

    metrics.failed;

  return {

    version: VERSION,

    pool: {

      total: pool?.totalCount || 0,

      idle: pool?.idleCount || 0,

      waiting: pool?.waitingCount || 0

    },

    queries: metrics.queries,

    successful: metrics.successful,

    failed: metrics.failed,

    active: metrics.active,

    peakActive: metrics.peakActive,

    idleErrors: metrics.idleErrors,

    avgMs: completed

      ? Number(

          (
            metrics.totalMs / completed
          ).toFixed(3)

        )

      : 0,

    maxMs: Number(

      metrics.maxMs.toFixed(3)

    )

  };

}


/* ==========================================
   GRACEFUL DATABASE SHUTDOWN
========================================== */

async function close() {

  if (closing) {

    return closing;

  }

  if (!pool) return;

  const current = pool;

  closing = current.end().finally(() => {

    pool = null;

    closing = null;

  });

  return closing;

}


/* ==========================================
   MODULE EXPORT
========================================== */

module.exports = {

  VERSION,

  getPool,

  query,

  healthCheck,

  stats,

  close

};