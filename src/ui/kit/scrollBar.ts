// A thin scroll bar drawn at a scrolling panel's right edge while the pointer is over it, or a finger drags it
// (from play: "scrollbars need to be visible, thin ones are fine, but need to know the scroll position of each
// section (top, bottom etc), only on hover of container, otherwise hide them"): a faint track the panel's height and
// a gold thumb, its length the share of what's inside that shows, its place how far down it's scrolled. Both are
// absolute panels inside the scrolling one, which the engine draws moved up by its scroll, so they're placed that
// much lower; `scrollRoom` leaves them out of what the panel holds. Hidden, they're faded to nothing (a look, no
// layout); their place follows the panel as it scrolls and as it's laid out, so they show where they belong.
import { Panel } from './panel';
import { uiScales } from '../scale';
import { holdLayout } from '../../engine/ui';
import { fingerScrolling, isBarPart, onScrolled, scrollRoom } from './scroll';

/** the bar's width, its gap from the panel's right edge and from its top and foot, the thumb's least length (px of
 *  the reference layout) */
const WIDE = 4;
const RIGHT = 2;
const ENDS = 3;
const LEAST_THUMB = 18;
/** under this much room (px) the panel counts as holding all it has: no bar */
const NO_ROOM = 0.5;
const TRACK_FILL = 'rgba(255,255,255,.07)';
const THUMB_FILL = 'rgba(214,180,110,.7)';
/** the lab's canaries (`lab ui --states storesBars`): the thumb left at the top whatever the scroll, the bar shown
 *  whether the pointer's over it or not */
export const SCROLL_BARS = { follows: true, hides: true };

/** A scrolling panel's bar: its track and thumb, and what they were last placed and shown at. */
interface Bar {
  panel: Panel;
  track: Panel;
  thumb: Panel;
  placed: string;
  shown: boolean;
}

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

/** Whether the pointer is over `panel`'s box, or a finger drags it. */
function pointerOver(panel: Panel): boolean {
  if (fingerScrolling() === panel) return true;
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
  if (shown === bar.shown) return;
  bar.shown = shown;
  bar.track.look({ opacity: shown ? 1 : 0 });
  bar.thumb.look({ opacity: shown ? 1 : 0 });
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

/** The mouse's place kept for the bars. */
function listen(): void {
  if (listening) return;
  listening = true;
  onScrolled(followScrolled);
  window.addEventListener('pointermove', (e) => {
    mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  }, true);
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
  bars.set(panel, { panel, track, thumb: part(THUMB_FILL), placed: '', shown: false });
  listen();
}

/** The bars drawn now, for the lab: each panel's thumb as placed and whether it shows. */
export function barsNow(): { panel: Panel; thumb: Panel; track: Panel; shown: boolean }[] {
  return [...bars.values()].map(({ panel, thumb, track, shown }) => ({ panel, thumb, track, shown }));
}
