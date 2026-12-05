// `lab coop --scenarios gear-between`'s page side (node/coopGearBetween.mjs drives it): gear exchanged between a run's
// waves (src/game/gearBetweenWaves.ts; from the owner: "exchange gear too", "should be possible to trade between waves
// too"): a trade asked by E at a partner and Inspect's Trade, and an item picked off the battleground's floor by a
// click on its name from above.
import { G } from '../../../src/state';
import { project } from '../../../src/ui/floaters';
import { labelAt } from '../../../src/ui/overlay/layer';
import { groundDrops } from '../../../src/game/groundItems';
import { groundHeight } from '../../../src/world/ground';
import { closeDialogs } from '../../../src/ui/dialogs';
import type { Lab, PagePoint } from './lab';

/** how far over a drop's point on the screen its name is looked for (css px: as `coopFloorPick.ts` looks) */
const NAME_PROBES_PX = [4, 8, 12, 16, 0];
/** how far beside the name the canary clicks (css px) */
const ASIDE_PX = 220;
/** the frames for a key's press to be heard and a window to open */
const SETTLE_FRAMES = 6;

/** What this game shows of the exchange: Inspect up, its floor's drops, its inventory's names and count. */
export function coopGearSeen(): { inspect: boolean; drops: string[]; inventory: string[]; carried: number } {
  const inspect = !document.getElementById('inspect')?.classList.contains('hidden');
  return {
    inspect,
    drops: groundDrops().map((drop) => drop.item.id),
    inventory: G.profile.inventory.map((item) => item.name),
    carried: G.profile.inventory.length,
  };
}

/** E pressed at the partner this game's hero stands by, and Inspect's Trade pressed: whether Inspect opened, and
 *  whether its Trade could be pressed (what it said where it couldn't). */
export async function coopInspectTrade(lab: Lab): Promise<{ opened: boolean; asked: boolean; said: string }> {
  closeDialogs();
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE_FRAMES);
  const opened = !document.getElementById('inspect')?.classList.contains('hidden');
  const trade = document.querySelector<HTMLButtonElement>('#inspect-trade');
  if (!opened || !trade) return { opened, asked: false, said: 'no Inspect' };
  const said = document.getElementById('inspect-line')?.textContent ?? '';
  if (trade.disabled || trade.classList.contains('hidden')) return { opened, asked: false, said };
  await lab.clickOn(trade);
  await lab.step(2);
  return { opened, asked: true, said };
}

/** Where the newest drop's name is on this game's screen from above, or null where it isn't shown. */
function nameOnScreen(): PagePoint | null {
  const drop = groundDrops().at(-1);
  if (!drop) return null;
  const at = project(drop.x, groundHeight(drop.x, drop.z) + 0.5, drop.z);
  if (at.behind) return null;
  const label = NAME_PROBES_PX.map((up) => labelAt(at.x, at.y - up)).find((found) => found) ?? null;
  return label ? { x: label.box.x + label.box.w / 2, y: label.box.y + label.box.h / 2 } : null;
}

/** The newest drop's name clicked from above, as a player takes an item off the floor (`canary`: beside it).
 *  Whether its name was on the screen. */
export async function coopPickFromAbove(lab: Lab, { canary }: { canary: boolean }): Promise<boolean> {
  const name = nameOnScreen();
  if (!name) return false;
  await lab.click(canary ? { x: name.x + ASIDE_PX, y: name.y } : name);
  await lab.step(2);
  return true;
}
