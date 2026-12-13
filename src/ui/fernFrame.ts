// C3. The glass is exposed above two chased leaf cradles. Each outside stem forks
// into two fern fronds. Sculpt once at the left, then mirror before lighting the right.
import { leaf, METAL } from './barSculpt.ts';
import { relief, round, twinBead, type Relief } from './sculpt/relief.ts';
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

export function fernFrame(w: number, h: number, k: number, cx: number, cy: number): Relief {
  const art = relief(w, h, k);
  // Dimensions in the HUD's own pixels, relative to a 112 px glass.
  frond(art, 36, 71, 25, 48, 12);
  frond(art, 36, 81, 16, 73, 10);
  sweep(art, new Trace().to(36, 71).bend(43, 91, 69, 97).done(), stem);
  sweep(art, new Trace().to(36, 81).bend(58, 93, 77, 107).done(), stem);
  leaf(art, gold, 49, 88, 42, 72, -0.22, 0, 2.1, 1.6, 0);
  leaf(art, gold, 55, 90, 33, 99, -0.32, 0, 2.2, 1.6, 0);
  for (const s of [-1, 1]) {
    const x = (offset: number) => cx + s * offset;
    // A recessed bronze seat, then a raised gold bead following the glass.
    // The two sweep together under the lowest leaf at the point of the cradle.
    const seat = new Trace().to(cx, cy + 56).curve(x(34), cy + 56, x(61), cy + 32, x(56), cy - 7);
    sweep(art, seat.done(), {
      material: METAL.iron, half: t => 3.9 * (1 - t ** 3) + 0.15,
      base: 0.35, thick: 1.9, profile: twinBead(0.74),
    });
    const bead = new Trace().to(cx, cy + 54).curve(x(32), cy + 54, x(59), cy + 29, x(55), cy - 9);
    sweep(art, bead.done(), { ...stem, half: t => 1.03 - 0.65 * t, base: 1.6 });
    const branch = new Trace().to(x(8), cy + 54).curve(x(39), cy + 25, x(44), cy + 47, s > 0 ? w : x(65), cy + (s > 0 ? 41 : 31));
    sweep(art, branch.done(), { ...stem, half: t => 1.8 - t, base: 2 });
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
    blade(11, 55, 50, 41, 4, 4.9, 1.5);
    blade(21, 57, 57, 37, -8, 4.2, 1.8);
    blade(36, 44, 60, 6, 7, 4.8, 2.4);
    blade(24, 52, 58, 22, 6, 4.6, 3.3);
    blade(6, 56, 49, 33, 6, 5.5, 3.8);
    blade(2, 56, 40, 41, -6, 4.8, 4.5);
    blade(0, 58, 28, 37, 4, 4.8, 5.1);
    blade(0, 58, 14, 48, 2, 3.2, 6.3);
    blade(1, 57, 20, 49, 2, 2.1, 6.8);
  }
  return art;
}
