// Facelab's 3D rebuild and dense maps: a mesh drawn flat-shaded, nearest last (a painter's), on the page's canvas: in
// clay over a picture (recon-views.png) or coloured per vertex (sheet-dense.png).

import { Picture } from '../picture';
import { Drawing } from '../draw';

/** Vertices in a picture's pixels: x right, y down, z toward the viewer, x y z each. */
export type Projected = Float64Array;

/** a triangle's normal, flipped toward the viewer, and its corners' mean depth */
function facing(points: Projected, a: number, b: number, c: number): [number, number, number] {
  const ux = points[b * 3] - points[a * 3];
  const uy = points[b * 3 + 1] - points[a * 3 + 1];
  const uz = points[b * 3 + 2] - points[a * 3 + 2];
  const vx = points[c * 3] - points[a * 3];
  const vy = points[c * 3 + 1] - points[a * 3 + 1];
  const vz = points[c * 3 + 2] - points[a * 3 + 2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz) + 1e-9;
  [nx, ny, nz] = [nx / length, ny / length, nz / length];
  return nz < 0 ? [-nx, -ny, -nz] : [nx, ny, nz];
}

/** the triangles' order, farthest first */
function backToFront(points: Projected, triangles: Int32Array): number[] {
  const count = triangles.length / 3;
  const depth = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    const [a, b, c] = [triangles[k * 3], triangles[k * 3 + 1], triangles[k * 3 + 2]];
    depth[k] = (points[a * 3 + 2] + points[b * 3 + 2] + points[c * 3 + 2]) / 3;
  }
  return Array.from({ length: count }, (_, k) => k).sort((p, q) => depth[p] - depth[q]);
}

/** each triangle filled in its colour on a picture, in the order given */
function fillTriangles(
  base: Picture, points: Projected, triangles: Int32Array, order: number[], colour: (k: number) => number[],
): Picture {
  const drawing = new Drawing(base);
  const context = drawing.context;
  context.lineWidth = 0.6;
  for (const k of order) {
    const [a, b, c] = [triangles[k * 3], triangles[k * 3 + 1], triangles[k * 3 + 2]];
    const [red, green, blue] = colour(k).map((v) => Math.max(0, Math.min(255, Math.trunc(v))));
    const colourText = `rgb(${red}, ${green}, ${blue})`;
    context.fillStyle = colourText;
    context.strokeStyle = colourText;
    context.beginPath();
    context.moveTo(points[a * 3] + 0.5, points[a * 3 + 1] + 0.5);
    context.lineTo(points[b * 3] + 0.5, points[b * 3 + 1] + 0.5);
    context.lineTo(points[c * 3] + 0.5, points[c * 3 + 1] + 0.5);
    context.closePath();
    context.fill();
    // (a thin edge in the same colour: the canvas smooths each triangle's edges, and the background showed through
    // the seams between them as a faint wireframe)
    context.stroke();
  }
  return drawing.picture();
}

/** The mesh in clay, lit from the viewer's upper left, over `base` (or mid grey `width` x `height`). */
export function renderClay(
  points: Projected, triangles: Int32Array, width: number, height: number, base?: Picture,
): Picture {
  const light = [0.4, -0.5, 1];
  const length = Math.hypot(...light);
  const colour = [210, 205, 200];
  const order = backToFront(points, triangles);
  return fillTriangles(base ?? Picture.filled(width, height, [128, 128, 128]), points, triangles, order, (k) => {
    const [nx, ny, nz] = facing(points, triangles[k * 3], triangles[k * 3 + 1], triangles[k * 3 + 2]);
    const shade = Math.min(1, Math.max(0, (nx * light[0] + ny * light[1] + nz * light[2]) / length)) * 0.8 + 0.2;
    return colour.map((c) => c * shade);
  });
}

/** The mesh coloured per vertex (each triangle its corners' mean), lightly shaded so its form reads, on white. */
export function renderColoured(
  points: Projected, triangles: Int32Array, colours: Float64Array, width: number, height: number,
): Picture {
  const order = backToFront(points, triangles);
  return fillTriangles(Picture.filled(width, height, [255, 255, 255]), points, triangles, order, (k) => {
    const corners = [triangles[k * 3], triangles[k * 3 + 1], triangles[k * 3 + 2]];
    const [, , nz] = facing(points, corners[0], corners[1], corners[2]);
    const shade = Math.min(1, Math.abs(nz)) * 0.35 + 0.65;
    return [0, 1, 2].map((ch) => ((colours[corners[0] * 3 + ch] + colours[corners[1] * 3 + ch] +
      colours[corners[2] * 3 + ch]) / 3) * shade);
  });
}
