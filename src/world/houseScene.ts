// A house of two rooms as one scene (the Homestead: the Hall of Records in front, the Living Room and its loft behind
// it): each room is built as its own (world/houses/<id>.ts, of the kit in rooms.ts), then the front one is set in front
// of the other, its back wall against the other's front, and the two are shown, walked and cut away as one place with
// the wall between them open from side to side (from Victor's review of #1076: "remove room teleport in homestead... just combine the
// two rooms together into one scene, no transition"). The scene stands in the inner room's frame (data/houses.ts
// `sceneOf`, `roomAt`): the walls and the walk planner are reckoned from the world's middle, which the living room's
// loft, stair and two floors were laid out round.
import { LitMaterial, Mat4, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { G } from '../state';
import { BETWEEN_ROOMS, HOUSES, roomAt, roomBehind, type RoomId } from '../data/houses';
import type { Obstacle } from '../types';
import { firesMoved } from './fire';
import { openingOf, WALL_THICK, type Room } from './rooms';
import { Wall } from './wall';
import { pieceIn } from './pieceNamed';

/** how high the keep-offs beside the opening stand (m): over the loft's floor, as a wall's are met at every height */
const KEEP_HIGH = 3;

if (Math.abs(BETWEEN_ROOMS - WALL_THICK * 2) > 1e-6) {
  throw new Error(`data/houses.ts BETWEEN_ROOMS (${BETWEEN_ROOMS}) must be world/rooms.ts's WALL_THICK twice`);
}

/** `rooms` built (one a house's room), each house of two rooms joined into one scene: a joined house's rooms are the
 *  same `Room`, shown, walked and drawn as one place. A step a share of each joined wall's seal (`Wall.sealing`). */
export function* joinHouses(rooms: Partial<Record<RoomId, Room>>): Generator<void, Partial<Record<RoomId, Room>>, undefined> {
  const joined = { ...rooms };
  for (const id of Object.keys(rooms) as RoomId[]) {
    const behind = roomBehind(id);
    const inner = behind && rooms[behind], front = rooms[id];
    if (!behind || !inner || !front || roomBehind(behind)) continue;
    const scene = yield* joinRooms(inner, front);
    yield;
    pieceIn(`${id}: the joined wall sealed`);
    yield* scene.wall.sealing();
    joined[behind] = scene;
    joined[id] = scene;
  }
  return joined;
}

/** Every room, each scene once (a joined house's rooms are one). */
export const scenesOf = (rooms: Partial<Record<RoomId, Room>>): Room[] =>
  [...new Set(Object.values(rooms))].filter((room): room is Room => Boolean(room));

/**
 * Room `front` set in front of room `inner` (`roomAt`), the two one scene in `inner`'s frame: one group holding both
 * (each room's own group within it, named as before), one wall bodies and the camera meet (the walls between them
 * stopping the camera alone, bodies kept off them beside the doorway), their obstacles and seats in its frame, and the
 * beam over the opening cut away from above when the camera is over the other room.
 */
function* joinRooms(inner: Room, front: Room): Generator<void, Room, undefined> {
  pieceIn(`${inner.id} and ${front.id}: joined`);
  const at = roomAt(front.id);
  const scene = new Node();
  scene.name = `house ${inner.id}`;
  // (the rooms' own groups, each as it was built: what the lab and the warm-ups name stays theirs)
  scene.userData.rooms = [inner.group, front.group];
  // (both rooms built in a worker came baked and merged each (`settleStill`): baked again as one, the house's caster
  // took in theirs, held twice on the GPU, and the page merged them again, 9.8 MB more and some 700 ms, #1506)
  scene.userData.stillDone = inner.group.userData.stillDone === true && front.group.userData.stillDone === true;
  scene.add(inner.group);
  front.group.position.z = at;
  scene.add(front.group);
  scene.updateMatrixWorld(true);
  moveInto(front, at);
  // (its hearth's fire reads the world, and took its place as the room was built, before it was set here)
  firesMoved(front.group, new Mat4().makeTranslation(0, 0, at));
  yield;
  // (each wall's parts taken a step at a time: whole, the two were most of a 12 ms piece of the hold, #1506)
  const wall = new Wall('village');
  pieceIn(`${inner.id}: its wall taken`);
  yield* wall.taking(inner.wall, new Mat4());
  yield;
  pieceIn(`${front.id}: its wall taken`);
  yield* wall.taking(front.wall, new Mat4().makeTranslation(0, 0, at));
  keepBesideDoorway(wall, inner.id);
  // (sealed by `joinHouses`, a step at a time)
  // (the line between the rooms, the middle of the walls between them, in the scene's frame)
  const between = HOUSES[inner.id].half[1] + BETWEEN_ROOMS / 2;
  const frontEye = new Vec3();
  return {
    // (both rooms' own extras: the records' boards and trophies, the living room's loft)
    ...front,
    ...inner,
    group: scene,
    own: { [inner.id]: inner.group, [front.id]: front.group },
    wall,
    obstacles: [...inner.obstacles, ...front.obstacles],
    seats: [...inner.seats, ...front.seats],
    update(dt, t) {
      inner.update(dt, t);
      front.update(dt, t);
    },
    always: inner.always || front.always ? (dt) => { inner.always?.(dt); front.always?.(dt); } : undefined,
    cutAway(eye, close = false) {
      inner.cutAway(eye, close);
      front.cutAway(frontEye.set(eye.x, eye.y, eye.z - at), close);
      // Only the overhead cutaway needs both halves hidden together. The close camera can see through the opening.
      if (!close && (eye.z < between) !== (G.player.pos.z < between)) {
        inner.showSide('front', false);
        front.showSide('back', false);
      }
    },
    ghostNow: () => [...inner.ghostNow(), ...front.ghostNow().map((side) => `${front.id} ${side}`)],
    camera: inner.camera ?? front.camera,
    flight: inner.flight ?? front.flight,
    cutNow: () => [...inner.cutNow(), ...front.cutNow().map((side) => `${front.id} ${side}`)],
    showAll() {
      inner.showAll();
      front.showAll();
    },
  };
}

/** Room `room`'s obstacles and seats moved `at` m along z, into its scene's frame (each once: a seat's circles may
 *  be among the room's obstacles). */
function moveInto(room: Room, at: number): void {
  const moved = new Set<Obstacle>();
  const move = (o: Obstacle): void => {
    if (moved.has(o)) return;
    moved.add(o);
    o.z += at;
  };
  room.obstacles.forEach(move);
  for (const seat of room.seats) {
    seat.az += at;
    seat.bz += at;
    seat.circles.forEach(move);
  }
}

/** The walls between room `inner` and the room in front of it kept off by bodies beside the opening (`'keep'`: the
 *  camera meets the walls themselves), from the side walls' outer faces to the opening's sides: the gap between the
 *  two rooms' side walls, the walls between them being open wall to wall (`openingOf`). */
function keepBesideDoorway(wall: Wall, inner: RoomId): void {
  const [hx, hz] = HOUSES[inner].half, reach = hx + WALL_THICK, openHalf = openingOf(inner)!.half;
  const z = hz + BETWEEN_ROOMS / 2, long = reach - openHalf;
  for (const side of [-1, 1]) {
    const keep = new Mesh(shapes.box(long, KEEP_HIGH, BETWEEN_ROOMS), new LitMaterial());
    keep.name = 'keep-off between the rooms';
    keep.position.set(side * (openHalf + long / 2), KEEP_HIGH / 2, z);
    wall.add(keep, false, 'keep', true);
  }
}
