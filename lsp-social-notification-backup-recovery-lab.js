"use strict";

/* ==========================================
   LSP SOCIAL NOTIFICATION CENTER
   V1.0G.4C — ENCRYPTED BACKUP LAB
========================================== */

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const zlib = require("node:zlib");
const assert = require("node:assert/strict");

const { spawnSync } = require("node:child_process");

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), "lsp-notification-backup-")
);

const dataDir = path.join(tempDir, "data");

fs.mkdirSync(dataDir);

const sourceFile = path.join(
  __dirname,
  "security-database.js"
);

const labModuleFile = path.join(
  tempDir,
  "security-database-lab.js"
);

const oldKey =
  process.env.LSP_DATABASE_BACKUP_KEY;

const labKey =
  crypto.randomBytes(32).toString("hex");

process.env.LSP_DATABASE_BACKUP_KEY = labKey;

/* ==========================================
   LOAD REAL BACKUP MODULE IN ISOLATION
========================================== */

let source = fs.readFileSync(
  sourceFile,
  "utf8"
);

const marker =
  'const DATA_DIR = "/opt/render/project/data";';

if (source.split(marker).length !== 2) {

  throw new Error(
    "DATA_DIR_MARKER_NOT_UNIQUE"
  );

}

source = source.replace(

  marker,

  () => "const DATA_DIR = " +
    JSON.stringify(dataDir) + ";"

);

source += `

module.exports.__lab = {

  initializeKey,

  captureSnapshot,

  encryptBackup,

  decryptBackup,

  verifyBackup,

  validateJSON,

  BACKUP_FILES,

  REQUIRED_FILES

};

`;

fs.writeFileSync(
  labModuleFile,
  source,
  "utf8"
);

const backup = require(labModuleFile).__lab;

backup.initializeKey();

console.log("[LAB] Real backup module loaded");

console.log("[LAB] Temporary directory:", tempDir);

console.log("[LAB] Random test key initialized");

/* ==========================================
   FIXTURES
========================================== */

const dataFile = name =>
  path.join(dataDir, name);

const backupFile = path.join(
  tempDir,
  "test-backup.enc"
);

function write(name, data) {

  fs.writeFileSync(

    dataFile(name),

    JSON.stringify(data, null, 2),

    "utf8"

  );

}

function read(name) {

  return JSON.parse(

    fs.readFileSync(
      dataFile(name),
      "utf8"
    )

  );

}

function notification(overrides = {}) {

  return {

    id: crypto.randomUUID(),

    key: crypto.randomUUID(),

    type: "post-like",

    actorUid: "Bob",

    postId: "post-1",

    targetId: "",

    amount: 0,

    time: Date.now(),

    readAt: 0,

    ...overrides

  };

}

function reset() {

  for (const name of fs.readdirSync(dataDir)) {

    fs.rmSync(dataFile(name), {

      recursive: true,

      force: true

    });

  }

  fs.rmSync(backupFile, {
    force: true
  });

  write("users.json", {

    Alice: {

      profile: {

        name: "Alice",

        coins: 10000

      }

    },

    Bob: {

      profile: {

        name: "Bob",

        coins: 5000

      }

    }

  });

  write("social_posts.json", [

    {

      id: "post-1",

      uid: "Alice",

      likes: ["Bob"],

      comments: []

    }

  ]);

  write("social_notifications.json", {

    version: 1,

    users: {

      Alice: [

        notification(),

        notification({

          type: "post-comment",

          targetId: "comment-1"

        })

      ]

    }

  });

}

function capture() {

  return backup.captureSnapshot();

}

function findNotificationFile(snapshot) {

  return snapshot.files.find(

    item =>
      item.name === "social_notifications.json"

  );

}

function encodeSnapshot(snapshot) {

  const compressed = zlib.gzipSync(

    Buffer.from(
      JSON.stringify(snapshot),
      "utf8"
    )

  );

  return backup.encryptBackup(compressed);

}

function saveSnapshot(snapshot = capture()) {

  fs.writeFileSync(

    backupFile,

    encodeSnapshot(snapshot)

  );

  return backupFile;

}

function verify() {

  return backup.verifyBackup(backupFile);

}

function decodeSnapshot(filename = backupFile) {

  const encrypted =
    fs.readFileSync(filename);

  const compressed =
    backup.decryptBackup(encrypted);

  return JSON.parse(

    zlib.gunzipSync(compressed)
      .toString("utf8")

  );

}

function replaceManifestContent(item, data) {

  const raw = Buffer.from(

    JSON.stringify(data),

    "utf8"

  );

  item.content = raw.toString("base64");

  item.size = raw.length;

  item.sha256 = crypto
    .createHash("sha256")
    .update(raw)
    .digest("hex");

}


/* ==========================================
   V1.0G.4D.2 — RECOVERY CLI HELPERS
========================================== */

function runRecoveryCLI(args, key = labKey) {

  const result = spawnSync(

    process.execPath,

    [
      labModuleFile,
      ...args
    ],

    {

      cwd: tempDir,

      encoding: "utf8",

      timeout: 30000,

      windowsHide: true,

      env: {

        ...process.env,

        LSP_DATABASE_BACKUP_KEY: key,

        LSP_R2_BACKUP_ENABLED: "false"

      }

    }

  );

  if (result.error) {

    throw result.error;

  }

  assert.equal(result.signal, null);

  return {

    status: result.status,

    stdout: result.stdout || "",

    stderr: result.stderr || ""

  };

}

function assertCLISuccess(result) {

  assert.equal(

    result.status,

    0,

    result.stdout + "\n" + result.stderr

  );

}

function assertCLIFailure(result) {

  assert.ok(

    Number.isInteger(result.status) &&
    result.status !== 0,

    "RECOVERY_CLI_SHOULD_REJECT"

  );

}

function newRecoveryDirectory() {

  return path.join(

    tempDir,

    "recovery-" + crypto.randomUUID()

  );

}

function sha256(raw) {

  return crypto

    .createHash("sha256")

    .update(raw)

    .digest("hex");

}



let passed = 0;
let failed = 0;

async function test(name, handler) {

  reset();

  try {

    await handler();

    passed++;

    console.log("[PASS] " + name);

  } catch (error) {

    failed++;

    console.log(

      "[FAIL] " + name +
      " — " + error.message

    );

  }

}

/* ==========================================
   MAIN LAB
========================================== */

async function main() {

  /* ========================================
     GROUP 1 — BACKUP CAPTURE
  ======================================== */

  console.log("\n===== BACKUP CAPTURE =====");

  await test("NOTIFICATION_FILE_WHITELISTED", () => {

    assert.ok(

      backup.BACKUP_FILES.includes(
        "social_notifications.json"
      )

    );

  });

  await test("NOTIFICATION_FILE_OPTIONAL", () => {

    assert.equal(

      backup.REQUIRED_FILES.includes(
        "social_notifications.json"
      ),

      false

    );

  });

  await test("NOTIFICATION_INCLUDED_IN_SNAPSHOT", () => {

    assert.ok(

      findNotificationFile(capture())

    );

  });

  await test("NOTIFICATION_CONTENT_PRESERVED", () => {

    const item =
      findNotificationFile(capture());

    const restored = JSON.parse(

      Buffer.from(
        item.content,
        "base64"
      ).toString("utf8")

    );

    assert.deepEqual(

      restored,

      read("social_notifications.json")

    );

  });

  await test("NOTIFICATION_SIZE_CORRECT", () => {

    const item =
      findNotificationFile(capture());

    assert.equal(

      item.size,

      fs.statSync(
        dataFile("social_notifications.json")
      ).size

    );

  });

  await test("NOTIFICATION_SHA256_CORRECT", () => {

    const item =
      findNotificationFile(capture());

    const hash = crypto

      .createHash("sha256")

      .update(

        fs.readFileSync(
          dataFile("social_notifications.json")
        )

      )

      .digest("hex");

    assert.equal(item.sha256, hash);

  });

  await test("LEGACY_DATABASE_WITHOUT_NOTIFICATION", () => {

    fs.unlinkSync(

      dataFile("social_notifications.json")

    );

    const snapshot = capture();

    assert.equal(

      findNotificationFile(snapshot),

      undefined

    );

    assert.ok(

      snapshot.files.some(
        item => item.name === "users.json"
      )

    );

  });

  await test("MISSING_REQUIRED_USERS_REJECTED", () => {

    fs.unlinkSync(dataFile("users.json"));

    assert.throws(() => capture());

  });

  /* ========================================
     GROUP 2 — SCHEMA VALIDATION
  ======================================== */

  console.log("\n===== SCHEMA VALIDATION =====");

  await test("CORRUPTED_NOTIFICATION_JSON_REJECTED", () => {

    fs.writeFileSync(

      dataFile("social_notifications.json"),

      '{"version":1,"users":'

    );

    assert.throws(() => capture());

  });

  await test("INVALID_DATABASE_VERSION_REJECTED", () => {

    const db = read("social_notifications.json");

    db.version = 999;

    write("social_notifications.json", db);

    assert.throws(() => capture());

  });

  await test("INVALID_NOTIFICATION_TYPE_REJECTED", () => {

    const db = read("social_notifications.json");

    db.users.Alice[0].type = "invalid-type";

    write("social_notifications.json", db);

    assert.throws(() => capture());

  });

  await test("DUPLICATE_NOTIFICATION_ID_REJECTED", () => {

    const db = read("social_notifications.json");

    db.users.Alice[1].id =
      db.users.Alice[0].id;

    write("social_notifications.json", db);

    assert.throws(() => capture());

  });

  await test("DUPLICATE_NOTIFICATION_KEY_REJECTED", () => {

    const db = read("social_notifications.json");

    db.users.Alice[1].key =
      db.users.Alice[0].key;

    write("social_notifications.json", db);

    assert.throws(() => capture());

  });

  await test("OVER_200_NOTIFICATIONS_REJECTED", () => {

    write("social_notifications.json", {

      version: 1,

      users: {

        Alice: Array.from(

          { length: 201 },

          () => notification()

        )

      }

    });

    assert.throws(() => capture());

  });

  await test("INVALID_READ_TIMESTAMP_REJECTED", () => {

    const db = read("social_notifications.json");

    const item = db.users.Alice[0];

    item.readAt = item.time - 1;

    write("social_notifications.json", db);

    assert.throws(() => capture());

  });

  await test("EMPTY_NOTIFICATION_DATABASE_ACCEPTED", () => {

    write("social_notifications.json", {

      version: 1,

      users: {}

    });

    assert.ok(

      findNotificationFile(capture())

    );

  });

  /* ========================================
     GROUP 3 — ENCRYPTION
  ======================================== */

  console.log("\n===== ENCRYPTION =====");

  await test("AES_GCM_ROUNDTRIP", () => {

    const raw = Buffer.from(
      "Livestream Pro Backup Test"
    );

    const encrypted =
      backup.encryptBackup(raw);

    assert.deepEqual(

      backup.decryptBackup(encrypted),

      raw

    );

  });

  await test("RANDOM_IV_GENERATES_DIFFERENT_OUTPUT", () => {

    const raw = Buffer.from("same content");

    const first = backup.encryptBackup(raw);

    const second = backup.encryptBackup(raw);

    assert.equal(first.equals(second), false);

    assert.deepEqual(

      backup.decryptBackup(first),

      backup.decryptBackup(second)

    );

  });

  await test("PLAINTEXT_NOT_PRESENT_IN_ENCRYPTED_FILE", () => {

    const secret =

      "LSP_TEST_" +

      crypto.randomBytes(32).toString("hex");

    const encrypted = backup.encryptBackup(

      Buffer.from(secret)

    );

    assert.equal(

      encrypted.includes(Buffer.from(secret)),

      false

    );

  });

  await test("ENCRYPTED_BACKUP_VERIFIED", async () => {

    saveSnapshot();

    await verify();

  });

  await test("TAMPERED_CIPHERTEXT_REJECTED", async () => {

    saveSnapshot();

    const encrypted =
      fs.readFileSync(backupFile);

    encrypted[encrypted.length - 1] ^= 1;

    fs.writeFileSync(
      backupFile,
      encrypted
    );

    await assert.rejects(() => verify());

  });

  await test("TRUNCATED_BACKUP_REJECTED", async () => {

    saveSnapshot();

    const encrypted =
      fs.readFileSync(backupFile);

    fs.writeFileSync(

      backupFile,

      encrypted.subarray(0, 10)

    );

    await assert.rejects(() => verify());

  });

  /* ========================================
     GROUP 4 — MANIFEST INTEGRITY
  ======================================== */

  console.log("\n===== MANIFEST INTEGRITY =====");

  await test("CHECKSUM_MISMATCH_REJECTED", async () => {

    const snapshot = capture();

    findNotificationFile(snapshot).sha256 =
      "0".repeat(64);

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("FILE_SIZE_MISMATCH_REJECTED", async () => {

    const snapshot = capture();

    findNotificationFile(snapshot).size++;

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("DUPLICATE_MANIFEST_FILE_REJECTED", async () => {

    const snapshot = capture();

    snapshot.files.push(

      structuredClone(
        findNotificationFile(snapshot)
      )

    );

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("UNKNOWN_MANIFEST_FILENAME_REJECTED", async () => {

    const snapshot = capture();

    findNotificationFile(snapshot).name =
      "unknown-file.json";

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("PATH_TRAVERSAL_FILENAME_REJECTED", async () => {

    const snapshot = capture();

    findNotificationFile(snapshot).name =
      "../users.json";

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("INVALID_MANIFEST_VERSION_REJECTED", async () => {

    const snapshot = capture();

    snapshot.version = "999.0.0";

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("INVALID_SCHEMA_INSIDE_VALID_ENCRYPTION", async () => {

    const snapshot = capture();

    const item =
      findNotificationFile(snapshot);

    replaceManifestContent(item, {

      version: 999,

      users: {}

    });

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  await test("REQUIRED_FILE_MISSING_FROM_MANIFEST", async () => {

    const snapshot = capture();

    snapshot.files = snapshot.files.filter(

      item => item.name !== "users.json"

    );

    saveSnapshot(snapshot);

    await assert.rejects(() => verify());

  });

  /* ========================================
     GROUP 5 — RECOVERY ROUNDTRIP
  ======================================== */

  console.log("\n===== RECOVERY ROUNDTRIP =====");

  await test("NOTIFICATION_BACKUP_ROUNDTRIP", async () => {

    const before = read(
      "social_notifications.json"
    );

    saveSnapshot();

    await verify();

    const snapshot = decodeSnapshot();

    const item =
      findNotificationFile(snapshot);

    const restored = JSON.parse(

      Buffer.from(
        item.content,
        "base64"
      ).toString("utf8")

    );

    assert.deepEqual(restored, before);

  });

  await test("READ_STATE_SURVIVES_BACKUP", async () => {

    const db = read("social_notifications.json");

    db.users.Alice[0].readAt =
      db.users.Alice[0].time + 1000;

    write("social_notifications.json", db);

    saveSnapshot();

    await verify();

    const item = findNotificationFile(

      decodeSnapshot()

    );

    const restored = JSON.parse(

      Buffer.from(
        item.content,
        "base64"
      ).toString("utf8")

    );

    assert.deepEqual(restored, db);

  });

  await test("LEGACY_BACKUP_WITHOUT_NOTIFICATION_VERIFIED", async () => {

    fs.unlinkSync(

      dataFile("social_notifications.json")

    );

    saveSnapshot();

    await verify();

    assert.equal(

      findNotificationFile(
        decodeSnapshot()
      ),

      undefined

    );

  });

  await test("BACKUP_DOES_NOT_MODIFY_SOURCE_DATA", async () => {

    const before = fs.readFileSync(

      dataFile("social_notifications.json")

    );

    saveSnapshot();

    await verify();

    assert.deepEqual(

      fs.readFileSync(
        dataFile("social_notifications.json")
      ),

      before

    );

  });


  /* ========================================
     V1.0G.4D.2
     RECOVERY CLI & ENCRYPTION FAILURE
  ======================================== */

  console.log(
    "\n===== RECOVERY CLI ====="
  );

  /* ===== TEST 1 ===== */

  await test("RECOVERY_CLI_VERIFY_SUCCESS", () => {

    saveSnapshot();

    const result = runRecoveryCLI([

      "verify",

      backupFile

    ]);

    assertCLISuccess(result);

  });

  /* ===== TEST 2 ===== */

  await test("RECOVERY_CLI_EXTRACT_SUCCESS", () => {

    saveSnapshot();

    const destination =
      newRecoveryDirectory();

    const result = runRecoveryCLI([

      "extract",

      backupFile,

      destination

    ]);

    assertCLISuccess(result);

    assert.ok(

      fs.existsSync(

        path.join(
          destination,
          "social_notifications.json"
        )

      )

    );

  });

  /* ===== TEST 3 ===== */

  await test("RECOVERY_EXTRACT_NOTIFICATION_CHECKSUM", () => {

    const original = fs.readFileSync(

      dataFile("social_notifications.json")

    );

    saveSnapshot();

    const destination =
      newRecoveryDirectory();

    assertCLISuccess(

      runRecoveryCLI([

        "extract",

        backupFile,

        destination

      ])

    );

    const restored = fs.readFileSync(

      path.join(

        destination,

        "social_notifications.json"

      )

    );

    assert.equal(

      sha256(restored),

      sha256(original)

    );

  });

  /* ===== TEST 4 ===== */

  await test("RECOVERY_EXTRACT_ALL_MANIFEST_FILES", () => {

    const snapshot = capture();

    saveSnapshot(snapshot);

    const destination =
      newRecoveryDirectory();

    assertCLISuccess(

      runRecoveryCLI([

        "extract",

        backupFile,

        destination

      ])

    );

    for (const item of snapshot.files) {

      const restored = fs.readFileSync(

        path.join(destination, item.name)

      );

      assert.equal(

        restored.length,

        item.size

      );

      assert.equal(

        sha256(restored),

        item.sha256

      );

    }

  });

  /* ===== TEST 5 ===== */

  await test("RECOVERY_EXISTING_DIRECTORY_REJECTED", () => {

    saveSnapshot();

    const destination =
      newRecoveryDirectory();

    fs.mkdirSync(destination);

    const protectedFile = path.join(

      destination,

      "protected.txt"

    );

    fs.writeFileSync(

      protectedFile,

      "DO_NOT_OVERWRITE"

    );

    const result = runRecoveryCLI([

      "extract",

      backupFile,

      destination

    ]);

    assertCLIFailure(result);

    assert.equal(

      fs.readFileSync(
        protectedFile,
        "utf8"
      ),

      "DO_NOT_OVERWRITE"

    );

    assert.equal(

      fs.existsSync(

        path.join(
          destination,
          "users.json"
        )

      ),

      false

    );

  });

  /* ===== TEST 6 ===== */

  await test("RECOVERY_SOURCE_DIRECTORY_PROTECTED", () => {

    saveSnapshot();

    const before = fs.readFileSync(

      dataFile("users.json")

    );

    const result = runRecoveryCLI([

      "extract",

      backupFile,

      dataDir

    ]);

    assertCLIFailure(result);

    assert.deepEqual(

      fs.readFileSync(
        dataFile("users.json")
      ),

      before

    );

  });

  /* ===== TEST 7 ===== */

  await test("RECOVERY_LEGACY_BACKUP_EXTRACTED", () => {

    fs.unlinkSync(

      dataFile("social_notifications.json")

    );

    saveSnapshot();

    const destination =
      newRecoveryDirectory();

    assertCLISuccess(

      runRecoveryCLI([

        "extract",

        backupFile,

        destination

      ])

    );

    assert.ok(

      fs.existsSync(

        path.join(destination, "users.json")

      )

    );

    assert.equal(

      fs.existsSync(

        path.join(

          destination,

          "social_notifications.json"

        )

      ),

      false

    );

  });

  /* ========================================
     ENCRYPTION FAILURE
  ======================================== */

  console.log(
    "\n===== ENCRYPTION FAILURE ====="
  );

  /* ===== TEST 8 ===== */

  await test("WRONG_ENCRYPTION_KEY_REJECTED", () => {

    saveSnapshot();

    let wrongKey;

    do {

      wrongKey = crypto

        .randomBytes(32)

        .toString("hex");

    } while (wrongKey === labKey);

    assertCLIFailure(

      runRecoveryCLI(

        ["verify", backupFile],

        wrongKey

      )

    );

  });

  /* ===== TEST 9 ===== */

  await test("INVALID_KEY_FORMAT_REJECTED", () => {

    saveSnapshot();

    assertCLIFailure(

      runRecoveryCLI(

        ["verify", backupFile],

        "invalid-test-key"

      )

    );

  });

  /* ===== TEST 10 ===== */

  await test("MISSING_ENCRYPTION_KEY_REJECTED", () => {

    saveSnapshot();

    assertCLIFailure(

      runRecoveryCLI(

        ["verify", backupFile],

        ""

      )

    );

  });

  /* ===== TEST 11 ===== */

  await test("TAMPERED_BACKUP_EXTRACTION_REJECTED", () => {

    saveSnapshot();

    const encrypted =
      fs.readFileSync(backupFile);

    encrypted[encrypted.length - 1] ^= 1;

    fs.writeFileSync(

      backupFile,

      encrypted

    );

    const destination =
      newRecoveryDirectory();

    assertCLIFailure(

      runRecoveryCLI([

        "extract",

        backupFile,

        destination

      ])

    );

    assert.equal(

      fs.existsSync(destination),

      false

    );

  });

  /* ===== TEST 12 ===== */

  await test("WRONG_KEY_CREATES_NO_RECOVERY_FILES", () => {

    saveSnapshot();

    const destination =
      newRecoveryDirectory();

    const wrongKey =

      (labKey[0] === "0" ? "1" : "0") +

      labKey.slice(1);

    assertCLIFailure(

      runRecoveryCLI(

        [

          "extract",

          backupFile,

          destination

        ],

        wrongKey

      )

    );

    assert.equal(

      fs.existsSync(destination),

      false

    );

  });

  /* ===== TEST 13 ===== */

  await test("INVALID_SCHEMA_EXTRACTION_REJECTED", () => {

    const snapshot = capture();

    replaceManifestContent(

      findNotificationFile(snapshot),

      {

        version: 999,

        users: {}

      }

    );

    saveSnapshot(snapshot);

    const destination =
      newRecoveryDirectory();

    assertCLIFailure(

      runRecoveryCLI([

        "extract",

        backupFile,

        destination

      ])

    );

    assert.equal(

      fs.existsSync(destination),

      false

    );

  });

  /* ===== TEST 14 ===== */

  await test("RECOVERY_PRESERVES_SOURCE_AND_BACKUP", () => {

    saveSnapshot();

    const beforeBackup =
      fs.readFileSync(backupFile);

    const beforeFiles = new Map();

    for (const name of fs.readdirSync(dataDir)) {

      beforeFiles.set(

        name,

        fs.readFileSync(dataFile(name))

      );

    }

    const destination =
      newRecoveryDirectory();

    assertCLISuccess(

      runRecoveryCLI([

        "extract",

        backupFile,

        destination

      ])

    );

    assert.deepEqual(

      fs.readFileSync(backupFile),

      beforeBackup

    );

    for (const [name, raw] of beforeFiles) {

      assert.deepEqual(

        fs.readFileSync(dataFile(name)),

        raw

      );

    }

  });

  /* ========================================
     FINAL REPORT
  ======================================== */

  console.log("\n===== LAB FINAL REPORT =====");

  console.log("PASSED=" + passed);

  console.log("FAILED=" + failed);

  console.log(

    "TOTAL=" + passed + "/" + (passed + failed)

  );

  console.log("PRODUCTION_SERVER_STARTED=false");

  console.log("PRODUCTION_DATA_MODIFIED=false");

  console.log("R2_CONNECTION=false");

  if (failed) {

    process.exitCode = 1;

  }

}

main()

  .catch(error => {

    console.error("[LAB FATAL]", error);

    process.exitCode = 1;

  })

  .finally(() => {

    if (oldKey === undefined) {

      delete process.env.LSP_DATABASE_BACKUP_KEY;

    } else {

      process.env.LSP_DATABASE_BACKUP_KEY =
        oldKey;

    }

    fs.rmSync(tempDir, {

      recursive: true,

      force: true

    });

    console.log(
      "[LAB] Temporary database removed"
    );

  });