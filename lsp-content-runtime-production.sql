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


  /* ==========================================
   CONTENT TRANSACTION WRITERS
   V21E.6B
========================================== */

SET LOCAL createrole_self_grant = '';

CREATE ROLE lsp_content_writer_v1
  NOLOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;

GRANT USAGE ON SCHEMA lsp_runtime
TO lsp_content_writer_v1;


/* ==========================================
   POST TRANSACTION WRITER

   Internal server use only.
   Never accept a replacement payload
   directly from an untrusted client.
========================================== */

CREATE FUNCTION lsp_runtime.write_post_v1(

  p_actor text,
  p_auth_version text,
  p_action text,
  p_post_id text,
  p_expected_revision bigint,
  p_payload jsonb

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_owner text;
  v_uid text;
  v_role text;
  v_owner_role text;
  v_version text;
  v_sort_key bigint;

  v_post lsp_runtime.posts%ROWTYPE;

BEGIN

  IF current_database() <> 'livestreampro' THEN
    RAISE EXCEPTION 'CONTENT_UNSAFE_DATABASE';
  END IF;

  IF p_actor IS NULL
     OR p_auth_version IS NULL
     OR p_post_id IS NULL
     OR char_length(p_post_id) NOT BETWEEN 1 AND 128
     OR p_action IS NULL
     OR p_action NOT IN (
       'create',
       'edit',
       'interact',
       'delete'
     )
  THEN
    RAISE EXCEPTION 'CONTENT_INVALID_REQUEST';
  END IF;


  /* Determine immutable post ownership */

  IF p_action = 'create' THEN

    v_owner := p_actor;

  ELSE

    SELECT owner_uid
    INTO v_owner

    FROM lsp_runtime.posts

    WHERE post_id = p_post_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'CONTENT_POST_NOT_FOUND';
    END IF;

  END IF;


  /* Coordinate with auth and account lifecycle */

  FOR v_uid IN

    SELECT DISTINCT uid COLLATE "C"
    FROM unnest(ARRAY[p_actor, v_owner]) t(uid)
    ORDER BY uid COLLATE "C"

  LOOP

    PERFORM pg_advisory_xact_lock(

      hashtextextended(
        'lsp-account-lifecycle:' || v_uid,
        0
      )

    );

  END LOOP;


  /* Reject unavailable accounts */

  IF EXISTS (

    SELECT 1

    FROM unnest(
      ARRAY[p_actor, v_owner]
    ) AS a(uid)

    LEFT JOIN lsp_accounts.credentials c
      ON c.uid = a.uid

    WHERE c.uid IS NULL

      OR COALESCE(
        c.authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb

      ) IS DISTINCT FROM 'false'::jsonb

      OR EXISTS (

        SELECT 1
        FROM lsp_accounts.closures x
        WHERE x.uid = a.uid

      )

      OR EXISTS (

        SELECT 1
        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(
          sha256(convert_to(a.uid, 'UTF8')),
          'hex'
        )

      )

  ) THEN

    RAISE EXCEPTION 'CONTENT_ACCOUNT_UNAVAILABLE';

  END IF;


  SELECT

    COALESCE(
      NULLIF(credential_data->>'authVersion', ''),
      'legacy'
    ),

    authorization_data->'account'->>'role'

  INTO v_version, v_role

  FROM lsp_accounts.credentials

  WHERE uid = p_actor;


  IF v_version IS DISTINCT FROM p_auth_version THEN
    RAISE EXCEPTION 'CONTENT_AUTH_VERSION_CHANGED';
  END IF;


  SELECT authorization_data->'account'->>'role'

  INTO v_owner_role

  FROM lsp_accounts.credentials

  WHERE uid = v_owner;


  /* ======================================
     CREATE POST
  ====================================== */

  IF p_action = 'create' THEN

    IF p_expected_revision IS NOT NULL

       OR jsonb_typeof(p_payload)
          IS DISTINCT FROM 'object'

       OR p_payload->>'id'
          IS DISTINCT FROM p_post_id

       OR p_payload->>'uid'
          IS DISTINCT FROM p_actor

       OR p_payload->'likes'
          IS DISTINCT FROM '[]'::jsonb

       OR p_payload->'comments'
          IS DISTINCT FROM '[]'::jsonb

       OR p_payload ? 'gifts'

    THEN

      RAISE EXCEPTION 'CONTENT_INVALID_NEW_POST';

    END IF;


    /* Serialize new post sort keys */

    PERFORM pg_advisory_xact_lock(

      hashtextextended(
        'lsp-content-post-sort',
        0
      )

    );


    SELECT *
    INTO v_post

    FROM lsp_runtime.posts

    WHERE post_id = p_post_id;

    IF FOUND THEN

      IF v_post.owner_uid = p_actor
         AND v_post.payload = p_payload
         AND v_post.deleted_at IS NULL
      THEN

        RETURN jsonb_build_object(
          'ok', true,
          'postId', p_post_id,
          'revision', v_post.revision::text,
          'replayed', true
        );

      END IF;

      RAISE EXCEPTION 'CONTENT_POST_ID_CONFLICT';

    END IF;


    SELECT COALESCE(MAX(sort_key), 0) + 1

    INTO v_sort_key

    FROM lsp_runtime.posts;


    INSERT INTO lsp_runtime.posts (

      post_id,
      owner_uid,
      sort_key,
      payload

    )

    VALUES (

      p_post_id,
      p_actor,
      v_sort_key,
      p_payload

    );

    RETURN jsonb_build_object(
      'ok', true,
      'postId', p_post_id,
      'revision', '0',
      'replayed', false
    );

  END IF;


  /* ======================================
     EXISTING POST REVISION CAS
  ====================================== */

  SELECT *
  INTO v_post

  FROM lsp_runtime.posts

  WHERE post_id = p_post_id

  FOR UPDATE;


  IF NOT FOUND OR v_post.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'CONTENT_POST_NOT_FOUND';
  END IF;


  IF v_post.revision
     IS DISTINCT FROM p_expected_revision
  THEN

    RAISE EXCEPTION 'CONTENT_REVISION_CONFLICT';

  END IF;


  /* ======================================
     DELETE POST
  ====================================== */

  IF p_action = 'delete' THEN

    IF p_actor <> v_owner
       AND v_role IS DISTINCT FROM 'admin'
    THEN

      RAISE EXCEPTION 'CONTENT_PERMISSION_DENIED';

    END IF;

    IF p_payload IS NOT NULL THEN
      RAISE EXCEPTION 'CONTENT_INVALID_DELETE';
    END IF;

    UPDATE lsp_runtime.posts

    SET

      deleted_at = clock_timestamp(),

      revision = revision + 1

    WHERE post_id = p_post_id

    RETURNING * INTO v_post;

    RETURN jsonb_build_object(
      'ok', true,
      'postId', p_post_id,
      'revision', v_post.revision::text,
      'deleted', true
    );

  END IF;


  /* Validate replacement identity */

  IF jsonb_typeof(p_payload)
       IS DISTINCT FROM 'object'

     OR p_payload->>'id'
       IS DISTINCT FROM p_post_id

     OR p_payload->>'uid'
       IS DISTINCT FROM v_owner

  THEN

    RAISE EXCEPTION 'CONTENT_INVALID_POST_PAYLOAD';

  END IF;


  /* ======================================
     EDIT POST

     Only editable display fields.
     Gifts and interaction history protected.
  ====================================== */

  IF p_action = 'edit' THEN

    IF p_actor <> v_owner THEN
      RAISE EXCEPTION 'CONTENT_PERMISSION_DENIED';
    END IF;

    IF (

      p_payload - ARRAY[
        'text',
        'images',
        'image',
        'video',
        'edited'
      ]

    ) IS DISTINCT FROM (

      v_post.payload - ARRAY[
        'text',
        'images',
        'image',
        'video',
        'edited'
      ]

    ) THEN

      RAISE EXCEPTION 'CONTENT_PROTECTED_FIELDS';

    END IF;


  /* ======================================
     LIKE / COMMENT / REPLY

     Only interaction fields may change.
  ====================================== */

  ELSIF p_action = 'interact' THEN

    IF p_actor <> v_owner

       AND v_role IS DISTINCT FROM 'admin'

       AND v_owner_role IS DISTINCT FROM 'admin'

       AND NOT EXISTS (

         SELECT 1

         FROM lsp_runtime.relationships a

         CROSS JOIN lsp_runtime.relationships b

         WHERE a.uid = p_actor

           AND b.uid = v_owner

           AND NOT (
             v_owner = ANY(a.blocked_users)
           )

           AND NOT (
             p_actor = ANY(b.blocked_users)
           )

           AND (

             (

               v_owner = ANY(a.friends)

               AND p_actor = ANY(b.friends)

             )

             OR p_actor = ANY(
               b.incoming_requests
             )

           )

       )

    THEN

      RAISE EXCEPTION 'CONTENT_PERMISSION_DENIED';

    END IF;


    IF (

      p_payload - ARRAY[
        'likes',
        'comments'
      ]

    ) IS DISTINCT FROM (

      v_post.payload - ARRAY[
        'likes',
        'comments'
      ]

    ) THEN

      RAISE EXCEPTION 'CONTENT_PROTECTED_FIELDS';

    END IF;


    IF jsonb_typeof(p_payload->'likes')
         IS DISTINCT FROM 'array'

       OR jsonb_typeof(p_payload->'comments')
         IS DISTINCT FROM 'array'

    THEN

      RAISE EXCEPTION 'CONTENT_INVALID_INTERACTIONS';

    END IF;

  END IF;


  /* Persist only actual changes */

  IF v_post.payload IS DISTINCT FROM p_payload THEN

    UPDATE lsp_runtime.posts

    SET

      payload = p_payload,

      revision = revision + 1

    WHERE post_id = p_post_id

    RETURNING * INTO v_post;

  END IF;


  RETURN jsonb_build_object(

    'ok', true,

    'postId', p_post_id,

    'revision', v_post.revision::text

  );

END;

$function$;


REVOKE ALL ON FUNCTION

  lsp_runtime.write_post_v1(
    text,text,text,text,bigint,jsonb
  )

FROM PUBLIC;


GRANT EXECUTE ON FUNCTION

  lsp_runtime.write_post_v1(
    text,text,text,text,bigint,jsonb
  )

TO lsp_content_writer_v1;


/* ==========================================
   INBOX REQUEST DEDUPLICATION

   Existing historical items retain NULL.
========================================== */

ALTER TABLE lsp_runtime.inbox_items

ADD COLUMN request_id text COLLATE "C",

ADD CONSTRAINT inbox_runtime_request_unique

  UNIQUE (uid, request_id),

ADD CONSTRAINT inbox_runtime_request_valid

  CHECK (

    request_id IS NULL

    OR char_length(request_id) BETWEEN 1 AND 128

  );


/* ==========================================
   INBOX TRANSACTION WRITER

   append / update_flags / delete
========================================== */

CREATE FUNCTION lsp_runtime.write_inbox_item_v1(

  p_actor text,
  p_auth_version text,
  p_owner text,
  p_action text,
  p_item_key bigint,
  p_expected_revision bigint,
  p_request_id text,
  p_payload jsonb

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_uid text;
  v_version text;
  v_next_key bigint;

  v_item lsp_runtime.inbox_items%ROWTYPE;

BEGIN

  IF current_database() <> 'livestreampro' THEN
    RAISE EXCEPTION 'INBOX_UNSAFE_DATABASE';
  END IF;

  IF p_actor IS NULL
     OR p_owner IS NULL
     OR p_auth_version IS NULL
     OR p_action IS NULL
     OR p_action NOT IN (
       'append',
       'update_flags',
       'delete'
     )
  THEN

    RAISE EXCEPTION 'INBOX_INVALID_REQUEST';

  END IF;


  /* Only owner may modify existing inbox items */

  IF p_action <> 'append'
     AND p_actor <> p_owner
  THEN

    RAISE EXCEPTION 'INBOX_PERMISSION_DENIED';

  END IF;


  /* Coordinate with account lifecycle */

  FOR v_uid IN

    SELECT DISTINCT uid COLLATE "C"

    FROM unnest(
      ARRAY[p_actor, p_owner]
    ) t(uid)

    ORDER BY uid COLLATE "C"

  LOOP

    PERFORM pg_advisory_xact_lock(

      hashtextextended(
        'lsp-account-lifecycle:' || v_uid,
        0
      )

    );

  END LOOP;


  IF EXISTS (

    SELECT 1

    FROM unnest(
      ARRAY[p_actor, p_owner]
    ) a(uid)

    LEFT JOIN lsp_accounts.credentials c
      ON c.uid = a.uid

    WHERE c.uid IS NULL

      OR COALESCE(

        c.authorization_data
          ->'profile'
          ->'accountBlocked',

        'false'::jsonb

      ) IS DISTINCT FROM 'false'::jsonb

      OR EXISTS (

        SELECT 1

        FROM lsp_accounts.closures x

        WHERE x.uid = a.uid

      )

      OR EXISTS (

        SELECT 1

        FROM lsp_deletion_stage.tombstones t

        WHERE t.uid_hash = encode(
          sha256(convert_to(a.uid, 'UTF8')),
          'hex'
        )

      )

  ) THEN

    RAISE EXCEPTION 'INBOX_ACCOUNT_UNAVAILABLE';

  END IF;


  SELECT COALESCE(

    NULLIF(credential_data->>'authVersion', ''),

    'legacy'

  )

  INTO v_version

  FROM lsp_accounts.credentials

  WHERE uid = p_actor;


  IF v_version IS DISTINCT FROM p_auth_version THEN

    RAISE EXCEPTION 'INBOX_AUTH_VERSION_CHANGED';

  END IF;


  /* ======================================
     INITIALIZE OWNER ON FIRST MESSAGE
  ====================================== */

  IF p_action = 'append' THEN

    INSERT INTO lsp_runtime.inbox_owners(uid)

    VALUES (p_owner)

    ON CONFLICT (uid) DO NOTHING;

  END IF;


  /* Serialize operations for this inbox */

  SELECT revision + 1

  INTO v_next_key

  FROM lsp_runtime.inbox_owners

  WHERE uid = p_owner

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'INBOX_OWNER_NOT_FOUND';

  END IF;


  /* ======================================
     APPEND MESSAGE OR NOTIFICATION
  ====================================== */

  IF p_action = 'append' THEN

    IF p_item_key IS NOT NULL

       OR p_expected_revision IS NOT NULL

       OR p_request_id IS NULL

       OR char_length(p_request_id)
            NOT BETWEEN 1 AND 128

       OR jsonb_typeof(p_payload)
            IS DISTINCT FROM 'object'

    THEN

      RAISE EXCEPTION 'INBOX_INVALID_NEW_ITEM';

    END IF;


    /* Repeated request must not duplicate item */

    SELECT *
    INTO v_item

    FROM lsp_runtime.inbox_items

    WHERE uid = p_owner

      AND request_id = p_request_id;


    IF FOUND THEN

      IF v_item.payload IS DISTINCT FROM p_payload THEN

        RAISE EXCEPTION 'INBOX_REQUEST_CONFLICT';

      END IF;

      RETURN jsonb_build_object(

        'ok', true,

        'itemKey', v_item.item_key::text,

        'revision', v_item.revision::text,

        'replayed', true

      );

    END IF;


    INSERT INTO lsp_runtime.inbox_items (

      uid,

      item_key,

      request_id,

      payload

    )

    VALUES (

      p_owner,

      v_next_key,

      p_request_id,

      p_payload

    );


    UPDATE lsp_runtime.inbox_owners

    SET revision = v_next_key

    WHERE uid = p_owner;


    RETURN jsonb_build_object(

      'ok', true,

      'itemKey', v_next_key::text,

      'revision', '0',

      'replayed', false

    );

  END IF;


  /* ======================================
     EXISTING ITEM
  ====================================== */

  IF p_request_id IS NOT NULL THEN
    RAISE EXCEPTION 'INBOX_INVALID_REQUEST';
  END IF;


  SELECT *
  INTO v_item

  FROM lsp_runtime.inbox_items

  WHERE uid = p_owner

    AND item_key = p_item_key

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'INBOX_ITEM_NOT_FOUND';

  END IF;


  IF v_item.revision
     IS DISTINCT FROM p_expected_revision
  THEN

    RAISE EXCEPTION 'INBOX_REVISION_CONFLICT';

  END IF;


  /* ======================================
     DELETE ITEM
  ====================================== */

  IF p_action = 'delete' THEN

    IF p_payload IS NOT NULL THEN
      RAISE EXCEPTION 'INBOX_INVALID_DELETE';
    END IF;

    DELETE FROM lsp_runtime.inbox_items

    WHERE uid = p_owner

      AND item_key = p_item_key;


    UPDATE lsp_runtime.inbox_owners

    SET revision = v_next_key

    WHERE uid = p_owner;


    RETURN jsonb_build_object(

      'ok', true,

      'itemKey', p_item_key::text,

      'deleted', true

    );

  END IF;


  /* ======================================
     UPDATE DELIVERY / READ FLAGS

     Protect message content and ownership.
  ====================================== */

  IF jsonb_typeof(p_payload)
       IS DISTINCT FROM 'object'

     OR (

       p_payload - ARRAY[
         'seen',
         'read',
         'delivered'
       ]

     ) IS DISTINCT FROM (

       v_item.payload - ARRAY[
         'seen',
         'read',
         'delivered'
       ]

     )

  THEN

    RAISE EXCEPTION 'INBOX_PROTECTED_FIELDS';

  END IF;


  IF EXISTS (

    SELECT 1

    FROM jsonb_each(p_payload) AS e(key, value)

    WHERE e.key IN (
      'seen',
      'read',
      'delivered'
    )

    AND jsonb_typeof(e.value) <> 'boolean'

  ) THEN

    RAISE EXCEPTION 'INBOX_INVALID_FLAGS';

  END IF;


  IF v_item.payload IS DISTINCT FROM p_payload THEN

    UPDATE lsp_runtime.inbox_items

    SET

      payload = p_payload,

      revision = revision + 1

    WHERE uid = p_owner

      AND item_key = p_item_key

    RETURNING * INTO v_item;


    UPDATE lsp_runtime.inbox_owners

    SET revision = v_next_key

    WHERE uid = p_owner;

  END IF;


  RETURN jsonb_build_object(

    'ok', true,

    'itemKey', p_item_key::text,

    'revision', v_item.revision::text

  );

END;

$function$;


REVOKE ALL ON FUNCTION

  lsp_runtime.write_inbox_item_v1(
    text,text,text,text,bigint,bigint,text,jsonb
  )

FROM PUBLIC;


GRANT EXECUTE ON FUNCTION

  lsp_runtime.write_inbox_item_v1(
    text,text,text,text,bigint,bigint,text,jsonb
  )

TO lsp_content_writer_v1;


REVOKE ALL ON TABLE

  lsp_runtime.posts,

  lsp_runtime.inbox_owners,

  lsp_runtime.inbox_items

FROM lsp_content_writer_v1;

