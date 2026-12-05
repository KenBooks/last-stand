// A cross-section swept along a path, onto a relief (`relief.ts`): a moulding that flows round an orb and on along
// a bar as one piece, a leaf along its spine. The path is a run of short segments; each sample asks only the
// segments near it (a grid of buckets), so a long path costs no more a sample than a short one.
import { stamp, type Profile, type Relief } from './relief.ts';

/** A path as points a fraction of a px apart, with how far along it each is. */
export interface Path {
  xs: number[];
  ys: number[];
  along: number[];
  length: number;
}

/** how far apart a traced curve's points are (px of the art) */
const STEP = 0.75;

/** A path being drawn: lines, arcs and curves joined end to end. */
export class Trace {
  private xs: number[] = [];
  private ys: number[] = [];

  /** It starts at, or runs straight on to, (`x`, `y`). */
  to(x: number, y: number): this {
    const n = this.xs.length;
    if (n === 0) return this.push(x, y);
    const fromX = this.xs[n - 1];
    const fromY = this.ys[n - 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / STEP));
    for (let i = 1; i <= steps; i++) this.push(fromX + ((x - fromX) * i) / steps, fromY + ((y - fromY) * i) / steps);
    return this;
  }

  /** An arc round (`cx`, `cy`) from angle `from` to `to` (radians, y down). */
  arc(cx: number, cy: number, radius: number, from: number, to: number): this {
    const steps = Math.max(2, Math.ceil((Math.abs(to - from) * radius) / STEP));
    for (let i = 0; i <= steps; i++) {
      const angle = from + ((to - from) * i) / steps;
      this.push(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    }
    return this;
  }

  /** A curve from where it is, bent toward (`cx`, `cy`), to (`x`, `y`). */
  bend(cx: number, cy: number, x: number, y: number): this {
    const n = this.xs.length;
    const fromX = this.xs[n - 1];
    const fromY = this.ys[n - 1];
    const rough = Math.hypot(cx - fromX, cy - fromY) + Math.hypot(x - cx, y - cy);
    const steps = Math.max(2, Math.ceil(rough / STEP));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      this.push(u * u * fromX + 2 * u * t * cx + t * t * x, u * u * fromY + 2 * u * t * cy + t * t * y);
    }
    return this;
  }

  /** A curve from where it is to (`x`, `y`), leaving toward (`ax`, `ay`) and arriving from (`bx`, `by`). */
  curve(ax: number, ay: number, bx: number, by: number, x: number, y: number): this {
    const n = this.xs.length;
    const fromX = this.xs[n - 1];
    const fromY = this.ys[n - 1];
    const rough = Math.hypot(ax - fromX, ay - fromY) + Math.hypot(bx - ax, by - ay) + Math.hypot(x - bx, y - by);
    const steps = Math.max(2, Math.ceil(rough / STEP));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const a = u * u * u;
      const b = 3 * u * u * t;
      const c = 3 * u * t * t;
      const d = t * t * t;
      this.push(a * fromX + b * ax + c * bx + d * x, a * fromY + b * ay + c * by + d * y);
    }
    return this;
  }

  /** The path drawn. */
  done(): Path {
    const along = [0];
    for (let i = 1; i < this.xs.length; i++) {
      along.push(along[i - 1] + Math.hypot(this.xs[i] - this.xs[i - 1], this.ys[i] - this.ys[i - 1]));
    }
    return { xs: this.xs, ys: this.ys, along, length: along[along.length - 1] };
  }

  private push(x: number, y: number): this {
    const n = this.xs.length;
    if (n > 0 && Math.hypot(x - this.xs[n - 1], y - this.ys[n - 1]) < 1e-4) return this;
    this.xs.push(x);
    this.ys.push(y);
    return this;
  }
}

/** How a piece is swept along its path. */
export interface Swept {
  material: number;
  /** half its width (px of the art), all along or at `t` along it (0 to 1) */
  half: number | ((t: number) => number);
  /** its cross-section: -1 is its left edge as the path runs, 1 its right */
  profile: Profile;
  /** the height it stands on, and how far it rises over that (px of the art), all along or at `t` */
  base: number | ((t: number) => number);
  thick: number | ((t: number) => number);
}

/** the buckets' size (px of the art), and how a bucket's place is made its key (places a little under 0 too) */
const CELL = 6;
const KEY_ROW = 4096;
const KEY_OFF = 1024;

/** The segments of `path` near each bucket of a grid over it: a bucket's key to its segments' first points. */
function buckets(path: Path, reach: number): Map<number, number[]> {
  const near = new Map<number, number[]>();
  for (let i = 0; i + 1 < path.xs.length; i++) {
    const x0 = Math.floor((Math.min(path.xs[i], path.xs[i + 1]) - reach) / CELL);
    const x1 = Math.floor((Math.max(path.xs[i], path.xs[i + 1]) + reach) / CELL);
    const y0 = Math.floor((Math.min(path.ys[i], path.ys[i + 1]) - reach) / CELL);
    const y1 = Math.floor((Math.max(path.ys[i], path.ys[i + 1]) + reach) / CELL);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const key = (cy + KEY_OFF) * KEY_ROW + cx + KEY_OFF;
        const list = near.get(key);
        if (list) list.push(i);
        else near.set(key, [i]);
      }
    }
  }
  return near;
}

/** A measure that is one number all along a path, or a number at `t` along it. */
type Along = number | ((t: number) => number);

const at = (value: Along, t: number): number => (typeof value === 'number' ? value : value(t));

/** `path` swept onto the relief as `swept` says. */
export function sweep(into: Relief, path: Path, swept: Swept): void {
  let widest = 0;
  for (let i = 0; i <= 32; i++) widest = Math.max(widest, at(swept.half, i / 32));
  const reach = widest + 1;
  const near = buckets(path, reach);
  const { xs, ys, along, length } = path;
  for (const [key, segments] of near) {
    const cx = (key % KEY_ROW) - KEY_OFF;
    const cy = Math.floor(key / KEY_ROW) - KEY_OFF;
    const box = { x0: cx * CELL, y0: cy * CELL, x1: (cx + 1) * CELL, y1: (cy + 1) * CELL };
    stamp(into, box, swept.material, (x, y, hit) => {
      let nearest = Infinity;
      let t = 0;
      let side = 1;
      for (const i of segments) {
        const ex = xs[i + 1] - xs[i];
        const ey = ys[i + 1] - ys[i];
        const share = Math.min(1, Math.max(0, ((x - xs[i]) * ex + (y - ys[i]) * ey) / (ex * ex + ey * ey)));
        const dx = x - xs[i] - ex * share;
        const dy = y - ys[i] - ey * share;
        const far = dx * dx + dy * dy;
        if (far >= nearest) continue;
        nearest = far;
        t = (along[i] + (along[i + 1] - along[i]) * share) / length;
        side = ex * dy - ey * dx < 0 ? -1 : 1;
      }
      const far = Math.sqrt(nearest);
      const half = at(swept.half, t);
      const base = at(swept.base, t);
      hit.d = far - half;
      hit.z = hit.d < 0 && half > 0 ? base + at(swept.thick, t) * swept.profile((side * far) / half, t) : base;
    });
  }
}
