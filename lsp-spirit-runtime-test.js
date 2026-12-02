"use strict";

const assert = require("node:assert/strict");

const {

  TYPES,
  createBeast,
  settlePets

} = require("./lsp-spirit-runtime");

const HOUR = 3600000;

const START = 1800000000000;

function pass(name) {

  console.log("[SPIRIT TEST]", name, "PASS");

}

/* TEST 1 — EMPTY HABITAT */

{

  const result = settlePets([], START);

  assert.equal(result.earned, 0n);
  assert.equal(result.changed, false);

  pass("EMPTY_HABITAT");

}

/* TEST 2 — ALL 12 BEAST TYPES */

for (const type of Object.keys(TYPES)) {

  const pet = createBeast(type, START);

  let total = 0n;

  for (let cycle = 1; cycle <= 90; cycle++) {

    const due = START + cycle * 8 * HOUR;

    // Simulate valid care before each reward.

    pet.lastFedAt = due - 2 * HOUR;
    pet.lastCleanAt = due - 2 * HOUR;

    const result = settlePets([pet], due);

    assert.equal(result.pets.length, 1);

    assert.equal(pet.rewardCycles, cycle);

    total += result.earned;

    // Reprocess the same timestamp.

    const duplicate = settlePets([pet], due);

    assert.equal(duplicate.earned, 0n);
    assert.equal(duplicate.changed, false);

  }

  assert.equal(

    total,

    BigInt(TYPES[type].reward * 30)

  );

  assert.equal(

    pet.totalEarned,

    Number(total)

  );

  pass("90_CYCLE_REWARD_" + type.toUpperCase());

}

/* TEST 3 — DEATH WITHOUT FEEDING */

{

  const pet = createBeast("dragon", START);

  const result = settlePets(

    [pet],

    START + 7 * HOUR

  );

  assert.equal(result.earned, 0n);
  assert.equal(result.pets.length, 0);
  assert.equal(result.removed.length, 1);

  pass("DEATH_AT_7_HOURS");

}

/* TEST 4 — MISSED CLEANING */

{

  const pet = createBeast("dragon", START);

  pet.lastFedAt = START + 4 * HOUR;

  const result = settlePets(

    [pet],

    START + 8 * HOUR

  );

  assert.equal(result.earned, 0n);
  assert.equal(result.pets.length, 1);
  assert.equal(pet.rewardCycles, 1);

  pass("MISSED_CLEANING_NO_REWARD");

}

/* TEST 5 — RESTART PROJECTION */

{

  const pet = createBeast("dragon", START);

  pet.lastFedAt = START + 4 * HOUR;
  pet.lastCleanAt = START + 4 * HOUR;

  const due = START + 8 * HOUR;

  const first = settlePets([pet], due);

  assert.equal(first.earned, 130n);

  const restored = JSON.parse(

    JSON.stringify(first.pets)

  );

  const second = settlePets(restored, due);

  assert.equal(second.earned, 0n);

  assert.equal(

    second.pets[0].rewardCycles,

    1

  );

  pass("RESTART_NO_REWARD_REPLAY");

}

/* TEST 6 — FOUR BEAST HABITAT */

{

  const pets = [

    "dragon",
    "fox",
    "phoenix",
    "qilin"

  ].map(type => {

    const pet = createBeast(type, START);

    pet.lastFedAt = START + 4 * HOUR;
    pet.lastCleanAt = START + 4 * HOUR;

    return pet;

  });

  const result = settlePets(

    pets,

    START + 8 * HOUR

  );

  assert.equal(result.earned, 9600n);
  assert.equal(result.pets.length, 4);

  pass("MULTI_BEAST_REWARD");

}

/* TEST 7 — CORRUPTED HABITAT */

{

  const pet = createBeast("dragon", START);

  pet.rewardCycles = 91;

  assert.throws(

    () => settlePets([pet], START),

    /INVALID_SPIRIT_TIMELINE/

  );

  pass("CORRUPTED_HABITAT_REJECTED");

}

console.log(

  "[SPIRIT RUNTIME V21F.9D] ALL PASS"

);