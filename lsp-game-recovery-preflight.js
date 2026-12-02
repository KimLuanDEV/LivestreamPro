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



/* ==========================================
   LEGACY FINANCIAL CLOSURE
   V21F.10E.4
========================================== */

async function inspectLegacyFinancialClosure(client) {

  const fs = require("node:fs");
  const crypto = require("node:crypto");

  const file =
    "/opt/render/project/data/users.json";

  const hash = raw => crypto
    .createHash("sha256")
    .update(raw)
    .digest("hex");

  const raw = fs.readFileSync(file);
  const sourceSha256 = hash(raw);
  const users = JSON.parse(raw.toString("utf8"));

  assert.ok(
    users &&
    typeof users === "object" &&
    !Array.isArray(users),
    "INVALID_LEGACY_USERS"
  );

  const archives = await client.query(`
    SELECT actor_scope, receipt
    FROM lsp_runtime.operations
    WHERE operation_type = 'legacy.game.history.archive'
      AND request_id = 'game-history-v1'
  `);

  const archiveMap = new Map(
    archives.rows.map(row =>
      [row.actor_scope, row.receipt]
    )
  );

  const wallets = await client.query(`
    SELECT
      uid,
      coins::text,
      coin_deposit::text,
      coin_sent::text,
      coin_received::text
    FROM lsp_runtime.wallets
  `);

  const walletMap = new Map(
    wallets.rows.map(row =>
      [row.uid, row]
    )
  );

  const fields = {
    coins: "coins",
    coinDeposit: "coin_deposit",
    coinSent: "coin_sent",
    coinReceived: "coin_received"
  };

  const uids = Object.keys(users);

  let pendingOffers = 0;
  let pendingProfit = 0n;
  let completedOffers = 0;
  let invalidOffers = 0;
  let archiveMismatches = 0;
  let walletMismatches = 0;
  let checkedWalletFields = 0;

  for (const uid of uids) {

    const user = users[uid];
    const offer = user?.wheel8DoubleOffer;

    if (offer != null) {

      if (offer.status === "pending") {

        pendingOffers++;

        if (
          Number.isSafeInteger(offer.profit) &&
          offer.profit > 0
        ) {

          pendingProfit += BigInt(offer.profit);

        } else {

          invalidOffers++;

        }

      } else if (offer.status === "completed") {

        completedOffers++;

      } else {

        invalidOffers++;

      }

    }

    const archive = archiveMap.get(
      "archive:game-history:" + uid
    );

    if (
      archive?.ownerUid !== uid ||
      archive.legacyImported !== true ||
      archive.openingBalanceIncluded !== true ||
      archive.sourceSha256 !== sourceSha256
    ) {
      archiveMismatches++;
    }

    const wallet = walletMap.get(uid);

    for (const [legacy, sql] of Object.entries(fields)) {

      const value =
        user?.profile?.[legacy] ?? 0;

      checkedWalletFields++;

      if (
        !user?.profile ||
        !Number.isSafeInteger(value) ||
        value < 0 ||
        String(value) !== wallet?.[sql]
      ) {

        walletMismatches++;

      }

    }

  }

  const sourceUnchanged =
    hash(fs.readFileSync(file)) === sourceSha256;

  const ready =
    sourceUnchanged &&
    uids.length > 0 &&
    archives.rowCount === uids.length &&
    wallets.rowCount === uids.length &&
    pendingOffers === 0 &&
    invalidOffers === 0 &&
    archiveMismatches === 0 &&
    walletMismatches === 0;

  return {

    accounts: uids.length,
    pendingOffers,
    pendingProfit: pendingProfit.toString(),
    completedOffers,
    invalidOffers,
    archiveMismatches,
    checkedWalletFields,
    walletMismatches,
    sourceUnchanged,
    ready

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

const closure =
  await inspectLegacyFinancialClosure(client);

console.log(
  JSON.stringify(closure, null, 2)
);

assert.equal(
  closure.ready,
  true,
  "LEGACY_FINANCIAL_CLOSURE_REQUIRED"
);

console.log(
  "[V21F.10E.4] LEGACY FINANCIAL CLOSURE PASS"
);



/* GLOBAL GAME FINANCIAL CLOSURE V21F.10F.2 */

const recovery = require("./lsp-game-runtime")
  .createGameRecoveryReader({

    run: work => work(client)

  });

const financial = await recovery.assertClear();

console.log(
  JSON.stringify(financial, null, 2)
);

console.log(
  "[V21F.10F.2] GLOBAL GAME FINANCIAL CLOSURE PASS"
);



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
  inspect,
  inspectLegacyFinancialClosure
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