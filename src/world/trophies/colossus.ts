// The Hollow Colossus. Keep the head in brute.ts's units so the jaw pivots under the heavy brow
// and both horns curl down as in the fight. Only the shoulders are cropped to fit the shield.
import { Color, Geometry, LitMaterial, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { grunge, pbrMaterialMaps, cracks } from '../../core/textures';
import { horn, organic } from '../../entities/models/shapes';
import { glowOf, part, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const boulder = (sx: number, sy: number, sz: number, seed: number): Geometry =>
  organic(shapes.icosahedron(1, 2), 0.18, 1.6, seed).scale(sx, sy, sz);

export const model: TrophyModel = (g, def, M) => {
  const maps = pbrMaterialMaps(grunge(), 2, 1);
  const skin = new LitMaterial({
    color: def.colour, roughness: 0.82, map: maps.map, normalMap: maps.normalMap, normalScale: new Vec2(2.2, 2.2),
    emissive: new Color(0x9a40ff), emissiveMap: cracks(8), emissiveIntensity: 2.2,
  });
  const rock = new LitMaterial({
    color: def.colour, roughness: 0.9, map: maps.map, normalMap: maps.normalMap, normalScale: new Vec2(2.5, 2.5),
    flatShading: true,
  });
  const ivory = new LitMaterial({ color: 0xbab7af, roughness: 0.45, metalness: 0.1, normalMap: maps.normalMap });
  const iron = new LitMaterial({ color: 0x57576b, metalness: 0.78, roughness: 0.53, normalMap: maps.normalMap });
  const crystal = new LitMaterial({
    color: def.trim, emissive: def.trim, emissiveIntensity: 1.15, roughness: 0.15, flatShading: true,
  });
  const eye = glowOf(0x9a40ff, 5);
  const heat = glowOf(0x9a40ff, 2.9);
  const head = new Node();
  head.scale.setScalar(1.19);
  head.position.set(0, -0.016, 0.19);
  g.add(head);
  part(head, boulder(0.15, 0.14, 0.15, 11), skin, [0, 0.07, 0.05]);
  part(head, boulder(0.16, 0.05, 0.08, 12), rock, [0, 0.13, 0.15], [0.3, 0, 0]);
  const jaw = new Node();
  jaw.position.set(0, 0.02, 0.05);
  jaw.rotation.x = 0.08;
  head.add(jaw);
  part(jaw, boulder(0.12, 0.05, 0.12, 13), skin, [0, -0.03, 0.08]);
  part(jaw, shapes.sphere(1, 10, 6), heat, [0, 0, 0.13], [0, 0, 0], [0.07, 0.015, 0.05]);
  for (const s of [-1, 1]) {
    part(head, shapes.sphere(0.024, 10, 8), eye, [s * 0.055, 0.095, 0.195], [0, 0, 0], [1.3, 0.7, 0.8]);
    part(jaw, horn(0.16, 0.024, 1.4, V(1, 0, 0), V(s * 0.15, 1, 0.3)), ivory, [s * 0.075, -0.01, 0.16]);
    part(head, horn(0.42, 0.05, 1.9, V(0, 0, -s), V(s, 0.35, 0.15), 6), ivory, [s * 0.13, 0.12, 0.02]);
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * Math.PI / 6;
    part(head, shapes.octahedron(0.05).scale(0.6, i === 0 ? 4.2 : 3 - Math.abs(i) * 0.3, 0.6), crystal,
      [Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.06 + 0.02], [0, 0, -Math.sin(a) * 0.5]).castShadow = false;
  }

  // The split chest, molten core and mismatched pauldrons make the head recognisable from across the hall.
  part(g, boulder(0.245, 0.212, 0.102, 8), skin, [0, -0.11, 0.086]);
  for (const s of [-1, 1]) {
    part(g, boulder(0.149, 0.074, 0.069, 9), skin, [s * 0.146, -0.132, 0.136], [0, 0, s * 0.49]);
    part(g, shapes.octahedron(1), crystal, [s * 0.258, 0.087, 0.07], [0, 0, -s * 0.31],
      [0.039, 0.194, 0.042]).castShadow = false;
  }
  // The second rank of crystals grows behind the crown, as on the Colossus's back.
  part(g, boulder(0.181, 0.123, 0.057, 10), skin, [0, 0.069, 0.055]);
  for (const [x, y, angle] of [[-0.166, 0.228, 0.35], [-0.09, 0.26, 0.08], [0.064, 0.276, -0.42], [0.164, 0.206, -0.19]]) {
    part(g, shapes.octahedron(1), crystal, [x, y, 0.055], [0, 0, angle], [0.048, 0.17, 0.039]).castShadow = false;
  }
  part(g, shapes.icosahedron(0.045, 1), heat, [0, -0.207, 0.164]);
  part(g, shapes.torus(0.05, 0.009, 7, 20), iron, [0, -0.207, 0.175]);
  part(g, boulder(0.105, 0.125, 0.086, 14), rock, [-0.266, -0.076, 0.094]);
  for (let i = 0; i < 3; i++) {
    const r = 0.132 - i * 0.014, y = -0.071 - i * 0.049;
    part(g, shapes.sphere(r, 16, 8, 0, Math.PI * 2, 0, 1.32), iron,
      [0.238 + i * 0.018, y, 0.116], [0, 0, -0.45 - i * 0.2]);
    part(g, shapes.icosahedron(0.011, 1), M.brass, [0.268 + i * 0.022, y + 0.043, 0.114 + r * 0.93]);
    part(g, organic(shapes.cone(0.037, 0.151 - i * 0.027, 5), 0.01, 12, 20 + i), rock,
      [-0.247 - i * 0.047, 0.043 - i * 0.025, 0.095], [0, 0, 0.4 + i * 0.15]);
  }
};
