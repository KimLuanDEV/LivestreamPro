"use strict";

/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE
   V3.0I.4C.3G.4D.10B.21D.6B

   MANIFEST V7 POLICY
   PERMANENT ACCOUNT CLOSURE INTEGRITY
========================================== */

const VERSION =
  "V3.0I.4C.3G.4D.10B.21D.6B";

const CURRENT_MANIFEST = 7;

const PREVIOUS_TABLE_COUNT = 22;

const REQUIRED_TABLE_COUNT = 23;

const CLOSURE_TABLE =
  "lsp_accounts.closures";


function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


/* ==========================================
   EXTEND MANIFEST V6

   Preserve all existing descriptors.
========================================== */

function extendV6Tables(tables) {

  ensure(

    Array.isArray(tables) &&

    tables.length === PREVIOUS_TABLE_COUNT,

    "INVALID_MANIFEST_V6_TABLE_COUNT"

  );

  const names = new Set();

  for (const item of tables) {

    ensure(

      Array.isArray(item) &&

      typeof item[0] === "string" &&

      typeof item[1] === "string" &&

      !names.has(item[0]),

      "INVALID_MANIFEST_V6_DESCRIPTOR"

    );

    names.add(item[0]);

  }


  for (const required of [

    "lsp_accounts.profiles",

    "lsp_accounts.credentials",

    "lsp_accounts.trusted_devices",

    "lsp_runtime.wallets",

    "lsp_runtime.ledger",

    "lsp_runtime.operations",

    "lsp_runtime.holds",

    "lsp_deletion_stage.tombstones"

  ]) {

    ensure(

      names.has(required),

      "MANIFEST_V6_REQUIRED_TABLE_MISSING"

    );

  }


  ensure(

    !names.has(CLOSURE_TABLE),

    "CLOSURE_TABLE_ALREADY_REGISTERED"

  );


  return Object.freeze([

    ...tables.map(item =>
      Object.freeze([...item])
    ),

    Object.freeze([

      CLOSURE_TABLE,

      'uid COLLATE "C"'

    ])

  ]);

}


/* ==========================================
   CLOSED ACCOUNT INTEGRITY VERIFICATION

   Must use caller's consistent SQL snapshot.
   No credentials or token values returned.
   No financial mutations.
========================================== */

async function verifyClosureIntegrity(client) {

  const result = await client.query(`

    SELECT

      COUNT(*)::integer AS closed_accounts,


      COUNT(*) FILTER (

        WHERE p.uid IS NULL

           OR c.uid IS NULL

           OR w.uid IS NULL

      )::integer AS missing_records,


      COUNT(*) FILTER (

        WHERE p.profile_data IS DISTINCT FROM

          jsonb_build_object(

            'uid', x.uid,

            'name', 'Deleted account',

            'avatar', '/icons/icon-192.png',

            'cover', '',

            'bio', ''

          )

      )::integer AS unsanitized_profiles,


      COUNT(*) FILTER (

        WHERE c.authorization_data

          IS DISTINCT FROM

          jsonb_build_object(

            'account', jsonb_build_object(

              'role', 'user',

              'roles', '[]'::jsonb

            ),

            'profile', jsonb_build_object(

              'accountBlocked', true

            )

          )

      )::integer AS invalid_authorizations,


      COUNT(*) FILTER (

        WHERE (

          c.credential_data->>'authVersion'

          ~ '^[a-f0-9]{64}$'

        ) IS DISTINCT FROM true

      )::integer AS invalid_auth_versions,


      COUNT(*) FILTER (

        WHERE w.coins IS DISTINCT FROM 0

           OR w.coin_received IS DISTINCT FROM 0

      )::integer AS nonzero_balances,


      COUNT(*) FILTER (

        WHERE w.revision

          IS DISTINCT FROM x.wallet_revision

      )::integer AS wallet_revision_mismatches,


      COUNT(*) FILTER (

        WHERE EXISTS (

          SELECT 1

          FROM lsp_accounts.trusted_devices d

          WHERE d.uid = x.uid

        )

      )::integer AS remaining_devices,


      COUNT(*) FILTER (

        WHERE EXISTS (

          SELECT 1

          FROM lsp_runtime.holds h

          WHERE h.uid = x.uid

            AND h.status NOT IN (

              'finalized',

              'released'

            )

        )

      )::integer AS unresolved_holds,


      COUNT(*) FILTER (

        WHERE EXISTS (

          SELECT 1

          FROM lsp_runtime.ledger l

          WHERE l.uid = x.uid

            AND l.revision > x.wallet_revision

        )

      )::integer AS post_closure_ledger_entries,


      COUNT(*) FILTER (

        WHERE EXISTS (

          SELECT 1

          FROM lsp_deletion_stage.tombstones t

          WHERE t.uid_hash = encode(

            sha256(

              convert_to(x.uid, 'UTF8')

            ),

            'hex'

          )

        )

      )::integer AS tombstone_conflicts


    FROM lsp_accounts.closures x

    LEFT JOIN lsp_accounts.profiles p

      ON p.uid = x.uid

    LEFT JOIN lsp_accounts.credentials c

      ON c.uid = x.uid

    LEFT JOIN lsp_runtime.wallets w

      ON w.uid = x.uid

  `);


  const report = result.rows[0];

  const errors = Object.entries(report)

    .filter(([key]) =>
      key !== "closed_accounts"
    )

    .reduce(

      (total, [, value]) =>

        total + Number(value),

      0

    );


  return Object.freeze({

    ...report,

    integrityErrors: errors,

    valid: errors === 0

  });

}


/* ==========================================
   FAIL-CLOSED INTEGRITY GUARD
========================================== */

async function assertClosureIntegrity(client) {

  const report =
    await verifyClosureIntegrity(client);

  ensure(

    report.valid === true,

    "CLOSED_ACCOUNT_INTEGRITY_FAILED"

  );

  return report;

}


/* ==========================================
   EXPORT
========================================== */


/* ==========================================
   ACCOUNT RECOVERY PROTECTION V7
========================================== */

const ACCOUNT_FUNCTIONS = Object.freeze([

  [
    "update_display_profile_v1",
    "text,jsonb,jsonb",
    "lsp_profile_writer_v1"
  ],

  [
    "register_account_v1",
    "text,text,text,text",
    "lsp_account_creator_v1"
  ],

  [
    "mutate_auth_v1",
    "text,text,text,text,text,text,text",
    "lsp_auth_writer_v1"
  ],

  [
    "set_account_block_v1",
    "text,boolean,text,text",
    "lsp_account_lifecycle_v1"
  ]

]);

const CLOSURE_TRIGGERS = Object.freeze([

  [
    "lsp_accounts.closures",
    "closure_immutable_guard",
    "reject_closure_change_v1",
    27
  ],

  [
    "lsp_accounts.profiles",
    "closed_profile_guard",
    "reject_closed_write_v1",
    31
  ],

  [
    "lsp_accounts.credentials",
    "closed_credentials_guard",
    "reject_closed_write_v1",
    31
  ],

  [
    "lsp_accounts.trusted_devices",
    "closed_device_guard",
    "reject_closed_write_v1",
    31
  ],

  [
    "lsp_runtime.wallets",
    "closed_wallet_guard",
    "reject_closed_write_v1",
    31
  ]

]);


/* ==========================================
   VERSIONED MANIFEST VALIDATION
========================================== */

function validManifestPair(version, count) {

  if (version === 7) {
    return count === 23;
  }

  return require("./lsp-pg-manifest-v6")
    .validManifestPair(version, count);

}


/* ==========================================
   VERIFY RESTRICTED ACCOUNT FUNCTIONS
========================================== */

async function assertRecoveryProtection(client) {

  for (const [name, args, role] of
    ACCOUNT_FUNCTIONS) {

    const signature =
      `lsp_accounts.${name}(${args})`;

    const roles = await client.query(`

      SELECT

        rolsuper,
        rolcreatedb,
        rolcreaterole,
        rolinherit,
        rolreplication,
        rolbypassrls,

        NOT EXISTS (

          SELECT 1

          FROM pg_auth_members m

          WHERE m.member = r.oid

        ) AS no_membership

      FROM pg_roles r

      WHERE rolname = $1

    `, [role]);

    const r = roles.rows[0];

    ensure(

      roles.rowCount === 1 &&

      r.rolsuper === false &&
      r.rolcreatedb === false &&
      r.rolcreaterole === false &&
      r.rolinherit === false &&
      r.rolreplication === false &&
      r.rolbypassrls === false &&
      r.no_membership === true,

      "ACCOUNT_RECOVERY_ROLE_INVALID"

    );


    const result = await client.query(`

      SELECT

        p.prosecdef AS security_definer,

        COALESCE(

          p.proconfig @>
            ARRAY[
              'search_path=pg_catalog, pg_temp'
            ]::text[],

          false

        ) AS safe_search_path,

        has_function_privilege(

          $2::text,
          p.oid,
          'EXECUTE'

        ) AS allowed,

        EXISTS (

          SELECT 1

          FROM aclexplode(

            COALESCE(

              p.proacl,

              acldefault('f', p.proowner)

            )

          ) a

          WHERE a.grantee = 0

            AND a.privilege_type = 'EXECUTE'

        ) AS public_access

      FROM pg_proc p

      WHERE p.oid = to_regprocedure($1)

    `, [signature, role]);

    const f = result.rows[0];

    ensure(

      result.rowCount === 1 &&

      f.security_definer === true &&

      f.safe_search_path === true &&

      f.allowed === true &&

      f.public_access === false,

      "ACCOUNT_RECOVERY_FUNCTION_INVALID"

    );


    const directAccess = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM pg_class c

      JOIN pg_namespace n
        ON n.oid = c.relnamespace

      WHERE left(n.nspname, 4) = 'lsp_'

        AND c.relkind IN ('r','p','v','m','f')

        AND (

          has_table_privilege(

            $1::text,
            c.oid,
            'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'

          )

          OR has_any_column_privilege(

            $1::text,
            c.oid,
            'SELECT,INSERT,UPDATE,REFERENCES'

          )

        )

    `, [role]);

    ensure(

      directAccess.rows[0].total === 0,

      "ACCOUNT_RECOVERY_DIRECT_ACCESS"

    );

  }


  /* ======================================
     VERIFY CLOSURE TRIGGER FUNCTIONS
  ====================================== */

  for (const [name, definer] of [

    ["reject_closure_change_v1", false],

    ["reject_closed_write_v1", true]

  ]) {

    const result = await client.query(`

      SELECT

        p.prosecdef AS security_definer,

        p.prorettype = 'trigger'::regtype
          AS trigger_function,

        COALESCE(

          p.proconfig @>
            ARRAY[
              'search_path=pg_catalog, pg_temp'
            ]::text[],

          false

        ) AS safe_search_path,

        EXISTS (

          SELECT 1

          FROM aclexplode(

            COALESCE(

              p.proacl,

              acldefault('f', p.proowner)

            )

          ) a

          WHERE a.grantee = 0

            AND a.privilege_type = 'EXECUTE'

        ) AS public_access

      FROM pg_proc p

      WHERE p.oid = to_regprocedure($1)

    `, [`lsp_accounts.${name}()`]);

    const f = result.rows[0];

    ensure(

      result.rowCount === 1 &&

      f.security_definer === definer &&

      f.trigger_function === true &&

      f.safe_search_path === true &&

      f.public_access === false,

      "CLOSURE_TRIGGER_FUNCTION_INVALID"

    );

  }


  /* ======================================
     VERIFY REQUIRED TRIGGERS
  ====================================== */

  for (const [table, trigger, fn, type] of
    CLOSURE_TRIGGERS) {

    const result = await client.query(`

      SELECT COUNT(*)::integer AS total

      FROM pg_trigger t

      WHERE t.tgrelid = to_regclass($1)

        AND t.tgname = $2

        AND t.tgfoid = to_regprocedure($3)

        AND t.tgtype::integer = $4

        AND t.tgenabled IN ('O', 'A')

        AND NOT t.tgisinternal

        AND t.tgqual IS NULL

        AND t.tgnargs = 0

        AND t.tgattr::text = ''

    `, [

      table,

      trigger,

      `lsp_accounts.${fn}()`,

      type

    ]);

    ensure(

      result.rows[0].total === 1,

      "CLOSURE_TRIGGER_PROTECTION_MISSING"

    );

  }

  return Object.freeze({

    rolesVerified: ACCOUNT_FUNCTIONS.length,

    accountFunctionsVerified:
      ACCOUNT_FUNCTIONS.length,

    triggerFunctionsVerified: 2,

    triggersVerified: CLOSURE_TRIGGERS.length,

    valid: true

  });

}


/* ==========================================
   V7 ARCHIVE OBJECT COVERAGE

   Verify TOC entries, not execution.
========================================== */

function verifyRecoveryToc(toc) {

  ensure(

    typeof toc === "string",

    "INVALID_RECOVERY_TOC"

  );

  const lines = toc

    .split(/\r?\n/)

    .map(line => line.replace(

      /^\s*\d+;\s+\d+\s+\d+\s+/,

      ""

    ));


  const functions = [

    ...ACCOUNT_FUNCTIONS.map(
      ([name, args]) => [name, args]
    ),

    ["reject_closure_change_v1", ""],

    ["reject_closed_write_v1", ""]

  ];


  for (const [name, args] of functions) {

    const prefix =
      `FUNCTION lsp_accounts ${name}(`;

    const matches = lines.filter(line => {

      if (!line.startsWith(prefix)) {
        return false;
      }

      const close = line.indexOf(
        ")",
        prefix.length
      );

      return close !== -1 &&

        line.slice(prefix.length, close)
          .replace(/\s+/g, "") === args;

    });

    ensure(

      matches.length === 1,

      "ARCHIVE_ACCOUNT_FUNCTION_MISSING"

    );

  }


  for (const [table, trigger] of
    CLOSURE_TRIGGERS) {

    const [schema, name] = table.split(".");

    const prefix =
      `TRIGGER ${schema} ${name} ${trigger} `;

    ensure(

      lines.filter(
        line => line.startsWith(prefix)
      ).length === 1,

      "ARCHIVE_CLOSURE_TRIGGER_MISSING"

    );

  }

  return true;

}


module.exports = Object.freeze({

  VERSION,

  CURRENT_MANIFEST,

  PREVIOUS_TABLE_COUNT,

  REQUIRED_TABLE_COUNT,

  CLOSURE_TABLE,

  extendV6Tables,

  verifyClosureIntegrity,

  assertClosureIntegrity,

  validManifestPair,

  assertRecoveryProtection,

  verifyRecoveryToc

});