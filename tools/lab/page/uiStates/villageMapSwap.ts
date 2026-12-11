// `lab ui`'s `villageMapSwap` state (`../uiKit.ts` `Steps`): what he held out of his sight as the village's map
// takes its place in his hands and as it gives it back, his arms swinging it down first and up after
// (`../uiMapSwap.ts`), through his eyes as `villageMapHeld` opens it.
import { closeVillageMapHeld, openVillageMapHeld } from '../uiVillageMapHeld';
import { MAP_SWAP_CANARY, MAP_TIP_CANARY, mapSwapCheck, mapSwapPictures, mapSwapPlanted } from '../uiMapSwap';
import { MAP_ARMS_CANARY, mapArmsCheck, mapArmsPictures, mapArmsPlanted } from '../uiMapArmsSeen';
import { MAP_GRIP_CANARY, mapGripCheck, mapGripPictures, mapGripPlanted, NO_TWO_HANDER } from '../uiMapSwapGrip';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Lab, Pictured } from '../lab';

/** What he held read as the map comes and goes, his arms over the sheet, and a two-hander's lower hand on its
 *  haft; with the canary, again with none of his arms' swing, with none of the lead (their lift, his wrists' tip),
 *  with a slab of him hung across the sheet's foot for eight frames, and with the lower hand left to its own arm's
 *  turns. */
async function swapCheck(canary: boolean, lab: Lab): Promise<Found> {
  const swap = await mapSwapCheck(lab);
  const grip = await mapGripCheck(lab);
  const arms = await mapArmsCheck(lab);
  const found = {
    lines: [...swap.lines, ...arms.lines, ...grip.lines],
    problems: [...swap.problems, ...arms.problems, ...grip.problems],
  };
  if (!canary) return found;
  const planted = [...await mapSwapPlanted(lab), ...await mapArmsPlanted(lab), ...await mapGripPlanted(lab)];
  return { lines: found.lines, problems: [...found.problems, ...planted] };
}

/** His arms' swing pictured with what he holds, and with a two-hander in both hands for a hero who holds one. */
async function swapPictures(lab: Lab): Promise<Pictured[]> {
  const swap = await mapSwapPictures(lab);
  const arms = await mapArmsPictures(lab);
  return [...swap, ...arms, ...await mapGripPictures(lab)];
}

/** The canaries looked for in what a canary run found: the grip's only for a hero who holds a two-hander (judged for
 *  the others, it went unseen in every run of theirs, nothing of it being read). */
function swapCanary(found: Found, state: string): Found {
  const planted = [MAP_SWAP_CANARY, MAP_TIP_CANARY, MAP_ARMS_CANARY];
  if (found.lines.includes(NO_TWO_HANDER)) {
    const caught = plantsCaught(found, state, planted);
    const unjudged = `  canary: ${MAP_GRIP_CANARY.what}: not judged (no two-hander)`;
    return { lines: [...caught.lines, unjudged], problems: caught.problems };
  }
  return plantsCaught(found, state, [...planted, MAP_GRIP_CANARY]);
}

const STATE: Steps = {
  order: 213,
  open: openVillageMapHeld,
  close: closeVillageMapHeld,
  check: swapCheck,
  pictures: swapPictures,
  canary: swapCanary,
};
export default STATE;
