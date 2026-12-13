// An item dragged out of its cell, as a hand takes it (from the owner: "when I grab an item, I should actually grab
// an item leaving that cell empty... as I hover over other items, they will animate to that would be empty slot...
// and if I drop/commit... then it actually happens"; "if I dont commit, the item should go back to where it came
// from"): its cell drawn empty (`lifted`) while the drag's picture follows the pointer (`kit/forward.ts`), and the
// item a drop at the pointer would swap with moved into that cell (`data-yield`), eased there and back as the pointer
// goes from item to item, the emptied cell drawn where it was in its place (from the owner: "leaving an empty
// cell"; moved alone, it slid under the emptied cell where that came later in the grid, and left a hole). Let go
// onto it, the two stand in their new cells at once (`settled`); let go anywhere else, each eases back. Across
// panels a picture of it glides instead (`dragGlide.ts`). The looks are `stashSheet.ts`'s `LIFT`.
import { crossesPanels, glideBack, glideIn, glidesEnd } from './dragGlide';
import { drawnAt } from './kit/press';
import { uiScales } from './scale';

type Box = { x: number; y: number; w: number; h: number };

/** whether a drag lifts its item and moves the hovered one (`lab draglift --canary`: off, as before, which its
 *  steps must catch) */
export const DRAG_LIFT = { on: true };

/** what can be hovered while a drag is held: a stored item, an equipment slot */
const HOVERED = '#menu .sitem[data-item], #menu .eslot[data-slot]';

/** the item lifted, and where every item stood as it was, whole and as its grid shows it (read once: a moving
 *  one's drawn box is mid-way) */
let lifted: HTMLElement | null = null;
const boxes = new Map<Element, { whole: Box; seen: Box }>();
/** the item under the pointer and the one moved for it (a two-hander over a weapon slot moves the shield's) */
let yielded: { hovered: HTMLElement; moving: HTMLElement } | null = null;
/** the two a drop moved, standing in their new cells at once till the next drag (ease 0: a cell goes with its item,
 *  and eased it glided back from its old place) */
let settled: HTMLElement[] = [];

const inside = (box: Box | undefined, e: MouseEvent): boolean =>
  !!box && e.clientX >= box.x && e.clientX < box.x + box.w && e.clientY >= box.y && e.clientY < box.y + box.h;

/** `element`'s drawn box, cut to what its grid shows of it (none for a cell scrolled out of sight: its box lies
 *  over the other grid's, and a drop there was taken for one onto it). */
function seenBox(element: Element): Box | null {
  const box = drawnAt(element);
  const grid = element.closest('.store');
  const room = grid ? drawnAt(grid) : box;
  if (!box || !room) return null;
  const x = Math.max(box.x, room.x);
  const y = Math.max(box.y, room.y);
  const w = Math.min(box.x + box.w, room.x + room.w) - x;
  const h = Math.min(box.y + box.h, room.y + room.h) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}

/** `source`'s item taken out of its cell as its drag begins. */
export function liftStart(source: HTMLElement): void {
  if (!DRAG_LIFT.on) return;
  for (const element of settled) element.classList.remove('settled');
  settled = [];
  boxes.clear();
  for (const element of document.querySelectorAll(HOVERED)) {
    const whole = drawnAt(element);
    const seen = seenBox(element);
    if (whole && seen) boxes.set(element, { whole, seen });
  }
  lifted = source;
  source.classList.add('lifted');
}

/** The item a drag held at `e` is over: by where each stood as the drag began, while one is lifted (what's drawn
 *  under the pointer may be another: the hovered one moved away, the emptied cell in its place; read so, the
 *  hovered one went back and forth under a still pointer), else the one under the pointer. */
export function hoveredAt(e: MouseEvent): HTMLElement | null {
  if (lifted) {
    for (const [element, box] of boxes) if (inside(box.seen, e)) return element as HTMLElement;
  }
  const under = e.target instanceof Element ? e.target.closest<HTMLElement>(HOVERED) : null;
  return under === lifted || under === yielded?.moving ? null : under;
}

/** The pointer moved, a drag held: the item it's over now (`moverFor` names what moves for it, or none: a drop
 *  there swaps nothing) moved into the lifted cell, the one it left eased back. */
export function liftFollow(e: MouseEvent, moverFor: (hovered: HTMLElement) => HTMLElement | null): void {
  if (!lifted) return;
  const hovered = hoveredAt(e);
  if (hovered === (yielded?.hovered ?? null)) return;
  letGo();
  const moving = hovered && hovered !== lifted ? moverFor(hovered) : null;
  const from = moving && boxes.get(moving)?.whole;
  const to = boxes.get(lifted)?.whole;
  if (!hovered || !moving || moving === lifted || !from || !to) return;
  yielded = { hovered, moving };
  // (across panels a shift is cut off at its grid's edge: a picture of it glides over them instead, `dragGlide.ts`)
  if (crossesPanels(moving, lifted)) {
    glideIn(moving, from, to);
    return;
  }
  const k = uiScales.ui;
  moving.dataset.yield = `${(to.x - from.x) / k},${(to.y - from.y) / k}`;
  lifted.dataset.yield = `${(from.x - to.x) / k},${(from.y - to.y) / k}`;
}

/** the moved item sent back (eased) */
function letGo(): void {
  if (yielded) delete yielded.moving.dataset.yield;
  if (yielded) glideBack(yielded.moving);
  if (lifted) delete lifted.dataset.yield;
  yielded = null;
}

/** The drag ended: `dropped`, it was let go where it was taken, and what moved stands where it went at once. */
export function liftEnd(dropped: boolean): void {
  // (the two that moved alone, till the next drag: a class on the menu had every sheet restyle all it holds, 8 ms of
  // the frame after a drop)
  if (dropped) settled = [lifted, yielded?.moving].filter((element): element is HTMLElement => !!element);
  for (const element of settled) element.classList.add('settled');
  letGo();
  if (dropped) glidesEnd();
  lifted?.classList.remove('lifted');
  lifted = null;
  boxes.clear();
}
