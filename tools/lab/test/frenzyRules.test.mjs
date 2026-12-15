// The berserker's Frenzy rules (src/combat/frenzyRules.ts) and the warrior's data they read: Wrath has no cooldown,
// Bloodrush none at a full Frenzy and builds none, a foe's blow builds a stack whatever it deals, and a full Frenzy
// regenerates faster.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  blowCounts, cooldownFor, cooldownLeftFor, costFor, frenzyAfterBlow, frenzyFull, regenAt,
} from '../../../src/combat/frenzyRules.ts';
import { FRENZY, RAMPAGE } from '../../../src/data/balance.ts';
import mage from '../../../src/data/classes/mage.ts';
import warrior from '../../../src/data/classes/warrior.ts';

/** The warrior's skill of `impl`, as his data has it. */
function skillOf(impl) {
  const def = warrior.skills.find((skill) => skill.impl === impl);
  assert.ok(def, `the warrior has ${impl}`);
  return def;
}

const NO_CDR = 0;

test('Hollow Star always takes a minute across waves, while gear still shortens Maelstrom', () => {
  const star = mage.skills.find(s => s.impl === 'hollowStar');
  const storm = mage.skills.find(s => s.impl === 'maelstrom');
  assert.ok(star && storm);
  assert.equal(star.keepsCooldown, true);
  for (const cdr of [0, 25, 50]) assert.equal(cooldownFor(star, 0, cdr), 60);
  assert.equal(cooldownFor(storm, 0, 25), storm.cooldown * 0.75);
});

test('Wrath has no cooldown, at any Frenzy', () => {
  const wrath = skillOf('wrath');
  assert.equal(wrath.cooldown, 0);
  for (const frenzy of [1, 5, FRENZY.cap, FRENZY.unchained]) assert.equal(cooldownFor(wrath, frenzy, NO_CDR), 0);
});

test('Bloodrush starts no cooldown cast at a full Frenzy, its own below it', () => {
  const rush = skillOf('bloodrush');
  assert.ok(rush.cooldown > 0, 'its own cooldown stays for below a full Frenzy');
  assert.equal(cooldownFor(rush, FRENZY.cap, NO_CDR), 0);
  assert.equal(cooldownFor(rush, FRENZY.unchained, NO_CDR), 0, 'past the cap under Unchained too');
  assert.equal(cooldownFor(rush, FRENZY.cap - 1, NO_CDR), rush.cooldown);
  assert.equal(cooldownFor(rush, 0, NO_CDR), rush.cooldown);
  assert.equal(cooldownFor(rush, 0, 20), rush.cooldown * 0.8, 'cooldown reduction as before');
});

test("a cooldown already running on Bloodrush reads none while the Frenzy is full, and runs on below it", () => {
  const rush = skillOf('bloodrush');
  assert.equal(cooldownLeftFor(rush, FRENZY.cap, 4), 0);
  assert.equal(cooldownLeftFor(rush, FRENZY.cap - 1, 4), 4);
  assert.equal(cooldownLeftFor(skillOf('pounce'), FRENZY.cap, 2), 2, 'other skills keep theirs at a full Frenzy');
});

test('Bloodrush cast again within its cooldown costs twice the last, each time', () => {
  const rush = skillOf('bloodrush');
  assert.equal(rush.overCooldownCost, 2);
  const costs = [0, 1, 2, 3].map((over) => costFor(rush, over));
  assert.deepEqual(costs, [rush.cost, rush.cost * 2, rush.cost * 4, rush.cost * 8]);
  assert.equal(costFor(skillOf('pounce'), 3), skillOf('pounce').cost, 'other skills cost their own');
});

test('Bloodrush builds no Frenzy and its hits do not hold the decay off', () => {
  const rush = skillOf('bloodrush');
  assert.ok(!rush.frenzy, 'no stacks for the foes it strikes');
  assert.equal(rush.holdsNoFrenzy, true);
  assert.equal(rush.freeAtFullFrenzy, true);
});

test('a foe blow builds exactly one stack, whatever it dealt, up to the cap', () => {
  // (the rule takes no damage at all: a blow brought to 0, blocked, warded or huge is one stack)
  assert.equal(frenzyAfterBlow(0, FRENZY.cap, true, 'strike'), 1);
  assert.equal(frenzyAfterBlow(4, FRENZY.cap, true, 'slam'), 5);
  assert.equal(frenzyAfterBlow(FRENZY.cap - 1, FRENZY.cap, true, 'bolt'), FRENZY.cap);
  assert.equal(frenzyAfterBlow(FRENZY.cap, FRENZY.cap, true, 'strike'), FRENZY.cap, 'held at the cap');
  assert.equal(frenzyAfterBlow(FRENZY.cap, FRENZY.unchained, true, 'strike'), FRENZY.cap + 1, "Unchained's cap");
  assert.equal(frenzyAfterBlow(3, FRENZY.cap, true), 4, 'an attacker unknown is a blow');
});

test("a lingering attack's tick builds none, its landing blow does", () => {
  for (const tick of ['burn', 'fire', 'burning', 'thorns', 'spores', 'bramble', 'poison', 'choir']) {
    assert.equal(blowCounts(tick), false, tick);
    assert.equal(frenzyAfterBlow(2, FRENZY.cap, true, tick), 2, tick);
  }
  for (const blow of ['strike', 'slam', 'bolt', 'lava', 'charge', 'bomb', 'roots', 'crush', 'toll']) {
    assert.equal(blowCounts(blow), true, blow);
  }
});

test('a hero who does not fight with Frenzy (an armed warrior) gains nothing from a blow', () => {
  assert.equal(frenzyAfterBlow(0, FRENZY.cap, false, 'strike'), 0);
  // (an armed warrior's skills keep their cooldowns whatever the stacks)
  for (const impl of ['bullRush', 'powerStrike', 'ironBellow']) {
    const def = skillOf(impl);
    assert.equal(cooldownFor(def, FRENZY.cap, NO_CDR), def.cooldown, impl);
  }
});

test('a full Frenzy doubles Health Regeneration, Unchained at its most triples it', () => {
  assert.equal(frenzyFull(FRENZY.cap - 1), false);
  assert.equal(frenzyFull(FRENZY.cap), true);
  assert.equal(regenAt(0, false), 1);
  assert.equal(regenAt(FRENZY.cap - 1, false), 1);
  assert.equal(regenAt(FRENZY.cap, false), 2);
  assert.equal(regenAt(FRENZY.cap + 2, true), 2, 'under Unchained short of its most');
  assert.equal(regenAt(FRENZY.unchained, true), 3);
});

test('Rampage builds 5% a punch landed up to twice its damage and drain, and holds no Frenzy of itself', () => {
  assert.equal(RAMPAGE.most, 1);
  assert.equal(RAMPAGE.perPunch, 0.05);
  assert.equal(RAMPAGE.most / RAMPAGE.perPunch, 20, 'its most after 20 punches landed');
  assert.equal(skillOf('rampage').frenzyHolds, undefined);
});
