// A tiling picture written as the game's photos are (`src/core/photos/AGENTS.md`): WebP with `MARGIN` pixels of it
// wrapped round its edges, which `decode` in `src/core/pbr.ts` crops off. Lossy coding can't see across a picture's
// edges and steps there: in a ground's smooth height, a seam the original hadn't.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { decodePng } from './png.mjs';
import { grey } from './seams.mjs';

/** @typedef {import('./png.mjs').Pixels} Pixels */

/**
 * as `margin` in `PHOTO_FILES` (src/core/pbr.ts); 5 px, not a coding block's 16, at whose edges a picture steps
 * too
 */
export const MARGIN = 5;
/** the colour photo's WebP quality */
export const COLOUR_QUALITY = 82;
/** the height photo's WebP quality: its smooth steps show coding's blocks sooner */
export const HEIGHT_QUALITY = 90;

/** A picture's RGBA pixels as the canvas decodes it (JPEG, PNG or WebP bytes). */
async function rgbaOf(data) {
  const image = await loadImage(data);
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const rgba = context.getImageData(0, 0, image.width, image.height).data;
  return { width: image.width, height: image.height, channels: 4, data: Uint8Array.from(rgba) };
}

/** `pixels` with only their first `channels` channels. */
function firstChannels(pixels, channels) {
  const count = pixels.width * pixels.height;
  const data = new Uint8Array(count * channels);
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < channels; channel++) {
      data[i * channels + channel] = pixels.data[i * pixels.channels + channel];
    }
  }
  return { width: pixels.width, height: pixels.height, channels, data };
}

/**
 * A picture's RGB pixels.
 * @returns {Promise<Pixels>}
 */
export async function colourOf(path) {
  return firstChannels(await rgbaOf(readFileSync(path)), 3);
}

/** `value` rounded to the nearest whole number, halves to the even one (numpy's `round`). */
export function roundHalfEven(value) {
  const floor = Math.floor(value);
  const fraction = value - floor;
  if (fraction !== 0.5) {
    return Math.round(value);
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * `values` stretched over 0 to 255 and rounded, as 8-bit grey `width` by `height`.
 * @returns {Pixels}
 */
export function stretched(values, width, height) {
  let low = Infinity;
  let high = -Infinity;
  for (const value of values) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  const span = high - low || 1;
  const data = new Uint8Array(values.length);
  for (let i = 0; i < values.length; i++) {
    data[i] = roundHalfEven((values[i] - low) / span * 255);
  }
  return { width, height, channels: 1, data };
}

/**
 * A displacement map (8 or 16 bit, grey or RGB) as 8-bit grey stretched over the whole range.
 * @returns {Promise<Pixels>}
 */
export async function heightOf(path) {
  const file = readFileSync(path);
  const isPng = file.toString('latin1', 1, 4) === 'PNG';
  const pixels = isPng ? decodePng(file) : await rgbaOf(file);
  const values = grey(pixels);
  return stretched(values, pixels.width, pixels.height);
}

/** `index` wrapped into 0 to `size` - 1. */
function wrap(index, size) {
  return ((index % size) + size) % size;
}

/**
 * `pixels` with `margin` of them wrapped round each edge (numpy's `pad` with `mode='wrap'`).
 * @param {Pixels} pixels
 * @returns {Pixels}
 */
export function wrapped(pixels, margin = MARGIN) {
  const { width, height, channels, data } = pixels;
  const outWidth = width + 2 * margin;
  const outHeight = height + 2 * margin;
  const out = new Uint8Array(outWidth * outHeight * channels);
  for (let y = 0; y < outHeight; y++) {
    const fromRow = wrap(y - margin, height) * width;
    for (let x = 0; x < outWidth; x++) {
      const from = (fromRow + wrap(x - margin, width)) * channels;
      const to = (y * outWidth + x) * channels;
      out.set(data.subarray(from, from + channels), to);
    }
  }
  return { width: outWidth, height: outHeight, channels, data: out };
}

/** RGB or grey `pixels` as an opaque canvas's RGBA. */
function toRgba(pixels) {
  const count = pixels.width * pixels.height;
  const rgba = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i++) {
    for (let channel = 0; channel < 3; channel++) {
      const source = pixels.channels === 1 ? i : i * pixels.channels + channel;
      rgba[i * 4 + channel] = pixels.data[source];
    }
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}

/**
 * `pixels` wrapped and coded as WebP at `quality` (0 to 100). Grey is coded as RGB, as Pillow codes its `L` mode.
 * @returns {Buffer}
 */
export function encoded(pixels, quality) {
  const padded = wrapped(pixels);
  const canvas = createCanvas(padded.width, padded.height);
  // opaque: no alpha for the coder to keep
  const context = canvas.getContext('2d', { alpha: false });
  const image = context.createImageData(padded.width, padded.height);
  image.data.set(toRgba(padded));
  context.putImageData(image, 0, 0);
  return plainVp8(canvas.toBuffer('image/webp', quality));
}

/** A WebP file's chunks, in order: each one's four-letter type and its body. */
export function webpChunks(file) {
  const found = [];
  let at = 12;
  while (at + 8 <= file.length) {
    const type = file.toString('latin1', at, at + 4);
    const length = file.readUInt32LE(at + 4);
    found.push({ type, body: file.subarray(at + 8, at + 8 + length) });
    at += 8 + length + (length & 1);
  }
  return found;
}

/**
 * A lossy WebP as the simple format Pillow wrote: its `VP8 ` chunk alone. Skia's coder wraps it in `VP8X` with the
 * sRGB profile (`ICCP`, 456 bytes), which changes nothing a browser draws.
 */
export function plainVp8(file) {
  const vp8 = webpChunks(file).find((chunk) => chunk.type === 'VP8 ');
  if (!vp8) {
    throw new Error('the coder wrote no lossy VP8 chunk');
  }
  const padding = vp8.body.length & 1;
  const header = Buffer.alloc(20);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(12 + vp8.body.length + padding, 4);
  header.write('WEBPVP8 ', 8, 'latin1');
  header.writeUInt32LE(vp8.body.length, 16);
  return Buffer.concat([header, vp8.body, Buffer.alloc(padding)]);
}

/**
 * A photo's pixels as the game decodes it: inside its margin, RGB.
 * @param {Buffer} data a WebP file
 * @returns {Promise<Pixels>}
 */
export async function decoded(data) {
  const whole = firstChannels(await rgbaOf(data), 3);
  return cropped(whole, MARGIN);
}

/** `pixels` with `margin` cut off each edge. */
export function cropped(pixels, margin) {
  const width = pixels.width - 2 * margin;
  const height = pixels.height - 2 * margin;
  const { channels } = pixels;
  const data = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++) {
    const from = ((y + margin) * pixels.width + margin) * channels;
    data.set(pixels.data.subarray(from, from + width * channels), y * width * channels);
  }
  return { width, height, channels, data };
}

/** `data` saved at `path`. */
export function write(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}
