"use strict";

// 5B.2C.1 - isolated candidate, single writer, private directory.
function createJournalLiveState({ fs, path, crypto, dir }) {
  const file = path.join(dir, "live_state.json");
  const pending = path.join(dir, ".live-state-pending.json");
  const limit = 1024 * 1024;
  let uncertain = false;

  function fail(code, cause) {
    return Object.assign(new Error(code), { code, cause });
  }
  function ensure(ok, code) { if (!ok) throw fail(code); }
  const sha = b => crypto.createHash("sha256").update(b).digest("hex");
  const revision = s => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
  const id = s => typeof s === "string" && /^[a-f0-9-]{36}$/.test(s);
  const key = s => typeof s === "string" && s.length > 0 &&
    !["__proto__", "constructor", "prototype"].includes(s);
  const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
  const encode = x => Buffer.from(JSON.stringify(x, null, 2), "utf8");

  ensure(path.isAbsolute(dir) && fs.realpathSync(dir) === dir,
    "LIVE_STATE_UNSAFE_DIRECTORY");
  const info = fs.lstatSync(dir);
  ensure(info.isDirectory() && (info.mode & 0o077) === 0,
    "LIVE_STATE_UNSAFE_DIRECTORY");

  // JSON.parse validates grammar; the second pass rejects duplicate decoded
  // keys at all levels and numbers outside the conservative integer contract.
  function parse(bytes) {
    ensure(bytes.length <= limit, "LIVE_STATE_TOO_LARGE");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const value = JSON.parse(text);
    const token = /"(?:[^"\\]|\\.)*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\],:]/y;
    let i = 0;
    function next() {
      while (i < text.length && /[ \t\r\n]/.test(text[i])) i++;
      token.lastIndex = i;
      const m = token.exec(text);
      ensure(m, "LIVE_STATE_INVALID_JSON");
      i = token.lastIndex;
      return m[0];
    }
    function scan(t, depth) {
      ensure(depth <= 64, "LIVE_STATE_DEPTH_LIMIT");
      if (t === "{") {
        const seen = new Set();
        let k = next();
        if (k === "}") return;
        for (;;) {
          const decoded = JSON.parse(k);
          ensure(!seen.has(decoded), "LIVE_STATE_DUPLICATE_KEY");
          seen.add(decoded);
          ensure(next() === ":", "LIVE_STATE_INVALID_JSON");
          scan(next(), depth + 1);
          const sep = next();
          if (sep === "}") return;
          ensure(sep === ",", "LIVE_STATE_INVALID_JSON");
          k = next();
        }
      }
      if (t === "[") {
        let v = next();
        if (v === "]") return;
        for (;;) {
          scan(v, depth + 1);
          const sep = next();
          if (sep === "]") return;
          ensure(sep === ",", "LIVE_STATE_INVALID_JSON");
          v = next();
        }
      }
      if (/^-?\d/.test(t)) {
        const n = Number(t);
        ensure(Number.isSafeInteger(n) && String(n) === t,
          "LIVE_STATE_UNSUPPORTED_NUMBER");
      }
    }
    scan(next(), 0);
    return value;
  }

  function exists(p) {
    try { fs.lstatSync(p); return true; }
    catch (e) { if (e.code === "ENOENT") return false; throw e; }
  }
  function read(p, sync = false) {
    const fd = fs.openSync(p, fs.constants.O_RDONLY |
      fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    try {
      const st = fs.fstatSync(fd);
      ensure(st.isFile() && st.size <= limit, "LIVE_STATE_UNSAFE_FILE");
      const bytes = fs.readFileSync(fd);
      ensure(bytes.length <= limit, "LIVE_STATE_TOO_LARGE");
      if (sync) fs.fsyncSync(fd);
      return bytes;
    } finally { fs.closeSync(fd); }
  }
  function syncDir() {
    const fd = fs.openSync(dir, fs.constants.O_RDONLY |
      fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
    try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  }
  function writeNew(p, bytes) {
    ensure(bytes.length <= limit, "LIVE_STATE_TOO_LARGE");
    const fd = fs.openSync(p, "wx", 0o600);
    try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); }
    finally { fs.closeSync(fd); }
  }
  function snapshot(sync = false) {
    const bytes = read(file, sync);
    const state = parse(bytes);
    ensure(object(state) && Object.entries(state).every(
      ([k, v]) => key(k) && object(v)), "LIVE_STATE_INVALID_STRUCTURE");
    return { state, revision: sha(bytes) };
  }
  function assertClear() {
    ensure(!uncertain && !exists(pending), "LIVE_STATE_RECONCILIATION_REQUIRED");
  }
  function loadLiveState() { assertClear(); return snapshot(); }

  function readIntent() {
    const j = parse(read(pending));
    ensure(object(j) && Object.keys(j).sort().join(",") ===
      "id,nextRevision,oldRevision,roomId,version" && j.version === 1 &&
      id(j.id) && key(j.roomId) && revision(j.oldRevision) &&
      revision(j.nextRevision) && j.oldRevision !== j.nextRevision,
      "LIVE_STATE_INVALID_INTENT");
    return j;
  }
  function classify(j, current) {
    const present = Object.hasOwn(current.state, j.roomId);
    if (current.revision === j.oldRevision && present) return "OLD";
    if (current.revision === j.nextRevision && !present) return "NEW";
    return "CONFLICT";
  }
  function archive(j, outcome) {
    const dest = path.join(dir, `.live-state-intent-${j.id}-${outcome}.json`);
    ensure(!exists(dest), "LIVE_STATE_ARCHIVE_EXISTS");
    fs.renameSync(pending, dest);
    syncDir();
  }
  function inspectPending() {
    if (!exists(pending)) return { status: "NO_PENDING", uncertain };
    const intent = readIntent();
    const current = snapshot();
    return { status: classify(intent, current), intent,
      observedRevision: current.revision };
  }
  function reconcilePending(operationId, observedRevision) {
    uncertain = true;
    const j = readIntent();
    ensure(j.id === operationId && revision(observedRevision),
      "LIVE_STATE_INVALID_RECONCILIATION");
    const current = snapshot(true);
    const outcome = classify(j, current);
    ensure(current.revision === observedRevision && outcome !== "CONFLICT",
      "LIVE_STATE_RECONCILIATION_CONFLICT");
    syncDir();
    archive(j, outcome);
    uncertain = false;
    return { status: "RECONCILED_" + outcome, revision: current.revision };
  }
  function removeRoom(roomId, expectedRevision) {
    assertClear();
    ensure(key(roomId) && revision(expectedRevision), "LIVE_STATE_INVALID_REQUEST");
    const current = snapshot();
    ensure(current.revision === expectedRevision, "LIVE_STATE_REVISION_CONFLICT");
    if (!Object.hasOwn(current.state, roomId)) {
      return { status: "ALREADY_ABSENT", revision: current.revision };
    }
    delete current.state[roomId];
    const bytes = encode(current.state);
    const j = { version: 1, id: crypto.randomUUID(), roomId,
      oldRevision: current.revision, nextRevision: sha(bytes) };
    const tmp = path.join(dir, `.live-state-${j.id}.tmp`);
    ensure(id(j.id), "LIVE_STATE_INVALID_OPERATION_ID");
    uncertain = true;
    try {
      writeNew(pending, encode(j));
      syncDir(); // Durable intent before any state mutation.
      writeNew(tmp, bytes);
      fs.renameSync(tmp, file);
      syncDir(); // State durable before archiving intent.
      archive(j, "NEW");
      uncertain = false;
      return { status: "PERSISTED", revision: j.nextRevision, operationId: j.id };
    } catch (error) {
      // Never retry; retain pending and any temporary evidence.
      throw Object.assign(fail("LIVE_STATE_OUTCOME_UNKNOWN", error), {
        operationId: j.id, oldRevision: j.oldRevision, nextRevision: j.nextRevision
      });
    }
  }
  return Object.freeze({ loadLiveState, removeRoom, inspectPending,
    reconcilePending, needsReconciliation: () => uncertain || exists(pending) });
}

module.exports = Object.freeze({ createJournalLiveState });
