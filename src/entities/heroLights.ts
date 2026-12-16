// Shared lights kept across hero switches and their near-field falloff.
import { Maths, PointLight, type Vec3 } from '../engine/api/index.ts';
import { CAMPFIRE } from '../data/village';
import type { Arena } from '../world/arena';

/** the local hero's lights (`heroLights`) */
let lightsKept: { staff: PointLight; hand: PointLight } | null = null;

/**
 * The local hero's lights, the cast point's and the free hand's, made once and kept from hero to hero (each takes
 * them on and sets their colours): WebGPU keys every lit pipeline by the lights it's lit by, each by its id, so lights
 * made with each hero had every lit pipeline made again at a class switch, and the warm-up's compiles before the hero
 * was built (with a light standing in for his) went unused. The warm-up compiles the biome with them in.
 */
export function heroLights(): { staff: PointLight; hand: PointLight } {
  lightsKept ??= {
    staff: new PointLight(0xffffff, 0, 6, 2 + HELD_SOFT),
    hand: new PointLight(0xffffff, 0, 3.5, 2 + HELD_SOFT),
  };
  return lightsKept;
}

/** how soft the hero's own lights are close to (m squared, added to the square of the distance, as `LAMP_SOFT` is a
 *  lamp's; carried in their decay past 2, so nothing compiles): by the square alone, the mage's staff a hand's breadth
 *  from a cottage's plaster burned a white disc on it, "too bright, right?" */
export const HELD_SOFT = 0.15;

/** Extra softness in square metres where firelight and the staff overlap. Without it the mage's
 *  brow and the crystal mount cross the highlight limit together at night (village heroBesideFire).
 *  Leave the crystal's emissive pulse, range and the fire lighting the ground alone. */
const STAFF_SOFT = 0.37;
const FIRE_SPILL = { inner: 2, outer: 6, soft: 0.45 };

export function staffSoftness(at: Vec3, arena: Pick<Arena, 'place' | 'room' | 'villageDaylight'>): number {
  if (arena.place !== 'village' || arena.room) return STAFF_SOFT;
  const distance = Math.hypot(at.x - CAMPFIRE[0], at.z - CAMPFIRE[1]);
  const overlap = 1 - Maths.smoothstep(distance, FIRE_SPILL.inner, FIRE_SPILL.outer);
  return STAFF_SOFT + FIRE_SPILL.soft * overlap * (1 - arena.villageDaylight);
}
