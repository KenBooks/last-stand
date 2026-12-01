// Drawing on a page as Pillow's ImageDraw drew the sheet and the key diagrams, on an @napi-rs/canvas context: boxes
// given by their first and last pixels (both inside), outlines drawn inside a shape's edge, text placed by an anchor
// (`la` its left at the font's ascender, `mt` its middle at the top, `mm` its middle at its middle), and pictures
// pasted as bytes. The font is Arial, near the Aileron Pillow's default font was; text is drawn smoothed, shapes too.
import { createCanvas } from '@napi-rs/canvas';
import { fromImageData, paste, toRgba } from './image.mjs';

/** @typedef {import('./resample.mjs').Pixels} Pixels */
/** @typedef {import('@napi-rs/canvas').SKRSContext2D} Context */
/** @typedef {[number, number, number, number]} Box the first and the last pixel's x and y, both inside */
/** @typedef {'la' | 'mt' | 'mm'} Anchor */

/** the text's font family */
const FAMILY = 'Arial';

/**
 * A page `width` x `height` filled with `background`, and its context.
 * @param {number} width @param {number} height @param {string} background
 */
export function page(width, height, background) {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

/**
 * A colour as CSS from bytes.
 * @param {number[]} colour
 */
export function css(colour) {
  return `rgb(${colour.join(', ')})`;
}

/**
 * Sets the context's font to `size` px.
 * @param {Context} context @param {number} size
 */
function useFont(context, size) {
  context.font = `${size}px ${FAMILY}`;
}

/**
 * How wide `text` is at `size` px (Pillow's `textlength`).
 * @param {Context} context @param {string} text @param {number} size
 */
export function textLength(context, text, size) {
  useFont(context, size);
  return context.measureText(text).width;
}

/**
 * Draws `words` at `at` (x, y) by the style's `anchor`.
 * @param {Context} context @param {[number, number]} at @param {string} words
 * @param {{ size: number, fill: string, anchor?: Anchor }} style
 */
export function text(context, at, words, style) {
  const [x, y] = at;
  const anchor = style.anchor ?? 'la';
  useFont(context, style.size);
  const metrics = context.measureText(words);
  const ascent = metrics.fontBoundingBoxAscent;
  const descent = metrics.fontBoundingBoxDescent;
  const left = anchor === 'la' ? x : x - metrics.width / 2;
  const baseline = anchor === 'mm' ? y + (ascent - descent) / 2 : y + ascent;
  context.fillStyle = style.fill;
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  context.fillText(words, left, baseline);
}

/**
 * A box's path as a rounded rectangle, `inset` inside its edge.
 * @param {Context} context @param {Box} box @param {number} radius @param {number} inset
 */
function roundedPath(context, box, radius, inset) {
  const [left, top, right, bottom] = box;
  const width = right - left + 1 - inset * 2;
  const height = bottom - top + 1 - inset * 2;
  context.beginPath();
  context.roundRect(left + inset, top + inset, width, height, Math.max(radius - inset, 0));
}

/**
 * A rounded rectangle, filled and outlined (`width` px inside its edge) as given.
 * @param {Context} context @param {Box} box
 * @param {{ radius: number, fill?: string, outline?: string, width?: number }} style
 */
export function roundedRectangle(context, box, style) {
  if (style.fill) {
    roundedPath(context, box, style.radius, 0);
    context.fillStyle = style.fill;
    context.fill();
  }
  if (style.outline) {
    const width = style.width ?? 1;
    roundedPath(context, box, style.radius, width / 2);
    context.strokeStyle = style.outline;
    context.lineWidth = width;
    context.stroke();
  }
}

/**
 * A rectangle, filled or outlined (1 px inside its edge).
 * @param {Context} context @param {Box} box @param {{ fill?: string, outline?: string }} style
 */
export function rectangle(context, box, style) {
  roundedRectangle(context, box, { radius: 0, ...style });
}

/**
 * The top half of the ellipse in `box` as a slice, filled and outlined (Pillow's `pieslice` from 180 to 360).
 * @param {Context} context @param {Box} box @param {{ fill: string, outline: string, width: number }} style
 */
export function upperHalf(context, box, style) {
  const [left, top, right, bottom] = box;
  const inset = style.width / 2;
  const middleX = (left + right + 1) / 2;
  const middleY = (top + bottom + 1) / 2;
  const radiusX = (right - left + 1) / 2 - inset;
  const radiusY = (bottom - top + 1) / 2 - inset;
  context.beginPath();
  context.moveTo(middleX, middleY);
  context.ellipse(middleX, middleY, radiusX, radiusY, 0, Math.PI, Math.PI * 2);
  context.closePath();
  context.fillStyle = style.fill;
  context.fill();
  context.strokeStyle = style.outline;
  context.lineWidth = style.width;
  context.stroke();
}

/**
 * A straight line from (`x0`, `y0`) to (`x1`, `y1`), both pixels in it, `width` px across.
 * @param {Context} context @param {Box} ends @param {{ fill: string, width: number }} style
 */
export function line(context, ends, style) {
  const [x0, y0, x1, y1] = ends;
  context.beginPath();
  if (y0 === y1) {
    context.moveTo(x0, y0 + 0.5);
    context.lineTo(x1 + 1, y1 + 0.5);
  } else {
    context.moveTo(x0 + 0.5, y0);
    context.lineTo(x1 + 0.5, y1 + 1);
  }
  context.strokeStyle = style.fill;
  context.lineWidth = style.width;
  context.stroke();
}

/**
 * Pastes an RGB picture onto the page at (`left`, `top`), through `mask` (one channel, its size) when given.
 * @param {Context} context @param {Pixels} picture @param {number} left @param {number} top @param {Pixels} [mask]
 */
export function pastePicture(context, picture, left, top, mask) {
  const under = context.getImageData(left, top, picture.width, picture.height);
  const target = fromImageData(under);
  paste(target, picture, 0, 0, mask);
  under.data.set(toRgba(target));
  context.putImageData(under, left, top);
}
