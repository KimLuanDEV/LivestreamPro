/* ==========================================
   LIVESTREAM PRO MANIFEST V7
   PRODUCTION CLOSURE SCHEMA

   EMPTY REGISTRY INSTALLATION
   NO ACCOUNT CLOSURE EXECUTION
========================================== */

DO $guard$
BEGIN

  IF current_database() <> 'livestreampro'
  THEN

    RAISE EXCEPTION 'UNSAFE_CLOSURE_SCHEMA_TARGET';

  END IF;

END;
$guard$;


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
   RESTRICT TRIGGER FUNCTION EXECUTION
========================================== */

REVOKE ALL ON FUNCTION

  lsp_accounts.reject_closure_change_v1()

FROM PUBLIC;


REVOKE ALL ON FUNCTION

  lsp_accounts.reject_closed_write_v1()

FROM PUBLIC;

