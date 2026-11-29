// Facelab's analysis: pictures resized and warped as OpenCV's resize and warpAffine did for the Python stages (its
// pixel conventions: a resize maps pixel centres, (x + 0.5) * k - 0.5; a warp samples at whole coordinates; bicubic
// with a = -0.75; "area" averages what each output pixel covers when shrinking, and is bilinear when enlarging).

import { type Affine, invert } from './geometry';
import { Picture } from './picture';

/** How a picture is sampled between its pixels. */
export type Sampling = 'nearest' | 'linear' | 'cubic' | 'area';

/** What is read outside a picture: its edge pixel, its mirror (edge repeated), or a value. */
export type Border = { kind: 'replicate' } | { kind: 'reflect' } | { kind: 'constant'; value: number[] };

/** the edge pixel outside */
export const REPLICATE: Border = { kind: 'replicate' };

/** black outside */
export const BLACK: Border = { kind: 'constant', value: [0, 0, 0] };

/** a constant colour outside */
export const constant = (value: number[]): Border => ({ kind: 'constant', value });

/** an index outside 0..size-1 mirrored back in, the edge repeated (fedcba|abcdef), as BORDER_REFLECT */
function reflectIndex(i: number, size: number): number {
  if (size === 1) return 0;
  let k = i;
  for (;;) {
    if (k < 0) k = -k - 1;
    else if (k >= size) k = 2 * size - k - 1;
    else return k;
  }
}

/** a picture's value at whole (x, y), read through the border where it's outside */
function sampleAt(picture: Picture, x: number, y: number, c: number, border: Border): number {
  if (picture.inside(x, y)) return picture.data[(y * picture.width + x) * picture.channels + c];
  if (border.kind === 'constant') return border.value[c] ?? border.value[0];
  if (border.kind === 'replicate') {
    const cx = Math.min(picture.width - 1, Math.max(0, x));
    const cy = Math.min(picture.height - 1, Math.max(0, y));
    return picture.data[(cy * picture.width + cx) * picture.channels + c];
  }
  const pixel = reflectIndex(y, picture.height) * picture.width + reflectIndex(x, picture.width);
  return picture.data[pixel * picture.channels + c];
}

/** the bicubic weights for a fraction t (a = -0.75) */
function cubicWeights(t: number): [number, number, number, number] {
  const a = -0.75;
  const w0 = ((a * (t + 1) - 5 * a) * (t + 1) + 8 * a) * (t + 1) - 4 * a;
  const w1 = ((a + 2) * t - (a + 3)) * t * t + 1;
  const w2 = ((a + 2) * (1 - t) - (a + 3)) * (1 - t) * (1 - t) + 1;
  return [w0, w1, w2, 1 - w0 - w1 - w2];
}

/** the picture's value at (x, y), between pixels, by `sampling` */
function sampleBetween(picture: Picture, x: number, y: number, c: number, sampling: Sampling, border: Border): number {
  if (sampling === 'nearest') return sampleAt(picture, Math.round(x), Math.round(y), c, border);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  if (sampling === 'cubic') {
    const wx = cubicWeights(tx);
    const wy = cubicWeights(ty);
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      let row = 0;
      for (let i = 0; i < 4; i++) row += wx[i] * sampleAt(picture, x0 - 1 + i, y0 - 1 + j, c, border);
      sum += wy[j] * row;
    }
    return sum;
  }
  const top = sampleAt(picture, x0, y0, c, border) * (1 - tx) + sampleAt(picture, x0 + 1, y0, c, border) * tx;
  const bottomLeft = sampleAt(picture, x0, y0 + 1, c, border);
  const bottom = bottomLeft * (1 - tx) + sampleAt(picture, x0 + 1, y0 + 1, c, border) * tx;
  return top * (1 - ty) + bottom * ty;
}

/**
 * The picture through an affine map (`map` takes its pixels to the output's, as cv2.warpAffine's matrix), `width`
 * by `height`.
 */
export function warpAffine(
  picture: Picture, map: Affine, width: number, height: number, sampling: Sampling = 'linear', border: Border = BLACK,
): Picture {
  return warpBackward(picture, invert(map), width, height, sampling, border);
}

/** The picture sampled through a map from the output's pixels back to its own (warpAffine's WARP_INVERSE_MAP). */
export function warpBackward(
  picture: Picture, back: Affine, width: number, height: number, sampling: Sampling = 'linear', border: Border = BLACK,
): Picture {
  const out = new Picture(width, height, picture.channels, picture.bytes);
  // (a warp's "area" is bilinear, as OpenCV's)
  const how = sampling === 'area' ? 'linear' : sampling;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = back[0] * x + back[1] * y + back[2];
      const sy = back[3] * x + back[4] * y + back[5];
      for (let c = 0; c < picture.channels; c++) {
        out.data[(y * width + x) * picture.channels + c] = sampleBetween(picture, sx, sy, c, how, border);
      }
    }
  }
  return out;
}

/** The picture resized to `width` by `height` (cv2.resize). */
export function resize(picture: Picture, width: number, height: number, sampling: Sampling = 'linear'): Picture {
  const kx = picture.width / width;
  const ky = picture.height / height;
  if (sampling === 'area' && kx >= 1 && ky >= 1) return shrinkByArea(picture, width, height);
  if (sampling === 'nearest') return resizeNearest(picture, width, height);
  const how = sampling === 'cubic' ? 'cubic' : 'linear';
  // (separable: along the rows into floats, then down the columns)
  const across = resampleAxis(picture, width, picture.height, taps(picture.width, width, how), 'x', false);
  return resampleAxis(across, width, height, taps(picture.height, height, how), 'y', picture.bytes);
}

/** One output position's source pixels and weights along an axis. */
type Taps = Array<{ index: number[]; weight: number[] }>;

/** each output position's taps along an axis of `from` pixels resized to `to`, the edge pixel repeated */
function taps(from: number, to: number, how: 'linear' | 'cubic'): Taps {
  const k = from / to;
  const clampIndex = (i: number) => Math.min(from - 1, Math.max(0, i));
  return Array.from({ length: to }, (_, i) => {
    const source = (i + 0.5) * k - 0.5;
    const base = Math.floor(source);
    const t = source - base;
    if (how === 'linear') return { index: [clampIndex(base), clampIndex(base + 1)], weight: [1 - t, t] };
    return { index: [-1, 0, 1, 2].map((d) => clampIndex(base + d)), weight: cubicWeights(t) };
  });
}

/** a picture resampled along one axis by its taps */
function resampleAxis(
  picture: Picture, width: number, height: number, axisTaps: Taps, axis: 'x' | 'y', bytes: boolean,
): Picture {
  const out = new Picture(width, height, picture.channels, bytes);
  const channels = picture.channels;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tap = axisTaps[axis === 'x' ? x : y];
      for (let c = 0; c < channels; c++) {
        let sum = 0;
        for (let k = 0; k < tap.index.length; k++) {
          const sx = axis === 'x' ? tap.index[k] : x;
          const sy = axis === 'x' ? y : tap.index[k];
          sum += tap.weight[k] * picture.data[(sy * picture.width + sx) * channels + c];
        }
        out.data[(y * width + x) * channels + c] = sum;
      }
    }
  }
  return out;
}

/** a picture resized by its nearest pixels (INTER_NEAREST: floor(x * k)) */
function resizeNearest(picture: Picture, width: number, height: number): Picture {
  const out = new Picture(width, height, picture.channels, picture.bytes);
  const channels = picture.channels;
  for (let y = 0; y < height; y++) {
    const sy = Math.min(picture.height - 1, Math.floor((y * picture.height) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(picture.width - 1, Math.floor((x * picture.width) / width));
      for (let c = 0; c < channels; c++) {
        out.data[(y * width + x) * channels + c] = picture.data[(sy * picture.width + sx) * channels + c];
      }
    }
  }
  return out;
}

/** The picture scaled by `k` (cv2.resize with fx = fy = k): its size rounded as OpenCV rounds it. */
export function rescale(picture: Picture, k: number, sampling: Sampling = 'linear'): Picture {
  return resize(picture, Math.round(picture.width * k), Math.round(picture.height * k), sampling);
}

/** the share of source pixel cells [i, i+1) that [start, end) covers, as a list of (index, weight) */
function coverage(start: number, end: number, size: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = Math.floor(start); i < Math.ceil(end); i++) {
    const weight = Math.min(end, i + 1) - Math.max(start, i);
    if (weight > 1e-9 && i >= 0 && i < size) out.push([i, weight]);
  }
  return out;
}

/** a picture shrunk by averaging what each output pixel covers (INTER_AREA shrinking) */
function shrinkByArea(picture: Picture, width: number, height: number): Picture {
  const kx = picture.width / width;
  const ky = picture.height / height;
  const out = new Picture(width, height, picture.channels, picture.bytes);
  const columns = Array.from({ length: width }, (_, x) => coverage(x * kx, (x + 1) * kx, picture.width));
  const sums = new Float64Array(picture.channels);
  for (let y = 0; y < height; y++) {
    const rows = coverage(y * ky, (y + 1) * ky, picture.height);
    for (let x = 0; x < width; x++) {
      sums.fill(0);
      let total = 0;
      for (const [sy, wy] of rows) {
        for (const [sx, wx] of columns[x]) {
          const weight = wx * wy;
          const at = (sy * picture.width + sx) * picture.channels;
          for (let c = 0; c < picture.channels; c++) sums[c] += picture.data[at + c] * weight;
          total += weight;
        }
      }
      for (let c = 0; c < picture.channels; c++) out.data[(y * width + x) * picture.channels + c] = sums[c] / total;
    }
  }
  return out;
}
