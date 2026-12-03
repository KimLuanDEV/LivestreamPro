
"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.1B.1

   RESTRICTED GIFT & PK WRITER PROVIDER

   DEFAULT LOCKED
   SOURCE PREFLIGHT ONLY
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const net = require("node:net");

const VERSION = "V22.0D.3B.7D.1B.1";

const DB = "lsp_financial_v22";
const USER = "lsp_restore_user";

const PIN = Object.freeze({

  reader:
    "4bdef3cb02cae9913c5a8215d0a79be9395dcbcb21de7f67a72800cb6e0ada15",

  readerAllowlist:
    "d924a6272d5335fa939ffc1e98f158f43edb01c03b2f4663f006086dcbddd9c7",

  pkRepository:
    "bb8a8325d1d9a9af46b67d2844c8236e6f9c0ecff4b5e66d5c7f63bd8ff0e74c",

  pkCommit:
    "c82e903344419fb40c22bbe21e5a9e783d6fd79100c1784e1ab06aee0a70a055",

  runtime:
    "23894433c513fecb84a070607b4535e632a319f9a3a499c9cfaa5aafb309e52d",

  writerAllowlist:
    "b1e0936cfdb2476ae99810670568aca32e87509f6837597d7540f591561a5620"

});

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const norm = x =>
  x.trim().replace(/\s+/g, " ");

const validUid = uid =>
  typeof uid === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(uid);

const validId = id =>
  typeof id === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
    .test(id);

const validSession = id =>
  typeof id === "string" &&
  /^[0-9]{1,16}$/.test(id);

const MAX = 9007199254740991n;

const verifiedSources = new WeakSet();

function deny(code) {

  throw Object.assign(
    new Error(code),
    { code }
  );

}

/* ==========================================
   ISOLATED ENVIRONMENT
========================================== */

function guard() {

  assert.equal(
    process.env.RENDER_SERVICE_NAME,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_GIT_BRANCH,
    "lsp-application-lab-v22"
  );

  assert.equal(
    process.env.RENDER_SERVICE_TYPE,
    "worker"
  );

  assert.equal(
    process.env.LSP_WALLET_AUTHORITY,
    "JSON"
  );

  assert.equal(
    process.env.LSP_RUNTIME_WRITER_ENABLED,
    "false"
  );

  assert.equal(
    process.env.LSP_PG_REQUIRED_MANIFEST,
    "10"
  );

  for (const key of [

    "LSP_DATABASE_URL",
    "DATABASE_URL",
    "LSP_RUNTIME_WRITER_PASSWORD",
    "LSP_CONTENT_WRITER_PASSWORD"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_ENV:" + key
    );

  }

  return true;

}

/* ==========================================
   SOURCE VERIFICATION
========================================== */

function pinned(file, expected) {

  const raw = fs.readFileSync(
    path.join(__dirname, file)
  );

  assert.ok(
    raw.length > 0,
    "EMPTY_FILE:" + file
  );

  assert.equal(
    hash(raw),
    expected,
    "SOURCE_CHANGED:" + file
  );

}

function loadSources() {

  guard();

  pinned(
    "lsp-render-gift-pk-reader-lab.js",
    PIN.reader
  );

  pinned(
    "lsp-render-pk-repository-lab.js",
    PIN.pkRepository
  );

  pinned(
    "lsp-render-pk-repository-commit-lab.js",
    PIN.pkCommit
  );

  const originalConnect =
    net.Socket.prototype.connect;

  try {

    net.Socket.prototype.connect =
      function () {

        deny("WRITER_SOURCE_NETWORK_DENIED");

      };

    const reader = require(
      "./lsp-render-gift-pk-reader-lab"
    );

    const pk = require(
      "./lsp-render-pk-repository-lab"
    );

    const src = reader.loadSources();

    const readQueries =
      reader.readerQueries(src);

    assert.equal(
      hash(src.runtime),
      PIN.runtime
    );

    assert.equal(
      readQueries.fingerprint,
      PIN.readerAllowlist
    );

    const queries = pk.querySets(src);

    assert.equal(queries.read.size, 11);
    assert.equal(queries.write.size, 5);

    assert.equal(
      pk.allowlistHash(queries),
      PIN.writerAllowlist
    );

    const result = Object.freeze({

      ...src,

      reader,

      readQueries,

      queries

    });

    verifiedSources.add(result);

    return result;

  } finally {

    net.Socket.prototype.connect =
      originalConnect;

  }

}

/* ==========================================
   TRANSACTION INTENT

   Only explicitly permitted synthetic
   accounts, rooms and rounds.
========================================== */

function createScope({

  permittedUids,

  permittedRooms,

  permittedRoundIds

}) {

  assert.ok(Array.isArray(permittedUids));
  assert.ok(Array.isArray(permittedRooms));
  assert.ok(Array.isArray(permittedRoundIds));

  assert.ok(permittedUids.length >= 2);

  assert.ok(
    permittedUids.every(validUid)
  );

  assert.ok(
    permittedRoundIds.every(validId)
  );

  assert.ok(

    permittedRooms.every(room =>

      typeof room === "string" &&
      room.length > 0 &&
      room.length <= 128

    )

  );

  const uids = new Set(permittedUids);
  const rooms = new Set(permittedRooms);
  const rounds = new Set(permittedRoundIds);

  function uid(value) {

    assert.ok(
      validUid(value) && uids.has(value),
      "FOREIGN_WRITER_UID"
    );

  }

  function room(value) {

    assert.ok(
      rooms.has(value),
      "FOREIGN_WRITER_ROOM"
    );

  }

  function round(value) {

    assert.ok(
      validId(value) && rounds.has(value),
      "FOREIGN_WRITER_ROUND"
    );

  }

  return Object.freeze({
    uid,
    room,
    round
  });

}

function giftIntent(scope, input) {

  scope.uid(input.fromUid);
  scope.uid(input.toUid);
  scope.room(input.roomId);

  assert.notEqual(
    input.fromUid,
    input.toUid
  );

  assert.equal(input.source, "sfu");

  assert.equal(input.autoPk, true);

  assert.equal(input.pkRoundId, null);

  assert.ok(validSession(input.liveSession));

  assert.equal(
    typeof input.assertAuthorized,
    "function",
    "GIFT_AUTHORIZATION_REQUIRED"
  );

  assert.equal(
    typeof input.requestId,
    "string"
  );

  const requestId =
    input.requestId.toLowerCase();

  assert.ok(validId(requestId));

  assert.ok(

    [1, 5, 10, 20, 50]
      .includes(input.quantity)

  );

  assert.ok(

    typeof input.unitCost === "string" &&

    /^[1-9][0-9]{0,15}$/
      .test(input.unitCost)

  );

  assert.ok(

    typeof input.giftId === "string" &&

    input.giftId.length > 0 &&

    input.giftId.length <= 128

  );

  const amount =

    BigInt(input.unitCost) *
    BigInt(input.quantity);

  assert.ok(amount > 0n && amount <= MAX);

  return Object.freeze({

    ...input,

    requestId,

    amount: amount.toString()

  });

}

function openIntent(scope, input) {

  scope.round(input.roundId);

  for (const value of [

    input.hosts,
    input.rooms,
    input.sessions

  ]) {

    assert.ok(
      Array.isArray(value) &&
      value.length === 2
    );

  }

  input.hosts.forEach(scope.uid);
  input.rooms.forEach(scope.room);

  assert.notEqual(
    input.hosts[0],
    input.hosts[1]
  );

  assert.notEqual(
    input.rooms[0],
    input.rooms[1]
  );

  assert.ok(
    input.sessions.every(validSession)
  );

  assert.equal(input.durationMs, 180000);

  assert.equal(

    typeof input.assertAuthorized,

    "function",

    "PK_AUTHORIZATION_REQUIRED"

  );

  return Object.freeze({

    ...input,

    hosts:
      Object.freeze([...input.hosts]),

    rooms:
      Object.freeze([...input.rooms]),

    sessions:
      Object.freeze([...input.sessions])

  });

}

/* ==========================================
   OPERATION RECEIPT VALIDATION
========================================== */

function validateReceipt(

  scope,

  mode,

  input,

  params

) {

  assert.equal(params.length, 6);

  const receipt = JSON.parse(params[5]);

  assert.ok(
    validId(receipt.operationId)
  );

  assert.equal(
    receipt.operationId,
    params[0]
  );

  assert.ok(Array.isArray(receipt.entries));

  const type = params[3];

  if (mode === "gift") {

    assert.equal(type, "gift.live.send");

    assert.equal(

      params[1],

      "gift:user:" + input.fromUid

    );

    assert.equal(params[2], input.requestId);

    for (const key of [

      "requestId",

      "fromUid",

      "toUid",

      "source",

      "roomId",

      "liveSession",

      "giftId",

      "quantity",

      "unitCost",

      "amount"

    ]) {

      assert.equal(
        receipt[key],
        input[key],
        "GIFT_RECEIPT_MISMATCH:" + key
      );

    }

    assert.equal(
      receipt.operationType,
      type
    );

    assert.equal(receipt.status, "completed");

    if (receipt.pkRoundId !== null) {

      scope.round(receipt.pkRoundId);

    }

    assert.equal(

      params[4],

      hash(JSON.stringify([

        type,

        input.fromUid,

        input.toUid,

        input.source,

        input.roomId,

        input.giftId,

        input.quantity,

        input.unitCost,

        input.liveSession,

        { autoPk: true }

      ]))

    );

    const expected = [

      [
        input.fromUid,
        "coins",
        "-" + input.amount
      ],

      [
        input.fromUid,
        "coin_sent",
        input.amount
      ],

      [
        input.toUid,
        "coin_received",
        input.amount
      ]

    ];

    assert.deepEqual(

      receipt.entries.map(entry => [

        entry.uid,

        entry.asset,

        entry.delta

      ]),

      expected

    );

    for (const entry of receipt.entries) {

      scope.uid(entry.uid);

      const before = BigInt(
        entry.balanceBefore
      );

      const after = BigInt(
        entry.balanceAfter
      );

      const delta = BigInt(entry.delta);

      assert.equal(before + delta, after);

      assert.ok(before >= 0n);
      assert.ok(after >= 0n && after <= MAX);

      assert.ok(

        BigInt(entry.revision) > 0n &&

        BigInt(entry.revision) <= MAX

      );

    }

  } else if (mode === "open") {

    assert.equal(type, "pk.round.open");

    assert.equal(

      params[1],

      "pk:round:" + input.roundId

    );

    assert.equal(params[2], "open");

    assert.equal(
      receipt.roundId,
      input.roundId
    );

    assert.deepEqual(
      receipt.hosts,
      input.hosts
    );

    assert.deepEqual(
      receipt.rooms,
      input.rooms
    );

    assert.deepEqual(
      receipt.sessions,
      input.sessions
    );

    assert.equal(receipt.status, "playing");

    assert.equal(

      receipt.endAt - receipt.startAt,

      input.durationMs

    );

    assert.deepEqual(receipt.entries, []);

    assert.equal(

      params[4],

      hash(JSON.stringify([

        type,

        input.roundId,

        input.hosts,

        input.rooms,

        input.sessions,

        input.durationMs

      ]))

    );

  } else if (mode === "settle") {

    assert.equal(type, "pk.round.settle");

    assert.equal(

      params[1],

      "pk:round:" + input.roundId

    );

    assert.equal(params[2], "settle");

    assert.equal(

      receipt.roundId,

      input.roundId

    );

    receipt.hosts.forEach(scope.uid);
    receipt.rooms.forEach(scope.room);

    assert.deepEqual(receipt.entries, []);

    assert.ok(

      ["finished", "cancelled"]
        .includes(receipt.status)

    );

    assert.equal(

      params[4],

      hash(JSON.stringify([

        type,

        input.roundId

      ]))

    );

  } else {

    deny("WRITE_OUTSIDE_GIFT_PK_SCOPE");

  }

  return receipt;

}

/* ==========================================
   RESTRICTED WRITER PROVIDER

   Controller owns the physical SQL pool.
   No pool is created in this module.
========================================== */

function createWriter({

  src,

  pool,

  verifyLock,

  permittedUids,

  permittedRooms,

  permittedRoundIds,

  enabled = false

}) {

  assert.ok(
    verifiedSources.has(src),
    "UNVERIFIED_SOURCE_OBJECT"
  );

  assert.equal(typeof verifyLock, "function");

  assert.equal(typeof pool.connect, "function");

  const scope = createScope({

    permittedUids,

    permittedRooms,

    permittedRoundIds

  });

  const allowed = {

    read: new Set(src.queries.read),

    write: new Set(src.queries.write)

  };

  let closed = false;
  let poisoned = false;
  let activeTransactions = 0;

  const commits = [];

  function ready() {

    guard();

    if (closed) {

      deny("GIFT_PK_WRITER_CLOSED");

    }

    if (poisoned) {

      deny("GIFT_PK_RECONCILIATION_REQUIRED");

    }

    if (

      enabled !== true ||

      process.env.LSP_GIFT_PK_LAB_WRITER_ENABLED
        !== "true"

    ) {

      deny("GIFT_PK_WRITER_DISABLED");

    }

    return true;

  }

  /* ======================================
     EXACT READ PARAMETERS
  ====================================== */

  function checkRead(q, params, mode, input) {

    const gift = mode === "gift";
    const open = mode === "open";

    const actorScope = gift

      ? "gift:user:" + input.fromUid

      : "pk:round:" + input.roundId;

    const requestId = gift

      ? input.requestId

      : "open";

    if (

      q.startsWith(
        "SELECT current_database()"
      ) ||

      q.startsWith(
        "SELECT FLOOR("
      )

    ) {

      assert.deepEqual(params, []);

      return;

    }

    if (

      q.startsWith(
        "SELECT pg_advisory_xact_lock("
      )

    ) {

      assert.equal(params.length, 1);

      const key = params[0];

      const participants = gift

        ? [input.fromUid, input.toUid]

        : open ? input.hosts : [];

      const lifecycle = participants.map(

        uid => "lsp-account-lifecycle:" + uid

      );

      if (lifecycle.includes(key)) return;

      const parsed = JSON.parse(key);

      assert.ok(
        Array.isArray(parsed) &&
        parsed.length === 2
      );

      if (
        parsed[0] === actorScope &&
        parsed[1] === requestId
      ) {

        return;

      }

      if (parsed[0] === "pk-host-v2") {

        assert.ok(open);
        assert.ok(input.hosts.includes(parsed[1]));

        return;

      }

      if (parsed[0] === "pk-room-v2") {

        assert.ok(gift || open);

        assert.ok(

          gift

            ? parsed[1] === input.roomId

            : input.rooms.includes(parsed[1])

        );

        return;

      }

      if (

        parsed[0].startsWith("pk:round:") &&

        parsed[1] === "open"

      ) {

        const id = parsed[0].slice(9);

        scope.round(id);

        if (!gift) {

          assert.equal(id, input.roundId);

        }

        return;

      }

      deny("FOREIGN_ADVISORY_LOCK");

    }

    if (

      q.startsWith(
        "SELECT payload_sha256, receipt"
      )

    ) {

      assert.ok(gift || open);

      assert.deepEqual(params, [

        actorScope,

        requestId

      ]);

      return;

    }

    if (

      q.startsWith(
        "SELECT receipt FROM lsp_runtime.operations"
      )

    ) {

      assert.ok(gift);

      assert.deepEqual(params, [

        "archive:live-gift:" + input.fromUid

      ]);

      return;

    }

    if (q.includes("FOR UPDATE")) {

      assert.ok(gift || open);

      const expected = gift

        ? [input.fromUid, input.toUid]

        : input.hosts;

      assert.deepEqual(

        [...params[0]].sort(),

        [...expected].sort()

      );

      return;

    }

    if (

      q.startsWith("SELECT o.operation_id")

    ) {

      assert.ok(open);

      assert.deepEqual(params, [

        input.hosts,

        input.rooms

      ]);

      return;

    }

    if (

      q.startsWith(
        "SELECT o.receipt->>'roundId' AS id"
      )

    ) {

      assert.ok(gift);

      assert.deepEqual(params, [input.roomId]);

      return;

    }

    if (

      q.startsWith(
        "SELECT request_id, receipt"
      )

    ) {

      assert.equal(params.length, 1);

      assert.ok(
        params[0].startsWith("pk:round:")
      );

      const id = params[0].slice(9);

      scope.round(id);

      if (!gift) {

        assert.equal(id, input.roundId);

      }

      return;

    }

    if (

      q.startsWith(
        "SELECT receipt->>'roomId' AS room_id"
      )

    ) {

      assert.equal(params.length, 1);

      scope.round(params[0]);

      if (!gift) {

        assert.equal(params[0], input.roundId);

      }

      return;

    }

    deny("READ_OUTSIDE_TRANSACTION_INTENT");

  }

  /* ======================================
     TRANSACTION TRANSPORT
  ====================================== */

  function scopedPool(mode, input) {

    return {

      async connect() {

        ready();

        await verifyLock();

        ready();

        const real = await pool.connect();

        try {

          await src.h.verifyConnection(real);

          ready();

        } catch (error) {

          poisoned = true;

          real.release(true);

          throw error;

        }

        activeTransactions++;

        let active = false;
        let released = false;

        let operation = null;

        let walletIndex = 0;
        let ledgerIndex = 0;

        return {

          async query(text, params = []) {

            assert.equal(released, false);

            const q = norm(text);

            if (q === "ROLLBACK") {

              assert.deepEqual(params, []);

              const result =
                await real.query(q);

              active = false;

              return result;

            }

            ready();

            if (

              q ===
              "BEGIN ISOLATION LEVEL READ COMMITTED"

            ) {

              assert.equal(active, false);
              assert.deepEqual(params, []);

              await verifyLock();

              ready();

              const result =
                await real.query(q);

              active = true;

              return result;

            }

            assert.equal(active, true);

            if (

              q ===
              "SET LOCAL synchronous_commit = on"

            ) {

              assert.deepEqual(params, []);

              return real.query(q);

            }

            if (q === "COMMIT") {

              assert.deepEqual(params, []);

              await verifyLock();

              ready();

              const count =
                operation?.entries.length || 0;

              assert.equal(walletIndex, count);
              assert.equal(ledgerIndex, count);

              try {

                const result =
                  await real.query(q);

                assert.equal(
                  result.command,
                  "COMMIT"
                );

                active = false;

                if (operation) {

                  commits.push({

                    operationId:
                      operation.operationId,

                    mode

                  });

                }

                return result;

              } catch (error) {

                poisoned = true;

                throw error;

              }

            }

            assert.ok(

              allowed.read.has(q) ||

              allowed.write.has(q),

              "SQL_OUTSIDE_WRITER_ALLOWLIST"

            );

            if (allowed.read.has(q)) {

              checkRead(
                q,
                params,
                mode,
                input
              );

              return real.query(text, params);

            }

            if (

              q.startsWith(
                "INSERT INTO lsp_runtime.operations"
              )

            ) {

              assert.equal(operation, null);

              operation = validateReceipt(

                scope,

                mode,

                input,

                params

              );

            } else if (

              q.startsWith(
                "UPDATE lsp_runtime.wallets"
              )

            ) {

              assert.equal(mode, "gift");

              assert.ok(operation);

              assert.equal(
                walletIndex,
                ledgerIndex
              );

              const entry =
                operation.entries[walletIndex];

              assert.ok(entry);

              assert.ok(

                q.includes(
                  "SET " + entry.asset + " = $2"
                )

              );

              assert.deepEqual(

                params.map(String),

                [

                  entry.uid,

                  entry.balanceAfter,

                  entry.revision,

                  (
                    BigInt(entry.revision) - 1n
                  ).toString(),

                  entry.balanceBefore

                ].map(String)

              );

              walletIndex++;

            } else if (

              q.startsWith(
                "INSERT INTO lsp_runtime.ledger"
              )

            ) {

              assert.equal(mode, "gift");

              assert.ok(operation);

              assert.equal(

                walletIndex,

                ledgerIndex + 1

              );

              const entry =
                operation.entries[ledgerIndex];

              assert.ok(entry);

              assert.deepEqual(

                params.map(String),

                [

                  entry.uid,

                  entry.revision,

                  operation.operationId,

                  entry.asset,

                  entry.delta,

                  entry.balanceBefore,

                  entry.balanceAfter

                ].map(String)

              );

              ledgerIndex++;

            } else {

              deny("UNAPPROVED_BUSINESS_WRITE");

            }

            return real.query(text, params);

          },

          release(discard = false) {

            if (released) return;

            released = true;

            activeTransactions--;

            if (discard || active) {

              poisoned = true;

            }

            real.release(discard || active);

          }

        };

      }

    };

  }

  /* ======================================
     VERIFIED REPOSITORY CORE
  ====================================== */

  function repository(mode, input) {

    ready();

    const transport =
      scopedPool(mode, input);

    return src.core.createRepositoryCore(

      transport,

      {

        requireLiveGiftAuthorization: true,

        productionPkEnabled: true,

        labPkEnabled: false,

        labGameEnabled: false,

        validateUid: scope.uid,

        validateActor() {

          deny("ADMIN_OUTSIDE_GIFT_PK_SCOPE");

        },

        async run(work) {

          try {

            return await src.core.runTransaction(

              transport,

              work,

              {

                database: DB,

                username: USER

              }

            );

          } catch (error) {

            if (

              error.code ===
                "COMMIT_OUTCOME_UNKNOWN"

            ) {

              poisoned = true;

            }

            throw error;

          }

        }

      }

    );

  }

  /* ======================================
     PUBLIC WRITER CAPABILITY

     Never expose the unrestricted core.
  ====================================== */

  return Object.freeze({

    async sendLiveGift(input) {

      ready();

      const intent =
        giftIntent(scope, input);

      return repository(

        "gift",

        intent

      ).sendLiveGift(intent);

    },

    async openPkRound(input) {

      ready();

      const intent =
        openIntent(scope, input);

      return repository(

        "open",

        intent

      ).openPkRound(intent);

    },

    async settlePkRound(roundId) {

      ready();

      scope.round(roundId);

      return repository(

        "settle",

        { roundId }

      ).settlePkRound(roundId);

    },

    async cancelPkRound(roundId, reason) {

      ready();

      scope.round(roundId);

      assert.ok([

        "host_stopped",

        "host_disconnected",

        "server_restart",

        "open_aborted"

      ].includes(reason));

      return repository(

        "settle",

        { roundId, reason }

      ).cancelPkRound(roundId, reason);

    },

    status() {

      return {

        closed,

        poisoned,

        activeTransactions,

        businessCommits: commits.length

      };

    },

    close() {

      closed = true;

      assert.equal(

        activeTransactions,

        0,

        "WRITER_TRANSACTIONS_STILL_ACTIVE"

      );

    }

  });

}

/* ==========================================
   OFFLINE PREFLIGHT

   No synthetic database mutations.
   No fake authenticated sessions.
========================================== */

async function preflight() {

  assert.equal(process.argv[2], "--check");

  guard();

  for (const key of [

    "RESTORE_URL",

    "LAB_SQL_URL",

    "LSP_GIFT_PK_LAB_WRITER_ENABLED"

  ]) {

    assert.equal(
      process.env[key],
      undefined,
      "UNSAFE_PREFLIGHT_ENV:" + key
    );

  }

  const checks = [];

  function pass(name) {

    checks.push(name);

    console.log("[CHECK]", name, "PASS");

  }

  pass("ISOLATED_WORKER_GUARD");

  const src = loadSources();

  pass("VERIFIED_READER_SOURCE_REUSED");

  pass("PATCHED_TRANSACTION_CORE_PINNED");

  pass("ORIGINAL_WRITER_ALLOWLIST_11_5");

  const uidA =

    "runtime-v6-" + "a".repeat(32);

  const uidB =

    "runtime-v6-" + "b".repeat(32);

  const roundId =

    "a707d101-0000-4000-8000-000000000001";

  const settings = {

    permittedUids: [uidA, uidB],

    permittedRooms: ["lab-room-a", "lab-room-b"],

    permittedRoundIds: [roundId]

  };

  const scope = createScope(settings);

  assert.throws(

    () => scope.uid(
      "runtime-v6-" + "c".repeat(32)
    )

  );

  assert.throws(

    () => scope.room("foreign-room")

  );

  assert.throws(

    () => scope.round(
      "a707c101-0000-4000-8000-000000000001"
    )

  );

  pass("FOREIGN_UID_ROOM_ROUND_DENIED");

  const gift = {

    fromUid: uidA,

    toUid: uidB,

    requestId:
      "a707d102-0000-4000-8000-000000000002",

    source: "sfu",

    roomId: "lab-room-b",

    liveSession: "123",

    giftId: "rose",

    quantity: 5,

    unitCost: "10",

    autoPk: true,

    pkRoundId: null,

    // Never authorizes a real transaction.
    assertAuthorized: () => false

  };

  const intent = giftIntent(scope, gift);

  assert.equal(intent.amount, "50");

  assert.ok(Object.isFrozen(intent));

  assert.throws(

    () => giftIntent(scope, {

      ...gift,

      assertAuthorized: undefined

    })

  );

  assert.throws(

    () => giftIntent(scope, {

      ...gift,

      source: "linked-live"

    })

  );

  pass("GIFT_INTENT_AND_AUTH_CONTRACT");

  const open = {

    roundId,

    hosts: [uidA, uidB],

    rooms: ["lab-room-a", "lab-room-b"],

    sessions: ["123", "124"],

    durationMs: 180000,

    assertAuthorized: () => false

  };

  const pk = openIntent(scope, open);

  assert.ok(Object.isFrozen(pk.hosts));

  assert.throws(

    () => openIntent(scope, {

      ...open,

      durationMs: 1000

    })

  );

  assert.throws(

    () => openIntent(scope, {

      ...open,

      assertAuthorized: undefined

    })

  );

  pass("PK_INTENT_AND_ACTUAL_DURATION");

  let connectionAttempts = 0;

  const writer = createWriter({

    src,

    ...settings,

    enabled: false,

    pool: {

      async connect() {

        connectionAttempts++;

        deny("PREFLIGHT_CONNECTION_DENIED");

      }

    },

    async verifyLock() {

      deny("PREFLIGHT_LOCK_DENIED");

    }

  });

  for (const method of [

    "sendLiveGift",

    "openPkRound",

    "settlePkRound",

    "cancelPkRound"

  ]) {

    await assert.rejects(

      () => writer[method]({}),

      error =>

        error.code === "GIFT_PK_WRITER_DISABLED"

    );

  }

  assert.equal(connectionAttempts, 0);

  pass("ALL_FOUR_WRITERS_DEFAULT_LOCKED");

  for (const method of [

    "requestTransfer",

    "requestWithdrawal",

    "creditAdminTopup",

    "createPaymentOrder",

    "settleGameRound",

    "getWallet"

  ]) {

    assert.equal(writer[method], undefined);

  }

  pass("UNRELATED_REPOSITORY_APIS_NOT_EXPOSED");

  writer.close();

  await assert.rejects(

    () => writer.sendLiveGift(gift),

    error =>

      error.code === "GIFT_PK_WRITER_CLOSED"

  );

  assert.equal(

    writer.status().businessCommits,

    0

  );

  assert.equal(connectionAttempts, 0);

  pass("CLOSED_WRITER_FAILS_CLOSED");

  assert.equal(checks.length, 10);

  console.log(

    "\n[GIFT PK WRITER PREFLIGHT REPORT]",

    JSON.stringify({

      version: VERSION,

      checksPassed: checks.length,

      readerSourceVerified: true,

      patchedRuntimeVerified: true,

      readerSqlTemplates: 9,

      writerSqlReadTemplates: 11,

      writerSqlWriteTemplates: 5,

      writerSqlAllowlistSha256:
        PIN.writerAllowlist,

      originalWriterScopeUnchanged: true,

      writerMethods: 4,

      writerEnabled: false,

      connectionAttempts,

      databaseConnected: false,

      financialMutationCount: 0,

      authMutationCount: 0,

      applicationStarted: false,

      actualWriterIntegration: false,

      productionCutover: false,

      status:
        "PASS_RESTRICTED_GIFT_PK_WRITER_PREFLIGHT"

    }, null, 2)

  );

}

module.exports = Object.freeze({

  loadSources,

  createWriter

});

if (require.main === module) {

  preflight().catch(error => {

    console.error(

      "[GIFT PK WRITER FAILED]",

      error.code || error.name,

      error.message

    );

    process.exitCode = 1;

  });

}
