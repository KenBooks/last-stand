// The hero's two stores of items, the inventory he carries (I, anywhere) and the stash in the village's chest, as plain
// rules on lists: where a save from before the stash was split puts its items, and where banked loot goes. Pure (no
// storage, no game state), so `stores.test.ts` runs them under Node: `npm run loot:test`.
import type { Item } from '../types';

/** the two stores: what the hero carries, and the chest's */
export type StoreId = 'inventory' | 'stash';

/** how many items each store holds */
export type StoreSizes = Record<StoreId, number>;

/** An order of items, the best first (`byValue` in `items.ts`: rarity, then power). */
export type ItemOrder = (a: Item, b: Item) => number;

/** A profile's two stores. */
export interface Stores { inventory: Item[]; stash: Item[] }

/**
 * A save from before the split, its one store of up to 60 (`stash`) shared out once: the most valuable `inventory`
 * items (the bank summary's order) into the inventory, the rest into the stash's first slots. A full old store of 60
 * leaves the stash 20 free. Nothing is dropped: past both stores' room (an edited save; an old store held 60 at most)
 * the stash is left over-full, and takes nothing more till it's under its size again.
 */
export function splitOldStore(old: Item[], order: ItemOrder, sizes: StoreSizes): Stores {
  const sorted = old.slice().sort(order);
  return { inventory: sorted.slice(0, sizes.inventory), stash: sorted.slice(sizes.inventory) };
}

/** Where a run's banked loot goes: each item into the inventory while it has room, then the stash, the best first. */
export interface Banked { inventory: Item[]; stash: Item[]; floor: Item[] }

/** A run's spoils shared out over the stores' free room, the best first into the inventory; what neither holds is for
 *  the lobby floor (`floor`), never lost unseen. */
export function placeBanked(stores: Stores, loot: Item[], order: ItemOrder, sizes: StoreSizes): Banked {
  const sorted = loot.slice().sort(order);
  const inventoryRoom = Math.max(0, sizes.inventory - stores.inventory.length);
  const stashRoom = Math.max(0, sizes.stash - stores.stash.length);
  return {
    inventory: sorted.slice(0, inventoryRoom),
    stash: sorted.slice(inventoryRoom, inventoryRoom + stashRoom),
    floor: sorted.slice(inventoryRoom + stashRoom),
  };
}

/** The other store: an item moved at the chest goes there. */
export const otherStore = (store: StoreId): StoreId => (store === 'inventory' ? 'stash' : 'inventory');
