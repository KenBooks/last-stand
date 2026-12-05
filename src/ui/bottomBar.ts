// The run's bottom bar drawn by the engine (ui/kit; #973): the health and the energy either side of the skill bar
// (`hotbarPanel.ts`), the warrior's Frenzy over it (`frenzyPips.ts`), in one row at the foot of the screen; on touch a
// column of the two bars beside the top left buttons, the Frenzy under them, no skill bar (the touch controls' own
// buttons are its). It was `#bottombar`, styled by `_hud.scss` and `_touch.scss`, in px of the HUD's reference
// layout (the touch controls' scale on touch). The page's `#bottombar` stays, out of sight (`.kit-mirror`): `hud.ts`
// writes it as before, and the panels here follow it each frame (its bars' widths, words and low health, whether it
// shows: the lobby's practice and the watching bar hide it by the page's own rules). A fill's width eases as the
// page's did (`transition`), and low health pulses. With the bag open on a desktop (`#hud.bag`, main's #1041) it's
// the bag's key bar: it stands in the room the bag's panel leaves, its bars narrowed to leave the keys room, a chevron
// beside the keys opens the skill book over them (`bagBook.ts`), and its slots take the clicks and drags the loadout's
// own key bar takes (`loadoutEditor.ts` listens on the page's `#hotbar`; `kit/forward.ts` tells it). Its look, the
// sculpted orbs, rails and slot frames: `docs/agents/ui-bar.md`.
import { Panel, onFrame, type Scaled } from './kit/panel';
import { pressable, standIn, type PressState } from './kit/press';
import { forwards } from './kit/forward';
import { HIGHLIGHT, alpha } from './kit/theme';
import { accent } from './diagFrame';
import { reducedMotion } from './kit/motion';
import { bagBookHeight, bagRoom, barTopIs, drawBagBook } from './bagBook';
import { input } from '../core/input';
import { uiScales } from './scale';
import { ease, easeOut, keyframed, now } from './kit/motion';
import type { TextStyle } from './overlay/paint';
import { holdLayout, type Length, type PanelStyle } from '../engine/ui';
import {
  HOTBAR_HEIGHT, followHotbar, groundsShown, hotbarWidth, makeHotbar, pageHotbarWidth, slotsOnGround, type Hotbar,
} from './hotbarPanel';
import { FRENZY_BLEED, frenzyKey, frenzyOf, frenzySize, paintFrenzy } from './frenzyPips';
import { shownOnPage } from './kit/shownOnPage';
import { cachedId } from './domCache';
import { paintGloss } from './barFrames';
import {
  BAR_TALL, BAR_TUCKED, FAN_OUT, NECK_PIECE, ORB, ORB_FOOT, ORB_PIECE, ORB_SPHERE, RAILS, SURFACE_TILT, pieceSize,
  sized, type PieceName,
} from './barPieces.ts';
import { piecesAhead } from './barPiecesAhead';
import { SculptedPictures, paintTube } from './barSculptArt';
import { paintWhole } from './kit/kitCounts';
import { G } from '../state';

const FRAME = '#a07c46';
/** a bar's gold rim (the frame's gold, as the skill bar's slots) */
const FRAME_DARK = '#a57a3c';
/** a bar's colours: its well, its fill's three stops, the damage taken still shown */
const WELL: [string, string] = ['#0a0808', '#1a1414'];
/** how far a desktop bar's start lies under its orb's box (px of the HUD: 16 past the orb's middle) */
const ORB_OVERLAP = sized(36);
/** the dark iron under the chevron, between the energy's rails run on past its bar */
const PLATE: [string, string] = ['#1d1815', '#0b0908'];
/** how far a bar's rails lap their orb's piece (two pictures never meet end to end: `ui/AGENTS.md`) */
const LAP = 3;
const LIFE = ['#ff6a52', '#c8161f', '#5a0307'];
const ENERGY = ['#86f6ec', '#14a39a', '#053c3a'];
/** the row's foot over the window's (px of the HUD): the orbs' fans reach 14 px below it */
const BAR_FOOT = 15;
/** the room an orb and its scroll take beside a desktop bar (px of the HUD: the orb less the pill under it) */
const ORB_ROOM = ORB - ORB_OVERLAP + FAN_OUT;
const LAG = 'rgba(255,210,140,.45)';
/** the bottom bar's drop shadow (`filter: drop-shadow(0 6px 14px rgba(0,0,0,.85))`) */
const DROP = { blur: 14, y: 6, color: 'rgba(0,0,0,.85)' };
/** a fill's easing to a new width, the damage's after a wait, low health's pulse (s: their CSS transitions) */
const FILL_TIME = 0.1;
const LAG_TIME = 0.6;
const LAG_WAIT = 0.15;
const PULSE = 0.6;

/** A bar's size and edge, at a size of screen: the desktop's or the touch HUD's. */
interface BarFit { w: number; h: number; border: number; radius: number; text: TextStyle; label: boolean }

const TEXT: TextStyle = {
  face: 'display', size: 17, weight: 700, color: '#fff',
  shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 4, color: '#000' }],
};
/** the value in an orb with no pill beside it (`NARROW.pill`) */
const ORB_VALUE: TextStyle = { ...TEXT, size: 20 };
const LABEL: TextStyle = {
  face: 'body', size: 10, spacing: 3, upper: true, color: 'rgba(255,240,222,.8)',
  shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }],
};
/** the desktop's bar: a glass tube between the rails its orb's moulding runs on as (`barPieces.ts`), with no rim of
 *  its own, and slim beside its orb, which stands well over it */
const DESKTOP: BarFit = { w: 300, h: BAR_TALL, border: 0, radius: 0, text: { ...TEXT, size: 19 }, label: true };
/** a bar's width with the bag open: its room's half less 273 (half the keys and the chevron, the
 *  scroll's reach past its orb: 7 less, the health's scroll ran 5 px off the window's left edge) and its
 *  orb's, at most 300 (`#hud.bag .bar`) */
const BAG_BAR = { most: 300, less: 273 };
/**
 * What a narrow window leaves a desktop bar (px of the HUD): each takes half the row the keys leave, its label
 * drawn as its pill and its orb from `pill` wide, as its orb alone under it (the value alone in it: from the
 * owner, "on small screens lets collapse to just orbs, no bars, and current value inside orb, no max"; at 628 css px
 * the pills' words ran under the keys), from `bare` (below it the orbs go too and the keys stay), `edge` kept clear
 * at each side of the window. At 300 each whatever the window, a window 628 css px wide cut the health's and the
 * energy's words off at its edges (from play on #975's preview: "all UI should be visible,
 * if some parts cannot be fit... they need to go, but other parts need to remain visible and functional").
 */
const NARROW = { pill: 220, bare: 48, edge: 8 };
/** How far the keys' first and last frames lie over the bars' ends (px): a bar's glass and rails run under the
 *  frame's side, which has no end piece of its own to meet them. */
const KEYS_OVER = 3;
/** the chevron beside the keys with the bag open (`#hud.bag #bb-toggle`): on the energy's own rails, run on under
 *  it over a dark plate (`makeMetal`; a box with gold borders of its own was a black box bolted on, and a length of
 *  metalwork of its own, end to end with the energy's or lapped over it, showed a dark hairline where the two
 *  pictures met): its width (the last key's frame lies over `KEYS_OVER` of it); its
 *  arrow (px of the art, its path drawn in a box 20 by 12), its slow beckon while the book is shut (its glow's opacity
 *  from 0.1 to 1 and back, 1.8 s a way; still at 0.7 with reduced motion) */
const TOGGLE = { width: 40, lapped: KEYS_OVER };
/** where the plate between a neck's rails starts, from its orb's middle: under the ring round the glass, whose outer
 *  edge is past its corners there (drawn with an orb's box 104: the edge 44 px out, the corners 40) */
const NECK_PLATE = sized(32);
const CHEVRON = { w: 16, h: 10, line: 2.6 };
const BECKON = { period: 1.8, least: 0.1, still: 0.7 };
/** a slot of the key bar as the book binds it: picked, dragged over, or a drag under way (`#hud.bag #hotbar .slot`) */
const PICKED = { border: HIGHLIGHT, shadow: { blur: 16, color: alpha(HIGHLIGHT, 0.7) } };
const DROPPABLE = { border: alpha(HIGHLIGHT, 0.55), shadow: { blur: 10, color: alpha(HIGHLIGHT, 0.25) } };
const TOUCH: BarFit = { w: 220, h: 24, border: 1, radius: 12, text: { ...TEXT, size: 13 }, label: false };

/** A width easing to where it goes: from where it stood, from when (s), over how long. */
interface Eased { from: number; to: number; at: number; time: number; curve: (t: number) => number }

/** A bar drawn: which, its panels, its fill's and its damage's widths easing. */
interface DrawnBar {
  life: boolean;
  inner: { w: number; h: number };
  /** the bar with its orb and its fan on the desktop (the ring alone on touch): what a narrow window leaves out */
  whole: Panel;
  ring: Panel;
  /** the well inside its border, as wide as a full fill */
  well: Panel;
  fillClip: Panel;
  fill: Panel;
  glow: Panel;
  lagClip: Panel | null;
  /** drawn as its orb alone, the value in it (a narrow window's: `NARROW.pill`), and the value's panel there */
  orbsOnly: boolean;
  value: Panel | null;
  /** the light at the fill's open end (none on touch), put out on a full bar */
  edge: Panel | null;
  /** which side's pieces it's made of */
  side: 'L' | 'R';
  /** how much of the well its orb hides (px: none on touch), where an empty fill starts */
  tucked: number;
  /** the orb's liquid, cut to the value's level, and the light along its surface (none on touch) */
  level: Panel | null;
  surface: Panel | null;
  /** the orb's glass and its metalwork's piece (none on touch): the glass stands in the metal's ring */
  glass: Panel | null;
  metal: Panel | null;
  text: Panel;
  fit: BarFit;
  filled: Eased;
  lag: Eased;
  pageEl: Element | null;
  fillEl: HTMLElement | null;
  lagEl: HTMLElement | null;
  txtEl: Element | null;
}

/** The bottom bar drawn, for the desktop or for touch. */
interface Drawn {
  touch: boolean;
  root: Panel;
  life: DrawnBar;
  energy: DrawnBar;
  hotbar: Hotbar | null;
  spacer: Panel | null;
  /** how far off its ring the health's glass is laid (the lab's canary: `BAR_ORNAMENTS`) */
  glassOff: number;
  /** the chevron beside the keys with the bag open, and its beckoning glow (none on touch) */
  toggle: { panel: Panel; glow: Panel; arrow: Panel; room: Panel; right: number } | null;
  /** the row of the bars and the keys, and the Frenzy's room over it */
  row: Panel;
  /** the keys' room over the row (none on touch) */
  over: Panel | null;
  frenzyAt: Panel;
  frenzy: Panel;
  /** the pips' picture over their box, reaching past it by their ring and glow */
  frenzyArt: Panel;
}

let drawn: Drawn | null = null;

/** Where an eased width stands now. */
function easedNow(e: Eased): number {
  const t = e.time > 0 ? Math.max(0, Math.min(1, (now() - e.at) / e.time)) : 1;
  return e.from + (e.to - e.from) * e.curve(t);
}

/** `e` eased to `to` from where it stands, after `wait` s. */
function easeTo(e: Eased, to: number, wait = 0): void {
  if (e.to === to) return;
  e.from = easedNow(e);
  e.to = to;
  e.at = now() + wait;
}

/** (Painted in px of the art, as the atlas's context is scaled already: `scale` for what it doesn't scale.)
 *  A fill's three colours from top to bottom with its top's light line (`inset 0 1px 0 rgba(255,255,255,.35)`),
 *  `w` by `h` (the bar's whole width: a few px stretched across it blended at its ends with the atlas's empty
 *  pixels beside them), `bright` times as bright (low health's pulse at its height). */
function paintFill(stops: string[], w: number, h: number, bright: number) {
  return (c: CanvasRenderingContext2D, _scale: number): void => {
    const fill = c.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, stops[0]);
    fill.addColorStop(0.35, stops[1]);
    fill.addColorStop(1, stops[2]);
    c.filter = bright === 1 ? 'none' : `brightness(${bright})`;
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);
    c.filter = 'none';
    c.fillStyle = 'rgba(255,255,255,.35)';
    c.fillRect(0, 0, w, 1);
  };
}

/** The well's inner line and its shade from the top (`inset 0 0 0 1px $frame, inset 0 8px 14px rgba(0,0,0,.6)`),
 *  painted inside the bar's border, `radius` its corners on the side it's rounded. */
function paintWell(w: number, h: number, radii: number[]) {
  return (c: CanvasRenderingContext2D, scale: number): void => {
    const [W, H] = [w, h];
    const r = radii;
    c.save();
    c.beginPath();
    c.roundRect(0, 0, W, H, r);
    c.clip();
    c.shadowColor = 'rgba(0,0,0,.6)';
    c.shadowBlur = 14 * scale;
    c.shadowOffsetY = 8 * scale;
    c.fillStyle = '#000';
    c.beginPath();
    c.rect(-W, -H * 3, W * 3, H * 7);
    c.roundRect(0, 0, W, H, r);
    c.fill('evenodd');
    c.restore();
    c.lineWidth = 1;
    c.strokeStyle = FRAME;
    c.beginPath();
    c.roundRect(0.5, 0.5, W - 1, H - 1, r.map((v) => Math.max(0, v - 0.5)));
    c.stroke();
  };
}

/** the sculpted pictures of the bars drawn now (the slots' frames are the skill bar's own: `hotbarPanel.ts`) */
const sculpted = new SculptedPictures();

/** A side's metalwork made in its row `whole`, over its bar and its orb's glass: the orb's piece (its fan, its
 *  rings, the moulding run out of them as two rails, the drop under the lower), and the rails on along a bar `w`
 *  wide to the skill bar's frame (0: an orb alone, its piece a short neck to the frame). Absolute: it takes no room
 *  of the row's. The energy's rails run on by the chevron's width, over a dark plate: under the chevron with the
 *  bag open, under the last key's slot without. A neck's rails lie over a plate too, from its orb to the keys. */
function makeMetal(whole: Panel, side: 'L' | 'R', w: number): Panel {
  const life = side === 'L';
  const at = (x: number, y: number): [Length, Length, Length, Length] =>
    (life ? [y, 'auto', 'auto', x] : [y, x, 'auto', 'auto']);
  const piece: PieceName = `${w ? 'metal' : 'neck'}${side}`;
  const box = pieceSize(piece);
  const end = w ? ORB_ROOM + w : NECK_PIECE.w;
  // (a neck's plate starts under its orb's ring: the neck's piece is rails alone, and the ground showed between them)
  const plateFrom = w ? end : NECK_PIECE.cx + NECK_PLATE;
  const plateTo = end + (life ? 0 : TOGGLE.width);
  if (plateTo > plateFrom) {
    const inset = at(plateFrom, (ORB - BAR_TALL) / 2);
    new Panel(whole, { position: 'absolute', inset, width: plateTo - plateFrom, height: BAR_TALL }, { fill: PLATE });
  }
  const from = box.w - LAP;
  // (the bar's own end is under the keys' first frame already: `KEYS_OVER`)
  const length = end - from + (life ? 0 : TOGGLE.width);
  if (length > 0) {
    for (const upper of [true, false]) {
      const rows = upper ? RAILS.upper : RAILS.lower;
      const rail = new Panel(whole, { position: 'absolute', width: length });
      // (the rails are the bar piece's own, whichever piece stands at the orb)
      // (its start under the orb's piece; its far end runs under the first key's frame, or on under the chevron)
      const run = { length, start: life ? LAP : 0, end: life ? 0 : LAP, fromEnd: !life };
      sculpted.run(rail, `metal${side}`, life, rows, run, (y, h) => rail.style({ inset: at(from, y), height: h }));
    }
  }
  const metal = new Panel(whole, { position: 'absolute', inset: at(0, 0), width: box.w, height: box.h });
  sculpted.show(metal, piece);
  return metal;
}

/** A bar made in `parent`: the health (`life`) or the energy, at `fit`. */
function makeBar(parent: Panel, life: boolean, fit: BarFit, touch: boolean): DrawnBar {
  const { w, h, border: b, radius: r } = fit;
  // (touch's a pill, its ends round; the desktop's a glass tube with no edge of its own, its outer end under its orb
  // and its inner run into the skill bar's frame)
  const side = life ? 'L' : 'R';
  const outer = [r, r, r, r];
  const border: [number, number, number, number] = [b, b, b, b];
  const inner = { w: w - border[1] - border[3], h: h - border[0] - border[2] };
  const radii = outer.map((v) => Math.max(0, v - b));
  // (on the desktop a row: the orb's room on the outer side (the orb over the pill's end), the pill)
  const row = { position: 'relative', direction: 'row', alignItems: 'center', shrink: 0 } as const;
  const whole = touch ? parent : new Panel(parent, row);
  const orbsOnly = !touch && w < NARROW.pill;
  const orbRoom = (): void => {
    if (!touch) new Panel(whole, { width: orbsOnly ? NECK_PIECE.w : ORB_ROOM, height: ORB, shrink: 0 });
  };
  if (life) orbRoom();
  // (touch's black ring and the bar's drop shadow, laid out as if they weren't there)
  const ring = touch
    ? new Panel(whole, { border: 1, margin: -1 }, {
      border: '#000', radius: outer.map((v) => v + 1) as [number, number, number, number], shadow: DROP,
    })
    : new Panel(whole, {});
  const bar = new Panel(ring, { position: 'relative', width: w, height: h, border, overflow: 'hidden' }, touch
    ? { fill: WELL, border: FRAME_DARK, radius: outer as [number, number, number, number] }
    : {});
  const full = { position: 'absolute', width: inner.w, height: inner.h } as const;
  // (the health filled from the left, the energy from the right, so it drains left to right (from the owner: "lets
  // make energy drain to right, left to right"): each from its orb on the desktop, the orb draining with it; touch's
  // two pills, with no orbs, as main had them: the health from the right, the energy from the left)
  const fromLeft = touch ? !life : life;
  const edge: [Length, Length, Length, Length] = fromLeft ? [0, 'auto', 0, 0] : [0, 0, 0, 'auto'];
  const anchored = { inset: edge };
  const round = { radius: radii as [number, number, number, number] };
  const well = new Panel(bar, { ...full, inset: 0 }, round).picture(`well${side}${touch}${inner.w}x${inner.h}`,
    inner.w, inner.h, touch ? paintWell(inner.w, inner.h, radii) : paintTube(side, inner.w, inner.h, false));
  let lagClip: Panel | null = null;
  if (life) {
    lagClip = new Panel(bar, { position: 'absolute', ...anchored, height: inner.h, overflow: 'hidden' });
    new Panel(lagClip, { ...full, ...anchored }, { ...round, fill: LAG });
  }
  const fillClip = new Panel(bar, { position: 'absolute', ...anchored, height: inner.h, overflow: 'hidden' });
  const stops = life ? LIFE : ENERGY;
  const fill = new Panel(fillClip, { ...full, ...anchored }, round).picture('fill', inner.w, inner.h,
    touch ? paintFill(stops, inner.w, inner.h, 1) : paintTube(side, inner.w, inner.h, true));
  const glow = new Panel(fill, { position: 'absolute', inset: 0 }, { ...round, opacity: 0 }).picture('bright',
    inner.w, inner.h, touch ? paintFill(stops, inner.w, inner.h, 1.8) : paintTube(side, inner.w, inner.h, true, 1.8));
  // (the fill's open end lit, a meniscus of light where it stops, not a hard cut: on the desktop)
  let openEnd: Panel | null = null;
  if (!touch) {
    const atEnd = fromLeft ? [0, 0, 0, 'auto'] as const : [0, 'auto', 0, 0] as const;
    openEnd = new Panel(fillClip, { position: 'absolute', inset: [...atEnd], width: 2 }, {
      fill: alpha('#fff2dc', 0.75), shadow: { blur: 6, color: alpha(stops[0], 0.9) },
    });
  }
  // (touch: glass over the fill and the well alike, catching the light along its top; the desktop's tube has its own)
  if (touch) {
    new Panel(bar, { ...full, inset: 0 }).picture(`glossnull${inner.w}x${inner.h}`, inner.w, inner.h,
      paintGloss(inner.w, inner.h), true);
  }
  // (the number over its name, centred in what the orb leaves of the bar)
  // (what the orb's rings hide of the bar's start, along its middle: counted short, some of every fill showed past
  // them, and 5% of energy read as 8% of the bar)
  const tucked = touch ? 0 : BAR_TUCKED;
  let level: Panel | null = null;
  let surface: Panel | null = null;
  let glass: Panel | null = null;
  let metal: Panel | null = null;
  let value: Panel | null = null;
  if (orbsOnly) ring.show(false);
  const middle = new Panel(bar, {
    position: 'absolute', inset: 0, direction: 'column', alignItems: 'center', justify: 'center',
    padding: life ? [0, 0, 0, tucked] : [0, tucked, 0, 0],
  });
  const text = new Panel(middle, {});
  if (fit.label) {
    new Panel(middle, { margin: [-3, 0, 0, 0] }).say(life ? 'Health' : 'Energy', LABEL);
  }
  if (!touch) {
    if (!life) orbRoom();
    // (the orb's glass over the bar's start, then the metalwork over both: none taking room of the row's)
    const at = (left: number, top: number): [Length, Length, Length, Length] =>
      (life ? [top, 'auto', 'auto', left] : [top, left, 'auto', 'auto']);
    const orb = new Panel(whole, { position: 'absolute', inset: at(FAN_OUT, 0), width: ORB, height: ORB });
    const ball = ORB_SPHERE * 2;
    const layer = (panel: Panel, kind: 'empty' | 'liquid' | 'plain' | 'surface' | 'shine'): void => {
      const piece: PieceName = `${kind}${side}`;
      sculpted.show(panel, piece, false);
    };
    const sphere = (): Panel => new Panel(orb, { position: 'absolute', inset: ORB_FOOT, width: ball, height: ball });
    glass = sphere();
    layer(glass, 'empty');
    // (the liquid in a panel standing on the glass's foot, as tall as the value leaves it: `followBar`; its emblem
    // sunk in it, but in an orb that says its value)
    level = new Panel(orb, {
      position: 'absolute', inset: ['auto', ORB_FOOT, ORB_FOOT, ORB_FOOT], height: ball, overflow: 'hidden',
    });
    layer(new Panel(level, { position: 'absolute', inset: ['auto', 0, 0, 0], width: ball, height: ball }),
      orbsOnly ? 'plain' : 'liquid');
    // (the liquid's top, its picture stretched as wide as the glass is at that height: `followSurface`)
    surface = new Panel(orb, { position: 'absolute', inset: 0, width: 0, height: 0 });
    layer(surface, 'surface');
    layer(sphere(), 'shine');
    metal = makeMetal(whole, side, orbsOnly ? 0 : w);
    if (orbsOnly) {
      const centred = new Panel(orb, { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' });
      value = new Panel(centred, {});
    }
  }
  const eased = (time: number, curve: (t: number) => number): Eased => ({ from: 1, to: 1, at: 0, time, curve });
  const pageEl = document.querySelector(`#bottombar .bar.${life ? 'life' : 'energy'}`);
  return {
    life, side, inner, whole: touch ? ring : whole, ring, well, fillClip, fill, glow, lagClip, orbsOnly, value,
    edge: openEnd,
    tucked,
    level, surface, glass, metal, text, fit,
    filled: eased(FILL_TIME, (t) => t), lag: eased(LAG_TIME, easeOut),
    pageEl,
    fillEl: pageEl?.querySelector<HTMLElement>('.fill') ?? null,
    lagEl: pageEl?.querySelector<HTMLElement>('.lag') ?? null,
    txtEl: pageEl?.querySelector('.txt') ?? null,
  };
}

/** The chevron's arrow (`M3 9.5l7-6.5 7 6.5` in a box 20 by 12), up, or down with the book open, in `color`. */
function paintChevron(color: string, down: boolean) {
  return (c: CanvasRenderingContext2D, _scale: number): void => {
    c.save();
    if (down) {
      c.translate(CHEVRON.w, CHEVRON.h);
      c.rotate(Math.PI);
    }
    c.scale(CHEVRON.w / 20, CHEVRON.h / 12);
    c.strokeStyle = color;
    c.lineWidth = CHEVRON.line;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(3, 9.5);
    c.lineTo(10, 3);
    c.lineTo(17, 9.5);
    c.stroke();
    c.restore();
  };
}

/** The chevron made in `row`, standing for the page's `#bb-toggle` (shown with the bag open): over its `room` in the
 *  row after the keys, `right` from the row's right edge (the energy's side's width). Made after the energy's side
 *  and laid over its room, where the energy's rails run on under it: made in the row before it, their shadow fell
 *  across it. */
function makeToggle(row: Panel, room: Panel, right: number): Drawn['toggle'] {
  const page = document.getElementById('bb-toggle');
  const panel = new Panel(row, {
    position: 'absolute', inset: [(ORB - BAR_TALL) / 2, right, 'auto', 'auto'],
    width: TOGGLE.width, height: BAR_TALL, alignItems: 'center', justify: 'center',
    padding: [0, 0, 0, TOGGLE.lapped],
  });
  // (between the rails: brighter under the mouse, and the glow that beckons)
  const between: PanelStyle = { position: 'absolute', inset: [3, 0, 3, TOGGLE.lapped] };
  const lit = new Panel(panel, between, { fill: TOGGLE_HOVER, opacity: 0 });
  const glow = new Panel(panel, between, {
    border: alpha(HIGHLIGHT, 0.5), shadow: { blur: 12, color: alpha(HIGHLIGHT, 0.75) }, opacity: 0,
  });
  const arrow = new Panel(panel, { width: CHEVRON.w, height: CHEVRON.h });
  if (page instanceof HTMLButtonElement) {
    const shows = (state: PressState): void => {
      lit.look({ opacity: state === 'none' ? 0 : 1 });
    };
    pressable({ panel, mirror: page, shows });
  }
  panel.show(false);
  room.show(false);
  return { panel, glow, arrow, room, right };
}

/** the light on the chevron's metal under the mouse (`filter: brightness(1.3)`) */
const TOGGLE_HOVER = 'rgba(255, 226, 180, .09)';

/** The bottom bar made for the desktop or for touch, standing for the page's `#bottombar`; on the desktop its bars
 *  `w` wide (narrowed with the bag open). */
function make(touch: boolean, w = DESKTOP.w): Drawn {
  const scaled: Scaled = touch ? 'touch' : 'hud';
  const fit = touch ? { ...TOUCH, w: touchBarWidth() } : { ...DESKTOP, w };
  const root = new Panel(null, touch
    ? { position: 'absolute', direction: 'column', alignItems: 'stretch', gap: 4 }
    : { position: 'absolute', inset: ['auto', 0, BAR_FOOT, 0], direction: 'row', justify: 'center' }, {}, scaled);
  const row = touch ? root : new Panel(root, { position: 'relative', direction: 'row', alignItems: 'center' });
  const life = makeBar(row, true, fit, touch);
  // (the skill bar's room in the row, as tall as it: it's laid over the row, drawn after both bars as the page's
  // z-index drew it over them)
  const spacer = touch ? null : new Panel(row, { height: HOTBAR_HEIGHT });
  // (on touch the page's empty skill book's box stands between the bars, `.bb-above { display: contents }`: a second
  // gap of the column's between them, 5 px of the touch HUD where the kit's stood closer)
  if (touch) new Panel(row, { height: 0 });
  // (the chevron's room after the keys; the chevron itself is made over it, after the energy's side)
  const toggleRoom = touch ? null : new Panel(row, { width: TOGGLE.width, height: 1, shrink: 0 });
  const energy = makeBar(row, false, fit, touch);
  const energyWide = energy.orbsOnly ? NECK_PIECE.w : ORB_ROOM + fit.w;
  const toggle = toggleRoom ? makeToggle(row, toggleRoom, energyWide) : null;
  let hotbar: Hotbar | null = null;
  let over: Panel | null = null;
  if (!touch) {
    over = new Panel(row, { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' });
    hotbar = makeHotbar(over);
  }
  const frenzyAt = touch ? root : new Panel(row, {
    position: 'absolute', inset: ['auto', 0, '100%', 0], margin: [0, 0, 6, 0], justify: 'center',
  });
  const frenzy = new Panel(frenzyAt, touch ? { alignSelf: 'start' } : {});
  const frenzyArt = new Panel(frenzy, { position: 'absolute', inset: -FRENZY_BLEED });
  const page = document.getElementById('bottombar');
  if (page) standIn(page, row);
  for (const [bar, cls] of [[life, 'life'], [energy, 'energy']] as const) {
    const element = document.querySelector(`#bottombar .bar.${cls}`);
    if (element) standIn(element, bar.ring);
  }
  const pips = document.getElementById('frenzy');
  if (pips) standIn(pips, frenzy);
  const chevron = document.getElementById('bb-toggle');
  if (chevron && toggle) standIn(chevron, toggle.panel);
  return { touch, root, life, energy, hotbar, spacer, glassOff: 0, toggle, row, frenzyAt, frenzy, frenzyArt, over };
}

/** Whether the bottom bar is the bag's key bar now (`#hud.bag`: the bag open on a desktop). */
const inBag = (): boolean => !!document.getElementById('hud')?.classList.contains('bag');

/** A desktop bar's width now (px of the HUD): half the row the keys leave in the window, 300 at most, or with the
 *  bag open its room's half less 300. Under `NARROW.bare` the bars aren't drawn (`follow`). */
function barWidth(bag: boolean, room: number): number {
  const scale = uiScales.hud || 1;
  if (bag) return Math.round(Math.min(BAG_BAR.most, room / scale / 2 - BAG_BAR.less - ORB_ROOM));
  // (the page's keys as they stand now: read off the drawn tray, a change of the keys (the yard's practice) remade the
  // bars once as the tray followed and again the frame after, 10 ms each with the CPU 4 times slower)
  const page = document.getElementById('hotbar');
  const keys = page ? pageHotbarWidth(page) - KEYS_OVER * 2 : 2 * BAG_BAR.less;
  const avail = (innerWidth - 2 * NARROW.edge) / scale;
  return Math.floor(Math.min(DESKTOP.w, (avail - keys) / 2 - ORB_ROOM));
}

/** The chevron brought up to the page's: shown with the bag open, its arrow down with the book open, its glow
 *  beckoning while the book is shut. */
function followToggle(toggle: NonNullable<Drawn['toggle']>, bag: boolean, bare: boolean): void {
  toggle.panel.show(bag);
  toggle.room.show(bag);
  // (with the bars left out of the row its room is the row's end)
  toggle.panel.style({ inset: [(ORB - BAR_TALL) / 2, bare ? 0 : toggle.right, 'auto', 'auto'] });
  if (!bag) return;
  const open = !!document.getElementById('hud')?.classList.contains('book-open');
  const color = accent();
  toggle.arrow.picture(`chevron${color}${open ? 'down' : 'up'}`, CHEVRON.w, CHEVRON.h, paintChevron(color, open));
  const phase = (now() / BECKON.period) % 2;
  const swing = keyframed([[0, 0], [1, 1]], phase < 1 ? phase : 2 - phase, ease);
  const beckon = reducedMotion() ? BECKON.still : BECKON.least + (1 - BECKON.least) * swing;
  toggle.glow.look({ opacity: open ? 0 : beckon });
}

const boundSlots = new WeakSet<Panel>();

/** A slot of the key bar shown as the book binds it: picked, dragged over, or ringed while a drag is under way. */
let hasBoundSlots = false;

function followBinding(bar: Hotbar, bag: boolean): void {
  if (!bag && !hasBoundSlots) return;
  const bc = document.body.classList;
  const dragging = bag && (bc.contains('lo-drag-book') || bc.contains('lo-drag-slot'));
  let any = false;
  for (const slot of bar.slots) {
    const looks = slot.page.classList;
    const lit = bag && (looks.contains('picking') || looks.contains('over'));
    const mark = lit ? PICKED : dragging ? DROPPABLE : null;
    if (mark) {
      boundSlots.add(slot.root);
      any = true;
      slot.root.look({ border: mark.border, shadow: mark.shadow });
    } else if (boundSlots.has(slot.root)) {
      boundSlots.delete(slot.root);
      slot.root.look({ border: '#000', shadow: undefined });
    }
  }
  hasBoundSlots = any;
}

/** The key bar's slots and chevron as the pointer finds them with the bag open (`kit/forward.ts`): the page's
 *  element under a point, told the pointer's events as the page's own slots were (none in a run or practice: there a
 *  slot shows its tip alone, its press the world's). */
const BAG_KEYS = {
  elementAt(x: number, y: number): Element | null {
    if (!drawn?.hotbar || drawn.touch || !inBag() || !drawn.root.seen) return null;
    for (const slot of drawn.hotbar.slots) {
      const box = slot.root.rect();
      if (box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h) return slot.page;
    }
    return null;
  },
  hovers(): void {
    // (a slot shows no hover of its own: its tip is the mouse's over it)
  },
};

/** The touch bars' width (px: `--touch-bar`). */
function touchBarWidth(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--touch-bar')) || TOUCH.w;
}

/** A share of a width the page wrote (`"62.5%"`), 0 to 1. */
function shareOf(element: HTMLElement | null): number {
  const share = parseFloat(element?.style.width ?? '');
  return Number.isFinite(share) ? Math.max(0, Math.min(1, share / 100)) : 1;
}

/** A fill's width for a `share` of the bar (px, to the half): of what its orb leaves of the well, from the orb's
 *  edge (none at all when empty), so a little health still shows past the orb. */
function drawnWidth(bar: DrawnBar, share: number): number {
  const shown = share > 0 ? bar.tucked + (bar.inner.w - bar.tucked) * share : 0;
  return Math.round(shown * 2) * 0.5;
}

/** The liquid's top in a bar's orb with the liquid `level` high (px): seen from a little above, an ellipse as wide
 *  as the glass is at that height (its picture stretched over it: nothing painted as the value moves), its middle
 *  on the level, where the liquid's own picture is cut: its near half lies over the liquid, its far half over the
 *  empty glass behind. None in an empty or a full orb. A flat strip of light there was a line laid on the glass
 *  (from the owner: "the level is lame, right ?"). */
function followSurface(bar: DrawnBar, level: number): void {
  if (!bar.surface) return;
  const ball = ORB_SPHERE * 2;
  const shows = level > 0 && level < ball;
  const chord = shows ? 2 * Math.sqrt(Math.max(0, ORB_SPHERE ** 2 - (ORB_SPHERE - level) ** 2)) : 0;
  // (never past the glass's foot or its top)
  const thick = Math.min(chord * SURFACE_TILT, level * 2, (ball - level) * 2);
  bar.surface.style({
    inset: [ORB_FOOT + ball - level - thick / 2, 'auto', 'auto', ORB / 2 - chord / 2],
    width: chord,
    height: shows ? thick : 0,
  });
}

/** A bar brought up to the page's: its fill's and its damage's widths, its words, low health's pulse. */
function followBar(bar: DrawnBar): void {
  const page = bar.pageEl;
  if (!page) return;
  easeTo(bar.filled, shareOf(bar.fillEl));
  const filled = easedNow(bar.filled);
  bar.fillClip.style({ width: drawnWidth(bar, filled) });
  bar.edge?.look({ opacity: filled > 0.995 ? 0 : 1 });
  const level = Math.round(ORB_SPHERE * 2 * filled * 2) * 0.5;
  bar.level?.style({ height: level });
  followSurface(bar, level);
  if (bar.lagClip) {
    easeTo(bar.lag, shareOf(bar.lagEl), LAG_WAIT);
    bar.lagClip.style({ width: drawnWidth(bar, easedNow(bar.lag)) });
  }
  const words = bar.txtEl?.textContent ?? '';
  if (bar.value) bar.value.say(words.split('/')[0].trim(), ORB_VALUE);
  else bar.text.say(words, bar.fit.text);
  // (`lowpulse`: its brightness to 1.8 and back, each way eased, as the page's alternating animation)
  const low = page.classList.contains('low');
  if (low) {
    const phase = (now() / PULSE) % 2;
    const pulse = keyframed([[0, 0], [1, 1]], phase < 1 ? phase : 2 - phase, ease);
    bar.glow.look({ opacity: pulse });
  } else {
    bar.glow.look({ opacity: 0 });
  }
}

/** The Frenzy brought up to the page's `#frenzy`: painted again as its stacks change. Its box is the pips' own (where
 *  the lab reads it, `#frenzy` drawn here), its picture reaching past it by its ring and glow in a panel over it:
 *  the box with the bleed read 7.7 px into the book over the bar. */
function followFrenzy(panel: Panel, art: Panel, page: HTMLElement | null): void {
  const f = page ? frenzyOf(page) : null;
  panel.show(!!f?.shown);
  if (!f?.shown) return;
  const { w, h } = frenzySize(f);
  const bleed = FRENZY_BLEED;
  panel.style({ width: w, height: h });
  art.picture(frenzyKey(f), w + bleed * 2, h + bleed * 2, (c, scale) => paintFrenzy(c, f, scale), true);
}

/** Whether the page shows its bottom bar now (the run's, the lobby's practice: not the lobby's, nor watching). */
function pageShows(page: HTMLElement): boolean {
  return shownOnPage(page);
}

/** whether the bar was shown as last followed */
let wasShown = false;
/** the window the bag's room was last read for (its size and the lobby's scale; none with the bag shut), and how
 *  many frames more its panel's box is the window before's */
let roomFor = '';
let roomStaleFor = 0;
/** the bag's panel as last read with its layout settled: its width (css px) and the lobby's scale then */
const panelRead = { width: 0, ui: 0 };
/** the frames after a change of the window or the bag in which the panel's box is still as laid out before it */
const ROOM_SETTLES = 3;

/** The room the bag's panel leaves the bar (css px): the panel's box as last laid out (the next note). In the
 *  frames after the window's size, the lobby's scale or the bag changes, that box is the window before's, so the
 *  room is the panel's last settled width at the scale it has now (its width is so many px of the lobby's layout):
 *  made for the old box's room, the bar was drawn a frame 15 px narrower and made again, 44% of its pixels
 *  elsewhere, on every change to full screen and back with the bag open and where a visit's first key was I
 *  (`lab barshow`; its canary reads the stale box, `BAR_ORNAMENTS.roomStale`). */
function roomNow(): number {
  const ui = uiScales.ui || 1;
  const now = `${innerWidth}x${innerHeight}@${ui}`;
  if (now !== roomFor) roomStaleFor = ROOM_SETTLES;
  roomFor = now;
  const read = holdLayout(bagRoom);
  if (roomStaleFor > 0) {
    roomStaleFor--;
    const known = panelRead.width > 0 && !BAR_ORNAMENTS.roomStale;
    return known ? innerWidth - panelRead.width * ui / panelRead.ui : read;
  }
  if (read < innerWidth) {
    panelRead.width = innerWidth - read;
    panelRead.ui = ui;
  }
  return read;
}

/** The bottom bar brought up to the page's each frame: made for the desktop or touch, shown as it is. */
function follow(): void {
  const page = cachedId('bottombar');
  if (!page) return;
  const touch = input.touchMode;
  piecesAhead(touch);
  const shows = pageShows(page);
  // (a bar shown anew paints all its pictures in this frame: out of sight they gave their places in the atlas
  // back, and painted a few a frame the bar stood in pieces as it came)
  if (shows && !wasShown) paintWhole();
  wasShown = shows;
  if (!drawn && !shows) return;
  const bag = !touch && inBag();
  // (boxes read as last laid out, like `minimapColumn.ts`: calling `rect()` / `bagRoom()` without `holdLayout` after
  // `Sheet(menu)` mutated panels triggered a full synchronous Rust Taffy layout in the middle of `beginFrame()`)
  if (!bag) roomFor = '';
  const room = bag ? roomNow() : 0;
  const wanted = touch ? touchBarWidth() : barWidth(bag, room);
  // (a bar too narrow to draw is made at the least and left out of the row: the keys keep the middle)
  const bare = !touch && wanted < NARROW.bare;
  const width = bare ? NARROW.bare : wanted;
  if (drawn && (drawn.touch !== touch || drawn.life.fit.w !== width)) {
    drawn.root.remove();
    drawn = null;
    sculpted.clear();
  }
  drawn ??= make(touch, width);
  const d = drawn;
  d.root.show(shows && !BAR_ORNAMENTS.hidden);
  if (!shows) {
    barTopIs(null);
    return;
  }
  if (d.touch) {
    // (beside the top left buttons, 10 px in and 54 px a button there, 12 px down: css px, the bar's own scale aside)
    const k = uiScales.touch || 1;
    d.root.style({ inset: [12 / k, 'auto', 'auto', 10 / k + 54] });
  } else {
    // (with the bag open, in the middle of the room its panel leaves at the window's left)
    const right = bag ? (innerWidth - room) / (uiScales.hud || 1) : 0;
    d.root.style({ inset: ['auto', right, BAR_FOOT, 0] });
  }
  sculpted.follow();
  followBar(d.life);
  followBar(d.energy);
  d.life.whole.show(!bare);
  d.energy.whole.show(!bare);
  const bar = cachedId('hotbar');
  if (d.hotbar && d.spacer && bar) {
    followHotbar(d.hotbar, bar);
    groundsShown(d.hotbar, !BAR_ORNAMENTS.slotsBare);
    followBinding(d.hotbar, bag);
    d.spacer.style({ width: hotbarWidth(d.hotbar) - KEYS_OVER * 2 });
    plantGlass(d);
  }
  if (d.toggle) followToggle(d.toggle, bag, bare);
  // (the keys centred over their own room: the chevron after them takes its width less its overlap from the row)
  d.over?.style({ inset: [0, bag ? TOGGLE.width : 0, 0, 0] });
  const rowY = d.touch ? null : holdLayout(() => d.row.rect()?.y ?? null);
  barTopIs(rowY);
  // (over the book with it open over the bar: main's `.bb-above` stacks the pips over it)
  const book = bag ? holdLayout(bagBookHeight) : 0;
  if (!d.touch) d.frenzyAt.style({ margin: [0, 0, 6 + (book > 0 ? book + 6 : 0), 0] });
  followFrenzy(d.frenzy, d.frenzyArt, cachedId('frenzy'));
}

/** How far each bar's fill is drawn now, a share of its well (the lab holds them to the page's), if it's drawn. */
export function drawnShares(): { life: number; energy: number } | null {
  if (!drawn?.root.seen) return null;
  const share = (bar: DrawnBar): number => {
    // (an orb alone: how high its liquid stands in its sphere)
    if (bar.orbsOnly) {
      const level = bar.level?.rect();
      const orb = bar.level?.parent?.rect();
      if (!level || !orb) return 0;
      const scale = orb.w / ORB;
      return level.h / scale / (ORB_SPHERE * 2);
    }
    const fill = bar.fillClip.rect();
    const whole = bar.well.rect();
    if (!fill || !whole) return 0;
    // (of what the orb leaves: `drawnWidth`)
    const tucked = bar.tucked * (whole.w / bar.inner.w);
    return fill.w > 0 ? (fill.w - tucked) / (whole.w - tucked) : 0;
  };
  return { life: share(drawn.life), energy: share(drawn.energy) };
}

/** An ornament and the middle it stands on, both as laid out (css px along `axis`): what the lab's check reads
 *  (`lab ui --states skillBar`). */
export interface Centred { what: string; axis: 'x' | 'y'; at: number; middle: number }

/** The canary's hold: how far off its ring's middle the health's glass is planted (px). */
export const BAR_ORNAMENTS = { glassOff: 0, slotsBare: false, hidden: false, roomStale: false };

/** The skill bar's slots, and how many have no ground under their face (the lab's check; none where there's no
 *  skill bar drawn: touch). */
export function barSlotsOnGround(): { slots: number; bare: number } | null {
  return drawn?.hotbar ? slotsOnGround(drawn.hotbar) : null;
}

/** The health's glass laid where the canary plants it, as the plant changes (a bar made again starts unplanted). */
function plantGlass(d: Drawn): void {
  if (d.glassOff === BAR_ORNAMENTS.glassOff) return;
  d.glassOff = BAR_ORNAMENTS.glassOff;
  d.life.glass?.style({ inset: [ORB_FOOT, 'auto', 'auto', ORB_FOOT + d.glassOff] });
}

/** Where a bar's glass is laid, and the middle of its metalwork's ring. */
function orbCentred(bar: DrawnBar): Centred[] {
  const glass = bar.glass?.rect();
  const metal = bar.metal?.rect();
  if (!glass || !metal) return [];
  const scale = uiScales.hud;
  const whose = bar.life ? "the health's" : "the energy's";
  // (the ring's middle from its piece's outer end: the left of the health's, the right of the energy's mirrored one)
  const across = bar.life ? metal.x + ORB_PIECE.cx * scale : metal.x + metal.w - ORB_PIECE.cx * scale;
  return [
    { what: `${whose} glass`, axis: 'x', at: glass.x + glass.w / 2, middle: across },
    { what: `${whose} glass`, axis: 'y', at: glass.y + glass.h / 2, middle: metal.y + ORB_PIECE.cy * scale },
  ];
}

/** Every ornament of the bar that stands on a middle, as laid out now: the orbs' glass in their rings (the lab's
 *  check; their forms' own middles are unit-tested, `tools/lab/test/barOrnaments.test.mjs`). */
export function barOrnaments(): Centred[] {
  if (!drawn) return [];
  return [...orbCentred(drawn.life), ...orbCentred(drawn.energy)];
}

/** The bottom bar drawn by the engine from now on, the page's kept out of sight. */
export function drawBottomBar(): void {
  document.getElementById('bottombar')?.classList.toggle('kit-mirror', true);
  onFrame(follow);
  // (a mouse's screen will show the orbs: their pieces made ahead, as the game loads)
  if (matchMedia('(pointer: fine)').matches) piecesAhead(false);
  forwards(BAG_KEYS);
  drawBagBook();
}
