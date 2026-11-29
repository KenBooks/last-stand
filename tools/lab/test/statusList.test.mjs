// The HUD's status row's rules (src/ui/statusList.ts): which effects show on a hero, with what count and time left,
// and in what order (what holds him first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statusesOf, leftText, HEMMED_FROM, MENDING_FOR } from '../../../src/ui/statusList.ts';

const NOW = 100;

/** A hero's state with nothing on him, `over` laid on it. */
const hero = (over = {}) => ({
  vines: 0, rootedUntil: -1, caged: false, stunnedUntil: -1, seizedUntil: -1, guardBroken: -1, drag: 1,
  chilledUntil: -1, heldUntil: -1, heldFrozen: false, ward: null, unchainedUntil: -1, healAt: null, aleWaves: 0,
  ...over,
});

const ids = (h) => statusesOf(h, NOW).map((s) => s.id);

test('a hero with nothing on him shows nothing', () => {
  assert.deepEqual(statusesOf(hero(), NOW), []);
});

test('vines show how many hold him and the longest hold left', () => {
  const [vines] = statusesOf(hero({ vines: 3, rootedUntil: NOW + 1.25 }), NOW);
  assert.equal(vines.id, 'vines');
  assert.equal(vines.count, '×3');
  assert.equal(vines.left, 1.25);
});

test('vines let go (a dash, an arrow) show nothing though a count was left', () => {
  assert.deepEqual(ids(hero({ vines: 2, rootedUntil: -1 })), []);
});

test('what holds him comes before what helps him, whatever came first', () => {
  const ward = { amount: 40.2, t: 3 };
  const h = hero({ aleWaves: 2, ward, vines: 1, rootedUntil: NOW + 1, stunnedUntil: NOW + 0.5 });
  assert.deepEqual(ids(h), ['vines', 'stunned', 'ward', 'ale']);
  const shown = statusesOf(h, NOW).find((s) => s.id === 'ward');
  assert.equal(shown.count, '41');
});

test('a crowd shows once it takes a tenth of his pace, rounded to 5%', () => {
  assert.deepEqual(ids(hero({ drag: 1 - HEMMED_FROM + 0.01 })), []);
  const [hemmed] = statusesOf(hero({ drag: 0.68 }), NOW);
  assert.equal(hemmed.count, '−30%');
});

test('a duel\'s hold is frozen or dazed as it was cast', () => {
  assert.deepEqual(ids(hero({ heldUntil: NOW + 1, heldFrozen: true })), ['frozen']);
  assert.deepEqual(ids(hero({ heldUntil: NOW + 1, heldFrozen: false })), ['dazed']);
});

test('a heal coming in shows only while it still gives', () => {
  assert.deepEqual(ids(hero({ healAt: NOW - MENDING_FOR / 2 })), ['mending']);
  assert.deepEqual(ids(hero({ healAt: NOW - MENDING_FOR * 2 })), []);
});

test('time left reads in whole seconds up, tenths under one', () => {
  assert.equal(leftText(2.01), '3');
  assert.equal(leftText(0.44), '0.4');
  assert.equal(leftText(null), '');
  assert.equal(leftText(0), '');
});
