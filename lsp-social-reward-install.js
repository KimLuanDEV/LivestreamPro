"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");
const policy = require("./lsp-pg-manifest-v9");

const {
  verifyMaintenance,
  verifyBackup,
  verifyWallets,
  readSource
} = require("./lsp-admin-receipt-migration");

const SIGNATURE =
  "lsp_runtime.write_post_v1(text,text,text,text,bigint,jsonb)";

const USERS_FILE =
  "/opt/render/project/data/users.json";

const sha = value => crypto
  .createHash("sha256")
  .update(value)
  .digest("hex");

const normalize = text =>
  text.replace(/\r\n/g, "\n").trim();

function ensure(ok, code) {
  if (!ok) throw new Error(code);
}

function replaceOnce(text, anchor, replacement) {

  ensure(
    text.split(anchor).length === 2,
    "UNEXPECTED_POST_FUNCTION_SOURCE"
  );

  return text.replace(
    anchor,
    () => replacement
  );

}

async function readFunction(client) {

  const result = await client.query(`

    SELECT

      pg_get_functiondef(oid) AS definition,

      prosrc AS body,

      proowner::text AS owner,

      proacl::text AS acl,

      prosecdef,

      proconfig

    FROM pg_proc

    WHERE oid = to_regprocedure($1)

  `, [SIGNATURE]);

  ensure(
    result.rowCount === 1,
    "POST_FUNCTION_NOT_FOUND"
  );

  return result.rows[0];

}

async function main() {

  ensure(
    process.argv[2] === "--install",
    "INVALID_INSTALL_MODE"
  );

  const url = new URL(
    process.env.LSP_DATABASE_URL
  );

  ensure(

    url.hostname ===
      "dpg-dc60omt6e07s73cdusbg-a" &&

    url.pathname === "/livestreampro" &&

    (!url.port || url.port === "5432"),

    "UNSAFE_DATABASE_TARGET"

  );

  await verifyMaintenance();

  const source = readSource();

  const claims = [];

  for (const [uid, user] of Object.entries(source.users)) {

    const mission =
      user.profile?.dailyMissions?.socialPost;

    if (mission == null) continue;

    ensure(

      /^\d{4}-\d{2}-\d{2}$/.test(mission.day) &&

      typeof mission.postId === "string" &&

      mission.postId.length >= 1 &&

      mission.postId.length <= 128 &&

      mission.reward === 100 &&

      Number.isFinite(
        Date.parse(mission.completedAt)
      ),

      "INVALID_DAILY_MISSION"

    );

    const day = new Intl.DateTimeFormat("en-CA", {

      timeZone: "Asia/Ho_Chi_Minh",

      year: "numeric",

      month: "2-digit",

      day: "2-digit"

    }).format(new Date(mission.completedAt));

    ensure(
      day === mission.day,
      "DAILY_MISSION_DAY_MISMATCH"
    );

    claims.push({
      uid,
      ...mission
    });

  }

  ensure(
    claims.length === 27,
    "DAILY_MISSION_SOURCE_CHANGED"
  );

  const sql = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-content-runtime-production.sql"
    ),

    "utf8"

  );

  const start = sql.indexOf(
    "CREATE FUNCTION lsp_runtime.write_post_v1("
  );

  ensure(start >= 0, "POST_SQL_SOURCE_MISSING");

  const originalBody = normalize(

    sql.slice(start).split("$function$")[1]

  );

  const extension = fs.readFileSync(

    path.join(
      __dirname,
      "lsp-social-reward-extension.sql"
    ),

    "utf8"

  ).trim();

  ensure(

    extension.startsWith(
      "/* LSP_ATOMIC_SOCIAL_REWARD_V1 */"
    ),

    "INVALID_REWARD_EXTENSION"

  );

  let patched = replaceOnce(

    originalBody,

    "'create',",

    "'create',\n       'create_rewarded',\n       'gift_post',"

  );

  patched = replaceOnce(

    patched,

    "IF p_action = 'create' THEN\n\n    v_owner := p_actor;",

    "IF p_action IN ('create','create_rewarded') THEN\n\n    v_owner := p_actor;"

  );

  patched = replaceOnce(

    patched,

    "IF p_action = 'create' THEN\n\n    IF p_expected_revision",

    extension +
      "\n\n  IF p_action = 'create' THEN\n\n    IF p_expected_revision"

  );


  const client = await db.getPool().connect();

  let commitAttempted = false;

  try {

    await client.query("BEGIN");

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '60s'"
    );

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    const identity = await client.query(`

      SELECT

        current_database() AS db,

        current_setting('fsync') AS fsync,

        COALESCE((

          SELECT ssl
          FROM pg_stat_ssl
          WHERE pid = pg_backend_pid()

        ), false) AS tls

    `);

    assert.deepEqual(identity.rows[0], {
      db: "livestreampro",
      fsync: "on",
      tls: true
    });

    for (const id of [303001, 303007]) {

      const lock = await client.query(`

        SELECT pg_try_advisory_xact_lock(
          $1::bigint
        ) AS locked

      `, [id]);

      ensure(
        lock.rows[0].locked,
        "MIGRATION_LOCK_BUSY"
      );

    }

    const tables = backup.manifestTables(9)
      .map(([name]) => name);

    await client.query(

      "LOCK TABLE " +

      tables.join(", ") +

      " IN SHARE ROW EXCLUSIVE MODE"

    );

    const before =
      await backup.fingerprint(client, 9);

    await verifyWallets(client, source.users);

    const financial = await client.query(`

      SELECT

        (
          SELECT COUNT(*)::integer
          FROM lsp_runtime.ledger
        ) AS ledger,

        (
          SELECT COUNT(*)::integer
          FROM lsp_runtime.holds
        ) AS holds,

        (
          SELECT COUNT(*)::integer
          FROM lsp_runtime.operations

          WHERE operation_type NOT IN (
            'legacy.admin.receipt',
            'legacy.social.daily'
          )
        ) AS runtime_operations

    `);

    assert.deepEqual(financial.rows[0], {

      ledger: 0,

      holds: 0,

      runtime_operations: 0

    });

    const backupFilename = verifyBackup(before);

    const original = await readFunction(client);

ensure(

  normalize(original.body) === originalBody ||

  normalize(original.body) === normalize(patched) ||

[
  "6e8d09f3ec656aa0e87759368df6f2fcf6a1c93c616a3b078ec6f8fcdbb96797",

  "a00ca132abaa409b98996616b1c3f279d0d6e439dac4e697ef0432fa0a2e2fc8"

].includes(sha(original.definition)),

  "POST_FUNCTION_SOURCE_MISMATCH"

);

    await policy.assertContentProtection(client);


    /* Install only verified extension */

    if (normalize(original.body) !== normalize(patched)) {

      const definition = replaceOnce(

        original.definition,

        original.body,

        "\n" + patched + "\n"

      );

      await client.query(definition);

    }

    const updated = await readFunction(client);

    assert.equal(
      normalize(updated.body),
      normalize(patched)
    );

    for (const key of [

      "owner",
      "acl",
      "prosecdef",
      "proconfig"

    ]) {

      assert.deepEqual(
        updated[key],
        original[key]
      );

    }

    console.log(
      "[CHECK] ATOMIC_POST_FUNCTION_INSTALLED PASS"
    );


    /* Import historical daily claims - no wallet changes */

    let inserted = 0;

    for (const claim of claims) {

      const operationId = crypto.randomUUID();

      const scope =
        "mission:social:" + claim.uid;

      const hash = sha(JSON.stringify([

        claim.uid,

        claim.day,

        claim.postId,

        claim.reward,

        claim.completedAt

      ]));

      const receipt = {

        operationId,

        operationType: "legacy.social.daily",

        actorUid: claim.uid,

        requestId: claim.day,

        day: claim.day,

        postId: claim.postId,

        amount: "100",

        completedAt: claim.completedAt,

        openingBalanceIncluded: true,

        legacyImported: true,

        entries: []

      };

      const result = await client.query(`

        INSERT INTO lsp_runtime.operations (

          operation_id,

          actor_scope,

          request_id,

          operation_type,

          payload_sha256,

          receipt

        )

        VALUES ($1,$2,$3,$4,$5,$6::jsonb)

        ON CONFLICT (
          actor_scope,
          request_id
        )

        DO NOTHING

      `, [

        operationId,

        scope,

        claim.day,

        "legacy.social.daily",

        hash,

        JSON.stringify(receipt)

      ]);

      inserted += result.rowCount;

      const saved = await client.query(`

        SELECT

          operation_id::text,

          operation_type,

          payload_sha256,

          receipt

        FROM lsp_runtime.operations

        WHERE actor_scope = $1

          AND request_id = $2

      `, [scope, claim.day]);

      ensure(
        saved.rowCount === 1,
        "DAILY_CLAIM_MISSING"
      );

      const row = saved.rows[0];

      assert.equal(
        row.operation_type,
        "legacy.social.daily"
      );

      assert.equal(row.payload_sha256, hash);

      assert.deepEqual(row.receipt, {

        ...receipt,

        operationId: row.operation_id

      });

    }

    console.log(
      "[CHECK] HISTORICAL_DAILY_CLAIMS_PRESERVED PASS"
    );

    await policy.assertContentProtection(client);

    const after =
      await backup.fingerprint(client, 9);

    for (let i = 0; i < before.tables.length; i++) {

      const old = before.tables[i];
      const current = after.tables[i];

      if (old.name === "lsp_runtime.operations") {

        assert.equal(current.name, old.name);

        assert.equal(
          current.records,
          old.records + inserted
        );

      } else {

        assert.deepEqual(current, old);

      }

    }

    const verified = await client.query(`

      SELECT COUNT(*)::integer AS count

      FROM lsp_runtime.operations

      WHERE operation_type = 'legacy.social.daily'

    `);

    assert.equal(
      verified.rows[0].count,
      claims.length
    );

    ensure(

      sha(fs.readFileSync(USERS_FILE)) ===
        source.sourceSha256,

      "LEGACY_SOURCE_CHANGED"

    );

    await verifyMaintenance();

    console.log(
      "[CHECK] WALLET_AND_LEDGER_PRESERVED PASS"
    );

    commitAttempted = true;

    const commit = await client.query("COMMIT");

    ensure(
      commit.command === "COMMIT",
      "COMMIT_NOT_CONFIRMED"
    );

    console.log(JSON.stringify({

      version: "V21F.5B",

      manifestVersion: 9,

      historicalClaims: claims.length,

      imported: inserted,

      previousBackup: backupFilename,

      databaseFingerprint:
        after.databaseFingerprint,

      functionSha256:
        sha(updated.definition),

      walletModified: false,

      ledgerModified: false,

      productionCutover: false,

      status: "PASS_ATOMIC_SOCIAL_REWARD_INSTALL"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {

      throw new Error(
        "REWARD_INSTALL_COMMIT_OUTCOME_UNKNOWN"
      );

    }

    try {
      await client.query("ROLLBACK");
    } catch {}

    throw error;

  } finally {

    client.release(true);

  }

}

main()

  .catch(error => {

console.error(
  "[SOCIAL REWARD INSTALL]",
  JSON.stringify({
    code: error.code || null,
    message: error.message,
    detail: error.detail || null,
    hint: error.hint || null,
    position: error.position || null,
    internalPosition: error.internalPosition || null,
    where: error.where || null
  }, null, 2)
);
    process.exitCode = 1;

  })

  .finally(async () => {

    await db.close();

  });