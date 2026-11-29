/* ==========================================
   LIVESTREAM PRO
   MEDIA LOAD TEST V1.8.3A
   ISOLATED TEST ENVIRONMENT
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const http = require("node:http");
const assert = require("node:assert/strict");

const express = require("express");
const multer = require("multer");

const MiB = 1024 * 1024;

const source = fs.readFileSync(
  path.join(__dirname, "server.js"),
  "utf8"
);


/* ==========================================
   EXTRACT EXISTING UPLOAD ENGINE
========================================== */

function section(start, end, from = 0) {

  const a = source.indexOf(start, from);

  const b = a < 0
    ? -1
    : source.indexOf(end, a + start.length);

  if (a < 0 || b < 0) {

    throw new Error(
      "SOURCE_MARKER_NOT_FOUND: " + start
    );

  }

  return source.slice(a, b);

}


const app = express();

let gate = null;
let releaseGate = null;
let held = 0;

let pressure = false;
let failR2 = false;
let closed = 0;


/* ==========================================
   ISOLATED TEST ACCOUNTS
========================================== */

const accounts = Object.fromEntries(

  ["A", "B", "C"].map(uid => [
    uid,
    { profile: {} }
  ])

);


/* ==========================================
   SIMULATED DATABASE AND R2
========================================== */

const context = vm.createContext({

  app,
  multer,
  console,

  process: {

    env: {
      LSP_RAM_LIMIT_MB: "2048"
    },

    constrainedMemory: () => 0,

    memoryUsage: {

      rss: () => pressure

        ? 1600 * MiB

        : process.memoryUsage.rss()

    }

  },

  lspDeletionAsyncInFlight: 0,

  lspDeletionTombstones: new Set(),

  loadUsers: () => accounts,

  r2MediaCleanup: {

    async upload() {

      if (failR2) {

        throw new Error(
          "SIMULATED_R2_FAILURE"
        );

      }

      if (gate) {

        held++;

        try {

          await gate;

        } finally {

          held--;

        }

      }

      return "https://example.invalid/test-only";

    }

  }

});


/* ==========================================
   LOAD EXISTING PROTECTION FUNCTIONS
========================================== */

vm.runInContext(

  section(
    "const LSP_IMAGE_TYPES =",
    "const LIVE_STATE_FILE ="
  ),

  context

);


vm.runInContext(

  section(
    "function lspOwnedMediaHandler(kind) {",
    "/* ==========================================\n   CHAT IMAGE"
  ),

  context

);


/* ==========================================
   TEST-ONLY AUTHENTICATION
========================================== */

app.use((req, res, next) => {

  res.once("close", () => closed++);

  const uid = req.get("x-test-uid");

  if (Object.hasOwn(accounts, uid)) {

    req.auth = { uid };

  }

  next();

});


/* ==========================================
   PRIVATE TEST ROUTES
========================================== */

vm.runInContext(`

app.post(
  "/avatar",
  lspGuardedUpload(
    avatarCoverUpload.single("avatar"),
    lspOwnedMediaHandler("avatar")
  )
);

app.post(
  "/chat",
  lspGuardedUpload(
    chatUpload.single("video"),
    lspOwnedMediaHandler("chat-video")
  )
);

app.post(
  "/post",
  lspGuardedUpload(
    postMediaUpload.single("video"),
    lspOwnedMediaHandler("post-video")
  )
);

`, context);


/* ==========================================
   ORIGINAL ERROR HANDLER
========================================== */

const errorStart = source.indexOf(
  "SECURITY - UPLOAD ERROR HANDLER"
);

if (errorStart < 0) {

  throw new Error(
    "ERROR_HANDLER_NOT_FOUND"
  );

}

vm.runInContext(

  section(

    "app.use((err, req, res, next) => {",

    "// Restore authorized online jobs only.",

    errorStart

  ),

  context

);


/* ==========================================
   TEST UTILITIES
========================================== */

const stats = () => vm.runInContext(

  `({
    ...lspUploadStats(),
    asyncJobs: lspDeletionAsyncInFlight
  })`,

  context

);


const sleep = ms => new Promise(
  resolve => setTimeout(resolve, ms)
);


async function waitFor(fn, label) {

  const end = Date.now() + 5000;

  while (!fn()) {

    if (Date.now() >= end) {

      throw new Error(
        "TIMEOUT: " + label
      );

    }

    await sleep(25);

  }

}


function hold() {

  gate = new Promise(resolve => {

    releaseGate = resolve;

  });

}


function release() {

  if (releaseGate) releaseGate();

  gate = null;
  releaseGate = null;

}


let server;
let base;


/* ==========================================
   GENERATE MULTIPART TEST REQUEST
========================================== */

async function upload(

  uid,
  route = "avatar",
  bytes = 1024,
  mime,
  signal

) {

  const data = new FormData();

  const field = route === "avatar"
    ? "avatar"
    : "video";

  data.append(

    field,

    new Blob(

      [Buffer.alloc(bytes)],

      {

        type: mime ||

          (
            route === "avatar"
              ? "image/png"
              : "video/mp4"
          )

      }

    ),

    "fixture.bin"

  );


  const res = await fetch(

    base + "/" + route,

    {

      method: "POST",

      headers: {
        "x-test-uid": uid
      },

      body: data,

      signal: signal

        ? AbortSignal.any([
            signal,
            AbortSignal.timeout(15000)
          ])

        : AbortSignal.timeout(15000)

    }

  );


  return {

    status: res.status,

    body: await res.json()

  };

}


/* ==========================================
   VERIFY SLOT RELEASE
========================================== */

async function idle() {

  await waitFor(

    () =>

      stats().active === 0 &&

      stats().asyncJobs === 0,

    "UPLOAD_SLOT_RELEASE"

  );

}


function expect(result, status, error) {

  assert.equal(
    result.status,
    status,
    JSON.stringify(result)
  );

  if (error) {

    assert.equal(
      result.body.error,
      error
    );

  }

}


function pass(name) {

  console.log(
    "[LSP MEDIA TEST] PASS",
    name
  );

}


/* ==========================================
   START ISOLATED TEST SERVER
========================================== */

async function main() {

  server = await new Promise(

    (resolve, reject) => {

      const srv = app.listen(

        0,

        "127.0.0.1",

        () => resolve(srv)

      );

      srv.once("error", reject);

    }

  );


  base =

    `http://127.0.0.1:${server.address().port}`;


  const before = process.memoryUsage().rss;


  try {

    /* ======================================
       TEST 01 - AUTHENTICATION AND MIME
    ====================================== */

    expect(
      await upload("UNKNOWN"),
      401,
      "NOT_LOGIN"
    );

    expect(

      await upload(
        "A",
        "avatar",
        1024,
        "text/plain"
      ),

      415,

      "INVALID_MEDIA_TYPE"

    );

    await idle();

    pass("AUTH_GUARD_AND_MIME");


    /* ======================================
       TEST 02 - FILE SIZE LIMITS
    ====================================== */

    for (const [route, max] of [

      ["avatar", 5],
      ["chat", 20],
      ["post", 30]

    ]) {

      expect(

        await upload(
          "A",
          route,
          max * MiB - 1024
        ),

        200

      );


      expect(

        await upload(
          "A",
          route,
          max * MiB + 1
        ),

        413,

        "FILE_TOO_LARGE"

      );


      await idle();

      pass(
        "SIZE_LIMIT_" + max + "_MiB"
      );

    }


    /* ======================================
       TEST 03 - CONCURRENT UPLOAD LIMIT
    ====================================== */

    hold();

    const pending = [

      upload("A"),

      upload("A")

    ];


    try {

      await waitFor(

        () => held === 2,

        "TWO_ACTIVE"

      );


      expect(

        await upload("A"),

        429,

        "UPLOAD_BUSY"

      );

      pass("PER_UID_LIMIT_2");


      pending.push(

        upload("B"),

        upload("B")

      );


      await waitFor(

        () => held === 4,

        "FOUR_ACTIVE"

      );


      expect(

        await upload("C"),

        429,

        "UPLOAD_BUSY"

      );


      assert.equal(
        stats().active,
        4
      );


      pass("GLOBAL_LIMIT_4");


    } finally {

      release();

    }


    for (
      const result of await Promise.all(pending)
    ) {

      expect(result, 200);

    }


    await idle();

    pass("CONCURRENT_RELEASE");


    /* ======================================
       TEST 04 - RAM PRESSURE
    ====================================== */

    pressure = true;

    try {

      expect(

        await upload("A"),

        503,

        "UPLOAD_MEMORY_PRESSURE"

      );

    } finally {

      pressure = false;

    }


    await idle();

    pass("RAM_PRESSURE_SIMULATED");


    /* ======================================
       TEST 05 - R2 FAILURE
    ====================================== */

    failR2 = true;

    try {

      expect(

        await upload("A"),

        503,

        "MEDIA_UPLOAD_FAILED"

      );

    } finally {

      failR2 = false;

    }


    await idle();

    pass("R2_FAILURE_SIMULATED");


    /* ======================================
       TEST 06 - DISCONNECT DURING R2
    ====================================== */

    hold();

    const controller =
      new AbortController();

    const task = upload(

      "A",

      "avatar",

      1024,

      undefined,

      controller.signal

    ).then(

      () => false,

      () => true

    );


    const closedBefore = closed;


    try {

      await waitFor(

        () => held === 1,

        "R2_STARTED"

      );

      controller.abort();

      assert.equal(
        await task,
        true
      );


      await waitFor(

        () => closed > closedBefore,

        "CLIENT_CLOSED"

      );


      assert.equal(

        stats().active,

        1

      );

    } finally {

      release();

    }


    await idle();

    pass("ABORT_DURING_R2");


    /* ======================================
       TEST 07 - INTERRUPTED MULTIPART
    ====================================== */

    const boundary =
      "lsp-test-boundary";

    const req = http.request(

      base + "/avatar",

      {

        method: "POST",

        headers: {

          "x-test-uid": "A",

          "content-type":
            "multipart/form-data; boundary=" +
            boundary,

          "content-length": 4 * MiB

        }

      }

    );


    req.on("error", () => {});


    req.write(

      `--${boundary}\r\n` +

      `Content-Disposition: form-data; name="avatar"; filename="partial.png"\r\n` +

      `Content-Type: image/png\r\n\r\n`

    );


    req.write(Buffer.alloc(1024));


    try {

      await waitFor(

        () => stats().active === 1,

        "PARSER_STARTED"

      );

    } finally {

      req.destroy();

    }


    await idle();

    pass("ABORT_DURING_MULTIPART");


    /* ======================================
       TEST 08 - RECOVERY
    ====================================== */

    expect(

      await upload("A"),

      200

    );

    await idle();

    pass("RECOVERY");


    /* ==========================================
   MEDIA MEMORY RECOVERY V1.8.3C
========================================== */

if (process.argv.includes("--soak")) {

  if (typeof global.gc !== "function") {

    throw new Error(
      "RUN_WITH_EXPOSE_GC"
    );

  }

  const SOAK_ROUNDS = 10;

  const FILE_BYTES =
    30 * MiB - 1024;

  const snapshots = [];


  /* ======================================
     MEMORY SNAPSHOT AFTER GC
  ====================================== */

  async function memorySnapshot(round) {

    await sleep(1000);

    global.gc();

    await sleep(500);

    global.gc();

    await sleep(500);

    const memory =
      process.memoryUsage();

    const mb = value =>
      Number(
        (value / MiB).toFixed(2)
      );

    return {

      round,

      rssMB:
        mb(memory.rss),

      heapUsedMB:
        mb(memory.heapUsed),

      heapTotalMB:
        mb(memory.heapTotal),

      externalMB:
        mb(memory.external),

      arrayBuffersMB:
        mb(memory.arrayBuffers),

      active:
        stats().active,

      asyncJobs:
        stats().asyncJobs

    };

  }


  /* ======================================
     INITIAL BASELINE
  ====================================== */

  await idle();

  const baseline =
    await memorySnapshot(0);

  snapshots.push(baseline);

  console.log(

    "[MEDIA SOAK BASELINE]",

    JSON.stringify(baseline)

  );


  /* ======================================
     REPEATED CONCURRENT UPLOADS
  ====================================== */

  for (
    let round = 1;
    round <= SOAK_ROUNDS;
    round++
  ) {

    hold();

    const tasks = [

      upload(
        "A",
        "post",
        FILE_BYTES
      ),

      upload(
        "A",
        "post",
        FILE_BYTES
      ),

      upload(
        "B",
        "post",
        FILE_BYTES
      ),

      upload(
        "B",
        "post",
        FILE_BYTES
      )

    ];

    const settled =
      Promise.allSettled(tasks);


    try {

      await waitFor(

        () => held === 4,

        "SOAK_FOUR_ACTIVE"

      );

      assert.equal(
        stats().active,
        4
      );

    } finally {

      release();

      await settled;

    }


    const results = await settled;

    for (const result of results) {

      if (result.status === "rejected") {

        throw result.reason;

      }

      expect(
        result.value,
        200
      );

    }


    /* VERIFY ALL SLOTS RELEASED */

    await idle();

    assert.equal(
      stats().active,
      0
    );

    assert.equal(
      stats().asyncJobs,
      0
    );


    /* COLLECT MEMORY STATISTICS */

    const snapshot =
      await memorySnapshot(round);

    snapshots.push(snapshot);

    console.log(

      "[MEDIA SOAK ROUND]",

      JSON.stringify(snapshot)

    );

  }


  /* ======================================
     FINAL MEMORY ASSESSMENT
  ====================================== */

  // Ignore initial allocation warm-up.

  const warmup = snapshots[3];

  const final =
    snapshots[snapshots.length - 1];

  const delta = key =>
    Number(
      (final[key] - warmup[key])
        .toFixed(2)
    );


  console.log(

    "[LSP MEDIA V1.8.3C]",

    JSON.stringify({

      rounds: SOAK_ROUNDS,

      uploads: SOAK_ROUNDS * 4,

      totalMiB: Number(
        (
          SOAK_ROUNDS *
          4 *
          FILE_BYTES /
          MiB
        ).toFixed(2)
      ),

      baseline,

      warmup,

      final,

      growthAfterWarmup: {

        rssMB:
          delta("rssMB"),

        heapUsedMB:
          delta("heapUsedMB"),

        externalMB:
          delta("externalMB"),

        arrayBuffersMB:
          delta("arrayBuffersMB")

      },

      active:
        stats().active,

      asyncJobs:
        stats().asyncJobs,

      result: "TEST_COMPLETED"

    })

  );

}


    assert.equal(
      stats().peakActive,
      4
    );


    /* ======================================
       FINAL REPORT
    ====================================== */

    console.log(

      "[LSP MEDIA V1.8.3A]",

      JSON.stringify({

        ...stats(),

        testProcessRssBeforeMB:

          Math.round(before / MiB),

        testProcessRssAfterMB:

          Math.round(
            process.memoryUsage().rss / MiB
          )

      })

    );


  } finally {

    release();

    server.closeAllConnections();

    await new Promise(

      resolve => server.close(resolve)

    );

  }

}


main().catch(error => {

  console.error(

    "[LSP MEDIA TEST FAILED]",

    error.message,

    stats()

  );

  process.exitCode = 1;

});