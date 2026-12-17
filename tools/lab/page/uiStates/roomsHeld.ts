// What the houses' rooms keep on the GPU (#1502): the ledger of every texture and buffer the page's devices hold
// (`gpuHeld.ts`) read in the village, away from every door, then in each house as it's walked into and back in the
// village once he has left it and walked off. Each house's geometry is said beside it, its vertices and indices as
// handed to the engine. Built at boot, every room was held there whether he ever walked in (155 MB of geometry on a
// player's boot); `--cold` reads a player's boot, the lab's own readies every room ahead. The numbers are the GPU's
// alone: what's let go of a room's mesh is the engine's to destroy, or the page's collector's to find.
import type { Mesh, Node } from '../../../../src/engine/api/index.ts';
import { houseDoor, HOUSES, ROOM_IDS, sceneOf, type RoomId } from '../../../../src/data/houses';
import { enterRoom, leaveRoom } from '../../../../src/game/rooms';
import { isReadying } from '../../../../src/game/warm';
import { PIPELINES, PIPELINES_ASKED } from '../../../../src/engine/pipelinesAside';
import { G } from '../../../../src/state';
import { perfClock } from '../../../../src/core/perfClock';
import * as houseBuilds from '../../../../src/world/houses';
import type { Room } from '../../../../src/world/rooms';
import { BuildingWait } from '../behindQueue';
import { heldNow, largestLines, ledgerKept, megabytes, sumLine, sumOf } from '../gpuHeld';
import { watchSlowMeshes } from '../heldMeshes';
import { realWait, type Lab } from '../lab';
import type { Found, Steps } from '../uiKit';

/** the rooms built in a worker as last timed, where the commit builds them so (`APART_TIMED` in
 *  src/world/roomWorker.ts: read through a glob, as main hasn't the module) */
/** a room's build in its worker as timed (`APART_TIMED`'s, ms) */
interface ApartTime {
  fontsMs?: number; buildMs: number; packMs: number; receivedMs: number; waitedMs: number; unpackMs: number;
}
type ApartTimed = Partial<Record<RoomId, ApartTime>>;
const APART = Object.values(import.meta.glob<ApartTimed>('../../../../src/world/roomWorker.ts',
  { eager: true, import: 'APART_TIMED' }))[0] ?? {};

/** each phase of a scene's opening as last timed (`OPENING_TIMED` in src/game/rooms.ts: read through a glob, as
 *  main hasn't it), each phase's end in ms from the opening's start */
type OpeningTimed = Partial<Record<RoomId, { phase: string; at: number }[]>>;
const OPENING = Object.values(import.meta.glob<{ OPENING_TIMED?: OpeningTimed }>('../../../../src/game/rooms.ts',
  { eager: true }))[0]?.OPENING_TIMED;

/** the build's finish under the bar as last timed (`FINISH_TIMED` in src/world/houses.ts, where the commit has it) */
/** a build's finish as timed (ms): its waits on promises, each, its pieces, and the frames it paused for */
interface FinishTimed { waitedMs: number; waits: number; builtMs: number; pausedMs: number; pauses: number; each?: number[] }
const FINISH = (houseBuilds as { FINISH_TIMED?: FinishTimed }).FINISH_TIMED;

/** House `id`'s opening by its phases, in a line (each phase's own time, the browser's clock), or none. */
function phasesLine(id: RoomId): string[] {
  const phases = OPENING?.[sceneOf(id)];
  if (!phases?.length) return [];
  let last = 0;
  const parts = phases.map(({ phase, at }) => {
    const took = at - last;
    last = at;
    return `${phase} ${Math.round(took)} ms`;
  });
  const lines = [`  its opening: ${parts.join(', ')}`];
  if (FINISH) {
    const ms = (value: number): string => `${Math.round(value)} ms`;
    const each = (FINISH.each ?? []).map(ms).join(', ');
    lines.push(`  its build's finish: waited ${ms(FINISH.waitedMs)} (${each}), built ${ms(FINISH.builtMs)}, `
      + `${FINISH.pauses} frames paused for (with the slices before them) ${ms(FINISH.pausedMs)}`);
  }
  return lines;
}

/** The page's long tasks (50 ms or more, by the browser's clock) from now till it's read: the longest, in ms. */
function watchLongTasks(): () => number {
  let longest = 0;
  // (by the browser's clock, the entries' own: an entry is told late, and one of a task before the hold came after it)
  const from = window.__labClock.realNow();
  const note = (tasks: PerformanceEntryList): void => {
    for (const task of tasks) if (task.startTime >= from) longest = Math.max(longest, task.duration);
  };
  const observer = new PerformanceObserver((list) => note(list.getEntries()));
  observer.observe({ type: 'longtask' });
  return () => {
    note(observer.takeRecords());
    observer.disconnect();
    return longest;
  };
}

/** A worker's build as timed: the page's wait for it, its build and packing, the page's read and unpacking. */
function apartParts(apart: ApartTime, ms: (value: number) => string): string {
  const parts = [
    `waited ${ms(apart.waitedMs)}`,
    ...(apart.fontsMs === undefined ? [] : [`its fonts ${ms(apart.fontsMs)}`]),
    `built ${ms(apart.buildMs)}`,
    `packed ${ms(apart.packMs)}`,
    `received here ${ms(apart.receivedMs)}`,
    `unpacked here ${ms(apart.unpackMs)}`,
  ];
  return parts.join(', ');
}

/** A house's opening timed, in a line (the browser's clock: it differs from run to run, as `navfield`'s times do):
 *  the page's longest piece and all its pieces, the page's longest task and the door held till the room showed, and
 *  where it's built in a worker, the worker's build and packing and the page's unpacking. */
function timedLine(id: RoomId, pieces: readonly number[], longestTask: number, openMs: number): string {
  const ms = (value: number): string => `${Math.round(value)} ms`;
  const total = pieces.reduce((sum, piece) => sum + piece, 0);
  const apart = APART[sceneOf(id)];
  const worker = apart ? `; in its worker: ${apartParts(apart, ms)}` : '';
  return `  timed: longest piece ${ms(Math.max(0, ...pieces))}, all ${ms(total)}; longest task ${ms(longestTask)}; `
    + `held till shown ${ms(openMs)}${worker}`;
}

/** frames stepped in the village before it's read: what lets a room go acts as he walks */
const SETTLE_FRAMES = 30;
/** the most frames a house may take to open (its build and pipelines under its bar, on the browser's time) */
const OPEN_MOST = 1800;
/** frames a door is given to begin opening (a bar shown, or the room) before its way in is read as shut */
const SHUT_AFTER = 10;

/** Frames stepped, the browser let go after each, until `done` (its build and pipelines wait on the browser's time). */
async function stepUntil(lab: Lab, done: () => boolean, what: string): Promise<void> {
  for (let frame = 0; frame < OPEN_MOST; frame++) {
    if (done()) return;
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  throw new Error(`lab: roomsHeld: ${what} (not within ${OPEN_MOST} frames)`);
}

/** The rooms built now, each scene once (a house of two rooms is one). */
function builtScenes(): Room[] {
  return [...new Set(Object.values(G.arena.rooms as Partial<Record<RoomId, Room>>))]
    .filter((room): room is Room => Boolean(room));
}

/** Bytes `group`'s geometry hands the engine: every attribute's and its indices', each geometry once. */
function geometryBytes(group: Node): number {
  const seen = new Set<object>();
  let bytes = 0;
  group.traverse((part) => {
    const geometry = (part as Mesh).isMesh ? (part as Mesh).geometry : null;
    if (!geometry || seen.has(geometry)) return;
    seen.add(geometry);
    for (const attribute of Object.values(geometry.attributes)) bytes += attribute.array.byteLength;
    bytes += geometry.index?.array.byteLength ?? 0;
  });
  return bytes;
}

/** The rooms built and those in the scene (held: handed to the engine as it walks the scene), in a line. */
function roomsLine(): string {
  const scenes = builtScenes();
  const held = scenes.filter((room) => room.group.parent);
  const named = (rooms: Room[]): string => rooms.map((room) => room.id).join(', ') || 'none';
  return `rooms built: ${named(scenes)}; in the scene: ${named(held)}`;
}

/** The ledger's whole now, in a line named `name`. */
const ledgerLine = (name: string): string => sumLine(name, sumOf(heldNow()));

/** how many of the largest textures made since a house was walked into and still held after are named */
const KEPT_SHOWN = 4;

/** The textures made since `since` (the page's own clock, as the ledger keeps it) and still held, the largest
 *  named: what a house's walk-in left on the GPU once he walked off (the Homestead's left 14 MB more than main's). */
function keptLines(since: number): string[] {
  const kept = heldNow().filter((held) => held.kind === 'texture' && held.at >= since);
  return largestLines(kept, KEPT_SHOWN).map((line) => `  ${line}`);
}

/** The hero at the village's spawn, away from every door, and the village's frames stepped. */
async function awayInVillage(lab: Lab): Promise<void> {
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  await lab.step(SETTLE_FRAMES);
  // (a GPU buffer let go is freed only as the page's heap lets its object go: a collection first)
  await lab.memory();
}

/** how long the last of a walk up to a door takes (ms, the browser's own time): some 12 m at his pace */
const WALK_UP_MS = 1500;

/** The hero stood at house `id`'s door, the village's frames stepped (what readies there as he nears it is asked:
 *  a worker for its room, `roomsNear` in src/game/roomsAhead.ts), and the time of the walk's last metres let pass. */
async function walkUp(lab: Lab, id: RoomId): Promise<void> {
  const door = houseDoor(id);
  G.player.walkTo = null;
  G.player.place(G.player.pos.clone().set(door.x, G.player.pos.y, door.z), door.facing);
  await lab.step(2);
  await realWait(WALK_UP_MS);
}

/** the most frames what's queued behind the lobby is given before a hold (with `BuildingWait`'s own time) */
const BEHIND_MOST = 1500;

/** What's queued behind the lobby built first, the browser let go after each frame (`BuildingWait`): the other
 *  heroes, queued as he nears the hall (`want` in src/game/village.ts), build in what a frame leaves (`behindBudget`).
 *  A hold whose frames were long (its room built on the page) left them none, and one built in a worker leaves them
 *  most of each: built during the Homestead's hold, their pieces and pipelines were read as its own (#1506). */
async function behindBuilt(lab: Lab): Promise<void> {
  const wait = new BuildingWait(BEHIND_MOST, window.__labClock.realNow);
  for (let frames = 0; wait.more(frames); frames++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
}

/** the longest a piece of a house's build may hold the page (ms, by the browser's clock): a section of a house,
 *  the Homestead's war table the longest (some 390 ms on the 4070 Ti), till the rooms are built in a worker */
const PIECE_MOST_MS = 600;

/** The scene pipelines asked for since `from` (`PIPELINES_ASKED`'s length then), each named by the mesh being made
 *  ready as it was asked for (a dev build's), else by what it is. */
function askedSince(from: number): string[] {
  return PIPELINES_ASKED.slice(from).map((asked) => `${asked.mesh || '(no mesh named)'}: ${asked.what}`);
}

/** The houses walked into from the village: one door a scene. */
const houses = (): RoomId[] => [...new Set(ROOM_IDS.filter((id) => !HOUSES[id].later && !HOUSES[id].from)
  .filter((id) => !HOUSES[id].within).map((id) => id))];

/** Each house walked into, read, left and walked off from, and read again. */
async function walkHouses(found: Found, lab: Lab): Promise<void> {
  const timed = (houseBuilds as { PIECES_TIMED?: number[] }).PIECES_TIMED ?? [];
  for (const id of houses()) {
    await walkUp(lab, id);
    await behindBuilt(lab);
    timed.length = 0;
    const lateBefore = PIPELINES.late;
    const askedBefore = PIPELINES_ASKED.length;
    const longestTask = watchLongTasks();
    const slowFrames = watchSlowMeshes();
    const openFrom = window.__labClock.realNow();
    const madeFrom = performance.now();
    enterRoom(id);
    await lab.step(SHUT_AFTER);
    // (a way in still shut, the stone chamber's till Hollis's quest begins: nothing opens, and nothing is read)
    if (G.arena.room !== id && !isReadying()) {
      found.lines.push(`${HOUSES[id].name}: its way in is shut`);
      continue;
    }
    // (when its room was built, read each frame: what's after it is its folk, its hand-over, its compiles and its bar)
    let builtMs = 0;
    const shownOrBuilt = (): boolean => {
      if (!builtMs && G.arena.roomIsBuilt(sceneOf(id))) builtMs = window.__labClock.realNow() - openFrom;
      return G.arena.room === id;
    };
    await stepUntil(lab, shownOrBuilt, `the ${id}'s room never showed`);
    const openMs = window.__labClock.realNow() - openFrom;
    found.lines.push(`  built at ${Math.round(builtMs)} ms, shown ${Math.round(openMs - builtMs)} ms after`);
    found.lines.push(timedLine(id, timed, longestTask(), openMs));
    found.lines.push(...phasesLine(id));
    for (const line of slowFrames()) found.lines.push(`    ${line}`);
    await lab.step(2);
    const room = (G.arena.rooms as Partial<Record<RoomId, Room>>)[sceneOf(id)];
    const geometry = room ? megabytes(geometryBytes(room.group)) : '?';
    found.lines.push(`${ledgerLine(`in ${HOUSES[id].name}`)}; its geometry ${geometry} MB`);
    found.lines.push(`  its build: ${timed.length} pieces`);
    // (a pipeline first asked for in play compiles as he plays: the boot's warm-ups ask for every one a room draws)
    const late = PIPELINES.late - lateBefore;
    found.lines.push(`  pipelines first asked for in play as it opened: ${late}`);
    if (late) {
      for (const asked of askedSince(askedBefore)) found.lines.push(`    ${asked}`);
      found.problems.push(`${HOUSES[id].name}: ${late} pipelines first asked for in play as it opened`);
    }
    // (the browser's own time: said in a problem alone, a line must read the same on every run)
    const longest = Math.max(0, ...timed);
    if (longest > PIECE_MOST_MS) found.problems.push(`${HOUSES[id].name}: a piece of its build held the page ${Math.round(longest)} ms`);
    leaveRoom();
    await awayInVillage(lab);
    found.lines.push(`  ${ledgerLine('left and walked off')}`);
    found.lines.push('  its textures still held:', ...keptLines(madeFrom));
    found.lines.push(`  ${roomsLine()}`);
  }
}

const STATE: Steps = {
  order: 287,
  open() {},
  async check(_canary, lab) {
    const found: Found = { lines: [], problems: [] };
    if (!ledgerKept()) {
      found.problems.push('roomsHeld: the page keeps no GPU ledger (gpuHeld in node/gpuScripts.mjs)');
      return found;
    }
    await awayInVillage(lab);
    found.lines.push(ledgerLine('in the village, away from every door'));
    found.lines.push(`  ${roomsLine()}`);
    // (the game's slices timed by the browser's clock: on the lab's, standing still within a frame, none ended)
    const clock = perfClock.now;
    perfClock.now = window.__labClock.realNow;
    try {
      await walkHouses(found, lab);
    } finally {
      perfClock.now = clock;
    }
    return found;
  },
  close() {},
};
export default STATE;
