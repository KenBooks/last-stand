// `lab resize --drag --hand`: the owner's own drag of the window played again at its pace, its pauses kept (trace
// D3DV-CHAR, `OWNERS_DRAG`), a frame each time the browser draws one. `--drag` alone gives a new size every frame
// and holds the drag on however long its frames take, so it never met a pause: the scales fitted as the size
// stood mid-drag and again at once as the hand went on, a frame of 50 to 90 ms on the owner's PC each time.
import type { Screen } from './lab';
import type { DragFrame } from './resizeDragRead';
import { dragLength, OWNERS_WINDOW, widthAt, type HandFrame } from './handDragRead';

/** a frame stepped at a window's size, timed: `timedFrame` in `resizeDrag.ts` */
export type TimedStep = (size: Screen) => Promise<DragFrame>;

/** The window at `width` css px wide, as the owner's was through the drag. */
export function handSize(width: number): Screen {
  return { width, height: OWNERS_WINDOW.height, ratio: OWNERS_WINDOW.ratio };
}

/** The window before the drag. */
export const HAND_BEFORE = handSize(OWNERS_WINDOW.before);

/** The owner's drag played on the browser's clock: each frame put on the width the drag had at that moment, then
 *  the browser let go for a frame of its own. */
export async function handFrames(step: TimedStep): Promise<{ frames: HandFrame[]; dragged: DragFrame[] }> {
  const now = window.__labClock.realNow;
  const frames: HandFrame[] = [];
  const dragged: DragFrame[] = [];
  const start = now();
  let width = OWNERS_WINDOW.before;
  for (let at = 0; at <= dragLength(); at = now() - start) {
    const next = widthAt(at);
    const moved = next !== width;
    width = next;
    const frame = await step(handSize(width));
    const work = frame.turn + frame.frame;
    frames.push({ at, moved, fitted: frame.fitted ?? true, work, gpu: 0 });
    dragged.push(frame);
    await window.__labClock.realFrame();
  }
  return { frames, dragged };
}

/** The frames' GPU waits, read once they've come (`timedFrame` sets each as its GPU is done). */
export function withGpu(frames: HandFrame[], dragged: DragFrame[]): HandFrame[] {
  return frames.map((frame, i) => ({ ...frame, gpu: dragged[i].gpu }));
}
