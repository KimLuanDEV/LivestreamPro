BEGIN;

CREATE TABLE lsp_accounts.bank_defaults (

  uid text COLLATE "C" PRIMARY KEY
    REFERENCES lsp_accounts.profiles(uid)
    ON DELETE CASCADE,

  bank_name text NOT NULL
    CHECK (char_length(bank_name) BETWEEN 1 AND 128),

  account_number text NOT NULL
    CHECK (char_length(account_number) BETWEEN 1 AND 128),

  account_owner text NOT NULL
    CHECK (char_length(account_owner) BETWEEN 1 AND 160),

  updated_at timestamptz NOT NULL
    DEFAULT clock_timestamp()

);

REVOKE ALL ON lsp_accounts.bank_defaults
FROM PUBLIC;


/* ACCOUNT CLOSURE CLEANUP */

CREATE FUNCTION lsp_accounts.cleanup_bank_default_v10()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN

  DELETE FROM lsp_accounts.bank_defaults
  WHERE uid = NEW.uid;

  RETURN NEW;

END;
$$;

REVOKE ALL ON FUNCTION
  lsp_accounts.cleanup_bank_default_v10()
FROM PUBLIC;

CREATE TRIGGER cleanup_bank_default_v10

AFTER INSERT ON lsp_accounts.closures

FOR EACH ROW

EXECUTE FUNCTION
  lsp_accounts.cleanup_bank_default_v10();

COMMIT;