/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.21D.2

   ATOMIC ACCOUNT CREATION
   RESTRICTED ACCOUNT CREATOR
========================================== */

CREATE ROLE lsp_account_creator_v1
  NOLOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;

GRANT USAGE ON SCHEMA lsp_accounts
TO lsp_account_creator_v1;


/* ==========================================
   CREATE ACCOUNT ATOMICALLY
========================================== */

CREATE FUNCTION lsp_accounts.register_account_v1(
  p_uid text,
  p_password_hash text,
  p_security_hash text,
  p_auth_version text
)

RETURNS jsonb

LANGUAGE plpgsql

SECURITY DEFINER

SET search_path = pg_catalog, pg_temp

AS $function$

DECLARE

v_uid_hash text;

BEGIN

  /* ======================================
     UID VALIDATION
  ====================================== */

  IF

    p_uid IS NULL OR

    char_length(p_uid) NOT BETWEEN 1 AND 128 OR

    p_uid ~ '[[:cntrl:]]' OR

    p_uid ~ '^[[:space:]]|[[:space:]]$' OR

    p_uid IN (
      '__proto__',
      'prototype',
      'constructor',
      'toString',
      'toLocaleString',
      'valueOf',
      'hasOwnProperty',
      'isPrototypeOf',
      'propertyIsEnumerable',
      '__defineGetter__',
      '__defineSetter__',
      '__lookupGetter__',
      '__lookupSetter__'
    )

  THEN

    RAISE EXCEPTION 'ACCOUNT_INVALID_UID';

  END IF;


  /* ======================================
     VALIDATE BCRYPT HASHES
  ====================================== */

  IF

    p_password_hash IS NULL OR

    p_password_hash !~
      '^[$]2[aby][$]10[$][./A-Za-z0-9]{53}$'

    OR

    p_security_hash IS NULL OR

    p_security_hash !~
      '^[$]2[aby][$]10[$][./A-Za-z0-9]{53}$'

  THEN

    RAISE EXCEPTION 'ACCOUNT_INVALID_HASH';

  END IF;


  IF

    p_auth_version IS NULL OR

    p_auth_version !~ '^[a-f0-9]{64}$'

  THEN

    RAISE EXCEPTION 'ACCOUNT_INVALID_AUTH_VERSION';

  END IF;


  /* ======================================
     ACCOUNT LIFECYCLE LOCK
  ====================================== */

  PERFORM pg_advisory_xact_lock(

    hashtextextended(

      'lsp-account-lifecycle:' || p_uid,

      0

    )

  );


  /* ======================================
     DELETED UID PROTECTION
  ====================================== */

v_uid_hash := encode(

  sha256(
    convert_to(p_uid, 'UTF8')
  ),

  'hex'

);

  IF EXISTS (

    SELECT 1

    FROM lsp_deletion_stage.tombstones t

    WHERE t.uid_hash = v_uid_hash

  ) THEN

    RAISE EXCEPTION 'ACCOUNT_UID_RESERVED';

  END IF;


  /* ======================================
     EXISTING ACCOUNT PROTECTION
  ====================================== */

  IF EXISTS (

    SELECT 1

    FROM lsp_accounts.profiles

    WHERE uid = p_uid

  ) OR EXISTS (

    SELECT 1

    FROM lsp_migration.accounts

    WHERE uid = p_uid

  ) THEN

    RAISE EXCEPTION 'ACCOUNT_ALREADY_EXISTS';

  END IF;


  /* ======================================
     1. CREATE PROFILE

     Same display defaults as legacy register.
  ====================================== */

  INSERT INTO lsp_accounts.profiles (

    uid,

    profile_data

  )

  VALUES (

    p_uid,

    jsonb_build_object(

      'uid', p_uid,

      'name', 'User',

      'avatar', '/icons/icon-192.png',

      'cover', '',

      'bio', '',

      'level', 1,

      'exp', 0,

      'showTopName', false

    )

  );


  /* ======================================
     2. CREATE CREDENTIALS

     Never accept role from client.
  ====================================== */

  INSERT INTO lsp_accounts.credentials (

    uid,

    credential_data,

    authorization_data

  )

  VALUES (

    p_uid,

    jsonb_build_object(

      'password', p_password_hash,

      'securityCode', p_security_hash,

      'authVersion', p_auth_version

    ),

    jsonb_build_object(

      'account', jsonb_build_object(

        'role', 'user',

        'roles', '[]'::jsonb

      ),

      'profile', jsonb_build_object(

        'accountBlocked', false

      )

    )

  );


  /* ======================================
     3. CREATE ZERO-BALANCE WALLET

     No opening credit.
     No artificial ledger transaction.
  ====================================== */

  INSERT INTO lsp_runtime.wallets (

    uid,

    opening_coins,

    opening_received,

    opening_deposit,

    opening_sent,

    coins,

    coin_received,

    coin_deposit,

    coin_sent,

    revision

  )

  VALUES (

    p_uid,

    0, 0, 0, 0,

    0, 0, 0, 0,

    0

  );


  /* ======================================
     SAFE REGISTRATION RESULT
  ====================================== */

  RETURN jsonb_build_object(

    'ok', true,

    'uid', p_uid,

    'created', true

  );

END;

$function$;


/* ==========================================
   RESTRICTED FUNCTION ACCESS
========================================== */

REVOKE ALL ON FUNCTION

  lsp_accounts.register_account_v1(
    text, text, text, text
  )

FROM PUBLIC;


GRANT EXECUTE ON FUNCTION

  lsp_accounts.register_account_v1(
    text, text, text, text
  )

TO lsp_account_creator_v1;