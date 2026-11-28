// The vines (the Barkhide Hulk's, the Rootmother's), for the fight's server: a vine's creep, hold and cut are its
// numbers (`grow`, `wither`, `length`) and its line, worked out where it's thrown (entities/throws.ts,
// entities/rootmother.ts); its mesh is placed and drawn alone. Here it's an empty mesh: a vine built was some 100k
// vertices, and the throws' pool keeps the last 16 (6.5 MB of a run's buffers with the Hulks about).
import { Geometry, Mesh, UnlitMaterial } from '../../../engine/api/index.ts';
import type * as Real from '../../../fx/vine';

export type { Vine } from '../../../fx/vine';

/** a vine's look, shared by every one: nothing draws it */
const UNDRAWN = new UnlitMaterial();

/** A vine of `length` m with nothing to draw. */
function undrawnVine(length: number, name: string): Real.Vine {
  const mesh = new Mesh(new Geometry(), UNDRAWN);
  mesh.name = name;
  return {
    mesh,
    grow: 0,
    wither: 0,
    length,
    update: () => undefined,
    dispose: () => mesh.removeFromParent(),
  };
}

export const groundVine: typeof Real.groundVine = (_x, _z, _dx, _dz, length) => undrawnVine(length, 'vine');
/** (a coil's length along its turns, as the real one's: `COIL_LENGTH`) */
export const coils: typeof Real.coils = () => undrawnVine(5, 'vine coils');
export const vineSamples: typeof Real.vineSamples = () => [];
