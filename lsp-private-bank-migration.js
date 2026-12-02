"use strict";

const fs = require("node:fs");
const path = require("node:path");

const db = require("./lsp-database");
const backup = require("./lsp-pg-backup");

const {
  verifyMaintenance
} = require("./lsp-admin-receipt-migration");

const {
  inspectLegacyFinancialClosure
} = require("./lsp-game-recovery-preflight");

const VERSION = "V21F.11C.3";

function need(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

async function verifyManifest(client, expected) {

  const selected =
    await backup.selectBackupManifest(client);

  const inventory = await client.query(`
    SELECT n.nspname || '.' || c.relname AS name,
           c.relkind AS kind
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n
      ON n.oid = c.relnamespace
    WHERE left(n.nspname, 3) <> 'pg_'
      AND n.nspname <> 'information_schema'
      AND c.relkind IN ('r','p','f','m')
  `);

  const actual = inventory.rows
    .map(row => row.name)
    .sort();

  const required = backup.manifestTables(expected)
    .map(([name]) => name)
    .sort();

  console.log("[MANIFEST CHECK]", {
    expected,
    selected: selected ?? null,
    selectedType: typeof selected,
    actualTables: actual.length,
    requiredTables: required.length,
    missing: required.filter(x => !actual.includes(x)),
    unexpected: actual.filter(x => !required.includes(x))
  });

  need(
    inventory.rows.every(row => row.kind === "r") &&
    JSON.stringify(actual) === JSON.stringify(required),
    "MANIFEST_INVENTORY_MISMATCH"
  );

  need(
    selected === expected ||
    selected === String(expected),
    "MANIFEST_SELECTOR_MISMATCH"
  );

}

async function main() {

  need(
    process.env.LSP_BANK_SQL_ENABLED === "false",
    "BANK_WRITER_MUST_BE_DISABLED"
  );

  await verifyMaintenance();

  const client = await db.getPool().connect();

  try {

    await client.query(
      "BEGIN ISOLATION LEVEL SERIALIZABLE"
    );

    await client.query("SET LOCAL TIME ZONE 'UTC'");
    await client.query("SET LOCAL synchronous_commit = on");
    await client.query("SET LOCAL statement_timeout = '30s'");

    const lock = await client.query(`
      SELECT pg_try_advisory_xact_lock(
        303007::bigint
      ) AS locked
    `);

    need(lock.rows[0].locked, "BACKUP_LOCK_BUSY");

    const target = await client.query(
      "SELECT current_database() AS name"
    );

    need(
      target.rows[0].name === "livestreampro",
      "UNEXPECTED_DATABASE"
    );

    /* VERIFY EXISTING MANIFEST */

    await verifyManifest(client, 9);

    const before = await backup.fingerprint(client, 9);

    /* VERIFY PREVIOUS BACKUP */

    const state = JSON.parse(fs.readFileSync(
      path.join(backup.BACKUP_DIR, "scheduler-state.json"),
      "utf8"
    ));

    const last = state.lastBackup;

    const age = Date.now() -
      Date.parse(last?.verifiedAt);

    need(
      last &&
      backup.BACKUP_PATTERN.test(last.filename) &&
      last.manifestVersion === 9 &&
      last.tablesVerified === 27 &&
      last.databaseFingerprint === before.databaseFingerprint &&
      age >= 0 &&
      age < 7200000 &&
      state.receipts[last.filename]?.sha256 === last.sha256,
      "VERIFIED_V9_BACKUP_REQUIRED"
    );

    const encrypted = backup.readEncryptedFile(
      path.join(backup.BACKUP_DIR, last.filename)
    );

    need(
      backup.sha256(encrypted) === last.sha256,
      "BACKUP_HASH_MISMATCH"
    );

    const metadata = backup.verifyEncrypted(
      encrypted,
      backup.getKey()
    );

    need(
      backup.readManifestVersion(metadata) === 9 &&
      metadata.databaseFingerprint === before.databaseFingerprint,
      "BACKUP_FINGERPRINT_MISMATCH"
    );

    console.log("[CHECK] V9_BACKUP_VERIFIED PASS");

    /* VERIFY LEGACY DATA */

    const closure =
      await inspectLegacyFinancialClosure(client);

    need(closure.ready, "LEGACY_CLOSURE_REQUIRED");

    const source =
      "/opt/render/project/data/users.json";

    const raw = fs.readFileSync(source);
    const sourceHash = backup.sha256(raw);
    const users = JSON.parse(raw.toString("utf8"));

    const records = [];

    for (const [uid, user] of Object.entries(users)) {

      const bank = user?.profile?.bankDefault;

      if (bank == null) continue;

      need(
        typeof bank === "object" &&
        !Array.isArray(bank) &&
        Object.keys(bank).length === 3,
        "INVALID_LEGACY_BANK"
      );

      for (const [key, max] of [
        ["name", 128],
        ["account", 128],
        ["owner", 160]
      ]) {

        need(
          typeof bank[key] === "string" &&
          bank[key].trim().length > 0 &&
          bank[key].length <= max &&
          !/[\x00-\x1f\x7f]/.test(bank[key]),
          "INVALID_LEGACY_BANK_FIELD"
        );

      }

      records.push({
        uid,
        name: bank.name,
        account: bank.account,
        owner: bank.owner
      });

    }

    /* CREATE SCHEMA */

    const schema = fs.readFileSync(
      path.join(__dirname, "lsp-private-bank-v10.sql"),
      "utf8"
    );

    const body = schema.match(
      /^\s*BEGIN\s*;([\s\S]*?)COMMIT\s*;\s*$/i
    );

    need(
      body &&
      !/\b(?:COMMIT|ROLLBACK|BEGIN)\s*;/i.test(body[1]),
      "INVALID_BANK_SCHEMA_FILE"
    );

    await client.query(body[1]);

    /* IMPORT BANK DEFAULTS */

    for (const bank of records) {

      const result = await client.query(`
        INSERT INTO lsp_accounts.bank_defaults (
          uid,
          bank_name,
          account_number,
          account_owner
        )
        VALUES ($1,$2,$3,$4)
      `, [
        bank.uid,
        bank.name,
        bank.account,
        bank.owner
      ]);

      need(result.rowCount === 1, "BANK_INSERT_FAILED");

    }

    /* VERIFY IMPORT */

    const result = await client.query(`
      SELECT uid,
        bank_name AS name,
        account_number AS account,
        account_owner AS owner
      FROM lsp_accounts.bank_defaults
    `);

    const expected = new Map(
      records.map(row => [row.uid, row])
    );

    need(
      result.rowCount === records.length,
      "BANK_COUNT_MISMATCH"
    );

    for (const row of result.rows) {

      const bank = expected.get(row.uid);

      need(
        bank &&
        row.name === bank.name &&
        row.account === bank.account &&
        row.owner === bank.owner,
        "BANK_DATA_MISMATCH"
      );

    }

    /* VERIFY NEW MANIFEST */

    await verifyManifest(client, 10);

    const after = await backup.fingerprint(client, 10);

    need(
      JSON.stringify(after.tables.slice(0, 27)) ===
      JSON.stringify(before.tables),
      "EXISTING_TABLES_CHANGED"
    );

    await verifyMaintenance();

    need(
      backup.sha256(fs.readFileSync(source)) === sourceHash,
      "LEGACY_SOURCE_CHANGED"
    );

    const commit = await client.query("COMMIT");

    need(
      commit.command === "COMMIT",
      "COMMIT_UNCONFIRMED"
    );

    console.log(JSON.stringify({

      version: VERSION,
      accounts: Object.keys(users).length,
      importedBanks: records.length,
      verifiedBanks: result.rowCount,
      mismatches: 0,
      manifestVersion: 10,
      tablesVerified: 28,
      existingTablesUnchanged: true,
      sourceUnchanged: true,
      walletModified: false,
      ledgerModified: false,
      productionCutover: false,
      status: "PASS_PRIVATE_BANK_MIGRATION"

    }, null, 2));

  } catch (error) {

    await client.query("ROLLBACK").catch(() => {});
    throw error;

  } finally {

    client.release(true);

  }

}

main().catch(error => {

  console.error(
    "[BANK MIGRATION FAILED]",
    error.code || "MIGRATION_ERROR"
  );

  process.exitCode = 1;

}).finally(() => db.close());