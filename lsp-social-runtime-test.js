"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const bcrypt = require("bcrypt");
const { Client } = require("pg");

function pass(name) {
  console.log("[CHECK]", name, "PASS");
}

async function main() {

  assert.equal(
    process.env.LSP_ACCOUNT_LIFECYCLE_SQL_ENABLED,
    "false"
  );

  const url = new URL(process.env.RESTORE_URL);

  assert.equal(
    url.hostname,
    "dpg-dc654a0u01pc73b8oirg-a"
  );

  assert.equal(
    decodeURIComponent(url.username),
    "lsp_restore_user"
  );

  assert.equal(url.pathname, "/lsp_restore_account_v7");
  assert.ok(!url.port || url.port === "5432");

  const client = new Client({

    host: url.hostname,
    port: 5432,
    database: "lsp_restore_account_v7",
    user: "lsp_restore_user",

    password: decodeURIComponent(url.password),

    ssl: {
      rejectUnauthorized: false
    },

    connectionTimeoutMillis: 5000

  });

  await client.connect();

  let active = false;

  try {

    await client.query("BEGIN");

    active = true;

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '30s'"
    );

    const identity = await client.query(`
      SELECT
        current_database() AS db,
        session_user AS username
    `);

    assert.deepEqual(identity.rows[0], {
      db: "lsp_restore_account_v7",
      username: "lsp_restore_user"
    });

    pass("ISOLATED_SOCIAL_TARGET");

    await client.query(
      fs.readFileSync(
        path.join(
          __dirname,
          "lsp-social-runtime-lab.sql"
        ),
        "utf8"
      )
    );

    pass("SOCIAL_RUNTIME_SCHEMA");


    /* Verify imported relationship data */

    const imported = await client.query(`
      SELECT
        COUNT(*)::integer AS accounts,

        COALESCE(
          SUM(cardinality(friends)), 0
        )::integer AS friends,

        COALESCE(
          SUM(cardinality(incoming_requests)), 0
        )::integer AS requests,

        COALESCE(
          SUM(cardinality(blocked_users)), 0
        )::integer AS blocked

      FROM lsp_runtime.relationships
    `);

    const source = await client.query(`
      SELECT
        (
          SELECT COUNT(*)
          FROM lsp_social_stage.relationships
        )::integer AS accounts,

        COUNT(*) FILTER (
          WHERE kind = 'friends'
        )::integer AS friends,

        COUNT(*) FILTER (
          WHERE kind = 'friendRequests'
        )::integer AS requests,

        COUNT(*) FILTER (
          WHERE kind = 'blockedUsers'
        )::integer AS blocked

      FROM lsp_social_stage.edges
    `);

    assert.deepEqual(
      imported.rows[0],
      source.rows[0]
    );

    const coverage = await client.query(`
      SELECT COUNT(*)::integer AS mismatches
      FROM lsp_social_stage.relationships s

      FULL JOIN lsp_runtime.relationships r
        ON r.uid = s.uid

      WHERE s.uid IS NULL
         OR r.uid IS NULL

         OR to_jsonb(r.friends)
            IS DISTINCT FROM
            COALESCE(s.fields->'friends', '[]'::jsonb)

         OR to_jsonb(r.incoming_requests)
            IS DISTINCT FROM
            COALESCE(s.fields->'friendRequests', '[]'::jsonb)

         OR to_jsonb(r.blocked_users)
            IS DISTINCT FROM
            COALESCE(s.fields->'blockedUsers', '[]'::jsonb)
    `);

    assert.equal(coverage.rows[0].mismatches, 0);

    pass("SOCIAL_IMPORT_EXACT_COVERAGE");


    /* Synthetic accounts only */

    const a = "runtime-v6-" +
      crypto.randomBytes(16).toString("hex");

    const b = "runtime-v6-" +
      crypto.randomBytes(16).toString("hex");

    const versions = new Map();

    for (const uid of [a, b]) {

      const version =
        crypto.randomBytes(32).toString("hex");

      const passwordHash =
        await bcrypt.hash(
          crypto.randomBytes(32).toString("hex"),
          10
        );

      const securityHash =
        await bcrypt.hash(
          crypto.randomBytes(32).toString("hex"),
          10
        );

      await client.query(`
        SELECT lsp_accounts.register_account_v1(
          $1::text,
          $2::text,
          $3::text,
          $4::text
        )
      `, [
        uid,
        passwordHash,
        securityHash,
        version
      ]);

      await client.query(`
        INSERT INTO lsp_runtime.relationships(uid)
        VALUES ($1)
      `, [uid]);

      versions.set(uid, version);

    }

    pass("SYNTHETIC_SOCIAL_ACCOUNTS");


    async function mutate(actor, target, action) {

      const result = await client.query(`
        SELECT lsp_runtime.mutate_relationship_lab_v1(
          $1::text,
          $2::text,
          $3::text,
          $4::text
        ) AS result
      `, [
        actor,
        target,
        action,
        versions.get(actor)
      ]);

      return result.rows[0].result;

    }

    async function state(uid) {

      const result = await client.query(`
        SELECT *
        FROM lsp_runtime.relationships
        WHERE uid = $1
      `, [uid]);

      return result.rows[0];

    }

    async function denied(action, expected) {

      await client.query("SAVEPOINT social_denied");

      try {

        await assert.rejects(action, error =>

          error.code === "P0001" &&
          error.message === expected

        );

      } finally {

        await client.query(
          "ROLLBACK TO SAVEPOINT social_denied"
        );

        await client.query(
          "RELEASE SAVEPOINT social_denied"
        );

      }

    }


    /* Cannot accept a nonexistent request */

    await denied(
      () => mutate(b, a, "accept"),
      "SOCIAL_REQUEST_NOT_FOUND"
    );

    pass("FAKE_FRIEND_ACCEPT_DENIED");


    /* Follow */

    const request = await mutate(a, b, "request");

    assert.equal(request.status, "pending");

    assert.ok(
      (await state(b)).incoming_requests.includes(a)
    );

    pass("FOLLOW_REQUEST_CREATED");


    /* Repeated requests must not duplicate */

    const repeat = await mutate(a, b, "request");

    assert.equal(repeat.changed, false);

    pass("DUPLICATE_FOLLOW_PREVENTED");


    /* Accept */

    await mutate(b, a, "accept");

    assert.ok((await state(a)).friends.includes(b));
    assert.ok((await state(b)).friends.includes(a));

    assert.deepEqual(
      (await state(b)).incoming_requests,
      []
    );

    pass("MUTUAL_FRIENDSHIP_CREATED");


    /* Remove friendship */

    await mutate(a, b, "remove");

    assert.deepEqual((await state(a)).friends, []);
    assert.deepEqual((await state(b)).friends, []);

    pass("MUTUAL_FRIENDSHIP_REMOVED");


    /* Cancel outgoing request */

    await mutate(a, b, "request");
    await mutate(a, b, "cancel");

    assert.deepEqual(
      (await state(b)).incoming_requests,
      []
    );

    pass("FOLLOW_CANCELLED");


    /* Reject incoming request */

    await mutate(a, b, "request");
    await mutate(b, a, "reject");

    assert.deepEqual(
      (await state(b)).incoming_requests,
      []
    );

    pass("INCOMING_REQUEST_REJECTED");


    /* Block removes requests in both directions */

    await mutate(a, b, "request");
    await mutate(b, a, "request");

    await mutate(a, b, "block");

    assert.deepEqual((await state(a)).blocked_users, [b]);

    assert.deepEqual((await state(a)).incoming_requests, []);
    assert.deepEqual((await state(b)).incoming_requests, []);

    pass("BLOCK_REMOVES_RELATIONSHIPS");


    /* Blocked user cannot follow */

    await denied(
      () => mutate(b, a, "request"),
      "SOCIAL_RELATIONSHIP_BLOCKED"
    );

    pass("BLOCKED_FOLLOW_DENIED");


    /* Unblock does not restore friends */

    await mutate(a, b, "unblock");

    assert.deepEqual((await state(a)).blocked_users, []);
    assert.deepEqual((await state(a)).friends, []);
    assert.deepEqual((await state(b)).friends, []);

    pass("UNBLOCK_WITHOUT_AUTO_RESTORE");


    /* Verify synthetic wallets remain zero */

    const wallets = await client.query(`
      SELECT COUNT(*)::integer AS total
      FROM lsp_runtime.wallets
      WHERE uid IN ($1, $2)
        AND coins = 0
        AND coin_received = 0
        AND coin_deposit = 0
        AND coin_sent = 0
        AND revision = 0
    `, [a, b]);

    assert.equal(wallets.rows[0].total, 2);

    pass("SOCIAL_WALLET_UNCHANGED");


    /* Roll back schema and synthetic accounts */

    await client.query("ROLLBACK");

    active = false;

    const cleanup = await client.query(`
      SELECT

        to_regclass(
          'lsp_runtime.relationships'
        ) IS NULL AS table_removed,

        to_regprocedure(
          'lsp_runtime.mutate_relationship_lab_v1(text,text,text,text)'
        ) IS NULL AS function_removed,

        NOT EXISTS (
          SELECT 1
          FROM lsp_accounts.profiles
          WHERE uid IN ($1, $2)
        ) AS synthetic_accounts_removed
    `, [a, b]);

    assert.deepEqual(cleanup.rows[0], {
      table_removed: true,
      function_removed: true,
      synthetic_accounts_removed: true
    });

    pass("SOCIAL_LAB_ROLLED_BACK");

    console.log(JSON.stringify({

      version: "V21E.1",

      imported: imported.rows[0],

      relationshipMismatches: 0,

      proposedManifestVersion: 8,

      proposedTableCount: 24,

      relationshipEngineVerified: true,

      syntheticWalletsPreserved: true,

      labRollbackVerified: true,

      productionDataModified: false,

      productionSchemaModified: false,

      status: "PASS_SOCIAL_RELATIONSHIP_LAB"

    }, null, 2));

  } finally {

    if (active) {
      await client.query("ROLLBACK");
    }

    await client.end();

  }

}

main().catch(error => {

  console.error("[SOCIAL RUNTIME]", {
    code: error.code || error.name,
    message:
      error.code === "P0001"
        ? error.message
        : "Social verification failed"
  });

  process.exitCode = 1;

});