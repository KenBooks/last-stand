// The opening between the two rooms of a house (the Hall of Records and the Homestead's living room, one scene:
// world/houseScene.ts), wall to wall (world/rooms.ts `openingOf`): walked through as a player walks, straight at it,
// with no prompt and no E, either side of the war table, where a doorway's frame stood till Kenneth's review
// of #1076 ("should be just 1 room, connected through, no separate doorway"). Read every frame of
// the walk: no transition (he never moves further in a frame than a walk takes him, the scene is drawn every frame and
// nothing else is, no pipeline is made), and the room he's in follows his side of the wall between them. From Kenneth's
// review of #1076, "remove door between main living space and first room, have door frame, no door", and Victor's,
// "remove room teleport in homestead... just combine the two rooms together into one scene, no transition".
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { BETWEEN_ROOMS, HOUSES, roomAt, sameScene, type RoomId } from '../../../src/data/houses';
import { groundHeight } from '../../../src/world/ground';
import { routing } from '../../../src/world/walkPath';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { builtRoom } from './roomFrame';

/** how far from the doorway he starts and walks on past it (m), the frames the walk is given, and the most he may move
 *  in a frame (m: a run is some 7 m a second, at the lab's 60 frames a second 0.12 m; a teleport is metres) */
const DOORWAY_WALK = { from: 1.4, past: 1.4, frames: 300, stepMost: 0.3 } as const;

/** What a walk through a doorway found: what was read, and what's wrong. */
export interface Walked {
  line: string;
  problems: string[];
}

/** The doorway between rooms `a` and `b` of one house: its middle's z in their scene (the middle of the walls). */
function doorwayZ(a: RoomId, b: RoomId): number {
  if (!sameScene(a, b) || a === b) throw new Error(`lab: ${a} and ${b} aren't two rooms of one house`);
  const inner = roomAt(a) < roomAt(b) ? a : b;
  return roomAt(inner) + HOUSES[inner].half[1] + BETWEEN_ROOMS / 2;
}

/** how far the canary moves him in the frame he crosses into the other room (m): a teleport's jump, as a room switched
 *  by placing him past its wall did */
const CANARY_JUMP = 1;

/** The hero walked from room `from` straight through the opening into `into` at `x` (m off its middle), every frame
 *  read (`canary`: he's jumped on as he crosses, which must be caught). */
export async function throughDoorway(lab: Lab, from: RoomId, into: RoomId, canary = false, x = 2): Promise<Walked> {
  const z = doorwayZ(from, into), way = roomAt(into) > roomAt(from) ? 1 : -1;
  const startZ = z - way * DOORWAY_WALK.from, endZ = z + way * DOORWAY_WALK.past;
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, startZ), startZ), way > 0 ? 0 : Math.PI);
  await lab.step(5);
  const scene = builtRoom(from).group, pipelines = PIPELINES.made;
  const problems: string[] = [];
  let last = G.player.pos.clone(), stepMost = 0, frames = 0, crossedAt = NaN, hidden = 0, others = 0;
  let jumped = !canary;
  G.player.walkTo = new Vec3(x, 0, endZ);
  routing.on = false;
  try {
    await lab.until(() => {
      frames++;
      stepMost = Math.max(stepMost, Math.hypot(G.player.pos.x - last.x, G.player.pos.z - last.z));
      last = G.player.pos.clone();
      if (!scene.visible) hidden++;
      if (G.arena.shownGroup() !== scene) others++;
      if (Number.isNaN(crossedAt) && G.arena.room === into) crossedAt = G.player.pos.z;
      if (!jumped && G.arena.room === into) {
        G.player.pos.z += way * CANARY_JUMP;
        jumped = true;
      }
      return way * (G.player.pos.z - endZ) > -0.2;
    }, DOORWAY_WALK.frames, `never reached ${endZ.toFixed(2)} in ${into}`);
  } catch (error) {
    // (held back: off the middle of a doorway, by its frame, as on a commit before the opening ran wall to wall)
    const stopped = `stopped at (${G.player.pos.x.toFixed(2)}, ${G.player.pos.z.toFixed(2)})`;
    const said = `${from} to ${into} at x ${x.toFixed(1)}: ${(error as Error).message}, ${stopped}`;
    return { line: said, problems: [said] };
  } finally {
    routing.on = true;
    G.player.walkTo = null;
  }
  const made = PIPELINES.made - pipelines;
  if (stepMost > DOORWAY_WALK.stepMost) problems.push(`${from} to ${into}: moved ${stepMost.toFixed(2)} m in a frame`);
  if (hidden || others) problems.push(`${from} to ${into}: the scene hidden ${hidden} frames, another shown ${others}`);
  if (made) problems.push(`${from} to ${into}: ${made} pipelines made walking through the doorway`);
  if (G.arena.room !== into) problems.push(`${from} to ${into}: past the doorway he's in ${G.arena.room}`);
  else if (way * (crossedAt - z) < -0.05 || way * (crossedAt - z) > 0.3) {
    problems.push(`${from} to ${into}: in ${into} at z ${crossedAt.toFixed(2)}, the doorway's middle ${z.toFixed(2)}`);
  }
  const line = `${from} to ${into} through the opening at x ${x.toFixed(1)}, one scene: ${frames} frames, at most `
    + `${stepMost.toFixed(3)} m a frame, in ${into} at z ${crossedAt.toFixed(2)} (the doorway's middle `
    + `${z.toFixed(2)}), ${made} pipelines made`;
  return { line, problems };
}
