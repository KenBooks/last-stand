// `lab rustcheck`'s check of the light in the air (src/engine/air.ts, Bulwark's gpu/volume.rs): at noon in the
// village the level's grid of cells reaches the engine, and the air it lights changes the frame, well over what two
// frames alike differ by. The level hands its cells over by hand (`airCells` in data/quality.ts, the grade's
// `airCells`, the bridge's `Air`): a setting the engine never gets is a setting that does nothing.
import type { Lab } from './lab';
import { AIR_SWITCH as AIR } from './airSwitch';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import { QUALITY } from '../../../src/data/quality';
import { type Checked, blocksChanged, failed, passed, pictureIn } from './rustPixels';

/** the least share of the frame's blocks the air must change, and how many times two frames alike differ */
const AIR_LEAST = 0.05;
const OVER_NOISE = 4;
/** the frames the stand is given to settle after the air is switched, the eye's adaptation with it */
const SETTLE_FRAMES = 60;

/** How much of the frame the air changes now, and how much two frames alike differ. */
async function airChanges(lab: Lab, label: string): Promise<{ changed: number; noise: number }> {
  await lab.step(SETTLE_FRAMES);
  const one = await pictureIn(lab, undefined, `${label}, the air on`);
  await lab.step(2);
  const again = await pictureIn(lab, undefined, `${label}, the air on, again`);
  const on = AIR.on;
  AIR.on = 0;
  let none: ImageData;
  try {
    await lab.step(SETTLE_FRAMES);
    none = await pictureIn(lab, undefined, `${label}, the air off`);
  } finally {
    AIR.on = on;
    await lab.step(2);
  }
  return { changed: blocksChanged(one, none), noise: blocksChanged(one, again) };
}

/** Whether the air changes enough of the frame, over the noise. */
const seen = ({ changed, noise }: { changed: number; noise: number }): boolean =>
  changed >= AIR_LEAST && changed >= noise * OVER_NOISE;

/** The share in words. */
const share = (value: number): string => `${(value * 100).toFixed(1)}%`;

/**
 * At the level in use (one with air: High as the lab boots): the frame with the air and without it differ over a
 * good share of it. The canary: the level's cells planted as none, as a level that never handed them over, must
 * leave the frame as it is without the air.
 */
export async function airAsTheLevelAsks(lab: Lab): Promise<Checked> {
  const level = qualityLevel();
  // (none on a commit with no air: an A/B's main)
  const cells = QUALITY[level].airCells ?? 0;
  if (cells <= 0) return failed(`the level in use (${level}) has no light in the air to check`);
  const drawn = await airChanges(lab, 'the village at noon');
  QUALITY[level].airCells = 0;
  let planted: { changed: number; noise: number };
  try {
    useQuality(level);
    planted = await airChanges(lab, 'the village at noon, the canary');
  } finally {
    QUALITY[level].airCells = cells;
    useQuality(level);
    await lab.step(2);
  }
  const said = `the air (${cells} cells across, ${level}) changes ${share(drawn.changed)} of the village's frame at `
    + `noon (two frames alike differ in ${share(drawn.noise)}); the canary, the level's cells none: `
    + `${share(planted.changed)}`;
  if (!seen(drawn)) return failed(`the light in the air changes next to nothing: ${said}`);
  if (seen(planted)) return failed(`canary: the level's cells none, the air still changes the frame: ${said}`);
  return passed(said);
}
