// `lab ui`'s `storesSplit` state (`../uiKit.ts` `Steps`): the divider between the inventory and the stash at the
// chest (from play: "we should also add resizable divider between stash/inventory... keep minimum of 1 row of item
// visible from each storage"; `src/ui/storeSplit.ts`). The stash's title is dragged by the mouse to the panel's top
// and to its foot, and by a finger back half way: each drag must move the room between the two grids its way, and at
// either end the grid let go to its least must show exactly a row of its cells (from play: "need to have minimum of
// exactly 1 item height, not approximately": 5 px of the next row showed under it), the other at least a row. Opened
// and closed as `stores` (both grids nearly full). Its canary lets the rows go (`STORE_SPLIT.rowKept`), so a drag to
// the top leaves the inventory under a row.
import STORES from './stores';
import { STORE_SPLIT, inventoryShare, setInventoryShare } from '../../../../src/ui/storeSplit';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf, middleOf, type Lab } from '../lab';
import { caught, type Found, type Steps } from '../uiKit';

/** the canary's plant, named in the problem it must cause */
const PLANT = { name: 'lab-canary-rows-let-go', what: 'the grids\' least row let go' };
/** a grid's padding over its first row, and the gap under a row (px of the lobby's scale: `STASH_PAD`,
 *  `STASH_GAP` in `src/ui/stashSheet.ts`) */
const PADDING = 9;
const GAP = 4;
/** how far a drawn box may stand short of a row (css px): a rounding of the zoomed panel */
const SLACK = 1.5;
/** the least a drag must move the inventory's height its way (css px) */
const MOVED_LEAST = 8;
/** how far inside the panel's edge a drag to it ends (css px): the browser makes no move at the window's edge */
const INSIDE = 2;
/** the steps a drag is moved in, as a hand moves it */
const DRAG_STEPS = 6;

/** the share before the state, put back after it */
let shareBefore = 0.5;

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: storesSplit: no ${selector}`);
  return found;
};

/** The two grids' heights as drawn, and their cells'. */
function heights(): { inventory: number; stash: number; cell: number } {
  const cell = boxOf(element('#inventory .sitem')).height;
  return { inventory: boxOf(element('#inventory')).height, stash: boxOf(element('#stash')).height, cell };
}

/** A line of the two grids' heights. */
const said = (at: string, now: ReturnType<typeof heights>): string => `  storesSplit: ${at}: the inventory `
  + `${now.inventory.toFixed(1)} px, the stash ${now.stash.toFixed(1)} (cells ${now.cell.toFixed(1)}, a row's `
  + `grid ${oneRow(now.cell).toFixed(1)})`;

/** One of the two grids. */
type Store = 'inventory' | 'stash';

/** The grip dragged from its middle to `toY` (css px down the window) by the mouse or a finger, in steps. */
async function dragGrip(lab: Lab, toY: number, byFinger: boolean): Promise<void> {
  const from = middleOf(element('#menu .vault-head'));
  if (byFinger) await lab.touchDown(from);
  else await lab.mouseDown(from);
  for (let step = 1; step <= DRAG_STEPS; step++) {
    const at = { x: from.x, y: from.y + ((toY - from.y) * step) / DRAG_STEPS };
    if (byFinger) await lab.touchMove(at);
    else await lab.mouseTo(at);
    await lab.step(1);
  }
  if (byFinger) await lab.touchUp();
  else await lab.mouseUp({ x: from.x, y: toY });
  await lab.step(3);
}

/** How tall a grid of exactly one row is (css px): its padding over the row and a gap under it. */
const oneRow = (cell: number): number => cell + (PADDING + GAP) * uiScales.ui;

/** The problems of a grid drawn under a row of its cells, and of `least`, the grid let go to its least, drawn
 *  other than exactly a row (more shows the next row's top). */
function rowProblems(at: string, now: ReturnType<typeof heights>, least: Store, canary: boolean): string[] {
  const problems: string[] = [];
  const mark = canary ? ` (${PLANT.name})` : '';
  const row = oneRow(now.cell);
  for (const store of ['inventory', 'stash'] as const) {
    const height = now[store];
    if (height + SLACK < row) {
      problems.push(`storesSplit: ${at}: the ${store} ${height.toFixed(1)} px tall, under a row of its `
        + `cells (${row.toFixed(1)} px)${mark}`);
    } else if (store === least && height - SLACK > row) {
      problems.push(`storesSplit: ${at}: the ${store} ${height.toFixed(1)} px tall at its least, not exactly `
        + `a row of its cells (${row.toFixed(1)} px): the next row shows`);
    }
  }
  return problems;
}

const STATE: Steps = {
  order: 32,
  async open(lab) {
    shareBefore = inventoryShare();
    setInventoryShare(0.5);
    await STORES.open(lab);
  },
  async close(lab) {
    STORE_SPLIT.rowKept = true;
    setInventoryShare(shareBefore);
    await STORES.close(lab);
  },
  async check(canary, lab): Promise<Found> {
    STORE_SPLIT.rowKept = !canary;
    const lines: string[] = [];
    const problems: string[] = [];
    const panel = boxOf(element('.menu-right'));
    const even = heights();
    lines.push(said('halved', even));
    // up to the panel's top by the mouse: the inventory to its least
    await dragGrip(lab, panel.top + INSIDE, false);
    const up = heights();
    lines.push(said('dragged to the top', up));
    if (up.inventory > even.inventory - MOVED_LEAST) {
      problems.push(`storesSplit: dragged up, the inventory stayed ${up.inventory.toFixed(0)} px `
        + `(${even.inventory.toFixed(0)} before)`);
    }
    problems.push(...rowProblems('dragged to the top', up, 'inventory', canary));
    // down to the panel's foot by the mouse: the stash to its least
    await dragGrip(lab, panel.bottom - INSIDE, false);
    const down = heights();
    lines.push(said('dragged to the foot', down));
    if (down.stash > even.stash - MOVED_LEAST) {
      problems.push(`storesSplit: dragged down, the stash stayed ${down.stash.toFixed(0)} px `
        + `(${even.stash.toFixed(0)} before)`);
    }
    problems.push(...rowProblems('dragged to the foot', down, 'stash', canary));
    // back up half way by a finger
    const grip = boxOf(element('#menu .vault-head'));
    await dragGrip(lab, grip.top - (down.inventory - up.inventory) / 2, true);
    const back = heights();
    lines.push(said('a finger back up', back));
    if (back.inventory > down.inventory - MOVED_LEAST) {
      problems.push(`storesSplit: a finger's drag up left the inventory ${back.inventory.toFixed(0)} px `
        + `(${down.inventory.toFixed(0)} before)`);
    }
    // (the mouse moved again, so the game leaves touch mode for the states after)
    await lab.mouseTo({ x: panel.left - 40, y: panel.top + 40 });
    await lab.step(2);
    STORE_SPLIT.rowKept = true;
    return { lines, problems };
  },
  canary: caught(PLANT),
};
export default STATE;
