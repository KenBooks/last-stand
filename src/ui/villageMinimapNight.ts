// The village's minimap by night (from the owner: "minimap needs to account for time of day and show night version
// of it too... with street lights etc"): the plan dimmed to a moonlit blue, then the light of the street lamps, the
// hall's torches, the campfire and the cottages' windows laid over it warm, as each lights the village at night. The
// plan is kept by day and by night, each a picture of its own (villageMinimap.ts), the night's laid over the day's by
// how far into the night the hour is, in steps: the map is painted again as a step goes by, never each frame.
import { CAMPFIRE, COTTAGES } from '../data/village';
import { COTTAGE } from '../world/villagePlan';
import { G } from '../state';

/** how finely the night's share is followed: the map is painted again once a step goes by (an evening's light
 *  fades over minutes, so a step comes every few seconds at most) */
const NIGHT_STEPS = 16;
/** the moonlit night the plan is dimmed to: each colour multiplied by this (its blue kept most, as the game's night
 *  is a bright moonlit one) */
const MOONLIT = 'rgb(86,98,146)';
/** the lights laid over the night's plan: each one's warm colour, how far its pool reaches (m) and how bright its
 *  middle is (0 to 1), and the flame's own spot (m) */
const LIGHTS = {
  lamp: { colour: [255, 184, 112], reach: 4.6, strength: 0.62, flame: 0.28 },
  torch: { colour: [255, 160, 84], reach: 2.4, strength: 0.5, flame: 0.18 },
  fire: { colour: [255, 140, 60], reach: 5.2, strength: 0.7, flame: 0 },
  window: { colour: [255, 196, 120], reach: 1.7, strength: 0.42, flame: 0 },
} as const;
/** how far out a cottage's windows' light is laid, from its walls' middle (m past its eave), and how far apart along
 *  its wall (a share of the wall's length either side of its middle) */
const WINDOWS = { out: 0.5, along: 0.26 };

/** One kind of light the night's plan shows. */
type Light = (typeof LIGHTS)[keyof typeof LIGHTS];

/** How far into the night the village's hour is, in the minimap's steps: 0 by day, 1 by night. */
export function minimapNight(): number {
  const night = G.arena?.village?.night ?? 0;
  return Math.round(night * NIGHT_STEPS) / NIGHT_STEPS;
}

/** What the night's plan is drawn with, to tell when it's out of date: the lamps the village has been built with. */
export function nightLightsKey(): string {
  const village = G.arena?.village;
  return village ? `${village.lanterns.length}|${village.hallTorches.length}` : 'none';
}

/** The plan drawn on `c` dimmed to the night's, over `cover` m round its middle at `s` px a metre. */
export function dimForNight(c: CanvasRenderingContext2D, s: number, cover: number): void {
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = MOONLIT;
  c.fillRect(-cover * s, -cover * s, cover * 2 * s, cover * 2 * s);
  c.restore();
}

/** A light's pool at (x, z), added onto what's under it, its flame a bright spot in its middle. */
function pool(c: CanvasRenderingContext2D, s: number, x: number, z: number, light: Light): void {
  const [r, g, b] = light.colour;
  const reach = Math.max(2, light.reach * s);
  const glow = c.createRadialGradient(x * s, z * s, 0, x * s, z * s, reach);
  glow.addColorStop(0, `rgba(${r},${g},${b},${light.strength})`);
  glow.addColorStop(0.35, `rgba(${r},${g},${b},${light.strength * 0.45})`);
  glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = glow;
  c.fillRect(x * s - reach, z * s - reach, reach * 2, reach * 2);
  if (light.flame <= 0) return;
  c.fillStyle = 'rgba(255,236,196,.95)';
  c.beginPath();
  c.arc(x * s, z * s, Math.max(0.8, light.flame * s), 0, Math.PI * 2);
  c.fill();
}

/** Where a cottage's windows' light falls: before its front wall and behind its back one, two along each. */
function windowsOf(cottage: (typeof COTTAGES)[number]): [number, number][] {
  const size = cottage.size;
  const out = (COTTAGE.d / 2 + COTTAGE.eave + WINDOWS.out) * size;
  const along = COTTAGE.w * WINDOWS.along * size;
  const sin = Math.sin(cottage.facing), cos = Math.cos(cottage.facing);
  const spots: [number, number][] = [];
  for (const side of [-1, 1]) {
    for (const across of [-1, 1]) {
      // (the cottage's own x along its front, its z out of it: turned by its facing)
      const localX = across * along, localZ = side * out;
      spots.push([cottage.x + localX * cos + localZ * sin, cottage.z - localX * sin + localZ * cos]);
    }
  }
  return spots;
}

/** The night's lights over the plan on `c`, `s` px a metre: the street lamps, the hall's torches (its roof isn't
 *  drawn, `villageMinimapHall.ts`), the campfire and the cottages' windows, each added onto the plan. */
export function lightTheNight(c: CanvasRenderingContext2D, s: number): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const cottage of COTTAGES) {
    for (const [x, z] of windowsOf(cottage)) pool(c, s, x, z, LIGHTS.window);
  }
  pool(c, s, CAMPFIRE[0], CAMPFIRE[1], LIGHTS.fire);
  const village = G.arena?.village;
  for (const torch of village?.hallTorches ?? []) pool(c, s, torch.x, torch.z, LIGHTS.torch);
  for (const lamp of village?.lanterns ?? []) pool(c, s, lamp.x, lamp.z, LIGHTS.lamp);
  c.restore();
}
