// A harness's: the scene's meshes drawn by the batches whose pipeline a frame's draw met first (Bulwark's
// `asked_in_draw`: each batch's pipeline place, material and mesh). The engine asks for a pipeline inside its own
// draw, where no stack names the game's mesh; one met there wasn't handed over as its thing was built, and the frame
// waits for it (`lab pipelines`: drawn in the lobby and first asked for in the boot's last step).
import type { Mesh, Node } from './api/index.ts';
import type { Core } from './core';
import { lookOf } from './custom';
import type { Geometries } from './geometry';
import type { AnyMaterial, Materials } from './materials';

/** A mesh drawn by a batch whose pipeline a frame's draw met first, and that pipeline's place. */
export interface AskedInDraw { place: number; mesh: Mesh }

/** `scene`'s meshes whose material and geometry are those of a batch the engine noted (`asked_in_draw`). Asks the
 *  bridge for each mesh's ids, which hands over any it hasn't met: a harness's, after the frames it reads. */
export function meshesAskedInDraw(core: Core, materials: Materials, geometries: Geometries, scene: Node): AskedInDraw[] {
  const asked = core.engine.asked_in_draw();
  const places = new Map<string, number>();
  for (let at = 0; at + 2 < asked.length; at += 3) places.set(`${asked[at + 1]}:${asked[at + 2]}`, asked[at]);
  const found: AskedInDraw[] = [];
  if (!places.size) return found;
  scene.traverse((node: Node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!material) continue;
      const geometry = geometries.geometryId(mesh.geometry, lookOf(material)?.position);
      const place = places.get(`${materials.materialId(material as AnyMaterial)}:${geometry}`);
      if (place !== undefined) found.push({ place, mesh });
    }
  });
  core.freshViews();
  return found;
}
