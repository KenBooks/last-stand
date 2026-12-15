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
  private readonly riders: Rider[] = [];
  private readonly a = new Vec3();
  private readonly b = new Vec3();

  /** `cloth` a grid of `rows` by `cols` points (merchant.ts `rowsSurface`'s order), on `hips` */
  constructor(private readonly cloth: Mesh, private readonly cols: number, private readonly hips: Node,
    private readonly legs: readonly LegPart[]) {
    const pos = cloth.geometry.attributes.position as Attribute;
    this.rest = Float32Array.from(pos.array as Float32Array);
    this.moved = new Float32Array(this.rest.length);
    this.spread = new Float32Array(this.rest.length);
  }

  /** `mesh` (on the same joint) carried by the cloth from now: each point by the cloth points nearest it as built */
  carry(mesh: Mesh): void {
    const rest = Float32Array.from((mesh.geometry.attributes.position as Attribute).array as Float32Array);
    const n = rest.length / 3, near = new Int32Array(n * RIDE), weight = new Float32Array(n * RIDE);
    const points = this.rest.length / 3;
    for (let i = 0; i < n; i++) {
      const best: [number, number][] = [];
      for (let k = 0; k < points; k++) {
        const d = Math.hypot(rest[i * 3] - this.rest[k * 3], rest[i * 3 + 1] - this.rest[k * 3 + 1], rest[i * 3 + 2] - this.rest[k * 3 + 2]);
        best.push([d, k]);
      }
      best.sort((x, y) => x[0] - y[0]);
      let total = 0;
      for (let r = 0; r < RIDE; r++) total += 1 / (best[r][0] + 1e-3);
      for (let r = 0; r < RIDE; r++) {
        near[i * RIDE + r] = best[r][1];
        weight[i * RIDE + r] = 1 / (best[r][0] + 1e-3) / total;
      }
    }
    this.riders.push({ mesh, rest, near, weight });
  }

  /** The cloth laid for the frame, the legs posed and their world matrices up to date. */
  lay(): void {
    const rest = this.rest, moved = this.moved, points = rest.length / 3;
    moved.fill(0);
    for (const leg of this.legs) this.drape(leg);
    // --- the push spread over each point's neighbours on the grid, never less than its own ---
    const cols = this.cols, rows = points / cols, spread = this.spread;
    for (let pass = 0; pass < SPREAD.passes; pass++) {
      for (let r = 0; r < rows; r++) {
        for (let q = 0; q < cols; q++) {
          const z = (r * cols + q) * 3 + 2;
          let sum = 0, count = 0;
          for (const [dr, dq] of NEIGHBOURS) {
            const rr = r + dr, qq = q + dq;
            if (rr < 0 || rr >= rows || qq < 0 || qq >= cols) continue;
            sum += moved[(rr * cols + qq) * 3 + 2];
            count++;
          }
          spread[z] = Math.max(moved[z], count ? sum / count * SPREAD.share : 0);
        }
      }
      moved.set(spread);
    }
    write(this.cloth, rest, moved);
    // --- the pieces sewn on it carried with it ---
    for (const rider of this.riders) {
      const n = rider.rest.length / 3, out = new Float32Array(rider.rest.length);
      for (let i = 0; i < n; i++) {
        for (let r = 0; r < RIDE; r++) {
          const k = rider.near[i * RIDE + r], w = rider.weight[i * RIDE + r];
          out[i * 3] += moved[k * 3] * w;
          out[i * 3 + 1] += moved[k * 3 + 1] * w;
          out[i * 3 + 2] += moved[k * 3 + 2] * w;
        }
      }
      write(rider.mesh, rider.rest, out);
    }
  }

  /** Lay the leather in front of the whole leg, even where a long stride has
   *  taken the shin completely past a point's rest position. At each centre
   *  along the bone, r - distance²/(2r) rounds over the front of the sphere
   *  and falls away smoothly at the sides. Maximise that depth along the bone
   *  in the hips' frame. Spreading only adds to the resulting clearance. */
  private drape({ from, to, r }: LegPart): void {
    const a = this.hips.worldToLocal(from.getWorldPosition(this.a));
    const b = this.hips.worldToLocal(to.getWorldPosition(this.b));
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const lengthXY2 = Math.max(1e-12, dx * dx + dy * dy);
    const { rest, moved } = this;
    for (let i = 0; i < rest.length; i += 3) {
      const x = rest[i] - a.x, y = rest[i + 1] - a.y;
      const t = Math.max(0, Math.min(1, (x * dx + y * dy + r * dz) / lengthXY2));
      const distance2 = (x - t * dx) ** 2 + (y - t * dy) ** 2;
      const front = a.z + t * dz + r - distance2 / (2 * r);
      moved[i + 2] = Math.max(moved[i + 2], front - rest[i + 2]);
    }
  }
}

/** a point's four neighbours on the grid */
const NEIGHBOURS: readonly [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** `mesh`'s points set to `rest` moved by `moved`, its normals made again */
function write(mesh: Mesh, rest: Float32Array, moved: Float32Array): void {
  const pos = mesh.geometry.attributes.position as Attribute, arr = pos.array as Float32Array;
  for (let i = 0; i < arr.length; i++) arr[i] = rest[i] + moved[i];
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}
