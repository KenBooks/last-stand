// The bottom bar's orb and its frame, sculpted (`sculpt/`): one gold moulding that runs round the orb and on along
// the bar as its rails, a bead hugging the glass inside it, dark iron between them, a fan of creased leaves on a
// stem beyond the orb, a faceted jewel at the glass's foot and a drop under the bar's lower rail. Forms alone,
// in px of the art from the orb's middle; `sculpt/light.ts` lights them. The shapes and the emblem are our own.
import { disc, folded, plate, relief, ring, round, stamp, twinBead, type Relief } from './sculpt/relief.ts';
import { sweep, Trace } from './sculpt/sweep.ts';

/** the materials' keys in the relief */
export const METAL = { gold: 1, iron: 2, jewel: 3 } as const;

/** The orb's measures (px of the art): the glass's radius; the bead round it; the moulding outside that; the
 *  bar's glass (half its height) and the rail over and under it; the curve the moulding leaves the orb by. */
export const ORB_FORM = {
  glass: 40,
  bead: { radius: 42.3, half: 2.2, thick: 2.8 },
  moulding: { radius: 50.9, half: 4.2, thick: 4.2 },
  bar: 27,
  rail: 31.6,
  fillet: 26,
  /** where the drop under the lower rail hangs, from the orb's middle */
  drop: 84,
} as const;

const RAD = Math.PI / 180;

/** A point `radius` from (`cx`, `cy`) at `degrees` (0 right, 90 down). */
function polar(cx: number, cy: number, radius: number, degrees: number): [number, number] {
  return [cx + Math.cos(degrees * RAD) * radius, cy + Math.sin(degrees * RAD) * radius];
}

/** A dome `radius` round at (`x`, `y`), standing `thick` over `base`. */
export function dome(
  into: Relief, material: number, x: number, y: number, radius: number, base: number, thick: number,
): void {
  const box = { x0: x - radius - 1, y0: y - radius - 1, x1: x + radius + 1, y1: y + radius + 1 };
  stamp(into, box, material, (px, py, hit) => {
    const off = Math.hypot(px - x, py - y);
    hit.d = off - radius;
    hit.z = base + thick * Math.sqrt(Math.max(0, 1 - (off / radius) ** 2));
  });
}

/** Where the moulding's fillets stand: how far along the bar their middles are, how far off its middle line, and
 *  the angle round the orb (degrees) they meet it at. */
function fillets(): { across: number; off: number; meets: number; reach: number } {
  const { moulding, rail, fillet } = ORB_FORM;
  const reach = moulding.radius + fillet;
  const off = rail + fillet;
  const across = Math.sqrt(reach * reach - off * off);
  return { across, off, meets: Math.atan2(off, across) / RAD, reach };
}

/** The moulding's path: in along the upper rail, up its fillet, round the orb over its top and down its far
 *  side, and out along the lower rail to `run` from the orb's middle. */
function mouldingPath(cx: number, cy: number, run: number): Trace {
  const { moulding, rail, fillet } = ORB_FORM;
  const { across, off, meets } = fillets();
  const trace = new Trace();
  trace.to(cx + run, cy - rail);
  trace.to(cx + across, cy - rail);
  trace.arc(cx + across, cy - off, fillet, 90 * RAD, (180 - meets) * RAD);
  trace.arc(cx, cy, moulding.radius, -meets * RAD, (-360 + meets) * RAD);
  trace.arc(cx + across, cy + off, fillet, (180 + meets) * RAD, 270 * RAD);
  trace.to(cx + run, cy + rail);
  return trace;
}

/** The dark iron everything gold is set in: a ring under the orb's rings, a band under each rail, and the web
 *  between the orb, each fillet and its rail. The glass and the bar's own window are left open. */
function iron(into: Relief, cx: number, cy: number, run: number): void {
  const { moulding, rail, fillet, bar, glass } = ORB_FORM;
  const ringBox = { x0: cx - 60, y0: cy - 60, x1: cx + 60, y1: cy + 60 };
  stamp(into, ringBox, METAL.iron, (x, y, hit) => {
    const off = Math.hypot(x - cx, y - cy);
    hit.d = Math.max(glass - 0.5 - off, off - moulding.radius - 1);
    hit.z = 0.6;
  });
  const { across, off, reach } = fillets();
  const box = { x0: cx, y0: cy - off, x1: cx + run, y1: cy + off };
  stamp(into, box, METAL.iron, (x, y, hit) => {
    const side = Math.abs(y - cy);
    const inBand = Math.max(bar - 1.5 - side, side - rail);
    // (the web: outside the fillet's circle, inside the wedge from its middle between the rail and the orb)
    const px = x - cx - across;
    const ps = side - off;
    const wedge = (ps * across - px * off) / reach;
    const inWeb = Math.max(fillet - Math.hypot(px, ps), wedge, px, bar - 1.5 - side);
    // (never over the orb's own rings and glass)
    const outside = moulding.radius - Math.hypot(x - cx, y - cy);
    hit.d = Math.max(Math.min(inBand, inWeb), outside);
    hit.z = 0.6;
  });
}

/** A leaf from (`x0`, `y0`) to its tip (`x1`, `y1`): its spine bowed `bow` of its length to its left and curled
 *  `curl` of it back the other way at its tip, `wide` at its widest, lying `base` high and lifting toward its tip;
 *  `crease` (-1 to 1) is where across it the fold runs. */
export function leaf(
  into: Relief, material: number, x0: number, y0: number, x1: number, y1: number, bow: number, curl: number,
  wide: number, base: number, crease: number,
): void {
  const alongX = x1 - x0;
  const alongY = y1 - y0;
  const leftX = alongY;
  const leftY = -alongX;
  const spine = new Trace().to(x0, y0).curve(
    x0 + alongX * 0.3 + leftX * bow * 1.5, y0 + alongY * 0.3 + leftY * bow * 1.5,
    x0 + alongX * 0.78 + leftX * (bow * 0.6 + curl), y0 + alongY * 0.78 + leftY * (bow * 0.6 + curl),
    x1, y1,
  ).done();
  const shape = (t: number): number => Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, t)), 0.58));
  sweep(into, spine, {
    material,
    half: (t) => Math.max(0.01, wide * 0.5 * shape(t)),
    profile: folded(crease),
    base: (t) => base + 1.6 * t,
    thick: (t) => 1 + wide * 0.24 * shape(t),
  });
}

/** The fan's leaves: each one's foot and its tip as a distance from the orb's middle and degrees round it, its
 *  bow (to its left as it grows) and its tip's curl back, its width, how high it lies and where its fold runs.
 *  Three hug the moulding up round the orb, each overlapping the one outside it; two stand out beside them; two
 *  large ones sweep out and droop; two small ones tuck under the orb. From the owner, of a later round that grew
 *  them as small leaves on wandering stems: "I like this more than the latest one, more coherent". */
const LEAVES: readonly (readonly number[])[] = [
  [62, 181, 77, 214, 0.16, 0.1, 11, 2, 0.2],
  [59, 189, 68, 229, 0.19, 0.08, 10, 2.9, 0.2],
  [56.5, 198, 60.5, 241, 0.2, 0.04, 8.5, 3.8, 0.2],
  [66, 186, 86, 199, 0.1, -0.14, 9.5, 1.5, 0.15],
  [64, 179, 86, 181, -0.06, -0.16, 10, 1.2, -0.15],
  [59, 173, 93, 157, -0.2, 0.2, 15, 2.4, -0.25],
  [58, 161, 86, 137, -0.22, 0.2, 13.5, 3.1, -0.25],
  [57, 147, 75, 118, -0.24, 0.16, 10.5, 3.8, -0.2],
  [56, 133, 67, 104, -0.24, 0.12, 8, 4.4, -0.2],
];

/** where the fan's stem runs: along the moulding's left side, from under the orb up to its middle (degrees) */
const STEM = { radius: 56.8, from: 108, to: 204 };

/** The fan beyond the orb: its leaves, and the stem they grow from along the moulding's left side. */
function fan(into: Relief, cx: number, cy: number): void {
  for (const [fromR, fromA, tipR, tipA, bow, curl, wide, base, crease] of LEAVES) {
    const [x0, y0] = polar(cx, cy, fromR, fromA);
    const [x1, y1] = polar(cx, cy, tipR, tipA);
    leaf(into, METAL.gold, x0, y0, x1, y1, bow, curl, wide, base, crease);
  }
  const stem = new Trace().arc(cx, cy, STEM.radius, STEM.from * RAD, STEM.to * RAD).done();
  sweep(into, stem, {
    material: METAL.gold, half: (t) => 0.8 + 1.5 * Math.sin(Math.PI * t), profile: round, base: 4.6, thick: 2.3,
  });
}

/** A jewel at (`x`, `y`): a gold collar round a faceted lozenge, `size` times the orb's own. */
export function lozengeJewel(into: Relief, x: number, y: number, size: number): void {
  const lozenge = (wide: number, tall: number): number[] => [
    x, y - tall * size, x + wide * size, y, x, y + tall * 1.15 * size, x - wide * size, y,
  ];
  plate(into, METAL.gold, lozenge(8.6, 12.4), 2.2 * size, 4.5, 2.2);
  plate(into, METAL.jewel, lozenge(6, 9.4), 5.2 * size, 6.8, 4.4, 0.82);
}

/** The jewel at the glass's foot. */
function jewel(into: Relief, cx: number, cy: number): void {
  lozengeJewel(into, cx, cy + ORB_FORM.glass + 1.5, 1);
}

/** The drop under the lower rail: a shallow gold point hanging from it, its sides hollow curves, a bead along
 *  them and a stud where it hangs. */
function drop(into: Relief, cx: number, cy: number): void {
  const x = cx + ORB_FORM.drop;
  const top = cy + ORB_FORM.rail + 1;
  const outline: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = 1 - Math.abs(i / 12 - 1);
    outline.push(x + (i / 12 - 1) * 48, top + 11 * t * t * t + 2.4 * t);
  }
  plate(into, METAL.gold, outline, 3.2, 1, 3.2);
  const edge = new Trace();
  for (let i = 0; i < outline.length; i += 2) edge.to(outline[i], outline[i + 1]);
  sweep(into, edge.done(), {
    material: METAL.gold, half: (t) => 0.7 + 1.3 * Math.sin(Math.PI * t), profile: round, base: 2.6, thick: 2.2,
  });
  dome(into, METAL.jewel, x, top + 2.2, 2.3, 4, 2.2);
}

/** The orb's metalwork as a relief `w` by `h` px of the art at `k` samples a px, the orb's middle at (`cx`, `cy`),
 *  its rails run `run` px out from there; `bare`, with no drop under its lower rail (an orb with no bar beside it). */
export function sculptOrb(
  w: number, h: number, k: number, cx: number, cy: number, run: number, bare = false,
): Relief {
  const into = relief(w, h, k);
  const { bead, moulding } = ORB_FORM;
  iron(into, cx, cy, run);
  ring(into, METAL.gold, cx, cy, bead.radius, bead.half, round, 1.4, bead.thick);
  sweep(into, mouldingPath(cx, cy, run).done(), {
    material: METAL.gold, half: moulding.half, profile: twinBead(0.42), base: 1.2, thick: moulding.thick,
  });
  if (!bare) drop(into, cx, cy);
  fan(into, cx, cy);
  jewel(into, cx, cy);
  return into;
}

/** A drop's outline round (`cx`, `cy`): its point up, `tall` from its middle to its point and to its foot, `wide`
 *  across, as a path. */
function dropPath(cx: number, cy: number, wide: number, tall: number): Trace {
  const trace = new Trace();
  for (let i = 0; i <= 72; i++) {
    const turn = (i / 72) * Math.PI * 2;
    trace.to(cx + wide * Math.sin(turn) * Math.pow(Math.abs(Math.sin(turn / 2)), 1.4), cy - tall * Math.cos(turn));
  }
  return trace;
}

/** the emblem's materials: its dark ground and its raised lines */
export const EMBLEM = { ground: 1, raised: 2 } as const;

/** The health's emblem as a relief the size of the orb's glass, to be lit in the liquid's own hue and sunk in it:
 *  a drop, and in it a flame of three tongues over an ember. Our own. */
export function sculptLifeEmblem(k: number): Relief {
  const size = ORB_FORM.glass * 2;
  const into = relief(size, size, k);
  const mid = size / 2;
  const outline = dropPath(mid, mid + 2, 24, 29).done();
  const points: number[] = [];
  for (let i = 0; i < outline.xs.length; i += 3) points.push(outline.xs[i], outline.ys[i]);
  plate(into, EMBLEM.ground, points, 3, 0.2, 0.8);
  sweep(into, outline, { material: EMBLEM.raised, half: 1.7, profile: round, base: 0.8, thick: 1.8 });
  const foot = mid + 24;
  leaf(into, EMBLEM.raised, mid, foot, mid, mid - 19, 0.12, -0.22, 12, 1.4, 0.15);
  leaf(into, EMBLEM.raised, mid - 2.5, foot, mid - 12.5, mid - 1, 0.3, -0.3, 9, 1, 0.3);
  leaf(into, EMBLEM.raised, mid + 2.5, foot, mid + 12.5, mid - 1, -0.3, 0.3, 9, 1, -0.3);
  dome(into, EMBLEM.raised, mid, foot + 1.5, 3.4, 1.6, 2.2);
  return into;
}

/** the bolt's corners, in shares of its height from its middle */
const BOLT: readonly (readonly [number, number])[] = [
  [0.18, -1], [-0.48, 0.12], [-0.02, 0.12], [-0.2, 1], [0.5, -0.16], [0.04, -0.16],
];

/** The energy's emblem as a relief the size of the orb's glass, sunk in its liquid as the health's is: a ring, and
 *  in it a bolt. Our own. */
export function sculptTideEmblem(k: number): Relief {
  const size = ORB_FORM.glass * 2;
  const into = relief(size, size, k);
  const mid = size / 2;
  disc(into, EMBLEM.ground, mid, mid, 24, 0.6);
  ring(into, EMBLEM.raised, mid, mid, 24, 1.7, round, 0.8, 1.8);
  const points: number[] = [];
  for (const [x, y] of BOLT) points.push(mid + x * 19, mid + y * 19);
  plate(into, EMBLEM.raised, points, 2.6, 1, 2.6);
  return into;
}
