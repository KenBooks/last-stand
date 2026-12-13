// PR 1414's test curios (the camera's flights between the display spots and back to the hero). On that PR's preview the
// save slot owns sixteen curios set out round the whole of the player's house (the Homestead, every hero's), as
// Auto-place lays them, and one on the loft's chest, so every step round the room, the climb to the loft among them,
// flies between pieces; and two more in storage, to place, swap and replace. Only on that PR's host, or in a dev build
// with `?pr1414Curios`. Bound by the lines marked "PR 1414" in `profile.ts`: to remove it, unbind those, as with PR
// 1321's (`pr1321Curios.ts`); once the PR is merged this code is dormant everywhere.
import { DECOR, DECOR_IDS, DISPLAY_MOST, type DecorId, type SpotId } from '../data/decor';
import { autoPlaced } from './decor';
import { saveKey } from './saveSlots';
import type { Profile } from '../types';

const HOST = 'pr-1414.ls.wellscoped.dev';
/** the curios the slot owns: every one but those given apart (Hollis's circlet), as many as are shown and two more */
const OWNED: readonly DecorId[] = DECOR_IDS.filter((id) => !DECOR[id].special).slice(0, DISPLAY_MOST + 2);
/** the loft's spot, which Auto-place leaves bare: one plain piece set out there too */
const LOFT: SpotId = 'loft-chest';
/** how the arrangement is kept (`HOUSE_ARRANGED` in `decor.ts`) */
const ARRANGED = 2;

/** Whether this page is PR 1414's preview (or a dev build asked to act as it). */
export function onPr1414(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1414Curios');
}

/** Where it's noted that the hero of this class in this save slot was given the test curios, so they're given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1414-curios.${classId}`);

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

/** The curios set out: Auto-place's spots round the room, and a plain piece left over on the loft's chest. */
function arrangement(): Record<string, DecorId> {
  const shown = autoPlaced(OWNED);
  const placed = new Set(shown.values());
  const loft = OWNED.find((id) => !placed.has(id) && !DECOR[id].grand);
  if (loft && shown.size < DISPLAY_MOST) shown.set(LOFT, loft);
  return Object.fromEntries(shown);
}

/** Give the hero's profile the curios, set out round the house: a new one always (it isn't stored yet), a stored one
 *  once. True when it did. */
export function seedPr1414Curios(p: Profile, isNew: boolean): boolean {
  if (!onPr1414()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  p.decor = [...(p.decor ?? []).filter((id) => !OWNED.includes(id as DecorId)), ...OWNED];
  // (stamped long ago, so an arrangement the tester makes on any hero is the newest and wins)
  p.decorShown = { spots: arrangement(), at: 1, v: ARRANGED };
  noteGiven(p.classId);
  return true;
}
