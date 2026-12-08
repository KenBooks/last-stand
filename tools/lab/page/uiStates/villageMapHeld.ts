// `lab ui`'s `villageMapHeld` state (`../uiKit.ts` `Steps`): the village's map unfolded in the hero's own hands,
// through his eyes (`../uiVillageMapHeld.ts`).
import {
  closeVillageMapHeld, heldTooNarrow, openVillageMapHeld, VILLAGE_MAP_HELD_CANARY, villageMapHeldCheck,
  villageMapHeldPictures,
} from '../uiVillageMapHeld';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';

/** The canary looked for in what the check found; where no hand holds the sheet, said as not judged. */
function heldCanary(found: Found, state: string): Found {
  if (!heldTooNarrow(found.lines)) return plantsCaught(found, state, [VILLAGE_MAP_HELD_CANARY]);
  const line = `  canary: ${VILLAGE_MAP_HELD_CANARY.what}: not judged (no hand holds the sheet on this screen)`;
  return { lines: [line], problems: [] };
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
