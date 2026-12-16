// Walls that can hide a tile of grass. First rule out distant walls for a block of tiles at once.
// Only the eight original corner rays can decide to leave a tile out.
import type { Box3, Vec3 } from '../engine/api/index.ts';

/** A wall's box on the ground, turned about y (rad), its half sizes and height in metres. */
export interface GrassOccluder { x: number; z: number; turn: number; halfW: number; halfD: number; high: number }
interface Wall extends GrassOccluder {
  cos: number; sin: number; radius: number;
  /** the eye in the wall's frame */
  ex: number; ez: number;
}

/** how near a wall the eye counts as within it (m): the boxes stand a hand inside their walls */
const EYE_WITHIN = 0.5;
/** keep tangencies despite rounding of the grid and of the ray parallel to a face (m) */
const SPARE = 1e-7;

/** A camera's walls, then the ones between it and the current block. Both lists reused across draws. */
export class MeadowWalls {
  private walls: Wall[] = [];
  private readonly outside: Wall[] = [];
  private readonly candidates: Wall[] = [];
  private count = 0;

  set(list: readonly GrassOccluder[]): void {
    this.walls = list.map((o) => ({
      ...o, cos: Math.cos(o.turn), sin: Math.sin(o.turn), radius: Math.hypot(o.halfW, o.halfD), ex: 0, ez: 0,
    }));
    this.outside.length = this.candidates.length = this.count = 0;
  }

  /** An eye inside sees out through the door. Every line from inside a box passes through it, and from
   *  the hall no grass was listed at all. The lab can hold that old behaviour. */
  from(eye: Vec3, includeInside: boolean): void {
    let n = 0;
    for (const o of this.walls) {
      const x = eye.x - o.x, z = eye.z - o.z;
      o.ex = x * o.cos - z * o.sin;
      o.ez = x * o.sin + z * o.cos;
      if (!includeInside && Math.abs(o.ex) < o.halfW + EYE_WITHIN && Math.abs(o.ez) < o.halfD + EYE_WITHIN
        && eye.y < o.high + EYE_WITHIN) continue;
      this.outside[n++] = o;
    }
    this.outside.length = n;
    this.count = 0;
  }

  /** In plan, every ray to a tile lies within the block's radius of the segment to the block's centre.
   *  A wall farther from that segment than both radii together cannot hide even one corner. */
  block(box: Box3, eye: Vec3): boolean {
    const dx = (box.min.x + box.max.x) * 0.5 - eye.x, dz = (box.min.z + box.max.z) * 0.5 - eye.z;
    const w = box.max.x - box.min.x, d = box.max.z - box.min.z;
    const radius = Math.sqrt(w * w + d * d) * 0.5 + SPARE;
    const length2 = dx * dx + dz * dz;
    const inv = length2 > 0 ? 1 / length2 : 0;
    let n = 0;
    for (let i = 0; i < this.outside.length; i++) {
      const o = this.outside[i];
      const x = o.x - eye.x, z = o.z - eye.z;
      const t = Math.max(0, Math.min(1, (x * dx + z * dz) * inv));
      const rx = x - t * dx, rz = z - t * dz, reach = radius + o.radius;
      if (rx * rx + rz * rz <= reach * reach) this.candidates[n++] = o;
    }
    this.count = n;
    return n > 0;
  }

  /** Whether one candidate hides all eight corners of a tile in the block. */
  hiddenBehind(box: Box3, eye: Vec3): boolean {
    for (let i = 0; i < this.count; i++) {
      const o = this.candidates[i];
      let hidden = true;
      for (let corner = 0; corner < 8 && hidden; corner++) {
        const x = (corner & 1 ? box.max.x : box.min.x) - o.x;
        const z = (corner & 2 ? box.max.z : box.min.z) - o.z;
        const y = corner & 4 ? box.max.y : box.min.y;
        hidden = throughBox(o, o.ex, eye.y, o.ez, x * o.cos - z * o.sin, y, x * o.sin + z * o.cos);
      }
      if (hidden) return true;
    }
    return false;
  }
}

/** Whether the line from the eye to a point passes through the wall's box, both in its own frame. */
function throughBox(o: GrassOccluder, ex: number, ey: number, ez: number, px: number, py: number, pz: number): boolean {
  let from = 0;
  let to = 1;
  for (let axis = 0; axis < 3; axis++) {
    const start = axis === 0 ? ex : axis === 1 ? ey : ez;
    const way = (axis === 0 ? px : axis === 1 ? py : pz) - start;
    const low = axis === 0 ? -o.halfW : axis === 1 ? 0 : -o.halfD;
    const top = axis === 0 ? o.halfW : axis === 1 ? o.high : o.halfD;
    if (Math.abs(way) < 1e-9) {
      if (start < low || start > top) return false;
      continue;
    }
    const a = (low - start) / way;
    const b = (top - start) / way;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
    if (from > to) return false;
  }
  return true;
}
