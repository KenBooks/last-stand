// The writing desk under the Hall of Records' board of feats. The stool is at +z in the desk's own frame.
import { DoubleSide, LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { leaf, taperTube } from '../entities/models/shapes';
import { part, turned } from './decorKit';
import { openBook } from './openBook';
import { box, CANDLE, drum, heldCandle, type Mats } from './rooms';
import { scrollGeometries } from './scrollShelf';
import { woodTint } from './woodTint';

/** The two pigeonhole rolls, side by side on their ties, with their seals turned toward the reader. */
function documents(desk: Node, M: Mats): void {
  const { roll, spiral } = scrollGeometries();
  const wax = new LitMaterial({ color: 0x9a1723, roughness: 0.48 });
  for (const s of [-1, 1]) {
    const g = new Node();
    const r = s < 0 ? 0.032 : 0.027, length = s < 0 ? 0.405 : 0.35;
    g.position.set(-0.402 + s * 0.054, r + 0.001, s * 0.035);
    g.rotation.y = s * 0.074;
    desk.add(g);
    part(g, roll, M.paper).scale.set(r, r, length);
    // Keep the ink line round. Stretching its depth along with the roll turned it into a projecting brown plug.
    const ends = spiral.clone(), pos = ends.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      pos.setZ(i, (z - Math.sign(z) * 0.5) * r + Math.sign(z) * length * 0.498);
    }
    part(g, ends, M.leather).scale.set(r, r, 1);
    part(g, shapes.cylinder(r + 0.0015, r + 0.0015, 0.038, 16, 1, true).rotateX(Math.PI / 2), wax);
    for (const z of [-0.016, 0.016]) {
      part(g, shapes.torus(r + 0.0016, 0.0012, 4, 16), M.brass, [0, 0, z]);
    }
    drum(g, 0.022, 0.024, 0.009, 0, r, 0, wax, 11);
    part(g, shapes.torus(0.015, 0.002, 5, 12), wax, [0, r + 0.009, 0], [Math.PI / 2, 0, 0]);
    part(g, shapes.octahedron(0.01), M.brass, [0, r + 0.009, 0]).scale.set(0.65, 0.33, 1);
  }
}

/** A dark blue ink flask, its brass neck open, and a flight feather with a split vane. */
function writingSet(desk: Node, M: Mats): void {
  const ink = new LitMaterial({ color: 0x132849, roughness: 0.24, metalness: 0.28 });
  const plume = new LitMaterial({ color: 0xefe3c2, side: DoubleSide, roughness: 0.85 });
  const g = new Node();
  g.position.set(0.395, 0, 0.102);
  desk.add(g);
  part(g, turned([[0, 0], [0.06, 0], [0.064, 0.005], [0.056, 0.01], [0, 0.01]], 12), M.brass);
  part(g, turned([[0.042, 0.01], [0.052, 0.021], [0.047, 0.064], [0.025, 0.078], [0.022, 0.089]], 8), ink);
  part(g, turned([[0.025, 0.075], [0.029, 0.08], [0.024, 0.086], [0.028, 0.092],
    [0.028, 0.097], [0.019, 0.097], [0.019, 0.084]], 18), M.brass);
  drum(g, 0.02, 0.02, 0.009, 0, 0.078, 0, M.dark);
  const feather = new Node();
  feather.position.y = 0.084;
  feather.rotation.set(-0.27, 0, -0.49);
  g.add(feather);
  const vane = leaf(0.214, 0.069, 0.44, -0.24, 32);
  const pos = vane.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (i % 3 === 1) continue;
    const split = i % 11 === 0 || i % 17 === 0;
    pos.setXYZ(i, pos.getX(i) * (split ? 0.4 : 1), pos.getY(i) + Math.abs(pos.getX(i)) * (split ? 0.12 : 0.53), pos.getZ(i));
  }
  vane.computeVertexNormals();
  part(feather, vane, plume, [0, 0.081, 0]);
  part(feather, taperTube([new Vec3(), new Vec3(0, 0.081, 0), new Vec3(0, 0.19, 0.014),
    new Vec3(0, 0.295, 0.052)], t => 0.0037 - t * 0.003, 14, 6), M.paper);
}

/** Dress the room's standard table, retaining its seat clearance and obstacle circles. */
export function recordsDesk(room: Node, M: Mats, x: number, z: number): void {
  const desk = new Node();
  desk.position.set(x, 0.76, z);
  desk.rotation.y = -Math.PI / 2;
  room.add(desk);
  const walnut = woodTint(M.oak, 0xc48b57, 0.76);
  const hide = new LitMaterial({ color: 0x19483f, roughness: 0.71 });
  for (const s of [-1, 1]) {
    box(desk, 1.105, 0.021, 0.017, 0, -0.045, s * 0.35, walnut);
    box(desk, 1.094, 0.004, 0.004, 0, -0.021, s * 0.351, M.brass);
    box(desk, 0.017, 0.021, 0.698, s * 0.55, -0.045, 0, walnut);
    box(desk, 0.055, 0.103, 0.45, s * 0.45, -0.163, 0, walnut);
    for (const side of [-1, 1]) {
      const px = s * 0.45, pz = side * 0.25;
      for (const y of [-0.717, -0.195]) {
        box(desk, 0.088, 0.035, 0.088, px, y, pz, walnut);
        box(desk, 0.09, 0.006, 0.09, px, y + 0.012, pz, M.brass);
      }
    }
  }
  box(desk, 0.84, 0.108, 0.51, 0, -0.168, 0, M.timber);
  for (const i of [-1, 0, 1]) {
    const px = i * 0.271;
    box(desk, 0.264, 0.091, 0.025, px, -0.159, 0.267, walnut);
    box(desk, 0.228, 0.062, 0.008, px, -0.144, 0.282, M.panel);
    part(desk, shapes.cylinder(0.019, 0.022, 0.012, 10).rotateX(Math.PI / 2), M.brass, [px, -0.105, 0.291]);
    part(desk, shapes.torus(0.021, 0.004, 6, 16), M.brass, [px, -0.122, 0.298], [-0.17, 0, 0]);
  }
  box(desk, 0.59, 0.006, 0.484, 0, 0, 0.028, hide);
  for (const s of [-1, 1]) {
    box(desk, 0.56, 0.001, 0.003, 0, 0.006, 0.028 + s * 0.225, M.brass);
    box(desk, 0.003, 0.001, 0.45, s * 0.28, 0.006, 0.028, M.brass);
  }
  openBook(desk, M, 0, 0.006, 0.032, -0.072, 0.484, 3, { ribbon: true });
  documents(desk, M);
  writingSet(desk, M);
  // Keep the light and moving flame in room coordinates.
  heldCandle(room, M, x + 0.164, 0.76, z + 0.405, 0.165, CANDLE, -Math.PI / 2);
}
