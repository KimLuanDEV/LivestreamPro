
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

/* ==========================================
   LSP STORAGE ENGINE V1.3A.4E.2E
   DTP JOURNAL WRITE BARRIER
========================================== */

const journalEpochs = new Map();

function journalEpoch(file) {

  return journalEpochs.get(file) || 0;

}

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
  blocked: 0,

  journalBarriers: 0,
  journalProtected: 0,
  journalBlocked: 0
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
      version,
      journalEpoch: journalEpoch(file)
    });

  }

  return db;

}


/* ==========================================
   WRITE VERSION MONITOR
========================================== */

function write(
  file,
  db,
  save,
  requireFresh = false,
  journalBarrier = false
) {

  if (
    journalBarrier === true &&
    !enforcePilot
  ) {
    throw new Error(
      "DTP_PROTECTED_WRITE_REQUIRED"
    );
  }

  if (!enabled) return save(db);

  const base = versions.get(db);

  const current = stamp(file);

    const epoch = journalEpoch(file);

  const crossedJournalBarrier =
    epoch > 0 &&
    (
      !base ||
      base.file !== file ||
      base.journalEpoch !== epoch
    );

  if (crossedJournalBarrier) {

    stats.journalProtected++;

  }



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

if (
  enforcePilot &&
  (
    requireFresh === true ||
    journalBarrier === true ||
    crossedJournalBarrier
  )
) {

  stats.protectedAttempts++;

  if (kind !== "fresh") {

    stats.blocked++;


        if (crossedJournalBarrier) {

      stats.journalBlocked++;

    }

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

    if (journalBarrier === true) {

    journalEpochs.set(file, epoch + 1);

    stats.journalBarriers++;

  }

  const result = save(db);

    stats.commits++;

    if (db && typeof db === "object") {

      versions.set(db, {

        file,

        version: stamp(file),

        journalEpoch: journalEpoch(file)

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
