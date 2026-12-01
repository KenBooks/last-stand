// How a tiling picture's edges meet: the step from its last column to its first (and last row to first) against the
// steps between its lines inside. A picture that tiles steps across its edges as it does inside (1 or so); a seam
// steps further (`npm run lab -- maps` judges the map made from it).

/** @typedef {import('./png.mjs').Pixels} Pixels */

/**
 * Each edge's mean step over the median step between lines inside: across u (left to right) and v.
 * @typedef {{ u: number, v: number }} Seams
 */

/** What `seams` found, as the tool prints it. */
export function describeSeams(found) {
  return `edges step ${found.u.toFixed(2)} (u) and ${found.v.toFixed(2)} (v) times the steps inside`;
}

/**
 * A picture's brightness, as floats: the mean of its first three channels (or its one).
 * @param {Pixels} pixels
 * @returns {Float64Array}
 */
export function grey(pixels) {
  const { width, height, channels, data } = pixels;
  const used = Math.min(channels, 3);
  const values = new Float64Array(width * height);
  for (let i = 0; i < values.length; i++) {
    let sum = 0;
    for (let channel = 0; channel < used; channel++) {
      sum += data[i * channels + channel];
    }
    values[i] = sum / used;
  }
  return values;
}

/** The median of `values` (the mean of the middle two of an even count), as numpy's. */
export function median(values) {
  const sorted = Float64Array.from(values).sort();
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Down the columns (`across` 'v', rows' steps) or along the rows ('u', columns' steps) of a `width` by `height` grid:
 * each line's mean step to the next inside, the median of those, and the mean step from the last line to the first.
 */
function edgeOverInside(values, width, height, across) {
  const lines = across === 'u' ? width : height;
  const along = across === 'u' ? height : width;
  const at = (line, position) => (across === 'u' ? values[position * width + line] : values[line * width + position]);
  const steps = new Float64Array(lines - 1);
  for (let line = 0; line < lines - 1; line++) {
    let sum = 0;
    for (let position = 0; position < along; position++) {
      sum += Math.abs(at(line + 1, position) - at(line, position));
    }
    steps[line] = sum / along;
  }
  let edge = 0;
  for (let position = 0; position < along; position++) {
    edge += Math.abs(at(0, position) - at(lines - 1, position));
  }
  const inside = median(steps);
  return edge / along / (inside || 1);
}

/**
 * How `pixels`' edges meet.
 * @param {Pixels} pixels
 * @returns {Seams}
 */
export function seams(pixels) {
  const values = grey(pixels);
  const u = edgeOverInside(values, pixels.width, pixels.height, 'u');
  const v = edgeOverInside(values, pixels.width, pixels.height, 'v');
  return { u, v };
}
