// The Marble Bust readied ahead of the Homestead's room (#1506): its head sculpted by the head workers (the heroes'
// own, `preloadHead`) and its stone parts by a worker of its own (bustStone.worker.ts), kept as if made here
// (`keepBustStones`), so the bust built on the page as the room is dressed paints no vein there.
import { HERO_HEADS, preloadHead, specKey, type HeadSpec } from '../entities/models/head';
import { heroDetail } from '../entities/models/detail';
import { bustKey, keepBustStones } from './decor/bust';
import { unpackStone, type BustStonesMade } from './bustStonesPacked';

/** the stone parts asked of a worker, by what they're kept under: asked once */
const asked = new Map<string, Promise<void>>();

/** Head `spec`'s bust's stone parts at `detail` made by a worker: resolved once they're kept, or where none could
 *  make them (the bust then paints them as it's built). */
function stonesAhead(spec: HeadSpec, detail: number): Promise<void> {
  const key = bustKey(spec, detail);
  const had = asked.get(key);
  if (had) return had;
  const made = new Promise<void>((resolve) => {
    if (typeof Worker === 'undefined') {
      resolve();
      return;
    }
    let worker: Worker;
    try {
      const name = `${specKey(spec)}@${detail}`;
      worker = new Worker(new URL('./bustStone.worker.ts', import.meta.url), { type: 'module', name });
    } catch {
      resolve();
      return;
    }
    worker.onmessage = (event: MessageEvent<BustStonesMade>) => {
      keepBustStones(event.data.key, event.data.stones.map(unpackStone));
      resolve();
    };
    worker.onerror = () => {
      worker.terminate();
      resolve();
    };
  });
  asked.set(key, made);
  return made;
}

/** The bust readied as the Homestead's room is built: its head, and its stone parts for that head. */
export function preloadBust(): Promise<void> {
  const detail = heroDetail();
  return Promise.all([preloadHead(HERO_HEADS.mage, detail), stonesAhead(HERO_HEADS.mage, detail)]).then(() => undefined);
}
