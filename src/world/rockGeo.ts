// A face's UVs box-mapped in metres (`boxUVs`) and a rock's shape (`boulderGeo`): what the forest's props and
// the Trials' stones are made of, apart from world/props.ts, which reaches the page, so a room's builder in a worker
// may make them (#1506).
import { type Geometry, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { valueNoise3 } from '../core/patterns';

/** Each face's UVs laid from the side it faces most (box mapping), in its geometry's units: a map's tile a unit across
 *  whichever way a face turns (`g` unindexed). */
export function boxUVs(g: Geometry): void {
  const p = g.attributes.position, uv = g.attributes.uv;
  const a = new Vec3(), b = new Vec3(), c = new Vec3(), q = new Vec3();
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const n = b.sub(a).cross(c.sub(a)), x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    for (let k = 0; k < 3; k++) {
      q.fromBufferAttribute(p, i + k);
      if (y >= x && y >= z) uv.setXY(i + k, q.x, q.z);
      else if (x >= z) uv.setXY(i + k, q.z, q.y);
      else uv.setXY(i + k, q.x, q.y);
    }
  }
}

/**
 * A rock about `radius` round: an icosphere pushed in and out by sdf's solid noise in two sizes (lumps, then chips),
 * its foot flattened to sit on the ground, each face its own normal (facets, as split stone has), and box-mapped UVs in
 * metres (a polyhedron's own wrap a sphere's map round it: stretched 2 to 1 and pinched at its poles, `lab tiles`).
 */
export function boulderGeo(seed: number, radius = 1, detail = 2): Geometry {
  const g = shapes.icosahedron(1, detail);
  const p = g.attributes.position, v = new Vec3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const lump = valueNoise3(v.x * 1.6, v.y * 1.6, v.z * 1.6, seed) - 0.5;
    const chip = valueNoise3(v.x * 4, v.y * 4, v.z * 4, seed + 1) - 0.5;
    v.multiplyScalar(radius * (1 + 0.5 * lump + 0.14 * chip));
    if (v.y < -0.3 * radius) v.y = -0.3 * radius + (v.y + 0.3 * radius) * 0.25;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  boxUVs(g);
  g.computeVertexNormals();
  return g;
}
