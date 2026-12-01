// Facelab's analysis: Delaunay triangles of scattered points (delaunator, ISC) and the linear interpolation over them
// that scipy's LinearNDInterpolator gave the Python stages (NaN outside the points' hull).

import Delaunator from 'delaunator';
import type { Point } from './geometry';

/** A triangle as three indices into its points. */
export type Triangle = [number, number, number];

/** The Delaunay triangles of points (indices into them). */
export function triangulate(points: Point[]): Triangle[] {
  const flat = new Float64Array(points.length * 2);
  points.forEach(([x, y], i) => {
    flat[i * 2] = x;
    flat[i * 2 + 1] = y;
  });
  const indices = new Delaunator(flat).triangles;
  const out: Triangle[] = [];
  for (let i = 0; i < indices.length; i += 3) out.push([indices[i], indices[i + 1], indices[i + 2]]);
  return out;
}

/** A value interpolated linearly over the Delaunay triangles of scattered points. */
export class LinearInterpolator {
  private readonly points: Point[];
  private readonly values: ArrayLike<number>;
  private readonly triangles: Triangle[];
  private readonly cell: number;
  private readonly x0: number;
  private readonly y0: number;
  private readonly columns: number;
  private readonly buckets: Map<number, number[]>;

  constructor(points: Point[], values: ArrayLike<number>) {
    this.points = points;
    this.values = values;
    this.triangles = triangulate(points);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    this.x0 = Math.min(...xs);
    this.y0 = Math.min(...ys);
    const span = Math.max(Math.max(...xs) - this.x0, Math.max(...ys) - this.y0, 1e-9);
    // (about as many buckets as triangles: a query looks at a handful)
    this.cell = span / Math.max(1, Math.ceil(Math.sqrt(this.triangles.length)));
    this.columns = Math.ceil(span / this.cell) + 1;
    this.buckets = new Map();
    this.triangles.forEach((triangle, index) => this.register(triangle, index));
  }

  /** a triangle filed under every bucket its box overlaps */
  private register(triangle: Triangle, index: number): void {
    const corners = triangle.map((k) => this.points[k]);
    const [c0, c1] = this.bucketOf(Math.min(...corners.map((p) => p[0])), Math.min(...corners.map((p) => p[1])));
    const [c2, c3] = this.bucketOf(Math.max(...corners.map((p) => p[0])), Math.max(...corners.map((p) => p[1])));
    for (let row = c1; row <= c3; row++) {
      for (let column = c0; column <= c2; column++) {
        const key = row * this.columns + column;
        const list = this.buckets.get(key);
        if (list) list.push(index);
        else this.buckets.set(key, [index]);
      }
    }
  }

  /** the bucket column and row of a point */
  private bucketOf(x: number, y: number): [number, number] {
    return [Math.floor((x - this.x0) / this.cell), Math.floor((y - this.y0) / this.cell)];
  }

  /** the value at (x, y), NaN outside the points' hull */
  at(x: number, y: number): number {
    const [column, row] = this.bucketOf(x, y);
    if (column < 0 || row < 0 || column >= this.columns) return NaN;
    for (const index of this.buckets.get(row * this.columns + column) ?? []) {
      const weights = this.barycentric(this.triangles[index], x, y);
      if (!weights) continue;
      const [a, b, c] = this.triangles[index];
      return weights[0] * this.values[a] + weights[1] * this.values[b] + weights[2] * this.values[c];
    }
    return NaN;
  }

  /** a point's barycentric weights in a triangle, or null outside it */
  private barycentric(triangle: Triangle, x: number, y: number): [number, number, number] | null {
    const [a, b, c] = triangle.map((k) => this.points[k]);
    const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (Math.abs(det) < 1e-12) return null;
    const wa = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / det;
    const wb = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / det;
    const wc = 1 - wa - wb;
    const slack = -1e-9;
    return wa >= slack && wb >= slack && wc >= slack ? [wa, wb, wc] : null;
  }
}
