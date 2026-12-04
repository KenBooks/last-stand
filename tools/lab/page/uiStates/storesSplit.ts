// `lab ui`'s `storesSplit` state (`../uiKit.ts` `Steps`): the divider between the inventory and the stash at the
// chest (from play: "we should also add resizable divider between stash/inventory... keep minimum of 1 row of item
// visible from each storage"; `src/ui/storeSplit.ts`). How a split behaves (a handle dragged by the mouse or a finger,
// each pane held at its least exactly, its frame's cost) is the engine's, checked once in Bulwark's `lab scrollers`;
// this holds the game's wiring alone. Opened and closed as `stores` (both grids nearly full). The share set to each
// end must leave the grid let go exactly a row of its cells (from play: "need to have minimum of exactly 1 item
// height, not approximately": 5 px of the next row showed under it), the other at least a row; and the mouse over the
// grip must show the game's resize cursor (from play: "need to change cursor when hovering over draggable/resizable
// section"). Its canaries let the rows go (`SPLITS.rowKept`) and leave the resize cursor unshown
// (`RESIZE_CURSOR.shown`).
import STORES from './stores';
import { inventoryShare, setInventoryShare } from '../../../../src/ui/storeSplit';
import { SPLITS } from '../../../../src/ui/kit/split';
import { RESIZE_CURSOR } from '../../../../src/ui/kit/press';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf, middleOf, type Lab } from '../lab';
import { engineCanvas } from '../../../../src/engine/index';
import { caught, type Found, type Steps } from '../uiKit';

/** the canaries' plants, named in the problems they must cause */
const ROW_PLANT = { name: 'lab-canary-rows-let-go', what: 'the grids\' least row let go' };
const CURSOR_PLANT = { name: 'lab-canary-no-resize-cursor', what: 'the resize cursor not shown' };
/** a grid's padding over its first row, and the gap under a row (px of the lobby's scale: `STASH_PAD`,
 *  `STASH_GAP` in `src/ui/stashSheet.ts`) */
const PADDING = 9;
const GAP = 4;
/** how far a drawn box may stand from a row (css px): a rounding of the zoomed panel */
const SLACK = 1.5;
/** frames stepped after a change, for the split to follow */
const SETTLE = 3;
/** what the canvas's cursor holds over the grip: the game's resize art (`--cursor-resize` in index.html) */
const RESIZE = 'cursor-resize';

/** One of the two grids. */
type Store = 'inventory' | 'stash';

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

/** How tall a grid of exactly one row is (css px): its padding over the row and a gap under it. */
const oneRow = (cell: number): number => cell + (PADDING + GAP) * uiScales.ui;

/** A line of the two grids' heights. */
const said = (at: string, now: ReturnType<typeof heights>): string => `  storesSplit: ${at}: the inventory `
  + `${now.inventory.toFixed(1)} px, the stash ${now.stash.toFixed(1)} (cells ${now.cell.toFixed(1)}, a row's `
  + `grid ${oneRow(now.cell).toFixed(1)})`;

/** The share set to `share`, and the frames let follow. */
async function shared(lab: Lab, share: number): Promise<ReturnType<typeof heights>> {
  setInventoryShare(share);
  await lab.step(SETTLE);
  return heights();
}

/** The problems of a grid drawn under a row of its cells, and of `least`, the grid let go to its least, drawn
 *  other than exactly a row (more shows the next row's top). */
function rowProblems(at: string, now: ReturnType<typeof heights>, least: Store, canary: boolean): string[] {
  const problems: string[] = [];
  const mark = canary ? ` (${ROW_PLANT.name})` : '';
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

/** The cursor the canvas shows with the mouse over the grip's middle: its line and problems. */
async function cursorProblems(lab: Lab, canary: boolean): Promise<Found> {
  RESIZE_CURSOR.shown = !canary;
  try {
    await lab.mouseTo(middleOf(element('#menu .vault-head')));
    await lab.step(2);
    const over = engineCanvas()?.style.cursor ?? '';
    const lines = [`  storesSplit: the cursor over the grip ${over || 'none'}`];
    const mark = canary ? ` (${CURSOR_PLANT.name})` : '';
    const problems = over.includes(RESIZE) ? [] : [`storesSplit: no resize cursor over the grip${mark}`];
    return { lines, problems };
  } finally {
    RESIZE_CURSOR.shown = true;
  }
}

const STATE: Steps = {
  order: 32,
  async open(lab) {
    shareBefore = inventoryShare();
    await STORES.open(lab);
    setInventoryShare(0.5);
    await lab.step(SETTLE);
  },
  async close(lab) {
    SPLITS.rowKept = true;
    setInventoryShare(shareBefore);
    await STORES.close(lab);
  },
  async check(canary, lab): Promise<Found> {
    SPLITS.rowKept = !canary;
    await lab.step(SETTLE);
    const lines: string[] = [];
    const problems: string[] = [];
    const even = heights();
    lines.push(said('halved', even));
    const top = await shared(lab, 0);
    lines.push(said('the inventory\'s share none', top));
    problems.push(...rowProblems('the inventory\'s share none', top, 'inventory', canary));
    const foot = await shared(lab, 1);
    lines.push(said('the stash\'s share none', foot));
    problems.push(...rowProblems('the stash\'s share none', foot, 'stash', canary));
    SPLITS.rowKept = true;
    await shared(lab, 0.5);
    const cursor = await cursorProblems(lab, canary);
    lines.push(...cursor.lines);
    problems.push(...cursor.problems);
    const panel = boxOf(element('.menu-right'));
    await lab.mouseTo({ x: panel.left - 40, y: panel.top + 40 });
    await lab.step(2);
    return { lines, problems };
  },
  canary: caught(ROW_PLANT, CURSOR_PLANT),
};
export default STATE;
