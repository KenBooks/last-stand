// What the houses' rooms keep on the GPU (#1502): the ledger of every texture and buffer the page's devices hold
// (`gpuHeld.ts`) read in the village, away from every door, then in each house as it's walked into and back in the
// village once he has left it and walked off. Each house's geometry is said beside it, its vertices and indices as
// handed to the engine. Built at boot, every room was held there whether he ever walked in (155 MB of geometry on a
// player's boot); `--cold` reads a player's boot, the lab's own readies every room ahead. The numbers are the GPU's
// alone: what's let go of a room's mesh is the engine's to destroy, or the page's collector's to find.
import type { Mesh, Node } from '../../../../src/engine/api/index.ts';
import { HOUSES, ROOM_IDS, sceneOf, type RoomId } from '../../../../src/data/houses';
import { enterRoom, leaveRoom } from '../../../../src/game/rooms';
import { G } from '../../../../src/state';
import type { Room } from '../../../../src/world/rooms';
import { heldNow, ledgerKept, megabytes, sumLine, sumOf } from '../gpuHeld';
import type { Lab } from '../lab';
import type { Found, Steps } from '../uiKit';

/** frames stepped in the village before it's read: what lets a room go acts as he walks */
const SETTLE_FRAMES = 30;
/** the most frames a house may take to open (its build and pipelines under its bar) */
const OPEN_MOST = 1800;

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

/** The hero at the village's spawn, away from every door, and the village's frames stepped. */
async function awayInVillage(lab: Lab): Promise<void> {
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  await lab.step(SETTLE_FRAMES);
}

/** The houses walked into from the village: one door a scene. */
const houses = (): RoomId[] => [...new Set(ROOM_IDS.filter((id) => !HOUSES[id].later && !HOUSES[id].from)
  .filter((id) => !HOUSES[id].within).map((id) => id))];

/** Each house walked into, read, left and walked off from, and read again. */
async function walkHouses(found: Found, lab: Lab): Promise<void> {
  for (const id of houses()) {
    enterRoom(id);
    await lab.until(() => G.arena.room === id, OPEN_MOST, `lab: roomsHeld: the ${id}'s room never showed`);
    await lab.step(2);
    const room = (G.arena.rooms as Partial<Record<RoomId, Room>>)[sceneOf(id)];
    const geometry = room ? megabytes(geometryBytes(room.group)) : '?';
    found.lines.push(`${ledgerLine(`in the ${HOUSES[id].name}`)}; its geometry ${geometry} MB`);
    leaveRoom();
    await awayInVillage(lab);
    found.lines.push(`  ${ledgerLine('left and walked off')}`);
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
    await walkHouses(found, lab);
    return found;
  },
  close() {},
};
export default STATE;
