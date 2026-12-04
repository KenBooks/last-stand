// A thin scroll bar drawn at a scrolling panel's right edge while the pointer is over it, or a finger drags it
// (from play: "scrollbars need to be visible, thin ones are fine, but need to know the scroll position of each
// section (top, bottom etc), only on hover of container, otherwise hide them"): a faint track the panel's height and
// a gold thumb, its length the share of what's inside that shows, its place how far down it's scrolled. Both are
// absolute panels inside the scrolling one, which the engine draws moved up by its scroll, so they're placed that
// much lower; `scrollRoom` leaves them out of what the panel holds. Hidden, they're faded to nothing (a look, no
// layout); their place follows the panel as it scrolls and as it's laid out, so they show where they belong.
// The thumb is dragged by the mouse as a window's is, and a press on the track beside it glides a page that way
// (from play: "scrollbars should be draggable like in a normal window"); the wheel glides too ("it also should be
// smooth scrolling": `scrollsSmoothly`, `glideTo` in `scroll.ts`). The bar is thin, so it's caught a little wider
// than drawn (`GRAB`), within the panel's padding; a press there is the bar's alone, never the panel's or the world's.
import { Panel } from './panel';
import { uiScales } from '../scale';
import { holdLayout } from '../../engine/ui';
import { engineCanvas } from '../../engine/index';
import { holdTooltips } from '../tooltip';
import { fingerScrolling, glideTo, isBarPart, onScrolled, scrollGoal, scrollRoom, scrollTo, scrollsSmoothly }
  from './scroll';

/** the bar's width, its gap from the panel's right edge and from its top and foot, the thumb's least length (px of
 *  the reference layout) */
const WIDE = 4;
const RIGHT = 2;
const ENDS = 3;
const LEAST_THUMB = 18;
/** how much wider than drawn the bar is caught, towards the panel's middle (px of the reference layout) */
const GRAB = 3;
/** a press on the track glides this share of the panel's height that way */
const PAGE = 0.9;
/** under this much room (px) the panel counts as holding all it has: no bar */
const NO_ROOM = 0.5;
const TRACK_FILL = 'rgba(255,255,255,.07)';
const THUMB_FILL = 'rgba(214,180,110,.7)';
/** the thumb under the mouse or dragged */
const THUMB_HOT = 'rgba(240,206,130,.95)';
/** the lab's canaries (`lab ui --states storesBars`): the thumb left at the top whatever the scroll, the bar shown
 *  whether the pointer's over it or not, the bar taking no press */
export const SCROLL_BARS = { follows: true, hides: true, grabs: true };

/** A scrolling panel's bar: its track and thumb, and what they were last placed and shown at. */
interface Bar {
  panel: Panel;
  track: Panel;
  thumb: Panel;
  placed: string;
  shown: boolean;
  hot: boolean;
}

/** The thumb dragged by the mouse: from where, and how far the panel scrolls a px of the thumb's travel. */
interface Grab {
  bar: Bar;
  pointer: number;
  fromY: number;
  fromScroll: number;
  perPx: number;
}
let grab: Grab | null = null;

const bars = new Map<Panel, Bar>();
/** where the mouse is (css px), or none: off the window, or a finger's */
let mouse: { x: number; y: number } | null = null;

/** Where the bar's thumb stands in `panel` now, or none when all it holds shows. */
export function thumbOf(panel: Panel): { top: number; length: number; track: number; room: number } | null {
  const box = panel.rect();
  if (!box) return null;
  const room = scrollRoom(panel);
  if (room < NO_ROOM) return null;
  const tall = box.h / uiScales[panel.scaled];
  const track = Math.max(0, tall - ENDS * 2);
  const length = Math.min(track, Math.max(LEAST_THUMB, track * tall / (tall + room)));
  const down = SCROLL_BARS.follows ? Math.min(1, panel.scrolled / room) : 0;
  return { top: ENDS + (track - length) * down, length, track, room };
}

/** Where `bar`'s thumb is drawn and where it's caught (css px), if it shows: its top and foot, and the band down
 *  the panel's right edge a press on is the bar's. */
function grabZone(bar: Bar): { top: number; foot: number; left: number; right: number; y: number; h: number } | null {
  const box = bar.shown ? bar.panel.rect() : null;
  const thumb = box ? thumbOf(bar.panel) : null;
  if (!box || !thumb) return null;
  const k = uiScales[bar.panel.scaled];
  const right = box.x + box.w;
  const top = box.y + thumb.top * k;
  return { top, foot: top + thumb.length * k, left: right - (RIGHT + WIDE + GRAB) * k, right, y: box.y, h: box.h };
}

/** The bar whose band (`grabZone`) is under (`x`, `y`) css px, and its zone. */
function barAt(x: number, y: number): { bar: Bar; zone: NonNullable<ReturnType<typeof grabZone>> } | null {
  for (const bar of bars.values()) {
    const zone = grabZone(bar);
    if (zone && x >= zone.left && x < zone.right && y >= zone.y && y < zone.y + zone.h) return { bar, zone };
  }
  return null;
}

/** Whether the pointer is over `panel`'s box, or a finger or the mouse drags it. */
function pointerOver(panel: Panel): boolean {
  if (fingerScrolling() === panel || grab?.bar.panel === panel) return true;
  if (!mouse) return false;
  const box = panel.rect();
  if (!box) return false;
  return mouse.x >= box.x && mouse.x < box.x + box.w && mouse.y >= box.y && mouse.y < box.y + box.h;
}

/** `bar` placed where its panel stands scrolled now, and shown while the pointer's over it. */
function follow(bar: Bar): void {
  if (bar.panel.gone) {
    bars.delete(bar.panel);
    return;
  }
  const thumb = bar.panel.seen ? thumbOf(bar.panel) : null;
  if (thumb) {
    const scrolled = bar.panel.scrolled;
    const placed = `${scrolled} ${thumb.top} ${thumb.length} ${thumb.track}`;
    if (placed !== bar.placed) {
      bar.placed = placed;
      bar.track.style({ inset: [scrolled + ENDS, RIGHT, 'auto', 'auto'], height: thumb.track });
      bar.thumb.style({ inset: [scrolled + thumb.top, RIGHT, 'auto', 'auto'], height: thumb.length });
    }
  }
  const shown = !!thumb && (pointerOver(bar.panel) || !SCROLL_BARS.hides);
  if (shown !== bar.shown) {
    bar.shown = shown;
    bar.track.look({ opacity: shown ? 1 : 0 });
    bar.thumb.look({ opacity: shown ? 1 : 0 });
  }
  const zone = shown && mouse && !grab ? grabZone(bar) : null;
  const overThumb = !!zone && !!mouse && mouse.x >= zone.left && mouse.x < zone.right && mouse.y >= zone.top
    && mouse.y < zone.foot;
  const hot = grab?.bar === bar || overThumb;
  if (hot === bar.hot) return;
  bar.hot = hot;
  bar.thumb.look({ fill: hot ? THUMB_HOT : THUMB_FILL });
}

/** A press of the mouse's left button on a bar: on the thumb, a drag; beside it, a page that way. */
function pressed(e: PointerEvent): void {
  if (e.pointerType !== 'mouse' || e.button !== 0 || !SCROLL_BARS.grabs || e.target !== engineCanvas()) return;
  if (document.pointerLockElement) return;
  const found = barAt(e.clientX, e.clientY);
  if (!found) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const { bar, zone } = found;
  const panel = bar.panel;
  const k = uiScales[panel.scaled];
  if (e.clientY < zone.top || e.clientY >= zone.foot) {
    const way = e.clientY < zone.top ? -1 : 1;
    glideTo(panel, scrollGoal(panel) + way * zone.h / k * PAGE);
    return;
  }
  const thumb = thumbOf(panel)!;
  const travel = Math.max(1, thumb.track - thumb.length);
  grab = { bar, pointer: e.pointerId, fromY: e.clientY, fromScroll: panel.scrolled, perPx: thumb.room / travel };
  holdTooltips(true);
  holdLayout(() => follow(bar));
}

/** The dragged thumb moved with the mouse: the panel scrolled as far through what it holds. */
function dragged(e: PointerEvent): void {
  if (!grab || e.pointerId !== grab.pointer) return;
  e.stopImmediatePropagation();
  const k = uiScales[grab.bar.panel.scaled];
  scrollTo(grab.bar.panel, grab.fromScroll + (e.clientY - grab.fromY) / k * grab.perPx);
}

/** The thumb let go. */
function letGo(e: PointerEvent): void {
  if (!grab || e.pointerId !== grab.pointer) return;
  e.stopImmediatePropagation();
  const bar = grab.bar;
  grab = null;
  holdTooltips(false);
  holdLayout(() => follow(bar));
}

/** Every bar followed (`null`, each frame), or the one of the panel just scrolled, read off the last layout. */
function followScrolled(panel: Panel | null): void {
  if (!panel) {
    for (const bar of bars.values()) follow(bar);
    return;
  }
  const bar = bars.get(panel);
  if (bar) holdLayout(() => follow(bar));
}

let listening = false;

/** The mouse's place kept for the bars, and their presses taken. Listened to as this module loads, before the
 *  panels' presses are (`press.ts`, `forward.ts`: once the first panel is made), so a press on a bar goes no
 *  further. */
function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  onScrolled(followScrolled);
  window.addEventListener('pointerdown', pressed, true);
  window.addEventListener('pointermove', (e) => {
    mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
    dragged(e);
  }, true);
  window.addEventListener('pointerup', letGo, true);
  window.addEventListener('pointercancel', letGo, true);
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  window.addEventListener('blur', () => { mouse = null; });
}

/** `panel`, which scrolls, drawn with a thin bar while the pointer's over it. */
export function scrollBar(panel: Panel): void {
  if (bars.has(panel)) return;
  const part = (fill: string): Panel => {
    const made = new Panel(panel, { position: 'absolute', inset: [0, RIGHT, 'auto', 'auto'], width: WIDE, height: 0 },
      { fill, radius: WIDE / 2, opacity: 0, hits: false });
    isBarPart(made);
    return made;
  };
  const track = part(TRACK_FILL);
  bars.set(panel, { panel, track, thumb: part(THUMB_FILL), placed: '', shown: false, hot: false });
  scrollsSmoothly(panel);
}
listen();

/** The bars drawn now, for the lab: each panel's thumb as placed and whether it shows. */
export function barsNow(): { panel: Panel; thumb: Panel; track: Panel; shown: boolean }[] {
  return [...bars.values()].map(({ panel, thumb, track, shown }) => ({ panel, thumb, track, shown }));
}
