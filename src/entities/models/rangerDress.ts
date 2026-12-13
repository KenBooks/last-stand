// The trailcoat's raised details. Cloth carries the embroidery, the brass
// catches light along the creases of the leaves.
import { Node, Vec3, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { belt, plate, strap, type SurfaceFn } from './armor';
import { joint, type Joints } from './rig';
import { rings, necklaces } from './mageJewelry';
import type { Hand } from './hands';
import { Sculpt } from './shapes';
import { tunicFront } from './tunic';
import type { Gear, MaterialKit, Slot } from '../../types';

export function sprig(s: Sculpt, node: Node, metal: Material, size: number) {
  for (const d of [-1, 0, 1]) {
    const leaf: SurfaceFn = (u, v, p) => p.set(
      size * (0.38 * d * v + (u - 0.5) * 0.34 * Math.sin(v * Math.PI)),
      size * v * (d ? 0.68 : 1),
      size * (0.08 * (1 - Math.abs(2 * u - 1)) + (d ? 0 : 0.04)) * Math.sin(v * Math.PI));
    s.add(plate(leaf, 2, 4, 0), metal, node);
  }
}

export function* trailGear(j: Joints, left: Hand, kit: MaterialKit, leather: Material, trim: Material, gold: Material) {
  const s = new Sculpt();
  const slots = new Map<Slot, Node[]>();
  const mount = (slot: Slot, name: string, parent: Node) => {
    const n = joint(parent);
    n.name = name;
    const items = slots.get(slot) ?? [];
    items.push(n); slots.set(slot, items);
    return n;
  };
  const metals = { gold, leather, steel: kit.std({ color: 0x42454b, metalness: 0.68 }),
    silver: kit.std({ color: 0xd8d0bd, metalness: 0.74 }), crimson: kit.std({ color: 0x5d1923 }),
    amber: kit.std({ color: 0xff8129, roughness: 0.18, metalness: 0.42 }),
    stone: kit.std({ color: 0xb92328, roughness: 0.18, metalness: 0.32 }) };
  rings(s, left, (base, parent) => mount('ring', base, parent), metals);
  yield;
  necklaces(s, j.chest, (base, parent) => mount('amulet', base, parent), metals);
  yield;
  const coat = mount('chest', 'Trailcoat', j.chest);
  const pin = joint(coat);
  pin.position.copy(tunicFront(-0.098, 0.231, 0.056)); pin.rotation.set(-0.43, -0.34, -0.26);
  sprig(s, pin, gold, 0.057);
  // The pouch turns around the hip, inside the resting arm's sweep.
  const bag = mount('chest', 'Trailcoat', j.spine);
  bag.position.set(-0.118, 0.053, 0.137); bag.rotation.y = -0.62;
  const surface: SurfaceFn = (u, v, p) => p.set((u - 0.5) * (0.12 - 0.014 * v),
    0.052 - v * 0.135 + 0.014 * v * (2 * u - 1) ** 4, 0.026 * Math.sin(Math.PI * v) - 0.012 * (2 * u - 1) ** 4);
  s.add(plate(surface, 6, 5, 0.028, undefined, new Vec3(0, 0, -0.1)), leather, bag);
  const flap: SurfaceFn = (u, v, p) => surface(u, v * (0.59 - 0.12 * (2 * u - 1) ** 2), p).setZ(p.z + 0.009);
  s.add(plate(flap, 6, 3, 0.005, undefined, new Vec3(0, 0, -0.1)), trim, bag);
  const badge = joint(bag, 0, -0.021, 0.039);
  sprig(s, badge, gold, 0.039);
  s.add(shapes.box(0.014, 0.045, 0.008), trim, bag, [0, -0.045, 0.025], [0.28, 0, 0]);
  yield;
  const crests: Node[] = [];
  const jewels: Node[] = [];
  for (const elbow of [j.elbowR, j.elbowL]) {
    const guard = mount('hands', 'Bowguards', elbow);
    for (const [y, rx, rz] of [[-0.13, 0.056, 0.055], [-0.222, 0.043, 0.034]]) {
      s.add(belt(rx, rz, y, 0.018, 0.005, 0, 14), trim, guard);
      s.add(belt(rx + 0.003, rz + 0.003, y, 0.003, 0.002, 0, 14), gold, guard);
    }
    const lace = mount('hands', 'Lacing', elbow);
    const crest = joint(lace, 0, -0.182, 0.048);
    crests.push(crest);
    crest.rotation.x = 0.22;
    s.add(shapes.octahedron(0.021), metals.silver, crest, [0, 0, 0], [0, 0, 0], [1, 1.6, 0.3]);
    const jewel = joint(crest);
    jewels.push(jewel);
    s.add(shapes.octahedron(0.012), metals.amber, jewel, [0, 0, 0.006], [0, 0, 0], [1, 1.55, 0.4]);
    for (const sign of [-1, 1]) for (let row = 0; row < 3; row++) {
      const points = Array.from({ length: 6 }, (_, i) => {
        const t = (row + i / 5) / 3, a = (i / 5 - 0.5) * sign * 1.34;
        return new Vec3((0.056 - 0.011 * t) * Math.sin(a), -0.13 - t * 0.092, (0.055 - 0.019 * t) * Math.cos(a));
      });
      s.add(strap(points, 0.004, 0.0015), gold, lace);
    }
  }
  s.build();
  return {
    parts: (slot: Slot) => slots.get(slot) ?? [],
    set(gear: Gear, rank: number, guards: number) {
      for (const [slot, nodes] of slots) for (const n of nodes) {
        n.visible = slot === 'hands' ? gear.hands : slot === 'chest' ? gear.chest : n.name === gear.bases?.[slot];
        if (n.name === 'Lacing') {
          n.visible = gear.hands && guards >= 2;
        }
        if (slot === 'ring') n.scale.setScalar(gear.hands ? 1.09 : 1);
        if (slot === 'amulet' && n.name !== 'Choker') n.scale.z = 1.1;
      }
      for (const crest of crests) crest.visible = guards >= 3;
      for (const jewel of jewels) jewel.visible = guards >= 5;
      pin.visible = gear.chest;
      badge.visible = rank >= 1;
    },
  };
}
