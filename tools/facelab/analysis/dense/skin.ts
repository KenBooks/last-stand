// Facelab's dense maps: our skin's own form, with no reference: its curvature away from the features (a groove, a seam
// or a lump is a thin line or spot of strong curvature, where a face has none), and the nose's profile down the middle
// against a smooth curve (a hump or a crease between the shapes it's built from leaves it).

import { py } from '../format';
import { argMax, interp, percentile, polyfit, polyval } from '../numeric';
import type { HeadField } from './headField';

/** Our skin's mesh: its points (x y z mm), their mean curvature (1/mm, + bulging) and its triangles. */
export interface SkinMesh {
  points: Float64Array;
  curvature: Float64Array;
  triangles: Int32Array;
}

/** The skin's grid (headGrid) with its curvature and triangles (two a cell). */
export function skinMesh(field: HeadField): SkinMesh {
  const { nu, nv, points, curvature } = field.grid();
  const rowLength = nu + 1;
  const triangles = new Int32Array(nu * nv * 6);
  let k = 0;
  // (the first triangle of every cell, then the second of every cell: dense.py's, until #975)
  for (const second of [false, true]) {
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = j * rowLength + i;
        const corners = second ? [q, q + rowLength + 1, q + rowLength] : [q, q + 1, q + rowLength + 1];
        triangles.set(corners, k);
        k += 3;
      }
    }
  }
  return { points, curvature, triangles };
}

/** the eyes, the nose and the mouth, where a face has sharp forms of its own */
function onFeature(x: number, y: number): boolean {
  const eyes = Math.abs(Math.abs(x) - 32) < 22 && y > 98 && y < 135;
  const nose = Math.abs(x) < 22 && y > 45 && y < 128;
  const mouth = Math.abs(x) < 34 && y > 25 && y < 70;
  return eyes || nose || mouth;
}

/** The report's line on the skin's curvature away from the eyes, nose and mouth. */
export function curvatureLine(skin: SkinMesh): string {
  const values: number[] = [];
  let sharp = 0;
  for (let k = 0; k < skin.curvature.length; k++) {
    const [x, y, z] = [skin.points[k * 3], skin.points[k * 3 + 1], skin.points[k * 3 + 2]];
    if (!(z > 0 && y > 0 && y < 160) || onFeature(x, y)) continue;
    values.push(skin.curvature[k]);
    if (Math.abs(skin.curvature[k]) > 0.15) sharp++;
  }
  const sharpShare = py((100 * sharp) / values.length, '.1f');
  return `  our skin's curvature away from the eyes, nose and mouth: ${sharpShare}% of it ` +
    `sharper than a 7 mm radius (a groove, a seam, a lump); the sharpest ${py(percentile(values, 0.5), '+.2f')} / ` +
    `${py(percentile(values, 99.5), '+.2f')} per mm`;
}

/** the derivative of samples along xs (np.gradient: central inside, one-sided at the ends) */
function gradient(values: number[], xs: number[]): number[] {
  const last = values.length - 1;
  return values.map((value, k) => {
    if (k === 0) return (values[1] - value) / (xs[1] - xs[0]);
    if (k === last) return (value - values[last - 1]) / (xs[last] - xs[last - 1]);
    return (values[k + 1] - values[k - 1]) / (xs[k + 1] - xs[k - 1]);
  });
}

/** a running mean of 5, zero past the ends (np.convolve with ones(5)/5, 'same') */
function runningMean(values: number[]): number[] {
  return values.map((_, k) => {
    let sum = 0;
    for (let offset = -2; offset <= 2; offset++) sum += values[k + offset] ?? 0;
    return sum / 5;
  });
}

/** the skin's depth down the middle (x 0) at each height, marched in from in front */
function middleProfile(field: HeadField, heights: number[]): number[] {
  const depth = heights.map(() => 170);
  for (let step = 0; step < 300; step++) {
    const distances = heights.map((y, k) => field.distance(0, y, depth[k]));
    if (distances.every((d) => d < 0.02)) break;
    distances.forEach((d, k) => {
      if (d >= 0.02) depth[k] -= Math.max(0.05, d * 0.9);
    });
  }
  return depth;
}

/** The report's lines on the nose: its profile against a smooth curve, and how much of its front is hollow. */
export function noseLines(field: HeadField, skin: SkinMesh): string[] {
  const heights = Array.from({ length: 170 }, (_, k) => 55 + k * 0.5);
  const depth = middleProfile(field, heights);
  const tip = argMax(depth.map((z, k) => (heights[k] > 70 && heights[k] < 115 ? z : -1e9)));
  const above = heights.map((y, k) => k).filter((k) => heights[k] > heights[tip] + 8 && heights[k] < 135);
  const nasion = above.reduce((best, k) => (depth[k] < depth[best] ? k : best), above[0]);
  const bridge = heights.map((_, k) => k)
    .filter((k) => heights[k] > heights[tip] + 5 && heights[k] < heights[nasion] - 3);
  const curve = polyfit(bridge.map((k) => heights[k]), bridge.map((k) => depth[k]), 2);
  const residuals = bridge.map((k) => depth[k] - polyval(curve, heights[k]));
  const bend = runningMean(gradient(gradient(depth, heights), heights));
  const bent = bridge.map((k) => bend[k]).filter((value) => Math.abs(value) > 0.01);
  let flips = 0;
  for (let k = 1; k < bent.length; k++) if (Math.sign(bent[k]) !== Math.sign(bent[k - 1])) flips++;
  const worst = Math.max(...residuals.map(Math.abs));
  const rms = Math.sqrt(residuals.reduce((sum, r) => sum + r * r, 0) / residuals.length);
  const front: number[] = [];
  let hollow = 0;
  for (let k = 0; k < skin.curvature.length; k++) {
    const [x, y, z] = [skin.points[k * 3], skin.points[k * 3 + 1], skin.points[k * 3 + 2]];
    const inside = Math.abs(x) < 13 && y > heights[tip] - 1 && y < heights[nasion] - 2 &&
      z > interp(y, heights, depth) - 9;
    if (!inside) continue;
    front.push(skin.curvature[k]);
    if (skin.curvature[k] < -0.1) hollow++;
  }
  return [
    `  the nose's profile from the nasion (y ${py(heights[nasion], '.0f')}) ` +
      `to the tip (y ${py(heights[tip], '.0f')}): ` +
      `off a smooth curve by ${py(worst, '.2f')} mm at most (${py(rms, '.2f')} rms), its bend changing way ${flips} ` +
      'times (a hump or a crease between its shapes)',
    `  the nose's front and sides: ${py((100 * hollow) / Math.max(1, front.length), '.1f')}% hollow (a crease, ` +
      `sharper than a 10 mm radius), the hollowest ${py(percentile(front, 0.5), '+.2f')} per mm`,
  ];
}
