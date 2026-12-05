// A relief: a picture's forms as heights, before any colour. A piece of the UI's metalwork is sculpted here as a
// height field (a bead swept along a path, a leaf with a crease, a plate with a bevel, a faceted jewel) and lit
// afterwards (`light.ts`), so its highlights, shadows and edges come from its form as a carved thing's do, not
// from gradients painted by hand. No DOM and no canvas: plain arrays, so a tool renders the same piece in Node.

/** A relief `w` by `h` samples, `k` samples to a px of the art. */
export interface Relief {
  w: number;
  h: number;
  k: number;
  /** each sample's height over the ground, in samples (so a slope read off it is a true slope) */
  height: Float32Array;
  /** how much of each sample its piece covers, 0 to 1 */
  cover: Float32Array;
  /** each sample's material (0: none), a key of the looks it is lit with */
  material: Uint8Array;
}

/** What a shape is at a point: how far outside its edge (px of the art; negative inside) and how high. */
export interface Hit {
  d: number;
  z: number;
}

/** A shape, asked at a point in px of the art. */
export type Shape = (x: number, y: number, hit: Hit) => void;

/** A box in px of the art. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** An empty relief for a picture `w` by `h` px of the art at `k` samples a px. */
export function relief(w: number, h: number, k: number): Relief {
  const across = Math.ceil(w * k);
  const down = Math.ceil(h * k);
  const count = across * down;
  return {
    w: across, h: down, k,
    height: new Float32Array(count), cover: new Float32Array(count), material: new Uint8Array(count),
  };
}

/** `from` turned left to right: its forms mirrored, to be lit by the same light as the piece it mirrors (a picture
 *  mirrored after it's lit has its light from the other side). */
export function mirrored(from: Relief): Relief {
  const { w, h, k } = from;
  const into = relief(0, 0, k);
  into.w = w;
  into.h = h;
  into.height = new Float32Array(w * h);
  into.cover = new Float32Array(w * h);
  into.material = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = y * w + x;
      const other = y * w + (w - 1 - x);
      into.height[at] = from.height[other];
      into.cover[at] = from.cover[other];
      into.material[at] = from.material[other];
    }
  }
  return into;
}

/** A shape laid on the relief inside `box`: where it stands higher than what is there it takes the sample. */
export function stamp(into: Relief, box: Box, material: number, shape: Shape): void {
  const { k } = into;
  const i0 = Math.max(0, Math.floor(box.x0 * k));
  const i1 = Math.min(into.w, Math.ceil(box.x1 * k));
  const j0 = Math.max(0, Math.floor(box.y0 * k));
  const j1 = Math.min(into.h, Math.ceil(box.y1 * k));
  const hit: Hit = { d: 0, z: 0 };
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      shape((i + 0.5) / k, (j + 0.5) / k, hit);
      const covered = 0.5 - hit.d * k;
      if (covered <= 0) continue;
      const at = j * into.w + i;
      const z = hit.z * k;
      if (into.cover[at] === 0 || z > into.height[at]) {
        into.height[at] = z;
        into.material[at] = material;
      }
      if (covered > into.cover[at]) into.cover[at] = Math.min(1, covered);
    }
  }
}

/** A cross-section: a height 0 to 1 at `v` across a piece (-1 one edge, 0 its middle, 1 the other) and `t` along. */
export type Profile = (v: number, t: number) => number;

/** A half-round. */
export const round: Profile = (v) => Math.sqrt(Math.max(0, 1 - v * v));

/** A folded blade: a crease at `at` across it, a flat face falling to each edge. */
export function folded(at: number): Profile {
  return (v) => (v < at ? (v + 1) / (at + 1) : (1 - v) / (1 - at));
}

/** A moulding of two half-rounds side by side, a groove between them: a slim one (`slim` of the other's
 *  height) along its -1 edge and a broad one over the rest. */
export function twinBead(slim: number): Profile {
  return (v) => {
    const small = slim * round((v + 0.78) / 0.22, 0);
    const broad = round((v - 0.26) / 0.74, 0);
    return Math.max(small, broad);
  };
}

/** A ring round (`cx`, `cy`): a profile swept round a circle of `radius`, `half` wide to each side (its -1 edge
 *  the inner one), standing `thick` over `base`. */
export function ring(
  into: Relief, material: number, cx: number, cy: number, radius: number, half: number, profile: Profile,
  base: number, thick: number,
): void {
  const reach = radius + half + 1;
  const box = { x0: cx - reach, y0: cy - reach, x1: cx + reach, y1: cy + reach };
  stamp(into, box, material, (x, y, hit) => {
    const off = Math.hypot(x - cx, y - cy) - radius;
    hit.d = Math.abs(off) - half;
    hit.z = hit.d < 0 ? base + thick * profile(off / half, 0) : base;
  });
}

/** A disc round (`cx`, `cy`), flat at `base`. */
export function disc(into: Relief, material: number, cx: number, cy: number, radius: number, base: number): void {
  const reach = radius + 1;
  const box = { x0: cx - reach, y0: cy - reach, x1: cx + reach, y1: cy + reach };
  stamp(into, box, material, (x, y, hit) => {
    hit.d = Math.hypot(x - cx, y - cy) - radius;
    hit.z = base;
  });
}

/** A plate: the polygon `points` (x, y pairs), its edge rising over `bevel` px to `thick` over `base`; with
 *  `table` under 1 its top is cut flat at that share of its height (a jewel's facets under a table). */
export function plate(
  into: Relief, material: number, points: readonly number[], bevel: number, base: number, thick: number,
  table = 1,
): void {
  const box = boxOf(points, 1);
  stamp(into, box, material, (x, y, hit) => {
    hit.d = polygonDistance(points, x, y);
    const up = Math.min(table, -hit.d / bevel);
    hit.z = hit.d < 0 ? base + thick * up : base;
  });
}

/** The box round `points` (x, y pairs), `pad` wider on every side. */
export function boxOf(points: ArrayLike<number>, pad: number): Box {
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < points.length; i += 2) {
    box.x0 = Math.min(box.x0, points[i] - pad);
    box.x1 = Math.max(box.x1, points[i] + pad);
    box.y0 = Math.min(box.y0, points[i + 1] - pad);
    box.y1 = Math.max(box.y1, points[i + 1] + pad);
  }
  return box;
}

/** How far (`x`, `y`) is outside the polygon `points` (negative inside). */
export function polygonDistance(points: readonly number[], x: number, y: number): number {
  let nearest = Infinity;
  let inside = false;
  const count = points.length / 2;
  for (let i = 0, last = count - 1; i < count; last = i++) {
    const ax = points[last * 2];
    const ay = points[last * 2 + 1];
    const bx = points[i * 2];
    const by = points[i * 2 + 1];
    const ex = bx - ax;
    const ey = by - ay;
    const along = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    const dx = x - ax - ex * along;
    const dy = y - ay - ey * along;
    nearest = Math.min(nearest, dx * dx + dy * dy);
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) / (by - ay)) * ex) inside = !inside;
  }
  const far = Math.sqrt(nearest);
  return inside ? -far : far;
}
