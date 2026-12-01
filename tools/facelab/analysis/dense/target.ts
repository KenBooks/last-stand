// Facelab's dense maps: the fitter's target (fit.mjs): the reference laid onto ours, a weight per point (the eye
// openings and nostrils out, the nose and lips out: a statistical model's are coarse and ours are fitted to the
// pictures' landmarks; the beard's and the hairline's guesses half), 6000 of its points drawn with a fixed seed; the
// eyes of both; and the front view's half-widths from the hand-placed points.

import type { Vec3 } from '../geometry';
import { choose, seededRandom } from '../numeric';
import { eyeCentres, type Mesh } from './nearest';

/** The target's JSON side (fit-target.json). */
export interface FitTarget {
  eyesT: Vec3[];
  eyesO: Vec3[];
  /** each a height (mm, our eyes at 114), a half-width (mm) and a tolerance */
  widths: number[][];
}

/** whether (x, y) is inside a polygon (even-odd, as matplotlib's Path.contains_points) */
function insidePolygon(x: number, y: number, polygon: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** each point's weight in the fit */
function weights(points: Mesh, landmarks: Int32Array): Float64Array {
  const count = points.length / 3;
  const weight = new Float64Array(count).fill(1);
  const at = (id: number, axis: number) => points[landmarks[id] * 3 + axis];
  const range = (start: number, stop: number) => Array.from({ length: stop - start }, (_, k) => start + k);
  // (the eye openings, widened 1.35 times about their middles, and only in front of the eyeball's deepest point)
  for (const eye of [range(36, 42), range(42, 48)]) {
    const corners = eye.map((id) => [at(id, 0), at(id, 1)]);
    const middle = [0, 1].map((axis) => corners.reduce((sum, c) => sum + c[axis], 0) / corners.length);
    const polygon = corners.map((c) => [middle[0] + (c[0] - middle[0]) * 1.35, middle[1] + (c[1] - middle[1]) * 1.35]);
    const deepest = Math.min(...eye.map((id) => at(id, 2))) - 8;
    for (let k = 0; k < count; k++) {
      if (points[k * 3 + 2] > deepest && insidePolygon(points[k * 3], points[k * 3 + 1], polygon)) weight[k] = 0;
    }
  }
  const nostrils = range(31, 36);
  const noseBase = at(33, 1);
  const bridgeTop = at(27, 1) - 4;
  const bottom = noseBase - 2;
  const noseWidth = Math.max(...nostrils.map((id) => Math.abs(at(id, 0)))) + 4;
  const lowerLip = at(57, 1) - 3;
  const mouthWidth = Math.max(Math.abs(at(48, 0)), Math.abs(at(54, 0))) + 3;
  const hairline = at(19, 1) + 40;
  for (let k = 0; k < count; k++) {
    const [x, y, z] = [points[k * 3], points[k * 3 + 1], points[k * 3 + 2]];
    const nearNostril = nostrils.some((id) => Math.hypot(x - at(id, 0), y - at(id, 1), z - at(id, 2)) < 5);
    if (nearNostril && y < at(30, 1)) weight[k] = 0;
    if (y < noseBase && Math.abs(x) > 15) weight[k] *= 0.6;
    const noseHalf = noseWidth * (0.45 + (0.55 * (bridgeTop - y)) / (bridgeTop - bottom));
    if (y > bottom && y < bridgeTop && Math.abs(x) < noseHalf) weight[k] = 0;
    if (y > lowerLip && y < noseBase && Math.abs(x) < mouthWidth) weight[k] = 0;
    if (y > hairline) weight[k] *= 0.5;
  }
  return weight;
}

/** the 6000 target points, x y z and weight each */
export function targetPoints(points: Mesh, landmarks: Int32Array): Float32Array {
  const weight = weights(points, landmarks);
  const kept = Array.from(weight, (w, k) => (w > 0 ? k : -1)).filter((k) => k >= 0);
  const drawn = choose(kept, 6000, seededRandom(1));
  const out = new Float32Array(drawn.length * 4);
  drawn.forEach((k, n) => {
    out.set([points[k * 3], points[k * 3 + 1], points[k * 3 + 2], weight[k]], n * 4);
  });
  return out;
}

/** the hand-placed points' front view (points.json) */
type FrontPoints = Record<string, [number, number]>;

/**
 * The front view's half-widths from the hand-placed points, at our eyes' 64 mm: the temples, the cheekbones, the
 * cheeks, the jaw's angles (the jaw line and the chin are inner outlines, the neck showing past them).
 */
function frontWidths(front: FrontPoints): number[][] {
  const [right, left] = [front.pupil_r, front.pupil_l];
  const across = [left[0] - right[0], left[1] - right[1]];
  const spacing = Math.hypot(across[0], across[1]);
  const mm = 64 / spacing;
  const ex = [across[0] / spacing, across[1] / spacing];
  const ey = [-ex[1], ex[0]];
  const middle = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const widths: number[][] = [];
  for (const name of ['ft', 'zy', 'cheek', 'go']) {
    const [l, r] = [front[`${name}_l`], front[`${name}_r`]];
    if (!l || !r) continue;
    const [lx, ly] = [l[0] - middle[0], l[1] - middle[1]];
    const [rx, ry] = [r[0] - middle[0], r[1] - middle[1]];
    const down = ((lx * ey[0] + ly * ey[1] + rx * ey[0] + ry * ey[1]) / 2) * mm;
    const half = ((lx * ex[0] + ly * ex[1] - (rx * ex[0] + ry * ex[1])) / 2) * mm;
    widths.push([114 - down, half, 1.5]);
  }
  return widths;
}

/** The target's JSON: both meshes' eyes and, with the hand-placed points, the front view's widths. */
export function targetJson(
  reference: Mesh, ours: Mesh, landmarks: Int32Array, front: FrontPoints | null,
): FitTarget {
  return {
    eyesT: eyeCentres(reference, landmarks),
    eyesO: eyeCentres(ours, landmarks),
    widths: front ? frontWidths(front) : [],
  };
}
