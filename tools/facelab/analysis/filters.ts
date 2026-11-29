// Facelab's analysis: the filters the Python stages took from OpenCV: a Gaussian blur, Sobel's gradients, a square
// kernel's opening and closing of a mask, connected pieces, holes filled, and outlines (traced as findContours traced
// a piece's outer border, for its length and area, and drawn as its edge pixels).

import type { Point } from './geometry';
import { Mask } from './mask';
import { Picture } from './picture';

/** an index outside 0..size-1 mirrored back in without repeating the edge (gfedcb|abcdefgh|gfedcba) */
function reflect101(i: number, size: number): number {
  if (size === 1) return 0;
  let k = i;
  for (;;) {
    if (k < 0) k = -k;
    else if (k >= size) k = 2 * size - k - 2;
    else return k;
  }
}

/** a Gaussian's taps for `sigma`, OpenCV's size for floats (8 sigma across, odd), summing to one */
function gaussianTaps(sigma: number): Float64Array {
  const size = Math.round(sigma * 8 + 1) | 1;
  const half = (size - 1) / 2;
  const out = new Float64Array(size);
  let sum = 0;
  for (let i = 0; i < size; i++) {
    out[i] = Math.exp(-((i - half) ** 2) / (2 * sigma * sigma));
    sum += out[i];
  }
  return out.map((value) => value / sum);
}

/** one axis of a picture filtered by `kernel` (centred), the border mirrored */
function filterAxis(picture: Picture, kernel: ArrayLike<number>, axis: 'x' | 'y'): Picture {
  const { width, height, channels } = picture;
  const out = new Picture(width, height, channels, false);
  const half = (kernel.length - 1) / 2;
  const size = axis === 'x' ? width : height;
  const lines = axis === 'x' ? height : width;
  // (each line copied with its mirrored margins, so the taps need no test)
  const padded = new Float64Array(size + 2 * half);
  const taps = Float64Array.from(kernel);
  const stride = axis === 'x' ? channels : width * channels;
  for (let l = 0; l < lines; l++) {
    for (let c = 0; c < channels; c++) {
      const first = axis === 'x' ? l * width * channels + c : l * channels + c;
      for (let i = 0; i < padded.length; i++) padded[i] = picture.data[first + reflect101(i - half, size) * stride];
      for (let i = 0; i < size; i++) {
        let sum = 0;
        for (let k = 0; k < taps.length; k++) sum += taps[k] * padded[i + k];
        out.data[first + i * stride] = sum;
      }
    }
  }
  return out;
}

/** one axis box-averaged over `radius` each side (a running sum), the border mirrored */
function boxAxis(picture: Picture, radius: number, axis: 'x' | 'y'): Picture {
  const { width, height, channels } = picture;
  const out = new Picture(width, height, channels, false);
  const size = axis === 'x' ? width : height;
  const lines = axis === 'x' ? height : width;
  const line = new Float64Array(size);
  const span = 2 * radius + 1;
  for (let l = 0; l < lines; l++) {
    for (let c = 0; c < channels; c++) {
      for (let i = 0; i < size; i++) {
        const index = axis === 'x' ? (l * width + i) * channels + c : (i * width + l) * channels + c;
        line[i] = picture.data[index];
      }
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += line[reflect101(k, size)];
      for (let i = 0; i < size; i++) {
        const index = axis === 'x' ? (l * width + i) * channels + c : (i * width + l) * channels + c;
        out.data[index] = sum / span;
        sum += line[reflect101(i + radius + 1, size)] - line[reflect101(i - radius, size)];
      }
    }
  }
  return out;
}

/** the box filters' radii whose four passes have a Gaussian's spread `sigma` (Kovesi's widths) */
function boxRadii(sigma: number, passes: number): number[] {
  const ideal = Math.sqrt((12 * sigma * sigma) / passes + 1);
  let lower = Math.floor(ideal);
  if (lower % 2 === 0) lower--;
  const upper = lower + 2;
  const excess = 12 * sigma * sigma - passes * lower * lower - 4 * passes * lower - 3 * passes;
  const lowerCount = Math.round(excess / (-4 * lower - 4));
  return Array.from({ length: passes }, (_, i) => ((i < lowerCount ? lower : upper) - 1) / 2);
}

/**
 * A Gaussian blur of spread `sigma` pixels (cv2.GaussianBlur with ksize (0, 0) on floats). Up to 6 pixels it is the
 * Gaussian's own taps; wider (the relief's band-pass on a reference zoomed 4x reaches 180 px, a 1400-tap kernel over
 * 25 million pixels) it is four box filters in a row, whose spread is the same and whose shape is within a few
 * percent of the Gaussian's (Wells 1986).
 */
export function gaussianBlur(picture: Picture, sigma: number): Picture {
  if (sigma <= 6) {
    const kernel = gaussianTaps(sigma);
    return filterAxis(filterAxis(picture, kernel, 'x'), kernel, 'y');
  }
  let out = picture;
  for (const radius of boxRadii(sigma, 4)) out = boxAxis(boxAxis(out, radius, 'x'), radius, 'y');
  return out;
}

/** A Gaussian blur along x alone (a picture one row tall blurred as cv2 blurs it). */
export function gaussianBlurRow(values: number[], sigma: number): number[] {
  const picture = new Picture(values.length, 1, 1, false, Float32Array.from(values));
  return Array.from(filterAxis(picture, gaussianTaps(sigma), 'x').data);
}

/** Sobel's 3x3 gradient along x or y of a one-channel picture (cv2.Sobel, ksize 3), the border mirrored. */
export function sobel(picture: Picture, axis: 'x' | 'y'): Picture {
  const derivative = [-1, 0, 1];
  const smooth = [1, 2, 1];
  const along = filterAxis(picture, axis === 'x' ? derivative : smooth, 'x');
  return filterAxis(along, axis === 'x' ? smooth : derivative, 'y');
}

/** a mask's min (erode) or max (dilate) over a square `size` across, outside counting as on (erode) or off (dilate) */
function squareExtreme(mask: Mask, size: number, kind: 'erode' | 'dilate'): Mask {
  const half = Math.floor(size / 2);
  const outside = kind === 'erode' ? 1 : 0;
  const pick = kind === 'erode' ? Math.min : Math.max;
  const pass = (from: Mask, axis: 'x' | 'y'): Mask => {
    const out = new Mask(from.width, from.height);
    for (let y = 0; y < from.height; y++) {
      for (let x = 0; x < from.width; x++) {
        let value = kind === 'erode' ? 1 : 0;
        for (let k = -half; k < size - half; k++) {
          const sx = axis === 'x' ? x + k : x;
          const sy = axis === 'x' ? y : y + k;
          const inside = sx >= 0 && sy >= 0 && sx < from.width && sy < from.height;
          value = pick(value, inside ? from.data[sy * from.width + sx] : outside);
        }
        out.data[y * from.width + x] = value;
      }
    }
    return out;
  };
  return pass(pass(mask, 'x'), 'y');
}

/** A mask opened by a square `size` across (erode then dilate: specks smaller than it go). */
export function open(mask: Mask, size: number): Mask {
  return squareExtreme(squareExtreme(mask, size, 'erode'), size, 'dilate');
}

/** A mask closed by a square `size` across (dilate then erode: gaps narrower than it fill). */
export function close(mask: Mask, size: number): Mask {
  return squareExtreme(squareExtreme(mask, size, 'dilate'), size, 'erode');
}

/** A mask's pieces, 8-connected: each pixel's piece (0 off, 1.. on) and each piece's area. */
export interface Pieces {
  labels: Int32Array;
  count: number;
  areas: number[];
}

/** a mask's 8-connected pieces, numbered in the order their first pixel comes row by row (cv2.connectedComponents) */
export function pieces(mask: Mask): Pieces {
  const { width, height } = mask;
  const labels = new Int32Array(width * height);
  const areas = [0];
  const queue = new Int32Array(width * height);
  let count = 0;
  for (let start = 0; start < labels.length; start++) {
    if (!mask.data[start] || labels[start]) continue;
    count++;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    labels[start] = count;
    let area = 0;
    while (head < tail) {
      const at = queue[head++];
      area++;
      const x = at % width;
      const y = (at - x) / width;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (mask.data[next] && !labels[next]) {
            labels[next] = count;
            queue[tail++] = next;
          }
        }
      }
    }
    areas.push(area);
  }
  return { labels, count, areas };
}

/** The mask of one piece. */
export function pieceMask(mask: Mask, found: Pieces, label: number): Mask {
  return Mask.where(mask.width, mask.height, (i) => found.labels[i] === label);
}

/** The mask with its holes filled: every off pixel not reached from the border through off pixels (4-connected). */
export function fillHoles(mask: Mask): Mask {
  const { width, height } = mask;
  const outside = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let tail = 0;
  const seed = (i: number) => {
    if (mask.data[i] || outside[i]) return;
    outside[i] = 1;
    queue[tail++] = i;
  };
  for (let x = 0; x < width; x++) {
    seed(x);
    seed((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    seed(y * width);
    seed(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const at = queue[head];
    const x = at % width;
    if (x > 0) seed(at - 1);
    if (x < width - 1) seed(at + 1);
    if (at >= width) seed(at - width);
    if (at < (height - 1) * width) seed(at + width);
  }
  return Mask.where(width, height, (i) => !outside[i]);
}

/** The mask's largest 8-connected piece with its holes filled (the side outline's). */
export function largestPiece(mask: Mask): Mask {
  const found = pieces(mask);
  if (found.count < 1) throw new Error('nothing found against the background');
  let best = 1;
  for (let k = 2; k <= found.count; k++) if (found.areas[k] > found.areas[best]) best = k;
  return fillHoles(pieceMask(mask, found, best));
}

/** The mask's edge pixels: on, with a 4-neighbour off or the picture's edge beside them (an outline to draw). */
export function edgePixels(mask: Mask): Point[] {
  const out: Point[] = [];
  for (let y = 0; y < mask.height; y++) {
    for (let x = 0; x < mask.width; x++) {
      if (!mask.on(x, y)) continue;
      if (!mask.on(x - 1, y) || !mask.on(x + 1, y) || !mask.on(x, y - 1) || !mask.on(x, y + 1)) out.push([x, y]);
    }
  }
  return out;
}

// Moore's neighbourhood, clockwise from the west (y down)
const AROUND: Point[] = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];

/**
 * Each 8-connected piece's outer border, traced pixel to pixel (findContours' RETR_EXTERNAL, CHAIN_APPROX_NONE):
 * Moore's tracing from its first pixel row by row, round until it comes back into that pixel the way it first left.
 */
export function outerContours(mask: Mask): Point[][] {
  const found = pieces(mask);
  const seen = new Set<number>();
  const out: Point[][] = [];
  for (let i = 0; i < found.labels.length; i++) {
    const label = found.labels[i];
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push(traceFrom(found, mask.width, mask.height, i % mask.width, Math.floor(i / mask.width), label));
  }
  return out;
}

/** a piece's outer border from its first pixel (its top row's leftmost) */
function traceFrom(found: Pieces, width: number, height: number, x0: number, y0: number, label: number): Point[] {
  const isPiece = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && found.labels[y * width + x] === label;
  const contour: Point[] = [[x0, y0]];
  // (it was entered from the west: the search round it starts just after that)
  let x = x0;
  let y = y0;
  let from = 0;
  let firstStep = -1;
  for (let guard = 0; guard < 4 * width * height; guard++) {
    let step = -1;
    for (let k = 1; k <= 8; k++) {
      const d = (from + k) % 8;
      if (isPiece(x + AROUND[d][0], y + AROUND[d][1])) {
        step = d;
        break;
      }
    }
    // (a lone pixel)
    if (step < 0) return contour;
    if (x === x0 && y === y0) {
      // (back in the first pixel, leaving it the way it first did: round)
      if (firstStep >= 0 && step === firstStep) break;
      if (firstStep < 0) firstStep = step;
    }
    x += AROUND[step][0];
    y += AROUND[step][1];
    contour.push([x, y]);
    // (the next search starts just past the pixel it came from, seen from the new one)
    from = (step + 4) % 8;
  }
  // (the start pixel closes the loop: it isn't repeated)
  if (contour.length > 1 && contour.at(-1)![0] === x0 && contour.at(-1)![1] === y0) contour.pop();
  return contour;
}

/** A closed contour's length (cv2.arcLength, closed): steps of 1 or the square root of 2. */
export function contourLength(contour: Point[]): number {
  let sum = 0;
  for (let i = 0; i < contour.length; i++) {
    const [ax, ay] = contour[i];
    const [bx, by] = contour[(i + 1) % contour.length];
    sum += Math.hypot(bx - ax, by - ay);
  }
  return sum;
}

/** A closed contour's area by the shoelace formula (cv2.contourArea). */
export function contourArea(contour: Point[]): number {
  let sum = 0;
  for (let i = 0; i < contour.length; i++) {
    const [ax, ay] = contour[i];
    const [bx, by] = contour[(i + 1) % contour.length];
    sum += ax * by - bx * ay;
  }
  return Math.abs(sum) / 2;
}
