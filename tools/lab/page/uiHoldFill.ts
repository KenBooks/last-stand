// `lab ui`'s `pauseAbandon`: the fill running across Abandon run as it's held, read off the screen where the kit
// draws it. From play: "hold to Abandon run button does not animate when held": the pause menu's tree follows its
// page only when something changes, and the fill, painted in steps by the kit's clock, sent nothing on the frames
// between two of them, so the tree stood at rest with the fill where the hold began. The check read the button's
// `holding` class, which was on all along. Its own canary: the button pictured twice with no frame stepped between
// must change far less than over the frames stepped (a picture lets the kit's pictures load a few frames), or the
// measure reads something else's motion as a fill.
import { boxOf, type Lab } from './lab';
import { changedShare, pixelsIn } from './rustPixels';

/** the frames stepped while held before the fill is read again: half a second of the lab's clock, a quarter of the
 *  hold's two, well short of the short hold's real second */
const FILL_FRAMES = 30;
/** the frames the press's own look is given to ease in before the first picture */
const SETTLE_FRAMES = 10;
/** the least share of the button's pixels the fill must have changed by then (a quarter of its width, tinted) */
const GROWN_LEAST = 0.08;
/** the most the button may change between two pictures with no frame stepped, as a share of what it changes over
 *  the frames stepped (a picture's own few frames: 1.9% against 30.3%) */
const STILL_MOST = 0.25;

/** What the fill's reading found: its line and its problems. */
export interface HoldFillFound {
  line: string;
  problems: string[];
}

/** The button's pixels, as drawn. */
function buttonPixels(lab: Lab, button: HTMLElement, label: string): Promise<Uint8ClampedArray> {
  const box = boxOf(button);
  const clip = { x: box.left, y: box.top, width: box.width, height: box.height };
  return pixelsIn(lab, clip, label);
}

/** The fill read across `button` as it's held (the press already down): grown after some frames, and not with none. */
export async function holdFillRuns(lab: Lab, button: HTMLElement): Promise<HoldFillFound> {
  // (the press's own look eased in first: the button pressed, its hint taken off)
  await lab.step(SETTLE_FRAMES);
  const start = await buttonPixels(lab, button, 'Abandon run held, at once');
  const again = await buttonPixels(lab, button, 'Abandon run held, no frame on');
  await lab.step(FILL_FRAMES);
  const later = await buttonPixels(lab, button, `Abandon run held, ${FILL_FRAMES} frames on`);
  const still = changedShare(start, again);
  const grown = changedShare(start, later);
  const said = `${(grown * 100).toFixed(1)}% of it changed ${FILL_FRAMES} frames into the hold `
    + `(the canary, no frame between: ${(still * 100).toFixed(1)}%)`;
  const problems: string[] = [];
  if (still > grown * STILL_MOST) problems.push(`pauseAbandon: the button changed with no frame between: ${said}`);
  if (grown < GROWN_LEAST) problems.push(`pauseAbandon: held, its fill stood still: ${said}`);
  return { line: `  the fill as held: ${said}`, problems };
}
