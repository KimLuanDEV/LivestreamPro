/* ==========================================
   LIVESTREAM PRO ACCOUNT LIFECYCLE

   V3.0I.4C.3G.4D.10B.21D.5

   ATOMIC ACCOUNT LOCK / UNLOCK
   SESSION REVOCATION
   TOMBSTONE PROTECTION
========================================== */

CREATE ROLE lsp_account_lifecycle_v1
  NOLOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;

GRANT USAGE ON SCHEMA lsp_accounts
TO lsp_account_lifecycle_v1;


CREATE FUNCTION lsp_accounts.set_account_block_v1(

  p_uid text,

  p_blocked boolean,

  p_expected_version text,

  p_new_version text

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_credential jsonb;

  v_authorization jsonb;

  v_version text;

  v_blocked boolean;

  v_now bigint;

BEGIN

  /* ======================================
     INPUT VALIDATION
  ====================================== */

  IF p_uid IS NULL OR
     char_length(p_uid) NOT BETWEEN 1 AND 128 OR
     p_blocked IS NULL OR
     p_expected_version IS NULL OR
     p_new_version IS NULL OR
     p_new_version !~ '^[a-f0-9]{64}$'
  THEN

    RAISE EXCEPTION 'LIFECYCLE_INVALID_INPUT';

  END IF;


  /* ======================================
     SHARED ACCOUNT LIFECYCLE LOCK
  ====================================== */

  PERFORM pg_advisory_xact_lock(

    hashtextextended(

      'lsp-account-lifecycle:' || p_uid,

      0

    )

  );


  /* ======================================
     TOMBSTONE PROTECTION
  ====================================== */

  IF EXISTS (

    SELECT 1

    FROM lsp_deletion_stage.tombstones t

    WHERE t.uid_hash = encode(

      sha256(
        convert_to(p_uid, 'UTF8')
      ),

      'hex'

    )

  ) THEN

    RAISE EXCEPTION 'LIFECYCLE_ACCOUNT_DELETED';

  END IF;


  /* ======================================
     LOCK CREDENTIAL RECORD
  ====================================== */

  SELECT

    c.credential_data,

    c.authorization_data

  INTO

    v_credential,

    v_authorization

  FROM lsp_accounts.credentials c

  WHERE c.uid = p_uid

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'LIFECYCLE_ACCOUNT_NOT_FOUND';

  END IF;


  /* ======================================
     PROTECT PRIVILEGED ACCOUNTS

     ADMIN / AGENT / OTHER SPECIAL ROLES
  ====================================== */

  IF

    COALESCE(
      v_authorization->'account'->>'role',
      'user'
    ) <> 'user'

    OR

    COALESCE(
      v_authorization->'profile'->>'role',
      'user'
    ) <> 'user'

    OR NOT (

      COALESCE(

        v_authorization->'account'->'roles',

        '[]'::jsonb

      ) <@ '["user"]'::jsonb

    )

    OR NOT (

      COALESCE(

        v_authorization->'profile'->'roles',

        '[]'::jsonb

      ) <@ '["user"]'::jsonb

    )

  THEN

    RAISE EXCEPTION 'LIFECYCLE_PROTECTED_ACCOUNT';

  END IF;


  /* ======================================
     OPTIMISTIC VERSION PROTECTION
  ====================================== */

  v_version := COALESCE(

    NULLIF(

      v_credential->>'authVersion',

      ''

    ),

    'legacy'

  );


  IF v_version IS DISTINCT FROM
     p_expected_version
  THEN

    RAISE EXCEPTION 'LIFECYCLE_VERSION_CONFLICT';

  END IF;


  /* ======================================
     VALIDATE CURRENT BLOCK STATE
  ====================================== */

  IF COALESCE(

    v_authorization->'profile'->'accountBlocked',

    'false'::jsonb

  ) NOT IN (

    'true'::jsonb,

    'false'::jsonb

  ) THEN

    RAISE EXCEPTION 'LIFECYCLE_INVALID_BLOCK_STATE';

  END IF;


  v_blocked :=

    COALESCE(

      v_authorization->'profile'->'accountBlocked',

      'false'::jsonb

    ) = 'true'::jsonb;


  /* ======================================
     IDENTICAL STATE: NO ADDITIONAL WRITE
  ====================================== */

  IF v_blocked = p_blocked THEN

    RETURN jsonb_build_object(

      'ok', true,

      'uid', p_uid,

      'changed', false,

      'blocked', v_blocked,

      'authVersion', v_version

    );

  END IF;


  IF p_new_version = v_version THEN

    RAISE EXCEPTION 'LIFECYCLE_INVALID_NEW_VERSION';

  END IF;


  v_now := FLOOR(

    EXTRACT(
      EPOCH FROM clock_timestamp()
    ) * 1000

  )::bigint;


  /* ======================================
     UPDATE ACCOUNT BLOCK STATUS
  ====================================== */

  v_authorization := jsonb_set(

    v_authorization,

    '{profile,accountBlocked}',

    to_jsonb(p_blocked),

    true

  );


  IF p_blocked THEN

    v_authorization := jsonb_set(

      v_authorization,

      '{profile,blockedAt}',

      to_jsonb(v_now),

      true

    );

  ELSE

    v_authorization :=

      v_authorization #- '{profile,blockedAt}';

  END IF;


  /* ======================================
     ROTATE SESSION VERSION

     OLD SESSIONS NEVER RESTORED ON UNLOCK
  ====================================== */

  v_credential := v_credential ||

    jsonb_build_object(

      'authVersion',

      p_new_version

    );


  UPDATE lsp_accounts.credentials

  SET

    credential_data = v_credential,

    authorization_data = v_authorization

  WHERE uid = p_uid;


  /* ======================================
     REVOKE TRUSTED DEVICES
  ====================================== */

  UPDATE lsp_accounts.trusted_devices

  SET revoked_at_ms = v_now

  WHERE uid = p_uid

    AND revoked_at_ms IS NULL;


  RETURN jsonb_build_object(

    'ok', true,

    'uid', p_uid,

    'changed', true,

    'blocked', p_blocked,

    'authVersion', p_new_version,

    'sessionsRevoked', true

  );

END;

$function$;


REVOKE ALL ON FUNCTION

  lsp_accounts.set_account_block_v1(

    text, boolean, text, text

  )

FROM PUBLIC;


GRANT EXECUTE ON FUNCTION

  lsp_accounts.set_account_block_v1(

    text, boolean, text, text

  )

TO lsp_account_lifecycle_v1;