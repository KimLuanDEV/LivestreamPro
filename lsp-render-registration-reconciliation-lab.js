
"use strict";

/* ==========================================
   V22.0D.3B.7D.2B.2C.4A
   REGISTRATION RECONCILIATION

   EXACT FOUR-RECORD DELTA
   EXISTING ACCOUNT PROTECTION
   INDEPENDENT POSTGRESQL OBSERVER

   NO ACTUAL MUTATION
   NO PRODUCTION CUTOVER
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");

const VERSION = "V22.0D.3B.7D.2B.2C.4A";

const OBS =
  "lsp-render-auth-independent-observer-lab.js";

const AUTH =
  "lsp-render-auth-reconciliation-lab.js";

const PARENT =
  "lsp-render-gift-pk-parent-recovery-lab.js";

const ZERO =
  "lsp-render-gift-pk-zero-boot-lab.js";

const PIN = {

  [PARENT]:
    "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37",

  [ZERO]:
    "6bfe90ad5e6b75b6264e9fd12e9456d8cf47150a311a4bd83e36c9531b792c62",

  [OBS]:
    "e3724e4b2b34d688a72a27b30b5b0e7958e82ad6a32d06da9c7ecc2fa93a5c26",

  [AUTH]:
    "a54d90bc9289d17882e99616a92fed10cf01f5f337b11342d35f329c02abca68",

  "lsp-account-registration.sql":
    "ff0bfb26aa9e2e1b36c95bb3988d940cc3ebef0ec8056d64b55181d9b7454cce",

  "lsp-account-registration.js":
    "5a3bafe59f21d7c24fc7fc93fcc84b3f6d8f6620acfb96430893d748358c8b4c"

};

const P = "lsp_accounts.profiles";
const C = "lsp_accounts.credentials";
const W = "lsp_runtime.wallets";
const R = "lsp_runtime.relationships";

const TABLES = [P, C, W, R].sort();

const BASE =
  "534eb898d381b6064e8bd3020b173b1be5aae2b441fcb7676f1937b941878339";

const hash = x =>
  crypto.createHash("sha256")
    .update(x)
    .digest("hex");

const hex = x =>
  typeof x === "string" &&
  /^[a-f0-9]{64}$/.test(x);

const uidOK = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

const fingerprint = rows => ({

  count: rows.length,

  sha256: hash(
    JSON.stringify([...rows].sort())
  )

});


/* ==========================================
   CANONICAL JSON
========================================== */

function canonical(x) {

  if (Array.isArray(x)) {

    return "[" +
      x.map(canonical).join(",") +
      "]";

  }

  if (x !== null && typeof x === "object") {

    return "{" +

      Object.keys(x).sort()
        .map(k =>

          JSON.stringify(k) +
          ":" +
          canonical(x[k])

        ).join(",") +

      "}";

  }

  return JSON.stringify(x);

}

const digest = x => hash(canonical(x));


/* ==========================================
   SOURCE VERIFICATION
========================================== */

function verifySources() {

  for (const [file, expected] of
    Object.entries(PIN)) {

    assert.equal(

      hash(
        fs.readFileSync(
          path.join(__dirname, file)
        )
      ),

      expected,

      "SOURCE_CHANGED:" + file

    );

  }

  require("./" + AUTH).verifySources();

}


/* ==========================================
   EXPECTED REGISTRATION RECORDS

   Actual registration SQL + relationship
   initialization trigger.
========================================== */

function expectedRows(params) {

  assert.ok(
    Array.isArray(params) &&
    params.length === 4
  );

  const [
    uid,
    password,
    securityCode,
    authVersion
  ] = params;

  assert.ok(
    uidOK(uid) &&
    hex(authVersion)
  );

  for (const h of [password, securityCode]) {

    assert.match(
      h,
      /^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/
    );

  }

  return {

    [P]: {

      uid,

      profile_data: {

        uid,

        name: "User",

        avatar: "/icons/icon-192.png",

        cover: "",

        bio: "",

        level: 1,

        exp: 0,

        showTopName: false

      }

    },

    [C]: {

      uid,

      credential_data: {

        password,

        securityCode,

        authVersion

      },

      authorization_data: {

        account: {

          role: "user",

          roles: []

        },

        profile: {

          accountBlocked: false

        }

      }

    },

    [W]: {

      uid,

      opening_coins: 0,

      opening_received: 0,

      opening_deposit: 0,

      opening_sent: 0,

      coins: 0,

      coin_received: 0,

      coin_deposit: 0,

      coin_sent: 0,

      revision: 0

    },

    [R]: {

      uid,

      friends: [],

      incoming_requests: [],

      blocked_users: [],

      revision: 0

    }

  };

}


/* ==========================================
   REGISTRATION INTENT

   Store expected record fingerprints.
   Never persist password or security hash
   directly inside the intent.
========================================== */

function buildIntent(params, before) {

  const rows = expectedRows(params);

  assert.equal(before.uid, params[0]);

  return {

    action: "register_account",

    uid: params[0],

    baselineSha256:
      baselineDigest(before),

    expected: Object.fromEntries(

      TABLES.map(t => [
        t,
        digest(rows[t])
      ])

    )

  };

}


/* ==========================================
   SEPARATE TARGET AND EXISTING RECORDS
========================================== */

function partition(rows, uid) {

  assert.ok(

    Array.isArray(rows) &&

    rows.length <= 10000 &&

    uidOK(uid)

  );

  const remaining = [];
  const targets = [];

  for (const raw of rows) {

    assert.equal(typeof raw, "string");

    const row = JSON.parse(raw);

    assert.equal(typeof row.uid, "string");

    if (row.uid === uid) {

      targets.push(digest(row));

    } else {

      remaining.push(raw);

    }

  }

  assert.ok(

    targets.length <= 1,

    "DUPLICATE_TARGET"

  );

  return {

    remaining:
      fingerprint(remaining),

    target:
      targets[0] ?? null

  };

}


/* ==========================================
   SNAPSHOT VALIDATION
========================================== */

function validate(s) {

  assert.ok(uidOK(s.uid));

  require("./" + AUTH)
    .baselineDigest(s.snapshot);

  assert.equal(
    typeof s.snapshot.usersPresent,
    "boolean"
  );

  assert.ok(
    Array.isArray(s.snapshot.triggers)
  );

  assert.deepEqual(

    Object.keys(s.parts).sort(),

    TABLES

  );

  for (const t of TABLES) {

    const p = s.parts[t];
    const m = s.snapshot.manifest[t];

    assert.ok(

      m &&

      Number.isSafeInteger(
        p.remaining.count
      ) &&

      p.remaining.count >= 0 &&

      hex(p.remaining.sha256)

    );

    assert.ok(
      p.target === null ||
      hex(p.target)
    );

    assert.equal(

      m.count,

      p.remaining.count +
      (p.target === null ? 0 : 1)

    );

    if (p.target === null) {

      assert.deepEqual(
        p.remaining,
        m
      );

    }

  }

}

function baselineDigest(s) {

  validate(s);

  return digest(s);

}

function assertFresh(s) {

  validate(s);

  assert.equal(

    hash(
      JSON.stringify(s.snapshot.manifest)
    ),

    BASE,

    "LIVE_BASELINE_CHANGED"

  );

  assert.equal(
    s.snapshot.usersPresent,
    false
  );

  assert.ok(

    TABLES.every(
      t => s.parts[t].target === null
    ),

    "UID_ALREADY_PRESENT"

  );

  return true;

}


/* ==========================================
   INDEPENDENT REGISTRATION CLASSIFIER
========================================== */

function classify(input) {

  try {

    const {
      before: b,
      after: a,
      intent: i
    } = input;

    validate(b);
    validate(a);

    assert.equal(
      i.action,
      "register_account"
    );

    assert.equal(i.uid, b.uid);
    assert.equal(a.uid, b.uid);

    assert.equal(

      i.baselineSha256,

      baselineDigest(b)

    );

    assert.deepEqual(

      Object.keys(i.expected).sort(),

      TABLES

    );

    assert.ok(

      TABLES.every(
        t => hex(i.expected[t])
      )

    );

    assert.ok(

      a.snapshot.dbTimeMs >=
      b.snapshot.dbTimeMs

    );

    for (const k of [

      "usersSha256",

      "usersPresent",

      "triggers",

      "devices"

    ]) {

      assert.deepEqual(

        a.snapshot[k],

        b.snapshot[k]

      );

    }

    const bm = b.snapshot.manifest;
    const am = a.snapshot.manifest;

    assert.deepEqual(

      Object.keys(am).sort(),

      Object.keys(bm).sort()

    );

    /*
     * Protect the other 24 tables.
     */

    for (const t of Object.keys(bm)) {

      if (!TABLES.includes(t)) {

        assert.deepEqual(am[t], bm[t]);

      }

    }

    let inserted = 0;

    /*
     * Protect every existing record inside
     * the four affected tables.
     */

    for (const t of TABLES) {

      assert.equal(
        b.parts[t].target,
        null
      );

      assert.deepEqual(

        a.parts[t].remaining,

        b.parts[t].remaining

      );

      if (a.parts[t].target !== null) {

        assert.equal(

          a.parts[t].target,

          i.expected[t]

        );

        inserted++;

      }

    }

    if (inserted === 0) {

      return "MATCH_NO_DELTA";

    }

    assert.equal(inserted, 4);

    return "MATCH_REGISTRATION_DELTA";

  } catch {

    return "INDETERMINATE";

  }

}


/* ==========================================
   LOAD PINNED OBSERVER HELPERS
========================================== */

function helpers(file, names) {

  verifySources();

  const filename =
    path.join(__dirname, file);

  let src =
    fs.readFileSync(filename, "utf8");

  const mark =
    "\nmain().catch(error => {";

  assert.equal(
    src.split(mark).length,
    2
  );

  src = src.replace(

    mark,

    "\nif (require.main === module) " +
    "main().catch(error => {"

  );

  const m = new Module(
    filename,
    module
  );

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m._compile(

    src +

    "\nmodule.exports = {" +

    names.join(",") +

    "};\n",

    filename

  );

  return m.exports;

}


/* ==========================================
   SAME-TRANSACTION SNAPSHOT CAPTURE

   Reuse the verified independent observer.
========================================== */

async function captureRegistration(db, uid) {

  assert.ok(uidOK(uid));

  const { capture } =
    helpers(OBS, ["capture"]);

  const parts = {};

  const wrapped = {

    async query(sql, ...args) {

      /*
       * Include relationships in the same
       * repeatable-read trigger inventory.
       */

      const normalized =
        sql.trim().replace(/\s+/g, " ");

      let query = sql;

      if (

        normalized.includes("FROM pg_trigger t") &&

        normalized.includes("'lsp_runtime.wallets'")

      ) {

        assert.equal(

          sql.split(
            "'lsp_runtime.wallets'"
          ).length,

          2

        );

        query = sql.replace(

          "'lsp_runtime.wallets'",

          "'lsp_runtime.wallets', " +
          "'lsp_runtime.relationships'"

        );

      }

      const result =
        await db.query(query, ...args);

      const match = normalized.match(

        /^SELECT to_jsonb\(t\)::text AS value FROM "(lsp_[a-z0-9_]+)"\."([a-z0-9_]+)" t LIMIT 10001$/

      );

      if (match) {

        const t =
          match[1] + "." + match[2];

        if (TABLES.includes(t)) {

          assert.ok(
            !Object.hasOwn(parts, t)
          );

          parts[t] = partition(

            result.rows.map(r => r.value),

            uid

          );

        }

      }

      return result;

    }

  };

  const snapshot =
    await capture(wrapped);

  const result = {

    uid,

    snapshot,

    parts

  };

  validate(result);

  return result;

}


/* ==========================================
   ACTUAL REGISTRATION OBSERVER

   READ-ONLY
   NO APPLICATION BOOT
   NO MUTATION FUNCTION INVOCATION
========================================== */

async function observe(raw) {

  verifySources();

  const parent = helpers(PARENT, [

    "guard",

    "createRuntimeGate",

    "RUNTIME_DIR"

  ]);

  const zero = helpers(ZERO, [

    "guard",

    "loadWiring",

    "financialUrl"

  ]);

  parent.guard();
  zero.guard();

  const gate = parent.createRuntimeGate();

  function clear() {

    gate.assertClear();

    assert.deepEqual(

      fs.readdirSync(
        parent.RUNTIME_DIR
      ).sort(),

      ["controller-identity.json"]

    );

  }

  clear();

  const { loaded } =
    zero.loadWiring();

  const src =
    loaded.contracts.bridge.src;

  const url =
    zero.financialUrl(raw, src);

  const { Client } = require("pg");

  const db = new Client({

    connectionString: url,

    ssl: {
      rejectUnauthorized: false
    },

    options:
      "-c default_transaction_read_only=on",

    connectionTimeoutMillis: 5000,

    statement_timeout: 15000,

    lock_timeout: 3000,

    application_name:
      "LSP-V22-Registration-Observer"

  });

  let poisoned = false;

  db.on("error", () => {

    poisoned = true;

  });

  const lock = 30302222;
  const fence = 2202;

  let passed = 0;

  function pass(name) {

    passed++;

    console.log(
      "[REGISTRATION OBSERVER]",
      name,
      "PASS"
    );

  }

  try {

    await db.connect();

    await src.h.verifyConnection(db);

    assert.equal(

      (
        await db.query(
          "SHOW default_transaction_read_only"
        )
      ).rows[0].default_transaction_read_only,

      "on"

    );

    assert.equal(

      (
        await db.query(

          "SELECT pg_try_advisory_lock($1::bigint) AS ok",

          [lock]

        )
      ).rows[0].ok,

      true

    );

    assert.equal(

      (
        await db.query(

          "SELECT pg_try_advisory_lock($1::int,$2::int) AS ok",

          [lock, fence]

        )
      ).rows[0].ok,

      true

    );


    /* ======================================
       VERIFY BOTH LOCKS AND NO OTHER CLIENT
    ====================================== */

    async function quiescent() {

      clear();

      assert.equal(poisoned, false);

      const q = await db.query(`

        SELECT

          (
            SELECT count(*)::int

            FROM pg_stat_activity

            WHERE datname=current_database()

              AND backend_type='client backend'

              AND pid<>pg_backend_pid()

          ) AS peers,

          (
            SELECT count(*)::int

            FROM pg_prepared_xacts

            WHERE database=current_database()

          ) AS prepared,

          (
            SELECT count(*)::int

            FROM pg_locks

            WHERE locktype='advisory'

              AND pid=pg_backend_pid()

              AND granted

              AND mode='ExclusiveLock'

              AND database=(

                SELECT oid

                FROM pg_database

                WHERE datname=current_database()

              )

              AND (

                (
                  classid=0::oid

                  AND objid=$1::oid

                  AND objsubid=1
                )

                OR

                (
                  classid=$1::oid

                  AND objid=$2::oid

                  AND objsubid=2
                )

              )

          ) AS locks

      `, [lock, fence]);

      assert.deepEqual(q.rows[0], {

        peers: 0,

        prepared: 0,

        locks: 2

      });

    }

    await quiescent();

    pass("READ_ONLY_AND_BOTH_LOCKS_VERIFIED");


    /* ======================================
       VERIFY ACTUAL TABLE SHAPES
    ====================================== */

    const uid =

      "runtime-v6-" +

      crypto.randomBytes(16)
        .toString("hex");

    /*
     * Comparison-only fixture parameters.
     * Never submit these to a writer.
     */

    const params = [

      uid,

      "$2b$10$" + "A".repeat(53),

      "$2b$10$" + "B".repeat(53),

      "c".repeat(64)

    ];

    const shapes =
      expectedRows(params);

    for (const t of TABLES) {

      const [schema, table] =
        t.split(".");

      const q = await db.query(`

        SELECT column_name

        FROM information_schema.columns

        WHERE table_schema=$1

          AND table_name=$2

        ORDER BY column_name

      `, [schema, table]);

      const cols =
        q.rows.map(r => r.column_name)
          .sort();

      console.log(

        "[REGISTRATION COLUMNS]",

        t,

        JSON.stringify(cols)

      );

      assert.deepEqual(

        cols,

        Object.keys(shapes[t]).sort(),

        "COLUMN_CONTRACT_CHANGED:" + t

      );

    }

    pass("FOUR_EXACT_COLUMN_CONTRACTS");


    /* ======================================
       VERIFY PINNED BASELINE AND TRIGGERS
    ====================================== */

    const evidence = fs.readFileSync(

      "/var/lsp-recovery/" +
      "auth-binding-rehearsal-XMu28g/" +
      "baseline.json"

    );

    assert.equal(

      hash(evidence),

      "0f56f8b5990665d605072f7cd094df2bf3e579480d5b14d83e83c62dd5bbf77f"

    );

    const before =
      await captureRegistration(db, uid);

    assertFresh(before);

    assert.deepEqual(

      before.snapshot.triggers
        .filter(t => t.table !== R),

      JSON.parse(evidence).triggers

    );

    const relationshipTriggers =

      before.snapshot.triggers
        .filter(t => t.table === R);

    const expectedTriggers = [

      [

        "RI_ConstraintTrigger_c_21297",

        "INSERT",

        "RI_FKey_check_ins",

        "1fb27f5e28adb2459b50710e06e589994dbce63be44d164630b1c0e929b5f0b7"

      ],

      [

        "RI_ConstraintTrigger_c_21298",

        "UPDATE",

        "RI_FKey_check_upd",

        "f7bc324f04c13acc429da6d04d030ffe2a97edd2c30373425893448a5e6fd977"

      ]

    ].map(

      ([trigger, event, fn, functionSha256]) => ({

        table: R,

        trigger,

        enabled: "O",

        internal: true,

        function: "pg_catalog." + fn,

        triggerSha256: hash(

          `CREATE CONSTRAINT TRIGGER "${trigger}" AFTER ${event} ON lsp_runtime.relationships FROM lsp_accounts.profiles NOT DEFERRABLE INITIALLY IMMEDIATE FOR EACH ROW EXECUTE FUNCTION "${fn}"()`

        ),

        functionSha256

      })

    );

    assert.deepEqual(

      relationshipTriggers,

      expectedTriggers

    );

    pass("ACTUAL_REGISTRATION_CAPTURE_PINNED");


    /* ======================================
       FRESH ACCOUNT ELIGIBILITY
    ====================================== */

    const q = await db.query(`

      SELECT

        EXISTS(

          SELECT 1

          FROM lsp_migration.accounts

          WHERE uid=$1

        ) AS migrated,

        EXISTS(

          SELECT 1

          FROM lsp_accounts.closures

          WHERE uid=$1

        ) AS closed,

        EXISTS(

          SELECT 1

          FROM lsp_deletion_stage.tombstones

          WHERE uid_hash=$2

        ) AS reserved

    `, [uid, hash(uid)]);

    assert.deepEqual(q.rows[0], {

      migrated: false,

      closed: false,

      reserved: false

    });

    pass("FRESH_SYNTHETIC_UID_ELIGIBLE");


    /* ======================================
       INDEPENDENT NO-DELTA CLASSIFICATION
    ====================================== */

    await quiescent();

    const after =
      await captureRegistration(db, uid);

    assertFresh(after);

    const intent =
      buildIntent(params, before);

    assert.equal(

      classify({

        before,

        after,

        intent

      }),

      "MATCH_NO_DELTA"

    );

    pass("ACTUAL_REGISTRATION_NO_DELTA");

    await quiescent();

    pass("ACTUAL_GATE_CLEAR_AND_LOCKS_HELD");

  } finally {

    await db.end();

  }

  pass("CONNECTION_CLOSED");

  assert.equal(passed, 7);

  console.log(JSON.stringify({

    version: VERSION,

    passed,

    databaseConnected: true,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    productionCutover: false,

    status:
      "PASS_ACTUAL_REGISTRATION_OBSERVER"

  }, null, 2));

}


/* ==========================================
   OFFLINE REGRESSION
========================================== */

function main() {

  assert.equal(process.argv[2], "--check");

  verifySources();

  helpers(OBS, ["capture"]);

  const uid =
    "runtime-v6-" + "a".repeat(32);

  const old =
    "runtime-v6-" + "b".repeat(32);

  const params = [

    uid,

    "$2b$10$" + "A".repeat(53),

    "$2b$10$" + "B".repeat(53),

    "c".repeat(64)

  ];

  const expected =
    expectedRows(params);

  const oldRows =
    expectedRows([old, ...params.slice(1)]);

  const base = Object.fromEntries(

    Array.from(

      { length: 23 },

      (_, i) => [

        "lsp_fixture.t" + i,

        fingerprint([])

      ]

    )

  );

  base["lsp_accounts.trusted_devices"] =
    fingerprint([]);

  function snap(rows, time) {

    const manifest =
      structuredClone(base);

    const parts = {};

    for (const t of TABLES) {

      const raws =
        rows[t].map(r => JSON.stringify(r));

      manifest[t] = fingerprint(raws);

      parts[t] = partition(raws, uid);

    }

    return {

      uid,

      snapshot: {

        dbTimeMs: time,

        usersPresent: false,

        usersSha256: hash("absent"),

        manifest,

        devices: [],

        triggers: []

      },

      parts

    };

  }

  const beforeRows =
    Object.fromEntries(

      TABLES.map(t => [
        t,
        [oldRows[t]]
      ])

    );

  const afterRows =
    Object.fromEntries(

      TABLES.map(t => [
        t,
        [oldRows[t], expected[t]]
      ])

    );

  const before = snap(beforeRows, 100);
  const after = snap(afterRows, 101);

  const intent =
    buildIntent(params, before);

  let passed = 0;

  function test(name, want, change = () => {}) {

    const x = structuredClone({

      before,

      after,

      intent

    });

    change(x);

    assert.equal(
      classify(x),
      want,
      name
    );

    passed++;

    console.log(
      "[REGISTRATION DELTA]",
      name,
      "PASS"
    );

  }

  const bad = "INDETERMINATE";

  test(

    "EXACT_FOUR_INSERTS",

    "MATCH_REGISTRATION_DELTA"

  );

  test(

    "NO_DELTA",

    "MATCH_NO_DELTA",

    x => x.after = snap(beforeRows, 101)

  );

  for (const t of TABLES) {

    test(

      "MISSING:" + t,

      bad,

      x => x.after = snap({

        ...afterRows,

        [t]: beforeRows[t]

      }, 101)

    );

  }

  test("NONZERO_WALLET", bad, x => {

    x.after = snap({

      ...afterRows,

      [W]: [

        oldRows[W],

        { ...expected[W], coins: 1 }

      ]

    }, 101);

  });

  test("ROLE_ESCALATION", bad, x => {

    const r =
      structuredClone(expected[C]);

    r.authorization_data.account.role =
      "admin";

    x.after = snap({

      ...afterRows,

      [C]: [oldRows[C], r]

    }, 101);

  });

  test("WRONG_CREDENTIAL", bad, x => {

    const r =
      structuredClone(expected[C]);

    r.credential_data.password =
      params[2];

    x.after = snap({

      ...afterRows,

      [C]: [oldRows[C], r]

    }, 101);

  });

  test("RELATIONSHIP_NOT_EMPTY", bad, x => {

    x.after = snap({

      ...afterRows,

      [R]: [

        oldRows[R],

        {
          ...expected[R],
          friends: [old]
        }

      ]

    }, 101);

  });

  test("EXISTING_ROW_CHANGED", bad, x => {

    x.after = snap({

      ...afterRows,

      [W]: [

        {
          ...oldRows[W],
          coins: 9
        },

        expected[W]

      ]

    }, 101);

  });

  test("OTHER_TABLE_CHANGED", bad, x => {

    x.after.snapshot.manifest["lsp_fixture.t0"] =
      fingerprint(["new"]);

  });

  test("LEGACY_CHANGED", bad, x => {

    x.after.snapshot.usersPresent = true;

  });

  test("TRIGGER_CHANGED", bad, x => {

    x.after.snapshot.triggers.push("changed");

  });

  test("BASELINE_TAMPER", bad, x => {

    x.intent.baselineSha256 = hash("bad");

  });

  test("PREEXISTING_UID", bad, x => {

    x.before = after;

    x.intent.baselineSha256 =
      baselineDigest(after);

  });

  test("CLOCK_REVERSED", bad, x => {

    x.after.snapshot.dbTimeMs = 99;

  });

  assert.throws(() => partition([

    JSON.stringify(expected[P]),

    JSON.stringify(expected[P])

  ], uid));

  passed++;

  console.log(

    "[REGISTRATION DELTA]",

    "DUPLICATE_TARGET_DENIED",

    "PASS"

  );

  assert.ok(

    !JSON.stringify(intent).includes(params[1]) &&

    !JSON.stringify(intent).includes(params[2])

  );

  passed++;

  console.log(

    "[REGISTRATION DELTA]",

    "INTENT_CONTAINS_NO_CREDENTIAL_HASH",

    "PASS"

  );

  assert.equal(passed, 19);

  console.log(JSON.stringify({

    version: VERSION,

    passed,

    databaseConnected: false,

    actualJournalArmed: false,

    actualWriterEnabled: false,

    productionCutover: false,

    status:
      "PASS_REGISTRATION_DELTA_OFFLINE"

  }, null, 2));

}


/* ==========================================
   PRIVATE CONTROLLER EXPORTS
========================================== */

module.exports = Object.freeze({

  verifySources,

  buildIntent,

  baselineDigest,

  assertFresh,

  classify,

  captureRegistration

});


/* ==========================================
   ENTRYPOINT
========================================== */

if (require.main === module) {

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  Promise.resolve().then(() => {

    if (process.argv[2] === "--observe") {

      assert.ok(raw);

      return observe(raw);

    }

    assert.equal(raw, undefined);

    return main();

  }).catch(e => {

    console.error(

      "[REGISTRATION DELTA FAILED]",

      e.code || e.name

    );

    process.exitCode = 1;

  });

}
