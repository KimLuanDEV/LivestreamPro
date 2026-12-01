/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE

   V3.0I.4C.3G.4D.10B.21D.4

   ATOMIC AUTHENTICATION WRITER
========================================== */

CREATE ROLE lsp_auth_writer_v1
  NOLOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;

GRANT USAGE ON SCHEMA lsp_accounts
TO lsp_auth_writer_v1;


/* ==========================================
   ATOMIC AUTHENTICATION MUTATION
========================================== */

CREATE FUNCTION lsp_accounts.mutate_auth_v1(

  p_uid text,

  p_action text,

  p_expected_version text,

  p_new_hash text,

  p_new_version text,

  p_new_digest text,

  p_prior_digest text

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_credential jsonb;

  v_authorization jsonb;

  v_current_version text;

  v_now bigint;

  v_expiration bigint;

BEGIN

  /* ======================================
     VALIDATE INPUT
  ====================================== */

  IF p_uid IS NULL OR
     char_length(p_uid) NOT BETWEEN 1 AND 128
  THEN

    RAISE EXCEPTION 'AUTH_INVALID_UID';

  END IF;


  IF p_action IS NULL OR p_action NOT IN (

    'issue_device',

    'change_password',

    'change_security_code',

    'revoke_sessions'

  ) THEN

    RAISE EXCEPTION 'AUTH_INVALID_ACTION';

  END IF;


  IF p_expected_version IS NULL OR

     char_length(p_expected_version)
       NOT BETWEEN 1 AND 256

  THEN

    RAISE EXCEPTION 'AUTH_EXPECTED_VERSION_REQUIRED';

  END IF;


  /* ======================================
     SERIALIZE ACCOUNT LIFECYCLE
  ====================================== */

  PERFORM pg_advisory_xact_lock(

    hashtextextended(

      'lsp-account-lifecycle:' || p_uid,

      0

    )

  );


  /* ======================================
     TOMBSTONE GUARD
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

    RAISE EXCEPTION 'AUTH_ACCOUNT_UNAVAILABLE';

  END IF;


  /* ======================================
     LOCK CURRENT CREDENTIAL STATE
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

    RAISE EXCEPTION 'AUTH_ACCOUNT_UNAVAILABLE';

  END IF;


  IF COALESCE(

    v_authorization->'profile'->'accountBlocked',

    'false'::jsonb

  ) IS DISTINCT FROM 'false'::jsonb

  THEN

    RAISE EXCEPTION 'AUTH_ACCOUNT_UNAVAILABLE';

  END IF;


  v_current_version := COALESCE(

    NULLIF(
      v_credential->>'authVersion',
      ''
    ),

    'legacy'

  );


  IF v_current_version IS DISTINCT FROM
     p_expected_version

  THEN

    RAISE EXCEPTION 'AUTH_VERSION_CONFLICT';

  END IF;


  v_now := FLOOR(

    EXTRACT(
      EPOCH FROM clock_timestamp()
    ) * 1000

  )::bigint;


  /* ======================================
     ISSUE TRUSTED DEVICE
  ====================================== */

  IF p_action = 'issue_device' THEN

    IF p_new_hash IS NOT NULL OR
       p_new_version IS NOT NULL OR
       p_new_digest IS NULL OR
       p_new_digest !~ '^[a-f0-9]{64}$'

    THEN

      RAISE EXCEPTION 'AUTH_INVALID_DEVICE_INPUT';

    END IF;


    /* Trusted-device login must prove that
       the original device remains valid. */

    IF p_prior_digest IS NOT NULL THEN

      IF p_prior_digest !~ '^[a-f0-9]{64}$'
      THEN

        RAISE EXCEPTION 'AUTH_INVALID_DEVICE_INPUT';

      END IF;

      IF NOT EXISTS (

        SELECT 1

        FROM lsp_accounts.trusted_devices d

        WHERE d.uid = p_uid

          AND d.token_digest = p_prior_digest

          AND d.revoked_at_ms IS NULL

          AND d.expires_at_ms > v_now

      ) THEN

        RAISE EXCEPTION 'AUTH_DEVICE_UNAVAILABLE';

      END IF;

    END IF;


    /* 30 DAYS */

    v_expiration := v_now + 2592000000;


    INSERT INTO lsp_accounts.trusted_devices (

      uid,

      token_digest,

      expires_at_ms,

      revoked_at_ms

    )

    VALUES (

      p_uid,

      p_new_digest,

      v_expiration,

      NULL

    );


    RETURN jsonb_build_object(

      'ok', true,

      'uid', p_uid,

      'authVersion', v_current_version,

      'expiresAt', v_expiration

    );

  END IF;


  /* ======================================
     CREDENTIAL UPDATE VALIDATION
  ====================================== */

  IF p_new_digest IS NOT NULL OR
     p_prior_digest IS NOT NULL OR
     p_new_version IS NULL OR
     p_new_version !~ '^[a-f0-9]{64}$' OR
     p_new_version = v_current_version

  THEN

    RAISE EXCEPTION 'AUTH_INVALID_NEW_VERSION';

  END IF;


  IF p_action IN (

    'change_password',

    'change_security_code'

  ) THEN

    IF p_new_hash IS NULL OR

       p_new_hash !~
       '^[$]2[aby][$]10[$][./A-Za-z0-9]{53}$'

    THEN

      RAISE EXCEPTION 'AUTH_INVALID_NEW_HASH';

    END IF;

  ELSIF p_new_hash IS NOT NULL THEN

    RAISE EXCEPTION 'AUTH_UNEXPECTED_HASH';

  END IF;


  /* ======================================
     UPDATE PASSWORD
  ====================================== */

  IF p_action = 'change_password' THEN

    v_credential := v_credential ||

      jsonb_build_object(

        'password', p_new_hash

      );

  END IF;


  /* ======================================
     UPDATE SECURITY CODE
  ====================================== */

  IF p_action = 'change_security_code' THEN

    v_credential := v_credential ||

      jsonb_build_object(

        'securityCode', p_new_hash,

        'securityCodeChangedAt', v_now

      );

  END IF;


  /* ======================================
     INVALIDATE ALL EXISTING SESSIONS
  ====================================== */

  v_credential := v_credential ||

    jsonb_build_object(

      'authVersion', p_new_version

    );


  UPDATE lsp_accounts.credentials

  SET credential_data = v_credential

  WHERE uid = p_uid;


  /* ======================================
     REVOKE ALL TRUSTED DEVICES
  ====================================== */

  UPDATE lsp_accounts.trusted_devices

  SET revoked_at_ms = v_now

  WHERE uid = p_uid

    AND revoked_at_ms IS NULL;


  RETURN jsonb_build_object(

    'ok', true,

    'uid', p_uid,

    'authVersion', p_new_version,

    'sessionsRevoked', true

  );

END;

$function$;


/* ==========================================
   RESTRICT FUNCTION EXECUTION
========================================== */

REVOKE ALL ON FUNCTION

  lsp_accounts.mutate_auth_v1(

    text, text, text, text,

    text, text, text

  )

FROM PUBLIC;


GRANT EXECUTE ON FUNCTION

  lsp_accounts.mutate_auth_v1(

    text, text, text, text,

    text, text, text

  )

TO lsp_auth_writer_v1;