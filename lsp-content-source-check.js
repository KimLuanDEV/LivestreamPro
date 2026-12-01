"use strict";

const fs = require("node:fs");

const assert = require("node:assert/strict");

const db = require("./lsp-database");

const { readOnly } =
  require("./lsp-runtime-read-integrity");

const DATA_DIR = "/opt/render/project/data";

function readJson(filename) {

  return JSON.parse(

    fs.readFileSync(
      DATA_DIR + "/" + filename,
      "utf8"
    )

  );

}

async function main() {

  const authority =
    require("./lsp-wallet-authority").status();

  assert.equal(
    authority.sqlAuthoritative,
    false
  );

  assert.equal(
    authority.runtimeWriterEnabled,
    false
  );

  const guard = await fetch(

    "http://127.0.0.1:" +
    (process.env.PORT || 10000) +
    "/__lsp_wallet_migration_guard",

    {
      signal: AbortSignal.timeout(5000),
      redirect: "error"
    }

  );

  assert.equal(guard.ok, true);

  assert.equal(

    (await guard.json()).mode,

    "WALLET_MIGRATION_EXCLUSIVE"

  );

  console.log(
    "[CHECK] CONTENT_MAINTENANCE_GUARD PASS"
  );


  const posts = readJson("social_posts.json");

  const inbox = readJson("inbox.json");

  assert.ok(Array.isArray(posts));

  assert.ok(

    inbox &&
    typeof inbox === "object" &&
    !Array.isArray(inbox)

  );


  const result = await readOnly(

    db.getPool(),

    "livestreampro",

    async client => {

      const stagedPosts = await client.query(`

        SELECT payload

        FROM lsp_social_stage.posts

        ORDER BY position

      `);

      const stagedOwners = await client.query(`

        SELECT uid

        FROM lsp_social_stage.inbox_owners

        ORDER BY uid COLLATE "C"

      `);

      const stagedItems = await client.query(`

        SELECT uid, payload

        FROM lsp_social_stage.inbox_items

        ORDER BY
          uid COLLATE "C",
          position

      `);

      const accounts = await client.query(`

        SELECT uid

        FROM lsp_accounts.profiles

      `);

      const accountUids = new Set(

        accounts.rows.map(row => row.uid)

      );


      /* Exact post comparison */

      assert.ok(

        require("node:util").isDeepStrictEqual(

          stagedPosts.rows.map(
            row => row.payload
          ),

          posts

        ),

        "SOCIAL_POST_SOURCE_MISMATCH"

      );

      console.log(
        "[CHECK] SOCIAL_POST_EXACT_COVERAGE PASS"
      );


      /* Verify post IDs and ownership */

      const ids = new Set();

      for (const post of posts) {

        assert.ok(

          typeof post.id === "string" &&
          post.id.length > 0 &&
          post.id.length <= 128 &&
          !ids.has(post.id),

          "INVALID_OR_DUPLICATE_POST_ID"

        );

        assert.ok(

          accountUids.has(post.uid),

          "INVALID_POST_OWNER"

        );

        ids.add(post.id);

      }

      console.log(
        "[CHECK] POST_ID_AND_OWNER_INTEGRITY PASS"
      );


      /* Rebuild original inbox structure */

      const reconstructed = Object.create(null);

      for (const owner of stagedOwners.rows) {

        assert.ok(

          accountUids.has(owner.uid),

          "INVALID_INBOX_OWNER"

        );

        reconstructed[owner.uid] = [];

      }

      for (const row of stagedItems.rows) {

        assert.ok(

          Object.hasOwn(
            reconstructed,
            row.uid
          ),

          "INBOX_OWNER_MISSING"

        );

        reconstructed[row.uid].push(
          row.payload
        );

      }


      assert.ok(

        require("node:util").isDeepStrictEqual(

          Object.fromEntries(
            Object.entries(reconstructed)
          ),

          inbox

        ),

        "INBOX_SOURCE_MISMATCH"

      );

      console.log(
        "[CHECK] INBOX_EXACT_COVERAGE PASS"
      );


      return {

        accounts: accountUids.size,

        posts: posts.length,

        uniquePostIds: ids.size,

        inboxOwners: stagedOwners.rowCount,

        inboxItems: stagedItems.rowCount

      };

    }

  );


  /* Confirm legacy files did not change */

  assert.ok(

    require("node:util").isDeepStrictEqual(

      readJson("social_posts.json"),

      posts

    ),

    "POST_SOURCE_CHANGED"

  );

  assert.ok(

    require("node:util").isDeepStrictEqual(

      readJson("inbox.json"),

      inbox

    ),

    "INBOX_SOURCE_CHANGED"

  );


  console.log(
    "[CHECK] CONTENT_SOURCE_UNCHANGED PASS"
  );

  console.log(JSON.stringify({

    version: "V21E.6A",

    ...result,

    sourceMismatches: 0,

    currentManifest: 8,

    proposedManifest: 9,

    proposedTableCount: 27,

    databaseModified: false,

    productionCutover: false,

    status: "PASS_CONTENT_SOURCE_PREFLIGHT"

  }, null, 2));

}

main()

  .catch(error => {

    console.error(

      "[CONTENT PREFLIGHT] FAILED",

      error.code === "ERR_ASSERTION"

        ? error.message

        : error.code || error.name

    );

    process.exitCode = 1;

  })

  .finally(async () => {

    await db.close();

  });