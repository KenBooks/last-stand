// The ground a skill's marks were laid over, for `lab marks` judging a skill that lays many (Starfall a mark a
// crystal, Bloodrush a trail): the union of their discs, and how the pixels the marks changed fall in it and out of
// it. One mark's middle says nothing where a dozen overlap: their union does.

/** A mark's disc on the ground: its middle (m, east and south of the picture's middle) and its radius (m). */
export interface Disc {
  east: number;
  south: number;
  radius: number;
}

/** A changed pixel's place on the ground, as `Disc`'s. */
export interface Spot {
  east: number;
  south: number;
}

/** How the changed pixels fall on the marks' discs. */
export interface Footprint {
  /** the discs' union, m² */
  area: number;
  /** the share of the changed pixels inside the union, grown by the margin */
  inside: number;
  /** the share of the changed pixels outside it: the marks drawn where none was laid */
  outside: number;
}

/** whether a spot lies on any of the discs, each grown by `margin` (m) */
export function onDiscs(spot: Spot, discs: readonly Disc[], margin = 0): boolean {
  return discs.some((disc) => Math.hypot(spot.east - disc.east, spot.south - disc.south) <= disc.radius + margin);
}

/** The discs' union's area (m²), counted on a grid of `cell` m squares by each square's middle. */
export function unionArea(discs: readonly Disc[], cell = 0.05): number {
  if (discs.length === 0) return 0;
  const west = Math.min(...discs.map((disc) => disc.east - disc.radius));
  const east = Math.max(...discs.map((disc) => disc.east + disc.radius));
  const north = Math.min(...discs.map((disc) => disc.south - disc.radius));
  const south = Math.max(...discs.map((disc) => disc.south + disc.radius));
  let count = 0;
  for (let y = north + cell / 2; y < south; y += cell) {
    for (let x = west + cell / 2; x < east; x += cell) {
      if (onDiscs({ east: x, south: y }, discs)) count++;
    }
  }
  return count * cell * cell;
}

/** How the changed spots fall on the discs, each disc grown by `margin` (m) for the shapes' ragged rims. */
export function footprintOf(spots: readonly Spot[], discs: readonly Disc[], margin: number): Footprint {
  const area = unionArea(discs);
  if (spots.length === 0) return { area, inside: 0, outside: 0 };
  const inside = spots.filter((spot) => onDiscs(spot, discs, margin)).length;
  return { area, inside: inside / spots.length, outside: 1 - inside / spots.length };
}

/** A square of the ground under a mark (its middle, as `Spot`'s), and whether it lies off the mark's own level. */
export interface GroundCell extends Spot {
  off: boolean;
}

/** How much of the ground under a mark it covers, on its level and off it (a root's top, a step below). */
export interface LevelCover {
  /** the squares on its level and off it */
  onCells: number;
  offCells: number;
  /** the share of each holding a changed spot */
  on: number;
  off: number;
}

/** Whether each square (`cell` m across, its middle in `cells`) holds a changed spot. */
export function cellsCovered(spots: readonly Spot[], cells: readonly Spot[], cell: number): boolean[] {
  const key = (east: number, south: number): string => `${Math.floor(east / cell)},${Math.floor(south / cell)}`;
  const changed = new Set(spots.map((spot) => key(spot.east, spot.south)));
  return cells.map((square) => changed.has(key(square.east, square.south)));
}

/** The share of the squares (`cell` m across, each its middle in `cells`) on the mark's level and off it that hold
 *  a changed spot: a mark laid on its level alone covers the one and not the other. */
export function coverByLevel(spots: readonly Spot[], cells: readonly GroundCell[], cell: number): LevelCover {
  const covered = cellsCovered(spots, cells, cell);
  const offCells = cells.filter((square) => square.off).length;
  const onCells = cells.length - offCells;
  const offCovered = cells.filter((square, index) => square.off && covered[index]).length;
  const onCovered = cells.filter((square, index) => !square.off && covered[index]).length;
  return {
    onCells,
    offCells,
    on: onCells > 0 ? onCovered / onCells : 0,
    off: offCells > 0 ? offCovered / offCells : 0,
  };
}
