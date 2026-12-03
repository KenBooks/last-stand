// `lab tavern --looks --moments a,b`: the keeper's and the hero's moments in the tavern, each as the player sees it,
// by name. Each moment's module pictures it and says what it read; they run in `MOMENTS`' order whatever order
// they're asked in, as each leaves the room as the next expects it.
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { stand, viewAs } from './houses';
import { keeperLooks } from './keeperLooks';

/** Each moment by its name, in the order they run:
 *  - `chores`: his broom, his rag, the cask, a mug collected and the tub, and the hero's put-down and E on a stool
 *    (`keeperLooks.ts`; with `--canary`, as they were before Kenneth's notes);
 *  - `barWipe`: the bar wiped as Kenneth filmed it, the hero at the bar (`keeperWipe.ts`);
 *  - `furniture`: by the bar stools, the cask and the plates' shelf (`keeperFurnitureLooks.ts`);
 *  - `carry`: a mug collected from the long table and carried (`keeperCarry.ts`);
 *  - `quiet`: his quiet tasks and the bottles tidied (`keeperQuietTasks.ts`);
 *  - `barCall`: a served hero at the bar, then the talk opened (`keeperBarCall.ts`);
 *  - `turn`: his half turn on the spot beside the turn before the pivot (`keeperTurnLooks.ts`);
 *  - `barWipeAbove`: the bar wiped standing, from above and close on his hands (`keeperWipe.ts`);
 *  - `heroDrink`: the hero sat on a stool with a mug, and walking as he drinks (`heroDrinkLooks.ts`). */
export const MOMENTS = [
  'chores', 'barWipe', 'furniture', 'carry', 'quiet', 'barCall', 'turn', 'barWipeAbove', 'heroDrink',
] as const;
/** A moment's name. */
export type Moment = typeof MOMENTS[number];

/** What the moments give `lab tavern`. */
export interface MomentsSeen { lines: string[]; problems: string[]; moments: Pictured[] }

/** the hero's place by the door while the keeper works, before his turn, his standing wipe and the hero's drink
 *  (room m) */
const BY_DOOR: [number, number] = [0.3, 2.9];
/** the moments pictured with the hero by the door from above first */
const FROM_THE_DOOR: readonly Moment[] = ['turn', 'barWipeAbove', 'heroDrink'];
/** how long a served hero is given to be counted served before the bar's call (frames) */
const SERVED_IN = 1800;

/** The moments `asked`, each pictured as the player sees it, in `MOMENTS`' order. */
export async function momentsSeen(lab: Lab, tv: TavernKeeper, keeper: Keeper, asked: readonly Moment[],
  canary: boolean): Promise<MomentsSeen> {
  const seen: MomentsSeen = { lines: [], problems: [], moments: [] };
  const add = (part: { lines?: string[]; problems: string[]; moments: Pictured[] }) => {
    seen.lines.push(...part.lines ?? []);
    seen.problems.push(...part.problems);
    seen.moments.push(...part.moments);
  };
  let byDoor = false;
  for (const moment of MOMENTS.filter((name) => asked.includes(name))) {
    if (FROM_THE_DOOR.includes(moment) && !byDoor) {
      await stand(lab, BY_DOOR, Math.PI / 2);
      await viewAs(lab, 'top');
      byDoor = true;
    }
    add(await momentSeen(lab, tv, keeper, moment, canary));
  }
  return seen;
}

/** One moment pictured. */
async function momentSeen(lab: Lab, tv: TavernKeeper, keeper: Keeper, moment: Moment,
  canary: boolean): Promise<{ lines?: string[]; problems: string[]; moments: Pictured[] }> {
  switch (moment) {
    case 'chores':
      return keeperLooks(lab, tv, keeper, true, canary);
    case 'barWipe':
      return (await import('./keeperWipe')).wipeLooks(lab, tv, keeper);
    case 'furniture':
      return (await import('./keeperFurnitureLooks')).furnitureLooks(lab, tv, keeper);
    case 'carry':
      return (await import('./keeperCarry')).carryLooks(lab, tv, keeper);
    case 'quiet':
      return (await import('./keeperQuietTasks')).quietTaskLooks(lab, tv, keeper);
    case 'barCall': {
      // (the hero served first, then stood at the bar, then the talk opened)
      tv.serve(G.player);
      for (let f = 0; f < SERVED_IN && !tv.served().length; f++) await lab.step(1);
      const { barCalls } = await import('./keeperBarCall');
      return barCalls(tv, (n, input) => lab.step(n, input).then(() => undefined), lab);
    }
    case 'turn': {
      const problems: string[] = [];
      const moments = await (await import('./keeperTurnLooks')).turnLooks(lab, tv, keeper, problems);
      return { problems, moments };
    }
    case 'barWipeAbove': {
      const problems: string[] = [];
      const moments = await (await import('./keeperWipe')).wipeStandingLooks(lab, tv, keeper, problems);
      return { problems, moments };
    }
    case 'heroDrink': {
      const problems: string[] = [];
      const moments = await (await import('./heroDrinkLooks')).heroDrinkLooks(lab, tv, problems);
      return { problems, moments };
    }
  }
}
