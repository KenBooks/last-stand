// Panels that scroll (#973: a list or a page longer than its box, as CSS's `overflow: auto` scrolls one). The engine
// clips what's inside a panel whose overflow is `scroll` to its box and draws it moved up by its look's `scroll`
// (Bulwark's ui.rs); this moves that by the mouse's wheel over it and a finger's drag on it, never past what's inside
// it. The wheel over a scrolling panel is never the world's (no zoom), and a finger that drags one is no press.
// A row longer than its box scrolls across (`scrolls(panel, true)`): the engine scrolls up alone, so what's in it is
// moved left by its first child's margin, which its sheet's rule gives from `scrolledAcross` (the guide's entries on
// a narrow screen).
import { engineCanvas } from '../../engine/index';
import { uiScales } from '../scale';
import { four, type Length, type Sides } from '../../engine/ui';
import { followAll } from './sheetDirty';
import { reducedMotion } from './motion';
import type { Panel } from './panel';

/** how far a finger moves before its press is a drag that scrolls (css px) */
const DRAG_PX = 8;
/** px a line of the wheel's scrolls (a wheel that counts lines, as Firefox's may) */
const LINE_PX = 40;
/** how fast a glide closes on where it's going: the time it takes to close all but 1/e of the way (s), and how near
 *  is there (px of the reference layout) */
const GLIDE_TAU = 0.06;
const GLIDE_NEAR = 0.5;
/** the lab's: glides played under reduced motion too (the lab runs with it), or never (its canary) */
export const SMOOTH = { underReducedMotion: false, off: false };

const scrolling = new Set<Panel>();
/** the panels that scroll across, and how far each is (px of the reference layout) */
const across = new Map<Panel, number>();
let listening = false;
/** the panels a scroll bar is drawn with, left out of what a panel's content reaches (`scrollBar.ts`) */
const barParts = new WeakSet<Panel>();
/** what follows a scroll bar's panel as it scrolls (none: none was asked for), or all of them each frame (`null`) */
let barsFollow: ((panel: Panel | null) => void) | null = null;

/** the panels whose wheel glides (`scrollsSmoothly`), and where each is gliding to, if it is */
const smooth = new Set<Panel>();
const glides = new Map<Panel, number>();
/** when the glides last stepped (s, the page's clock) */
let glidedAt = 0;

/** `panel`'s wheel and pages glide where it's going (`glideTo`), as a browser scrolls smoothly, not jump there. */
export function scrollsSmoothly(panel: Panel): void {
  smooth.add(panel);
}

/** Whether a glide moves now: not under reduced motion (but for the lab's), never with its canary. */
const glidesNow = (): boolean => !SMOOTH.off && (SMOOTH.underReducedMotion || !reducedMotion());

/** `panel` gliding to `to` (px of the reference layout), held within what's inside it; at once where it scrolls
 *  across, doesn't scroll smoothly or motion is reduced. */
export function glideTo(panel: Panel, to: number): void {
  if (!smooth.has(panel) || across.has(panel) || !glidesNow()) {
    scrollTo(panel, to);
    return;
  }
  const held = Math.min(scrollRoom(panel), Math.max(0, to));
  if (!glides.size) glidedAt = performance.now() / 1000;
  glides.set(panel, held);
}

/** Where `panel` is going: its glide's end, or where it stands. */
export const scrollGoal = (panel: Panel): number => glides.get(panel) ?? scrolledNow(panel);

/** Each glide a frame further, eased on the page's clock: the way left shrinks by e every `GLIDE_TAU`. */
function stepGlides(): void {
  if (!glides.size) return;
  const now = performance.now() / 1000;
  const share = 1 - Math.exp(-Math.max(0, now - glidedAt) / GLIDE_TAU);
  glidedAt = now;
  for (const [panel, goal] of glides) {
    const at = panel.scrolled;
    const next = Math.abs(goal - at) <= GLIDE_NEAR || panel.gone ? goal : at + (goal - at) * share;
    if (next === goal) glides.delete(panel);
    setScroll(panel, next);
  }
}

/** `part` is a scroll bar's, never what its panel holds: `scrollRoom` leaves it out. */
export const isBarPart = (part: Panel): void => { barParts.add(part); };

/** `follow` called as a panel scrolls, and each frame with `null` (`followScrollBars`). */
export function onScrolled(follow: (panel: Panel | null) => void): void {
  barsFollow = follow;
}

/** Every scroll bar followed (each frame, its panels laid out: `refreshPanels`). */
export function followScrollBars(): void {
  stepGlides();
  barsFollow?.(null);
}

/** `panel` scrolls from now on (across, where `sideways`): its overflow set to `scroll`, moved by the wheel and a
 *  finger's drag. Asked again the other way, it scrolls that way from its start. */
export function scrolls(panel: Panel, sideways = false): void {
  panel.style({ overflow: 'scroll' });
  scrolling.add(panel);
  if (sideways) across.set(panel, 0);
  else if (across.delete(panel)) followAll();
  if (sideways) panel.look({ scroll: 0 });
  listen();
}

/** Whether `panel` scrolls (`scrolls`, either way). */
export const isScrolling = (panel: Panel): boolean => scrolling.has(panel);

/** How far `round` is scrolled across (px of the reference layout): the margin its first child stands left by. */
export const scrolledAcross = (round: Panel | null): number => (round ? across.get(round) ?? 0 : 0);

/** How far `panel` can be scrolled across (px of the reference layout): its row's reach past its box. */
function acrossRoom(panel: Panel): number {
  const box = panel.rect();
  if (!box) return 0;
  const k = uiScales[panel.scaled];
  const right = Math.max(0, ...panel.inside.map((child) => {
    const at = child.rect();
    return at ? at.x + at.w - box.x : 0;
  }));
  const pad = four<Length>(panel.styled.padding ?? 0)[1];
  const reach = right + ((typeof pad === 'number' ? pad : 0) + scrolledAcross(panel)) * k;
  return Math.max(0, (reach - box.w) / k);
}

/** The foot of four sides (px of the reference layout; a share of the container's counts as none). */
function footOf(sides: Sides<Length> | Sides<number> | undefined): number {
  const foot = four<Length>(sides ?? 0)[2];
  return typeof foot === 'number' ? foot : 0;
}

/** How far `panel` can be scrolled (px of the reference layout): how far what's inside it reaches past its box, as
 *  CSS's flexbox reaches, each child's margin under it and the panel's own padding at its foot counted. A child faded
 *  out reaches nothing: the pause menu's pages share one cell, and counted, the long Controls page (developer mode's
 *  help) let a short page scroll into blank room. */
export function scrollRoom(panel: Panel): number {
  const box = panel.rect();
  if (!box) return 0;
  const k = uiScales[panel.scaled];
  const scrolled = panel.scrolled * k;
  // (what's in its flow reaches its foot's padding past it; what's laid absolutely, its own foot alone, as CSS counts
  // them: a box's ring and brackets laid across it read as content and it scrolled by its padding)
  let flowing = 0;
  let laid = 0;
  for (const child of panel.inside) {
    const at = child.rect();
    if (!at || (child.looked.opacity ?? 1) <= 0 || barParts.has(child)) continue;
    const foot = at.y + at.h + scrolled - box.y;
    if (child.styled.position === 'absolute') laid = Math.max(laid, foot);
    else flowing = Math.max(flowing, foot + footOf(child.styled.margin) * k);
  }
  const reach = Math.max(flowing + (footOf(panel.styled.padding) + footOf(panel.styled.border)) * k, laid);
  return Math.max(0, (reach - box.h) / k);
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
  glides.delete(panel);
  setScroll(panel, Math.min(scrollRoom(panel), Math.max(0, to)));
}

/** `panel`'s scroll set to `to`, its bar after it. */
function setScroll(panel: Panel, to: number): void {
  panel.look({ scroll: to });
  barsFollow?.(panel);
}

/**
 * Every scrolling panel scrolled past what's inside it now held at its end, as the page holds an element's
 * `scrollTop` when what's in it shrinks: the pause menu's cell scrolled down its Controls page and switched to a
 * shorter tab stood scrolled past that page's top rows, blank to the foot, and nothing on the screen said it scrolled
 * (from play: "it needs a game restart to be fixed"). Read off the frame's layout (`refreshPanels`, under
 * `holdLayout`); a panel at its top costs nothing.
 */
export function holdScrollsIn(): void {
  for (const panel of scrolling) {
    if (panel.gone || across.has(panel) || panel.scrolled <= 0 || !panel.seen) continue;
    const room = scrollRoom(panel);
    if (panel.scrolled > room) panel.look({ scroll: room });
  }
}

/** How far `panel` is scrolled the way it scrolls (px of the reference layout). */
const scrolledNow = (panel: Panel): number => across.get(panel) ?? panel.scrolled;

/** The innermost scrolling panel shown under (`x`, `y`) css px, if any. */
function scrollingAt(x: number, y: number): Panel | null {
  let found: { panel: Panel; area: number } | null = null;
  for (const panel of scrolling) {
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

/** A finger's press on a scrolling panel, as it's dragged. */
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

/** The page's wheel and fingers listened to for the scrolling panels, once the first is made. */
function listen(): void {
  if (listening) return;
  listening = true;
  window.addEventListener('wheel', (e) => {
    if (!onCanvas(e)) return;
    const panel = scrollingAt(e.clientX, e.clientY);
    if (!panel) return;
    e.preventDefault();
    e.stopPropagation();
    const k = uiScales[panel.scaled];
    // (a row scrolled across takes the wheel's either way, as a wheel turned over it means along it)
    const delta = across.has(panel) && e.deltaX ? e.deltaX : e.deltaY;
    const by = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? delta * LINE_PX : delta;
    glideTo(panel, scrollGoal(panel) + by / k);
  }, { capture: true, passive: false });
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !onCanvas(e)) return;
    const panel = scrollingAt(e.clientX, e.clientY);
    if (!panel) return;
    dragged = false;
    const from = across.has(panel) ? e.clientX : e.clientY;
    drag = { panel, pointer: e.pointerId, from, fromScroll: scrolledNow(panel), moved: false };
  }, true);
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const moved = (across.has(drag.panel) ? e.clientX : e.clientY) - drag.from;
    if (!drag.moved && Math.abs(moved) < DRAG_PX) return;
    drag.moved = true;
    dragged = true;
    const k = uiScales[drag.panel.scaled];
    scrollTo(drag.panel, drag.fromScroll - moved / k);
  }, true);
  const end = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.pointer) drag = null;
  };
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
}

/** The panel a finger is dragging to scroll it, if one is. */
export const fingerScrolling = (): Panel | null => (drag?.moved ? drag.panel : null);

/** Whether the last finger's press dragged a scrolling panel: its lift presses nothing (`press.ts`). */
export const pressDragged = (): boolean => dragged;
