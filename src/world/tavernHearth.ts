// Tools of the Ember & Oak's kitchen. The pans hang in the back wall's frame (+z into the room).
import { Attribute, LitMaterial, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bark, hammered, pbrMaterialMaps } from '../core/textures';
import { mulberry } from '../util';
import { part, turned } from './decorKit';
import { endGrain } from './endGrain';
import { box, type Mats } from './rooms';

const FACE = Math.PI / 2;

/** The rim turns back into a darker, seasoned well. Map the hammer marks across the face so
 *  they keep their size all the way to the middle instead of pinching down to a point. */
function bowl(radius: number, deep: number, base: number) {
  const profile = [
    [0, 0, 0.5], [base, 0, 0.65], [base + 0.08, 0.1, 0.9], [0.99, 0.92, 1],
    [1, 1, 1.2], [0.96, 1, 1], [0.92, 0.8, 0.96], [base + 0.06, 0.27, 0.52],
    [base, 0.19, 0.36], [base - 0.04, 0.17, 0.45], [base - 0.08, 0.17, 0.85],
    [base - 0.12, 0.17, 0.61], [0.27, 0.17, 0.8], [0, 0.17, 0.6],
  ];
  const pan = turned(profile.map(([r, h]) => [r * radius, h * deep]), 40);
  const { position, uv } = pan.attributes;
  const tint = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const shade = profile[i % profile.length][2];
    tint.set([shade, shade, shade], i * 3);
    uv.setXY(i, 0.5 + position.getX(i) * 2.8, 0.5 + position.getZ(i) * 2.8);
  }
  return pan.setAttribute('color', new Attribute(tint, 3));
}

export function panRack(wall: Node, M: Mats, x: number, y: number): void {
  const { normalMap, normalScale, roughnessMap } = pbrMaterialMaps(hammered(), 1, 0.24);
  const beaten = { normalMap, normalScale, roughnessMap, metalness: 0.62, roughness: 0.95, vertexColors: true };
  const copper = new LitMaterial({ ...beaten, color: 0xe8844c });
  const iron = new LitMaterial({ ...beaten, color: 0x7c7774 });
  box(wall, 1.84, 0.098, 0.065, x, y - 0.049, 0.0325, M.oak);
  for (const dx of [-0.86, -0.35, 0.31, 0.86]) {
    box(wall, 0.045, 0.116, 0.013, x + dx, y - 0.058, 0.071, M.iron);
    part(wall, shapes.sphere(0.014, 8, 5), M.brass, [x + dx, y, 0.078]);
  }
  // The shallow skillet, deep copper pan and small saucepan have different shoulders.
  const pans = [
    [-0.61, 0.19, 0.29, 0.057, 0.74, iron],
    [-0.02, 0.26, 0.36, 0.104, 0.59, copper],
    [0.56, 0.16, 0.27, 0.088, 0.78, copper],
  ] as const;
  for (const [dx, radius, handle, depth, base, metal] of pans) {
    const pan = new Node();
    // The rail below projects 9 cm from the wall. Allow for the deepest bowl behind its rim.
    const reach = 0.212;
    pan.position.set(x + dx, y, reach);
    wall.add(pan);
    part(pan, shapes.cylinder(0.013, 0.013, reach + 0.032 - 0.065, 10), M.iron,
      [0, 0, (0.032 + 0.065 - reach) / 2], [FACE, 0, 0]);
    part(pan, shapes.sphere(0.02, 10, 6), M.brass, [0, 0, 0.032]);
    part(pan, shapes.torus(0.034, 0.008, 6, 16), M.brass, [0, -0.013, 0]);

    const neck = -0.045 - handle, centre = neck - radius;
    const grip = handle - 0.065;
    box(pan, 0.034, handle + 0.012, 0.025, 0, neck - 0.012, 0, M.iron);
    part(pan, turned([[0.018, 0], [0.032, 0.018], [0.028, 0.035], [0.022, grip * 0.5],
      [0.029, grip - 0.023], [0.028, grip - 0.012], [0.018, grip]], 12), M.oak, [0, neck + 0.065, 0]);
    for (const at of [neck + 0.073, -0.058]) {
      part(pan, shapes.cylinder(0.03, 0.03, 0.022, 12), M.brass, [0, at, 0]);
    }
    part(pan, bowl(radius, depth, base), metal, [0, centre, -depth], [FACE, 0, 0]);
    part(pan, shapes.torus(radius, 0.007, 6, 40), M.pewter, [0, centre, 0]);
    box(pan, 0.076, 0.071, 0.014, 0, neck - 0.04, 0.012, M.iron);
    for (const side of [-1, 1]) {
      part(pan, shapes.sphere(0.011, 8, 5), M.brass, [side * 0.021, neck - 0.017, 0.02]);
    }
  }
}

/** Six logs nested on a pair of iron dogs. Keep the middle of each trunk round for the
 *  contact between rows. Vary the bevel, the turn of the bark and the cut independently. */
export function firewood(g: Node, M: Mats, x: number, y: number, z: number): void {
  const oak = new LitMaterial({ ...pbrMaterialMaps(bark(), 1, 1.35), color: 0xffdfb6 });
  const heart = new LitMaterial({ map: endGrain(), roughness: 0.94 });
  const rng = mulberry(9371), radius = 0.082, rail = 0.018;
  for (const dz of [-0.125, 0.125]) {
    box(g, 0.53, rail, 0.034, x, y, z + dz, M.iron);
    for (const sign of [-1, 1]) {
      const post = x + sign * 0.256;
      box(g, 0.02, 0.175, 0.034, post, y + rail, z + dz, M.iron);
      part(g, shapes.sphere(0.023, 10, 6), M.brass, [post, y + 0.193, z + dz]);
      part(g, shapes.sphere(0.009, 8, 5), M.pewter, [post, y + 0.04, z + dz + 0.017]);
    }
  }
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
    const half = 0.186 + rng() * 0.053, cut = radius - 0.008 - rng() * 0.009;
    const log = new Node();
    log.position.set(x + (i * 2 + row - 2) * radius, y + rail + radius * (1 + row * Math.sqrt(3)), z);
    log.rotation.z = rng() * 2 * Math.PI;
    g.add(log);
    const trunk = turned([[cut, -half], [radius, -half + 0.014], [radius, 0],
      [radius, half - 0.014], [cut, half]], 24);
    const { position, uv } = trunk.attributes;
    for (let k = 0; k < position.count; k++) {
      const a = uv.getX(k) * 2 * Math.PI, along = position.getY(k);
      const r = 1 - 0.04 * (1 + Math.sin(9 * a + along * 5)) * Math.abs(along / half);
      position.setXYZ(k, position.getX(k) * r, along, position.getZ(k) * r);
      uv.setXY(k, uv.getX(k), along + 0.5);
    }
    trunk.computeVertexNormals();
    part(log, trunk, oak, [0, 0, 0], [FACE, 0, 0]);
    for (const side of [-1, 1]) {
      const end = shapes.circle(cut, 24);
      // Match the bark at the saw cut so the rim stays closed even seen side-on.
      const p = end.attributes.position;
      for (let k = 1; k < p.count; k++) {
        const a = Math.atan2(p.getX(k), -p.getY(k) * side);
        const r = 1 - 0.04 * (1 + Math.sin(9 * a + side * half * 5));
        p.setXYZ(k, p.getX(k) * r, p.getY(k) * r, 0);
      }
      part(log, end, heart, [0, 0, half * side], [side < 0 ? Math.PI : 0, 0, 0]);
    }
  }
}
