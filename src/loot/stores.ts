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

/** The final stores and the items displaced past both of their capacities. */
export interface Banked extends Stores { overflow: Item[] }

/** Rank the spoils against the inventory, then rank what doesn't fit against the stash.
 *  Existing items win ties and items committed to a pending trade keep their place. */
export function placeBanked(stores: Stores, loot: Item[], order: ItemOrder, sizes: StoreSizes,
  locked?: ReadonlySet<string>): Banked {
  if (!loot.length) return { ...stores, overflow: [] };
  const rank: ItemOrder = (a, b) => Number(locked?.has(b.id) ?? false) - Number(locked?.has(a.id) ?? false)
    || order(a, b);
  const carried = [...stores.inventory, ...loot].sort(rank);
  const kept = [...stores.stash, ...carried.slice(sizes.inventory)].sort(rank);
  return {
    inventory: carried.slice(0, sizes.inventory),
    stash: kept.slice(0, sizes.stash),
    overflow: kept.slice(sizes.stash),
  };
}

/** Items over what the inventory holds (a trade that came in with an item picked up meanwhile): the first `over`
 *  (the newest) moved from its front to the stash's, over its size if need be. Never to the floor. */
export function keepOverInventory(stores: Stores, size: number): number {
  const over = stores.inventory.length - size;
  if (over <= 0) return 0;
  stores.stash.unshift(...stores.inventory.splice(0, over));
  return over;
}

/** The other store: an item moved at the chest goes there. */
export const otherStore = (store: StoreId): StoreId => (store === 'inventory' ? 'stash' : 'inventory');
