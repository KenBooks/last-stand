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
 * leaves the stash 20 free. The profile loader caps the result after checking the saved items.
 */
export function splitOldStore(old: Item[], order: ItemOrder, sizes: StoreSizes): Stores {
  const sorted = old.slice().sort(order);
  return { inventory: sorted.slice(0, sizes.inventory), stash: sorted.slice(sizes.inventory) };
}

/** The final stores and the items displaced past both of their capacities. */
export interface Banked extends Stores { overflow: Item[] }

/** Rank the two stores and new spoils together. Carry the first page of gear and stash the next.
 *  Existing items win ties and pending trades keep their items. */
export function placeBanked(stores: Stores, loot: Item[], order: ItemOrder, sizes: StoreSizes,
  locked?: ReadonlySet<string>): Banked {
  const rank: ItemOrder = (a, b) => Number(locked?.has(b.id) ?? false) - Number(locked?.has(a.id) ?? false)
    || order(a, b);
  const capacity = sizes.inventory + sizes.stash;
  const ranked = [...stores.inventory, ...stores.stash, ...loot].sort(rank);
  return {
    inventory: ranked.slice(0, sizes.inventory),
    stash: ranked.slice(sizes.inventory, capacity),
    overflow: ranked.slice(capacity),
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
