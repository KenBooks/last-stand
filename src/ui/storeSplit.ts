// The divider between the inventory and the stash at the chest (from play: "we should also add resizable divider
// between stash/inventory... keep minimum of 1 row of item visible from each storage"): the stash's title is the
// handle of an engine's split (Bulwark's `ui/split.rs`, its `lab scrollers`), which shares the room under the doll
// between the two grids as it's dragged by the mouse or a finger, each keeping exactly a row of its items, its resize
// cursor asked for over it (`press.ts`). This tells the engine the three panels and a row's height each frame, moves
// the share by the arrow keys while the title is focused, and keeps it in a cookie as a drag ends. The page's own
// layout of a short screen, out of sight, takes it as its grid rows' shares (`--inv-fr`, `--stash-fr`).
import { readCookie, writeCookie } from '../core/cookies';
import { holdLayout, uiCursor, uiHolding, uiRect, uiSplit, uiSplitBy, uiSplitShare, uiUnsplit } from '../engine/ui';
import { drawnFor } from './kit/press';
import { onAfterAtlas } from './kit/panel';
import { uiScales } from './scale';
import { holdTooltips } from './tooltip';
import type { Panel } from './kit/panel';

/** the cookie the share is kept in */
const COOKIE = 'last-stand-store-split';
/** the share when none is kept: the room halved */
const EVEN = 0.5;
/** a share's step by an arrow key */
const KEY_STEP = 0.05;
/** each grid's padding round its items and the gap between its rows (px of the lobby's scale: `STASH_PAD`,
 *  `STASH_GAP` in `stashSheet.ts`) */
const GRID_PAD = 9;
const GRID_GAP = 4;

/** whether each grid keeps a row of its items (`lab ui --states storesSplit --canary` lets them go) */
export const STORE_SPLIT = { rowKept: true };

/** The share kept, or the room halved. */
function kept(): number {
  const value = Number(readCookie(COOKIE));
  return Number.isFinite(value) && value > 0 && value < 1 ? value : EVEN;
}

/** The three panels the split is made of, as drawn now. */
interface Parts {
  page: HTMLElement;
  grip: HTMLElement;
  handle: Panel;
  inventory: Panel;
  stash: Panel;
}

let parts: { page: HTMLElement; grip: HTMLElement; inventory: HTMLElement; stash: HTMLElement } | null = null;
/** the handle's panel the split was last made with, and whether it was being dragged */
let madeWith: number | null = null;
let dragging = false;

/** The inventory's share of the room the two grids have at the chest (0 to 1), the stash's the rest. */
export const inventoryShare = (): number => (madeWith === null ? null : uiSplitShare(madeWith)) ?? kept();

/** The split's panels drawn now, if the chest's are. */
function drawnParts(): Parts | null {
  if (!parts) return null;
  const handle = drawnFor(parts.grip);
  const inventory = drawnFor(parts.inventory);
  const stash = drawnFor(parts.stash);
  return handle && inventory && stash ? { ...parts, handle, inventory, stash } : null;
}

/** A grid of one row's height (css px): its first item's and, past it, its padding over it and a gap under it, so
 *  the next row's top stands at its foot (with its padding under it, 5 px of the next row showed through). */
function rowLeast(grid: Element | null): number {
  const item = grid?.querySelector('.sitem');
  const panel = item ? drawnFor(item) : null;
  const box = panel ? uiRect(panel.id) : null;
  return box ? box.h + (GRID_PAD + GRID_GAP) * uiScales.ui : 0;
}

/** The share told to the page's own layout of a short screen and kept. */
function keep(page: HTMLElement): void {
  const share = inventoryShare();
  page.style.setProperty('--inv-fr', `${share * 2}fr`);
  page.style.setProperty('--stash-fr', `${(1 - share) * 2}fr`);
  writeCookie(COOKIE, share.toFixed(3));
}

/** Each frame: the split told the engine (made again if its handle's panel is new), and a drag's start and end
 *  heard (the grip lit and the tooltips held off through it; the share kept as it ends). */
function follow(): void {
  const drawn = drawnParts();
  if (!drawn) {
    if (madeWith !== null) uiUnsplit(madeWith);
    madeWith = null;
    return;
  }
  holdLayout(() => {
    const rows = [rowLeast(drawn.page.querySelector('#inventory')), rowLeast(drawn.page.querySelector('#stash'))];
    const least = STORE_SPLIT.rowKept ? Math.max(...rows) : 0;
    if (madeWith !== null && madeWith !== drawn.handle.id) uiUnsplit(madeWith);
    uiSplit(drawn.handle.id, drawn.inventory.id, drawn.stash.id, [least, least], kept());
    madeWith = drawn.handle.id;
  });
  // (a press held and the resize cursor asked for wherever the pointer is: a split's handle is dragged, not a thumb)
  const now = uiHolding() === 1 && uiCursor(-1, -1) === 'resize';
  if (now === dragging) return;
  dragging = now;
  drawn.grip.classList.toggle('dragging', now);
  holdTooltips(now);
  if (!now) keep(drawn.page);
}

/** The stash's title made the handle that shares the room between the two grids. */
export function initStoreSplit(): void {
  const grip = document.querySelector<HTMLElement>('#menu .vault-head');
  const inventory = document.getElementById('inventory');
  const stash = document.getElementById('stash');
  const page = grip?.closest<HTMLElement>('.tab-page');
  if (!grip || !inventory || !stash || !page) return;
  parts = { page, grip, inventory, stash };
  onAfterAtlas(follow);
  grip.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowUp' ? -KEY_STEP : e.key === 'ArrowDown' ? KEY_STEP : 0;
    if (!step || madeWith === null) return;
    uiSplitBy(madeWith, step);
    keep(page);
    e.preventDefault();
  });
}

/** The share set as a lab measure sets it (as a drag would end there), held as a drag holds it. */
export function setInventoryShare(next: number): void {
  if (madeWith === null || !parts) return;
  uiSplitBy(madeWith, next - inventoryShare());
  keep(parts.page);
}
