// `lab upscale`'s dark specks: each frame it reads (the scene at every pixel, then laid from each share) counted for
// pixels with no light among lit ones (`darkSpecks.ts`). From the retaken pictures of #1256: the meadow at Very
// low's quarter of the pixels was strewn with black dots, each a blade seen edge on whose colour came out under
// none (`rust.grassHeld`), 1 pixel wide in a scene at every pixel and 16 of the screen's at a quarter. Read over the
// frame's lower half, the ground before him: above it a leaf in shade against the sky is a dark pixel among lit ones
// too (78 in a million of the whole frame with the blades held, 261 without).
import { darkSpecks, reachFor, type SpeckPixels } from './darkSpecks';

/** the most of a frame's pixels that may be dark specks, in a million: a lit frame of the village reads none to a
 *  few (the village over the shoulder at Very low: 3 at every pixel, 0 at a quarter), the blades shaded past their
 *  edges 314 and 529 there */
export const SPECKS_MOST = 60;

/** A frame's dark specks: the share of the screen's pixels its scene was drawn at, and how many of a million of its
 *  pixels are specks. */
export interface SpecksRead {
  share: number;
  inMillion: number;
}

/** `frame`'s dark specks over its lower half, its scene drawn at `share` of the screen's pixels each way. */
export function specksOf(frame: SpeckPixels, share: number): SpecksRead {
  const fromRow = Math.floor(frame.height / 2);
  const specks = darkSpecks(frame, reachFor(share), fromRow);
  return { share, inMillion: (specks / (frame.width * (frame.height - fromRow))) * 1e6 };
}

/** A read's share as words: `every pixel`, or `25%`. */
function shareName(read: SpecksRead): string {
  return read.share >= 1 ? 'every pixel' : `${Math.round(read.share * 100)}%`;
}

/** The frames' line: each one's dark specks in a million pixels. */
export function specksLine(reads: SpecksRead[], canary: boolean): string {
  const each = reads.map((read) => `${shareName(read)} ${read.inMillion.toFixed(0)}`);
  const which = canary ? 'the canary, the blades shaded past their edges' : 'as the game draws it';
  return `  dark specks among lit pixels of the frame's lower half, in a million (${which}): ${each.join(', ')}`;
}

/** The frames with more dark specks than a lit frame has. */
export function specksProblems(reads: SpecksRead[]): string[] {
  const over = reads.filter((read) => read.inMillion > SPECKS_MOST);
  return over.map((read) => {
    const found = `${read.inMillion.toFixed(0)} pixels in a million`;
    return `at ${shareName(read)} the frame has dark specks among lit pixels: ${found}, at most ${SPECKS_MOST}`;
  });
}
