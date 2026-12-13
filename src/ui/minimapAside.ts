// Where the minimap's column stands with the bag's panel open on a desktop (from the owner: "when inventory opens,
// minimap should move to the left so it can be seen with inventory open... similar to how to bank/continue popup is
// moved in fights when inventory is open"): beside the panel at the top of the room it leaves (`besideBag`,
// `roomNow` in barRoom.ts), where it has room for the whole column, gliding there and back by the page's clock as
// the choice after a wave does (decisionAside.ts), at once under reduced motion. Put away with the bag before, the
// village's minimap was gone while the bag was open, and a run's lay under the panel between waves.
import { besideBag, roomNow } from './barRoom';
import { along, easeInOut, now, reducedMotion } from './kit/motion';
import { uiScales } from './scale';

/** the glide beside the panel and back (s) */
const GLIDE = 0.3;
/** the gap left between the column and the bag's panel (css px) */
const GAP = 12;

/** what a harness holds (`lab ui --states bagMinimap,gearBetween --canary`): `still` has the column jump to its
 *  place, no glide; `under` leaves it at the window's corner, under the panel, as it stood */
export const MINIMAP_ASIDE = { still: false, under: false };

/** the glide as it stands: how far aside the column was as it last turned (0 at the window's corner, 1 beside the
 *  panel), where it's going, when it turned, and the room it stands in or last stood in (css px) */
const glide = { from: 0, to: 0, at: -Infinity, room: 0 };

/** where the column's left edge stood as it was last placed (css px), Infinity while it's put away */
const placed = { left: Infinity };

/** The column's left edge as it was last placed (css px), Infinity while it's put away: what the choice after a wave
 *  keeps clear of (decisionAside.ts). */
export const minimapLeft = (): number => placed.left;

/** How far aside the column is now, 0 to 1. */
function share(): number {
  if (reducedMotion() || MINIMAP_ASIDE.still) return glide.to;
  return glide.from + (glide.to - glide.from) * easeInOut(along(glide.at, GLIDE));
}

/** Whether a column `width` css px across (its margin from the window's edge in it) has room beside the bag's open
 *  panel: none where the panel spans the window (a short screen's one panel at a time) or leaves too little. */
export function roomBesideBag(width: number, beside = besideBag()): boolean {
  return beside && !MINIMAP_ASIDE.under && roomNow(true) >= width + GAP;
}

/** How far further in from the window's right edge than its own margin the column of `width` css px stands now
 *  (px of the HUD's layout): the panel's width and a gap beside the bag, 0 at the corner, between them as it glides.
 *  Where it's `shown`, its left edge is noted (`minimapLeft`). */
export function minimapAside(width: number, shown: boolean): number {
  const beside = roomBesideBag(width);
  const to = beside ? 1 : 0;
  if (to !== glide.to) {
    glide.from = share();
    glide.to = to;
    glide.at = now();
  }
  if (beside) glide.room = roomNow(true);
  const taken = glide.room > 0 ? (innerWidth - glide.room + GAP) * share() : 0;
  placed.left = shown ? innerWidth - width - taken : Infinity;
  return taken / (uiScales.hud || 1);
}
