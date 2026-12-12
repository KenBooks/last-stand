// Every way of wearing gear, as the wearing rules judge it (wear.ts): what comes off, the room a store needs for it,
// and the slot a worn item dragged onto a stored one swaps through. `npm run loot:test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomToWear, slotToSwap, takenOff, type Hands, type Worn } from './wear.ts';
import type { Item, Slot } from '../types';

/** A test item: its base names what it is (a two-hander's base is `great`). */
function gear(id: string, slot: Slot, base = 'plain'): Item {
  return { id, slot, base, name: id, rarity: 'common', ilvl: 1, stats: {} } as unknown as Item;
}

/** A dual-wielding warrior's hands: a one-hander fits either hand, a two-hander the main hand alone. */
const warrior: Hands = {
  twoHanded: (it) => !!it && it.slot === 'weapon' && it.base === 'great',
  slotsFor: (it) => (it.slot === 'weapon' && it.base !== 'great' ? ['weapon', 'offhand'] : [it.slot]),
};

const sword = gear('sword', 'weapon');
const axe = gear('axe', 'weapon');
const greatsword = gear('greatsword', 'weapon', 'great');
const maul = gear('maul', 'weapon', 'great');
const shield = gear('shield', 'offhand');
const otherShield = gear('other-shield', 'offhand');
const helm = gear('helm', 'head');
const otherHelm = gear('other-helm', 'head');

const SIZE = 40;
/** a store with no free cell */
const FULL = SIZE;
/** a store with one free cell */
const ONE_FREE = SIZE - 1;

test('a piece worn over another of its slot takes that one off alone, and needs no free cell', () => {
  const worn: Worn = { head: helm };
  assert.deepEqual(takenOff(worn, otherHelm, 'head', warrior), ['head']);
  assert.equal(roomToWear(worn, otherHelm, 'head', warrior, FULL, SIZE), true);
});

test('a piece put on an empty slot takes nothing off', () => {
  assert.deepEqual(takenOff({}, helm, 'head', warrior), []);
  assert.equal(roomToWear({}, helm, 'head', warrior, FULL, SIZE), true);
});

test('a two-hander over a one-hander and a shield takes both off: it needs one free cell', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.deepEqual(takenOff(worn, greatsword, 'weapon', warrior), ['weapon', 'offhand']);
  assert.equal(roomToWear(worn, greatsword, 'weapon', warrior, ONE_FREE, SIZE), true);
  assert.equal(roomToWear(worn, greatsword, 'weapon', warrior, FULL, SIZE), false);
});

test('a two-hander beside a shield alone takes the shield off into its cell: no free cell needed', () => {
  const worn: Worn = { offhand: shield };
  assert.deepEqual(takenOff(worn, greatsword, 'weapon', warrior), ['offhand']);
  assert.equal(roomToWear(worn, greatsword, 'weapon', warrior, FULL, SIZE), true);
});

test('a two-hander over two one-handers (dual-wielding) takes both off: it needs one free cell', () => {
  const worn: Worn = { weapon: sword, offhand: axe };
  assert.deepEqual(takenOff(worn, greatsword, 'weapon', warrior), ['weapon', 'offhand']);
  assert.equal(roomToWear(worn, greatsword, 'weapon', warrior, FULL, SIZE), false);
});

test('a two-hander over a two-hander swaps the two, with no free cell', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, maul, 'weapon', warrior), ['weapon']);
  assert.equal(roomToWear(worn, maul, 'weapon', warrior, FULL, SIZE), true);
});

test('the other way: a shield beside a two-hander takes the two-hander off into its cell, with no free cell', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, shield, 'offhand', warrior), ['weapon']);
  assert.equal(roomToWear(worn, shield, 'offhand', warrior, FULL, SIZE), true);
});

test('the other way: a one-hander over a two-hander swaps the two, with no free cell; then the shield goes on', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, sword, 'weapon', warrior), ['weapon']);
  assert.equal(roomToWear(worn, sword, 'weapon', warrior, FULL, SIZE), true);
  const after: Worn = { weapon: sword };
  assert.deepEqual(takenOff(after, shield, 'offhand', warrior), []);
});

test('a one-hander into the off-hand beside a two-hander takes the two-hander off', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, axe, 'offhand', warrior), ['weapon']);
});

test('an over-full store (an old build\'s bank) still swaps one for one, but takes nothing more', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.equal(roomToWear(worn, axe, 'weapon', warrior, SIZE + 13, SIZE), true);
  assert.equal(roomToWear(worn, greatsword, 'weapon', warrior, SIZE + 13, SIZE), false);
});

test('a worn piece dragged onto a stored one of its slot swaps through its own slot', () => {
  assert.equal(slotToSwap({ head: helm }, 'head', otherHelm, warrior), 'head');
  assert.equal(slotToSwap({ offhand: shield }, 'offhand', otherShield, warrior), 'offhand');
});

test('a worn shield dragged onto a two-hander puts the two-hander on in the main hand, which takes the shield off', () => {
  assert.equal(slotToSwap({ weapon: sword, offhand: shield }, 'offhand', greatsword, warrior), 'weapon');
  assert.equal(slotToSwap({ offhand: shield }, 'offhand', greatsword, warrior), 'weapon');
});

test('a worn two-hander dragged onto a shield puts the shield on, which takes the two-hander off', () => {
  assert.equal(slotToSwap({ weapon: greatsword }, 'weapon', shield, warrior), 'offhand');
});

test('a worn off-hand one-hander dragged onto another one-hander swaps through the off-hand', () => {
  assert.equal(slotToSwap({ weapon: sword, offhand: axe }, 'offhand', gear('dagger', 'weapon'), warrior), 'offhand');
});

test('a worn piece dragged onto a stored piece of another slot never swaps', () => {
  assert.equal(slotToSwap({ head: helm }, 'head', shield, warrior), null);
  assert.equal(slotToSwap({ weapon: sword, offhand: shield }, 'weapon', otherShield, warrior), null);
  assert.equal(slotToSwap({}, 'head', otherHelm, warrior), null);
});
