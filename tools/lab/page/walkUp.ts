// `lab walkup`: the walk up to each house's door asked for, its frames by their parts (`walkUpFrames.ts`), and
// nothing else: no hold, no opening, no ledger. A round of one house takes seconds where `ui --states roomsHeld`
// took ten minutes for four (from the owner, after five such rounds: "our mistake is running something for 25min to
// figure out we made it worse"). Between houses he goes back to the village's spawn, past every door's reach, so
// the house before is let go.
import { HOUSES, ROOM_IDS, type RoomId } from '../../../src/data/houses';
import { perfClock } from '../../../src/core/perfClock';
import { G } from '../../../src/state';
import { BuildingWait } from './behindQueue';
import { type Lab, type Report } from './lab';
import { CANARY_MS, framesOver, longestFrame, partsLine, slowestFrames, walkLine, walkUp } from './walkUpFrames';
import type { WalkTime } from './walkUpFrames';

/** the frames stepped at the spawn before a walk: the house before let go, what it held settled */
const SETTLE_FRAMES = 60;

/** the most frames what's queued behind the lobby is given before a walk (with `BuildingWait`'s own time) */
const BEHIND_MOST = 1500;

/** how long the walk's frames are read (ms, the browser's time): his last 11 m (1.1 to 1.8 s at his pace) and the
 *  door's hold (0.9 s) at least, and on till the house loaded near its door is done, 8 s at most: read 3 s, the
 *  Homestead's worker (its module loaded unbundled by the lab's dev server) had not answered by the end, and its near
 *  loading read 3 ms */
const WALK_TIME: WalkTime = { least: 3000, most: 8000, untilNearDone: true };

/** The houses walked up to from the village: one door a scene, the stone chamber's shut way in left out. */
export const WALKED: readonly RoomId[] = ROOM_IDS.filter((id) => {
  const house = HOUSES[id];
  return !house.later && !house.from && !house.within && id !== 'trials';
});

/** He stands at the village's spawn, far from every door, its frames stepped by the browser's time till what's
 *  queued behind the lobby is built (`BuildingWait`): right after a boot its heroes' builds and warm-ups took the
 *  walk's frames, 103 of 142 over 6.94 ms with 3 ms of near loading among them. */
async function atSpawn(lab: Lab): Promise<void> {
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  const wait = new BuildingWait(BEHIND_MOST, window.__labClock.realNow);
  for (let frame = 0; frame < SETTLE_FRAMES || wait.more(frame); frame++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
}

/** Each of `houses` walked up to, its frames said; `canary` plants slow frames the walk must find. */
export async function walkUpHouses(lab: Lab, command: { houses: RoomId[]; canary: boolean }): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  // (the game's slices timed by the browser's clock: on the lab's, standing still within a frame, none ended)
  const clock = perfClock.now;
  perfClock.now = window.__labClock.realNow;
  try {
    for (const id of command.houses.length ? command.houses : WALKED) {
      await atSpawn(lab);
      const walk = await walkUp(lab, id, command.canary, WALK_TIME);
      lines.push(`${HOUSES[id].name}:`, walkLine(walk), partsLine(walk), ...slowestFrames(walk));
      if (command.canary && (framesOver(walk) === 0 || longestFrame(walk) < CANARY_MS)) {
        problems.push(`${HOUSES[id].name}: the canary's ${CANARY_MS} ms frames went unseen`);
      }
    }
  } finally {
    perfClock.now = clock;
  }
  return { text: lines.join('\n'), problems };
}
