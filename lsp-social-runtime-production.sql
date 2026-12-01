/* ==========================================
   LIVESTREAM PRO SOCIAL RUNTIME
   V21E.1 - RELATIONSHIP ENGINE

   ISOLATED RECOVERY DATABASE ONLY
========================================== */

DO $guard$
BEGIN
  IF current_database() <> 'livestreampro'
  THEN
    RAISE EXCEPTION 'UNSAFE_SOCIAL_RUNTIME_TARGET';
  END IF;
END;
$guard$;

/* ==========================================
   RESTRICTED SOCIAL RUNTIME WRITER
========================================== */

/* ==========================================
   SOCIAL WRITER ROLE PROTECTION
   POSTGRESQL 18 COMPATIBILITY
========================================== */

SET LOCAL createrole_self_grant = '';

CREATE ROLE lsp_social_writer_v1
  NOLOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;

GRANT USAGE ON SCHEMA lsp_runtime
TO lsp_social_writer_v1;



CREATE TABLE lsp_runtime.relationships (

  uid text COLLATE "C" PRIMARY KEY
    REFERENCES lsp_accounts.profiles(uid)
    ON DELETE RESTRICT,

  friends text[] NOT NULL DEFAULT '{}',

  incoming_requests text[] NOT NULL DEFAULT '{}',

  blocked_users text[] NOT NULL DEFAULT '{}',

  revision bigint NOT NULL DEFAULT 0,

  CHECK (revision BETWEEN 0 AND 9007199254740991),

  CHECK (NOT (uid = ANY(friends))),

  CHECK (NOT (uid = ANY(incoming_requests))),

  CHECK (NOT (uid = ANY(blocked_users))),

  CHECK (array_position(friends, NULL) IS NULL),

  CHECK (array_position(incoming_requests, NULL) IS NULL),

  CHECK (array_position(blocked_users, NULL) IS NULL)

);

REVOKE ALL ON TABLE
  lsp_runtime.relationships
FROM PUBLIC;


/* ==========================================
   IMPORT RELATIONSHIPS FROM STAGING

   Never modify historical staging data.
========================================== */

INSERT INTO lsp_runtime.relationships (
  uid,
  friends,
  incoming_requests,
  blocked_users
)

SELECT
  r.uid,

  ARRAY(
    SELECT e.target_uid
    FROM lsp_social_stage.edges e
    WHERE e.owner_uid = r.uid
      AND e.kind = 'friends'
    ORDER BY e.position
  ),

  ARRAY(
    SELECT e.target_uid
    FROM lsp_social_stage.edges e
    WHERE e.owner_uid = r.uid
      AND e.kind = 'friendRequests'
    ORDER BY e.position
  ),

  ARRAY(
    SELECT e.target_uid
    FROM lsp_social_stage.edges e
    WHERE e.owner_uid = r.uid
      AND e.kind = 'blockedUsers'
    ORDER BY e.position
  )

FROM lsp_social_stage.relationships r;


/* ==========================================
   ATOMIC RELATIONSHIP MUTATION
========================================== */

CREATE FUNCTION lsp_runtime.mutate_relationship_v1(
  p_actor text,
  p_target text,
  p_action text,
  p_expected_version text
)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  a lsp_runtime.relationships%ROWTYPE;
  b lsp_runtime.relationships%ROWTYPE;

  old_a lsp_runtime.relationships%ROWTYPE;
  old_b lsp_runtime.relationships%ROWTYPE;

  v_uid text;
  v_version text;
  v_status text;

  v_actor_blocked boolean;
  v_target_blocked boolean;

BEGIN

IF current_database() <> 'livestreampro'
THEN
  RAISE EXCEPTION 'SOCIAL_UNSAFE_DATABASE';
END IF;

  IF p_actor IS NULL
     OR p_target IS NULL
     OR p_actor = p_target
     OR char_length(p_actor) NOT BETWEEN 1 AND 128
     OR char_length(p_target) NOT BETWEEN 1 AND 128
     OR p_expected_version IS NULL
     OR p_action IS NULL
     OR p_action NOT IN (
       'request',
       'accept',
       'reject',
       'cancel',
       'remove',
       'block',
       'unblock'
     )
  THEN
    RAISE EXCEPTION 'SOCIAL_INVALID_REQUEST';
  END IF;


  /* Deterministic lifecycle lock order */

  FOR v_uid IN

    SELECT uid
    FROM unnest(ARRAY[p_actor, p_target]) AS t(uid)
    ORDER BY uid COLLATE "C"

  LOOP

    PERFORM pg_advisory_xact_lock(
      hashtextextended(
        'lsp-account-lifecycle:' || v_uid,
        0
      )
    );

  END LOOP;


  /* Deny permanently closed accounts */

  IF EXISTS (
    SELECT 1
    FROM lsp_accounts.closures
    WHERE uid IN (p_actor, p_target)
  )
  OR EXISTS (
    SELECT 1
    FROM lsp_deletion_stage.tombstones
    WHERE uid_hash IN (
      encode(sha256(convert_to(p_actor, 'UTF8')), 'hex'),
      encode(sha256(convert_to(p_target, 'UTF8')), 'hex')
    )
  )
  THEN
    RAISE EXCEPTION 'SOCIAL_ACCOUNT_UNAVAILABLE';
  END IF;


  /* Check authoritative actor identity */

  SELECT

    COALESCE(
      NULLIF(credential_data->>'authVersion', ''),
      'legacy'
    ),

    COALESCE(
      authorization_data->'profile'->'accountBlocked',
      'false'::jsonb
    ) IS DISTINCT FROM 'false'::jsonb

  INTO v_version, v_actor_blocked

  FROM lsp_accounts.credentials
  WHERE uid = p_actor
  FOR UPDATE;

  IF NOT FOUND
     OR v_actor_blocked
     OR v_version IS DISTINCT FROM p_expected_version
  THEN
    RAISE EXCEPTION 'SOCIAL_AUTH_REQUIRED';
  END IF;


  SELECT

    COALESCE(
      authorization_data->'profile'->'accountBlocked',
      'false'::jsonb
    ) IS DISTINCT FROM 'false'::jsonb

  INTO v_target_blocked

  FROM lsp_accounts.credentials
  WHERE uid = p_target
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SOCIAL_TARGET_NOT_FOUND';
  END IF;


  /* Load both relationship records */

  SELECT * INTO a
  FROM lsp_runtime.relationships
  WHERE uid = p_actor
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SOCIAL_ACTOR_RECORD_MISSING';
  END IF;

  SELECT * INTO b
  FROM lsp_runtime.relationships
  WHERE uid = p_target
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SOCIAL_TARGET_RECORD_MISSING';
  END IF;

  old_a := a;
  old_b := b;


  /* Protect friend creation when blocked */

  IF p_action IN ('request', 'accept')
     AND (
       v_target_blocked
       OR p_target = ANY(a.blocked_users)
       OR p_actor = ANY(b.blocked_users)
     )
  THEN
    RAISE EXCEPTION 'SOCIAL_RELATIONSHIP_BLOCKED';
  END IF;


  /* ======================================
     FRIEND REQUEST / FOLLOW
  ====================================== */

  IF p_action = 'request' THEN

    IF p_target = ANY(a.friends)
       AND p_actor = ANY(b.friends)
    THEN

      v_status := 'friends';

    ELSE

      IF NOT (p_actor = ANY(b.incoming_requests)) THEN

        b.incoming_requests :=
          array_append(b.incoming_requests, p_actor);

      END IF;

      v_status := 'pending';

    END IF;


  /* ======================================
     ACCEPT FRIEND REQUEST
  ====================================== */

  ELSIF p_action = 'accept' THEN

    IF NOT (p_target = ANY(a.incoming_requests))
       AND NOT (
         p_target = ANY(a.friends)
         AND p_actor = ANY(b.friends)
       )
    THEN
      RAISE EXCEPTION 'SOCIAL_REQUEST_NOT_FOUND';
    END IF;

    IF NOT (p_target = ANY(a.friends)) THEN
      a.friends := array_append(a.friends, p_target);
    END IF;

    IF NOT (p_actor = ANY(b.friends)) THEN
      b.friends := array_append(b.friends, p_actor);
    END IF;

    a.incoming_requests :=
      array_remove(a.incoming_requests, p_target);

    b.incoming_requests :=
      array_remove(b.incoming_requests, p_actor);

    v_status := 'friends';


  /* ======================================
     REJECT INCOMING REQUEST
  ====================================== */

  ELSIF p_action = 'reject' THEN

    a.incoming_requests :=
      array_remove(a.incoming_requests, p_target);

    v_status := 'rejected';


  /* ======================================
     CANCEL OUTGOING REQUEST / UNFOLLOW
  ====================================== */

  ELSIF p_action = 'cancel' THEN

    b.incoming_requests :=
      array_remove(b.incoming_requests, p_actor);

    v_status := 'cancelled';


  /* ======================================
     REMOVE FRIENDSHIP
  ====================================== */

  ELSIF p_action = 'remove' THEN

    a.friends :=
      array_remove(a.friends, p_target);

    b.friends :=
      array_remove(b.friends, p_actor);

    v_status := 'removed';


  /* ======================================
     BLOCK USER
  ====================================== */

  ELSIF p_action = 'block' THEN

    IF NOT (p_target = ANY(a.blocked_users)) THEN

      a.blocked_users :=
        array_append(a.blocked_users, p_target);

    END IF;

    a.friends :=
      array_remove(a.friends, p_target);

    b.friends :=
      array_remove(b.friends, p_actor);

    a.incoming_requests :=
      array_remove(a.incoming_requests, p_target);

    b.incoming_requests :=
      array_remove(b.incoming_requests, p_actor);

    v_status := 'blocked';


  /* ======================================
     UNBLOCK USER

     Never restore old friendship automatically.
  ====================================== */

  ELSIF p_action = 'unblock' THEN

    a.blocked_users :=
      array_remove(a.blocked_users, p_target);

    v_status := 'unblocked';

  END IF;


  /* Only persist actual changes */

  IF a IS DISTINCT FROM old_a THEN

    UPDATE lsp_runtime.relationships
    SET
      friends = a.friends,
      incoming_requests = a.incoming_requests,
      blocked_users = a.blocked_users,
      revision = revision + 1

    WHERE uid = p_actor

    RETURNING * INTO a;

  END IF;

  IF b IS DISTINCT FROM old_b THEN

    UPDATE lsp_runtime.relationships
    SET
      friends = b.friends,
      incoming_requests = b.incoming_requests,
      blocked_users = b.blocked_users,
      revision = revision + 1

    WHERE uid = p_target

    RETURNING * INTO b;

  END IF;


  RETURN jsonb_build_object(

    'ok', true,

    'actorUid', p_actor,

    'targetUid', p_target,

    'status', v_status,

    'changed',
      a IS DISTINCT FROM old_a
      OR b IS DISTINCT FROM old_b,

    'actorRevision', a.revision,

    'targetRevision', b.revision

  );

END;

$function$;


REVOKE ALL ON FUNCTION
  lsp_runtime.mutate_relationship_v1(
    text, text, text, text
  )
FROM PUBLIC;


GRANT EXECUTE ON FUNCTION
  lsp_runtime.mutate_relationship_v1(
    text, text, text, text
  )
TO lsp_social_writer_v1;

REVOKE ALL ON TABLE
  lsp_runtime.relationships
FROM lsp_social_writer_v1;


/* ==========================================
   AUTOMATIC ACCOUNT RELATIONSHIP CREATION
   V21E.3
========================================== */

CREATE FUNCTION
  lsp_runtime.initialize_relationship_v1()

RETURNS trigger

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

BEGIN

  INSERT INTO lsp_runtime.relationships (
    uid
  )
  VALUES (
    NEW.uid
  );

  RETURN NEW;

END;

$function$;


REVOKE ALL ON FUNCTION
  lsp_runtime.initialize_relationship_v1()
FROM PUBLIC;


CREATE TRIGGER account_relationship_init

AFTER INSERT

ON lsp_accounts.profiles

FOR EACH ROW

EXECUTE FUNCTION
  lsp_runtime.initialize_relationship_v1();


