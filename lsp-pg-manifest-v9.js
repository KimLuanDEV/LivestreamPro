"use strict";

/* ==========================================
   MANIFEST V9 - CONTENT RUNTIME
========================================== */

const previous =
  require("./lsp-pg-manifest-v8");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21E.6";

const CURRENT_MANIFEST = 9;

const REQUIRED_TABLE_COUNT = 27;

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


function extendV8Tables(tables) {

  ensure(

    Array.isArray(tables) &&

    tables.length === 24 &&

    tables[23][0] ===
      "lsp_runtime.relationships",

    "INVALID_MANIFEST_V8"

  );

  const additions = [

    [
      "lsp_runtime.posts",
      'post_id COLLATE "C"'
    ],

    [
      "lsp_runtime.inbox_owners",
      'uid COLLATE "C"'
    ],

    [
      "lsp_runtime.inbox_items",
      'uid COLLATE "C", item_key'
    ]

  ];

  const complete = [
    ...tables,
    ...additions
  ];

  ensure(

    new Set(
      complete.map(row => row[0])
    ).size === REQUIRED_TABLE_COUNT,

    "INVALID_CONTENT_MANIFEST"

  );

  return Object.freeze(

    complete.map(row =>
      Object.freeze([...row])
    )

  );

}


function validManifestPair(version, count) {

  if (version === 9) {

    return count === 27;

  }

  return previous.validManifestPair(
    version,
    count
  );

}


/* ==========================================
   CONTENT INTEGRITY AUDIT
========================================== */

async function verifyContentIntegrity(client) {

  const result = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.posts
      ) AS posts,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.inbox_owners
      ) AS inbox_owners,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.inbox_items
      ) AS inbox_items,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.posts

        WHERE payload->>'id'
          IS DISTINCT FROM post_id

          OR payload->>'uid'
          IS DISTINCT FROM owner_uid

      ) AS post_identity_errors,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.posts p

        LEFT JOIN lsp_accounts.profiles a

          ON a.uid = p.owner_uid

        WHERE a.uid IS NULL

      ) AS missing_post_owners,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.inbox_owners i

        LEFT JOIN lsp_accounts.profiles a

          ON a.uid = i.uid

        WHERE a.uid IS NULL

      ) AS invalid_inbox_owners,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.inbox_items i

        LEFT JOIN lsp_runtime.inbox_owners o

          ON o.uid = i.uid

        WHERE o.uid IS NULL

      ) AS orphan_inbox_items

  `);

  const report = result.rows[0];

  const integrityErrors =

    report.post_identity_errors +

    report.missing_post_owners +

    report.invalid_inbox_owners +

    report.orphan_inbox_items;

  return Object.freeze({

    ...report,

    integrityErrors,

    valid: integrityErrors === 0

  });

}


async function assertContentIntegrity(client) {

  const result =
    await verifyContentIntegrity(client);

  ensure(

    result.valid,

    "CONTENT_RUNTIME_INTEGRITY_FAILED"

  );

  return result;

}


module.exports = Object.freeze({

  VERSION,

  CURRENT_MANIFEST,

  REQUIRED_TABLE_COUNT,

  extendV8Tables,

  validManifestPair,

  verifyContentIntegrity,

  assertContentIntegrity

});