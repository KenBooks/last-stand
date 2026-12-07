// The pixels of a frame its lettering shows at, and what a frame reads over them alone (`upscaleLetters.ts`, `lab
// upscale`): a sign's painted face is a few thousand pixels of a frame of millions, and read with the grass round it
// its letters' loss or gain doesn't move the sum. The lettering's pixels are those that change as its faces are
// hidden, inside where the faces stand on the screen (a face's shadow on the ground changes too, outside it).

/** A frame's bytes as a canvas holds them, four a pixel, rows from the top. */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** A part of the screen in pixels, its right and bottom the first column and row past it. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What a frame reads over a mask's pixels beside another: its fine detail as a share of the other's, and the root of
 *  the mean square of their bytes' difference, of 255. */
export interface MaskedRead {
  kept: number;
  apart: number;
  /** its mean light over the mask less the other's, of 255: a patch lit otherwise is all lighter or all darker */
  lighter: number;
}

/** the least a pixel's byte must change as the lettered faces are hidden for the pixel to be theirs, of 255: two
 *  draws of one moment differ by a level or two of the grain */
export const CHANGED_LEAST = 6;

/** A pixel's light as shown, of 255. */
const lightAt = (data: Uint8ClampedArray, at: number): number =>
  0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2];

/** Whether two frames differ at the pixel whose first byte is `at` by `CHANGED_LEAST` or more in a channel. */
function changedAt(shown: Pixels, hidden: Pixels, at: number): boolean {
  for (let channel = 0; channel < 3; channel++) {
    if (Math.abs(shown.data[at + channel] - hidden.data[at + channel]) >= CHANGED_LEAST) return true;
  }
  return false;
}

/** Where the lettering shows, a byte a pixel (1 where it does): the pixels inside one of `rects` that `shown` (the
 *  frame as it is) and `hidden` (the same moment with the lettered faces hidden) differ at. */
export function letterMask(shown: Pixels, hidden: Pixels, rects: readonly Rect[]): Uint8Array {
  const mask = new Uint8Array(shown.width * shown.height);
  for (const rect of rects) {
    const right = Math.min(shown.width, rect.right);
    const bottom = Math.min(shown.height, rect.bottom);
    for (let row = Math.max(0, rect.top); row < bottom; row++) {
      for (let column = Math.max(0, rect.left); column < right; column++) {
        const pixel = row * shown.width + column;
        if (changedAt(shown, hidden, pixel * 4)) mask[pixel] = 1;
      }
    }
  }
  return mask;
}

/** How many pixels a mask has. */
export function pixelsOf(mask: Uint8Array): number {
  let count = 0;
  for (const set of mask) count += set;
  return count;
}

/** The fine detail of a frame over a mask: its light's change from each of the mask's pixels to the next across and
 *  to the next down, where that one is the mask's too, summed. */
export function maskedDetail(frame: Pixels, mask: Uint8Array): number {
  const { data, width, height } = frame;
  let sum = 0;
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const pixel = row * width + column;
      if (!mask[pixel]) continue;
      const light = lightAt(data, pixel * 4);
      if (column + 1 < width && mask[pixel + 1]) sum += Math.abs(lightAt(data, pixel * 4 + 4) - light);
      if (row + 1 < height && mask[pixel + width]) sum += Math.abs(lightAt(data, (pixel + width) * 4) - light);
    }
  }
  return sum;
}

/** The root of the mean square of two frames' bytes' difference over a mask's pixels, their colour's alone; 0 over a
 *  mask of none. */
export function maskedApart(one: Pixels, other: Pixels, mask: Uint8Array): number {
  let squares = 0;
  let count = 0;
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (!mask[pixel]) continue;
    count++;
    for (let channel = 0; channel < 3; channel++) {
      const by = one.data[pixel * 4 + channel] - other.data[pixel * 4 + channel];
      squares += by * by;
    }
  }
  return count === 0 ? 0 : Math.sqrt(squares / (count * 3));
}

/** A frame's mean light over a mask's pixels, of 255; 0 over a mask of none. */
export function maskedLight(frame: Pixels, mask: Uint8Array): number {
  let sum = 0;
  let count = 0;
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (!mask[pixel]) continue;
    count++;
    sum += lightAt(frame.data, pixel * 4);
  }
  return count === 0 ? 0 : sum / count;
}

/** What `frame` reads beside `whole` over a mask's pixels. */
export function maskedRead(frame: Pixels, whole: Pixels, mask: Uint8Array): MaskedRead {
  const detail = maskedDetail(whole, mask);
  return {
    kept: detail === 0 ? 0 : maskedDetail(frame, mask) / detail,
    apart: maskedApart(frame, whole, mask),
    lighter: maskedLight(frame, mask) - maskedLight(whole, mask),
  };
}
