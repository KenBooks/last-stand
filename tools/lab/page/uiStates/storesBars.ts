// `lab ui`'s `storesBars` state (`../uiKit.ts` `Steps`): the thin scroll bars of the inventory and the stash at the
// chest (from play: "scrollbars need to be visible, thin ones are fine, but need to know the scroll position of each
// section (top, bottom etc), only on hover of container, otherwise hide them"; `src/ui/kit/scrollBar.ts`). Opened
// as `storesSplit` (both grids nearly full, half the room each, so both scroll). For each grid: with the mouse off
// it, its bar is hidden; over it, shown, its thumb at the grid's top scrolled to the top and at its foot scrolled to
// the end, its length the share of the grid that shows, all of it inside the grid; then the mouse over the other
// grid hides it. Its canaries leave the thumb at the top whatever the scroll (`SCROLL_BARS.follows`) and show the
// bar with the mouse off it (`SCROLL_BARS.hides`). Then the stash's bar used as a window's: its thumb dragged, its
// track pressed, the wheel gliding (`../storesBarDrag.ts`, with canaries of its own).
import STORES from './stores';
import { inventoryShare, setInventoryShare } from '../../../../src/ui/storeSplit';
import { SCROLL_BARS, barsNow } from '../../../../src/ui/kit/scrollBar';
import { scrollRoom, scrollTo } from '../../../../src/ui/kit/scroll';
import { drawnFor } from '../../../../src/ui/kit/press';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf, type Lab } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import { GRAB_PLANT, JUMP_PLANT, barUsed } from '../storesBarDrag';
import type { Panel } from '../../../../src/ui/kit/panel';

/** the canaries' plants, named in the problems they must cause */
const STILL_PLANT = { name: 'lab-canary-thumb-still', what: 'the thumb left at the top' };
const SHOWN_PLANT = { name: 'lab-canary-bar-always', what: 'the bar shown off its grid' };
/** the thumb's gap from the grid's top and foot (`ENDS` in `scrollBar.ts`, px of the reference layout) */
const ENDS = 3;
/** the thumb's least length (`LEAST_THUMB`, px of the reference layout) */
const LEAST_THUMB = 18;
/** how far a thumb may stand from where it belongs, and its length from its share (css px) */
const SLACK = 1.5;
/** frames stepped after a move or a scroll, for the bar to follow and the engine to lay it out */
const SETTLE = 3;

/** One of the two grids, by its element's id. */
type Store = 'inventory' | 'stash';
const STORES_BOTH: Store[] = ['inventory', 'stash'];

/** the share before the state, put back after it */
let shareBefore = 0.5;

/** The grid's element. */
function gridOf(store: Store): HTMLElement {
  const found = document.getElementById(store);
  if (!found) throw new Error(`lab: ui: storesBars: no #${store}`);
  return found;
}

/** The panel the kit draws for the grid. */
function panelOf(store: Store): Panel {
  const panel = drawnFor(gridOf(store));
  if (!panel) throw new Error(`lab: ui: storesBars: #${store} isn't drawn`);
  return panel;
}

/** The grid's bar as the engine laid it out: its thumb's box (css px), whether it shows. */
function barOf(store: Store): { top: number; bottom: number; left: number; right: number; shown: boolean } {
  const panel = panelOf(store);
  const bar = barsNow().find((one) => one.panel === panel);
  if (!bar) throw new Error(`lab: ui: storesBars: #${store} has no scroll bar`);
  const box = bar.thumb.rect();
  if (!box) throw new Error(`lab: ui: storesBars: #${store}'s thumb isn't laid out`);
  const shown = bar.shown && (bar.thumb.looked.opacity ?? 1) > 0;
  return { top: box.y, bottom: box.y + box.h, left: box.x, right: box.x + box.w, shown };
}

/** The mouse put over the middle of `store`'s grid (or off both, `null`), and the frames let follow. */
async function mouseOver(lab: Lab, store: Store | null): Promise<void> {
  const panel = boxOf(document.querySelector('.menu-right') ?? gridOf('stash'));
  const grid = store ? boxOf(gridOf(store)) : null;
  const at = grid ? { x: grid.left + grid.width / 2, y: grid.top + grid.height / 2 } : { x: panel.left - 40, y: 40 };
  await lab.mouseTo(at);
  await lab.step(SETTLE);
}

/** `store`'s grid scrolled to `to` (px of the reference layout), and the frames let follow. */
async function scrolled(lab: Lab, store: Store, to: number): Promise<void> {
  scrollTo(panelOf(store), to);
  await lab.step(SETTLE);
}

/** What's wrong with `store`'s bar, and its lines: hidden off it, shown over it, its thumb at each end in turn. */
async function barProblems(lab: Lab, store: Store, canary: boolean): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  const shownMark = canary ? ` (${SHOWN_PLANT.name})` : '';
  const stillMark = canary ? ` (${STILL_PLANT.name})` : '';
  const panel = panelOf(store);
  const room = scrollRoom(panel);
  if (room <= 0) {
    problems.push(`storesBars: #${store} holds no more than it shows: nothing scrolls, nothing to check`);
    return { lines, problems };
  }
  await scrolled(lab, store, 0);
  await mouseOver(lab, null);
  if (barOf(store).shown) problems.push(`storesBars: #${store}'s bar shows with the mouse off it${shownMark}`);
  await mouseOver(lab, store);
  const grid = boxOf(gridOf(store));
  const ends = ENDS * uiScales[panel.scaled];
  const atTop = barOf(store);
  if (!atTop.shown) problems.push(`storesBars: #${store}'s bar is hidden with the mouse over it`);
  await scrolled(lab, store, room);
  const atFoot = barOf(store);
  const length = atTop.bottom - atTop.top;
  const share = grid.height / (grid.height + room * uiScales[panel.scaled]);
  const wanted = Math.max(LEAST_THUMB * uiScales[panel.scaled], (grid.height - ends * 2) * share);
  lines.push(`  storesBars: #${store}: grid ${grid.top.toFixed(1)}-${grid.bottom.toFixed(1)}, room `
    + `${room.toFixed(0)}; thumb at the top ${atTop.top.toFixed(1)}-${atTop.bottom.toFixed(1)}, at the end `
    + `${atFoot.top.toFixed(1)}-${atFoot.bottom.toFixed(1)}, ${length.toFixed(1)} long (its share `
    + `${wanted.toFixed(1)})`);
  if (Math.abs(atTop.top - (grid.top + ends)) > SLACK) {
    problems.push(`storesBars: #${store} scrolled to the top: its thumb stands at ${atTop.top.toFixed(1)}, `
      + `not the grid's top ${(grid.top + ends).toFixed(1)}`);
  }
  if (Math.abs(atFoot.bottom - (grid.bottom - ends)) > SLACK) {
    problems.push(`storesBars: #${store} scrolled to the end: its thumb ends at ${atFoot.bottom.toFixed(1)}, `
      + `not the grid's foot ${(grid.bottom - ends).toFixed(1)}${stillMark}`);
  }
  if (Math.abs(length - wanted) > SLACK) {
    problems.push(`storesBars: #${store}'s thumb is ${length.toFixed(1)} long, its share ${wanted.toFixed(1)}`);
  }
  for (const [at, thumb] of [['the top', atTop], ['the end', atFoot]] as const) {
    const inside = thumb.top >= grid.top && thumb.bottom <= grid.bottom && thumb.left >= grid.left
      && thumb.right <= grid.right;
    if (!inside) problems.push(`storesBars: #${store} at ${at}: its thumb stands outside the grid`);
  }
  // (the mouse over the other grid: this one's bar hides)
  await mouseOver(lab, store === 'inventory' ? 'stash' : 'inventory');
  if (barOf(store).shown) {
    problems.push(`storesBars: #${store}'s bar shows with the mouse over the other grid${shownMark}`);
  }
  await scrolled(lab, store, 0);
  return { lines, problems };
}

const STATE: Steps = {
  order: 33,
  async open(lab) {
    shareBefore = inventoryShare();
    setInventoryShare(0.5);
    await STORES.open(lab);
  },
  async close(lab) {
    SCROLL_BARS.follows = true;
    SCROLL_BARS.hides = true;
    setInventoryShare(shareBefore);
    await STORES.close(lab);
  },
  async check(canary, lab): Promise<Found> {
    SCROLL_BARS.follows = !canary;
    SCROLL_BARS.hides = !canary;
    const lines: string[] = [];
    const problems: string[] = [];
    for (const store of STORES_BOTH) {
      const found = await barProblems(lab, store, canary);
      lines.push(...found.lines);
      problems.push(...found.problems);
    }
    SCROLL_BARS.follows = true;
    SCROLL_BARS.hides = true;
    const used = await barUsed(lab, canary);
    lines.push(...used.lines);
    problems.push(...used.problems);
    await mouseOver(lab, null);
    return { lines, problems };
  },
  async pictures(lab) {
    const panel = panelOf('stash');
    await scrolled(lab, 'stash', scrollRoom(panel) / 2);
    await mouseOver(lab, 'stash');
    const shot = await lab.screen('stash-bar-hovered', ['the stash scrolled half way, the mouse over it'],
      '.menu-right');
    await mouseOver(lab, null);
    await scrolled(lab, 'stash', 0);
    return [shot];
  },
  canary: caught(STILL_PLANT, SHOWN_PLANT, GRAB_PLANT, JUMP_PLANT),
};
export default STATE;
