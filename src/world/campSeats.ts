// The campfire seats. Bark wraps the bevel, stopping at a lighter cross-cut.
import { InstancedMesh, LitMaterial, mergeGeometries, Vec2 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bark, canvasOf, ctx2d, pbrMaterialMaps, textureFromCanvas } from '../core/textures';
import { seeThrough } from '../core/seeThrough';
import { CAMPFIRE_LOGS as bench } from '../data/village';

function endGrain() {
  const canvas = canvasOf(256), c = ctx2d(canvas);
  c.fillStyle = '#bc8955';
  c.fillRect(0, 0, 256, 256);
  c.translate(119, 134);
  for (let i = 1; i < 32; i++) {
    c.beginPath();
    for (let j = 0; j <= 96; j++) {
      const a = j * Math.PI / 48;
      const r = (4.9 * i + Math.sin(i * 1.3)) * (1 + 0.036 * Math.sin(a * 3) + 0.019 * Math.cos(a * 7 + i * 0.2));
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.96);
    }
    c.strokeStyle = i % 4 ? '#75432b88' : '#ebbb80';
    c.lineWidth = 1.2 + 0.6 * Math.cos(i);
    c.stroke();
  }
  for (const angle of [0.2, 1.7, 3.1, 3.6, 5.4]) {
    c.save();
    c.rotate(angle);
    c.fillStyle = '#59341e';
    c.beginPath();
    c.moveTo(154, -3); c.lineTo(97, 1); c.lineTo(76, -3);
    c.lineTo(55 + Math.sin(angle * 4) * 36, -2); c.lineTo(97, 3); c.lineTo(154, 4);
    c.fill();
    c.restore();
  }
  return textureFromCanvas(canvas);
}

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
