// The light in the air (Bulwark's `set_air`, gpu/volume.rs): a grid of cells on the view, each lit by the sun
// where its shadow map says it reaches and by the lights the engine knows (the light cache's still lamps, the
// ground's grid of point lights), summed from the eye outward and laid over the frame of light before the grade.
// The sun through the trees and between the houses stands in the air as shafts, a lamp's light as a glow in the
// mist round it. The quality level says the grid's cells across (`airCells` in data/quality.ts: none at Very low,
// whose scene is drawn straight onto the screen with no frame of light to lay it over).
//
// The air lies low: thickest on the ground and halving every `halves` m up, so the camera over the hero looks down
// through thin air and sees what lies on the ground's own layer of it. It takes little of what's behind it
// (`kept`: the share of its thickness that scatters light without taking any), so it brightens where it's lit
// and leaves the rest of the frame near what it was, as the levels without it show it (from the owner: no level
// brighter or darker than High).
import type { Core } from './core';
import { tunable } from '../core/tuning';

/** the engine's numbers for the air (`AIR_FLOATS` in Bulwark's gpu/volume.rs) and where each goes */
const FLOATS = 16;
const AT = {
  on: 0, thick: 1, halves: 2, ground: 3, far: 4, forward: 5, sun: 6, lamps: 7, ambient: 8, kept: 11, cells: 12,
  away: 13, near: 14,
};

/** The air's look, a dev build's to tune live (`--tune air.thick=0.05`): `on` 0 leaves it out. */
export const AIR = tunable('air', {
  on: 1,
  /** its share of light taken and sent on a metre, on the ground */
  thick: 0.025,
  /** how far up it halves (m) */
  halves: 2.5,
  /** how far off the grid reaches (m): past the top-down view's ground */
  far: 70,
  /** how much it throws the sun's light forward (Henyey and Greenstein's g: 0 all ways alike) */
  forward: 0.45,
  /** how much of the sun's light it sends on, and of the lamps' */
  sun: 1,
  lamps: 0.2,
  /** the share of its thickness that sends light on without taking any of what's behind it */
  kept: 0.6,
  /** the nearest the grid begins (m) */
  near: 0.5,
});

export class Air {
  private readonly numbers = new Float32Array(FLOATS);
  /** the numbers last told, compared to tell the engine only of a change */
  private readonly told = new Float32Array(FLOATS).fill(-1);

  constructor(private readonly core: Core) {}

  /** The air for this frame: `cells` across (the level's: 0 none), none for a scene apart (a guide's portrait). */
  tell(cells: number, apart: boolean): void {
    const numbers = this.numbers;
    const on = cells > 0 && !apart && AIR.on > 0;
    numbers[AT.on] = on ? 1 : 0;
    numbers[AT.thick] = AIR.thick;
    numbers[AT.halves] = AIR.halves;
    numbers[AT.ground] = 0;
    numbers[AT.far] = AIR.far;
    numbers[AT.forward] = AIR.forward;
    numbers[AT.sun] = AIR.sun;
    numbers[AT.lamps] = AIR.lamps;
    numbers[AT.kept] = AIR.kept;
    numbers[AT.cells] = cells;
    numbers[AT.near] = AIR.near;
    if (numbers.every((value, at) => value === this.told[at])) return;
    this.told.set(numbers);
    this.core.engine.set_air(numbers);
  }
}
