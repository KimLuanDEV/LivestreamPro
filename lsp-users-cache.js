
"use strict";

/* ==========================================
   LIVESTREAM PRO STORAGE ENGINE V1.2A
   READ-ONLY RAM CACHE
========================================== */

const fs = require("node:fs");

const enabled =
  process.env.LSP_USERS_CACHE_ENABLED === "true";

let entry = null;
let timer = null;

const snapshots = new WeakSet();

const stats = {
  hits: 0,
  misses: 0,
  bypasses: 0,
  invalidations: 0
};


/* ==========================================
   FILE VERSION
========================================== */

function fileVersion(file) {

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
   CACHE INVALIDATION
========================================== */

function invalidate() {

  if (entry) {
    stats.invalidations++;
  }

  entry = null;

}


/* ==========================================
   IMMUTABLE SNAPSHOT
========================================== */

function freezeTree(root) {

  const stack = [root];

  while (stack.length) {

    const obj = stack.pop();

    for (const value of Object.values(obj)) {

      if (value && typeof value === "object") {

        stack.push(value);

      }

    }

    Object.freeze(obj);

  }

  return root;

}


/* ==========================================
   READ CACHE
========================================== */

function read(file, load) {

  if (!enabled) {

    return load();

  }

  const before = fileVersion(file);

  // Không sử dụng cache khi file không hợp lệ.

  if (before === null) {

    invalidate();

    stats.bypasses++;

    return load();

  }

  // CACHE HIT

  if (
    entry &&
    entry.file === file &&
    entry.version === before
  ) {

    stats.hits++;

    return entry.data;

  }

  // CACHE MISS

  invalidate();

  stats.misses++;

  const data = load();

  // Kiểm tra lại phiên bản sau khi đọc.

  if (
    fileVersion(file) !== before ||
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {

    stats.bypasses++;

    return data;

  }

  // Ngăn chỉnh sửa dữ liệu trong cache.

  freezeTree(data);

  snapshots.add(data);

  entry = {
    file,
    version: before,
    data
  };

  return data;

}


/* ==========================================
   SNAPSHOT WRITE PROTECTION
========================================== */

function isSnapshot(db) {

  return snapshots.has(db);

}


/* ==========================================
   CACHE STATISTICS
========================================== */

function getStats() {

  return {
    ...stats,
    cached: !!entry
  };

}


/* ==========================================
   START CACHE MONITOR
========================================== */

function start() {

  if (!enabled || timer) return;

  console.log(
    "[LSP USERS CACHE] V1.2A enabled"
  );

  timer = setInterval(() => {

    console.log(
      "[LSP USERS CACHE]",
      JSON.stringify(getStats())
    );

  }, 60000).unref();

}


module.exports = {
  read,
  invalidate,
  isSnapshot,
  getStats,
  start
};
