// The pixels the particles cover in a frame (tools/lab): each live particle of the game's two pools as the engine
// draws it, the part of its disc on the screen seen from the frame's camera, every layer counted. That is the fill
// a phone's GPU pays for them, which a desktop's GPU times don't show. The engine adds it up on the GPU as it moves
// them (Bulwark's particles.wgsl, `particles_fill`) and reads it back a frame or two later: the pools hold no
// particle's place on the page since the engine moves them there (#973). Past the engine's fill budget a share of
// them is drawn (`particles_kept`), and the fill had every one been drawn is said beside it. Sized by the canvas's
// height while drawn into a scene of fewer pixels, #243's phone's particles were 3 times as wide as meant, 9 times
// the fill.
import { RUST } from '../../../src/engine/index';
import * as renderer from '../../../src/core/renderer';

/** The engine's calls this reads, where its build has them (an A/B's older side has none of them: 0). */
interface Fills {
  particles_fill?: () => number;
  particles_whole_fill?: () => number;
  particles_kept?: () => number;
}

/** What the particles covered as of the frame or two before. */
export interface ParticleFill {
  /** the pixels the particles drawn covered, every layer */
  fill: number;
  /** the pixels they'd have covered had every one been drawn (the budget let none go: the same) */
  whole: number;
  /** the share of them drawn to fit the budget (1: all) */
  kept: number;
  /** the scene's pixels */
  pixels: number;
}

/** The pixels the particles covered as of the frame or two before, every layer, and the scene's pixels. */
export function particleFill(): ParticleFill {
  const target = renderer.sceneTarget();
  const engine = RUST.bridge?.handle as Fills | undefined;
  const fill = engine?.particles_fill?.() ?? 0;
  return {
    fill,
    whole: engine?.particles_whole_fill?.() ?? fill,
    kept: engine?.particles_kept?.() ?? 1,
    pixels: target.width * target.height,
  };
}
