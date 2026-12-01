"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const runtime = require(
  "./lsp-runtime-transaction"
);

const {

  VERSION,

  normalizeTextPatch,

  createLabProfileRepository

} = require("./lsp-profile-runtime");

const pass = name =>
  console.log("[CHECK]", name, "PASS");


async function main() {

  const authority = require(
    "./lsp-wallet-authority"
  ).status();

  assert.equal(authority.jsonAuthoritative, true);

  assert.equal(authority.runtimeWriterEnabled, false);

  const guard = await fetch(

    "http://127.0.0.1:" +

    (process.env.PORT || 10000) +

    "/__lsp_wallet_migration_guard",

    {
      signal: AbortSignal.timeout(5000)
    }

  );

  assert.equal(guard.ok, true);

  assert.equal(

    (await guard.json()).mode,

    "WALLET_MIGRATION_EXCLUSIVE"

  );

  pass("MAINTENANCE_GUARD");


  const pool = runtime.createLabPool();

  try {

    const uid =

      "runtime-v6-" +

      crypto.randomBytes(16).toString("hex");

    const initial = {

      uid,

      name: "Original Name",

      bio: "Original Bio",

      avatar: "/icons/icon-192.png",

      cover: "/assets/default-cover-v2.jpg",

      level: 7,

      exp: 500,

      verified: false

    };


    /* ======================================
       SYNTHETIC PROFILE FIXTURE

       LAB ONLY
    ====================================== */

    await runtime.transaction(

      pool,

      async client => {

        const identity = await client.query(`

          SELECT current_database() AS db

        `);

        assert.equal(

          identity.rows[0].db,

          "lsp_recovery_lab_v1"

        );

        await client.query(
          "SET LOCAL lock_timeout = '5s'"
        );

        /*
          The recovery lab originally used
          minimal synthetic profile tables.

          Add profile_data only if absent.
          Never execute this on production.
        */

        await client.query(`

          ALTER TABLE lsp_accounts.profiles

          ADD COLUMN IF NOT EXISTS
            profile_data jsonb

        `);

        await client.query(`

          INSERT INTO lsp_accounts.profiles (

            uid,

            profile_data

          )

          VALUES ($1, $2::jsonb)

        `, [

          uid,

          JSON.stringify(initial)

        ]);

        await client.query(`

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

            $1,1000,0,0,0,

            1000,0,0,0,0

          )

        `, [uid]);

      }

    );

    pass("SYNTHETIC_PROFILE_CREATED");


    const repo =
      createLabProfileRepository(pool);

    async function inspect() {

      return runtime.transaction(

        pool,

        async client => {

          const result = await client.query(`

            SELECT

              p.profile_data,

              to_jsonb(w) AS wallet

            FROM lsp_accounts.profiles p

            JOIN lsp_runtime.wallets w

              ON w.uid = p.uid

            WHERE p.uid = $1

          `, [uid]);

          assert.equal(result.rowCount, 1);

          return result.rows[0];

        }

      );

    }

    const before = await inspect();


    /* PROFILE READ */

    assert.deepEqual(

      await repo.getProfile(uid),

      {

        uid,

        name: "Original Name",

        bio: "Original Bio"

      }

    );

    pass("SQL_PROFILE_READ");


    /* CONCURRENT INDEPENDENT UPDATES */

    const results = await Promise.all([

      repo.updateProfile({

        uid,

        changes: {

          name: "New Name"

        },

        expected: {

          name: "Original Name"

        }

      }),

      repo.updateProfile({

        uid,

        changes: {

          bio: "New Bio"

        },

        expected: {

          bio: "Original Bio"

        }

      })

    ]);

    assert.ok(
      results.every(result => result.changed)
    );

    assert.deepEqual(

      await repo.getProfile(uid),

      {

        uid,

        name: "New Name",

        bio: "New Bio"

      }

    );

    pass("CONCURRENT_FIELD_UPDATES_PRESERVED");


    /* STALE UPDATE PROTECTION */

    await assert.rejects(

      repo.updateProfile({

        uid,

        changes: {

          name: "Stale Name"

        },

        expected: {

          name: "Original Name"

        }

      }),

      {
        code: "PROFILE_UPDATE_CONFLICT"
      }

    );

    pass("STALE_PROFILE_UPDATE_DENIED");


    /* REPLAY WITHOUT EXTRA WRITE */

    const replay = await repo.updateProfile({

      uid,

      changes: {

        name: "New Name"

      },

      expected: {

        name: "Original Name"

      }

    });

    assert.equal(replay.changed, false);

    pass("IDENTICAL_PROFILE_REPLAY_NO_WRITE");


    /* PRIVILEGED FIELD PROTECTION */

    for (const field of [

      "uid",

      "level",

      "exp",

      "role",

      "roles",

      "verified",

      "coins",

      "coinReceived",

      "password",

      "accountBlocked"

    ]) {

      await assert.rejects(

        repo.updateProfile({

          uid,

          changes: {

            [field]: "forbidden"

          },

          expected: {

            [field]: null

          }

        }),

        {
          code: "PROFILE_FIELD_NOT_EDITABLE"
        }

      );

    }

    pass("PRIVILEGED_FIELDS_DENIED");


    /* INPUT NORMALIZATION */

    assert.equal(

      normalizeTextPatch({

        name: "a".repeat(100)

      }).name.length,

      20

    );

    assert.equal(

      normalizeTextPatch({

        bio: "b".repeat(1000)

      }).bio.length,

      500

    );

    assert.throws(

      () => normalizeTextPatch({

        name: "   "

      }),

      {
        code: "INVALID_PROFILE_NAME"
      }

    );

    pass("PROFILE_INPUT_NORMALIZATION");


    /* NO REAL ACCOUNT WRITE */

    await assert.rejects(

      repo.updateProfile({

        uid: "not-a-synthetic-account",

        changes: {

          name: "Forbidden"

        },

        expected: {

          name: null

        }

      }),

      {
        code: "LAB_UID_REQUIRED"
      }

    );

    pass("NON_LAB_UID_DENIED");


    /* FINAL STATE RECONCILIATION */

    const after = await inspect();

    assert.deepEqual(

      after.profile_data,

      {

        ...initial,

        name: "New Name",

        bio: "New Bio"

      }

    );

    assert.deepEqual(

      after.wallet,

      before.wallet

    );

    pass("PROFILE_METADATA_AND_WALLET_PRESERVED");


    console.log(JSON.stringify({

      version: VERSION,

      completedChecks: 10,

      concurrentProfileUpdates: 2,

      lostFieldUpdates: 0,

      staleWritesAccepted: 0,

      privilegedWritesAccepted: 0,

      walletModified: false,

      productionDataModified: false,

      productionProfileWriterEnabled: false,

      status:
        "PASS_PROFILE_RUNTIME_REPOSITORY_V1"

    }, null, 2));

  } finally {

    await pool.end();

  }

}

main().catch(error => {

  process.exitCode = 1;

  console.error(

    "[PROFILE RUNTIME TEST] FAILED",

    error.code || error.name,

    error.message

  );

});