/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.21C.3

   RESTRICTED PROFILE WRITER

   NO FINANCIAL PERMISSIONS
========================================== */


/* ==========================================
   RESTRICTED SERVICE ROLE

   LOGIN REMAINS DISABLED
========================================== */

CREATE ROLE lsp_profile_writer_v1

  NOLOGIN

  NOSUPERUSER

  NOCREATEDB

  NOCREATEROLE

  NOINHERIT

  NOREPLICATION

  NOBYPASSRLS;


GRANT USAGE ON SCHEMA lsp_accounts
TO lsp_profile_writer_v1;


/* ==========================================
   ATOMIC PROFILE PATCH FUNCTION
========================================== */

CREATE FUNCTION lsp_accounts.update_display_profile_v1(

  p_uid text,

  p_patch jsonb,

  p_expected jsonb

)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  current_profile jsonb;

  next_profile jsonb;

  field_name text;

  field_value text;

  owner_hash text;

  changed boolean := false;

BEGIN

  /* ======================================
     VALIDATE ACCOUNT UID
  ====================================== */

  IF

    p_uid IS NULL OR

    length(p_uid) < 1 OR

    length(p_uid) > 256 OR

    p_uid <> btrim(p_uid)

  THEN

    RAISE EXCEPTION
      'INVALID_PROFILE_UID';

  END IF;


  /* ======================================
     VALIDATE PATCH OBJECT
  ====================================== */

  IF

    p_patch IS NULL OR

    jsonb_typeof(p_patch) <> 'object'

  THEN

    RAISE EXCEPTION
      'INVALID_PROFILE_PATCH';

  END IF;


  IF p_patch = '{}'::jsonb THEN

    RAISE EXCEPTION
      'EMPTY_PROFILE_PATCH';

  END IF;


  /* ======================================
     EXPECTED FIELD VALIDATION
  ====================================== */

  IF

    p_expected IS NULL OR

    jsonb_typeof(p_expected) <> 'object'

  THEN

    RAISE EXCEPTION
      'EXPECTED_PROFILE_REQUIRED';

  END IF;


  IF

    (
      SELECT count(*)
      FROM jsonb_object_keys(p_expected)
    )

    <>

    (
      SELECT count(*)
      FROM jsonb_object_keys(p_patch)
    )

  THEN

    RAISE EXCEPTION
      'INVALID_EXPECTED_PROFILE';

  END IF;


  owner_hash := encode(

    sha256(
      convert_to(p_uid, 'UTF8')
    ),

    'hex'

  );


  /* ======================================
     STRICT FIELD ALLOWLIST
  ====================================== */

  FOR field_name IN

    SELECT jsonb_object_keys(p_patch)

  LOOP

    IF field_name NOT IN (

      'name',

      'bio',

      'avatar',

      'cover'

    ) THEN

      RAISE EXCEPTION
        'PROFILE_FIELD_NOT_EDITABLE';

    END IF;


    IF NOT (p_expected ? field_name) THEN

      RAISE EXCEPTION
        'INVALID_EXPECTED_PROFILE';

    END IF;


    IF jsonb_typeof(

      p_expected -> field_name

    ) NOT IN ('null', 'string') THEN

      RAISE EXCEPTION
        'INVALID_EXPECTED_PROFILE';

    END IF;


    IF jsonb_typeof(

      p_patch -> field_name

    ) <> 'string' THEN

      RAISE EXCEPTION
        'INVALID_PROFILE_VALUE';

    END IF;


    field_value := p_patch ->> field_name;


    /* NAME */

    IF field_name = 'name' THEN

      IF

        length(field_value) < 1 OR

        length(field_value) > 20 OR

        field_value <> btrim(field_value)

      THEN

        RAISE EXCEPTION
          'INVALID_PROFILE_NAME';

      END IF;

    END IF;


    /* BIO */

    IF field_name = 'bio' THEN

      IF length(field_value) > 500 THEN

        RAISE EXCEPTION
          'INVALID_PROFILE_BIO';

      END IF;

    END IF;


    /* ====================================
       MEDIA PATH VALIDATION

       Physical R2 verification must also
       be performed by the Node.js server.
    ==================================== */

    IF field_name IN ('avatar', 'cover') THEN

      IF

        (
          field_name = 'avatar' AND

          field_value = '/icons/icon-192.png'
        )

        OR

        (
          field_name = 'cover' AND

          field_value =
            '/assets/default-cover-v2.jpg'
        )

      THEN

        CONTINUE;

      END IF;


      IF

        length(field_value) > 2048 OR

        field_value !~ (

          '^https://[A-Za-z0-9.-]+/' ||

          'lsp-user-media-v31/' ||

          owner_hash || '/' ||

          field_name || '/' ||

          '[a-f0-9]{8}-' ||

          '[a-f0-9]{4}-' ||

          '[a-f0-9]{4}-' ||

          '[a-f0-9]{4}-' ||

          '[a-f0-9]{12}' ||

          '[.](jpg|png|webp|gif)$'

        )

      THEN

        RAISE EXCEPTION
          'PROFILE_MEDIA_PATH_DENIED';

      END IF;

    END IF;

  END LOOP;


  /* ======================================
     LOCK TARGET PROFILE
  ====================================== */

  SELECT p.profile_data

  INTO current_profile

  FROM lsp_accounts.profiles p

  WHERE p.uid = p_uid

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION
      'PROFILE_NOT_FOUND';

  END IF;


  IF

    current_profile IS NULL OR

    jsonb_typeof(current_profile) <> 'object'

  THEN

    RAISE EXCEPTION
      'INVALID_PROFILE_DATA';

  END IF;


  /* ======================================
     OPTIMISTIC CONFLICT PROTECTION
  ====================================== */

  FOR field_name IN

    SELECT jsonb_object_keys(p_patch)

  LOOP

    /* Identical replay */

    IF

      current_profile -> field_name

      IS NOT DISTINCT FROM

      p_patch -> field_name

    THEN

      CONTINUE;

    END IF;


    /* Reject stale field updates */

    IF

      COALESCE(

        current_profile -> field_name,

        'null'::jsonb

      )

      IS DISTINCT FROM

      p_expected -> field_name

    THEN

      RAISE EXCEPTION
        'PROFILE_UPDATE_CONFLICT';

    END IF;

  END LOOP;


  /* ======================================
     MERGE ALLOWED FIELDS ONLY
  ====================================== */

  next_profile :=

    current_profile || p_patch;


  IF next_profile IS DISTINCT FROM

    current_profile

  THEN

    UPDATE lsp_accounts.profiles

    SET profile_data = next_profile

    WHERE uid = p_uid;

    changed := true;

  END IF;


  /* ======================================
     SAFE RESPONSE PROJECTION
  ====================================== */

  RETURN jsonb_build_object(

    'changed', changed,

    'profile', jsonb_build_object(

      'uid', p_uid,

      'name', next_profile -> 'name',

      'bio', next_profile -> 'bio',

      'avatar', next_profile -> 'avatar',

      'cover', next_profile -> 'cover'

    )

  );

END;

$function$;


/* ==========================================
   RESTRICT FUNCTION EXECUTION
========================================== */

REVOKE ALL ON FUNCTION

  lsp_accounts.update_display_profile_v1(

    text,

    jsonb,

    jsonb

  )

FROM PUBLIC;


GRANT EXECUTE ON FUNCTION

  lsp_accounts.update_display_profile_v1(

    text,

    jsonb,

    jsonb

  )

TO lsp_profile_writer_v1;