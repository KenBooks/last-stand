// A painted original made into a skill's icon as the game loads it: squared, padded to fit the round touch buttons
// (shrunk onto a larger black square, which is exact on a black background and leaves the art as it was), and written
// as a 384 px square WebP at quality 88 (the largest slot is a tablet's touch attack button, 125 css px; a phone's is
// 93 at three to three and a half device pixels each).
import { blank, crop, paste, readRgb, writeWebp } from './image.mjs';
import { MARGIN, REACH, measure } from './fit.mjs';
import { resizeLanczos } from './resample.mjs';

/** @typedef {import('./resample.mjs').Pixels} Pixels */

/** the icon's side in the game, and its WebP's quality */
export const SIDE = 384;
export const QUALITY = 88;
/**
 * how far inside the limits an original is padded to: resized to the game's size its glow spreads by a pixel, and
 * padded to the limits exactly an icon came out 1% past them
 */
const SLACK = 0.01;

/** Python's `round`: halves to even. */
function roundHalfEven(value) {
  const floor = Math.floor(value);
  const rest = value - floor;
  if (rest !== 0.5) {
    return Math.round(value);
  }
  return floor % 2 === 0 ? floor : floor + 1;
}

/**
 * The picture's middle square.
 * @param {Pixels} image
 * @returns {Pixels}
 */
export function squared(image) {
  const side = Math.min(image.width, image.height);
  const left = Math.floor((image.width - side) / 2);
  const top = Math.floor((image.height - side) / 2);
  return crop(image, left, top, side, side);
}

/**
 * How much a square picture is shrunk to fit the round button: `WITHIN` of its light inside `REACH` and its content
 * `MARGIN` clear of the edges; 1 when it fits already.
 * @param {Pixels} image
 */
export function fitScale(image) {
  const fit = measure(image);
  const within = (REACH - SLACK) / Math.max(fit.reach, 1e-6);
  const clear = (0.5 - MARGIN - SLACK) / Math.max(0.5 - fit.margin, 1e-6);
  return Math.min(1, within, clear);
}

/**
 * The square picture shrunk onto black about its middle until it fits the round button; one that fits already is
 * kept as it is.
 * @param {Pixels} image
 * @returns {Pixels}
 */
export function padded(image) {
  const scale = fitScale(image);
  if (scale >= 1) {
    return image;
  }
  const side = image.width;
  const shrunk = roundHalfEven(side * scale);
  const out = blank(side, side, [0, 0, 0]);
  const offset = Math.floor((side - shrunk) / 2);
  paste(out, resizeLanczos(image, shrunk, shrunk), offset, offset);
  return out;
}

/**
 * The icon a painted original makes, at the game's size.
 * @param {string} picture
 * @returns {Promise<Pixels>}
 */
export async function iconFrom(picture) {
  const original = await readRgb(picture);
  return resizeLanczos(padded(squared(original)), SIDE, SIDE);
}

/**
 * Writes the icon a painted original makes to `out` (a WebP) and returns it.
 * @param {string} picture @param {string} out
 * @returns {Promise<Pixels>}
 */
export async function exportIcon(picture, out) {
  const icon = await iconFrom(picture);
  await writeWebp(icon, out, QUALITY);
  return icon;
}
