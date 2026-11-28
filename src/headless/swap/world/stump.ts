// The forest's stumps, for the fight with nothing drawn: sculpted by the game's own sculpt, each kept as its corners'
// places alone, which the forest measures its girth and height from (`stumpPool` in world/forest.ts: a stump's circle
// and its top). Its normals and uvs, drawn alone, were 3 of the 5 MB the eight sculpts kept in every room.
import { Attribute, Geometry, circle, normals } from '../../../engine/api/index.ts';
import * as Real from '../../../world/stump';

export type { PackedStump } from '../../../world/stump';

export const POOL: typeof Real.POOL = Real.POOL;
export const sculptStump: typeof Real.sculptStump = Real.sculptStump;
/** no worker: the server sculpts as it builds */
export const preloadStump: typeof Real.preloadStump = () => undefined;
export const stumpPreloaded: typeof Real.stumpPreloaded = () => Promise.resolve();

/** A sculpt's corners as a geometry of their places alone. */
function placesOf(stump: Real.PackedStump): Geometry {
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(stump.positions, 3));
  return geometry;
}

export const buildStumpGeos: typeof Real.buildStumpGeos = () =>
  Array.from({ length: POOL }, (_, k) => placesOf(sculptStump(k)));
