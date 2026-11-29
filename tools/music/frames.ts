// Feature frames: a row of values a moment, row-major, and the few things done with them (pooling, scaling to unit
// length, the cosine between two rows).

/** `count` rows of `width` values. */
export interface Frames {
  count: number;
  width: number;
  values: Float64Array;
}

/** The dot product of row `first` and row `second`. */
export function dotRows(frames: Frames, first: number, second: number): number {
  const { width, values } = frames;
  let sum = 0;
  for (let index = 0; index < width; index++) sum += values[first * width + index] * values[second * width + index];
  return sum;
}

/** Every row scaled to length 1 in place (rows shorter than `least` divided by `least`). */
export function unitRows(frames: Frames, least = 1e-9): Frames {
  const { count, width, values } = frames;
  for (let row = 0; row < count; row++) {
    let squares = 0;
    for (let index = 0; index < width; index++) squares += values[row * width + index] ** 2;
    const length = Math.max(Math.sqrt(squares), least);
    for (let index = 0; index < width; index++) values[row * width + index] /= length;
  }
  return frames;
}

/** Each `size` rows averaged into one (rows past the last whole group dropped), then scaled to length 1. */
export function pooled(frames: Frames, size: number): Frames {
  const count = Math.floor(frames.count / size);
  const width = frames.width;
  const values = new Float64Array(count * width);
  for (let row = 0; row < count; row++) {
    for (let member = 0; member < size; member++) {
      const from = (row * size + member) * width;
      for (let index = 0; index < width; index++) values[row * width + index] += frames.values[from + index];
    }
    for (let index = 0; index < width; index++) values[row * width + index] /= size;
  }
  return unitRows({ count, width, values });
}
