// A PNG's pixels as Pillow hands them to the photos tool: a 16-bit grey PNG keeps its 16 bits, any other 16-bit PNG
// keeps each sample's high byte (Pillow's `LA;16B`, `RGB;16B`, `RGBA;16B` modes). A canvas would give 8 bits of a
// 16-bit grey displacement map, and Poly Haven's are that: its height, stretched over its range, would lose its steps.
import { inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
/** samples a pixel, by the PNG's colour type (grey, RGB, palette, grey and alpha, RGBA) */
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/**
 * A picture's pixels: `channels` samples a pixel, row after row.
 * @typedef {{ width: number, height: number, channels: number, data: Uint8Array | Uint16Array | Float64Array }} Pixels
 */

/** The chunks of a PNG file, by type, their bodies in order (IDAT's joined). */
function chunks(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error('not a PNG');
  }
  const found = { IDAT: [] };
  let at = 8;
  while (at < file.length) {
    const length = file.readUInt32BE(at);
    const type = file.toString('latin1', at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (type === 'IDAT') {
      found.IDAT.push(body);
    } else {
      found[type] = body;
    }
    at += 12 + length;
  }
  return found;
}

/** The Paeth predictor of PNG's filter 4. */
function paeth(left, up, upLeft) {
  const guess = left + up - upLeft;
  const toLeft = Math.abs(guess - left);
  const toUp = Math.abs(guess - up);
  const toUpLeft = Math.abs(guess - upLeft);
  if (toLeft <= toUp && toLeft <= toUpLeft) {
    return left;
  }
  return toUp <= toUpLeft ? up : upLeft;
}

/** Undoes each row's filter in place: `raw` is rows of `stride` bytes, each after its filter byte. */
function unfilter(raw, rows, stride, bytesPerPixel) {
  const out = new Uint8Array(rows * stride);
  for (let row = 0; row < rows; row++) {
    const filter = raw[row * (stride + 1)];
    const source = row * (stride + 1) + 1;
    const target = row * stride;
    for (let i = 0; i < stride; i++) {
      const left = i >= bytesPerPixel ? out[target + i - bytesPerPixel] : 0;
      const up = row > 0 ? out[target - stride + i] : 0;
      const upLeft = row > 0 && i >= bytesPerPixel ? out[target - stride + i - bytesPerPixel] : 0;
      const predictions = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)];
      out[target + i] = (raw[source + i] + predictions[filter]) & 0xff;
    }
  }
  return out;
}

/**
 * A PNG's pixels as Pillow's `np.asarray(Image.open(path))` gives them for the files Poly Haven serves: 8 or
 * 16 bits a sample, not interlaced, not a palette. 16-bit grey is 16 bits a sample, every other 16-bit PNG its high
 * bytes.
 * @param {Buffer} file
 * @returns {Pixels}
 */
export function decodePng(file) {
  const found = chunks(file);
  const header = found.IHDR;
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const depth = header[8];
  const colourType = header[9];
  const interlaced = header[12] !== 0;
  const channels = CHANNELS[colourType];
  if (interlaced || colourType === 3 || (depth !== 8 && depth !== 16)) {
    const kind = `${depth} bit, type ${colourType}${interlaced ? ', interlaced' : ''}`;
    throw new Error(`a PNG this reads is 8 or 16 bit, not a palette, not interlaced (this: ${kind})`);
  }
  const bytesPerPixel = channels * depth / 8;
  const raw = inflateSync(Buffer.concat(found.IDAT));
  const bytes = unfilter(raw, height, width * bytesPerPixel, bytesPerPixel);
  const keeps16 = depth === 16 && colourType === 0;
  const data = samplesOf(bytes, width * height * channels, depth, keeps16);
  return { width, height, channels, data };
}

/** `count` samples of unfiltered `bytes`: 16 bits each if `keeps16`, else 8 (a 16-bit sample's high byte). */
function samplesOf(bytes, count, depth, keeps16) {
  if (depth === 8) {
    return bytes.subarray(0, count);
  }
  const data = keeps16 ? new Uint16Array(count) : new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const high = bytes[2 * i];
    data[i] = keeps16 ? (high << 8) | bytes[2 * i + 1] : high;
  }
  return data;
}
