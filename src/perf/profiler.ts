// The profiler (the pause menu's Performance tab: Profile): what each part of the frame costs on the player's own
// device, where they stand. No harness can play a phone's GPU: the lab's phone (`perf --device`) drew the forest by a
// bonfire at 79 fps where the owner's phone drew 35 (a phone's GPU throws away its fast path on cut-out leaves and
// blending, a desktop's doesn't). So the game times itself: its frames are held (`holdFrames`), and the frame as it
// stands is drawn again and again with each part taken out and put back in turns (`sceneParts.ts`), each frame waited
// out on the GPU (its queue's work done) and timed by the page's clock, or by the engine's own. In turns, the
// device's heat and clocks fall on both sides alike. The result is shown, and sent with the player's consent as a
// performance report (`consent.ts` `sendProfile`), where `lab trace` reads it.
import { G } from '../state';
import { holdFrames } from '../core/frameLoop';
import { drawEveryFrame } from '../core/stillFrame';
import { render } from '../core/renderer';
import { RUST, rustSwitching } from '../engine';
import { keepAwake } from './awake';
import { gpuParts, type GpuParts } from './gpuParts';
import { gpuDone, pipelinesMade } from '../core/webgpu';
import { frameParts, type ScenePart } from './sceneParts';
import { frameSent, framesAhead } from './gpuAhead';
import { engineDevice } from '../engine/pipelinesAside';

/** How the turns run: their rounds, a side's frames in each, and the frames drawn untimed after each change. */
export interface ProfileTurns {
  rounds: number;
  frames: number;
  settle: number;
}

/** a phone's: 6 rounds of 3 frames a side, 1 settling (432 frames, some 14 s at 30 a second): short turns, swapped
 *  often, so the GPU's clocks drifting fall on both sides alike (5 frames a side read the whole frame 3.5 to 7.8 ms
 *  from part to part) */
export const PROFILE_TURNS: ProfileTurns = { rounds: 6, frames: 3, settle: 1 };

// (the report's lines are `profileReport.ts`'s: named here too for what read them from this module)
export { profileLines } from './profileReport';

/** A part's cost: the frame's median time with it and without (ms). */
export interface PartCost {
  name: string;
  on: number;
  off: number;
  /** how far its cost is known (ms): the standard error of its rounds' differences, each round its own with and
   *  without. A phone's profile read the same frame 14.4 to 32.1 ms from part to part as its GPU's clock moved, a
   *  part that draws nothing -0.4 ms, and every part's cost was written as if exact (report TPRV-JMH7) */
  error?: number;
  /** the programs (WebGPU's pipelines) made while it was timed: each was a wait in its first frame */
  compiled?: number;
  /** why it wasn't measured (none of its rounds timed whole, or switching it threw): listed so, never as a 0 */
  lost?: string;
}

/** What the profiler found: the frame as it stands, and each part's cost, the costliest first. */
export interface Profile {
  /** the frame's median time with everything in it (ms) */
  frame: number;
  /** the sections that failed whole (the GPU's breakdown, the page's parts), each with why: the rest were measured */
  failed?: SectionFailed[];
  /** how long the profile took, start to end (s) */
  seconds: number;
  /** the programs compiled while it ran, WebGPU's pipelines made (its parts must keep the scene's: each compiled
   *  is a wait) */
  compiled: number;
  /** what drew it: WebGL, WebGPU, or WebGPU with its GPU-driven drawing (`?meshlets=1`) */
  renderer: string;
  /** WebGPU's: the pipelines a draw made while it ran, each holding its frame up (made by a part's first frame,
   *  which is never timed; the rest are made beside the frames, their objects left out until they are) */
  compiledAtDraw?: number;
  /** whether its frames were timed by the GPU's own timestamps (WebGPU's, `passesSinceLastRead`), not the page's
   *  clock round a wait */
  gpuTimed?: boolean;
  /** whether the Rust engine's GPU clock stopped answering partway (`ENGINE_WAIT_FRAMES`): the frames after it were
   *  drawn and waited for, and its parts' costs mix the two ways */
  clockStopped?: boolean;
  /** on the Rust engine: the frames whose time the clock never gave back, and how the last was lost (the part, the
   *  clock's state, the GPU's frames still to finish) */
  clockLost?: { frames: number; last: string };
  /** on the Rust engine: the share of the browser's frames the profile waited through with no frame drawn in them
   *  (a GPU left idle clocks down, and its times read slow and uneven) */
  idle?: number;
  /** on the Rust engine: the most frames the GPU had still to finish as the profile drew one (`AHEAD_MOST`) */
  ahead?: number;
  parts: PartCost[];
  /** the parts that can't be timed on this renderer, and why (said in the report in place of their cost) */
  untimed?: { name: string; why: string }[];
  /** the frame as the browser shows it, from one of its frames to the next (ms), with the page's parts in it shown
   *  and hidden (`ProfileOptions.pageParts`): what putting the page together costs, which a draw waited for leaves
   *  out */
  shown?: { frame: number; parts: PartCost[] };
  /** on the Rust engine: the frame's time by its parts, each timed within the one frame (`gpuParts.ts`) */
  byParts?: GpuParts;
}

/** the turns of a page's part: its frames' intervals step by the display's refresh, so more of them, and averaged */
export const PAGE_TURNS: ProfileTurns = { rounds: 3, frames: 8, settle: 2 };

/** How far a profile is: the frames drawn, of all it draws, and the part being timed. */
export interface ProfileProgress {
  done: number;
  total: number;
  part: string;
}

/** What a profile is asked: its turns, a canary (the frame drawn twice, as a part), and where it says how far it is. */
export interface ProfileOptions {
  turns?: ProfileTurns;
  /** the parts timed, in place of the frame's and the lit shading's (the developer panel's checkboxes) */
  parts?: ScenePart[];
  /** a part that draws the frame twice: it must read about twice the frame */
  canary?: boolean;
  /** told after each frame how far the profile is */
  onProgress?: (progress: ProfileProgress) => void;
  /** asked before each frame: true stops the profile (it throws `ProfileCancelled`), every part put back */
  cancelled?: () => boolean;
  /** the clock the frames are timed by (ms): the page's, or a harness's own (the lab's page clock stands still) */
  clock?: () => number;
  /** the browser's next frame, each timed frame drawn in one (the lab's own: its page queues the game's) */
  nextFrame?: () => Promise<void>;
  /** what the page puts over the scene (its panels, the pause menu's blur), each timed by the frame's interval as the
   *  browser shows it, with it shown and hidden: the browser's own work putting the page together, which the scene's
   *  parts (a draw waited for) don't see */
  pageParts?: ScenePart[];
  /** run in each frame a page's part is timed in (the lab's canary: work the interval must see) */
  eachPageFrame?: () => void;
  /** a harness's canary: on the Rust engine, nothing drawn in the frames a time is waited through, as it was */
  idleBetween?: boolean;
  /** a harness's: on the Rust engine, the frames drawn in each of the browser's frames a time is waited through
   *  (`drawsBetween`, 1) while the GPU has fewer than `aheadMost` still to finish (`AHEAD_MOST`); the canary's
   *  more and no limit, as it was, and its GPU falls behind */
  drawsBetween?: number;
  aheadMost?: number;
  /** a harness's: on the Rust engine, each frame meant to be timed left undrawn, as the S25's engine left one
   *  untimed as the scene's size changed (DWW8-JGN5): the frames drawn while it waits must be timed in its place */
  dropTimed?: boolean;
}

/** Thrown by `profile` when it was cancelled. */
/** Thrown by a timed frame once the engine's GPU clock has stopped answering: the profile ends there, its parts
 *  timed so far kept. Timed on by drawing and waiting, the rest read a share of the GPU's time (the S25's hall 3 ms a
 *  frame where its GPU took 37 to 42, AV7M-K08V) and were listed as costs. */
class ClockStopped extends Error {}

export class ProfileCancelled extends Error {
  constructor() {
    super('the profile was cancelled');
  }
}

/** the name of the canary's part */
export const CANARY_PART = 'canary: the frame drawn twice';

/** Waits for the GPU to finish the frame: its queue's work done, as a frame is never waited for by a read
 *  (`gpuDone`). */
async function waitForGpu(): Promise<void> {
  await gpuDone(G.renderer);
}

/** The renderer drawing the game, as a profile names it. */
const RENDERER_NAME = 'the Rust engine (Bulwark)';

/** The pipelines the engine has made so far. */
const compiledSoFar = (): number => RUST.pipelines.made;

/** The browser's next frame: one timed frame each, so the page paints, answers touches and shows the progress
 * between them (drawn back to back, a phone's GPU had no time to show the page, and Chrome offered to kill it). */
const browserFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** The median of `values`. */
function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
}

/** The mean of `values` (a frame's interval steps by the display's refresh: its median would be one step or the
 *  next). */
function meanOf(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

/** A frame's time (ms), or its time to come (the engine's timestamps, read beside the draws after it). */
type Took = number | Promise<number>;

/** A frame drawn and timed: waited out on the GPU, or its time by the engine's clock to come. */
type TimedDraw = () => Promise<Took>;

/** A frame's draw: the game's `render`, or the canary's two (a promise on WebGPU: the GPU waited for between them). */
type Draw = () => void | Promise<void>;

/** `draw` as a frame drawn in the browser's next frame, waited out on the GPU, and timed by `clock` (ms); stopped
 * when `cancelled`, and `counted` after each. */
function timing(draw: Draw, options: ProfileOptions, counted: () => void): TimedDraw {
  const clock = options.clock ?? (() => performance.now());
  const nextFrame = options.nextFrame ?? browserFrame;
  return async () => {
    await nextFrame();
    if (options.cancelled?.()) throw new ProfileCancelled();
    const start = clock();
    await draw();
    await waitForGpu();
    const took = clock() - start;
    counted();
    return took;
  };
}

/** the browser's frames an engine's profile waited through, and those of them it drew nothing in; and whether the
 *  engine's clock stopped answering in it (`stopped`: the rest of the profile drawn and waited for) */
const ENGINE_FRAMES = { waited: 0, idle: 0, stopped: false, ahead: 0, lost: 0, lostInRow: 0, lastLost: '' };

/** the frames in a row whose time may be lost before the clock is taken to have stopped: taken so at the first, a
 *  phone's profile was drawn and waited for from its first or sixth part on (QFA5-YBEH, 05WE-PT6Y), where that
 *  way read a quarter of the clock's time, while its clock answered in play before and after */
const LOST_IN_ROW_MOST = 3;

/**
 * The frames the GPU may have still to finish for the profile to draw another between its timed ones. Drawn in every
 * one of the browser's frames whatever, a phone's GPU, slower than its screen's frames, had more queued each frame
 * (the game's own frames 5 to 8 ahead there), the timed frame's time came back behind them all, past the wait, and
 * the profile took the clock to have stopped after its first part (report QFA5-YBEH: then drawn and waited for, its
 * frame read 3.1 ms where the clock had it at 12.8, and no breakdown).
 */
const AHEAD_MOST = 2;

/** `draw` counted as a frame sent to the engine's GPU (`gpuAhead.ts`): the game's own frames are held meanwhile. */
function sentFrame(draw: () => void): () => void {
  return () => {
    draw();
    frameSent((engineDevice() as { queue?: Parameters<typeof frameSent>[0] } | null)?.queue);
  };
}

/** `draw` drawn `times` over while the GPU has fewer than `most` frames to finish (`AHEAD_MOST`), the most it
 *  had kept in `ENGINE_FRAMES.ahead`; whether any was drawn. */
function drawnUnlessBehind(draw: () => void, times = 1, most = AHEAD_MOST): boolean {
  let drawn = false;
  for (let one = 0; one < times && framesAhead() < most; one++) {
    ENGINE_FRAMES.ahead = Math.max(ENGINE_FRAMES.ahead, framesAhead());
    draw();
    drawn = true;
  }
  return drawn;
}

/** the most of the browser's frames a frame's time is waited for from the Rust engine's clock before it's taken to
 *  have stopped answering: a time comes back a few frames after its frame. Waited 240 frames twice a timed frame, a
 *  phone whose clock went quiet mid-profile stood at 0% with "about 3068 s left" (from play: "it froze up completely
 *  with time going up, and progress at 0%") */
const ENGINE_WAIT_FRAMES = 30;

/** the browser's frames after which a frame's time, not come back with the clock free, is taken as never coming, and
 *  another frame drawn to be timed in its place: a time comes back a frame or two after its frame */
const OVERDUE_FRAMES = 6;

/**
 * `draw` as a frame of the Rust engine's, timed by the engine's own GPU clock (its timestamps round the whole
 * frame: the shadow's pass, the scene, the passes after it). The engine times one frame at a time, its stamps
 * read back a few of the browser's frames later, and a frame drawn meanwhile isn't timed: so the clock is waited
 * free, the frame drawn, and its time waited for. three's own timestamps, which timed the frames before, read
 * nothing of the engine's: every part of a profile read 0.0 ms (a phone's, report H37Q-PEYK).
 */
function engineTiming(draw: () => void, draws: () => number, options: ProfileOptions, counted: () => void,
  where: () => string): TimedDraw {
  const nextFrame = options.nextFrame ?? browserFrame;
  const clock = () => RUST.bridge!.levels.gpuClock();
  // (the frame drawn in each of the browser's frames while a time is waited for, as the game draws it: the clock
  // takes a frame at a time and leaves these untimed. Drawn only when timed, the GPU sat idle for the frames
  // between and a phone's clocked down and up under it: the same frame read 36 ms and 10 ms within one profile,
  // a part cost more than the whole frame and a dozen read less than nothing, report 37SH-N7E7)
  // (`overdue`: the reads to wait past, the frame meant to be timed overdue)
  const between = async (overdue?: number): Promise<void> => {
    await nextFrame();
    if (options.cancelled?.()) throw new ProfileCancelled();
    ENGINE_FRAMES.waited++;
    // (a frame waited through with nothing drawn is idle whether its time has come back or not: counted only while
    // the clock was busy, a GPU whose times come back within a frame read none idle, and the lab's canary of it
    // failed on a desktop's)
    // (drawn while the clock is busy, and while it's free with the frame meant to be timed overdue and no time come
    // back: that frame was never stamped, and the next one drawn is. Drawn only while it was busy, a frame the engine
    // left untimed was waited for in vain: the S25's profile lost its first part so, as the scene's size changed
    // (DWW8-JGN5: "the clock free after 30 frames, the GPU 0 frames behind"), and timed the rest drawn and waited
    // for, 3 ms where it showed 41. Drawn free at once, frames no one waited for took the clock, and a profile
    // took 231 s where it took 41)
    const now = clock();
    const wanted = now.busy || (overdue !== undefined && now.reads === overdue);
    if (options.idleBetween) ENGINE_FRAMES.idle++;
    else if (wanted) drawnUnlessBehind(draw, options.drawsBetween, options.aheadMost);
  };
  return async () => {
    // (a clock that stopped answering times nothing more: the profile ends, `ClockStopped`)
    if (ENGINE_FRAMES.stopped) throw new ClockStopped();
    await nextFrame();
    if (options.cancelled?.()) throw new ProfileCancelled();
    // (the canary's two draws each timed and added: its second, drawn while the first's time was on its way, wasn't
    // timed at all, and the frame drawn twice read 1.08 times once)
    let took = 0;
    for (let drawn = 0; drawn < draws(); drawn++) {
      for (let frames = 0; frames < ENGINE_WAIT_FRAMES && clock().busy; frames++) await between();
      const before = clock().reads;
      if (!options.dropTimed) draw();
      let frames = 0;
      for (; frames < ENGINE_WAIT_FRAMES && clock().reads === before; frames++) {
        await between(frames >= OVERDUE_FRAMES ? before : undefined);
      }
      if (clock().reads === before) {
        const now = clock();
        ENGINE_FRAMES.lost++;
        ENGINE_FRAMES.lostInRow++;
        ENGINE_FRAMES.lastLost = `at ${where()}: the clock ${now.busy ? 'busy' : 'free'} after ${frames} frames, `
          + `${now.reads} read, the GPU ${framesAhead()} frames behind`;
        if (ENGINE_FRAMES.lostInRow >= LOST_IN_ROW_MOST) {
          ENGINE_FRAMES.stopped = true;
          throw new ClockStopped();
        }
        // (a frame whose time was lost is a sample missing, never one timed another way: `costOf` does without it)
        return Number.NaN;
      }
      ENGINE_FRAMES.lostInRow = 0;
      took += clock().ms;
    }
    counted();
    return took;
  };
}

/** `draw` as a frame drawn in the browser's next frame, timed by its interval from the frame before, as the browser
 *  shows it (nothing waited for: the browser puts the page together meanwhile); stopped when `cancelled`. */
function shownTiming(draw: Draw, options: ProfileOptions, counted: () => void): TimedDraw {
  const clock = options.clock ?? (() => performance.now());
  const nextFrame = options.nextFrame ?? browserFrame;
  let last = clock();
  return async () => {
    await nextFrame();
    if (options.cancelled?.()) throw new ProfileCancelled();
    const now = clock();
    const interval = now - last;
    last = now;
    void draw();
    options.eachPageFrame?.();
    counted();
    return interval;
  };
}

/** The frames a profile draws: each part's turns, then the frame alone. */
function framesOf(parts: number, turns: ProfileTurns): number {
  return parts * (1 + turns.rounds * 2 * (turns.settle + turns.frames)) + turns.frames * 2;
}

/** the most waits of `PIPELINE_LOOK_MS` for a part's own pipelines before it's timed (about 5 s) */
const PIPELINE_LOOKS = 160;
const PIPELINE_LOOK_MS = 30;

/**
 * The frame drawn once without `part`, and the engine's pipelines it asked for waited for: a part that draws with
 * pipelines of its own (the depth drawn first taken out: each opaque thing drawn whole, which the engine makes only
 * as a place is first asked for, Bulwark c9e506c) made them in its first turns, and the draws left out while they
 * compiled were timed as the part's saving. Waited by the browser's timers, never the page's clock (the lab's
 * stands still within a frame).
 */
async function partPipelinesMade(part: ScenePart, timedFrame: TimedDraw): Promise<void> {
  part.change(false);
  await timedFrame();
  if (!RUST.bridge) return;
  for (let look = 0; look < PIPELINE_LOOKS && (RUST.pipelines.compiling > 0 || rustSwitching()); look++) {
    await new Promise((done) => setTimeout(done, PIPELINE_LOOK_MS));
    // (a switch of the lit shaders' making is made by a frame once its pipelines are: `plainSet.ts`)
    if (rustSwitching() && RUST.pipelines.compiling === 0) await timedFrame();
  }
}

/** `part`'s cost in turns: settled after each change, then timed (`average`: the median of a draw waited for, the
 *  mean of intervals), left on. */
async function costOf(part: ScenePart, timedFrame: TimedDraw, turns: ProfileTurns,
  average: (values: number[]) => number = medianOf): Promise<PartCost> {
  const on: Took[] = [];
  const off: Took[] = [];
  try {
    await partPipelinesMade(part, timedFrame);
    for (let round = 0; round < turns.rounds; round++) {
      for (const state of [true, false]) {
        part.change(state);
        for (let frame = 0; frame < turns.settle; frame++) await timedFrame();
        const times = state ? on : off;
        for (let frame = 0; frame < turns.frames; frame++) times.push(await timedFrame());
      }
    }
  } finally {
    if (part.restore) part.restore();
    else part.change(true);
  }
  const [with_, without] = [await Promise.all(on), await Promise.all(off)];
  const kept = timedRounds(with_, without, turns);
  if (!kept.rounds) return { name: part.name, on: Number.NaN, off: Number.NaN, lost: 'its GPU times lost in every round' };
  const keptTurns = { ...turns, rounds: kept.rounds };
  const error = errorOf(kept.on, kept.off, keptTurns, average);
  return { name: part.name, on: average(kept.on), off: average(kept.off), error };
}

/** The rounds of a part's frames each of whose frames was timed, with and without: a round with a time lost (the
 *  engine's clock didn't answer it) is left out whole, so the rest keep their pairs. */
function timedRounds(on: number[], off: number[], turns: ProfileTurns): { on: number[]; off: number[]; rounds: number } {
  const kept = { on: [] as number[], off: [] as number[], rounds: 0 };
  for (let round = 0; round < turns.rounds; round++) {
    const from = round * turns.frames;
    const sides = [on.slice(from, from + turns.frames), off.slice(from, from + turns.frames)];
    if (!sides.every((side) => side.every(Number.isFinite))) continue;
    kept.on.push(...sides[0]);
    kept.off.push(...sides[1]);
    kept.rounds++;
  }
  return kept;
}

/** A section of a profile that failed whole, and why: the profile's other sections are measured all the same. */
export interface SectionFailed {
  section: string;
  why: string;
}

/** Whether `error` ends more than the part or section it was thrown in: a cancel ends the profile, the GPU's clock
 *  stopping all it times. */
function endsMore(error: unknown): boolean {
  return error instanceof ProfileCancelled || error instanceof ClockStopped;
}

/** `part`'s cost, or, where measuring it threw, the part listed as not measured with why, every part put back by
 *  `costOf` meanwhile: one part that throws as it's switched took the whole profile with it. */
async function partAlone(part: ScenePart, measure: () => Promise<PartCost>): Promise<PartCost> {
  try {
    return await measure();
  } catch (error) {
    if (endsMore(error)) throw error;
    return { name: part.name, on: Number.NaN, off: Number.NaN, lost: `it threw: ${(error as Error).message}` };
  }
}

/** `measure`d, or `undefined` with the section named in `failed` where it threw: the profile's other sections go
 *  on. A cancel still ends the profile. */
async function sectionAlone<T>(section: string, failed: SectionFailed[],
  measure: () => Promise<T>): Promise<T | undefined> {
  try {
    return await measure();
  } catch (error) {
    if (error instanceof ProfileCancelled) throw error;
    failed.push({ section, why: error instanceof ClockStopped ? 'the GPU\'s clock stopped' : (error as Error).message });
    return undefined;
  }
}

/** The costliest part first, those not measured last. */
function byCost(a: PartCost, b: PartCost): number {
  const costOfPart = (part: PartCost) => (part.lost ? Number.NEGATIVE_INFINITY : part.on - part.off);
  return costOfPart(b) - costOfPart(a);
}

/** A part's cost round by round (each round's frames with it less its frames without), and from their spread the
 *  standard error of their median: 1.2533 of the mean's, the spread by the median's distance from the middle one
 *  (times 1.4826, a normal's), which one round the clock jumped in doesn't move. */
function errorOf(on: number[], off: number[], turns: ProfileTurns, average: (values: number[]) => number): number {
  const apart: number[] = [];
  for (let round = 0; round < turns.rounds; round++) {
    const from = round * turns.frames;
    apart.push(average(on.slice(from, from + turns.frames)) - average(off.slice(from, from + turns.frames)));
  }
  if (apart.length < 2) return 0;
  const middle = medianOf(apart);
  const spread = medianOf(apart.map((one) => Math.abs(one - middle)));
  return (1.2533 * 1.4826 * spread) / Math.sqrt(apart.length);
}


/** Profiles the frame as it stands, the game's frames held meanwhile; throws `ProfileCancelled` if cancelled. */
export async function profile(options: ProfileOptions = {}): Promise<Profile> {
  const turns = options.turns ?? PROFILE_TURNS;
  let twice = false;
  // (on WebGPU each draw is a node frame of its own, `renderWebGPU`: three's passes draw their scene once a node frame)
  const once = sentFrame(render);
  // (the canary's second frame drawn once the GPU is done with the first: WebGPU's queue takes it as it's sent, and
  // the second's CPU work ran beside the first's GPU work, read 1.3 times one by the page's clock)
  const draw: Draw = () => {
    once();
    if (!twice) return undefined;
    return waitForGpu().then(once);
  };
  const all = options.parts ?? frameParts();
  const parts = all.filter((part) => !part.untimed);
  const untimed = all.filter((part) => part.untimed).map((part) => ({ name: part.name, why: part.untimed! }));
  if (options.canary) parts.push({ name: CANARY_PART, change: (on) => { twice = on; } });
  const pageParts = options.pageParts ?? [];
  const pageFrames = pageParts.length ? framesOf(pageParts.length, PAGE_TURNS) : 0;
  const progress: ProfileProgress = { done: 0, total: framesOf(parts.length, turns) + pageFrames, part: '' };
  const counted = () => {
    progress.done += 1;
    options.onProgress?.(progress);
  };
  // (the Rust engine's frames by its own clock, where the browser gives it one: a first time has come back)
  const engineTimed = !!RUST.bridge && RUST.bridge.levels.gpuClock().reads > 0;
  const waitedFrame = timing(draw, options, counted);
  const timedFrame = engineTimed
    ? engineTiming(once, () => (twice ? 2 : 1), options, counted, () => progress.part)
    : waitedFrame;
  const now = options.clock ?? (() => performance.now());
  const started = now();
  const programs = compiledSoFar();
  const atDraw = pipelinesMade().atDraw;
  ENGINE_FRAMES.waited = ENGINE_FRAMES.idle = 0;
  ENGINE_FRAMES.stopped = false;
  ENGINE_FRAMES.ahead = 0;
  ENGINE_FRAMES.lost = ENGINE_FRAMES.lostInRow = 0;
  ENGINE_FRAMES.lastLost = '';
  holdFrames(true);
  drawEveryFrame(true);
  // (the screen kept on: a phone left alone through it dims and locks, and its frames stop)
  keepAwake('profile', true);
  try {
    const costs: PartCost[] = [];
    const frames: number[] = [];
    // (a clock that stops ends the parts and the whole frame: what's left is listed as not timed, `stoppedAt`)
    let stoppedAt = '';
    try {
      for (const part of parts) {
        progress.part = part.name;
        const before = compiledSoFar();
        const cost = await partAlone(part, () => costOf(part, timedFrame, turns));
        costs.push({ ...cost, compiled: compiledSoFar() - before });
      }
      // (each part is left in, the canary's too: the whole frame read drawn twice)
      twice = false;
      progress.part = 'the whole frame';
      for (let frame = 0; frame < turns.frames * 2; frame++) frames.push(await timedFrame());
    } catch (error) {
      if (!(error instanceof ClockStopped)) throw error;
      stoppedAt = progress.part;
      twice = false;
      const left = parts.slice(costs.length).map((part) => part.name);
      untimed.push(...left.map((name) => ({ name, why: `not timed: the GPU's clock stopped at ${stoppedAt}` })));
    }
    // (the frame as it stands: its own timed frames, else those of each part with it in, where none came)
    const wholeTimes = frames.filter(Number.isFinite);
    const frame = wholeTimes.length ? medianOf(wholeTimes) : medianOf(costs.filter((cost) => !cost.lost).map((cost) => cost.on));
    progress.part = 'the frame by its parts';
    // (the GPU's own sections need its clock; the page's, timed by the browser's, are measured whatever it did)
    const failed: SectionFailed[] = [];
    const byParts = engineTimed && !ENGINE_FRAMES.stopped
      ? await sectionAlone('the frame by its parts', failed, () => gpuParts(() => drawnUnlessBehind(once),
        options.nextFrame ?? browserFrame, () => options.cancelled?.() ?? false))
      : undefined;
    if (options.cancelled?.()) throw new ProfileCancelled();
    costs.sort(byCost);
    const shownFrame = shownTiming(draw, options, counted);
    const shown = pageParts.length
      ? await sectionAlone('the page\'s parts', failed, () => shownCosts(pageParts, shownFrame, progress))
      : undefined;
    const compiled = compiledSoFar() - programs;
    const seconds = (now() - started) / 1000;
    const compiledAtDraw = pipelinesMade().atDraw - atDraw;
    const renderer = RENDERER_NAME;
    const found = { frame: Number.isFinite(frame) ? frame : 0, seconds, compiled, compiledAtDraw, renderer, parts: costs, untimed, shown };
    const idle = engineTimed ? ENGINE_FRAMES.idle / Math.max(ENGINE_FRAMES.waited, 1) : undefined;
    // (timed by the GPU's clock only where it answered to the end: its frames before it stopped are mixed in)
    const clockStopped = engineTimed && ENGINE_FRAMES.stopped;
    const ahead = engineTimed ? ENGINE_FRAMES.ahead : undefined;
    const clockLost = ENGINE_FRAMES.lost ? { frames: ENGINE_FRAMES.lost, last: ENGINE_FRAMES.lastLost } : undefined;
    const gpuTimed = engineTimed && !clockStopped && !clockLost;
    const sections = failed.length ? failed : undefined;
    return { ...found, gpuTimed, clockStopped, clockLost, idle, ahead, byParts, failed: sections };
  } finally {
    keepAwake('profile', false);
    drawEveryFrame(false);
    holdFrames(false);
  }
}

/** The page's parts timed by the frame's interval as the browser shows it, each hidden but the one timed, then the
 *  frame with all of them hidden. */
async function shownCosts(parts: ScenePart[], shownFrame: TimedDraw,
  progress: ProfileProgress): Promise<Profile['shown']> {
  const costs: PartCost[] = [];
  for (const part of parts) part.change(false);
  try {
    for (const part of parts) {
      progress.part = part.name;
      costs.push(await partAlone(part, () => costOf(part, shownFrame, PAGE_TURNS, meanOf)));
      part.change(false);
    }
    progress.part = 'the frame as shown';
    const frames: number[] = [];
    for (let frame = 0; frame < PAGE_TURNS.settle; frame++) await shownFrame();
    for (let frame = 0; frame < PAGE_TURNS.frames * 2; frame++) frames.push(await shownFrame());
    costs.sort(byCost);
    return { frame: meanOf(frames), parts: costs };
  } finally {
    for (const part of parts) part.change(true);
  }
}
