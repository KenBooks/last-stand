// The glossy things of a room for `lab sparkle` (`sparkle.ts`): its meshes drawn in a glossy material, each cut
// back into the things it was merged of (`mergeRoom` joins a material's meshes), by its vertices joined within
// `CELL` of each other and by its triangles.
import { Box3, LitMaterial, Mesh, Node, Vec3 } from './sceneApi.ts';
/** a material at most this rough is glossy enough to be read: Odo's glass is 0.04 to 0.15, the village's metal and
 *  windows 0.25 to 0.35, and on a small curved thing a highlight that wide is narrower than a pixel too */
const GLOSSY = 0.4;
/** a thing's vertices within this of each other are one thing (m): the bottles stand a few centimetres apart */
const CELL = 0.012;
/** a thing whose box is under this across (m) is a scrap of one, left out */
const LEAST_THING = 0.015;

/** A glossy thing of the room: the material it's drawn in, said, its box in the world, and whether it's faceted
 *  (its material shaded flat). */
export interface Thing {
  name: string;
  box: Box3;
  faceted: boolean;
}

/** A glossy material as a line names it. */
function materialName(material: LitMaterial): string {
  const see = material.transparent ? `, seen through at ${material.opacity}` : '';
  return `#${material.color.getHexString()} rough ${material.roughness}, metal ${material.metalness}${see}`;
}

/** Whether `mesh` is drawn in a glossy material: what can catch a highlight narrower than a pixel. */
function glossy(mesh: Mesh): mesh is Mesh & { material: LitMaterial } {
  const material = mesh.material as LitMaterial;
  return !Array.isArray(material) && typeof material.roughness === 'number' && material.roughness <= GLOSSY;
}

/** The room's shown meshes drawn in a glossy material. */
export function glossyMeshes(room: Node): (Mesh & { material: LitMaterial })[] {
  const meshes: (Mesh & { material: LitMaterial })[] = [];
  room.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.visible && glossy(mesh)) meshes.push(mesh);
  });
  return meshes;
}

/** The world's place of each of `mesh`'s vertices. */
function worldPoints(mesh: Mesh): Vec3[] {
  const position = mesh.geometry.attributes.position;
  const points: Vec3[] = [];
  for (let i = 0; i < position.count; i++) {
    const point = new Vec3(position.getX(i), position.getY(i), position.getZ(i));
    points.push(point.applyMatrix4(mesh.matrixWorld));
  }
  return points;
}

/** A cell's key, from its whole coordinates. */
const cellKey = (x: number, y: number, z: number): string => `${x},${y},${z}`;

/** The root of `at` in a union-find's `parents`, the way there shortened. */
function rootOf(parents: number[], at: number): number {
  let root = at;
  while (parents[root] !== root) root = parents[root];
  let walk = at;
  while (parents[walk] !== root) {
    const next = parents[walk];
    parents[walk] = root;
    walk = next;
  }
  return root;
}

/** The corners of `mesh`'s triangles, three vertices' indices a triangle. */
function cornersOf(mesh: Mesh): ArrayLike<number> {
  const index = mesh.geometry.index;
  if (index) return index.array;
  return Array.from({ length: mesh.geometry.attributes.position.count }, (_, at) => at);
}

/** `points` cut into the things they make: each point's cell joined with those beside it and with the other corners
 *  of its triangles (`triangles`, three points' indices each), a box a group. Joined by their cells alone, the
 *  fountain's water, 300 vertices over two metres, was 104 scraps, each left out. */
function groupsOf(points: Vec3[], triangles: ArrayLike<number>): Box3[] {
  const cells = new Map<string, number>();
  const cellOfPoint: number[] = [];
  const corners: [number, number, number][] = [];
  for (const point of points) {
    const corner: [number, number, number] = [
      Math.floor(point.x / CELL), Math.floor(point.y / CELL), Math.floor(point.z / CELL),
    ];
    const key = cellKey(...corner);
    if (!cells.has(key)) {
      cells.set(key, corners.length);
      corners.push(corner);
    }
    cellOfPoint.push(cells.get(key)!);
  }
  const parents = corners.map((_, at) => at);
  corners.forEach(([x, y, z], at) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const beside = cells.get(cellKey(x + dx, y + dy, z + dz));
          if (beside !== undefined) parents[rootOf(parents, beside)] = rootOf(parents, at);
        }
      }
    }
  });
  for (let corner = 0; corner + 2 < triangles.length; corner += 3) {
    const first = rootOf(parents, cellOfPoint[triangles[corner]]);
    parents[rootOf(parents, cellOfPoint[triangles[corner + 1]])] = first;
    parents[rootOf(parents, cellOfPoint[triangles[corner + 2]])] = first;
  }
  const boxes = new Map<number, Box3>();
  points.forEach((point, at) => {
    const root = rootOf(parents, cellOfPoint[at]);
    if (!boxes.has(root)) boxes.set(root, new Box3());
    boxes.get(root)!.expandByPoint(point);
  });
  return [...boxes.values()];
}

/** The glossy meshes' things: each mesh cut into what it was merged of, scraps left out. */
export function thingsOf(meshes: (Mesh & { material: LitMaterial })[]): Thing[] {
  const things: Thing[] = [];
  for (const mesh of meshes) {
    const name = materialName(mesh.material);
    for (const box of groupsOf(worldPoints(mesh), cornersOf(mesh))) {
      const size = box.getSize(new Vec3());
      if (Math.max(size.x, size.y, size.z) < LEAST_THING) continue;
      things.push({ name, box, faceted: mesh.material.flatShading });
    }
  }
  return things;
}
