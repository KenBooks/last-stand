// `lab ui`'s `villageMapSwap` state (`uiStates/villageMapSwap.ts`): what he held, out of his sight as the map takes its
// place in his hands and as it comes back. It was put away where his arms stood and back in his hand as the sheet
// went, the ranger's bow there from nowhere (from the owner: "weapon should not suddenly appear", "right now ranger's
// bow just appears in his hand, looks odd"); his arms swing it down out of his sight first now, and bring it back up
// after (`LOWER` in `src/entities/heldMap.ts`, from the owner: "weapon goes down, map unfolds... and reverse, map
// folds, weapon goes up"). Read frame by frame through the swing, as he takes the map out and as he puts it away:
// - what he held: whatever hangs from his wrists but his hands (what the map puts out of sight);
// - its pixels: those the frame drawn in plain colours changes in as it's hidden, read each frame it's shown;
// - put away: its pixels on the last frame drawn before it went; back: its pixels on the first frame it's drawn again;
// - seen moving: the frames it's shown with its pixels more than a tenth off those it shows at rest (as it stood before
//   the map came, and as it stands once the map has gone), as the review read the fighter's axe gone in 6 frames,
//   "nearly all of its visible travel within 6 frames", "the axe vanishes on opening and snaps into view on closing".
import { G } from '../../../src/state';
import { HELD_TIME, LOWER_TIME, setVillageMap } from '../../../src/ui/villageMap';
import type { Node } from '../../../src/engine/api/index.ts';
import type { Lab, Pictured } from './lab';
import { handPixels, plainFrame } from './uiSkinDark';

/** the game's frames a second, as the lab steps them */
const FRAME_RATE = 60;
/** the frames of his arms' swing down before the sheet comes, or up after it's gone (`LOWER_TIME` in
 *  `ui/villageMap.ts`): the held map's frames (`uiVillageMapHeld.ts`, `uiVillageMapArms.ts`) are counted from its end */
export const SWING_FRAMES = Math.round(LOWER_TIME * FRAME_RATE);
/** frames for the map to come out or go away in his hands whole (the swing and the sheet, `HELD_TIME`, and some) */
const SWAP_FRAMES = SWING_FRAMES + 80;
/** the most of what he held that may be seen as it goes or comes back (pixels): the frame's grain alone, as a single
 *  pixel came and went from run to run on the same code at the end of the warrior's swing (1, then 0, `nowhere`).
 *  Put away where his arms stood (the canary), the bow showed 3000 to 21000 pixels as it went */
const SEEN_MOST = 20;
/** the fewest frames what he held must be seen moving as it goes and as it comes back: an even swing over 0.4 s
 *  showed the fighter's axe going in 4 frames, and the review called it a vanish. Eased in over 0.5 s it's 10 (its
 *  pixels 91 thousand to 63 over 7 frames, then out at the screen's foot in 2), the bow's 17: counted with the
 *  frame's grain (a few pixels where nothing is), they read 13 to 16 from run to run on the same code */
const MOVING_LEAST = 9;
/** a frame shows it moving where its pixels are more than this share off those it shows at rest (and more than the
 *  frame's grain, `SEEN_MOST`) */
const MOVED = 0.1;
/** the swing pictured every this many frames */
const PICTURE_EVERY = 3;

/** its canary: what he held put away where his arms stood, none of the swing */
export const MAP_SWAP_CANARY = {
  name: 'what he held seen going',
  what: 'his arms not swung down before what he held is put away',
};

/** what he held as the frames went: its pixels on each frame it was shown, and the frame it went or came back */
interface Swap {
  /** the frames read, and its pixels on each (null: not shown) */
  seen: (number | null)[];
  /** the frame it was put away or came back at (null: it never did) */
  at: number | null;
  /** its pixels on the frame drawn before it went, or the first it was drawn again, and where they lay */
  edge: number;
  where: string;
  /** its pixels at rest: before the map came, or once it had gone */
  rest: number;
}

/** what of the frame what he held showed: its pixels, and where they lay in words */
interface Seen {
  pixels: number;
  where: string;
}

/** what he held as the map came out and as it went away; null where his hands held nothing */
export interface SwapRead {
  out: Swap;
  back: Swap;
  things: number;
}

/** What hangs from his wrists but his hands: what the map puts out of his sight. */
function heldThings(): Node[] {
  const { joints, hands } = G.player.model;
  if (!joints || !hands) return [];
  const own: Node[] = [hands.L.vis, hands.R.vis];
  return [...joints.handL.children, ...joints.handR.children].filter((thing) => !own.includes(thing));
}

/** Whether all of `things` are shown. */
const shown = (things: Node[]): boolean => things.length > 0 && things.every((thing) => thing.visible);

/** How many of the frame's pixels `things` show (what hiding them changes in the frame drawn in plain colours), and
 *  where they lie. */
function pixelsOf(lab: Lab, things: Node[]): Seen {
  const plain = plainFrame(lab);
  for (const thing of things) thing.visible = false;
  const without = plainFrame(lab);
  for (const thing of things) thing.visible = true;
  const mask = handPixels(plain, without);
  return { pixels: mask.reduce((sum, pixel) => sum + pixel, 0), where: whereIn(mask, plain.width, plain.height) };
}

/** Where the set pixels of `mask` lie, a canvas `width` by `height` read from its bottom row up, in words (shares
 *  of the screen across from its left and down from its top). */
function whereIn(mask: Uint8Array, width: number, height: number): string {
  let left = width, right = -1, top = height, bottom = -1;
  mask.forEach((pixel, at) => {
    if (!pixel) return;
    const x = at % width;
    const down = height - 1 - Math.floor(at / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, down);
    bottom = Math.max(bottom, down);
  });
  if (right < 0) return 'nowhere';
  const share = (value: number, whole: number): string => (value / whole).toFixed(2);
  return `across ${share(left, width)} to ${share(right, width)}, down ${share(top, height)} to ${share(bottom, height)}`;
}

/** The map stepped toward `open` frame by frame, what he held read each frame it's shown: put away (`open`) or back. */
async function swapRead(lab: Lab, open: boolean, things: Node[]): Promise<Swap> {
  setVillageMap(open);
  const swap: Swap = { seen: [], at: null, edge: 0, where: 'nowhere', rest: 0 };
  let last: Seen | null = shown(things) ? pixelsOf(lab, things) : null;
  if (open && last) swap.rest = last.pixels;
  for (let frame = 1; frame <= SWAP_FRAMES; frame++) {
    await lab.step(1);
    const now = shown(things) ? pixelsOf(lab, things) : null;
    swap.seen.push(now ? now.pixels : null);
    const edge = open ? (last !== null && now === null ? last : null) : (last === null && now !== null ? now : null);
    if (swap.at === null && edge) {
      swap.at = frame;
      swap.edge = edge.pixels;
      swap.where = edge.where;
    }
    last = now;
  }
  if (!open && last) swap.rest = last.pixels;
  return swap;
}

/** The frames `swap` shows what he held moving: shown, and its pixels more than `MOVED` off those it shows at rest. */
function movingFrames(swap: Swap): number {
  const moved = (pixels: number | null): boolean => pixels !== null && pixels > SEEN_MOST
    && Math.abs(pixels - swap.rest) > MOVED * swap.rest;
  return swap.seen.filter(moved).length;
}

/** What he held read as the map comes out of his hands' way and as it goes away, the map put away first; null where
 *  his hands hold nothing. */
export async function mapSwapRead(lab: Lab): Promise<SwapRead | null> {
  setVillageMap(false);
  await lab.step(SWAP_FRAMES);
  const things = heldThings().filter((thing) => thing.visible);
  if (!shown(things)) return null;
  const out = await swapRead(lab, true, things);
  const back = await swapRead(lab, false, things);
  return { out, back, things: things.length };
}

/** Its pixels in thousands on each frame it's seen moving, each led by its frame (`12:94`). */
function movingInWords(swap: Swap): string {
  const moving = swap.seen.map((pixels, index) => ({ pixels, frame: index + 1 }))
    .filter((read) => read.pixels !== null && read.pixels > SEEN_MOST
      && Math.abs(read.pixels - swap.rest) > MOVED * swap.rest);
  return moving.map((read) => `${read.frame}:${Math.round(read.pixels! / 1000)}`).join(' ') || 'none';
}

/** The frames from which it's out of sight, as a share of its most: its pixels each frame till it went, in words. */
function seenInWords(swap: Swap): string {
  const shownFrames = swap.seen.map((pixels, frame) => ({ pixels, frame: frame + 1 }))
    .filter((read): read is { pixels: number; frame: number } => read.pixels !== null);
  if (!shownFrames.length) return 'never shown';
  const most = shownFrames.reduce((best, read) => (read.pixels > best.pixels ? read : best));
  const clear = shownFrames.filter((read) => read.pixels === 0).map((read) => read.frame);
  const clearFrom = clear.length ? `, none of it from frame ${clear[0]} to ${clear[clear.length - 1]}` : '';
  return `${most.pixels} pixels at the most (frame ${most.frame})${clearFrom}`;
}

/** A swap read in lines. */
export function mapSwapLines(read: SwapRead | null): string[] {
  if (!read) return ['  what he held as the map comes and goes: nothing in his hands'];
  const went = read.out.at === null ? 'never put away' : `put away at frame ${read.out.at}, ${read.out.edge} pixels `
    + `of it seen the frame before (${SEEN_MOST} at the most, ${read.out.where})`;
  const came = read.back.at === null ? 'never back' : `back at frame ${read.back.at} of the map going, ${read.back.edge} `
    + `pixels of it seen as it came (${SEEN_MOST} at the most, ${read.back.where})`;
  return [
    `  what he held (${read.things} things) as the map comes: ${went}; shown ${seenInWords(read.out)}`,
    `  and as it goes: ${came}; shown ${seenInWords(read.back)}`,
    `  seen moving ${movingFrames(read.out)} frames going and ${movingFrames(read.back)} coming back `
      + `(${MOVING_LEAST} at the least, its pixels ${read.out.rest} and ${read.back.rest} at rest)`,
    `    going, its thousands of pixels by frame: ${movingInWords(read.out)}`,
    `    coming back: ${movingInWords(read.back)}`,
  ];
}

/** What's wrong with a swap read, each led by the canary's name. */
export function mapSwapProblems(read: SwapRead | null): string[] {
  if (!read) return [];
  const problems: string[] = [];
  if (read.out.at === null || read.back.at === null) {
    problems.push(`${MAP_SWAP_CANARY.name}: what he held was ${read.out.at === null ? 'never put away' : 'never back'}`);
  }
  if (read.out.at !== null && read.out.edge > SEEN_MOST) {
    problems.push(`${MAP_SWAP_CANARY.name}: what he held was put away with ${read.out.edge} pixels of it seen, at `
      + `frame ${read.out.at} of the map coming (${SEEN_MOST} at the most)`);
  }
  if (read.back.at !== null && read.back.edge > SEEN_MOST) {
    problems.push(`${MAP_SWAP_CANARY.name}: what he held came back with ${read.back.edge} pixels of it seen, at `
      + `frame ${read.back.at} of the map going (${SEEN_MOST} at the most)`);
  }
  for (const [swap, way] of [[read.out, 'going'], [read.back, 'coming back']] as const) {
    const frames = movingFrames(swap);
    if (frames >= MOVING_LEAST) continue;
    problems.push(`${MAP_SWAP_CANARY.name}: what he held was seen moving ${frames} frames ${way} `
      + `(${MOVING_LEAST} at the least)`);
  }
  return problems;
}

/** The frames of his arms' swing: those from the map's call to his arms down, pictured every `PICTURE_EVERY`. */
function swingFrames(): number[] {
  const frames: number[] = [];
  for (let frame = PICTURE_EVERY; frame <= SWING_FRAMES; frame += PICTURE_EVERY) frames.push(frame);
  return frames;
}

/** The frames the lab's clock has stepped since `from` (its `performance.now`). */
const framesSince = (from: number): number => Math.round((performance.now() - from) / window.__labClock.frame);

/** Pictures the map's frames from now at each of `frames` it hasn't passed yet, each named `name` and the frame it
 *  shows: a picture steps a frame or more to take (`lab.screen`: the kit made whole), so it's named by the clock,
 *  and the steps before the next are those still to go. Counted by the frames asked for, the pictures of the swing
 *  were each further on than their names said (the axe gone in the one named frame 12, in sight till frame 20). */
export async function picturedAt(lab: Lab, frames: number[], name: string): Promise<Pictured[]> {
  const from = performance.now();
  const pictured: Pictured[] = [];
  for (const at of frames) {
    const ahead = at - framesSince(from);
    if (ahead < 0) continue;
    await lab.step(ahead);
    const shot = await lab.screen(`${name}`);
    pictured.push({ ...shot, label: `${name}, frame ${framesSince(from)}` });
  }
  return pictured;
}

/** His arms' swing pictured as the map comes (what he held going down) and as it goes (coming back up after the sheet
 *  has gone), the map put away first. */
export async function mapSwapPictures(lab: Lab): Promise<Pictured[]> {
  setVillageMap(false);
  await lab.step(SWAP_FRAMES);
  setVillageMap(true);
  const going = await picturedAt(lab, swingFrames(), 'going down');
  await lab.step(SWAP_FRAMES);
  setVillageMap(false);
  const sheetGone = Math.round(HELD_TIME * FRAME_RATE);
  const back = await picturedAt(lab, [sheetGone, ...swingFrames().map((frame) => sheetGone + frame)], 'coming up');
  await lab.step(SWAP_FRAMES);
  return [...going, ...back];
}

/** What he held read as the map comes and goes, its problems led by the state's name. */
export async function mapSwapCheck(lab: Lab): Promise<{ lines: string[]; problems: string[] }> {
  const read = await mapSwapRead(lab);
  return { lines: mapSwapLines(read), problems: mapSwapProblems(read).map((problem) => `villageMapSwap: ${problem}`) };
}

/** The swap read with none of his arms' swing (its canary), the swing put back. */
export async function mapSwapPlanted(lab: Lab): Promise<string[]> {
  if (!window.__tune || !window.__tuned) throw new Error('lab: villageMapSwap: this game can\'t be tuned');
  const kept = window.__tuned('mapLower.swing');
  window.__tune('mapLower.swing', [0]);
  const problems = mapSwapProblems(await mapSwapRead(lab));
  window.__tune('mapLower.swing', kept);
  return problems;
}
