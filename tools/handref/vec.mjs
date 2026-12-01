// Small 3D vector and 3x3 matrix helpers for the hand reference: vectors are [x, y, z], matrices arrays of rows.

/** `a + b` */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** `a - b` */
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** `a * k` */
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/** `a . b` */
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** `a x b` */
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** `a`'s length */
export const norm = (a) => Math.sqrt(dot(a, a));
/** `a` at length 1 */
export const unit = (a) => scale(a, 1 / norm(a));

/** The 3x3 identity. */
export const identity = () => [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** `m @ v` */
export function times(m, v) {
  return [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
}

/** `m @ n` */
export function matMul(m, n) {
  const out = identity();
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      out[row][column] = m[row][0] * n[0][column] + m[row][1] * n[1][column] + m[row][2] * n[2][column];
    }
  }
  return out;
}

/** `m`'s transpose applied to `v`: the sum of `m`'s rows weighted by `v`. */
export function transposedTimes(m, v) {
  return add(add(scale(m[0], v[0]), scale(m[1], v[1])), scale(m[2], v[2]));
}

/** A rotation matrix of `degrees` about `axis` (Rodrigues: I + sin K + (1 - cos) K K). */
export function turn(axis, degrees) {
  const [x, y, z] = unit(axis);
  const angle = (degrees * Math.PI) / 180;
  const sin = Math.sin(angle);
  const fold = 1 - Math.cos(angle);
  const k = [
    [0, -z, y],
    [z, 0, -x],
    [-y, x, 0],
  ];
  const kk = matMul(k, k);
  const out = identity();
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      out[row][column] += sin * k[row][column] + fold * kk[row][column];
    }
  }
  return out;
}
