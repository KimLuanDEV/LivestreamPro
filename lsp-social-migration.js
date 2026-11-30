/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0F

   SOCIAL & RELATIONSHIP MIGRATION

   STAGING ONLY
   NO PRODUCTION CUTOVER
========================================== */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const db = require("./lsp-database");

const VERSION = "V3.0F";

const DATA_DIR = "/opt/render/project/data";

const S = "lsp_social_stage";

const RELATION_FIELDS = [
  "friends",
  "friendRequests",
  "blockedUsers"
];

const MAX_FILE_BYTES = 32 * 1024 * 1024;


/* ==========================================
   VALIDATION HELPERS
========================================== */

function ensure(condition, code) {
  if (!condition) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}

function isObject(value) {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value);
}

function hash(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}


/* ==========================================
   SAFE JSON READER
========================================== */

function readJson(filename) {

  const file = path.join(DATA_DIR, filename);

  const before = fs.lstatSync(file);

  ensure(
    before.isFile() &&
    !before.isSymbolicLink(),
    "INVALID_SOURCE_FILE"
  );

  ensure(
    before.size <= MAX_FILE_BYTES,
    "SOURCE_FILE_TOO_LARGE"
  );

  const raw = fs.readFileSync(file);

  const after = fs.lstatSync(file);

  ensure(
    before.dev === after.dev &&
    before.ino === after.ino &&
    before.size === after.size &&
    before.mtimeMs === after.mtimeMs &&
    before.ctimeMs === after.ctimeMs &&
    raw.length === before.size,
    "SOURCE_CHANGED_DURING_READ"
  );

  const decoded = new TextDecoder(
    "utf-8",
    { fatal: true }
  ).decode(raw);

  return JSON.parse(decoded, (key, value) => {

    if (typeof value === "number") {

      ensure(
        Number.isFinite(value),
        "INVALID_JSON_NUMBER"
      );

      if (Number.isInteger(value)) {

        ensure(
          Number.isSafeInteger(value),
          "UNSAFE_JSON_INTEGER"
        );

      }
    }

    return value;
  });

}


/* ==========================================
   BUILD SOCIAL SOURCE
========================================== */
function captureSource(reader = readJson) {

  const users = reader("users.json");

  const posts = reader("social_posts.json");

  const inbox = reader("inbox.json");

  ensure(
    isObject(users),
    "INVALID_USERS_DATABASE"
  );

  ensure(
    Array.isArray(posts),
    "INVALID_SOCIAL_DATABASE"
  );

  ensure(
    isObject(inbox),
    "INVALID_INBOX_DATABASE"
  );


  const data = {

    relationships: [],

    edges: [],

    posts: [],

    inbox_owners: [],

    inbox_items: []

  };


  const diagnostics = {

    accounts: Object.keys(users).length,

    friendLinks: 0,

    incomingRequests: 0,

    blockedLinks: 0,

    missingTargets: 0,

    selfLinks: 0,

    duplicateLinks: 0,

    asymmetricFriendLinks: 0,

    missingInboxOwners: 0,

    posts: posts.length,

    inboxOwners: 0,

    inboxItems: 0

  };


  /* ========================================
     ACCOUNT RELATIONSHIPS
  ======================================== */

  for (const uid of Object.keys(users).sort()) {

    const profile = users[uid]?.profile;

    ensure(
      isObject(profile) &&
      profile.uid === uid,
      "INVALID_ACCOUNT_PROFILE"
    );

    const fields = Object.fromEntries(

      RELATION_FIELDS

        .filter(field =>
          Object.hasOwn(profile, field)
        )

        .map(field => [
          field,
          profile[field]
        ])

    );


    data.relationships.push({

      uid,

      fields

    });


    for (const field of RELATION_FIELDS) {

      if (!Object.hasOwn(fields, field)) {

        continue;

      }

      const list = fields[field];

      ensure(
        Array.isArray(list),
        "INVALID_RELATIONSHIP_ARRAY"
      );

      const seen = new Set();

      for (let i = 0; i < list.length; i++) {

        const target = list[i];

        ensure(
          typeof target === "string" &&
          target.length > 0,
          "INVALID_RELATIONSHIP_UID"
        );


        data.edges.push({

          owner_uid: uid,

          kind: field,

          position: i,

          target_uid: target

        });


        if (field === "friends") {

          diagnostics.friendLinks++;

          const reverse =
            users[target]?.profile?.friends;

          if (
            !Array.isArray(reverse) ||
            !reverse.includes(uid)
          ) {
            diagnostics.asymmetricFriendLinks++;
          }

        }

        if (field === "friendRequests") {
          diagnostics.incomingRequests++;
        }

        if (field === "blockedUsers") {
          diagnostics.blockedLinks++;
        }

        if (!Object.hasOwn(users, target)) {
          diagnostics.missingTargets++;
        }

        if (target === uid) {
          diagnostics.selfLinks++;
        }

        if (seen.has(target)) {
          diagnostics.duplicateLinks++;
        }

        seen.add(target);

      }

    }

  }


  /* ========================================
     SOCIAL POSTS
  ======================================== */

  for (let i = 0; i < posts.length; i++) {

    ensure(
      isObject(posts[i]),
      "INVALID_SOCIAL_POST"
    );

    data.posts.push({

      position: i,

      payload: posts[i]

    });

  }


  /* ========================================
     INBOX & NOTIFICATIONS
  ======================================== */

  for (const uid of Object.keys(inbox).sort()) {

    const items = inbox[uid];

    ensure(
      Array.isArray(items),
      "INVALID_INBOX_ARRAY"
    );

    data.inbox_owners.push({ uid });

    if (!Object.hasOwn(users, uid)) {
      diagnostics.missingInboxOwners++;
    }

    for (let i = 0; i < items.length; i++) {

      ensure(
        isObject(items[i]),
        "INVALID_INBOX_ITEM"
      );

      data.inbox_items.push({

        uid,

        position: i,

        payload: items[i]

      });

    }

  }


  diagnostics.inboxOwners =
    data.inbox_owners.length;

  diagnostics.inboxItems =
    data.inbox_items.length;


  const reviewRequired = [

    diagnostics.missingTargets,

    diagnostics.selfLinks,

    diagnostics.duplicateLinks,

    diagnostics.asymmetricFriendLinks,

    diagnostics.missingInboxOwners

  ].some(value => value > 0);


  return {

    data,

    diagnostics,

    reviewRequired,

    sourceHash: hash(JSON.stringify(data))

  };

}


/* ==========================================
   PRIVATE STAGING SCHEMA
========================================== */

async function createSchema(client) {

  await client.query(`

    CREATE SCHEMA IF NOT EXISTS ${S};

    REVOKE ALL ON SCHEMA ${S}
      FROM PUBLIC;


    CREATE TABLE IF NOT EXISTS
      ${S}.relationships
    (

      uid TEXT PRIMARY KEY,

      fields JSONB NOT NULL

        CHECK (
          jsonb_typeof(fields) = 'object'
        )

    );


    CREATE TABLE IF NOT EXISTS
      ${S}.edges
    (

      owner_uid TEXT NOT NULL

        REFERENCES ${S}.relationships(uid),

      kind TEXT NOT NULL

        CHECK (
          kind IN (
            'friends',
            'friendRequests',
            'blockedUsers'
          )
        ),

      position INTEGER NOT NULL
        CHECK (position >= 0),

      target_uid TEXT NOT NULL,

      PRIMARY KEY (
        owner_uid,
        kind,
        position
      )

    );


    CREATE INDEX IF NOT EXISTS
      social_edges_target_idx

    ON ${S}.edges
      (target_uid, kind, owner_uid);


    CREATE TABLE IF NOT EXISTS
      ${S}.posts
    (

      position INTEGER PRIMARY KEY

        CHECK (position >= 0),

      payload JSONB NOT NULL

        CHECK (
          jsonb_typeof(payload) = 'object'
        )

    );


    CREATE TABLE IF NOT EXISTS
      ${S}.inbox_owners
    (

      uid TEXT PRIMARY KEY

    );


    CREATE TABLE IF NOT EXISTS
      ${S}.inbox_items
    (

      uid TEXT NOT NULL

        REFERENCES ${S}.inbox_owners(uid),

      position INTEGER NOT NULL

        CHECK (position >= 0),

      payload JSONB NOT NULL

        CHECK (
          jsonb_typeof(payload) = 'object'
        ),

      PRIMARY KEY (uid, position)

    );


    CREATE TABLE IF NOT EXISTS
      ${S}.snapshot
    (

      singleton BOOLEAN PRIMARY KEY

        DEFAULT TRUE

        CHECK (singleton),

      manifest_hash TEXT NOT NULL

        CHECK (
          manifest_hash ~ '^[a-f0-9]{64}$'
        ),

      created_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW()

    );


    REVOKE ALL ON ALL TABLES

      IN SCHEMA ${S}

      FROM PUBLIC;

  `);

}


/* ==========================================
   STATIC TABLE MAPPING

   SQL identifiers are hardcoded.
   User data is always parameterized.
========================================== */

const TABLES = [

  {
    name: "relationships",

    columns: "uid, fields",

    types: "uid text, fields jsonb",

    order: 'uid COLLATE "C"'
  },

  {
    name: "edges",

    columns:
      "owner_uid, kind, position, target_uid",

    types:
      "owner_uid text, kind text, " +
      "position integer, target_uid text",

    order:
      'owner_uid COLLATE "C", ' +
      'kind COLLATE "C", position'
  },

  {
    name: "posts",

    columns: "position, payload",

    types: "position integer, payload jsonb",

    order: "position"
  },

  {
    name: "inbox_owners",

    columns: "uid",

    types: "uid text",

    order: 'uid COLLATE "C"'
  },

  {
    name: "inbox_items",

    columns: "uid, position, payload",

    types:
      "uid text, position integer, payload jsonb",

    order: 'uid COLLATE "C", position'
  }

];


/* ==========================================
   IMPORT SOCIAL DATA
========================================== */

async function importRows(client, source) {

  for (const table of TABLES) {

    const result = await client.query(`

      INSERT INTO ${S}.${table.name}
      (${table.columns})

      SELECT ${table.columns}

      FROM jsonb_to_recordset($1::jsonb)

        AS incoming(${table.types})

    `, [
      JSON.stringify(source.data[table.name])
    ]);

    ensure(

      result.rowCount ===
        source.data[table.name].length,

      "SOCIAL_IMPORT_COUNT_MISMATCH"

    );

    console.log(

      "[IMPORT] PASS",

      table.name,

      result.rowCount

    );

  }

}


/* ==========================================
   EXACT SOURCE RECONCILIATION

   Compare in both directions.
========================================== */

async function compareSource(client, source) {

  const differences = {};

  for (const table of TABLES) {

    const result = await client.query(`

      WITH expected AS
      (

        SELECT ${table.columns}

        FROM jsonb_to_recordset($1::jsonb)

          AS incoming(${table.types})

      ),

      actual AS
      (

        SELECT ${table.columns}

        FROM ${S}.${table.name}

      ),

      missing AS
      (

        SELECT * FROM expected

        EXCEPT ALL

        SELECT * FROM actual

      ),

      unexpected AS
      (

        SELECT * FROM actual

        EXCEPT ALL

        SELECT * FROM expected

      )

      SELECT

        (

          (SELECT COUNT(*) FROM missing)

          +

          (SELECT COUNT(*) FROM unexpected)

        )::integer AS mismatches

    `, [
      JSON.stringify(source.data[table.name])
    ]);

    differences[table.name] =
      result.rows[0].mismatches;

  }


  const mismatches = Object.values(
    differences
  ).reduce(
    (sum, value) => sum + value,
    0
  );


  return {

    mismatches,

    differences

  };

}


/* ==========================================
   DATABASE SNAPSHOT DIGEST

   Deterministic ordering.
   Does not return message contents.
========================================== */

async function getManifest(client) {

  const tables = [];

  for (const table of TABLES) {

    const result = await client.query(`

      SELECT

        COUNT(*)::integer AS records,

        encode(

          pg_catalog.sha256(

            convert_to(

              COALESCE(

                jsonb_agg(

                  to_jsonb(t)

                  ORDER BY ${table.order}

                ),

                '[]'::jsonb

              )::text,

              'UTF8'

            )

          ),

          'hex'

        ) AS digest

      FROM ${S}.${table.name} t

    `);


    tables.push({

      name: table.name,

      records: result.rows[0].records,

      digest: result.rows[0].digest

    });

  }


  return {

    tables,

    manifestHash: hash(JSON.stringify(tables))

  };

}


/* ==========================================
   VERIFY EXISTING ARCHIVED DATA
========================================== */

async function verifyArchive(client) {

  const stored = await client.query(`

    SELECT manifest_hash

    FROM ${S}.snapshot

    WHERE singleton = TRUE

  `);


  ensure(
    stored.rowCount === 1,
    "SOCIAL_SNAPSHOT_NOT_FOUND"
  );


  const current = await getManifest(client);


  ensure(

    current.manifestHash ===
      stored.rows[0].manifest_hash,

    "SOCIAL_MANIFEST_MISMATCH"

  );


  console.log(
    "[ARCHIVE_INTEGRITY] PASS"
  );


  return current;

}


/* ==========================================
   MAIN MIGRATION
========================================== */


/* ==========================================
   SOCIAL DELTA DEEP AUDIT

   V3.0I.4C.3G.4D.8B

   EXACT SOURCE SNAPSHOT
   POSITION INDEPENDENT COMPARISON
   NO DATABASE WRITES
========================================== */

const SOCIAL_DELTA_VERSION =
  "V3.0I.4C.3G.4D.8B";

const SOCIAL_SOURCE_FILES = Object.freeze([

  "users.json",

  "social_posts.json",

  "inbox.json"

]);


/* ==========================================
   STABLE SOURCE FILE READER
========================================== */

function readSocialSnapshot() {

  const hashes = {};
  const sizes = {};

  function sameStat(a, b) {

    return (

      a.dev === b.dev &&

      a.ino === b.ino &&

      a.size === b.size &&

      a.mtimeNs === b.mtimeNs &&

      a.ctimeNs === b.ctimeNs

    );

  }

  function reader(filename) {

    ensure(

      SOCIAL_SOURCE_FILES.includes(filename),

      "INVALID_SOCIAL_SOURCE_FILENAME"

    );

    const file = path.join(
      DATA_DIR,
      filename
    );

    const fd = fs.openSync(

      file,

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

        before.size <= BigInt(MAX_FILE_BYTES),

        "INVALID_SOCIAL_SOURCE_SIZE"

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

          "INCOMPLETE_SOCIAL_SOURCE_READ"

        );

        offset += count;

      }

      const after = fs.fstatSync(
        fd,
        { bigint: true }
      );

      const current = fs.lstatSync(
        file,
        { bigint: true }
      );

      ensure(

        sameStat(before, after) &&

        sameStat(after, current),

        "SOCIAL_SOURCE_CHANGED_DURING_READ"

      );

      hashes[filename] = hash(raw);

      sizes[filename] = raw.length;

      return JSON.parse(

        new TextDecoder(

          "utf-8",

          { fatal: true }

        ).decode(raw),

        (key, value) => {

          if (typeof value === "number") {

            ensure(

              Number.isFinite(value),

              "INVALID_SOCIAL_NUMBER"

            );

            if (Number.isInteger(value)) {

              ensure(

                Number.isSafeInteger(value),

                "UNSAFE_SOCIAL_INTEGER"

              );

            }

          }

          return value;

        }

      );

    } finally {

      raw?.fill(0);

      fs.closeSync(fd);

    }

  }

  const source = captureSource(reader);

  return {

    ...source,

    hashes,

    sizes

  };

}


/* ==========================================
   DIRECTIONAL DIFFERENCES

   JSON ONLY
   POSTGRESQL ONLY
   COMMON RECORDS
========================================== */

async function compareSocialRows(

  client,

  source,

  table,

  ignorePosition = false

) {

  /*
   * SQL identifiers are selected exclusively
   * from the existing static TABLES mapping.
   */

  let columns = table.columns;

  if (ignorePosition) {

    columns = columns

      .split(",")

      .map(column => column.trim())

      .filter(column => column !== "position")

      .join(", ");

  }

  const result = await client.query(`

    WITH expected AS (

      SELECT ${columns}

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(${table.types})

    ),

    actual AS (

      SELECT ${columns}

      FROM ${S}.${table.name}

    ),

    source_only AS (

      SELECT * FROM expected

      EXCEPT ALL

      SELECT * FROM actual

    ),

    postgres_only AS (

      SELECT * FROM actual

      EXCEPT ALL

      SELECT * FROM expected

    )

    SELECT

      (SELECT COUNT(*) FROM expected)
        ::integer AS source_records,

      (SELECT COUNT(*) FROM actual)
        ::integer AS postgres_records,

      (SELECT COUNT(*) FROM source_only)
        ::integer AS source_only,

      (SELECT COUNT(*) FROM postgres_only)
        ::integer AS postgres_only

  `, [

    JSON.stringify(
      source.data[table.name]
    )

  ]);

  const row = result.rows[0];

  const commonSource =

    row.source_records -

    row.source_only;

  const commonPostgres =

    row.postgres_records -

    row.postgres_only;

  ensure(

    commonSource === commonPostgres &&

    commonSource >= 0,

    "SOCIAL_DIFF_ARITHMETIC_MISMATCH"

  );

  return {

    sourceRecords: row.source_records,

    postgresRecords: row.postgres_records,

    sourceOnly: row.source_only,

    postgresOnly: row.postgres_only,

    commonRecords: commonSource,

    mismatches:

      row.source_only +

      row.postgres_only

  };

}


/* ==========================================
   RELATIONSHIP FIELD CHANGE SUMMARY
========================================== */

async function compareRelationshipFields(

  client,

  source

) {

  const result = await client.query(`

    WITH expected AS (

      SELECT uid, fields

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(uid text, fields jsonb)

    )

    SELECT

      COUNT(*) FILTER (

        WHERE e.uid IS NULL

           OR r.uid IS NULL

      )::integer AS account_set_errors,

      COUNT(*) FILTER (

        WHERE e.fields IS DISTINCT FROM r.fields

      )::integer AS changed_accounts,

      COUNT(*) FILTER (

        WHERE e.fields->'friends'

          IS DISTINCT FROM r.fields->'friends'

      )::integer AS friends_changed,

      COUNT(*) FILTER (

        WHERE e.fields->'friendRequests'

          IS DISTINCT FROM r.fields->'friendRequests'

      )::integer AS requests_changed,

      COUNT(*) FILTER (

        WHERE e.fields->'blockedUsers'

          IS DISTINCT FROM r.fields->'blockedUsers'

      )::integer AS blocked_changed

    FROM expected e

    FULL JOIN ${S}.relationships r

      ON e.uid = r.uid

  `, [

    JSON.stringify(
      source.data.relationships
    )

  ]);

  return result.rows[0];

}


/* ==========================================
   RELATIONSHIP ACCOUNT COVERAGE
========================================== */

async function verifySocialAccountCoverage(

  client,

  source

) {

  const result = await client.query(`

    WITH expected AS (

      SELECT uid

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(uid text, fields jsonb)

    )

    SELECT COUNT(*)::integer AS errors

    FROM expected e

    FULL JOIN lsp_migration.accounts a

      ON a.uid = e.uid

    WHERE e.uid IS NULL

       OR a.uid IS NULL

  `, [

    JSON.stringify(
      source.data.relationships
    )

  ]);

  ensure(

    result.rows[0].errors === 0,

    "SOCIAL_ACCOUNT_COVERAGE_MISMATCH"

  );

  console.log(

    "[CHECK] SOCIAL_ACCOUNT_COVERAGE PASS"

  );

}


/* ==========================================
   SOCIAL DELTA READ-ONLY AUDIT
========================================== */

async function runSocialDeltaAudit() {

  const backup = require("./lsp-pg-backup");

  const registry = require(

    "./lsp-migration-baseline"

  );

  console.log(

    "[SOCIAL DELTA " +

    SOCIAL_DELTA_VERSION +

    "] START"

  );

  ensure(

    registry.ACTIVE_REVISION ===
      "WALLET_RECONCILIATION",

    "WALLET_BASELINE_REQUIRED"

  );

  ensure(

    backup.minimumManifest() === 5,

    "MANIFEST_V5_REQUIRED"

  );

  const source = readSocialSnapshot();

  ensure(

    source.hashes["users.json"] ===

      registry.WALLET_APPROVAL.sourceSnapshotSha256,

    "APPROVED_USERS_SNAPSHOT_CHANGED"

  );

  ensure(

    source.diagnostics.accounts === 47 &&

    source.reviewRequired === false,

    "SOCIAL_SOURCE_REVIEW_REQUIRED"

  );

  console.log(

    "[CHECK] APPROVED_USERS_SNAPSHOT PASS"

  );

  console.log(

    "[CHECK] SOCIAL_SOURCE_VALIDATION PASS"

  );

  const client = await db.getPool().connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );

    const guard = await client.query(`

      SELECT

        current_setting(
          'transaction_read_only'
        ) AS read_only,

        current_setting(
          'transaction_isolation'
        ) AS isolation

    `);

    ensure(

      guard.rows[0].read_only === "on" &&

      guard.rows[0].isolation === "repeatable read",

      "SOCIAL_TRANSACTION_NOT_SAFE"

    );

    console.log(

      "[CHECK] READ_ONLY_TRANSACTION PASS"

    );


    /* Verify approved database baseline */

    const before = await backup.fingerprint(

      client,

      5

    );

    ensure(

      before.tables.length === 18 &&

      before.databaseFingerprint ===

        registry.getBaseline(18),

      "SOCIAL_PRE_DELTA_BASELINE_MISMATCH"

    );

    console.log(

      "[CHECK] APPROVED_18_TABLE_BASELINE PASS"

    );


    /* Verify existing social archive */

    const archive = await verifyArchive(client);

    await verifySocialAccountCoverage(

      client,

      source

    );


    /* Compare all five social groups */

    const exact = {};

    const withoutPosition = {};

    for (const table of TABLES) {

      exact[table.name] =

        await compareSocialRows(

          client,

          source,

          table,

          false

        );

      if ([

        "edges",

        "posts",

        "inbox_items"

      ].includes(table.name)) {

        withoutPosition[table.name] =

          await compareSocialRows(

            client,

            source,

            table,

            true

          );

        ensure(

          withoutPosition[table.name].mismatches <=

            exact[table.name].mismatches,

          "SOCIAL_CONTENT_DIFF_INVALID"

        );

      }

    }


    /* Reconcile totals with existing verifier */

    const legacy = await compareSource(

      client,

      source

    );

    for (const table of TABLES) {

      ensure(

        legacy.differences[table.name] ===

          exact[table.name].mismatches,

        "SOCIAL_COMPARISON_RESULT_MISMATCH"

      );

    }

    console.log(

      "[CHECK] EXACT_DIRECTIONAL_COMPARISON PASS"

    );

    console.log(

      "[CHECK] POSITION_INDEPENDENT_COMPARISON PASS"

    );


    const relationships =

      await compareRelationshipFields(

        client,

        source

      );

    ensure(

      relationships.account_set_errors === 0,

      "SOCIAL_RELATIONSHIP_ACCOUNT_SET_CHANGED"

    );


    /* Recheck all source files */

    const finalSource = readSocialSnapshot();

    ensure(

      JSON.stringify(finalSource.hashes) ===

        JSON.stringify(source.hashes) &&

      finalSource.sourceHash === source.sourceHash,

      "SOCIAL_SOURCE_CHANGED_DURING_AUDIT"

    );

    console.log(

      "[CHECK] ALL_3_SOCIAL_SOURCE_FILES_STABLE PASS"

    );


    const comparisonDigest = hash(

      JSON.stringify({

        databaseFingerprint:
          before.databaseFingerprint,

        socialManifestHash:
          archive.manifestHash,

        sourceHashes:
          source.hashes,

        sourceProjectionHash:
          source.sourceHash,

        exact,

        withoutPosition,

        relationships

      })

    );


    await client.query("ROLLBACK");

    console.log(

      "[CHECK] READ_ONLY_TRANSACTION_CLOSED PASS"

    );


    console.log(

      "\n[SOCIAL DELTA DEEP AUDIT REPORT]"

    );

    console.log(JSON.stringify({

      version: SOCIAL_DELTA_VERSION,

      activeRevision:
        registry.ACTIVE_REVISION,

      manifestVersion: 5,

      tablesVerified: 18,

      databaseFingerprint:
        before.databaseFingerprint,

      socialManifestHash:
        archive.manifestHash,

      sourceHashes:
        source.hashes,

      sourceSizes:
        source.sizes,

      sourceProjectionHash:
        source.sourceHash,

      sourceInventory:
        source.diagnostics,

      relationshipChanges:
        relationships,

      exactComparison:
        exact,

      contentComparison:
        withoutPosition,

      positionSensitiveDifferenceReduction:

        Object.fromEntries(

          Object.keys(withoutPosition).map(name => [

            name,

            exact[name].mismatches -

              withoutPosition[name].mismatches

          ])

        ),

      totalExactMismatches:
        legacy.mismatches,

      comparisonDigest,

      sourceStable: true,

      archiveIntegrity: true,

      migrationPlanApproved: false,

      contentIdentityVerified: false,

      commitAllowed: false,

      databaseRowsModified: false,

      jsonFilesModified: false,

      automaticRepair: false,

      productionCutover: false,

      status: "PASS_SOCIAL_DELTA_DEEP_AUDIT"

    }, null, 2));

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch {}

    client.release(true);

  }

}



async function run(mode) {

  if (mode === "--delta-audit") {

    return runSocialDeltaAudit();

  }

  console.log(
    "\n[LSP DATABASE V3.0F] START"
  );

  console.log("[MODE]", mode);


  const source = mode === "--verify"

    ? null

    : captureSource();


  if (source) {

    console.log(

      "[SOURCE_INVENTORY]",

      JSON.stringify(
        source.diagnostics,
        null,
        2
      )

    );

    if (source.reviewRequired) {

      console.log(

        "[SOURCE] RELATIONSHIP_REVIEW_REQUIRED"

      );

    }

  }


  /* READ ONLY SOURCE AUDIT */

  if (mode === "--audit") {

    console.log(

      "[LSP DATABASE V3.0F] AUDIT COMPLETE"

    );

    return;

  }


  await db.healthCheck();

  const client = await db.getPool().connect();

  let active = false;

  let broken = null;


  try {

    await client.query(

      mode === "--import"

        ? "BEGIN"

        : "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"

    );

    active = true;

    let imported = false;


    if (mode === "--import") {

      await client.query(

        "SELECT pg_advisory_xact_lock($1)",

        [303006]

      );

      await createSchema(client);


      const existing = await client.query(`

        SELECT manifest_hash

        FROM ${S}.snapshot

        WHERE singleton = TRUE

      `);


      if (existing.rowCount === 0) {

        const empty = await getManifest(client);

        ensure(

          empty.tables.every(
            table => table.records === 0
          ),

          "NONEMPTY_SOCIAL_STAGE"

        );


        await importRows(client, source);


        const check = await compareSource(
          client,
          source
        );

        ensure(

          check.mismatches === 0,

          "SOCIAL_RECONCILIATION_FAILED"

        );


        const manifest = await getManifest(
          client
        );


        await client.query(`

          INSERT INTO ${S}.snapshot
          (singleton, manifest_hash)

          VALUES (TRUE, $1)

        `, [manifest.manifestHash]);


        imported = true;

      } else {

        console.log(

          "[IMPORT] EXISTING_SNAPSHOT_VERIFY"

        );

      }

    }


    const manifest = await verifyArchive(
      client
    );


    let comparison = null;


    if (source) {

      comparison = await compareSource(
        client,
        source
      );


      if (mode === "--import") {

        ensure(

          comparison.mismatches === 0,

          "SOCIAL_SOURCE_MISMATCH"

        );


        ensure(

          captureSource().sourceHash ===
            source.sourceHash,

          "SOCIAL_SOURCE_CHANGED_RETRY"

        );

      }

    }


    await client.query("COMMIT");

    active = false;


    const sourceStillMatches = source

      ? comparison.mismatches === 0 &&

        captureSource().sourceHash ===

          source.sourceHash

      : null;


    const report = {

      version: VERSION,

      mode,

      imported,

      archiveIntegrity: true,

      records: Object.fromEntries(

        manifest.tables.map(table => [

          table.name,

          table.records

        ])

      ),

      manifestHash: manifest.manifestHash,

      sourceComparison: comparison,

      sourceStillMatches,

      reviewRequired:

        source?.reviewRequired ?? null,

      productionCutover: false,

      status: sourceStillMatches === false

        ? "SNAPSHOT_STALE"

        : "PASS"

    };


    console.log(

      "\n[SOCIAL MIGRATION REPORT]"

    );

    console.log(

      JSON.stringify(report, null, 2)

    );


    if (sourceStillMatches === false) {

      process.exitCode = 2;

      console.log(

        "[SOURCE] CURRENT_DATA_CHANGED"

      );

    } else {

      console.log(

        "[LSP DATABASE V3.0F] ALL CHECKS PASS"

      );

    }


    console.log(

      "[LSP DATABASE V3.0F] JSON NOT MODIFIED"

    );


  } catch (error) {

    if (active) {

      try {

        await client.query("ROLLBACK");

        console.log(
          "[TRANSACTION] ROLLBACK SUCCESS"
        );

      } catch (rollbackError) {

        broken = rollbackError;

      }

    } else {

      broken = error;

    }

    throw error;

  } finally {

    client.release(broken || undefined);

  }

}


/* ==========================================
   SAFE EXECUTION
========================================== */

async function main() {

  const mode = process.argv[2];

if (![

  "--audit",

  "--import",

  "--verify",

  "--compare",

  "--delta-audit"

].includes(mode)) {

    console.log(

      "Usage: node lsp-social-migration.js " +

      "--audit | --import | --verify | --compare | --delta-audit"

    );

    process.exitCode = 1;

    return;

  }


  try {

    await run(mode);

  } catch (error) {

    process.exitCode = 1;

    const code = String(

      error.code ||

      error.name ||

      "SOCIAL_MIGRATION_ERROR"

    );

    console.error(

      "[LSP DATABASE V3.0F] FAILED",

      /^[A-Z0-9_]{1,64}$/i.test(code)

        ? code

        : "SOCIAL_MIGRATION_ERROR"

    );

  } finally {

    try {

      await db.close();

      console.log(
        "[LSP DATABASE] POOL CLOSED"
      );

    } catch {

      process.exitCode = 1;

      console.error(
        "[DATABASE] POOL_CLOSE_FAILED"
      );

    }

  }

}

main();