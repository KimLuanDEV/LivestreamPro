"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.9H

   COMMIT JOURNAL OFFSITE BACKUP

   AES-256-GCM
   PINNED SHA256
   CONDITIONAL R2 UPLOAD
   ISOLATED RECOVERY
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const VERSION = "V3.0I.4C.3G.4D.9H";

const DATA = "/opt/render/project/data";

const MAGIC = Buffer.from("LSPJRN1\n", "ascii");

const MAX_FILE = 256 * 1024;

const MAX_ARCHIVE = 2 * 1024 * 1024;


/* ==========================================
   APPROVED JOURNAL CHECKSUMS
========================================== */

const PINS = Object.freeze({

  "wallet-migration-v3-commit-journal.json":
    "fb5b89a065cc29ca45323136e6d71fa72aefa4da6c5e08b35cf4e5daffd5ab56",

  "social-migration-v3-commit-journal.json":
    "f2c7e41f02c500b31219486b7e54c490b5700a802395f9082241d8baf5e125f2",

  "game-migration-v3-commit-journal.json":
    "10c6d1adfe2c0201a1cb501f4eed783585fbd0581de3683018fc29107b8a9ae5"

});

const sha = b => crypto
  .createHash("sha256")
  .update(b)
  .digest("hex");

const KEY =
  "livestreampro/migration-journals/v1/" +
  sha(JSON.stringify(PINS)) +
  ".lspenc";


/* ==========================================
   HELPERS
========================================== */

function check(ok, code) {

  if (!ok) {

    const e = new Error(code);

    e.code = code;

    throw e;

  }

}

function pass(name) {

  console.log("[CHECK]", name, "PASS");

}


/* ==========================================
   SAFE ORIGINAL JOURNAL READER
========================================== */

function readPinned(dir, name, digest) {

  const fd = fs.openSync(

    path.join(dir, name),

    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW

  );

  let raw;

  try {

    const a = fs.fstatSync(fd, {

      bigint: true

    });

    check(

      a.isFile() &&
      a.size > 0n &&
      a.size <= BigInt(MAX_FILE) &&

      a.uid === BigInt(process.getuid()) &&

      (a.mode & 0o777n) === 0o600n,

      "JOURNAL_FILE_INVALID"

    );

    raw = Buffer.alloc(Number(a.size));

    let offset = 0;

    while (offset < raw.length) {

      const n = fs.readSync(

        fd,
        raw,
        offset,
        raw.length - offset,
        offset

      );

      check(n > 0, "JOURNAL_SHORT_READ");

      offset += n;

    }

    const b = fs.fstatSync(fd, {

      bigint: true

    });

    const c = fs.lstatSync(

      path.join(dir, name),

      { bigint: true }

    );

    for (const k of [

      "dev",
      "ino",
      "size",
      "mtimeNs",
      "ctimeNs",
      "mode",
      "uid"

    ]) {

      check(

        a[k] === b[k] &&
        a[k] === c[k],

        "JOURNAL_SOURCE_CHANGED"

      );

    }

    check(

      sha(raw) === digest,

      "JOURNAL_SHA256_MISMATCH"

    );

    return raw;

  } catch (e) {

    raw?.fill(0);

    throw e;

  } finally {

    fs.closeSync(fd);

  }

}


/* ==========================================
   BUILD EXACT JOURNAL PAYLOAD
========================================== */

function makePayload(pins, read) {

  const files = Object.entries(pins).map(

    ([name, digest]) => {

      const raw = read(name, digest);

      try {

        check(

          raw.length > 0 &&
          raw.length <= MAX_FILE &&
          sha(raw) === digest,

          "JOURNAL_PAYLOAD_MISMATCH"

        );

        return {

          name,

          sha256: digest,

          content: raw.toString("base64")

        };

      } finally {

        raw.fill(0);

      }

    }

  );

  return Buffer.from(

    JSON.stringify({

      format: 1,

      files

    }),

    "utf8"

  );

}


/* ==========================================
   AES-256-GCM ENCRYPTION
========================================== */

function encrypt(raw, key) {

  const iv = crypto.randomBytes(12);

  const aad = Buffer.concat([MAGIC, iv]);

  const cipher = crypto.createCipheriv(

    "aes-256-gcm",

    key,

    iv

  );

  cipher.setAAD(aad);

  const body = Buffer.concat([

    cipher.update(raw),

    cipher.final()

  ]);

  const result = Buffer.concat([

    aad,

    cipher.getAuthTag(),

    body

  ]);

  check(

    result.length <= MAX_ARCHIVE,

    "ARCHIVE_SIZE_LIMIT"

  );

  return result;

}


/* ==========================================
   AUTHENTICATE AND DECRYPT ARCHIVE
========================================== */

function decode(encrypted, key, pins = PINS) {

  check(

    encrypted.length > 36 &&

    encrypted.length <= MAX_ARCHIVE &&

    encrypted.subarray(0, 8).equals(MAGIC),

    "ARCHIVE_HEADER_INVALID"

  );

  const decipher = crypto.createDecipheriv(

    "aes-256-gcm",

    key,

    encrypted.subarray(8, 20)

  );

  decipher.setAAD(

    encrypted.subarray(0, 20)

  );

  decipher.setAuthTag(

    encrypted.subarray(20, 36)

  );

  let first;

  let last;

  let plain;

  const out = new Map();

  try {

    first = decipher.update(

      encrypted.subarray(36)

    );

    last = decipher.final();

    plain = Buffer.concat([first, last]);

    const data = JSON.parse(

      plain.toString("utf8")

    );

    const expected = Object.entries(pins);

    check(

      data.format === 1 &&

      Array.isArray(data.files) &&

      data.files.length === expected.length,

      "ARCHIVE_MANIFEST_INVALID"

    );

    for (let i = 0; i < expected.length; i++) {

      const [name, digest] = expected[i];

      const f = data.files[i];

      check(

        f &&

        f.name === name &&

        f.sha256 === digest &&

        typeof f.content === "string",

        "ARCHIVE_ENTRY_INVALID"

      );

      const raw = Buffer.from(

        f.content,

        "base64"

      );

      out.set(name, raw);

      check(

        raw.length > 0 &&

        raw.length <= MAX_FILE &&

        raw.toString("base64") === f.content &&

        sha(raw) === digest,

        "ARCHIVE_ENTRY_SHA256_MISMATCH"

      );

    }

    return out;

  } catch (e) {

    for (const b of out.values()) {

      b.fill(0);

    }

    throw e;

  } finally {

    first?.fill(0);

    last?.fill(0);

    plain?.fill(0);

  }

}


/* ==========================================
   SYNTHETIC CRYPTOGRAPHIC SELF TEST
========================================== */

function selfTest() {

  const value = Buffer.from(

    '{"synthetic":true}'

  );

  const pins = {

    "test.json": sha(value)

  };

  const key = crypto.randomBytes(32);

  const wrong = crypto.randomBytes(32);

  const raw = makePayload(

    pins,

    () => Buffer.from(value)

  );

  const enc = encrypt(raw, key);

  const decoded = decode(enc, key, pins);

  assert.ok(

    decoded.get("test.json").equals(value)

  );

  pass("AES_GCM_ROUND_TRIP");


  const tampered = Buffer.from(enc);

  tampered[tampered.length - 1] ^= 1;

  assert.throws(

    () => decode(tampered, key, pins)

  );

  pass("TAMPER_REJECTED");


  assert.throws(

    () => decode(enc, wrong, pins)

  );

  pass("WRONG_KEY_REJECTED");


  assert.throws(

    () => decode(

      enc.subarray(0, -1),

      key,

      pins

    )

  );

  pass("TRUNCATION_REJECTED");


  assert.throws(

    () => decode(enc, key, {

      "other.json": sha(value)

    })

  );

  pass("UNEXPECTED_FILENAME_REJECTED");


  assert.throws(

    () => decode(enc, key, {

      "test.json": "0".repeat(64)

    })

  );

  pass("WRONG_PIN_REJECTED");


  for (const b of [

    key,
    wrong,
    raw,
    value,

    ...decoded.values()

  ]) {

    b.fill(0);

  }

  console.log(

    "[RESULT] PASS_JOURNAL_CRYPTO_SELF_TEST"

  );

}


/* ==========================================
   CLOUDFLARE R2 CONFIGURATION
========================================== */

function setupR2() {

  const e = process.env;

  check(

    e.LSP_R2_BACKUP_ENABLED === "true" &&

    /^[a-f0-9]{32}$/i.test(

      e.LSP_R2_BACKUP_ACCOUNT_ID || ""

    ) &&

    e.LSP_R2_BACKUP_BUCKET &&

    e.LSP_R2_BACKUP_ACCESS_KEY_ID &&

    e.LSP_R2_BACKUP_SECRET_ACCESS_KEY,

    "R2_CONFIG_REQUIRED"

  );

  const sdk = require("@aws-sdk/client-s3");

  const client = new sdk.S3Client({

    region: "auto",

    endpoint:

      `https://${e.LSP_R2_BACKUP_ACCOUNT_ID}.r2.cloudflarestorage.com`,

    forcePathStyle: true,

    maxAttempts: 2,

    requestChecksumCalculation:

      "WHEN_REQUIRED",

    responseChecksumValidation:

      "WHEN_REQUIRED",

    credentials: {

      accessKeyId:

        e.LSP_R2_BACKUP_ACCESS_KEY_ID,

      secretAccessKey:

        e.LSP_R2_BACKUP_SECRET_ACCESS_KEY

    }

  });

  return {

    sdk,

    client,

    bucket: e.LSP_R2_BACKUP_BUCKET

  };

}


/* ==========================================
   BOUNDED R2 DOWNLOAD
========================================== */

async function download(r) {

  const signal = AbortSignal.timeout(60000);

  let body;

  const abort = () => body?.destroy?.();

  try {

    const obj = await r.client.send(

      new r.sdk.GetObjectCommand({

        Bucket: r.bucket,

        Key: KEY

      }),

      { abortSignal: signal }

    );

    body = obj.Body;

    signal.addEventListener(

      "abort",

      abort,

      { once: true }

    );

    signal.throwIfAborted();

    check(

      body &&

      Number.isSafeInteger(obj.ContentLength) &&

      obj.ContentLength > 36 &&

      obj.ContentLength <= MAX_ARCHIVE,

      "REMOTE_SIZE_INVALID"

    );

    const chunks = [];

    let total = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

      total += chunk.length;

      check(

        total <= obj.ContentLength,

        "REMOTE_SIZE_LIMIT"

      );

      chunks.push(Buffer.from(chunk));

    }

    signal.throwIfAborted();

    const enc = Buffer.concat(chunks, total);

    check(

      total === obj.ContentLength &&

      sha(enc) === obj.Metadata?.sha256,

      "REMOTE_SHA256_MISMATCH"

    );

    return enc;

  } finally {

    signal.removeEventListener("abort", abort);

    body?.destroy?.();

  }

}


/* ==========================================
   BACKUP / VERIFY / RECOVERY ENGINE
========================================== */

async function main() {

  const mode = process.argv[2];

  check(

    process.argv.length === 3 &&

    [

      "--self-test",

      "--backup",

      "--verify",

      "--recover-test"

    ].includes(mode),

    "INVALID_MODE"

  );

  if (mode === "--self-test") {

    return selfTest();

  }

  const keyText =

    process.env.LSP_JOURNAL_BACKUP_KEY || "";

  check(

    /^[a-f0-9]{64}$/i.test(keyText),

    "JOURNAL_KEY_REQUIRED"

  );

  check(

    keyText.toLowerCase() !==

      (process.env.LSP_PG_BACKUP_KEY || "")
        .toLowerCase(),

    "SEPARATE_JOURNAL_KEY_REQUIRED"

  );

  const key = Buffer.from(keyText, "hex");

  let r;

  let plain;

  let encrypted;

  let remote;

  let files;

  let work;

  let uploaded = false;

  let reused = false;

  try {

    /* ======================================
       CAPTURE PINNED ORIGINAL JOURNALS
    ====================================== */

    if (mode === "--backup") {

      const registry = require(

        "./lsp-migration-baseline"

      );

      check(

        registry.ACTIVE_REVISION ===
          "GAME_RECONCILIATION" &&

        registry.getBaseline(18) ===

          "36e9c50889fea718ae9934d4751696c4ac137037e4fd8cafcb12541dada23f24",

        "ACTIVE_BASELINE_REQUIRED"

      );

      for (const [i, a] of [

        registry.WALLET_APPROVAL,

        registry.SOCIAL_APPROVAL,

        registry.GAME_APPROVAL

      ].entries()) {

        check(

          a?.synchronizationCommitted === true &&

          a.commitJournalSha256 ===
            Object.values(PINS)[i],

          "REGISTRY_JOURNAL_PIN_MISMATCH"

        );

      }

      plain = makePayload(

        PINS,

        (name, digest) =>

          readPinned(DATA, name, digest)

      );

      pass("ALL_3_ORIGINAL_JOURNALS_PINNED");

      encrypted = encrypt(plain, key);

      plain.fill(0);

      const local = decode(encrypted, key);

      for (const b of local.values()) {

        b.fill(0);

      }

      pass("LOCAL_ENCRYPTION_READBACK");

    }

    r = setupR2();


    /* ======================================
       CONDITIONAL UPLOAD — NO OVERWRITE
    ====================================== */

    if (mode === "--backup") {

      try {

        await r.client.send(

          new r.sdk.PutObjectCommand({

            Bucket: r.bucket,

            Key: KEY,

            Body: encrypted,

            ContentLength: encrypted.length,

            ContentType:

              "application/octet-stream",

            IfNoneMatch: "*",

            CacheControl:

              "private, no-store",

            Metadata: {

              sha256: sha(encrypted),

              format: "lsp-journal-v1"

            }

          }),

          {

            abortSignal:

              AbortSignal.timeout(60000)

          }

        );

        uploaded = true;

      } catch (e) {

        if (

          e.$metadata?.httpStatusCode !== 412

        ) {

          throw e;

        }

        reused = true;

      }

    }


    /* ======================================
       INDEPENDENT R2 READBACK
    ====================================== */

    remote = await download(r);

    pass("R2_FULL_DOWNLOAD_SHA256");

    if (uploaded) {

      check(

        remote.equals(encrypted),

        "R2_EXACT_BYTE_MISMATCH"

      );

    }

    files = decode(remote, key);

    pass("R2_AES_GCM_AND_ALL_3_JOURNALS");


    /* ======================================
       VERIFY ORIGINAL SOURCE UNCHANGED
    ====================================== */

    if (mode === "--backup") {

      for (const [name, digest] of

        Object.entries(PINS)

      ) {

        const current = readPinned(

          DATA,

          name,

          digest

        );

        try {

          check(

            current.equals(files.get(name)),

            "FINAL_SOURCE_MISMATCH"

          );

        } finally {

          current.fill(0);

        }

      }

      pass("ORIGINAL_JOURNALS_UNCHANGED");

    }


    /* ======================================
       ISOLATED RECOVERY TEST

       NEVER RESTORE OVER PRODUCTION
    ====================================== */

    if (mode === "--recover-test") {

      work = fs.mkdtempSync(

        "/dev/shm/lsp-journal-recovery-"

      );

      fs.chmodSync(work, 0o700);

      for (const [name, raw] of files) {

        fs.writeFileSync(

          path.join(work, name),

          raw,

          {

            flag: "wx",

            mode: 0o600

          }

        );

        const recovered = readPinned(

          work,

          name,

          PINS[name]

        );

        try {

          check(

            raw.equals(recovered),

            "RECOVERY_BYTE_MISMATCH"

          );

        } finally {

          recovered.fill(0);

        }

        pass("RECOVERED_" + name);

      }

      fs.rmSync(work, {

        recursive: true,

        force: true

      });

      work = undefined;

      pass("ISOLATED_RECOVERY_CLEANUP");

    }


    /* ======================================
       FINAL REPORT
    ====================================== */

    console.log(

      "\n[JOURNAL OFFSITE REPORT]"

    );

    console.log(JSON.stringify({

      version: VERSION,

      mode,

      objectKey: KEY,

      encryptedBytes:
        remote.length,

      encryptedSha256:
        sha(remote),

      journalsVerified:
        files.size,

      journalHashes: PINS,

      uploaded,

      existingObjectReused: reused,

      exactUploadReadbackVerified:
        uploaded,

      remoteAuthenticated: true,

      isolatedRecoveryVerified:

        mode === "--recover-test",

      originalJournalsRequired:

        mode === "--backup",

      originalJournalsModified: false,

      databaseRowsModified: false,

      productionCutover: false,

      status:

        mode === "--recover-test"

          ? "PASS_JOURNAL_ISOLATED_RECOVERY"

          : mode === "--backup"

            ? "PASS_JOURNAL_OFFSITE_BACKUP"

            : "PASS_JOURNAL_REMOTE_VERIFY"

    }, null, 2));

  } finally {

    if (work) {

      fs.rmSync(work, {

        recursive: true,

        force: true

      });

    }

    for (const b of [

      key,

      plain,

      encrypted,

      remote,

      ...(files?.values() || [])

    ]) {

      b?.fill(0);

    }

    r?.client.destroy();

  }

}

main().catch(e => {

  process.exitCode = 1;

  console.error(

    "[JOURNAL OFFSITE] FAILED",

    String(e.code || e.name || "UNKNOWN")

      .replace(/[^a-zA-Z0-9_-]/g, "_")

      .slice(0, 100)

  );

});