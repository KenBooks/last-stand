// `lab upscale --phase`: what of a scaled scene changes as the view moves less than one of its own pixels (from play
// at 25%: "there is grass shimmer on below 100%... when walking", the hall's stairs, a column's foot, a window's
// frame). A scene drawn at a quarter of the screen's pixels each way holds four screen pixels in each of its own, and
// what is thinner than that (a blade, a stair's edge, a glazing bar) falls on a pixel in one frame and between two in
// the next. So the view is moved a whole number of screen pixels, by its projection alone (no parallax: the frame is
// the same scene a pixel aside), the frame drawn then is moved back, and what still differs from the frame before is
// read in squares of the screen (`phaseApart.ts`), over what a scene drawn at every pixel reads moved the same (its
// grain, a grain a screen pixel, and what's fixed on the screen: the minimap, a label).
import type { Pictured } from './lab';
import type { PerspectiveCamera } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Pixels } from './letterPixels';
import { canvasOf } from './pixels';
import { meanOf, overFloor, squaresApart, squaresIn, squaresSummed, worstSquares, type Square } from './phaseApart';

/** a square's side, in screen pixels: a stair's flight or a window is a few of them at the lab's screen */
export const SQUARE = 48;
/** how many of the worst squares a laying's line names */
const WORST = 6;
/** the most a scene drawn at every pixel may read moved a screen pixel and back, of 255: its grain and the screen's
 *  own marks read about 1; over this the view's move wasn't the frame's, and nothing was measured */
const FLOOR_MOST = 4;
/** how much of what one filtered read's laying reads (main's, the softest there is) the game's may read: a sharper
 *  laying shows more of what the scene's own pixels change (before the hall 1.29 times at 75%, 1.13 at 50%, 1.09
 *  at 25%), and with its maps read finer than those pixels it read 1.5 to 1.7 times, the stairs, the stone's
 *  edges, the windows' frames and the grass crawling as he walked */
export const PHASE_MOST = 1.35;
/** how far over the filtered read's the game's may read whatever the ratio, of 255: where both read under one
 *  (Medium's 75%: 0.53 and 0.71) a ratio judges a tenth of a level (the finer read, the canary's, is 0.47 to 2
 *  over it) */
const PHASE_SLACK = 0.3;
/** a square's reading at which the picture marks it whole, of 255 */
const MARKED_WHOLE = 12;

/** What a way of drawing the scene reads as the view moves: each square's, and their mean, of 255. */
export interface PhaseRead {
  squares: Float32Array;
  apart: number;
}

/** A share's readings: the scene at every pixel (the floor) and each laying over it. */
export interface PhaseAt {
  share: number;
  /** the moves read, in screen pixels across and down */
  moves: number[];
  floor: PhaseRead;
  filtered: PhaseRead;
  game: PhaseRead;
  /** the frame the game's laying drew before the view moved, for its picture */
  still: Pixels;
}

/** The view's moves a share is read at, in screen pixels across and down together: each place a screen pixel can
 *  have inside a scene pixel but the first (one move at 75% and 50%, three at 25%). */
export function movesAt(share: number): number[] {
  const across = Math.max(2, Math.round(1 / share));
  return Array.from({ length: across - 1 }, (_, index) => index + 1);
}

/** The frame `frameNow` draws with the view moved `by` screen pixels across and down, the view put back after. */
function movedFrame(frameNow: () => Pixels, size: Pixels, by: number): Pixels {
  const camera = G.camera as PerspectiveCamera;
  camera.setViewOffset(size.width, size.height, -by, -by, size.width, size.height);
  try {
    return frameNow();
  } finally {
    camera.clearViewOffset();
  }
}

/** What the scene as it's drawn now reads over `moves`: each moved frame brought back and held to the still one. */
export function phaseRead(frameNow: () => Pixels, moves: number[]): { read: PhaseRead; still: Pixels } {
  const still = frameNow();
  const lists = moves.map((by) => squaresApart(still, movedFrame(frameNow, still, by), by, by, SQUARE));
  const squares = squaresSummed(lists);
  return { read: { squares, apart: meanOf(squares) }, still };
}

/** `read` over the floor's squares. */
function over(read: PhaseRead, floor: PhaseRead): PhaseRead {
  const squares = overFloor(read.squares, floor.squares);
  return { squares, apart: meanOf(squares) };
}

/** Where a square's middle is, as shares of the screen's width and height (what `--close` takes). */
function placeOf(square: Square, frame: Pixels): string {
  const across = ((square.column + 0.5) * SQUARE) / frame.width;
  const down = ((square.row + 0.5) * SQUARE) / frame.height;
  return `${across.toFixed(2)},${down.toFixed(2)}`;
}

/** A share's lines of the report. */
export function phaseLines(at: PhaseAt, canary: boolean): string[] {
  const columns = squaresIn(at.still.width, SQUARE);
  const filtered = over(at.filtered, at.floor);
  const game = over(at.game, at.floor);
  const worst = worstSquares(game.squares, columns, WORST)
    .map((square) => `${placeOf(square, at.still)} ${square.apart.toFixed(1)}`)
    .join('; ');
  const moves = `${at.moves.length} ${at.moves.length === 1 ? 'move' : 'moves'} of a screen pixel`;
  const laidAs = canary ? 'the canary, its maps read three times as fine' : 'as the game lays it';
  return [
    `    as the view moves (${moves}), a frame moved back is off the one before, of 255:`,
    `      the scene at every pixel ${at.floor.apart.toFixed(2)} (its grain, what's fixed on the screen)`,
    `      by one filtered read ${filtered.apart.toFixed(2)} over that, ${laidAs} ${game.apart.toFixed(2)}`,
    `      its worst squares (--close x,y): ${worst}`,
  ];
}

/** What keeps a share's reading from standing: nothing measured, or the game's laying shimmering more than main's. */
export function phaseProblems(at: PhaseAt): string[] {
  const percent = `${Math.round(at.share * 100)}%`;
  if (at.floor.apart > FLOOR_MOST) {
    const read = `${at.floor.apart.toFixed(2)} of 255`;
    const moved = `the scene at every pixel reads ${read} moved a pixel and back`;
    return [`at ${percent} ${moved}: the view's move isn't the frame's`];
  }
  const filtered = over(at.filtered, at.floor).apart;
  const game = over(at.game, at.floor).apart;
  if (game <= Math.max(filtered * PHASE_MOST, filtered + PHASE_SLACK)) return [];
  const told = `${game.toFixed(2)} of 255 as the view moves, one filtered read ${filtered.toFixed(2)}`;
  return [`at ${percent} the game's laying changes ${told}: it shimmers more as he walks`];
}

/** The game's still frame at a share with each square tinted red by what it reads over the floor. */
export function phasePicture(at: PhaseAt): Pictured {
  const canvas = canvasOf(at.still as ImageData);
  const marked = document.createElement('canvas');
  marked.width = canvas.width;
  marked.height = canvas.height;
  const context = marked.getContext('2d')!;
  context.drawImage(canvas, 0, 0);
  const columns = squaresIn(at.still.width, SQUARE);
  over(at.game, at.floor).squares.forEach((apart, square) => {
    const strength = Math.min(1, apart / MARKED_WHOLE);
    if (strength < 0.1) return;
    context.fillStyle = `rgba(255, 0, 40, ${(strength * 0.7).toFixed(2)})`;
    context.fillRect((square % columns) * SQUARE, Math.floor(square / columns) * SQUARE, SQUARE, SQUARE);
  });
  const label = `upscale-${Math.round(at.share * 100)}-phase`;
  const note = 'each square red by how much of it changes as the view moves a screen pixel';
  const tile = { view: 'screen', png: marked.toDataURL('image/png'), width: marked.width, height: marked.height };
  return { label, notes: [note], tiles: [tile] };
}
