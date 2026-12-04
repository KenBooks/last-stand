// `lab ui`'s `storesBars` state (`../uiKit.ts` `Steps`): the thin scroll bars of the inventory and the stash at the
// chest (from play: "scrollbars need to be visible, thin ones are fine, but need to know the scroll position of each
// section (top, bottom etc), only on hover of container, otherwise hide them"; `src/ui/kit/scrollBar.ts`). How a bar
// behaves (its thumb dragged, its track paging, the wheel gliding, a finger's drag) is the engine's, checked once in
// Bulwark's `lab scrollers`; this holds the game's wiring alone. Opened as `storesSplit` (both grids nearly full,
// half the room each, so both scroll). For each grid: the engine has a bar for it, as wide as the game's look at
// the lobby's scale, its track inside the grid and its thumb shorter than its track; hidden with the mouse off the
// grid and shown over it, as the look asks. Its canary asks for no bar (`SCROLL_BARS.asked`).
import STORES from './stores';
import { inventoryShare, setInventoryShare } from '../../../../src/ui/storeSplit';
import { SCROLL_BARS, scrollBar } from '../../../../src/ui/kit/scrollBar';
import { scrollRoom } from '../../../../src/ui/kit/scroll';
import { drawnFor } from '../../../../src/ui/kit/press';
import { uiScrollBar } from '../../../../src/engine/ui';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf, type Lab } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';
import type { Panel } from '../../../../src/ui/kit/panel';

/** the canary's plant, named in the problem it must cause */
const PLANT = { name: 'lab-canary-no-bar', what: 'no scroll bar asked for' };
/** the bar's width in the game's look (`LOOK.wide` in `scrollBar.ts`, px of the reference layout) */
const WIDE = 4;
/** how far the bar's box may stand from where it belongs (css px) */
const SLACK = 1.5;
/** frames stepped after a move, for the engine to follow */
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

/** The mouse put over the middle of `store`'s grid (or off both, `null`), and the frames let follow. */
async function mouseOver(lab: Lab, store: Store | null): Promise<void> {
  const panel = boxOf(document.querySelector('.menu-right') ?? gridOf('stash'));
  const grid = store ? boxOf(gridOf(store)) : null;
  const at = grid ? { x: grid.left + grid.width / 2, y: grid.top + grid.height / 2 } : { x: panel.left - 40, y: 40 };
  await lab.mouseTo(at);
  await lab.step(SETTLE);
}

/** What's wrong with `store`'s bar as the game wires it, and its line. */
async function barProblems(lab: Lab, store: Store, canary: boolean): Promise<Found> {
  const mark = canary ? ` (${PLANT.name})` : '';
  const panel = panelOf(store);
  if (scrollRoom(panel) <= 0) {
    return { lines: [], problems: [`storesBars: #${store} holds no more than it shows: nothing to check`] };
  }
  await mouseOver(lab, null);
  const off = uiScrollBar(panel.id);
  await mouseOver(lab, store);
  const over = uiScrollBar(panel.id);
  if (!off || !over) return { lines: [], problems: [`storesBars: #${store} has no scroll bar${mark}`] };
  const grid = boxOf(gridOf(store));
  const wide = WIDE * uiScales[panel.scaled];
  const lines = [`  storesBars: #${store}: grid ${grid.top.toFixed(1)}-${grid.bottom.toFixed(1)}; track `
    + `${over.y.toFixed(1)}-${(over.y + over.h).toFixed(1)} at ${over.x.toFixed(1)}, ${over.w.toFixed(1)} wide; `
    + `thumb ${over.thumbH.toFixed(1)} long; shown off it ${off.shown}, over it ${over.shown}`];
  const problems: string[] = [];
  if (Math.abs(over.w - wide) > SLACK) {
    problems.push(`storesBars: #${store}'s bar is ${over.w.toFixed(1)} wide, the look's ${wide.toFixed(1)}${mark}`);
  }
  const inside = over.y >= grid.top - SLACK && over.y + over.h <= grid.bottom + SLACK
    && over.x >= grid.left && over.x + over.w <= grid.right + SLACK;
  if (!inside) problems.push(`storesBars: #${store}'s track stands outside the grid`);
  if (over.thumbH >= over.h) problems.push(`storesBars: #${store}'s thumb is as long as its track`);
  if (off.shown) problems.push(`storesBars: #${store}'s bar shows with the mouse off it`);
  if (!over.shown) problems.push(`storesBars: #${store}'s bar is hidden with the mouse over it${mark}`);
  return { lines, problems };
}

/** Each grid's bar asked for again through the game's own call, or not, as the canary has it. */
function asked(on: boolean): void {
  SCROLL_BARS.asked = on;
  for (const store of STORES_BOTH) scrollBar(panelOf(store));
}

const STATE: Steps = {
  order: 33,
  async open(lab) {
    shareBefore = inventoryShare();
    await STORES.open(lab);
    setInventoryShare(0.5);
    await lab.step(SETTLE);
  },
  async close(lab) {
    asked(true);
    setInventoryShare(shareBefore);
    await STORES.close(lab);
  },
  async check(canary, lab): Promise<Found> {
    asked(!canary);
    const lines: string[] = [];
    const problems: string[] = [];
    for (const store of STORES_BOTH) {
      const found = await barProblems(lab, store, canary);
      lines.push(...found.lines);
      problems.push(...found.problems);
    }
    await mouseOver(lab, null);
    asked(true);
    return { lines, problems };
  },
  async pictures(lab) {
    await mouseOver(lab, 'stash');
    const shot = await lab.screen('stash-bar-hovered', ['the mouse over the stash'], '.menu-right');
    await mouseOver(lab, null);
    return [shot];
  },
  canary: caught(PLANT),
};
export default STATE;
