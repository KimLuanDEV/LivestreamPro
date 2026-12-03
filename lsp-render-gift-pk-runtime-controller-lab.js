"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1C.1
   ISOLATED RUNTIME CONTROLLER FOUNDATION

   OFFLINE PREFLIGHT
   PARENT RECOVERY JOURNAL
   RESTRICTED READ-ONLY SERVICE

   NO APPLICATION BOOT
   NO REAL DATABASE CONNECTION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const net = require("node:net");
const dns = require("node:dns");
const dgram = require("node:dgram");

const VERSION = "V22.0D.3B.7D.1C.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";
const LOCK = 30302222;

const PIN = Object.freeze({

  bridge:
    "83eb61fe50d3718bf7d5f70667be609d686e948b02e45e5480a6619cc0ae1475",

  account:
    "fc7d1a815a4a70aa2f6d924a7a538c01898ee05dd7d901ec228572b912600a3d",

  application:
    "4f7546908e8ee2ad580fdad2380d96f53e628e78ebfa89c93b69ae0a8d600907",

  patchedApplication:
    "58b020ea20b64b3ec706f55d63a1b3a9b461972118c1e6c4af4f4ceeb3addc4a",

  boot:
    "afd04ea2a270ecc893e82688013f2032676d768ece7ed805f5b7f244cf2b6160",

  reader:
    "d924a6272d5335fa939ffc1e98f158f43edb01c03b2f4663f006086dcbddd9c7",

  writer:
    "b1e0936cfdb2476ae99810670568aca32e87509f6837597d7540f591561a5620"

});

const checks = [];

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

const validRound = id =>
  typeof id === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
    .test(id);

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

function pass(name) {

  checks.push(name);

  console.log(
    "[CONTROLLER CHECK]",
    name,
    "PASS"
  );

}


/* ==========================================
   STRICT OFFLINE ISOLATION
========================================== */

function guard() {

  const required = {

    RENDER_SERVICE_NAME:
      "lsp-application-lab-v22",

    RENDER_SERVICE_TYPE:
      "worker",

    RENDER_GIT_BRANCH:
      "lsp-application-lab-v22",

    LSP_APPLICATION_LAB:
      "V22_RENDER_ISOLATED",

    LSP_WALLET_AUTHORITY:
      "JSON",

    LSP_RUNTIME_WRITER_ENABLED:
      "false",

    LSP_PG_REQUIRED_MANIFEST:
      "10"

  };

  for (const [key, value] of
    Object.entries(required)) {

    assert.equal(
      process.env[key],
      value,
      "UNSAFE_ENV:" + key
    );

  }

  const forbidden = [

    "RESTORE_URL",
    "LAB_SQL_URL",
    "DATABASE_URL",
    "LSP_DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD",
    "LSP_ACCOUNT_CREATOR_PASSWORD",
    "LSP_AUTH_WRITER_PASSWORD",
    "LSP_PROFILE_WRITER_PASSWORD",
    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ];

  for (const key of forbidden) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_SECRET:" + key
    );

  }

  for (const key of [

    "LSP_AUTH_SQL_WRITER_ENABLED",
    "LSP_PROFILE_SQL_WRITER_ENABLED",
    "LSP_ACCOUNT_SQL_REGISTRATION_ENABLED",
    "LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED",
    "LSP_ACCOUNT_CLOSURE_SQL_ENABLED",
    "LSP_SOCIAL_SQL_ENABLED",
    "LSP_CONTENT_SQL_ENABLED",
    "LSP_BANK_SQL_ENABLED",
    "LSP_MARKET_SQL_ENABLED",
    "LSP_SPIRIT_SQL_ENABLED",
    "LSP_DTP_SQL_ENABLED",
    "LSP_PK_SQL_RUNTIME_ENABLED"

  ]) {

    assert.notEqual(
      process.env[key],
      "true",
      "UNSAFE_WRITER:" + key
    );

  }

  return true;

}


/* ==========================================
   OFFLINE NETWORK DENIAL

   This executable never starts the app.
========================================== */

function blockNetwork() {

  function blocked() {

    deny("CONTROLLER_PREFLIGHT_NETWORK_DENIED");

  }

  net.Socket.prototype.connect = blocked;

  net.Server.prototype.listen = blocked;

  dgram.createSocket = blocked;

  globalThis.fetch = blocked;

  for (const target of [

    dns,
    dns.promises,
    dns.Resolver?.prototype,
    dns.promises.Resolver?.prototype

  ]) {

    if (!target) continue;

    for (const key of
      Object.getOwnPropertyNames(target)) {

      if (

        /^(lookup|resolve|reverse)/.test(key) &&

        typeof target[key] === "function"

      ) {

        target[key] = blocked;

      }

    }

  }

  require("node:module")
    .syncBuiltinESMExports();

}


/* ==========================================
   VERIFIED SOURCE CHAIN
========================================== */

function loadContracts() {

  guard();

  const file = path.join(
    __dirname,
    "lsp-render-gift-pk-application-bridge-lab.js"
  );

  const raw = fs.readFileSync(file);

  assert.ok(raw.length > 0);

  assert.equal(
    hash(raw),
    PIN.bridge,
    "BRIDGE_SOURCE_CHANGED"
  );

  const bridge = require(file).loadBridge();

  const generated =
    bridge.src.auth.loadSources();

  for (const name of [

    "account",
    "application",
    "boot"

  ]) {

    assert.equal(
      hash(generated[name]),
      PIN[name],
      "GENERATED_CHANGED:" + name
    );

  }

  assert.equal(

    hash(bridge.application),

    PIN.patchedApplication

  );

  assert.equal(

    bridge.src.readQueries.fingerprint,

    PIN.reader

  );

  const pk = require(
    "./lsp-render-pk-repository-lab"
  );

  assert.equal(

    pk.allowlistHash(bridge.src.queries),

    PIN.writer

  );

  assert.equal(
    bridge.src.queries.read.size,
    11
  );

  assert.equal(
    bridge.src.queries.write.size,
    5
  );

  return Object.freeze({

    bridge,
    generated

  });

}


/* ==========================================
   PARENT RECOVERY JOURNAL

   File existence means recovery required.

   No reset method.
   No automatic retry.
   No automatic unlink.

   Real deployment must use a separately
   verified persistent storage directory.
========================================== */

function createRecoveryGate(directory) {

  guard();

  assert.equal(
    typeof directory,
    "string"
  );

  assert.ok(path.isAbsolute(directory));

  const root = fs.realpathSync(directory);

  const stat = fs.statSync(root);

  assert.equal(stat.isDirectory(), true);

  assert.equal(

    stat.mode & 0o077,

    0,

    "RECOVERY_DIRECTORY_NOT_PRIVATE"

  );

  const file = path.join(

    root,

    "gift-pk-reconciliation-required.json"

  );

  let armed = false;

  function assertClear() {

    if (armed) {

      deny(
        "GIFT_PK_PARENT_RECONCILIATION_REQUIRED"
      );

    }

    try {

      fs.lstatSync(file);

    } catch (error) {

      if (error.code === "ENOENT") {

        return true;

      }

      throw error;

    }

    deny(
      "GIFT_PK_PARENT_RECONCILIATION_REQUIRED"
    );

  }

  function arm(stage, operationId) {

    assertClear();

    assert.ok([

      "auth",
      "gift",
      "pk-open",
      "pk-settlement"

    ].includes(stage));

    assert.ok(validRound(operationId));

    /*
     * Fail closed even if persistence fails.
     * Caller must not begin a transaction
     * unless arm() returns successfully.
     */

    armed = true;

    const record = {

      version: VERSION,

      database: DB,

      databaseUser: USER,

      lock: LOCK,

      stage,

      operationId,

      state: "RECONCILIATION_REQUIRED",

      createdAt:
        new Date().toISOString()

    };

    const fd = fs.openSync(

      file,

      "wx",

      0o600

    );

    try {

      fs.writeFileSync(

        fd,

        JSON.stringify(record, null, 2),

        "utf8"

      );

      fs.fsyncSync(fd);

    } finally {

      fs.closeSync(fd);

    }

    const dirFd = fs.openSync(root, "r");

    try {

      fs.fsyncSync(dirFd);

    } finally {

      fs.closeSync(dirFd);

    }

    return Object.freeze(record);

  }

  return Object.freeze({

    assertClear,
    arm

  });

}


/* ==========================================
   TRUSTED CONTROLLER SCOPE

   Offline tests use synthetic identifiers.
   Actual room scope must later come from
   verified server-side room identity.
========================================== */

function createScope({

  uids,

  rooms,

  rounds

}) {

  assert.ok(Array.isArray(uids));

  assert.ok(Array.isArray(rooms));

  assert.ok(Array.isArray(rounds));

  assert.ok(uids.length >= 2);

  assert.ok(uids.every(validUid));

  assert.ok(rounds.every(validRound));

  assert.ok(rounds.length <= 500);

  const allowedUids = new Set(uids);

  const allowedRounds = new Set(rounds);

  assert.equal(
    allowedUids.size,
    uids.length
  );

  assert.equal(
    allowedRounds.size,
    rounds.length
  );

  const allowedRooms = new Map();

  for (const item of rooms) {

    assert.ok(
      allowedUids.has(item.hostUid)
    );

    assert.equal(
      typeof item.roomId,
      "string"
    );

    assert.ok(
      item.roomId.length > 0 &&
      item.roomId.length <= 128
    );

    assert.match(
      item.liveSession,
      /^[0-9]{1,16}$/
    );

    assert.equal(

      allowedRooms.has(item.roomId),

      false,

      "DUPLICATE_CONTROLLER_ROOM"

    );

    allowedRooms.set(

      item.roomId,

      Object.freeze({

        hostUid: item.hostUid,

        roomId: item.roomId,

        liveSession: item.liveSession

      })

    );

  }

  function assertUid(uid) {

    assert.ok(

      allowedUids.has(uid),

      "FOREIGN_CONTROLLER_UID"

    );

  }

  function assertRound(roundId) {

    assert.ok(

      allowedRounds.has(roundId),

      "FOREIGN_CONTROLLER_ROUND"

    );

  }

  function assertRoom(input) {

    assertUid(input.hostUid);

    const room =
      allowedRooms.get(input.roomId);

    assert.ok(

      room,

      "FOREIGN_CONTROLLER_ROOM"

    );

    assert.equal(

      input.hostUid,

      room.hostUid,

      "CONTROLLER_HOST_MISMATCH"

    );

    assert.equal(

      input.liveSession,

      room.liveSession,

      "CONTROLLER_SESSION_MISMATCH"

    );

  }

  return Object.freeze({

    uids:
      Object.freeze([...allowedUids]),

    rooms:
      Object.freeze([...allowedRooms.keys()]),

    rounds:
      Object.freeze([...allowedRounds]),

    assertUid,

    assertRoom,

    assertRound

  });

}


/* ==========================================
   RESTRICTED RUNTIME SERVICE

   Preserve the hardened reader.
   Do not expose writer or raw database pool.
========================================== */

function createReadOnlyService({

  bridge,

  pool,

  scope,

  verifyLock

}) {

  guard();

  assert.equal(
    typeof verifyLock,
    "function"
  );

  const reader =
    bridge.providers.reader.createProvider({

      src: bridge.src,

      queries: bridge.src.readQueries,

      pool,

      permittedUids: scope.uids,

      permittedRoundIds: scope.rounds,

      verifyLock

    });

  async function blocked() {

    deny("CONTROLLER_MUTATION_DISABLED");

  }

  const repository = Object.freeze({

    async getWallet(uid) {

      scope.assertUid(uid);

      return reader.repository.getWallet(uid);

    },

    async getSfuGiftSummary(input) {

      scope.assertRoom(input);

      return reader.repository
        .getSfuGiftSummary(input);

    },

    async getPkRound(roundId) {

      scope.assertRound(roundId);

      return reader.repository
        .getPkRound(roundId);

    },

    async listUnsettledPkRounds(limit = 100) {

      const result =
        await reader.repository
          .listUnsettledPkRounds(limit);

      /*
       * Zero-mutation boot must never
       * silently continue with open rounds.
       */

      assert.deepEqual(

        result,

        [],

        "BOOT_RECONCILIATION_REQUIRED"

      );

      return result;

    },

    sendLiveGift: blocked,

    openPkRound: blocked,

    settlePkRound: blocked,

    cancelPkRound: blocked,

    async close() {

      await reader.repository.close();

    }

  });

  const projection = Object.freeze({

    async accounts(uids) {

      assert.ok(Array.isArray(uids));

      uids.forEach(scope.assertUid);

      return reader.projection.accounts(uids);

    },

    async archive(uid) {

      scope.assertUid(uid);

      return reader.projection.archive(uid);

    }

  });

  return Object.freeze({

    repository,

    projection,

    pk: bridge.src.pkAdapter
      .createPkRuntime(repository),

    notifications: Object.freeze({

      appendNotification: blocked

    })

  });

}


/* ==========================================
   COMPACT GENERATED CONTRACT OUTPUT
========================================== */

function printContracts(generated) {

  const lines =
    generated.account.split("\n");

  const pattern =
    /module\.fin\.|module\.labReady|module\.labFinancial|async function prepareChild|function loadApplication|forbiddenWriters|approvedReadQuery|require\.cache\[dbPath\]|LAB_SQL_URL|childGuard =|LSP_ACCOUNT_SQL_REGISTRATION_ENABLED/;

  const selected = new Set();

  lines.forEach((line, index) => {

    if (!pattern.test(line)) return;

    const start = Math.max(0, index - 2);

    const end = Math.min(
      lines.length - 1,
      index + 3
    );

    for (let i = start; i <= end; i++) {

      selected.add(i);

    }

  });

  console.log(
    "\n===== ACCOUNT HOOK CONTRACTS ====="
  );

  for (const index of
    [...selected].sort((a, b) => a - b)) {

    if (!lines[index].trim()) continue;

    console.log(

      index + 1,

      lines[index]

    );

  }

  console.log(
    "===== END ACCOUNT HOOK CONTRACTS ====="
  );

}


/* ==========================================
   OFFLINE CONTROLLER REGRESSION
========================================== */

async function main() {

  assert.equal(
    process.argv[2],
    "--check"
  );

  guard();

  pass("OFFLINE_WORKER_GUARD");

  blockNetwork();

  const probe = new net.Socket();

  try {

    assert.throws(

      () => probe.connect(
        443,
        "192.0.2.1"
      ),

      /CONTROLLER_PREFLIGHT_NETWORK_DENIED/

    );

  } finally {

    probe.destroy();

  }

  pass("NETWORK_DENIAL_ACTIVE");

  const { bridge, generated } =
    loadContracts();

  pass("CONTROLLER_SOURCE_CONTRACTS_PINNED");

  const a =
    "runtime-v6-" + "a".repeat(32);

  const b =
    "runtime-v6-" + "b".repeat(32);

  const foreign =
    "runtime-v6-" + "c".repeat(32);

  const roundId = crypto.randomUUID();

  const config = {

    uids: [a, b],

    rooms: [

      {

        hostUid: a,

        roomId: "controller-room-a",

        liveSession: "123"

      },

      {

        hostUid: b,

        roomId: "controller-room-b",

        liveSession: "456"

      }

    ],

    rounds: [roundId]

  };

  const scope = createScope(config);

  /*
   * Caller-side changes cannot expand
   * the scope after construction.
   */

  config.uids.push(foreign);

  config.rounds.push(
    crypto.randomUUID()
  );

  config.rooms[0].hostUid = foreign;

  assert.throws(

    () => scope.assertUid(foreign),

    /FOREIGN_CONTROLLER_UID/

  );

  scope.assertRoom({

    hostUid: a,

    roomId: "controller-room-a",

    liveSession: "123"

  });

  assert.throws(

    () => scope.assertRound(
      config.rounds[1]
    ),

    /FOREIGN_CONTROLLER_ROUND/

  );

  pass("CONTROLLER_SCOPE_IMMUTABLE");

  let connectionAttempts = 0;

  const pool = {

    async connect() {

      connectionAttempts++;

      deny("OFFLINE_POOL_CONNECTION_DENIED");

    },

    async end() {}

  };

  const service = createReadOnlyService({

    bridge,

    pool,

    scope,

    async verifyLock() {

      deny("OFFLINE_LOCK_CHECK_DENIED");

    }

  });

  await assert.rejects(

    () => service.repository
      .getWallet(foreign),

    /FOREIGN_CONTROLLER_UID/

  );

  await assert.rejects(

    () => service.repository
      .getSfuGiftSummary({

        hostUid: a,

        roomId: "foreign-room",

        liveSession: "123"

      }),

    /FOREIGN_CONTROLLER_ROOM/

  );

  await assert.rejects(

    () => service.repository
      .getSfuGiftSummary({

        hostUid: b,

        roomId: "controller-room-a",

        liveSession: "123"

      }),

    /CONTROLLER_HOST_MISMATCH/

  );

  await assert.rejects(

    () => service.repository
      .getSfuGiftSummary({

        hostUid: a,

        roomId: "controller-room-a",

        liveSession: "999"

      }),

    /CONTROLLER_SESSION_MISMATCH/

  );

  pass("RUNTIME_ROOM_HOST_SESSION_GATE");

  await assert.rejects(

    () => service.repository.getPkRound(
      crypto.randomUUID()
    ),

    /FOREIGN_CONTROLLER_ROUND/

  );

  pass("RUNTIME_ROUND_SCOPE_GATE");

  for (const method of [

    "sendLiveGift",

    "openPkRound",

    "settlePkRound",

    "cancelPkRound"

  ]) {

    await assert.rejects(

      () => service.repository[method](),

      /CONTROLLER_MUTATION_DISABLED/

    );

  }

  await assert.rejects(

    () => service.notifications
      .appendNotification({}),

    /CONTROLLER_MUTATION_DISABLED/

  );

  pass("RUNTIME_MUTATION_CAPABILITIES_DENIED");

  const writer =
    bridge.providers.writer.createWriter({

      src: bridge.src,

      pool,

      permittedUids: scope.uids,

      permittedRooms: scope.rooms,

      permittedRoundIds: scope.rounds,

      enabled: false,

      async verifyLock() {

        deny("OFFLINE_LOCK_CHECK_DENIED");

      }

    });

  await assert.rejects(

    () => writer.sendLiveGift({}),

    /GIFT_PK_WRITER_DISABLED/

  );

  assert.equal(
    writer.status().businessCommits,
    0
  );

  writer.close();

  pass("INDEPENDENT_WRITER_REMAINS_LOCKED");


  /* Recovery journal fixture only. */

  const directory = fs.mkdtempSync(

    path.join(

      os.tmpdir(),

      "lsp-controller-recovery-"

    )

  );

  try {

    fs.chmodSync(directory, 0o700);

    const gate =
      createRecoveryGate(directory);

    assert.equal(

      gate.assertClear(),

      true

    );

    const operationId =
      crypto.randomUUID();

    const record = gate.arm(

      "gift",

      operationId

    );

    assert.equal(

      record.state,

      "RECONCILIATION_REQUIRED"

    );

    assert.equal(

      record.operationId,

      operationId

    );

    pass("PARENT_RECOVERY_JOURNAL_ARMED");

    assert.throws(

      () => gate.assertClear(),

      /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

    );

    assert.throws(

      () => gate.arm(
        "gift",
        crypto.randomUUID()
      ),

      /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

    );

    pass("PARENT_AUTOMATIC_RETRY_BLOCKED");

    const reopened =
      createRecoveryGate(directory);

    assert.throws(

      () => reopened.assertClear(),

      /GIFT_PK_PARENT_RECONCILIATION_REQUIRED/

    );

    pass("PARENT_GATE_REOPEN_BLOCKED");

    assert.equal(

      Object.hasOwn(gate, "reset"),

      false

    );

    assert.equal(

      Object.hasOwn(gate, "clear"),

      false

    );

    pass("NO_AUTOMATIC_RECOVERY_RESET");

  } finally {

    /*
     * Remove only this test's temporary
     * journal fixture, never actual data.
     */

    fs.rmSync(directory, {

      recursive: true,

      force: true

    });

  }

  await service.repository.close();

  assert.equal(connectionAttempts, 0);

  pass("ZERO_DATABASE_CONNECTION_ATTEMPTS");

  printContracts(generated);

  assert.equal(checks.length, 13);

  console.log(

    "\n[ISOLATED RUNTIME CONTROLLER REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      checksExpected: 13,

      runtimeControllerFoundationVerified:
        true,

      parentRecoveryJournalVerified:
        true,

      recoveryGateReopenVerified:
        true,

      persistentDeploymentStorageVerified:
        false,

      actualParentChildProcessVerified:
        false,

      actualControllerInstalled:
        false,

      readerSqlTemplates: 9,

      writerSqlReadTemplates: 11,

      writerSqlWriteTemplates: 5,

      writerEnabled: false,

      databaseConnected: false,

      applicationStarted: false,

      actualSocketIntegration: false,

      connectionAttempts,

      realBusinessCommitCount: 0,

      financialMutationCount: 0,

      authMutationCount: 0,

      productionCutover: false,

      status:
        "PASS_ISOLATED_RUNTIME_CONTROLLER_FOUNDATION"

    }, null, 2)

  );

}

module.exports = Object.freeze({

  loadContracts,

  createRecoveryGate,

  createScope,

  createReadOnlyService

});

if (require.main === module) {

  main().catch(error => {

    console.error(

      "[ISOLATED RUNTIME CONTROLLER FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}