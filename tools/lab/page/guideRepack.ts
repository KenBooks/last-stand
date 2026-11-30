// tools/lab guidewalk's repack held still: a guide page made whole, the atlas packed again on it, and the frame after
// held to the frame before, pixel for pixel. A repack moves each label's pixels to a slot of a fresh atlas on the GPU
// (`moveLabels` in src/ui/overlay/layer.ts, Bulwark's `overlay_repack`), and a move copied from the wrong place, or
// a panel left reading the old slot, shows on the page as words torn or gone.
import type { Lab } from './lab';
import { drawnCanvas, webGpuPixels } from './pixels';
import { render } from '../../../src/core/renderer';
import { overChanged } from '../../../src/engine/frameChanged';
import { atlasPlant, atlasRepacks, repackNow } from '../../../src/ui/overlay/layer';

/** a pixel differs where a channel is more than this many levels of 255 apart */
const LEVELS = 3;
/** frames stepped before each read, for the page and the atlas to settle */
const SETTLE = 3;
/** the share of the frame's pixels that may differ (the grain and the like): a torn word is far more */
const MOST_DIFFER = 0.0005;

/** What a repack held still did to the frame. */
export interface RepackHeld {
  /** labels the repack moved on the GPU */
  moved: number;
  /** pixels apart from the frame before, and the frame's pixels */
  differ: number;
  total: number;
}

/** The frame as drawn now, read in the task that drew it. */
function frameNow(): ImageData {
  // (drawn in this task, to be read in it: a still frame with nothing changed is left as drawn)
  overChanged('the lab');
  render();
  const canvas = drawnCanvas();
  return webGpuPixels({ left: 0, top: 0, width: canvas.width, height: canvas.height });
}

/** How many of `after`'s pixels are apart from `before`'s by more than `LEVELS`. */
function pixelsApart(before: ImageData, after: ImageData): number {
  let apart = 0;
  for (let i = 0; i < before.data.length; i += 4) {
    const red = Math.abs(before.data[i] - after.data[i]);
    const green = Math.abs(before.data[i + 1] - after.data[i + 1]);
    const blue = Math.abs(before.data[i + 2] - after.data[i + 2]);
    if (Math.max(red, green, blue) > LEVELS) apart++;
  }
  return apart;
}

/** The page shown now held through a repack, the clock stood still; `offBy` px is the canary's move off its label. */
export async function repackHeld(lab: Lab, offBy: number): Promise<RepackHeld> {
  window.__labClock.flow(false);
  try {
    await lab.step(SETTLE);
    const before = frameNow();
    const movedBefore = atlasRepacks.moved;
    atlasPlant.moveOff = offBy;
    repackNow();
    await lab.step(SETTLE);
    const after = frameNow();
    const total = before.width * before.height;
    return { moved: atlasRepacks.moved - movedBefore, differ: pixelsApart(before, after), total };
  } finally {
    atlasPlant.moveOff = 0;
    window.__labClock.flow(true);
  }
}

/** The line it reads as, and its problem where the frame changed or nothing moved. */
export function repackLine(held: RepackHeld): { line: string; problem: string | null } {
  const share = held.differ / held.total;
  const line = `a repack on a still page: ${held.moved} labels moved, ${held.differ} pixels changed`
    + ` (${(share * 100).toFixed(3)}% of the frame)`;
  if (held.moved === 0) return { line, problem: 'a repack on a still page moved no label' };
  if (share > MOST_DIFFER) return { line, problem: `a repack changed the frame: ${line}` };
  return { line, problem: null };
}
