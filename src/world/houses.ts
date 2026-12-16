// The houses' rooms, each built by its file in world/houses/ (its `build`, of the rooms' kit in world/rooms.ts; its
// cottage, size and what's used in it are its file in data/houses/): a new house is a file in each folder, and touches
// no list. Built as a house is first wanted, never at boot (#1502: the door's hold builds it, `game/roomsAhead.ts`),
// each house into a group of its own, hidden till shown (`Arena.showRoom`); a house of two rooms is one scene of both
// (houseScene.ts).
import { Node } from '../engine/api/index.ts';
import { roomsOfScene, type RoomId } from '../data/houses';
import type { Room } from './rooms';
import { joinHouses } from './houseScene';
import { perfClock } from '../core/perfClock';

/** A room built at once, or in pieces with a chance to paint between them. */
type Builder = (group: Node) => Room | Generator<void | PromiseLike<unknown>, Room, undefined>;
const BUILDERS = import.meta.glob<Builder>('./houses/*.ts', { eager: true, import: 'build' });

/** The builder of house `id`'s room. */
function builderOf(id: RoomId): Builder {
  const build = BUILDERS[`./houses/${id}.ts`];
  if (!build) throw new Error(`No room for house "${id}": world/houses/${id}.ts exports its \`build\``);
  return build;
}

/** A build in pieces: a piece a `next()`, a promise yielded where the next must wait for it (a worker's head). */
export type BuildSteps<T> = Generator<void | PromiseLike<unknown>, T, undefined>;

/** Room `id` built alone into a group of its own (hidden till shown), a piece a step. */
function* roomSteps(id: RoomId): BuildSteps<Room> {
  const group = new Node();
  group.name = `room ${id}`;
  const room = builderOf(id)(group);
  if (!('next' in room)) return room;
  return yield* room;
}

/** Room `id`'s house's scene built a piece a step: each of its rooms (a house of two joined into one scene, both its
 *  rooms' ids the one `Room`). */
export function* sceneSteps(id: RoomId): BuildSteps<Partial<Record<RoomId, Room>>> {
  const rooms: Partial<Record<RoomId, Room>> = {};
  for (const room of roomsOfScene(id)) {
    yield;
    rooms[room] = yield* roomSteps(room);
  }
  return joinHouses(rooms);
}

/** A build in pieces stepped by whoever wants it (a door's hold a few pieces a frame, its house's bar the rest in
 *  slices), a piece at a time, never past a piece that waits on a promise till it's kept. */
export interface RoomBuild {
  /** Pieces built while `budget.ms` hasn't gone (by `perfClock`) and fewer than `budget.most`: whether it's done. */
  step(budget: { ms: number; most: number }): boolean;
  /** What's left built, `sliceMs` of it before each `pause`. */
  finish(pause: () => Promise<void>, sliceMs: number): Promise<void>;
  /** whether it's built */
  readonly done: boolean;
  /** the pieces built so far */
  readonly pieces: number;
}

/** each piece of a room's build timed (ms by `perfClock`), for a harness (`lab ui --states roomsAhead`): the
 *  pieces built since it was last emptied, in order */
export const PIECES_TIMED: number[] = [];
/** the most pieces' times kept */
const PIECES_KEPT = 4096;

/** a build's own pieces: one built, and what it waits on */
interface Pieces {
  /** One piece built, unless one waits: whether one was. */
  piece(): boolean;
  readonly waiting: PromiseLike<unknown> | null;
  readonly done: boolean;
}

/** the build begun and not yet done: one house's at a time, as the builders share what their modules keep (the
 *  tavern's tables' things, `TOP_THINGS`, emptied as it begins; the bottles' stream), and a piece of another house's
 *  between two of its own would draw from it */
let midway: Pieces | null = null;

/** `steps` made a build stepped by whoever wants it, `ended` called as its last piece is built. Stepped while another
 *  house's build is midway, it builds that one's pieces first. */
export function stepsOf<T>(steps: BuildSteps<T>, ended: () => void): RoomBuild {
  let done = false, pieces = 0;
  let waiting: PromiseLike<unknown> | null = null;
  const own: Pieces = {
    get waiting() { return waiting; },
    get done() { return done; },
    piece() {
      if (done || waiting) return false;
      midway = own;
      const from = perfClock.now();
      const next = steps.next();
      PIECES_TIMED.push(perfClock.now() - from);
      if (PIECES_TIMED.length > PIECES_KEPT) PIECES_TIMED.shift();
      pieces++;
      if (next.done) {
        done = true;
        midway = null;
        ended();
        return true;
      }
      if (next.value) {
        const wait = next.value;
        waiting = wait;
        void Promise.resolve(wait).then(() => { if (waiting === wait) waiting = null; });
      }
      return true;
    },
  };
  /** the build whose piece comes next: another house's midway, else this one */
  const next = (): Pieces => (midway && midway !== own && !midway.done ? midway : own);
  return {
    get done() { return done; },
    get pieces() { return pieces; },
    step(budget) {
      const from = perfClock.now();
      for (let built = 0; built < budget.most && !done; built++) {
        if (built && perfClock.now() - from >= budget.ms) break;
        if (!next().piece()) break;
      }
      return done;
    },
    async finish(pause, sliceMs) {
      let since = perfClock.now();
      while (!done) {
        const building = next();
        if (building.waiting) {
          await building.waiting;
          since = perfClock.now();
          continue;
        }
        building.piece();
        if (perfClock.now() - since < sliceMs) continue;
        await pause();
        since = perfClock.now();
      }
    },
  };
}
