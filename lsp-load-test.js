/* ==========================================
   LIVESTREAM PRO
   HTTP BASELINE LOAD TEST V1.8.1
========================================== */

"use strict";

const { performance } = require("node:perf_hooks");

const PORT = Number(process.env.TEST_PORT || 3000);

const TARGET =
  `http://127.0.0.1:${PORT}/healthz`;

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));


function percentile(values, p) {

  if (!values.length) return null;

  const sorted = [...values].sort((a, b) => a - b);

  const index = Math.max(
    0,
    Math.ceil(sorted.length * p) - 1
  );

  return Number(sorted[index].toFixed(2));

}


async function request() {

  const started = performance.now();

  try {

    const response = await fetch(TARGET, {

      redirect: "error",

      signal: AbortSignal.timeout(5000)

    });

    const body = await response.text();

    return {

      ok: response.status === 200 &&
          body.trim() === "OK",

      status: response.status,

      ms: performance.now() - started

    };

  } catch {

    return {

      ok: false,

      status: 0,

      ms: performance.now() - started

    };

  }

}


/* ==========================================
   TEST ONE LOAD LEVEL
========================================== */

async function runStage(rps, seconds) {

  const results = [];

  const started = performance.now();

  console.log("[LOAD TEST] START", {

    target: TARGET,

    rps,

    seconds

  });


  for (let i = 0; i < seconds; i++) {

    const tick = performance.now();

    const batch = await Promise.all(

      Array.from(
        { length: rps },
        () => request()
      )

    );

    results.push(...batch);


    // Stop increasing load if errors appear.

    if (batch.some(item => !item.ok)) {

      console.warn(
        "[LOAD TEST] REQUEST FAILED"
      );

      break;

    }


    const batchP95 = percentile(

      batch.map(item => item.ms),

      0.95

    );


    if (batchP95 > 500) {

      console.warn(
        "[LOAD TEST] HIGH LATENCY"
      );

      break;

    }


    await sleep(

      Math.max(
        0,
        1000 - (performance.now() - tick)
      )

    );

  }


  const elapsed =
    (performance.now() - started) / 1000;

  const errors =
    results.filter(item => !item.ok).length;

  const latencies =
    results.map(item => item.ms);

  const report = {

    targetRps: rps,

    requests: results.length,

    success: results.length - errors,

    errors,

    actualRps: Number(
      (results.length / elapsed).toFixed(2)
    ),

    avgMs: Number(
      (
        latencies.reduce((a, b) => a + b, 0) /
        latencies.length
      ).toFixed(2)
    ),

    p95Ms: percentile(latencies, 0.95),

    p99Ms: percentile(latencies, 0.99),

    maxMs: Number(
      Math.max(...latencies).toFixed(2)
    )

  };


  console.log(

    "[LSP LOAD V1.8.1]",

    JSON.stringify(report)

  );


  return errors === 0 &&
         results.length === rps * seconds &&
         report.p95Ms <= 500;

}


/* ==========================================
   START CONTROLLED LOAD TEST
========================================== */

async function main() {

  const first = await request();

  if (!first.ok) {

    throw new Error(
      "Health check failed. Test cancelled."
    );

  }


  for (const rps of [5, 10, 20]) {

    const passed = await runStage(rps, 60);

    if (!passed) {

      console.warn(
        "[LOAD TEST] STOPPED FOR SAFETY"
      );

      process.exitCode = 1;

      return;

    }

    // Recovery interval between stages.
    await sleep(60000);

  }

  console.log(
    "[LSP LOAD V1.8.1] COMPLETED"
  );

}


main().catch(error => {

  console.error(
    "[LOAD TEST ERROR]",
    error.message
  );

  process.exitCode = 1;

});