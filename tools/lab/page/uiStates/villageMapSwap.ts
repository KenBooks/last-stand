// `lab ui`'s `villageMapSwap` state (`../uiKit.ts` `Steps`): what he held out of his sight as the village's map
// takes its place in his hands and as it gives it back, his arms swinging it down first and up after
// (`../uiMapSwap.ts`), through his eyes as `villageMapHeld` opens it.
import { closeVillageMapHeld, openVillageMapHeld } from '../uiVillageMapHeld';
import { MAP_SWAP_CANARY, mapSwapCheck, mapSwapPictures, mapSwapPlanted } from '../uiMapSwap';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Lab } from '../lab';

/** What he held read as the map comes and goes; with the canary, again with none of his arms' swing. */
async function swapCheck(canary: boolean, lab: Lab): Promise<Found> {
  const found = await mapSwapCheck(lab);
  if (!canary) return found;
  return { lines: found.lines, problems: [...found.problems, ...await mapSwapPlanted(lab)] };
}

const STATE: Steps = {
  order: 213,
  open: openVillageMapHeld,
  close: closeVillageMapHeld,
  check: swapCheck,
  pictures: mapSwapPictures,
  canary: (found: Found, state: string): Found => plantsCaught(found, state, [MAP_SWAP_CANARY]),
};
export default STATE;
