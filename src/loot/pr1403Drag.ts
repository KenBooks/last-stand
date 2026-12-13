// PR 1403's test setup (an item lifted out of its cell by a drag, the hovered one sliding into it; a pick-up with the
// bag full put on in an empty slot). On that PR's preview every hero's bag is filled to its 40 with gear of every
// rarity and the stash given 20, his worn gear kept, and the game opens with him at the Homestead's chest, its lid
// up (PR 1349's opening, `pr1349Stash.ts`). To try the pick-up: drag a worn piece onto the floor, then pick it up.
// Only on that PR's host, or in a dev build with `?pr1403Drag`. Bound by the lines marked "PR 1403" in `profile.ts`
// and in `pr1349Stash.ts`: to remove it, unbind those, as with PR 423's (`pr423Gear.ts`); once the PR is merged this
// code is dormant everywhere.
import { RUN } from '../data/balance';
import { CLASSES } from '../data/classes/index';
import { RARITIES } from '../data/items';
import { saveKey } from './saveSlots';
import { makeItem } from './items';
import type { Profile } from '../types';

const HOST = 'pr-1403.ls.wellscoped.dev';
/** how many pieces the stash is given (the bag is filled to its whole) */
const STASHED = 20;
const ILVL = 10;

/** Whether this page is PR 1403's preview (or a dev build asked to act as it). */
export function onPr1403(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1403Drag');
}

/** Where it's noted that the hero of this class in this save slot was given the test gear, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1403-drag.${classId}`);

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

/** Fill the hero's bag and give his stash 20 pieces, the rarities in turn: a new hero always (he isn't stored yet), a
 *  stored one once. True when it gave any. */
export function seedPr1403Drag(p: Profile, isNew: boolean): boolean {
  if (!onPr1403()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  const cls = CLASSES[p.classId];
  if (!cls) return false;
  let given = 0;
  const give = (into: Profile['inventory'], most: number): void => {
    while (into.length < most) {
      into.push(makeItem({ rarity: RARITIES[given % RARITIES.length].id, ilvl: ILVL, cls }));
      given++;
    }
  };
  give(p.inventory, RUN.stores.inventory);
  give(p.stash, Math.min(RUN.stores.stash, p.stash.length + STASHED));
  noteGiven(p.classId);
  return given > 0;
}
