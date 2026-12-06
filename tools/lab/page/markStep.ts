// A step of the lab's own for `lab marks --stand step`: a block taller than a mark's box reaches on level ground,
// drawn (a mark is laid on what the engine draws) and in the floor's heights (`groundHeight`, which a mark's box is
// sized by), beside where he stands. No battleground has a step this tall yet; a new map may.
import { LitMaterial, Mesh, shapes } from './sceneApi.ts';
import { G } from '../../../src/state';
import { reliefNow, setRelief, type Relief } from '../../../src/world/ground';
import { drawnWhole } from './gpuTurns';
import { frameNow } from './flashSources';
import type { Lab } from './lab';

/** The step: how far east of him its near side is, how wide (east to west) and deep (north to south) it is, and how
 *  high (m): past the 0.6 m a mark's box reaches on level ground, and past its fade's start (0.36 m) */
export const STEP = { from: 1.5, wide: 3, deep: 4, high: 0.8 };
/** the relief's grid: its half side round the world's middle and its cell (m) */
const GRID = { half: 24, cell: 0.1 };
const STEP_NAME = 'lab marks: step';

/** A step laid beside (x, z), and how to take it away again. */
export interface LaidStep {
  /** the step's middle (x, z) */
  middle: [number, number];
  /** the step taken away and the floor's relief put back as it was */
  lift(): void;
}

/** The step laid `STEP.from` m east of (x, z), drawn and in the floor's heights, its pipeline made before it's read. */
export async function layStep(lab: Lab, x: number, z: number): Promise<LaidStep> {
  const before = reliefNow();
  const west = x + STEP.from;
  const middle: [number, number] = [west + STEP.wide / 2, z];
  setRelief(stepRelief(west, z));
  const block = new Mesh(shapes.box(STEP.wide, STEP.high, STEP.deep), new LitMaterial({ color: 0x6a6258 }));
  block.name = STEP_NAME;
  block.position.set(middle[0], STEP.high / 2, middle[1]);
  G.scene.add(block);
  await drawnWhole(() => frameNow(lab));
  return {
    middle,
    lift(): void {
      block.removeFromParent();
      setRelief(before);
    },
  };
}

/** The floor's heights with the step on them: `STEP.high` over its square, nothing elsewhere. */
function stepRelief(west: number, z: number): Relief {
  const n = Math.round((2 * GRID.half) / GRID.cell) + 1;
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    const cellZ = -GRID.half + j * GRID.cell;
    if (Math.abs(cellZ - z) > STEP.deep / 2) continue;
    for (let i = 0; i < n; i++) {
      const cellX = -GRID.half + i * GRID.cell;
      if (cellX >= west && cellX <= west + STEP.wide) heights[j * n + i] = STEP.high;
    }
  }
  return { half: GRID.half, cell: GRID.cell, n, heights };
}
