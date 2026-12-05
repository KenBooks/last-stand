// `lab houses`' faces round a room's door: no two shown faces lie in one plane, from inside and from above, which
// flickered seen from inside (from play: the door's jambs stood half into the wall, their faces in the plaster's).
// Apart from the door's hold so it reads only what every commit with the houses has (`houses --ab`, a probe on main).
import { Hit, Material, Mesh, Node, Raycaster, shapes, UnlitMaterial, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { HOUSES, type RoomId } from '../../../src/data/houses';
import { roomGroup } from './roomFrame';
import { rayChunks } from './rayChunks';

/** how far apart two faces a ray meets may be and still lie in one plane (m), and how alike their facing */
const SAME_PLANE = 0.0005;
const SAME_FACING = 0.99;
/** the rays' spacing (m), and how far beside a ray those that confirm it are sent (m) */
const STEP = 0.021;
const BESIDE = 0.004;
/** how far inside the front wall the rays at its face start (m): the furthest back any ray round the door starts */
const RAYS_FROM = 1;
/** the canary's sheet: where along the wall from the door's middle (m), how high, and its size */
const SHEET = { x: 0.64, y: 1.1, size: 0.1 };

/** A ray in the room's own frame: from, and the way it goes. */
type RoomRay = [Vec3, Vec3];

/** Rays at the front wall round room `id`'s door: from inside at its face, across its hole's reveal and up into its
 *  head, and from above down onto the wall's top (its ceiling cut away, as from above). */
function raysRoundDoor(id: RoomId): RoomRay[] {
  const [hx, hz] = HOUSES[id].half, high = HOUSES[id].high;
  const rays: RoomRay[] = [];
  for (let x = -1.3; x < 1.3; x += STEP) {
    for (let y = 0.013; y < high; y += STEP) {
      rays.push([new Vec3(x, y, hz - RAYS_FROM), new Vec3(0, 0, 1)]);
    }
  }
  for (let z = hz - 0.32; z < hz + 0.18; z += STEP / 3) {
    for (let y = 0.013; y < 2.5; y += STEP) {
      rays.push([new Vec3(0.01, y, z), new Vec3(1, 0, 0)]);
      rays.push([new Vec3(-0.01, y, z), new Vec3(-1, 0, 0)]);
    }
    for (let x = -0.9; x < 0.9; x += STEP) rays.push([new Vec3(x, 1.5, z), new Vec3(0, 1, 0)]);
  }
  for (let x = -hx - 0.3; x < hx + 0.3; x += STEP) {
    for (let z = hz - 0.4; z < hz + 0.32; z += STEP / 2) {
      rays.push([new Vec3(x, high + 0.5, z), new Vec3(0, -1, 0)]);
    }
  }
  return rays;
}

/** Whether any of `mesh` lies at or past `z` in `frame`'s own frame (by its bounding box's corners): every ray
 *  round the door starts there or further toward the front wall and goes no way back, so the rest meets none. */
function reachesFront(mesh: Mesh, frame: Node, z: number): boolean {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox!;
  const corner = new Vec3();
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const cz of [box.min.z, box.max.z]) {
        frame.worldToLocal(corner.set(x, y, cz).applyMatrix4(mesh.matrixWorld));
        if (corner.z >= z) return true;
      }
    }
  }
  return false;
}

/** Whether `object` and all it hangs from are shown. */
function shown(object: Node | null): boolean {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** Which way a face a ray met looks, in the world. */
function facing(hit: Hit): Vec3 {
  if (!hit.face) throw new Error('lab: houses: a ray met no face');
  return hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
}

/** What a ray met: its chunk's mesh's name and its material's, and which way the face looks. */
function named(hit: Hit): string {
  const mesh = (hit.object.userData.chunkOf ?? hit.object) as Mesh;
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const way = facing(hit).toArray().map((v) => v.toFixed(2)).join(',');
  const chain: string[] = [];
  for (let at: Node | null = mesh; at; at = at.parent) if (at.name) chain.push(at.name);
  const colour = (material as Material & { color?: { getHexString(): string } }).color?.getHexString() ?? '-';
  return `${chain.join('<') || '(no name)'} in ${material.name || material.type} #${colour} facing ${way}`;
}

/** The two faces the ray met in one plane, named (`named`). */
function twoNamed(ray: RoomRay, meshes: Mesh[], frame: Node): string {
  const from = frame.localToWorld(ray[0].clone());
  const way = ray[1].clone().transformDirection(frame.matrixWorld);
  const hits = new Raycaster(from, way, 0, 4).intersectObjects(meshes, false);
  return `${named(hits[0])} and ${named(hits[1])}`;
}

/** Where a ray meets two shown faces in one plane, before a solid face hides what's past it (null: nowhere). */
function inOnePlane(ray: RoomRay, meshes: Mesh[], frame: Node): Vec3 | null {
  const from = frame.localToWorld(ray[0].clone());
  const way = ray[1].clone().transformDirection(frame.matrixWorld);
  const hits = new Raycaster(from, way, 0, 4).intersectObjects(meshes, false);
  const first = hits[0], next = hits[1];
  if (!first || !next) return null;
  if (next.distance - first.distance > SAME_PLANE || facing(first).dot(facing(next)) < SAME_FACING) return null;
  return first.point;
}

/** Whether the rays a hair beside `ray` meet two faces in one plane too (a ray on a seam or a triangle's diagonal
 *  meets both with nothing to fight, and those beside it one). */
function besideToo(ray: RoomRay, meshes: Mesh[], frame: Node): boolean {
  const across = Math.abs(ray[1].y) > 0.5 ? new Vec3(1, 0, 0) : new Vec3(0, 1, 0);
  const along = new Vec3().crossVectors(ray[1], across);
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const from = ray[0].clone().addScaledVector(across, a * BESIDE).addScaledVector(along, b * BESIDE);
    if (!inOnePlane([from, ray[1]], meshes, frame)) return false;
  }
  return true;
}

/** A sheet laid in the plane of the door frame's face beside room `id`'s door (the canary's fault). */
function sheetInFrame(id: RoomId): Mesh {
  const [, hz] = HOUSES[id].half;
  const room = roomGroup(id);
  const probe = new Raycaster(room.localToWorld(new Vec3(SHEET.x, SHEET.y, hz - 1)),
    new Vec3(0, 0, 1).transformDirection(room.matrixWorld));
  const meshes: Mesh[] = [];
  room.traverse((object) => { if ((object as Mesh).isMesh && shown(object)) meshes.push(object as Mesh); });
  const face = probe.intersectObjects(meshes, false)[0];
  if (!face) throw new Error('lab: houses: no door frame beside the door to lay the canary in');
  const sheet = new Mesh(shapes.plane(SHEET.size, SHEET.size).rotateY(Math.PI),
    new UnlitMaterial({ color: 0xff00ff }));
  sheet.position.copy(face.point);
  room.attach(sheet);
  sheet.updateMatrixWorld(true);
  return sheet;
}

/** What the faces round a room's door said: a line, how many places two lie in one plane, and where the first is. */
export interface DoorFaces { line: string; places: number }

/** No two shown faces round room `id`'s door lie in one plane, from inside and from above (`canary`: a sheet laid in
 *  the frame's face, which must be found). The room is left as it was cut away. */
export function doorFacesSteady(id: RoomId, canary: boolean): DoorFaces {
  const room = G.arena.rooms![id];
  room.showAll();
  // (from high over the room's middle: its ceiling cut away as from above, the walls left)
  const group = roomGroup(id);
  room.cutAway(group.localToWorld(new Vec3(0, 50, 0)));
  const sheet = canary ? sheetInFrame(id) : null;
  try {
    group.updateMatrixWorld(true);
    const whole: Mesh[] = [];
    group.traverse((object) => {
      if ((object as Mesh).isMesh && shown(object)) whole.push(object as Mesh);
    });
    // (in chunks: a room's still parts are merged meshes of thousands of triangles, and its 80 thousand rays sent at
    // them whole tested every triangle of the room each, a task that never ended: `lab houses` hung, the page with it)
    const meshes = rayChunks(whole).filter((chunk) => reachesFront(chunk, group, HOUSES[id].half[1] - RAYS_FROM));
    const rays = raysRoundDoor(id);
    const found = rays.filter((ray) => inOnePlane(ray, meshes, group) && besideToo(ray, meshes, group));
    const places = found.map((ray) => inOnePlane(ray, meshes, group)!);
    const first = places[0] && group.worldToLocal(places[0].clone()).toArray().map((v) => v.toFixed(3)).join(',');
    const where = found[0] ? `, the first at ${first}: ${twoNamed(found[0], meshes, group)}` : '';
    return { line: `${id}: of ${rays.length} rays round its door, ${places.length} met two faces in one plane${where}`,
      places: places.length };
  } finally {
    sheet?.removeFromParent();
  }
}
