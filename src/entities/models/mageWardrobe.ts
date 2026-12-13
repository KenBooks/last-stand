// Worn Mage items share the existing grip, finger, book and coat joints.
// Merge the static parts of each variant by material, then switch its mount.
import { type Geometry, type Material, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import type { Gear, Slot } from '../../types';
import { clamp, lerp, smooth, TAU } from '../../util';
import { belt, gem, plate, taperTube, type SurfaceFn } from './armor';
import type { Hand } from './hands';
import { necklaces, rings } from './mageJewelry';
import { beltLine, facingUV, ribbonUV, waistBlend } from './mageBrocade';
import { lozenge } from './mageRegalia';
import { joint, type Joints } from './rig';
import { lathe, Sculpt } from './shapes';
import { tunicBack, tunicFront } from './tunic';

// Latitude bands meet at the same longitude on either side of the seam.
// Build the star field once. The polished surface supplies moving highlights.
let sky: ReturnType<typeof textureFromCanvas> | undefined;
export function orbSky() {
  if (sky) return sky;
  const canvas = canvasOf(256, 128), c = ctx2d(canvas);
  const fill = c.createLinearGradient(0, 0, 0, 128);
  for (const [t, color] of [[0, '#111332'], [0.28, '#433691'], [0.59, '#107592'],
    [0.8, '#0c214b'], [1, '#060e22']] as const) fill.addColorStop(t, color);
  c.fillStyle = fill;
  c.fillRect(0, 0, 256, 128);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 32; i++) {
    c.beginPath();
    for (let x = 0; x <= 256; x++) {
      const a = TAU * x / 256;
      c.lineTo(x, 47 + i * 0.88 + 12 * Math.sin(3 * a + i * 0.07) + 6 * Math.cos(7 * a - i * 0.13));
    }
    c.strokeStyle = i % 3 === 0 ? '#7298ec25' : '#15a8e20d';
    c.lineWidth = i % 5 === 0 ? 1 : 4;
    c.stroke();
  }
  for (let i = 1; i <= 96; i++) {
    const x = i * 97 % 251, y = 25 + i * i * 17 % 73;
    c.fillStyle = '#badfff';
    c.fillRect(x, y, 1.6, 1.3);
    if (i % 11) continue;
    c.fillRect(x - 3, y, 8, 1);
    c.fillRect(x, y - 3, 1, 7);
  }
  sky = textureFromCanvas(canvas);
  return sky;
}

interface Fabrics {
  orb: Material;
  gold: Material; brass: Material; silver: Material; stone: Material; bezel: Material;
  steel: Material; amber: Material; crimson: Material; paper: Material; brocade: Material; leather: Material; coat: Material; wood: Material;
}

export function* wardrobe(j: Joints, left: Hand, book: Node, bookTop: Vec3, turn: number, staff: Node, m: Fabrics) {
  const { gold, brass, silver, steel, stone, bezel, paper, leather, coat, wood } = m;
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
    return s.skinChain(waistBlend(geo), material, parent, [j.chest, j.spine]);
  };
  const line = (parent: Node, points: Vec3[], r: number, metal = gold) =>
    layer(taperTube(points, () => r, points.length - 1, 5), metal, parent);

  rings(s, left, (base, parent) => mount('ring', base, parent), m);
  yield;
  necklaces(s, j.chest, (base, parent) => mount('amulet', base, parent), m);
  yield;

  // Tome uses the existing bound volume. Alternatives pivot about the same
  // hanging point when he sits, leaving the casting hand free.
  const skyPivot = new Node();
  skyPivot.name = 'orb sky';
  for (const base of ['Orb', 'Focus', 'Codex', 'Lantern']) {
    const node = mount('offhand', base, book);
    node.position.copy(bookTop);
    node.rotation.y = turn;
    s.add(shapes.torus(0.024, 0.004, 5, 12), brass, node, [0, -0.016, 0]);
    if (base === 'Codex') {
      s.add(shapes.box(0.146, 0.17, 0.043), paper, node, [0, -0.119, 0]);
      for (const z of [-0.026, 0.026]) s.add(shapes.box(0.15, 0.178, 0.009), coat, node, [0, -0.119, z]);
      for (const y of [-0.081, -0.157]) {
        s.add(shapes.box(0.154, 0.019, 0.065), leather, node, [0, y, 0]);
        s.add(shapes.box(0.035, 0.026, 0.013), gold, node, [0.069, y, 0.034]);
      }
      s.add(shapes.torus(0.031, 0.003, 4, 16), gold, node, [0, -0.119, 0.031]);
      s.add(gem(0.015), stone, node, [0, -0.119, 0.034]);
    } else if (base === 'Lantern') {
      s.add(lathe([[0.06, -0.202], [0.068, -0.185], [0.055, -0.175], [0.055, -0.083], [0.077, -0.079], [0.016, -0.032]], 6), steel, node, [0, 0, 0.028]);
      s.add(lathe([[0.056, -0.174], [0.056, -0.084]], 6), stone, node, [0, 0, 0.028]);
      for (let i = 0; i < 6; i++) {
        const a = TAU * i / 6;
        s.add(shapes.cylinder(0.005, 0.005, 0.108, 5), steel, node, [0.056 * Math.sin(a), -0.13, 0.028 + 0.056 * Math.cos(a)]);
      }
    } else if (base === 'Orb') {
      // A bail over the globe, with four talons rising from the cup.
      // The feet land on a stepped rim instead of a solid pedestal.
      const z = 0.036;
      skyPivot.position.set(0, -0.112, z);
      node.add(skyPivot);
      s.add(shapes.sphere(0.066, 20, 14), m.orb, skyPivot);
      s.add(lathe([[0.035, -0.056], [0.031, -0.047], [0.015, -0.043], [0.009, -0.034]], 12), brass, node, [0, 0, z]);
      s.add(shapes.torus(0.019, 0.004, 5, 12), gold, node, [0, -0.029, 0.018], [0, Math.PI / 2, 0]);
      s.add(lathe([[0.006, -0.179], [0.037, -0.174], [0.059, -0.148], [0.063, -0.14]], 16), brass, node, [0, 0, z]);
      s.add(lathe([[0.001, -0.205], [0.059, -0.205], [0.068, -0.199], [0.064, -0.193],
        [0.036, -0.19], [0.022, -0.169]], 16), steel, node, [0, 0, z]);
      for (const y of [-0.196, -0.141]) s.add(shapes.torus(0.064, 0.003, 4, 16), gold, node, [0, y, z], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        const point = (r: number, y: number, turn = 0) => new Vec3(r * Math.sin(a + turn), y, z + r * Math.cos(a + turn));
        s.add(taperTube([point(0.054, -0.195), point(0.044, -0.166), point(0.064, -0.14),
          point(0.068, -0.108, 0.2), point(0.057, -0.075, 0.44)], t => 0.009 * (1 - t) + 0.001, 7, 5), gold, node);
        s.add(shapes.octahedron(0.012), gold, node, point(0.067, -0.14).toArray(), [0, a, 0], [1, 1.55, 0.55]);
        s.add(shapes.octahedron(0.007), m.amber, node, point(0.072, -0.14).toArray(), [0, a, 0], [1, 1.4, 0.55]);
      }
    } else {
      s.add(shapes.octahedron(0.087), stone, node, [0, -0.115, 0.015], [0, 0, 0], [0.417, 1, 0.47]);
      for (const side of [-1, 1]) s.add(shapes.octahedron(0.048), silver, node,
        [side * 0.056, -0.142, 0.015], [0, 0, -0.22 * side], [0.47, 1, 0.47]);
      s.add(shapes.torus(0.079, 0.005, 5, 18), gold, node, [0, -0.197, 0.015], [Math.PI / 2, 0, 0], [1, 0.49, 1]);
    }
  }
  yield;

  // One continuous facing, opening out from the throat. Carry the thread
  // over the chest/spine bend right down to the top of the belt.
  for (const base of ['Vestments', 'Raiment']) {
    const node = mount('chest', base, j.chest);
    const vest = base === 'Vestments';
    const panel: SurfaceFn = (u, v, out) => {
      const a = 2 * u - 1;
      const y = lerp(0.282 - 0.026 * a * a, beltLine(j), v);
      const x = a * (vest ? 0.048 + 0.011 * v : lerp(0.123, 0.054, v));
      const lift = lerp(0.02, 0.018, smooth(clamp((v - 0.82) / 0.18, 0, 1))) - 0.01 * (1 - v) ** 12;
      return out.copy(tunicFront(x, y, lift));
    };
    layer(plate(panel, 12, 12, 0, facingUV), m.brocade, node);
    if (!vest) continue; // The broad raiment carries its own woven borders.
    for (const u of [0, 1]) {
      const seam = Array.from({ length: 13 }, (_, i) => panel(u, i / 12, new Vec3()));
      line(node, seam, 0.002, silver);
    }
  }
  yield;
  // Under a raised hood the moving cape takes the whole shoulder.
  // Let the Mantle emerge from beneath it as two long stole ends.
  {
    const node = mount('chest', 'Mantle', j.chest);
    for (const side of [-1, 1]) {
      const stole: SurfaceFn = (u, v, out) => {
        const x = side * (lerp(0.076, 0.09, v) + (u - 0.5) * 0.053);
        const y = lerp(0.259, beltLine(j), v);
        return out.copy(tunicFront(x, y, lerp(0.012, 0.024, smooth(clamp(v * 5, 0, 1)))));
      };
      layer(plate(stole, 5, 12, 0, (u, v) => ribbonUV(u, 0.5 * v)), m.brocade, node);
    }
  }
  yield;
  // Both ends of the sash tuck under the belt. Round the shoulder in
  // one strip so there is no cut edge even without the ceremonial stole.
  const garb = mount('chest', 'Garb', j.chest);
  const sashTop = joint(garb);
  {
    const sash: SurfaceFn = (u, v, out) => {
      const a = 2 * u - 1, t = Math.abs(2 * v - 1);
      const drop = Math.max(0, (t - 0.2) / 0.8);
      const x = lerp(0.116, -0.065, drop) + a * 0.037;
      const shoulder = 0.258 - 0.009 * a;
      const y = lerp(shoulder, beltLine(j), drop);
      const face = (v <= 0.5 ? tunicFront : tunicBack)(x, y, 0.012);
      if (t >= 0.2) return out.copy(face);
      const arc = t * Math.PI / 0.4;
      return out.set(face.x, y + (0.04 - 0.004 * a) * Math.cos(arc), face.z * Math.sin(arc));
    };
    // End under the cape when one is worn. Its hidden middle section
    // would otherwise poke through when the shoulder turns forward.
    const strip = (start: number, end: number, rows: number) =>
      plate((u, v, out) => sash(u, lerp(start, end, v), out), 6, rows, 0,
        (u, v) => ribbonUV(u, lerp(start, end, v)));
    layer(strip(0, 0.3, 9), m.brocade, garb);
    s.add(strip(0.3, 0.7, 12), m.brocade, sashTop);
    layer(strip(0.7, 1, 9), m.brocade, garb);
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
  const chased: Node[] = [];
  for (const { base, foot, top, scale, tines } of cuts) {
    const node = mount('weapon', base, staff);
    if (base === 'Wand') {
      // Keep the staff's grip only inside the fingers. Ivory tapers from
      // the ferrule to a fine point beneath the floating school crystal.
      s.add(lathe([[0.014, foot + 0.012], [0.022, -0.092], [0.026, -0.058], [0.026, 0.049],
        [0.019, 0.081]], 12), leather, node);
      s.add(lathe([[0.002, foot], [0.017, foot + 0.012], [0.018, foot + 0.021],
        [0.016, foot + 0.03]], 10), brass, node);
      s.add(lathe([[0.022, 0.064], [0.022, 0.076], [0.014, 0.084], [0.013, 0.101]], 10), gold, node);
      s.add(lathe([[0.013, 0.098], [0.009, 0.185], [0.0055, top]], 10), paper, node);
      s.add(lathe([[0.006, top - 0.03], [0.009, top - 0.023], [0.006, top],
        [0.012, top + 0.019], [0.001, top + 0.025]], 8), brass, node);
      const petals = joint(node);
      chased.push(petals);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        const p = (r: number, y: number) => new Vec3(r * Math.sin(a), y, r * Math.cos(a));
        s.add(taperTube([p(0.018, 0.08), p(0.014, 0.102), p(0.01, 0.165)],
          t => 0.004 * (1 - t) + 0.0007, 4, 4), brass, node);
        s.add(taperTube([p(0.007, top), p(0.019, top + 0.019), p(0.027, top + 0.04)],
          t => 0.0045 * (1 - t) + 0.0007, 4, 4), gold, petals);
        s.add(shapes.octahedron(0.006), gold, petals, p(0.019, -0.097).toArray(), [0, a, 0], [1, 3, 0.55]);
      }
      yield;
      continue;
    }
    const rod = base === 'Rod', scepter = base === 'Scepter';
    const metal = rod || base === 'Spire' ? silver : gold;
    const end = 0.026;
    s.add(lathe([[0.024, foot + 0.024], [0.026, -0.08], [0.026, 0.08], [end, top]], 12), rod || scepter ? steel : wood, node);
    s.add(lathe([[0.004, foot], [0.032, foot + 0.022], [0.027, foot + 0.058]], 10), brass, node);
    for (const y of [-0.079, 0.078]) s.add(belt(0.026, 0.026, y, 0.019, 0.005, 0, 12), brass, node);
    s.add(lathe([[end, -0.065], [end + 0.008, -0.059], [end + 0.002, -0.04],
      [0.068 * scale, -0.012], [0.065 * scale, 0], [0.001, 0.012]], 10), metal, node, [0, top, 0]);
    if (scepter) {
      // A fluted dark core, close-wrapped handle and faceted counterweight.
      // Keep the grip radius and school crystal clearance of the plain cut.
      s.add(lathe([[0.028, -0.078], [0.027, 0.079]], 12), leather, node);
      s.add(lathe([[0.024, foot + 0.045], [0.039, foot + 0.059], [0.034, foot + 0.074],
        [0.027, foot + 0.092]], 8), gold, node);
      s.add(lathe([[0.028, 0.101], [0.035, 0.119], [0.028, 0.144], [0.026, 0.183]], 8), brass, node);
      for (const y of [0.094, 0.152, top - 0.089, top - 0.07]) {
        // Only the narrow bevel is exposed above the shaft.
        s.add(lathe([[0.025, y - 0.004], [0.03, y], [0.025, y + 0.004]], 10), gold, node);
      }
      const inlay = joint(node);
      chased.push(inlay);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const at = (r: number, y: number) => new Vec3(r * Math.sin(a), y, r * Math.cos(a));
        s.add(shapes.octahedron(0.012), gold, node, at(0.026, 0.276).toArray(), [0, a, 0], [1, 9, 0.4]);
        s.add(shapes.octahedron(0.009), brass, node, at(0.025, -0.129).toArray(), [0, a, 0], [1, 5, 0.5]);
        // High-tier scepters carry a second rank of settings below the crown.
        for (const y of [0.204, 0.328]) {
          s.add(shapes.octahedron(0.014), gold, inlay, at(0.028, y).toArray(), [0, a, 0], [1, 2.5, 0.55]);
          s.add(shapes.octahedron(0.009), m.crimson, inlay, at(0.035, y).toArray(), [0, a, 0], [1, 2.2, 0.45]);
        }
        s.add(shapes.octahedron(0.009), stone, inlay, at(0.036, foot + 0.06).toArray(), [0, a, 0], [1, 1.3, 0.6]);
      }
    }
    if (rod) {
      for (let i = 0; i < 4; i++) s.add(belt(0.026, 0.026, 0.128 + i * 0.068, 0.009, 0.003, 0.014, 10), gold, node);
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
      s.add(taperTube([p(0.043, -0.028), p(0.153, 0.056), p(0.17, 0.19), scepter ? p(0.146, 0.28) : p(0.15, 0.5)],
        t => scale * (0.026 - 0.024 * t), 6, 5), metal, node);
      s.add(shapes.octahedron(0.024 * scale), brass, node, p(0.153, 0.056).toArray(), [0, a, 0], [1, 1.75, 1]);
    }
    yield;
  }
  s.build();
  return {
    // Only the sky turns. The mount, cup and reflections stay in place.
    // Use the hero clock, including after an inventory swap or a pause.
    turnOrb(t: number) {
      if (!skyPivot.parent?.visible) return;
      const phase = t * TAU / 4;
      skyPivot.rotation.set(0.16 * Math.sin(phase), phase, 0.12 * Math.cos(phase));
    },
    parts: (slot: Slot) => mounts.get(slot) ?? [],
    set(gear: Gear, gloved: boolean, overShoulders: boolean) {
      for (const [slot, nodes] of mounts) {
        const base = slot === 'weapon' ? gear.weapon : gear.bases?.[slot];
        for (const node of nodes) {
          node.visible = node.name === base && (slot !== 'chest' || gear.chest) && (slot !== 'hands' || gear.hands);
          if (slot === 'chest' && node.name === 'Mantle' && overShoulders) node.visible = false;
          // Let the chain follow the outer layer at the chest.
          if (slot === 'amulet' && base !== 'Choker') {
            const panel = gear.chest && (gear.bases?.chest === 'Vestments' || gear.bases?.chest === 'Raiment');
            node.scale.z = overShoulders ? 1.105 : panel ? 1.04 : 0.951;
          }
          if (slot === 'ring') node.scale.setScalar(gloved ? 1.1 : 1);
        }
      }
      sashTop.visible = !overShoulders;
      const rarity = gear.rarity.weapon;
      for (const detail of chased) detail.visible = rarity === 'legendary' || rarity === 'ascendant' || rarity === 'ultimate';
      return cuts.find(c => c.base === gear.weapon);
    },
  };
}
