
"use strict";

/* ==========================================
   LIVESTREAM PRO STORAGE ENGINE V1.3A.1
   WRITE VERSION - OBSERVE MODE
========================================== */

const fs = require("node:fs");

/* ==========================================
   LSP STORAGE ENGINE V1.3A.2
   SELECTIVE WRITE VERSION PROTECTION
========================================== */

const enforcePilot =
  process.env.LSP_WRITE_VERSION_ENFORCE_PILOT === "true";

const enabled =
  process.env.LSP_WRITE_VERSION_OBSERVE === "true" ||
  enforcePilot;

const versions = new WeakMap();

let timer;

const stats = {
  reads: 0,
  uncertainReads: 0,
  fresh: 0,
  stale: 0,
  untracked: 0,
  unavailable: 0,
  commits: 0,
  failures: 0,

  // V1.3A.2

  protectedAttempts: 0,
  blocked: 0
};

/* ==========================================
   FILE VERSION IDENTIFICATION
========================================== */

function stamp(file) {

  try {

    const s = fs.statSync(file, {
      bigint: true
    });

    if (!s.isFile()) return null;

    return [
      s.dev,
      s.ino,
      s.size,
      s.mtimeNs,
      s.ctimeNs
    ].join(":");

  } catch {

    return null;

  }

}


/* ==========================================
   TRACK READ SNAPSHOT
========================================== */

function read(file, load) {

  if (!enabled) return load();

  const before = stamp(file);

  const db = load();

  const after = stamp(file);

  stats.reads++;

  const version =
    before !== null && before === after
      ? before
      : null;

  if (version === null) {

    stats.uncertainReads++;

  }

  if (db && typeof db === "object") {

    versions.set(db, {
      file,
      version
    });

  }

  return db;

}


/* ==========================================
   WRITE VERSION MONITOR
========================================== */

function write(file, db, save, requireFresh = false) {

  if (!enabled) return save(db);

  const base = versions.get(db);

  const current = stamp(file);

  const kind =
    !base || base.file !== file
      ? "untracked"
      : base.version === null || current === null
        ? "unavailable"
        : base.version !== current
          ? "stale"
          : "fresh";

  stats[kind]++;

  // Limit warning volume.
  // Never log account data or balances.

  if (
    kind !== "fresh" &&
    (
      stats[kind] <= 5 ||
      stats[kind] % 100 === 0
    )
  ) {

    const stack =
      String(new Error().stack || "");

    const sites = [
      ...stack.matchAll(
        /server\.js:(\d+):\d+/g
      )
    ]
      .map(m => Number(m[1]))
      .slice(0, 6);

    console.warn(

      "[LSP WRITE VERSION WARN]",

      JSON.stringify({
        kind,
        sites
      })

    );

  }

/* ==========================================
   V1.3A.2 - SELECTIVE WRITE GUARD
========================================== */

if (enforcePilot && requireFresh === true) {

  stats.protectedAttempts++;

  if (kind !== "fresh") {

    stats.blocked++;

    const error = new Error(
      "LSP_WRITE_VERSION_CONFLICT"
    );

    error.code = "LSP_WRITE_VERSION_CONFLICT";
    error.kind = kind;

    throw error;

  }

}

/* ==========================================
   EXECUTE ORIGINAL ATOMIC SAVE
========================================== */

try {

  const result = save(db);

    stats.commits++;

    if (db && typeof db === "object") {

      versions.set(db, {

        file,

        version: stamp(file)

      });

    }

    return result;

  } catch (error) {

    stats.failures++;

    throw error;

  }

}


/* ==========================================
   MONITORING
========================================== */

function getStats() {

  return {
    ...stats
  };

}

function start() {

  if (!enabled || timer) return;

console.log(

  "[LSP WRITE VERSION] V1.3A.2",

  enforcePilot
    ? "PILOT enabled"
    : "OBSERVE enabled"

);

  timer = setInterval(() => {

    console.log(

      "[LSP WRITE VERSION]",

      JSON.stringify(getStats())

    );

  }, 60000).unref();

}


module.exports = {
  read,
  write,
  getStats,
  start
};
