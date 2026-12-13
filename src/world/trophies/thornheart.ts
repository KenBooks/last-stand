// Elder Thornheart's crown. A cage of thorny roots around the sap stone, with blossoms along its branches.
import { DoubleSide, LitMaterial, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { bark, pbrMaterialMaps } from '../../core/textures';
import { leaf, organic, taperTube } from '../../entities/models/shapes';
import type { TrophyDef } from '../../data/houses';
import { glowOf, part, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
// A crown of blackthorn. Each tine grows from a knot on the main beam.
export const model: TrophyModel = (g: Node, def: TrophyDef) => {
  const maps = pbrMaterialMaps(bark(), 1, 1.8);
  const barkMat = new LitMaterial({
    color: def.colour, roughness: 0.92, normalMap: maps.normalMap, normalScale: new Vec2(2.3, 2.3),
  });
  const wood = new LitMaterial({ color: 0x624132, roughness: 0.86, normalMap: maps.normalMap });
  const leafy = new LitMaterial({ color: 0x448237, roughness: 0.8, side: DoubleSide });
  const flower = new LitMaterial({ color: 0xfff3c0, roughness: 0.76, side: DoubleSide });
  const heart = glowOf(def.trim, 1.1);
  const sap = new LitMaterial({ color: 0x357328, emissive: def.trim, emissiveIntensity: 0.22, flatShading: true });
  part(g, organic(shapes.icosahedron(1, 2), 0.12, 1.6, 5), wood, [0, -0.046, 0.071], [0, 0, 0], [0.182, 0.224, 0.092]);
  part(g, shapes.octahedron(1), sap, [0, -0.043, 0.156], [0, 0, 0], [0.113, 0.164, 0.089]);
  part(g, shapes.octahedron(1), heart, [0, -0.043, 0.208], [0, 0, 0], [0.054, 0.097, 0.062]).castShadow = false;
  for (const s of [-1, 1]) {
    const p = (x: number, y: number, z: number) => V(s * x, y, z);
    const limb = (points: Vec3[], r: number, pale = false) => {
      part(g, taperTube(points, t => r * (1 - t ** 1.35), points.length * 3, 7), pale ? barkMat : wood);
    };
    const beam = [p(0, -0.238, 0.087), p(0.136, -0.098, 0.146), p(0.148, 0.053, 0.129),
      p(0.234, 0.155, 0.099), p(0.329, 0.245, 0.118), p(0.383, 0.395, 0.106)];
    limb(beam, 0.053);
    limb([beam[1], p(0.174, 0.012, 0.162), beam[3], p(0.38, 0.177, 0.143), p(0.472, 0.238, 0.147)], 0.029, true);
    limb([beam[3], p(0.221, 0.268, 0.113), p(0.26, 0.369, 0.098), p(0.253, 0.465, 0.125)], 0.028);
    limb([beam[2], p(0.075, 0.128, 0.152), p(0.083, 0.25, 0.132), p(0.148, 0.426, 0.096)], 0.037, true);
    limb([beam[0], p(0.084, -0.149, 0.187), p(0.131, -0.051, 0.193), p(0.069, 0.049, 0.21),
      p(0.009, 0.152, 0.177), p(0.038, 0.307, 0.132)], 0.032, true);
    limb([beam[1], p(0.167, -0.176, 0.126), p(0.113, -0.283, 0.102), p(0.092, -0.37, 0.086)], 0.027);
    limb([beam[1], p(0.086, -0.173, 0.176), p(0.035, -0.242, 0.149), p(0, -0.404, 0.109)], 0.033, true);
    for (const [base, dx, dy] of [[beam[2], 0.155, -0.03], [beam[4], 0.097, 0.079],
      [beam[3], 0.076, 0.122], [beam[1], 0.093, -0.107], [p(0.093, 0.274, 0.129), 0.083, 0.046]] as const) {
      limb([base, base.clone().add(p(dx * 0.46, dy * 0.29, 0.034)), base.clone().add(p(dx, dy, 0.079))], 0.019);
    }
    // Five-petal blossoms break up the forks. Keep the outer spikes bare against the oak.
    for (const at of [beam[3], beam[4], p(0.256, 0.36, 0.103), p(0.099, 0.292, 0.124), beam[1]]) {
      for (let k = 0; k < 3; k++) {
        part(g, leaf(0.105, 0.046, 0.52, 0.25, 4), leafy, [at.x, at.y, at.z],
          [0.37, 0, s * (1.17 - k * 1.66)]).castShadow = false;
      }
      for (let k = 0; k < 5; k++) {
        part(g, leaf(0.042, 0.032, 0.21, -0.21, 4), flower, [at.x, at.y, at.z + 0.023],
          [0, 0, k * 1.257 + at.y * 7]).castShadow = false;
      }
      part(g, shapes.icosahedron(0.013), sap, [at.x, at.y, at.z + 0.027]).castShadow = false;
    }
  }
  part(g, taperTube([V(0, 0.11, 0.093), V(0, 0.22, 0.102), V(-0.025, 0.345, 0.117),
    V(0.008, 0.49, 0.085)], t => 0.034 * (1 - t), 14, 7), wood);
};
