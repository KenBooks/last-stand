// tools/lab guidewalk's frame drawn over a kept scene: on a still guide page, its UI changed (another entry marked),
// the frames drawn over the scene the engine kept (Bulwark's `render_over`, `core/stillFrame.ts`) held to the same
// frame drawn whole. Drawn over, a frame shows what changed in the UI and nothing of the scene's own work; a frame
// left as drawn, or a grade or panel left out of the over draw, shows as pixels apart.
import type { Lab } from './lab';
import { drawnCanvas, webGpuPixels } from './pixels';
import { render } from '../../../src/core/renderer';
import { STILL, drawNextFrame, stillCount } from '../../../src/core/stillFrame';
import { overChanged } from '../../../src/engine/frameChanged';
import { RUST } from '../../../src/engine';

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
  /** a second frame drawn over the scene right after the first: its pixels apart from the frame drawn whole, the
   *  scene's draws in it, and whether the engine draws the scene straight onto the screen (where the first keeps a
   *  picture of the scene and the second must lay it down again, drawing none of the scene) */
  againDiffer: number;
  againDraws: number;
  direct: boolean;
}

/** The engine as the page holds it, where the tree has it so (an A/B's other commit may not). */
interface EngineHandle {
  stats?: () => ArrayLike<number>;
  draws_direct?: () => boolean;
}

/** The scene's draws in the frame the engine drew last, and whether it draws the scene straight onto the screen. */
function sceneDrawn(): { draws: number; direct: boolean } {
  const handle = (RUST.bridge as { handle?: EngineHandle } | null)?.handle;
  return { draws: handle?.stats?.()[0] ?? -1, direct: handle?.draws_direct?.() ?? false };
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
    // (and again: straight onto the screen the first keeps a picture of the scene as it draws it, and the next
    // lays that picture down)
    overChanged('the lab');
    render();
    const again = frameShown();
    const { draws, direct } = sceneDrawn();
    STILL.overKeeps = false;
    drawNextFrame();
    render();
    const whole = frameShown();
    const total = whole.width * whole.height;
    return { over: stillCount.over - overBefore, differ: pixelsApart(over, whole), total, why,
      againDiffer: pixelsApart(again, whole), againDraws: draws, direct };
  } finally {
    STILL.overKeeps = false;
    undo();
    window.__labClock.flow(true);
  }
}

/** what a frame over a still scene that drew the scene again is called (the `redrawn` canary looks for it) */
export const REDRAWN = 'the scene was drawn again';

/** The line it reads as, and its problem where a frame drawn over differs, none was, or one drew the scene again
 *  where a picture of it is kept. */
export function overLine(held: OverHeld): { line: string; problem: string | null } {
  const share = held.differ / held.total;
  const againShare = held.againDiffer / held.total;
  const how = held.direct ? 'the scene drawn straight onto the screen' : 'the scene graded from its frame of light';
  const line = `a still page's UI changed: ${held.over} frames drawn over the kept scene, ${held.differ} pixels`
    + ` apart from the frame drawn whole (${(share * 100).toFixed(3)}%); the next one ${held.againDiffer} apart, `
    + `${held.againDraws} draws of the scene in it (${how})`;
  if (share > MOST_DIFFER) return { line, problem: `a frame drawn over the kept scene differs: ${line}` };
  if (againShare > MOST_DIFFER) return { line, problem: `a second frame drawn over the kept scene differs: ${line}` };
  if (held.direct && held.againDraws > 0) {
    return { line, problem: `${REDRAWN}: ${held.againDraws} draws in a second frame over a still scene (${line})` };
  }
  if (held.over === 0) return { line, problem: `no frame was drawn over the kept scene as the UI changed (${held.why})` };
  return { line, problem: null };
}
