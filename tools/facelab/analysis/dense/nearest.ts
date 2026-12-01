// Facelab's dense maps: the face model fitted straight to our head's surface (the real face nearest ours), and the
// reference's rebuilt mesh laid onto it by the landmarks the two share (a Procrustes fit: Horn's quaternion method).

import { type Mat3, multiply3, rodrigues, transform3, type Vec3 } from '../geometry';
import { solve, symmetricEigen } from '../numeric';
import { type FaceModel, faceShape } from '../recon/bfm';
import type { HeadField } from './headField';

/** A mesh in mm, x y z per vertex (the face model's vertices, in its order). */
export type Mesh = Float64Array;

/** The real face nearest ours: its mesh on our head, each vertex's distance from our skin, its coefficients in sd. */
export interface NearestFace {
  mesh: Mesh;
  distance: Float64Array;
  /** the 40 shape coefficients then the 10 expression ones, each in its spread over real faces */
  coefficients: Float64Array;
}

/** the 50 coefficients' spread: the shape's 40, then the expression's 10 */
function coefficientSpread(model: FaceModel): Float64Array {
  return Float64Array.from([...model.parameterSpread.subarray(12, 52), ...model.parameterSpread.subarray(52, 62)]);
}

/** the face model's mesh for 50 coefficients, in mm */
function meshOf(model: FaceModel, coefficients: Float64Array): Mesh {
  const micrometres = faceShape(model, coefficients.subarray(0, 40), coefficients.subarray(40, 50));
  return micrometres.map((value) => value / 1000);
}

/** The mean of a mesh's vertices `indices` names. */
export function meanOf(mesh: Mesh, indices: ArrayLike<number>): Vec3 {
  const sum: Vec3 = [0, 0, 0];
  for (let k = 0; k < indices.length; k++) {
    for (let axis = 0; axis < 3; axis++) sum[axis] += mesh[indices[k] * 3 + axis];
  }
  return [sum[0] / indices.length, sum[1] / indices.length, sum[2] / indices.length];
}

/** The two eyes' centres (his right's, the 68-point scheme's 36-41, then his left's, 42-47). */
export function eyeCentres(mesh: Mesh, landmarks: Int32Array): [Vec3, Vec3] {
  return [meanOf(mesh, landmarks.subarray(36, 42)), meanOf(mesh, landmarks.subarray(42, 48))];
}

/** a mesh turned by `rotation` and moved by `shift`: R v + t per vertex */
function placed(mesh: Mesh, rotation: Mat3, shift: Vec3): Mesh {
  const out = new Float64Array(mesh.length);
  for (let k = 0; k < mesh.length; k += 3) {
    const [x, y, z] = transform3(rotation, [mesh[k], mesh[k + 1], mesh[k + 2]]);
    out[k] = x + shift[0];
    out[k + 1] = y + shift[1];
    out[k + 2] = z + shift[2];
  }
  return out;
}

/** a robust weight for a distance: whole within 3 mm, falling as 3/|d| past it, none past 25 mm */
function robustWeight(distance: number): number {
  const size = Math.abs(distance);
  if (size >= 25) return 0;
  return size < 3 ? 1 : 3 / Math.max(size, 1e-9);
}

/** The Gauss-Newton step's normal equations over every vertex: J'WJ and J'Wd for the 56 unknowns. */
function normalEquations(
  model: FaceModel, points: Mesh, distance: Float64Array, gradient: Float64Array, rotation: Mat3,
): { matrix: number[][]; right: number[] } {
  const unknowns = 56;
  const matrix = Array.from({ length: unknowns }, () => new Float64Array(unknowns));
  const right = new Float64Array(unknowns);
  const count = points.length / 3;
  const centre = meanOf(points, Int32Array.from({ length: count }, (_, k) => k));
  const row = new Float64Array(unknowns);
  for (let n = 0; n < count; n++) {
    const weight = robustWeight(distance[n]);
    if (!weight) continue;
    const [gx, gy, gz] = [gradient[n * 3], gradient[n * 3 + 1], gradient[n * 3 + 2]];
    const [px, py, pz] = [points[n * 3] - centre[0], points[n * 3 + 1] - centre[1], points[n * 3 + 2] - centre[2]];
    // (a small turn about the centre moves the point by w x p: d along g grows by (p x g) . w)
    row[0] = py * gz - pz * gy;
    row[1] = pz * gx - px * gz;
    row[2] = px * gy - py * gx;
    row[3] = gx;
    row[4] = gy;
    row[5] = gz;
    // (a coefficient moves the vertex by R W_c, in mm: d grows by (R' g) . W_c)
    const [hx, hy, hz] = [
      rotation[0] * gx + rotation[3] * gy + rotation[6] * gz,
      rotation[1] * gx + rotation[4] * gy + rotation[7] * gz,
      rotation[2] * gx + rotation[5] * gy + rotation[8] * gz,
    ];
    for (let c = 0; c < 40; c++) {
      const base = n * 3 * 40 + c;
      row[6 + c] = (hx * model.shapeBasis[base] + hy * model.shapeBasis[base + 40] +
        hz * model.shapeBasis[base + 80]) / 1000;
    }
    for (let c = 0; c < 10; c++) {
      const base = n * 3 * 10 + c;
      row[46 + c] = (hx * model.expressionBasis[base] + hy * model.expressionBasis[base + 10] +
        hz * model.expressionBasis[base + 20]) / 1000;
    }
    for (let i = 0; i < unknowns; i++) {
      const weighted = row[i] * weight;
      right[i] += weighted * distance[n];
      const line = matrix[i];
      for (let j = i; j < unknowns; j++) line[j] += weighted * row[j];
    }
  }
  const full = matrix.map((line, i) => Array.from(line, (value, j) => (j >= i ? value : matrix[j][i])));
  return { matrix: full, right: Array.from(right) };
}

/**
 * The face model fitted straight to our surface: its shape, expression and pose, by Gauss-Newton on the distances
 * (robustly weighted, a prior holding each coefficient to its spread), starting with its eyes on ours.
 */
export function nearestRealFace(model: FaceModel, field: HeadField, iterations = 30, prior = 1.0): NearestFace {
  const spread = coefficientSpread(model);
  const coefficients = new Float64Array(50);
  const start = meshOf(model, coefficients);
  const [right, left] = eyeCentres(start, model.landmarks);
  let rotation: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  let shift: Vec3 = [0 - (right[0] + left[0]) / 2, 114 - (right[1] + left[1]) / 2, 81 - (right[2] + left[2]) / 2];
  for (let iteration = 0; iteration < iterations; iteration++) {
    const points = placed(meshOf(model, coefficients), rotation, shift);
    const { distance, gradient } = field.evaluate(points);
    const { matrix, right: gradientSide } = normalEquations(model, points, distance, gradient, rotation);
    const count = points.length / 3;
    for (let i = 0; i < 56; i++) matrix[i][i] += 1e-6;
    for (let c = 0; c < 50; c++) {
      const hold = (prior * count * 0.02) / spread[c] ** 2;
      matrix[6 + c][6 + c] += hold;
      gradientSide[6 + c] += hold * coefficients[c];
    }
    const step = solve(matrix, gradientSide).map((value) => -value);
    const turn = rodrigues([step[0], step[1], step[2]]);
    const centre = meanOf(points, Int32Array.from({ length: count }, (_, k) => k));
    const moved = transform3(turn, [shift[0] - centre[0], shift[1] - centre[1], shift[2] - centre[2]]);
    rotation = multiply3(turn, rotation);
    shift = [moved[0] + centre[0] + step[3], moved[1] + centre[1] + step[4], moved[2] + centre[2] + step[5]];
    for (let c = 0; c < 50; c++) coefficients[c] += step[6 + c];
  }
  const mesh = placed(meshOf(model, coefficients), rotation, shift);
  return { mesh, distance: field.distances(mesh), coefficients: coefficients.map((value, c) => value / spread[c]) };
}

/** a unit quaternion (w, x, y, z) as a rotation matrix */
function quaternionMatrix([w, x, y, z]: number[]): Mat3 {
  return [
    w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z,
  ];
}

/**
 * The rotation best laying points `from` onto `to` about their centroids (Horn's closed form: the eigenvector of the
 * largest eigenvalue of a 4x4 matrix of their cross-covariance; a proper rotation, never a reflection).
 */
export function bestRotation(from: Mesh, to: Mesh): Mat3 {
  const count = from.length / 3;
  const all = Int32Array.from({ length: count }, (_, k) => k);
  const [fromCentre, toCentre] = [meanOf(from, all), meanOf(to, all)];
  const s = Array.from({ length: 3 }, () => [0, 0, 0]);
  for (let k = 0; k < count; k++) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) s[i][j] += (from[k * 3 + i] - fromCentre[i]) * (to[k * 3 + j] - toCentre[j]);
    }
  }
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = s;
  const matrix = [
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, -xx + yy - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, -xx - yy + zz],
  ];
  return quaternionMatrix(symmetricEigen(matrix).vectors[0]);
}

/**
 * The reference's mesh laid onto ours: scaled about its eyes to our eyes' spacing, then turned and moved so its inner
 * landmarks (brows, eyes, nose and mouth: the 68-point scheme's 17-67, the same vertices on both) sit best on ours.
 */
export function layOnto(reference: Mesh, ours: Mesh, landmarks: Int32Array): Mesh {
  const [right, left] = eyeCentres(reference, landmarks);
  const [ourRight, ourLeft] = eyeCentres(ours, landmarks);
  const middle: Vec3 = [(right[0] + left[0]) / 2, (right[1] + left[1]) / 2, (right[2] + left[2]) / 2];
  const factor = Math.hypot(ourLeft[0] - ourRight[0], ourLeft[1] - ourRight[1], ourLeft[2] - ourRight[2]) /
    Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]);
  const scaled = reference.map((value, k) => middle[k % 3] + (value - middle[k % 3]) * factor);
  const inner = landmarks.subarray(17, 68);
  const pick = (mesh: Mesh) => Float64Array.from({ length: inner.length * 3 }, (_, k) =>
    mesh[inner[Math.floor(k / 3)] * 3 + (k % 3)]);
  const [from, to] = [pick(scaled), pick(ours)];
  const rotation = bestRotation(from, to);
  const all = Int32Array.from({ length: inner.length }, (_, k) => k);
  const [fromCentre, toCentre] = [meanOf(from, all), meanOf(to, all)];
  const turnedCentre = transform3(rotation, fromCentre);
  return placed(scaled, rotation, [
    toCentre[0] - turnedCentre[0], toCentre[1] - turnedCentre[1], toCentre[2] - turnedCentre[2],
  ]);
}
