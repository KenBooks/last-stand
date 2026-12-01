// How many of the game's frames the GPU still had to finish as a frame began: each frame's commands followed by the
// queue's word that it's done with them (`onSubmittedWorkDone`), counted until the word comes back. A phone's trace
// had 50 of its 57 long frames waiting 40 to 70 ms before their render with almost no script in them (FKY9-NF0H),
// and nothing in it said whether the GPU was behind: the recorder keeps this count a frame (`ahead`), so a report
// says whether the frames waited on the GPU or on something else of the browser's. No imports: the recorder reads it,
// and main.ts hands it the engine's queue.

/** the frames sent to the GPU that it hasn't yet said it's done with */
let pending = 0;

/** What of a WebGPU queue this counts by. */
interface Queue { onSubmittedWorkDone(): Promise<unknown> }

/** A frame's commands were sent on `queue`: counted until the queue says it's done with them. */
export function frameSent(queue: Queue | null | undefined): void {
  if (!queue?.onSubmittedWorkDone) return;
  pending++;
  queue.onSubmittedWorkDone().then(() => { pending--; }, () => { pending--; });
}

/** The frames sent the GPU hasn't said it's done with (as the page last heard). */
export const framesAhead = (): number => pending;
