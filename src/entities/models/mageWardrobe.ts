// Worn Mage items share the existing grip, finger, book and coat joints.
// Merge the static parts of each variant by material, then switch its mount.
import { Attribute, type Geometry, type Material, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Gear, Slot } from '../../types';
import { clamp, lerp, smooth, TAU } from '../../util';
import { belt, disc, gem, plate, taperTube, type SurfaceFn } from './armor';
import type { Hand } from './hands';
import { lozenge } from './mageRegalia';
import { joint, type Joints } from './rig';
import { lathe, Sculpt } from './shapes';
import { tunicFront } from './tunic';

interface Fabrics {
  gold: Material; brass: Material; silver: Material; stone: Material; bezel: Material;
  paper: Material; leather: Material; coat: Material; wood: Material;
}

export function* wardrobe(j: Joints, left: Hand, book: Node, bookTop: Vec3, turn: number, staff: Node, m: Fabrics) {
  const { gold, brass, silver, stone, bezel, paper, leather, coat, wood } = m;
  const mounts = new Map<Slot, Node[]>();
  const mount = (slot: Slot, base: string, parent: Node) => {
    const node = joint(parent);
    node.visible = false;
    node.name = base;
    const set = mounts.get(slot) ?? [];
    set.push(node);
    mounts.set(slot, set);
    return node;
  };
  const s = new Sculpt();
  // Match the coat harness' weights at the waist. Otherwise the panel's
  // bottom swings through the coat whenever he twists to cast.
  const layer = (geo: Geometry, material: Material, parent: Node) => {
    if (!mounts.get('chest')?.includes(parent)) return s.add(geo, material, parent);
    const p = geo.attributes.position;
    const weights = Float32Array.from({ length: p.count }, (_, i) => smooth(clamp((0.06 - p.getY(i)) / 0.12, 0, 1)));
    geo.setAttribute('skinK', new Attribute(weights, 1));
    return s.skinChain(geo, material, parent, [j.chest, j.spine]);
  };
  const line = (parent: Node, points: Vec3[], r: number, metal = gold) =>
    layer(taperTube(points, () => r, points.length - 1, 5), metal, parent);

  // The first phalanx, just past the web. +Z is the back of the finger.
  const finger = left.f[2];
  for (const base of ['Ring', 'Band', 'Signet', 'Loop']) {
    const node = mount('ring', base, finger.j[0]);
    node.position.y = -finger.len[0] * 0.51;
    const signet = base === 'Signet', plain = base === 'Band';
    const r = finger.r * 1.14;
    if (base === 'Loop') {
      for (const tilt of [-0.2, 0.2]) s.add(shapes.torus(r, 0.00135, 5, 16).rotateX(Math.PI / 2 + tilt), gold, node);
    } else {
      s.add(belt(r, r, 0, signet ? 0.009 : 0.006, 0.0016, 0, 16), plain ? silver : gold, node);
      if (plain) s.add(shapes.torus(r + 0.0016, 0.0008, 4, 16).rotateX(Math.PI / 2), gold, node);
      else {
        s.add(disc(signet ? 0.0078 : 0.0052, 0.003, 10), signet ? gold : silver, node, [0, 0, r + 0.002]);
        if (signet) s.add(lozenge(0.012), bezel, node, [0, 0, r + 0.004]);
        else s.add(gem(0.0046), stone, node, [0, 0, r + 0.004]);
      }
    }
  }
  yield;
  // The chain follows the convex chest between the lapels. The shorter
  // choker has a broad ribbon and a small stamped drop.
  for (const base of ['Amulet', 'Pendant', 'Talisman', 'Choker']) {
    const node = mount('amulet', base, j.chest);
    const choker = base === 'Choker', charm = base === 'Talisman';
    const y = choker ? 0.164 : base === 'Pendant' ? 0.068 : 0.106;
    for (const side of [-1, 1]) {
      const chain = (k: number, offset = 0) => tunicFront(side * (0.006 + k * 0.086),
        lerp(y + 0.019, 0.302, k ** 1.42) + offset, 0.029 - 0.034 * k ** 6);
      if (choker) {
        const ribbon: SurfaceFn = (u, v, out) => out.copy(chain(u, 0.018 * v));
        s.add(plate(ribbon, 12, 1, 0.003), leather, node);
      }
      line(node, Array.from({ length: 13 }, (_, i) => chain(i / 12)), charm ? 0.0033 : 0.0022, charm ? leather : gold);
      if (base === 'Amulet') for (let i = 1; i < 6; i++) s.add(shapes.octahedron(0.005), brass, node, chain(i / 6).toArray());
    }
    const at = tunicFront(0, y, 0.029);
    if (charm) {
      for (const side of [-1, 0, 1]) {
        s.add(lathe([[0.001, -0.033], [0.009, 0.009], [0.008, 0.02]], 6), paper, node,
          [side * 0.018, y + Math.abs(side) * 0.009, at.z], [0, 0, side * 0.27]);
        s.add(disc(0.009, 0.006, 8), brass, node, [side * 0.015, y + 0.018, at.z + 0.004]);
      }
    } else if (base === 'Pendant') {
      s.add(lozenge(0.077), bezel, node, at.toArray(), [0, 0, 0], [0.59, 1, 1]);
      s.add(gem(0.01), stone, node, [0, y, at.z + 0.013], [0, 0, 0], [1, 1.65, 1]);
    } else {
      const r = choker ? 0.017 : 0.032;
      s.add(disc(r, 0.009, 16), choker ? silver : brass, node, at.toArray());
      s.add(shapes.torus(r * 0.83, 0.0025, 5, 16), gold, node, [0, y, at.z + 0.006]);
      s.add(gem(0.55 * r), stone, node, [0, y, at.z + 0.008]);
    }
  }
  yield;

  // Tome uses the existing bound volume. Alternatives pivot about the same
  // hanging point when he sits, leaving the casting hand free.
  for (const base of ['Orb', 'Focus', 'Codex', 'Lantern']) {
    const node = mount('offhand', base, book);
    node.position.copy(bookTop);
    node.rotation.y = turn;
    s.add(shapes.torus(0.024, 0.004, 5, 12), brass, node, [0, -0.016, 0]);
    if (base === 'Codex') {
      s.add(shapes.box(0.18, 0.144, 0.047), paper, node, [0, -0.11, 0]);
      for (const z of [-0.028, 0.028]) s.add(shapes.box(0.188, 0.15, 0.009), silver, node, [0, -0.11, z]);
      for (const x of [-0.07, 0.07]) s.add(shapes.box(0.012, 0.156, 0.073), brass, node, [x, -0.11, 0]);
      s.add(lozenge(0.101), bezel, node, [0, -0.11, 0.034]);
    } else if (base === 'Lantern') {
      s.add(lathe([[0.06, -0.202], [0.068, -0.185], [0.055, -0.175], [0.055, -0.083], [0.077, -0.079], [0.016, -0.032]], 6), brass, node, [0, 0, 0.028]);
      s.add(lathe([[0.056, -0.174], [0.056, -0.084]], 6), stone, node, [0, 0, 0.028]);
      for (let i = 0; i < 6; i++) {
        const a = TAU * i / 6;
        s.add(shapes.cylinder(0.005, 0.005, 0.108, 5), gold, node, [0.056 * Math.sin(a), -0.13, 0.028 + 0.056 * Math.cos(a)]);
      }
    } else if (base === 'Orb') {
      s.add(shapes.sphere(0.071, 12, 8), stone, node, [0, -0.113, 0.041]);
      for (const angle of [0, -0.95, 0.95]) s.add(shapes.torus(0.076, 0.005, 5, 18), brass, node,
        [0, -0.113, 0.041], [0, angle, 0]);
    } else {
      s.add(shapes.octahedron(0.09), stone, node, [0, -0.117, 0.015], [0, 0, 0], [0.56, 1, 0.5]);
      s.add(shapes.torus(0.079, 0.008, 5, 4), gold, node, [0, -0.117, 0.015], [0, 0, 0], [1, 1.32, 1]);
    }
  }
  yield;

  // Layers over the fitted coat. Garb uses the short tunic hem instead.
  for (const base of ['Vestments', 'Mantle', 'Raiment', 'Garb']) {
    const node = mount('chest', base, j.chest);
    const vest = base === 'Vestments', cloak = base === 'Mantle', garb = base === 'Garb';
    for (const side of [-1, 1]) {
      const panel: SurfaceFn = (u, v, out) => {
        const y = lerp(cloak ? 0.258 : 0.288, cloak ? 0.16 : -0.132, v);
        const x = vest ? (0.042 + 0.004 * Math.sin(Math.PI * v)) * u : cloak ? 0.182 * u : garb ? lerp(0.088, -0.04, v) + u * 0.031 : (0.105 - 0.076 * v) * u;
        return out.copy(tunicFront(side * x, y + (cloak ? 0.052 * u ** 2 : 0), 0.014 + 0.006 * u + 0.008 * v ** 5 - (cloak ? 0 : 0.012 * (1 - v) ** 18)));
      };
      if (!garb || side === 1) {
        layer(plate(panel, 6, 10, 0.004), vest ? paper : cloak ? coat : garb ? leather : silver, node);
        for (const u of (garb || side === 1 ? [0, 1] : [1])) line(node, Array.from({ length: 11 }, (_, i) => panel(u, i / 10, new Vec3())), 0.0026);
      }
      if (garb && side === 1) s.add(lozenge(0.042), bezel, node, panel(0.5, 0.26, new Vec3()).toArray());
      if (cloak) {
        line(node, Array.from({ length: 11 }, (_, i) => panel(i / 10, 1, new Vec3())), 0.004);
        s.add(lozenge(0.05), bezel, node, panel(0.67, 0.78, new Vec3()).toArray(), [0, side * 0.55, 0]);
      } else if (!garb) {
        for (const v of [0.34, 0.53, 0.72, 0.91]) {
          line(node, [0, 0.5, 1].map(u => panel(u, v + (vest ? 0.043 * (1 - Math.abs(2 * u - 1)) : 0.064 * (1 - u)), new Vec3())), vest ? 0.0035 : 0.0048);
        }
      }
    }
  }
  yield;
  for (const [side, elbow] of [[1, j.elbowL], [-1, j.elbowR]] as const) {
    for (const base of ['Wraps', 'Grips', 'Handguards']) {
      const node = mount('hands', base, elbow);
      if (base === 'Wraps') {
        for (let k = 0; k < 7; k++) {
          const r = 0.036 + k * 0.00255;
          s.add(belt(r, r - 0.007 + k * 0.001, -0.257 + k * 0.02, 0.026, 0.004, 0.009 * Math.sin(k), 12), paper, node);
        }
      } else if (base === 'Grips') {
        for (const y of [-0.213, -0.255]) s.add(belt(0.042, 0.037, y, 0.034, 0.005, 0, 12), leather, node);
        for (const y of [-0.2, -0.264]) s.add(belt(0.046, 0.041, y, 0.007, 0.004, 0, 12), gold, node);
      } else {
        for (let k = 0; k < 3; k++) {
          const r = 0.044 + k * 0.006;
          s.add(lathe([[r, 0], [r + 0.007, 0.046], [r + 0.005, 0.051]], 12), silver, node, [0, -0.27 + k * 0.049, 0]);
          s.add(belt(r + 0.007, r + 0.007, -0.225 + k * 0.049, 0.008, 0.002, 0, 12), gold, node);
        }
        s.add(lozenge(0.063), bezel, node, [side * 0.057, -0.19, 0], [0, side * Math.PI / 2, 0]);
      }
    }
  }
  yield;

  // The same school cut, shot origin and animation travel to the end of
  // each haft. Leave room inside the cage for the rotating satellites.
  const cuts = [
    { base: 'Wand', foot: -0.14, top: 0.34, scale: 0.38, tines: 0 },
    { base: 'Rod', foot: -0.42, top: 0.46, scale: 0.64, tines: 0 },
    { base: 'Spire', foot: -1.06, top: 0.68, scale: 1, tines: 3 },
    { base: 'Scepter', foot: -0.26, top: 0.44, scale: 0.65, tines: 6 },
  ];
  for (const { base, foot, top, scale, tines } of cuts) {
    const node = mount('weapon', base, staff);
    const wand = base === 'Wand', rod = base === 'Rod';
    const metal = rod || base === 'Spire' ? silver : gold;
    const end = wand ? 0.012 : 0.026;
    s.add(lathe([[0.024, foot + 0.024], [0.026, -0.08], [0.026, 0.08], [end, top]], 12), rod ? silver : wood, node);
    s.add(lathe([[0.004, foot], [0.032, foot + 0.022], [0.027, foot + 0.058]], 10), brass, node);
    for (const y of [-0.079, 0.078]) s.add(belt(0.026, 0.026, y, 0.019, 0.005, 0, 12), brass, node);
    s.add(lathe([[end, -0.065], [end + 0.008, -0.059], [end + 0.002, -0.04],
      [0.068 * scale, -0.012], [0.065 * scale, 0], [0.001, 0.012]], 10), metal, node, [0, top, 0]);
    if (rod) {
      for (const side of [-1, 1]) {
        line(node, [new Vec3(0, top - 0.02, 0), new Vec3(side * 0.103, top + 0.026, 0),
          new Vec3(side * 0.115, top + 0.24 * scale, 0)], 0.009, silver);
      }
      for (const angle of [-0.38, 0.38]) s.add(shapes.torus(0.115, 0.006, 5, 20), gold, node,
        [0, top + 0.24 * scale, 0], [Math.PI / 2 + angle, 0, 0]);
    }
    for (let i = 0; i < tines; i++) {
      const a = TAU * i / tines;
      const p = (r: number, h: number) => new Vec3(Math.sin(a) * scale * r, top + h * scale, Math.cos(a) * scale * r);
      const crown = base === 'Scepter';
      s.add(taperTube([p(0.043, -0.028), p(0.153, 0.056), p(0.17, 0.19), crown ? p(0.146, 0.28) : p(0.15, 0.5)],
        t => scale * (0.026 - 0.024 * t), 6, 5), metal, node);
      s.add(shapes.octahedron(0.024 * scale), brass, node, p(0.153, 0.056).toArray(), [0, a, 0], [1, 1.75, 1]);
    }
    yield;
  }
  s.build();
  return {
    parts: (slot: Slot) => mounts.get(slot) ?? [],
    set(gear: Gear, gloved: boolean) {
      for (const [slot, nodes] of mounts) {
        const base = slot === 'weapon' ? gear.weapon : gear.bases?.[slot];
        for (const node of nodes) {
          node.visible = node.name === base && (slot !== 'chest' || gear.chest) && (slot !== 'hands' || gear.hands);
          if (slot === 'ring') node.scale.setScalar(gloved ? 1.1 : 1);
        }
      }
      return cuts.find(c => c.base === gear.weapon);
    },
  };
}
