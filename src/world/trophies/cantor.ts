// The Ossuary Cantor's trophy (data/foes/cantor.ts, a cabinet trophy): its long skull, mounted on a brass cradle, its
// grave light still in the sockets. The skull is the crypt's (world/skull.ts: a distance field meshed with surface
// nets, its hollows darkened in its vertex colours), made the Cantor's own way (entities/models/cantor.ts: a heavier
// brow, deep sockets with a small glow far in them, sharp cheekbones over hollow cheeks and a crack over the
// crown), a part of its size, with the jaw it wears hanging open on its hinges (models/ossuary.ts); the crown of
// bone spikes stands behind it, and a fold of its grave cloth lies beneath. Nothing of the Cantor's own chunk is
// loaded for it (entities/bosses/, the fight's alone).
import { Box3, Color, Geometry, LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { capsule, ellipsoid, fieldOf, IDENTITY, type Part, type Shape } from '../../entities/models/sdf';
import { netGeometry, skullParts } from '../../world/skull';
import { jaw as sculptedJaw, JAW_HINGE, SKULL_EYE, SKULL_NECK } from '../../entities/models/ossuary';
import type { TrophyDef } from '../../data/houses';
import type { Mats } from '../rooms';
import { turned } from '../decorKit';
import { glowOf, part, type TrophyModel } from '../trophyKit';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
/** the grid a skull is meshed on (m), the crypt's own: 4.4k triangles each (at 11 mm its sockets were lost) */
const SKULL_CELL = 0.008;
/** the Cantor's skull drawn at this size against the crypt's (a man's) */
const SKULL_K = 1.06;
/** the crown's hoop behind the skull: its radius, the height of its middle and how far back it stands (m) */
const CROWN = { r: 0.115, y: 0.189, z: -0.092 };
/** the Cantor's own skull: the crypt's with a heavier brow, deep sockets, sharp cheekbones over hollow cheeks and a
 *  crack across its crown, meshed on `cell` in the crypt's skull's space (m, a man's) */
function cantorSkull(cell: number): Geometry {
  const parts: Part[] = skullParts();
  const join = (shape: Shape, blend: number) => parts.push({ shape, frame: IDENTITY, blend, bones: [] });
  const cut = (shape: Shape, blend: number) => parts.push({ shape, frame: IDENTITY, blend, cut: true, bones: [] });
  join(ellipsoid(0, 0.089, 0.068, 0.061, 0.014, 0.022), 0.012);
  for (const s of [-1, 1]) {
    join(ellipsoid(s * 0.053, 0.056, 0.046, 0.024, 0.018, 0.028), 0.01);
    cut(ellipsoid(s * 0.028, 0.064, 0.084, 0.021, 0.021, 0.032), 0.006);
    cut(ellipsoid(s * 0.049, 0.028, 0.05, 0.012, 0.012, 0.02), 0.01);
  }
  cut(capsule(V(-0.03, 0.17, -0.03), V(-0.012, 0.15, 0.04), 0.004), 0.002);
  cut(capsule(V(-0.012, 0.15, 0.04), V(-0.02, 0.112, 0.07), 0.004), 0.002);
  return netGeometry(fieldOf(parts), new Box3(V(-0.095, -0.012, -0.13), V(0.095, 0.19, 0.135)), cell, cell * 0.75);
}

/** The Ossuary Cantor's skull on its cradle, its crown behind it. */
export const model: TrophyModel = (g: Node, def: TrophyDef, M: Mats) => {
  // (its bones a shade warmer and brighter than the crypt's own: in the room's firelight a cold grey read as a stone)
  const bone = new LitMaterial({
    color: new Color(def.colour).multiplyScalar(1.15), roughness: 0.78, vertexColors: true,
  });
  const bronze = new LitMaterial({ color: 0xce9044, metalness: 0.55, roughness: 0.45 });
  const grave = glowOf(def.trim, 1.4);
  const cloth = new LitMaterial({ color: 0x321829, roughness: 0.95 });

  // the cradle: a brass stand with a ring the skull's neck rests in, its two arms rising behind the skull to hold the
  // crown's hoop at its sides
  part(g, turned([[0.114, 0], [0.119, 0.008], [0.105, 0.017], [0.081, 0.021], [0.06, 0.041],
    [0.028, 0.044], [0.018, 0.063], [0.018, 0.112], [0.035, 0.119], [0, 0.119]], 24), bronze);
  part(g, turned([[0.104, 0.017], [0.087, 0.034], [0.069, 0.041]], 24), cloth);
  part(g, shapes.torus(0.031, 0.008, 7, 24).rotateX(Math.PI / 2), cloth, [0, 0.12, 0]);
  for (const s of [-1, 1]) {
    part(g, taperTube([V(s * 0.045, 0.03, -0.01), V(s * 0.107, 0.09, -0.06), V(s * CROWN.r, CROWN.y, CROWN.z)],
      (t) => 0.008 * (1 - t * 0.3), 8, 5), bronze);
  }

  // the skull, its neck in the ring and its face turned a little to the light
  const skull = new Node();
  skull.position.set(0, 0.145, 0.012);
  skull.rotation.set(-0.1, 0.1, 0);
  g.add(skull);
  // The grave cloth runs up the post behind the jaw, leaving the teeth outlined in the mouth.
  part(skull, shapes.sphere(1, 12, 8), cloth, [0, -0.044, 0.058], [0, 0, 0], [0.041, 0.034, 0.022]);
  const k = SKULL_K;
  // (the skull's own space moved so its neck sits at the origin and grown to the trophy's size)
  part(skull, cantorSkull(SKULL_CELL).translate(-SKULL_NECK[0], -SKULL_NECK[1], -SKULL_NECK[2]).scale(k, k, k), bone);
  // (the jaw on its hinges, hanging open: the Cantor's own hangs as it chants)
  part(skull, sculptedJaw(0.0065).translate(-JAW_HINGE[0], -JAW_HINGE[1], -JAW_HINGE[2]).scale(k, k, k), bone,
    [0, (JAW_HINGE[1] - SKULL_NECK[1]) * k, (JAW_HINGE[2] - SKULL_NECK[2]) * k], [0.27, 0, 0]);
  // (the grave light deep in each socket, as the Cantor's own eyes)
  for (const s of [-1, 1]) {
    const at: [number, number, number] = [
      (s * SKULL_EYE[0] - SKULL_NECK[0]) * k,
      (SKULL_EYE[1] - 0.002 - SKULL_NECK[1]) * k,
      (SKULL_EYE[2] - 0.014 - SKULL_NECK[2]) * k,
    ];
    part(skull, shapes.sphere(0.009 * k, 8, 6), grave, at).castShadow = false;
  }

  // its crown behind the skull, as the Cantor wears it: a hoop of bronze stood upright, bone spikes rising from its upper
  // half as a halo, the cradle's arms holding it at its sides
  part(g, shapes.torus(CROWN.r, 0.011, 7, 36), bronze, [0, CROWN.y, CROWN.z]);
  part(g, shapes.torus(CROWN.r - 0.014, 0.004, 5, 36), bronze, [0, CROWN.y, CROWN.z]);
  const ivory = new LitMaterial({ color: def.colour, roughness: 0.75 });
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.245, long = i % 2 ? 0.055 : 0.114 - Math.abs(i) * 0.006;
    const ray = new Node();
    ray.position.set(Math.sin(a) * CROWN.r, CROWN.y + Math.cos(a) * CROWN.r, CROWN.z);
    ray.rotation.z = -a;
    g.add(ray);
    part(ray, taperTube([V(0, 0, 0), V(0, long * 0.57, 0.004), V(0, long, -0.017)],
      t => 0.014 * (1 - t ** 1.6), 7, 6), ivory);
    part(ray, shapes.octahedron(1), bronze, [0, 0.004, 0.006], [0, 0, 0], [0.018, 0.032, 0.013]);
    if (i % 2 === 0) part(ray, shapes.octahedron(1), grave, [0, 0.004, 0.018], [0, 0, 0], [0.006, 0.013, 0.005]);
  }
};
