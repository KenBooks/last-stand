// `lab ui`'s `villageMapSwap` state (`../uiKit.ts` `Steps`): what he held out of his sight as the village's map
// takes its place in his hands and as it gives it back, his arms swinging it down first and up after
// (`../uiMapSwap.ts`), through his eyes as `villageMapHeld` opens it.
import { closeVillageMapHeld, openVillageMapHeld } from '../uiVillageMapHeld';
import { MAP_SWAP_CANARY, MAP_TIP_CANARY, mapSwapCheck, mapSwapPictures, mapSwapPlanted } from '../uiMapSwap';
import { MAP_GRIP_CANARY, mapGripCheck, mapGripPictures, mapGripPlanted } from '../uiMapSwapGrip';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';

/** What he held read as the map comes and goes, and a two-hander's lower hand on its haft; with the canary, again
 *  with none of his arms' swing, with none of the lead (their lift, his wrists' tip), and with the lower hand left
 *  to its own arm's turns. */
async function swapCheck(canary: boolean, lab: Lab): Promise<Found> {
  const swap = await mapSwapCheck(lab);
  const grip = await mapGripCheck(lab);
  const found = { lines: [...swap.lines, ...grip.lines], problems: [...swap.problems, ...grip.problems] };
  if (!canary) return found;
  const planted = [...await mapSwapPlanted(lab), ...await mapGripPlanted(lab)];
  return { lines: found.lines, problems: [...found.problems, ...planted] };
}

/** His arms' swing pictured with what he holds, and with a two-hander in both hands for a hero who holds one. */
async function swapPictures(lab: Lab): Promise<Pictured[]> {
  return [...await mapSwapPictures(lab), ...await mapGripPictures(lab)];
}

const STATE: Steps = {
  order: 213,
  open: openVillageMapHeld,
  close: closeVillageMapHeld,
  check: swapCheck,
  pictures: swapPictures,
  canary: (found: Found, state: string): Found =>
    plantsCaught(found, state, [MAP_SWAP_CANARY, MAP_TIP_CANARY, MAP_GRIP_CANARY]),
};
export default STATE;
