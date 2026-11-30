// The Attributes tab's rows as `lab ui`'s states read them (`attrsLive`, `attrsHealed`): a row by its label, what
// it shows (its value, its value's tone, the skills by its label) and its breakdown's tooltip, opened as the mouse
// opens it.
import { hideTooltip } from '../../../src/ui/tooltip';
import { boxOf } from './lab';

/** What a row shows. */
export interface RowShown {
  text: string;
  /** its value's tone: up (green), down (red) or none */
  tone: string;
  /** the skills by its label, by their impl */
  skills: string[];
}

/** The row of the Attributes tab labelled `label`. */
export function rowOf(label: string): HTMLElement {
  const rows = document.querySelectorAll<HTMLElement>('#stats [data-attr]');
  const row = [...rows].find((each) => each.querySelector('.attr-label')?.firstChild?.textContent === label);
  if (!row) throw new Error(`lab: ui: no "${label}" row in the Attributes tab`);
  return row;
}

/** What the row labelled `label` shows. */
export function shownIn(label: string): RowShown {
  const row = rowOf(label);
  const value = row.querySelector('b')!;
  const skills = [...row.querySelectorAll<HTMLElement>('.attr-skill')].map((icon) => icon.dataset.impl ?? '');
  return { text: value.textContent ?? '', tone: value.className, skills };
}

/** Whether the open breakdown's card lies whole within the window, and its box (css px) for the report. */
export function cardInWindow(): { fits: boolean; box: string } {
  const card = boxOf(document.getElementById('tooltip')!);
  const fits = card.left >= 0 && card.top >= 0 && card.right <= innerWidth && card.bottom <= innerHeight;
  const box = `${Math.round(card.left)},${Math.round(card.top)} ${Math.round(card.width)}x${Math.round(card.height)}`;
  return { fits, box };
}

/** The row labelled `label`'s breakdown, opened as the mouse coming onto it opens it (left open, to be pictured):
 *  each line of its card's text. */
export function breakdownOf(label: string): string[] {
  hideTooltip();
  const row = rowOf(label);
  // (where the kit draws the row, as a player's mouse comes onto it: its page's box is out of sight)
  const box = boxOf(row);
  const at = { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
  row.dispatchEvent(new MouseEvent('mouseenter', at));
  const card = document.getElementById('tooltip');
  const lines = [...(card?.querySelectorAll<HTMLElement>('.tt-name, .attr-total, .attr-row, .tt-foot') ?? [])];
  return lines.map((line) => (line.textContent ?? '').replace(/\s+/g, ' ').trim());
}
