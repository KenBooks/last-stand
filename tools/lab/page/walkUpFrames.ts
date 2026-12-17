// The walk up to a house's door, frame by frame (from play: "fps drop below 100 as user is approaching every
// building"): the hero stood near the door, the village's frames stepped by the browser's clock for the time his run
// takes there, and each frame's time split into what it's made of: the house loaded near its door (`NEAR_FRAMES` in
// src/game/roomsAhead.ts, where the tree has it), the engine's draw (the bridge's, and of it the records written,
// `Draws.frame`) and the rest. `lab walkup` reads it alone, one house a round; `lab ui --states roomsHeld` before
// each house's hold.
import { houseDoor, type RoomId } from '../../../src/data/houses';
import * as behind from '../../../src/game/behind';
import * as roomsAhead from '../../../src/game/roomsAhead';
import { Bridge } from '../../../src/engine/bridge';
import { Draws } from '../../../src/engine/draws';
import { G } from '../../../src/state';
import { type Lab } from './lab';
import { countRecordWrites, recordsSaid, type RecordsWritten } from './recordWrites';
import { timeCalls } from './timing';

/** how long the last of a walk up to a door takes (ms, the browser's own time): some 11 m at his pace, its frames
 *  stepped meanwhile as his run's are (a room loaded near its door is stepped by them) */
const WALK_UP_MS = 1500;

/** how far from a door (m) the walk up to it stands him first: near enough for its room's spare worker to load
 *  (`WORKER_NEAR` in src/game/roomsAhead.ts, 12 m), short of its E prompt */
const NEAR_DOOR_M = 11;

/** a 144 Hz screen's frame (ms) */
export const FRAME_144_MS = 1000 / 144;

/** the frames said in full, the longest first */
const FRAMES_SAID = 5;

/** One frame of the walk by its parts (ms, by the browser's clock). */
interface WalkFrame {
  took: number;
  /** the engine's draw (the bridge's `draw`), and of it the records written (`Draws.frame`) */
  draw: number;
  records: number;
  /** the house loaded near its door */
  near: number;
  /** what the near loading did that frame, in words */
  nearDid: string;
  /** whether the frame put the house's scene in the world's */
  held: boolean;
  /** the engine's records that frame: how many written, how many waiting unseen, whether the frame's key moved */
  written: RecordsWritten;
  /** whether the lobby was building behind it that frame (`buildBehind`: the heroes, the guide's pictures), as it
   *  does on main too: its frames are said apart from the walk's own */
  behind: boolean;
}

/** the walk up's frames by the browser's clock: each one's update and draw (a house loaded near its door is stepped
 *  in them) */
export interface WalkFrames {
  frames: WalkFrame[];
  /** the lobby's jobs seen queued behind it over the walk (`queuedBehind`), each named once */
  queued: Set<string>;
}

/** a frame's near loading as the game records it */
interface NearFrame {
  ms: number;
  built: number;
  handed: number;
  held?: boolean;
  /** its time by its part (ms), where the tree records it */
  parts?: Record<string, number>;
}

/** the record of each frame's near loading (src/game/roomsAhead.ts `NEAR_FRAMES`), where the tree has it: main's side
 *  of an A/B hasn't */
function nearFrames(): NearFrame[] | null {
  return (roomsAhead as { NEAR_FRAMES?: NearFrame[] }).NEAR_FRAMES ?? null;
}

/** A frame's near loading in words: the pieces it built and the meshes it handed over. */
function steppedLine(stepped: NearFrame[]): string {
  const built = stepped.reduce((sum, frame) => sum + frame.built, 0);
  const handed = stepped.reduce((sum, frame) => sum + frame.handed, 0);
  const parts = new Map<string, number>();
  for (const frame of stepped) {
    for (const [part, ms] of Object.entries(frame.parts ?? {})) parts.set(part, (parts.get(part) ?? 0) + ms);
  }
  const slowest = [...parts].sort((one, other) => other[1] - one[1])[0];
  const slowestSaid = slowest ? `, its ${slowest[0]} the most, ${slowest[1].toFixed(1)} ms` : '';
  return stepped.length ? `${built} pieces built, ${handed} meshes handed over${slowestSaid}` : '';
}

/** the busy wait a canary plants in every `CANARY_EVERY`th frame (ms): a frame over a 144 Hz frame the walk must
 *  find */
export const CANARY_MS = 12;
const CANARY_EVERY = 10;

/** The browser held `ms` by a busy wait (a canary's slow frame). */
function busyFor(ms: number): void {
  const from = window.__labClock.realNow();
  while (window.__labClock.realNow() - from < ms) {
    // (held on purpose)
  }
}

/** the frames with no near loading after some that tell it's done (its house ready, `stepNear` stepping it no more) */
const NEAR_DONE_FRAMES = 30;

/** How long a walk's frames are read (ms, the browser's time): `least`, and past it on till the house loaded near
 *  its door is done (`untilNearDone`), at most `most`. */
export interface WalkTime {
  least: number;
  most: number;
  untilNearDone: boolean;
}

/** The walk alone, as `ui --states roomsHeld` reads it before each hold. */
const WALK_ALONE: WalkTime = { least: WALK_UP_MS, most: WALK_UP_MS, untilNearDone: false };

/** Whether house `id`'s room is handed over whole to the engine (`roomHanded` in src/game/roomsAhead.ts), where the
 *  tree loads it near its door (`NEAR_FRAMES`): a tree that loads nothing there (main, or one that loads at the hold)
 *  counts as handed, or its walks ran their most, 8 s. */
function handed(id: RoomId): boolean {
  const roomHanded = (roomsAhead as { roomHanded?: (id: RoomId) => boolean }).roomHanded;
  return !nearFrames() || !roomHanded || roomHanded(id);
}

/** Whether a walk of `walk`'s frames to house `id`, `ms` long, is read to its end by `time`: past `least`, its
 *  room handed over and its near loading rested `NEAR_DONE_FRAMES`. Rested alone, two of three walks to the Homestead
 *  on the 4080 ended before its worker had answered. */
function walkEnded(walk: WalkFrames, id: RoomId, ms: number, time: WalkTime): boolean {
  if (ms >= time.most) return true;
  if (ms < time.least) return false;
  if (!time.untilNearDone) return true;
  if (!handed(id)) return false;
  const loaded = walk.frames.findLastIndex((frame) => frame.near > 0);
  return loaded < 0 || walk.frames.length - 1 - loaded >= NEAR_DONE_FRAMES;
}

/** The hero stood `NEAR_DOOR_M` from house `id`'s door, the village's frames stepped (what readies there as he
 *  nears it is asked: a worker for its room, `roomsNear` in src/game/roomsAhead.ts), and the time of the walk's
 *  last metres let pass, each frame timed by its parts. `canary` holds every tenth frame `CANARY_MS` more. */
export async function walkUp(lab: Lab, id: RoomId, canary = false, time = WALK_ALONE): Promise<WalkFrames> {
  const door = houseDoor(id);
  G.player.walkTo = null;
  G.player.place(G.player.pos.clone().set(door.x + NEAR_DOOR_M, G.player.pos.y, door.z), door.facing);
  const near = nearFrames();
  near?.splice(0);
  const draws = timeCalls(Bridge.prototype, 'draw');
  const records = timeCalls(Draws.prototype, 'frame');
  const writes = countRecordWrites();
  const walk: WalkFrames = { frames: [], queued: new Set() };
  try {
    const from = window.__labClock.realNow();
    while (!walkEnded(walk, id, window.__labClock.realNow() - from, time)) {
      const building = behind.buildingBehind();
      for (const job of behind.queuedBehind()) walk.queued.add(job);
      const stepFrom = window.__labClock.realNow();
      await lab.step(1);
      if (canary && walk.frames.length % CANARY_EVERY === 0) busyFor(CANARY_MS);
      const took = window.__labClock.realNow() - stepFrom;
      const stepped = near?.length ? near.splice(0) : [];
      walk.frames.push({
        took,
        draw: draws.lap(),
        records: records.lap(),
        near: stepped.reduce((sum, frame) => sum + frame.ms, 0),
        nearDid: steppedLine(stepped),
        held: stepped.some((frame) => frame.held),
        behind: building,
        written: writes.lap(),
      });
      await window.__labClock.realFrame();
    }
  } finally {
    draws.stop();
    records.stop();
    writes.stop();
  }
  return walk;
}

/** The frame that took longest of `frames`. */
function longestOf(frames: WalkFrame[]): WalkFrame {
  return frames.reduce((worst, frame) => (frame.took > worst.took ? frame : worst), frames[0]);
}

/** How many of the walk's frames took past a 144 Hz frame. */
export function framesOver(walk: WalkFrames): number {
  return walk.frames.filter((frame) => frame.took > FRAME_144_MS).length;
}

/** How many of the walk's frames took past a 144 Hz frame with the lobby building nothing behind it. */
function framesOverAlone(walk: WalkFrames): number {
  return walk.frames.filter((frame) => !frame.behind && frame.took > FRAME_144_MS).length;
}

/** The longest frame's time (ms). */
export function longestFrame(walk: WalkFrames): number {
  return walk.frames.length ? longestOf(walk.frames).took : 0;
}

/** The walk up's frames in a line: their count, the longest, those over a 144 Hz frame and the near loading's share. */
export function walkLine(walk: WalkFrames): string {
  if (!walk.frames.length) return '  its walk up: no frames';
  const longest = longestOf(walk.frames);
  const nearWorst = walk.frames.reduce((worst, frame) => (frame.near > worst.near ? frame : worst));
  const nearAll = walk.frames.reduce((sum, frame) => sum + frame.near, 0);
  const held = longest.held ? ' (the house put in the scene)' : '';
  const building = walk.frames.filter((frame) => frame.behind).length;
  const over = `${framesOver(walk)} over ${FRAME_144_MS.toFixed(2)} ms (${framesOverAlone(walk)} of them with nothing `
    + `built behind the lobby, which built in ${building} frames)`;
  const near = `loading near the door ${Math.round(nearAll)} ms in all, at most ${nearWorst.near.toFixed(1)} a frame `
    + `(${nearWorst.nearDid || 'nothing'}), ${longest.near.toFixed(1)} of the longest`;
  const queued = walk.queued.size ? `; the lobby's jobs queued behind it: ${[...walk.queued].join(', ')}` : '';
  return `  its walk up: ${walk.frames.length} frames, the longest ${longest.took.toFixed(1)} ms${held}, ${over}; `
    + near + queued;
}

/** The walk's slowest frames by their parts, a line each: the engine's draw and its records, the near loading and
 *  the rest. */
export function slowestFrames(walk: WalkFrames): string[] {
  const slowest = [...walk.frames].sort((one, other) => other.took - one.took).slice(0, FRAMES_SAID);
  return slowest.map((frame) => {
    const rest = frame.took - frame.draw - frame.near;
    const parts = `the engine's draw ${frame.draw.toFixed(1)} (its records ${frame.records.toFixed(1)}: `
      + `${recordsSaid(frame.written)}), `
      + `near loading ${frame.near.toFixed(1)}, the rest ${rest.toFixed(1)}`;
    const held = frame.held ? ', the house put in the scene' : '';
    const building = frame.behind ? ', the lobby building behind it' : '';
    return `    a frame of ${frame.took.toFixed(1)} ms: ${parts}${held}${building}`;
  });
}

/** What the walk's frames took in all by their parts (ms), in a line. */
export function partsLine(walk: WalkFrames): string {
  const sum = (part: (frame: WalkFrame) => number): number => walk.frames.reduce((all, frame) => all + part(frame), 0);
  const took = sum((frame) => frame.took);
  const draw = sum((frame) => frame.draw);
  const records = sum((frame) => frame.records);
  const near = sum((frame) => frame.near);
  const drawMost = Math.max(...walk.frames.map((frame) => frame.draw));
  const recordsMost = Math.max(...walk.frames.map((frame) => frame.records));
  return `  in all ${Math.round(took)} ms: the engine's draw ${Math.round(draw)} (its records ${Math.round(records)}), `
    + `near loading ${Math.round(near)}, the rest ${Math.round(took - draw - near)}`
    + `; the engine's draw at most ${drawMost.toFixed(1)} a frame, its records ${recordsMost.toFixed(1)}`;
}
