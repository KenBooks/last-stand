// What the page and the plate's worker say to each other (`plateWrite.worker.ts`, `plateWorker.ts`): types alone, so
// the worker reaches none of the page's modules through them.
import type { EnemyId } from '../data/enemies';

/** A plate asked for: its foe, its size (px), its parchment's seed, the page's typefaces' stylesheet, and the foe's
 *  picture to engrave (none while it's being made: its frame and words alone). */
export interface PlateAsk {
  id: number;
  foe: EnemyId;
  w: number;
  h: number;
  seed: number;
  fonts: string | null;
  picture: ImageBitmap | null;
}

/** A plate written: its picture (none where the worker failed), and whether its figure is engraved on it. */
export interface PlateMade { id: number; plate: ImageBitmap | null; figure: boolean }
