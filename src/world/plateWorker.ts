// The page's side of the plate's worker (`plateWrite.worker.ts`, #1506): a plate asked for and its picture awaited.
// One worker, started as the first plate is asked for and kept: a plate is written as the library is held and as a
// study begins. Where the worker can't be had, or fails, the answer is none, and the page writes the plate itself.
import type { EnemyId } from '../data/enemies';
import type { PlateAsk, PlateMade } from './plateAsk';
import { fontSheet } from './roomWorker';

let worker: Worker | null = null;
let asked = 0;
/** each plate asked for and not yet written, by its ask's id */
const waiting = new Map<number, (made: PlateMade | null) => void>();

/** Every plate still waited for answered with none (the worker failed), and the worker let go. */
function failAll(): void {
  for (const answer of waiting.values()) answer(null);
  waiting.clear();
  worker?.terminate();
  worker = null;
}

/** The plate's worker, started once. */
function plateWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./plateWrite.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<PlateMade>) => {
    const answer = waiting.get(event.data.id);
    waiting.delete(event.data.id);
    if (answer) answer(event.data);
    else event.data.plate?.close();
  };
  worker.onerror = failAll;
  return worker;
}

/** `foe`'s plate (`w` by `h` px, its parchment seeded `seed`) written in the worker, engraved from `picture` where
 *  it's made: its picture and whether its figure is on it, or none where the worker can't write it. */
export async function plateWritten(
  foe: EnemyId, picture: HTMLCanvasElement | null, w: number, h: number, seed: number,
): Promise<PlateMade | null> {
  let to: Worker;
  try {
    to = plateWorker();
  } catch {
    return null;
  }
  const bitmap = picture ? await createImageBitmap(picture) : null;
  const ask: PlateAsk = { id: ++asked, foe, w, h, seed, fonts: fontSheet(), picture: bitmap };
  return new Promise((resolve) => {
    waiting.set(ask.id, resolve);
    to.postMessage(ask, bitmap ? [bitmap] : []);
  });
}
