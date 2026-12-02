"use strict";

/* ==========================================
   LIVESTREAM PRO
   R2 MEDIA CLEANUP ENGINE V3.1
========================================== */

const crypto = require("crypto");

const {
  S3Client,
  PutObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand,
  DeleteObjectCommand
} = require("@aws-sdk/client-s3");


const PREFIX = "lsp-user-media-v31/";

const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov"
};

const KINDS = new Set([
  "avatar",
  "cover",
  "post-image",
  "post-video",
  "chat-image",
  "chat-video",
  "product-image",
]);


/* ==========================================
   01. R2 CONNECTION
========================================== */

let config;

function getConfig() {

  if (config) return config;

  const account =
    process.env.LSP_R2_MEDIA_ACCOUNT_ID;

  const bucket =
    process.env.LSP_R2_MEDIA_BUCKET;

  const accessKeyId =
    process.env.LSP_R2_MEDIA_ACCESS_KEY_ID;

  const secretAccessKey =
    process.env.LSP_R2_MEDIA_SECRET_ACCESS_KEY;

  const publicUrl = new URL(
    process.env.R2_PUBLIC_URL ||
    "https://invalid.invalid"
  );


  if (
    !/^[a-f0-9]{32}$/i.test(account || "") ||
    !bucket ||
    /backup/i.test(bucket) ||
    !accessKeyId ||
    !secretAccessKey ||
    !process.env.R2_PUBLIC_URL ||
    publicUrl.protocol !== "https:" ||
    publicUrl.username ||
    publicUrl.password ||
    publicUrl.search ||
    publicUrl.hash ||
    publicUrl.pathname !== "/"
  ) {

    throw new Error("R2_MEDIA_CONFIG_INVALID");

  }


  config = {

    bucket,

    publicUrl: publicUrl.origin,

    client: new S3Client({

      region: "auto",

      endpoint:
        `https://${account}.r2.cloudflarestorage.com`,

      credentials: {
        accessKeyId,
        secretAccessKey
      },

      maxAttempts: 3

    })

  };

  return config;

}


/* ==========================================
   02. VERIFIED OWNER HASH
========================================== */

function ownerHash(uid) {

  if (
    typeof uid !== "string" ||
    !uid ||
    uid.length > 256
  ) {

    throw new Error("INVALID_MEDIA_OWNER");

  }

  return crypto
    .createHash("sha256")
    .update(uid)
    .digest("hex");

}


/* ==========================================
   SECURE R2 REQUEST V1.5.1
========================================== */

async function send(
  command,
  timeoutMs = 15000
) {

  return getConfig().client.send(

    command,

    {

      abortSignal:
        AbortSignal.timeout(timeoutMs)

    }

  );

}

/* ==========================================
   04. UPLOAD OWNED MEDIA
========================================== */

async function upload(uid, kind, file) {

  const owner = ownerHash(uid);

  const ext = Object.hasOwn(
    TYPES,
    file?.mimetype
  )
    ? TYPES[file.mimetype]
    : null;


  if (
    !KINDS.has(kind) ||
    !ext ||
    !Buffer.isBuffer(file.buffer) ||
    (
      kind.endsWith("video")
        ? !file.mimetype.startsWith("video/")
        : !file.mimetype.startsWith("image/")
    )
  ) {

    throw new Error("INVALID_MEDIA_TYPE");

  }


  const { bucket, publicUrl } = getConfig();


  const key =

    `${PREFIX}${owner}/${kind}/` +

    `${crypto.randomUUID()}.${ext}`;


  await send(

    new PutObjectCommand({

      Bucket: bucket,

      Key: key,

      Body: file.buffer,

      ContentType: file.mimetype,

      CacheControl: "no-store",

      Metadata: {

        "lsp-owner": owner,

        "lsp-schema": "v31"

      }

    }),

    60000

  );


  return `${publicUrl}/${key}`;

}




/* ==========================================
   05. LIST OWNED MEDIA
========================================== */

async function listOwned(prefix) {

  const { bucket } = getConfig();

  const keys = [];

  let token;

  const seen = new Set();


  do {

    const result = await send(

      new ListObjectsV2Command({

        Bucket: bucket,

        Prefix: prefix,

        MaxKeys: 1000,

        ...(token
          ? { ContinuationToken: token }
          : {})

      })

    );


    for (const item of result.Contents || []) {

      if (
        typeof item.Key !== "string" ||
        !item.Key.startsWith(prefix)
      ) {

        throw new Error("R2_LIST_SCOPE_INVALID");

      }

      keys.push(item.Key);

      if (keys.length > 20000) {

        throw new Error("R2_MEDIA_LIMIT_REVIEW");

      }

    }


    if (!result.IsTruncated) break;

    token = result.NextContinuationToken;


    if (!token || seen.has(token)) {

      throw new Error("R2_LIST_INCOMPLETE");

    }

    seen.add(token);


  } while (true);


  return keys;

}


/* ==========================================
   06. ACCOUNT MEDIA CLEANUP
========================================== */

async function cleanup(uid, isReferenced) {

  const owner = ownerHash(uid);

  const prefix = `${PREFIX}${owner}/`;

  const { bucket } = getConfig();

  const keys = await listOwned(prefix);

  const review = [];

  let removed = 0;

  let deferred = false;


  for (const key of keys) {


    /* VALIDATE MEDIA KEY */

    const tail = key.slice(prefix.length);

    if (

      !/^(avatar|cover|post-image|post-video|chat-image|chat-video)\/[a-f0-9-]{36}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(tail)

    ) {

      review.push(key);

      continue;

    }


    /* BATCH LIMIT */

    if (removed >= 20) {

      deferred = true;

      break;

    }


    /* VERIFY OBJECT OWNERSHIP */

    const head = await send(

      new HeadObjectCommand({

        Bucket: bucket,

        Key: key

      })

    );


    if (

      head.Metadata?.["lsp-owner"] !== owner ||

      head.Metadata?.["lsp-schema"] !== "v31" ||

      await isReferenced(key)

    ) {

      review.push(key);

      continue;

    }


    /* DELETE VERIFIED OBJECT */

    await send(

      new DeleteObjectCommand({

        Bucket: bucket,

        Key: key

      })

    );


    removed++;

  }


  /* Verify again on the next pass */

  return {

    state:

      !keys.length
        ? "done"
        : removed || deferred
          ? "pending"
          : "review",

    remaining: Math.max(
      0,
      keys.length - removed
    ),

    review: review.slice(0, 20)

  };

}


/* ==========================================
   DATABASE ENGINE V3.0
   V21C.2 - PROFILE MEDIA OWNERSHIP
========================================== */

function profileMediaKey(uid, kind, value) {

  const owner = ownerHash(uid);

  if (kind !== "avatar" && kind !== "cover") {

    throw new Error("PROFILE_MEDIA_KIND_DENIED");

  }

  if (
    typeof value !== "string" ||
    !value ||
    value.length > 2048 ||
    value !== value.trim()
  ) {

    throw new Error("PROFILE_MEDIA_URL_INVALID");

  }

  const { publicUrl } = getConfig();

  let parsed;

  try {

    parsed = new URL(value);

  } catch {

    throw new Error("PROFILE_MEDIA_URL_INVALID");

  }

  if (
    parsed.protocol !== "https:" ||
    parsed.origin !== publicUrl ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {

    throw new Error("PROFILE_MEDIA_ORIGIN_DENIED");

  }

  const prefix = `${PREFIX}${owner}/${kind}/`;

  const key = parsed.pathname.slice(1);

  if (!key.startsWith(prefix)) {

    throw new Error("PROFILE_MEDIA_OWNER_DENIED");

  }

  const filename = key.slice(prefix.length);

  const validFilename =
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp|gif)$/;

  if (!validFilename.test(filename)) {

    throw new Error("PROFILE_MEDIA_KEY_INVALID");

  }

  if (value !== `${publicUrl}/${key}`) {

    throw new Error("PROFILE_MEDIA_URL_INVALID");

  }

  return {
    owner,
    key,
    url: value,
    kind
  };

}


/* ==========================================
   VERIFY PHYSICAL R2 OBJECT
========================================== */

async function verifyProfileMedia(uid, kind, value) {

  const media = profileMediaKey(
    uid,
    kind,
    value
  );

  const { bucket } = getConfig();

  let head;

  try {

    head = await send(

      new HeadObjectCommand({

        Bucket: bucket,

        Key: media.key

      }),

      10000

    );

  } catch (error) {

    if (
      error?.$metadata?.httpStatusCode === 404 ||
      error?.name === "NotFound" ||
      error?.name === "NoSuchKey"
    ) {

      throw new Error("PROFILE_MEDIA_NOT_FOUND");

    }

    throw new Error("PROFILE_MEDIA_VERIFY_UNAVAILABLE");

  }

  if (
    head.Metadata?.["lsp-owner"] !== media.owner ||
    head.Metadata?.["lsp-schema"] !== "v31"
  ) {

    throw new Error("PROFILE_MEDIA_METADATA_DENIED");

  }

  const expectedTypes = {

    jpg: "image/jpeg",

    png: "image/png",

    webp: "image/webp",

    gif: "image/gif"

  };

  const extension =
    media.key.split(".").pop();

  if (

    head.ContentType !== expectedTypes[extension] ||

    !Number.isSafeInteger(head.ContentLength) ||

    head.ContentLength <= 0

  ) {

    throw new Error("PROFILE_MEDIA_CONTENT_DENIED");

  }

  return Object.freeze({

    verified: true,

    uid,

    kind: media.kind,

    key: media.key,

    url: media.url

  });

}


/* ==========================================
   V21F.5D - VERIFIED OWNED MEDIA
   SOCIAL POST / CHAT MEDIA
========================================== */

async function verifyOwnedMedia(uid, kind, url) {

  if (
    !KINDS.has(kind) ||
    typeof url !== "string" ||
    url.length > 2048
  ) {
    throw new Error("INVALID_MEDIA_URL");
  }

  const owner = ownerHash(uid);

  const { bucket, publicUrl } = getConfig();

  const prefix =
    `${publicUrl}/${PREFIX}${owner}/${kind}/`;

  if (!url.startsWith(prefix)) {
    throw new Error("MEDIA_OWNER_MISMATCH");
  }

  const filename = url.slice(prefix.length);

  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(jpg|png|webp|gif|mp4|webm|mov)$/
      .test(filename)
  ) {
    throw new Error("INVALID_MEDIA_FILENAME");
  }

  const key =
    `${PREFIX}${owner}/${kind}/${filename}`;

  const result = await send(

    new HeadObjectCommand({

      Bucket: bucket,

      Key: key

    }),

    5000

  );

  const mime = result.ContentType;

  const ext = Object.hasOwn(TYPES, mime)
    ? TYPES[mime]
    : null;

  if (
    !ext ||
    !filename.endsWith("." + ext) ||
    result.Metadata?.["lsp-owner"] !== owner ||
    result.Metadata?.["lsp-schema"] !== "v31" ||
    !Number.isSafeInteger(result.ContentLength) ||
    result.ContentLength <= 0 ||
    result.ContentLength > 30 * 1024 * 1024 ||
    (
      kind.endsWith("video")
        ? !mime.startsWith("video/")
        : !mime.startsWith("image/")
    )
  ) {
    throw new Error("MEDIA_VERIFICATION_FAILED");
  }

  return url;

}




/* ==========================================
   PRODUCT MEDIA OWNERSHIP VERIFICATION
========================================== */

async function verifyProductMedia(uid, value) {

  const owner = ownerHash(uid);

  if (

    typeof value !== "string" ||
    value.length > 2048 ||
    value !== value.trim()

  ) {

    throw new Error("PRODUCT_MEDIA_URL_INVALID");

  }

  const { bucket, publicUrl } = getConfig();

  const parsed = new URL(value);

  const prefix =
    `${PREFIX}${owner}/product-image/`;

  const key = parsed.pathname.slice(1);

  if (

    parsed.protocol !== "https:" ||

    parsed.origin !== publicUrl ||

    parsed.username ||

    parsed.password ||

    parsed.search ||

    parsed.hash ||

    !key.startsWith(prefix) ||

    value !== `${publicUrl}/${key}`

  ) {

    throw new Error("PRODUCT_MEDIA_OWNER_DENIED");

  }

  const filename = key.slice(prefix.length);

  if (

    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.(jpg|png|webp|gif)$/
      .test(filename)

  ) {

    throw new Error("PRODUCT_MEDIA_KEY_INVALID");

  }

  const head = await send(

    new HeadObjectCommand({

      Bucket: bucket,

      Key: key

    }),

    5000

  );

  const types = {

    jpg: "image/jpeg",

    png: "image/png",

    webp: "image/webp",

    gif: "image/gif"

  };

  const extension = filename.split(".").pop();

  if (

    head.Metadata?.["lsp-owner"] !== owner ||

    head.Metadata?.["lsp-schema"] !== "v31" ||

    head.ContentType !== types[extension] ||

    !Number.isSafeInteger(head.ContentLength) ||

    head.ContentLength <= 0 ||

    head.ContentLength > 5 * 1024 * 1024

  ) {

    throw new Error("PRODUCT_MEDIA_CONTENT_DENIED");

  }

  return true;

}

/* ==========================================
   EXPORT MODULE
========================================== */



module.exports = {

  upload,

  cleanup,

  profileMediaKey,

  verifyProfileMedia,

  verifyOwnedMedia,
  
  verifyProductMedia,

};