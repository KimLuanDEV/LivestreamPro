/* ==========================================
   LIVESTREAM PRO
   REAL R2 LOAD TEST V1.8.3B
========================================== */

"use strict";

const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const {
  performance
} = require("node:perf_hooks");

const {
  S3Client,
  HeadObjectCommand,
  DeleteObjectCommand
} = require("@aws-sdk/client-s3");

const MiB = 1024 * 1024;


/* ==========================================
   ISOLATED TEST CONFIGURATION
========================================== */

const account = process.env.TEST_R2_ACCOUNT_ID;
const accessKey = process.env.TEST_R2_ACCESS_KEY;
const secretKey = process.env.TEST_R2_SECRET_KEY;
const bucket = process.env.TEST_R2_BUCKET;

if (
  !/^[a-f0-9]{32}$/i.test(account || "") ||
  !accessKey ||
  !secretKey ||
  bucket !== "livestreampro-media-test"
) {

  throw new Error(
    "INVALID_TEST_R2_CONFIG"
  );

}


/* ==========================================
   FORCE TEST BUCKET ONLY
========================================== */

Object.assign(process.env, {

  R2_ACCOUNT_ID: account,
  R2_ACCESS_KEY: accessKey,
  R2_SECRET_KEY: secretKey,
  R2_BUCKET: bucket,

  LSP_R2_MEDIA_ACCOUNT_ID: account,
  LSP_R2_MEDIA_ACCESS_KEY_ID: accessKey,
  LSP_R2_MEDIA_SECRET_ACCESS_KEY: secretKey,
  LSP_R2_MEDIA_BUCKET: bucket,

  R2_PUBLIC_URL: "https://example.invalid"

});


/* Load existing production upload functions
   with isolated test credentials. */

const { uploadToR2 } = require("./r2");

const ownedMedia = require("./r2-media-cleanup");


const client = new S3Client({

  region: "auto",

  endpoint:
    `https://${account}.r2.cloudflarestorage.com`,

  credentials: {

    accessKeyId: accessKey,
    secretAccessKey: secretKey

  },

  maxAttempts: 3

});


const runId = crypto.randomUUID();

const testUid = `lsp-media-test-${runId}`;

const ownerHash = crypto
  .createHash("sha256")
  .update(testUid)
  .digest("hex");

const legacyKeys = new Set();

const results = [];

let peakRss = process.memoryUsage.rss();


/* ==========================================
   MEMORY MONITOR
========================================== */

const monitor = setInterval(() => {

  peakRss = Math.max(

    peakRss,

    process.memoryUsage.rss()

  );

}, 100).unref();


/* ==========================================
   VERIFY UPLOADED OBJECT
========================================== */

async function verify(key, bytes) {

  const result = await client.send(

    new HeadObjectCommand({

      Bucket: bucket,

      Key: key

    }),

    {

      abortSignal:
        AbortSignal.timeout(15000)

    }

  );

  assert.equal(
    result.ContentLength,
    bytes
  );

}


/* ==========================================
   UPLOAD ONE TEST FILE
========================================== */

async function upload(engine, sizeMB) {

  const bytes = sizeMB * MiB;

  const buffer = Buffer.alloc(bytes);

  const started = performance.now();

  let key;

  if (engine === "legacy") {

    key =
      `lsp-load-test/${runId}/` +
      `${crypto.randomUUID()}.mp4`;

    // Register before upload for safe cleanup.
    legacyKeys.add(key);

    await uploadToR2(

      buffer,

      key,

      "video/mp4"

    );

  } else {

    const url = await ownedMedia.upload(

      testUid,

      "post-video",

      {

        buffer,

        mimetype: "video/mp4"

      }

    );

    key = new URL(url)
      .pathname
      .replace(/^\//, "");

    assert.ok(

      key.startsWith(
        `lsp-user-media-v31/${ownerHash}/`
      )

    );

  }


  const uploadMs =
    performance.now() - started;


  await verify(key, bytes);


  const result = {

    engine,

    sizeMiB: sizeMB,

    uploadMs:
      Number(uploadMs.toFixed(2)),

    throughputMiBps:
      Number(
        (sizeMB / (uploadMs / 1000))
          .toFixed(2)
      ),

    verified: true

  };

  results.push(result);

  console.log(

    "[LSP R2 TEST] PASS",

    JSON.stringify(result)

  );

}


/* ==========================================
   WAIT FOR ALL UPLOADS
========================================== */

async function runBatch(tasks) {

  const settled = await Promise.allSettled(

    tasks.map(

      ([engine, size]) =>
        upload(engine, size)

    )

  );

  const failed = settled.filter(

    item => item.status === "rejected"

  );

  if (failed.length) {

    for (const item of failed) {

      console.error(

        "[LSP R2 TEST] FAILED",

        item.reason?.name || "Error"

      );

    }

    throw new Error("UPLOAD_BATCH_FAILED");

  }

}


/* ==========================================
   CLEAN TEST OBJECTS ONLY
========================================== */

async function cleanup() {

  for (const key of legacyKeys) {

    assert.ok(

      key.startsWith(
        `lsp-load-test/${runId}/`
      )

    );

    await client.send(

      new DeleteObjectCommand({

        Bucket: bucket,

        Key: key

      }),

      {

        abortSignal:
          AbortSignal.timeout(15000)

      }

    );

  }


  // The owner is unique to this test run.

  for (let i = 0; i < 3; i++) {

    const result = await ownedMedia.cleanup(

      testUid,

      () => false

    );

    if (result.state === "done") {

      console.log(
        "[LSP R2 CLEANUP] PASS"
      );

      return;

    }

  }

  throw new Error(
    "TEST_CLEANUP_INCOMPLETE"
  );

}


/* ==========================================
   MAIN TEST
========================================== */

async function main() {

  const before =
    process.memoryUsage.rss();

  console.log(

    "[LSP R2 TEST] START",

    { bucket, runId }

  );

  try {

    // Stage 1 - Basic connectivity

    await runBatch([

      ["legacy", 1],

      ["owned", 1]

    ]);


    // Stage 2 - Four concurrent uploads

    await runBatch([

      ["legacy", 5],

      ["owned", 5],

      ["legacy", 20],

      ["owned", 30]

    ]);


    // Optional maximum-size batch

    if (process.argv.includes("--full")) {

      await runBatch([

        ["legacy", 30],

        ["owned", 30],

        ["legacy", 30],

        ["owned", 30]

      ]);

    }

  } finally {

    try {

      await cleanup();

    } finally {

      clearInterval(monitor);

      client.destroy();

    }

  }


  console.log(

    "[LSP R2 LOAD V1.8.3B]",

    JSON.stringify({

      uploads: results.length,

      verified: results.filter(
        item => item.verified
      ).length,

      totalMiB: results.reduce(

        (sum, item) =>
          sum + item.sizeMiB,

        0

      ),

      rssBeforeMB:
        Math.round(before / MiB),

      peakRssMB:
        Math.round(peakRss / MiB),

      rssAfterMB:
        Math.round(
          process.memoryUsage.rss() / MiB
        ),

      cleanup: "PASS"

    })

  );

}


main().catch(error => {

  console.error(

    "[LSP R2 LOAD TEST FAILED]",

    error.name

  );

  console.error(

    "Inspect the test bucket for remaining objects."

  );

  process.exitCode = 1;

});