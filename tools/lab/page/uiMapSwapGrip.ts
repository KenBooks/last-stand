// `lab ui`'s `villageMapSwap` state, a two-hander's part (`uiMapSwap.ts` reads what he held): a greataxe held in both
// hands as his arms swing it down before the map and up after it. His wrists tip what he holds forward before his
// arms fall (`mapLower.tip` in `src/entities/heldMap.ts`); each tipped about its own joint, the haft (in his right
// hand) turned about his right wrist and his left hand about his left, and came off it, so his left arm is solved
// to where the lower grip goes with the haft (`lowerTwoHanded`). Read: where his left hand stands against his
// right, frame by frame while what he held is in his hands, against where it stood before the map came.
import { G } from '../../../src/state';
import { setVillageMap } from '../../../src/ui/villageMap';
import { handsEmptied } from '../../../src/entities/heldMap';
import { buildHotbar } from '../../../src/ui/hud';
import { Vec3 } from '../../../src/engine/api/index.ts';
import type { Gear } from '../../../src/types';
import type { Lab, Pictured } from './lab';
import { mapSwapPictures } from './uiMapSwap';

/** the most his lower hand may move against his right (m) as the two-hander swings down or back up: the two hands
 *  hold one haft. Each wrist tipped about its own joint, it moved 10.2 cm; the swing alone moves it 0 to 0.5 */
const GRIP_MOST = 0.015;
/** frames for the map to come out or go away whole (as `uiMapSwap.ts`'s, the swing and the sheet and some) */
const GRIP_FRAMES = 110;
/** the two-hander held, by its base */
const TWO_HANDER = 'Greataxe';

/** its canary: the lower hand left to its own arm's turns (`mapLower.carry` 0) */
export const MAP_GRIP_CANARY = {
  name: 'his lower hand seen on the haft',
  what: 'a two-hander\'s lower hand left to its own arm\'s turns, off the haft',
};

/** how far his lower hand moved against his right as the map came and as it went (m, at the most) */
interface GripRead { going: number; back: number }

const _left = new Vec3(), _kept = new Vec3();

/** Where his left hand stands as his right hand's frame has it (its local place there). */
function leftOnRight(into: Vec3): Vec3 {
  const { handL, handR } = G.player.model.joints!;
  return handR.worldToLocal(handL.getWorldPosition(into));
}

/** How far his left hand stands from `rest` (its place on his right hand's frame), in the world (m). */
function movedFrom(rest: Vec3): number {
  const { handL, handR } = G.player.model.joints!;
  handR.localToWorld(_kept.copy(rest));
  return handL.getWorldPosition(_left).distanceTo(_kept);
}

/** The map stepped toward `open` frame by frame, the most his lower hand moved from `rest` on the frames what he
 *  held is in his hands. */
async function movedWhile(lab: Lab, open: boolean, rest: Vec3): Promise<number> {
  setVillageMap(open);
  let most = 0;
  for (let frame = 1; frame <= GRIP_FRAMES; frame++) {
    await lab.step(1);
    if (!handsEmptied()) most = Math.max(most, movedFrom(rest));
  }
  return most;
}

/** The hero's gear put back as it was (`kept`), as the lab's `wield` put it on. */
function wear(kept: Gear): void {
  G.player.gear = kept;
  G.player.fitToGear?.();
  G.player.model.setGear?.(kept);
  buildHotbar(G.player);
}

/** `work` done with the hero holding the two-hander in both hands, his own gear put back after; null for a hero who
 *  holds no two-hander (no lower grip). */
async function withTwoHander<T>(lab: Lab, work: () => Promise<T>): Promise<T | null> {
  if (G.player.model.lowerGrip === undefined) return null;
  const kept = G.player.gear;
  lab.wield({ gear: 'twoHanded', weapon: TWO_HANDER });
  try {
    setVillageMap(false);
    await lab.step(GRIP_FRAMES);
    if (!G.player.model.lowerGrip?.held) {
      throw new Error(`lab: villageMapSwap: the ${TWO_HANDER} isn't held in both hands`);
    }
    return await work();
  } finally {
    wear(kept);
  }
}

/** His lower hand read as a two-hander swings down before the map and up after it; null for a hero who holds none. */
const gripRead = (lab: Lab): Promise<GripRead | null> => withTwoHander(lab, async () => {
  const rest = leftOnRight(new Vec3());
  const going = await movedWhile(lab, true, rest);
  const back = await movedWhile(lab, false, rest);
  return { going, back };
});

/** The two-hander's swing pictured as `mapSwapPictures` pictures what he holds, each named for it; none for a hero
 *  who holds no two-hander. */
export async function mapGripPictures(lab: Lab): Promise<Pictured[]> {
  const pictured = await withTwoHander(lab, () => mapSwapPictures(lab));
  return (pictured ?? []).map((shot) => ({ ...shot, label: `${TWO_HANDER} ${shot.label}` }));
}

/** A length in centimetres, in words. */
const centimetres = (metres: number): string => `${(metres * 100).toFixed(1)} cm`;

/** What's wrong with a grip read, each led by the canary's name. */
function gripProblems(read: GripRead | null): string[] {
  if (!read) return [];
  const ways = [[read.going, 'going'], [read.back, 'coming back']] as const;
  return ways.filter(([moved]) => moved > GRIP_MOST).map(([moved, way]) => `${MAP_GRIP_CANARY.name}: his lower hand `
    + `moved ${centimetres(moved)} on the ${TWO_HANDER}'s haft ${way} (${centimetres(GRIP_MOST)} at the most)`);
}

/** the grip's line for a hero who holds no two-hander: nothing of it is read, and its canary isn't judged */
export const NO_TWO_HANDER = '  a two-hander in both hands: none for this hero';

/** A two-hander's grip read as the map comes and goes: its lines and its problems led by the state's name. */
export async function mapGripCheck(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const read = await gripRead(lab);
  const lines = read
    ? [`  a ${TWO_HANDER} in both hands: his lower hand moved ${centimetres(read.going)} on its haft going and `
      + `${centimetres(read.back)} coming back (${centimetres(GRIP_MOST)} at the most)`]
    : [NO_TWO_HANDER];
  return { lines, problems: gripProblems(read).map((problem) => `villageMapSwap: ${problem}`) };
}

/** The grip read with the lower hand left to its own arm's turns (its canary), put back after: its own problems. */
export async function mapGripPlanted(lab: Lab): Promise<string[]> {
  if (!window.__tune || !window.__tuned) throw new Error('lab: villageMapSwap: this game can\'t be tuned');
  const kept = window.__tuned('mapLower.carry');
  window.__tune('mapLower.carry', [0]);
  try {
    return gripProblems(await gripRead(lab));
  } finally {
    window.__tune('mapLower.carry', kept);
  }
}
