// What bears lettering in the world: a sign's painted face, a bottle's label, an open book's page, a map. A scene
// drawn at a share of the screen's pixels (a Resolution under 100%, Auto's budget, a phone's dense screen) holds a
// far sign's letters in a few of its pixels each, and no laying onto the screen brings their strokes back. So a
// material marked here is drawn again by the engine at the screen's own pixels, over the laid frame, wherever it's
// what shows (Bulwark's gpu/sharp.rs; `TUNE.sharpDrawn`, `docs/agents/upscale.md`). Mark the material the lettering
// is painted on, never a wall or a floor that shares it: every pixel of a marked mesh is shaded twice.
import type { Material } from '../engine/api/index.ts';

/** `material` marked as bearing lettering: drawn at the screen's pixels whatever the scene's. Only what's opaque is
 *  drawn again; a blended label stays as the laid frame has it. */
export function lettered<M extends Material>(material: M): M {
  material.userData.lettered = true;
  return material;
}

/** Whether `material` is marked as bearing lettering. */
export function isLettered(material: { userData?: Record<string, unknown> }): boolean {
  return material.userData?.lettered === true;
}
