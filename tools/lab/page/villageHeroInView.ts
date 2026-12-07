// `lab village`'s hero and the place round him behind what stands free, and what's built staying whole. From play, each
// a scenario here: behind the stair's cheek, behind the fountain and behind a lamp post, "character and context around
// character needs to be visible even if the character is behind props"; at a cottage's corner and by the hall's walls,
// "I should not able to see through walls like this".
//
// `heroBehindProps` reads how much of him shows: where he alone is drawn (all the village hidden) against the frame
// with him and without him. The prop must have hidden him with its hole shut (the state checked), must show him with it
// open, and must open round him; the stair's cheek hides him under his waist alone, and must open nothing ("lets make
// exception for thinning, and dont thin if obstacle is below waist"). `--canary`: with the hole shut, too little of him
// must show in every scenario, and a hall column thinned whole must be read as gone.
//
// `wallsStayWhole` draws the frame with the hole and without, at spots round a cottage's corners and along the hall's
// walls over the shoulder, and reads whether the near plane cuts a wall. `--canary`: what's built thinned as it was,
// the near plane left at 0.5 m.
import { Box3, Vec2, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { faceCamera, farNearAtWalls, setZoom, viewMode, type ViewMode } from '../../../src/core/renderer';
import {
  fadeWhole, holdBuiltWhole, holdHoleOpening, holdPropHole, thinBuiltOverShoulder,
} from '../../../src/core/seeThrough';
import { holdHour } from '../../../src/game/clock';
import { COTTAGES, HALL, TERRACE } from '../../../src/data/village';
import { FOUNTAIN } from '../../../src/world/fountain';
import { groundHeight } from '../../../src/world/ground';
import * as world_ from '../../../src/world/village';
import { CAMERA } from '../../../src/data/balance';
import { COTTAGE } from '../../../src/world/villagePlan';
import { wallHit } from '../../../src/world/wall';
import { RUST } from '../../../src/engine';
import { drawFrame, type Canvas, type CanvasBox } from './light';
import { timeCalls } from './timing';
import { changedShare, viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

type Moment = LightsChecked['moments'][number];

/** A prop he stands behind: a point of it, the way from it to him, how far along (m), how far aside of that (m, as the
 *  camera stands aside over his shoulder), and the view. */
interface BehindProp {
  name: string;
  x: number;
  z: number;
  way: number;
  off: number;
  aside: number;
  view: ViewMode;
  /** the least of the frame outside him the hole opens: a post is thin, a basin wide */
  leastRound: number;
  /** it hides him under his waist alone, so nothing opens (from play, "dont thin if obstacle is below waist") */
  underWaist?: boolean;
  /** a hall column's: the least of its pixels that must still show thinned, against it gone (from play, "column is
   *  completely hidden": what's thinned must still read as what it was) */
  leastLeft?: number;
  /** the least of him shown with the hole open, where it isn't `LEAST_SEEN` */
  leastSeen?: number;
  /** what stands over him is opened by the engine's house rule (the hall's roof and its portico's columns, with him
   *  under them), which neither the props' hole nor the columns' share shuts: shut, the houses are held whole too */
  underHouse?: boolean;
}

/** the frames he's given to settle, and the hour: long enough for the hall's thinning to fade back where the check
 *  before left him in it (its columns were still a ghost of 0.01 after 90 frames, gone by 240: the stair's cheek, whose
 *  frame has the portico in it, read 0.47% opened after a check in the hall and 0.00% after any other) */
const SETTLE = 240;
const HOUR = 12;
/** how much a pixel's channel must move to be his (he's dark against dark stone, and bloom moves a little) */
const HIS = 10 / 255;
/** the least of him shown with the hole open, the most with it shut (else nothing hid him) */
const LEAST_SEEN = 0.65;
const MOST_SHUT = 0.8;
/** the most of the frame a hole may change where what stands before him hides him under his waist alone */
const MOST_UNDER_WAIST = 0.0005;
/** the least of a hall column's pixels still shown thinned over him, against it gone (its ghost and its edges round
 *  the hole) */
const LEAST_COLUMN_LEFT = 0.3;
/** the least of him shown through a hall column's ghost: the column stays drawn over him, faint (47% of it read
 *  left), so he shows through what it lets by, 56% of him read, a dark figure on dark stone where a pixel is his by
 *  moving `HIS`. `LEAST_SEEN` was never met here: read as it was, he showed 97% on one turn of the sun's map and 56%
 *  on the other, and 56% each time with the map drawn every frame (`mapDrawnEveryFrame`). The fountain's too: its
 *  basin stays a ghost over his legs and its water falls before him, 66 to 67% of him read on this PC and 61% on the
 *  lent 4080 in the suite, with 0 to 7% of him shown where the hole is shut. And a portico's column from above, a
 *  ghost over him by the house's rule: 72% of him read here and 58% on the lent 4080, 91% with the columns hidden
 *  and none with the hall held whole */
const LEAST_SEEN_GHOSTED = 0.45;
/** the village's lamps, and the portico's columns where this commit has them (an A/B's other side may not) */
const { LAMPS } = world_;
const PORTICO_COLUMNS = (world_ as { PORTICO_COLUMNS?: readonly Box3[] }).PORTICO_COLUMNS;
const ROOM_COLUMNS = (world_ as { ROOM_COLUMNS?: readonly Box3[] }).ROOM_COLUMNS;
/** what of the frame the hole may change round his box, the post's and the cheek's */
const SCENARIOS: readonly BehindProp[] = [
  {
    name: "the stair's cheek",
    x: TERRACE.x + TERRACE.stairHalf + 0.36,
    z: (TERRACE.front + TERRACE.stairFoot) / 2,
    way: Math.PI / 2,
    off: 0.8,
    aside: 0,
    view: 'top',
    leastRound: 0,
    underWaist: true,
  },
  {
    name: 'the fountain',
    x: 0,
    z: 0,
    way: 0.6,
    off: FOUNTAIN.r + 0.5,
    aside: -0.32,
    view: 'third',
    leastRound: 0.02,
    leastSeen: LEAST_SEEN_GHOSTED,
  },
  {
    name: 'a lamp post',
    x: TERRACE.x + LAMPS.x,
    z: LAMPS.z,
    way: 0.4,
    off: 0.6,
    aside: -0.07,
    view: 'third',
    leastRound: 0.001,
  },
  ...porticoScenario(),
  ...roomColumnScenario(),
];

/**
 * From play, the portico's columns stood solid over him from the square and the stair, capital and all: they thin whole
 * with the hall alone, and the hall's own thinning saw none of them, "why this not becoming transparent ?". Behind the
 * nearer the stair's on the east, from above alone: over the shoulder there the camera comes in to 3 m, and his pixels
 * read with the village hidden took the frame's adaptation round him too, 39% of him read shown with no column at all.
 * The engine's house rule opens the hall over him there since #848 (its roof, and the column a ghost), whatever the
 * game's columns are told: shut by the props' hole and the columns' share alone, nothing shut, and he read the same
 * both ways, 58% and 58% on the lent 4080 (the 73% main read with the hole was the sun's map a turn old).
 */
function porticoScenario(): BehindProp[] {
  if (!PORTICO_COLUMNS) return [];
  const middle = PORTICO_COLUMNS[2].getCenter(new Vec3());
  return [{
    name: 'a column of the portico',
    x: middle.x,
    z: middle.z,
    way: 0,
    off: 1.2,
    aside: 0,
    view: 'top',
    leastRound: 0.005,
    leastSeen: LEAST_SEEN_GHOSTED,
    underHouse: true,
  }];
}

/**
 * From play, in the hall over the shoulder a column of its room stood between the camera and him, whole and dark over
 * half the screen, "it should thin so I can see the character": the room's columns thinned from above alone. Behind the
 * east row's second, turned to the dais, the camera across the column.
 */
function roomColumnScenario(): BehindProp[] {
  if (!ROOM_COLUMNS) return [];
  const middle = ROOM_COLUMNS[3].getCenter(new Vec3());
  return [{
    name: "a column of the hall's room",
    x: middle.x,
    z: middle.z,
    way: Math.PI,
    off: 1.1,
    aside: 0,
    view: 'third',
    leastRound: 0.005,
    leastLeft: LEAST_COLUMN_LEFT,
    leastSeen: LEAST_SEEN_GHOSTED,
  }];
}

/** The hero stood `off` m along `way` from (x, z), the camera behind him, across the prop, let settle. */
async function standBehind(lab: Lab, prop: BehindProp): Promise<void> {
  const x = prop.x + Math.sin(prop.way) * prop.off - Math.cos(prop.way) * prop.aside;
  const z = prop.z + Math.cos(prop.way) * prop.off + Math.sin(prop.way) * prop.aside;
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), prop.way);
  // (at the lobby's zoom: a check before it left the camera further out, and the column hid less of him)
  setZoom(CAMERA.lobbyZoom);
  faceCamera(prop.way);
  await lab.step(SETTLE);
}

/** a pixel's box: a frame drawn for its drawing alone, nothing of it read */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };

/**
 * `read`'s frames, each drawn with the sun's map drawn that frame (`rust.shadowTurns` 0), and one more drawn so
 * once it's done, for whoever draws next. The game draws the map every other frame and keeps it between (the world
 * standing still), so a frame drawn right after a thing is hidden or shown is lit, one time in two, through the map
 * drawn before: the hidden thing's shadow stays a frame, the shown one's is missing. Which, goes by how many frames
 * were drawn before, so a reading followed the checks run before it. At midnight on the terrace, the village hidden,
 * the first frame and the second differed in 1.67 million of the frame's 2.07 million pixels (the hall's shadow off
 * the ground), then in none; with the map drawn every frame, in none from the first.
 */
function mapDrawnEveryFrame<T>(lab: Lab, read: () => T): T {
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  try {
    return read();
  } finally {
    drawFrame(lab, UNREAD);
    RUST.tune.shadowTurns = turns;
  }
}

/** The frame with him and without him, as they stand. */
function withAndWithoutHim(lab: Lab): { him: Canvas; none: Canvas } {
  return mapDrawnEveryFrame(lab, () => {
    const him = drawFrame(lab);
    G.player.obj.visible = false;
    const none = drawFrame(lab);
    G.player.obj.visible = true;
    return { him, none };
  });
}

/** Whether a pixel differs between two frames, as his. */
function differs(a: Canvas, b: Canvas, at: number): boolean {
  return Math.abs(a.pixels[at] - b.pixels[at]) > HIS
    || Math.abs(a.pixels[at + 1] - b.pixels[at + 1]) > HIS
    || Math.abs(a.pixels[at + 2] - b.pixels[at + 2]) > HIS;
}

/** The pixels he covers, read with the village hidden (no prop before him, no shadow of his on it). Read with the sun's
 *  map as the turn before left it, the frame "with him" kept the village's shadow and the frame "without him" didn't:
 *  1.4 million pixels were read as his where he covers 41 thousand, and the top step at night found no point seen. */
export function hisPixels(lab: Lab): number[] {
  const village = G.arena.groupOf('village');
  const { him, none } = mapDrawnEveryFrame(lab, () => {
    village.visible = false;
    const frames = withAndWithoutHim(lab);
    village.visible = true;
    return frames;
  });
  const pixels: number[] = [];
  for (let at = 0; at < him.pixels.length; at += 4) {
    if (differs(him, none, at)) pixels.push(at);
  }
  return pixels;
}

/** The share of `pixels` where he shows in the frame as it stands. */
export function shownOf(lab: Lab, pixels: number[]): number {
  const { him, none } = withAndWithoutHim(lab);
  return pixels.filter((at) => differs(him, none, at)).length / Math.max(pixels.length, 1);
}

/** What a scenario read: his share shown, with the hole and without, what the hole opens, and of a hall column what
 *  still shows thinned (null where none is read). */
interface BehindRead {
  seen: number;
  seenShut: number;
  opened: number;
  left: number | null;
  line: string;
}

/** The share of the pixels a hall column covers whole (`shut` against `gone`) where its thinned frame (`open`) still
 *  differs from it gone. */
function columnLeft(open: Canvas, shut: Canvas, gone: Canvas): number {
  let covered = 0;
  let left = 0;
  for (let at = 0; at < shut.pixels.length; at += 4) {
    if (!differs(shut, gone, at)) continue;
    covered++;
    if (differs(open, gone, at)) left++;
  }
  return left / Math.max(covered, 1);
}

/** A prop's scenario read: him shut away, shown, and what of the frame the hole opens. */
async function readBehind(lab: Lab, prop: BehindProp, canary: boolean): Promise<BehindRead> {
  await viewBy(lab, prop.view);
  await standBehind(lab, prop);
  const pixels = hisPixels(lab);
  if (pixels.length < 100) throw new Error(`lab: village: the hero isn't in the frame behind ${prop.name}`);
  const seen = shownOf(lab, pixels);
  // (the canary's column gone whole, as it was in play)
  if (canary && prop.leastLeft !== undefined) fadeWhole('hallColumn', 1);
  // (the hole open and shut each drawn with the sun's map drawn that frame, and one drawn first: kept between turns,
  // two frames drawn back to back differed by 0.06% with no hole changed, and the stair's cheek, held to 0.05%,
  // failed in the suite's order)
  const turns = RUST.tune.shadowTurns;
  RUST.tune.shadowTurns = 0;
  drawFrame(lab);
  const open = drawFrame(lab);
  holdPropHole(true);
  // (the hall's columns thin whole, by a share of their own: shut, as the hole is)
  fadeWhole('hallColumn', 0);
  const housesWhole = RUST.tune.housesWhole;
  if (prop.underHouse) RUST.tune.housesWhole = 1;
  const seenShut = shownOf(lab, pixels);
  const shut = drawFrame(lab);
  let left: number | null = null;
  if (prop.leastLeft !== undefined) {
    fadeWhole('hallColumn', 1);
    left = columnLeft(open, shut, drawFrame(lab));
  }
  RUST.tune.shadowTurns = turns;
  RUST.tune.housesWhole = housesWhole;
  holdPropHole(false);
  await lab.step(1);
  const opened = changedShare(open, shut);
  const bound = prop.underWaist
    ? `at most ${(MOST_UNDER_WAIST * 100).toFixed(2)}%: under his waist alone`
    : `at least ${(prop.leastRound * 100).toFixed(1)}%`;
  const columnSaid = left === null ? '' : `, ${(left * 100).toFixed(0)}% of the column still shows (at least `
    + `${((prop.leastLeft ?? 0) * 100).toFixed(0)}%)`;
  // (under a house, what's shut is the house whole: its roof over all he stands on)
  const opener = prop.underHouse ? "the house's rule" : 'the hole';
  const line = `behind ${prop.name}, ${prop.view}: ${(seen * 100).toFixed(0)}% of him shows `
    + `(${(seenShut * 100).toFixed(0)}% with no hole), ${opener} opens ${(opened * 100).toFixed(2)}% of the frame `
    + `(${bound})${columnSaid}`;
  return { seen, seenShut, opened, left, line };
}

/** Whether a read shows him and the place round him, behind what did hide him. */
function readFails(read: BehindRead, prop: BehindProp): string | null {
  if (read.seenShut > MOST_SHUT) return `${read.line}: nothing hides him, so nothing is measured`;
  if (prop.underWaist) {
    return read.opened > MOST_UNDER_WAIST ? `${read.line}: it thinned, hiding him under his waist alone` : null;
  }
  if (read.seen < (prop.leastSeen ?? LEAST_SEEN)) return `${read.line}: he doesn't show`;
  if (read.opened < prop.leastRound) return `${read.line}: the place round him doesn't show`;
  if (read.left !== null && read.left < (prop.leastLeft ?? 0)) return `${read.line}: the column is gone`;
  return null;
}

/** He and the place round him show behind each prop of the play reports. */
export async function heroBehindProps(lab: Lab, canary: boolean): Promise<LightsChecked> {
  holdHour(HOUR);
  const kept = viewMode();
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Moment[] = [];
  let caught = 0;
  try {
    for (const prop of SCENARIOS) {
      const read = await readBehind(lab, prop, canary);
      lines.push(read.line);
      const failed = readFails(read, prop);
      if (failed) problems.push(failed);
      // (the canary: what the hole shut leaves of him must fail, or the scenario never hid him; and a hall column gone
      // whole must be read as gone)
      const columnCaught = read.left === null || read.left < (prop.leastLeft ?? 0);
      if (read.seenShut < MOST_SHUT && columnCaught) caught++;
      if (!canary) moments.push(await lab.screen(`behind ${prop.name}`, [read.line]));
    }
    if (canary) return { lines, problems: [], caught: caught === SCENARIOS.length, moments: [] };
    return { lines, problems, caught: null, moments };
  } finally {
    holdHoleOpening(null);
    holdPropHole(false);
    holdHour(null);
    await viewBy(lab, kept);
  }
}

/** how far from a corner he stands, each way along the wall and out from it (m) */
const CORNER_ALONG = [-0.4, 0.6];
const CORNER_OUT = [0.35, 0.8];
/** which way he's turned at a spot, from along the wall */
const TURNS = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
/** the most of the frame the hole may change where only what's built stands, and how many pictures */
const MOST_CHANGED = 0.002;
const MOST_PICTURES = 4;
/** the frames the casts are timed over, and the most they may take of one (ms): a 144 Hz frame has 6.9 */
const TIMED = 120;
const MOST_CASTS = 0.5;
/** the points round the near plane a wall may not cut, in the frame's own -1 to 1 */
const NEAR_POINTS: readonly (readonly [number, number])[] = [
  [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [-1, 0], [1, 0], [0, 1], [0, -1],
];

/** A spot by what's built. */
interface WallSpot { name: string; x: number; z: number; facing: number }

/** Spots round cottage 0's corners, his side to the wall or past its corner. */
function cottageSpots(): WallSpot[] {
  const cottage = COTTAGES[0];
  const spots: WallSpot[] = [];
  const across = new Vec2(Math.cos(cottage.facing), -Math.sin(cottage.facing));
  const along = new Vec2(Math.sin(cottage.facing), Math.cos(cottage.facing));
  const halfW = (COTTAGE.w / 2) * cottage.size;
  const halfD = (COTTAGE.d / 2) * cottage.size;
  for (const sideW of [-1, 1]) {
    for (const sideD of [-1, 1]) {
      for (const by of CORNER_ALONG) {
        for (const out of CORNER_OUT) {
          const x = cottage.x + across.x * sideW * (halfW + out) + along.x * sideD * (halfD + by);
          const z = cottage.z + across.y * sideW * (halfW + out) + along.y * sideD * (halfD + by);
          const facing = cottage.facing + (sideD > 0 ? Math.PI : 0);
          spots.push({ name: `cottage ${sideW},${sideD} ${by},${out}`, x, z, facing });
        }
      }
    }
  }
  return spots;
}

/** Spots along the hall's side walls and at its door, in and out. */
function hallSpots(): WallSpot[] {
  const spots: WallSpot[] = [];
  const midZ = (HALL.inFront + HALL.daisZ) / 2;
  for (const side of [-1, 1]) {
    const inside = TERRACE.x + side * (HALL.inHalf - 0.4);
    spots.push({ name: `hall's wall inside ${side}`, x: inside, z: midZ, facing: 0 });
    spots.push({ name: `hall's door jamb ${side}`, x: TERRACE.x + side * 0.9, z: HALL.inFront - 0.2, facing: 0 });
    const before = TERRACE.x + side * (HALL.inHalf - 1);
    spots.push({ name: `hall's front ${side}`, x: before, z: HALL.door + 0.6, facing: 0 });
  }
  return spots;
}

/** Whether the near plane cuts a wall, by the lines from the camera to points round it. */
function nearCutsWall(): boolean {
  const hit = wallHit();
  const camera = G.camera;
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  const point = new Vec3();
  return NEAR_POINTS.some(([x, y]) => {
    point.set(x, y, -1).unproject(camera);
    return G.arena.wall.cast(camera.position, point, hit);
  });
}

/** What the spots read: the most the hole changed of the frame and where, and where the near plane cut a wall. */
async function readWallSpots(lab: Lab, spots: WallSpot[], pictures: boolean): Promise<{
  most: number; where: string; cut: string[]; moments: Moment[];
}> {
  let most = 0;
  let where = '';
  const cut: string[] = [];
  const moments: Moment[] = [];
  for (const spot of spots) {
    for (const turn of TURNS) {
      G.player.walkTo = null;
      G.player.place(new Vec3(spot.x, groundHeight(spot.x, spot.z), spot.z), spot.facing + turn);
      faceCamera(spot.facing + turn);
      await lab.step(30);
      const label = `${spot.name}, turned ${turn.toFixed(1)}`;
      if (nearCutsWall()) cut.push(label);
      const open = drawFrame(lab);
      const built = holdBuiltWhole(true, 0);
      const shut = drawFrame(lab);
      holdBuiltWhole(false, built);
      const changed = changedShare(open, shut);
      if (changed > most) {
        most = changed;
        where = label;
      }
      if (pictures && moments.length < MOST_PICTURES && turn === TURNS[0]) moments.push(await lab.screen(label, []));
    }
  }
  return { most, where, cut, moments };
}

/** What the wall's casts take of a frame by the wall (ms: the camera's and the hole's, read over `TIMED` frames). */
async function castsAFrame(lab: Lab): Promise<number> {
  const timing = timeCalls(G.arena.wall, 'cast');
  await lab.step(TIMED);
  return timing.stop().total / TIMED;
}

/** What's built stays whole over the shoulder, and the near plane cuts none of it. */
export async function wallsStayWhole(lab: Lab, canary: boolean): Promise<LightsChecked> {
  holdHour(HOUR);
  const kept = viewMode();
  try {
    await viewBy(lab, 'third');
    const spots = [...cottageSpots(), ...hallSpots()];
    thinBuiltOverShoulder(canary);
    farNearAtWalls(canary);
    const { most, where, cut, moments } = await readWallSpots(lab, spots, !canary);
    const casts = await castsAFrame(lab);
    const said = cut.slice(0, 4).join('; ');
    const line = `by what's built at ${spots.length * TURNS.length} spots over the shoulder: the hole changes at most `
      + `${(most * 100).toFixed(2)}% of the frame (${where}; at most ${MOST_CHANGED * 100}%), `
      + `the near plane cuts a wall at ${cut.length}${cut.length ? ` (${said})` : ''}`;
    const timed = `the wall's casts take ${casts.toFixed(3)} ms of a frame (at most ${MOST_CASTS})`;
    const failed = most > MOST_CHANGED || cut.length > 0 || casts > MOST_CASTS;
    if (canary) return { lines: [line], problems: [], caught: most > MOST_CHANGED && cut.length > 0, moments: [] };
    return { lines: [line, timed], problems: failed ? [line, timed] : [], caught: null, moments };
  } finally {
    thinBuiltOverShoulder(false);
    farNearAtWalls(false);
    holdHour(null);
    await viewBy(lab, kept);
  }
}
