// `lab ui`'s `villageMapHeld` state (`../uiKit.ts` `Steps`): the village's map unfolded in the hero's own hands,
// through his eyes (`../uiVillageMapHeld.ts`), and the world seen through his arms as he holds it
// (`../uiVillageMapArms.ts`).
import {
  closeVillageMapHeld, heldTooNarrow, openVillageMapHeld, VILLAGE_MAP_HELD_CANARY, VILLAGE_MAP_THROUGH_CANARY,
  villageMapHeldCheck, villageMapHeldPictures,
} from '../uiVillageMapHeld';
import { VILLAGE_MAP_ARMS_CANARY, villageMapArmsCheck } from '../uiVillageMapArms';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Lab } from '../lab';

const CANARIES = [VILLAGE_MAP_HELD_CANARY, VILLAGE_MAP_THROUGH_CANARY, VILLAGE_MAP_ARMS_CANARY];

/** The canaries looked for in what the check found; where no hand holds the sheet, said as not judged. */
function heldCanary(found: Found, state: string): Found {
  if (!heldTooNarrow(found.lines)) return plantsCaught(found, state, CANARIES);
  const lines = CANARIES.map(({ what }) => `  canary: ${what}: not judged (no hand holds the sheet on this screen)`);
  return { lines, problems: [] };
}

/** His hold on the sheet read, then his arms. */
async function heldCheck(canary: boolean, lab: Lab): Promise<Found> {
  const held = await villageMapHeldCheck(canary, lab);
  const arms = await villageMapArmsCheck(canary, lab);
  return { lines: [...held.lines, ...arms.lines], problems: [...held.problems, ...arms.problems] };
}

const STATE: Steps = {
  order: 212,
  open: openVillageMapHeld,
  close: closeVillageMapHeld,
  check: heldCheck,
  pictures: villageMapHeldPictures,
  canary: heldCanary,
};
export default STATE;
