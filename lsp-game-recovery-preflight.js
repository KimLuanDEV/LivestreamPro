"use strict";

const assert = require("node:assert/strict");

const db = require("./lsp-database");

const VERSION = "V21F.10B";

async function inspect(client) {

  const result = await client.query(`

    SELECT

      (
        SELECT COUNT(*)::integer
        FROM lsp_accounts.profiles
      ) AS accounts,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.operations
        WHERE operation_type =
          'legacy.game.history.archive'
      ) AS archives,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.operations o

        WHERE o.operation_type =
          'game.round.open'

        AND NOT EXISTS (

          SELECT 1

          FROM lsp_runtime.operations t

          WHERE t.actor_scope = o.actor_scope

            AND t.operation_type IN (
              'game.round.settle',
              'game.round.cancel'
            )

        )

      ) AS unfinished_rounds,

      (
        SELECT COUNT(*)::integer

        FROM lsp_runtime.holds

        WHERE status = 'reserved'

      ) AS reserved_holds,

      (
        SELECT COUNT(*)::integer
        FROM lsp_runtime.ledger
      ) AS ledger_entries

  `);

  const row = result.rows[0];

  const coverage = await client.query(`

    SELECT COUNT(*)::integer AS missing

    FROM lsp_accounts.profiles p

    WHERE NOT EXISTS (

      SELECT 1

      FROM lsp_runtime.operations o

      WHERE o.actor_scope =
        'archive:game-history:' || p.uid

      AND o.request_id = 'game-history-v1'

      AND o.operation_type =
        'legacy.game.history.archive'

      AND o.receipt->>'ownerUid' = p.uid

      AND o.receipt->'legacyImported' =
        'true'::jsonb

      AND jsonb_typeof(
        o.receipt->'dtpHistory'
      ) = 'array'

      AND jsonb_typeof(
        o.receipt->'timeRaceHistory'
      ) = 'array'

      AND o.receipt->'entries' = '[]'::jsonb

    )

  `);

  return {

    version: VERSION,

    ...row,

    missingArchives:
      coverage.rows[0].missing,

    walletModified: false,

    ledgerModified: false

  };

}

async function main() {

  const {

    verifyMaintenance

  } = require("./lsp-admin-receipt-migration");

  await verifyMaintenance();

  const client = await db.getPool().connect();

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    const report = await inspect(client);

    console.log(
      JSON.stringify(report, null, 2)
    );

    assert.equal(report.accounts, 47);

    assert.equal(report.archives, 47);

    assert.equal(report.missingArchives, 0);

    assert.equal(report.unfinished_rounds, 0);

    assert.equal(report.reserved_holds, 0);

    assert.equal(report.ledger_entries, 0);

    await client.query("ROLLBACK");

    console.log(

      "[GAME RECOVERY V21F.10B] " +
      "SQL BASELINE PASS"

    );

  } catch (error) {

    await client.query("ROLLBACK")
      .catch(() => {});

    throw error;

  } finally {

    client.release(true);

  }

}

module.exports = Object.freeze({
  inspect
});

if (require.main === module) {

  main()

    .catch(error => {

      console.error(

        "[GAME RECOVERY]",

        error.code || error.message

      );

      process.exitCode = 1;

    })

    .finally(() => db.close());

}