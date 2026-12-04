
"use strict";

/* ==========================================
   LIVESTREAM PRO STORAGE ENGINE V1.0A
   PRODUCTION STORAGE PERFORMANCE AUDIT
========================================== */

const fs = require("node:fs");

const {
  performance,
  monitorEventLoopDelay,
  createHistogram
} = require("node:perf_hooks");

const enabled =
  process.env.LSP_STORAGE_AUDIT_ENABLED === "true";

const round = n => Math.round(n * 100) / 100;

const ms = n => round(n / 1e6);


/* ==========================================
   METRIC STORAGE
========================================== */

function newStats() {
  return {
    calls: 0,
    errors: 0,
    totalMs: 0,
    hist: createHistogram(),
    sites: new Map()
  };
}

let stats = enabled
  ? {
      read: newStats(),
      write: newStats()
    }
  : null;

let started = false;


/* ==========================================
   MEASURE STORAGE OPERATION
========================================== */

function measure(type, fn, ...args) {

  if (!enabled) {
    return fn(...args);
  }

  const start = performance.now();

  let failed = true;

  try {

    const result = fn(...args);

    failed = false;

    return result;

  } finally {

    try {

      const elapsed = performance.now() - start;

      const s = stats[type];

      s.calls++;

      if (failed) {
        s.errors++;
      }

      s.totalMs += elapsed;

      s.hist.record(
        Math.max(
          1,
          Math.round(elapsed * 1e6)
        )
      );

      // Sample approximately 12.5% of calls
      // Avoid capturing stack on every operation.

      if (
        s.calls === 1 ||
        Math.random() < 0.125
      ) {

        const trace = {};

        Error.captureStackTrace(trace, measure);

        const frame =
          String(trace.stack).split("\n")[2] || "";

        const match =
          frame.match(/server\.js:(\d+):\d+/);

        let key = match
          ? `server.js:${match[1]}`
          : "other";

        if (
          !s.sites.has(key) &&
          s.sites.size >= 128
        ) {
          key = "other";
        }

        s.sites.set(
          key,
          (s.sites.get(key) || 0) + 1
        );

      }

    } catch {

      // Telemetry must never change storage behavior.

    }

  }

}


/* ==========================================
   METRIC SUMMARY
========================================== */

function summarize(s, seconds) {

  return {

    calls: s.calls,

    errors: s.errors,

    perSec: round(s.calls / seconds),

    avgMs: s.calls
      ? round(s.totalMs / s.calls)
      : null,

    p95Ms: s.hist.count
      ? ms(s.hist.percentile(95))
      : null,

    p99Ms: s.hist.count
      ? ms(s.hist.percentile(99))
      : null,

    maxMs: s.hist.count
      ? ms(s.hist.max)
      : null,

    totalMs: round(s.totalMs),

    topSampledSites: [...s.sites.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)

  };

}


/* ==========================================
   START PRODUCTION AUDIT
========================================== */

function start(file, intervalMs = 60000) {

  if (!enabled || started) return;

  const lag = monitorEventLoopDelay({
    resolution: 20
  });

  lag.enable();

  started = true;

  stats = {
    read: newStats(),
    write: newStats()
  };

  let last = performance.now();

  let cpu = process.cpuUsage();

  let elu = performance.eventLoopUtilization();

  let busy = false;

  setInterval(async () => {

    if (busy) return;

    busy = true;

    try {

      const now = performance.now();

      const seconds = Math.max(
        0.001,
        (now - last) / 1000
      );

      const currentCpu = process.cpuUsage();

      const currentElu =
        performance.eventLoopUtilization();

      const memory = process.memoryUsage();

      const report = {

        windowSec: round(seconds),

        read: summarize(stats.read, seconds),

        write: summarize(stats.write, seconds),

        eventLoop: {

          p95Ms: lag.count
            ? ms(lag.percentile(95))
            : null,

          maxMs: lag.count
            ? ms(lag.max)
            : null,

          utilizationPct: round(
            performance.eventLoopUtilization(
              currentElu,
              elu
            ).utilization * 100
          )

        },

        cpuPct: round(
          (
            (currentCpu.user - cpu.user) +
            (currentCpu.system - cpu.system)
          ) / (seconds * 10000)
        ),

        rssMiB: round(
          memory.rss / 1048576
        ),

        heapMiB: round(
          memory.heapUsed / 1048576
        )

      };

      // Reset metrics for the next window.

      stats = {
        read: newStats(),
        write: newStats()
      };

      lag.reset();

      last = now;
      cpu = currentCpu;
      elu = currentElu;

      // Read file metadata asynchronously.
      // Do not read users.json again.

      report.usersBytes =
        await fs.promises.stat(file)
          .then(
            s => s.size,
            () => null
          );

      console.log(
        "[LSP STORAGE AUDIT]",
        JSON.stringify(report)
      );

    } catch {

      console.warn(
        "[LSP STORAGE AUDIT] Report failed"
      );

    } finally {

      busy = false;

    }

  }, intervalMs).unref();

  console.log(
    "[LSP STORAGE AUDIT] V1.0A enabled"
  );

}


module.exports = {
  measure,
  start
};
