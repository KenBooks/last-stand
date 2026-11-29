// The photos tool's helpers: the PNG reader, the margin, the rounding and the seam measure, with its canary (a seam
// planted in a stored photo must be caught, through the coding too).
//   node --test tools/photos/test/
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { createCanvas } from '@napi-rs/canvas';
import { decodePng } from '../png.mjs';
import { median, seams } from '../seams.mjs';
import * as webp from '../webp.mjs';

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'src', 'core', 'photos');
/** a stored photo that tiles, as the game decodes it, steps about 1 times across its edges as inside */
const TILES_BELOW = 1.5;
/** a planted seam steps several times further */
const SEAM_ABOVE = 2;

/** A PNG chunk: its length, type, body and CRC. */
function pngChunk(type, body) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length);
  const typed = Buffer.concat([Buffer.from(type, 'latin1'), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed));
  return Buffer.concat([length, typed, crc]);
}

/** The CRC-32 PNG's chunks end with. */
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** A 16-bit grey PNG of `samples` (`width` a row), its rows filtered none, then up (filter 2), alternately. */
function grey16Png(samples, width) {
  const height = samples.length / width;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 16;
  const rows = [];
  for (let y = 0; y < height; y++) {
    const filter = y % 2;
    const row = Buffer.alloc(1 + 2 * width);
    row[0] = filter === 0 ? 0 : 2;
    for (let x = 0; x < width; x++) {
      const value = samples[y * width + x];
      const above = y > 0 ? samples[(y - 1) * width + x] : 0;
      const bytes = [value >> 8, value & 0xff];
      const aboveBytes = [above >> 8, above & 0xff];
      for (let k = 0; k < 2; k++) {
        row[1 + 2 * x + k] = filter === 0 ? bytes[k] : (bytes[k] - aboveBytes[k]) & 0xff;
      }
    }
    rows.push(row);
  }
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = deflateSync(Buffer.concat(rows));
  const end = pngChunk('IEND', Buffer.alloc(0));
  return Buffer.concat([signature, pngChunk('IHDR', header), pngChunk('IDAT', idat), end]);
}

/** `pixels` with its right half cut off: its left edge then meets a line from its middle, a seam. */
function leftHalf(pixels) {
  const width = pixels.width >> 1;
  const { height, channels } = pixels;
  const data = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++) {
    const from = y * pixels.width * channels;
    data.set(pixels.data.subarray(from, from + width * channels), y * width * channels);
  }
  return { width, height, channels, data };
}

test('a 16-bit grey PNG keeps its 16 bits, through its filters', () => {
  const samples = [0, 65535, 1234, 40000, 300, 299, 65000, 1, 2, 3, 4, 5];
  const pixels = decodePng(grey16Png(samples, 4));
  assert.equal(pixels.channels, 1);
  assert.deepEqual(Array.from(pixels.data), samples);
});

test('an 8-bit RGBA PNG reads as the canvas draws it, whatever filters its coder chose', () => {
  const canvas = createCanvas(37, 23);
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 37, 23);
  gradient.addColorStop(0, '#123456');
  gradient.addColorStop(1, '#fedcba');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 37, 23);
  context.fillStyle = '#ff0000';
  context.fillRect(5, 5, 9, 7);
  const drawn = context.getImageData(0, 0, 37, 23).data;
  const pixels = decodePng(canvas.toBuffer('image/png'));
  assert.equal(pixels.channels, 4);
  assert.deepEqual(Array.from(pixels.data), Array.from(drawn));
});

test('rounding takes halves to the even number, as numpy does', () => {
  assert.deepEqual([0.5, 1.5, 2.5, 2.4, 2.6, 254.5].map(webp.roundHalfEven), [0, 2, 2, 2, 3, 254]);
});

test('a median of an even count is the mean of its middle two', () => {
  assert.equal(median([4, 1, 3, 2]), 2.5);
  assert.equal(median([5, 1, 3]), 3);
});

test('height is stretched over 0 to 255', () => {
  const grey = webp.stretched(Float64Array.from([100, 200, 150, 125]), 2, 2);
  assert.deepEqual(Array.from(grey.data), [0, 255, 128, 64]);
});

test('the margin wraps the picture round its edges and crops back to it', () => {
  const pixels = { width: 3, height: 2, channels: 1, data: Uint8Array.from([1, 2, 3, 4, 5, 6]) };
  const padded = webp.wrapped(pixels, 2);
  assert.equal(padded.width, 7);
  assert.deepEqual(Array.from(padded.data.subarray(0, 7)), [2, 3, 1, 2, 3, 1, 2]);
  assert.deepEqual(Array.from(padded.data.subarray(7, 14)), [5, 6, 4, 5, 6, 4, 5]);
  assert.deepEqual(webp.cropped(padded, 2), pixels);
});

test('a photo is written as a simple lossy WebP, its VP8 chunk alone', async () => {
  const pixels = { width: 16, height: 16, channels: 1, data: new Uint8Array(256).map((_, i) => i) };
  const file = await webp.encoded(pixels, 90);
  assert.deepEqual(webp.webpChunks(file).map((chunk) => chunk.type), ['VP8 ']);
  assert.equal(file.readUInt32LE(4), file.length - 8);
  const back = await webp.decoded(file);
  assert.equal(back.width, 16);
});

test('canary: the stored photos tile, and a seam planted in one is caught, through the coding too', async () => {
  const photo = await webp.decoded(readFileSync(join(PHOTOS, 'forest-leaves-height.webp')));
  const stored = seams(photo);
  const tiles = stored.u < TILES_BELOW && stored.v < TILES_BELOW;
  assert.ok(tiles, `the stored photo should tile: ${JSON.stringify(stored)}`);
  const seamed = leftHalf(photo);
  const planted = seams(seamed);
  assert.ok(planted.u > SEAM_ABOVE, `the planted seam across u was missed: ${planted.u}`);
  assert.ok(planted.v < TILES_BELOW, `cutting columns put no seam in v: ${planted.v}`);
  const coded = seams(await webp.decoded(await webp.encoded(seamed, webp.HEIGHT_QUALITY)));
  assert.ok(coded.u > SEAM_ABOVE, `the planted seam was missed once coded: ${coded.u}`);
});
