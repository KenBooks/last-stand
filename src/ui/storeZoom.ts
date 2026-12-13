// Inventory and stash share a preference. Store the change from the fitted
// layout so turning a tablet keeps its wide grid and the same zoom steps.
import { readCookie, writeCookie } from '../core/cookies';
import { SHORT_OR_UPRIGHT } from './controlsSheet';
import { along, easeInOut, now, reducedMotion } from './kit/motion';
import { drawnFor, standsForAt } from './kit/press';
import { onZoomWheel } from './kit/scroll';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';
import type { PanelStyle } from '../engine/ui';

const PREF = 'last-stand-store-zoom';
const MIN = -2, MAX = 4;
const GAP = 4;
const TIME = 0.24;
let extra = 0;
export const columns = () => (SHORT_OR_UPRIGHT() ? 10 : 5) + extra;
export const CELL_GAP = GAP;

interface Start { x: number; y: number; side: number; index: number }
let starts = new WeakMap<Element, Start>();
let began = -Infinity;

// Read all the positions together before writing anything. A second notch
// during the glide starts from the boxes on screen, including wrapping rows.
function capture(grid: HTMLElement) {
  const first = grid.firstElementChild && drawnFor(grid.firstElementChild)?.rect();
  if (!first || !first.w) return;
  const k = uiScales.ui;
  let index = 0;
  for (const cell of grid.children) {
    const box = drawnFor(cell)?.rect();
    if (box) starts.set(cell, { x: (box.x - first.x) / k, y: (box.y - first.y) / k, side: box.w / k, index });
    index++;
  }
}

/** Reserve the destination pitch in flex immediately. The cell itself grows
 *  inside that space, travelling from its old row to its new one. */
export function storeCell(cell: Element, side: number): PanelStyle {
  const end: PanelStyle = { width: side, height: side, border: 0, shrink: 0 };
  const start = starts.get(cell);
  if (!start) return end;
  const left = 1 - easeInOut(along(began, TIME));
  if (left <= 0 || reducedMotion()) {
    starts.delete(cell);
    return end;
  }
  runsOnTheClock();
  const x = start.index % columns() * (side + GAP);
  const y = Math.floor(start.index / columns()) * (side + GAP);
  const size = side + (start.side - side) * left;
  return { ...end, width: size, height: size, margin: [0, side - size, side - size, 0],
    inset: [(start.y - y) * left, 'auto', 'auto', (start.x - x) * left] };
}

export function initStoreZoom(refresh: () => void): void {
  const smaller = document.querySelector<HTMLButtonElement>('#store-smaller')!;
  const larger = document.querySelector<HTMLButtonElement>('#store-larger')!;
  const stores = [document.getElementById('inventory')!, document.getElementById('stash')!];
  const saved = Number(readCookie(PREF));
  if (Number.isInteger(saved) && saved >= MIN && saved <= MAX) extra = saved;
  function sync() {
    smaller.disabled = extra === MAX;
    larger.disabled = extra === MIN;
  }
  function change(by: number) {
    const next = Math.max(MIN, Math.min(MAX, extra + by));
    if (next === extra) return;
    starts = new WeakMap();
    if (!reducedMotion()) for (const grid of stores) {
      if (drawnFor(grid)?.seen) capture(grid);
    }
    began = now();
    extra = next;
    sync();
    refresh();
    writeCookie(PREF, String(extra));
  }
  smaller.onclick = () => change(1);
  larger.onclick = () => change(-1);
  sync();
  onZoomWheel(e => {
    if (!e.deltaY) return false;
    const over = standsForAt(e.clientX, e.clientY);
    if (over && !over.closest('#menu .store, #menu .menu-right, #menu .tab-page')) return false;
    for (const grid of stores) {
      const panel = drawnFor(grid);
      const b = panel?.seen && panel.rect();
      if (!b || e.clientX < b.x || e.clientX >= b.x + b.w || e.clientY < b.y || e.clientY >= b.y + b.h) continue;
      change(Math.sign(e.deltaY));
      return true;
    }
    return false;
  });
}
