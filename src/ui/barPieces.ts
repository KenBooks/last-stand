// The bottom bar's sculpted pictures, a piece at a time: each orb's metalwork (`barSculpt.ts`) and the skill tray's
// (`traySculpt.ts`) lit, and each orb's glass in three layers (`sculpt/glass.ts`), made at the screen's own pixels.
// Sizes here are px of the HUD, a px of the sculpted art being `SCULPT` of one. No DOM: a worker makes them for the
// game (`barSculpt.worker.ts`) and `npm run bar-art` in Node (`tools/barart`).
import { EMBLEM, METAL, ORB_FORM, sculptLifeEmblem, sculptOrb, sculptTideEmblem } from './barSculpt.ts';
import {
  BLOOD, TIDE, emptySphere, liquidSphere, liquidSurface, sphereShine, type GlassHue,
} from './sculpt/glass.ts';
import {
  CRIMSON, CRIMSON_GROUND, GOLD, IRON, JEWEL, SUNK, TEAL, TEAL_GROUND, lit, shrunk, type Look,
} from './sculpt/light.ts';
import { mirrored, type Relief } from './sculpt/relief.ts';
import { sculptSlotFrame, sculptTrayCrest, sculptTrayEnd, sculptTrayJewel } from './traySculpt.ts';

/** px of the HUD to a px of the sculpted art */
export const SCULPT = 0.9;
/** samples a pixel of a picture, each way */
const FINE = 2;

/** an orb's box (px of the HUD), its glass's radius and the glass's foot over the box's */
export const ORB = 104;
export const ORB_SPHERE = ORB_FORM.glass * SCULPT;
export const ORB_FOOT = ORB / 2 - ORB_SPHERE;
/** how tall the liquid's top shows in an orb, of how wide it is there: seen from a little above */
export const SURFACE_TILT = 0.2;
/** how far an orb's fan of leaves reaches past its box */
export const FAN_OUT = 26;
/** how far an orb's piece reaches under its box: the fan's lowest leaves and their shadow */
const FAN_UNDER = 16;
/** An orb's piece with a bar beside it: its box, the orb's middle (`cx` from its outer end, the health's left;
 *  `cy` from its top). Past the orb its rails run straight to the piece's end, the drop under the lower one whole
 *  inside it. */
export const ORB_PIECE = { w: 200, h: ORB + FAN_UNDER, cx: FAN_OUT + ORB / 2, cy: ORB / 2 };
/** An orb's piece alone (a narrow window's: no bar, no drop): a short neck of its rails to the skill bar's frame. */
export const NECK_PIECE = { w: FAN_OUT + ORB, h: ORB + FAN_UNDER, cx: FAN_OUT + ORB / 2, cy: ORB / 2 };
/** The rails' rows in an orb's piece, from its top: the upper with its shadow on the glass under it, the lower with
 *  its shadow on the ground. A bar's rails are these rows of the piece's last column, drawn along it. */
export const RAILS = { upper: { y: 16, h: 20 }, lower: { y: 70, h: 26 } };
/** a bar's glass between its rails (its edges a px under the iron) */
export const BAR_TALL = 48;
/** how much of a bar's start its orb's iron hides, along its middle: the iron reaches a px past the moulding's
 *  middle line (46.7 px from the orb's middle), and the bar starts 16 px from that middle (`ORB_OVERLAP` in
 *  `bottomBar.ts`). Counted as 34, a bar's words stood 1.5 px off the middle of what shows of it. */
export const BAR_TUCKED = 31;
/** An end of the tray's frame: its box, how far it reaches out past the tray's box (its side's seat on the ground,
 *  over the ends of the bar's rails) and up past the bar's row (not at all: on the row's top, its pixel rows are the
 *  orbs' pieces'); the tray is as tall as the row (`ORB`). */
export const TRAY_END = { w: 28, h: 110, out: 6, up: 0 };
/** The frame's rows in an end's piece, from its top: along the tray's top with its shadow on the plate, and along
 *  its foot with its shadow on the ground. The frame between the ends is these rows of an end's last column. */
export const TRAY_RUNS = { upper: { y: 0, h: 12 }, lower: { y: 93, h: 17 } };
/** a slot's frame (square), and the tray's two ornaments: each one's box, and where in it the point it's set by lies
 *  (the crest's on the top moulding's middle line, the jewel's on the foot's) */
export const SLOT_FRAME = 76;
export const TRAY_CREST = { w: 64, h: 18, x: 32, y: 9 };
export const TRAY_JEWEL = { w: 18, h: 22, x: 9, y: 9 };
/** how far the frame's moulding's middle line lies inside the tray's box */
export const TRAY_INSET = 4;

/** A side of the bar: the health's (its orb at the left) or the energy's (mirrored). */
export type Side = 'L' | 'R';
/** A piece with a side: an orb's metalwork with a bar beside it or alone, its glass's layers (empty, its liquid
 *  with the emblem sunk in it, its liquid plain, the liquid's top, what lies on the glass), and the tray's end on
 *  that side. */
export type SidedKind = 'metal' | 'neck' | 'empty' | 'liquid' | 'plain' | 'surface' | 'shine' | 'tray';
/** A piece's name: a sided one's kind and side, a slot's frame, the tray's crest or its jewel. */
export type PieceName = `${SidedKind}${Side}` | 'slot' | 'crest' | 'jewel';

/** A piece made: its pixels (red, green, blue, alpha; not multiplied), `w` by `h`. */
export interface Piece {
  w: number;
  h: number;
  pixels: Uint8ClampedArray;
}

/** A box, px of the HUD. */
interface Size { w: number; h: number }
/** How a metal piece's forms are sculpted: its box in px of the art, at `k` samples a px. */
type Forms = (w: number, h: number, k: number) => Relief;

const METAL_LOOKS: Readonly<Record<number, Look>> = {
  [METAL.gold]: GOLD, [METAL.iron]: IRON, [METAL.jewel]: JEWEL,
};

/** `forms` lit as a picture `box` px of the HUD at `ratio` pixels a px, mirrored for the energy's side. */
function metal(box: Size, ratio: number, side: Side, forms: Forms): Piece {
  const w = Math.ceil(box.w * ratio);
  const h = Math.ceil(box.h * ratio);
  const k = ratio * SCULPT * FINE;
  // (a relief of exactly the picture's samples: its size in px of the art, a hair under)
  const sculpted = forms((w * FINE - 0.5) / k, (h * FINE - 0.5) / k, k);
  const turned = side === 'L' ? sculpted : mirrored(sculpted);
  return { w, h, pixels: shrunk(lit(turned, METAL_LOOKS), turned.w, turned.h, FINE) };
}

/** An orb's metalwork in `box`, for `side`; `bare`, with no drop. */
function orb(box: typeof ORB_PIECE, ratio: number, side: Side, bare: boolean): Piece {
  const cx = box.cx / SCULPT;
  return metal(box, ratio, side, (w, h, k) => sculptOrb(w, h, k, cx, box.cy / SCULPT, w - cx + 4, bare));
}

/** The top of a side's liquid at its widest, `ratio` pixels a px of the HUD. */
function surface(ratio: number, side: Side): Piece {
  const w = Math.ceil(ORB_SPHERE * 2 * ratio);
  const h = Math.ceil(ORB_SPHERE * 2 * SURFACE_TILT * ratio);
  const pixels = liquidSurface(w * FINE, h * FINE, side === 'L' ? BLOOD : TIDE);
  return { w, h, pixels: shrunk(pixels, w * FINE, h * FINE, FINE) };
}

/** A layer of an orb's glass, `ratio` pixels a px of the HUD. */
function glass(kind: SidedKind, ratio: number, side: Side): Piece {
  if (kind === 'surface') return surface(ratio, side);
  const across = Math.ceil(ORB_SPHERE * 2 * ratio);
  const size = across * FINE;
  const hue: GlassHue = side === 'L' ? BLOOD : TIDE;
  let pixels: Uint8ClampedArray;
  if (kind === 'empty') pixels = emptySphere(size, hue);
  else if (kind === 'shine') pixels = sphereShine(size, hue);
  else if (kind === 'plain') pixels = liquidSphere(size, hue);
  else pixels = liquidSphere(size, hue, emblem(size, side));
  return { w: across, h: across, pixels: shrunk(pixels, size, size, FINE) };
}

/** A side's emblem lit in its liquid's hue, `size` samples across: the health's drop and flame, the energy's bolt. */
function emblem(size: number, side: Side): Uint8ClampedArray {
  const k = size / (ORB_FORM.glass * 2);
  if (side === 'L') {
    return lit(sculptLifeEmblem(k), { [EMBLEM.ground]: CRIMSON_GROUND, [EMBLEM.raised]: CRIMSON }, SUNK);
  }
  return lit(sculptTideEmblem(k), { [EMBLEM.ground]: TEAL_GROUND, [EMBLEM.raised]: TEAL }, SUNK);
}

/** An end of the tray's frame, for `side`. */
function trayEnd(ratio: number, side: Side): Piece {
  const { out, up } = TRAY_END;
  return metal(TRAY_END, ratio, side, (w, h, k) => sculptTrayEnd(w, h, k, out / SCULPT, up / SCULPT, ORB / SCULPT));
}

/** What a piece that isn't a sided one is: its box and its forms. */
const LONE: Record<'slot' | 'crest' | 'jewel', { box: Size; forms: Forms }> = {
  slot: { box: { w: SLOT_FRAME, h: SLOT_FRAME }, forms: (w, _h, k) => sculptSlotFrame(w, k) },
  crest: {
    box: TRAY_CREST,
    forms: (w, h, k) => sculptTrayCrest(w, h, k, TRAY_CREST.x / SCULPT, TRAY_CREST.y / SCULPT),
  },
  jewel: {
    box: TRAY_JEWEL,
    forms: (w, h, k) => sculptTrayJewel(w, h, k, TRAY_JEWEL.x / SCULPT, TRAY_JEWEL.y / SCULPT),
  },
};

/** A sided piece's kind and side, or null for a lone one. */
function sided(name: PieceName): { kind: SidedKind; side: Side } | null {
  if (name in LONE) return null;
  return { kind: name.slice(0, -1) as SidedKind, side: name.slice(-1) as Side };
}

/** A piece's box (px of the HUD). */
export function pieceSize(name: PieceName): Size {
  const part = sided(name);
  if (!part) return LONE[name as keyof typeof LONE].box;
  if (part.kind === 'metal') return ORB_PIECE;
  if (part.kind === 'neck') return NECK_PIECE;
  if (part.kind === 'tray') return TRAY_END;
  if (part.kind === 'surface') return { w: ORB_SPHERE * 2, h: ORB_SPHERE * 2 * SURFACE_TILT };
  return { w: ORB_SPHERE * 2, h: ORB_SPHERE * 2 };
}

/** The piece `name` made at `ratio` pixels a px of the HUD. */
export function sculptPiece(name: PieceName, ratio: number): Piece {
  const part = sided(name);
  if (!part) {
    const lone = LONE[name as keyof typeof LONE];
    return metal(lone.box, ratio, 'L', lone.forms);
  }
  if (part.kind === 'metal') return orb(ORB_PIECE, ratio, part.side, false);
  if (part.kind === 'neck') return orb(NECK_PIECE, ratio, part.side, true);
  if (part.kind === 'tray') return trayEnd(ratio, part.side);
  return glass(part.kind, ratio, part.side);
}
