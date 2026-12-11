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
//   "nearly all of its visible travel within 6 frames", "the axe vanishes on opening and snaps into view on closing";
// - turned over: how far it has turned to or from his eyes (about their left-right line) over the same frame of the
//   swing with his arms' lift and his wrists' tip left out (`mapLower.lead` 0), at the most among the frames it
//   still stands in the frame's upper three fifths, as the review read the axe and the staff dropping "on a
//   straight vertical rail" with "almost no pitch toward or away from the camera".
import { G } from '../../../src/state';
import { HELD_TIME, LOWER_TIME, setVillageMap } from '../../../src/ui/villageMap';
import { Quat } from '../../../src/engine/api/index.ts';
import type { Node } from '../../../src/engine/api/index.ts';
import type { Lab, Pictured } from './lab';
import { handPixels, plainFrame } from './uiSkinDark';

/** the game's frames a second, as the lab steps them */
const FRAME_RATE = 60;
/** the frames of his arms' swing down before the sheet comes, or up after it's gone (`LOWER_TIME` in
 *  `ui/villageMap.ts`): the held map's frames (`uiVillageMapHeld.ts`, `uiVillageMapArms.ts`) are counted from
 *  its end */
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

/** the least his arms' lift and his wrists' tip must add to its pitch on some frame it still stands up the frame,
 *  each way (degrees), and how far down the screen its highest pixel may be for a frame to count (`TURNED_ABOVE`, a
 *  share of the screen's height): what's seen of a turn is what of it comes before the frame's foot cuts the thing.
 *  Tipped 0.6 rad as slowly as his arms fell, the axe's head was at the frame's foot before the tip came to much
 *  (17 and 18 degrees added by then), and two reviews saw no difference from none; turned over before his arms
 *  fall, 25 and 26 on every hero. Six readings failed before this one: one pitch held to a limit (no
 *  one pitch holds for every hero: the bow is seen through nearly all of the swing, pitched 76 degrees swung at the
 *  shoulders alone); its pitch at its last sliver in sight (the staff coming back 76 tipped and untipped alike, the
 *  shaft still seen deep in the swing); how far its middle goes from his eyes (it comes nearer either way, 0 cm);
 *  its pitch on the frame half its pixels are gone, and what's added while a tenth or two fifths of its pixels are
 *  seen: a head turned end on shows few pixels without leaving his sight, which is the turn itself (the staff's
 *  pixels halved at frame 7, where the pictures show it turned over most, and it failed at two fifths) */
const TURNED_LEAST = 21;
const TURNED_ABOVE = 0.6;
/** and the share of its pixels at rest a frame must show to count: a pixel or two of the grain high in the frame
 *  counted frames it was all but gone (the axe at frame 29, pitched 119 degrees) */
const TURNED_SEEN = 0.1;

/** its canary: what he held put away where his arms stood, none of the swing */
export const MAP_SWAP_CANARY = {
  name: 'what he held seen going',
  what: 'his arms not swung down before what he held is put away',
};

/** its other canary: his arms swung down with none of their lift or his wrists' tip before */
export const MAP_TIP_CANARY = {
  name: 'what he held seen arcing',
  what: 'his arms not lifting and his wrists not tipping what he held over before his arms swing down',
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
  /** how far it was pitched to or from his eyes against its rest on each frame read (degrees; null: not shown) */
  pitches: (number | null)[];
  /** how far down the screen its highest pixel stood on each frame read (a share of its height; null: not shown) */
  tops: (number | null)[];
}

/** what of the frame what he held showed: its pixels, and where they lay in words */
interface Seen {
  pixels: number;
  where: string;
  /** how far down the screen its highest pixel stands (a share of the screen's height; 1 with none) */
  top: number;
}

/** what he held as the map came out and as it went away; null where his hands held nothing */
export interface SwapRead {
  out: Swap;
  back: Swap;
  things: number;
  /** its pitch each way with none of his arms' lift or his wrists' tip (`mapLower.lead` 0): what they add is read
   *  against it */
  untipped: { out: (number | null)[]; back: (number | null)[] };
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
  const box = boxOf(mask, plain.width, plain.height);
  return {
    pixels: mask.reduce((sum, pixel) => sum + pixel, 0),
    where: whereIn(box, plain.width, plain.height),
    top: box ? box.top / plain.height : 1,
  };
}

/** the set pixels' reach on a canvas: columns from its left, rows from its top */
interface PixelBox { left: number; right: number; top: number; bottom: number }

/** The box of the set pixels of `mask`, a canvas `width` by `height` read from its bottom row up; null with none. */
function boxOf(mask: Uint8Array, width: number, height: number): PixelBox | null {
  const box: PixelBox = { left: width, right: -1, top: height, bottom: -1 };
  mask.forEach((pixel, at) => {
    if (!pixel) return;
    const x = at % width;
    const down = height - 1 - Math.floor(at / width);
    box.left = Math.min(box.left, x);
    box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, down);
    box.bottom = Math.max(box.bottom, down);
  });
  return box.right < 0 ? null : box;
}

/** Where `box` lies on a canvas `width` by `height`, in words (shares of the screen across from its left and down
 *  from its top). */
function whereIn(box: PixelBox | null, width: number, height: number): string {
  if (!box) return 'nowhere';
  const share = (value: number, whole: number): string => (value / whole).toFixed(2);
  const across = `${share(box.left, width)} to ${share(box.right, width)}`;
  return `across ${across}, down ${share(box.top, height)} to ${share(box.bottom, height)}`;
}

const _camera = new Quat(), _between = new Quat();

/** `thing`'s turn as his eyes see it: its world turn in the camera's frame. */
function turnSeen(thing: Node, into: Quat): Quat {
  G.camera.getWorldQuaternion(_camera).invert();
  return thing.getWorldQuaternion(into).premultiply(_camera);
}

/** How far `now` is pitched from `rest` (turns as his eyes see them) about his eyes' left-right line (degrees): the
 *  twist about that line of the turn between them. */
function pitchOf(now: Quat, rest: Quat): number {
  _between.copy(rest).invert().premultiply(now);
  const angle = Math.abs(2 * Math.atan2(_between.x, _between.w));
  return ((angle > Math.PI ? 2 * Math.PI - angle : angle) * 180) / Math.PI;
}

/** The map stepped toward `open` frame by frame, what he held read each frame it's shown: put away (`open`) or back.
 *  `rest` is the first thing's turn as his eyes see it at rest (`turnSeen`), its pitch read against it. */
async function swapRead(lab: Lab, open: boolean, things: Node[], rest: Quat): Promise<Swap> {
  setVillageMap(open);
  const swap: Swap = { seen: [], at: null, edge: 0, where: 'nowhere', rest: 0, pitches: [], tops: [] };
  const turn = new Quat();
  let last: Seen | null = shown(things) ? pixelsOf(lab, things) : null;
  if (open && last) swap.rest = last.pixels;
  for (let frame = 1; frame <= SWAP_FRAMES; frame++) {
    await lab.step(1);
    const now = shown(things) ? pixelsOf(lab, things) : null;
    swap.seen.push(now ? now.pixels : null);
    swap.tops.push(now ? now.top : null);
    swap.pitches.push(now ? pitchOf(turnSeen(things[0], turn), rest) : null);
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
  const rest = turnSeen(things[0], new Quat());
  const out = await swapRead(lab, true, things, rest);
  const back = await swapRead(lab, false, things, rest);
  const untipped = await withTune('lead', 0, async () => {
    const plain = { out: await swapRead(lab, true, things, rest), back: await swapRead(lab, false, things, rest) };
    return { out: plain.out.pitches, back: plain.back.pitches };
  });
  return { out, back, things: things.length, untipped };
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

/** The most the lead added to `swap`'s pitch over its twin's without it (`plain`, its pitches) on a frame it
 *  still stood up the frame (`TURNED_ABOVE`): the frame, its pitch and its twin's; null where no frame showed both. */
interface TurnedOver { frame: number; pitched: number; plain: number }
function turnedOver(swap: Swap, plain: (number | null)[]): TurnedOver | null {
  let most: TurnedOver | null = null;
  swap.pitches.forEach((pitched, index) => {
    const without = plain[index], top = swap.tops[index], pixels = swap.seen[index];
    if (pitched === null || without === null || without === undefined) return;
    if (top === null || top > TURNED_ABOVE) return;
    if (pixels === null || pixels < TURNED_SEEN * swap.rest) return;
    if (!most || pitched - without > most.pitched - most.plain) most = { frame: index + 1, pitched, plain: without };
  });
  return most;
}

/** A turn-over in words. */
const turnedInWords = (turned: TurnedOver | null): string => (turned
  ? `${degrees(turned.pitched - turned.plain)} at frame ${turned.frame} (pitched ${degrees(turned.pitched)}, `
    + `${degrees(turned.plain)} without)`
  : 'never seen with and without');

/** An angle in degrees, in words. */
const degrees = (angle: number): string => `${angle.toFixed(0)} degrees`;

/** A swap read in lines. */
export function mapSwapLines(read: SwapRead | null): string[] {
  if (!read) return ['  what he held as the map comes and goes: nothing in his hands'];
  const went = read.out.at === null ? 'never put away' : `put away at frame ${read.out.at}, ${read.out.edge} pixels `
    + `of it seen the frame before (${SEEN_MOST} at the most, ${read.out.where})`;
  const came = read.back.at === null ? 'never back' : `back at frame ${read.back.at} of the map going, `
    + `${read.back.edge} pixels of it seen as it came (${SEEN_MOST} at the most, ${read.back.where})`;
  return [
    `  what he held (${read.things} things) as the map comes: ${went}; shown ${seenInWords(read.out)}`,
    `  and as it goes: ${came}; shown ${seenInWords(read.back)}`,
    `  seen moving ${movingFrames(read.out)} frames going and ${movingFrames(read.back)} coming back `
      + `(${MOVING_LEAST} at the least, its pixels ${read.out.rest} and ${read.back.rest} at rest)`,
    `  turned over to or from his eyes by his arms' lift and his wrists' tip, at the most up the frame: `
      + `${turnedInWords(turnedOver(read.out, read.untipped.out))} going, `
      + `${turnedInWords(turnedOver(read.back, read.untipped.back))} coming back (${TURNED_LEAST} at the least)`,
    `    going, its thousands of pixels by frame: ${movingInWords(read.out)}`,
    `    coming back: ${movingInWords(read.back)}`,
  ];
}

/** What's wrong with a swap read, each led by the canary's name. */
export function mapSwapProblems(read: SwapRead | null): string[] {
  if (!read) return [];
  const problems: string[] = [];
  if (read.out.at === null || read.back.at === null) {
    const never = read.out.at === null ? 'never put away' : 'never back';
    problems.push(`${MAP_SWAP_CANARY.name}: what he held was ${never}`);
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
  const ways = [[read.out, read.untipped.out, 'going'], [read.back, read.untipped.back, 'coming back']] as const;
  for (const [swap, untipped, way] of ways) {
    const turned = turnedOver(swap, untipped);
    if (turned && turned.pitched - turned.plain >= TURNED_LEAST) continue;
    problems.push(`${MAP_TIP_CANARY.name}: what he held turned over ${turnedInWords(turned)} ${way} `
      + `(${TURNED_LEAST} at the least)`);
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

/** `read` run with `field` of the lowering (`mapLower`) at `value`, put back after. */
async function withTune<T>(field: string, value: number, read: () => Promise<T>): Promise<T> {
  if (!window.__tune || !window.__tuned) throw new Error('lab: villageMapSwap: this game can\'t be tuned');
  const kept = window.__tuned(`mapLower.${field}`);
  window.__tune(`mapLower.${field}`, [value]);
  try {
    return await read();
  } finally {
    window.__tune(`mapLower.${field}`, kept);
  }
}

/** The swap's problems read with `field` of the lowering at 0. */
const readWithout = (lab: Lab, field: string): Promise<string[]> =>
  withTune(field, 0, async () => mapSwapProblems(await mapSwapRead(lab)));

/** The swap read with none of his arms' swing (its canary), then with none of their lift or his wrists' tip (its
 *  other). */
export async function mapSwapPlanted(lab: Lab): Promise<string[]> {
  const unswung = await readWithout(lab, 'swing');
  const untipped = await readWithout(lab, 'lead');
  return [...unswung.filter((problem) => problem.startsWith(MAP_SWAP_CANARY.name)),
    ...untipped.filter((problem) => problem.startsWith(MAP_TIP_CANARY.name))];
}
