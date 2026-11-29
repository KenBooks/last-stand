// The attributes' live figures (src/ui/liveStats.ts): what the hero's skills do to a stat now, over his gear's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveStat } from '../../../src/ui/liveStats.ts';
import { FRENZY } from '../../../src/data/balance.ts';
import warrior from '../../../src/data/classes/warrior.ts';

/** The warrior's skill of `impl`, as his data has it. */
const skillOf = (impl) => warrior.skills.find((skill) => skill.impl === impl);

const FISTS = skillOf('savageFists');
const UNCHAINED = skillOf('unchained');
const RAMPAGE = skillOf('rampage');
const SHIELD = skillOf('raiseShield');
const THREAD = { impl: 'lifethread', name: 'Lifethread', icon: { glyph: '+', color: '#4cff6a' }, cooldown: 0 };

/** A hero's state with nothing on him, `over` laid on it. */
const state = (over = {}) => ({
  frenzy: 0, unchained: false, frenzyDef: FISTS, unchainedDef: UNCHAINED, shield: false, ...over,
});

test('nothing on him: every stat as his gear has it, and nothing named', () => {
  for (const key of ['lifeRegen', 'castSpeed', 'leech', 'armor', 'resist', 'moveSpeed', 'block', 'maxLife']) {
    const live = liveStat(key, 12, state());
    assert.equal(live.value, 12, key);
    assert.equal(live.mods.length, 0, key);
  }
});

test('Health regeneration: twice at a full Frenzy, three times at Unchained\'s most, a heal coming in on top', () => {
  assert.equal(liveStat('lifeRegen', 6, state({ frenzy: FRENZY.cap - 1 })).value, 6);
  const full = liveStat('lifeRegen', 6, state({ frenzy: FRENZY.cap }));
  assert.equal(full.value, 12);
  assert.equal(full.mods[0].def, FISTS);
  assert.equal(full.mods[0].good, true);
  const most = liveStat('lifeRegen', 6, state({ frenzy: FRENZY.unchained, unchained: true }));
  assert.equal(most.value, 18);
  assert.equal(most.mods[0].def, UNCHAINED);
  const heal = { rate: 40, healers: 1, took: true, def: THREAD };
  const healed = liveStat('lifeRegen', 6, state({ frenzy: FRENZY.cap, healsIn: [heal] }));
  assert.equal(healed.value, 12 + 40);
  assert.deepEqual(healed.mods.map((mod) => mod.def.impl), ['savageFists', 'lifethread']);
  assert.match(healed.mods[1].what, /\+40\.0 \/ s/);
  assert.doesNotMatch(healed.mods[1].what, /full/);
});

test('a heal coming in counts at his most Health too, said so, as his regeneration does', () => {
  const full = liveStat('lifeRegen', 6, state({ healsIn: [{ rate: 40, healers: 1, took: false, def: THREAD }] }));
  assert.equal(full.value, 6 + 40);
  assert.match(full.mods[0].what, /\+40\.0 \/ s healed \(Health full\)/);
});

test('two healers\' beams: summed in one line, saying how many', () => {
  const both = liveStat('lifeRegen', 6, state({ healsIn: [{ rate: 70, healers: 2, took: true, def: THREAD }] }));
  assert.equal(both.value, 6 + 70);
  assert.equal(both.mods.length, 1);
  assert.match(both.mods[0].what, /\+70\.0 \/ s healed from 2 healers/);
});

test("Frenzy's stacks: haste and leech raised, reductions lowered (red)", () => {
  const live = state({ frenzy: 4 });
  assert.equal(liveStat('castSpeed', 10, live).value, 10 + 4 * FRENZY.haste);
  assert.equal(liveStat('leech', 0, live).value, 4 * FRENZY.leech);
  const armor = liveStat('armor', 20, live);
  assert.ok(Math.abs(armor.value - (100 - 80 * (1 + 4 * FRENZY.frail / 100))) < 1e-9);
  assert.equal(armor.mods[0].good, false);
});

test('a channel held: its pace on movement, a raised shield its block', () => {
  const held = liveStat('moveSpeed', 6, state({ channel: RAMPAGE }));
  assert.equal(held.value, 6 * RAMPAGE.moveMult);
  assert.equal(held.mods[0].good, false);
  assert.equal(liveStat('block', 20, state({ channel: SHIELD, shield: true })).value, 100);
  assert.equal(liveStat('blockAmount', 50, state({ channel: SHIELD, shield: true })).value, 50 * SHIELD.block);
  assert.equal(liveStat('block', 20, state({ channel: SHIELD, shield: false })).value, 20, 'no shield, no block');
});

test("the tavern's ale names itself on his Health, its share already in the figure", () => {
  const ale = { share: 1.05, waves: 3, def: { impl: 'ale', name: 'Ale', icon: { glyph: 'A', color: '#fc0' } } };
  const live = liveStat('maxLife', 1365, state({ ale }));
  assert.equal(live.value, 1365);
  assert.match(live.mods[0].what, /\+5% Health for 3 waves/);
});
