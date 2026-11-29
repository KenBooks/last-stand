// Facelab's dense maps: our head's distance field (src/entities/models/face.ts), evaluated in the analysis page (the
// fitter loads the same module in Node: sdf.mjs): points to their distance from the skin and its gradient, and the
// skin's own mesh (headGrid) with its mean curvature (half the field's Laplacian).

import { FACES, type FaceId, headGrid, headSDF } from '../../../../src/entities/models/face';

/** Our head's distance field for a class's face. */
export class HeadField {
  private readonly shape;

  constructor(cls: string) {
    const shape = FACES[cls as FaceId];
    if (!shape) throw new Error(`dense: no face ${cls}`);
    this.shape = shape;
  }

  /** the distance from the skin at (x, y, z) mm (+ outside) */
  distance(x: number, y: number, z: number): number {
    return headSDF(x, y, z, this.shape);
  }

  /** each point's distance (x y z each, mm) and its gradient (central differences 0.25 mm apart) */
  evaluate(points: Float64Array): { distance: Float64Array; gradient: Float64Array } {
    const count = points.length / 3;
    const distance = new Float64Array(count);
    const gradient = new Float64Array(count * 3);
    const step = 0.25;
    const f = (x: number, y: number, z: number) => headSDF(x, y, z, this.shape);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
      distance[i] = f(x, y, z);
      gradient[i * 3] = (f(x + step, y, z) - f(x - step, y, z)) / (2 * step);
      gradient[i * 3 + 1] = (f(x, y + step, z) - f(x, y - step, z)) / (2 * step);
      gradient[i * 3 + 2] = (f(x, y, z + step) - f(x, y, z - step)) / (2 * step);
    }
    return { distance, gradient };
  }

  /** each point's distance alone */
  distances(points: Float64Array): Float64Array {
    return Float64Array.from({ length: points.length / 3 }, (_, i) =>
      headSDF(points[i * 3], points[i * 3 + 1], points[i * 3 + 2], this.shape));
  }

  /**
   * the skin's own mesh (220 x 160 cells, row-major) and its mean curvature at each point (1/mm, + bulging): a
   * distance field's Laplacian is twice the surface's mean curvature
   */
  grid(): { nu: number; nv: number; points: Float64Array; curvature: Float64Array } {
    const grid = headGrid(this.shape, 220, 160);
    const count = (grid.nu + 1) * (grid.nv + 1);
    const h = 1.2;
    const f = (x: number, y: number, z: number) => headSDF(x, y, z, this.shape);
    const curvature = new Float64Array(count);
    for (let k = 0; k < count; k++) {
      const [x, y, z] = [grid.p[k * 3], grid.p[k * 3 + 1], grid.p[k * 3 + 2]];
      const centre = f(x, y, z);
      const sum = f(x + h, y, z) + f(x - h, y, z) + f(x, y + h, z) + f(x, y - h, z) + f(x, y, z + h) + f(x, y, z - h);
      curvature[k] = (sum - 6 * centre) / (h * h) / 2;
    }
    return { nu: grid.nu, nv: grid.nv, points: Float64Array.from(grid.p), curvature };
  }
}
