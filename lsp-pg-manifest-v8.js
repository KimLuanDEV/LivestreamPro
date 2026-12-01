"use strict";

/* ==========================================
   LIVESTREAM PRO MANIFEST V8

   V3.0I.4C.3G.4D.10B.21E.3

   SOCIAL RUNTIME INTEGRITY
========================================== */

const previous = require("./lsp-pg-manifest-v7");

const VERSION = "V3.0I.4C.3G.4D.10B.21E.3";

const CURRENT_MANIFEST = 8;
const REQUIRED_TABLE_COUNT = 24;

const SOCIAL_TABLE =
  "lsp_runtime.relationships";

const ROLE =
  "lsp_social_writer_v1";

function ensure(ok, code) {

  if (!ok) {
    throw Object.assign(
      new Error(code),
      { code }
    );
  }

}


/* ==========================================
   MANIFEST EXTENSION
========================================== */

function extendV7Tables(tables) {

  ensure(
    Array.isArray(tables) &&
    tables.length === 23 &&
    tables[22][0] === "lsp_accounts.closures",
    "INVALID_MANIFEST_V7"
  );

  const names = new Set(
    tables.map(item => item[0])
  );

  ensure(
    names.size === 23 &&
    !names.has(SOCIAL_TABLE),
    "INVALID_SOCIAL_MANIFEST"
  );

  return Object.freeze([

    ...tables.map(item =>
      Object.freeze([...item])
    ),

    Object.freeze([
      SOCIAL_TABLE,
      'uid COLLATE "C"'
    ])

  ]);

}


function validManifestPair(version, count) {

  if (version === 8) {
    return count === 24;
  }

  return previous.validManifestPair(
    version,
    count
  );

}


/* ==========================================
   SOCIAL RELATIONSHIP INTEGRITY
========================================== */

async function verifySocialIntegrity(client) {

  const result = await client.query(`

    WITH edges AS (

      SELECT

        r.uid AS owner_uid,

        v.kind,

        e.target_uid

      FROM lsp_runtime.relationships r

      CROSS JOIN LATERAL (

        VALUES

          ('friends', r.friends),

          ('requests', r.incoming_requests),

          ('blocked', r.blocked_users)

      ) AS v(kind, members)

      CROSS JOIN LATERAL

        unnest(v.members) AS e(target_uid)

    )

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.relationships
      ) AS accounts,

      (
        SELECT COUNT(*)::integer
        FROM edges
        WHERE kind = 'friends'
      ) AS friend_links,

      (
        SELECT COUNT(*)::integer
        FROM edges
        WHERE kind = 'requests'
      ) AS incoming_requests,

      (
        SELECT COUNT(*)::integer
        FROM edges
        WHERE kind = 'blocked'
      ) AS blocked_links,

      (
        SELECT COUNT(*)::integer

        FROM lsp_accounts.profiles p

        LEFT JOIN lsp_runtime.relationships r
          ON r.uid = p.uid

        WHERE r.uid IS NULL

      ) AS missing_relationships,

      (
        SELECT COUNT(*)::integer

        FROM edges e

        LEFT JOIN lsp_accounts.profiles p
          ON p.uid = e.target_uid

        WHERE p.uid IS NULL

      ) AS missing_targets,

      (
        SELECT COUNT(*)::integer
        FROM edges
        WHERE owner_uid = target_uid
           OR target_uid IS NULL
      ) AS invalid_links,

      (
        SELECT COUNT(*)::integer
        FROM (

          SELECT owner_uid, kind, target_uid

          FROM edges

          GROUP BY owner_uid, kind, target_uid

          HAVING COUNT(*) > 1

        ) duplicates

      ) AS duplicate_links,

      (
        SELECT COUNT(*)::integer

        FROM edges e

        WHERE e.kind = 'friends'

          AND NOT EXISTS (

            SELECT 1 FROM edges r

            WHERE r.kind = 'friends'

              AND r.owner_uid = e.target_uid

              AND r.target_uid = e.owner_uid

          )

      ) AS asymmetric_friends,

      (
        SELECT COUNT(*)::integer

        FROM edges e

        WHERE e.kind IN ('friends', 'requests')

          AND EXISTS (

            SELECT 1 FROM edges b

            WHERE b.kind = 'blocked'

              AND (

                (
                  b.owner_uid = e.owner_uid
                  AND b.target_uid = e.target_uid
                )

                OR

                (
                  b.owner_uid = e.target_uid
                  AND b.target_uid = e.owner_uid
                )

              )

          )

      ) AS blocked_relationship_conflicts,

      (
        SELECT COUNT(*)::integer

        FROM edges e

        WHERE EXISTS (

          SELECT 1
          FROM lsp_accounts.closures c

          WHERE c.uid = e.owner_uid
             OR c.uid = e.target_uid

        )

      ) AS closed_account_links,

      (
        SELECT COUNT(*)::integer

        FROM edges e

        WHERE EXISTS (

          SELECT 1
          FROM lsp_deletion_stage.tombstones t

          WHERE t.uid_hash IN (

            encode(
              sha256(convert_to(e.owner_uid, 'UTF8')),
              'hex'
            ),

            encode(
              sha256(convert_to(e.target_uid, 'UTF8')),
              'hex'
            )

          )

        )

      ) AS tombstone_links

  `);

  const report = result.rows[0];

  const inventory = new Set([

    "accounts",
    "friend_links",
    "incoming_requests",
    "blocked_links"

  ]);

  const integrityErrors = Object.entries(report)

    .filter(([key]) => !inventory.has(key))

    .reduce(
      (total, [, value]) =>
        total + Number(value),
      0
    );

  return Object.freeze({

    ...report,

    integrityErrors,

    valid: integrityErrors === 0

  });

}


async function assertSocialIntegrity(client) {

  const report =
    await verifySocialIntegrity(client);

  ensure(
    report.valid === true,
    "SOCIAL_RUNTIME_INTEGRITY_FAILED"
  );

  return report;

}


/* ==========================================
   RESTRICTED WRITER & TRIGGER VERIFICATION
========================================== */

async function assertSocialProtection(client) {

  const roles = await client.query(`

    SELECT

      NOT (

        rolsuper OR
        rolcreatedb OR
        rolcreaterole OR
        rolinherit OR
        rolreplication OR
        rolbypassrls

      ) AS restricted,

      NOT EXISTS (

        SELECT 1
        FROM pg_auth_members m

        WHERE m.member = r.oid

) AS no_membership,

NOT EXISTS (

  SELECT 1

  FROM pg_auth_members m

  WHERE m.roleid = r.oid

    AND (

      m.member = (

        SELECT p.proowner

        FROM pg_proc p

        WHERE p.oid = to_regprocedure(

          'lsp_runtime.mutate_relationship_v1(text,text,text,text)'

        )

      )

      AND m.grantor = 10::oid

      AND m.admin_option = true

      AND m.inherit_option = false

      AND m.set_option = false

    ) IS NOT TRUE

) AS no_unexpected_grantees

FROM pg_roles r

    WHERE rolname = $1

  `, [ROLE]);

ensure(

  roles.rowCount === 1 &&

  roles.rows[0].restricted === true &&

  roles.rows[0].no_membership === true &&

  roles.rows[0].no_unexpected_grantees === true,

  "SOCIAL_WRITER_ROLE_INVALID"

);


  for (const signature of [

    "lsp_runtime.mutate_relationship_v1(text,text,text,text)",

    "lsp_runtime.initialize_relationship_v1()"

  ]) {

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

        ) AS no_public_execute

      FROM pg_proc p

      WHERE p.oid = to_regprocedure($1)

    `, [signature]);

    const row = result.rows[0];

    ensure(
      result.rowCount === 1 &&
      row.security_definer &&
      row.safe_search_path &&
      row.no_public_execute,
      "SOCIAL_RUNTIME_FUNCTION_INVALID"
    );

  }


  const access = await client.query(`

    SELECT

      has_schema_privilege(
        $1, 'lsp_runtime', 'USAGE'
      ) AS schema_usage,

      has_function_privilege(

        $1,

        'lsp_runtime.mutate_relationship_v1(text,text,text,text)',

        'EXECUTE'

      ) AS writer_execute,

      NOT EXISTS (

        SELECT 1

        FROM pg_class c

        JOIN pg_namespace n
          ON n.oid = c.relnamespace

        WHERE left(n.nspname, 4) = 'lsp_'

          AND c.relkind IN ('r','p','v','m','f')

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

  `, [ROLE]);

  const permissions = access.rows[0];

  ensure(

    permissions.schema_usage &&
    permissions.writer_execute &&
    permissions.no_direct_access &&
    permissions.no_schema_create &&
    permissions.executable_functions === 1,

    "SOCIAL_WRITER_PERMISSION_INVALID"

  );


  const trigger = await client.query(`

    SELECT COUNT(*)::integer AS total

    FROM pg_trigger t

    WHERE t.tgrelid =
      'lsp_accounts.profiles'::regclass

      AND t.tgname =
        'account_relationship_init'

      AND t.tgfoid = to_regprocedure(
        'lsp_runtime.initialize_relationship_v1()'
      )

      AND t.tgtype = 5

      AND t.tgenabled IN ('O','A')

      AND NOT t.tgisinternal

      AND t.tgqual IS NULL

      AND t.tgnargs = 0

  `);

  ensure(
    trigger.rows[0].total === 1,
    "SOCIAL_REGISTRATION_TRIGGER_MISSING"
  );

  return Object.freeze({
    restrictedRoleVerified: true,
    functionsVerified: 2,
    registrationTriggerVerified: true,
    valid: true
  });

}


/* ==========================================
   ARCHIVE OBJECT COVERAGE
========================================== */

function verifySocialToc(toc) {

  ensure(
    typeof toc === "string",
    "INVALID_SOCIAL_ARCHIVE_TOC"
  );

  const lines = toc

    .split(/\r?\n/)

    .map(line => line.replace(
      /^\s*\d+;\s+\d+\s+\d+\s+/,
      ""
    ));

  const required = [

    /^FUNCTION lsp_runtime mutate_relationship_v1\(text,\s*text,\s*text,\s*text\)\s/,

    /^FUNCTION lsp_runtime initialize_relationship_v1\(\)\s/,

    /^TRIGGER lsp_accounts profiles account_relationship_init\s/

  ];

  for (const pattern of required) {

    ensure(
      lines.filter(line => pattern.test(line))
        .length === 1,

      "SOCIAL_ARCHIVE_OBJECT_MISSING"
    );

  }

  return true;

}


module.exports = Object.freeze({

  VERSION,

  CURRENT_MANIFEST,

  REQUIRED_TABLE_COUNT,

  SOCIAL_TABLE,

  extendV7Tables,

  validManifestPair,

  verifySocialIntegrity,

  assertSocialIntegrity,

  assertSocialProtection,

  verifySocialToc

});