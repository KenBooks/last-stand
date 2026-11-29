// `lab ui`'s How to play rules (`.help-text` in src/ui/html/help.html, beside or under the keyboard): a column wide
// enough to read, whole inside its box. On an upright tablet (820x1180@2) the keyboard took the grid's `auto` column
// at its full width and left the rules a sliver at the box's right edge, a letter or two a line, cut by the box.
// Said: the column's width in its own css px and its right edge against the box's. Its canary (`HELP_TEXT_CANARY`)
// squeezes the column to 40 px, as it was. Read where it's shown: the UI kit draws How to play, its page's
// elements kept out of sight (`boxOf`), so the canary is planted through the kit too.
import type { Found, Planted } from './uiKit';
import { boxOf, type Lab } from './lab';
import { plantLayout } from './kitPlant';

/** the narrowest the rules may be (css px of the dialog): some 30 characters a line of its 15 px text */
const MIN_COLUMN_PX = 240;
/** an edge this close past the box's is rounding, not text cut by it (screen px) */
const ROUNDING_PX = 0.5;
/** the column the canary leaves the rules (css px of the dialog) */
const SQUEEZED_PX = 40;

/** The problem the canary must raise, and what it plants. */
export const HELP_TEXT_CANARY: Planted = { name: 'too narrow to read', what: 'the rules squeezed to a sliver' };

/** How to play's rules column, when How to play shows (a column drawn at no width is a squeezed one, not none). */
const shownRules = (): HTMLElement | null => {
  const rules = document.querySelector<HTMLElement>('#help .help-text');
  const help = document.getElementById('help');
  if (!rules || !help || help.classList.contains('hidden')) return null;
  return rules;
};

/** The canary's plant: the rules' column squeezed (the fault as it was), where it's drawn; a call taking it away. */
export async function plantRulesSqueezed(lab: Lab): Promise<() => Promise<void>> {
  const rules = document.querySelector<HTMLElement>('#help .help-text');
  if (!rules) return async () => undefined;
  const zoom = dialogZoom(rules);
  return plantLayout(lab, rules, { width: SQUEEZED_PX * zoom });
}

/** How many css px of the screen a css px of the dialog is (the modals are zoomed by --ui). */
function dialogZoom(element: HTMLElement): number {
  const box = element.closest<HTMLElement>('.modal-box');
  if (!box || box.offsetWidth === 0) return 1;
  return box.getBoundingClientRect().width / box.offsetWidth;
}

/** The box the rules must lie within: the dialog's padding box, inside its border, where shown (the UI kit draws
 *  no scroll bar: the page's copy's, out of sight, read 4.7 px past the edge at 1024x700). Its border is scaled by
 *  the page's zoom of the box (`dialogZoom`): by the drawn width over the page copy's, out of sight and 55 px wide
 *  once main's How to play sized its box by `:has(.diagrams)`, a 2 px border read 44.7 px and the rules "8.8 px past
 *  the edge" lay 33 px inside it, as main's do. */
function innerBox(box: HTMLElement): { left: number; right: number } {
  const rect = boxOf(box);
  const border = box.clientLeft * dialogZoom(box);
  return { left: rect.left + border, right: rect.right - border };
}

/** The drawn widths of the box, the columns, the keyboard and the rules (css px of the screen). */
function drawnWidths(rules: HTMLElement): string {
  const named: [string, Element | null][] = [['box', rules.closest('.modal-box')], ['columns', rules.parentElement],
    ['keyboard', rules.parentElement?.querySelector('.controls-help') ?? null], ['rules', rules]];
  return named.map(([name, element]) => `${name} ${element ? boxOf(element).width.toFixed(1) : '-'}`).join(', ');
}

/** How to play's rules: at least `MIN_COLUMN_PX` wide, and within the dialog's box across. */
export function rulesWhole(): Found {
  const rules = shownRules();
  if (!rules) return { lines: ['  rules: none shown'], problems: [] };
  const problems: string[] = [];
  const rect = boxOf(rules);
  // (in css px of the dialog, as the minimum is)
  const width = Math.round(rect.width / dialogZoom(rules));
  if (width < MIN_COLUMN_PX) {
    problems.push(`rules: ${HELP_TEXT_CANARY.name} (${width} px wide, at least ${MIN_COLUMN_PX})`);
  }
  const box = innerBox(rules.closest<HTMLElement>('.modal-box')!);
  const pastRight = rect.right - box.right;
  const pastLeft = box.left - rect.left;
  if (pastRight > ROUNDING_PX || pastLeft > ROUNDING_PX) {
    const past = Math.max(pastRight, pastLeft).toFixed(1);
    problems.push(`rules: cut by the dialog's box (${past} px past its edge)`);
  }
  const line = `  rules: ${width} px wide, ${(box.right - rect.right).toFixed(1)} px inside the box's right edge`
    + ` (drawn, css px: ${drawnWidths(rules)})`;
  return { lines: [line], problems };
}
