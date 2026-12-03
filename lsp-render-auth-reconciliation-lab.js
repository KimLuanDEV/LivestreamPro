
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const VERSION = "V22.0D.3B.7D.2B.2B";
const TABLE = "lsp_accounts.trusted_devices";
const TTL = 2592000000;

const hash = x => crypto.createHash("sha256").update(x).digest("hex");
const hex = x => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
const ms = x => Number.isSafeInteger(x) && x > 0;

const uid = x =>
  typeof x === "string" &&
  /^runtime-v6-[a-f0-9]{32}$/.test(x);

const pins = {
  "lsp-auth-writer.sql":
    "91e87fc9686afe5deab1b142660845f6c84810848c0773263263a92ad702bc04",

  "lsp-trusted-device.js":
    "4b266976b6ebbc6be269ca078f10c7bae999720eb5436da542bbdf710082cca1"
};


/* ==========================================
   PINNED SQL SOURCE
========================================== */

function verifySources() {

  for (const [file, expected] of Object.entries(pins)) {

    assert.equal(
      hash(fs.readFileSync(path.join(__dirname, file))),
      expected,
      "SOURCE_CHANGED:" + file
    );

  }

}


/* ==========================================
   DEVICE SNAPSHOT FINGERPRINT

   Compatible with the existing zero boot
   manifest fingerprint format.
========================================== */

function deviceFingerprint(rows) {

  return {
    count: rows.length,
    sha256: hash(
      JSON.stringify([...rows].sort())
    )
  };

}


/* ==========================================
   STRICT SNAPSHOT VALIDATION
========================================== */

function validateSnapshot(s) {

  assert.ok(
    ms(s.dbTimeMs) &&
    hex(s.usersSha256)
  );

  const keys = Object.keys(s.manifest).sort();

  assert.equal(keys.length, 28);
  assert.ok(keys.includes(TABLE));

  for (const key of keys) {

    assert.match(
      key,
      /^lsp_[a-z0-9_]+\.[a-z0-9_]+$/
    );

    const t = s.manifest[key];

    assert.ok(
      Number.isSafeInteger(t.count) &&
      t.count >= 0 &&
      hex(t.sha256)
    );

  }

  assert.ok(
    Array.isArray(s.devices) &&
    s.devices.length <= 10000
  );

  assert.deepEqual(
    s.manifest[TABLE],
    deviceFingerprint(s.devices)
  );

  const devices = new Map();

  for (const raw of s.devices) {

    assert.equal(typeof raw, "string");

    const r = JSON.parse(raw);

    assert.deepEqual(
      Object.keys(r).sort(),
      [
        "expires_at_ms",
        "revoked_at_ms",
        "token_digest",
        "uid"
      ]
    );

    assert.ok(
      uid(r.uid) &&
      hex(r.token_digest) &&
      ms(r.expires_at_ms)
    );

    assert.ok(
      r.revoked_at_ms === null ||
      ms(r.revoked_at_ms)
    );

    const key = JSON.stringify([
      r.uid,
      r.token_digest
    ]);

    assert.ok(!devices.has(key));

    devices.set(key, {
      raw,
      row: r
    });

  }

  return devices;

}


/* ==========================================
   BASELINE BINDING
========================================== */

function baselineDigest(s) {

  validateSnapshot(s);

  return hash(JSON.stringify({

    dbTimeMs: s.dbTimeMs,

    usersSha256: s.usersSha256,

    manifest: Object.keys(s.manifest)
      .sort()
      .map(k => [
        k,
        s.manifest[k].count,
        s.manifest[k].sha256
      ]),

    devices: [...s.devices].sort()

  }));

}


/* ==========================================
   INDEPENDENT DELTA CLASSIFIER

   Pure offline evidence classification.

   Never grants authority.
   Never clears a journal.
   Never retries a transaction.
========================================== */

function classify({ before, after, intent }) {

  try {

    const b = validateSnapshot(before);
    const a = validateSnapshot(after);

    assert.equal(
      intent.baselineSha256,
      baselineDigest(before)
    );

    assert.ok(
      Array.isArray(intent.params) &&
      intent.params.length === 7
    );

    const [
      u,
      action,
      version,
      newHash,
      newVersion,
      digest,
      prior
    ] = intent.params;

    assert.ok(
      uid(u) &&
      action === "issue_device"
    );

    assert.ok(
      typeof version === "string" &&
      version.length > 0 &&
      version.length <= 256
    );

    assert.equal(newHash, null);
    assert.equal(newVersion, null);

    assert.ok(
      hex(digest) &&
      (
        prior === null ||
        (hex(prior) && prior !== digest)
      )
    );


    /* ======================================
       DATABASE CLOCK
    ====================================== */

    assert.ok(
      after.dbTimeMs >= before.dbTimeMs
    );


    /* ======================================
       LEGACY JSON MUST REMAIN UNCHANGED
    ====================================== */

    assert.equal(
      after.usersSha256,
      before.usersSha256
    );


    /* ======================================
       PROTECT ALL OTHER MANIFEST TABLES
    ====================================== */

    assert.deepEqual(

      Object.keys(before.manifest).sort(),

      Object.keys(after.manifest).sort()

    );

    for (const key of Object.keys(before.manifest)) {

      if (key !== TABLE) {

        assert.deepEqual(
          before.manifest[key],
          after.manifest[key]
        );

      }

    }


    /* ======================================
       EXACT TARGET DEVICE
    ====================================== */

    const target = JSON.stringify([
      u,
      digest
    ]);

    assert.ok(
      !b.has(target),
      "PREEXISTING_DIGEST"
    );


    /* ======================================
       PRESERVE ALL EXISTING DEVICES
    ====================================== */

    for (const [key, item] of b) {

      assert.equal(
        a.get(key)?.raw,
        item.raw
      );

    }


    /* ======================================
       NO VISIBLE MUTATION

       Not final proof of rollback.
    ====================================== */

    if (a.size === b.size) {

      return "MATCH_NO_DELTA";

    }


    /* ======================================
       EXACTLY ONE NEW DEVICE
    ====================================== */

    assert.equal(
      a.size,
      b.size + 1
    );

    const inserted = a.get(target)?.row;

    assert.ok(
      inserted &&
      inserted.revoked_at_ms === null
    );


    /* ======================================
       EXACT 30-DAY EXPIRATION

       Use database clock bounds.
    ====================================== */

    const issued =
      inserted.expires_at_ms - TTL;

    assert.ok(
      issued >= before.dbTimeMs &&
      issued <= after.dbTimeMs
    );


    /* ======================================
       PRIOR TRUSTED DEVICE VALIDITY
    ====================================== */

    if (prior !== null) {

      const old = b.get(
        JSON.stringify([u, prior])
      )?.row;

      assert.ok(
        old &&
        old.revoked_at_ms === null &&
        old.expires_at_ms > issued
      );

    }

    return "MATCH_COMMIT_DELTA";

  } catch {

    return "INDETERMINATE";

  }

}


/* ==========================================
   OFFLINE REGRESSION
========================================== */

function main() {

  assert.equal(
    process.argv[2],
    "--check"
  );

  verifySources();

  const u =
    "runtime-v6-" + "a".repeat(32);

  const other =
    "runtime-v6-" + "c".repeat(32);

  const digest = "b".repeat(64);
  const prior = "d".repeat(64);

  const t = 1800000000000;

  const row = (
    user,
    token,
    expires,
    revoked = null
  ) => JSON.stringify({

    uid: user,
    token_digest: token,
    expires_at_ms: expires,
    revoked_at_ms: revoked

  });

  const old = row(
    u, prior, t + TTL
  );

  const foreign = row(
    other, "e".repeat(64), t + TTL
  );

  const added = row(
    u, digest, t + 10 + TTL
  );


  /* Synthetic manifest for offline tests. */

  const manifest = Object.fromEntries(

    Array.from(
      { length: 27 },
      (_, i) => [
        "lsp_fixture.t" + i,
        {
          count: 1,
          sha256: hash(String(i))
        }
      ]
    )

  );

  const snap = (rows, time) => ({

    dbTimeMs: time,

    usersSha256: hash("fixture-json"),

    manifest: {

      ...structuredClone(manifest),

      [TABLE]: deviceFingerprint(rows)

    },

    devices: rows

  });

  const before = snap(
    [old, foreign], t
  );

  const after = snap(
    [old, foreign, added], t + 20
  );

  const intent = {

    baselineSha256: baselineDigest(before),

    params: [
      u,
      "issue_device",
      "legacy",
      null,
      null,
      digest,
      prior
    ]

  };

  let passed = 0;

  function test(
    name,
    expected,
    change = () => {}
  ) {

    const input = structuredClone({
      before,
      after,
      intent
    });

    change(input);

    assert.equal(
      classify(input),
      expected,
      name
    );

    passed++;

    console.log(
      "[AUTH RECONCILIATION CHECK]",
      name,
      "PASS"
    );

  }

  const bad = "INDETERMINATE";


  test(
    "EXACT_DEVICE_INSERT",
    "MATCH_COMMIT_DELTA"
  );


  test(
    "SECURITY_CODE_LOGIN",
    "MATCH_COMMIT_DELTA",
    x => x.intent.params[6] = null
  );


  test(
    "EXACT_NO_DELTA",
    "MATCH_NO_DELTA",
    x => x.after = snap(
      [old, foreign], t + 20
    )
  );


  test(
    "ROW_ORDER_INDEPENDENT",
    "MATCH_COMMIT_DELTA",
    x => x.after.devices.reverse()
  );


  test(
    "BASELINE_TAMPER",
    bad,
    x => x.intent.baselineSha256 = hash("other")
  );


  test(
    "OTHER_TABLE_CHANGED",
    bad,
    x => x.after.manifest["lsp_fixture.t0"].sha256 =
      hash("changed")
  );


  test(
    "USERS_JSON_CHANGED",
    bad,
    x => x.after.usersSha256 = hash("changed")
  );


  test(
    "DEVICE_SNAPSHOT_HASH_MISMATCH",
    bad,
    x => x.after.devices.pop()
  );


  test(
    "FOREIGN_UID_INSERT",
    bad,
    x => x.after = snap(
      [
        old,
        foreign,
        row(other, digest, t + 10 + TTL)
      ],
      t + 20
    )
  );


  test(
    "WRONG_DIGEST",
    bad,
    x => x.after = snap(
      [
        old,
        foreign,
        row(u, "f".repeat(64), t + 10 + TTL)
      ],
      t + 20
    )
  );


  test(
    "WRONG_EXPIRATION",
    bad,
    x => x.after = snap(
      [
        old,
        foreign,
        row(u, digest, t + 10 + TTL + 1000)
      ],
      t + 20
    )
  );


  test(
    "NEW_DEVICE_REVOKED",
    bad,
    x => x.after = snap(
      [
        old,
        foreign,
        row(u, digest, t + 10 + TTL, t + 10)
      ],
      t + 20
    )
  );


  test(
    "OLD_DEVICE_CHANGED",
    bad,
    x => x.after = snap(
      [
        row(u, prior, t + TTL, t + 10),
        foreign,
        added
      ],
      t + 20
    )
  );


  test(
    "UNRELATED_DEVICE_DELETED",
    bad,
    x => x.after = snap(
      [old, added], t + 20
    )
  );


  test(
    "EXTRA_INSERT",
    bad,
    x => x.after = snap(
      [
        old,
        foreign,
        added,
        row(u, "f".repeat(64), t + TTL)
      ],
      t + 20
    )
  );


  test(
    "PREEXISTING_TARGET",
    bad,
    x => {

      x.before = snap(
        [old, foreign, added], t
      );

      x.intent.baselineSha256 =
        baselineDigest(x.before);

    }
  );


  test(
    "PRIOR_DEVICE_EXPIRED",
    bad,
    x => {

      const expired = row(
        u, prior, t
      );

      x.before = snap(
        [expired, foreign], t
      );

      x.after = snap(
        [expired, foreign, added],
        t + 20
      );

      x.intent.baselineSha256 =
        baselineDigest(x.before);

    }
  );


  test(
    "DUPLICATE_DEVICE_KEY",
    bad,
    x => x.after = snap(
      [old, foreign, added, added],
      t + 20
    )
  );


  test(
    "CLOCK_REVERSED",
    bad,
    x => x.after.dbTimeMs = t - 1
  );


  test(
    "REGISTRATION_NOT_SUPPORTED",
    bad,
    x => x.intent.params[1] = "register_account"
  );


  assert.equal(passed, 20);

  console.log(JSON.stringify({

    version: VERSION,

    passed,

    mode: "OFFLINE_DELTA_CLASSIFIER",

    databaseConnected: false,

    actualJournalArmed: false,

    journalResolved: false,

    actualWriterEnabled: false,

    productionCutover: false,

    status: "PASS_AUTH_RECONCILIATION_OFFLINE"

  }, null, 2));

}


/* ==========================================
   PRIVATE CONTROLLER EXPORTS
========================================== */

module.exports = Object.freeze({

  verifySources,

  baselineDigest,

  classify

});


if (require.main === module) {

  try {

    main();

  } catch (e) {

    console.error(
      "[AUTH RECONCILIATION FAILED]",
      e.code || e.name,
      e.message
    );

    process.exitCode = 1;

  }

}
