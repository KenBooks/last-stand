// The houses' rooms, each built by its file in world/houses/ (its `build`, of the rooms' kit in world/rooms.ts; its
// cottage, size and what's used in it are its file in data/houses/): a new house is a file in each folder, and touches
// no list. Built once at boot, each into a group of its own, hidden till shown (`Arena.showRoom`); a house of two
// rooms is one scene of both (houseScene.ts).
import { Node } from '../engine/api/index.ts';
import { HOUSES, ROOM_IDS, type RoomId } from '../data/houses';
import type { Room } from './rooms';
import { joinHouses } from './houseScene';

/** each house's room's builder, by its file's name (its `RoomId`) */
const BUILDERS = import.meta.glob<(group: Node) => Room>('./houses/*.ts', { eager: true, import: 'build' });

/** The builder of house `id`'s room. */
function builderOf(id: RoomId): (group: Node) => Room {
  const build = BUILDERS[`./houses/${id}.ts`];
  if (!build) throw new Error(`No room for house "${id}": world/houses/${id}.ts exports its \`build\``);
  return build;
}

/** Every house's room built, each into a group of its own (hidden till shown), `pause` awaited before each; the
 *  rooms of a house of two one scene, both ids its `Room`. */
export async function buildRooms(pause: () => Promise<void>): Promise<Record<RoomId, Room>> {
  const rooms = {} as Record<RoomId, Room>;
  for (const id of ROOM_IDS) {
    // (one built only as it's first needed is left: `roomBuilt`)
    if (HOUSES[id].later) continue;
    // (a room a task: built at once, the four were one task of 1.4 s in a boot with the CPU 4 times slower)
    await pause();
    const group = new Node();
    group.name = `room ${id}`;
    rooms[id] = builderOf(id)(group);
  }
  return joinHouses(rooms);
}

/** House `id`'s room built alone into a group of its own (hidden till shown): one built only as it's first needed
 *  (`House.later`, the Guardian's Deep: `Arena.buildRoom`), a house of one room. */
export function roomBuilt(id: RoomId): Room {
  const group = new Node();
  group.name = `room ${id}`;
  return builderOf(id)(group);
}
