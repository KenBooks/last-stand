// C3. The glass is exposed above two chased leaf cradles. Each outside stem forks
// into two fern fronds. Sculpt once at the left, then mirror before lighting the right.
import { leaf, METAL } from './barSculpt.ts';
import { relief, round, stamp, twinBead, type Relief } from './sculpt/relief.ts';
import { sweep, Trace } from './sculpt/sweep.ts';

const gold = METAL.gold;
const stem = { material: gold, half: 0.78, thick: 1.3, base: 1.1, profile: round };

/** A quadratic spine with alternating pairs of folded leaflets. The outer leaves
 *  shorten toward the tip, the ones inside the curve grow a little less. */
function frond(art: Relief, x: number, y: number, bx: number, by: number, count: number): void {
  const tx = 2, ty = y - (count === 12 ? 18 : 3);
  sweep(art, new Trace().to(x, y).bend(bx, by, tx, ty).done(), { ...stem, half: 0.64 });
  for (let i = 0; i < count; i++) {
    for (const side of [-1, 1]) {
      const t = (i + (side === 1 ? 0.75 : 0.48)) / (count + 1);
      const a = 1 - t;
      const px = a * a * x + 2 * a * t * bx + t * t * tx;
      const py = a * a * y + 2 * a * t * by + t * t * ty;
      const angle = Math.atan2(a * (by - y) + t * (ty - by), a * (bx - x) + t * (tx - bx)) + side * 0.88;
      const length = (side > 0 ? 9.1 : 8.4) * (1 - 0.81 * t * t);
      leaf(art, METAL.jewel, px, py, px + Math.cos(angle) * length, py + Math.sin(angle) * length,
        -side * 0.15, 0, 2.86 - t, 2.2 + side * 0.4, 0.24 * side);
    }
  }
}

/** A concave socket follows the glass on one side and tucks under the
 *  rail on the other. Its two returns meet the top and bottom ridges
 *  of the rail (76 high, hung 6 below the centre of the glass). */
function socket(art: Relief, cx: number, cy: number): void {
  stamp(art, { x0: cx + 30, y0: cy - 46, x1: cx + 73, y1: cy + 51 }, METAL.iron, (x, y, hit) => {
    const dx = x - cx, dy = y - cy;
    const u = Math.max(0, (70 - dx) / 35);
    const outside = Math.max(-28 - 16 * u * u - dy, dy - 40 - 8 * u * u);
    hit.d = Math.max(55.5 - Math.hypot(dx, dy), outside, dx - 72);
    hit.z = 0.15 + Math.max(0, 1 + hit.d / 4) ** 2;
  });
  const fold = (line: Trace, half: number, base: number) => sweep(art, line.done(), {
    ...stem, half: t => 0.25 + half * Math.sin(Math.PI * t) ** 0.65,
    profile: twinBead(0.55), thick: half * 1.18, base,
  });
  // Rim follows the sphere, a slim highlight above a broader bronze return.
  fold(new Trace().arc(cx, cy, 56.3, -0.9, 0.972), 2, 1.5);
  for (const s of [-1, 1]) {
    const y = (v: number) => cy + 6 + s * v;
    const start = s < 0 ? 34 : 26;
    const a = s < 0 ? 51 : 44;
    const line = () => new Trace().to(cx + start, y(a));
    fold(line().bend(cx + 51, y(34), cx + 73, y(34)), 1.45, 1.25);
    fold(line().curve(cx + 50, y(36), cx + 56, y(26), cx + 70, y(34)), 1.6, 1.18);
    fold(new Trace().to(cx + 48, y(33)).bend(cx + 59, y(17), cx + 61, y(5)), 1.3, 1);
  }
}

export function fernFrame(w: number, h: number, k: number, cx: number, cy: number): Relief {
  const art = relief(w, h, k);
  socket(art, cx, cy);
  // Dimensions in the HUD's own pixels, relative to a 112 px glass.
  frond(art, 36, 71, 25, 48, 12);
  frond(art, 36, 81, 16, 73, 10);
  // Both sprays grow from the same fork, clear of the bronze seat.
  sweep(art, new Trace().to(36, 71).bend(41, 84, 54, 90).done(), stem);
  sweep(art, new Trace().to(36, 81).bend(46, 84, 54, 90).done(), stem);
  leaf(art, gold, 54, 90, 42, 72, -0.22, 0, 2.1, 1.6, 0);
  leaf(art, gold, 54, 90, 33, 99, -0.32, 0, 2.2, 1.6, 0);
  for (const s of [-1, 1]) {
    const x = (offset: number) => cx + s * offset;
    // A recessed bronze seat, then a raised gold bead following the glass.
    // The two sweep together under the lowest leaf at the point of the cradle.
    const seat = new Trace().to(cx, cy + 56).curve(x(34), cy + 56, x(61), cy + 32, x(56), cy - 7);
    sweep(art, seat.done(), {
      material: METAL.iron, half: t => 2.65 * (1 - t ** 3) + 0.15,
      base: 0.35, thick: 1.9, profile: twinBead(0.74),
    });
    const bead = new Trace().to(cx, cy + 54).curve(x(32), cy + 54, x(59), cy + 29, x(55), cy - 9);
    sweep(art, bead.done(), { ...stem, half: t => 1.03 - 0.65 * t, base: 1.6 });
    // Run the stem unbroken from the central point to the fork. The relief
    // keeps the highest sample, so even its edges must clear the bead (2.9).
    const branch = new Trace().to(cx, cy + 58)
      .curve(x(16), cy + 51, x(29), cy + 57, x(44), cy + 42);
    if (s < 0) branch.bend(x(51), cy + 35, 54, 90);
    else branch.bend(x(52), cy + 40, x(71), cy + 40);
    sweep(art, branch.done(), {
      ...stem, material: METAL.jewel, half: t => 1.28 - 0.5 * t,
      base: t => 3.2 + Math.min(1, Math.max(0, (t - 0.48) * 5)) * 3.7,
    });
    // Staggered folded blades, with their tips swept up out of the seat.
    // A high ridge catches a fine line, leaving a dark return to each face.
    const blade = (start: number, rise: number, end: number, tip: number, bow: number, wide: number, high: number) => {
      const path = new Trace().to(x(start), cy + rise)
        .bend(x((start + end) / 2 + bow), cy + (rise + tip) / 2 + bow, x(end), cy + tip);
      const size = (t: number) => Math.sin(Math.PI * Math.pow(t, 0.72));
      sweep(art, path.done(), {
        material: gold, half: t => 0.08 + wide * size(t) * 0.5,
        base: t => high + 0.9 * t, thick: t => 0.45 + size(t) * wide * 0.35,
        profile: (v, t) => {
          const fold = (0.26 - t * 0.54) * s;
          const d = Math.abs(v - fold) / (1 - Math.sign(v - fold) * fold);
          return 0.7 * (1 - d * d) + 0.30 * Math.exp(-d * 9);
        },
      });
    };
    // Open the blades out on either side of the stem. Keep the returns
    // behind it and step the foreground leaves up from tip to root.
    blade(14, 55, 49, 47, 3, 3.5, 1.2);
    blade(37, 46, 59, 9, 6, 3.8, 1.45);
    blade(34, 48, 54, 21, 3, 3.6, 4.7);
    blade(20, 53, 46, 33, 2, 4.2, 4.7);
    blade(8, 55, 36, 43, -2, 4.0, 4.7);
    blade(0, 58, 25, 48, -1, 3.6, 6.8);
    blade(0, 58, 18, 53, 0, 2.25, 8.6);
  }
  return art;
}
