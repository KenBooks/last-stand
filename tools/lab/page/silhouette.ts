// A body's footprint as seen from straight above (tools/lab `drag`'s bodies): its triangles laid flat on a grid round
// its middle and the cells they cover counted, so the room a foe keeps can be judged against the area its body takes
// (an arm out, a mushroom's cap, a stag's length each count by the area they cover, not by how far they reach).

/** the grid's cell (m) */
const CELL = 0.02;

/** Triangles as flat (x, z) corners, three to a triangle. */
export type FlatTriangles = number[];

/** Whether (`px`, `pz`) lies inside the triangle (`ax`, `az`), (`bx`, `bz`), (`cx`, `cz`), either way round. */
function inside(px: number, pz: number, corners: number[]): boolean {
  const [ax, az, bx, bz, cx, cz] = corners;
  const d1 = (px - bx) * (az - bz) - (ax - bx) * (pz - bz);
  const d2 = (px - cx) * (bz - cz) - (bx - cx) * (pz - cz);
  const d3 = (px - ax) * (cz - az) - (cx - ax) * (pz - az);
  const negative = d1 < 0 || d2 < 0 || d3 < 0;
  const positive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(negative && positive);
}

/**
 * The area the flat triangles cover (m²), counted on a grid of `CELL` round (0, 0) out to `reach` m: each cell whose
 * middle a triangle covers, once however many do.
 */
export function coveredArea(triangles: FlatTriangles, reach: number): number {
  const side = Math.ceil((reach * 2) / CELL);
  const covered = new Uint8Array(side * side);
  const cellOf = (v: number): number => Math.floor((v + reach) / CELL);
  for (let t = 0; t + 5 < triangles.length; t += 6) {
    const corners = triangles.slice(t, t + 6);
    const xs = [corners[0], corners[2], corners[4]];
    const zs = [corners[1], corners[3], corners[5]];
    const fromX = Math.max(0, cellOf(Math.min(...xs))), toX = Math.min(side - 1, cellOf(Math.max(...xs)));
    const fromZ = Math.max(0, cellOf(Math.min(...zs))), toZ = Math.min(side - 1, cellOf(Math.max(...zs)));
    for (let i = fromX; i <= toX; i++) {
      for (let j = fromZ; j <= toZ; j++) {
        const x = (i + 0.5) * CELL - reach, z = (j + 0.5) * CELL - reach;
        if (!covered[i * side + j] && inside(x, z, corners)) covered[i * side + j] = 1;
      }
    }
  }
  let cells = 0;
  for (const cell of covered) cells += cell;
  return cells * CELL * CELL;
}

/** The radius of a circle of `area` (m): a footprint's as one round body. */
export const roundOf = (area: number): number => Math.sqrt(area / Math.PI);
