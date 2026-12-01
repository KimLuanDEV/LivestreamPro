"use strict";

/* ==========================================
   LIVESTREAM PRO CONTENT READER
   V21E.6A
========================================== */

const db = require("./lsp-database");

const VERSION = "V21E.6A";

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

function validUid(uid) {

  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    uid.trim() === uid &&
    !/[\x00-\x1f\x7f]/.test(uid)
  );

}

function assertAuthority() {

  const authority =
    require("./lsp-wallet-authority").status();

  ensure(

    process.env.LSP_CONTENT_SQL_ENABLED
      === "true" &&

    Number(process.env.LSP_PG_REQUIRED_MANIFEST)
      >= 9 &&

    authority.sqlAuthoritative === true &&

    authority.cutoverReady === true,

    "CONTENT_SQL_AUTHORITY_DISABLED"

  );

}


/* ==========================================
   READ SOCIAL FEED CANDIDATES

   INTERNAL SERVER USE ONLY.
   Visibility must be checked before sending.
========================================== */

async function readPosts(limit = 200) {

  assertAuthority();

  ensure(

    Number.isSafeInteger(limit) &&
    limit >= 1 &&
    limit <= 200,

    "CONTENT_INVALID_LIMIT"

  );

  const result = await db.query(`

    SELECT

      p.post_id,

      p.owner_uid,

      p.payload,

      p.revision::text

    FROM lsp_runtime.posts p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.owner_uid

    WHERE p.deleted_at IS NULL

      AND COALESCE(
        c.authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb
      ) = 'false'::jsonb

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_accounts.closures x

        WHERE x.uid = p.owner_uid

      )

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(

          sha256(
            convert_to(p.owner_uid, 'UTF8')
          ),

          'hex'

        )

      )

    ORDER BY p.sort_key DESC

    LIMIT $1

  `, [limit]);

  assertAuthority();

  return result.rows.map(row => {

    ensure(

      row.payload?.id === row.post_id &&

      row.payload?.uid === row.owner_uid,

      "CONTENT_INVALID_POST"

    );

    const revision = Number(row.revision);

    ensure(

      Number.isSafeInteger(revision) &&
      revision >= 0,

      "CONTENT_INVALID_REVISION"

    );

    return {

      post: row.payload,

      revision

    };

  });

}


/* ==========================================
   READ ONE POST
========================================== */

async function readPost(postId) {

  assertAuthority();

  ensure(

    typeof postId === "string" &&
    postId.length >= 1 &&
    postId.length <= 128,

    "CONTENT_INVALID_POST_ID"

  );

  const result = await db.query(`

    SELECT

      p.payload,

      p.revision::text

    FROM lsp_runtime.posts p

    JOIN lsp_accounts.credentials c
      ON c.uid = p.owner_uid

    WHERE p.post_id = $1

      AND p.deleted_at IS NULL

      AND COALESCE(
        c.authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb

      ) = 'false'::jsonb

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_accounts.closures x

        WHERE x.uid = p.owner_uid

      )

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(

          sha256(
            convert_to(p.owner_uid, 'UTF8')
          ),

          'hex'

        )

      )

  `, [postId]);

  assertAuthority();

  if (!result.rowCount) return null;

  const row = result.rows[0];

  const revision = Number(row.revision);

  ensure(

    row.payload?.id === postId &&

    Number.isSafeInteger(revision) &&
    revision >= 0,

    "CONTENT_INVALID_POST"

  );

  return {

    post: row.payload,

    revision

  };

}


/* ==========================================
   VERIFIED OWN INBOX
========================================== */

async function readOwnInbox(
  uid,
  authVersion
) {

  assertAuthority();

  ensure(

    validUid(uid) &&

    typeof authVersion === "string" &&

    authVersion.length >= 1 &&

    authVersion.length <= 256,

    "INBOX_INVALID_IDENTITY"

  );

  const result = await db.query(`

    SELECT

      i.item_key::text,

      i.payload,

      i.revision::text

    FROM lsp_runtime.inbox_items i

    JOIN lsp_accounts.credentials c
      ON c.uid = i.uid

    WHERE i.uid = $1

      AND COALESCE(

        NULLIF(
          c.credential_data->>'authVersion',
          ''
        ),

        'legacy'

      ) = $2

      AND COALESCE(

        c.authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb

      ) = 'false'::jsonb

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_accounts.closures x

        WHERE x.uid = i.uid

      )

      AND NOT EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(

          sha256(
            convert_to(i.uid, 'UTF8')
          ),

          'hex'

        )

      )

    ORDER BY i.item_key DESC

  `, [uid, authVersion]);

  assertAuthority();

  return result.rows.map(row => ({

    itemKey: row.item_key,

    revision: row.revision,

    item: row.payload

  }));

}

/* ==========================================
   VERIFIED INCOMING MESSAGE READER
   V21E.6C.2C
========================================== */

async function readIncomingMessage({
  uid,
  authVersion,
  peer,
  msgId
}) {

  assertAuthority();

  ensure(
    validUid(uid) &&
    validUid(peer) &&
    uid !== peer &&
    typeof authVersion === "string" &&
    authVersion.length >= 1 &&
    authVersion.length <= 256 &&
    typeof msgId === "string" &&
    msgId.length >= 1 &&
    msgId.length <= 128,
    "INBOX_INVALID_MESSAGE_IDENTITY"
  );

  const result = await db.query(`
    SELECT
      i.item_key::text,
      i.revision::text,
      i.payload

    FROM lsp_runtime.inbox_items i

    JOIN lsp_accounts.credentials c
      ON c.uid = i.uid

    WHERE i.uid = $1

      AND i.payload->>'from' = $2

      AND i.payload->>'to' = $1

      AND i.payload->>'id' = $3

      AND COALESCE(
        NULLIF(
          c.credential_data->>'authVersion',
          ''
        ),
        'legacy'
      ) = $4

      AND COALESCE(
        c.authorization_data
          ->'profile'
          ->'accountBlocked',
        'false'::jsonb
      ) = 'false'::jsonb

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = i.uid
      )

      AND NOT EXISTS (
        SELECT 1
        FROM lsp_deletion_stage.tombstones t
        WHERE t.uid_hash = encode(
          sha256(convert_to(i.uid, 'UTF8')),
          'hex'
        )
      )

    LIMIT 2

  `, [
    uid,
    peer,
    msgId,
    authVersion
  ]);

  assertAuthority();

  ensure(
    result.rowCount <= 1,
    "INBOX_DUPLICATE_MESSAGE"
  );

  if (!result.rowCount) return null;

  const row = result.rows[0];

  return {
    itemKey: row.item_key,
    revision: row.revision,
    item: row.payload
  };

}



module.exports = Object.freeze({

  VERSION,

  readPosts,

  readPost,

  readOwnInbox,

  readIncomingMessage

});