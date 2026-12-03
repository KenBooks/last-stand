// `lab village`'s stash left behind (from play, the chest's panels shown with the hero across the village: "stash
// should autoclose when moving away from chest"): the chest's panels shown without its use (the way the player found
// them: `opened` never set, so the use's own leave never ran), the hero stood at the chest and then walked off it.
// At the chest the stash must stay; off it, it must be put away by the village's own update. Then the inventory
// opened first and the chest used: off it, the stash alone must go and the inventory stay (from play: "moving away
// from stash should only close stash and not the inventory .... if it was open before player accessed the stash").
// `canary` shows the chest's panels again after each walk off, which must be found.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { goUse, villageObject } from '../../../src/game/village';
import { openPanels, panelsOpen, type Panels } from '../../../src/ui/menus';
import { standAt } from './villageFog';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** how far past the chest's reach he's stood to walk off it (m): past the village's own `LEAVE` of 1.5 */
const OFF_CHEST = 4;
/** the frames the village's update is given to put the stash away */
const FRAMES = 10;

/** One case's panels: at the chest, and after the walk off it. */
interface Walked {
  atChest: Panels;
  off: Panels;
  away: number;
}

/** The hero stood at the chest, the panels opened by `open`, then walked off it. */
async function walkedOff(lab: Lab, open: () => void, canary: boolean): Promise<Walked> {
  const chest = villageObject('chest');
  if (!chest) throw new Error('lab: village: no chest');
  const [standX, standZ] = chest.stand ?? chest.at;
  await standAt(lab, standX, standZ, 0);
  open();
  await lab.step(FRAMES);
  const atChest = panelsOpen();
  await standAt(lab, chest.at[0], chest.at[1] + chest.reach + OFF_CHEST, 0);
  await lab.step(FRAMES);
  if (canary) openPanels('chest');
  const away = Math.hypot(G.player.pos.x - chest.at[0], G.player.pos.z - chest.at[1]);
  return { atChest, off: panelsOpen(), away };
}

/** A case's line. */
const said = (what: string, walked: Walked): string => `${what}: at the chest ${walked.atChest ?? 'none'}, `
  + `${walked.away.toFixed(1)} m off it ${walked.off ?? 'none'}`;

/** The chest's panels shown at the chest and again off it: whether the stash stayed there, and went off it; and
 *  with the inventory open before the chest was used, whether it stayed open as the stash went. */
export async function stashClosesAway(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const chest = villageObject('chest');
  if (!chest) throw new Error('lab: village: no chest');
  try {
    const shown = await walkedOff(lab, () => openPanels('chest'), canary);
    openPanels(null);
    const used = await walkedOff(lab, () => {
      openPanels('inventory');
      goUse(chest);
    }, canary);
    const lines = [
      said('the chest\'s panels shown without its use', shown),
      said('the chest used with the inventory open', used),
    ];
    const problems: string[] = [];
    if (shown.atChest !== 'chest' || shown.off === 'chest') problems.push(lines[0]);
    if (used.atChest !== 'chest' || used.off !== 'inventory') problems.push(lines[1]);
    if (canary) return { lines, problems: [], caught: problems.length === 2, moments: [] };
    return { lines, problems, caught: null, moments: [] };
  } finally {
    openPanels(null);
  }
}
