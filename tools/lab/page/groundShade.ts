// The shade shapes cast on level ground, weighed on a grid (tools/lab `light --shade`). A shape's shadow is its
// points moved along the sun's rays down to the ground, so a triangle's shadow is a triangle and a disc's, in any
// plane, an ellipse. A cell is in shade where its middle lies in a shadow, each cell once however many shapes shade
// it: shadows lying over each other add nothing, as on the ground.

/** A point or a way in the world: x, y (up), z. */
export type Point = readonly [number, number, number];

/** A point or a way on the ground: x, z. */
export type Ground = readonly [number, number];

/** A square grid over the ground: its corner, a cell's size, its cells a side, and which cells are in shade. */
export interface ShadeGrid {
  x: number;
  z: number;
  cell: number;
  side: number;
  shaded: Uint8Array;
}

/** Where `at`'s shadow falls on the ground (height 0), the sun standing `sun`'s way from it (its y over 0). */
export function fallen(at: Point, sun: Point): Ground {
  const along = at[1] / sun[1];
  return [at[0] - sun[0] * along, at[2] - sun[2] * along];
}

/** A grid of `side` cells a side with nothing in shade, over the square that holds every one of `points`. */
export function gridOver(points: Ground[], side: number): ShadeGrid {
  let leastX = Infinity;
  let leastZ = Infinity;
  let mostX = -Infinity;
  let mostZ = -Infinity;
  for (const [x, z] of points) {
    leastX = Math.min(leastX, x);
    leastZ = Math.min(leastZ, z);
    mostX = Math.max(mostX, x);
    mostZ = Math.max(mostZ, z);
  }
  const cell = Math.max(mostX - leastX, mostZ - leastZ) / side;
  return { x: leastX, z: leastZ, cell, side, shaded: new Uint8Array(side * side) };
}

/** A grid of `grid`'s place and size with nothing in shade. */
export function emptyLike(grid: ShadeGrid): ShadeGrid {
  return { ...grid, shaded: new Uint8Array(grid.shaded.length) };
}

/** How many cells of `grid` are in shade. */
export function shadedCells(grid: ShadeGrid): number {
  let cells = 0;
  for (const shaded of grid.shaded) cells += shaded;
  return cells;
}

/** How many cells are in shade in both of two grids of one place and size. */
export function shadedInBoth(one: ShadeGrid, other: ShadeGrid): number {
  let cells = 0;
  for (let at = 0; at < one.shaded.length; at++) cells += one.shaded[at] & other.shaded[at];
  return cells;
}

/** Puts in shade every cell of `grid` between `least` and `most` whose middle `inside` holds. */
function shadeWhere(grid: ShadeGrid, least: Ground, most: Ground, inside: (x: number, z: number) => boolean): void {
  const cellOf = (value: number, from: number): number => Math.floor((value - from) / grid.cell);
  const last = grid.side - 1;
  const fromColumn = Math.max(0, cellOf(least[0], grid.x));
  const toColumn = Math.min(last, cellOf(most[0], grid.x));
  const fromRow = Math.max(0, cellOf(least[1], grid.z));
  const toRow = Math.min(last, cellOf(most[1], grid.z));
  for (let column = fromColumn; column <= toColumn; column++) {
    const x = grid.x + (column + 0.5) * grid.cell;
    for (let row = fromRow; row <= toRow; row++) {
      const z = grid.z + (row + 0.5) * grid.cell;
      if (inside(x, z)) grid.shaded[column * grid.side + row] = 1;
    }
  }
}

/** Which side of the line from `from` to `to` the point `x`, `z` lies on: over 0 one side, under 0 the other. */
function sideOf(from: Ground, to: Ground, x: number, z: number): number {
  return (to[0] - from[0]) * (z - from[1]) - (to[1] - from[1]) * (x - from[0]);
}

/** Puts in shade the cells of `grid` whose middles lie in the triangle `a`, `b`, `c`, wound either way. */
export function shadeTriangle(grid: ShadeGrid, a: Ground, b: Ground, c: Ground): void {
  const least: Ground = [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1])];
  const most: Ground = [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1])];
  shadeWhere(grid, least, most, (x, z) => {
    const sides = [sideOf(a, b, x, z), sideOf(b, c, x, z), sideOf(c, a, x, z)];
    return sides.every((side) => side >= 0) || sides.every((side) => side <= 0);
  });
}

/**
 * Puts in shade the cells of `grid` whose middles lie in the ellipse round `middle` whose two half-axes, as they lie
 * on the ground, are `one` and `other` (a disc's shadow: its two radii square to each other, fallen). One seen edge
 * on, its axes along one line, shades nothing.
 */
export function shadeEllipse(grid: ShadeGrid, middle: Ground, one: Ground, other: Ground): void {
  const area = one[0] * other[1] - one[1] * other[0];
  if (Math.abs(area) < grid.cell * grid.cell * 1e-6) return;
  const reachX = Math.hypot(one[0], other[0]);
  const reachZ = Math.hypot(one[1], other[1]);
  const least: Ground = [middle[0] - reachX, middle[1] - reachZ];
  const most: Ground = [middle[0] + reachX, middle[1] + reachZ];
  shadeWhere(grid, least, most, (x, z) => {
    const offX = x - middle[0];
    const offZ = z - middle[1];
    const alongOne = (offX * other[1] - offZ * other[0]) / area;
    const alongOther = (one[0] * offZ - one[1] * offX) / area;
    return alongOne * alongOne + alongOther * alongOther <= 1;
  });
}
