// Small reliefs on Odo's wares. Work in millimetres in the object's own frame. The metal and
// stone are the model's existing materials so the relief merges into the rest of the piece.
import { CatmullRom3, Node, Vec3, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { fineMats, line, part } from './decorKit';

type Point = [number, number, number];
const metres = ([x, y, z]: Point): Point => [x / 1000, y / 1000, z / 1000];

/** A setting's frame, +z towards the viewer, +y up. */
export function relief(parent: Node, origin: Point = [0, 0, 0], turn: Point = [0, 0, 0]) {
  const g = new Node();
  g.position.set(...metres(origin));
  g.rotation.set(...turn);
  parent.add(g);
  const F = fineMats();

  function bead(m: Material, p: Point, x: number, y = x, z = x, tilt = 0) {
    return part(g, shapes.sphere(0.001, 8, 5).scale(x, y, z), m, metres(p), [0, 0, tilt]);
  }

  /** Four chased facets on either side of a central ridge. */
  function leaf(m: Material, p: Point, w: number, h: number, d: number, tilt = 0) {
    return part(g, shapes.octahedron(0.001).scale(w, h, d), m, metres(p), [0, 0, tilt]);
  }

  function wire(m: Material, r: number, ...path: Point[]) {
    for (let i = 1; i < path.length; i++) line(g, metres(path[i - 1]), metres(path[i]), r / 1000, m, 6);
  }

  function hoop(m: Material, p: Point, radius: number, width: number, flat = false) {
    return part(g, shapes.torus(radius / 1000, width / 1000, 5, radius > 22 ? 36 : 16), m,
      metres(p), [flat ? Math.PI / 2 : 0, 0, 0]);
  }

  /** Radial stations round a vertical axis. Each local +z points out. */
  function around(n: number, radius: number, y: number, make: (frame: ReturnType<typeof relief>, i: number) => void,
    phase = 0): void {
    for (let i = 0; i < n; i++) {
      const a = phase + i * 2 * Math.PI / n;
      make(relief(g, [radius * Math.sin(a), y, radius * Math.cos(a)], [0, a, 0]), i);
    }
  }

  /** A continuous round wire for scrolls and stems. */
  function scroll(m: Material, r: number, ...path: Point[]) {
    const spline = new CatmullRom3(path.map(p => new Vec3(...metres(p))));
    return part(g, shapes.tube(spline, (path.length - 1) * 3, r / 1000, 6), m);
  }

  return { g, F, bead, leaf, wire, hoop, around, scroll };
}
