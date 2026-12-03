// The divider between the inventory and the stash at the chest (from play: "we should also add resizable divider
// between stash/inventory... keep minimum of 1 row of item visible from each storage"): the stash's title is its grip,
// dragged up or down by the mouse or a finger (or its arrow keys while focused) to share the room under the doll
// between the two grids. The share is the inventory's of the two grids' heights, kept in a cookie; each grid keeps a
// row of items at least whatever the share and the screen (the kit's `minHeight` on `#menu .store`, `stashSheet.ts`,
// which reads the share as each grid's `grow`). The page's own layout takes it as each grid's `flex-grow`, and on a
// short screen, whose page lays the column out as a grid, as its rows' shares (`--inv-fr`, `--stash-fr`).
import { readCookie, writeCookie } from '../core/cookies';
import { drawnAt } from './kit/press';
import { uiScales } from './scale';

/** the cookie the share is kept in */
const COOKIE = 'last-stand-store-split';
/** the share when none is kept: the room halved */
const EVEN = 0.5;
/** a share's step by an arrow key */
const KEY_STEP = 0.05;
/** each grid's padding round its items (px of the lobby's scale: `STASH_PAD` in `stashSheet.ts`) */
const GRID_PAD = 9;

/** whether each grid keeps a row of its items (`lab ui --states storesSplit --canary` lets them go) */
export const STORE_SPLIT = { rowKept: true };

/** A share held within the two grids (each keeps a sliver of the room, its row kept by the layout). */
const held = (share: number): number => Math.min(0.98, Math.max(0.02, share));

/** The share kept, or the room halved. */
function kept(): number {
  const value = Number(readCookie(COOKIE));
  return Number.isFinite(value) && value > 0 && value < 1 ? held(value) : EVEN;
}

let share = kept();

/** The inventory's share of the room the two grids have at the chest (0 to 1), the stash's the rest. */
export const inventoryShare = (): number => share;

/** The box (css px) `element` is drawn at: the kit's panel for it, else the page's own box. */
function boxOf(element: Element): { y: number; h: number } {
  const drawn = drawnAt(element);
  if (drawn) return { y: drawn.y, h: drawn.h };
  const rect = element.getBoundingClientRect();
  return { y: rect.top, h: rect.height };
}

/** The height (css px) of a row of a grid's items: its first item's. */
function rowHeight(grid: Element): number {
  const item = grid.querySelector('.sitem');
  return item ? boxOf(item).h : 0;
}

/** A grid's padding, top and foot (css px): outside the room shared, as the layout gives each grid its own. */
const padding = (): number => GRID_PAD * 2 * uiScales.ui;

/** The page's layout given the share (the kit reads it as it lays the grids out). */
function apply(page: HTMLElement, inventory: HTMLElement, stash: HTMLElement): void {
  inventory.style.flexGrow = String(share * 2);
  stash.style.flexGrow = String((1 - share) * 2);
  page.style.setProperty('--inv-fr', `${share * 2}fr`);
  page.style.setProperty('--stash-fr', `${(1 - share) * 2}fr`);
}

/** The share as `next`, held so each grid shows a row of `least` css px (of the room `room` css px they share), kept. */
function setShare(next: number, room: number, least: number): void {
  const row = STORE_SPLIT.rowKept ? least : 0;
  const most = room > row * 2 ? 1 - row / room : EVEN;
  const fewest = room > row * 2 ? row / room : EVEN;
  share = held(Math.min(most, Math.max(fewest, next)));
  writeCookie(COOKIE, share.toFixed(3));
}

/** The room the two grids share as drawn (css px: their heights inside their paddings), the inventory's part of it,
 *  and a row's height, which each keeps at least. */
function roomOf(inventory: Element, stash: Element): { room: number; least: number; inventoryHeight: number } {
  const inventoryHeight = boxOf(inventory).h - padding();
  const least = Math.max(rowHeight(inventory), rowHeight(stash));
  return { room: inventoryHeight + boxOf(stash).h - padding(), least, inventoryHeight };
}

/** The stash's title made the grip that shares the room between the two grids. */
export function initStoreSplit(): void {
  const grip = document.querySelector<HTMLElement>('#menu .vault-head');
  const inventory = document.getElementById('inventory');
  const stash = document.getElementById('stash');
  const page = grip?.closest<HTMLElement>('.tab-page');
  if (!grip || !inventory || !stash || !page) return;
  const show = (): void => apply(page, inventory, stash);
  show();
  let dragging: { pointer: number; startY: number; startHeight: number; room: number; least: number } | null = null;
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const { room, least, inventoryHeight } = roomOf(inventory, stash);
    if (room <= 0) return;
    dragging = { pointer: e.pointerId, startY: e.clientY, startHeight: inventoryHeight, room, least };
    grip.classList.add('dragging');
    e.preventDefault();
  });
  // (the browser's own moves and lifts: the kit tells the grip its press, and the window hears the rest)
  window.addEventListener('pointermove', (e) => {
    if (!dragging || !e.isTrusted || e.pointerId !== dragging.pointer) return;
    const height = dragging.startHeight + e.clientY - dragging.startY;
    setShare(height / dragging.room, dragging.room, dragging.least);
    show();
  });
  const end = (e: PointerEvent): void => {
    if (!dragging || e.pointerId !== dragging.pointer) return;
    dragging = null;
    grip.classList.remove('dragging');
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  grip.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowUp' ? -KEY_STEP : e.key === 'ArrowDown' ? KEY_STEP : 0;
    if (!step) return;
    const { room, least, inventoryHeight } = roomOf(inventory, stash);
    if (room <= 0) return;
    setShare(inventoryHeight / room + step, room, least);
    show();
    e.preventDefault();
  });
}

/** The share set as a lab measure sets it (as a drag would end there), held as a drag holds it. */
export function setInventoryShare(next: number): void {
  const inventory = document.getElementById('inventory');
  const stash = document.getElementById('stash');
  const page = inventory?.closest<HTMLElement>('.tab-page');
  if (!inventory || !stash || !page) return;
  const { room, least } = roomOf(inventory, stash);
  setShare(next, room, least);
  apply(page, inventory, stash);
}
