// `lab ui`'s `villageMapHeld` state (`../uiKit.ts` `Steps`): the village's map unfolded in the hero's own hands,
// through his eyes (`../uiVillageMapHeld.ts`).
import {
  closeVillageMapHeld, heldTooNarrow, openVillageMapHeld, VILLAGE_MAP_HELD_CANARY, VILLAGE_MAP_THROUGH_CANARY,
  villageMapHeldCheck, villageMapHeldPictures,
} from '../uiVillageMapHeld';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';

const CANARIES = [VILLAGE_MAP_HELD_CANARY, VILLAGE_MAP_THROUGH_CANARY];

/** The canaries looked for in what the check found; where no hand holds the sheet, said as not judged. */
function heldCanary(found: Found, state: string): Found {
  if (!heldTooNarrow(found.lines)) return plantsCaught(found, state, CANARIES);
  const lines = CANARIES.map(({ what }) => `  canary: ${what}: not judged (no hand holds the sheet on this screen)`);
  return { lines, problems: [] };
}

const STATE: Steps = {
  order: 212,
  open: openVillageMapHeld,
  close: closeVillageMapHeld,
  check: villageMapHeldCheck,
  pictures: villageMapHeldPictures,
  canary: heldCanary,
};
export default STATE;
