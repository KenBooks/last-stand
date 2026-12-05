// The bottom bar's orb and its frame, sculpted (`sculpt/`): one gold moulding that runs round the orb and on along
// the bar as its rails, a slim bead hugging the glass inside it, dark iron between them, foliage on stems beyond
// the orb, a faceted jewel set in the ring at the glass's foot and a drop under the bar's lower rail. Forms alone,
// in px of the art from the orb's middle; `sculpt/light.ts` lights them. The shapes and the emblem are our own.
import {
  folded, moulded, plate, polygonDistance, relief, ring, round, stamp, type Relief,
} from './sculpt/relief.ts';
import { sweep, Trace, type Path } from './sculpt/sweep.ts';

/** the materials' keys in the relief */
export const METAL = { gold: 1, iron: 2, jewel: 3 } as const;

/** The orb's measures (px of the art): the glass's radius; the bead round it; the moulding outside that; the
 *  bar's glass (half its height) and the rail over and under it; the curve the moulding leaves the orb by. */
export const ORB_FORM = {
  glass: 40,
  bead: { radius: 42, half: 1.9, thick: 2.6 },
  moulding: { radius: 50.6, half: 4.6, thick: 4.4 },
  bar: 27,
  rail: 32,
  fillet: 26,
  /** where the drop under the lower rail hangs, from the orb's middle */
  drop: 84,
} as const;

/** The moulding across, from its inner edge (the glass's and the bar's side) out: a low step, the broad bead, a
 *  channel left dark, a slim bead along its outer edge. */
const MOULDING = moulded([
  { from: -1, to: -0.66, high: 0.3, flat: true },
  { from: -0.72, to: 0.3, high: 1 },
  { from: 0.5, to: 1, high: 0.62 },
]);

const RAD = Math.PI / 180;

/** A point `radius` from (`cx`, `cy`) at `degrees` (0 right, 90 down). */
function polar(cx: number, cy: number, radius: number, degrees: number): [number, number] {
  return [cx + Math.cos(degrees * RAD) * radius, cy + Math.sin(degrees * RAD) * radius];
}

/** A dome `radius` round at (`x`, `y`), standing `thick` over `base`. */
function dome(into: Relief, material: number, x: number, y: number, radius: number, base: number, thick: number): void {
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
function mouldingPath(cx: number, cy: number, run: number): Path {
  const { moulding, rail, fillet } = ORB_FORM;
  const { across, off, meets } = fillets();
  const trace = new Trace();
  trace.to(cx + run, cy - rail);
  trace.to(cx + across, cy - rail);
  trace.arc(cx + across, cy - off, fillet, 90 * RAD, (180 - meets) * RAD);
  trace.arc(cx, cy, moulding.radius, -meets * RAD, (-360 + meets) * RAD);
  trace.arc(cx + across, cy + off, fillet, (180 + meets) * RAD, 270 * RAD);
  trace.to(cx + run, cy + rail);
  return trace.done();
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
 *  `crease` (-1 to 1) is where across it the fold runs, a raised rib along it. */
function leaf(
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
  const faces = folded(crease);
  const rib = (v: number): number => 0.22 * Math.exp(-((v - crease) * (v - crease)) / 0.02);
  sweep(into, spine, {
    material,
    half: (t) => Math.max(0.01, wide * 0.5 * shape(t)),
    profile: (v, t) => faces(v, t) * 0.82 + rib(v),
    base: (t) => base + 1.4 * t,
    thick: (t) => 0.9 + wide * 0.3 * shape(t),
  });
}

/** Where a path is `t` along it (0 to 1), and which way it runs there (a unit vector). */
function pointAt(path: Path, t: number): [number, number, number, number] {
  const wanted = t * path.length;
  let i = 1;
  while (i < path.along.length - 1 && path.along[i] < wanted) i++;
  const span = path.along[i] - path.along[i - 1];
  const share = Math.min(1, Math.max(0, (wanted - path.along[i - 1]) / span));
  const dx = (path.xs[i] - path.xs[i - 1]) / span;
  const dy = (path.ys[i] - path.ys[i - 1]) / span;
  return [path.xs[i - 1] + dx * span * share, path.ys[i - 1] + dy * span * share, dx, dy];
}

/** A leaf of a stem: how far along the stem its foot is (0 to 1), which side it grows on (1 its left, -1 its
 *  right, 0 on from its end), how far it splays from the stem's own way (degrees), its length and its width. */
type StemLeaf = readonly [number, number, number, number, number];

/** A stem with its leaves, laid on the relief: the leaves first, lowest at the stem's foot, the stem over their
 *  feet. Each leaf turns on toward the stem's end as it grows. */
function sprig(into: Relief, stem: Path, leaves: readonly StemLeaf[], base: number): void {
  leaves.forEach(([t, side, splay, long, wide], i) => {
    const [x, y, dx, dy] = pointAt(stem, t);
    const turn = side * splay * RAD;
    const wayX = dx * Math.cos(turn) + dy * Math.sin(turn);
    const wayY = dy * Math.cos(turn) - dx * Math.sin(turn);
    const bow = side === 0 ? 0.08 : -side * 0.16;
    leaf(into, METAL.gold, x, y, x + wayX * long, y + wayY * long, bow, 0, wide, base + i * 0.25, side * 0.18);
  });
  sweep(into, stem, {
    material: METAL.gold, half: (t) => 1.7 - 1.1 * t, profile: round, base: base + 2.4, thick: (t) => 2.2 - 1.2 * t,
  });
}

/** The foliage beyond the orb: a vine along the moulding's lower left from the jewel, and three stems leaving it,
 *  one up round the orb, one out and drooping, a short one under the orb, each with leaves to either side that
 *  grow smaller toward its end. */
function foliage(into: Relief, cx: number, cy: number): void {
  const at = (radius: number, degrees: number): [number, number] => polar(cx, cy, radius, degrees);
  const upper = new Trace().to(...at(55.5, 170)).curve(...at(59, 186), ...at(62, 202), ...at(62, 218)).done();
  sprig(into, upper, [
    [0.05, 1, 40, 30, 14], [0.4, 1, 34, 27, 12.5], [0.55, -1, 20, 15, 7], [0.8, 1, 26, 22, 10.5], [1, 0, 0, 24, 11],
  ], 2);
  const outer = new Trace().to(...at(55.5, 154)).curve(...at(62, 160), ...at(70, 162), ...at(77, 156)).done();
  sprig(into, outer, [
    [0.05, -1, 42, 30, 14], [0.25, 1, 40, 29, 13.5], [0.6, -1, 36, 24, 11.5], [0.7, 1, 36, 23, 11], [1, 0, 0, 26, 12],
  ], 2.6);
  const under = new Trace().to(...at(55.5, 132)).curve(...at(60, 126), ...at(63, 116), ...at(64, 105)).done();
  sprig(into, under, [[0.15, -1, 40, 22, 10.5], [0.6, 1, 24, 13, 7], [1, 0, 0, 18, 9]], 3.2);
  const vine = new Trace().arc(cx, cy, 55.4, 102 * RAD, 172 * RAD).done();
  sweep(into, vine, {
    material: METAL.gold, half: (t) => 1 + 1.1 * Math.sin(Math.PI * t), profile: round, base: 5.6, thick: 2.2,
  });
}

/** The jewel set in the ring at the glass's foot: a gold collar round a faceted lozenge, a bud to either side. */
function jewel(into: Relief, cx: number, cy: number): void {
  const [x, y] = polar(cx, cy, 44.5, 92);
  const lozenge = (wide: number, tall: number): number[] => [x, y - tall, x + wide, y, x, y + tall * 1.1, x - wide, y];
  plate(into, METAL.gold, lozenge(7.4, 10.4), 2, 4.6, 2);
  plate(into, METAL.jewel, lozenge(5, 7.6), 4.4, 6.6, 3.8, 0.84);
  for (const degrees of [77, 107]) {
    const [budX, budY] = polar(cx, cy, 50.2, degrees);
    dome(into, METAL.gold, budX, budY, 2.1, 5, 2);
  }
}

/** The drop under the lower rail: a gold point hanging from it with hollow sides, dark iron let into its middle,
 *  a bead along its edge and a stud where it hangs. */
function drop(into: Relief, cx: number, cy: number): void {
  const x = cx + ORB_FORM.drop;
  const top = cy + ORB_FORM.rail + 1;
  const outline = (wide: number, deep: number, from: number): number[] => {
    const points: number[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = 1 - Math.abs(i / 12 - 1);
      points.push(x + (i / 12 - 1) * wide, from + deep * t * t * t + deep * 0.2 * t);
    }
    return points;
  };
  const outer = outline(48, 11.5, top);
  const inner = outline(24, 5, top + 2.6);
  stamp(into, { x0: x - 50, y0: top - 2, x1: x + 50, y1: top + 16 }, METAL.gold, (px, py, hit) => {
    hit.d = Math.max(polygonDistance(outer, px, py), -polygonDistance(inner, px, py));
    hit.z = hit.d < 0 ? 1 + 3.4 * Math.min(1, -hit.d / 2.6) : 1;
  });
  plate(into, METAL.iron, inner, 1, 1.4, 0.4);
  const edge = new Trace();
  for (let i = 0; i < outer.length; i += 2) edge.to(outer[i], outer[i + 1]);
  sweep(into, edge.done(), {
    material: METAL.gold, half: (t) => 0.7 + 1.2 * Math.sin(Math.PI * t), profile: round, base: 2.8, thick: 2,
  });
  dome(into, METAL.jewel, x, top + 0.6, 2.1, 4.6, 2);
}

/** The orb's metalwork as a relief `w` by `h` px of the art at `k` samples a px, the orb's middle at (`cx`, `cy`),
 *  its rails run `run` px out from there. */
export function sculptOrb(w: number, h: number, k: number, cx: number, cy: number, run: number): Relief {
  const into = relief(w, h, k);
  const { bead, moulding } = ORB_FORM;
  iron(into, cx, cy, run);
  ring(into, METAL.gold, cx, cy, bead.radius, bead.half, round, 1.4, bead.thick);
  sweep(into, mouldingPath(cx, cy, run), {
    material: METAL.gold, half: moulding.half, profile: MOULDING, base: 1, thick: moulding.thick,
  });
  drop(into, cx, cy);
  foliage(into, cx, cy);
  jewel(into, cx, cy);
  return into;
}

/** A drop's outline round (`cx`, `cy`): its point up, `tall` from its middle to its point and to its foot, `wide`
 *  across, as points (x, y pairs). */
function dropOutline(cx: number, cy: number, wide: number, tall: number): number[] {
  const points: number[] = [];
  for (let i = 0; i < 48; i++) {
    const turn = (i / 48) * Math.PI * 2;
    points.push(cx + wide * Math.sin(turn) * Math.pow(Math.sin(turn / 2), 1.4), cy - tall * Math.cos(turn));
  }
  return points;
}

/** the emblem's materials: its dark body and what is raised on it */
export const EMBLEM = { ground: 1, raised: 2 } as const;

/** The health's emblem as a relief the size of the orb's glass, to be lit in the liquid's own hue and sunk in it:
 *  a drop's dark body, and on it a flame of three tongues over an ember, a tone lighter. Our own. */
export function sculptLifeEmblem(k: number): Relief {
  const size = ORB_FORM.glass * 2;
  const into = relief(size, size, k);
  const mid = size / 2;
  plate(into, EMBLEM.ground, dropOutline(mid, mid + 1, 25, 30), 5, 0.2, 1.6);
  const foot = mid + 23;
  leaf(into, EMBLEM.raised, mid, foot, mid, mid - 20, 0.12, -0.22, 13, 2, 0.15);
  leaf(into, EMBLEM.raised, mid - 3, foot, mid - 13.5, mid - 2, 0.3, -0.3, 10, 1.8, 0.3);
  leaf(into, EMBLEM.raised, mid + 3, foot, mid + 13.5, mid - 2, -0.3, 0.3, 10, 1.8, -0.3);
  dome(into, EMBLEM.raised, mid, foot + 1.5, 3.6, 2.2, 2.2);
  return into;
}
