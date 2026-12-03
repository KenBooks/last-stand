// `lab village`'s stash left behind (from play, the chest's panels shown with the hero across the village: "stash
// should autoclose when moving away from chest"): the chest's panels shown without its use (the way the player found
// them: `opened` never set, so the use's own leave never ran), the hero stood at the chest and then walked off it.
// At the chest the stash must stay; off it, it must be put away by the village's own update. `canary` shows the
// chest's panels again after the walk off, which must be found.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { openPanels, panelsOpen } from '../../../src/ui/menus';
import { standAt } from './villageFog';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** how far past the chest's reach he's stood to walk off it (m): past the village's own `LEAVE` of 1.5 */
const OFF_CHEST = 4;
/** the frames the village's update is given to put the stash away */
const FRAMES = 10;

/** The chest's panels shown at the chest and again off it: whether the stash stayed there, and went off it. */
export async function stashClosesAway(lab: Lab, canary: boolean): Promise<LightsChecked> {
  await viewBy(lab, 'top');
  const chest = villageObject('chest');
  if (!chest) throw new Error('lab: village: no chest');
  const [standX, standZ] = chest.stand ?? chest.at;
  try {
    await standAt(lab, standX, standZ, 0);
    openPanels('chest');
    await lab.step(FRAMES);
    const atChest = panelsOpen();
    const offX = chest.at[0];
    const offZ = chest.at[1] + chest.reach + OFF_CHEST;
    await standAt(lab, offX, offZ, 0);
    await lab.step(FRAMES);
    if (canary) openPanels('chest');
    const off = panelsOpen();
    const away = Math.hypot(G.player.pos.x - chest.at[0], G.player.pos.z - chest.at[1]);
    const line = `the chest's panels shown without its use: at the chest ${atChest ?? 'none'}, `
      + `${away.toFixed(1)} m off it ${off ?? 'none'}`;
    const fine = atChest === 'chest' && off !== 'chest';
    if (canary) return { lines: [line], problems: [], caught: !fine, moments: [] };
    return { lines: [line], problems: fine ? [] : [line], caught: null, moments: [] };
  } finally {
    openPanels(null);
  }
}
