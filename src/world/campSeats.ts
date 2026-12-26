// The campfire seats. Bark wraps the bevel, stopping at a lighter cross-cut.
import { InstancedMesh, LitMaterial, mergeGeometries, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bark, pbrMaterialMaps } from '../core/textures';
import { endGrain } from './endGrain';
import { seeThrough } from '../core/seeThrough';
import { CAMPFIRE_LOGS as bench } from '../data/village';

export function campSeats(): InstancedMesh[] {
  // Stay within the old ten-sided seat. Rounding out to its corners raised the
  // sitting surface by a centimetre and crowded the ranger as he got up.
  const inscribed = Math.cos(Math.PI / 10);
  const [small, big] = bench.r.map((r) => r * inscribed), half = bench.long / 2, lip = 0.038;
  const trunk = shapes.lathe([
    new Vec2(big - lip, -half), new Vec2(big - 0.009, -half + 0.012), new Vec2(big, -half + lip),
    new Vec2((small + big) / 2, 0), new Vec2(small, half - lip),
    new Vec2(small - 0.009, half - 0.012), new Vec2(small - lip, half),
  ], 32);
  const { uv, position } = trunk.attributes;
  for (let i = 0; i < uv.count; i++) {
    const a = uv.getX(i) * Math.PI * 2, y = position.getY(i);
    const swell = 1 - (0.012 + 0.007 * Math.sin(a * 5 + y) + 0.005 * Math.cos(a * 9)) * Math.min(1, (half - Math.abs(y)) / lip);
    position.setXYZ(i, position.getX(i) * swell, y, position.getZ(i) * swell);
    uv.setXY(i, uv.getX(i), y / bench.long + 0.5);
  }
  trunk.computeVertexNormals();
  trunk.rotateZ(Math.PI / 2);
  const cuts = mergeGeometries([small, big].map((r, i) => {
    const side = i * 2 - 1;
    return shapes.circle(r - lip, 32).rotateY(side * Math.PI / 2).translate(side * half, 0, 0);
  }));
  const oak = new LitMaterial({ ...pbrMaterialMaps(bark(), 1, 1.5), color: 0xffecd4 });
  const wood = new LitMaterial({ map: endGrain(), roughness: 0.96 });
  const logs = new InstancedMesh(trunk, seeThrough(oak, 'prop'), bench.at.length);
  const ends = new InstancedMesh(cuts, seeThrough(wood, 'prop'), bench.at.length);
  logs.name = 'campfire benches';
  ends.name = 'campfire bench ends';
  return [logs, ends];
}
