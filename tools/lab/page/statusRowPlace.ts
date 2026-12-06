// tools/lab ui's status states: where the status row's icons stand, read against the window and what the HUD draws
// round them. An icon's box is the page's own (the row is laid out on the page where the engine draws it,
// `.kit-ghost`), with its time left under it; what it must stand clear of is read where the engine draws it (`boxOf`).
import { boxOf } from './uiTouch';

/** Where the row stands: its icons' box (their time left under them in it), how many, in how many lines, their side,
 *  and whether its first icon stands in the line nearest the bars. */
export interface RowPlace { row: DOMRect; icons: number; lines: number; side: number; firstNearest: boolean }

/** what no icon may lie over, by what a problem calls it: the bars and the hotbar where the engine draws them (the
 *  orbs have no element of the page's to read them by), the Frenzy, the minimap's column, the touch controls and the
 *  corner buttons */
const CLEAR_OF: Record<string, string> = {
  '.bar.life': 'the health bar',
  '.bar.energy': 'the energy bar',
  '#hotbar': 'the hotbar',
  '#frenzy': 'the Frenzy',
  '#minimap-wrap': 'the minimap\'s column',
  '#touch-skills': 'the skill buttons',
  '#stick': 'the move stick',
  '#btn-pause': 'the pause button',
  '#btn-full': 'the full screen button',
  '#btn-view': 'the view button',
  '#btn-scores': 'the scores button',
  '#party': 'the party\'s frames',
};
/** how far past the bar's left edge, or the keys', the row may start and still stand over the health's side (css
 *  px: the keys' frame reaches a few px over each side) */
const SIDE_SLACK = 4;
/** how far two icons' tops may differ and still stand in one line (css px) */
const SAME_LINE = 2;

/** Whether boxes `a` and `b` overlap by more than a hairline. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
}

/** The box round boxes `boxes`. */
function around(boxes: DOMRect[]): DOMRect {
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return new DOMRect(left, top, right - left, bottom - top);
}

/** An icon's box with its time left's under it, where it shows one. */
function withTimeLeft(icon: HTMLElement): DOMRect {
  const own = icon.getBoundingClientRect();
  const left = icon.querySelector<HTMLElement>('.bt');
  return left?.textContent ? around([own, left.getBoundingClientRect()]) : own;
}

/** Whether `box` lies whole in the window. */
function inWindow(box: DOMRect): boolean {
  return box.left >= 0 && box.top >= 0 && box.right <= innerWidth + 0.5 && box.bottom <= innerHeight + 0.5;
}

/** Whether the row starting at `left` starts over the health's side of the bottom bar: from the bar's left edge to
 *  the keys' (a desktop's: the touch row stands under the bars at the screen's top). True where no bar is drawn. */
function overHealthSide(left: number): boolean {
  const bar = boxOf('#bottombar');
  const keys = boxOf('#hotbar');
  if (!bar || !keys) return true;
  return left >= bar.left - SIDE_SLACK && left <= keys.left + SIDE_SLACK;
}

/** The row's place, each fault said: an icon out of the window, over another or over a part of the HUD, or the
 *  row's first icon (what hinders him comes first) not in the line nearest the bars: the lowest over the bottom bar,
 *  the highest under the touch bars: a further line then stacks away from the bars and moves none of the first), or
 *  a desktop's row not starting over the health's side of the bar as it's drawn (a narrow window's orbs alone). */
export function rowPlaced(touch: boolean, say: (problem: string) => void): RowPlace | null {
  const icons = [...document.querySelectorAll<HTMLElement>('#buffs > .status')];
  if (!icons.length) {
    say('the row shows nothing');
    return null;
  }
  const boxes = icons.map(withTimeLeft);
  const named = icons.map((icon) => icon.dataset.status ?? 'an effect');
  const parts = Object.entries(CLEAR_OF).map(([selector, name]) => ({ name, box: boxOf(selector) }));
  boxes.forEach((box, at) => {
    if (!inWindow(box)) say(`the ${named[at]} icon leaves the window`);
    for (const part of parts) if (part.box && overlap(box, part.box)) say(`the ${named[at]} icon lies on ${part.name}`);
    const onAnother = boxes.findIndex((other, with_) => with_ > at && overlap(box, other));
    if (onAnother >= 0) say(`the ${named[at]} icon lies on the ${named[onAnother]} icon`);
  });
  const tops = icons.map((icon) => icon.getBoundingClientRect().top).sort((a, b) => a - b);
  const lines = tops.filter((top, at) => at === 0 || top - tops[at - 1] > SAME_LINE).length;
  const first = icons[0].getBoundingClientRect();
  const nearest = touch ? tops[0] : tops[tops.length - 1];
  const firstNearest = Math.abs(first.top - nearest) <= SAME_LINE;
  if (!firstNearest) say(`the row's first icon (${named[0]}) isn't in the line nearest the bars`);
  const row = around(boxes);
  if (!touch && !overHealthSide(row.left)) say('the row doesn\'t start over the health\'s side of the bottom bar');
  return { row, icons: icons.length, lines, side: first.width, firstNearest };
}
