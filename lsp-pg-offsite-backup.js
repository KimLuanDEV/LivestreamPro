/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0H.6C

   POSTGRESQL OFFSITE BACKUP
   CLOUDFLARE R2
   CONDITIONAL OBJECT CREATION
   END-TO-END INTEGRITY VERIFICATION

   NO PLAINTEXT UPLOAD
   NO AUTOMATIC DELETION
========================================== */

"use strict";

const path = require("node:path");

const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand
} = require("@aws-sdk/client-s3");

const backup = require("./lsp-pg-backup");

const VERSION = "V3.0H.6C";

const R2_PREFIX = "livestreampro/postgresql/";


/* ==========================================
   HELPERS
========================================== */

function ensure(condition, code) {

  if (!condition) {

    const error = new Error(code);

    error.code = code;

    throw error;

  }

}

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   VALIDATE ENVIRONMENT
========================================== */

function createR2Client() {

  const env = process.env;

  const account =
    env.LSP_R2_BACKUP_ACCOUNT_ID || "";

  const bucket =
    env.LSP_R2_BACKUP_BUCKET || "";

  const accessKeyId =
    env.LSP_R2_BACKUP_ACCESS_KEY_ID || "";

  const secretAccessKey =
    env.LSP_R2_BACKUP_SECRET_ACCESS_KEY || "";


  ensure(
    env.LSP_R2_BACKUP_ENABLED === "true",
    "R2_BACKUP_DISABLED"
  );

  ensure(
    /^[a-f0-9]{32}$/i.test(account),
    "INVALID_R2_ACCOUNT"
  );

  ensure(
    /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/
      .test(bucket),
    "INVALID_R2_BUCKET"
  );

  ensure(
    accessKeyId && secretAccessKey,
    "R2_CREDENTIALS_MISSING"
  );


  const client = new S3Client({

    region: "auto",

    endpoint:

      `https://${account}.r2.cloudflarestorage.com`,

    credentials: {

      accessKeyId,

      secretAccessKey

    },

    forcePathStyle: true,

    maxAttempts: 2,

    requestChecksumCalculation:
      "WHEN_REQUIRED",

    responseChecksumValidation:
      "WHEN_REQUIRED"

  });

  pass("R2_CONFIGURATION");

  return {

    client,

    bucket

  };

}


/* ==========================================
   VERIFIED LOCAL BACKUP
========================================== */

function loadLocalBackup(filename, key) {

  ensure(

    typeof filename === "string" &&

    backup.BACKUP_PATTERN.test(filename),

    "INVALID_BACKUP_FILENAME"

  );

  backup.prepareDirectory(false);

  const localFile = path.join(

    backup.BACKUP_DIR,

    filename

  );

  const encrypted =
    backup.readEncryptedFile(localFile);


  ensure(

    encrypted.length > 0 &&

    encrypted.length <=
      backup.MAX_ENCRYPTED_BYTES,

    "INVALID_LOCAL_BACKUP_SIZE"

  );


  /* Verify actual encrypted bytes */

  const metadata = backup.verifyEncrypted(

    encrypted,

    key

  );

  const digest = backup.sha256(encrypted);

  pass("LOCAL_BACKUP_INTEGRITY");

  return {

    filename,

    encrypted,

    digest,

    metadata

  };

}


/* ==========================================
   CONDITIONAL R2 UPLOAD

   NEVER OVERWRITE AN EXISTING OBJECT
========================================== */

async function uploadBackup(
  client,
  bucket,
  objectKey,
  local
) {

  const command = new PutObjectCommand({

    Bucket: bucket,

    Key: objectKey,

    Body: local.encrypted,

    ContentLength:
      local.encrypted.length,

    ContentType:
      "application/octet-stream",

    CacheControl:
      "private, no-store",

    IfNoneMatch: "*",

    Metadata: {

      sha256: local.digest,

      format: "lsp-pg-encrypted-v1",

      encryption: "aes-256-gcm"

    }

  });


  /* ========================================
     VERIFY CONDITIONAL REQUEST HEADER

     Reject the upload if the installed SDK
     does not serialize IfNoneMatch.
  ======================================== */

  command.middlewareStack.add(

    next => async args => {

      const headers =
        args.request?.headers || {};

      const condition = Object.entries(
        headers
      ).find(
        ([name]) =>
          name.toLowerCase() ===
          "if-none-match"
      );

      ensure(

        condition?.[1] === "*",

        "CONDITIONAL_UPLOAD_UNSUPPORTED"

      );

      return next(args);

    },

    {

      step: "build",

      priority: "low",

      name: "lspConditionalBackupGuard"

    }

  );


  try {

    await client.send(command, {

      abortSignal:
        AbortSignal.timeout(60000)

    });

    pass("R2_CONDITIONAL_UPLOAD");

    return {

      uploaded: true,

      alreadyExisted: false

    };

  } catch (error) {

    /* Existing object must still be verified */

    if (

      error?.$metadata?.httpStatusCode === 412

    ) {

      console.log(

        "[R2] OBJECT_ALREADY_EXISTS"

      );

      return {

        uploaded: false,

        alreadyExisted: true

      };

    }

    throw error;

  }

}


/* ==========================================
   DOWNLOAD WITH STRICT SIZE LIMIT

   No temporary plaintext file.
========================================== */

async function downloadBackup(
  client,
  bucket,
  objectKey,
  expectedBytes
) {

  const signal = AbortSignal.timeout(
    60000
  );

/* ==========================================
   R2 OBJECT LOOKUP V3.0H.7A
========================================== */

let result;

try {

  result = await client.send(

    new GetObjectCommand({

      Bucket: bucket,

      Key: objectKey

    }),

    {

      abortSignal: signal

    }

  );

} catch (error) {

  const status =
    error?.$metadata?.httpStatusCode;

  const name = String(
    error?.name || ""
  );

  const code = String(
    error?.Code || error?.code || ""
  );

  /*
     Only treat a confirmed missing object
     as permission to attempt an upload.

     Never treat AccessDenied, timeout or
     missing bucket as a missing object.
  */

  if (

    status === 404 &&

    (
      name === "NoSuchKey" ||
      code === "NoSuchKey"
    )

  ) {

    const missing = new Error(
      "R2_OBJECT_MISSING"
    );

    missing.code =
      "R2_OBJECT_MISSING";

    throw missing;

  }

  throw error;

}

  const body = result.Body;

  try {

    ensure(

      body &&
      typeof body[Symbol.asyncIterator]
        === "function",

      "INVALID_R2_RESPONSE_BODY"

    );


    ensure(

      Number.isSafeInteger(
        result.ContentLength
      ) &&

      result.ContentLength ===
        expectedBytes &&

      result.ContentLength <=
        backup.MAX_ENCRYPTED_BYTES,

      "REMOTE_BACKUP_SIZE_MISMATCH"

    );


    const chunks = [];

    let totalBytes = 0;


    for await (const chunk of body) {

      signal.throwIfAborted();

      const bytes = Buffer.isBuffer(chunk)

        ? chunk

        : Buffer.from(chunk);

      totalBytes += bytes.length;


      ensure(

        totalBytes <= expectedBytes &&

        totalBytes <=
          backup.MAX_ENCRYPTED_BYTES,

        "REMOTE_DOWNLOAD_LIMIT_EXCEEDED"

      );

      chunks.push(bytes);

    }


    ensure(

      totalBytes === expectedBytes,

      "REMOTE_DOWNLOAD_INCOMPLETE"

    );

    pass("R2_FULL_OBJECT_DOWNLOAD");


    return {

      encrypted: Buffer.concat(
        chunks,
        totalBytes
      ),

      contentLength: totalBytes,

      metadata: result.Metadata || {},

      lastModified:

        result.LastModified instanceof Date

          ? result.LastModified.toISOString()

          : null

    };

  } finally {

    if (typeof body?.destroy === "function") {

      body.destroy();

    }

  }

}


/* ==========================================
   END-TO-END INTEGRITY VERIFICATION
========================================== */

function verifyRemoteBackup(
  remote,
  local,
  key
) {

  const remoteSha256 =
    backup.sha256(remote.encrypted);


  /* Compare independently calculated hashes */

  ensure(

    remoteSha256 === local.digest,

    "R2_SHA256_MISMATCH"

  );

  pass("R2_SHA256_INTEGRITY");


  /* Compare all bytes directly */

  ensure(

    remote.encrypted.equals(
      local.encrypted
    ),

    "R2_BYTE_COMPARISON_FAILED"

  );

  pass("R2_EXACT_BYTE_COMPARISON");


  /* Verify server-side object metadata */

  ensure(

    remote.metadata.sha256 ===
      local.digest,

    "R2_METADATA_SHA256_MISMATCH"

  );

  ensure(

    remote.metadata.format ===
      "lsp-pg-encrypted-v1" &&

    remote.metadata.encryption ===
      "aes-256-gcm",

    "R2_METADATA_FORMAT_MISMATCH"

  );

  pass("R2_OBJECT_METADATA");


  /* ========================================
     VERIFY REMOTE ENCRYPTED ARCHIVE

     GCM Authentication
     Original Dump SHA-256
     Database Fingerprint
     Full PG Restore Archive Read
  ======================================== */

  const verified = backup.verifyEncrypted(

    remote.encrypted,

    key

  );


  ensure(

    verified.dumpSha256 ===
      local.metadata.dumpSha256 &&

    verified.databaseFingerprint ===
      local.metadata.databaseFingerprint &&

verified.tablesVerified ===
  local.metadata.tablesVerified &&

(verified.manifestVersion ?? 1) ===
  (local.metadata.manifestVersion ?? 1),

"REMOTE_DATABASE_FINGERPRINT_MISMATCH"

  );

  pass("R2_ENCRYPTION_AUTHENTICATION");

  pass("R2_DATABASE_FINGERPRINT");

  pass("R2_ARCHIVE_INTEGRITY");


  return {

    remoteSha256,

    databaseFingerprint:
      verified.databaseFingerprint,

    dumpSha256:
      verified.dumpSha256,

manifestVersion:
  verified.manifestVersion ?? 1,

tablesVerified:
  verified.tablesVerified

  };

}


/* ==========================================
   OFFSITE BACKUP ENGINE
========================================== */

async function run(mode, filename) {

  let key;
  let client;


  try {

    key = backup.getKey();

    pass("BACKUP_KEY_VALIDATION");


    const local = loadLocalBackup(

      filename,

      key

    );


    const connection = createR2Client();

    client = connection.client;

    const bucket = connection.bucket;

    const objectKey =
      R2_PREFIX + local.filename;


    let upload = {

      uploaded: false,

      alreadyExisted: null

    };


    if (mode === "--upload") {

      upload = await uploadBackup(

        client,

        bucket,

        objectKey,

        local

      );

    }


    /* Always download the actual object */

    const remote = await downloadBackup(

      client,

      bucket,

      objectKey,

      local.encrypted.length

    );


    const verification = verifyRemoteBackup(

      remote,

      local,

      key

    );


    console.log(

      "\n[POSTGRESQL OFFSITE BACKUP REPORT]"

    );


    console.log(

      JSON.stringify({

        version: VERSION,

        mode,

        filename: local.filename,

        objectKey,

        storageProvider:
          "Cloudflare R2",

        encryptedBytes:
          local.encrypted.length,

        remoteBytes:
          remote.contentLength,

        localSha256:
          local.digest,

        remoteSha256:
          verification.remoteSha256,

        dumpSha256:
          verification.dumpSha256,

        databaseFingerprint:
          verification.databaseFingerprint,

   manifestVersion:
  verification.manifestVersion,

tablesVerified:
  verification.tablesVerified,

        lastModified:
          remote.lastModified,

        uploaded:
          upload.uploaded,

        alreadyExisted:
          upload.alreadyExisted,

        overwritePerformed: false,

        localArchiveVerified: true,

        remoteDownloadVerified: true,

        remoteEncryptionVerified: true,

        remoteArchiveVerified: true,

        byteComparisonPassed: true,

        r2UploadVerified: true,

        endToEndIntegrity: true,

        plaintextUploaded: false,

        backupDeleted: false,

        restoreVerified: false,

        productionCutover: false,

        status: "PASS_OFFSITE_BACKUP"

      }, null, 2)

    );


    console.log(

      "[LSP DATABASE V3.0H.6C] ALL CHECKS PASS"

    );

    console.log(

      "[LSP DATABASE V3.0H.6C] OFFSITE BACKUP VERIFIED"

    );

    console.log(

      "[LSP DATABASE V3.0H.6C] PRODUCTION DATA NOT MODIFIED"

    );


  } finally {

    key?.fill(0);

    client?.destroy();

  }

}


/* ==========================================
   SAFE COMMAND EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

  const filename = process.argv[3];


  console.log(

    "\n[LSP DATABASE V3.0H.6C] START"

  );

  console.log("[MODE]", mode);


  ensure(

    ["--upload", "--verify"].includes(mode),

    "INVALID_COMMAND"

  );


  await run(mode, filename);

}


/* ==========================================
   SAFE ERROR DIAGNOSTICS V3.0H.7A
========================================== */

main().catch(error => {

  process.exitCode = 1;

  function safeCode(value) {

    const text = String(value || "");

    return /^[a-zA-Z0-9_]{1,80}$/
      .test(text)

      ? text

      : null;

  }

  const status =
    error?.$metadata?.httpStatusCode;

  const code =

    safeCode(error?.code) ||

    safeCode(error?.Code) ||

    safeCode(error?.message) ||

    safeCode(error?.name) ||

    "OFFSITE_BACKUP_FAILED";


  console.error(

    "[LSP DATABASE V3.0H.6C] FAILED",

    code

  );


  console.error(

    "[OFFSITE ERROR DETAILS]",

    JSON.stringify({

      code,

      name: safeCode(error?.name),

      httpStatusCode:

        Number.isInteger(status)

          ? status

          : null,

      attempts:

        error?.$metadata?.attempts ??
          null

    })

  );

});