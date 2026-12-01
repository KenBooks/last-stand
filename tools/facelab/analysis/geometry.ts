// Facelab's analysis: points, vectors and 2D affine maps (OpenCV's 2x3 matrices: x' = a x + b y + c,
// y' = d x + e y + f), and the fits the Python stages made with them.

/** A point or vector in the plane. */
export type Point = [number, number];

/** A 2x3 affine map, row by row: [a, b, c, d, e, f]. */
export type Affine = [number, number, number, number, number, number];

/** a + b */
export const add = (a: Point, b: Point): Point => [a[0] + b[0], a[1] + b[1]];

/** a - b */
export const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];

/** a times k */
export const scale = (a: Point, k: number): Point => [a[0] * k, a[1] * k];

/** a . b */
export const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1];

/** |a| */
export const norm = (a: Point): number => Math.hypot(a[0], a[1]);

/** |a - b| */
export const distance = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** the mean of points */
export function centroid(points: Point[]): Point {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p[0];
    y += p[1];
  }
  return [x / points.length, y / points.length];
}

/** a point through an affine map */
export function apply(map: Affine, p: Point): Point {
  return [map[0] * p[0] + map[1] * p[1] + map[2], map[3] * p[0] + map[4] * p[1] + map[5]];
}

/** the map undone (cv2.invertAffineTransform) */
export function invert(map: Affine): Affine {
  const [a, b, c, d, e, f] = map;
  const det = a * e - b * d;
  const ia = e / det;
  const ib = -b / det;
  const id = -d / det;
  const ie = a / det;
  return [ia, ib, -(ia * c + ib * f), id, ie, -(id * c + ie * f)];
}

/** the map scaled by `k` and shifted by -(x0, y0) * k after it: a crop of what it maps to, zoomed */
export function intoCrop(map: Affine, x0: number, y0: number, k: number): Affine {
  return [map[0] * k, map[1] * k, map[2] * k - x0 * k, map[3] * k, map[4] * k, map[5] * k - y0 * k];
}

/** the scale a similarity map applies (the root of its determinant) */
export function mapScale(map: Affine): number {
  return Math.sqrt(Math.abs(map[0] * map[4] - map[1] * map[3]));
}

/**
 * The turn, scale and shift that take `from` onto `to` best by least squares (cv2.estimateAffinePartial2D, whose
 * RANSAC keeps every point of a handful that agree).
 */
export function fitSimilarity(from: Point[], to: Point[]): Affine {
  const a = centroid(from);
  const b = centroid(to);
  let sxx = 0;
  let sxy = 0;
  let norm2 = 0;
  for (let i = 0; i < from.length; i++) {
    const p = sub(from[i], a);
    const q = sub(to[i], b);
    sxx += p[0] * q[0] + p[1] * q[1];
    sxy += p[0] * q[1] - p[1] * q[0];
    norm2 += p[0] * p[0] + p[1] * p[1];
  }
  const cosine = sxx / norm2;
  const sine = sxy / norm2;
  return [cosine, -sine, b[0] - (cosine * a[0] - sine * a[1]), sine, cosine, b[1] - (sine * a[0] + cosine * a[1])];
}

/** The affine map taking three points exactly onto three others (cv2.getAffineTransform). */
export function affineFromTriangles(from: Point[], to: Point[]): Affine {
  const [p0, p1, p2] = from;
  const det = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
  const row = (k: 0 | 1): [number, number, number] => {
    const q0 = to[0][k];
    const q1 = to[1][k];
    const q2 = to[2][k];
    const a = ((q1 - q0) * (p2[1] - p0[1]) - (q2 - q0) * (p1[1] - p0[1])) / det;
    const b = ((q2 - q0) * (p1[0] - p0[0]) - (q1 - q0) * (p2[0] - p0[0])) / det;
    return [a, b, q0 - a * p0[0] - b * p0[1]];
  };
  return [...row(0), ...row(1)] as Affine;
}

/** A 3D point or vector. */
export type Vec3 = [number, number, number];

/** A 3x3 matrix, row by row. */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

/** the rotation a rotation vector stands for (cv2.Rodrigues) */
export function rodrigues(r: Vec3): Mat3 {
  const angle = Math.hypot(r[0], r[1], r[2]);
  if (angle < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const [x, y, z] = [r[0] / angle, r[1] / angle, r[2] / angle];
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    t * x * x + c, t * x * y - s * z, t * x * z + s * y,
    t * x * y + s * z, t * y * y + c, t * y * z - s * x,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c,
  ];
}

/** a times b */
export function multiply3(a: Mat3, b: Mat3): Mat3 {
  const out = new Array(9).fill(0) as Mat3;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      for (let k = 0; k < 3; k++) out[i * 3 + j] += a[i * 3 + k] * b[k * 3 + j];
    }
  }
  return out;
}

/** m times v */
export function transform3(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

/** m's transpose */
export function transpose3(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}
