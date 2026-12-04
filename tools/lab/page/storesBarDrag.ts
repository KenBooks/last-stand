// `lab ui --states storesBars`' drag, page and wheel (`uiStates/storesBars.ts`): a grid's scroll bar used as a
// window's is (from play: "scrollbars should be draggable like in a normal window", "it also should be smooth
// scrolling"; `src/ui/kit/scrollBar.ts`, `glideTo` in `src/ui/kit/scroll.ts`). Its thumb dragged by the mouse to the
// track's foot scrolls the grid to its end and dragged back half its travel to half way, nothing in the grid moved or
// worn by it; a press on the track under the thumb glides a page down; the wheel glides, part way after a frame and
// there within `GLIDE_FRAMES`. The lab runs with reduced motion, under which nothing glides: the measure lets the
// glides play (`SMOOTH.underReducedMotion`). Its canaries: the bar taking no press (`SCROLL_BARS.grabs`) and the
// wheel jumping (`SMOOTH.off`).
import { G } from '../../../src/state';
import { SCROLL_BARS, barsNow } from '../../../src/ui/kit/scrollBar';
import { SMOOTH, scrollRoom, scrollTo } from '../../../src/ui/kit/scroll';
import { drawnFor } from '../../../src/ui/kit/press';
import { uiScales } from '../../../src/ui/scale';
import { boxOf, type Lab } from './lab';
import type { Found } from './uiKit';
import type { Panel } from '../../../src/ui/kit/panel';

/** the canaries' plants, named in the problems they must cause */
export const GRAB_PLANT = { name: 'lab-canary-bar-takes-no-press', what: 'the bar taking no press' };
export const JUMP_PLANT = { name: 'lab-canary-wheel-jumps', what: 'the wheel jumping' };
/** the mouse's moves along a drag, a frame after each */
const DRAG_MOVES = 6;
/** how far a drag may leave the grid from where its thumb was taken (px of the reference layout) */
const DRAG_SLACK = 2;
/** the frames a glide is given to get there, and how near it must be (px of the reference layout) */
const GLIDE_FRAMES = 40;
const GLIDE_SLACK = 1;
/** the wheel's turn (device px) and the page a press on the track glides (a share of the grid's height) */
const WHEEL_PX = 120;
const PAGE = 0.9;

/** The stash's grid, its panel and its bar's thumb as laid out (css px). */
function stashBar(): { grid: DOMRect; panel: Panel; thumb: { x: number; y: number; w: number; h: number } } {
  const element = document.getElementById('stash');
  const panel = element ? drawnFor(element) : null;
  const bar = barsNow().find((one) => one.panel === panel);
  const thumb = bar?.thumb.rect();
  if (!element || !panel || !thumb) throw new Error('lab: ui: storesBars: the stash has no bar laid out');
  return { grid: boxOf(element), panel, thumb };
}

/** The stash's items, in order, by their ids. */
const stashIds = (): string => G.profile.stash.map((item) => item?.id ?? '-').join(',');

/** The thumb taken at its middle and dragged down by `by` css px, in moves a frame apart, then let go. */
async function dragThumb(lab: Lab, by: number): Promise<void> {
  const { thumb } = stashBar();
  const from = { x: thumb.x + thumb.w / 2, y: thumb.y + thumb.h / 2 };
  await lab.mouseTo(from);
  await lab.step(1);
  await lab.mouseDown(from);
  for (let move = 1; move <= DRAG_MOVES; move++) {
    await lab.mouseTo({ x: from.x, y: from.y + by * move / DRAG_MOVES });
    await lab.step(1);
  }
  await lab.mouseUp({ x: from.x, y: from.y + by });
  await lab.step(2);
}

/** Frames stepped till the stash's glide stands still, at most `GLIDE_FRAMES`. */
async function glided(lab: Lab, panel: Panel): Promise<void> {
  for (let frame = 0; frame < GLIDE_FRAMES; frame++) {
    const was = panel.scrolled;
    await lab.step(1);
    if (panel.scrolled === was) return;
  }
}

/** The thumb dragged to the track's foot and back half way: lines and problems. */
async function dragProblems(lab: Lab, canary: boolean, found: Found): Promise<void> {
  const mark = canary ? ` (${GRAB_PLANT.name})` : '';
  const { panel, grid, thumb } = stashBar();
  const k = uiScales[panel.scaled];
  const room = scrollRoom(panel);
  const travel = grid.height - thumb.h - 6 * k;
  const before = stashIds();
  await dragThumb(lab, travel + 20);
  const atFoot = panel.scrolled;
  await dragThumb(lab, -travel / 2);
  const halfWay = panel.scrolled;
  found.lines.push(`  storesBars: the stash's thumb dragged to the foot: scrolled ${atFoot.toFixed(1)} of `
    + `${room.toFixed(1)}; back half its travel: ${halfWay.toFixed(1)}`);
  if (Math.abs(atFoot - room) > DRAG_SLACK) {
    found.problems.push(`storesBars: the stash's thumb dragged to its foot scrolled it to ${atFoot.toFixed(1)}, `
      + `not its end ${room.toFixed(1)}${mark}`);
  }
  if (Math.abs(halfWay - room / 2) > DRAG_SLACK) {
    found.problems.push(`storesBars: the stash's thumb dragged back half way scrolled it to ${halfWay.toFixed(1)}, `
      + `not ${(room / 2).toFixed(1)}${mark}`);
  }
  if (stashIds() !== before) found.problems.push('storesBars: dragging the stash\'s thumb moved its items');
}

/** A press on the track under the thumb: a page down, glided. */
async function pageProblems(lab: Lab, found: Found): Promise<void> {
  const { panel, grid } = stashBar();
  scrollTo(panel, 0);
  await lab.step(2);
  const { thumb } = stashBar();
  const at = { x: thumb.x + thumb.w / 2, y: grid.bottom - 8 };
  const page = Math.min(scrollRoom(panel), grid.height / uiScales[panel.scaled] * PAGE);
  await lab.mouseTo(at);
  await lab.mouseDown(at);
  await lab.mouseUp(at);
  await glided(lab, panel);
  found.lines.push(`  storesBars: the stash's track pressed under the thumb: scrolled ${panel.scrolled.toFixed(1)} `
    + `(a page ${page.toFixed(1)})`);
  if (Math.abs(panel.scrolled - page) > GLIDE_SLACK) {
    found.problems.push(`storesBars: a press on the stash's track scrolled it ${panel.scrolled.toFixed(1)}, `
      + `not a page (${page.toFixed(1)})`);
  }
}

/** The wheel turned over the stash: part way after a frame, there once glided. */
async function wheelProblems(lab: Lab, canary: boolean, found: Found): Promise<void> {
  const mark = canary ? ` (${JUMP_PLANT.name})` : '';
  const { panel, grid } = stashBar();
  scrollTo(panel, 0);
  await lab.step(2);
  // (the lab's wheel turns by device px, as a mouse's: the page reads it in css px)
  const goal = Math.min(scrollRoom(panel), WHEEL_PX / devicePixelRatio / uiScales[panel.scaled]);
  await lab.wheel({ x: grid.left + grid.width / 2, y: grid.top + grid.height / 2 }, WHEEL_PX);
  await lab.step(1);
  const first = panel.scrolled;
  await glided(lab, panel);
  found.lines.push(`  storesBars: the wheel over the stash: ${first.toFixed(1)} after a frame, `
    + `${panel.scrolled.toFixed(1)} glided (its turn ${goal.toFixed(1)})`);
  if (first <= 0 || first >= goal - GLIDE_SLACK) {
    found.problems.push(`storesBars: the wheel's turn stood at ${first.toFixed(1)} of ${goal.toFixed(1)} after a `
      + `frame: it jumped, or never began${mark}`);
  }
  if (Math.abs(panel.scrolled - goal) > GLIDE_SLACK) {
    found.problems.push(`storesBars: the wheel's turn glided to ${panel.scrolled.toFixed(1)}, `
      + `not ${goal.toFixed(1)}`);
  }
}

/** The stash's bar dragged and pressed and its wheel turned, glides let play; the canaries planted with `canary`. */
export async function barUsed(lab: Lab, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  SCROLL_BARS.grabs = !canary;
  SMOOTH.off = canary;
  SMOOTH.underReducedMotion = true;
  try {
    await dragProblems(lab, canary, found);
    SCROLL_BARS.grabs = true;
    await pageProblems(lab, found);
    await wheelProblems(lab, canary, found);
  } finally {
    SCROLL_BARS.grabs = true;
    SMOOTH.off = false;
    SMOOTH.underReducedMotion = false;
    scrollTo(stashBar().panel, 0);
    await lab.step(2);
  }
  return found;
}
