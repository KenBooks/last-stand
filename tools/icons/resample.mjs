// Pillow's LANCZOS resize, ported from its C (`libImaging/Resample.c`, 8 bits a channel) so an icon comes out as the
// Python tool made it: a filter 3 lobes wide, stretched by the shrink, its weights normalised and rounded to 22-bit
// fixed point, the rows resized first and the columns of that after, each pass rounded to bytes.

/** the bits of a weight's fixed point, Pillow's `PRECISION_BITS` */
const PRECISION_BITS = 32 - 8 - 2;
/** one in fixed point */
const ONE = 2 ** PRECISION_BITS;
/** the lanczos filter's half width, in source pixels at 1:1 */
const SUPPORT = 3;

/**
 * An image as bytes, `channels` of them a pixel, row after row.
 * @typedef {{ width: number, height: number, channels: number, data: Uint8Array }} Pixels
 */

/**
 * The weights one pass gives each output pixel along an axis.
 * @typedef {{ size: number, bounds: Int32Array, weights: Int32Array }} Coefficients
 */

/** sin(πx)/(πx), 1 at 0. */
function sinc(x) {
  if (x === 0) {
    return 1;
  }
  const angle = x * Math.PI;
  return Math.sin(angle) / angle;
}

/** Pillow's lanczos: a sinc windowed by one three times wider, nothing past 3. */
export function lanczos(x) {
  if (x >= -SUPPORT && x < SUPPORT) {
    return sinc(x) * sinc(x / SUPPORT);
  }
  return 0;
}

/** A weight as Pillow rounds it to fixed point (half away from zero). */
function fixed(weight) {
  const scaled = weight * ONE;
  return Math.trunc(scaled < 0 ? scaled - 0.5 : scaled + 0.5);
}

/**
 * Each output pixel's first source pixel, how many it reads and their weights (`precompute_coeffs` and
 * `normalize_coeffs_8bpc`).
 * @param {number} inSize @param {number} outSize
 * @returns {Coefficients}
 */
export function coefficients(inSize, outSize) {
  const scale = inSize / outSize;
  const filterScale = Math.max(scale, 1);
  const support = SUPPORT * filterScale;
  const size = Math.ceil(support) * 2 + 1;
  const bounds = new Int32Array(outSize * 2);
  const weights = new Int32Array(outSize * size);
  const row = new Float64Array(size);
  for (let out = 0; out < outSize; out++) {
    const centre = (out + 0.5) * scale;
    const first = Math.max(Math.trunc(centre - support + 0.5), 0);
    const count = Math.min(Math.trunc(centre + support + 0.5), inSize) - first;
    let total = 0;
    for (let x = 0; x < count; x++) {
      row[x] = lanczos((x + first - centre + 0.5) / filterScale);
      total += row[x];
    }
    for (let x = 0; x < count; x++) {
      weights[out * size + x] = fixed(total === 0 ? row[x] : row[x] / total);
    }
    bounds[out * 2] = first;
    bounds[out * 2 + 1] = count;
  }
  return { size, bounds, weights };
}

/** A fixed-point sum back to a byte, clamped (`clip8`). */
function byte(sum) {
  if (sum <= 0) {
    return 0;
  }
  if (sum >= ONE * 256) {
    return 255;
  }
  return Math.floor(sum / ONE);
}

/**
 * One pass: the image resized along x (`horizontal`) or y to `outSize`.
 * @param {Pixels} image @param {number} outSize @param {boolean} horizontal
 * @returns {Pixels}
 */
function pass(image, outSize, horizontal) {
  const { width, height, channels, data } = image;
  const inSize = horizontal ? width : height;
  const { size, bounds, weights } = coefficients(inSize, outSize);
  const outWidth = horizontal ? outSize : width;
  const outHeight = horizontal ? height : outSize;
  const out = new Uint8Array(outWidth * outHeight * channels);
  const along = horizontal ? channels : width * channels;
  const across = horizontal ? width * channels : channels;
  const lines = horizontal ? height : width;
  const outAlong = horizontal ? channels : outWidth * channels;
  const outAcross = horizontal ? outWidth * channels : channels;
  for (let line = 0; line < lines; line++) {
    for (let at = 0; at < outSize; at++) {
      const first = bounds[at * 2];
      const count = bounds[at * 2 + 1];
      const start = line * across + first * along;
      for (let channel = 0; channel < channels; channel++) {
        let sum = ONE / 2;
        for (let x = 0; x < count; x++) {
          sum += data[start + x * along + channel] * weights[at * size + x];
        }
        out[line * outAcross + at * outAlong + channel] = byte(sum);
      }
    }
  }
  return { width: outWidth, height: outHeight, channels, data: out };
}

/**
 * The image resized to `width` x `height` as Pillow's `resize(..., Image.LANCZOS)` does: unchanged (a copy) at its
 * own size, else the rows first, then the columns.
 * @param {Pixels} image @param {number} width @param {number} height
 * @returns {Pixels}
 */
export function resizeLanczos(image, width, height) {
  let result = image;
  if (width !== image.width) {
    result = pass(result, width, true);
  }
  if (height !== image.height) {
    result = pass(result, height, false);
  }
  if (result === image) {
    return { ...image, data: image.data.slice() };
  }
  return result;
}
