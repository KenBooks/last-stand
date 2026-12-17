// An effect's glow, dimmed with its distance from the camera (`nearGlow`), and the additive material effects draw
// in: apart from the material kit (materials.ts), which reads the page's preferences, so a room's builder in a
// worker may make them (#1506).
import { AdditiveBlending, Color, type ColorRepresentation, DoubleSide, type Material, UnlitMaterial }
  from '../engine/api/index.ts';

/**
 * Makes an effect material dim with distance, see NEAR_GLOW (a look material's own look reads it: `fx_near` in
 * engine/effects.ts). Only for effects: the world's own glows keep their look.
 */
export function nearGlow<T extends Material>(m: T): T {
  // (a marker the engine dims it by, `NEAR_GLOW`: engine/materials.ts)
  m.userData.nearGlow = true;
  return m;
}

// Additive, unlit HDR material for VFX meshes (dimming with distance, see nearGlow).
export function additive(color: ColorRepresentation, intensity = 2, opacity = 1): UnlitMaterial {
  return nearGlow(new UnlitMaterial({
    color: new Color(color).multiplyScalar(intensity),
    transparent: true, opacity, blending: AdditiveBlending,
    depthWrite: false, side: DoubleSide, toneMapped: true,
  }));
}
