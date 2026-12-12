// Every way of wearing gear, as the wearing rules judge it (wear.ts): what comes off, the room a store needs for it,
// and the slot a worn item dragged onto a stored one swaps through. `npm run loot:test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placesOff, slotToSwap, takenOff, type Hands, type Room, type Worn } from './wear.ts';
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
const FULL: Room = { held: SIZE, size: SIZE };
/** a store with one free cell */
const ONE_FREE: Room = { held: SIZE - 1, size: SIZE };
/** an over-full store (an old build's bank) */
const OVER_FULL: Room = { held: SIZE + 13, size: SIZE };

test('a piece worn over another of its slot takes that one off alone, and needs no free cell', () => {
  const worn: Worn = { head: helm };
  assert.deepEqual(takenOff(worn, otherHelm, 'head', warrior), ['head']);
  assert.deepEqual(placesOff(worn, otherHelm, 'head', warrior, FULL), ['own']);
});

test('a piece put on an empty slot takes nothing off', () => {
  assert.deepEqual(takenOff({}, helm, 'head', warrior), []);
  assert.deepEqual(placesOff({}, helm, 'head', warrior, FULL), []);
});

test('a two-hander over a one-hander and a shield takes both off: it needs one free cell', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.deepEqual(takenOff(worn, greatsword, 'weapon', warrior), ['weapon', 'offhand']);
  assert.deepEqual(placesOff(worn, greatsword, 'weapon', warrior, ONE_FREE), ['own', 'own']);
  assert.equal(placesOff(worn, greatsword, 'weapon', warrior, FULL), null);
});

test('a two-hander beside a shield alone takes the shield off into its cell: no free cell needed', () => {
  const worn: Worn = { offhand: shield };
  assert.deepEqual(takenOff(worn, greatsword, 'weapon', warrior), ['offhand']);
  assert.deepEqual(placesOff(worn, greatsword, 'weapon', warrior, FULL), ['own']);
});

test('a two-hander over two one-handers (dual-wielding) takes both off: it needs one free cell', () => {
  const worn: Worn = { weapon: sword, offhand: axe };
  assert.deepEqual(takenOff(worn, greatsword, 'weapon', warrior), ['weapon', 'offhand']);
  assert.equal(placesOff(worn, greatsword, 'weapon', warrior, FULL), null);
});

test('a two-hander over a two-hander swaps the two, with no free cell', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, maul, 'weapon', warrior), ['weapon']);
  assert.deepEqual(placesOff(worn, maul, 'weapon', warrior, FULL), ['own']);
});

test('the other way: a shield beside a two-hander takes the two-hander off into its cell, with no free cell', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, shield, 'offhand', warrior), ['weapon']);
  assert.deepEqual(placesOff(worn, shield, 'offhand', warrior, FULL), ['own']);
});

test('the other way: a one-hander over a two-hander swaps the two, with no free cell; then the shield goes on', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, sword, 'weapon', warrior), ['weapon']);
  assert.deepEqual(placesOff(worn, sword, 'weapon', warrior, FULL), ['own']);
  const after: Worn = { weapon: sword };
  assert.deepEqual(takenOff(after, shield, 'offhand', warrior), []);
});

test('a one-hander into the off-hand beside a two-hander takes the two-hander off', () => {
  const worn: Worn = { weapon: greatsword };
  assert.deepEqual(takenOff(worn, axe, 'offhand', warrior), ['weapon']);
});

test('an over-full store (an old build\'s bank) still swaps one for one, but takes nothing more', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.deepEqual(placesOff(worn, axe, 'weapon', warrior, OVER_FULL), ['own']);
  assert.equal(placesOff(worn, greatsword, 'weapon', warrior, OVER_FULL), null);
});

test('a two-hander over a one-hander and a shield, its store full: the second goes to the other store where it\'s open', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.deepEqual(placesOff(worn, greatsword, 'weapon', warrior, FULL, ONE_FREE), ['own', 'spare']);
});

test('its store full and the other one not open (the stash away from the chest): refused', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.equal(placesOff(worn, greatsword, 'weapon', warrior, FULL), null);
});

test('both stores full: refused', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.equal(placesOff(worn, greatsword, 'weapon', warrior, FULL, FULL), null);
});

test('its own store has room: both go there, the open other store left alone', () => {
  const worn: Worn = { weapon: sword, offhand: shield };
  assert.deepEqual(placesOff(worn, greatsword, 'weapon', warrior, ONE_FREE, ONE_FREE), ['own', 'own']);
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
