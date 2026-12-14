"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const express = require("express");
const { setTimeout: delay } = require("node:timers/promises");

const source = fs.readFileSync(
  path.join(__dirname, "../server.js"),
  "utf8"
).replace(/\r\n/g, "\n");

const start = source.indexOf(
  'app.get("/api/download/android",'
);

const end = source.indexOf(
  "/* END ANDROID RELEASE DISTRIBUTION */"
);

assert.ok(start >= 0 && end > start);

const app = express();

let enabled = true;
let active = 0;
let peak = 0;
let passed = 0;
let failNext = false;

const pending = [];

function check(name, condition) {
  assert.ok(condition, name);
  passed++;
  console.log("[PASS]", name);
}

const lspAndroidRelease = {

  isEnabled: () => enabled,

  getReleaseMetadata: () => ({
    ok: true,
    available: enabled
  }),

  async downloadAPK(req, res) {

    if (failNext) {
      failNext = false;
      throw new Error("SIMULATED_FAILURE");
    }

    active++;
    peak = Math.max(peak, active);

    try {

      await new Promise(resolve => {
        pending.push(resolve);
        res.once("close", resolve);
      });

      if (!res.destroyed) {
        res.status(200).end("APK_TEST");
      }

    } finally {
      active--;
    }

  }

};

vm.runInNewContext(
  source.slice(start, end),
  { app, lspAndroidRelease },
  { filename: "android-release-routes.js" }
);

async function waitFor(condition) {

  for (let i = 0; i < 200; i++) {

    if (condition()) return;

    await delay(25);

  }

  throw new Error("WAIT_TIMEOUT");

}

function releaseAll() {

  while (pending.length) {
    pending.shift()();
  }

}

const server = app.listen(0, "127.0.0.1", async () => {

  try {

    const base =
      `http://127.0.0.1:${server.address().port}`;

    const url = base + "/api/download/android/apk";

    function download(options = {}) {
      return fetch(url, {
        signal: AbortSignal.timeout(15000),
        ...options
      });
    }

    console.log("===== ANDROID CONCURRENCY LAB =====");

    check("EXACT_ROUTE_EXTRACTION", true);

    const first = [
      download(),
      download(),
      download()
    ];

    await waitFor(() => active === 3);

    check("THREE_DOWNLOADS_ACCEPTED", active === 3);

    const fourth = await download();

    check("FOURTH_DOWNLOAD_REJECTED",
      fourth.status === 503);

    check("RETRY_AFTER_HEADER",
      fourth.headers.get("retry-after") === "10");

    const busy = await fourth.json();

    check("DOWNLOAD_BUSY_CODE",
      busy.code === "DOWNLOAD_BUSY");

    check("MAX_CONCURRENCY_EXACT", peak === 3);

    releaseAll();

    const results = await Promise.all(first);

    check("FIRST_THREE_COMPLETED",
      results.every(r => r.status === 200));

    await Promise.all(results.map(r => r.text()));

    await waitFor(() => active === 0);

    const next = download();

    await waitFor(() => active === 1);

    check("SLOT_REUSED_AFTER_FINISH", true);

    releaseAll();

    const nextResponse = await next;

    check("REUSED_DOWNLOAD_SUCCESS",
      nextResponse.status === 200);

    await nextResponse.text();

    const controller = new AbortController();

    const aborted = download({
      signal: controller.signal
    }).catch(() => null);

    await waitFor(() => active === 1);

    controller.abort();

    await aborted;

    await waitFor(() => active === 0);

    releaseAll();

    check("CLIENT_ABORT_HANDLED", true);

    const afterAbort = [
      download(),
      download(),
      download()
    ];

    await waitFor(() => active === 3);

    check("ALL_SLOTS_RECOVERED_AFTER_ABORT", true);

    releaseAll();

    const recovered = await Promise.all(afterAbort);

    check("RECOVERED_DOWNLOADS_SUCCESS",
      recovered.every(r => r.status === 200));

    await Promise.all(recovered.map(r => r.text()));

    await waitFor(() => active === 0);

    failNext = true;

    const failed = await download();

    check("ENGINE_FAILURE_HTTP_503",
      failed.status === 503);

    await failed.text();

    const afterFailure = [
      download(),
      download(),
      download()
    ];

    await waitFor(() => active === 3);

    check("ALL_SLOTS_RECOVERED_AFTER_FAILURE", true);

    releaseAll();

    const finalResults = await Promise.all(afterFailure);

    await Promise.all(finalResults.map(r => r.text()));

    enabled = false;

    const disabled = await download();

    check("DISABLED_DOWNLOAD_HTTP_404",
      disabled.status === 404);

    await disabled.text();

    const metadata = await fetch(
      base + "/api/download/android"
    );

    check("DISABLED_METADATA",
      (await metadata.json()).available === false);

    const head = await fetch(url, {
      method: "HEAD"
    });

    check("HEAD_METHOD_REJECTED",
      head.status === 405);

    check("CONCURRENCY_NEVER_EXCEEDED", peak === 3);

    console.log("TOTAL=" + passed + "/18");

  } catch (error) {

    console.error("[FAIL]", error.message);
    process.exitCode = 1;

  } finally {

    releaseAll();
    server.close();
    server.closeAllConnections();

  }

});