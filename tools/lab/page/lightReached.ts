// `lab light --reached`: a quality level's frame is the same however the level was reached. Each level is read as
// the page booted in it (where it did), then reached from each other level in turn, its making waited for
// (`levelDrawn.ts`), and every reading held to the first: its mean and each third of the frame, within what that part
// of the level's frame is apart from itself in time, read again and again with nothing changed (the frame isn't
// still: the forest's middle third wanders 0.005 of white, its top third 0.001). What `light` read before it waited,
// the level set and a frame read a few steps on, is read first of all, while a level's making isn't made yet (the
// frame of the boot's level's making), and said beside the level's readings: with --canary it must be found apart
// where one of the two levels is drawn straight onto the screen and the other graded from a frame of light (Very low
// read by High's making: its top third 0.02 of white apart; Low read by High's reads as Low, both graded).
import type { Lab, Report } from './lab';
import { drawFrame, lightLine, lightOf, type FrameLight, type LevelSetting } from './light';
import { levelDrawn } from './levelDrawn';
import { qualityLevel, useQuality } from '../../../src/core/quality';
import { RUST, rustSwitching } from '../../../src/engine';
import { TUNE } from '../../../src/engine/globals';
import type { QualityLevel } from '../../../src/data/quality';

/** the frames stood under a level before its frame is read (its particles, the shadows' maps drawn again) */
const SETTLE_FRAMES = 30;
/** the frames stood before the boot's own level is read: the forest's middle third reads 0.007 of white brighter
 *  from some 200 frames after the set-up on, at any level and with none set */
const BOOT_FRAMES = 300;
/** how far a part of a reading may be from the first's, of white, over what that part of the level's frame is apart
 *  from itself in time */
const APART_MOST = 0.004;
/** the times a level is read again with nothing changed, `SETTLE_FRAMES` apart: how far its frame is from itself
 *  over longer than its readings are apart */
const AGAIN = 8;
/** the levels a lone level is reached from */
const REACHED_FROM: QualityLevel[] = ['high', 'low'];
/** with --canary: the exposure's planted factor on the last reading, which must be found apart */
const CANARY_EXPOSURE = 2;
/** the parts of a frame's light two readings are held to each other by */
const PARTS = ['mean', 'top third', 'middle third', 'bottom third'];

/** A level's frame read one way. */
interface Reading {
  how: string;
  light: FrameLight;
}

/** The part of two readings furthest apart over what it may be. */
interface Gap {
  part: string;
  /** how far apart the two are there, of white */
  apart: number;
  /** how far apart they may be there */
  most: number;
}

/** Whether the level in use is drawn straight onto the screen, not graded from a frame of light. */
const drawnStraight = (): boolean => Boolean(RUST.bridge?.levels.direct);

/** A frame's light by its `PARTS`. */
const partsOf = (light: FrameLight): number[] => [light.mean, ...light.thirds];

/** How far each part of `frames` is from itself at the most, over all of them. */
function widest(frames: FrameLight[]): number[] {
  const parts = frames.map(partsOf);
  return PARTS.map((_, at) => {
    const values = parts.map((frame) => frame[at]);
    return Math.max(...values) - Math.min(...values);
  });
}

/** Of two readings' parts, the one furthest over what it may be apart: `inTime` there, and `APART_MOST`. */
function gapOf(one: FrameLight, other: FrameLight, inTime: number[]): Gap {
  const ones = partsOf(one);
  const others = partsOf(other);
  const gaps = PARTS.map((part, at) => {
    const apart = Math.abs(ones[at] - others[at]);
    return { part, apart, most: APART_MOST + inTime[at] };
  });
  return gaps.reduce((worst, gap) => (gap.apart - gap.most > worst.apart - worst.most ? gap : worst));
}

/** A gap as words: its part, how far apart, and how far it may be. */
const gapLine = (gap: Gap): string => `${gap.part} ${gap.apart.toFixed(3)} apart (${gap.most.toFixed(3)} at the most)`;

/** `level` put to use and drawn by its own making, the frame settled under it. */
async function reach(lab: Lab, level: QualityLevel): Promise<void> {
  useQuality(level);
  await levelDrawn(lab);
  await lab.step(SETTLE_FRAMES);
}

/** The frame's light now, the level in use checked to be `level` and drawn by its own making. */
function read(lab: Lab, level: QualityLevel): FrameLight {
  const inUse = qualityLevel();
  if (inUse !== level) throw new Error(`lab: light --reached: the level in use is ${inUse}, not ${level}`);
  const frame = lightOf(drawFrame(lab));
  if (rustSwitching()) throw new Error(`lab: light --reached: ${level} is not drawn by its own making yet`);
  return frame;
}

/** How far each part of `level`'s frame is from itself in time: `last` and `AGAIN` reads more, nothing changed. */
async function apartInTime(lab: Lab, level: QualityLevel, last: FrameLight): Promise<number[]> {
  const frames = [last];
  for (let time = 0; time < AGAIN; time++) {
    await lab.step(SETTLE_FRAMES);
    frames.push(read(lab, level));
  }
  return widest(frames);
}

/** The frames of the levels read before their making was switched to. */
type Early = Map<QualityLevel, FrameLight>;

/**
 * Each of `levels` set from the boot's and its frame read a few steps on, its making not waited for, as `light` read
 * a level before: the frames of those whose making wasn't made yet (a made one is switched to at once, and has
 * none). Each is then waited for and the boot's level put back, so no level after it is read by this one's making.
 */
async function readEarly(lab: Lab, booted: QualityLevel, levels: QualityLevel[]): Promise<Early> {
  const early: Early = new Map();
  for (const level of levels) {
    useQuality(level);
    await lab.step(SETTLE_FRAMES);
    const frame = lightOf(drawFrame(lab));
    if (rustSwitching()) early.set(level, frame);
    await levelDrawn(lab);
    await reach(lab, booted);
  }
  return early;
}

/** What one level's readings are judged with: the report's lines and problems, and whether the canaries are held. */
interface Judged {
  name: string;
  canary: boolean;
  /** whether the boot's level is drawn straight onto the screen */
  bootStraight: boolean;
  lines: string[];
  problems: string[];
}

/**
 * The line of a level's frame read early, by the making of the boot's level: how far it is from `first`. With a
 * canary, a problem unless it's found apart, where the level in use (`level`, by its own making) isn't drawn as the
 * boot's is, straight onto the screen or graded: it is the fault this check is for.
 */
function earlyLine(level: QualityLevel, early: FrameLight, first: FrameLight, inTime: number[], judged: Judged): void {
  const gap = gapOf(first, early, inTime);
  const found = gap.apart > gap.most;
  const must = drawnStraight() !== judged.bootStraight;
  const seen = found ? 'APART' : 'not apart';
  const held = must ? 'as it must be: one of the two is drawn straight onto the screen' : 'not judged: both graded';
  judged.lines.push(`    its making not waited for, as \`light\` read it before: ${lightLine(early)}`);
  judged.lines.push(`      its ${gapLine(gap)}: ${seen} (${held})`);
  if (judged.canary && must && !found) {
    judged.problems.push(`${judged.name}: the canary, ${level} read before its making was switched to, went unseen`);
  }
}

/** The levels to read, and the levels each is reached from. */
interface Ways {
  levels: QualityLevel[];
  from: (level: QualityLevel) => QualityLevel[];
}

/** The levels of `settings`, each once, and the levels each is reached from. */
function levelsOf(settings: LevelSetting[]): Ways {
  const levels = [...new Set(settings.map((setting) => setting.level))];
  const others = levels.length > 1 ? levels : [...levels, ...REACHED_FROM];
  return { levels, from: (level) => others.filter((other) => other !== level) };
}

/** The canary: the frame read at twice the exposure, a problem unless it's found apart from `first`. */
function plantExposure(lab: Lab, first: FrameLight, inTime: number[], judged: Judged): void {
  const exposure = TUNE.exposure;
  TUNE.exposure = exposure * CANARY_EXPOSURE;
  const gap = gapOf(first, lightOf(drawFrame(lab)), inTime);
  TUNE.exposure = exposure;
  const found = gap.apart > gap.most;
  const seen = found ? '' : ' (UNSEEN)';
  judged.lines.push(`    canary, at ${CANARY_EXPOSURE} times the exposure: its ${gapLine(gap)}${seen}`);
  if (!found) judged.problems.push(`${judged.name}: the canary, a frame at twice the exposure, went unseen`);
}

/** `level`'s readings: as the page booted in it (`asBooted`, where it did), then from each of `others`. */
async function readingsOf(lab: Lab, level: QualityLevel, others: QualityLevel[],
  asBooted: FrameLight | null): Promise<Reading[]> {
  const readings: Reading[] = asBooted ? [{ how: 'as the page booted', light: asBooted }] : [];
  for (const other of others) {
    await reach(lab, other);
    await reach(lab, level);
    readings.push({ how: `from ${other}`, light: read(lab, level) });
  }
  return readings;
}

/**
 * Each of `settings`' levels read as booted (where the page booted in it) and reached from each other level: a
 * problem where a part of a reading is apart from the level's first. With a canary, a level read before its making
 * was switched to and the last reading at twice the exposure must be found apart. The boot's level is put back after.
 */
export async function reachedRound(lab: Lab, name: string, settings: LevelSetting[],
  canary: boolean): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  const booted = qualityLevel();
  await lab.step(BOOT_FRAMES);
  const asBooted = read(lab, booted);
  const judged: Judged = { name, canary, bootStraight: drawnStraight(), lines, problems };
  const { levels, from } = levelsOf(settings);
  const early = await readEarly(lab, booted, levels.filter((level) => level !== booted));
  for (const level of levels) {
    lines.push(`  ${level}, however reached:`);
    const readings = await readingsOf(lab, level, from(level), level === booted ? asBooted : null);
    const first = readings[0];
    const inTime = await apartInTime(lab, level, readings[readings.length - 1].light);
    for (const reading of readings) {
      const gap = gapOf(first.light, reading.light, inTime);
      const off = gap.apart > gap.most;
      lines.push(`    ${reading.how}: ${lightLine(reading.light)}${off ? ' (APART)' : ''}`);
      if (off) problems.push(`${name}: ${level} ${reading.how} reads its ${gapLine(gap)} from ${first.how}`);
    }
    const drifts = inTime.map((drift, at) => `${PARTS[at]} ${drift.toFixed(3)}`).join(', ');
    lines.push(`    its frame from itself in time: ${drifts}; a reading's part ${APART_MOST} more at the most`);
    const tooEarly = early.get(level);
    if (tooEarly) earlyLine(level, tooEarly, first.light, inTime, judged);
    if (canary) plantExposure(lab, first.light, inTime, judged);
  }
  await reach(lab, booted);
  return { text: lines.join('\n'), problems };
}
