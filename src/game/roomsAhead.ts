// The houses' rooms built as the hero holds a door to go in, and let go once he has left and walked off (#1502; from
// the owner: "we def should not load all interiors at boot, thats dumb", "we should only load when player starts
// holding the E button to enter, it takes about 1sec, thats our time to load everything, we also have a loading
// bar"). Built at boot, every house's room was 155 MB of geometry on a player's GPU (the Homestead 68, the stone
// chamber 35, Odo's shop 23, the library 16, the tavern 13), whether he ever walked in. A door's hold (E, the touch
// Use button or a held click: `holdAt` in game/village.ts, `HOLD_TO_USE`) builds its house's scene a few pieces a
// frame and hands its meshes to the engine (`roomWhileHeld`); what the hold didn't is done under the house's Opening
// bar (`finishRoom`, game/rooms.ts). Let go, a room keeps its JavaScript (its folk, what they do, the hooks its build
// set: it's never built twice) and gives up its geometry on the GPU, handed over again at the next hold.
import { G } from '../state';
import { houseDoor, HOUSES, ROOM_IDS, roomsOfScene, sameScene, sceneOf, type RoomId } from '../data/houses';
import { BackSide, LitMaterial, Mesh, plane, type Node } from '../engine/api/index.ts';
import { AHEAD } from '../engine/pipelinesAside';
import { partnersInHouses } from '../net/session';
import { lettered } from '../core/lettered';
import { perfClock } from '../core/perfClock';
import { seeThrough } from '../core/seeThrough';

/**
 * What a room draws with that the village never does, as samples the lobby's warm-up hands over (game/warmup.ts): the
 * pipelines the rooms ask for that no other place does, asked for under the loading screen. A lettered lit face, ghosted and
 * drawn back-faced (the back of the page the library's scholar turns: lettered, drawn sharp too): in the scene from the boot, the rooms had the
 * engine's walk ask for it there; built at the door, it was first asked for in play (a report from play, HDCG-Q0M7;
 * `lab ui --states roomsHeld` names each house's).
 */
export function roomSamples(): Node[] {
  // (as the page's back is made: the book's print, ghosted as the room's built things are (world/roomGhosts.ts), cloned
  // by the scholar seated after and turned back-faced)
  const material = seeThrough(lettered(new LitMaterial({ color: 0xffffff })), 'built');
  material.side = BackSide;
  const back = new Mesh(plane(0.1, 0.1), material);
  back.name = 'back-faced';
  return [back];
}

/** A harness's switches (`lab ui --states roomsAhead --canary`): a hold that builds nothing (`on` off, all left for
 *  the bar), rooms built wherever he stands (`anywhere`, as at boot before), none let go (`letsGo` off), and what the
 *  hold left built whole in one task under the bar (`whole`). */
export const ROOMS_AHEAD = { on: true, anywhere: false, letsGo: true, whole: false };

/** what a held door builds a frame (ms by `perfClock`, pieces): one piece, a section of a house (its bar, its
 *  hearth...: `yield` between them in world/houses/), the longest some 390 ms on the owner's 4070 Ti (the Homestead's
 *  war table). Smooth at 144 frames a second wants the builds off the main thread: a worker builds the rooms, the page
 *  puts them together a slice a frame (#1506) */
export const WHILE_HELD = { ms: 0, most: 1 };
/** what's built a frame of a room a partner stands in, behind the lobby (its keeper serves him: the host's game
 *  simulates him) */
const FOR_PARTNER = { ms: 0, most: 1 };
/** how long a frame of the hold hands a room's meshes to the engine (ms by `perfClock`) */
const HANDING_MS = 2;
/** how far from each of its doors he walks (m) before a house's room is let go */
export const LET_GO_FAR = 10;

/** each scene's meshes (by its scene's room, `sceneOf`) and how many of them were handed over since it was held */
const handing = new Map<RoomId, { meshes: Mesh[]; handed: number }>();
/** the scenes made ready since they were last held: built, handed over, their folk seated and pipelines compiled
 *  (game/rooms.ts `roomComing`) */
const ready = new Set<RoomId>();
/** the scenes a harness keeps (the lab's boot readies every room and reads them anywhere: `pinRooms`) */
let pinned = false;
/** the scenes opening under their bar now, never let go meanwhile */
const opening = new Set<RoomId>();

/** each frame of a door's hold and what it built (ms by `perfClock`, pieces built, meshes handed): a harness's read */
export const HELD_FRAMES: { into: RoomId; built: number; handed: number }[] = [];

/** House `id`'s scene's meshes handed to the engine for `ms` more: whether all of them are. */
function handSome(at: RoomId, ms: number): boolean {
  const room = G.arena.rooms[at];
  if (!room) return false;
  let state = handing.get(at);
  if (!state) {
    const meshes: Mesh[] = [];
    room.group.traverse((part) => { if ((part as Mesh).isMesh) meshes.push(part as Mesh); });
    state = { meshes, handed: 0 };
    handing.set(at, state);
  }
  const from = perfClock.now();
  while (state.handed < state.meshes.length && perfClock.now() - from < ms) {
    AHEAD.prepare?.([state.meshes[state.handed]]);
    state.handed++;
  }
  return state.handed >= state.meshes.length;
}

/** House `id`'s scene's next pieces built within `budget`, then, once it's built, held and a lot of its meshes handed
 *  over: the pieces built and meshes handed this call. */
function stepRoom(id: RoomId, budget: { ms: number; most: number }): { built: number; handed: number } {
  const at = sceneOf(id);
  const build = G.arena.roomBuild(at);
  if (build) {
    const before = build.pieces;
    build.step(budget);
    return { built: build.pieces - before, handed: 0 };
  }
  G.arena.holdRoom(at);
  const before = handing.get(at)?.handed ?? 0;
  handSome(at, HANDING_MS);
  return { built: 0, handed: (handing.get(at)?.handed ?? 0) - before };
}

/** A frame of a hold on the door into `into`: its house's scene's next pieces built, or its meshes handed over. */
export function roomWhileHeld(into: RoomId): void {
  if (!ROOMS_AHEAD.on || ready.has(sceneOf(into))) return;
  const did = stepRoom(into, WHILE_HELD);
  HELD_FRAMES.push({ into, ...did });
}

/** What's left of house `id`'s scene built, `sliceMs` of it before each `pause`, and the scene held: as its bar is
 *  shown (game/rooms.ts), or a harness's. */
export async function finishRoom(id: RoomId, pause: () => Promise<void>, sliceMs: number): Promise<void> {
  await G.arena.roomBuild(id)?.finish(pause, ROOMS_AHEAD.whole ? Infinity : sliceMs);
  G.arena.holdRoom(id);
}

/** Whether house `id`'s scene is ready to show (built, held, its meshes handed over, its folk seated and its
 *  pipelines compiled), as `roomComing` made it and nothing has let it go since. */
export const roomReady = (id: RoomId): boolean => ready.has(sceneOf(id)) && G.arena.roomHeld(id);
/** Whether every mesh of house `id`'s scene was handed to the engine since it was last held. */
export function roomHanded(id: RoomId): boolean {
  const state = handing.get(sceneOf(id));
  return !!state && state.handed >= state.meshes.length;
}
/** House `id`'s scene made ready (`roomComing`). */
export function roomMadeReady(id: RoomId): void { ready.add(sceneOf(id)); }
/** House `id`'s scene opening under its bar (`on`), or no longer: never let go meanwhile. */
export function roomOpening(id: RoomId, on: boolean): void {
  if (on) opening.add(sceneOf(id));
  else opening.delete(sceneOf(id));
}

/** For the lab's boot, which readies every room and reads them anywhere (`on`), or a harness's walk of letting go
 *  (off): every built room kept, never let go. */
export function pinRooms(on: boolean): void { pinned = on; }
/** Whether every built room is kept (`pinRooms`). */
export const roomsPinned = (): boolean => pinned;

/** Whether he stands within `LET_GO_FAR` of a door into house `at`'s scene, in the village. */
function nearDoors(at: RoomId): boolean {
  if (G.mode !== 'menu' || G.arena.hallShown || G.arena.room) return false;
  const p = G.player?.pos;
  if (!p) return false;
  return roomsOfScene(at).some((id) => {
    const door = houseDoor(id);
    return Math.hypot(door.x - p.x, door.z - p.z) < LET_GO_FAR;
  });
}

/** Whether house `at`'s scene must stay held: shown, opening, a partner in it, a room reached from it shown (the
 *  stone chamber while he's in the Guardian's Deep), he near one of its doors, or a harness keeps it. */
function keptHeld(at: RoomId, partners: readonly RoomId[]): boolean {
  const here = G.arena.room;
  if (pinned || opening.has(at) || sameScene(here, at) || nearDoors(at)) return true;
  if (here && HOUSES[here].from && sameScene(HOUSES[here].from!, at)) return true;
  return partners.some((room) => sameScene(room, at));
}

/** A frame of the houses' rooms: a partner's room built behind the lobby, and each room not kept (`keptHeld`) let go. */
export function updateRoomsAhead(): void {
  const partners = partnersInHouses().map((inside) => inside.room);
  for (const room of partners) {
    stepRoom(room, FOR_PARTNER);
  }
  if (ROOMS_AHEAD.anywhere) {
    // (built whole, as the boot built them before)
    for (const id of ROOM_IDS) if (!HOUSES[id].later) stepRoom(id, { ms: Infinity, most: Infinity });
    return;
  }
  if (!ROOMS_AHEAD.letsGo) return;
  for (const room of G.arena.roomScenes) {
    const at = sceneOf(room.id);
    if (!G.arena.roomHeld(at) || keptHeld(at, partners)) continue;
    G.arena.letGoRoom(at);
    handing.delete(at);
    ready.delete(at);
  }
}
