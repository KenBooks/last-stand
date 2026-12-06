// What Very low draws at a quarter of the screen's pixels besides the particles: the effects (a skill's glows,
// rings and bursts), each blended over the screen once over or more where it's cast. A phone's GPU pays a blended
// pixel per layer, whatever its triangles: the S25's fight in the crypt paid 2.75 ms for the effects' looks and
// 1.6 for the engine's own blended shader while it stood still (42XE-0770), and a cast covers more. Drawn into
// Bulwark's pass at a quarter of the pixels with the particles and laid onto the screen once (`set_effects_quarter`,
// docs/agents/tiled-gpu.md).
import type { Material } from './api/index.ts';
import { lookOf } from './custom';
import { BARE, TUNE } from './globals';

/** Whether `material` is an effect's: a glow the game dims near the eye (`nearGlow`, core/materials.ts), or a look
 *  of the effects' module (`RustShader.group`). */
export function isEffect(material: Material): boolean {
  return !!material.userData.nearGlow || lookOf(material)?.shader.group === 'effects';
}

/** Whether `material`'s draws are marked to be drawn at a quarter of the pixels now: an effect's, at the barest
 *  level (the frame of light's levels draw it whole, as they did), while `rust.effectsQuarter` says. */
export const quarteredNow = (material: Material): boolean =>
  TUNE.effectsQuarter > 0 && BARE.level && isEffect(material);
