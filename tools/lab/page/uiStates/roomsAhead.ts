// The houses' rooms built as a door is held, and let go after (#1502, src/game/roomsAhead.ts): every room let go
// first, then
// - away: the hero in the village away from every door, its frames stepped: no room held (in the scene, its meshes the
//   engine's);
// - hold: E held at Ember & Oak's door as a player holds it, a frame at a time with the browser let go after each: the
//   hold builds the tavern's room or hands its meshes to the engine, and he goes in;
// - enter: what the hold left readied under the bar, the browser's longest wait between two frames meanwhile (a room
//   built whole in one task was one wait of its whole build), and once he's in, 30 frames drawn that make no pipeline;
// - out: he leaves and walks off, and the tavern is let go.
// `--canary` plants each fault: rooms built wherever he stands (`ROOMS_AHEAD.anywhere`), a hold that builds nothing
// (`on` off), the hold's leftovers built in one task (`whole`, read on a cold boot, where there's a build left: the lab's
// warm one readies every room ahead), a box of a blending of its own in the room once he's in, and nothing let go.
// A commit without on-demand rooms says so in a line and reads nothing.
import type { RoomId } from '../../../../src/data/houses';
import { outsideOf } from '../../../../src/data/houses';
import { PIPELINES } from '../../../../src/engine/pipelinesAside';
import { perfClock } from '../../../../src/core/perfClock';
import { leaveRoom } from '../../../../src/game/rooms';
import { villageObject } from '../../../../src/game/village';
import { G } from '../../../../src/state';
import { AdditiveBlending, BackSide, Mesh, shapes, UnlitMaterial } from '../sceneApi.ts';
import { realWait } from '../lab';
import type { Lab } from '../lab';
import { stand } from '../houses';
import type { Found, Steps } from '../uiKit';
import { caught } from '../uiKit';
import { toVillage } from '../village';

/** what this state reads of src/game/roomsAhead.ts, a module main's side of an A/B hasn't got */
interface RoomsAheadModule {
  ROOMS_AHEAD: { on: boolean; anywhere: boolean; letsGo: boolean; whole: boolean };
  HELD_FRAMES: { into: RoomId; built: number; handed: number }[];
  pinRooms(on: boolean): void;
  roomsPinned(): boolean;
}
const FOUND = import.meta.glob<RoomsAheadModule>('../../../../src/game/roomsAhead.ts', { eager: true });
const AHEAD_MODULE: RoomsAheadModule | undefined = Object.values(FOUND)[0];

/** the house held at */
const HOUSE: RoomId = 'tavern';
/** frames stepped in the village away from every door before its rooms are read */
const AWAY_FRAMES = 30;
/** frames of the hold before he's in at most (its 0.9 s, then its bar on the browser's time) */
const HOLD_MOST = 1800;
/** frames drawn inside, which must make no pipeline */
const INSIDE_FRAMES = 30;
/** the longest the browser may be held between two frames as a room opens (ms): a piece is a section of the house, the tavern's 75 at most */
const WAIT_MOST_MS = 250;
/** a frame's wait of the browser's own, for the bar's slices and the compiles */
const FRAME_MS = 16;

/** The scenes held now (in the scene, handed to the engine as it walks it), by their rooms' ids. */
function heldScenes(): string[] {
  return G.arena.roomScenes.filter((room) => G.arena.roomHeld(room.id)).map((room) => room.id);
}

/** The hero at the village's spawn and its frames stepped, the browser let go after each, as a game's frames do (a
 *  room's build waits on a worker's head: on frames that never let it go, its reply never lands). */
async function awayInVillage(lab: Lab): Promise<void> {
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  for (let frame = 0; frame < AWAY_FRAMES; frame++) {
    await lab.step(1);
    await realWait(FRAME_MS);
  }
}

/** One frame stepped with E held, the browser let go after it: the browser's own ms that took. */
async function heldFrame(lab: Lab): Promise<number> {
  const start = window.__labClock.realNow();
  await lab.step(1, () => ({ keys: ['e'] }));
  await realWait(FRAME_MS);
  return window.__labClock.realNow() - start;
}

/** E held at the house's door till he's in: the hold's frames, and the longest wait of the browser's between two. */
async function holdIn(lab: Lab): Promise<{ frames: number; longest: number }> {
  const door = villageObject(`${HOUSE}Door`)!;
  await stand(lab, door.stand, outsideOf(HOUSE).facing + Math.PI);
  let longest = 0;
  for (let frame = 1; frame <= HOLD_MOST; frame++) {
    longest = Math.max(longest, await heldFrame(lab));
    if (G.arena.room === HOUSE) return { frames: frame, longest };
  }
  throw new Error(`lab: roomsAhead: E held at ${HOUSE}'s door, he never went in (${HOLD_MOST} frames)`);
}

/** A box of a blending, side and depth of its own in the room (the canary's): drawn, it makes a pipeline. */
function plantNewLook(): Mesh {
  const box = new Mesh(shapes.box(0.4, 0.4, 0.4), new UnlitMaterial({ color: 0xff00ff, blending: AdditiveBlending,
    side: BackSide, depthWrite: false }));
  box.position.set(G.player.pos.x, G.player.pos.y + 1, G.player.pos.z + 1);
  G.arena.roomOf(HOUSE).group.add(box);
  return box;
}

/** Frames drawn inside, the browser let go after each: the pipelines made meanwhile. */
async function madeInside(lab: Lab, canary: boolean): Promise<number> {
  const drawing = lab.drawing;
  const planted = canary ? plantNewLook() : null;
  const before = PIPELINES.made;
  lab.drawing = true;
  try {
    for (let frame = 0; frame < INSIDE_FRAMES; frame++) {
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    return PIPELINES.made - before;
  } finally {
    lab.drawing = drawing;
    planted?.removeFromParent();
  }
}

/** The four parts read, their problems those a canary must make. */
async function readAll(lab: Lab, ahead: RoomsAheadModule, canary: boolean, found: Found): Promise<void> {
  const { ROOMS_AHEAD, HELD_FRAMES } = ahead;
  ROOMS_AHEAD.anywhere = canary;
  await awayInVillage(lab);
  ROOMS_AHEAD.anywhere = false;
  const away = heldScenes();
  found.lines.push(`away from every door: ${away.length ? `held ${away.join(', ')}` : 'no room held'}`);
  if (away.length) found.problems.push(`rooms held with him away from every door: ${away.join(', ')}`);

  ROOMS_AHEAD.on = !canary;
  ROOMS_AHEAD.whole = canary;
  HELD_FRAMES.length = 0;
  const hold = await holdIn(lab);
  ROOMS_AHEAD.on = true;
  ROOMS_AHEAD.whole = false;
  const built = HELD_FRAMES.reduce((sum, frame) => sum + frame.built, 0);
  const handed = HELD_FRAMES.reduce((sum, frame) => sum + frame.handed, 0);
  found.lines.push(`the hold: ${HELD_FRAMES.length} frames built ${built} pieces and handed ${handed} meshes over; `
    + `in after ${hold.frames} frames`);
  if (!built && !handed) found.problems.push(`E held at ${HOUSE}'s door built and handed nothing`);
  // (the browser's own time: said in a problem alone, a line must read the same on every run)
  if (hold.longest > WAIT_MOST_MS) {
    found.problems.push(`as ${HOUSE} opened the browser was held ${Math.round(hold.longest)} ms between two frames`);
  }

  const made = await madeInside(lab, canary);
  found.lines.push(`inside: ${made} pipelines made in ${INSIDE_FRAMES} frames drawn`);
  if (made) found.problems.push(`inside ${HOUSE}, ${made} pipelines were made as it was drawn`);

  ROOMS_AHEAD.letsGo = !canary;
  leaveRoom();
  await awayInVillage(lab);
  ROOMS_AHEAD.letsGo = true;
  const left = heldScenes();
  found.lines.push(`left and walked off: ${left.length ? `held ${left.join(', ')}` : 'no room held'}`);
  if (left.length) found.problems.push(`rooms still held after he left and walked off: ${left.join(', ')}`);
}

/** every fault the canary plants, by the words of the problem that must catch it */
const PLANTS = [
  { name: 'away from every door', what: 'rooms built wherever he stands' },
  { name: 'built and handed nothing', what: 'a hold that builds nothing' },
  { name: 'pipelines were made', what: 'a look of its own in the room' },
  { name: 'after he left', what: 'no room let go' },
];

const STATE: Steps = {
  order: 286,
  open() {},
  async check(canary, lab) {
    const found: Found = { lines: [], problems: [] };
    const ahead = AHEAD_MODULE;
    if (!ahead) {
      found.lines.push('roomsAhead: no rooms built on demand in this tree');
      return found;
    }
    await toVillage(lab);
    const pinned = ahead.roomsPinned();
    // (every room let go first: the lab's warm boot readies and keeps them all)
    ahead.pinRooms(false);
    await awayInVillage(lab);
    // (the game's slices timed by the browser's clock: on the lab's, standing still within a frame, none ended)
    const clock = perfClock.now;
    perfClock.now = window.__labClock.realNow;
    try {
      await readAll(lab, ahead, canary, found);
    } finally {
      ahead.pinRooms(pinned);
      perfClock.now = clock;
    }
    return found;
  },
  close() {},
  canary: caught(...PLANTS),
};
export default STATE;
