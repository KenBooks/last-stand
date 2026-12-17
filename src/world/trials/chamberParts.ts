// What the chamber's waking moves (chamberWake.ts), found by name in its built room: the Wardens and the towers
// raised, the fall and the seam faded in, the roof's cleft opened. Marked as the room is built, kept out of its merge
// (`markWake`, before `mergeRoom`, where its builder runs: a worker's, #1506), and found again where it moves them
// (`wakeParts`, on the page). It names nothing of the page.
import type { Material, Mesh, Node, UnlitMaterial } from '../../engine/api/index.ts';
import { DROP } from './shape';

/** how far under the water the Wardens' heads and the towers' tops are sunk asleep (m: the water is opaque, and
 *  sunk under the floor alone a Warden 34 m tall still stood across the drop) */
const SUNK = { statues: 2, towers: 2 };

/** What the room's waking moves, as found in it once it's built. */
export interface WakeParts {
  /** each part raised from asleep to its place: its node and how far it's sunk asleep (m) */
  risers: { node: Node; sunk: number; kind: 'statues' | 'towers' }[];
  /** each part faded in: its material and its opacity awake, and which share fades it */
  faders: { material: Material; full: number; kind: 'fall' | 'seam' }[];
  /** the roof's cleft (opened by its scale) */
  crack: Node | null;
}

/** The meshes under `group` whose names start with one of `names`. */
function named(group: Node, names: readonly string[]): Mesh[] {
  const found: Mesh[] = [];
  group.traverse((o) => { if ((o as Mesh).isMesh && names.some((n) => o.name.startsWith(n))) found.push(o as Mesh); });
  return found;
}

/** How far `mesh`'s top stands over `y` (m), as built. */
function topOver(mesh: Mesh, y: number): number {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.max.y + mesh.position.y - y;
}

/** The chamber's waking parts found in its room `group` as built. */
export function wakeParts(group: Node): WakeParts {
  const risers: WakeParts['risers'] = [];
  // Every inlay and both eyes must travel exactly as far as their statue.
  for (const side of [0, 1]) {
    const pieces = named(group, [`warden ${side}`]);
    const sunk = Math.max(0, ...pieces.map((mesh) => topOver(mesh, -DROP))) + SUNK.statues;
    for (const node of pieces) risers.push({ node, sunk, kind: 'statues' });
  }
  // Their tops differ by metres. Move both batches by the same distance to keep every shaft rooted.
  const towers = named(group, ['towers', 'tower crystals']);
  const sunk = Math.max(0, ...towers.map((mesh) => topOver(mesh, -DROP))) + SUNK.towers;
  for (const mesh of towers) risers.push({ node: mesh, sunk, kind: 'towers' });
  const faders: WakeParts['faders'] = [];
  for (const mesh of [...named(group, ['fall ']), ...named(group, ['crystal seam'])]) {
    const material = mesh.material as UnlitMaterial;
    faders.push({ material, full: material.opacity, kind: mesh.name.startsWith('fall') ? 'fall' : 'seam' });
  }
  const crack = group.getObjectByName('light crack') ?? null;
  return { risers, faders, crack };
}

/** The chamber's waking parts in its built room `group` kept out of its merge, each riser's height as built kept
 *  (`restY`); call before the merge. */
export function markWake(group: Node): void {
  const { risers, crack } = wakeParts(group);
  for (const part of [...risers.map((r) => r.node), ...named(group, ['fall ', 'crystal seam']), crack]) {
    if (part) part.userData.moving = part.userData.noMerge = true;
  }
  for (const riser of risers) riser.node.userData.restY = riser.node.position.y;
}
