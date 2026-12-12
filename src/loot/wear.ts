// What putting an item on takes off, and whether the store it came from has the room for it, as plain rules (no
// profile, no storage), so `npm run loot:test` holds every way of wearing gear (wear.test.ts). From the owner: "it
// should also be possible to equip two handed instead of one handed and shield... as long as there is space to take
// off 2 items (1 available slot, 1 replacing current)", "and vice versa", and of a worn item dragged onto a stored
// one: "we need swap without free slot"; of the second piece off: "should only move to stash if stash is open".
import type { Item, Slot } from '../types';

/** The gear worn, by slot. */
export type Worn = Partial<Record<Slot, Item>>;

/** What a class's hands allow: whether an item is two-handed, and the slots an item may be worn in. */
export interface Hands {
  twoHanded(it: Item | undefined): boolean;
  slotsFor(it: Item): Slot[];
}

/** The slots `item` put on in `slot` empties: the slot's own wearer, then a hand the item can't share (a two-hander
 *  put on takes the off-hand off; an off-hand put on beside a two-hander takes the two-hander off). The item itself
 *  never counts, where it's worn already. */
export function takenOff(worn: Worn, item: Item, slot: Slot, hands: Hands): Slot[] {
  const slots: Slot[] = [];
  if (worn[slot] && worn[slot] !== item) slots.push(slot);
  const clash = slot === 'weapon' && hands.twoHanded(item) ? 'offhand'
    : slot === 'offhand' && hands.twoHanded(worn.weapon) ? 'weapon' : null;
  if (clash && worn[clash] && worn[clash] !== item) slots.push(clash);
  return slots;
}

/** A store's fill: the items it holds and how many it may. */
export interface Room {
  held: number;
  size: number;
}

/** Where each piece `item` put on in `slot` takes off goes, in `takenOff`'s order: `own`, the store the item came
 *  from, or `spare`, the other store where it's open (the stash at the chest alone; the inventory always). The
 *  first goes into the item's own cell, freed, so one comes off with no room (even into an over-full store, an old
 *  build's bank); a second into a free cell of its own store, else of the open other one. Null: no room for it. */
export function placesOff(worn: Worn, item: Item, slot: Slot, hands: Hands, own: Room, spare?: Room):
  ('own' | 'spare')[] | null {
  const off = takenOff(worn, item, slot, hands);
  if (off.length <= 1) return off.map(() => 'own');
  if (own.held < own.size) return ['own', 'own'];
  return spare && spare.held < spare.size ? ['own', 'spare'] : null;
}

/** The slot a stored item `onto` is put on in, so that the worn item in `dragged` comes off for it (a worn item
 *  dragged onto a stored one: the two change places): the dragged slot where `onto` fits it, else any slot of `onto`'s
 *  whose wearing takes `dragged` off (a worn shield dragged onto a two-hander; a worn two-hander onto a shield).
 *  Null: wearing `onto` never takes `dragged` off. */
export function slotToSwap(worn: Worn, dragged: Slot, onto: Item, hands: Hands): Slot | null {
  if (!worn[dragged]) return null;
  const slots = hands.slotsFor(onto);
  if (slots.includes(dragged)) return dragged;
  return slots.find((slot) => takenOff(worn, onto, slot, hands).includes(dragged)) ?? null;
}
