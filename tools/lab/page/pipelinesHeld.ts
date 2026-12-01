// `lab pipelines --canary`'s second plant: the boot's wait played over in the lobby. A box of a blending, side and
// depth no other material has together is drawn while the census reads the boot as on (`PIPELINES.booting`) and every
// pipeline asked for is held back (`PIPELINES.hold`, as a busy GPU would): its pipeline must read as waited for by the
// boot's frames (`PipelineAsked.heldTheBoot`), or the count of what held the boot is blind (it read 0 of 64 on a cold
// boot here, every pipeline compiled before the boot's last step looked).
import * as aside from '../../../src/engine/pipelinesAside';
import type { PipelineAsked } from '../../../src/engine/pipelinesAside';
import { G } from '../../../src/state';
import { AdditiveBlending, BackSide, Mesh, shapes, UnlitMaterial, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';

/** the frames the box is drawn for while the boot is played over */
const HELD_FRAMES = 3;

/** The census's entries, where the tree keeps one. */
const census = (): PipelineAsked[] => (aside as { PIPELINES_ASKED?: PipelineAsked[] }).PIPELINES_ASKED ?? [];

/** The box before the hero that asks for a pipeline of its own. */
function plantedBox(): Mesh {
  const material = new UnlitMaterial({ color: 0xff00ff, blending: AdditiveBlending, side: BackSide, depthWrite: true });
  const box = new Mesh(shapes.box(0.5, 0.5, 0.5), material);
  const way = new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing));
  box.position.copy(G.player.pos).addScaledVector(way, 2).setY(0.5);
  return box;
}

/** The plant drawn with the boot played over: a problem unless what it asked for reads as having held the boot. */
export async function heldTheBootCanary(lab: Lab): Promise<{ line: string; problem: string | null }> {
  const pipelines = aside.PIPELINES as { booting: boolean; hold: boolean };
  const releaseHeld = (aside as { releaseHeld?: () => void }).releaseHeld;
  const from = census().length;
  const box = plantedBox();
  const wasBooting = pipelines.booting;
  G.scene.add(box);
  pipelines.booting = true;
  pipelines.hold = true;
  lab.drawing = true;
  try {
    await lab.step(HELD_FRAMES);
  } finally {
    lab.drawing = false;
    pipelines.booting = wasBooting;
    releaseHeld?.();
    G.scene.remove(box);
    box.geometry.dispose();
    (box.material as UnlitMaterial).dispose();
  }
  const planted = census().slice(from);
  const held = planted.filter((pipeline) => (pipeline as { heldTheBoot?: boolean }).heldTheBoot).length;
  const line = `the canary: a box drawn held back with the boot played over, ${planted.length} pipelines asked, `
    + `${held} read as waited for by the boot's frames`;
  if (!planted.length) return { line, problem: 'the canary\'s box asked for no pipeline' };
  return { line, problem: held ? null : 'the canary missed: its held pipeline never read as waited for' };
}
