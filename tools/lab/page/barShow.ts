// `lab barshow`: the bottom bar's own pixels frame by frame after something shows it anew, the first time against
// the times after. From the owner, of a bar the lab's counts of unpainted pictures called whole: "it still visibly
// redraws on full screen toggle and when first shown", "compare how it redraws on 2nd time when pressing I, vs
// first/cold draw". So this reads the frame as drawn: the strip along the window's foot each frame after the event,
// each held to the frame the bar settles on, over the pixels the bar itself draws (the strip with the bar shown
// against hidden). A frame after the first that is still apart from the settled one is a redraw the player sees.
// The events: the bag opened by I on the square, where no bar has been drawn on the page yet (the bar's first
// show: every picture of it painted for the first time), and again; in the yard, where the bar shows already,
// the bag opened and shut by I (the bar made again at the width its panel leaves); and the window
// going full screen and coming back (another scale of the HUD each way), each played cold and then again. The
// page starts as a window on a larger screen (`BAR_SCREEN`: the lab's own screen is its window), as a player's does,
// so the full screen's pieces are made ahead. Read first with a set of pieces for one scale alone, every change
// to full screen and back drew a tenth of the bar (its orbs, rails and tubes) from the other size's pieces,
// stretched, for 13 to 15 frames.
import { perfClock } from '../../../src/core/perfClock';
import { render } from '../../../src/core/renderer';
import { BAR_ORNAMENTS } from '../../../src/ui/bottomBar';
import { BAR_SCREEN } from '../../../src/ui/barPiecesAhead';
import { SCULPT_PLANT, sculptedSets } from '../../../src/ui/barPieceStore';
import { PAINT_PLANT } from '../../../src/ui/kit/kitCounts';
import { openPanels } from '../../../src/ui/menus';
import { CHANGED_BY } from './changedPixels';
import { realWait, type Lab, type Pictured, type Report, type Screen, type Tile } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { closeVillageHud, openVillageHud, standOnTheSquare } from './uiVillageHud';

/** what `lab barshow` takes */
export interface BarShowOptions {
  canary: boolean;
}

// 1920 by 1080 fullscreen and the reported 1920 by 912 window, both at 125% display scaling.
const FULL: Screen = { width: 1536, height: 864, ratio: 1.25 };
const WINDOW: Screen = { ...FULL, height: 730 };
/** the share of the window's height, from its foot, the bar is read in */
const STRIP = 0.3;
/** the frames read after an event, and the browser's time between two (ms: a worker's pieces come on it) */
const WATCHED = 40;
const FRAME_MS = 16;
/** the frames stepped for the bar to settle before an event */
const SETTLE = 6;
/** the draws at one moment before the mask's two are read: the engine's first after a change isn't its steady one */
const STEADY_DRAWS = 3;
/** what the page's clock adds each time it's read (ms): a slow device's, on which a frame's paints run out of
 *  their time after the few every frame is given (the lab's own clock stands still within a frame) */
const CLOCK_STEP_MS = 2;
/** the share of the bar's pixels a frame may be apart from the settled one and count as the same picture (the
 *  glass's see-through parts over a world that moves as the camera glides to the bag's view); the least a fault
 *  was read at is 9.5% */
const SAME_WITHIN = 0.01;
/** the frames stepped at the most for the pieces of the window's scale and the full screen's to be made */
const MADE_MOST = 400;
/** how far the bar must change a pixel of the frame for the pixel to count as the bar's (the sum of its three
 *  channels' steps, of 765): its metal, glass, icons and words, not the soft shadows it lays on the ground, through
 *  which the world shows and moves */
const BAR_BY = 48;
/** the frames after an event's first that may still be apart: none */
const REDRAWS_MOST = 0;

/** What the frames after an event showed. */
interface Watched {
  /** each frame's share of the bar's pixels apart from the settled frame (the first frame is 0) */
  apart: number[];
  /** how many frames passed before every frame after was the settled picture (0: the first frame was) */
  settledAfter: number;
  /** the longest frame, by the browser's clock (ms) */
  longest: number;
  /** how many of the strip's pixels are the bar's */
  barPixels: number;
  /** the first frame, the settled one, and the settled one with the bar's pixels the first had otherwise marked */
  first: ImageData;
  settled: ImageData;
  marked: ImageData;
}

/** the colour a pixel apart is marked in (magenta: nothing of the bar's is) */
const MARK = [255, 0, 255];

/** `settled` with the pixels of `mask` at which `frame` differs from it marked. */
function markedApart(frame: ImageData, settled: ImageData, mask: Uint8Array): ImageData {
  const marked = new ImageData(new Uint8ClampedArray(settled.data), settled.width, settled.height);
  if (frame.width !== settled.width || frame.height !== settled.height) return marked;
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (mask[pixel] && differs(frame, settled, pixel * 4)) marked.data.set(MARK, pixel * 4);
  }
  return marked;
}

/** `image` as a tile of a moment pictured. */
function tileOf(view: string, image: ImageData): Tile {
  return { view, png: canvasOf(image).toDataURL('image/png'), width: image.width, height: image.height };
}

/** An event that redrew, pictured: its first frame, the frame it settled on, and where the two differ. */
function pictured(name: string, watched: Watched): Pictured {
  const tiles = [
    tileOf('first', watched.first),
    tileOf('settled', watched.settled),
    tileOf('apart', watched.marked),
  ];
  return { label: name, tiles, notes: [] };
}

/** The strip along the window's foot as just drawn. */
function strip(): ImageData {
  const top = Math.floor(innerHeight * (1 - STRIP));
  return readOpaque({ left: 0, top, width: innerWidth, height: innerHeight - top });
}

/** How far pixel `at` of two pictures differs: the sum of its three channels' steps. */
function apartBy(one: ImageData, other: ImageData, at: number): number {
  return Math.abs(one.data[at] - other.data[at]) + Math.abs(one.data[at + 1] - other.data[at + 1])
    + Math.abs(one.data[at + 2] - other.data[at + 2]);
}

/** Whether pixel `at` of two pictures differs past a frame's grain. */
function differs(one: ImageData, other: ImageData, at: number): boolean {
  return apartBy(one, other, at) > CHANGED_BY;
}

/** The strip as drawn at this moment with the bar `hidden` or shown: the frame drawn again, the game not stepped. */
function stripWith(hidden: boolean): ImageData {
  BAR_ORNAMENTS.hidden = hidden;
  for (let draw = 0; draw < STEADY_DRAWS; draw++) render();
  return strip();
}

/** The strip's pixels the bar draws: where the strip with the bar hidden differs from it shown by `BAR_BY`, both
 *  drawn at one moment (stepped between the two, the grass behind the bar moved and was counted the bar's). */
function barMask(): Uint8Array {
  const hidden = stripWith(true);
  const shown = stripWith(false);
  const mask = new Uint8Array(shown.width * shown.height);
  for (let pixel = 0; pixel < mask.length; pixel++) mask[pixel] = apartBy(hidden, shown, pixel * 4) > BAR_BY ? 1 : 0;
  return inner(mask, shown.width, shown.height);
}

/** `mask` less its rim: the pixels with all four neighbours in it. A rim's pixel is the bar's antialiased edge,
 *  part the world behind it, and as the camera glides to the bag's view the world there changes (the fountain's
 *  water for the cobbles): the rims alone read 1.0 to 1.1% of the bar apart for up to four frames, in one run of
 *  three, with the first frame and the settled one the same bar to the eye. */
function inner(mask: Uint8Array, width: number, height: number): Uint8Array {
  const kept = new Uint8Array(mask.length);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const at = y * width + x;
      const whole = mask[at] && mask[at - 1] && mask[at + 1] && mask[at - width] && mask[at + width];
      kept[at] = whole ? 1 : 0;
    }
  }
  return kept;
}

/** The share of `mask`'s pixels at which `frame` differs from `settled`. */
function apartShare(frame: ImageData, settled: ImageData, mask: Uint8Array, barPixels: number): number {
  if (frame.width !== settled.width || frame.height !== settled.height) return 1;
  let count = 0;
  for (let pixel = 0; pixel < mask.length; pixel++) {
    if (mask[pixel] && differs(frame, settled, pixel * 4)) count++;
  }
  return count / barPixels;
}

/** `act` done and the frames after it read: each against the one the bar settles on. */
async function watch(lab: Lab, act: () => Promise<void> | void): Promise<Watched> {
  await act();
  const frames: ImageData[] = [];
  let longest = 0;
  for (let frame = 0; frame < WATCHED; frame++) {
    const began = window.__labClock.realNow();
    await lab.step(1);
    longest = Math.max(longest, window.__labClock.realNow() - began);
    frames.push(strip());
    await realWait(FRAME_MS);
  }
  if (sculptedSets().making) {
    throw new Error('lab: barshow: the bar\'s pieces were still being made as the watch ended');
  }
  const settled = frames[frames.length - 1];
  const mask = barMask();
  const barPixels = mask.reduce((sum, bit) => sum + bit, 0);
  if (!barPixels) throw new Error('lab: barshow: no pixel of the strip is the bar\'s');
  const apart = frames.map((frame) => apartShare(frame, settled, mask, barPixels));
  let settledAfter = 0;
  for (let frame = 0; frame < apart.length; frame++) {
    if (apart[frame] > SAME_WITHIN) settledAfter = frame + 1;
  }
  const first = frames[0];
  return { apart, settledAfter, longest, barPixels, first, settled, marked: markedApart(first, settled, mask) };
}

/** An event's line of the report: when the bar settled, and each frame's share apart until then. */
function lineOf(name: string, watched: Watched): string {
  const shares = watched.apart.slice(0, watched.settledAfter).map((share) => `${(share * 100).toFixed(1)}%`);
  const until = watched.settledAfter ? `apart from it till then: ${shares.join(' ')}` : 'whole at once';
  return `${name}: the settled picture from frame ${watched.settledAfter + 1} (${until})`;
}

/** Something that shows the bar anew, and what does it. */
interface BarEvent { name: string; act: () => Promise<void> | void }

/** The bag opened by I on the square, where it brings the bar: the bar's first show on the page, and again (shut
 *  there the bar is gone, so nothing of it is read). */
function squareEvents(lab: Lab): BarEvent[] {
  const again = async (): Promise<void> => {
    openPanels(null);
    await lab.step(SETTLE);
    openPanels('inventory');
  };
  return [
    { name: 'the bar first shown (the bag opened on the square)', act: () => openPanels('inventory') },
    { name: 'the bar shown again (the bag shut and opened on the square)', act: again },
  ];
}

/** The window gone full screen and back with the bag open, where the bar stands in the room the bag's panel
 *  leaves: first in the frame the bag opens (the page goes full screen by itself at a player's first gesture,
 *  `ui/autoFullScreen.ts`: where that is the key I, the bar first shows in the frame the window's size changes). */
function bagScreenEvents(lab: Lab): BarEvent[] {
  const withFullScreen = async (): Promise<void> => {
    openPanels(null);
    await lab.step(SETTLE);
    await lab.showOn(FULL);
    openPanels('inventory');
  };
  return [
    { name: 'the bar shown as the window goes full screen (I a visit\'s first key)', act: withFullScreen },
    { name: 'full screen left with the bag open', act: () => lab.showOn(WINDOW) },
    { name: 'full screen entered with the bag open', act: () => lab.showOn(FULL) },
  ];
}

/** The bag opened and shut by I in the yard, where the bar shows without it, cold and again. */
function bagEvents(): BarEvent[] {
  const bag = (open: boolean) => () => openPanels(open ? 'inventory' : null);
  return [
    { name: 'the bag opened in the yard, cold', act: bag(true) },
    { name: 'the bag shut in the yard, cold', act: bag(false) },
    { name: 'the bag opened in the yard again', act: bag(true) },
    { name: 'the bag shut in the yard again', act: bag(false) },
  ];
}

/** The window gone full screen and back, cold and again. */
function screenEvents(lab: Lab): BarEvent[] {
  const size = (screen: Screen) => () => lab.showOn(screen);
  return [
    { name: 'full screen entered, cold', act: size(FULL) },
    { name: 'full screen left, cold', act: size(WINDOW) },
    { name: 'full screen entered again', act: size(FULL) },
    { name: 'full screen left again', act: size(WINDOW) },
  ];
}

/** the canary's plants: what each is, and the event that must be read as redrawn under it (planted over its own
 *  events alone: a few paints a frame redraws a change of the screen too, whatever pieces are kept) */
const PLANTS = [
  { what: 'a few paints a frame', event: 'the bar first shown' },
  { what: 'the bag\'s room read as the old window left it', event: 'full screen entered with the bag open' },
  { what: 'one set of the bar\'s pieces kept, none made ahead', event: 'full screen entered, cold' },
];

/** The canary's report: every planted fault must be among the problems found, each pictured as it was read. */
function canaryReport(lines: string[], problems: string[], moments: Pictured[]): Report {
  const missed = PLANTS.filter((plant) => !problems.some((problem) => problem.startsWith(plant.event)));
  lines.push(`canaries: ${PLANTS.length - missed.length} of ${PLANTS.length} caught`);
  const unseen = missed.map((plant) => `canary: ${plant.what} went unseen`);
  return { text: lines.join('\n'), problems: unseen, moments };
}

/** Frames stepped, on the browser's time, until the bar's pieces are made for the scale drawn and for the full
 *  screen's ahead (a worker's, a piece a message). */
async function piecesMade(lab: Lab): Promise<void> {
  for (let frame = 0; frame < MADE_MOST; frame++) {
    await lab.step(1);
    await realWait(FRAME_MS);
    const pieces = sculptedSets();
    if (frame >= SETTLE && !pieces.making && !pieces.aheadComing) return;
  }
  throw new Error('lab: barshow: the bar\'s pieces for the window and the full screen were never all made');
}

/** What a run of events showed: the report's lines, each event's longest frame, the problems and their pictures. */
interface Shown { lines: string[]; timings: string[]; problems: string[]; moments: Pictured[] }

/** `events` played in turn, each watched and judged into `shown`. */
async function play(lab: Lab, events: BarEvent[], shown: Shown): Promise<void> {
  for (const event of events) {
    const watched = await watch(lab, event.act);
    shown.lines.push(lineOf(event.name, watched));
    shown.timings.push(`${event.name} ${watched.longest.toFixed(0)}`);
    if (watched.settledAfter <= REDRAWS_MOST) continue;
    shown.problems.push(`${event.name}: ${watched.settledAfter} frames were still apart from the settled picture`);
    shown.moments.push(pictured(event.name, watched));
  }
}

/** The bar's pixels after each event, frame by frame: whole from the first frame, cold as again. */
export async function barShow(lab: Lab, options: BarShowOptions): Promise<Report> {
  const oldScreen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const oldDrawing = lab.drawing;
  const oldClock = perfClock.now;
  const shown: Shown = { lines: [], timings: [], problems: [], moments: [] };
  try {
    lab.drawing = true;
    BAR_SCREEN.said = { width: FULL.width, height: FULL.height };
    await lab.showOn(WINDOW);
    await standOnTheSquare(lab);
    await piecesMade(lab);
    let ms = oldClock();
    perfClock.now = () => ms += CLOCK_STEP_MS;
    PAINT_PLANT.budgeted = options.canary;
    await play(lab, squareEvents(lab), shown);
    PAINT_PLANT.budgeted = false;
    BAR_ORNAMENTS.roomStale = options.canary;
    await play(lab, bagScreenEvents(lab), shown);
    BAR_ORNAMENTS.roomStale = false;
    openPanels(null);
    await lab.showOn(WINDOW);
    await openVillageHud(lab, false);
    await lab.step(SETTLE);
    await play(lab, bagEvents(), shown);
    SCULPT_PLANT.oneSet = options.canary;
    await lab.step(SETTLE);
    await play(lab, screenEvents(lab), shown);
  } finally {
    PAINT_PLANT.budgeted = false;
    SCULPT_PLANT.oneSet = false;
    BAR_SCREEN.said = null;
    BAR_ORNAMENTS.hidden = false;
    BAR_ORNAMENTS.roomStale = false;
    perfClock.now = oldClock;
    openPanels(null);
    closeVillageHud();
    lab.drawing = oldDrawing;
    await lab.showOn(oldScreen);
  }
  const { lines, timings, problems, moments } = shown;
  lines.push(`each event's longest frame, by the browser's clock (ms; not the same twice): ${timings.join(', ')}`);
  if (options.canary) return canaryReport(lines, problems, moments);
  return { text: lines.join('\n'), problems, moments };
}
