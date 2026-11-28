// The pixels the particles cover in a frame (tools/lab): each live particle of the game's two pools as the engine
// draws it, its disc seen from the frame's camera, every layer counted. That is the fill a phone's GPU pays for them,
// which a desktop's GPU times don't show. The engine adds it up on the GPU as it moves them (Bulwark's
// particles.wgsl, `particles_fill`) and reads it back a frame or two later: the pools hold no particle's place on
// the page since the engine moves them there (#973). Sized by the canvas's height while drawn into a scene of fewer
// pixels, #243's phone's particles were 3 times as wide as meant, 9 times the fill.
import { RUST } from '../../../src/engine/index';
import * as renderer from '../../../src/core/renderer';

/** The pixels the particles covered as of the frame or two before, every layer, and the scene's pixels. */
export function particleFill(): { fill: number; pixels: number } {
  const target = renderer.sceneTarget();
  // (an A/B's older side, its particles moved on the page, has no engine fill to read: 0)
  const handle = RUST.bridge?.handle as { particles_fill?: () => number } | undefined;
  const fill = handle?.particles_fill?.() ?? 0;
  return { fill, pixels: target.width * target.height };
}
