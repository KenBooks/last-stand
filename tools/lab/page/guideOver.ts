// tools/lab guidewalk's frame drawn over a kept scene: on a still guide page, its UI changed (another entry marked),
// the frames drawn over the scene the engine kept (Bulwark's `render_over`, `core/stillFrame.ts`) held to the same
// frame drawn whole. Drawn over, a frame shows what changed in the UI and nothing of the scene's own work; a frame
// left as drawn, or a grade or panel left out of the over draw, shows as pixels apart.
import type { Lab } from './lab';
import { drawnCanvas, webGpuPixels } from './pixels';
import { render } from '../../../src/core/renderer';
import { STILL, drawNextFrame, stillCount } from '../../../src/core/stillFrame';
import { overChanged } from '../../../src/engine/frameChanged';

/** a pixel differs where a channel is more than this many levels of 255 apart */
const LEVELS = 3;
/** frames stepped after the UI changed, for the kit to follow it */
const FOLLOW = 3;
/** the share of the frame's pixels that may differ */
const MOST_DIFFER = 0.0005;

/** What a frame drawn over a kept scene was against the same frame drawn whole. */
export interface OverHeld {
  /** frames drawn over the kept scene while the UI changed */
  over: number;
  /** pixels apart from the frame drawn whole, and the frame's pixels */
  differ: number;
  total: number;
  /** why the last frame before the whole one was drawn as it was */
  why: string;
}

/** The frame as the canvas shows it now (read in the task that drew it, where it was drawn). */
function frameShown(): ImageData {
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

/** Another of the guide's entries marked than the one marked now (the UI's change), and the call that undoes it. */
function markAnother(): () => void {
  const entries = [...document.querySelectorAll<HTMLElement>('#guide [data-ge]')];
  const marked = entries.find((entry) => entry.classList.contains('active'));
  const other = entries.find((entry) => entry !== marked);
  if (!other) throw new Error('lab: guidewalk: no second entry to mark');
  marked?.classList.remove('active');
  other.classList.add('active');
  return () => {
    other.classList.remove('active');
    marked?.classList.add('active');
  };
}

/** The page shown now, its UI changed with the clock stood still, drawn over its kept scene and then whole;
 *  `keeps` is the canary's: the frames that should be drawn over left as drawn. */
export async function overHeld(lab: Lab, keeps: boolean): Promise<OverHeld> {
  window.__labClock.flow(false);
  const overBefore = stillCount.over;
  const undo = markAnother();
  STILL.overKeeps = keeps;
  try {
    await lab.step(FOLLOW);
    // (drawn in this task, to be read in it: a frame over the scene with nothing changed is left as drawn)
    overChanged('the lab');
    render();
    const over = frameShown();
    const why = stillCount.why;
    STILL.overKeeps = false;
    drawNextFrame();
    render();
    const whole = frameShown();
    const total = whole.width * whole.height;
    return { over: stillCount.over - overBefore, differ: pixelsApart(over, whole), total, why };
  } finally {
    STILL.overKeeps = false;
    undo();
    window.__labClock.flow(true);
  }
}

/** The line it reads as, and its problem where the frame drawn over differs or none was. */
export function overLine(held: OverHeld): { line: string; problem: string | null } {
  const share = held.differ / held.total;
  const line = `a still page's UI changed: ${held.over} frames drawn over the kept scene, ${held.differ} pixels`
    + ` apart from the frame drawn whole (${(share * 100).toFixed(3)}%)`;
  if (share > MOST_DIFFER) return { line, problem: `a frame drawn over the kept scene differs: ${line}` };
  if (held.over === 0) return { line, problem: `no frame was drawn over the kept scene as the UI changed (${held.why})` };
  return { line, problem: null };
}
