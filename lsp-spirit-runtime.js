"use strict";

/* ==========================================
   LIVESTREAM PRO
   ATOMIC SPIRIT BEAST V21F.9B
========================================== */

const crypto = require("node:crypto");

const VERSION = "V21F.9D";

const HOUR = 3600000;

const REWARD_INTERVAL = 8 * HOUR;
const CARE_INTERVAL = 6 * HOUR;
const DEATH_INTERVAL = 7 * HOUR;
const CARE_COOLDOWN = HOUR;

const MAX_BEASTS = 4;
const MAX_REWARDS = 90;
const MAX = BigInt(Number.MAX_SAFE_INTEGER);

const TYPES = Object.freeze({

  dragon: {
    name: "Azure Dragon",
    price: 10000,
    reward: 390
  },

  tortoise: {
    name: "Celestial Tortoise",
    price: 20000,
    reward: 780
  },

  tiger: {
    name: "White Tiger",
    price: 35000,
    reward: 1365
  },

  fox: {
    name: "Nine-Tailed Fox",
    price: 50000,
    reward: 2010
  },

  wolf: {
    name: "Moon Wolf",
    price: 75000,
    reward: 2925
  },

  griffin: {
    name: "Storm Griffin",
    price: 100000,
    reward: 3900
  },

  phoenix: {
    name: "Fire Phoenix",
    price: 150000,
    reward: 6000
  },

  pegasus: {
    name: "Celestial Pegasus",
    price: 200000,
    reward: 7800
  },

  serpent: {
    name: "Frost Serpent",
    price: 300000,
    reward: 11700
  },

  qilin: {
    name: "Qilin",
    price: 500000,
    reward: 20400
  },

  hydra: {
    name: "Abyss Hydra",
    price: 750000,
    reward: 29250
  },

  leviathan: {
    name: "Leviathan",
    price: 1000000,
    reward: 39000
  }

});

for (const kind of Object.values(TYPES)) {
  Object.freeze(kind);
}

const ACTIONS = [
  "tick",
  "buy",
  "care",
  "release"
];

const OPERATION_TYPES = ACTIONS.map(
  action => "spirit.runtime." + action
);

const CARE_FIELDS = Object.freeze({

  feed: "lastFedAt",
  clean: "lastCleanAt",
  rest: "lastRestAt"

});

function ensure(ok, code) {

  if (!ok) {

    throw Object.assign(
      new Error(code),
      { code }
    );

  }

}

function integer(value) {

  ensure(

    Number.isSafeInteger(value) &&
    value >= 0,

    "INVALID_SPIRIT_INTEGER"

  );

  return value;

}

/* ==========================================
   VALIDATE PERSISTENT HABITAT
========================================== */

function validatePets(pets) {

  ensure(

    Array.isArray(pets) &&
    pets.length <= MAX_BEASTS,

    "INVALID_SPIRIT_HABITAT"

  );

  const ids = new Set();

  for (const pet of pets) {

    ensure(

      pet &&

      typeof pet.id === "string" &&

      pet.id.length > 0 &&
      pet.id.length <= 128 &&

      Object.hasOwn(TYPES, pet.type) &&

      !ids.has(pet.id) &&

      typeof pet.dead === "boolean",

      "INVALID_SPIRIT_BEAST"

    );

    ids.add(pet.id);

    for (const field of [

      "createdAt",
      "lastFedAt",
      "lastCleanAt",
      "lastRestAt",
      "nextRewardAt",
      "rewardCycles",
      "totalEarned"

    ]) {

      integer(pet[field]);

    }

    ensure(

      pet.rewardCycles <= MAX_REWARDS &&

      pet.nextRewardAt ===

  pet.createdAt +
  (pet.rewardCycles + 1) * REWARD_INTERVAL &&

pet.totalEarned <= Math.floor(

  TYPES[pet.type].reward * 30 *
  pet.rewardCycles / MAX_REWARDS

) &&

      pet.totalEarned <=
        TYPES[pet.type].reward * 30 &&

      pet.lastFedAt >= pet.createdAt &&

      pet.lastCleanAt >= pet.createdAt &&

      pet.lastRestAt >= pet.createdAt &&

      pet.nextRewardAt >= pet.createdAt,

      "INVALID_SPIRIT_TIMELINE"

    );

    if (pet.careActions != null) {

      ensure(

        typeof pet.careActions === "object" &&
        !Array.isArray(pet.careActions),

        "INVALID_SPIRIT_CARE_STATE"

      );

      for (const action of Object.keys(CARE_FIELDS)) {

        integer(pet.careActions[action] ?? 0);

      }

    }

  }

}

/* ==========================================
   CREATE BEAST
========================================== */

function createBeast(type, now) {

  ensure(
    Object.hasOwn(TYPES, type),
    "INVALID_BEAST_TYPE"
  );

  return {

    id: crypto.randomUUID(),

    type,

    name: TYPES[type].name,

    level: 1,

    createdAt: now,

    lastFedAt: now,

    lastCleanAt: now,

    lastRestAt: now,

    careActions: {

      feed: 0,

      clean: 0,

      rest: 0

    },

    nextRewardAt: now + REWARD_INTERVAL,

    rewardCycles: 0,

    totalEarned: 0,

    dead: false,

    diedAt: null

  };

}

/* ==========================================
   DETERMINISTIC REWARD SETTLEMENT

   No direct wallet mutation.
========================================== */

function settlePets(pets, now) {

  validatePets(pets);
  integer(now);

  let earned = 0n;

  let changed = false;

  const rewards = [];
  const removed = [];

  for (const pet of pets) {

    if (pet.dead) continue;

    const kind = TYPES[pet.type];

    const deathAt = integer(
      pet.lastFedAt + DEATH_INTERVAL
    );

    const maxTime = Math.min(now, deathAt);

    while (

      pet.rewardCycles < MAX_REWARDS &&

      pet.nextRewardAt <= maxTime

    ) {

      const due = pet.nextRewardAt;

      const cycle = pet.rewardCycles + 1;

      const fed =

        pet.lastFedAt <= due &&

        due - pet.lastFedAt <= CARE_INTERVAL;

      const clean =

        pet.lastCleanAt <= due &&

        due - pet.lastCleanAt <= CARE_INTERVAL;

      let amount = 0;

      if (fed && clean) {

        const maxTotal = kind.reward * 30;

        const previousTarget = Math.floor(

          maxTotal * pet.rewardCycles /
          MAX_REWARDS

        );

        const currentTarget = Math.floor(

          maxTotal * cycle /
          MAX_REWARDS

        );

        const remainingBudget = Math.max(

          0,

          maxTotal - pet.totalEarned

        );

        amount = Math.max(

          0,

          Math.min(

            currentTarget - previousTarget,

            remainingBudget

          )

        );

      }

      if (amount > 0) {

        pet.totalEarned += amount;

        earned += BigInt(amount);

      }

      rewards.push({

        beastId: pet.id,

        cycle,

        due,

        amount

      });

      pet.rewardCycles = cycle;

      pet.nextRewardAt = integer(

        pet.nextRewardAt + REWARD_INTERVAL

      );

      changed = true;

    }

    if (now >= deathAt) {

      pet.dead = true;

      pet.diedAt = deathAt;

      changed = true;

    }

  }

  const alive = pets.filter(pet => {

    if (!pet.dead) return true;

    removed.push(structuredClone(pet));

    changed = true;

    return false;

  });

  return {

    pets: alive,

    earned,

    changed,

    rewards,

    removed

  };

}

/* ==========================================
   ATOMIC SPIRIT SQL REPOSITORY
========================================== */

function createSpiritRuntime({

  run,

  sha,

  validateUid,

  lockRequest,

  lockWallets,

  planMutation,

  insertOperation,

  applyMutation

}) {

  /* ========================================
     RESTORE LATEST COMMITTED HABITAT
  ======================================== */

  async function project(client, uid) {

    const latest = await client.query(`

      SELECT receipt

      FROM lsp_runtime.operations

      WHERE actor_scope = $1

        AND operation_type = ANY($2::text[])

      ORDER BY
        (receipt->>'spiritRevision')::bigint DESC

      LIMIT 1

    `, [

      "spirit:user:" + uid,

      OPERATION_TYPES

    ]);

    if (latest.rowCount) {

      const receipt = latest.rows[0].receipt;

      ensure(

        receipt.ownerUid === uid &&

        Number.isSafeInteger(
          receipt.spiritRevision
        ) &&

        receipt.spiritRevision > 0,

        "SPIRIT_PROJECTION_INVALID"

      );

      validatePets(receipt.pets);

      return {

        pets: structuredClone(receipt.pets),

        revision: receipt.spiritRevision,

        lastTime: integer(receipt.createdAt)

      };

    }

    /* No runtime operation yet. */

    const archive = await client.query(`

      SELECT receipt

      FROM lsp_runtime.operations

      WHERE actor_scope = $1

        AND request_id = 'spirit-snapshot-v1'

        AND operation_type = 'legacy.spirit.archive'

    `, ["archive:spirit:" + uid]);

    ensure(

      archive.rowCount <= 1,

      "DUPLICATE_SPIRIT_ARCHIVE"

    );

    if (archive.rowCount) {

      const receipt = archive.rows[0].receipt;

      ensure(

        receipt.ownerUid === uid &&

        receipt.legacyImported === true &&

        receipt.openingBalanceIncluded === true,

        "INVALID_SPIRIT_ARCHIVE"

      );

      validatePets(receipt.spiritBeasts);

      return {

        pets: structuredClone(
          receipt.spiritBeasts
        ),

        revision: 0,

        lastTime: 0

      };

    }

    // V21F.9A verified empty historical habitats.

    return {

      pets: [],

      revision: 0,

      lastTime: 0

    };

  }

  /* ========================================
     EXECUTE ATOMIC MUTATION
  ======================================== */

  async function execute(input) {

    const {

      uid,

      action,

      requestId,

      assertAuthorized

    } = input;

    validateUid(uid);

    ensure(

      ACTIONS.includes(action),

      "INVALID_SPIRIT_ACTION"

    );

    ensure(

      typeof requestId === "string" &&

      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
        .test(requestId),

      "INVALID_SPIRIT_REQUEST_ID"

    );

    ensure(

      typeof assertAuthorized === "function",

      "SPIRIT_AUTHORIZATION_REQUIRED"

    );

    const payload = {};

    if (action === "buy") {

      ensure(

        typeof input.type === "string" &&

        Object.hasOwn(TYPES, input.type),

        "INVALID_BEAST_TYPE"

      );

      payload.type = input.type;

      payload.expectedPrice = integer(
        input.expectedPrice
      );

    }

    if (
      action === "care" ||
      action === "release"
    ) {

      ensure(

        typeof input.id === "string" &&

        input.id.length > 0 &&
        input.id.length <= 128,

        "INVALID_BEAST_ID"

      );

      payload.id = input.id;

    }

    if (action === "care") {

      ensure(

        typeof input.care === "string" &&

        Object.hasOwn(CARE_FIELDS, input.care),

        "INVALID_CARE_ACTION"

      );

      payload.care = input.care;

    }

    const scope = "spirit:user:" + uid;

    const type = "spirit.runtime." + action;

    const payloadHash = sha(

      JSON.stringify([
        type,
        uid,
        payload
      ])

    );

    return run(async client => {

      /* Same account lifecycle lock as wallet operations */

      await client.query(`

        SELECT pg_advisory_xact_lock(
          hashtextextended($1, 0)
        )

      `, ["lsp-account-lifecycle:" + uid]);

      async function authorized() {

        ensure(

          await assertAuthorized(uid) === true,

          "SPIRIT_AUTHORIZATION_DENIED"

        );

      }

      await authorized();

      /* Durable request replay protection */

      const previous = await lockRequest(

        client,

        scope,

        requestId,

        payloadHash

      );

      if (previous) {

        await authorized();

        return previous;

      }

      const state = await project(
        client,
        uid
      );

      /* Authoritative database clock */

      const clock = await client.query(`

        SELECT FLOOR(

          EXTRACT(EPOCH FROM clock_timestamp())
          * 1000

        )::bigint::text AS now

      `);

      const now = integer(
        Number(clock.rows[0].now)
      );

      ensure(

        now >= state.lastTime,

        "SPIRIT_CLOCK_REGRESSION"

      );

      const wallets = await lockWallets(
        client,
        [uid]
      );

      const wallet = wallets.get(uid);

      const balanceBefore = BigInt(wallet.coins);

      /* Always settle pending rewards first */

      const tick = settlePets(
        state.pets,
        now
      );

      let pets = tick.pets;

      let cost = 0n;

      let changed = tick.changed;

      let purchased = null;
      let released = null;

      let error = null;
      let remainingMs = 0;

      /* ====================================
         BUY
      ==================================== */

      if (action === "buy") {

        const kind = TYPES[payload.type];

        if (payload.expectedPrice !== kind.price) {

          error = "BEAST_PRICE_CHANGED";

        } else if (pets.length >= MAX_BEASTS) {

          error = "HABITAT_FULL";

        } else if (

          balanceBefore + tick.earned <
            BigInt(kind.price)

        ) {

          error = "INSUFFICIENT_BALANCE";

        } else {

          cost = BigInt(kind.price);

          purchased = createBeast(
            payload.type,
            now
          );

          pets.push(purchased);

          changed = true;

        }

      }

      /* ====================================
         CARE
      ==================================== */

      else if (action === "care") {

        const pet = pets.find(
          item => item.id === payload.id
        );

        if (!pet) {

          error = "BEAST_NOT_FOUND";

        } else {

          pet.careActions ||= {};

          const lastActionAt = integer(

            pet.careActions[payload.care] ?? 0

          );

          ensure(

            lastActionAt <= now,

            "SPIRIT_CLOCK_REGRESSION"

          );

          remainingMs = lastActionAt > 0

            ? Math.max(

                0,

                CARE_COOLDOWN -
                  (now - lastActionAt)

              )

            : 0;

          if (remainingMs > 0) {

            error = "CARE_COOLDOWN";

          } else {

            pet.careActions[payload.care] = now;

            pet[CARE_FIELDS[payload.care]] = now;

            changed = true;

          }

        }

      }

      /* ====================================
         RELEASE
      ==================================== */

      else if (action === "release") {

        const index = pets.findIndex(

          pet => pet.id === payload.id

        );

        if (index < 0) {

          error = "BEAST_NOT_FOUND";

        } else {

          [released] = pets.splice(index, 1);

          changed = true;

        }

      }

      /* ====================================
         NET WALLET MOVEMENT

         Original Spirit only changes coins.
      ==================================== */

      const delta = tick.earned - cost;

      const balanceAfter =
        balanceBefore + delta;

      ensure(

        balanceAfter >= 0n &&

        balanceAfter <= MAX,

        "SPIRIT_WALLET_OVERFLOW"

      );

      validatePets(pets);

      /*
       * No unnecessary operation for a
       * background tick without changes.
       */

      if (action === "tick" && !changed) {

        await authorized();

        return {

          reused: false,

          receipt: {

            operationId: null,

            ownerUid: uid,

            action,

            requestId,

            spiritRevision: state.revision,

            ok: true,

            balance: balanceBefore.toString(),

            walletRevision: String(wallet.revision),

            pets,

            earned: "0",

            cost: "0",

            entries: [],

            createdAt: now

          }

        };

      }

      const operationId = crypto.randomUUID();

      const entries = [];

      if (delta !== 0n) {

        entries.push(

          planMutation(
            wallet,
            "coins",
            delta
          )

        );

      }

      const receipt = {

        operationId,

        operationType: type,

        requestId,

        ownerUid: uid,

        action,

        spiritRevision: integer(
          state.revision + 1
        ),

        ok: error === null,

        error,

        remainingMs,

        pets,

        purchased,

        released,

        removed: tick.removed,

        rewards: tick.rewards,

        earned: tick.earned.toString(),

        cost: cost.toString(),

        balance: balanceAfter.toString(),

        walletRevision: String(wallet.revision),

        createdAt: now,

        entries

      };

      /* Persist receipt and habitat */

      await insertOperation(

        client,

        operationId,

        scope,

        requestId,

        type,

        payloadHash,

        receipt

      );

      /* Persist wallet and ledger */

      for (const entry of entries) {

        await applyMutation(

          client,

          operationId,

          entry

        );

      }

      await authorized();

      return {

        reused: false,

        receipt

      };

    });

  }

  /* ========================================
     ACTIVE HABITAT DIRECTORY
  ======================================== */

/* ==========================================
   DUE HABITAT DIRECTORY V21F.9D
========================================== */

async function listActiveOwners() {

  return run(async client => {

    const result = await client.query(`

      WITH latest AS (

        SELECT DISTINCT ON (actor_scope)

          actor_scope,
          receipt

        FROM lsp_runtime.operations

        WHERE operation_type = ANY($1::text[])

        ORDER BY

          actor_scope,

          (receipt->>'spiritRevision')::bigint DESC

      ),

      server_clock AS (

        SELECT FLOOR(

          EXTRACT(EPOCH FROM clock_timestamp())
          * 1000

        )::bigint AS now

      )

      SELECT receipt->>'ownerUid' AS uid

      FROM latest

      CROSS JOIN server_clock

      WHERE EXISTS (

        SELECT 1

        FROM jsonb_array_elements(
          receipt->'pets'
        ) AS p(pet)

        WHERE

          (pet->>'dead')::boolean = true

          OR

          (
            (pet->>'lastFedAt')::bigint
              + $2::bigint <= server_clock.now
          )

          OR

          (
            (pet->>'rewardCycles')::integer < $3

            AND

            (pet->>'nextRewardAt')::bigint
              <= server_clock.now
          )

      )

      ORDER BY uid

      LIMIT 5001

    `, [

      OPERATION_TYPES,

      DEATH_INTERVAL,

      MAX_REWARDS

    ]);

    ensure(

      result.rowCount <= 5000,

      "SPIRIT_DIRECTORY_LIMIT"

    );

    return result.rows.map(row => {

      validateUid(row.uid);

      return row.uid;

    });

  });

}


  return Object.freeze({

    VERSION,

    execute,

    listActiveOwners

  });

}

module.exports = Object.freeze({

  VERSION,

  TYPES,

  createSpiritRuntime,

  settlePets,

  createBeast

});