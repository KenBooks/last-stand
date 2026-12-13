// The Brass Hourglass, shared by the War Table and Odo's curios.
import type { Node } from '../../engine/api/index.ts';
import { fineMats, line, part, ring, turned } from '../decorKit';
import type { Mats } from '../rooms';

const FOOT = 0.03, GAP = 0.19;

export function model(g: Node, _M: Mats): void {
  const F = fineMats();
  const low = FOOT + 0.014, high = low + GAP;
  const waist = (low + high) / 2;
  // (the foot: a stepped round of walnut with a brass band, the lower plate on it)
  part(g, turned([[0, 0], [0.1, 0], [0.104, 0.005], [0.098, 0.012], [0.085, 0.02], [0.082, FOOT], [0, FOOT]], 36), F.walnut);
  ring(g, 0.099, 0.0026, F.brass, [0, 0.008]);
  part(g, turned([[0, FOOT], [0.085, FOOT], [0.085, low - 0.004], [0.08, low], [0, low]], 32), F.walnut);
  part(g, turned([[0, high], [0.08, high], [0.085, high + 0.004], [0.085, high + 0.014], [0, high + 0.014]], 32), F.walnut);
  ring(g, 0.083, 0.0024, F.brass, [0, low - 0.002]);
  ring(g, 0.083, 0.0024, F.brass, [0, high + 0.002]);
  part(g, turned([[0, high + 0.014], [0.03, high + 0.014], [0.026, high + 0.022], [0.012, high + 0.03], [0, high + 0.032]], 18), F.walnut);
  // Three turned pillars with flared sockets and knops. Leave the neck clear from the map.
  const post = turned([[0, 0], [0.011, 0], [0.011, 0.006], [0.008, 0.008], [0.006, 0.017],
    [0.009, 0.022], [0.006, 0.027], [0.004, 0.052], [0.004, GAP - 0.052],
    [0.006, GAP - 0.027], [0.009, GAP - 0.022], [0.006, GAP - 0.017],
    [0.008, GAP - 0.008], [0.011, GAP - 0.006], [0.011, GAP], [0, GAP]], 12);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI - 0.4 + k * Math.PI * 2 / 3;
    const x = Math.sin(a) * 0.069, z = Math.cos(a) * 0.069;
    part(g, post, F.brass, [x, low, z]);
    for (const y of [low + 0.01, high - 0.01]) ring(g, 0.008, 0.0016, F.gold, [x, y, z], [0, 0], 12);
  }
  ring(g, 0.07, 0.002, F.gold, [0, high + 0.014]);
  ring(g, 0.034, 0.002, F.brass, [0, high + 0.014]);

  // Mirror a single long taper through the throat. The glass nests into both end plates.
  const bulb = [[0, 0], [0.033, 0], [0.041, 0.003], [0.048, 0.009], [0.052, 0.017],
    [0.053, 0.026], [0.051, 0.036], [0.046, 0.046], [0.037, 0.056],
    [0.016, 0.074], [0.01, 0.081], [0.0065, 0.088]] as const;
  const profile: [number, number][] = bulb.map(([r, y]) => [r, low + y]);
  profile.push([0.0055, waist]);
  for (const [r, y] of [...bulb].reverse()) profile.push([r, high - y]);
  part(g, turned(profile, 32), F.glass).castShadow = false;
  for (const y of [low + 0.002, high - 0.002]) ring(g, 0.04, 0.003, F.brass, [0, y]);

  // The upper sand follows the glass to the throat with a shallow funnel in its surface.
  // The stream meets the peak of the lower pile, entirely inside the glass.
  part(g, turned([[0, waist], [0.003, waist], [0.0045, waist + 0.007], [0.008, waist + 0.014],
    [0.014, waist + 0.021], [0.035, waist + 0.039], [0.041, waist + 0.046],
    [0.016, waist + 0.046], [0.006, waist + 0.044], [0, waist + 0.041]], 28), F.sand);
  part(g, turned([[0, low + 0.001], [0.032, low + 0.001], [0.04, low + 0.005],
    [0.047, low + 0.011], [0.05, low + 0.019], [0.051, low + 0.027],
    [0.046, low + 0.031], [0.008, low + 0.056], [0, low + 0.059]], 28), F.sand);
  line(g, [0, waist + 0.002, 0], [0, low + 0.056, 0], 0.0016, F.sand, 8);
}
