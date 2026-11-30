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


/* ==========================================
   SOCIAL ATOMIC DELTA REHEARSAL
   V3.0I.4C.3G.4D.8C

   APPROVED AUDIT SNAPSHOT
   REHEARSAL ONLY
   ALWAYS ROLLBACK
========================================== */

const SOCIAL_REHEARSAL_VERSION =
  "V3.0I.4C.3G.4D.8C";

const SOCIAL_REHEARSAL_BASELINE = Object.freeze({

  databaseFingerprint:
    "529c02d0a7235c1c5f23ac3178759f1d2bc365e02df54aa3ff79f497f8eed7f9",

  socialManifestHash:
    "6d067231fcfc98623cf56c8fcf0670bcd354aa6529eeed1c81da0ac1dfca9dc2",

  sourceProjectionHash:
    "f5379f01ca1cd5b6bd7165a6557a52636f384b7c5dcce4a4dc6574dfaa422bf8",

  comparisonDigest:
    "d0eee94b448012f788665c252a4ca647a7e639bcd287d7a37babf417e223b9d1",

  sourceHashes: Object.freeze({

    "users.json":
      "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4",

    "social_posts.json":
      "154a2f8cd02b1fdfdcb12cd41ac951ea8c6fca549634efd46ae013dc97725b9f",

    "inbox.json":
      "0f277267f644a90507604c44bd77973812cc148283aa432d1c2f275b5e39da4d"

  })

});


const SOCIAL_CHANGE_SCOPE = Object.freeze([

  "lsp_migration.accounts",

  "lsp_social_stage.relationships",

  "lsp_social_stage.edges",

  "lsp_social_stage.posts",

  "lsp_social_stage.inbox_items",

  "lsp_social_stage.snapshot"

]);


/* ==========================================
   REHEARSAL HELPERS
========================================== */

function socialPass(name) {

  console.log("[CHECK]", name, "PASS");

}


function pinnedSocialSource() {

  const source = readSocialSnapshot();

  const expected = SOCIAL_REHEARSAL_BASELINE;

  for (const filename of SOCIAL_SOURCE_FILES) {

    ensure(

      source.hashes[filename] ===
        expected.sourceHashes[filename],

      "PINNED_SOCIAL_SOURCE_CHANGED"

    );

  }

  ensure(

    source.sourceHash ===
      expected.sourceProjectionHash &&

    source.reviewRequired === false &&

    source.diagnostics.accounts === 47 &&

    source.diagnostics.friendLinks === 44 &&

    source.diagnostics.incomingRequests === 1 &&

    source.diagnostics.blockedLinks === 0 &&

    source.diagnostics.posts === 76 &&

    source.diagnostics.inboxOwners === 14 &&

    source.diagnostics.inboxItems === 632,

    "PINNED_SOCIAL_INVENTORY_MISMATCH"

  );

  socialPass("PINNED_SOCIAL_SOURCE");

  return source;

}


/* ==========================================
   EXCLUSIVE MAINTENANCE CHECK

   OPERATOR CONFIRMATION REQUIRED
   NO PERSISTENT COMMIT
========================================== */

async function verifySocialMaintenance() {

  ensure(

    process.env.LSP_WALLET_WRITERS_STOPPED ===
      "ALL_OTHER_WRITERS_STOPPED",

    "SOCIAL_WRITER_CONFIRMATION_REQUIRED"

  );

  const port = Number(
    process.env.PORT || 10000
  );

  const response = await fetch(

    "http://127.0.0.1:" +

      port +

      "/__lsp_wallet_migration_guard",

    {

      signal: AbortSignal.timeout(3000)

    }

  );

  ensure(

    response.ok,

    "SOCIAL_MAINTENANCE_UNAVAILABLE"

  );

  const guard = await response.json();

  ensure(

    guard.mode === "WALLET_MIGRATION_EXCLUSIVE" &&

    Number.isSafeInteger(guard.pid) &&

    guard.pid > 0,

    "SOCIAL_EXCLUSIVE_MAINTENANCE_REQUIRED"

  );

  socialPass("SOCIAL_MAINTENANCE_GUARD");

  return guard.pid;

}


/* ==========================================
   DATABASE TARGET CHECK
========================================== */

async function verifySocialDatabase(client) {

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  const host =
    process.env.LSP_WALLET_EXPECTED_DB_HOST;

  const name =
    process.env.LSP_WALLET_EXPECTED_DB_NAME;

  ensure(

    host &&

    name &&

    url.hostname === host &&

    decodeURIComponent(
      url.pathname.slice(1)
    ) === name &&

    !/^lsp_restore/i.test(name),

    "SOCIAL_DATABASE_TARGET_MISMATCH"

  );

  const result = await client.query(`

    SELECT

      current_database() AS database,

      COALESCE(

        (
          SELECT ssl

          FROM pg_stat_ssl

          WHERE pid = pg_backend_pid()
        ),

        false

      ) AS tls

  `);

  ensure(

    result.rows[0].database === name &&

    result.rows[0].tls === true,

    "SOCIAL_DATABASE_IDENTITY_MISMATCH"

  );

  socialPass("SOCIAL_DATABASE_IDENTITY");

}


/* ==========================================
   GLOBAL TRANSACTION LOCKS
========================================== */

async function acquireSocialRehearsalLocks(

  client,

  backup

) {

  for (const id of [

    303001,

    303006,

    303007

  ]) {

    const result = await client.query(`

      SELECT pg_try_advisory_xact_lock(

        $1::bigint

      ) AS locked

    `, [id]);

    ensure(

      result.rows[0].locked === true,

      "SOCIAL_MIGRATION_LOCK_BUSY"

    );

  }

  const tables = backup

    .manifestTables(5)

    .map(([name]) => name);

  ensure(

    tables.length === 18,

    "SOCIAL_MANIFEST_INVENTORY_MISMATCH"

  );

  await client.query(

    "LOCK TABLE " +

      tables.join(", ") +

      " IN SHARE ROW EXCLUSIVE MODE"

  );

  socialPass("SOCIAL_MIGRATION_LOCK");

  socialPass("SOCIAL_BACKUP_COORDINATION");

  socialPass("GLOBAL_18_TABLE_WRITE_LOCKS");

}


/* ==========================================
   TRIGGER AND REWRITE RULE GUARD
========================================== */

async function verifySocialWriteGuards(client) {

  const result = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer

        FROM pg_trigger

        WHERE tgrelid = ANY($1::regclass[])

          AND NOT tgisinternal

      ) AS triggers,

      (
        SELECT COUNT(*)::integer

        FROM pg_rewrite

        WHERE ev_class = ANY($1::regclass[])

      ) AS rules

  `, [SOCIAL_CHANGE_SCOPE]);

  ensure(

    result.rows[0].triggers === 0 &&

    result.rows[0].rules === 0,

    "SOCIAL_UNEXPECTED_TRIGGER_OR_RULE"

  );

  socialPass("SOCIAL_WRITE_GUARDS");

}



/* ==========================================
   PROTECTED ACCOUNT FINGERPRINT

   EXCLUDE ONLY THE APPROVED FRIENDS FIELD
========================================== */

async function protectedSocialAccountHash(client) {

  const result = await client.query(`

    SELECT encode(

      pg_catalog.sha256(

        convert_to(

          COALESCE(

            jsonb_agg(

              to_jsonb(a) ||

              jsonb_build_object(

                'profile_data',

                a.profile_data - 'friends'

              )

              ORDER BY a.uid COLLATE "C"

            ),

            '[]'::jsonb

          )::text,

          'UTF8'

        )

      ),

      'hex'

    ) AS digest

    FROM lsp_migration.accounts a

  `);

  return result.rows[0].digest;

}


/* ==========================================
   ACCOUNT / RELATIONSHIP CONSISTENCY
========================================== */

async function verifySocialAccountFields(client) {

  const result = await client.query(`

    WITH expected AS (

      SELECT

        a.uid,

        COALESCE(

          (

            SELECT jsonb_object_agg(

              j.key,

              j.value

            )

            FROM jsonb_each(a.profile_data) j

            WHERE j.key IN (

              'friends',

              'friendRequests',

              'blockedUsers'

            )

          ),

          '{}'::jsonb

        ) AS fields

      FROM lsp_migration.accounts a

    )

    SELECT COUNT(*)::integer AS errors

    FROM expected e

    FULL JOIN lsp_social_stage.relationships r

      ON r.uid = e.uid

    WHERE

      e.uid IS NULL

      OR r.uid IS NULL

      OR e.fields IS DISTINCT FROM r.fields

  `);

  ensure(

    result.rows[0].errors === 0,

    "SOCIAL_ACCOUNT_RELATIONSHIP_MISMATCH"

  );

  socialPass("ACCOUNT_RELATIONSHIP_CONSISTENCY");

}


/* ==========================================
   VERIFY EXACT FRIEND LINK ADDITIONS
========================================== */

async function verifySocialFriendAdditions(

  client,

  source

) {

  const result = await client.query(`

    WITH expected AS (

      SELECT

        owner_uid,

        kind,

        position,

        target_uid

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(

        owner_uid text,

        kind text,

        position integer,

        target_uid text

      )

    ),

    additions AS (

      SELECT * FROM expected

      EXCEPT ALL

      SELECT

        owner_uid,

        kind,

        position,

        target_uid

      FROM lsp_social_stage.edges

    ),

    removals AS (

      SELECT

        owner_uid,

        kind,

        position,

        target_uid

      FROM lsp_social_stage.edges

      EXCEPT ALL

      SELECT * FROM expected

    )

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM additions
      ) AS added,

      (
        SELECT COUNT(*)::integer
        FROM removals
      ) AS removed,

      (
        SELECT COUNT(*)::integer

        FROM additions a

        WHERE

          a.kind <> 'friends'

          OR a.owner_uid = a.target_uid

          OR NOT EXISTS (

            SELECT 1

            FROM additions b

            WHERE

              b.owner_uid = a.target_uid

              AND b.target_uid = a.owner_uid

              AND b.kind = 'friends'

          )

      ) AS invalid_additions

  `, [

    JSON.stringify(source.data.edges)

  ]);

  const row = result.rows[0];

  ensure(

    row.added === 2 &&

    row.removed === 0 &&

    row.invalid_additions === 0,

    "SOCIAL_FRIEND_SCOPE_MISMATCH"

  );

  socialPass("EXACT_MUTUAL_FRIEND_PAIR_ADDITION");

  return row;

}


/* ==========================================
   VERIFY NO TOMBSTONE REFERENCES
========================================== */

async function verifySocialTombstones(client) {

  const result = await client.query(`

    WITH references_to_accounts AS (

      SELECT uid
      FROM lsp_migration.accounts

      UNION

      SELECT uid
      FROM lsp_social_stage.relationships

      UNION

      SELECT owner_uid
      FROM lsp_social_stage.edges

      UNION

      SELECT target_uid
      FROM lsp_social_stage.edges

      UNION

      SELECT uid
      FROM lsp_social_stage.inbox_owners

    )

    SELECT COUNT(*)::integer AS errors

    FROM references_to_accounts a

    JOIN lsp_deletion_stage.tombstones t

      ON t.uid_hash = encode(

        pg_catalog.sha256(

          convert_to(a.uid, 'UTF8')

        ),

        'hex'

      )

  `);

  ensure(

    result.rows[0].errors === 0,

    "SOCIAL_TOMBSTONE_CONFLICT"

  );

  socialPass("SOCIAL_TOMBSTONE_GUARD");

}



/* ==========================================
   CONTROLLED FRIEND RELATIONSHIP SYNC
========================================== */

async function rehearseSocialFriends(

  client,

  source

) {

  const relationships = JSON.stringify(

    source.data.relationships

  );

  const accounts = await client.query(`

    WITH incoming AS (

      SELECT uid, fields

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(uid text, fields jsonb)

    )

    UPDATE lsp_migration.accounts a

    SET profile_data = jsonb_set(

      a.profile_data,

      '{friends}',

      e.fields->'friends',

      true

    )

    FROM incoming e

    WHERE

      a.uid = e.uid

      AND jsonb_typeof(
        e.fields->'friends'
      ) = 'array'

      AND a.profile_data->'friends'

        IS DISTINCT FROM e.fields->'friends'

  `, [relationships]);

  ensure(

    accounts.rowCount === 2,

    "SOCIAL_ACCOUNT_UPDATE_COUNT_MISMATCH"

  );


  const relations = await client.query(`

    WITH incoming AS (

      SELECT uid, fields

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(uid text, fields jsonb)

    )

    UPDATE lsp_social_stage.relationships r

    SET fields = jsonb_set(

      r.fields,

      '{friends}',

      e.fields->'friends',

      true

    )

    FROM incoming e

    WHERE

      r.uid = e.uid

      AND jsonb_typeof(
        e.fields->'friends'
      ) = 'array'

      AND r.fields->'friends'

        IS DISTINCT FROM e.fields->'friends'

  `, [relationships]);

  ensure(

    relations.rowCount === 2,

    "SOCIAL_RELATIONSHIP_UPDATE_COUNT_MISMATCH"

  );


  const edges = await client.query(`

    INSERT INTO lsp_social_stage.edges (

      owner_uid,

      kind,

      position,

      target_uid

    )

    SELECT

      e.owner_uid,

      e.kind,

      e.position,

      e.target_uid

    FROM jsonb_to_recordset($1::jsonb)

    AS e(

      owner_uid text,

      kind text,

      position integer,

      target_uid text

    )

    WHERE NOT EXISTS (

      SELECT 1

      FROM lsp_social_stage.edges r

      WHERE

        r.owner_uid = e.owner_uid

        AND r.kind = e.kind

        AND r.position = e.position

    )

  `, [

    JSON.stringify(source.data.edges)

  ]);

  ensure(

    edges.rowCount === 2,

    "SOCIAL_EDGE_INSERT_COUNT_MISMATCH"

  );

  socialPass("CONTROLLED_FRIEND_DELTA_APPLIED");

  return {

    accountsUpdated: accounts.rowCount,

    relationshipsUpdated: relations.rowCount,

    edgesInserted: edges.rowCount

  };

}


/* ==========================================
   POSITION-BASED SNAPSHOT RECONCILIATION

   POSTS AND INBOX ITEMS ONLY
========================================== */

async function rehearseSocialContent(

  client,

  source,

  name

) {

  const mappings = {

    posts: {

      columns: "position, payload",

      types: "position integer, payload jsonb",

      match: "t.position = e.position"

    },

    inbox_items: {

      columns: "uid, position, payload",

      types:
        "uid text, position integer, payload jsonb",

      match:

        "t.uid = e.uid AND " +

        "t.position = e.position"

    }

  };

  ensure(

    Object.hasOwn(mappings, name),

    "SOCIAL_CONTENT_SCOPE_REJECTED"

  );

  const mapping = mappings[name];

  const table = "lsp_social_stage." + name;

  const params = [

    JSON.stringify(source.data[name])

  ];

  const incoming = `

    WITH expected AS (

      SELECT ${mapping.columns}

      FROM jsonb_to_recordset($1::jsonb)

      AS incoming(${mapping.types})

    )

  `;


  /* Remove positions absent from the source */

  const removed = await client.query(

    incoming + `

      DELETE FROM ${table} t

      WHERE NOT EXISTS (

        SELECT 1

        FROM expected e

        WHERE ${mapping.match}

      )

    `,

    params

  );


  /* Update changed content at existing positions */

  const updated = await client.query(

    incoming + `

      UPDATE ${table} t

      SET payload = e.payload

      FROM expected e

      WHERE ${mapping.match}

        AND t.payload IS DISTINCT FROM e.payload

    `,

    params

  );


  /* Insert positions absent from PostgreSQL */

  const inserted = await client.query(

    incoming + `

      INSERT INTO ${table} (

        ${mapping.columns}

      )

      SELECT ${mapping.columns}

      FROM expected e

      WHERE NOT EXISTS (

        SELECT 1

        FROM ${table} t

        WHERE ${mapping.match}

      )

    `,

    params

  );

  socialPass(

    "SOCIAL_CONTENT_" +

    name.toUpperCase()

  );

  return {

    removedPositions: removed.rowCount,

    updatedPositions: updated.rowCount,

    insertedPositions: inserted.rowCount

  };

}


/* ==========================================
   SOCIAL MANIFEST REFRESH
========================================== */

async function rehearseSocialManifest(client) {

  const manifest = await getManifest(client);

  const result = await client.query(`

    UPDATE lsp_social_stage.snapshot

    SET

      manifest_hash = $1,

      created_at = transaction_timestamp()

    WHERE

      singleton = TRUE

      AND manifest_hash = $2

  `, [

    manifest.manifestHash,

    SOCIAL_REHEARSAL_BASELINE.socialManifestHash

  ]);

  ensure(

    result.rowCount === 1,

    "SOCIAL_MANIFEST_UPDATE_MISMATCH"

  );

  const verified = await verifyArchive(client);

  ensure(

    verified.manifestHash === manifest.manifestHash,

    "SOCIAL_NEW_MANIFEST_MISMATCH"

  );

  socialPass("TRIAL_SOCIAL_MANIFEST_VERIFIED");

  return verified;

}



/* ==========================================
   VERIFY DEEP AUDIT IDENTITY
========================================== */

async function verifySocialAuditPlan(

  client,

  source,

  before,

  archive

) {

  const exact = {};

  const withoutPosition = {};

  for (const table of TABLES) {

    exact[table.name] = await compareSocialRows(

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

    }

  }

  const relationships =

    await compareRelationshipFields(

      client,

      source

    );

  ensure(

    relationships.account_set_errors === 0 &&

    relationships.changed_accounts === 2 &&

    relationships.friends_changed === 2 &&

    relationships.requests_changed === 0 &&

    relationships.blocked_changed === 0 &&

    exact.inbox_owners.mismatches === 0,

    "SOCIAL_RELATIONSHIP_PLAN_MISMATCH"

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

  ensure(

    comparisonDigest ===

      SOCIAL_REHEARSAL_BASELINE.comparisonDigest,

    "SOCIAL_APPROVED_AUDIT_DIGEST_MISMATCH"

  );

  socialPass("EXACT_DEEP_AUDIT_PLAN");

  return comparisonDigest;

}


/* ==========================================
   VERIFY EXACT SIX-TABLE CHANGE SCOPE
========================================== */

function verifySocialChangeScope(

  before,

  after

) {

  ensure(

    before.tables.length === 18 &&

    after.tables.length === 18,

    "SOCIAL_TABLE_INVENTORY_CHANGED"

  );

  const expectedCounts = {

    "lsp_migration.accounts": 47,

    "lsp_social_stage.relationships": 47,

    "lsp_social_stage.edges": 45,

    "lsp_social_stage.posts": 76,

    "lsp_social_stage.inbox_items": 632,

    "lsp_social_stage.snapshot": 1

  };

  const changed = [];

  const preserved = [];

  for (let i = 0; i < before.tables.length; i++) {

    const old = before.tables[i];

    const current = after.tables[i];

    ensure(

      old.name === current.name,

      "SOCIAL_MANIFEST_ORDER_CHANGED"

    );

    if (SOCIAL_CHANGE_SCOPE.includes(old.name)) {

      ensure(

        old.digest !== current.digest &&

        current.records ===
          expectedCounts[old.name],

        "SOCIAL_EXPECTED_TABLE_CHANGE_MISMATCH"

      );

      changed.push(old.name);

    } else {

      ensure(

        old.digest === current.digest &&

        old.records === current.records,

        "SOCIAL_PROTECTED_TABLE_CHANGED"

      );

      preserved.push(old.name);

    }

  }

  ensure(

    changed.length === 6 &&

    preserved.length === 12,

    "SOCIAL_CHANGE_SCOPE_MISMATCH"

  );

  socialPass("EXACT_6_TABLE_CHANGE_SCOPE");

  socialPass("OTHER_12_TABLES_UNCHANGED");

  return {

    changed,

    preserved

  };

}


/* ==========================================
   INDEPENDENT POST-ROLLBACK VERIFICATION
========================================== */

async function verifySocialRollback(

  backup,

  before

) {

  const client = await db.getPool().connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );

    await verifySocialDatabase(client);

    const restored = await backup.fingerprint(

      client,

      5

    );

    ensure(

      restored.databaseFingerprint ===

        SOCIAL_REHEARSAL_BASELINE.databaseFingerprint &&

      JSON.stringify(restored.tables) ===

        JSON.stringify(before.tables),

      "SOCIAL_ROLLBACK_FINGERPRINT_MISMATCH"

    );

    const archive = await verifyArchive(client);

    ensure(

      archive.manifestHash ===

        SOCIAL_REHEARSAL_BASELINE.socialManifestHash,

      "SOCIAL_ROLLBACK_MANIFEST_MISMATCH"

    );

    await verifySocialAccountFields(client);

    await verifySocialTombstones(client);

    await client.query("ROLLBACK");

    socialPass("INDEPENDENT_ROLLBACK_VERIFIED");

    return restored.databaseFingerprint;

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch {}

    client.release(true);

  }

}


/* ==========================================
   MAIN ATOMIC SOCIAL REHEARSAL
========================================== */


/* ==========================================
   CONTROLLED SOCIAL PERSISTENT COMMIT
   V3.0I.4C.3G.4D.8E
========================================== */

const SOCIAL_COMMIT_VERSION =
  "V3.0I.4C.3G.4D.8E";

const SOCIAL_COMMIT_APPROVAL =
  "APPROVE_AUTHORITATIVE_SOCIAL_SNAPSHOT";

const SOCIAL_COMMIT_JOURNAL = path.join(
  DATA_DIR,
  "social-migration-v3-commit-journal.json"
);

const SOCIAL_COMMIT_PIN = Object.freeze({

  requestId:
    "migration-social-reconcile-v3",

  protectedAccounts:
    "912af02cff81fa49dd327045989bb36559f244ce7898d91b078b7665e71449c8",

  socialManifest:
    "a8009b24cef4c2c8212974ad16c6f3c8e41e112a26586e3a92b87799d0c217c8",

  pgBackup:
    "lsp-pg-2026-11-30T13-26-39-421Z-25d899399d1ca373f6003c36a367b6de.lspenc",

  pgSha256:
    "f6ab50cc2b4feaeff75d413bb4e8371bac4dd9fff944ccb9e3515ea444ebc2f6",

  pgBytes: 2608126,

  jsonBackup:
    "hourly-2026-11-30T12-39-29-831Z.lspbak",

  jsonSha256:
    "3b1876b5e0eb1418ffc9ec7284e4fcdd187c59c4ccb84bcb90ee79519a347e3e",

  jsonBytes: 157903

});


function assertNoSocialCommitJournal() {

  try {

    fs.lstatSync(SOCIAL_COMMIT_JOURNAL);

  } catch (error) {

    if (error.code === "ENOENT") {

      return;

    }

    throw error;

  }

  ensure(

    false,

    "SOCIAL_COMMIT_JOURNAL_ALREADY_EXISTS"

  );

}


/* ==========================================
   POSTGRESQL OFFSITE BACKUP REVERIFICATION
========================================== */

function verifySocialPgBackup() {

  const { execFileSync } =
    require("node:child_process");

  const output = execFileSync(

    process.execPath,

    [

      path.join(
        __dirname,
        "lsp-pg-offsite-backup.js"
      ),

      "--verify",

      SOCIAL_COMMIT_PIN.pgBackup

    ],

    {

      encoding: "utf8",

      timeout: 180000,

      maxBuffer: 2 * 1024 * 1024,

      stdio: ["ignore", "pipe", "pipe"]

    }

  );

  const match = output.match(

    /\[POSTGRESQL OFFSITE BACKUP REPORT\]\s*(\{[\s\S]*?\})\s*\[LSP DATABASE/

  );

  ensure(

    !!match,

    "SOCIAL_PG_BACKUP_REPORT_MISSING"

  );

  const report = JSON.parse(match[1]);

  ensure(

    report.status === "PASS_OFFSITE_BACKUP" &&

    report.filename === SOCIAL_COMMIT_PIN.pgBackup &&

    report.localSha256 === SOCIAL_COMMIT_PIN.pgSha256 &&

    report.remoteSha256 === SOCIAL_COMMIT_PIN.pgSha256 &&

    report.encryptedBytes === SOCIAL_COMMIT_PIN.pgBytes &&

    report.remoteBytes === SOCIAL_COMMIT_PIN.pgBytes &&

    report.databaseFingerprint ===

      SOCIAL_REHEARSAL_BASELINE.databaseFingerprint &&

    report.manifestVersion === 5 &&

    report.tablesVerified === 18 &&

    report.endToEndIntegrity === true &&

    report.remoteDownloadVerified === true,

    "SOCIAL_PG_BACKUP_VERIFICATION_FAILED"

  );

  socialPass("PINNED_SOCIAL_PG_OFFSITE_BACKUP");

}


/* ==========================================
   DIRECT R2 JSON BACKUP VERIFICATION
========================================== */

async function verifySocialJsonRemoteBackup() {

  const {

    S3Client,

    GetObjectCommand

  } = require("@aws-sdk/client-s3");

  const accountId =
    process.env.LSP_R2_BACKUP_ACCOUNT_ID;

  const bucket =
    process.env.LSP_R2_BACKUP_BUCKET;

  const accessKeyId =
    process.env.LSP_R2_BACKUP_ACCESS_KEY_ID;

  const secretAccessKey =
    process.env.LSP_R2_BACKUP_SECRET_ACCESS_KEY;

  ensure(

    process.env.LSP_R2_BACKUP_ENABLED === "true" &&

    /^[a-f0-9]{32}$/i.test(accountId || "") &&

    bucket &&

    accessKeyId &&

    secretAccessKey,

    "SOCIAL_R2_BACKUP_CONFIGURATION_REQUIRED"

  );

  const s3 = new S3Client({

    region: "auto",

    endpoint:

      "https://" +

      accountId +

      ".r2.cloudflarestorage.com",

    forcePathStyle: true,

    maxAttempts: 2,

    requestChecksumCalculation:
      "WHEN_REQUIRED",

    responseChecksumValidation:
      "WHEN_REQUIRED",

    credentials: {

      accessKeyId,

      secretAccessKey

    }

  });

  const signal = AbortSignal.timeout(60000);

  let body;

  try {

    const response = await s3.send(

      new GetObjectCommand({

        Bucket: bucket,

        Key:

          "livestreampro/database/" +

          SOCIAL_COMMIT_PIN.jsonBackup

      }),

      { abortSignal: signal }

    );

    body = response.Body;

    ensure(

      !!body &&

      response.ContentLength ===

        SOCIAL_COMMIT_PIN.jsonBytes,

      "SOCIAL_JSON_REMOTE_SIZE_MISMATCH"

    );

    const digest = crypto.createHash("sha256");

    let bytes = 0;

    for await (const chunk of body) {

      signal.throwIfAborted();

      bytes += chunk.length;

      ensure(

        bytes <= SOCIAL_COMMIT_PIN.jsonBytes,

        "SOCIAL_JSON_REMOTE_LIMIT_EXCEEDED"

      );

      digest.update(chunk);

    }

    ensure(

      bytes === SOCIAL_COMMIT_PIN.jsonBytes &&

      digest.digest("hex") ===

        SOCIAL_COMMIT_PIN.jsonSha256,

      "SOCIAL_JSON_REMOTE_HASH_MISMATCH"

    );

    socialPass("PINNED_SOCIAL_JSON_R2_BACKUP");

  } finally {

    body?.destroy?.();

    s3.destroy();

  }

}


/* ==========================================
   JSON BACKUP RECOVERY VERIFICATION
========================================== */

function verifySocialJsonRecovery() {

  const { execFileSync } =
    require("node:child_process");

  const archive = path.join(

    DATA_DIR,

    "security-backups",

    SOCIAL_COMMIT_PIN.jsonBackup

  );

  const stat = fs.lstatSync(archive);

  ensure(

    stat.isFile() &&

    !stat.isSymbolicLink() &&

    stat.size === SOCIAL_COMMIT_PIN.jsonBytes,

    "SOCIAL_JSON_BACKUP_SIZE_MISMATCH"

  );

  ensure(

    hash(fs.readFileSync(archive)) ===

      SOCIAL_COMMIT_PIN.jsonSha256,

    "SOCIAL_JSON_BACKUP_HASH_MISMATCH"

  );

  const work = fs.mkdtempSync(

    "/dev/shm/lsp-social-commit-"

  );

  try {

    fs.chmodSync(work, 0o700);

    const restored = path.join(

      work,

      "restored"

    );

    execFileSync(

      process.execPath,

      [

        path.join(
          __dirname,
          "security-database.js"
        ),

        "extract",

        archive,

        restored

      ],

      {

        timeout: 120000,

        maxBuffer: 1024 * 1024,

        stdio: ["ignore", "pipe", "pipe"]

      }

    );

    for (const filename of SOCIAL_SOURCE_FILES) {

      const file = path.join(

        restored,

        filename

      );

      const fileStat = fs.lstatSync(file);

      ensure(

        fileStat.isFile() &&

        !fileStat.isSymbolicLink() &&

        fileStat.size <= MAX_FILE_BYTES,

        "SOCIAL_RESTORED_FILE_INVALID"

      );

      const raw = fs.readFileSync(file);

      try {

        ensure(

          hash(raw) ===

            SOCIAL_REHEARSAL_BASELINE

              .sourceHashes[filename],

          "SOCIAL_RECOVERY_SOURCE_MISMATCH"

        );

      } finally {

        raw.fill(0);

      }

      socialPass(

        "RESTORED_SOCIAL_SOURCE_" +

        filename

      );

    }

  } finally {

    fs.rmSync(work, {

      recursive: true,

      force: true

    });

  }

  socialPass("SOCIAL_JSON_RECOVERY_VERIFIED");

}


async function verifySocialCommitBackups() {

  assertNoSocialCommitJournal();

  verifySocialPgBackup();

  await verifySocialJsonRemoteBackup();

  verifySocialJsonRecovery();

  pinnedSocialSource();

  socialPass("ALL_SOCIAL_PRECOMMIT_BACKUPS");

}


/* ==========================================
   DURABLE SOCIAL PRECOMMIT JOURNAL
========================================== */

function writeSocialCommitJournal(

  before,

  trial,

  report

) {

  ensure(

    report.protectedAccountFingerprint ===

      SOCIAL_COMMIT_PIN.protectedAccounts &&

    report.trialSocialManifest ===

      SOCIAL_COMMIT_PIN.socialManifest &&

    report.trialSocialMismatches === 0,

    "SOCIAL_COMMIT_PLAN_VERIFICATION_FAILED"

  );

  const journal = {

    version: SOCIAL_COMMIT_VERSION,

    requestId: SOCIAL_COMMIT_PIN.requestId,

    approval: SOCIAL_COMMIT_APPROVAL,

    createdAt: new Date().toISOString(),

    classification:
      "authoritative_social_snapshot_reconciliation",

    sourceHashes:
      SOCIAL_REHEARSAL_BASELINE.sourceHashes,

    sourceProjectionHash:
      SOCIAL_REHEARSAL_BASELINE.sourceProjectionHash,

    comparisonDigest:
      SOCIAL_REHEARSAL_BASELINE.comparisonDigest,

    before: {

      databaseFingerprint:
        before.databaseFingerprint,

      tables: before.tables

    },

    after: {

      databaseFingerprint:
        trial.databaseFingerprint,

      tables: trial.tables

    },

    originalSocialManifest:
      report.originalSocialManifest,

    expectedSocialManifest:
      report.trialSocialManifest,

    protectedAccountFingerprint:
      report.protectedAccountFingerprint,

    changedTables:
      report.changedTables,

    protectedTables:
      report.protectedTables,

    trialChanges:
      report.trialChanges,

    pgBackup: {

      filename: SOCIAL_COMMIT_PIN.pgBackup,

      sha256: SOCIAL_COMMIT_PIN.pgSha256

    },

    jsonBackup: {

      filename: SOCIAL_COMMIT_PIN.jsonBackup,

      sha256: SOCIAL_COMMIT_PIN.jsonSha256

    },

    inboxStableIdentityVerified: false,

    financialDataPreserved: true

  };

  const raw = Buffer.from(

    JSON.stringify(journal, null, 2),

    "utf8"

  );

  const fd = fs.openSync(

    SOCIAL_COMMIT_JOURNAL,

    "wx",

    0o600

  );

  try {

    fs.writeFileSync(fd, raw);

    fs.fsyncSync(fd);

  } finally {

    fs.closeSync(fd);

  }

  const dir = fs.openSync(DATA_DIR, "r");

  try {

    fs.fsyncSync(dir);

  } finally {

    fs.closeSync(dir);

  }

  const journalSha256 = hash(raw);

  ensure(

    hash(

      fs.readFileSync(SOCIAL_COMMIT_JOURNAL)

    ) === journalSha256,

    "SOCIAL_COMMIT_JOURNAL_READBACK_FAILED"

  );

  socialPass("DURABLE_SOCIAL_PRECOMMIT_JOURNAL");

  console.log(

    "[SOCIAL JOURNAL SHA256]",

    journalSha256

  );

  console.log(

    "[SOCIAL EXPECTED COMMIT FINGERPRINT]",

    trial.databaseFingerprint

  );

}


/* ==========================================
   READ EXISTING COMMIT JOURNAL
========================================== */

function readSocialCommitJournal() {

  const fd = fs.openSync(

    SOCIAL_COMMIT_JOURNAL,

    fs.constants.O_RDONLY |

    (fs.constants.O_NOFOLLOW || 0)

  );

  let raw;

  try {

    const stat = fs.fstatSync(fd);

    ensure(

      stat.isFile() &&

      stat.size > 0 &&

      stat.size <= 256 * 1024 &&

      (stat.mode & 0o077) === 0 &&

      stat.uid === process.getuid(),

      "INVALID_SOCIAL_COMMIT_JOURNAL"

    );

    raw = fs.readFileSync(fd);

    return {

      data: JSON.parse(raw.toString("utf8")),

      sha256: hash(raw)

    };

  } finally {

    raw?.fill(0);

    fs.closeSync(fd);

  }

}



/* ==========================================
   INDEPENDENT SOCIAL COMMIT VERIFICATION
========================================== */

async function verifySocialCommitted() {

  const backup = require("./lsp-pg-backup");

  const {

    isDeepStrictEqual: equal

  } = require("node:util");

  const maintenancePid =

    await verifySocialMaintenance();

  const source = pinnedSocialSource();

  const journal = readSocialCommitJournal();

  const j = journal.data;

  ensure(

    j.version === SOCIAL_COMMIT_VERSION &&

    j.requestId === SOCIAL_COMMIT_PIN.requestId &&

    j.approval === SOCIAL_COMMIT_APPROVAL &&

    equal(

      j.sourceHashes,

      SOCIAL_REHEARSAL_BASELINE.sourceHashes

    ) &&

    j.sourceProjectionHash ===

      SOCIAL_REHEARSAL_BASELINE.sourceProjectionHash &&

    j.comparisonDigest ===

      SOCIAL_REHEARSAL_BASELINE.comparisonDigest &&

    j.before.databaseFingerprint ===

      SOCIAL_REHEARSAL_BASELINE.databaseFingerprint &&

    j.expectedSocialManifest ===

      SOCIAL_COMMIT_PIN.socialManifest &&

    j.protectedAccountFingerprint ===

      SOCIAL_COMMIT_PIN.protectedAccounts,

    "SOCIAL_COMMIT_JOURNAL_PLAN_MISMATCH"

  );

  for (const snapshot of [j.before, j.after]) {

    ensure(

      snapshot.tables.length === 18 &&

      hash(JSON.stringify(snapshot.tables)) ===

        snapshot.databaseFingerprint,

      "SOCIAL_JOURNAL_FINGERPRINT_INVALID"

    );

  }

  verifySocialChangeScope(

    j.before,

    j.after

  );

  const client = await db.getPool().connect();

  try {

    await client.query(

      "BEGIN ISOLATION LEVEL " +

      "REPEATABLE READ READ ONLY"

    );

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );

    await verifySocialDatabase(client);

    const actual = await backup.fingerprint(

      client,

      5

    );

    ensure(

      actual.databaseFingerprint ===

        j.after.databaseFingerprint &&

      equal(actual.tables, j.after.tables),

      "SOCIAL_PERSISTED_FINGERPRINT_MISMATCH"

    );

    socialPass("COMMITTED_SOCIAL_18_TABLE_FINGERPRINT");

    const scope = verifySocialChangeScope(

      j.before,

      actual

    );

    ensure(

      await protectedSocialAccountHash(client) ===

        SOCIAL_COMMIT_PIN.protectedAccounts,

      "SOCIAL_PROTECTED_ACCOUNT_MISMATCH"

    );

    socialPass("ACCOUNT_AUTH_AND_FINANCIAL_DATA_PRESERVED");

    await verifySocialAccountCoverage(

      client,

      source

    );

    await verifySocialAccountFields(client);

    await verifySocialTombstones(client);

    const comparison = await compareSource(

      client,

      source

    );

    ensure(

      comparison.mismatches === 0,

      "SOCIAL_COMMITTED_SOURCE_MISMATCH"

    );

    socialPass("COMMITTED_SOCIAL_SOURCE_RECONCILIATION");

    const archive = await verifyArchive(client);

    ensure(

      archive.manifestHash ===

        SOCIAL_COMMIT_PIN.socialManifest,

      "SOCIAL_COMMITTED_MANIFEST_MISMATCH"

    );

    socialPass("COMMITTED_SOCIAL_MANIFEST");

    const baselines = {};

    for (const count of [14, 15, 16, 17, 18]) {

      baselines["tables" + count] = hash(

        JSON.stringify(

          actual.tables.slice(0, count)

        )

      );

    }

    pinnedSocialSource();

    ensure(

      await verifySocialMaintenance() ===

        maintenancePid,

      "SOCIAL_MAINTENANCE_PROCESS_CHANGED"

    );

    await client.query("ROLLBACK");

    console.log(

      "\n[SOCIAL PERSISTENT COMMIT REPORT]"

    );

    console.log(JSON.stringify({

      version: SOCIAL_COMMIT_VERSION,

      requestId: SOCIAL_COMMIT_PIN.requestId,

      manifestVersion: 5,

      tablesVerified: 18,

      journalSha256: journal.sha256,

      beforeDatabaseFingerprint:

        j.before.databaseFingerprint,

      databaseFingerprint:

        actual.databaseFingerprint,

      candidateRevision:

        "SOCIAL_RECONCILIATION",

      baselines,

      tableDigests:

        actual.tables,

      socialManifest:

        archive.manifestHash,

      records:

        Object.fromEntries(

          archive.tables.map(table => [

            table.name,

            table.records

          ])

        ),

      socialMismatches:

        comparison.mismatches,

      changedTables:

        scope.changed,

      protectedTables:

        scope.preserved,

      financialDataPreserved: true,

      inboxStableIdentityVerified: false,

      historicalFinancialEvidenceStatus:

        "INCOMPLETE",

      independentCommitVerified: true,

      synchronizationCommitted: true,

      jsonFilesModified: false,

      sourceStable: true,

      completeProcessVerification: false,

      financialCommitAllowed: false,

      baselineActivated: false,

      postCommitBackupVerified: false,

      postCommitRestoreVerified: false,

      productionCutover: false,

      status:

        "PASS_SOCIAL_PERSISTENT_COMMIT"

    }, null, 2));

  } finally {

    try {

      await client.query("ROLLBACK");

    } catch {}

    client.release(true);

  }

}



async function runSocialRehearsal(
  persistentCommit = false
) {

  if (persistentCommit) {

    ensure(

      process.argv[2] === "--delta-commit" &&

      process.argv[3] === SOCIAL_COMMIT_APPROVAL &&

      process.argv.length === 4,

      "EXPLICIT_SOCIAL_COMMIT_APPROVAL_REQUIRED"

    );

    console.log(
      "[SOCIAL MODE] APPROVED_PERSISTENT_COMMIT"
    );

  }

  const backup = require("./lsp-pg-backup");

  const registry = require(

    "./lsp-migration-baseline"

  );

  console.log(

    "[SOCIAL ATOMIC REHEARSAL " +

      SOCIAL_REHEARSAL_VERSION +

      "] START"

  );

  ensure(

    registry.ACTIVE_REVISION ===

      "WALLET_RECONCILIATION" &&

    registry.getBaseline(18) ===

      SOCIAL_REHEARSAL_BASELINE.databaseFingerprint &&

    backup.minimumManifest() === 5,

    "SOCIAL_BASELINE_NOT_APPROVED"

  );

  const maintenancePid =

    await verifySocialMaintenance();

  const source = pinnedSocialSource();

if (persistentCommit) {

  await verifySocialCommitBackups();

  ensure(

    await verifySocialMaintenance() ===
      maintenancePid,

    "SOCIAL_MAINTENANCE_PROCESS_CHANGED"

  );

}

const client = await db.getPool().connect();

  let transactionActive = false;

  let before;

  let trial;

  let report;

  try {

await client.query(

  persistentCommit

    ? "BEGIN ISOLATION LEVEL READ COMMITTED READ WRITE"

    : "BEGIN ISOLATION LEVEL REPEATABLE READ"

);

    transactionActive = true;

    await client.query(

      "SET LOCAL TIME ZONE 'UTC'"

    );

    await client.query(

      "SET LOCAL statement_timeout = '30s'"

    );

    await client.query(

      "SET LOCAL lock_timeout = '3s'"

    );

    await client.query(

      "SET LOCAL idle_in_transaction_session_timeout = '60s'"

    );

    await verifySocialDatabase(client);

    await acquireSocialRehearsalLocks(

      client,

      backup

    );

    before = await backup.fingerprint(

      client,

      5

    );

    ensure(

      before.databaseFingerprint ===

        SOCIAL_REHEARSAL_BASELINE.databaseFingerprint,

      "SOCIAL_PRE_REHEARSAL_BASELINE_MISMATCH"

    );

    socialPass("PINNED_18_TABLE_BASELINE");


    await verifySocialWriteGuards(client);

    await verifySocialAccountCoverage(

      client,

      source

    );

    await verifySocialAccountFields(client);

    await verifySocialTombstones(client);


    const archive = await verifyArchive(client);

    ensure(

      archive.manifestHash ===

        SOCIAL_REHEARSAL_BASELINE.socialManifestHash,

      "SOCIAL_ORIGINAL_MANIFEST_MISMATCH"

    );


    const comparisonDigest =

      await verifySocialAuditPlan(

        client,

        source,

        before,

        archive

      );


    const friendAdditions =

      await verifySocialFriendAdditions(

        client,

        source

      );


    const protectedBefore =

      await protectedSocialAccountHash(client);


      ensure(

  protectedBefore ===
    SOCIAL_COMMIT_PIN.protectedAccounts,

  "SOCIAL_PROTECTED_ACCOUNT_BASELINE_MISMATCH"

);

socialPass("PINNED_PROTECTED_ACCOUNT_BASELINE");

    /* ======================================
       APPLY TEMPORARY TRANSACTION CHANGES
    ====================================== */

    const friends = await rehearseSocialFriends(

      client,

      source

    );

    const posts = await rehearseSocialContent(

      client,

      source,

      "posts"

    );

    const inbox = await rehearseSocialContent(

      client,

      source,

      "inbox_items"

    );


    /* Exact five-group reconciliation */

    const comparison = await compareSource(

      client,

      source

    );

    ensure(

      comparison.mismatches === 0,

      "SOCIAL_TRIAL_RECONCILIATION_FAILED"

    );

    socialPass("EXACT_SOCIAL_SOURCE_RECONCILIATION");


    await verifySocialAccountFields(client);

    await verifySocialTombstones(client);


    const manifest =

      await rehearseSocialManifest(client);

      ensure(

  manifest.manifestHash ===
    SOCIAL_COMMIT_PIN.socialManifest,

  "SOCIAL_REHEARSED_MANIFEST_MISMATCH"

);

socialPass("EXACT_REHEARSED_SOCIAL_MANIFEST");



    const protectedAfter =

      await protectedSocialAccountHash(client);

    ensure(

      protectedBefore === protectedAfter,

      "PROTECTED_ACCOUNT_DATA_CHANGED"

    );

    socialPass("ACCOUNT_AUTH_AND_FINANCIAL_DATA_PRESERVED");


    trial = await backup.fingerprint(

      client,

      5

    );

    const scope = verifySocialChangeScope(

      before,

      trial

    );

    socialPass("WALLET_LEDGER_COUNTER_UNCHANGED");


    const trialBaselines = {};

    for (const count of [

      14, 15, 16, 17, 18

    ]) {

      trialBaselines["tables" + count] = hash(

        JSON.stringify(

          trial.tables.slice(0, count)

        )

      );

    }


    /* Check source and maintenance again */

    pinnedSocialSource();

    ensure(

      await verifySocialMaintenance() ===

        maintenancePid,

      "SOCIAL_MAINTENANCE_PROCESS_CHANGED"

    );


    report = {

  version: persistentCommit

  ? SOCIAL_COMMIT_VERSION

  : SOCIAL_REHEARSAL_VERSION,

mode: persistentCommit

  ? "APPROVED_PERSISTENT_COMMIT"

  : "REHEARSAL_ONLY",

      activeRevision:
        registry.ACTIVE_REVISION,

      manifestVersion: 5,

      tablesVerified: 18,

      sourceHashes: source.hashes,

      sourceProjectionHash:
        source.sourceHash,

      comparisonDigest,

      beforeDatabaseFingerprint:
        before.databaseFingerprint,

      trialDatabaseFingerprint:
        trial.databaseFingerprint,

      trialBaselines,

      originalSocialManifest:
        archive.manifestHash,

      trialSocialManifest:
        manifest.manifestHash,

      protectedAccountFingerprint:
        protectedBefore,

      friendAdditions,

      trialChanges: {

        friends,

        posts,

        inbox

      },

      trialSocialRecords:

        Object.fromEntries(

          manifest.tables.map(table => [

            table.name,

            table.records

          ])

        ),

      trialSocialMismatches:
        comparison.mismatches,

      changedTables:
        scope.changed,

      protectedTables:
        scope.preserved,

      financialDataPreserved: true,

      contentIdentityVerified: false

    };


    /* ======================================
       ALWAYS ROLLBACK
       NEVER COMMIT
    ====================================== */

 if (persistentCommit) {

  /* Exact position-change counts from rehearsal */

  const changes = report.trialChanges;

  ensure(

    changes.friends.accountsUpdated === 2 &&

    changes.friends.relationshipsUpdated === 2 &&

    changes.friends.edgesInserted === 2 &&

    changes.posts.removedPositions === 0 &&

    changes.posts.updatedPositions === 71 &&

    changes.posts.insertedPositions === 5 &&

    changes.inbox.removedPositions === 0 &&

    changes.inbox.updatedPositions === 119 &&

    changes.inbox.insertedPositions === 9,

    "SOCIAL_REHEARSAL_CHANGE_COUNT_MISMATCH"

  );

  socialPass("EXACT_APPROVED_SOCIAL_CHANGE_COUNTS");

  pinnedSocialSource();

  ensure(

    await verifySocialMaintenance() ===

      maintenancePid,

    "SOCIAL_MAINTENANCE_PROCESS_CHANGED"

  );

  /* Must be durable BEFORE COMMIT */

  writeSocialCommitJournal(

    before,

    trial,

    report

  );

  /* Last source check after durable journal */

  pinnedSocialSource();

  ensure(

    await verifySocialMaintenance() ===

      maintenancePid,

    "SOCIAL_MAINTENANCE_PROCESS_CHANGED"

  );

  await client.query("COMMIT");

  transactionActive = false;

  socialPass("SOCIAL_PERSISTENT_COMMIT_ACK");

} else {

  await client.query("ROLLBACK");

  transactionActive = false;

  socialPass(

    "SOCIAL_ATOMIC_REHEARSAL_ROLLED_BACK"

  );

}

  } finally {

    if (transactionActive) {

      try {

        await client.query("ROLLBACK");

      } catch {}

    }

    client.release(true);

  }

  if (persistentCommit) {

  await verifySocialCommitted();

  return;

}



  /* Independent database verification */

  const persistedFingerprint =

    await verifySocialRollback(

      backup,

      before

    );

  pinnedSocialSource();

  ensure(

    await verifySocialMaintenance() ===

      maintenancePid,

    "SOCIAL_MAINTENANCE_PROCESS_CHANGED"

  );


  console.log(

    "\n[SOCIAL ATOMIC REHEARSAL REPORT]"

  );

  console.log(JSON.stringify({

    ...report,

    persistedDatabaseFingerprint:
      persistedFingerprint,

    independentRollbackVerified: true,

    transactionRolledBack: true,

    synchronizationCommitted: false,

    persistentDatabaseRowsModified: false,

    jsonFilesModified: false,

    sourceStable: true,

    maintenanceEndpointVerified: true,

    completeProcessVerification: false,

    migrationPlanApproved: false,

    financialCommitAllowed: false,

    commitAllowed: false,

    productionCutover: false,

    status: "PASS_SOCIAL_ATOMIC_DELTA_REHEARSAL"

  }, null, 2));

}




async function run(mode) {

  if (mode === "--delta-commit") {

    return runSocialRehearsal(true);

  }

  if (mode === "--delta-verify") {

    return verifySocialCommitted();

  }

  if (mode === "--delta-rehearse") {

    return runSocialRehearsal();

  }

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

  "--delta-audit",

  "--delta-rehearse",

  "--delta-commit",

  "--delta-verify"

].includes(mode)) {

    console.log(

      "Usage: node lsp-social-migration.js " +

      "--audit | --import | --verify | --compare | --delta-audit | --delta-rehearse"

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