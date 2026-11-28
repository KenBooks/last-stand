// `lab ui`'s How to play rules (`.help-text` in src/ui/html/help.html, beside or under the keyboard): a column wide
// enough to read, whole inside its box. On an upright tablet (820x1180@2) the keyboard took the grid's `auto` column
// at its full width and left the rules a sliver at the box's right edge, a letter or two a line, cut by the box.
// Said: the column's width in its own css px and its right edge against the box's. Its canary (`HELP_TEXT_CANARY`)
// squeezes the column to 40 px, as it was.
import type { Found, Planted } from './uiKit';

/** the narrowest the rules may be (css px of the dialog): some 30 characters a line of its 15 px text */
const MIN_COLUMN_PX = 240;
/** an edge this close past the box's is rounding, not text cut by it (screen px) */
const ROUNDING_PX = 0.5;
/** the column the canary leaves the rules (css px of the dialog) */
const SQUEEZED_PX = 40;

/** The problem the canary must raise, and what it plants. */
export const HELP_TEXT_CANARY: Planted = { name: 'too narrow to read', what: 'the rules squeezed to a sliver' };

/** How to play's rules column, when shown. */
const shownRules = (): HTMLElement | null => {
  const rules = document.querySelector<HTMLElement>('#help .help-text');
  return rules?.checkVisibility() ? rules : null;
};

/** The canary's plant: the rules' column squeezed beside the keyboard (the fault as it was). */
export function plantRulesSqueezed(): void {
  const columns = document.querySelector<HTMLElement>('#help .help-cols');
  if (columns) columns.style.gridTemplateColumns = `auto ${SQUEEZED_PX}px`;
}

/** The box the rules must lie within: the dialog's padding box, inside its border and scroll bar. */
function innerBox(box: HTMLElement): { left: number; right: number } {
  const rect = box.getBoundingClientRect();
  const scale = rect.width / box.offsetWidth;
  const left = rect.left + box.clientLeft * scale;
  return { left, right: left + box.clientWidth * scale };
}

/** How to play's rules: at least `MIN_COLUMN_PX` wide, and within the dialog's box across. */
export function rulesWhole(): Found {
  const rules = shownRules();
  if (!rules) return { lines: ['  rules: none shown'], problems: [] };
  const problems: string[] = [];
  const rect = rules.getBoundingClientRect();
  const width = rules.offsetWidth;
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
  // (a word longer than the column runs past it too: the browser's own measure of what its text needs)
  if (rules.scrollWidth > rules.clientWidth + 1) {
    problems.push(`rules: text wider than its column (${rules.scrollWidth} px in ${rules.clientWidth})`);
  }
  const line = `  rules: ${width} px wide, ${(box.right - rect.right).toFixed(1)} px inside the box's right edge`;
  return { lines: [line], problems };
}
