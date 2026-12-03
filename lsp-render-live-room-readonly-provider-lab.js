"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0

   V22.0D.3B.7D.2B.2C.4D.2B.2

   ACTUAL LIVE ROOM READ-ONLY PROVIDERS
   EXACT SELECT ALLOWLIST
   INHERITED ZERO-DELTA BASELINE

   NO PRODUCTION CONNECTION
   NO APPLICATION BOOT
   NO BUSINESS MUTATION
========================================== */

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Module = require("node:module");
const vm = require("node:vm");

const { performance } = require("node:perf_hooks");
const { execFileSync } = require("node:child_process");

const VERSION =
  "V22.0D.3B.7D.2B.2C.4D.2B.2";

const DB = "lsp_financial_v22";

const BASELINE =
  "lsp-render-live-room-baseline-lab.js";

const COMPOSITION =
  "lsp-render-live-room-runtime-composition-lab.js";

const PIN = Object.freeze({

  [BASELINE]:
    "67080a1172ad906b0c2b64a22f0e1c2d191ba362318f973868dfa16b39798587",

  [COMPOSITION]:
    "9898790691785e778e8b5e7df3185fa2490bda7402db226cade508d6418a9428",

  "lsp-auth-runtime.js":
    "70cab6a21390087c094b51f05113a7496d2088892319d6c6909624f330392169",

  "lsp-account-reader.js":
    "ffbef809c33ded0788ef3012cda7b3882330ef2e867165b45b30a1772698f9c9",

"lsp-profile-authority.js":
  "69fe9f84792566c6bfb50db7972210b2945fa0a9afbb29a07a906b1f89d363df",

"lsp-social-authority.js":
  "c3a2e766b36c3ae88653a2f4037c880bc803aa048f8f7208615c17249e34a0c0"

});

const checks = [];

let phase = "START";

const hash = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

function pass(name) {

  assert.ok(!checks.includes(name));

  checks.push(name);

  console.log(
    "[LIVE ROOM PROVIDERS]",
    name,
    "PASS"
  );

}

function pinned(name) {

  const bytes = fs.readFileSync(
    path.join(__dirname, name)
  );

const actual = hash(bytes);

if (actual !== PIN[name]) {

  console.error(JSON.stringify({

    source: name,

    expectedSha256: PIN[name],

    actualSha256: actual

  }, null, 2));

  throw Object.assign(

    new Error("PROVIDER_SOURCE_PIN_CHANGED"),

    { code: "PROVIDER_SOURCE_PIN_CHANGED" }

  );

}

  return bytes.toString("utf8");

}

function section(source, start, end) {

  assert.equal(
    source.split(start).length,
    2
  );

  const a = source.indexOf(start);

  const b = source.indexOf(
    end,
    a + start.length
  );

  assert.ok(b > a);

  return source.slice(a, b);

}

function once(source, before, after) {

  assert.equal(
    source.split(before).length,
    2
  );

  return source.replace(
    before,
    () => after
  );

}


/* ==========================================
   INHERITED OFFLINE COMPOSITION

   Never count inherited checks twice.
========================================== */

function verifyInherited() {

  phase = "INHERITED_COMPOSITION";

  pinned(BASELINE);
  pinned(COMPOSITION);

  execFileSync(

    process.execPath,

    [
      path.join(__dirname, COMPOSITION),
      "--check"
    ],

    {
      cwd: __dirname,
      env: process.env,
      stdio: "inherit",
      timeout: 60000
    }

  );

}


/* ==========================================
   EXTRACT READ-ONLY PROVIDER SOURCE

   No production modules are executed.
   No production writer source is loaded.
========================================== */

function loadContracts() {

  phase = "READ_ONLY_PROVIDER_SOURCE";

  const auth = pinned(
    "lsp-auth-runtime.js"
  );

  const account = pinned(
    "lsp-account-reader.js"
  );

  const profile = pinned(
    "lsp-profile-authority.js"
  );

  const social = pinned(
    "lsp-social-authority.js"
  );

  const source = {

    auth:

      section(
        auth,
        "const VERSION =",
        "function validSecret("
      ) +

      section(
        auth,
        "function projectSessionAccount(",
        "async function readLoginState("
      ) +

      section(
        auth,
        "async function loadSessionAccounts()",
        "async function readLoginProfile("
      ),

    account:

      section(
        account,
        "const VERSION =",
        "module.exports ="
      ),

    profile:

      section(
        profile,
        "const VERSION =",
        "const PRODUCTION_HOST ="
      ),

    social:

      section(
        social,
        "const MAX_ACCOUNTS =",
        "function verifyTarget("
      ) +

      section(
        social,
        "function validateMembers(",
        "function createSocialWriter("
      )

  };

  const allowed = new Set();

  /*
   * Extract only actual SELECT templates
   * from the pinned reader functions.
   */

  for (const code of Object.values(source)) {

    for (const match of code.matchAll(
      /(?:db|database|client)\.query\(`([\s\S]*?)`/g
    )) {

      const sql = match[1].replace(

        "${MAX_PROFILES + 1}",

        "5001"

      );

      assert.match(sql.trim(), /^SELECT\b/i);

      assert.equal(
        sql.includes("${"),
        false
      );

      assert.equal(
        sql.includes(";"),
        false
      );

      allowed.add(sql);

    }

  }

  assert.equal(
    allowed.size,
    5,
    "UNEXPECTED_READER_SQL_SCOPE"
  );


  /* ==========================================
   INDEPENDENT APPROVED READER FINGERPRINTS
========================================== */

const approvedSql = new Set([

  // SESSION ACCOUNT SNAPSHOT

  "75f0a395c0a102c7eaf1280d40cb42ff80d88403d33259007d1958d0c715e541",

  // ACCOUNT DIRECTORY

  "f9463a3235c9988c40a26f52feacf406cf2af258b753ee2a2bb65cbf9160114b",

  // VERIFIED OWN WALLET

  "d113ea869c42a7b94b9893ad31f1707017bc32cb2adb506d710a535d86c25ce4",

  // PROFILE SNAPSHOT

  "e9942956a8e284affa310bb7f716bfa1e448481fa87be2b1ce586b400d1677d0",

  // RELATIONSHIP SNAPSHOT

  "133c5dd7c7d7b9dba7b397e48b61dbf0853997f4b69b2512c0060ae8a8d2c0a4"

]);

const actualSql = new Set();

for (const sql of allowed) {

  const fingerprint = hash(

    sql.trim().replace(/\s+/g, " ")

  );

  actualSql.add(fingerprint);

  if (!approvedSql.has(fingerprint)) {

    console.error(

      "[UNAPPROVED READER SHA256]",

      fingerprint

    );

    throw Object.assign(

      new Error("READER_SQL_FINGERPRINT_CHANGED"),

      { code: "READER_SQL_FINGERPRINT_CHANGED" }

    );

  }

}

assert.deepEqual(actualSql, approvedSql);

console.log(

  "[LIVE ROOM SQL FINGERPRINTS]",

  "5/5 VERIFIED"

);


  const factories = {

    auth: vm.compileFunction(

      source.auth +

      "\nreturn createSessionProvider();",

      ["db"]

    ),

    account: vm.compileFunction(

      source.account +

      "\nreturn Object.freeze({" +
      "readDirectory, readOwnWallet});",

      ["db"]

    ),

    profile: vm.compileFunction(

      source.profile +

      "\nreturn createProfileProvider();",

      ["database"]

    ),

    social: vm.compileFunction(

      source.social +

      "\nreturn createRelationshipProvider({" +
      "ttlMs: 3000});",

      [
        "db",
        "DATABASE",
        "VERSION",
        "performance",
        "verifyTarget",
        "readOnly"
      ]

    )

  };

  return Object.freeze({

    factories,

    allowed,

    allowlistSha256: hash(

      JSON.stringify(
        [...allowed].sort()
      )

    )

  });

}


/* ==========================================
   ACTUAL READ-ONLY PROVIDER TEST

   Reuse the verified baseline connection.
   No additional PostgreSQL connection.
========================================== */

async function testProviders(db, financial) {

  const contracts = loadContracts();

  const wallets = new Map(

    financial.wallets.map(

      wallet => [wallet.uid, wallet]

    )

  );

  assert.equal(wallets.size, 7);

  const uids = [...wallets.keys()];

  assert.ok(uids.every(

    uid => /^runtime-v6-[a-f0-9]{32}$/
      .test(uid)

  ));

  let active = false;
  let deniedQueries = 0;
  let actualReads = 0;

  const poolToken = Object.freeze({});

  const capability = Object.freeze({

    getPool() {

      assert.equal(active, true);

      return poolToken;

    },

    async query(sql, values = []) {

      assert.equal(active, true);

      if (!contracts.allowed.has(sql)) {

        deniedQueries++;

        throw new Error("SQL_TEMPLATE_DENIED");

      }

      assert.ok(Array.isArray(values));

      if (values.length === 1) {

        assert.equal(values[0], 5001);

      } else if (values.length === 2) {

        assert.ok(wallets.has(values[0]));

        assert.equal(
          typeof values[1],
          "string"
        );

        assert.ok(

          values[1].length >= 1 &&
          values[1].length <= 256

        );

      } else {

        assert.equal(values.length, 0);

      }

      const result = await db.query(
        sql,
        values
      );

      assert.equal(
        result.command,
        "SELECT"
      );

      actualReads++;

      return result;

    }

  });

  phase = "PROVIDER_READ_ONLY_TRANSACTION";

  await db.query(

    "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

  );

  try {

    const mode = await db.query(

      "SHOW transaction_read_only"

    );

    assert.equal(

      mode.rows[0].transaction_read_only,

      "on"

    );

    const identity = await db.query(`

      SELECT

        current_database() AS db,

        current_user AS username

    `);

    assert.equal(identity.rows[0].db, DB);

    assert.equal(

      identity.rows[0].username,

      "lsp_restore_user"

    );

    active = true;


    /* ======================================
       QUERY CAPABILITY NEGATIVE TEST
    ====================================== */

    phase = "EXACT_SELECT_CAPABILITY";

    await assert.rejects(

      () => capability.query("SELECT 1"),

      /SQL_TEMPLATE_DENIED/

    );

    assert.equal(deniedQueries, 1);
    assert.equal(actualReads, 0);

    pass("UNLISTED_SQL_DENIED");


    /* ======================================
       ACTUAL SESSION ACCOUNT PROVIDER
    ====================================== */

    phase = "ACTUAL_SESSION_PROVIDER";

    const sessions =
      contracts.factories.auth(capability);

    await sessions.refresh();

    assert.equal(
      sessions.stats().ready,
      true
    );

    assert.equal(
      sessions.stats().accounts,
      7
    );

    const accounts = new Map();

    for (const uid of uids) {

      const account = sessions.get(uid);

      assert.ok(account);

      assert.equal(account.uid, uid);

      assert.equal(
        typeof account.blocked,
        "boolean"
      );

      assert.equal(
        typeof account.authVersion,
        "string"
      );

      assert.ok(account.authVersion.length);

      assert.equal(
        typeof account.role,
        "string"
      );

      accounts.set(uid, account);

    }

    assert.equal(

      sessions.get("nonexistent-lab-account"),

      null

    );

    const registered = accounts.get(

      "runtime-v6-b0e18947b8a4a3a5f8c3cd8fe2aca3e5"

    );

    assert.ok(registered);
    assert.equal(registered.blocked, false);

    pass("ACTUAL_SQL_SESSION_ACCOUNTS");


    /* ======================================
       ACTUAL ACCOUNT DIRECTORY & WALLET
    ====================================== */

    phase = "ACTUAL_WALLET_PROVIDER";

    const reader =
      contracts.factories.account(capability);

    const directory =
      await reader.readDirectory();

    assert.equal(directory.length, 7);

    const publicProfiles = new Map(

      directory.map(
        item => [item.uid, item]
      )

    );

    assert.equal(publicProfiles.size, 7);

    let activeAccounts = 0;

    for (const [uid, account] of accounts) {

      assert.ok(publicProfiles.has(uid));

      const wallet = await reader.readOwnWallet(

        uid,

        account.authVersion

      );

      if (account.blocked) {

        assert.equal(wallet, null);

        continue;

      }

      assert.ok(wallet);
      assert.equal(wallet.uid, uid);

      const expected = wallets.get(uid);

      for (const [field, column] of [

        ["coins", "coins"],

        ["coinReceived", "coin_received"],

        ["coinDeposit", "coin_deposit"],

        ["coinSent", "coin_sent"],

        ["revision", "revision"]

      ]) {

        assert.equal(

          String(wallet[field]),

          String(expected[column])

        );

      }

      activeAccounts++;

    }

    assert.ok(activeAccounts >= 1);

    const wrongVersion =
      "invalid-" + crypto.randomUUID();

    assert.equal(

      await reader.readOwnWallet(

        registered.uid,

        wrongVersion

      ),

      null

    );

    pass("ACTUAL_WALLET_AUTH_VERSION_INTEGRITY");


    /* ======================================
       ACTUAL PROFILE PROVIDER

       Verify missing-level dependency.
       Build candidate display projection
       using verified account directory.
    ====================================== */

    phase = "ACTUAL_PROFILE_PROJECTION";

    const profiles =
      contracts.factories.profile(capability);

    await profiles.initialize();

    assert.equal(
      profiles.stats().ready,
      true
    );

    assert.equal(
      profiles.stats().profiles,
      7
    );

    let missingLevel = 0;

    for (const uid of uids) {

      const profile = profiles.get(uid);

      const directoryProfile =
        publicProfiles.get(uid);

      assert.ok(profile);
      assert.ok(directoryProfile);

      assert.equal(profile.uid, uid);

      if (!Object.hasOwn(profile, "level")) {

        missingLevel++;

      }

      assert.ok(

        Number.isSafeInteger(
          directoryProfile.level
        ) &&

        directoryProfile.level >= 1

      );

      assert.equal(

        typeof directoryProfile.verified,

        "boolean"

      );

      const projection = Object.freeze({

        ...profile,

        level: directoryProfile.level,

        verified: directoryProfile.verified

      });

      assert.equal(

        projection.level,

        directoryProfile.level

      );

    }

    assert.equal(missingLevel, 7);

    pass("ACTUAL_PROFILE_DIRECTORY_PROJECTION");


    /* ======================================
       ACTUAL SOCIAL RELATIONSHIP PROVIDER

       The production verifyTarget function
       is not loaded.

       Instead, the isolated capability
       is bound to the already verified
       read-only database transaction.
    ====================================== */

    phase = "ACTUAL_SOCIAL_PROVIDER";

    const social = contracts.factories.social(

      capability,

      DB,

      "V21E.4",

      performance,

      function verifyIsolatedTarget() {

        assert.equal(active, true);

      },

      async function isolatedReadOnly(

        pool,

        database,

        work

      ) {

        assert.equal(active, true);

        assert.equal(pool, poolToken);

        assert.equal(database, DB);

        assert.equal(typeof work, "function");

        return work(capability);

      }

    );

    assert.equal(await social.refresh(), 7);

    assert.equal(social.stats().ready, true);

    let relationshipsChecked = 0;

    for (const viewerUid of uids) {

      for (const targetUid of uids) {

        if (viewerUid === targetUid) continue;

        const viewer = social.get(viewerUid);
        const target = social.get(targetUid);

        const relation =
          social.getRelationship(
            viewerUid,
            targetUid
          );

        assert.ok(viewer);
        assert.ok(target);
        assert.ok(relation);

        assert.equal(

          relation.blockedByViewer,

          viewer.blockedUsers.includes(targetUid)

        );

        assert.equal(

          relation.blockedByTarget,

          target.blockedUsers.includes(viewerUid)

        );

        assert.equal(

          relation.friends,

          viewer.friends.includes(targetUid) &&
          target.friends.includes(viewerUid)

        );

        assert.equal(

          relation.following,

          target.friendRequests.includes(viewerUid)

        );

        assert.equal(

          relation.canDiscover,

          !relation.blockedByViewer &&
          !relation.blockedByTarget &&
          (relation.friends || relation.following)

        );

        relationshipsChecked++;

      }

    }

    assert.equal(relationshipsChecked, 42);

    social.invalidate();

    assert.equal(social.stats().ready, false);

    assert.throws(

      () => social.get(uids[0]),

      /SOCIAL_CACHE_UNAVAILABLE/

    );

    pass("ACTUAL_SOCIAL_RELATIONSHIP_PROJECTION");


    /* ======================================
       RELEASE PROVIDER CAPABILITIES
    ====================================== */

    sessions.invalidate();
    profiles.invalidate();

    assert.equal(sessions.stats().ready, false);
    assert.equal(profiles.stats().ready, false);

    active = false;

    await assert.rejects(

      () => capability.query(
        [...contracts.allowed][0],
        [5001]
      )

    );

    const rollback = await db.query("ROLLBACK");

    assert.equal(
      rollback.command,
      "ROLLBACK"
    );

    console.log(JSON.stringify({

      providerAccounts: accounts.size,

      directoryProfiles: directory.length,

      activeWalletAccounts: activeAccounts,

      profileMissingLevel: missingLevel,

      candidateLevelProjectionVerified: true,

      relationshipsChecked,

      readerSqlTemplates:
        contracts.allowed.size,

      readerSqlAllowlistSha256:
        contracts.allowlistSha256,

      actualReads,

      deniedQueries,

      providerTransactionRolledBack: true

    }, null, 2));

  } catch (error) {

    active = false;

    await db.query("ROLLBACK")
      .catch(() => {});

    throw error;

  }

}


/* ==========================================
   INHERITED BASELINE OVERLAY

   Execute the provider test between
   existing before/after manifest snapshots.

   No persistent source modification.
========================================== */

function loadBaseline() {

  phase = "PINNED_BASELINE_OVERLAY";

  let source = pinned(BASELINE);

  source = once(

    source,

    '    pass("READ_ONLY_LIVE_ROOM_BASELINE");',

    `    pass("READ_ONLY_LIVE_ROOM_BASELINE");

    await module.testProviders(
      db,
      financial
    );`

  );

  source = once(

    source,

    "\nmain().catch(error => {",

    "\nif (require.main === module) main().catch(error => {"

  );

  source += `

module.exports = Object.freeze({

  guard,
  preflight,
  baseline

});

`;

  const filename =
    path.join(__dirname, BASELINE);

  new vm.Script(
    Module.wrap(source)
  );

  const m = new Module(filename, module);

  m.filename = filename;

  m.paths =
    Module._nodeModulePaths(__dirname);

  m.testProviders = testProviders;

  m._compile(source, filename);

  return m.exports;

}


/* ==========================================
   ENTRYPOINT
========================================== */

async function main() {

  const raw = process.env.RESTORE_URL;

  delete process.env.RESTORE_URL;

  assert.equal(process.argv.length, 3);

  const mode = process.argv[2];

  assert.ok(

    ["--check", "--baseline"].includes(mode)

  );

  const base = loadBaseline();

  base.guard();

  verifyInherited();

  const contracts = loadContracts();

  if (mode === "--check") {

    assert.equal(raw, undefined);

    pass("PINNED_READ_ONLY_PROVIDER_CONTRACTS");

    console.log(JSON.stringify({

      version: VERSION,

      status:
        "PASS_LIVE_ROOM_PROVIDER_PREFLIGHT",

      passed: checks.length,

      expected: 1,

      readerSqlTemplates:
        contracts.allowed.size,

      readerSqlAllowlistSha256:
        contracts.allowlistSha256,

      databaseConnected: false,

      applicationStarted: false,

      actualWriterEnabled: false,

      productionCutover: false

    }, null, 2));

    return;

  }

  assert.ok(

    typeof raw === "string" &&
    raw.length > 0

  );

  const initial = base.preflight(false);

  /*
   * Existing baseline verifies:
   *
   * Strict isolated URL
   * Read-only connection
   * Recovery fences
   * Completed gate-clear receipts
   * Manifest before and after
   * Evidence preservation
   */

  await base.baseline(raw, initial);

  assert.equal(checks.length, 5);

  console.log(JSON.stringify({

    version: VERSION,

    status:
      "PASS_ACTUAL_LIVE_ROOM_READ_ONLY_PROVIDERS",

    passed: checks.length,

    expected: 5,

    database: DB,

    databaseReadOnly: true,

    manifestTables: 28,

    manifestUnchanged: true,

    evidenceUnchanged: true,

    readerSqlTemplates:
      contracts.allowed.size,

    readerSqlAllowlistSha256:
      contracts.allowlistSha256,

    sessionProviderVerified: true,

    walletProviderVerified: true,

    profileProviderVerified: true,

    socialProviderVerified: true,

    applicationStarted: false,

    adapterInstalled: false,

    actualWriterEnabled: false,

    usersJsonPresent: false,

    newBusinessCommits: 0,

    productionCutover: false

  }, null, 2));

}

main().catch(error => {

  console.error(JSON.stringify({

    version: VERSION,

    status:
      "LIVE_ROOM_PROVIDER_STOPPED",

    phase,

    code:

      /^[A-Z][A-Z0-9_]{0,100}$/
        .test(error?.code || "")

        ? error.code

        : "CHECK_FAILED",

    completedChecks: checks,

    automaticRetryAllowed: false,

    evidenceMustBePreserved: true,

    productionCutover: false

  }, null, 2));

  process.exitCode = 1;

});