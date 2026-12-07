// A wing against the cottage it's built onto, in the roofs' map (`paintRoofs` in src/core/sight.ts): the map that
// keeps a shut house from opening over ground within its own walls. It is halfway up at a footprint's own edge, so
// where a wing's footprint met its cottage's edge to edge it dipped along the wall they share, under the value the
// engine's rule takes for within walls, and a cover over the house opened in a sliver along that line: found by a
// blind review of the hall's wall standing over the Homestead's wing, two pale slivers a pixel high (#1199).
//
// Read from the map itself, along that wall and a step either side of it: no frame is drawn. `lab houserule` reads
// the frame in blocks, and held its 24 views with the slivers there.

import type { Lab } from './lab';
import { type Checked, failed, passed } from './rustPixels';
import { type RuleView, settledAt } from './rustHouseRule';
import * as sight from '../../../src/core/sight';
import type { SightRoof } from '../../../src/core/sight';
import { type Cottage, COTTAGES } from '../../../src/data/village';
import { G } from '../../../src/state';
import { COTTAGE } from '../../../src/world/villagePlan';

/** the name `lab houserule --only` runs this by */
export const WING_SEAM_NAME = 'a wing against its cottage, in the roofs\' map';
/** where he stands for it: in the village, whose roofs the map then holds */
const SEAM_VIEW: RuleView = { name: WING_SEAM_NAME, at: [-1.5, -13.6], turned: 180, zoom: 0.5 };
/** the least of the map that is within walls: just over where the engine's rule has a cover stand whole (0.79) */
const WITHIN_WALLS = 0.8;
/** how far in from the wing's side walls the wall is read from (m): nearer them the map is those walls' own ramp */
const FROM_SIDES = 1.2;
/** the steps along the wall, and either side of it, the map is read at (m) */
const ALONG_STEP = 0.2;
const ACROSS = [-0.3, -0.15, 0, 0.15, 0.3];

/** What the sight module gives a harness of the roofs' map, where the commit has it. */
interface RoofsHarness {
  roofsMapAt(x: number, z: number): number;
  holdRoofsAs(roofs: readonly SightRoof[] | null): void;
}

/** The harness's reads of the roofs' map, or none on a commit from before them (an A/B's other side). */
function roofsHarness(): RoofsHarness | null {
  const module = sight as Partial<RoofsHarness>;
  if (!module.roofsMapAt || !module.holdRoofsAs) return null;
  return { roofsMapAt: module.roofsMapAt, holdRoofsAs: module.holdRoofsAs };
}

/** A cottage's own footprint, as the map was painted with before a wing's reached into its cottage. */
function ownFootprint(cottage: Cottage): SightRoof {
  const halfW = (COTTAGE.w / 2) * cottage.size;
  const halfD = (COTTAGE.d / 2) * cottage.size;
  return { x: cottage.x, z: cottage.z, halfW, halfD, cos: Math.cos(cottage.facing), sin: Math.sin(cottage.facing) };
}

/** The least of the map along the wall `wing` shares with its cottage, and how many points were read. */
function leastAlongWall(harness: RoofsHarness, wing: Cottage): { least: number; points: number } {
  const own = ownFootprint(wing);
  let least = 1;
  let points = 0;
  for (let along = -own.halfW + FROM_SIDES; along <= own.halfW - FROM_SIDES; along += ALONG_STEP) {
    for (const across of ACROSS) {
      // (the wall they share is the wing's own front: `halfD` toward its cottage)
      const deep = own.halfD + across;
      const x = own.x + along * own.cos + deep * own.sin;
      const z = own.z - along * own.sin + deep * own.cos;
      least = Math.min(least, harness.roofsMapAt(x, z));
      points += 1;
    }
  }
  return { least, points };
}

/** The least of the map over every wing's shared wall. */
function leastOverWings(harness: RoofsHarness, wings: readonly Cottage[]): { least: number; points: number } {
  let least = 1;
  let points = 0;
  for (const wing of wings) {
    const read = leastAlongWall(harness, wing);
    least = Math.min(least, read.least);
    points += read.points;
  }
  return { least, points };
}

/** The same read with every wing's footprint its own alone, edge to edge with its cottage's: the canary's. */
function leastEdgeToEdge(harness: RoofsHarness, wings: readonly Cottage[]): number {
  const painted = G.arena.village.sight.roofs;
  const edgeToEdge = painted.map((roof, index) => {
    const cottage = COTTAGES[index];
    return cottage.wingOf === undefined ? roof : ownFootprint(cottage);
  });
  harness.holdRoofsAs(edgeToEdge);
  try {
    return leastOverWings(harness, wings).least;
  } finally {
    harness.holdRoofsAs(null);
  }
}

/** The roofs' map held within walls along every wall a wing shares with its cottage, and its canary caught. */
export async function wingSeamHolds(lab: Lab): Promise<Checked> {
  const harness = roofsHarness();
  if (!harness) return passed(`${WING_SEAM_NAME}: not read (this commit's sight has no read of the map)`);
  const wings = COTTAGES.filter((cottage) => cottage.wingOf !== undefined);
  if (!wings.length) return failed(`${WING_SEAM_NAME}: no cottage of the village has a wing, nothing read`);
  const stood = await settledAt(lab, SEAM_VIEW);
  try {
    const read = leastOverWings(harness, wings);
    const planted = leastEdgeToEdge(harness, wings);
    const line = `${WING_SEAM_NAME}: ${read.least.toFixed(2)} of 1 at the least along the wall they share `
      + `(${wings.length} wing, ${read.points} points); edge to edge it dips to ${planted.toFixed(2)}`;
    const wrong: string[] = [];
    if (read.least < WITHIN_WALLS) {
      const dip = `the map dips to ${read.least.toFixed(2)} along it, under ${WITHIN_WALLS}`;
      wrong.push(`${dip}: a cover opens in a sliver there`);
    }
    if (planted >= WITHIN_WALLS) {
      wrong.push(`canary: with the footprints edge to edge the map still reads ${planted.toFixed(2)}, nothing caught`);
    }
    return wrong.length ? failed(`${line}: ${wrong.join('; ')}`) : passed(line);
  } finally {
    await stood.done();
  }
}
