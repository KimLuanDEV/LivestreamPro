
"use strict";

// 5B.2A - candidate only; no startup or production wiring.
function createAtomicLiveState({ fs, path, crypto, dir }) {
  const file = path.join(dir, "live_state.json");
  let uncertain = false;

  function fail(code, cause) {
    return Object.assign(new Error(code), { code, cause });
  }

  function hash(bytes) {
    return crypto.createHash("sha256").update(bytes).digest("hex");
  }

  function validKey(key) {
    return typeof key === "string" && key.length > 0 &&
      !["__proto__", "constructor", "prototype"].includes(key);
  }

  function object(value) {
    return value !== null && typeof value === "object" &&
      !Array.isArray(value) &&
      Object.getPrototypeOf(value) === Object.prototype;
  }

  function parse(bytes) {
    let state;
    try {
      state = JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
        (_key, value) => {
          if (typeof value === "number" &&
              (!Number.isFinite(value) ||
               (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
            throw fail("LIVE_STATE_UNSAFE_NUMBER");
          }
          return value;
        }
      );
    } catch (error) {
      throw fail("LIVE_STATE_INVALID_JSON", error);
    }
    if (!object(state) || !Object.entries(state).every(
      ([key, value]) => validKey(key) && object(value)
    )) {
      throw fail("LIVE_STATE_INVALID_STRUCTURE");
    }
    return state;
  }

  function loadLiveState() {
    let fd;
    let bytes;
    try {
      fd = fs.openSync(file, fs.constants.O_RDONLY |
        fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      if (!fs.fstatSync(fd).isFile()) {
        throw fail("LIVE_STATE_NOT_REGULAR_FILE");
      }
      bytes = fs.readFileSync(fd);
    } catch (error) {
      throw fail(error.code === "ENOENT" ?
        "LIVE_STATE_MISSING" : "LIVE_STATE_READ_FAILED", error);
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
    return { state: parse(bytes), revision: hash(bytes) };
  }

  function removeRoom(roomId, expectedRevision) {
    if (uncertain) throw fail("LIVE_STATE_RECONCILIATION_REQUIRED");
    if (!validKey(roomId) || typeof expectedRevision !== "string" ||
        !/^[a-f0-9]{64}$/.test(expectedRevision)) {
      throw fail("LIVE_STATE_INVALID_REQUEST");
    }

    const { state, revision } = loadLiveState();
    if (revision !== expectedRevision) throw fail("LIVE_STATE_REVISION_CONFLICT");
    if (!Object.hasOwn(state, roomId)) {
      return { status: "ALREADY_ABSENT", changed: false, revision };
    }

    delete state[roomId];
    const bytes = Buffer.from(JSON.stringify(state, null, 2), "utf8");
    const nextRevision = hash(bytes);
    const tmp = path.join(dir, ".live-state-" + crypto.randomUUID() + ".tmp");
    let fd, dirFd, owned = false, renameAttempted = false;

    try {
      dirFd = fs.openSync(dir, fs.constants.O_RDONLY |
        fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
      fd = fs.openSync(tmp, "wx", 0o600);
      owned = true;
      fs.writeFileSync(fd, bytes);
      fs.fsyncSync(fd);
      const closingFd = fd;
      fd = undefined;
      fs.closeSync(closingFd);

      // From here, never assume an error means no mutation.
      renameAttempted = true;
      fs.renameSync(tmp, file);
      fs.fsyncSync(dirFd);
    } catch (error) {
      if (renameAttempted) {
        uncertain = true;
        throw Object.assign(fail("LIVE_STATE_OUTCOME_UNKNOWN", error), {
          expectedRevision, nextRevision
        });
      }
      throw fail("LIVE_STATE_WRITE_NOT_APPLIED", error);
    } finally {
      if (fd !== undefined) {
        try { fs.closeSync(fd); } catch {}
      }
      if (dirFd !== undefined) {
        try { fs.closeSync(dirFd); } catch {}
      }
      if (owned && !renameAttempted) {
        try { fs.unlinkSync(tmp); } catch {}
      }
    }

    return { status: "PERSISTED", changed: true, revision: nextRevision };
  }

  return Object.freeze({
    loadLiveState,
    removeRoom,
    needsReconciliation: () => uncertain
  });
}

module.exports = Object.freeze({ createAtomicLiveState });
