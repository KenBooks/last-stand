// tools/lab `quest`: whether each lost page rests on what it lies on (issue #929, from Victor's review of the
// village's dressing: scrolls hanging in mid-air, a shield stuck in a wall). Each vertex of the page's paper, wax and
// ribbon is dropped onto what's under it, by a ray straight down at the place as drawn (its floors, paving, shelves
// and tables; never the page itself, its glow, the grass or anything instanced). A page rests when its lowest point
// is on that surface (`TOUCH_MOST` over it at most) and no point of it is under it (`SUNK_MOST`).
import * as THREE from 'three';
import { rayChunks } from './rayChunks';

/** how far over its surface a page's lowest point may be and still rest on it (m) */
export const TOUCH_MOST = 0.008;
/** how far under its surface any point of a page may be (m): a hair, the surface's own bumps */
export const SUNK_MOST = 0.004;
/** how much the surface under a page may rise and fall across it (m): more, and it lies across a step or an edge */
export const SPAN_MOST = 0.01;
/** a ray starts this far over the page's top (m) */
const RAY_FROM = 0.5;

/** How a page lies on its surface: its lowest point's height over it, and its deepest point under it (m). */
export interface Rest {
  /** the least height of a point of the page over the surface under it (its lowest point's gap) */
  lowest: number;
  /** the most any point of the page is under the surface under it (0 when none is) */
  sunk: number;
  /** how much the surface under it rises and falls across it (m) */
  span: number;
  /** points with no surface under them at all */
  overNothing: number;
}

/** Whether `object` is a surface a page can lie on: a plain mesh shown, drawn solid, not the grass. */
function isSurface(object: THREE.Object3D): object is THREE.Mesh {
  const mesh = object as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return false;
  if (mesh.userData.grass || mesh.userData.tree) return false;
  const material = mesh.material as THREE.Material;
  if (Array.isArray(mesh.material) || material.transparent || !material.depthWrite) return false;
  return true;
}

/** Whether `object` and all it hangs from are shown. */
function shownAll(object: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** The surfaces under a page in `place`: its shown solid meshes, the page's own left out. */
export function surfacesOf(place: THREE.Object3D, page: THREE.Object3D): THREE.Mesh[] {
  const own = new Set<THREE.Object3D>();
  page.traverse((o) => own.add(o));
  const meshes: THREE.Mesh[] = [];
  place.traverse((o) => {
    if (!own.has(o) && isSurface(o) && shownAll(o)) meshes.push(o);
  });
  return rayChunks(meshes);
}

/** The points of a page that touch things: its paper, wax and ribbon (not its glow), in the world. */
function pagePoints(page: THREE.Object3D): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  page.updateWorldMatrix(true, true);
  page.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.name === 'parchment-glow') return;
    const at = mesh.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld));
  });
  return points;
}

/** How `page` lies on `surfaces`: each of its points dropped straight down onto them. */
export function restOf(page: THREE.Object3D, surfaces: THREE.Mesh[]): Rest {
  const points = pagePoints(page);
  const top = Math.max(...points.map((p) => p.y));
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const rest: Rest = { lowest: Infinity, sunk: 0, span: 0, overNothing: 0 };
  let under = { least: Infinity, most: -Infinity };
  for (const point of points) {
    ray.set(new THREE.Vector3(point.x, top + RAY_FROM, point.z), down);
    const hit = ray.intersectObjects(surfaces, false)[0];
    if (!hit) {
      rest.overNothing++;
      continue;
    }
    under = { least: Math.min(under.least, hit.point.y), most: Math.max(under.most, hit.point.y) };
    const gap = point.y - hit.point.y;
    rest.lowest = Math.min(rest.lowest, gap);
    rest.sunk = Math.max(rest.sunk, -gap);
  }
  rest.span = under.most - under.least;
  return rest;
}

/** What's wrong with how a page lies, in words (none when it rests). */
export function restProblems(id: string, rest: Rest): string[] {
  const problems: string[] = [];
  const mm = (m: number): string => `${(m * 1000).toFixed(1)} mm`;
  if (rest.overNothing > 0) problems.push(`quest: the ${id} page has ${rest.overNothing} points over nothing`);
  if (rest.lowest > TOUCH_MOST) problems.push(`quest: the ${id} page floats, its lowest point ${mm(rest.lowest)} up`);
  if (rest.span > SPAN_MOST) problems.push(`quest: the ${id} page lies across an edge, its surface rising ${mm(rest.span)}`);
  if (rest.sunk > SUNK_MOST) problems.push(`quest: the ${id} page is sunk ${mm(rest.sunk)} into what it lies on`);
  return problems;
}

/** A page's rest in a line: its lowest point over its surface and its deepest under it. */
export function restLine(rest: Rest): string {
  return `lowest ${(rest.lowest * 1000).toFixed(1)} mm over, deepest ${(rest.sunk * 1000).toFixed(1)} mm under, `
    + `its surface rising ${(rest.span * 1000).toFixed(1)} mm across it`;
}
