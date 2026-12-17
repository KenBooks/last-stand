// Odo's coin (out of his model, merchant.ts, which reaches the page): his shop's builder and its wares lay it, and a
// worker may build his shop (#1506).
import { type Geometry, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';

/** A struck coin (its faces along y, 34 mm across): a raised rim round each face, the face sunk inside it, a boss in
 *  its middle where the head is struck, the edge worn round. */
export function coinGeometry(): Geometry {
  const r = 0.017, h = 0.0014;
  const half: [number, number][] = [[0, h + 0.0004], [0.004, h + 0.0005], [0.006, h], [r - 0.003, h], [r - 0.0018, h + 0.0005],
    [r - 0.0004, h + 0.0002], [r, 0]];
  // (from the bottom face's middle round the rim to the top's: a lathe's profile, bottom to top)
  const profile = [...half.map(([x, y]) => [x, -y] as [number, number]), ...half.slice(0, -1).reverse()];
  return shapes.lathe(profile.map(([x, y]) => new Vec2(x, y)), 28);
}
