"use strict";

/* ==========================================
   LSP ANDROID RELEASE ENGINE V1.0B.10.4
========================================== */

const crypto = require("node:crypto");

const {
  S3Client,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const VERSION = "1.0B.10.4";

const RELEASE = Object.freeze({
  platform: "android",
  packageName: "tv.livestreampro.app",
  versionName: "1.0",
  versionCode: 1,
  minAndroid: "8.0",
  minSdk: 26,
  fileName: "livestreampro-1.0.apk",
  objectKey: "android/v1.0/livestreampro-1.0.apk",
  contentType: "application/vnd.android.package-archive",
  size: 35327459,
  sha256: "0ceb5ab364e2bc6d0fc50a8ae369a13dd353c08efe36863acbe8d4bd756308ba"
});

let storageClient;

function isEnabled() {
  return process.env.LSP_ANDROID_RELEASE_ENABLED === "true";
}

function getStorage() {

  const bucket = process.env.LSP_R2_RELEASE_BUCKET;
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.LSP_R2_RELEASE_ACCESS_KEY;
  const secretAccessKey = process.env.LSP_R2_RELEASE_SECRET_KEY;

  if (
    bucket !== "livestreampro-app-releases" ||
    bucket === process.env.R2_BUCKET ||
    bucket === process.env.LSP_R2_BACKUP_BUCKET ||
    bucket === process.env.LSP_R2_DISPUTE_BUCKET ||
    !accountId ||
    !accessKeyId ||
    !secretAccessKey
  ) {
    throw new Error("RELEASE_STORAGE_NOT_CONFIGURED");
  }

  if (!storageClient) {

    storageClient = new S3Client({
      region: "auto",

      endpoint:
        `https://${accountId}.r2.cloudflarestorage.com`,

      credentials: {
        accessKeyId,
        secretAccessKey
      },

      maxAttempts: 2
    });

  }

  return {
    client: storageClient,
    bucket
  };
}

/* VERIFIED RELEASE READ */

async function readVerifiedRelease() {

  const { client, bucket } = getStorage();

  const signal = AbortSignal.timeout(60000);

  const result = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: RELEASE.objectKey
    }),
    { abortSignal: signal }
  );

  const body = result.Body;

  if (!body) {
    throw new Error("RELEASE_BODY_MISSING");
  }

  try {

    if (result.ContentLength !== RELEASE.size) {
      throw new Error("RELEASE_SIZE_MISMATCH");
    }

const output = Buffer.alloc(RELEASE.size);
const hash = crypto.createHash("sha256");

    let total = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

const buffer = Buffer.isBuffer(chunk)
  ? chunk
  : Buffer.from(chunk);

const nextTotal = total + buffer.length;

if (nextTotal > RELEASE.size) {
  throw new Error("RELEASE_SIZE_LIMIT");
}

buffer.copy(output, total);

hash.update(buffer);

total = nextTotal;

    }

    if (total !== RELEASE.size) {
      throw new Error("RELEASE_SIZE_MISMATCH");
    }

    const sha256 = hash.digest("hex");

    if (sha256 !== RELEASE.sha256) {
      throw new Error("RELEASE_SHA256_MISMATCH");
    }

    return output;

  } finally {

    if (typeof body.destroy === "function") {
      body.destroy();
    }

  }
}

/* SINGLE-FLIGHT VERIFIED RELEASE CACHE */

let verifiedBuffer = null;
let verifiedAt = 0;
let pendingRead = null;

const CACHE_TTL = 300000;

async function getVerifiedRelease() {

  if (
    verifiedBuffer &&
    Date.now() - verifiedAt < CACHE_TTL
  ) {
    return verifiedBuffer;
  }

  if (pendingRead) {
    return pendingRead;
  }

  verifiedBuffer = null;
  verifiedAt = 0;

  pendingRead = readVerifiedRelease()
    .then(buffer => {

      verifiedBuffer = buffer;
      verifiedAt = Date.now();

      return buffer;

    })
    .finally(() => {
      pendingRead = null;
    });

  return pendingRead;
}

/* PRIVATE ADMIN VERIFICATION */

async function verifyStorage() {

  const buffer = await readVerifiedRelease();

  return {
    ok: true,
    version: VERSION,
    objectKey: RELEASE.objectKey,
    size: buffer.length,
    sha256: RELEASE.sha256
  };
}

/* PUBLIC RELEASE METADATA */

function getReleaseMetadata() {

  if (!isEnabled()) {

    return {
      ok: true,
      available: false
    };

  }

  return {
    ok: true,
    available: true,
    platform: RELEASE.platform,
    packageName: RELEASE.packageName,
    versionName: RELEASE.versionName,
    versionCode: RELEASE.versionCode,
    minAndroid: RELEASE.minAndroid,
    minSdk: RELEASE.minSdk,
    fileName: RELEASE.fileName,
    size: RELEASE.size,
    sha256: RELEASE.sha256,
    downloadUrl: "/api/download/android/apk"
  };
}

/* DOWNLOAD HANDLER */

async function downloadAPK(req, res) {

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (!isEnabled()) {

    return res.status(404).json({
      ok: false,
      code: "RELEASE_NOT_AVAILABLE"
    });

  }

  try {

    const buffer = await getVerifiedRelease();

    if (res.destroyed || res.writableEnded) {
      return;
    }

    if (!isEnabled()) {

      return res.status(404).json({
        ok: false,
        code: "RELEASE_NOT_AVAILABLE"
      });

    }

    res.setHeader(
      "Content-Type",
      RELEASE.contentType
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${RELEASE.fileName}"`
    );

    res.setHeader(
      "Content-Length",
      RELEASE.size
    );

    res.setHeader("Accept-Ranges", "none");

    return res.status(200).end(buffer);

  } catch {

    console.warn(
      "[ANDROID RELEASE] VERIFIED DOWNLOAD FAILED"
    );

    if (!res.headersSent && !res.destroyed) {

      return res.status(503).json({
        ok: false,
        code: "RELEASE_TEMPORARILY_UNAVAILABLE"
      });

    }

    if (!res.destroyed) {
      res.destroy();
    }

  }
}

module.exports = Object.freeze({
  version: VERSION,
  release: RELEASE,
  isEnabled,
  verifyStorage,
  getReleaseMetadata,
  downloadAPK
});