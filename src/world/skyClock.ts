// The village has one shadow-casting light. Each body rises in the east and sets in the west.
// They exchange that light at the horizon, where neither casts a shadow.
import { DAY } from '../data/village';
import { Vec3 } from '../engine/api/index.ts';

const DAY_HOURS = DAY.dusk - DAY.dawn;
const NIGHT_HOURS = 24 - DAY_HOURS;
const SUN_HIGH = 1.05, MOON_HIGH = 0.85; // radians above the horizon
/** Distance from the centre of the village to the directional light's camera (m). */
export const SKY_LIGHT_FAR = 42;

/** Signed height of the sun. The sky colour, fog, lamps and exposure follow it through both twilights. */
export function sunHeight(hour: number): number {
  const share = (hour - DAY.dawn) / DAY_HOURS;
  return Math.sin(share * Math.PI) * Math.sin(SUN_HIGH);
}

/** Direction to the visible body. Only the shadow camera samples the arc at discrete times. */
export function skyLightDir(hour: number, out: Vec3, shadowSize = 0): Vec3 {
  const sun = hour >= DAY.dawn && hour < DAY.dusk;
  const span = sun ? DAY_HOURS : NIGHT_HOURS;
  let elapsed = sun ? hour - DAY.dawn : (hour - DAY.dusk + 24) % 24;
  if (shadowSize) {
    // Bulwark keeps the static casters while the shadow view is identical. At the edge of the
    // 68 m box the arc moves ~0.0001 rad/s, so 2048 / map width seconds moves about 0.1 texel.
    // Sample within this arc so rounding never picks the opposite horizon early.
    const samples = shadowSize * 3600 / 2048;
    elapsed = Math.min(span, Math.round(elapsed * samples) / samples);
  }
  const round = elapsed / span * Math.PI;
  const height = Math.sin(round) * (sun ? SUN_HIGH : MOON_HIGH);
  return out.set(Math.cos(round) * Math.cos(height), Math.sin(height), Math.sin(round) * Math.cos(height) * 0.75 + 0.25).normalize();
}
