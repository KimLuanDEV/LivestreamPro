/* ==========================================
   LIVESTREAM PRO DATABASE ENGINE V3.0G.1

   HIGH PERFORMANCE RAM CACHE

   TTL Expiration
   LRU Eviction
   Single Flight Loading
   Bounded Concurrent Loads
   Safe Cache Invalidation
========================================== */

"use strict";

const { performance } = require("node:perf_hooks");


function createCache({

  maxEntries = 500,

  ttlMs = 30000,

  maxPending = 64,

  now = () => performance.now()

} = {}) {

  if (

    !Number.isSafeInteger(maxEntries) ||
    maxEntries < 1 ||

    !Number.isSafeInteger(ttlMs) ||
    ttlMs < 1 ||

    !Number.isSafeInteger(maxPending) ||
    maxPending < 1

  ) {

    throw new Error("INVALID_CACHE_CONFIG");

  }


  const entries = new Map();

  const pending = new Map();

  let activeLoads = 0;


  const counters = {

    hits: 0,

    misses: 0,

    loads: 0,

    loadErrors: 0,

    coalesced: 0,

    evictions: 0,

    expired: 0,

    invalidations: 0,

    rejectedLoads: 0

  };


  /* ======================================
     VALIDATE CACHE KEY
  ====================================== */

  function validateKey(key) {

    if (

      typeof key !== "string" ||

      !key ||

      key.length > 512

    ) {

      throw new Error("INVALID_CACHE_KEY");

    }

  }


  /* ======================================
     LRU STORAGE
  ====================================== */

  function store(key, value) {

    entries.delete(key);

    entries.set(key, {

      value: structuredClone(value),

      expiresAt: now() + ttlMs

    });


    while (entries.size > maxEntries) {

      const oldest =

        entries.keys().next().value;

      entries.delete(oldest);

      counters.evictions++;

    }

  }


  /* ======================================
     CACHE GET OR LOAD
  ====================================== */

  async function get(key, loader) {

    validateKey(key);

    if (typeof loader !== "function") {

      throw new Error("INVALID_CACHE_LOADER");

    }


    const cached = entries.get(key);


    if (cached) {

      if (cached.expiresAt > now()) {

        /* Move entry to end of LRU */

        entries.delete(key);

        entries.set(key, cached);

        counters.hits++;

        return structuredClone(cached.value);

      }


      entries.delete(key);

      counters.expired++;

    }


    counters.misses++;


    /* Reuse an existing database request */

    const existing = pending.get(key);


    if (existing) {

      counters.coalesced++;

      return structuredClone(

        await existing.promise

      );

    }


    /* Prevent unlimited queued cache loads */

    if (activeLoads >= maxPending) {

      counters.rejectedLoads++;

      throw new Error("CACHE_LOAD_LIMIT");

    }


    const job = {

      promise: null

    };


    activeLoads++;

    counters.loads++;


    job.promise = Promise.resolve()

      .then(loader)

      .then(value => {

        /*
          Only the current load may populate
          the cache after invalidation.
        */

        if (

          pending.get(key) === job &&

          value !== null &&

          value !== undefined

        ) {

          store(key, value);

        }

        return value;

      })

      .catch(error => {

        counters.loadErrors++;

        throw error;

      })

      .finally(() => {

        activeLoads--;

        if (pending.get(key) === job) {

          pending.delete(key);

        }

      });


    pending.set(key, job);


    return structuredClone(

      await job.promise

    );

  }


  /* ======================================
     INVALIDATE ONE CACHE ENTRY
  ====================================== */

  function invalidate(key) {

    validateKey(key);

    entries.delete(key);

    pending.delete(key);

    counters.invalidations++;

  }


  /* ======================================
     CLEAR ALL CACHE ENTRIES
  ====================================== */

  function clear() {

    entries.clear();

    pending.clear();

    counters.invalidations++;

  }


  /* ======================================
     REMOVE EXPIRED ENTRIES
  ====================================== */

  function prune() {

    const current = now();

    let removed = 0;


    for (const [key, item] of entries) {

      if (item.expiresAt <= current) {

        entries.delete(key);

        counters.expired++;

        removed++;

      }

    }

    return removed;

  }


  /* ======================================
     CACHE MONITOR
  ====================================== */

  function stats() {

    const total =

      counters.hits +

      counters.misses;


    return {

      ...counters,

      entries: entries.size,

      pending: activeLoads,

      maxEntries,

      maxPending,

      ttlMs,

      hitRate: total

        ? Number(

            (

              counters.hits /

              total * 100

            ).toFixed(2)

          )

        : 0

    };

  }


  return {

    get,

    invalidate,

    clear,

    prune,

    stats

  };

}


module.exports = {

  VERSION: "V3.0G.1",

  createCache

};