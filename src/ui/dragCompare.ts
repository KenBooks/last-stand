// The comparison shown while worn gear is dragged over a stored piece it would swap with (from the owner: "needs to
// display comparison when I'm dragging over an item using an item I just took off myself"): the stored piece's card
// against the worn one's, as its tooltip compares it with what he wears when hovered, following the pointer. A drag
// sends no mouse events, so the tooltips bound to the items never show through one; this shows it from the drag's.
import type { Item } from '../types';
import { hideTooltip, itemTooltipHTML, moveTooltip, showTooltipAt } from './tooltip';

/** whether the comparison shows (`lab draglift --canary`: off) */
export const DRAG_COMPARE = { on: true };

/** the stored piece whose comparison shows, or null */
let shownFor: string | null = null;

/** The drag over `stored` (null: over none it swaps with), the worn `worn` dragged, the pointer at `at`. */
export function dragCompare(stored: Item | null, worn: Item, at: { clientX: number; clientY: number }): void {
  if (!stored || !DRAG_COMPARE.on) {
    dragCompareEnd();
    return;
  }
  if (stored.id === shownFor) {
    moveTooltip(at);
    return;
  }
  showTooltipAt(itemTooltipHTML(stored, worn), at);
  shownFor = stored.id;
}

/** The comparison put away (the drag ended, or left the piece). */
export function dragCompareEnd(): void {
  if (shownFor) hideTooltip();
  shownFor = null;
}

/** the stored piece whose comparison shows now, or null (for the lab) */
export function comparedNow(): string | null {
  return shownFor;
}
