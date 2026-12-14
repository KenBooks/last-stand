// A false stone in the lintel of the library fire. Coordinates in this frame
// run across the hearth, up from the floor and out from the east wall.
import { LitMaterial, Mesh, Node, Vec3 } from '../../engine/api';
import { cylinder, torus, box as block } from '../../engine/api/shapes';
import { mergeGeometries } from '../../engine/api/geometry';
import { box, keepApart, type Mats } from '../rooms';

export const LOCK = new Vec3(-0.63, 1.175, 0.858);
export const RELIC = new Vec3(-0.29, 1.176, 0.725);
export interface HearthKey {
  frame: Node; slab: Mesh; latch: Node; plain: Mesh;
}

export function hearthKey(g: Node, at: Vec3, m: Mats): HearthKey {
  const frame = new Node();
  frame.name = 'library mantel';
  frame.position.copy(at);
  frame.rotation.y = -Math.PI / 2;
  g.add(frame);
  // Back, reveal and shelf sit just forward of the chimney breast (0.634 m).
  box(frame, 1.97, 0.34, 0.014, 0, 1.005, 0.645, m.dark);
  for (const y of [1.005, 1.304]) box(frame, 1.98, 0.041, 0.202, 0, y, 0.746, m.hearthStone);
  for (const x of [-0.974, 0.974, -0.525, -0.055, 0.405]) {
    box(frame, 0.028, 0.255, 0.136, x, 1.047, 0.72, m.stone, false);
  }
  // Midnight-blue lining with a gilt double rule and corner diamonds.
  const lining = new LitMaterial({ color: 0x142444, emissive: 0x060e21, roughness: 0.94 });
  box(frame, 0.436, 0.247, 0.007, RELIC.x, 1.051, 0.658, lining);
  for (const side of [-1, 1]) {
    for (const inset of [0, 0.007]) {
      box(frame, 0.403 - inset * 2, 0.0024, 0.002, RELIC.x, 1.174 + side * (0.102 - inset), 0.664, m.brass);
      box(frame, 0.0025, 0.203 - inset * 2, 0.002, RELIC.x + side * (0.201 - inset), 1.074 + inset, 0.664, m.brass);
    }
    for (const sy of [-1, 1]) {
      box(frame, 0.016, 0.016, 0.004, RELIC.x + side * 0.191, 1.167 + sy * 0.091, 0.666, m.brass).rotation.z = Math.PI / 4;
    }
  }
  // Two brass hooks in the recess, under the neck and the ward.
  for (const x of [-0.32, -0.233]) {
    box(frame, 0.008, 0.008, 0.11, x, 1.157, 0.70, m.brass);
    box(frame, 0.008, 0.021, 0.009, x, 1.157, 0.751, m.brass);
  }
  for (const [x, width] of [[-0.755, 0.45], [0.175, 0.45], [0.694, 0.57]]) {
    box(frame, width, 0.25, 0.06, x, 1.05, 0.815, m.stone, false);
  }
  const slab = box(frame, 0.456, 0.25, 0.058, RELIC.x, 1.05, 0.816, m.stone, false);
  slab.name = 'sliding firestone';
  slab.castShadow = false;
  keepApart(slab);
  const latch = new Node();
  latch.position.copy(LOCK);
  frame.add(latch);
  const escutcheon = new Mesh(cylinder(0.039, 0.044, 0.015, 8).rotateX(Math.PI / 2), m.iron);
  escutcheon.position.z = -0.006;
  latch.add(escutcheon);
  latch.add(new Mesh(torus(0.033, 0.002, 5, 20), m.brass));
  const hole = new Mesh(cylinder(0.009, 0.009, 0.004, 12).rotateX(Math.PI / 2), m.dark);
  hole.position.z = 0.003;
  latch.add(hole);
  box(latch, 0.009, 0.024, 0.004, 0, -0.023, 0.003, m.dark);
  keepApart(latch);
  // One plain iron bow at the origin. The last 37 mm disappear into the slot.
  const plain = new Mesh(mergeGeometries([
    torus(0.021, 0.004, 6, 20),
    cylinder(0.0048, 0.0048, 0.11, 10).rotateZ(-Math.PI / 2).translate(0.073, 0, 0),
    block(0.022, 0.017, 0.006).translate(0.111, -0.01, 0),
  ].map(geo => geo.toNonIndexed())), m.pewter);
  plain.name = 'plain hearth key';
  plain.visible = false;
  frame.add(plain);
  keepApart(plain);
  return { frame, plain, slab, latch };
}
