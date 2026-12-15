// Faceted cuts shared by the loose stones, the pendant and the tiered display.
import { Vec3 } from '../engine/api/index.ts';
import { fromPoints, outward, painted, shade, type Rgb } from './decorCarve';

/** Two staggered rings of triangular facets between the girdle and table. Tint each
 *  facet by its direction so the cuts are still distinct in the shadow of the next tier. */
export function jewel(radius: number, colour: Rgb, sides: number, tall = false) {
  const r = radius / 1000;
  const points: Vec3[] = [];
  const step = Math.PI * 2 / sides;
  const vertex = (k: number, w: number, h: number) =>
    new Vec3(Math.sin(k * step) * w * r, h * r, Math.cos(k * step) * w * r);
  for (let i = 0; i < sides; i++) {
    const a = vertex(i, 1, 0), b = vertex(i + 1, 1, 0);
    const c = vertex(i + 0.5, 0.84, 0.33), d = vertex(i + 1.5, 0.84, 0.33);
    const e = vertex(i, 0.44, 0.57), f = vertex(i + 1, 0.44, 0.57);
    points.push(vertex(0, 0, -0.72), b, a, a, b, c, b, d, c, c, d, f, c, f, e, e, f, vertex(0, 0, 0.57));
  }
  const cut = outward(fromPoints(points));
  const stone = painted(cut, (_, n) => {
    if (n.y > 0.99) return shade(colour, 0.8);
    const azimuth = Math.atan2(n.x, n.z);
    const light = 0.7 + 0.33 * Math.cos(azimuth * sides) + 0.22 * Math.sin(azimuth * 3);
    const glint = n.y > 0 && light > 1.05 ? 0.22 : 0;
    return [colour[0] * light + glint, colour[1] * light + glint, colour[2] * light + glint];
  });
  return tall ? stone.scale(0.85, 1, 1.26) : stone;
}
