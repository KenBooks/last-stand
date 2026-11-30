// A form's ticked boxes and sliders on the kit (#973: the pause menu's settings, the bug report's, photo mode's), drawn
// as Chrome draws its own in the page's light scheme with an `accent-color`: a box white and grey-edged, filled with
// the accent and ticked once checked; a slider's track grey (dark beside a light accent, as Chrome's), filled with the accent to its value, a round thumb of the
// accent there. The page's input stays on the page out of sight (`.kit-mirror`), its value and checked state what's
// drawn; a click forwarded to it ticks it (`forward.ts`), a press dragged along a slider moves it (`altForms.ts`).
import { Panel } from './panel';
import { accent } from '../diagFrame';
import type { TextStyle } from '../overlay/paint';
import { BODY } from './sheetRules';

/** a box's border and fill unticked (Chrome's light scheme), and its tick's colour on a light accent */
const UNTICKED = { fill: '#ffffff', border: '#767676' };
const TICK = '#101010';
/** a slider's track (its height, px) and thumb (its side, px), the track's unfilled colour */
const TRACK = 4;
const THUMB = 16;
const TRACK_FILL = '#efefef';
const TRACK_EDGE = '#b2b2b2';
/** The track Chrome draws beside a light accent (its contrast with white under 3): its dark scheme's, twice as tall
 *  (read off main's Play together, the game's gold accent: 10 device px at the UI's 1.28, a 1 px edge). */
const DARK_TRACK = { height: 8, fill: '#3b3b3b', edge: '#7c7c7c' };
/** Under this contrast with white an accent counts as light (Chromium's `accent-color` choice of scheme). */
const LIGHT_CONTRAST = 3;

/** `colour`'s (`#rrggbb`) contrast with white, as WCAG reckons it. */
function contrastWithWhite(colour: string): number {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour)?.[1];
  if (!hex) return 21;
  const channel = (at: number): number => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
  return 1.05 / (luminance + 0.05);
}

/** A control drawn for an input: what it shows followed each frame. */
export interface Control {
  follow(): void;
}

/** Whether `element` is a box ticked (a checkbox, a radio button). */
export function isTicked(element: Element): element is HTMLInputElement {
  return element instanceof HTMLInputElement && (element.type === 'checkbox' || element.type === 'radio');
}

/** Whether `element` is a slider. */
export function isSlider(element: Element): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === 'range';
}

/** `input`'s box drawn across `panel`: unticked, or the accent's fill and its tick. */
export function tickBox(panel: Panel, input: HTMLInputElement): Control {
  const round = input.type === 'radio';
  const box = new Panel(panel, { position: 'absolute', inset: 0, border: 1, alignItems: 'center', justify: 'center' });
  const tick: TextStyle = { ...BODY, size: 12, weight: 900, color: TICK };
  let shown = '';
  return {
    follow(): void {
      const colour = accent();
      const key = `${input.checked} ${colour}`;
      if (key === shown) return;
      shown = key;
      const radius = round ? THUMB : 2;
      box.look(input.checked ? { fill: colour, border: colour, radius } : { ...UNTICKED, radius });
      box.say(input.checked ? (round ? '●' : '✓') : '', tick);
    },
  };
}

/** How far along its track `input`'s value stands, 0 to 1. */
function shareOf(input: HTMLInputElement): number {
  const min = Number(input.min) || 0;
  const max = input.max === '' ? 100 : Number(input.max);
  return max > min ? Math.min(1, Math.max(0, (Number(input.value) - min) / (max - min))) : 0;
}

/** `input`'s slider drawn across `panel`: its track, filled to its value, and its thumb there. */
export function slider(panel: Panel, input: HTMLInputElement): Control {
  // (the track across the whole slider, as Chrome's; the thumb's travel the track less its side, its middle at
  // either end half a thumb in, and the fill reaching its middle: a half thumb's cap, then a share of the travel)
  const across = new Panel(panel, { position: 'absolute', inset: 0, direction: 'column', justify: 'center' });
  const track = new Panel(across, { height: TRACK, border: 1, direction: 'row' },
    { fill: TRACK_FILL, border: TRACK_EDGE, radius: TRACK / 2 });
  // (the cap a px longer, under the share's start: edge to edge, a seam showed between them)
  const cap = new Panel(track, { position: 'absolute', inset: [0, 'auto', 0, 0], width: THUMB / 2 + 1 });
  const reach = new Panel(track, { grow: 1, height: '100%', margin: [0, THUMB / 2, 0, THUMB / 2] });
  const filled = new Panel(reach, { height: '100%' });
  const travel = new Panel(panel, { position: 'absolute', inset: [0, THUMB / 2, 0, THUMB / 2] });
  const thumb = new Panel(travel, { position: 'absolute', width: THUMB, height: THUMB },
    { radius: THUMB / 2 });
  let shown = '';
  return {
    follow(): void {
      const colour = accent();
      const share = shareOf(input);
      const key = `${share} ${colour}`;
      if (key === shown) return;
      shown = key;
      const at = `${Number((share * 100).toFixed(3))}%` as const;
      const dark = contrastWithWhite(colour) < LIGHT_CONTRAST;
      const tall = dark ? DARK_TRACK.height : TRACK;
      track.style({ height: tall });
      track.look({ fill: dark ? DARK_TRACK.fill : TRACK_FILL, border: dark ? DARK_TRACK.edge : TRACK_EDGE,
        radius: tall / 2 });
      cap.look({ fill: colour, radius: [tall / 2, 0, 0, tall / 2] });
      filled.style({ width: at });
      filled.look({ fill: colour });
      thumb.style({ inset: ['50%', 'auto', 'auto', at], margin: [-THUMB / 2, 0, 0, -THUMB / 2] });
      thumb.look({ fill: colour, radius: THUMB / 2 });
    },
  };
}
