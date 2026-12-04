// The basic attack kept on the left button as a loadout loads (src/loot/loadoutFit.ts `keepAttack`, #999): a warrior
// back from a two-hander to a sword and shield found his left button empty, saved so in the shield's loadout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepAttack, SKILL_KEYS } from '../../../src/loot/loadoutFit.ts';
import warrior from '../../../src/data/classes/warrior.ts';

const SWORD_AND_SHIELD = { weapon: true, shield: true, twoHanded: false, offWeapon: false };
const BARE = { weapon: false, shield: false, twoHanded: false, offWeapon: false };

/** A loadout with every key empty, `over` laid on it. */
const loadout = (over = {}) => ({ ...Object.fromEntries(SKILL_KEYS.map((key) => [key, null])), ...over });

test('an empty left button gets the attack back', () => {
  const l = keepAttack(warrior, loadout({ mouse2: 'raiseShield' }), SWORD_AND_SHIELD);
  assert.equal(l.mouse0, 'cleave');
});

test('with empty hands it is the fists', () => {
  assert.equal(keepAttack(warrior, loadout(), BARE).mouse0, 'savageFists');
});

test('an attack moved to another key stays there, the left button empty', () => {
  const l = keepAttack(warrior, loadout({ 1: 'cleave' }), SWORD_AND_SHIELD);
  assert.equal(l.mouse0, null);
  assert.equal(l[1], 'cleave');
});

test('another skill on the left button stays', () => {
  const l = keepAttack(warrior, loadout({ mouse0: 'tempest' }), SWORD_AND_SHIELD);
  assert.equal(l.mouse0, 'tempest');
});
