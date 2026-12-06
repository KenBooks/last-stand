// The fight's loading bar as `lab ui`'s states find it (`uiStates/readying.ts`, `readyingHeroes.ts`): the bar, how
// many lines a label of it is laid out on, and whether it lies within the window. The engine draws it (`.kit-mirror`):
// its label's lines are counted by its height as drawn. Counted on the page's out-of-sight copy, which never wraps
// (`white-space: nowrap`), the label read one line whatever its width, and `readying`'s canary went unseen.
import * as readyingSheet from '../../../src/ui/readyingSheet';
import { measure, type TextStyle } from '../../../src/ui/overlay/paint';
import { uiScales } from '../../../src/ui/scale';
import { boxOf } from './lab';
import { boxText } from './uiKit';

/** The bar's label's words as the engine draws them, where the commit says (an A/B's other side may not: read off
 *  the module, a named import of an export it hasn't got stops the page loading there). */
const LABEL = (readyingSheet as { LABEL_TEXT?: TextStyle }).LABEL_TEXT;

/** The game's hold for the canary, where the commit has it. */
export const READYING_HOLD = (readyingSheet as { READYING_HOLD?: { labelWide: number } }).READYING_HOLD;

/** The fight's loading bar, or null in a tree from before it. */
export const readyingBar = (): HTMLElement | null => document.getElementById('readying');

/** How many lines `element`'s text is laid out on. */
export function linesOf(element: HTMLElement): number {
  const range = document.createRange();
  range.selectNodeContents(element);
  return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
}

/** How many lines the engine draws `label` on: its drawn height by a line's of its words; the page's count where
 *  the commit doesn't say how its words are drawn. */
export function drawnLines(label: HTMLElement): number {
  if (!LABEL || !label.closest('.kit-mirror')) return linesOf(label);
  const line = measure('Ag', LABEL).h * (uiScales.ui || 1);
  return Math.max(1, Math.round(boxOf(label).height / line));
}

/** How the fight's loading bar lies: how many lines its `label` is on, and `state`'s problems if the bar reaches past
 *  the window or the label runs onto more than one line. */
export function barPlaced(bar: HTMLElement, label: HTMLElement, state: string): { rows: number; problems: string[] } {
  // (where the kit draws it: the page's own is out of sight)
  const box = boxOf(bar.querySelector('.rd-box')!);
  const rows = drawnLines(label);
  const problems: string[] = [];
  const inside = box.left >= -0.5 && box.top >= -0.5 && box.right <= innerWidth + 0.5;
  if (!inside || box.bottom > innerHeight + 0.5) {
    const where = boxText({ x: box.x, y: box.y, w: box.width, h: box.height });
    problems.push(`${state}: the bar reaches past the window (${where})`);
  }
  if (rows !== 1) problems.push(`${state}: its label (${label.textContent?.trim()}) runs onto ${rows} lines`);
  return { rows, problems };
}
