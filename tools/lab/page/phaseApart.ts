// How far a frame is from the frame before it once the view's own move is taken out (`upscalePhase.ts`, `lab
// upscale --phase`): the view is moved a whole number of screen pixels, the frame drawn then is moved back by as
// many, and what still differs is what changed for no reason but where the scene's pixels fell: its shimmer as he
// walks. Read in squares of the screen, so a stair's edge or a window's frame is told from the grass beside it.
import type { Pixels } from './letterPixels';

/** A square of the screen and what it reads. */
export interface Square {
  /** its column and row among the squares */
  column: number;
  row: number;
  /** what it reads, of 255 */
  apart: number;
}

/** A pixel's light as shown, of 255. */
const lightAt = (data: Uint8ClampedArray, at: number): number =>
  0.2126 * data[at] + 0.7152 * data[at + 1] + 0.0722 * data[at + 2];

/** How many squares `side` pixels a side a length of `pixels` holds whole. */
export const squaresIn = (pixels: number, side: number): number => Math.floor(pixels / side);

/** how far each way a pixel's difference is averaged with its neighbours' before it's counted: the frame's grain is
 *  a grain a screen pixel, new at each, and averaged over 3 by 3 it falls to a third, where what a scaled scene
 *  changes is as wide as its own pixels, two to four of the screen's */
const SMOOTH_REACH = 1;

/** Two frames' difference in light a pixel, and which pixels both frames hold (1) or one lacks (0). */
interface Differences {
  by: Float32Array;
  held: Uint8Array;
}

/** The light of `moved` at each pixel of `still` less `still`'s there, `moved` brought back by the view's move, and
 *  which pixels have a place in `moved` at all (1) or fall off it (0). */
function differences(still: Pixels, moved: Pixels, across: number, down: number): Differences {
  const by = new Float32Array(still.width * still.height);
  const held = new Uint8Array(still.width * still.height);
  for (let y = 0; y < still.height; y++) {
    const movedY = y + down;
    if (movedY < 0 || movedY >= moved.height) continue;
    for (let x = 0; x < still.width; x++) {
      const movedX = x + across;
      if (movedX < 0 || movedX >= moved.width) continue;
      const at = y * still.width + x;
      by[at] = lightAt(moved.data, (movedY * moved.width + movedX) * 4) - lightAt(still.data, at * 4);
      held[at] = 1;
    }
  }
  return { by, held };
}

/** The mean of the differences round pixel `x`, `y`, `SMOOTH_REACH` each way, over those that are held. */
function smoothedAt(by: Float32Array, held: Uint8Array, width: number, height: number, x: number, y: number): number {
  let sum = 0;
  let count = 0;
  for (let row = Math.max(0, y - SMOOTH_REACH); row <= Math.min(height - 1, y + SMOOTH_REACH); row++) {
    for (let column = Math.max(0, x - SMOOTH_REACH); column <= Math.min(width - 1, x + SMOOTH_REACH); column++) {
      const at = row * width + column;
      sum += by[at] * held[at];
      count += held[at];
    }
  }
  return count > 0 ? sum / count : 0;
}

/**
 * The mean difference in light, of 255, between `still` and `moved` brought back by the view's move (`across`,
 * `down`: where a pixel of `still` shows in `moved`), each pixel's averaged with its neighbours' first
 * (`SMOOTH_REACH`), in each square `side` pixels a side, row by row. A pixel whose place in `moved` is off the
 * frame is left out of its square, and a square with none left reads 0.
 */
export function squaresApart(still: Pixels, moved: Pixels, across: number, down: number, side: number): Float32Array {
  const columns = squaresIn(still.width, side);
  const rows = squaresIn(still.height, side);
  const sums = new Float32Array(columns * rows);
  const counts = new Uint32Array(columns * rows);
  const { by, held } = differences(still, moved, across, down);
  for (let y = 0; y < rows * side; y++) {
    for (let x = 0; x < columns * side; x++) {
      if (held[y * still.width + x] === 0) continue;
      const square = Math.floor(y / side) * columns + Math.floor(x / side);
      sums[square] += Math.abs(smoothedAt(by, held, still.width, still.height, x, y));
      counts[square] += 1;
    }
  }
  return sums.map((sum, square) => (counts[square] > 0 ? sum / counts[square] : 0));
}

/** The squares' readings added up, each of `lists` a move's. */
export function squaresSummed(lists: Float32Array[]): Float32Array {
  const summed = new Float32Array(lists[0].length);
  for (const list of lists) list.forEach((apart, square) => (summed[square] += apart / lists.length));
  return summed;
}

/** What `squares` read over what `floor`'s do (the same moves of a frame drawn at every pixel: its grain, what's
 *  fixed on the screen), none under 0. */
export function overFloor(squares: Float32Array, floor: Float32Array): Float32Array {
  return squares.map((apart, square) => Math.max(0, apart - floor[square]));
}

/** The mean of the squares' readings. */
export function meanOf(squares: Float32Array): number {
  return squares.length > 0 ? squares.reduce((sum, apart) => sum + apart, 0) / squares.length : 0;
}

/** The `count` squares that read most, the worst first, `columns` of them a row. */
export function worstSquares(squares: Float32Array, columns: number, count: number): Square[] {
  const all: Square[] = [];
  squares.forEach((apart, square) => {
    all.push({ column: square % columns, row: Math.floor(square / columns), apart });
  });
  return all.sort((one, other) => other.apart - one.apart).slice(0, count);
}
