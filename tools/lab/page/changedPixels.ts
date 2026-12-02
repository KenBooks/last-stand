// tools/lab changedPixels: how many pixels of two pictures of one box differ past a frame's grain (`quest`'s card,
// read with it shown against without it). Pure, so its test runs in Node.

/** how far apart a pixel's channels must be (summed, of 255 each) to count as changed: past a frame's grain */
export const CHANGED_BY = 48;

/** A picture's channels, four a pixel (an `ImageData`'s `data`, or any array of them). */
export interface Pixels { data: ArrayLike<number> }

/** The pixels of two pictures of one box that differ past a frame's grain. */
export function changedPixels(one: Pixels, other: Pixels): number {
  let count = 0;
  for (let at = 0; at < one.data.length; at += 4) {
    const apart = Math.abs(one.data[at] - other.data[at]) + Math.abs(one.data[at + 1] - other.data[at + 1])
      + Math.abs(one.data[at + 2] - other.data[at + 2]);
    if (apart > CHANGED_BY) count++;
  }
  return count;
}
