/* ==========================================
   LIVESTREAM PRO CONTENT RUNTIME
   V21E.6A

   MANIFEST V9
   SOCIAL POSTS + INBOX
========================================== */

DO $guard$
BEGIN

  IF current_database() <> 'livestreampro' THEN

    RAISE EXCEPTION
      'UNSAFE_CONTENT_RUNTIME_TARGET';

  END IF;

END;
$guard$;


/* ==========================================
   PERSISTENT SOCIAL POSTS
========================================== */

CREATE TABLE lsp_runtime.posts (

  post_id text COLLATE "C" PRIMARY KEY,

  owner_uid text COLLATE "C" NOT NULL
    REFERENCES lsp_accounts.profiles(uid)
    ON DELETE RESTRICT,

  sort_key bigint NOT NULL UNIQUE,

  payload jsonb NOT NULL,

  revision bigint NOT NULL DEFAULT 0,

  deleted_at timestamptz DEFAULT NULL,

  CHECK (
    char_length(post_id) BETWEEN 1 AND 128
  ),

  CHECK (
    revision BETWEEN 0 AND 9007199254740991
  ),

  CHECK (
    jsonb_typeof(payload) = 'object'
  ),

  CHECK (
    (
      jsonb_typeof(payload->'id') = 'string'
      AND payload->>'id' = post_id
    ) IS TRUE
  ),

  CHECK (
    (
      jsonb_typeof(payload->'uid') = 'string'
      AND payload->>'uid' = owner_uid
    ) IS TRUE
  )

);


CREATE INDEX runtime_posts_owner_idx

ON lsp_runtime.posts (
  owner_uid,
  sort_key DESC
);


CREATE INDEX runtime_posts_feed_idx

ON lsp_runtime.posts (
  sort_key DESC
)

WHERE deleted_at IS NULL;


/* ==========================================
   PERSISTENT INBOX OWNERS
========================================== */

CREATE TABLE lsp_runtime.inbox_owners (

  uid text COLLATE "C" PRIMARY KEY

    REFERENCES lsp_accounts.profiles(uid)

    ON DELETE RESTRICT,

  revision bigint NOT NULL DEFAULT 0,

  CHECK (
    revision BETWEEN 0 AND 9007199254740991
  )

);


/* ==========================================
   PERSISTENT INBOX ITEMS
========================================== */

CREATE TABLE lsp_runtime.inbox_items (

  uid text COLLATE "C" NOT NULL

    REFERENCES lsp_runtime.inbox_owners(uid)

    ON DELETE RESTRICT,

  item_key bigint NOT NULL,

  payload jsonb NOT NULL,

  revision bigint NOT NULL DEFAULT 0,

  PRIMARY KEY (
    uid,
    item_key
  ),

  CHECK (
    jsonb_typeof(payload) = 'object'
  ),

  CHECK (
    revision BETWEEN 0 AND 9007199254740991
  )

);


/* ==========================================
   PRIVATE TABLE ACCESS
========================================== */

REVOKE ALL ON TABLE

  lsp_runtime.posts,

  lsp_runtime.inbox_owners,

  lsp_runtime.inbox_items

FROM PUBLIC;


/* ==========================================
   IMPORT HISTORICAL SOCIAL POSTS

   Preserve original payload and order.
========================================== */

INSERT INTO lsp_runtime.posts (

  post_id,

  owner_uid,

  sort_key,

  payload

)

SELECT

  payload->>'id',

  payload->>'uid',

  -position::bigint,

  payload

FROM lsp_social_stage.posts

ORDER BY position;


/* ==========================================
   IMPORT INBOX OWNERS
========================================== */

INSERT INTO lsp_runtime.inbox_owners (
  uid
)

SELECT uid

FROM lsp_social_stage.inbox_owners;


/* ==========================================
   IMPORT INBOX ITEMS
========================================== */

INSERT INTO lsp_runtime.inbox_items (

  uid,

  item_key,

  payload

)

SELECT

  uid,

  -position::bigint,

  payload

FROM lsp_social_stage.inbox_items

ORDER BY
  uid COLLATE "C",
  position;