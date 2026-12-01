// `lab camerawall`: over the shoulder by a battleground's outer wall (the crypt's walls and gates, the thicket's
// bushes, rocks and leaves), the camera stays on his side of it and shows him, as it does by the village's buildings
// (`villageCameraWall.ts`, whose spots this reads). From play, in the crypt at wave 50: the camera stood outside the
// wall, its back seen from beyond and him behind it; the boom kept off the village's walls alone ("lets not dissolve
// for outer walls in both biomes, makes no sense... lets move closer to player"). `canary` lets the boom stand behind
// the wall, as it did.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { boomStandsBehind } from '../../../src/core/renderer';
import type { BiomeId } from '../../../src/data/biomes';
import { noSpotsRead, readSpot, wallAlong, type Read } from './villageCameraWall';

/** What `lab camerawall` takes. */
export interface FightCameraOptions {
  biomes: BiomeId[];
  /** the angles round the ring he's walked out along */
  angles: number;
  canary: boolean;
}

/** how far out from the middle he's walked from (m): off the dais, on the arena's own floor */
const FROM_OUT = 10;
/** which way he's turned at the wall, from facing back in: his back to it, then along it */
const TURNS = [{ name: 'backed', by: 0 }, { name: 'along', by: Math.PI / 2 }];

/** The camera read by the wall in the biome shown, at `angles` ways round its ring. */
async function readRing(lab: Lab, biome: BiomeId, angles: number, pictures: boolean): Promise<Read> {
  const read = noSpotsRead();
  for (let way = 0; way < angles; way++) {
    // (half a step round: the gates stand at the quarters, an opening the way out passes through)
    const angle = ((way + 0.5) / angles) * Math.PI * 2;
    const from = { x: Math.sin(angle) * FROM_OUT, z: Math.cos(angle) * FROM_OUT };
    const at = wallAlong(from, angle, true);
    if (!at) continue;
    for (const turn of TURNS) {
      const label = `${biome}, way ${way}, ${turn.name}`;
      await readSpot(lab, read, at, angle + Math.PI + turn.by, label, pictures, undefined, true);
    }
  }
  return read;
}

/** The line a biome's spots read. */
function lineOf(biome: BiomeId, read: Read, behind: number): string {
  const { spots, cutting, headOut, headHidden, unsteady } = read;
  const steady = unsteady.length ? ` (${unsteady.slice(0, 4).join(', ')})` : '';
  const where = read.behindAt.length ? ` (behind it: ${read.behindAt.slice(0, 4).join('; ')})` : '';
  return `${biome}: by the wall at ${spots} spots, over the shoulder: the camera behind it ${behind}, `
    + `its near plane through him ${cutting}, his crown out of the frame ${headOut}, his head hidden ${headHidden}, `
    + `never settling ${unsteady.length}${steady}${where}`;
}

/** `lab camerawall`: the camera kept on his side of each battleground's outer wall. */
export async function fightCameraWall(lab: Lab, options: FightCameraOptions): Promise<Report> {
  const was = G.arena.biome;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Report['moments'] = [];
  let caught = 0;
  try {
    for (const biome of options.biomes) {
      if (G.arena.biome !== biome) G.arena.setBiome(biome);
      await lab.setup({ view: 'third' });
      boomStandsBehind(options.canary);
      const read = await readRing(lab, biome, options.angles, !options.canary);
      boomStandsBehind(false);
      if (read.spots < options.angles) {
        throw new Error(`lab: camerawall: ${biome}: only ${read.spots} spots by its wall`);
      }
      const line = lineOf(biome, read, read.behind);
      lines.push(line);
      moments.push(...read.moments);
      if (options.canary) {
        if (read.behind > 0) caught++;
        continue;
      }
      if (read.behind || read.cutting || read.headOut || read.headHidden || read.unsteady.length) problems.push(line);
    }
  } finally {
    boomStandsBehind(false);
    if (G.arena.biome !== was) G.arena.setBiome(was);
  }
  if (options.canary) {
    const all = caught === options.biomes.length;
    lines.push(`canary, the boom standing behind the wall: caught in ${caught} of ${options.biomes.length} biomes`);
    if (!all) problems.push('canary: the camera behind the wall went unseen');
  }
  return { text: lines.join('\n'), problems, moments };
}
