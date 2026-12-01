/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.21D.6A

   PERMANENT ACCOUNT CLOSURE
   MANIFEST V7 CANDIDATE

   ISOLATED LAB ONLY
========================================== */

DO $guard$
BEGIN
  IF current_database() <> 'lsp_recovery_lab_v1'
     OR session_user <> 'lsp_restore_user'
  THEN
    RAISE EXCEPTION 'CLOSURE_LAB_ONLY';
  END IF;
END;
$guard$;


/* ==========================================
   PERMANENT ACCOUNT CLOSURE REGISTRY
========================================== */

CREATE TABLE lsp_accounts.closures (

  uid text COLLATE "C" PRIMARY KEY,

  closure_id uuid NOT NULL UNIQUE,

  closed_at timestamptz NOT NULL
    DEFAULT clock_timestamp(),

  wallet_revision bigint NOT NULL,

  CONSTRAINT closure_profile_fk

    FOREIGN KEY (uid)

    REFERENCES lsp_accounts.profiles(uid)

    ON DELETE RESTRICT,

  CONSTRAINT closure_valid_revision

    CHECK (

      wallet_revision BETWEEN
        0 AND 9007199254740991

    ),

  CONSTRAINT closure_valid_uid

    CHECK (

      char_length(uid) BETWEEN 1 AND 128

    )

);

REVOKE ALL ON TABLE lsp_accounts.closures
FROM PUBLIC;


/* ==========================================
   IMMUTABLE CLOSURE REGISTRY
========================================== */

CREATE FUNCTION lsp_accounts.reject_closure_change_v1()

RETURNS trigger

LANGUAGE plpgsql

SET search_path = pg_catalog, pg_temp

AS $function$

BEGIN

  RAISE EXCEPTION 'CLOSURE_REGISTRY_IMMUTABLE';

END;

$function$;


CREATE TRIGGER closure_immutable_guard

BEFORE UPDATE OR DELETE

ON lsp_accounts.closures

FOR EACH ROW

EXECUTE FUNCTION
  lsp_accounts.reject_closure_change_v1();


/* ==========================================
   CLOSED ACCOUNT WRITE PROTECTION
========================================== */

CREATE FUNCTION lsp_accounts.reject_closed_write_v1()

RETURNS trigger

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

BEGIN

  IF TG_OP IN ('UPDATE', 'DELETE') THEN

    IF EXISTS (

      SELECT 1

      FROM lsp_accounts.closures c

      WHERE c.uid = OLD.uid

    ) THEN

      RAISE EXCEPTION 'ACCOUNT_PERMANENTLY_CLOSED';

    END IF;

  END IF;


  IF TG_OP IN ('INSERT', 'UPDATE') THEN

    IF EXISTS (

      SELECT 1

      FROM lsp_accounts.closures c

      WHERE c.uid = NEW.uid

    ) THEN

      RAISE EXCEPTION 'ACCOUNT_PERMANENTLY_CLOSED';

    END IF;

  END IF;


  IF TG_OP = 'DELETE' THEN

    RETURN OLD;

  END IF;

  RETURN NEW;

END;

$function$;


/* ==========================================
   PROTECT CLOSED ACCOUNT PROFILE
========================================== */

CREATE TRIGGER closed_profile_guard

BEFORE INSERT OR UPDATE OR DELETE

ON lsp_accounts.profiles

FOR EACH ROW

EXECUTE FUNCTION
  lsp_accounts.reject_closed_write_v1();


/* ==========================================
   PROTECT CLOSED ACCOUNT CREDENTIALS
========================================== */

CREATE TRIGGER closed_credentials_guard

BEFORE INSERT OR UPDATE OR DELETE

ON lsp_accounts.credentials

FOR EACH ROW

EXECUTE FUNCTION
  lsp_accounts.reject_closed_write_v1();


/* ==========================================
   PREVENT NEW TRUSTED DEVICES
========================================== */

CREATE TRIGGER closed_device_guard

BEFORE INSERT OR UPDATE OR DELETE

ON lsp_accounts.trusted_devices

FOR EACH ROW

EXECUTE FUNCTION
  lsp_accounts.reject_closed_write_v1();


/* ==========================================
   PROTECT CLOSED ACCOUNT WALLET
========================================== */

CREATE TRIGGER closed_wallet_guard

BEFORE INSERT OR UPDATE OR DELETE

ON lsp_runtime.wallets

FOR EACH ROW

EXECUTE FUNCTION
  lsp_accounts.reject_closed_write_v1();


/* ==========================================
   ATOMIC ACCOUNT CLOSURE

   LAB ONLY - NOT PRODUCTION AUTHORIZATION
========================================== */

CREATE FUNCTION lsp_accounts.close_account_lab_v1(

  p_uid text,

  p_closure_id uuid,

  p_expected_version text,

  p_replacement_password text,

  p_replacement_security text,

  p_new_version text

)

RETURNS jsonb

LANGUAGE plpgsql

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

  v_profile jsonb;

  v_credential jsonb;

  v_authorization jsonb;

  v_coins bigint;

  v_received bigint;

  v_revision bigint;

  v_existing_id uuid;

BEGIN

  /* STRICT LAB PROTECTION */

  IF current_database() <> 'lsp_recovery_lab_v1'
     OR session_user <> 'lsp_restore_user'
  THEN

    RAISE EXCEPTION 'CLOSURE_LAB_ONLY';

  END IF;


  IF p_uid IS NULL OR

     p_uid !~ '^runtime-v6-[a-f0-9]{32}$'

     OR p_closure_id IS NULL

     OR p_expected_version IS NULL

     OR p_new_version IS NULL

     OR p_new_version !~ '^[a-f0-9]{64}$'

  THEN

    RAISE EXCEPTION 'CLOSURE_INVALID_INPUT';

  END IF;


  /* SHARED LIFECYCLE LOCK */

  PERFORM pg_advisory_xact_lock(

    hashtextextended(

      'lsp-account-lifecycle:' || p_uid,

      0

    )

  );


  /* IDEMPOTENT CLOSURE REQUEST */

  SELECT closure_id

  INTO v_existing_id

  FROM lsp_accounts.closures

  WHERE uid = p_uid;


  IF FOUND THEN

    IF v_existing_id <> p_closure_id THEN

      RAISE EXCEPTION 'CLOSURE_ALREADY_COMPLETED';

    END IF;

    RETURN jsonb_build_object(

      'ok', true,

      'uid', p_uid,

      'closed', true,

      'reused', true

    );

  END IF;


  /* TOMBSTONE GUARD */

  IF EXISTS (

    SELECT 1

    FROM lsp_deletion_stage.tombstones t

    WHERE t.uid_hash = encode(

      sha256(convert_to(p_uid, 'UTF8')),

      'hex'

    )

  ) THEN

    RAISE EXCEPTION 'CLOSURE_TOMBSTONE_CONFLICT';

  END IF;


  /* LOCK PROFILE */

  SELECT profile_data

  INTO v_profile

  FROM lsp_accounts.profiles

  WHERE uid = p_uid

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'CLOSURE_PROFILE_MISSING';

  END IF;


  /* LOCK CREDENTIALS */

  SELECT

    credential_data,

    authorization_data

  INTO

    v_credential,

    v_authorization

  FROM lsp_accounts.credentials

  WHERE uid = p_uid

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'CLOSURE_CREDENTIALS_MISSING';

  END IF;


  /* PROTECT PRIVILEGED ACCOUNTS */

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

    RAISE EXCEPTION 'CLOSURE_PROTECTED_ACCOUNT';

  END IF;


  /* ACCOUNT MUST ALREADY BE LOCKED */

  IF v_authorization->'profile'->'accountBlocked'

     IS DISTINCT FROM 'true'::jsonb

  THEN

    RAISE EXCEPTION 'CLOSURE_ACCOUNT_NOT_LOCKED';

  END IF;


  /* AUTH VERSION PROTECTION */

  IF COALESCE(

    NULLIF(v_credential->>'authVersion', ''),

    'legacy'

  ) IS DISTINCT FROM p_expected_version

  THEN

    RAISE EXCEPTION 'CLOSURE_VERSION_CONFLICT';

  END IF;


  IF p_new_version = p_expected_version THEN

    RAISE EXCEPTION 'CLOSURE_INVALID_NEW_VERSION';

  END IF;


  /* REPLACEMENT HASH VALIDATION */

  IF p_replacement_password IS NULL OR

     p_replacement_security IS NULL OR

     p_replacement_password !~
       '^[$]2b[$]10[$][./A-Za-z0-9]{53}$'

     OR

     p_replacement_security !~
       '^[$]2b[$]10[$][./A-Za-z0-9]{53}$'

     OR

     p_replacement_password =
       v_credential->>'password'

     OR

     p_replacement_security =
       v_credential->>'securityCode'

  THEN

    RAISE EXCEPTION 'CLOSURE_INVALID_REPLACEMENT_HASH';

  END IF;


  /* LOCK WALLET */

  SELECT

    coins,

    coin_received,

    revision

  INTO

    v_coins,

    v_received,

    v_revision

  FROM lsp_runtime.wallets

  WHERE uid = p_uid

  FOR UPDATE;


  IF NOT FOUND THEN

    RAISE EXCEPTION 'CLOSURE_WALLET_MISSING';

  END IF;


  IF v_coins <> 0 OR v_received <> 0 THEN

    RAISE EXCEPTION 'CLOSURE_BALANCE_NOT_ZERO';

  END IF;


  /* CHECK OWN WALLET HOLDS */

  IF EXISTS (

    SELECT 1

    FROM lsp_runtime.holds h

    WHERE h.uid = p_uid

      AND h.status NOT IN (

        'finalized',

        'released'

      )

  ) THEN

    RAISE EXCEPTION 'CLOSURE_UNRESOLVED_HOLDS';

  END IF;


  /* REMOVE PRIVATE DISPLAY DATA */

  UPDATE lsp_accounts.profiles

  SET profile_data = jsonb_build_object(

    'uid', p_uid,

    'name', 'Deleted account',

    'avatar', '/icons/icon-192.png',

    'cover', '',

    'bio', ''

  )

  WHERE uid = p_uid;


  /* REPLACE CREDENTIALS AND REVOKE SESSIONS */

  UPDATE lsp_accounts.credentials

  SET

    credential_data = jsonb_build_object(

      'password', p_replacement_password,

      'securityCode', p_replacement_security,

      'authVersion', p_new_version

    ),

    authorization_data = jsonb_build_object(

      'account', jsonb_build_object(

        'role', 'user',

        'roles', '[]'::jsonb

      ),

      'profile', jsonb_build_object(

        'accountBlocked', true

      )

    )

  WHERE uid = p_uid;


  /* REMOVE TRUSTED DEVICE DIGESTS */

  DELETE FROM lsp_accounts.trusted_devices

  WHERE uid = p_uid;


  /* CREATE PERMANENT CLOSURE RECORD */

  INSERT INTO lsp_accounts.closures (

    uid,

    closure_id,

    wallet_revision

  )

  VALUES (

    p_uid,

    p_closure_id,

    v_revision

  );


  RETURN jsonb_build_object(

    'ok', true,

    'uid', p_uid,

    'closed', true,

    'reused', false

  );

END;

$function$;


/* NO PUBLIC EXECUTION */

REVOKE ALL ON FUNCTION
  lsp_accounts.reject_closure_change_v1()
FROM PUBLIC;

REVOKE ALL ON FUNCTION
  lsp_accounts.reject_closed_write_v1()
FROM PUBLIC;

REVOKE ALL ON FUNCTION

  lsp_accounts.close_account_lab_v1(

    text, uuid, text, text, text, text

  )

FROM PUBLIC;