// The training yard's fence as a bound on skills (issue #1193): aimed casts aimed outside it are refused, and what
// flies across it fades within `YARD_FADE` past it and deals nothing out there. Only in the lobby's village; a run's
// biomes keep their own arena bound.
import { G } from '../state';
import { YARD_FADE, yardClearance } from '../data/village';

export { YARD_FADE, yardClearance };

/** The lab's canary holds the fence off: nothing contained, as before the fix. */
let yardHeldOff = false;
/** Hold the yard's fence off (`off`: nothing contained) for the lab's canary. */
export function holdYardOff(off: boolean): void {
  yardHeldOff = off;
}
/** Whether the fence binds skills now: the lobby's village standing where the player is. */
export function yardBinds(): boolean {
  return !yardHeldOff && G.mode === 'menu' && G.arena?.place === 'village';
}
/** Whether an aim at (x, z) is outside the yard and a placed cast there must be refused (red preview, no cast). */
export function yardAimBlocked(x: number, z: number): boolean {
  return yardBinds() && yardClearance(x, z) < 0;
}
/** How much of what flies stands inside the fence (1) to gone past it (0): fading within `YARD_FADE` past it. */
export function yardFadeAt(x: number, z: number): number {
  if (!yardBinds()) return 1;
  const clear = yardClearance(x, z);
  if (clear >= 0) return 1;
  if (clear <= -YARD_FADE) return 0;
  return (clear + YARD_FADE) / YARD_FADE;
}
/** Whether what happens at (x, z) deals damage there: nothing past the fence's fade band does. */
export function yardHarmAt(x: number, z: number): boolean {
  if (!yardBinds()) return true;
  return yardClearance(x, z) > -YARD_FADE;
}
