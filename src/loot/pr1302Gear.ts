// PR 1302's test gear (Odo's Gear and Curios tabs). On that PR's preview every hero holds gear of every rarity up to
// ultimate, enough to buy several of the day's curios and to trade for gear. Only on that PR's host, or in a dev build
// with `?pr1302Gear`. Bound by the lines marked "PR 1302" in `profile.ts`: to remove it, unbind those, as with PR
// 423's (`pr423Gear.ts`); once the PR is merged this code is dormant everywhere.
import { CLASSES } from '../data/classes/index';
import { RUN } from '../data/balance';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile, RarityId } from '../types';

const HOST = 'pr-1302.ls.wellscoped.dev';
/** how many pieces of each rarity each hero is given: enough for several curios at any price */
const GEAR: Readonly<Partial<Record<RarityId, number>>> = {
  magic: 4, rare: 4, epic: 4, legendary: 6, ascendant: 4, ultimate: 2,
};
const ILVL = 10;

/** Whether this page is PR 1302's preview (or a dev build asked to act as it). */
function onPr1302(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1302Gear');
}

/** Where it's noted that the hero of this class in this save slot was given the test gear, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1302-gear.${classId}`);

function wasGiven(classId: string): boolean {
  try {
    return localStorage.getItem(givenKey(classId)) !== null;
  } catch {
    return true;
  }
}

function noteGiven(classId: string): void {
  try {
    localStorage.setItem(givenKey(classId), '1');
  } catch { /* storage unavailable */ }
}

/** Give the hero's profile the gear: a new one always (it isn't stored yet), a stored one once. True when it did. */
export function seedPr1302Gear(p: Profile, isNew: boolean): boolean {
  if (!onPr1302()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  for (const [rarity, count] of Object.entries(GEAR) as [RarityId, number][]) {
    // (into the inventory, which pays Odo, then the stash once it's full)
    for (let i = 0; i < count; i++) {
      const store = p.inventory.length < RUN.stores.inventory ? p.inventory
        : p.stash.length < RUN.stores.stash ? p.stash : null;
      store?.push(makeItem({ rarity, ilvl: ILVL, cls }));
    }
  }
  noteGiven(p.classId);
  return true;
}
