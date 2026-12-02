"use strict";

const previous = require("./lsp-pg-manifest-v9");

const VERSION = "V21F.11C.2";
const CURRENT_MANIFEST = 10;

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

function extendV9Tables(tables) {

  ensure(
    Array.isArray(tables) &&
    tables.length === 27 &&
    tables[26][0] === "lsp_runtime.inbox_items",
    "INVALID_MANIFEST_V9"
  );

  const all = [
    ...tables,
    ["lsp_accounts.bank_defaults", 'uid COLLATE "C"']
  ];

  ensure(
    new Set(all.map(([name]) => name)).size === 28,
    "INVALID_MANIFEST_V10"
  );

  return Object.freeze(
    all.map(row => Object.freeze([...row]))
  );

}

function validManifestPair(version, count) {

  return version === 10
    ? count === 28
    : previous.validManifestPair(version, count);

}

async function assertBankIntegrity(client) {

  const { rows } = await client.query(`

    SELECT
      COUNT(*)::integer AS records,

      COUNT(*) FILTER (
        WHERE p.uid IS NULL
          OR x.uid IS NOT NULL
          OR btrim(b.bank_name) = ''
          OR btrim(b.account_number) = ''
          OR btrim(b.account_owner) = ''
          OR b.bank_name ~ '[[:cntrl:]]'
          OR b.account_number ~ '[[:cntrl:]]'
          OR b.account_owner ~ '[[:cntrl:]]'
      )::integer AS errors

    FROM lsp_accounts.bank_defaults b

    LEFT JOIN lsp_accounts.profiles p
      ON p.uid = b.uid

    LEFT JOIN lsp_accounts.closures x
      ON x.uid = b.uid

  `);

  ensure(
    rows.length === 1 && rows[0].errors === 0,
    "BANK_INTEGRITY_FAILED"
  );

  const protection = await client.query(`

    SELECT

      NOT EXISTS (
        SELECT 1
        FROM aclexplode(
          COALESCE(c.relacl, acldefault('r',c.relowner))
        ) a
        WHERE a.grantee <> c.relowner
      )

      AND NOT EXISTS (
        SELECT 1
        FROM pg_attribute a
        CROSS JOIN LATERAL aclexplode(a.attacl) x
        WHERE a.attrelid = c.oid
          AND x.grantee <> c.relowner
      ) AS private_table,

      p.prosecdef
      AND p.proowner = c.relowner
      AND COALESCE(
        p.proconfig @> ARRAY['search_path=pg_catalog']::text[],
        false
      )

      AND NOT EXISTS (
        SELECT 1
        FROM aclexplode(
          COALESCE(p.proacl, acldefault('f',p.proowner))
        ) a
        WHERE a.grantee <> p.proowner
      ) AS private_function,

      EXISTS (
        SELECT 1
        FROM pg_trigger t
        WHERE t.tgrelid =
          'lsp_accounts.closures'::regclass
          AND t.tgname = 'cleanup_bank_default_v10'
          AND t.tgfoid = p.oid
          AND t.tgtype = 5
          AND t.tgenabled IN ('O','A')
          AND t.tgqual IS NULL
          AND NOT t.tgisinternal
      ) AS cleanup_trigger

    FROM pg_class c
    CROSS JOIN pg_proc p

    WHERE c.oid =
      'lsp_accounts.bank_defaults'::regclass

      AND p.oid = to_regprocedure(
        'lsp_accounts.cleanup_bank_default_v10()'
      )

  `);

  const p = protection.rows[0];

  ensure(
    protection.rowCount === 1 &&
    p.private_table === true &&
    p.private_function === true &&
    p.cleanup_trigger === true,
    "BANK_PROTECTION_FAILED"
  );

  return rows[0];

}

function verifyBankToc(toc) {

  const lines = toc.split(/\r?\n/).map(line =>
    line.replace(/^\s*\d+;\s+\d+\s+\d+\s+/, "")
  );

  for (const prefix of [
    "FUNCTION lsp_accounts cleanup_bank_default_v10() ",
    "TRIGGER lsp_accounts closures cleanup_bank_default_v10 ",
    "CONSTRAINT lsp_accounts bank_defaults bank_defaults_pkey ",
    "FK CONSTRAINT lsp_accounts bank_defaults bank_defaults_uid_fkey "
  ]) {

    ensure(
      lines.filter(line => line.startsWith(prefix)).length === 1,
      "BANK_ARCHIVE_COVERAGE_MISSING"
    );

  }

}

module.exports = Object.freeze({
  VERSION,
  CURRENT_MANIFEST,
  extendV9Tables,
  validManifestPair,
  assertBankIntegrity,
  verifyBankToc
});