// `lab ui`'s `storesSplit` state (`../uiKit.ts` `Steps`): the divider between the inventory and the stash at the
// chest (from play: "we should also add resizable divider between stash/inventory... keep minimum of 1 row of item
// visible from each storage"; `src/ui/storeSplit.ts`). The stash's title is dragged by the mouse to the panel's top
// and to its foot, and by a finger back half way: each drag must move the room between the two grids its way, and at
// either end the grid let go to its least must show exactly a row of its cells (from play: "need to have minimum of
// exactly 1 item height, not approximately": 5 px of the next row showed under it), the other at least a row. Opened
// and closed as `stores` (both grids nearly full). The cursor over the grip and through a drag must be the resize
// cursor (from play: "need to change cursor when hovering over draggable/resizable section"), and a drag back and
// forth must keep its median frame and move under `DRAG_MEDIAN_MOST_MS` (from play: "dragging back and forth drops
// perf <100 FPS, it should not"). Its canaries let the rows go (`STORE_SPLIT.rowKept`), so a drag to the top
// leaves the inventory under a row, and take the grip's role away, so no resize cursor is shown.
import STORES from './stores';
import { STORE_SPLIT, inventoryShare, setInventoryShare } from '../../../../src/ui/storeSplit';
import { uiScales } from '../../../../src/ui/scale';
import { boxOf, middleOf, type Lab } from '../lab';
import { engineCanvas } from '../../../../src/engine/index';
import { lastFrameParts } from '../../../../src/perf/frameParts';
import { caught, type Found, type Steps } from '../uiKit';

/** the canary's plant, named in the problem it must cause */
const PLANT = { name: 'lab-canary-rows-let-go', what: 'the grids\' least row let go' };
const CURSOR_PLANT = { name: 'lab-canary-grip-no-role', what: 'the grip\'s separator role taken away' };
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
/** a drag back and forth: its sweeps, each from near the top to near the foot or back, in moves of a frame each */
const SWEEPS = 4;
const SWEEP_MOVES = 10;
/** the most a drag's median frame and median move may each take (ms, by the browser's clock: 100 frames a second),
 *  and its slowest frame: a lone hitch of this shared PC (the same moves undragged read 24 to 28). Before the drag
 *  was made light (no tooltips, no cookie and no gear page written each move) a frame was 12 to 13 ms and a move
 *  20, at about 30 frames a second; now 7 and 6 */
const DRAG_MEDIAN_MOST_MS = 10;
const DRAG_FRAME_MOST_MS = 20;
/** the least a part of a frame takes to be named (ms) */
const PART_NAMED_MS = 0.5;
/** what the canvas's cursor holds over the grip: the game's resize art (`--cursor-resize` in index.html) */
const RESIZE = 'cursor-resize';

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

/** The cursor the engine's canvas shows now. */
const cursorNow = (): string => engineCanvas()?.style.cursor ?? '';

/** A drag's frames: the median frame and move (ms), the slowest frame and its parts, the cursor midway. */
interface Swept {
  median: number;
  move: number;
  slowest: number;
  parts: string;
  cursor: string;
}

/** The frames of a drag back and forth by the mouse, each timed by the browser's clock with its move, the browser
 *  let go between them as a player's is: the median, the slowest and its parts, and the cursor midway. */
async function sweepTimed(lab: Lab, top: number, foot: number, held = true): Promise<Swept> {
  const from = middleOf(element('#menu .vault-head'));
  if (held) await lab.mouseDown(from);
  const times: number[] = [];
  const moves: number[] = [];
  let slowest = 0;
  let parts = '';
  let cursor = '';
  let y = from.y;
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    const to = sweep % 2 === 0 ? top : foot;
    const start = y;
    for (let move = 1; move <= SWEEP_MOVES; move++) {
      y = start + ((to - start) * move) / SWEEP_MOVES;
      const began = window.__labClock.realNow();
      await lab.mouseTo({ x: from.x, y });
      const moved = window.__labClock.realNow();
      moves.push(moved - began);
      await lab.step(1);
      const took = window.__labClock.realNow() - moved;
      times.push(took);
      if (took > slowest) {
        slowest = took;
        const named = lastFrameParts().filter((part) => part.ms >= PART_NAMED_MS);
        parts = named.map((part) => `${part.name} ${part.ms.toFixed(1)}`).join(', ');
      }
      if (sweep === 1 && move === SWEEP_MOVES / 2) cursor = cursorNow();
      await window.__labClock.realFrame();
    }
  }
  if (held) await lab.mouseUp({ x: from.x, y });
  await lab.step(3);
  times.sort((a, b) => a - b);
  moves.sort((a, b) => a - b);
  const move = moves[Math.floor(moves.length / 2)];
  return { median: times[Math.floor(times.length / 2)], move, slowest, parts, cursor };
}

/** The cursor over the grip and through a drag back and forth, and the drag's frames: lines and problems. */
async function cursorAndFrames(lab: Lab, panel: DOMRect, canary: boolean): Promise<Found> {
  const grip = element('#menu .vault-head');
  if (canary) grip.removeAttribute('role');
  try {
    await lab.mouseTo(middleOf(grip));
    await lab.step(2);
    const over = cursorNow();
    const frames = await sweepTimed(lab, panel.top + panel.height * 0.2, panel.bottom - panel.height * 0.1);
    const idle = await sweepTimed(lab, panel.top + panel.height * 0.2, panel.bottom - panel.height * 0.1, false);
    const lines = [
      `  storesSplit: the cursor over the grip ${over || 'none'}, midway through a drag ${frames.cursor || 'none'}`,
      `  storesSplit: a drag back and forth, ${SWEEPS * SWEEP_MOVES} frames: median ${frames.median.toFixed(1)} ms `
        + `(its move ${frames.move.toFixed(1)}), `
        + `the slowest ${frames.slowest.toFixed(1)} (${frames.parts}); the same moves undragged: median `
        + `${idle.median.toFixed(1)} ms (its move ${idle.move.toFixed(1)}), the slowest ${idle.slowest.toFixed(1)}`,
    ];
    const problems: string[] = [];
    const mark = canary ? ` (${CURSOR_PLANT.name})` : '';
    if (!over.includes(RESIZE) || !frames.cursor.includes(RESIZE)) {
      problems.push(`storesSplit: no resize cursor: over the grip ${over || 'none'}, through a drag `
        + `${frames.cursor || 'none'}${mark}`);
    }
    if (frames.median > DRAG_MEDIAN_MOST_MS || frames.move > DRAG_MEDIAN_MOST_MS) {
      problems.push(`storesSplit: a drag back and forth took a median frame of ${frames.median.toFixed(1)} ms `
        + `and a move of ${frames.move.toFixed(1)}, ${DRAG_MEDIAN_MOST_MS} at most each`);
    }
    if (frames.slowest > DRAG_FRAME_MOST_MS) {
      problems.push(`storesSplit: a drag back and forth held a frame ${frames.slowest.toFixed(1)} ms `
        + `(${frames.parts}), ${DRAG_FRAME_MOST_MS} at most`);
    }
    return { lines, problems };
  } finally {
    grip.setAttribute('role', 'separator');
  }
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
    const moved = await cursorAndFrames(lab, panel, canary);
    lines.push(...moved.lines);
    problems.push(...moved.problems);
    await lab.mouseTo({ x: panel.left - 40, y: panel.top + 40 });
    await lab.step(2);
    STORE_SPLIT.rowKept = true;
    return { lines, problems };
  },
  canary: caught(PLANT, CURSOR_PLANT),
};
export default STATE;
