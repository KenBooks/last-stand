// The frame as the browser shows it at several loads, for a profile (`profiler.ts`): nothing sent to the GPU, the
// frame cleared and shown, every pixel a flat grey, every surface a plain colour, then the frame as it is with a
// quarter of the canvas's pixels, with nothing drawn over the scene, and whole; then drawn two and three times in
// each of the browser's frames. Each is timed by its interval from one of the browser's frames to the next, with the
// GPU's own time for its frames beside. What's outside the GPU's clock is read two ways (`shownSteps.ts`): by where
// a frame steps from one count of the display's frames to the next, which only bounds it where the display runs
// slower than the frame (the S25's fell to 60 a second through a profile, S293-17EC); and by the GPU's own clock
// between two drawings sent one after the other, the second reaching a GPU still at the first, whose clock then
// stands still only for work of its own that no stamp sees.
import { QUALITY } from '../data/quality';
import { qualityBudget, qualityLevel } from '../core/quality';
import { scenePixels, setRenderQuality } from '../core/renderer';
import { RUST } from '../engine';
import { PIPELINES } from '../engine/pipelinesAside';
import {
  middleOf, stepsOf, stillBetween, type DrawnAgain, type Drawing, type ShownLadder, type ShownRung,
} from './shownSteps';

/** One way of drawing the frame: put in place, and taken back as it was found. */
export interface ShownWay {
  name: string;
  put: (on: boolean) => void;
  /** nothing sent to the GPU in its frames: the browser's own frame, the display's */
  undrawn?: boolean;
  /** the frame drawn more than once in each of the browser's frames, one drawing sent after the other */
  again?: DrawnAgain;
  /** run between two drawings of one frame (a check's: the page slower to send than the GPU to draw) */
  pause?: () => void;
}

/** the engine's tuned numbers a way sets */
type WaySwitch = 'debug' | 'see' | 'sightFog' | 'depthFirst' | 'scene' | 'overDrawn' | 'screenCanvas';

/** A way that sets some of the engine's tuned numbers, each put back to the number it found. */
export function tunedWay(name: string, switches: [WaySwitch, number][], also?: (on: boolean) => void): ShownWay {
  let found: number[] | null = null;
  return {
    name,
    put: (on) => {
      if (on) found = switches.map(([key]) => RUST.tune[key]);
      const back = found;
      switches.forEach(([key, value], at) => {
        if (on) RUST.tune[key] = value;
        else if (back) RUST.tune[key] = back[at];
      });
      also?.(on);
    },
  };
}

/** The scene drawn at a quarter of its pixels, or at the level's own again (as the profile's half is,
 *  `sceneParts.ts`). */
function quarterScene(on: boolean): void {
  const preset = QUALITY[qualityLevel()];
  setRenderQuality(preset, on ? scenePixels() / 4 : qualityBudget());
}

/** The ways the frame is shown, the lightest first: the first, with nothing sent, is the display's own frame. */
export function shownWays(): ShownWay[] {
  return [
    { name: 'nothing sent to the GPU (the page shown again as it stands)', put: () => undefined, undrawn: true },
    tunedWay('no mesh of the scene (the frame cleared and shown, with its particles)', [['scene', 0]]),
    tunedWay('every pixel a flat grey with nothing read, in one pass', [['debug', 10], ['depthFirst', 0]]),
    tunedWay('every surface a plain colour, in one pass',
      [['debug', 3], ['see', 0], ['sightFog', 0], ['depthFirst', 0]]),
    // (the canvas itself at the scene's fewer pixels, `rust.screenCanvas` 0: what the browser pays by the canvas's
    // pixels to show it goes down with the GPU's own work, where a scene alone made smaller left the canvas whole)
    tunedWay('the frame as it is, the canvas at a quarter of its pixels', [['screenCanvas', 0]], quarterScene),
    tunedWay('the frame as it is, nothing drawn over the scene (no label, outline, panel)', [['overDrawn', 0]]),
    { name: 'the frame as it is', put: () => undefined },
    // (drawn again: the second drawing reaches a GPU still at the first, and its clock between the two is its own
    // work no stamp sees, whatever the display's rate; a quarter of the canvas says whether that goes by its pixels)
    { name: 'the frame as it is, drawn twice in each of the browser\'s frames', put: () => undefined,
      again: { draws: 2, of: WHOLE_CANVAS } },
    { name: 'the frame as it is, drawn three times in each', put: () => undefined,
      again: { draws: 3, of: WHOLE_CANVAS } },
    { ...tunedWay('the frame as it is, the canvas at a quarter of its pixels, drawn twice in each',
      [['screenCanvas', 0]], quarterScene), again: { draws: 2, of: QUARTER_CANVAS } },
  ];
}

/** the canvases the ways that draw again draw onto, as their rungs are read together (`unseenOf`) */
const WHOLE_CANVAS = 'the canvas whole';
const QUARTER_CANVAS = 'the canvas at a quarter of its pixels';

/** the frames a way is drawn before it's timed (and again once its pipelines are made), the frames it's timed over,
 *  and the most frames waited after them for the GPU's last times (40 timed after 6, its 10 rungs were 14 s of a
 *  phone's minute: `PROFILE_BUDGET_MS`) */
export const LADDER_TURNS = { settle: 4, made: 2, frames: 30, tail: 8 };

/** What a ladder is measured with: the profile's own draw, frames and clock. */
export interface LadderOptions {
  /** one frame of the game sent to the GPU, not waited for */
  draw: () => void;
  /** the browser's next frame */
  nextFrame: () => Promise<void>;
  /** the clock the intervals are read by (ms) */
  clock: () => number;
  /** throws where the profile was cancelled */
  check: () => void;
  /** told after each timed frame, with the way's name */
  counted: (way: string) => void;
  /** whether the engine's pipelines are all made, waited for */
  settled: () => Promise<boolean>;
  ways?: ShownWay[];
  /** what the page puts over the scene, hidden while the ladder is timed (as the frame as shown is) and shown after */
  hidden?: { change: (on: boolean) => void }[];
}

/** The frames a ladder of `ways` counts (`LadderOptions.counted`): each way's frames settling and timed. */
export const ladderFrames = (ways: ShownWay[]): number =>
  ways.length * (LADDER_TURNS.settle + LADDER_TURNS.made + LADDER_TURNS.frames);

/** What a ladder of `ways` draws, in frames of the profile's own: each way's frames, a way drawn twice in each of
 *  the browser's frames counted twice (the S25's frame drawn three times took three frames' time), its tail half
 *  waited. The profile sets it aside from its time before its parts share the rest (`PROFILE_BUDGET_MS`). */
export const ladderLoad = (ways: ShownWay[]): number => ways.reduce((sum, way) => sum
  + (way.undrawn ? 1 : way.again?.draws ?? 1)
  * (LADDER_TURNS.settle + LADDER_TURNS.made + LADDER_TURNS.frames + LADDER_TURNS.tail / 2), 0);

/** One way as timed: its frames' intervals, the GPU's time for one, and each drawing where it's drawn again. */
interface Timed {
  name: string;
  intervals: number[];
  gpu: number | null;
  again?: DrawnAgain;
  drawings?: Drawing[];
  /** the pipelines made for it */
  made: number;
  lost?: string;
}

/** A rung not timed, with why. */
const lostRung = (name: string, lost: string): Timed => ({ name, intervals: [], gpu: null, made: 0, lost });

/** One drawing as sent: the browser's frame it was drawn in, when, and its number on the GPU's clock (0: not
 *  stamped, or no engine). */
interface Sent {
  shown: number;
  sentAt: number;
  stamped: number;
}

/** The last frame drawn's number on the GPU's clock (0: not stamped, or no engine). */
const stampedNow = (): number => RUST.bridge?.levels.gpuClock().frame ?? 0;

/** The GPU's times come back since last asked, put in `times` by their frame's number: [its time, when it began]. */
function collect(times: Map<number, [ms: number, began: number]>): void {
  for (const [frame, ms, began] of RUST.bridge?.levels.clockTimes() ?? []) {
    if (ms > 0) times.set(frame, [ms, began]);
  }
}

/** `sent` with the GPU's times of those whose stamps have come back. */
function drawingsOf(sent: Sent[], times: Map<number, [number, number]>): Drawing[] {
  return sent.map(({ shown, sentAt, stamped }) => {
    const time = stamped > 0 ? times.get(stamped) : undefined;
    return time ? { shown, sentAt, ms: time[0], began: time[1] } : { shown, sentAt };
  });
}

/** `way`, already in place, drawn until it has settled and timed over `LADDER_TURNS.frames` frames. */
async function timedInPlace(way: ShownWay, options: LadderOptions): Promise<Timed> {
  const direct = RUST.bridge?.levels.direct;
  const draws = way.again?.draws ?? 1;
  const sent: Sent[] = [];
  let shown = 0;
  const frame = async (): Promise<void> => {
    await options.nextFrame();
    options.check();
    if (way.undrawn) return;
    shown += 1;
    for (let drawn = 0; drawn < draws; drawn++) {
      if (drawn) way.pause?.();
      const sentAt = options.clock();
      options.draw();
      sent.push({ shown, sentAt, stamped: stampedNow() });
    }
  };
  for (let settle = 0; settle < LADDER_TURNS.settle; settle++) {
    await frame();
    options.counted(way.name);
  }
  if (!way.undrawn) {
    if (!(await options.settled())) return lostRung(way.name, 'its pipelines were still compiling');
    // (another way of drawing than the frame's own would be priced: a canvas the engine can't draw straight onto)
    if (RUST.bridge?.levels.direct !== direct) return lostRung(way.name, 'the engine left its way of drawing for it');
  }
  // (counted drawn or not: the profile's plan counts each way's alike)
  for (let made = 0; made < LADDER_TURNS.made; made++) {
    if (!way.undrawn) await frame();
    options.counted(way.name);
  }
  // (the drawings before these let go, and their times with them: those of these are kept by their numbers)
  sent.length = 0;
  const times = new Map<number, [number, number]>();
  collect(times);
  times.clear();
  const intervals: number[] = [];
  let last = options.clock();
  for (let timed = 0; timed < LADDER_TURNS.frames; timed++) {
    await frame();
    const now = options.clock();
    intervals.push(now - last);
    last = now;
    collect(times);
    options.counted(way.name);
  }
  // (a frame's time comes back a few frames after it: drawn on meanwhile, as the GPU clocks down left idle)
  const timedSoFar = (): number => sent.filter((one) => times.has(one.stamped)).length;
  const stampedAny = (): boolean => sent.some((one) => one.stamped > 0);
  for (let tail = 0; tail < LADDER_TURNS.tail && stampedAny() && timedSoFar() < sent.length / 2; tail++) {
    await frame();
    collect(times);
  }
  const drawings = drawingsOf(sent, times);
  const gpu = drawings.flatMap((drawing) => (drawing.ms === undefined ? [] : [drawing.ms]));
  return {
    name: way.name, intervals, gpu: gpu.length ? middleOf(gpu) : null, made: 0, again: way.again, drawings,
  };
}

/** `way` put in place, timed and taken back; one that throws is a rung not timed, the rest measured all the same. */
async function timedWay(way: ShownWay, options: LadderOptions): Promise<Timed> {
  const made = PIPELINES.made;
  try {
    way.put(true);
    const timed = await timedInPlace(way, options);
    return { ...timed, made: PIPELINES.made - made };
  } catch (error) {
    // (a cancelled profile's throw goes on up)
    options.check();
    return lostRung(way.name, (error as Error).message);
  } finally {
    way.put(false);
  }
}

/** The mean of `values` (0 for none). */
function meanOf(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

/** The display's frame (ms): the middle interval of the way that sends nothing, else the least middle of any. */
function displayStep(timed: Timed[], ways: ShownWay[]): number {
  const undrawn = timed.find((rung, at) => ways[at].undrawn && rung.intervals.length);
  if (undrawn) return middleOf(undrawn.intervals);
  const middles = timed.filter((rung) => rung.intervals.length).map((rung) => middleOf(rung.intervals));
  return middles.length ? Math.min(...middles) : 0;
}

/** A way as timed, as the report's rung: its intervals against the display's frame, and where it draws again, what
 *  the GPU's clock did between its drawings. */
function rungOf(timed: Timed, step: number): ShownRung {
  const rung: ShownRung = {
    name: timed.name,
    frame: meanOf(timed.intervals),
    frames: timed.intervals.length,
    gpu: timed.gpu,
    made: timed.made,
    steps: stepsOf(timed.intervals, step),
    lost: timed.lost,
  };
  if (!timed.again || timed.lost) return rung;
  return { ...rung, again: timed.again, ...stillBetween(timed.drawings ?? []) };
}

/** The frame shown each of the ways, one after another: each way's interval, GPU time and count of the display's
 *  frames. Every way is taken back as it was found, a cancelled profile's too. */
export async function shownLadder(options: LadderOptions): Promise<ShownLadder> {
  const ways = options.ways ?? shownWays();
  const timed: Timed[] = [];
  for (const part of options.hidden ?? []) part.change(false);
  try {
    for (const way of ways) timed.push(await timedWay(way, options));
  } finally {
    for (const part of options.hidden ?? []) part.change(true);
    // (two frames as the game draws them, so the last way's change is gone from the screen)
    options.draw();
    await options.nextFrame();
    options.draw();
  }
  const step = displayStep(timed, ways);
  return { step, rungs: timed.map((rung) => rungOf(rung, step)) };
}
