// C3. The glass is exposed above two chased leaf cradles. Each outside stem forks
// into two fern fronds. Sculpt once at the left, then mirror before lighting the right.
import { leaf, METAL } from './barSculpt.ts';
import { relief, round, type Relief } from './sculpt/relief.ts';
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
      leaf(art, gold, px, py, px + Math.cos(angle) * length, py + Math.sin(angle) * length,
        -side * 0.14, 0, 2.76 - t, 2.2, 0.16 * side);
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
    const spine = new Trace().to(cx, cy + 55).bend(x(58), cy + 48, x(58), cy + 3);
    sweep(art, spine.done(), { ...stem, half: 1.5 });
    const fork = new Trace().to(cx, cy + 54).curve(x(29), cy + 28, x(44), cy + 47, s > 0 ? w : x(62), cy + (s > 0 ? 41 : 35));
    sweep(art, fork.done(), stem);
    leaf(art, gold, cx, cy + 55, x(25), cy + 37, s * 0.13, -s * 0.14, 4, 3, 0.2);
    leaf(art, gold, x(7), cy + 54, x(48), cy + 36, s * 0.19, -s * 0.15, 4, 2.4, -0.25);
    leaf(art, gold, x(21), cy + 55, x(51), cy + 42, -s * 0.2, s * 0.22, 3, 2.1, 0.14);
    leaf(art, gold, x(37), cy + 42, x(62), cy + 5, s * 0.14, -s * 0.12, 3.2, 3, -0.18);
    leaf(art, gold, x(52), cy + 28, x(56), cy - 8, s * 0.17, 0, 2.7, 2, 0.23);
  }
  return art;
}
