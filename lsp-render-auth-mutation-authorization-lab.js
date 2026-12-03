
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const crypto = require("node:crypto");
const Module = require("node:module");
const { performance } = require("node:perf_hooks");

const VERSION = "V22.0D.3B.7D.2B.1";
const JOURNAL = "gift-pk-reconciliation-required.json";
const INTENT = "auth-mutation-intent.json";
const PARENT = "lsp-render-gift-pk-parent-recovery-lab.js";
const PIN = "5487d7df7272736afd82c62d0e1baf5e8b83814f077ba8d68f0b02d107376b37";
const hash = x => crypto.createHash("sha256").update(x).digest("hex");
const hex = x => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);

function loadParent() {
  const filename = path.join(__dirname, PARENT);
  const bytes = fs.readFileSync(filename);
  assert.equal(hash(bytes), PIN, "PARENT_SOURCE_CHANGED");
  let s = bytes.toString("utf8");
  const needle = "\nmain().catch(error => {";
  assert.equal(s.split(needle).length, 2);
  s = s.replace(needle, "\nif (require.main === module) main().catch(error => {");
  const m = new Module(filename, module);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(__dirname);
  m._compile(s + "\nmodule.exports = { guard, createFence, writeExclusive };\n", filename);
  m.exports.guard();
  return m.exports;
}

// Exact issue_device SQL parameter contract, not an HTTP payload.
function scope(params) {
  assert.ok(Array.isArray(params) && params.length === 7);
  const [uid, action, version, newHash, newVersion, digest, prior] = params;
  assert.match(uid, /^runtime-v6-[a-f0-9]{32}$/);
  assert.equal(action, "issue_device");
  assert.ok(typeof version === "string" && version.length > 0 && version.length <= 256);
  assert.equal(newHash, null);
  assert.equal(newVersion, null);
  assert.ok(hex(digest));
  assert.ok(prior === null || (hex(prior) && prior !== digest));
  return JSON.stringify([uid, action, version, null, null, digest, prior]);
}

// Offline contract only: no IPC, SQL or application writer is enabled.
function createAuthorization({ parent, directory, verifyDirectory, verifyLock, now = () => performance.now() }) {
  const initial = verifyDirectory();
  const fence = parent.createFence({ directory, verifyDirectory });
  let state = "NEW", capability, record, intentHash, deadline;
  const journalPath = path.join(directory, JOURNAL);
  const intentPath = path.join(directory, INTENT);
  function sameDirectory() {
    const st = verifyDirectory();
    assert.equal(st.dev, initial.dev);
    assert.equal(st.ino, initial.ino);
  }
  function evidence() {
    sameDirectory();
    assert.equal(hash(fs.readFileSync(journalPath)), record.journalSha256, "JOURNAL_CHANGED");
    assert.equal(hash(fs.readFileSync(intentPath)), intentHash, "INTENT_CHANGED");
  }
  async function checkLock() {
    assert.equal(await verifyLock(), true, "PARENT_LOCK_REQUIRED");
  }
  async function issue(params, baselineSha256) {
    assert.equal(state, "NEW", "GRANT_ALREADY_USED");
    state = "PREPARING";
    try {
      const bound = scope(params);
      assert.ok(hex(baselineSha256));
      const operationId = crypto.randomUUID();
      record = await fence.prepareMutation({ stage: "auth", operationId, verifyLock });
      sameDirectory();
      parent.writeExclusive(intentPath, {
        version: VERSION, operationId, stage: "auth", action: "issue_device",
        params: JSON.parse(bound), baselineSha256,
        journalSha256: record.journalSha256
      });
      intentHash = hash(fs.readFileSync(intentPath));
      await checkLock();
      evidence();
      deadline = now() + 30000;
      capability = Object.freeze({ operationId });
      state = "ISSUED";
      return capability;
    } catch (e) { state = "DENIED"; throw e; }
  }
  async function advance(expected, next, grant, params) {
    assert.equal(state, expected, "INVALID_GRANT_STATE");
    state = "CHECKING"; // reserve synchronously, before any await
    try {
      assert.equal(grant, capability, "INVALID_CAPABILITY");
      assert.ok(now() <= deadline, "GRANT_EXPIRED");
      evidence();
      const intent = JSON.parse(fs.readFileSync(intentPath, "utf8"));
      assert.equal(scope(params), scope(intent.params), "SCOPE_MISMATCH");
      await checkLock();
      assert.ok(now() <= deadline, "GRANT_EXPIRED");
      evidence();
      state = next;
      return true;
    } catch (e) { state = "DENIED"; throw e; }
  }
  return Object.freeze({
    issue,
    authorizeMutation: (g, p) => advance("ISSUED", "MUTATION_AUTHORIZED", g, p),
    authorizeCommit: (g, p) => advance("MUTATION_AUTHORIZED", "COMMIT_ATTEMPTED", g, p),
    status: () => state
  });
}

async function main() {
  assert.equal(process.argv[2], "--check");
  const parent = loadParent();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "lsp-auth-grant-"));
  let passed = 0;
  const params = ["runtime-v6-" + "a".repeat(32), "issue_device", "legacy", null, null, "b".repeat(64), null];
  const baseline = hash("offline baseline fixture");
  const pass = name => { passed++; console.log("[AUTH GRANT CHECK]", name, "PASS"); };
  function fixture() {
    const directory = fs.mkdtempSync(path.join(root, "case-"));
    let lock = true, tick = 0, calls = 0, failAt = Infinity;
    const verifyDirectory = () => {
      const st = fs.lstatSync(directory);
      assert.ok(st.isDirectory() && !st.isSymbolicLink());
      assert.equal(fs.realpathSync(directory), directory);
      assert.equal(st.mode & 0o077, 0);
      return st;
    };
    const api = createAuthorization({ parent, directory, verifyDirectory,
      verifyLock: async () => { calls++; return lock && calls < failAt; }, now: () => tick });
    return { api, directory, lose: () => { lock = false; }, expire: () => { tick = 31000; }, failAt: n => { failAt = n; } };
  }
  try {
    let f = fixture(); f.lose();
    await assert.rejects(() => f.api.issue(params, baseline));
    assert.equal(fs.existsSync(path.join(f.directory, JOURNAL)), false);
    pass("LOCK_REQUIRED_BEFORE_JOURNAL");

    f = fixture(); f.failAt(2);
    await assert.rejects(() => f.api.issue(params, baseline));
    assert.ok(fs.existsSync(path.join(f.directory, JOURNAL)));
    pass("LOCK_LOSS_AFTER_ARM_PRESERVES_JOURNAL");

    f = fixture(); const g = await f.api.issue(params, baseline);
    assert.ok(fs.existsSync(path.join(f.directory, JOURNAL)));
    assert.ok(fs.existsSync(path.join(f.directory, INTENT)));
    pass("JOURNAL_AND_INTENT_BEFORE_GRANT");
    await assert.rejects(() => f.api.issue(params, baseline));
    pass("SECOND_GRANT_DENIED");
    assert.equal(await f.api.authorizeMutation(g, params), true);
    await assert.rejects(() => f.api.authorizeMutation(g, params));
    pass("MUTATION_REPLAY_DENIED");
    assert.equal(await f.api.authorizeCommit(g, params), true);
    await assert.rejects(() => f.api.authorizeCommit(g, params));
    assert.equal(f.api.status(), "COMMIT_ATTEMPTED");
    assert.ok(fs.existsSync(path.join(f.directory, JOURNAL)));
    pass("COMMIT_ONCE_NO_AUTO_CLEAR_OR_RETRY");

    for (const [name, modify] of [
      ["FOREIGN_UID_DENIED", p => { p[0] = "runtime-v6-" + "c".repeat(32); }],
      ["FOREIGN_DIGEST_DENIED", p => { p[5] = "d".repeat(64); }],
      ["AUTH_VERSION_MISMATCH_DENIED", p => { p[2] = "other"; }]
    ]) {
      f = fixture(); const grant = await f.api.issue(params, baseline);
      const changed = [...params]; modify(changed);
      await assert.rejects(() => f.api.authorizeMutation(grant, changed), /SCOPE_MISMATCH/);
      assert.equal(f.api.status(), "DENIED");
      pass(name);
    }
    f = fixture(); const forged = await f.api.issue(params, baseline);
    await assert.rejects(() => f.api.authorizeMutation({...forged}, params), /INVALID_CAPABILITY/);
    pass("FORGED_GRANT_DENIED");
    f = fixture(); const stale = await f.api.issue(params, baseline); f.expire();
    await assert.rejects(() => f.api.authorizeMutation(stale, params), /GRANT_EXPIRED/);
    pass("EXPIRED_GRANT_DENIED");
    f = fixture(); const tampered = await f.api.issue(params, baseline);
    fs.appendFileSync(path.join(f.directory, JOURNAL), " ");
    await assert.rejects(() => f.api.authorizeMutation(tampered, params), /JOURNAL_CHANGED/);
    pass("JOURNAL_TAMPER_DENIED");
    f = fixture(); const intent = await f.api.issue(params, baseline);
    fs.appendFileSync(path.join(f.directory, INTENT), " ");
    await assert.rejects(() => f.api.authorizeMutation(intent, params), /INTENT_CHANGED/);
    pass("INTENT_TAMPER_DENIED");
    f = fixture(); const lost = await f.api.issue(params, baseline);
    await f.api.authorizeMutation(lost, params); f.lose();
    await assert.rejects(() => f.api.authorizeCommit(lost, params), /PARENT_LOCK_REQUIRED/);
    pass("LOCK_LOSS_BEFORE_COMMIT_DENIED");
    f = fixture(); const parallel = await f.api.issue(params, baseline);
    const results = await Promise.allSettled([
      f.api.authorizeMutation(parallel, params), f.api.authorizeMutation(parallel, params)
    ]);
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
    pass("CONCURRENT_CONSUMPTION_SINGLE_WINNER");
    assert.equal(passed, 15);
    console.log(JSON.stringify({version: VERSION, passed, databaseConnected: false,
      actualJournalArmed: false, actualWriterEnabled: false, productionCutover: false,
      status: "PASS_AUTH_GRANT_OFFLINE"}, null, 2));
  } finally {
    // Only the fresh OS temporary directory created by this invocation.
    fs.rmSync(root, { recursive: true, force: true });
  }
}
main().catch(e => { console.error("[AUTH GRANT FAILED]", e.code || e.name, e.message); process.exitCode = 1; });
