/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0I.2A

   SHADOW SNAPSHOT COMPARISON
   JSON VS POSTGRESQL

   READ ONLY
   NO AUTO REPAIR
   NO PRODUCTION CUTOVER
   NO SENSITIVE DATA LOGGING
========================================== */

"use strict";

const fs = require("node:fs");
const crypto = require("node:crypto");

const { performance } =
  require("node:perf_hooks");

const { TextDecoder, isDeepStrictEqual } =
  require("node:util");

const db = require("./lsp-database");

const VERSION = "V3.0I.2A";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const MAX_SOURCE_BYTES =
  16 * 1024 * 1024;

const MAX_ACCOUNTS = 5000;
const MAX_EDGES = 50000;


/* ==========================================
   DATA PROJECTION
========================================== */

const PROFILE_FIELDS = [

  "name",
  "avatar",
  "cover",
  "bio",
  "level",
  "exp",
  "verified",
  "accountBlocked",
  "showTopName"

];

const WALLET_FIELDS = [

  "coins",
  "coinDeposit",
  "coinSent",
  "coinReceived"

];

const RELATIONSHIP_FIELDS = [

  "friends",
  "friendRequests",
  "blockedUsers"

];

const ROLE_FIELDS = [

  "role",
  "roles"

];


/* ==========================================
   SAFE HELPERS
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

function sha256(value) {

  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");

}

function isObject(value) {

  return value !== null &&

    typeof value === "object" &&

    !Array.isArray(value);

}

function pick(object, fields) {

  return Object.fromEntries(

    fields

      .filter(field =>
        Object.hasOwn(object, field)
      )

      .map(field =>
        [field, object[field]]
      )

  );

}

function roundMs(value) {

  return Number(value.toFixed(3));

}

function sameStat(a, b) {

  return a.dev === b.dev &&

    a.ino === b.ino &&

    a.size === b.size &&

    a.mtimeNs === b.mtimeNs &&

    a.ctimeNs === b.ctimeNs;

}


/* ==========================================
   STABLE JSON SNAPSHOT

   Detect concurrent replacement
   or modification of users.json.
========================================== */

function readSource() {

  const started = performance.now();

  const fd = fs.openSync(

    USERS_FILE,

    fs.constants.O_RDONLY |
    (fs.constants.O_NOFOLLOW || 0)

  );

  let raw;

  try {

    const before = fs.fstatSync(
      fd,
      { bigint: true }
    );

    ensure(

      before.isFile() &&

      before.size > 0n &&

      before.size <=
        BigInt(MAX_SOURCE_BYTES),

      "INVALID_USERS_SOURCE"

    );


    raw = Buffer.alloc(
      Number(before.size)
    );

    let offset = 0;

    while (offset < raw.length) {

      const count = fs.readSync(

        fd,

        raw,

        offset,

        raw.length - offset,

        offset

      );

      ensure(

        count > 0,

        "USERS_SOURCE_READ_INCOMPLETE"

      );

      offset += count;

    }


    const after = fs.fstatSync(
      fd,
      { bigint: true }
    );

    const current = fs.lstatSync(
      USERS_FILE,
      { bigint: true }
    );

    ensure(

      sameStat(before, after) &&

      sameStat(after, current),

      "USERS_SOURCE_CHANGED_DURING_READ"

    );

  } finally {

    fs.closeSync(fd);

  }


  const readMs = performance.now() - started;

  const parseStart = performance.now();

  let users;

  try {

    users = JSON.parse(

      new TextDecoder(
        "utf-8",
        { fatal: true }
      ).decode(raw)

    );

  } catch {

    throw new Error(
      "INVALID_USERS_SOURCE_JSON"
    );

  }


  ensure(

    isObject(users),

    "INVALID_USERS_SOURCE_STRUCTURE"

  );

  const count = Object.keys(users).length;

  ensure(

    count <= MAX_ACCOUNTS,

    "SHADOW_ACCOUNT_LIMIT_EXCEEDED"

  );


  return {

    users,

    hash: sha256(raw),

    bytes: raw.length,

    count,

    readMs: roundMs(readMs),

    parseMs: roundMs(
      performance.now() - parseStart
    )

  };

}


/* ==========================================
   JSON SOURCE PROJECTION

   Do not retain password or security code
   in the comparison result.
========================================== */

function projectSource(users) {

  const accounts = new Map();
  const wallets = new Map();
  const relationships = new Map();
  const edges = [];

  for (const [uid, account]
    of Object.entries(users)) {

    ensure(

      typeof uid === "string" &&

      uid.length > 0 &&

      isObject(account) &&

      isObject(account.profile) &&

      account.profile.uid === uid,

      "INVALID_SOURCE_ACCOUNT"

    );

    const profile = account.profile;


    accounts.set(uid, {

      uid,

      profileUid: profile.uid,

      profile: pick(
        profile,
        PROFILE_FIELDS
      ),

      roles: pick(
        account,
        ROLE_FIELDS
      )

    });


    /* Wallet values must be exact integers */

    const wallet = { uid };

    for (const field of WALLET_FIELDS) {

      const value = profile[field];

      ensure(

        Number.isSafeInteger(value) &&

        value >= 0,

        "INVALID_SOURCE_WALLET_VALUE"

      );

      wallet[field] = String(value);

    }

    wallets.set(uid, wallet);


    /* Preserve missing and present fields */

    const fields = pick(

      profile,

      RELATIONSHIP_FIELDS

    );

    relationships.set(uid, {

      uid,

      fields

    });


    for (const kind of RELATIONSHIP_FIELDS) {

      if (!Object.hasOwn(fields, kind)) {

        continue;

      }

      const list = fields[kind];

      ensure(

        Array.isArray(list),

        "INVALID_SOURCE_RELATIONSHIP"

      );

      for (let i = 0; i < list.length; i++) {

        ensure(

          typeof list[i] === "string" &&

          list[i].length > 0,

          "INVALID_SOURCE_RELATIONSHIP_UID"

        );

        ensure(

          edges.length < MAX_EDGES,

          "SHADOW_EDGE_LIMIT_EXCEEDED"

        );

        edges.push({

          owner_uid: uid,

          kind,

          position: i,

          target_uid: list[i]

        });

      }

    }

  }

  return {

    accounts,

    wallets,

    relationships,

    edges

  };

}


/* ==========================================
   POSTGRESQL READ ONLY SNAPSHOT
========================================== */

async function readPostgreSQL() {

  const connectionStart =
    performance.now();

  const client = await db
    .getPool()
    .connect();

  const connectionMs = roundMs(

    performance.now() - connectionStart

  );

  let active = false;
  let broken;

  const timings = {};

  async function query(name, sql, params = []) {

    const started = performance.now();

    const result = await client.query(
      sql,
      params
    );

    timings[name] = roundMs(

      performance.now() - started

    );

    return result.rows;

  }

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    active = true;


    await client.query(

      "SET LOCAL statement_timeout = '15s'"

    );


    const settings = await query(

      "transaction",

      `

        SELECT

          current_setting(
            'transaction_read_only'
          ) AS read_only,

          current_setting(
            'transaction_isolation'
          ) AS isolation,

          COALESCE(

            (

              SELECT ssl

              FROM pg_stat_ssl

              WHERE pid = pg_backend_pid()

            ),

            false

          ) AS tls

      `

    );


    ensure(

      settings[0]?.read_only === "on" &&

      settings[0]?.isolation ===
        "repeatable read" &&

      settings[0]?.tls === true,

      "SHADOW_TRANSACTION_NOT_SAFE"

    );

    pass("POSTGRESQL_READ_ONLY_SNAPSHOT");


    /* ======================================
       ACCOUNT PROFILE PROJECTION

       No auth_data selected.
       No bank details selected.
    ====================================== */

    const accounts = await query(

      "accounts",

      `

        SELECT

          uid,

          profile_data->'uid'
            AS "profileUid",

          COALESCE(

            (

              SELECT jsonb_object_agg(
                j.key, j.value
              )

              FROM jsonb_each(
                profile_data
              ) j

              WHERE j.key = ANY($1::text[])

            ),

            '{}'::jsonb

          ) AS profile,

          COALESCE(

            (

              SELECT jsonb_object_agg(
                j.key, j.value
              )

              FROM jsonb_each(
                extra_data
              ) j

              WHERE j.key = ANY($2::text[])

            ),

            '{}'::jsonb

          ) AS roles

        FROM lsp_migration.accounts

        ORDER BY uid COLLATE "C"

        LIMIT $3

      `,

      [

        PROFILE_FIELDS,

        ROLE_FIELDS,

        MAX_ACCOUNTS + 1

      ]

    );


    const wallets = await query(

      "wallets",

      `

        SELECT

          uid,

          coins::text AS coins,

          coin_deposit::text
            AS "coinDeposit",

          coin_sent::text
            AS "coinSent",

          coin_received::text
            AS "coinReceived"

        FROM lsp_wallet_stage.wallets

        ORDER BY uid COLLATE "C"

        LIMIT $1

      `,

      [MAX_ACCOUNTS + 1]

    );


    const relationships = await query(

      "relationships",

      `

        SELECT uid, fields

        FROM lsp_social_stage.relationships

        ORDER BY uid COLLATE "C"

        LIMIT $1

      `,

      [MAX_ACCOUNTS + 1]

    );


    const edges = await query(

      "edges",

      `

        SELECT

          owner_uid,

          kind,

          position,

          target_uid

        FROM lsp_social_stage.edges

        ORDER BY

          owner_uid COLLATE "C",

          kind COLLATE "C",

          position

        LIMIT $1

      `,

      [MAX_EDGES + 1]

    );


    const tombstones = await query(

      "tombstones",

      `

        SELECT uid_hash

        FROM lsp_deletion_stage.tombstones

        ORDER BY uid_hash COLLATE "C"

        LIMIT $1

      `,

      [MAX_ACCOUNTS + 1]

    );


    ensure(

      accounts.length <= MAX_ACCOUNTS &&

      wallets.length <= MAX_ACCOUNTS &&

      relationships.length <= MAX_ACCOUNTS &&

      tombstones.length <= MAX_ACCOUNTS &&

      edges.length <= MAX_EDGES,

      "POSTGRESQL_SHADOW_LIMIT_EXCEEDED"

    );


    for (const row of tombstones) {

      ensure(

        /^[a-f0-9]{64}$/.test(
          row.uid_hash
        ),

        "INVALID_TOMBSTONE_HASH"

      );

    }


    await client.query("COMMIT");

    active = false;


    return {

      accounts: new Map(

        accounts.map(row =>

          [row.uid, row]

        )

      ),

      wallets: new Map(

        wallets.map(row =>

          [row.uid, row]

        )

      ),

      relationships: new Map(

        relationships.map(row =>

          [row.uid, row]

        )

      ),

      edges,

      tombstones: new Set(

        tombstones.map(
          row => row.uid_hash
        )

      ),

      connectionMs,

      timings

    };

  } catch (error) {

    if (active) {

      try {

        await client.query("ROLLBACK");

      } catch (rollbackError) {

        broken = rollbackError;

      }

    } else {

      broken = error;

    }

    throw error;

  } finally {

    client.release(
      broken || undefined
    );

  }

}


/* ==========================================
   ACCOUNT SET RECONCILIATION
========================================== */

function compareKeys(source, target) {

  let missingInPostgreSQL = 0;

  let extraInPostgreSQL = 0;

  for (const key of source.keys()) {

    if (!target.has(key)) {

      missingInPostgreSQL++;

    }

  }

  for (const key of target.keys()) {

    if (!source.has(key)) {

      extraInPostgreSQL++;

    }

  }

  return {

    sourceCount: source.size,

    postgresCount: target.size,

    missingInPostgreSQL,

    extraInPostgreSQL

  };

}


/* ==========================================
   PROFILE FIELD COMPARISON
========================================== */

function compareProfiles(source, target) {

  const inventory = compareKeys(

    source,

    target

  );

  const fieldMismatches =
    Object.fromEntries(

      PROFILE_FIELDS.map(
        field => [field, 0]
      )

    );

  let compared = 0;
  let mismatchedAccounts = 0;
  let uidMismatches = 0;
  let roleMismatches = 0;

  for (const [uid, local] of source) {

    const remote = target.get(uid);

    if (!remote) continue;

    compared++;

    let different = false;

    if (
      local.profileUid !== remote.profileUid
    ) {

      uidMismatches++;

      different = true;

    }

    for (const field of PROFILE_FIELDS) {

      if (

        !isDeepStrictEqual(

          local.profile[field],

          remote.profile[field]

        ) ||

        Object.hasOwn(local.profile, field) !==

        Object.hasOwn(remote.profile, field)

      ) {

        fieldMismatches[field]++;

        different = true;

      }

    }

    if (

      !isDeepStrictEqual(
        local.roles,
        remote.roles
      )

    ) {

      roleMismatches++;

      different = true;

    }

    if (different) {

      mismatchedAccounts++;

    }

  }

  return {

    ...inventory,

    compared,

    mismatchedAccounts,

    uidMismatches,

    roleMismatches,

    fieldMismatches

  };

}


/* ==========================================
   EXACT WALLET RECONCILIATION
========================================== */

function walletTotals(wallets) {

  const totals = Object.fromEntries(

    WALLET_FIELDS.map(
      field => [field, 0n]
    )

  );

  for (const wallet of wallets.values()) {

    for (const field of WALLET_FIELDS) {

      const value = wallet[field];

      ensure(

        typeof value === "string" &&

        /^(0|[1-9][0-9]{0,15})$/
          .test(value) &&

        BigInt(value) <=
          BigInt(Number.MAX_SAFE_INTEGER),

        "INVALID_WALLET_INTEGER"

      );

      totals[field] += BigInt(value);

    }

  }

  return totals;

}

function stringifyTotals(totals) {

  return Object.fromEntries(

    Object.entries(totals).map(

      ([field, value]) =>

        [field, value.toString()]

    )

  );

}

function compareWallets(source, target) {

  const inventory = compareKeys(

    source,

    target

  );

  const sourceTotals = walletTotals(source);

  const postgresTotals = walletTotals(target);

  const differences = {};

  const fieldMismatches =
    Object.fromEntries(

      WALLET_FIELDS.map(
        field => [field, 0]
      )

    );

  let compared = 0;

  let mismatchedAccounts = 0;


  for (const [uid, local] of source) {

    const remote = target.get(uid);

    if (!remote) continue;

    compared++;

    let different = false;

    for (const field of WALLET_FIELDS) {

      if (local[field] !== remote[field]) {

        fieldMismatches[field]++;

        different = true;

      }

    }

    if (different) {

      mismatchedAccounts++;

    }

  }


  for (const field of WALLET_FIELDS) {

    differences[field] = (

      postgresTotals[field] -

      sourceTotals[field]

    ).toString();

  }


  return {

    ...inventory,

    compared,

    mismatchedAccounts,

    fieldMismatches,

    sourceTotals:
      stringifyTotals(sourceTotals),

    postgresTotals:
      stringifyTotals(postgresTotals),

    differences

  };

}


/* ==========================================
   RELATIONSHIP RECONCILIATION
========================================== */

function compareRelationships(source, target) {

  const inventory = compareKeys(

    source,

    target

  );

  let compared = 0;

  let mismatchedAccounts = 0;

  const fieldMismatches =
    Object.fromEntries(

      RELATIONSHIP_FIELDS.map(

        field => [field, 0]

      )

    );

  for (const [uid, local] of source) {

    const remote = target.get(uid);

    if (!remote) continue;

    compared++;

    let different = false;

    for (const field of RELATIONSHIP_FIELDS) {

      if (

        !isDeepStrictEqual(

          local.fields[field],

          remote.fields[field]

        ) ||

        Object.hasOwn(local.fields, field) !==

        Object.hasOwn(remote.fields, field)

      ) {

        fieldMismatches[field]++;

        different = true;

      }

    }

    if (different) {

      mismatchedAccounts++;

    }

  }

  return {

    ...inventory,

    compared,

    mismatchedAccounts,

    fieldMismatches

  };

}


/* ==========================================
   EDGE RECONCILIATION

   Compare owner, relation type,
   and ordered target UIDs.

   Position numbering itself is ignored;
   relative order is preserved.
========================================== */

function groupEdges(edges) {

  const grouped = new Map();

  for (const edge of edges) {

    ensure(

      RELATIONSHIP_FIELDS.includes(
        edge.kind
      ) &&

      typeof edge.owner_uid === "string" &&

      typeof edge.target_uid === "string" &&

      Number.isSafeInteger(edge.position) &&

      edge.position >= 0,

      "INVALID_RELATIONSHIP_EDGE"

    );

    const key = JSON.stringify([

      edge.owner_uid,

      edge.kind

    ]);

    if (!grouped.has(key)) {

      grouped.set(key, []);

    }

    grouped.get(key).push(edge);

  }

  const result = new Map();

  for (const [key, list] of grouped) {

    list.sort(

      (a, b) => a.position - b.position

    );

    result.set(

      key,

      list.map(edge => edge.target_uid)

    );

  }

  return result;

}

function compareEdges(source, target) {

  const a = groupEdges(source);
  const b = groupEdges(target);

  const keys = new Set([

    ...a.keys(),

    ...b.keys()

  ]);

  let mismatchedGroups = 0;

  for (const key of keys) {

    if (

      !isDeepStrictEqual(

        a.get(key) || [],

        b.get(key) || []

      )

    ) {

      mismatchedGroups++;

    }

  }

  return {

    sourceEdges: source.length,

    postgresEdges: target.length,

    mismatchedGroups

  };

}


/* ==========================================
   TOMBSTONE RECONCILIATION
========================================== */

function compareTombstones(source, target) {

  let sourceConflicts = 0;

  let postgresConflicts = 0;

  for (const uid of source.accounts.keys()) {

    if (

      target.tombstones.has(

        sha256(uid)

      )

    ) {

      sourceConflicts++;

    }

  }

  for (const uid of target.accounts.keys()) {

    if (

      target.tombstones.has(

        sha256(uid)

      )

    ) {

      postgresConflicts++;

    }

  }

  return {

    tombstones: target.tombstones.size,

    sourceConflicts,

    postgresConflicts

  };

}


/* ==========================================
   GLOBAL SHADOW COMPARISON
========================================== */

function compare(source, target) {

  const profiles = compareProfiles(

    source.accounts,

    target.accounts

  );

  const wallets = compareWallets(

    source.wallets,

    target.wallets

  );

  const relationships =
    compareRelationships(

      source.relationships,

      target.relationships

    );

  const edges = compareEdges(

    source.edges,

    target.edges

  );

  const tombstones = compareTombstones(

    source,

    target

  );

  const driftDetected = [

    profiles,

    wallets,

    relationships

  ].some(item =>

    item.missingInPostgreSQL > 0 ||

    item.extraInPostgreSQL > 0 ||

    item.mismatchedAccounts > 0

  ) ||

  edges.mismatchedGroups > 0 ||

  Object.values(wallets.differences)

    .some(value => value !== "0");


  const resurrectionConflict =

    tombstones.sourceConflicts > 0 ||

    tombstones.postgresConflicts > 0;


  return {

    profiles,

    wallets,

    relationships,

    edges,

    tombstones,

    driftDetected,

    resurrectionConflict

  };

}


/* ==========================================
   SYNTHETIC SELF TEST

   No database connection.
   No production data.
========================================== */

function selfTest() {

  const fixture = {

    TEST_A: {

      role: "user",

      profile: {

        uid: "TEST_A",

        name: "Synthetic A",

        coins: 1000,

        coinDeposit: 1000,

        coinSent: 0,

        coinReceived: 0,

        friends: ["TEST_B"]

      }

    },

    TEST_B: {

      role: "user",

      profile: {

        uid: "TEST_B",

        name: "Synthetic B",

        coins: 500,

        coinDeposit: 500,

        coinSent: 0,

        coinReceived: 0,

        friends: ["TEST_A"]

      }

    }

  };


  function makeTarget() {

    return {

      ...projectSource(
        structuredClone(fixture)
      ),

      tombstones: new Set()

    };

  }

  const source = projectSource(fixture);


  let target = makeTarget();

  ensure(

    !compare(source, target).driftDetected,

    "IDENTICAL_SNAPSHOT_TEST_FAILED"

  );

  pass("IDENTICAL_SNAPSHOT");


  target = makeTarget();

  target.wallets.get("TEST_A").coins = "999";

  let report = compare(source, target);

  ensure(

    report.driftDetected &&

    report.wallets.mismatchedAccounts === 1 &&

    report.wallets.differences.coins === "-1",

    "WALLET_DRIFT_TEST_FAILED"

  );

  pass("WALLET_DRIFT_DETECTION");


  target = makeTarget();

  target.accounts.get("TEST_A").profile.name =
    "Changed";

  ensure(

    compare(source, target)
      .profiles.fieldMismatches.name === 1,

    "PROFILE_DRIFT_TEST_FAILED"

  );

  pass("PROFILE_DRIFT_DETECTION");


  target = makeTarget();

  target.relationships.get("TEST_A")
    .fields.friends = [];

  target.edges = target.edges.filter(

    edge => edge.owner_uid !== "TEST_A"

  );

  report = compare(source, target);

  ensure(

    report.relationships.mismatchedAccounts === 1 &&

    report.edges.mismatchedGroups === 1,

    "RELATIONSHIP_DRIFT_TEST_FAILED"

  );

  pass("RELATIONSHIP_DRIFT_DETECTION");


  target = makeTarget();

  target.accounts.delete("TEST_A");

  ensure(

    compare(source, target)
      .profiles.missingInPostgreSQL === 1,

    "MISSING_ACCOUNT_TEST_FAILED"

  );

  pass("MISSING_ACCOUNT_DETECTION");


  target = makeTarget();

  target.accounts.set(

    "TEST_EXTRA",

    { uid: "TEST_EXTRA" }

  );

  ensure(

    compare(source, target)
      .profiles.extraInPostgreSQL === 1,

    "EXTRA_ACCOUNT_TEST_FAILED"

  );

  pass("EXTRA_ACCOUNT_DETECTION");


  target = makeTarget();

  target.tombstones.add(
    sha256("TEST_A")
  );

  report = compare(source, target);

  ensure(

    report.resurrectionConflict &&

    report.tombstones.sourceConflicts === 1 &&

    report.tombstones.postgresConflicts === 1,

    "TOMBSTONE_TEST_FAILED"

  );

  pass("TOMBSTONE_CONFLICT_DETECTION");


  target = makeTarget();

  target.wallets.get("TEST_A").coins = "990";

  target.wallets.get("TEST_B").coins = "510";

  report = compare(source, target);

  ensure(

    report.wallets.differences.coins === "0" &&

    report.wallets.mismatchedAccounts === 2 &&

    report.driftDetected,

    "OFFSET_WALLET_DRIFT_TEST_FAILED"

  );

  pass("OFFSET_WALLET_DRIFT_DETECTION");


  console.log(

    "[SHADOW TEST] ALL 8 TESTS PASS"

  );

}


/* ==========================================
   SHADOW SNAPSHOT AUDIT
========================================== */

async function audit() {

  const started = performance.now();

  const first = readSource();

  const source = projectSource(
    first.users
  );

  pass("JSON_SOURCE_VALIDATION");


  const target = await readPostgreSQL();


  const report = compare(

    source,

    target

  );


  /* Read source again after comparison */

  const final = readSource();

  const sourceStable =

    first.hash === final.hash;


  console.log(

    "[CHECK]",

    "JSON_SOURCE_STABILITY",

    sourceStable ? "PASS" : "UNSTABLE"

  );


  let status;

  if (report.resurrectionConflict) {

    status = "BLOCKED_TOMBSTONE_CONFLICT";

    process.exitCode = 1;

  } else if (!sourceStable) {

    status = "INCONCLUSIVE_SOURCE_CHANGED";

    process.exitCode = 2;

  } else if (report.driftDetected) {

    status = "DRIFT_DETECTED_READ_ONLY";

    process.exitCode = 2;

  } else {

    status = "PASS_SHADOW_SNAPSHOT";

  }


  console.log(

    "\n[SHADOW COMPARISON REPORT]"

  );

  console.log(

    JSON.stringify({

      version: VERSION,

      mode: "SNAPSHOT_READ_ONLY",

      authoritativeSource: "users.json",

      postgresMode: "STAGING_READ_ONLY",

      sourceStable,

      sourceBytes: first.bytes,

      ...report,

      performance: {

        jsonReadMs: first.readMs,

        jsonParseMs: first.parseMs,

        postgresConnectionMs:
          target.connectionMs,

        postgresQueryMs:
          target.timings,

        totalAuditMs: roundMs(

          performance.now() - started

        )

      },

      authSecretsCompared: false,

      ramCacheUsed: false,

      productionResponseChanged: false,

      databaseRowsModified: false,

      jsonFilesModified: false,

      automaticRepair: false,

      runtimeShadowEnabled: false,

      productionCutoverReady: false,

      productionCutover: false,

      status

    }, null, 2)

  );


  console.log(

    "[LSP DATABASE V3.0I.2A]",

    status

  );

  console.log(

    "[LSP DATABASE V3.0I.2A] NO DATA MODIFIED"

  );

}


/* ==========================================
   SAFE CLI ENTRY POINT
========================================== */

async function main() {

  const mode = process.argv[2];

  console.log(

    "\n[LSP DATABASE V3.0I.2A] START"

  );

  console.log("[MODE]", mode);

  try {

    if (mode === "--test") {

      selfTest();

    } else if (mode === "--audit") {

      await audit();

    } else {

      throw new Error(

        "INVALID_SHADOW_COMMAND"

      );

    }

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error?.code ||

      error?.message ||

      "SHADOW_READ_FAILED"

    );

    console.error(

      "[LSP DATABASE V3.0I.2A] FAILED",

      /^[A-Z0-9_]{1,80}$/.test(code)

        ? code

        : "SHADOW_READ_FAILED"

    );

  } finally {

    await db.close();

    console.log(

      "[LSP DATABASE] POOL CLOSED"

    );

  }

}

if (require.main === module) {

  main().catch(() => {

    process.exitCode = 1;

    console.error(

      "[LSP DATABASE V3.0I.2A] FATAL_ERROR"

    );

  });

}