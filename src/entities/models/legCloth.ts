// Cloth hung stiff from the hips (the tavern's keeper's leather apron, models/keeper.ts) pushed out by the legs under it
// each frame: its points kept outside a capsule round each thigh and shin, the push spread over its neighbours so the
// leather bends rather than dents, and what's sewn onto it (a pocket, its stitching) carried with the points nearest
// it. Hung rigid on the hips, the apron's skirt had his thighs through it as he bent and walked (from play: "it goes
// through his legs when he bends and walks"), where the library's Hollis has his robe pushed by his legs.
import { Attribute, Mesh, Node, Vec3 } from '../../engine/api/index.ts';

/** A leg's part as a capsule: a joint to the next, and how thick round it the cloth keeps (m). */
export interface LegPart { from: Node; to: Node; r: number }

/** How many times the push is spread over each point's neighbours, and how much of a neighbour's it takes each time. */
const SPREAD = { passes: 6, share: 0.7 };

/** One mesh carried by the cloth: each of its points moved as the mean of its nearest cloth points' moves. */
interface Rider { mesh: Mesh; rest: Float32Array; near: Int32Array; weight: Float32Array }

/** How many cloth points carry each point of a sewn-on piece. */
const RIDE = 4;

export class LegCloth {
  private readonly rest: Float32Array;
  private readonly moved: Float32Array;
  private readonly spread: Float32Array;
  private readonly capsules: Float32Array;
  private readonly lastCapsules: Float32Array;
  private laid = false;
  private readonly riders: Rider[] = [];
  private readonly a = new Vec3();
  private readonly b = new Vec3();

  /** `cloth` a grid of `rows` by `cols` points (merchant.ts `rowsSurface`'s order), on `hips` */
  constructor(private readonly cloth: Mesh, private readonly cols: number, private readonly hips: Node,
    private readonly legs: readonly LegPart[]) {
    const pos = cloth.geometry.attributes.position as Attribute;
    this.rest = Float32Array.from(pos.array as Float32Array);
    const points = this.rest.length / 3;
    this.moved = new Float32Array(points);
    this.spread = new Float32Array(points);
    this.capsules = new Float32Array(legs.length * 6);
    this.lastCapsules = new Float32Array(legs.length * 6);
  }

  /** `mesh` (on the same joint) carried by the cloth from now: each point by the cloth points nearest it as built */
  carry(mesh: Mesh): void {
    const rest = Float32Array.from((mesh.geometry.attributes.position as Attribute).array as Float32Array);
    const n = rest.length / 3, near = new Int32Array(n * RIDE), weight = new Float32Array(n * RIDE);
    const points = this.rest.length / 3;
    for (let i = 0; i < n; i++) {
      // (the `RIDE` nearest kept as they're met, a nearer one put before any as near: every cloth point sorted for each
      // point was 18 to 29 ms of the frame Bertram was seated in, as the hero came to the tavern's door)
      const best: [number, number][] = [];
      for (let k = 0; k < points; k++) {
        const d = Math.hypot(rest[i * 3] - this.rest[k * 3], rest[i * 3 + 1] - this.rest[k * 3 + 1], rest[i * 3 + 2] - this.rest[k * 3 + 2]);
        if (best.length === RIDE && d >= best[RIDE - 1][0]) continue;
        let at = best.length;
        while (at > 0 && best[at - 1][0] > d) at--;
        best.splice(at, 0, [d, k]);
        if (best.length > RIDE) best.pop();
      }
      let total = 0;
      for (let r = 0; r < RIDE; r++) total += 1 / (best[r][0] + 1e-3);
      for (let r = 0; r < RIDE; r++) {
        near[i * RIDE + r] = best[r][1];
        weight[i * RIDE + r] = 1 / (best[r][0] + 1e-3) / total;
      }
    }
    this.riders.push({ mesh, rest, near, weight });
    this.laid = false;
  }

  /** The cloth laid for the frame, the legs posed and their world matrices up to date. */
  lay(): void {
    const legs = this.legs, caps = this.capsules, last = this.lastCapsules;
    let changed = !this.laid;
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i], base = i * 6;
      const a = this.hips.worldToLocal(leg.from.getWorldPosition(this.a));
      const b = this.hips.worldToLocal(leg.to.getWorldPosition(this.b));
      caps[base] = a.x; caps[base + 1] = a.y; caps[base + 2] = a.z;
      caps[base + 3] = b.x; caps[base + 4] = b.y; caps[base + 5] = b.z;
      if (!changed && (
        Math.abs(a.x - last[base]) + Math.abs(a.y - last[base + 1]) + Math.abs(a.z - last[base + 2])
        + Math.abs(b.x - last[base + 3]) + Math.abs(b.y - last[base + 4]) + Math.abs(b.z - last[base + 5]) > 1e-5
      )) changed = true;
    }
    if (!changed) return;
    this.laid = true;
    last.set(caps);

    const rest = this.rest, points = rest.length / 3;
    let cur = this.moved, next = this.spread;
    cur.fill(0);
    for (let i = 0; i < legs.length; i++) this.drape(i * 6, legs[i].r, cur);
    // --- the push spread over each point's neighbours on the grid, never less than its own ---
    const cols = this.cols, rows = points / cols, share = SPREAD.share;
    for (let pass = 0; pass < SPREAD.passes; pass++) {
      for (let r = 0; r < rows; r++) {
        const rowOff = r * cols;
        for (let q = 0; q < cols; q++) {
          const idx = rowOff + q;
          let sum = 0, count = 0;
          if (r > 0) { sum += cur[idx - cols]; count++; }
          if (r + 1 < rows) { sum += cur[idx + cols]; count++; }
          if (q > 0) { sum += cur[idx - 1]; count++; }
          if (q + 1 < cols) { sum += cur[idx + 1]; count++; }
          const own = cur[idx], avg = count ? (sum / count) * share : 0;
          next[idx] = own > avg ? own : avg;
        }
      }
      const swap = cur; cur = next; next = swap;
    }
    writeZ(this.cloth, rest, cur);
    // --- the pieces sewn on it carried with it ---
    for (const rider of this.riders) {
      const pos = rider.mesh.geometry.attributes.position as Attribute;
      const arr = pos.array as Float32Array, rRest = rider.rest, near = rider.near, weight = rider.weight;
      const n = rRest.length / 3;
      for (let i = 0; i < n; i++) {
        const b = i * RIDE;
        const dz = cur[near[b]] * weight[b] + cur[near[b + 1]] * weight[b + 1]
          + cur[near[b + 2]] * weight[b + 2] + cur[near[b + 3]] * weight[b + 3];
        arr[i * 3 + 2] = rRest[i * 3 + 2] + dz;
      }
      pos.needsUpdate = true;
      rider.mesh.geometry.computeVertexNormals();
      rider.mesh.geometry.computeBoundingSphere();
    }
  }

  /** Lay the leather in front of the whole leg, even where a long stride has
   *  taken the shin completely past a point's rest position. At each centre
   *  along the bone, r - distance²/(2r) rounds over the front of the sphere
   *  and falls away smoothly at the sides. Maximise that depth along the bone
   *  in the hips' frame. Spreading only adds to the resulting clearance. */
  private drape(base: number, r: number, moved: Float32Array): void {
    const caps = this.capsules;
    const ax = caps[base], ay = caps[base + 1], az = caps[base + 2];
    const dx = caps[base + 3] - ax, dy = caps[base + 4] - ay, dz = caps[base + 5] - az;
    const invLenXY2 = 1 / Math.max(1e-12, dx * dx + dy * dy);
    const inv2r = 1 / (2 * r);
    const rdz = r * dz;
    const rest = this.rest;
    for (let i = 0, p = 0; i < rest.length; i += 3, p++) {
      const x = rest[i] - ax, y = rest[i + 1] - ay;
      let t = (x * dx + y * dy + rdz) * invLenXY2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const rx = x - t * dx, ry = y - t * dy;
      const front = az + t * dz + r - (rx * rx + ry * ry) * inv2r;
      const push = front - rest[i + 2];
      if (push > moved[p]) moved[p] = push;
    }
  }
}

/** `mesh`'s z coordinates set to `rest` moved by `movedZ`, its normals made again */
function writeZ(mesh: Mesh, rest: Float32Array, movedZ: Float32Array): void {
  const pos = mesh.geometry.attributes.position as Attribute, arr = pos.array as Float32Array;
  for (let i = 0, p = 0; i < arr.length; i += 3, p++) arr[i + 2] = rest[i + 2] + movedZ[p];
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}
