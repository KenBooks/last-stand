// `lab ui`'s `villageMapHeld` state (`../uiKit.ts` `Steps`): the village's map unfolded in the hero's own hands,
// through his eyes (`../uiVillageMapHeld.ts`), the world seen through his arms as he holds it
// (`../uiVillageMapArms.ts`), and a bare forearm where it meets his hand (`../uiVillageMapWrist.ts`), in its skin
// (`../uiArmSkin.ts`); what he held as the map takes its place is `villageMapSwap`'s.
import {
  closeVillageMapHeld, heldTooNarrow, openVillageMapHeld, VILLAGE_MAP_HELD_CANARY, VILLAGE_MAP_NAIL_CANARY,
  VILLAGE_MAP_THROUGH_CANARY, villageMapHeldCheck, villageMapHeldPictures,
} from '../uiVillageMapHeld';
import { ARM_SKIN_CANARY } from '../uiArmSkin';
import { VILLAGE_MAP_ARMS_CANARY, villageMapArmsCheck } from '../uiVillageMapArms';
import { SKIN_DARK_CANARY, SKIN_STEPS_CANARY } from '../uiSkinDark';
import { THUMB_TWIST_CANARY, WRIST_RANGE_CANARY } from '../uiVillageMapTurns';
import { VILLAGE_MAP_WRIST_CANARY, villageMapWristCheck } from '../uiVillageMapWrist';
import { plantsCaught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Lab } from '../lab';

const CANARIES = [
  VILLAGE_MAP_HELD_CANARY, VILLAGE_MAP_THROUGH_CANARY, VILLAGE_MAP_NAIL_CANARY, THUMB_TWIST_CANARY,
  VILLAGE_MAP_ARMS_CANARY, WRIST_RANGE_CANARY, SKIN_DARK_CANARY, SKIN_STEPS_CANARY,
];
/** the wrists' canary and the forearm's skin's, judged only on a hero with a bare forearm */
const BARE_CANARIES = [VILLAGE_MAP_WRIST_CANARY, ARM_SKIN_CANARY];

/** The canaries looked for in what the check found; where no hand holds the sheet, said as not judged. */
function heldCanary(found: Found, state: string): Found {
  const bare = !found.lines.some((line) => line.includes('no bare forearm'));
  const planted = bare ? [...CANARIES, ...BARE_CANARIES] : CANARIES;
  if (!heldTooNarrow(found.lines)) return plantsCaught(found, state, planted);
  const lines = CANARIES.map(({ what }) => `  canary: ${what}: not judged (no hand holds the sheet on this screen)`);
  return { lines, problems: [] };
}

/** His hold on the sheet read, then his wrists, then his arms. */
async function heldCheck(canary: boolean, lab: Lab): Promise<Found> {
  const held = await villageMapHeldCheck(canary, lab);
  const wrists = villageMapWristCheck(canary, lab);
  const arms = await villageMapArmsCheck(canary, lab);
  return {
    lines: [...held.lines, ...wrists.lines, ...arms.lines],
    problems: [...held.problems, ...wrists.problems, ...arms.problems],
  };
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
