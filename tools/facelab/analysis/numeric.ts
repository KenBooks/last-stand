// Facelab's analysis: the statistics and small linear algebra numpy gave the Python stages (percentiles as numpy's
// linear ones, polyfit, interp, a dense solve, a symmetric eigen-decomposition).

/** The mean (NaN of none). */
export function mean(values: ArrayLike<number>): number {
  if (!values.length) return NaN;
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i];
  return sum / values.length;
}

/** The mean of the finite values alone (np.nanmean). */
export function finiteMean(values: number[]): number {
  return mean(values.filter(Number.isFinite));
}

/** The standard deviation over all of them (numpy's default, ddof 0). */
export function deviation(values: ArrayLike<number>): number {
  const centre = mean(values);
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += (values[i] - centre) ** 2;
  return Math.sqrt(sum / values.length);
}

/** A sorted copy. */
export function sorted(values: ArrayLike<number>): Float64Array {
  return Float64Array.from(values).sort();
}

/** The `q`th percentile (0..100), interpolated between the nearest two as numpy's default. */
export function percentile(values: ArrayLike<number>, q: number): number {
  return percentileOfSorted(sorted(values), q);
}

/** The `q`th percentile of values already sorted. */
export function percentileOfSorted(values: Float64Array, q: number): number {
  if (!values.length) return NaN;
  const at = ((values.length - 1) * q) / 100;
  const low = Math.floor(at);
  const high = Math.min(values.length - 1, low + 1);
  return values[low] + (values[high] - values[low]) * (at - low);
}

/** Several percentiles of the same values. */
export function percentiles(values: ArrayLike<number>, qs: number[]): number[] {
  const order = sorted(values);
  return qs.map((q) => percentileOfSorted(order, q));
}

/** The median. */
export function median(values: ArrayLike<number>): number {
  return percentile(values, 50);
}

/** The index of the largest value. */
export function argMax(values: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] > values[best]) best = i;
  return best;
}

/** The index of the smallest value. */
export function argMin(values: ArrayLike<number>): number {
  let best = 0;
  for (let i = 1; i < values.length; i++) if (values[i] < values[best]) best = i;
  return best;
}

/** Numbers from `start` by `step` up to `stop`, exclusive (np.arange). */
export function range(start: number, stop: number, step = 1): number[] {
  const count = Math.max(0, Math.ceil((stop - start) / step));
  return Array.from({ length: count }, (_, i) => start + i * step);
}

/** `count` numbers evenly from `start` to `stop`, both included (np.linspace). */
export function linspace(start: number, stop: number, count: number): number[] {
  if (count === 1) return [start];
  return Array.from({ length: count }, (_, i) => start + ((stop - start) * i) / (count - 1));
}

/** `y` at `x` along a line through (xs, ys), xs rising, held at the ends (np.interp). */
export function interp(x: number, xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  if (x <= xs[0]) return ys[0];
  const last = xs.length - 1;
  if (x >= xs[last]) return ys[last];
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (xs[middle] <= x) low = middle;
    else high = middle;
  }
  return ys[low] + ((ys[high] - ys[low]) * (x - xs[low])) / (xs[high] - xs[low]);
}

/** The least-squares polynomial of `degree` through the points, highest power first (np.polyfit). */
export function polyfit(xs: ArrayLike<number>, ys: ArrayLike<number>, degree: number): number[] {
  const size = degree + 1;
  const normal = Array.from({ length: size }, () => new Array(size).fill(0));
  const right = new Array(size).fill(0);
  for (let i = 0; i < xs.length; i++) {
    const powers = Array.from({ length: size }, (_, k) => xs[i] ** (degree - k));
    for (let r = 0; r < size; r++) {
      right[r] += powers[r] * ys[i];
      for (let c = 0; c < size; c++) normal[r][c] += powers[r] * powers[c];
    }
  }
  return solve(normal, right);
}

/** A polynomial (highest power first) at x (np.polyval). */
export function polyval(coefficients: number[], x: number): number {
  return coefficients.reduce((sum, c) => sum * x + c, 0);
}

/** x with A x = b, by Gaussian elimination with partial pivoting (A square, copied). */
export function solve(matrix: number[][], right: number[]): number[] {
  const size = right.length;
  const a = matrix.map((row, i) => [...row, right[i]]);
  for (let col = 0; col < size; col++) {
    let pivot = col;
    for (let r = col + 1; r < size; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const lead = a[col][col] || 1e-300;
    for (let r = col + 1; r < size; r++) {
      const factor = a[r][col] / lead;
      if (!factor) continue;
      for (let c = col; c <= size; c++) a[r][c] -= factor * a[col][c];
    }
  }
  const x = new Array(size).fill(0);
  for (let r = size - 1; r >= 0; r--) {
    let sum = a[r][size];
    for (let c = r + 1; c < size; c++) sum -= a[r][c] * x[c];
    x[r] = sum / (a[r][r] || 1e-300);
  }
  return x;
}

/**
 * The eigenvalues and eigenvectors of a symmetric matrix (Jacobi rotations): `vectors[k]` goes with `values[k]`,
 * the largest first.
 */
export function symmetricEigen(matrix: number[][]): { values: number[]; vectors: number[][] } {
  const size = matrix.length;
  const a = matrix.map((row) => [...row]);
  const v = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < size; i++) for (let j = i + 1; j < size; j++) off += a[i][j] ** 2;
    if (off < 1e-24) break;
    for (let p = 0; p < size; p++) {
      for (let q = p + 1; q < size; q++) {
        if (Math.abs(a[p][q]) < 1e-300) continue;
        rotate(a, v, p, q);
      }
    }
  }
  const order = Array.from({ length: size }, (_, i) => i).sort((i, j) => a[j][j] - a[i][i]);
  return { values: order.map((i) => a[i][i]), vectors: order.map((i) => v.map((row) => row[i])) };
}

/** one Jacobi rotation zeroing a[p][q] */
function rotate(a: number[][], v: number[][], p: number, q: number): void {
  const size = a.length;
  const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
  const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
  const c = 1 / Math.sqrt(t * t + 1);
  const s = t * c;
  for (let k = 0; k < size; k++) {
    const akp = a[k][p];
    const akq = a[k][q];
    a[k][p] = c * akp - s * akq;
    a[k][q] = s * akp + c * akq;
  }
  for (let k = 0; k < size; k++) {
    const apk = a[p][k];
    const aqk = a[q][k];
    a[p][k] = c * apk - s * aqk;
    a[q][k] = s * apk + c * aqk;
  }
  for (let k = 0; k < size; k++) {
    const vkp = v[k][p];
    const vkq = v[k][q];
    v[k][p] = c * vkp - s * vkq;
    v[k][q] = s * vkp + c * vkq;
  }
}

/** A seeded generator of numbers in [0, 1) (mulberry32): the same draws on every run. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` distinct items of `items`, drawn by `random` (a partial Fisher-Yates shuffle). */
export function choose<T>(items: T[], count: number, random: () => number): T[] {
  const pool = [...items];
  const take = Math.min(count, pool.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, take);
}
