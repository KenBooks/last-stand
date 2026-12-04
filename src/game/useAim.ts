// What E is aimed at among the things in the hero's reach, a village object and a partner (from the owner's review of
// #1127: "Direction of looking or mouse pointer, depending on which view. In top down, mouse pointer wins. In 3rd or
// 1st person - either the direction of looking, or mouse again, if ALT is held"). From above, the mouse pointer; in the
// close views the crosshair (the view's middle), or the cursor Alt holds over the world; on touch, with no pointer, the
// way the hero faces. Each thing is an upright column round it, scored the same way whatever it is: a column the
// aim's ray enters scores the way along the ray to it (m, under `MISSED`), one it misses `MISSED` and how far its
// middle stands from the aim's point on the screen (px), on touch `MISSED` and the turn from the hero's facing to it
// (rad, as `TURN_PX` px). Lower is aimed at more.
import { G } from '../state';
import { cylinder, input } from '../core/input';
import { viewMode } from '../core/renderer';
import { Raycaster, Vec2 } from '../engine/api/index.ts';
import { altCursorAt } from '../ui/altCursor';
import { project } from '../ui/floaters';

/** An upright column round a thing E could use: its middle across the floor, its foot and top, its radius (m). */
export interface Upright { x: number; z: number; y0: number; y1: number; rad: number }

/** where a score of a column the aim misses begins: past any way along a ray to one it meets */
export const MISSED = 1000;
/** a radian of turn from the hero's facing on touch, as px from the aim's point */
const TURN_PX = 200;
/** a column behind the camera: past any on the screen */
const BEHIND = MISSED * 10;

/** The aim's point on the screen (client px): the pointer from above, the cursor Alt holds, the crosshair; null on
 *  touch, where E follows the hero's facing. */
export function aimPoint(): { x: number; y: number } | null {
  if (input.touchMode) return null;
  if (viewMode() === 'top') return { x: input.mouse.x, y: input.mouse.y };
  return altCursorAt() ?? { x: innerWidth / 2, y: innerHeight / 2 };
}

const ray = new Raycaster(), ndc = new Vec2();

/** How much the aim is on column `u` now: lower is more (the module's header). */
export function aimScore(u: Upright): number {
  const at = aimPoint();
  if (!at) return MISSED + facingTurn(u) * TURN_PX;
  ndc.set((at.x / innerWidth) * 2 - 1, -(at.y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, G.camera);
  const r = ray.ray;
  // (a column the eye stands in is passed by, as the village's picks pass it: every ray met it at no distance)
  const inside = r.origin.y < u.y1 && Math.hypot(r.origin.x - u.x, r.origin.z - u.z) < u.rad;
  const t = inside ? Infinity : cylinder(r, u.x, u.z, u.rad, u.y0, u.y1);
  if (t < MISSED) return t;
  const shown = project(u.x, (u.y0 + u.y1) / 2, u.z);
  if (shown.behind) return BEHIND;
  return MISSED + Math.hypot(shown.x - at.x, shown.y - at.y);
}

/** How far the hero would turn from his facing to face column `u` (rad, 0 to pi). */
function facingTurn(u: Upright): number {
  const p = G.player;
  const toward = Math.atan2(u.x - p.pos.x, u.z - p.pos.z);
  const turn = Math.abs(toward - p.facing) % (Math.PI * 2);
  return turn > Math.PI ? Math.PI * 2 - turn : turn;
}

/** how much better a score must be to take E from what has it (m along a ray met, px or a turn's px missed), so two
 *  things side by side never trade E frame by frame as the hero or the pointer moves a little */
const STICK = { met: 0.25, missed: 24 } as const;

let loose = false;
/** E traded at any better aim, the margin gone (`lab coop --scenarios inspect`'s canary of its steadiness). */
export function holdLooseAim(on: boolean): void { loose = on; }

/** Whether `challenger` takes E from what holds it, scored `holder` (both by `aimScore`). */
export function aimTakes(challenger: number, holder: number): boolean {
  if (loose) return challenger < holder;
  const both = challenger < MISSED && holder < MISSED ? STICK.met : STICK.missed;
  return challenger < holder - both;
}
