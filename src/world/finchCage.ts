// A hanging lantern cage above the barrel by the party board. Coordinates are
// in the east wall's frame until the cage turns to face into the tavern.
import { LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { line, part, ring, turned } from './decorKit';
import { box, type Mats } from './rooms';
import { mulberry } from '../util';

type XYZ = [number, number, number];
const PI = Math.PI, R = 0.314;
export const PERCH = 0.249;

/** Slender curved wire with a continuous highlight through the bends. */
function wire(node: Node, metal: LitMaterial, r: number, path: XYZ[]): void {
  const arc = new shapes.CatmullRom3(path.map(p => new Vec3(...p)));
  part(node, shapes.tube(arc, path.length * 2, r, 5), metal);
}

export function birdhouse(east: Node, M: Mats, along: number): Node {
  const brass = M.brass;
  // The uprights sit in the roof's shadow against a dark corner post. Keep a
  // little warm reflected colour even on the side facing away from the hearth.
  const rods = new LitMaterial({ color: 0xe5b870, metalness: 0.48, roughness: 0.46, emissive: 0x593717 });
  const hazel = new LitMaterial({ color: 0xc49256, roughness: 0.85, emissive: 0x41200c });
  const copper = new LitMaterial({ color: 0xb85a34, metalness: 0.65, roughness: 0.48 });
  const enamel = new LitMaterial({ color: 0x167979, metalness: 0.32, roughness: 0.35 });
  const mount = new Node();
  mount.position.set(along, 2.33, 0);
  east.add(mount);
  box(mount, 0.104, 0.449, 0.056, 0, -0.36, 0.03, M.panel);
  for (const y of [-0.322, 0.055]) {
    box(mount, 0.117, 0.022, 0.067, 0, y - 0.011, 0.036, brass);
    part(mount, shapes.sphere(0.015, 8, 5), M.iron, [0, y, 0.07]);
  }
  wire(mount, M.iron, 0.016, [[0, -0.28, 0.054], [0, -0.13, 0.101], [0, 0.03, 0.27],
    [0, 0.048, 0.43], [0, 0.002, 0.481], [0, -0.033, 0.45], [0, -0.004, 0.423]]);
  wire(mount, brass, 0.009, [[0, -0.21, 0.08], [0, -0.096, 0.22], [0, -0.042, 0.29],
    [0, -0.058, 0.342], [0, -0.098, 0.32], [0, -0.082, 0.3]]);
  for (let i = 0; i < 3; i++) {
    part(mount, shapes.torus(0.028, 0.005, 6, 16), brass, [0, -0.042 - i * 0.044, 0.45],
      [0, i % 2 * PI / 2, 0]);
  }
  const cage = new Node();
  cage.name = 'Hearthfinch cage';
  cage.position.set(along, 1.24, 0.45);
  cage.rotation.y = -0.73;
  east.add(cage);
  // Rolled copper pan, dark inset band with brass beading and a removable tray.
  part(cage, turned([[0, -0.008], [0.24, -0.008], [0.309, 0.015], [0.334, 0.039],
    [0.333, 0.051], [0.319, 0.063], [0.316, 0.106], [0.325, 0.114], [0.308, 0.117],
    [0.293, 0.066], [0, 0.066]], 60), copper);
  // A rotated bounding square covers both wall posts. The actual round pan clears them.
  const band = part(cage, turned([[0.321, 0.062], [0.321, 0.107]], 60), enamel);
  band.userData.preciseBox = true;
  part(cage, shapes.circle(0.295, 48), M.oak, [0, 0.068, 0], [-PI / 2, 0, 0]);
  for (const [radius, y, thickness] of [[0.31, 0.018, 0.006], [0.331, 0.05, 0.006], [0.321, 0.064, 0.004],
    [0.321, 0.105, 0.004], [0.321, 0.116, 0.006], [R, 0.637, 0.007], [0.344, 0.691, 0.007]]) {
    ring(cage, radius, thickness, brass, [0, y, 0], [0, 0], 60);
  }
  // Swept lantern roof with raised seams, a scalloped valance and a turned crown.
  const dome: [number, number][] = [[0.344, 0.69], [0.336, 0.706], [0.293, 0.724],
    [0.235, 0.756], [0.158, 0.813], [0.093, 0.868], [0.062, 0.904]];
  part(cage, turned(dome, 60), copper);
  part(cage, turned([[0.054, 0.9], [0.072, 0.905], [0.071, 0.916], [0.036, 0.927],
    [0.02, 0.943], [0.026, 0.965], [0, 0.97]]), brass);
  // Each bay has a tall arch. Keep the middle of each open down to the sill.
  const step = PI / 6;
  for (let i = 0; i < 12; i++) {
    const bay = new Node();
    bay.rotation.y = i * step;
    cage.add(bay);
    const a = step / 2, bevel = R * Math.cos(a);
    const polar = (angle: number, y: number, r = R): XYZ => [Math.sin(angle) * r, y, Math.cos(angle) * r];
    wire(bay, brass, 0.0045, dome.map(([r, y]) => [0, y + 0.002, r]));
    line(bay, [0, 0.114, R], [0, 0.691, R], i % 3 === 0 ? 0.006 : 0.0048, rods, 8);
    for (const y of [0.128, 0.593, 0.635]) {
      part(bay, shapes.sphere(0.009, 8, 5), brass, [0, y, R]).scale.y = 1.55;
    }
    wire(bay, brass, 0.004, [polar(0, 0.555), polar(0.034, 0.595), polar(0.11, 0.619),
      polar(a, 0.653), polar(step - 0.11, 0.619), polar(step - 0.034, 0.595), polar(step, 0.555)]);
    const scallop = part(bay, shapes.sphere(1, 12, 8), enamel, polar(a, 0.671, R + 0.004), [0, a, 0]);
    scallop.scale.set(0.085, 0.029, 0.014);
    part(bay, shapes.box(0.024, 0.024, 0.008), brass, polar(a, 0.67, 0.334), [0, a, PI / 4]);
    for (const s of [-1, 1]) {
      const d = a * 0.5 * s;
      const stud = part(bay, shapes.box(0.02, 0.02, 0.005), brass, polar(d, 0.085, 0.322), [0, d, PI / 4]);
      stud.scale.x = 1.24;
    }
    if (i === 3 || i === 9) {
      line(bay, [-0.044, PERCH, bevel], [0.044, PERCH, bevel], 0.011, brass);
      part(bay, shapes.sphere(0.024, 10, 6), brass, [0, PERCH, R]).scale.z = 0.7;
    }
  }
  // An arched access door on the near right, with two hinges and a drop latch.
  const door = new Node();
  door.rotation.y = step * 2;
  cage.add(door);
  for (const side of [-1, 1]) {
    const x = side * R * Math.sin(step), z = R * Math.cos(step);
    wire(door, rods, 0.004, [[0, 0.154, R], [side * 0.09, 0.154, 0.303], [x, 0.159, z], [x, 0.184, z],
      [x, 0.36, z], [x, 0.492, z], [side * 0.105, 0.567, 0.297], [0, 0.606, R]]);
  }
  for (const y of [0.222, 0.458]) part(door, shapes.cylinder(0.011, 0.011, 0.047, 8), copper, [0.157, y, 0.272]);
  box(door, 0.06, 0.023, 0.012, -0.155, 0.275, 0.281, copper).rotation.y = -step;
  part(door, shapes.torus(0.017, 0.0036, 5, 16), brass, [-0.15, 0.268, 0.297], [0, -step, 0]);
  line(cage, [-R, PERCH, 0], [R, PERCH, 0], 0.013, hazel, 14);
  const seed = mulberry(12);
  for (const s of [-1, 1]) {
    const x = s * 0.176;
    part(cage, turned([[0, 0.068], [0.041, 0.068], [0.061, 0.111], [0.064, 0.128],
      [0.055, 0.132], [0.049, 0.102], [0, 0.101]], 20), enamel, [x, 0, 0.098]);
    ring(cage, 0.06, 0.004, brass, [x, 0.129, 0.098]);
    if (s === 1) part(cage, shapes.circle(0.053, 20), M.pewter, [x, 0.118, 0.098], [-PI / 2, 0, 0]);
    else for (let k = 0; k < 30; k++) {
      const r = seed() ** 0.5 * 0.046;
      part(cage, shapes.sphere(0.007, 5, 4), k % 3 ? M.oak : M.wax,
        [x + Math.cos(k * 2.4) * r, 0.128 - 0.38 * r, 0.098 + Math.sin(k * 2.4) * r]);
    }
  }
  return cage;
}
