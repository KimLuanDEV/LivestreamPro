"use strict";

/* ==========================================
   LIVESTREAM PRO
   PERFORMANCE ENGINE V1.0
   Lightweight Monitor Mode
========================================== */

const {
  performance,
  monitorEventLoopDelay
} = require("node:perf_hooks");

const MB = 1024 * 1024;

const round = n =>
  Math.round(n * 10) / 10;

const bucket = () => ({
  count: 0,
  errors: 0,
  totalMs: 0,
  maxMs: 0
});

const summary = b => ({
  count: b.count,
  errors: b.errors,
  avgMs: b.count
    ? round(b.totalMs / b.count)
    : null,
  maxMs: round(b.maxMs)
});

let stats = {
  read: bucket(),
  write: bucket(),
  api: bucket(),
  upload: bucket()
};

let inFlight = 0;
let uploadsInFlight = 0;
let aborted = 0;
let last = null;
let timer = null;


/* ==========================================
   PERFORMANCE COUNTERS
========================================== */

function record(b, ms, error) {

  b.count++;
  b.totalMs += ms;
  b.maxMs = Math.max(b.maxMs, ms);

  if (error) b.errors++;

}


/* ==========================================
   DATABASE I/O MONITOR
========================================== */

function measure(key, fn) {

  const t = performance.now();

  let failed = true;

  try {

    const value = fn();

    failed = false;

    return value;

  } finally {

    record(
      stats[key],
      performance.now() - t,
      failed
    );

  }

}


/* ==========================================
   HTTP API & UPLOAD MONITOR
========================================== */

function http(req, res, next) {

  const t = performance.now();

  const upload =
    /^multipart\/form-data(?:\s*;|$)/i.test(
      req.headers["content-type"] || ""
    );

  inFlight++;

  if (upload) uploadsInFlight++;

  let ended = false;

  function finish() {

    if (ended) return;

    ended = true;

    res.removeListener("finish", finish);
    res.removeListener("close", finish);

    inFlight--;

    if (upload) uploadsInFlight--;

    const incomplete =
      !res.writableFinished;

    if (incomplete) aborted++;

    const ms =
      performance.now() - t;

    const error =
      incomplete || res.statusCode >= 500;

    record(stats.api, ms, error);

    if (upload) {

      record(stats.upload, ms, error);

    }

  }

  res.once("finish", finish);
  res.once("close", finish);

  next();

}


/* ==========================================
   SYSTEM PERFORMANCE MONITOR
========================================== */

function start(getSocketCount) {

  if (timer) return;

  const loop = monitorEventLoopDelay({
    resolution: 20
  });

  loop.enable();

  let prevTime = performance.now();
  let prevCpu = process.cpuUsage();

  timer = setInterval(() => {

    const now = performance.now();

    const cpu = process.cpuUsage(prevCpu);

    prevCpu = process.cpuUsage();

    const elapsed = now - prevTime;

    prevTime = now;

    const m = process.memoryUsage();

    const configured = Number(
      process.env.LSP_RAM_LIMIT_MB
    );

    const constrained =
      process.constrainedMemory?.();

    const limit =
      configured > 0 &&
      Number.isFinite(configured)
        ? configured
        : constrained > 0 &&
          Number.isFinite(constrained)
          ? constrained / MB
          : null;

    const rssPercent = limit
      ? round(m.rss / MB / limit * 100)
      : null;


    /* EVENT LOOP */

    const p95 = loop.count
      ? round(loop.percentile(95) / 1e6)
      : null;

    const max = loop.count
      ? round(loop.max / 1e6)
      : null;


    /* EARLY WARNING */

    const warnings = [];

    if (
      rssPercent !== null &&
      rssPercent >= 80
    ) {
      warnings.push("HIGH_RSS");
    }

    if (
      p95 !== null &&
      p95 >= 80
    ) {
      warnings.push("EVENT_LOOP_DELAY");
    }

    if (
      stats.write.errors ||
      stats.read.errors
    ) {
      warnings.push("USERS_IO_ERROR");
    }


    /* SYSTEM SNAPSHOT */

    last = {

      at: new Date().toISOString(),

      windowSec: round(elapsed / 1000),

      uptimeSec:
        Math.floor(process.uptime()),

      cpuOneCorePercent: round(
        (cpu.user + cpu.system) /
        (elapsed * 1000) * 100
      ),

      memory: {

        rssMB: round(m.rss / MB),

        heapUsedMB:
          round(m.heapUsed / MB),

        heapTotalMB:
          round(m.heapTotal / MB),

        externalMB:
          round(m.external / MB),

        arrayBuffersMB:
          round(m.arrayBuffers / MB),

        peakRssMB: round(
          process.resourceUsage().maxRSS /
          1024
        ),

        limitMB:
          limit ? round(limit) : null,

        rssPercent

      },

      eventLoop: {

        p95Ms: p95,

        maxMs: max

      },

      sockets: getSocketCount(),

      http: {

        ...summary(stats.api),

        inFlight,

        aborted

      },

      uploads: {

        ...summary(stats.upload),

        inFlight: uploadsInFlight

      },

      users: {

        read: summary(stats.read),

        write: summary(stats.write)

      },

      warnings

    };


    /* RESET INTERVAL COUNTERS */

    stats = {

      read: bucket(),

      write: bucket(),

      api: bucket(),

      upload: bucket()

    };

    aborted = 0;

    loop.reset();


    /* RENDER LOG */

    console.log(

      "[LSP PERFORMANCE]",

      JSON.stringify(last)

    );

  }, 60000);

  timer.unref();

  console.log(
    "[LSP PERFORMANCE V1.0] MONITOR MODE"
  );

}


/* ==========================================
   EXPORT
========================================== */

module.exports = {

  measure,

  http,

  start,

  getStats: () => last

};