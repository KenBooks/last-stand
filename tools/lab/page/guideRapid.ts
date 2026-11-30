// `lab guidewalk`'s rapid clicks: a section's entries clicked one a frame, as a player clicks through the foes without
// waiting for a page to show (from play: "if I speed click on foes in guide.... without waiting to load... it lags a
// few seconds for the last one"). Every frame of it is held to 144 a second, and the last entry's page to be made
// within the frames a page is given after its own click: the pages clicked past are left behind, never made.
import type { Lab } from './lab';
import { middleOf } from './lab';
import { stillMaking } from '../../../src/ui/kit/drawn';
import { portraitMade, type Who } from '../../../src/ui/guide/portraits';

/** A frame's time (ms), as `guideWalk.ts` takes it: its step and the layout it left, and its parts over a ms. */
export interface RapidFrame { stepped: number; laid: number; parts: string }

/** What the rapid clicks cost. */
export interface RapidClicks {
  /** what was clicked through (a section's name, and whether its pictures were made first) */
  name: string;
  /** the entries clicked, one a frame */
  clicked: number;
  /** each frame from the first click till the last entry's page was made (ms), and its parts */
  frames: number[];
  parts: string[];
  /** the frames after the last click till its page was made (Infinity: never, within `MOST_FRAMES`) */
  madeIn: number;
  /** the browser's time from the last click till its page was made (ms) */
  madeMs: number;
  /** the browser's time from the last click till its own picture was made (ms; Infinity: not in `PICTURE_MS`) */
  pictureMs: number;
}

/** the longest the last entry's picture is waited for (ms, the browser's clock), and the most a player waits for
 *  it after his last click */
const PICTURE_MS = 10000;
const PICTURE_WAIT_MS = 500;

/** the most frames the last page is waited for */
const MOST_FRAMES = 600;

/** The browser's own clock (ms): the page's `performance.now` is the lab's. */
const realNow = (): number => window.__labClock.realNow();

/** The entries of the open section whose middles lie on the screen, in the list's order: those a mouse reaches
 *  without scrolling. */
function entriesOnScreen(): HTMLElement[] {
  const entries = [...document.querySelectorAll<HTMLElement>('#guide [data-ge]')];
  return entries.filter((entry) => {
    const at = middleOf(entry);
    return at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight;
  });
}

/** Whether the entry `id` is the one marked and its page made whole. */
function shownWhole(id: string): boolean {
  const marked = document.querySelector<HTMLElement>('#guide .gd-entry.active')?.dataset.ge;
  const words = document.querySelector('#guide .gd-page')?.textContent?.trim();
  return marked === id && Boolean(words) && !stillMaking();
}

/** The open section's entries on the screen clicked one a frame (`frame` steps and times one), then frames till the
 *  last one's page is made. */
export async function rapidClicks(lab: Lab, name: string, frame: () => Promise<RapidFrame>): Promise<RapidClicks> {
  const entries = entriesOnScreen();
  if (entries.length < 2) throw new Error(`lab: guidewalk: ${entries.length} entries on the screen to click through`);
  const points = entries.map((entry) => middleOf(entry));
  const frames: number[] = [];
  const parts: string[] = [];
  const timed = async (): Promise<void> => {
    const time = await frame();
    frames.push(time.stepped + time.laid);
    parts.push(time.parts);
  };
  for (const at of points) {
    await lab.click(at);
    await timed();
  }
  const last = entries[entries.length - 1].dataset.ge!;
  const lastAt = realNow();
  let madeIn = Infinity;
  for (let after = 1; after <= MOST_FRAMES; after++) {
    if (shownWhole(last)) {
      madeIn = after - 1;
      break;
    }
    await timed();
  }
  const madeMs = realNow() - lastAt;
  // (its own picture, with every frame of the wait for it held to a frame too)
  while (!portraitMade(last as Who) && realNow() - lastAt < PICTURE_MS) await timed();
  const pictureMs = portraitMade(last as Who) ? realNow() - lastAt : Infinity;
  return { name, clicked: entries.length, frames, parts, madeIn, madeMs, pictureMs };
}

/** A time in ms, as a line says it. */
const ms = (time: number): string => `${time.toFixed(1)} ms`;

/** The rapid clicks' line: what was clicked, the slowest frame, and when the last page was made. */
export function rapidLine(rapid: RapidClicks): string {
  const slowest = rapid.frames.indexOf(Math.max(...rapid.frames));
  const made = Number.isFinite(rapid.madeIn)
    ? `the last page made ${rapid.madeIn} frames after its click (${ms(rapid.madeMs)})`
    : `the last page not made in ${MOST_FRAMES} frames (${ms(rapid.madeMs)})`;
  const over = rapid.frames.filter((time) => time > 1000 / 144).length;
  const picture = Number.isFinite(rapid.pictureMs)
    ? `its picture made ${ms(rapid.pictureMs)} after its click`
    : `its picture not made in ${PICTURE_MS / 1000} s`;
  return `rapid clicks, ${rapid.name}: ${rapid.clicked} entries one a frame; ${made}; ${picture}; slowest frame `
    + `${ms(rapid.frames[slowest])} (frame ${slowest + 1} of ${rapid.frames.length}: ${rapid.parts[slowest]}); `
    + `${over} frames over 6.94 ms`;
}

/** The rapid clicks' problems: a frame over 144 a second, or the last page made later than `madeFrames`. */
export function rapidProblems(rapid: RapidClicks, madeFrames: number): string[] {
  const slow = rapid.frames.some((time) => time > 1000 / 144);
  const late = rapid.madeIn > madeFrames || rapid.pictureMs > PICTURE_WAIT_MS;
  return slow || late ? [rapidLine(rapid)] : [];
}
