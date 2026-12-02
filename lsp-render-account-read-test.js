"use strict";

/* ==========================================
   LIVESTREAM PRO APPLICATION ENGINE

   V22.0D.3B.2B.2
   SQL ACCOUNT READ APPLICATION INTEGRATION

   SYNTHETIC FIXTURES ONLY
   EXACT SQL QUERY FINGERPRINTS
   NO INDEPENDENT DATABASE POOL
   NO PRODUCTION WRITER
========================================== */

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const Module = require("node:module");

const SOURCE_HASHES = Object.freeze({

  "lsp-account-reader.js":
    "ffbef809c33ded0788ef3012cda7b3882330ef2e867165b45b30a1772698f9c9",

  "lsp-social-authority.js":
    "41a9ff120b31cc19e09b7c856a726ae6544cd90ef0249b919328bb476b288402",

    "lsp-profile-authority.js":
    "755d0ef210a4fb62c640a3c9517e636b6582a77891e54d10de825a9937898746",

  "lsp-auth-runtime.js":
    "70cab6a21390087c094b51f05113a7496d2088892319d6c6909624f330392169"

});


/* ==========================================
   APPROVED SQL READ FINGERPRINTS
========================================== */

const READ_QUERIES = new Map([

  [
    "f9463a3235c9988c40a26f52feacf406cf2af258b753ee2a2bb65cbf9160114b",
    "ACCOUNT_DIRECTORY"
  ],

  [
    "d113ea869c42a7b94b9893ad31f1707017bc32cb2adb506d710a535d86c25ce4",
    "OWN_WALLET"
  ],

  [
    "e9942956a8e284affa310bb7f716bfa1e448481fa87be2b1ce586b400d1677d0",
    "PROFILE_SNAPSHOT"
  ],

  [
    "133c5dd7c7d7b9dba7b397e48b61dbf0853997f4b69b2512c0060ae8a8d2c0a4",
    "RELATIONSHIP_SNAPSHOT"
  ],

  [
    "76635a43c4bfa3dfe56b46c6fa5ca13c385e8752800f5e4976617d797d5a5921",
    "PROFILE_HTTP"
  ]

]);


function sha256(value) {

  return crypto

    .createHash("sha256")

    .update(value)

    .digest("hex");

}


function verifyLab() {

  assert.equal(

    process.env.RENDER_SERVICE_NAME,

    "lsp-application-lab-v22"

  );

  assert.equal(

    process.env.RENDER_SERVICE_TYPE,

    "worker"

  );

  assert.equal(

    process.env.RENDER_GIT_BRANCH,

    "lsp-application-lab-v22"

  );

  assert.equal(

    process.env.LSP_APPLICATION_LAB,

    "V22_RENDER_ISOLATED"

  );

}


function verifySources() {

  verifyLab();

  for (const [file, expected] of

    Object.entries(SOURCE_HASHES)

  ) {

    const filename =

      require.resolve("./" + file);

    const actual = sha256(

      fs.readFileSync(filename)

    );

    assert.equal(

      actual,

      expected,

      "ACCOUNT_READ_SOURCE_CHANGED:" +
        file

    );

  }

  console.log(

    "[ACCOUNT READ LAB] SOURCE_FINGERPRINTS_VERIFIED"

  );

}


function approvedReadQuery(text) {

  if (typeof text !== "string") {

    return null;

  }

  const normalized = text

    .trim()

    .replace(/\s+/g, " ");

  return READ_QUERIES.get(

    sha256(normalized)

  ) || null;

}


/* ==========================================
   DETERMINISTIC SECOND SYNTHETIC ACCOUNT
========================================== */

function secondFixture(uid, authVersion) {

  assert.match(

    uid,

    /^runtime-v6-[a-f0-9]{32}$/

  );

  assert.match(

    authVersion,

    /^[a-f0-9]{64}$/

  );

  return Object.freeze({

    uid:

      "runtime-v6-" +

      sha256(

        "account-read-second:" + uid

      ).slice(0, 32),

    authVersion:

      sha256(

        "account-read-version:" +

        authVersion

      ),

    name: "SQL Lab B",

    coins: 67890

  });

}


/* ==========================================
   SYNTHETIC DATA FIXTURES

   These changes are inside the existing
   rollback-only transaction.
========================================== */

async function seedReadFixtures(

  client,

  uid,

  authVersion,

  passwordHash,

  securityHash

) {

  verifySources();

  const second = secondFixture(

    uid,

    authVersion

  );

  assert.notEqual(second.uid, uid);

  const identity = await client.query(`

    SELECT

      current_database() AS db,

      current_user AS username,

      session_user AS session_role

  `);

  assert.deepEqual(

    identity.rows[0],

    {

      db: "lsp_integration_v22",

      username: "lsp_restore_user",

      session_role: "lsp_restore_user"

    }

  );


  const created = await client.query(`

    SELECT

      lsp_accounts.register_account_v1(

        $1::text,

        $2::text,

        $3::text,

        $4::text

      ) AS result

  `, [

    second.uid,

    passwordHash,

    securityHash,

    second.authVersion

  ]);

  assert.equal(

    created.rows[0]?.result?.ok,

    true

  );

  assert.equal(

    created.rows[0].result.created,

    true

  );

  assert.equal(

    created.rows[0].result.uid,

    second.uid

  );


  const fixtures = [

    {

      uid,

      name: "SQL Lab A",

      coins: 12345

    },

    second

  ];


  for (const fixture of fixtures) {

    const profile = await client.query(`

      UPDATE lsp_accounts.profiles

      SET profile_data =

        profile_data ||

        jsonb_build_object(

          'name', $2::text,

          'bio', 'Synthetic SQL read test'

        )

      WHERE uid = $1

    `, [

      fixture.uid,

      fixture.name

    ]);

    assert.equal(profile.rowCount, 1);


 /* ==========================================
   SYNTHETIC OPENING WALLET
   V22.0D.3B.2B.2C

   Preserve revision-zero invariants.
   No financial transaction is simulated.
========================================== */

const wallet = await client.query(`

  UPDATE lsp_runtime.wallets

  SET
    opening_coins = $2::bigint,
    coins = $2::bigint

  WHERE uid = $1
    AND revision = 0
    AND coins = 0
    AND opening_coins = 0

  RETURNING
    uid,
    coins::text,
    opening_coins::text,
    revision::text

`, [

  fixture.uid,
  fixture.coins

]);

assert.equal(
  wallet.rowCount,
  1,
  "SYNTHETIC_OPENING_WALLET_NOT_UPDATED"
);

assert.deepEqual(

  wallet.rows[0],

  {
    uid: fixture.uid,
    coins: String(fixture.coins),
    opening_coins: String(fixture.coins),
    revision: "0"
  }

);

console.log(

  "[ACCOUNT READ LAB] OPENING_WALLET_VERIFIED",

  fixture.name,

  fixture.coins

);

  }


  /* Create symmetric friendship.

     jsonb_populate_record preserves
     the actual SQL column data type.
  */

  for (const [actor, friend] of [

    [uid, second.uid],

    [second.uid, uid]

  ]) {

    const relationship =

      await client.query(`

        UPDATE lsp_runtime.relationships

        SET friends = (

          SELECT friends

          FROM jsonb_populate_record(

            NULL::lsp_runtime.relationships,

            jsonb_build_object(

              'friends',

              jsonb_build_array($2::text)

            )

          )

        )

        WHERE uid = $1

      `, [

        actor,

        friend

      ]);

    assert.equal(

      relationship.rowCount,

      1

    );

  }

  const inventory = await client.query(`

    SELECT

      (

        SELECT COUNT(*)::int

        FROM lsp_accounts.profiles

      ) AS profiles,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.wallets

      ) AS wallets,

      (

        SELECT COUNT(*)::int

        FROM lsp_runtime.relationships

      ) AS relationships

  `);

  assert.deepEqual(

    inventory.rows[0],

    {

      profiles: 2,

      wallets: 2,

      relationships: 2

    }

  );

  console.log(

    "[ACCOUNT READ LAB] TWO_SYNTHETIC_ACCOUNTS_READY"

  );

}


/* ==========================================
   EXACT SOURCE REPLACEMENT
========================================== */

function replaceOnce(source, needle, value) {

  assert.equal(

    source.split(needle).length - 1,

    1,

    "ACCOUNT_READ_PATCH_PATTERN_MISMATCH"

  );

  return source.replace(

    needle,

    value

  );

}


/* ==========================================
   SOCIAL SNAPSHOT TRANSACTION ADAPTER

   Preserve real relationship validation
   and RAM cache implementation.

   Replace only the read transaction
   wrapper in the in-memory module.
========================================== */

function installSocialReader() {

  verifySources();

  const filename = require.resolve(

    "./lsp-social-authority"

  );

  assert.equal(

    require.cache[filename],

    undefined,

    "SOCIAL_MODULE_ALREADY_LOADED"

  );

  let source = fs.readFileSync(

    filename,

    "utf8"

  );

  source = source.replace(/\r\n/g, "\n");

  const start = source.indexOf(

    "async function readRelationshipSnapshot() {"

  );

  const end = source.indexOf(

    "\n}\n",

    start

  );

  assert.ok(

    start >= 0 && end > start

  );

  let section = source.slice(

    start,

    end

  );

  section = replaceOnce(

    section,

    `  verifyTarget();

  return readOnly(
    db.getPool(),
    DATABASE,

    async client => {`,

    `  return (async client => {`

  );

  section = replaceOnce(

    section,

    `    }

  );`,

    `    })({

      query: (text, params) =>

        db.query(text, params)

    });`

  );

  source =

    source.slice(0, start) +

    section +

    source.slice(end);

  const loaded = new Module(

    filename,

    module

  );

  loaded.filename = filename;

  loaded.paths = module.paths.slice();

  require.cache[filename] = loaded;

  try {

    loaded._compile(

      source,

      filename

    );

    loaded.loaded = true;

  } catch (error) {

    delete require.cache[filename];

    throw error;

  }

  console.log(

    "[ACCOUNT READ LAB] SOCIAL_READ_TRANSACTION_ADAPTER_READY"

  );

}


/* ==========================================
   SCOPED APPLICATION READ GUARDS

   The global lspSqlAccountReady()
   remains unchanged.
========================================== */

function patchServer(source) {

  verifyLab();

  assert.equal(

    process.env.LSP_WALLET_AUTHORITY,

    "JSON"

  );

  assert.equal(

    process.env.LSP_RUNTIME_WRITER_ENABLED,

    "false"

  );

  assert.equal(

    process.env.LSP_AUTH_SQL_WRITER_ENABLED,

    "false"

  );

  assert.equal(

    process.env.LSP_PROFILE_SQL_WRITER_ENABLED,

    "false"

  );

  assert.equal(

    process.env.LSP_SOCIAL_SQL_ENABLED,

    "false"

  );


  /* Allow profile read startup only. */

  const guardEnd = source.indexOf(

    "ACCOUNT_AUTHORITY_CUTOVER_NOT_READY"

  );

  assert.ok(guardEnd > 0);

  source = replaceOnce(

    source.slice(0, guardEnd),

    '"LSP_PROFILE_SQL_READ_ENABLED",',

    "/* LAB PROFILE READ ONLY */"

  ) + source.slice(guardEnd);


  /* Modify only explicitly listed
     read-related functions and routes. */

  function patchSection(

    startMarker,

    endMarker,

    transform

  ) {

    const start =

      source.indexOf(startMarker);

    const end =

      source.indexOf(

        endMarker,

        start + startMarker.length

      );

    assert.ok(

      start >= 0 && end > start,

      "ACCOUNT_READ_SECTION_NOT_FOUND"

    );

    const section = source.slice(

      start,

      end

    );

    source =

      source.slice(0, start) +

      transform(section) +

      source.slice(end);

  }


  function readReady(section, expected) {

    const pattern =

      /lspSqlAccountReady\(\)|lspSocialRuntimeReady\(\)/g;

    assert.equal(

      (section.match(pattern) || [])

        .length,

      expected

    );

    return section.replace(

      pattern,

      "lspLabAccountReadReady()"

    );

  }


  patchSection(

    "function getSqlAccountReader() {",

    "function lspSqlAccountReady() {",

    section => readReady(section, 1)

  );


  patchSection(

    "function lspGetSqlSocialAccount(uid) {",

    "function lspGetSqlRelationship(",

    section => readReady(section, 1)

  );


  patchSection(

    "async function lspHandleSqlProfile(",

    'app.get("/api/me/:uid"',

    section => readReady(section, 4)

  );


  patchSection(

    'app.get("/api/me/coin",',

    "\n});",

    section => readReady(section, 1)

  );


  patchSection(

    'app.get("/api/all-users",',

    "\n});",

    section => readReady(section, 1)

  );


  /* Start relationship cache for reads
     without enabling social mutations. */

  patchSection(

    "async function startSqlSocialProvider() {",

    "function stopSqlSocialProvider() {",

    section => replaceOnce(

      section,

      "if (!lspSocialSqlRequested()) return;",

      `if (

        !lspSocialSqlRequested() &&

        process.env.LAB_ACCOUNT_READ !== "true"

      ) return;`

    )

  );


  source += `

function lspLabAccountReadReady() {

  return (

    process.env.LAB_ACCOUNT_READ === "true" &&

    process.env.LSP_APPLICATION_LAB

      === "V22_RENDER_ISOLATED" &&

    process.env.LSP_WALLET_AUTHORITY

      === "JSON" &&

    process.env.LSP_RUNTIME_WRITER_ENABLED

      === "false" &&

    process.env.LSP_AUTH_SQL_WRITER_ENABLED

      === "false" &&

    process.env.LSP_PROFILE_SQL_WRITER_ENABLED

      === "false" &&

    process.env.LSP_SOCIAL_SQL_ENABLED

      === "false" &&

    process.env.LSP_PG_REQUIRED_MANIFEST

      === "10" &&

    LSP_AUTH_SQL_ENABLED &&

    LSP_PROFILE_SQL_READ_ENABLED &&

    lspLoginRuntimeReady()

  );

}

`;

  console.log(

    "[ACCOUNT READ LAB] SCOPED_READ_GUARDS_READY"

  );

  return source;

}


/* ==========================================
   REAL APPLICATION HTTP TESTS
========================================== */

async function runAccountReadTests({

  baseUrl,

  origin,

  fixture,

  createCookie,

  pass

}) {

  assert.equal(

    new URL(baseUrl).hostname,

    "127.0.0.1"

  );

  const second = secondFixture(

    fixture.uid,

    fixture.authVersion

  );

  const cookieA = createCookie(

    fixture.authVersion,

    fixture.uid

  );

  const cookieB = createCookie(

    second.authVersion,

    second.uid

  );

  const staleCookie = createCookie(

    crypto.randomBytes(32)

      .toString("hex"),

    fixture.uid

  );


  async function get(

    route,

    cookie,

    expectedStatus

  ) {

    const headers = {

      Origin: origin,

      Accept: "application/json"

    };

    if (cookie) {

      headers.Cookie = cookie;

    }

    const response = await fetch(

      baseUrl + route,

      {

        headers,

        redirect: "error",

        signal:

          AbortSignal.timeout(5000)

      }

    );

    const data = await response.json();

    assert.equal(

      response.status,

      expectedStatus,

      "ACCOUNT_READ_HTTP_STATUS:" +

        route +

        ":" +

        (data.error || response.status)

    );

    return data;

  }


  function assertSafeProjection(value) {

    if (

      value === null ||

      typeof value !== "object"

    ) return;

    for (const [key, item] of

      Object.entries(value)

    ) {

      assert.ok(

        !/password|security.?code|credential|auth.?version|trusted.?token|token.?digest/i

          .test(key),

        "PRIVATE_CREDENTIAL_EXPOSURE:" +

          key

      );

      assertSafeProjection(item);

    }

  }


  function assertPublicProfile(profile) {

    assert.ok(profile);

    assert.deepEqual(

      Object.keys(profile).sort(),

      [

        "uid",

        "name",

        "avatar",

        "cover",

        "bio",

        "level",

        "verified"

      ].sort()

    );

    assertSafeProjection(profile);

  }


  /* Account A own profile */

  const a = (

    await get(

      "/api/me/" +

        encodeURIComponent(fixture.uid),

      cookieA,

      200

    )

  ).profile;

  assert.equal(a.uid, fixture.uid);

  assert.equal(a.name, "SQL Lab A");

  assert.equal(a.coins, 12345);

  assert.equal(a.role, "user");

  assertSafeProjection(a);

  pass("SQL_OWN_PROFILE_ACCOUNT_A");


  /* Account B own profile */

  const b = (

    await get(

      "/api/me/" +

        encodeURIComponent(second.uid),

      cookieB,

      200

    )

  ).profile;

  assert.equal(b.uid, second.uid);

  assert.equal(b.name, "SQL Lab B");

  assert.equal(b.coins, 67890);

  assert.equal(b.role, "user");

  assertSafeProjection(b);

  pass("SQL_OWN_PROFILE_ACCOUNT_B");


  /* Relationship snapshot */

  assert.deepEqual(

    a.friends,

    [second.uid]

  );

  assert.deepEqual(

    b.friends,

    [fixture.uid]

  );

  assert.deepEqual(

    a.friendRequests,

    []

  );

  assert.deepEqual(

    b.blockedUsers,

    []

  );

  pass("SQL_RELATIONSHIP_SNAPSHOT_VERIFIED");


  /* Private wallet A */

  const walletA = await get(

    "/api/me/coin",

    cookieA,

    200

  );

  assert.equal(walletA.ok, true);

  assert.equal(walletA.coins, 12345);

  pass("SQL_OWN_WALLET_ACCOUNT_A");


  /* Private wallet B */

  const walletB = await get(

    "/api/me/coin",

    cookieB,

    200

  );

  assert.equal(walletB.ok, true);

  assert.equal(walletB.coins, 67890);

  pass("SQL_OWN_WALLET_ACCOUNT_B");


  /* A views B */

  const publicB = (

    await get(

      "/api/me/" +

        encodeURIComponent(second.uid),

      cookieA,

      200

    )

  ).profile;

  assert.equal(

    publicB.uid,

    second.uid

  );

  assertPublicProfile(publicB);

  pass("SQL_OTHER_ACCOUNT_WALLET_HIDDEN");


  /* Guest reads public profile */

  const guestProfile = (

    await get(

      "/api/me/" +

        encodeURIComponent(fixture.uid),

      null,

      200

    )

  ).profile;

  assertPublicProfile(guestProfile);

  pass("SQL_GUEST_PUBLIC_PROFILE_ONLY");


  /* Stale session must not expose
     a private profile. */

  const staleProfile = (

    await get(

      "/api/me/" +

        encodeURIComponent(fixture.uid),

      staleCookie,

      200

    )

  ).profile;

  assertPublicProfile(staleProfile);

  pass("SQL_STALE_SESSION_PRIVATE_PROFILE_HIDDEN");


  /* Account directory */

  const directory = await get(

    "/api/all-users",

    cookieA,

    200

  );

  assert.ok(Array.isArray(directory));

  assert.equal(directory.length, 2);

  assert.deepEqual(

    directory.map(row => row.uid).sort(),

    [fixture.uid, second.uid].sort()

  );

  for (const row of directory) {

    assert.deepEqual(

      Object.keys(row).sort(),

      [

        "uid",

        "name",

        "avatar",

        "cover",

        "level",

        "role",

        "bio",

        "verified"

      ].sort()

    );

    assertSafeProjection(row);

  }

  pass("SQL_ACCOUNT_DIRECTORY_SAFE_PROJECTION");


  /* Guest wallet access */

  await get(

    "/api/me/coin",

    null,

    401

  );

  pass("SQL_GUEST_WALLET_ACCESS_REJECTED");


  /* Stale wallet session */

  await get(

    "/api/me/coin",

    staleCookie,

    401

  );

  pass("SQL_STALE_WALLET_ACCESS_REJECTED");


  /* Unknown account */

  const unknown =

    "runtime-v6-" +

    crypto.randomBytes(16)

      .toString("hex");

  await get(

    "/api/me/" +

      encodeURIComponent(unknown),

    cookieA,

    404

  );

  pass("SQL_UNKNOWN_PROFILE_REJECTED");

}


module.exports = Object.freeze({

  verifySources,

  approvedReadQuery,

  seedReadFixtures,

  installSocialReader,

  patchServer,

  runAccountReadTests

});
