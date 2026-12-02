"use strict";

/* ==========================================
   SPIRIT BEAST ARCHIVE MIGRATION V21F.9A
   No reward replay.
   No wallet mutation.
========================================== */

const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  verifyMaintenance,
  verifyBackup,
  verifyWallets,
  readSource
} = require("./lsp-admin-receipt-migration");

const USERS_FILE =
  "/opt/render/project/data/users.json";

const SOURCE_SHA =
  "c5507eccd20533f24720b6b517d1c579b25f7cddfb2e8db2d21fdf39f25258b4";

const BEFORE =
  "92c40c60fc5b46f952da88a0d529d9a3db120521cd8ccb6549394e5bd2d6579d";

const TYPE = "legacy.spirit.archive";
const REQUEST = "spirit-snapshot-v1";

const TYPES = new Set([
  "dragon",
  "tortoise",
  "tiger",
  "fox",
  "wolf",
  "griffin",
  "phoenix",
  "pegasus",
  "serpent",
  "qilin",
  "hydra",
  "leviathan"
]);

function sha(value) {
  return crypto
    .createHash("sha256")
    .update(value)
    .digest("hex");
}

function ensure(ok, code) {
  if (!ok) throw new Error(code);
}

function integer(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

async function main() {

  ensure(
    process.argv[2] === "--apply",
    "INVALID_MIGRATION_MODE"
  );

  const url = new URL(process.env.LSP_DATABASE_URL);

  ensure(
    url.hostname === "dpg-dc60omt6e07s73cdusbg-a" &&
    url.pathname === "/livestreampro" &&
    (!url.port || url.port === "5432"),
    "UNSAFE_DATABASE_TARGET"
  );

  await verifyMaintenance();

  const source = readSource();

  ensure(
    source.sourceSha256 === SOURCE_SHA &&
    Object.keys(source.users).length === 47,
    "SOURCE_SNAPSHOT_CHANGED"
  );

  const archives = new Map();
  const beastIds = new Set();

  const counts = {
    accounts: 47,
    archiveAccounts: 0,
    totalBeasts: 0,
    storedAlive: 0,
    storedDead: 0,
    rewardCycles: 0
  };

  let historicalEarned = 0n;

  const typeCounts = Object.create(null);

  for (const [uid, user] of Object.entries(source.users)) {

    const pets = user.spiritBeasts ?? [];

    ensure(
      Array.isArray(pets) && pets.length <= 4,
      "INVALID_SPIRIT_HABITAT"
    );

    if (!pets.length) continue;

    for (const pet of pets) {

      ensure(
        pet &&
        typeof pet.id === "string" &&
        pet.id.length > 0 &&
        pet.id.length <= 128 &&
        TYPES.has(pet.type) &&
        !beastIds.has(pet.id),
        "INVALID_SPIRIT_IDENTITY"
      );

      for (const field of [
        "createdAt",
        "lastFedAt",
        "lastCleanAt",
        "lastRestAt",
        "nextRewardAt",
        "rewardCycles",
        "totalEarned"
      ]) {

        ensure(
          integer(pet[field]),
          "INVALID_SPIRIT_FIELD_" + field
        );

      }

      ensure(
        pet.rewardCycles <= 90 &&
        typeof pet.dead === "boolean",
        "INVALID_SPIRIT_REWARD_STATE"
      );

      ensure(
        pet.nextRewardAt >= pet.createdAt &&
        pet.lastFedAt >= pet.createdAt &&
        pet.lastCleanAt >= pet.createdAt &&
        pet.lastRestAt >= pet.createdAt,
        "INVALID_SPIRIT_TIMELINE"
      );

      if (pet.careActions != null) {

        ensure(
          typeof pet.careActions === "object" &&
          !Array.isArray(pet.careActions),
          "INVALID_SPIRIT_CARE_STATE"
        );

        for (const action of ["feed", "clean", "rest"]) {

          ensure(
            pet.careActions[action] === undefined ||
            integer(pet.careActions[action]),
            "INVALID_SPIRIT_CARE_TIMESTAMP"
          );

        }

      }

      beastIds.add(pet.id);

      counts.totalBeasts++;
      counts.rewardCycles += pet.rewardCycles;

      if (pet.dead) {
        counts.storedDead++;
      } else {
        counts.storedAlive++;
      }

      historicalEarned += BigInt(pet.totalEarned);

      typeCounts[pet.type] =
        (typeCounts[pet.type] || 0) + 1;

    }

    archives.set("archive:spirit:" + uid, {

      uid,

      pets,

      hash: sha(JSON.stringify([uid, pets]))

    });

  }

  counts.archiveAccounts = archives.size;

  console.log(
    "[CHECK] SPIRIT_SOURCE_VALIDATED PASS"
  );

  const client = await db.getPool().connect();

  let commitAttempted = false;

  try {

    await client.query("BEGIN");

    await client.query(
      "SET LOCAL TIME ZONE 'UTC'"
    );

    await client.query(
      "SET LOCAL synchronous_commit = on"
    );

    await client.query(
      "SET LOCAL lock_timeout = '5s'"
    );

    await client.query(
      "SET LOCAL statement_timeout = '60s'"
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

    const tables = backup
      .manifestTables(9)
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

        (SELECT COUNT(*)::integer
         FROM lsp_runtime.ledger) AS ledger,

        (SELECT COUNT(*)::integer
         FROM lsp_runtime.holds) AS holds

    `);

    assert.deepEqual(financial.rows[0], {
      ledger: 0,
      holds: 0
    });

    function makeReceipt(record, operationId) {

      return {

        operationId,

        operationType: TYPE,

        requestId: REQUEST,

        ownerUid: record.uid,

        sourceSha256: SOURCE_SHA,

        legacyImported: true,

        openingBalanceIncluded: true,

        spiritBeasts: record.pets,

        entries: []

      };

    }

    const existing = await client.query(`

      SELECT

        operation_id::text,
        actor_scope,
        request_id,
        operation_type,
        payload_sha256,
        receipt

      FROM lsp_runtime.operations

      WHERE operation_type = $1
         OR actor_scope LIKE 'archive:spirit:%'

    `, [TYPE]);

    const imported = new Set();

    for (const row of existing.rows) {

      const record = archives.get(row.actor_scope);

      ensure(
        record &&
        row.request_id === REQUEST &&
        row.operation_type === TYPE &&
        row.payload_sha256 === record.hash,
        "SPIRIT_ARCHIVE_CONFLICT"
      );

      assert.deepEqual(
        row.receipt,
        makeReceipt(record, row.operation_id)
      );

      imported.add(row.actor_scope);

    }

    ensure(
      imported.size === 0 ||
      imported.size === archives.size,
      "PARTIAL_SPIRIT_ARCHIVE"
    );

    let inserted = 0;
    let previousBackup = null;

    if (!imported.size) {

      ensure(
        before.databaseFingerprint === BEFORE,
        "UNEXPECTED_DATABASE_FINGERPRINT"
      );

      previousBackup = await verifyBackup(before);

      for (const [scope, record] of archives) {

        const operationId = crypto.randomUUID();

        const receipt =
          makeReceipt(record, operationId);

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

          RETURNING receipt

        `, [

          operationId,
          scope,
          REQUEST,
          TYPE,
          record.hash,
          JSON.stringify(receipt)

        ]);

        ensure(
          result.rowCount === 1,
          "SPIRIT_ARCHIVE_INSERT_FAILED"
        );

        assert.deepEqual(
          result.rows[0].receipt,
          receipt
        );

        inserted++;

      }

    }

    const after =
      await backup.fingerprint(client, 9);

    assert.equal(
      before.tables.length,
      after.tables.length
    );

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

    ensure(
      sha(fs.readFileSync(USERS_FILE)) === SOURCE_SHA,
      "SOURCE_CHANGED_DURING_MIGRATION"
    );

    await verifyMaintenance();

    console.log(
      "[CHECK] WALLET_LEDGER_AND_STAGING_PRESERVED PASS"
    );

    commitAttempted = true;

    const commit = await client.query("COMMIT");

    ensure(
      commit.command === "COMMIT",
      "COMMIT_NOT_CONFIRMED"
    );

    console.log(JSON.stringify({

      version: "V21F.9A",

      ...counts,

      typeCounts,

      historicalEarned: historicalEarned.toString(),

      insertedArchives: inserted,

      alreadyImported: imported.size,

      previousBackup,

      databaseFingerprint:
        after.databaseFingerprint,

      walletModified: false,

      ledgerModified: false,

      stagingModified: false,

      productionCutover: false,

      status: "PASS_SPIRIT_ARCHIVE_MIGRATION"

    }, null, 2));

  } catch (error) {

    if (commitAttempted) {
      throw new Error(
        "SPIRIT_ARCHIVE_COMMIT_OUTCOME_UNKNOWN"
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
      "[SPIRIT MIGRATION]",
      error.code || error.message
    );
    process.exitCode = 1;
  })
  .finally(() => db.close());