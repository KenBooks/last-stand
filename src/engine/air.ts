// The light in the air (Bulwark's `set_air`, gpu/volume.rs): a grid of cells on the view, each lit by the sun
// where its shadow map says it reaches and by the lights the engine knows (the light cache's still lamps, the
// ground's grid of point lights), summed from the eye outward and laid over the frame of light before the grade.
// The sun through the trees and between the houses stands in the air as shafts, a lamp's light as a glow in the
// mist round it. The quality level says the grid's cells across (`airCells` in data/quality.ts: none at Very low,
// whose scene is drawn straight onto the screen; Advanced graphics' Volumetric light On gives it a frame of light).
//
// The air lies low: thickest on the ground and halving every `halves` m up, so the camera over the hero looks down
// through thin air and sees what lies on the ground's own layer of it. It takes from what's behind it as much as
// it scatters (`kept` 0: the share of its thickness that scatters light without taking any), so it veils the
// distance without lifting the frame: the frame's mean light within x0.94 to x1.08 of the frame without it. The
// first look kept 0.6 and only added light, x1.78 in the crypt and x1.68 in the village by day (from play: "too
// bright, it made all scenes brighter"); the crypt's moon lights its air at `crypt`'s share of the sun's.
import type { Core } from './core';
import type { PlaceId } from '../data/biomes';
import { tunable } from '../core/tuning';

/** the engine's numbers for the air (`AIR_FLOATS` in Bulwark's gpu/volume.rs) and where each goes */
const FLOATS = 18;
const AT = {
  on: 0, thick: 1, halves: 2, ground: 3, far: 4, forward: 5, sun: 6, lamps: 7, ambient: 8, kept: 11, cells: 12,
  away: 13, near: 14, occlusion: 16, radius: 17,
};

/** The air's look, a dev build's to tune live (`--tune air.thick=0.05`): `on` 0 leaves it out. */
export const AIR = tunable('air', {
  on: 1,
  /** its share of light taken and sent on a metre, on the ground */
  thick: 0.01,
  /** how far up it halves (m) */
  halves: 2.5,
  /** how far off the grid reaches (m): past the top-down view's ground */
  far: 70,
  /** how much it throws the sun's light forward (Henyey and Greenstein's g: 0 all ways alike) */
  forward: 0.45,
  /** how much of the sun's light it sends on, and of the lamps' */
  sun: 0.7,
  lamps: 0.2,
  /** the crypt's share of that sun: lit dimly by its moon, its dark is lifted by thin air the forest's day hides */
  crypt: 0.3,
  /** the share of its thickness that sends light on without taking any of what's behind it */
  kept: 0,
  /** the nearest the grid begins (m) */
  near: 0.5,
  /** Contact shade in the WebGPU volume pass on the village green and the battlegrounds. */
  occlusion: 0.85,
  radius: 0.58,
});

/** What the engine was last told: the air's cells across, none where it's off (a harness reads it). */
export const AIR_TOLD = { cells: 0 };

export class Air {
  private readonly numbers = new Float32Array(FLOATS);
  /** the numbers last told, compared to tell the engine only of a change */
  private readonly told = new Float32Array(FLOATS).fill(-1);

  constructor(private readonly core: Core) {}

  /** The air for this frame in `place`: `cells` across (the level's: 0 none), none for a scene apart (a guide's
   *  portrait). */
  tell(cells: number, apart: boolean, place: PlaceId, contacts: boolean, daylight: number): void {
    const numbers = this.numbers;
    const on = cells > 0 && !apart && AIR.on > 0;
    numbers[AT.on] = on ? 1 : 0;
    // Thin the outdoor village mist as the sun rises. Keep shafts through the canopy.
    numbers[AT.thick] = AIR.thick * (1 - 0.48 * daylight);
    numbers[AT.halves] = AIR.halves;
    numbers[AT.ground] = 0;
    numbers[AT.far] = AIR.far;
    numbers[AT.forward] = AIR.forward;
    numbers[AT.sun] = AIR.sun * (place === 'crypt' ? AIR.crypt : 1);
    numbers[AT.lamps] = AIR.lamps;
    numbers[AT.kept] = AIR.kept;
    numbers[AT.cells] = cells;
    numbers[AT.near] = AIR.near;
    numbers[AT.occlusion] = on && contacts ? AIR.occlusion : 0;
    numbers[AT.radius] = AIR.radius;
    AIR_TOLD.cells = on ? cells : 0;
    if (numbers.every((value, at) => value === this.told[at])) return;
    this.told.set(numbers);
    this.core.engine.set_air(numbers);
  }
}
