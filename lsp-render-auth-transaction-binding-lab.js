
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");
const { fork } = require("node:child_process");
const { on, once } = require("node:events");

const VERSION = "V22.0D.3B.7D.2B.2C.2";
const LOCK = 30302222, FENCE = 2202;

const PARENT = "lsp-render-gift-pk-parent-recovery-lab.js";
const GRANT = "lsp-render-auth-mutation-authorization-lab.js";
const ZERO = "lsp-render-gift-pk-zero-boot-lab.js";
const OBSERVER = "lsp-render-auth-independent-observer-lab.js";
const CLASSIFIER = "lsp-render-auth-reconciliation-lab.js";

const JOURNAL = "gift-pk-reconciliation-required.json";
const INTENT = "auth-mutation-intent.json";

const PIN = {
  [PARENT]: "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",
  [GRANT]: "d7f156ad7e827dab5a2d3b6c104b110beb9026b1490e3d816c542858ed6fdaf2",
  [ZERO]: "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",
  [OBSERVER]: "e3724e4b2b34d688a72a27b30b5b0e7958e82ad6a32d06da9c7ecc2fa93a5c26",
  [CLASSIFIER]: "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",
  "lsp-auth-writer.js": "7231575afe37bab74c5c1574c71b688827c836a8be61e29c05ac7e344038313b"
};

const hash = x => crypto.createHash("sha256").update(x).digest("hex");
const fileHash = f => hash(fs.readFileSync(f));
const json = x => JSON.stringify(x);
const clone = x => JSON.parse(json(x));
const nonce = () => crypto.randomBytes(32).toString("hex");

const checks = [];
let phase = "START";

function pass(name) {
  checks.push(name);
  console.log("[AUTH BINDING CHECK]", name, "PASS");
}


/* ==========================================
   PINNED SOURCE LOADER
========================================== */

function pinned(file) {
  const bytes = fs.readFileSync(path.join(__dirname, file));
  assert.equal(hash(bytes), PIN[file], "SOURCE_CHANGED:" + file);
  return bytes.toString("utf8");
}

function load(file, names) {
  let s = pinned(file);

  const mark = "\nmain().catch(";

  assert.equal(
    s.split(mark).length,
    2,
    "ENTRYPOINT_CHANGED:" + file
  );

  s = s.replace(
    mark,
    "\nif (require.main === module) main().catch("
  );

  const f = path.join(__dirname, file);
  const m = new Module(f, module);

  m.filename = f;
  m.paths = Module._nodeModulePaths(__dirname);

  m._compile(
    s + "\nmodule.exports = {" + names.join(",") + "};\n",
    f
  );

  return m.exports;
}


/* ==========================================
   PRIVATE RECOVERY STORAGE
========================================== */

function privateDirectory(directory) {
  const st = fs.lstatSync(directory);

  assert.ok(st.isDirectory() && !st.isSymbolicLink());
  assert.equal(fs.realpathSync(directory), directory);
  assert.equal(st.mode & 0o077, 0);

  return st;
}

function syncDir(directory) {
  const fd = fs.openSync(directory, "r");

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function absent(file) {
  try {
    fs.lstatSync(file);
  } catch (e) {
    if (e.code === "ENOENT") return;
    throw e;
  }

  throw new Error("UNEXPECTED_RECOVERY_ARTIFACT");
}


/* ==========================================
   ONE-TIME TRANSACTION BINDING
========================================== */

function bind({
  parent,
  grantApi,
  directory,
  baseline,
  baselineSha256,
  params,
  tx,
  childPid,
  challenge,
  live = () => true
}) {

  const original = privateDirectory(directory);

  const bound = Object.freeze(
    JSON.parse(grantApi.scope(params))
  );

  const baselineFile = path.join(directory, "baseline.json");
  const bindingFile = path.join(directory, "transaction-binding.json");
  const journalFile = path.join(directory, JOURNAL);
  const intentFile = path.join(directory, INTENT);

  const identity = Object.freeze(clone(tx.identity));

  let step = 1;
  let busy = false;
  let denied = false;

  let cap;
  let bindingSha;
  let journalSha;
  let intentSha;

  let commitAttempted = false;

  function directoryCheck() {
    parent.guard();

    const st = privateDirectory(directory);

    assert.equal(st.dev, original.dev);
    assert.equal(st.ino, original.ino);

    return st;
  }

  parent.writeExclusive(baselineFile, baseline);

  const baselineFileSha = fileHash(baselineFile);

  function evidence() {
    directoryCheck();

    assert.equal(
      fileHash(baselineFile),
      baselineFileSha,
      "BASELINE_FILE_CHANGED"
    );

    if (bindingSha) {

      assert.equal(
        fileHash(bindingFile),
        bindingSha,
        "BINDING_CHANGED"
      );

      assert.equal(
        fileHash(journalFile),
        journalSha,
        "JOURNAL_CHANGED"
      );

      assert.equal(
        fileHash(intentFile),
        intentSha,
        "INTENT_CHANGED"
      );
    }
  }

  function alive() {
    assert.ok(!denied && live(), "BINDING_CLOSED");
  }

  async function verify() {
    alive();
    evidence();

    assert.equal(
      await tx.verify(identity),
      true,
      "TRANSACTION_FENCE_LOST"
    );

    alive();
    evidence();

    return true;
  }

  const auth = grantApi.createAuthorization({
    parent,
    directory,
    verifyDirectory: directoryCheck,
    verifyLock: verify
  });

  async function request(message) {

    if (busy || denied || step > 3) {
      denied = true;
      throw new Error("IPC_REPLAY_OR_BUSY");
    }

    busy = true;

    try {

      /*
       * Copy and freeze BEFORE the first await.
       * No mutable parameters cross this boundary.
       */

      const m = clone(message);

      assert.deepEqual(
        Object.keys(m).sort(),
        ["challenge", "params", "seq"]
      );

      assert.equal(
        m.challenge,
        challenge,
        "IPC_CHALLENGE_MISMATCH"
      );

      assert.equal(
        m.seq,
        step,
        "IPC_SEQUENCE_MISMATCH"
      );

      const p = Object.freeze(
        JSON.parse(grantApi.scope(m.params))
      );

      assert.equal(
        json(p),
        json(bound),
        "IPC_SCOPE_MISMATCH"
      );

      await verify();


      /* ====================================
         STEP 1 — DURABLE AUTHORIZATION
      ==================================== */

      if (step === 1) {

        cap = await auth.issue(p, baselineSha256);

        journalSha = fileHash(journalFile);
        intentSha = fileHash(intentFile);

        parent.writeExclusive(bindingFile, {

          version: VERSION,
          mode: "READ_ONLY_REHEARSAL",

          operationId: cap.operationId,
          childPid,

          challengeSha256: hash(challenge),

          identity,

          paramsSha256: hash(json(bound)),

          baselineSha256,
          baselineFileSha,

          journalSha,
          intentSha

        });

        bindingSha = fileHash(bindingFile);

        await verify();


      /* ====================================
         STEP 2 — EXACT PARAMETER PROOF
      ==================================== */

      } else if (step === 2) {

        await auth.authorizeMutation(cap, p);

        await verify();

        /*
         * Only a read-only SELECT is permitted.
         * No mutate_auth_v1 invocation.
         */

        assert.equal(
          await tx.proof(p),
          true,
          "PARAMETER_PROOF_FAILED"
        );

        await verify();


      /* ====================================
         STEP 3 — ONE-TIME COMMIT
      ==================================== */

      } else {

        await auth.authorizeCommit(cap, p);

        await verify();

        commitAttempted = true;

        try {

          assert.equal(
            await tx.commit(),
            "COMMIT"
          );

        } catch {

          throw new Error(
            "BINDING_COMMIT_OUTCOME_UNKNOWN"
          );

        }
      }

      step++;

      return {
        seq: m.seq,
        ok: true,
        readOnly: true
      };

    } catch (e) {

      denied = true;
      throw e;

    } finally {

      busy = false;

    }
  }

  return {
    request,
    status: () => ({
      step,
      denied,
      commitAttempted
    })
  };
}


/* ==========================================
   PRIVATE CHILD IPC
========================================== */

function send(endpoint, value) {
  return new Promise((resolve, reject) => {
    endpoint.send(value, e => e ? reject(e) : resolve());
  });
}

async function childMain() {

  assert.equal(
    process.env.LSP_AUTH_BINDING_CHILD,
    "1"
  );

  assert.equal(process.connected, true);

  const signal = AbortSignal.timeout(25000);

  const [start] = await once(
    process,
    "message",
    { signal }
  );

  for (let seq = 1; seq <= 3; seq++) {

    const reply = once(process, "message", { signal });

    await send(process, {
      seq,
      challenge: start.challenge,
      params: start.params
    });

    assert.deepEqual(
      (await reply)[0],
      { seq, ok: true, readOnly: true }
    );

  }

  process.disconnect();
}

async function runIPC(options) {

  const child = fork(__filename, ["--child"], {

    env: {
      LSP_AUTH_BINDING_CHILD: "1"
    },

    execArgv: [],

    stdio: [
      "ignore",
      "ignore",
      "ignore",
      "ipc"
    ],

    serialization: "json"

  });

  const closed = new Promise(resolve => {
    child.once("close", (code, signal) => {
      resolve({ code, signal });
    });
  });

  child.on("error", () => {});

  const signal = AbortSignal.timeout(25000);
  const messages = on(child, "message", { signal });

  let received = 0;
  let count = 0;
  let finished = false;

  const kill = () => child.kill("SIGKILL");

  signal.addEventListener("abort", kill, { once: true });

  child.on("message", () => {
    received++;
  });

  try {

    const challenge = nonce();

    const broker = bind({

      ...options,

      challenge,

      childPid: child.pid,

      live: () =>
        child.connected &&
        !signal.aborted &&
        child.exitCode === null &&
        received === count + 1

    });

    await send(child, {
      challenge,
      params: options.params
    });

    for await (const [m] of messages) {

      assert.equal(
        received,
        count + 1,
        "IPC_CONCURRENT_REQUEST"
      );

      const reply = await broker.request(m);

      count++;

      await send(child, reply);

      if (count === 3) break;

    }

    assert.equal(count, 3);

    assert.deepEqual(
      await closed,
      { code: 0, signal: null }
    );

    assert.equal(received, 3);

    assert.deepEqual(
      broker.status(),
      {
        step: 4,
        denied: false,
        commitAttempted: true
      }
    );

    finished = true;

  } finally {

    await messages.return();

    if (!finished) child.kill("SIGKILL");

    await closed;

    signal.removeEventListener("abort", kill);

  }
}


/* ==========================================
   OFFLINE REGRESSION
========================================== */

async function offline(parent, grantApi) {

  const root = fs.mkdtempSync(
    path.join(os.tmpdir(), "lsp-auth-binding-")
  );

  const params = [
    "runtime-v6-" + "a".repeat(32),
    "issue_device",
    "legacy",
    null,
    null,
    "b".repeat(64),
    null
  ];

  const baseline = { fixture: true };
  const baselineSha256 = hash(json(baseline));

  function fixture() {

    const directory = fs.mkdtempSync(
      path.join(root, "case-")
    );

    let lock = true;
    let fail = false;
    let proofs = 0;
    let commits = 0;

    const tx = {

      identity: {
        pid: 1,
        started: "fixture"
      },

      async verify(expected) {
        assert.deepEqual(expected, this.identity);
        return lock;
      },

      async proof(p) {
        assert.deepEqual(p, params);
        assert.ok(Object.isFrozen(p));
        proofs++;
        return true;
      },

      async commit() {
        commits++;
        if (fail) throw new Error("lost");
        return "COMMIT";
      }
    };

    const challenge = nonce();

    const options = {
      parent,
      grantApi,
      directory,
      baseline,
      baselineSha256,
      params,
      tx
    };

    const b = bind({
      ...options,
      childPid: 1,
      challenge
    });

    const msg = seq => ({
      seq,
      challenge,
      params: [...params]
    });

    return {
      b,
      msg,
      options,
      directory,
      lose: () => { lock = false; },
      fail: () => { fail = true; },
      counts: () => [proofs, commits]
    };
  }

  try {

    let f = fixture();

    await f.b.request(f.msg(1));
    await f.b.request(f.msg(2));
    await f.b.request(f.msg(3));

    assert.deepEqual(f.counts(), [1, 1]);

    pass("EXACT_ONE_TRANSACTION");


    await assert.rejects(
      () => f.b.request(f.msg(3))
    );

    assert.deepEqual(f.counts(), [1, 1]);

    pass("COMMIT_REPLAY_DENIED");


    f = fixture();

    await assert.rejects(
      () => f.b.request(f.msg(2))
    );

    pass("OUT_OF_ORDER_DENIED");


    f = fixture();

    const wrong = f.msg(1);
    wrong.challenge = nonce();

    await assert.rejects(
      () => f.b.request(wrong)
    );

    pass("WRONG_IPC_CHALLENGE_DENIED");


    f = fixture();

    await f.b.request(f.msg(1));

    const changed = f.msg(2);
    changed.params[5] = nonce();

    await assert.rejects(
      () => f.b.request(changed)
    );

    pass("PARAMETER_SUBSTITUTION_DENIED");


    f = fixture();

    await f.b.request(f.msg(1));

    const mutable = f.msg(2);

    const pending = f.b.request(mutable);

    mutable.params[5] = nonce();

    await pending;

    assert.deepEqual(f.counts(), [1, 0]);

    pass("IMMUTABLE_AWAIT_BOUNDARY");


    f = fixture();

    await f.b.request(f.msg(1));

    f.lose();

    await assert.rejects(
      () => f.b.request(f.msg(2))
    );

    pass("TRANSACTION_LOCK_LOSS_DENIED");


    f = fixture();

    await f.b.request(f.msg(1));
    await f.b.request(f.msg(2));

    fs.appendFileSync(
      path.join(f.directory, "transaction-binding.json"),
      " "
    );

    await assert.rejects(
      () => f.b.request(f.msg(3))
    );

    pass("BINDING_TAMPER_DENIED");


    f = fixture();

    fs.appendFileSync(
      path.join(f.directory, "baseline.json"),
      " "
    );

    await assert.rejects(
      () => f.b.request(f.msg(1))
    );

    pass("DURABLE_BASELINE_TAMPER_DENIED");


    f = fixture();

    await f.b.request(f.msg(1));
    await f.b.request(f.msg(2));

    f.fail();

    await assert.rejects(
      () => f.b.request(f.msg(3)),
      /BINDING_COMMIT_OUTCOME_UNKNOWN/
    );

    await assert.rejects(
      () => f.b.request(f.msg(3))
    );

    assert.deepEqual(f.counts(), [1, 1]);

    assert.ok(
      fs.existsSync(path.join(f.directory, JOURNAL))
    );

    pass("UNKNOWN_COMMIT_NO_RETRY_JOURNAL_RETAINED");


    f = fixture();

    await f.b.request(f.msg(1));

    f.options.tx.identity.pid = 2;

    await assert.rejects(
      () => f.b.request(f.msg(2))
    );

    pass("TRANSACTION_IDENTITY_CHANGED_DENIED");


    f = fixture();

    const parallel = await Promise.allSettled([
      f.b.request(f.msg(1)),
      f.b.request(f.msg(1))
    ]);

    assert.ok(
      parallel.every(x => x.status === "rejected")
    );

    assert.deepEqual(f.counts(), [0, 0]);

    pass("CONCURRENT_REQUESTS_FAIL_CLOSED");


    const ipcDirectory = fs.mkdtempSync(
      path.join(root, "ipc-")
    );

    f = fixture();

    await runIPC({
      ...f.options,
      directory: ipcDirectory
    });

    assert.deepEqual(f.counts(), [1, 1]);

    pass("REAL_CHILD_IPC_THREE_STEPS");


    assert.equal(checks.length, 13);

    console.log(json({

      version: VERSION,
      passed: checks.length,

      databaseConnected: false,

      actualJournalArmed: false,
      actualWriterEnabled: false,
      productionCutover: false,

      status: "PASS_AUTH_BINDING_OFFLINE"

    }));

  } finally {

    /*
     * Remove ONLY the temporary directory
     * created by this offline invocation.
     */

    fs.rmSync(root, {
      recursive: true,
      force: true
    });

  }
}


/* ==========================================
   ACTUAL POSTGRESQL TRANSACTION REHEARSAL
========================================== */

async function actual(raw, parent, grantApi) {

  phase = "LOAD_PINNED_ACTUAL_SOURCES";

  const zero = load(ZERO, [
    "guard",
    "loadWiring",
    "financialUrl",
    "verifyBaseline"
  ]);

  const obs = load(OBSERVER, ["capture"]);

  pinned(CLASSIFIER);

  const classifier = require("./" + CLASSIFIER);

  classifier.verifySources();

  const { loaded } = zero.loadWiring();

  const src = loaded.contracts.bridge.src;

  const url = zero.financialUrl(raw, src);

  const gate = parent.createRuntimeGate();

  const clear = () => {

    assert.equal(gate.assertClear(), true);

    absent(
      path.join(parent.RUNTIME_DIR, INTENT)
    );

  };

  clear();

  const { Client } = require("pg");

  const options = {

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options: "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
    lock_timeout: 3000,
    idle_in_transaction_session_timeout: 30000

  };

  const observer = new Client({

    ...options,

    application_name: "LSP-V22-Binding-Observer"

  });

  const writer = new Client({

    ...options,

    application_name: "LSP-V22-Binding-ReadOnly"

  });

  let parentPid;
  let writerPid;
  let writerClosed = false;
  let poisoned = false;
  let directory;
  let txIdentity;

  observer.on("error", () => {
    poisoned = true;
  });

  writer.on("error", () => {
    poisoned = true;
  });


  /* ========================================
     PARENT ADVISORY LOCK
  ======================================== */

  async function verifyParent() {

    zero.guard();
    clear();

    assert.equal(poisoned, false);

    const r = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_locks

      WHERE locktype = 'advisory'

        AND database = (
          SELECT oid
          FROM pg_database
          WHERE datname = current_database()
        )

        AND classid = 0::oid
        AND objid = $1::oid
        AND objsubid = 1

        AND mode = 'ExclusiveLock'
        AND granted

        AND pid = $2

    `, [LOCK, parentPid]);

    assert.equal(r.rows[0].n, 1);
  }


  /* ========================================
     EXCLUSIVE LAB CONNECTIONS
  ======================================== */

  async function peers(expected) {

    await verifyParent();

    const r = await observer.query(`

      SELECT pid

      FROM pg_stat_activity

      WHERE datname = current_database()

        AND backend_type = 'client backend'

      ORDER BY pid

    `);

    assert.deepEqual(

      r.rows.map(x => x.pid),

      [...expected].sort((a, b) => a - b)

    );

    const p = await observer.query(`

      SELECT count(*)::int AS n

      FROM pg_prepared_xacts

      WHERE database = current_database()

    `);

    assert.equal(p.rows[0].n, 0);
  }


  /* ========================================
     TRANSACTION IDENTITY
  ======================================== */

  async function identity() {

    const r = await writer.query(`

      SELECT

        pg_backend_pid() AS pid,

        transaction_timestamp()::text AS started,

        current_database() AS db,

        current_user AS username,

        current_setting(
          'transaction_read_only'
        ) AS ro

    `);

    const x = r.rows[0];

    assert.equal(x.db, "lsp_financial_v22");
    assert.equal(x.username, "lsp_restore_user");
    assert.equal(x.ro, "on");

    return x;
  }


  /* ========================================
     SECONDARY TRANSACTION FENCE
  ======================================== */

  async function probeFence(expect) {

    const r = await observer.query(

      "SELECT pg_try_advisory_lock($1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    if (r.rows[0].ok) {

      const u = await observer.query(

        "SELECT pg_advisory_unlock($1::int,$2::int) AS ok",

        [LOCK, FENCE]

      );

      assert.equal(u.rows[0].ok, true);

    }

    assert.equal(r.rows[0].ok, expect);
  }


  try {

    phase = "CONNECT_AND_LOCK";

    await observer.connect();

    await src.h.verifyConnection(observer);

    assert.equal(

      (
        await observer.query(
          "SHOW default_transaction_read_only"
        )
      ).rows[0].default_transaction_read_only,

      "on"

    );

    const l = await observer.query(

      "SELECT pg_try_advisory_lock($1::bigint) AS ok, pg_backend_pid() AS pid",

      [LOCK]

    );

    assert.equal(l.rows[0].ok, true);

    parentPid = l.rows[0].pid;

    await peers([parentPid]);

    await probeFence(true);

    pass("ACTUAL_PARENT_LOCK_AND_QUIESCENCE");


    /* ======================================
       VERIFY THE LAST CONFIRMED BASELINE
    ====================================== */

    phase = "CAPTURE_BASELINE";

    const state = await src.h.snapshot(observer);

    zero.verifyBaseline(src, state);

    const before = await obs.capture(observer);

    const baselineSha256 = classifier.baselineDigest(before);

    assert.equal(

      hash(json(before.manifest)),

      "534eb898d381b6064e8bd3020b173b1be5aae2b441fcb7676f1937b941878339"

    );

    pass("ACTUAL_BASELINE_PINNED");


    const params = [

      state.wallets[0].uid,

      "issue_device",

      "legacy",

      null,
      null,

      nonce(),

      null

    ];

    /*
     * Comparison parameters only.
     * No simulated authentication success.
     */


    /* ======================================
       ACTUAL READ-ONLY TRANSACTION
    ====================================== */

    phase = "BEGIN_READ_ONLY_TRANSACTION";

    await writer.connect();

    await src.h.verifyConnection(writer);

    await writer.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    txIdentity = await identity();

    writerPid = txIdentity.pid;

    const f = await writer.query(

      "SELECT pg_try_advisory_xact_lock($1::int,$2::int) AS ok",

      [LOCK, FENCE]

    );

    assert.equal(f.rows[0].ok, true);

    await peers([parentPid, writerPid]);

    await probeFence(false);

    pass("ACTUAL_TRANSACTION_FENCE_CONTENTION");


    /* ======================================
       RESTRICTED TRANSACTION ADAPTER
    ====================================== */

    const tx = {

      identity: txIdentity,

      async verify(expected) {

        await peers([parentPid, writerPid]);

        assert.deepEqual(
          await identity(),
          expected
        );

        const r = await observer.query(`

          SELECT count(*)::int AS n

          FROM pg_locks

          WHERE locktype = 'advisory'

            AND database = (
              SELECT oid
              FROM pg_database
              WHERE datname = current_database()
            )

            AND classid = $1::oid
            AND objid = $2::oid
            AND objsubid = 2

            AND mode = 'ExclusiveLock'
            AND granted

            AND pid = $3

        `, [LOCK, FENCE, writerPid]);

        return r.rows[0].n === 1;
      },

      async proof(p) {

        const r = await writer.query(

          "SELECT ARRAY[$1::text,$2::text,$3::text,$4::text,$5::text,$6::text,$7::text] AS params",

          p

        );

        assert.deepEqual(
          r.rows[0].params,
          [...p]
        );

        return true;
      },

      async commit() {

        return (
          await writer.query("COMMIT")
        ).command;

      }
    };


    /* ======================================
       PERSISTENT REHEARSAL EVIDENCE

       NEVER ARM THE ACTUAL PARENT JOURNAL.
    ====================================== */

    phase = "DURABLE_IPC_BINDING";

    clear();

    const root = path.dirname(parent.RUNTIME_DIR);

    directory = fs.mkdtempSync(

      path.join(root, "auth-binding-rehearsal-")

    );

    syncDir(root);

    assert.equal(

      privateDirectory(directory).dev,

      fs.statSync(parent.RUNTIME_DIR).dev

    );

    await runIPC({

      parent,
      grantApi,
      directory,
      baseline: before,
      baselineSha256,
      params,
      tx

    });

    pass("ACTUAL_IPC_BOUND_READ_ONLY_COMMIT");


    /* ======================================
       INDEPENDENT RECONCILIATION
    ====================================== */

    phase = "INDEPENDENT_READBACK";

    await writer.end();

    writerClosed = true;

    await peers([parentPid]);

    await probeFence(true);

    pass("TRANSACTION_FENCE_RELEASED");

    const after = await obs.capture(observer);

    assert.deepEqual(
      after.triggers,
      before.triggers
    );

    assert.equal(

      classifier.classify({

        before,
        after,

        intent: {
          baselineSha256,
          params
        }

      }),

      "MATCH_NO_DELTA"

    );

    await peers([parentPid]);

    clear();

    pass("ALL_28_TABLES_AND_LEGACY_UNCHANGED");


    parent.writeExclusive(

      path.join(directory, "rehearsal-receipt.json"),

      {

        version: VERSION,

        mode: "READ_ONLY_REHEARSAL",

        baselineSha256,

        classification: "MATCH_NO_DELTA",

        actualMutation: false,

        actualJournalArmed: false,

        bindingSha256: fileHash(
          path.join(directory, "transaction-binding.json")
        )

      }

    );

    pass("REHEARSAL_EVIDENCE_RETAINED_ACTUAL_GATE_CLEAR");


    const u = await observer.query(

      "SELECT pg_advisory_unlock($1::bigint) AS ok",

      [LOCK]

    );

    assert.equal(u.rows[0].ok, true);

    pass("PARENT_LOCK_RELEASED");

  } finally {

    try {

      if (!writerClosed) await writer.end();

    } finally {

      await observer.end();

    }
  }

  pass("DATABASE_CONNECTIONS_CLOSED");

  assert.equal(checks.length, 9);

  console.log(json({

    version: VERSION,

    passed: checks.length,

    database: "lsp_financial_v22",

    evidenceDirectory: directory,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    authFunctionInvoked: false,

    productionCutover: false,

    status: "PASS_ACTUAL_AUTH_BINDING_READ_ONLY"

  }));
}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const mode = process.argv[2];

  if (mode === "--child") {
    return childMain();
  }

  assert.ok(
    ["--check", "--bind"].includes(mode)
  );

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  if (mode === "--check") {
    assert.equal(raw, undefined);
  }

  phase = "SOURCE_PREFLIGHT";

  const parent = load(PARENT, [

    "guard",
    "createFence",
    "writeExclusive",
    "createRuntimeGate",
    "RUNTIME_DIR"

  ]);

  parent.guard();

  pinned("lsp-auth-writer.js");

  const grantApi = load(GRANT, [

    "scope",
    "createAuthorization"

  ]);

  if (mode === "--check") {

    phase = "OFFLINE_REGRESSION";

    return offline(parent, grantApi);

  }

  return actual(raw, parent, grantApi);
}

main().catch(e => {

  console.error(

    "[AUTH BINDING FAILED]",

    phase,

    e.code || e.name,

    /^[A-Z][A-Z0-9_]{0,100}$/.test(e.message || "")
      ? e.message
      : "DETAIL_REDACTED"

  );

  process.exitCode = 1;

  if (process.connected) process.disconnect();

});
