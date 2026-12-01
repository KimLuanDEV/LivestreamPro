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

module.exports = Object.freeze({

  VERSION,

  CURRENT_MANIFEST,

  PREVIOUS_TABLE_COUNT,

  REQUIRED_TABLE_COUNT,

  CLOSURE_TABLE,

  extendV6Tables,

  verifyClosureIntegrity,

  assertClosureIntegrity

});