// The stores' rules (stores.ts): an old save's one store shared out once, and a bank's loot placed. Items here carry
// their value in their id's number, the higher the better, so an order is easy to read off the result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepOverInventory, otherStore, placeBanked, splitOldStore, type ItemOrder } from './stores.ts';
import type { Item } from '../types';

/** the game's sizes: 40 carried, 40 in the chest */
const SIZES = { inventory: 40, stash: 40 };

/** An item worth `value` (only its id is read by the order). */
const item = (value: number): Item => ({ id: `v${value}` }) as Item;
/** the value an item was made with */
const valueOf = (it: Item): number => Number(it.id.slice(1));
/** the best first, as `byValue` orders */
const best: ItemOrder = (a, b) => valueOf(b) - valueOf(a);
/** `count` items worth 1 to `count`, shuffled so the order isn't the input's */
function store(count: number): Item[] {
  const items = Array.from({ length: count }, (_, i) => item(i + 1));
  return items.sort((a, b) => (valueOf(a) * 7919) % 101 - (valueOf(b) * 7919) % 101);
}
const values = (items: Item[]): number[] => items.map(valueOf);
/** the values `from` down to `to`, the best first */
const range = (from: number, to: number): number[] => Array.from({ length: from - to + 1 }, (_, i) => from - i);

test('an empty old store leaves both stores empty', () => {
  assert.deepEqual(splitOldStore([], best, SIZES), { inventory: [], stash: [] });
});

test('39 old items all go to the inventory, the stash empty', () => {
  const split = splitOldStore(store(39), best, SIZES);
  assert.deepEqual(values(split.inventory), range(39, 1));
  assert.deepEqual(split.stash, []);
});

test('40 old items fill the inventory exactly', () => {
  const split = splitOldStore(store(40), best, SIZES);
  assert.deepEqual(values(split.inventory), range(40, 1));
  assert.deepEqual(split.stash, []);
});

test('a full old store of 60: the best 40 carried, the next 20 in the stash, 20 of its slots free', () => {
  const split = splitOldStore(store(60), best, SIZES);
  assert.deepEqual(values(split.inventory), range(60, 21));
  assert.deepEqual(values(split.stash), range(20, 1));
  assert.equal(SIZES.stash - split.stash.length, 20);
});

test('past 60 (an edited save) the stash takes the rest, up to its 40, and over it nothing is dropped', () => {
  const seventy = splitOldStore(store(70), best, SIZES);
  assert.deepEqual(values(seventy.inventory), range(70, 31));
  assert.deepEqual(values(seventy.stash), range(30, 1));
  const ninety = splitOldStore(store(90), best, SIZES);
  assert.equal(ninety.inventory.length, 40);
  assert.equal(ninety.stash.length, 50);
  assert.deepEqual(values(ninety.stash).slice(0, 2), [50, 49]);
});

test('the split keeps every item once, whatever the count', () => {
  for (const count of [0, 1, 39, 40, 41, 60, 61, 80, 81, 200]) {
    const old = store(count);
    const split = splitOldStore(old, best, SIZES);
    const ids = [...split.inventory, ...split.stash].map((it) => it.id).sort();
    assert.deepEqual(ids, old.map((it) => it.id).sort(), `${count} items`);
  }
});

test('the split leaves the old list as it was', () => {
  const old = store(60);
  const before = values(old);
  splitOldStore(old, best, SIZES);
  assert.deepEqual(values(old), before);
});

test('banking pulls the best stashed gear into inventory when all gear fits there', () => {
  const placed = placeBanked({ inventory: [item(1)], stash: [item(900)] }, [item(10), item(20)], best, SIZES);
  assert.deepEqual(values(placed.inventory), [900, 20, 10, 1]);
  assert.deepEqual(placed.stash, []);
  assert.deepEqual(placed.overflow, []);
});

test('better spoils bump the weakest inventory items to a stash with room', () => {
  const placed = placeBanked({ inventory: store(39), stash: [] }, [item(100), item(300), item(200)], best, SIZES);
  assert.deepEqual(values(placed.inventory).slice(0, 3), [300, 200, 100]);
  assert.deepEqual(values(placed.stash), [2, 1]);
  assert.deepEqual(placed.overflow, []);
});

test('both full stores keep the best candidates and overflow contains exactly the lowest', () => {
  const stash = range(80, 41).map(item);
  const placed = placeBanked({ inventory: store(40), stash }, [item(99), item(0), item(45.5)], best, SIZES);
  assert.deepEqual(values(placed.inventory), [99, ...range(80, 46), 45.5, ...range(45, 43)]);
  assert.deepEqual(values(placed.stash), range(42, 3));
  assert.deepEqual(values(placed.overflow), [2, 1, 0]);
});

test('an existing overfull stash returns to capacity on a bank with spoils', () => {
  const stash = range(95, 41).map(item);
  const placed = placeBanked({ inventory: store(40), stash }, [item(96)], best, SIZES);
  assert.deepEqual(values(placed.inventory), range(96, 57));
  assert.deepEqual(values(placed.stash), range(56, 17));
  assert.deepEqual(values(placed.overflow), range(16, 1));
});

test('banking equal gear keeps existing items and holds items committed to a trade', () => {
  const locked = item(0);
  const equippedTie = item(10);
  const newTie = item(10);
  const sizes = { inventory: 2, stash: 1 };
  const placed = placeBanked({ inventory: [locked, equippedTie], stash: [item(1)] },
    [newTie, item(-1)], best, sizes, new Set([locked.id]));
  assert.equal(placed.inventory[0], locked);
  assert.equal(placed.inventory[1], equippedTie);
  assert.equal(placed.stash[0], newTie);
  assert.deepEqual(values(placed.overflow), [1, -1]);
});

test('an already capped save is repartitioned by value and is stable on repeat', () => {
  const stores = { inventory: store(40), stash: range(80, 41).reverse().map(item) };
  const ranked = placeBanked(stores, [], best, SIZES);
  assert.deepEqual(values(ranked.inventory), range(80, 41));
  assert.deepEqual(values(ranked.stash), range(40, 1));
  assert.deepEqual(ranked.overflow, []);
  assert.deepEqual(placeBanked(ranked, [], best, SIZES), ranked);
});

test('an overfull stash uses free inventory slots before discarding any gear', () => {
  const placed = placeBanked({ inventory: [], stash: store(53) }, [], best, SIZES);
  assert.deepEqual(values(placed.inventory), range(53, 14));
  assert.deepEqual(values(placed.stash), range(13, 1));
  assert.deepEqual(placed.overflow, []);
});

test('load repair keeps the best 80 even when the weakest items were carried', () => {
  const stash = range(93, 41).map(item);
  const placed = placeBanked({ inventory: store(40), stash }, [], best, SIZES);
  assert.deepEqual(values(placed.inventory), range(93, 54));
  assert.deepEqual(values(placed.stash), range(53, 14));
  assert.deepEqual(values(placed.overflow), range(13, 1));
});

test('banking conserves all items exactly once across both stores and overflow', () => {
  for (const carried of [0, 1, 39, 40, 41]) {
    for (const chest of [0, 1, 39, 40, 53]) {
      for (const count of [0, 1, 2, 39, 40, 41, 80, 100]) {
        const inventory = store(carried);
        const stash = store(chest).map((it) => item(valueOf(it) + 100));
        const bag = store(count).map((it) => item(valueOf(it) + 200));
        const placed = placeBanked({ inventory, stash }, bag, best, SIZES);
        const all = [...inventory, ...stash, ...bag].sort(best);
        const partition = [...placed.inventory, ...placed.stash, ...placed.overflow];
        assert.deepEqual(partition, all, `${carried}+${chest}, ${count} banked`);
        assert.deepEqual(placed.inventory, all.slice(0, SIZES.inventory));
        assert.deepEqual(placed.stash, all.slice(SIZES.inventory, SIZES.inventory + SIZES.stash));
        assert.deepEqual(placed.overflow, all.slice(SIZES.inventory + SIZES.stash));
      }
    }
  }
});

test('manual transfers go to the other store in both directions', () => {
  assert.equal(otherStore('inventory'), 'stash');
  assert.equal(otherStore('stash'), 'inventory');
});

test('a trade over the inventory moves its newest into the stash, over its size if need be, none lost', () => {
  const stores = { inventory: [item(900), item(901), ...store(40)], stash: store(40) };
  assert.equal(keepOverInventory(stores, SIZES.inventory), 2);
  assert.equal(stores.inventory.length, 40);
  assert.deepEqual(values(stores.stash).slice(0, 2), [900, 901]);
  assert.equal(stores.stash.length, 42);
  assert.equal(keepOverInventory(stores, SIZES.inventory), 0);
});
