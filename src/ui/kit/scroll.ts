// Panels that scroll (#973: a list or a page longer than its box, as CSS's `overflow: auto` scrolls one). The engine
// runs them (Bulwark's `ui/scroll.rs`): it clips what's inside a scroller to its box, holds its scroll within what
// it holds as it's laid out, moves it by the wheel (gliding where its look says) and a finger's drag, and draws a
// thin bar where its look asks for one (`scrollBar.ts`), whose thumb is dragged and whose track pages. The page tells
// it the pointer's events and the wheel, steps its glides each frame and mirrors how far each stands into its
// panel's look (`scrolledBy`), which `scrolledOut` reads. The wheel over a scroller is never the world's (no zoom),
// and a finger that drags one is no press. A row longer than its box scrolls across (`scrolls(panel, true)`): the
// engine scrolls down alone, so what's in it is moved left by its first child's margin, which its sheet's rule gives
// from `scrolledAcross` (the guide's entries on a narrow screen); that stays the page's.
import { engineCanvas } from '../../engine/index';
import { uiScales } from '../scale';
import {
  FINGER_DRAGGED, POINTER_TAKEN, four, isLayoutHeld, uiHolding, uiLayout, uiMouseGone, uiPointer, uiScrollTo,
  uiScrolled, uiScroller, uiStepScrolls, uiTakeScrolled, uiUnscroller, uiWheel, type BarLook, type Length,
} from '../../engine/ui';
import { holdTooltips } from '../tooltip';
import { followAll } from './sheetDirty';
import { reducedMotion } from './motion';
import type { Panel } from './panel';

/** how far a finger moves before its press is a drag that scrolls across (css px) */
const DRAG_PX = 8;
/** px a line of the wheel's scrolls (a wheel that counts lines, as Firefox's may) */
const LINE_PX = 40;
/** the longest step a glide takes in a frame (s): a frame after a stall ends it no sooner */
const LONGEST_STEP = 0.1;

const scrolling = new Set<Panel>();
/** the panels the engine scrolls, by id, each with its bar's look and the scale it was sent at */
const engineRun = new Map<number, { panel: Panel; look: BarLook | null; scale: number }>();
/** the panels that scroll across, and how far each is (px of the reference layout) */
const across = new Map<Panel, number>();
/** when the glides last stepped (s, the page's clock) */
let steppedAt = 0;

/** The scale of `panel`'s px of the reference layout (css px each). */
const scaleOf = (panel: Panel): number => uiScales[panel.scaled];

/** Whether a glide moves now: not under reduced motion. */
const glidesNow = (): boolean => !reducedMotion();

/** The engine's layout brought up to date, so its rooms are what's inside each now (not inside `holdLayout`). */
function freshen(): void {
  if (!isLayoutHeld()) uiLayout();
}

/** How far each scroller the engine moved stands, mirrored into its panel's look. */
function mirror(): void {
  const moved = uiTakeScrolled();
  for (let at = 0; at + 1 < moved.length; at += 2) {
    const run = engineRun.get(moved[at]);
    if (run && !run.panel.gone) run.panel.scrolledBy(moved[at + 1] / scaleOf(run.panel));
  }
}

/** `panel`'s scroller told the engine, with its bar's look, at its scale now. */
function sendScroller(panel: Panel, look: BarLook | null): void {
  const scale = scaleOf(panel);
  engineRun.set(panel.id, { panel, look, scale });
  uiScroller(panel.id, look, scale);
}

/** `panel`, which scrolls, drawn with a bar of `look` (`scrollBar.ts`). */
export function scrollWith(panel: Panel, look: BarLook | null): void {
  if (!scrolling.has(panel) || across.has(panel)) return;
  sendScroller(panel, look);
}

/** `panel` gliding to `to` (px of the reference layout), held within what's inside it; at once where it scrolls
 *  across, its look doesn't glide or motion is reduced. */
export function glideTo(panel: Panel, to: number): void {
  if (across.has(panel) || !engineRun.has(panel.id)) {
    scrollTo(panel, to);
    return;
  }
  freshen();
  steppedAt = performance.now() / 1000;
  uiScrollTo(panel.id, to * scaleOf(panel), glidesNow());
  mirror();
}

/** Where `panel` is going: its glide's end, or where it stands (px of the reference layout). */
export function scrollGoal(panel: Panel): number {
  if (across.has(panel)) return across.get(panel) ?? 0;
  const read = uiScrolled(panel.id);
  return read ? read.goal / scaleOf(panel) : panel.scrolled;
}

/** Every glide a frame further and every scroller's place mirrored (each frame, its panels laid out:
 *  `refreshPanels`); a bar whose panel's scale changed sent again. */
export function followScrollBars(): void {
  const now = performance.now() / 1000;
  uiStepScrolls(Math.min(LONGEST_STEP, Math.max(0, now - steppedAt)));
  steppedAt = now;
  mirror();
  for (const [id, run] of engineRun) {
    if (run.panel.gone) engineRun.delete(id);
    else if (run.scale !== scaleOf(run.panel)) sendScroller(run.panel, run.look);
  }
}

/** `panel` scrolls from now on (across, where `sideways`): its overflow set to `scroll`, moved by the wheel and a
 *  finger's drag. Asked again the other way, it scrolls that way from its start. */
export function scrolls(panel: Panel, sideways = false): void {
  panel.style({ overflow: 'scroll' });
  scrolling.add(panel);
  if (sideways) {
    across.set(panel, 0);
    engineRun.delete(panel.id);
    uiUnscroller(panel.id);
    panel.look({ scroll: 0 });
  } else {
    if (across.delete(panel)) followAll();
    if (!engineRun.has(panel.id)) sendScroller(panel, null);
  }
}

/** Whether `panel` scrolls (`scrolls`, either way). */
export const isScrolling = (panel: Panel): boolean => scrolling.has(panel);

/** How far `round` is scrolled across (px of the reference layout): the margin its first child stands left by. */
export const scrolledAcross = (round: Panel | null): number => (round ? across.get(round) ?? 0 : 0);

/** How far `panel` can be scrolled across (px of the reference layout): its row's reach past its box. */
function acrossRoom(panel: Panel): number {
  const box = panel.rect();
  if (!box) return 0;
  const k = scaleOf(panel);
  const right = Math.max(0, ...panel.inside.map((child) => {
    const at = child.rect();
    return at ? at.x + at.w - box.x : 0;
  }));
  const pad = four<Length>(panel.styled.padding ?? 0)[1];
  const reach = right + ((typeof pad === 'number' ? pad : 0) + scrolledAcross(panel)) * k;
  return Math.max(0, (reach - box.w) / k);
}

/** How far `panel` can be scrolled (px of the reference layout): how far what's inside it reaches past its box, as
 *  CSS's flexbox reaches (the engine's reading, as last laid out; none for a panel the engine doesn't scroll). */
export function scrollRoom(panel: Panel): number {
  if (across.has(panel)) return acrossRoom(panel);
  freshen();
  const read = uiScrolled(panel.id);
  return read ? read.room / scaleOf(panel) : 0;
}

/** `panel` scrolled to `to` (px of the reference layout), held within what's inside it. */
export function scrollTo(panel: Panel, to: number): void {
  if (across.has(panel)) {
    const held = Math.min(acrossRoom(panel), Math.max(0, to));
    if (held === across.get(panel)) return;
    across.set(panel, held);
    followAll();
    return;
  }
  freshen();
  uiScrollTo(panel.id, to * scaleOf(panel), false);
  mirror();
}

/** Every scroller held within what's inside it as laid out again: the engine holds them as it lays them out (the
 *  pause menu's cell scrolled down its Controls page and switched to a shorter tab stood scrolled past that page's
 *  top rows, blank to the foot: from play, "it needs a game restart to be fixed"); here their places are mirrored. */
export function holdScrollsIn(): void {
  mirror();
}

/** The innermost panel shown under (`x`, `y`) css px that scrolls across, if any. */
function acrossAt(x: number, y: number): Panel | null {
  let found: { panel: Panel; area: number } | null = null;
  for (const panel of across.keys()) {
    if (panel.gone) {
      scrolling.delete(panel);
      across.delete(panel);
      continue;
    }
    const box = panel.seen ? panel.rect() : null;
    if (!box || x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) continue;
    const area = box.w * box.h;
    if (!found || area < found.area) found = { panel, area };
  }
  return found?.panel ?? null;
}

/** A finger's press on a panel that scrolls across, as it's dragged. */
interface Drag {
  panel: Panel;
  pointer: number;
  from: number;
  fromScroll: number;
  moved: boolean;
}
let drag: Drag | null = null;
/** whether the last finger's press dragged a scrolling panel (its lift presses nothing: `press.ts` asks) */
let dragged = false;

/** Whether an event is on the engine's canvas, its place a place on it (not under the mouse's lock). */
const onCanvas = (e: MouseEvent): boolean => e.target === engineCanvas() && !document.pointerLockElement;

/** The wheel over a panel that scrolls: across, the page's; else the engine's scroller under it, if any. */
function wheeled(e: WheelEvent): void {
  if (!onCanvas(e)) return;
  const by = (delta: number): number => (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? delta * LINE_PX : delta);
  const sideways = acrossAt(e.clientX, e.clientY);
  if (sideways) {
    // (a row scrolled across takes the wheel's either way, as a wheel turned over it means along it)
    scrollTo(sideways, scrolledAcross(sideways) + by(e.deltaX || e.deltaY) / scaleOf(sideways));
  } else {
    freshen();
    steppedAt = performance.now() / 1000;
    if (!uiWheel(e.clientX, e.clientY, by(e.deltaY), glidesNow())) return;
    mirror();
  }
  e.preventDefault();
  e.stopPropagation();
}

/** A pointer's event told to the engine: a press, move or lift it takes (a bar's, a split's handle's) goes no
 *  further, a finger's drag that scrolls presses nothing, and the tooltips are held off while a thumb or a handle
 *  is dragged. */
function pointed(what: 'down' | 'move' | 'up' | 'cancel', e: PointerEvent): void {
  const mouse = e.pointerType === 'mouse';
  const held = uiHolding() !== 0;
  if (!held && (!onCanvas(e) || (what === 'down' && document.pointerLockElement))) {
    if (mouse && what === 'move') uiMouseGone();
    return;
  }
  if (what === 'down' && !mouse) dragged = false;
  const said = uiPointer(what, e.clientX, e.clientY, e.pointerId, mouse, e.button);
  mirror();
  if (said & FINGER_DRAGGED) dragged = true;
  if (said & POINTER_TAKEN) {
    e.preventDefault();
    e.stopImmediatePropagation();
    holdTooltips(uiHolding() === 1);
  }
}

/** A finger's press, move and lift on a panel that scrolls across. */
function fingerAcross(e: PointerEvent): void {
  if (e.type === 'pointerdown') {
    if (e.pointerType === 'mouse' || !onCanvas(e)) return;
    const panel = acrossAt(e.clientX, e.clientY);
    if (!panel) return;
    dragged = false;
    drag = { panel, pointer: e.pointerId, from: e.clientX, fromScroll: scrolledAcross(panel), moved: false };
    return;
  }
  if (!drag || e.pointerId !== drag.pointer) return;
  if (e.type !== 'pointermove') {
    drag = null;
    return;
  }
  const moved = e.clientX - drag.from;
  if (!drag.moved && Math.abs(moved) < DRAG_PX) return;
  drag.moved = true;
  dragged = true;
  scrollTo(drag.panel, drag.fromScroll - moved / scaleOf(drag.panel));
}

/** The page's wheel and pointer listened to for the scrolling panels, as this module loads: before the panels'
 *  presses are (`press.ts`, `forward.ts`), so a press the engine takes (a bar's) goes no further. */
function listen(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('wheel', wheeled, { capture: true, passive: false });
  const kinds = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', pointercancel: 'cancel' } as const;
  for (const [type, what] of Object.entries(kinds)) {
    window.addEventListener(type, (e) => {
      // (the kit's own copies of a pointer's events, forwarded to the page's element under it, aren't the pointer's:
      // read as the mouse's, a move forwarded onto a cell said the mouse had left the canvas, and no bar showed)
      if (!e.isTrusted) return;
      fingerAcross(e as PointerEvent);
      pointed(what, e as PointerEvent);
    }, true);
  }
  document.documentElement.addEventListener('pointerleave', uiMouseGone);
  window.addEventListener('blur', uiMouseGone);
}
listen();

/** Whether the last finger's press dragged a scrolling panel: its lift presses nothing (`press.ts`). */
export const pressDragged = (): boolean => dragged;
