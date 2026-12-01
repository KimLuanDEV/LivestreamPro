"use strict";

/* ==========================================
   MANIFEST V9 - CONTENT RUNTIME
========================================== */

const previous =
  require("./lsp-pg-manifest-v8");

const VERSION =
  "V3.0I.4C.3G.4D.10B.21E.6";

const CURRENT_MANIFEST = 9;

const REQUIRED_TABLE_COUNT = 27;

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}


function extendV8Tables(tables) {

  ensure(

    Array.isArray(tables) &&

    tables.length === 24 &&

    tables[23][0] ===
      "lsp_runtime.relationships",

    "INVALID_MANIFEST_V8"

  );

  const additions = [

    [
      "lsp_runtime.posts",
      'post_id COLLATE "C"'
    ],

    [
      "lsp_runtime.inbox_owners",
      'uid COLLATE "C"'
    ],

    [
      "lsp_runtime.inbox_items",
      'uid COLLATE "C", item_key'
    ]

  ];

  const complete = [
    ...tables,
    ...additions
  ];

  ensure(

    new Set(
      complete.map(row => row[0])
    ).size === REQUIRED_TABLE_COUNT,

    "INVALID_CONTENT_MANIFEST"

  );

  return Object.freeze(

    complete.map(row =>
      Object.freeze([...row])
    )

  );

}


function validManifestPair(version, count) {

  if (version === 9) {

    return count === 27;

  }

  return previous.validManifestPair(
    version,
    count
  );

}


/* ==========================================
   CONTENT INTEGRITY AUDIT
========================================== */

async function verifyContentIntegrity(client) {

  const result = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.posts
      ) AS posts,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.inbox_owners
      ) AS inbox_owners,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.inbox_items
      ) AS inbox_items,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.posts

        WHERE payload->>'id'
          IS DISTINCT FROM post_id

          OR payload->>'uid'
          IS DISTINCT FROM owner_uid

      ) AS post_identity_errors,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.posts p

        LEFT JOIN lsp_accounts.profiles a

          ON a.uid = p.owner_uid

        WHERE a.uid IS NULL

      ) AS missing_post_owners,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.inbox_owners i

        LEFT JOIN lsp_accounts.profiles a

          ON a.uid = i.uid

        WHERE a.uid IS NULL

      ) AS invalid_inbox_owners,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.inbox_items i

        LEFT JOIN lsp_runtime.inbox_owners o

          ON o.uid = i.uid

        WHERE o.uid IS NULL

      ) AS orphan_inbox_items

  `);

  const report = result.rows[0];

  const integrityErrors =

    report.post_identity_errors +

    report.missing_post_owners +

    report.invalid_inbox_owners +

    report.orphan_inbox_items;

  return Object.freeze({

    ...report,

    integrityErrors,

    valid: integrityErrors === 0

  });

}


async function assertContentIntegrity(client) {

  const result =
    await verifyContentIntegrity(client);

  ensure(

    result.valid,

    "CONTENT_RUNTIME_INTEGRITY_FAILED"

  );

  return result;

}


/* ==========================================
   CONTENT WRITER PROTECTION
========================================== */

const CONTENT_ROLE =
  "lsp_content_writer_v1";

const CONTENT_SIGNATURES = Object.freeze([

  "lsp_runtime.write_post_v1(text,text,text,text,bigint,jsonb)",

  "lsp_runtime.write_inbox_item_v1(text,text,text,text,bigint,bigint,text,jsonb)"

]);


async function assertContentProtection(client) {

  const role = await client.query(`

    SELECT

      NOT (

        r.rolcanlogin OR
        r.rolsuper OR
        r.rolcreatedb OR
        r.rolcreaterole OR
        r.rolinherit OR
        r.rolreplication OR
        r.rolbypassrls

      ) AS restricted,

      NOT EXISTS (

        SELECT 1

        FROM pg_auth_members m

        WHERE m.member = r.oid

      ) AS no_parent_roles,

      NOT EXISTS (

        SELECT 1

        FROM pg_auth_members m

        WHERE m.roleid = r.oid

          AND (

            m.member = (

              SELECT proowner

              FROM pg_proc

              WHERE oid = to_regprocedure($2)

            )

            AND m.grantor = 10::oid

            AND m.admin_option = true

            AND m.inherit_option = false

            AND m.set_option = false

          ) IS NOT TRUE

      ) AS no_unexpected_grantees

    FROM pg_roles r

    WHERE r.rolname = $1

  `, [

    CONTENT_ROLE,

    CONTENT_SIGNATURES[0]

  ]);

  const row = role.rows[0];

  ensure(

    role.rowCount === 1 &&

    row.restricted === true &&

    row.no_parent_roles === true &&

    row.no_unexpected_grantees === true,

    "CONTENT_WRITER_ROLE_INVALID"

  );


  for (const signature of CONTENT_SIGNATURES) {

    const result = await client.query(`

      SELECT

        p.prosecdef AS security_definer,

        p.proowner = (

          SELECT proowner

          FROM pg_proc

          WHERE oid = to_regprocedure($3)

        ) AS same_owner,

        COALESCE(

          p.proconfig @>

          ARRAY[
            'search_path=pg_catalog, pg_temp'
          ]::text[],

          false

        ) AS safe_search_path,

        NOT EXISTS (

          SELECT 1

          FROM aclexplode(

            COALESCE(
              p.proacl,
              acldefault('f', p.proowner)
            )

          ) a

          WHERE a.grantee = 0

            AND a.privilege_type = 'EXECUTE'

        ) AS no_public_execute,

        has_function_privilege(

          $2,

          p.oid,

          'EXECUTE'

        ) AS writer_execute

      FROM pg_proc p

      WHERE p.oid = to_regprocedure($1)

    `, [

      signature,

      CONTENT_ROLE,

      CONTENT_SIGNATURES[0]

    ]);

    const f = result.rows[0];

    ensure(

      result.rowCount === 1 &&

      f.security_definer &&

      f.same_owner &&

      f.safe_search_path &&

      f.no_public_execute &&

      f.writer_execute,

      "CONTENT_WRITER_FUNCTION_INVALID"

    );

  }


  const access = await client.query(`

    SELECT

      NOT EXISTS (

        SELECT 1

        FROM pg_class c

        JOIN pg_namespace n
          ON n.oid = c.relnamespace

        WHERE left(n.nspname, 4) = 'lsp_'

          AND c.relkind IN (
            'r','p','v','m','f'
          )

          AND (

            has_table_privilege(

              $1, c.oid,

              'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'

            )

            OR has_any_column_privilege(

              $1, c.oid,

              'SELECT,INSERT,UPDATE,REFERENCES'

            )

          )

      ) AS no_direct_access,

      NOT EXISTS (

        SELECT 1

        FROM pg_namespace n

        WHERE left(n.nspname, 4) = 'lsp_'

          AND has_schema_privilege(
            $1, n.oid, 'CREATE'
          )

      ) AS no_schema_create,

      (

        SELECT COUNT(*)::integer

        FROM pg_proc p

        JOIN pg_namespace n
          ON n.oid = p.pronamespace

        WHERE left(n.nspname, 4) = 'lsp_'

          AND has_schema_privilege(

            $1, n.oid, 'USAGE'

          )

          AND has_function_privilege(

            $1, p.oid, 'EXECUTE'

          )

      ) AS executable_functions

  `, [CONTENT_ROLE]);

  const permissions = access.rows[0];

  ensure(

    permissions.no_direct_access &&

    permissions.no_schema_create &&

    permissions.executable_functions === 2,

    "CONTENT_WRITER_PERMISSION_INVALID"

  );

  return {

    restrictedRoleVerified: true,

    functionsVerified: 2,

    valid: true

  };

}


/* ==========================================
   CONTENT BACKUP ARCHIVE COVERAGE
========================================== */

function verifyContentToc(toc) {

  ensure(

    typeof toc === "string",

    "CONTENT_INVALID_ARCHIVE_TOC"

  );

  const lines = toc

    .split(/\r?\n/)

    .map(line =>

      line.replace(
        /^\s*\d+;\s+\d+\s+\d+\s+/,
        ""
      )

    );

  const required = [

    /^FUNCTION lsp_runtime write_post_v1\(text,\s*text,\s*text,\s*text,\s*bigint,\s*jsonb\)\s/,

    /^FUNCTION lsp_runtime write_inbox_item_v1\(text,\s*text,\s*text,\s*text,\s*bigint,\s*bigint,\s*text,\s*jsonb\)\s/

  ];

  for (const pattern of required) {

    ensure(

      lines.filter(line =>
        pattern.test(line)
      ).length === 1,

      "CONTENT_ARCHIVE_FUNCTION_MISSING"

    );

  }

  return true;

}


module.exports = Object.freeze({

  VERSION,

  CURRENT_MANIFEST,

  REQUIRED_TABLE_COUNT,

  extendV8Tables,

  validManifestPair,

  verifyContentIntegrity,

  assertContentIntegrity,

assertContentProtection,

verifyContentToc

});