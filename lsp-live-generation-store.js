"use strict";

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const { createJournalLiveStateV3 } =
  require("./lsp-live-close-journal-v3");

function ensure(ok, code) {
  if (!ok) {
    throw Object.assign(new Error(code), { code });
  }
}

const sha = value =>
  crypto.createHash("sha256")
    .update(value)
    .digest("hex");

const encode = value =>
  Buffer.from(JSON.stringify(value), "utf8");

const validId = x =>
  typeof x === "string" &&
  x.length > 0 &&
  x.length <= 128 &&
  x.trim() === x &&
  !/[\x00-\x1f\x7f]/.test(x) &&
  !["__proto__", "constructor", "prototype"].includes(x);

/* ==========================================
   01 - IMMUTABLE GENERATION IDENTITY
========================================== */

function identity(input) {

  const { roomId, ownerUid, liveStartTs } = input || {};

  ensure(
    validId(roomId) &&
    roomId === roomId.toLowerCase() &&
    validId(ownerUid) &&
    Number.isSafeInteger(liveStartTs) &&
    liveStartTs > 0,
    "LIVE_GENERATION_INVALID_IDENTITY"
  );

  return Object.freeze({
    roomId,
    ownerUid,
    liveStartTs
  });

}

function generationName(g) {

  return sha(g.roomId) + "-" + sha(encode(g));

}

/* ==========================================
   02 - PRIVATE DURABLE STORAGE
========================================== */

function privateDir(dir) {

  const s = fs.lstatSync(dir);

  ensure(
    s.isDirectory() &&
    s.uid === process.getuid() &&
    (s.mode & 0o777) === 0o700 &&
    fs.realpathSync(dir) === dir,
    "LIVE_GENERATION_UNSAFE_DIRECTORY"
  );

}

function syncDir(dir) {

  const fd = fs.openSync(
    dir,
    fs.constants.O_RDONLY |
    fs.constants.O_DIRECTORY |
    fs.constants.O_NOFOLLOW
  );

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }

}

function writeNew(file, value) {

  const fd = fs.openSync(file, "wx", 0o600);

  try {
    fs.writeFileSync(fd, encode(value));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }

}

function readIdentity(dir) {

  privateDir(dir);

  const fd = fs.openSync(
    path.join(dir, "generation.json"),
    fs.constants.O_RDONLY |
    fs.constants.O_NOFOLLOW |
    fs.constants.O_NONBLOCK
  );

  try {

    const s = fs.fstatSync(fd);

    ensure(
      s.isFile() &&
      s.uid === process.getuid() &&
      s.nlink === 1 &&
      (s.mode & 0o777) === 0o600 &&
      s.size <= 4096,
      "LIVE_GENERATION_UNSAFE_MANIFEST"
    );

    const raw = fs.readFileSync(fd);

    const g = identity(
      JSON.parse(raw.toString("utf8"))
    );

    ensure(
      raw.equals(encode(g)) &&
      path.basename(dir) === generationName(g),
      "LIVE_GENERATION_MANIFEST_MISMATCH"
    );

    return g;

  } finally {
    fs.closeSync(fd);
  }

}

/* ==========================================
   03 - GENERATION STORE

   Single trusted writer.
   Default admission denied.
   No automatic recovery replay.
========================================== */

function createGenerationStore({

  root,
  authorizeAdmission = () => false

} = {}) {

  ensure(
    process.platform === "linux" &&
    typeof root === "string" &&
    path.isAbsolute(root) &&
    path.resolve(root) === root &&
    typeof authorizeAdmission === "function",
    "LIVE_GENERATION_INVALID_CONFIG"
  );

  privateDir(root);

  const active = new Map();
  const fencedRooms = new Set();

  const keyOf = g => generationName(g);

  const dirOf = g =>
    path.join(root, keyOf(g));

  const journal = dir =>
    createJournalLiveStateV3({
      fs,
      path,
      crypto,
      dir
    });

  /* ========================================
     04 - GENERATION INVENTORY
  ======================================== */

  function inventory() {

    privateDir(root);

    return fs.readdirSync(root).sort().map(name => {

      ensure(
        /^[a-f0-9]{64}-[a-f0-9]{64}$/.test(name),
        "LIVE_GENERATION_UNKNOWN_ENTRY"
      );

      return readIdentity(
        path.join(root, name)
      );

    });

  }

  /* ========================================
     05 - DURABLE LIVE START

     Persist generation before runtime admission.
  ======================================== */

  function start(input) {

    const g = identity(input);

    ensure(
      !fencedRooms.has(g.roomId) &&
      !active.has(g.roomId),
      "LIVE_GENERATION_ROOM_FENCED"
    );

    const prior = inventory()
      .filter(x => x.roomId === g.roomId);

    ensure(
      prior.length === 0 &&
      authorizeAdmission(
        g,
        Object.freeze(prior)
      ) === true,
      "LIVE_GENERATION_ADMISSION_DENIED"
    );

    const dir = dirOf(g);

    try {

      fs.mkdirSync(dir, { mode: 0o700 });

      privateDir(dir);

      syncDir(root);

      writeNew(
        path.join(dir, "generation.json"),
        g
      );

      writeNew(
        path.join(dir, "live_state.json"),
        {
          [g.roomId]: {
            ownerUid: g.ownerUid,
            liveStartTs: g.liveStartTs
          }
        }
      );

      syncDir(dir);

      const store = journal(dir);

      const snap = store.loadLiveState();

      ensure(
        Object.keys(snap.state).length === 1 &&
        snap.state[g.roomId]?.ownerUid ===
          g.ownerUid &&
        snap.state[g.roomId]?.liveStartTs ===
          g.liveStartTs,
        "LIVE_GENERATION_STATE_MISMATCH"
      );

      active.set(g.roomId, {
        g,
        store,
        revision: snap.revision
      });

      return Object.freeze({
        generation: g,
        revision: snap.revision
      });

    } catch (error) {

      fencedRooms.add(g.roomId);

      // Never remove partial evidence.
      // Never retry automatically.

      throw error;

    }

  }

  /* ========================================
     06 - DURABLE LIVE CLOSE

     Local persistence proof only.
     Does not confirm SQL COMMIT.
  ======================================== */

  function close(input, closeTime) {

    const g = identity(input);

    const current = active.get(g.roomId);

    ensure(
      current &&
      keyOf(current.g) === keyOf(g) &&
      !fencedRooms.has(g.roomId) &&
      Number.isSafeInteger(closeTime) &&
      closeTime >= g.liveStartTs,
      "LIVE_GENERATION_CLOSE_DENIED"
    );

    // Hold fence before journal mutation.

    fencedRooms.add(g.roomId);

    const result = current.store.removeRoom(

      g.roomId,

      current.revision,

      {
        ownerUid: g.ownerUid,
        liveStartTs: g.liveStartTs,
        closeTime
      }

    );

    ensure(
      result.status === "PERSISTED",
      "LIVE_GENERATION_CLOSE_UNCONFIRMED"
    );

    const intent = current.store.readCloseIntent(
      result.operationId,
      result.revision
    );

    ensure(
      intent.roomId === g.roomId &&
      intent.ownerUid === g.ownerUid &&
      intent.liveStartTs === g.liveStartTs &&
      intent.closeTime === closeTime,
      "LIVE_GENERATION_CLOSE_PROOF_MISMATCH"
    );

    active.delete(g.roomId);

    // The fence remains active.
    // SQL receipt and DONE are still required.

    return intent;

  }

  /* ========================================
     07 - CONSERVATIVE RECOVERY INSPECTION

     No replay.
     No automatic admission.
  ======================================== */

  function inspect(input) {

    const g = identity(input);

    const dir = dirOf(g);

    ensure(
      keyOf(readIdentity(dir)) === keyOf(g),
      "LIVE_GENERATION_MANIFEST_MISMATCH"
    );

    const store = journal(dir);

    const pending = store.inspectPending();

    const names = fs.readdirSync(dir).sort();

    let intent = null;

    const archives = names.filter(
      x => x.startsWith(".live-state-intent-")
    );

    const match = archives.length === 1 &&

      /^\.live-state-intent-([a-f0-9-]{36})-NEW\.json$/
        .exec(archives[0]);

    if (

      pending.status === "NO_PENDING" &&
      !pending.uncertain &&
      match &&
      names.length === 3

    ) {

      const snap = store.loadLiveState();

      ensure(
        Object.keys(snap.state).length === 0,
        "LIVE_GENERATION_STATE_MISMATCH"
      );

      const proof = store.readCloseIntent(
        match[1],
        snap.revision
      );

      ensure(
        proof.roomId === g.roomId &&
        proof.ownerUid === g.ownerUid &&
        proof.liveStartTs === g.liveStartTs,
        "LIVE_GENERATION_CLOSE_PROOF_MISMATCH"
      );

      intent = proof;

    }

    return Object.freeze({

      generation: g,
      pending,
      names,
      intent,

      admissionEligible: false

    });

  }

  /* ========================================
     08 - PUBLIC SERVER CONTRACT
  ======================================== */

  return Object.freeze({

    start,
    close,
    inventory,
    inspect,

    isFenced: roomId =>
      fencedRooms.has(roomId) ||
      !active.has(roomId)

  });

}

module.exports = Object.freeze({
  createGenerationStore
});