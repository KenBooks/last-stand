// `lab marks`: a skill's mark on the ground (`fx/marks.ts`, laid by the engine's lit shader) where the skill landed.
// Glacial Nova is cast from above, and the ground under it pictured straight down with the marks shown and without
// them, at one moment: the pixels they change are the mark as drawn, and their middle must lie where the skill laid
// it (a blow's scorch ahead of him, a nova's frost under him).
// Then its life is let run out, and none of it may be left. The canary lays every mark 2 m off (`marks.shift`).
// A skill that leaves several lying (Starfall a mark a crystal, a trail) is judged by their discs' union: enough
// of it changed, and nothing changed off it (`markFootprint.ts`). Every run says how many marks the cast laid
// and the most lying at once, against the pool the quality level holds.
// On a commit with no marks (main before them, its mesh decals: an A/B's other side) the cast is pictured alone at
// the same moment, so `--ab` sets the decal beside the mark.
import { Vec3 } from './sceneApi.ts';
import type { Drawn, Lab, Pictured, Report, ViewName } from './lab';
import type { HeldStyle } from '../../../src/types';
import { G } from '../../../src/state';
import type { BiomeId } from '../../../src/data/biomes';
type MarksModule = typeof import('../../../src/fx/marks');
import { bindKnown, pressing, skillNamed } from './cast';
import { cellsCovered, coverByLevel, footprintOf, onDiscs } from './markFootprint';
import type { Disc, GroundCell, Spot } from './markFootprint';
import { coverPicture, type PlanScale } from './markCoverPicture';
import { groundHeight } from '../../../src/world/ground';
import { layStep, STEP, type LaidStep } from './markStep';

/** The game's pool of marks where the commit has it: an A/B copies this page code into the other commit's tree,
 *  and a module imported by name that the tree hasn't got stops every command loading there. */
const POOL = Object.values(import.meta.glob<MarksModule>('../../../src/fx/marks.ts', { eager: true }))[0];

/** The command's options: the skill cast (Glacial Nova by default) and whether the canary's shift is laid. */
export interface MarksOptions {
  skill?: string;
  canary?: boolean;
  /** the battleground it's cast in (the one the page has when not given): soot shows on the Thornwood's grass, hardly
   *  on the crypt's dark stone */
  biome?: BiomeId;
  /** frames after the press the marks are read and pictured at (`PICTURED_AT` when not given): a trail's marks
   *  are gone by then */
  at?: number;
  /** how he holds his weapons, or none (`bare`: the berserker's Bloodrush is cast bare-handed) */
  gear?: HeldStyle;
  /** where he stands to cast: in the open (the default), or beside a step of the lab's own taller than a mark's
   *  box reaches on level ground (`step`: `markStep.ts`) */
  stand?: Stand;
}

/** Where he stands to cast (`MarksOptions.stand`). */
export type Stand = 'open' | 'step';

/** The battleground asked for shown, before a set-up stands him in it. */
function showBiome(biome: BiomeId | undefined): void {
  if (biome && G.arena.biome !== biome) G.arena.setBiome(biome);
}

/** where he stands (x, z): in the open, the whole mark on flat ground. Where the set-up stands him by default the
 *  crypt's wall cut the mark (rightly), and its middle read 0.58 m off the cast's, away from the wall */
const OPEN: [number, number] = [-14, 4];
/** how high over the cast's middle the picture is taken from (m): the mark and the canary's 2 m all in its square */
const DISTANCE = 44;
/** how high the sheet's picture straight down is taken from (m): the mark filling it */
const PLAN_DISTANCE = 26;
/** the plan's field of view, up and down (the lab's close-ups': `CLOSE_UP_FOV` in lab.ts) */
const FOV = 30;
/** a pixel counts as changed past this much of its three channels summed (of 765) */
const CHANGED = 12;
/** the least share of its own disc a mark must change to be called drawn: of the picture's whole, soot on the
 *  crypt's dark floor (Power Strike's, 5.2 m across) read 0.91% where Nova's pale frost read 16% */
const DRAWN_LEAST = 0.15;
/** how far the drawn mark's middle may lie from the cast's (m): its shape is ragged, not round */
const OFF_MOST = 0.5;
/** the canary's shift (m) and the least of it that must be read */
const CANARY_SHIFT = 2;
const CANARY_READ = 1.5;
/** frames after the press the mark is read and pictured at, on both sides of an A/B: Power Strike's blow (0.9 s in)
 *  and its burst over, and before Nova's frost fades (2.5 s), so every mark lies whole and in plain sight */
const PICTURED_AT = 140;
/** how far past a mark's disc a changed pixel still counts as on it (m): the shapes' ragged rims, the picture's
 *  blur */
const RIM = 0.3;
/** the most of a footprint's changed pixels that may lie off every disc laid: a mark drawn where none was */
const OFF_DISCS_MOST = 0.05;
/** frames past its life a mark must be gone by */
const GONE_PAST = 20;

/** What the marks drawn change in the picture: their share of it and their middle's offset from its middle (m). */
interface Changed {
  share: number;
  /** each changed pixel's place on the ground, east and south of the picture's middle */
  spots: Spot[];
  /** the ground they change, m² */
  area: number;
  east: number;
  south: number;
  /** the picture with the marks, kept, and its scale */
  plan: PlanScale;
}

/** A copy of a drawn picture's canvas (the lab draws its next picture onto the same one). */
function kept(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')!.drawImage(canvas, 0, 0);
  return copy;
}

/** The picture with the marks and without them, compared pixel by pixel. */
function compare(shown: Drawn, hidden: Drawn): Changed {
  const width = shown.canvas.width;
  const height = shown.canvas.height;
  const seen = shown.canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const bare = hidden.canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  // (straight down, north up: the picture's height is the field of view's span on the ground)
  const metresPerPixel = 2 * DISTANCE * Math.tan(FOV / 2 * Math.PI / 180) / height;
  const spots: Spot[] = [];
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const apart = Math.abs(seen[at] - bare[at]) + Math.abs(seen[at + 1] - bare[at + 1])
        + Math.abs(seen[at + 2] - bare[at + 2]);
      if (apart <= CHANGED) continue;
      count++;
      sumX += x;
      sumY += y;
      spots.push({ east: (x - width / 2) * metresPerPixel, south: (y - height / 2) * metresPerPixel });
    }
  }
  const plan = { canvas: kept(shown.canvas), metresPerPixel };
  if (count === 0) return { share: 0, spots, area: 0, east: 0, south: 0, plan };
  return {
    plan,
    share: count / (width * height),
    spots,
    area: count * metresPerPixel * metresPerPixel,
    east: (sumX / count - width / 2) * metresPerPixel,
    south: (sumY / count - height / 2) * metresPerPixel,
  };
}

/** The ground at `centre` pictured straight down with the marks and without them, at one moment. */
function drawnBothWays(lab: Lab, centre: Vec3, pool: MarksModule): Changed {
  const tune = pool.MARK_TUNE;
  const options = { at: centre, distance: DISTANCE };
  const shown = lab.drawn(['plan'], options)[0];
  tune.shown = 0;
  try {
    // (drawn twice: the first frame tells the engine, which lays the marks in the frame it draws)
    lab.drawn(['plan'], options);
    const hidden = lab.drawn(['plan'], options)[0];
    return compare(shown, hidden);
  } finally {
    tune.shown = 1;
    lab.drawn(['plan'], options);
  }
}

/** The mark pictured as the player sees it from above and over the shoulder, and from straight down, then the same
 *  without it. */
function picturedBothWays(lab: Lab, label: string, centre: Vec3, pool: MarksModule): Pictured[] {
  const tune = pool.MARK_TUNE;
  const views: ViewName[] = ['top', 'third'];
  const plan = { at: centre, distance: PLAN_DISTANCE };
  const shown = lab.picture(label, views);
  const shownPlan = lab.picture(`${label}, straight down`, ['plan'], [], plan);
  tune.shown = 0;
  try {
    lab.drawn(['top']);
    const hidden = lab.picture(`${label}: none`, views);
    const hiddenPlan = lab.picture(`${label}: none, straight down`, ['plan'], [], plan);
    return [shown, hidden, shownPlan, hiddenPlan];
  } finally {
    tune.shown = 1;
    lab.drawn(['top']);
  }
}

/** `lab marks`: the skill cast from above, its mark read where it landed, then let run out. */
export async function marks(lab: Lab, options: MarksOptions): Promise<Report> {
  const skill = options.skill ?? 'glacialNova';
  const shift = options.canary ? CANARY_SHIFT : 0;
  const stand = options.stand ?? 'open';
  showBiome(options.biome);
  const at = OPEN;
  if (!POOL) return decalsAlone(lab, skill, options.at ?? PICTURED_AT, at, stand, options.gear);
  const { MARKS, MARK_TUNE } = POOL;
  // (by the step the canary is the box at the ground under its middle alone, as main laid it)
  // (set only then: main's marks have no `follow`, and lay as it 0)
  const followed: Record<string, number[]> = stand === 'step' && options.canary ? { 'marks.follow': [0] } : {};
  const tune = { 'marks.shift': [stand === 'step' ? 0 : shift], 'marks.shown': [1], ...followed };
  await lab.setup({ view: 'top', at, gear: options.gear, tune });
  const step = stand === 'step' ? await layStep(lab, at[0], at[1]) : null;
  try {
    return await castAndRead(lab, skill, options, stand, step);
  } finally {
    step?.lift();
  }
}

/** The skill cast, its marks read where they landed and let run out (the step, if any, laid). */
async function castAndRead(lab: Lab, skill: string, options: MarksOptions, stand: Stand,
  step: LaidStep | null): Promise<Report> {
  const { MARKS, MARK_TUNE } = POOL!;
  bindKnown(skill);
  const { key, def } = skillNamed(skill);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  const aim = G.player.pos.clone().add(new Vec3(0, 0, 4));
  const before = new Set(MARKS.laid);
  const cast = new Set<Laid>();
  const lying = (): Laid[] => MARKS.laid.filter((laid) => cast.has(laid));
  const readAt = options.at ?? PICTURED_AT;
  const counts = await lab.step(readAt, (frame) => (frame === 0 ? pressing(key, aim, true) : { aim }), () => {
    for (const laid of MARKS.laid) if (!before.has(laid)) cast.add(laid);
    return lying().length;
  });
  const now = lying();
  if (cast.size === 0) throw new Error(`${def.name} laid no mark in ${readAt} frames`);
  if (now.length === 0) {
    throw new Error(`${def.name} laid ${cast.size} marks, none lying ${readAt} frames in: --at sooner`);
  }
  // (where the skill laid them: the canary's shift is the engine's, not the skill's)
  const centre = middleOf(now, MARK_TUNE.shift);
  const read = drawnBothWays(lab, centre, POOL);
  const moments = picturedBothWays(lab, `${def.name}'s mark`, groundUnderHim(), POOL);
  await lab.until(() => lying().length === 0, 60 * 30, `${def.name}'s marks never went`, () => ({ aim }));
  await lab.step(GONE_PAST, () => ({ aim }));
  const left = drawnBothWays(lab, centre, POOL);

  const most = Math.max(...counts);
  const kinds = [...new Set([...cast].map((laid) => KIND_NAMES[laid.numbers[7]]))].join(' and ');
  const lines = [
    `${def.name}: ${cast.size} ${kinds} marks laid, at most ${most} lying at once (the pool holds ${MARKS.most})`,
  ];
  if (step) lines.push(stepLine(step));
  // (by the step the canary is the level's, not the shift's)
  const canary: Canary = !options.canary ? 'none' : stand === 'step' ? 'level' : 'shift';
  const judged = now.length === 1
    ? oneMark(def.name, now[0], read, canary)
    : manyMarks(def.name, now, centre, read, MARK_TUNE.shift, canary);
  lines.push(...judged.lines, `its life over: ${pct(left.share)} changed`);
  const problems = [...judged.problems];
  if (stand === 'step') {
    const levels = levelsCovered(now, centre, read, MARK_TUNE.shift, canary === 'level');
    lines.push(...levels.lines);
    problems.push(...levels.problems);
    moments.push(levels.picture);
  }
  if (left.share > 0) problems.push(`its life over, the marks still change ${pct(left.share)} of the picture`);
  return { text: lines.join('\n'), problems, moments };
}

/** The canary planted: none, every mark laid 2 m east (`shift`), or each box at its middle's ground alone
 *  (`level`, by the step: the mark's middle and footprint are judged by neither). */
type Canary = 'none' | 'shift' | 'level';

/** A mark as the pool keeps it. */
type Laid = MarksModule['MARKS']['laid'][number];

/** What a judgement says, in its lines and its problems. */
interface Judged {
  lines: string[];
  problems: string[];
}

/** The middle of the marks lying, where the skill laid them (the engine's shift taken off). */
function middleOf(laid: readonly Laid[], shift: number): Vec3 {
  const sum = new Vec3();
  for (const each of laid) sum.add(new Vec3(each.numbers[0] - shift, each.numbers[1], each.numbers[2]));
  return sum.divideScalar(laid.length);
}

/** One mark: drawn over enough of its disc, its middle where it was laid. */
function oneMark(name: string, laid: Laid, read: Changed, canary: Canary): Judged {
  const off = Math.hypot(read.east, read.south);
  const across = laid.numbers[4] * 2;
  const ofDisc = read.area / (Math.PI * (across / 2) ** 2);
  const problems: string[] = [];
  if (ofDisc < DRAWN_LEAST) problems.push(`the mark changed ${pct(ofDisc)} of its disc: not drawn`);
  if (canary === 'none' && off > OFF_MOST) {
    problems.push(`the mark's middle lies ${off.toFixed(2)} m off where it was laid`);
  }
  if (canary === 'shift' && read.east < CANARY_READ) {
    problems.push(`canary: the mark laid ${CANARY_SHIFT} m east read ${read.east.toFixed(2)} m east`);
  }
  const lines = [
    `${name}: a ${KIND_NAMES[laid.numbers[7]]} ${across.toFixed(1)} m across changes ${pct(ofDisc)} of its disc`
      + ` (${pct(read.share)} of the ground pictured from ${DISTANCE} m)`,
    `its middle ${read.east.toFixed(2)} m east and ${read.south.toFixed(2)} m south of where it was laid`
      + ` (${off.toFixed(2)} m)`,
  ];
  if (canary === 'shift') lines.push(`canary: laid ${CANARY_SHIFT} m east, read ${read.east.toFixed(2)} m east`);
  return { lines, problems };
}

/** Many marks (a crystal's each, a trail's): drawn over enough of their discs' union, and none off it. */
function manyMarks(name: string, laid: readonly Laid[], centre: Vec3, read: Changed, shift: number,
  canary: Canary): Judged {
  const discs: Disc[] = laid.map((each) => ({
    east: each.numbers[0] - shift - centre.x,
    south: each.numbers[2] - centre.z,
    radius: each.numbers[4],
  }));
  const footprint = footprintOf(read.spots, discs, RIM);
  const ofUnion = footprint.area > 0 ? read.area / footprint.area : 0;
  const problems: string[] = [];
  if (ofUnion < DRAWN_LEAST) problems.push(`the marks changed ${pct(ofUnion)} of their discs: not drawn`);
  if (canary === 'none' && footprint.outside > OFF_DISCS_MOST) {
    problems.push(`${pct(footprint.outside)} of what the marks change lies off every disc laid`);
  }
  if (canary === 'shift' && footprint.outside <= OFF_DISCS_MOST) {
    problems.push(`canary: laid ${CANARY_SHIFT} m east, ${pct(footprint.outside)} read off their discs`);
  }
  const lines = [
    `${name}: ${laid.length} marks lying over ${footprint.area.toFixed(1)} m² change ${pct(ofUnion)} of it`
      + ` (${pct(read.share)} of the ground pictured from ${DISTANCE} m)`,
    `${pct(footprint.outside)} of what they change lies off their discs (${RIM} m past each)`,
  ];
  if (canary === 'shift') {
    lines.push(`canary: laid ${CANARY_SHIFT} m east, ${pct(footprint.outside)} read off their discs`);
  }
  return { lines, problems };
}

/** the squares the ground under the marks is judged in (m) */
const LEVEL_CELL = 0.25;
/** how far a square's ground lies from the ground under the marks' middle to be off its level (m) */
const OFF_LEVEL = 0.3;
/** the least of the off-level ground that must be judged (m²): a root's top, not a sliver of it */
const OFF_LEVEL_LEAST = 1;
/** the least share of its level's cover the ground off it must have: a mark laid on its level alone covers the
 *  root's top hardly at all */
const OFF_LEVEL_SHARE = 0.7;

/** The ground under the marks on their middle's level and off it (a root's top) against what they changed: the
 *  ground off it must be covered nearly as well as the ground on it. */
function levelsCovered(laid: readonly Laid[], centre: Vec3, read: Changed, shift: number,
  canary: boolean): Judged & { picture: Pictured } {
  const discs: Disc[] = laid.map((each) => ({
    east: each.numbers[0] - shift - centre.x,
    south: each.numbers[2] - centre.z,
    radius: each.numbers[4],
  }));
  const level = groundHeight(centre.x, centre.z);
  const cells: GroundCell[] = [];
  const reach = Math.max(...discs.map((disc) => Math.hypot(disc.east, disc.south) + disc.radius));
  for (let south = -reach; south < reach; south += LEVEL_CELL) {
    for (let east = -reach; east < reach; east += LEVEL_CELL) {
      const middle = { east: east + LEVEL_CELL / 2, south: south + LEVEL_CELL / 2 };
      // (the discs' rims left out: a ragged shape covers them in part)
      if (!onDiscs(middle, discs, -RIM)) continue;
      const ground = groundHeight(centre.x + middle.east, centre.z + middle.south);
      cells.push({ ...middle, off: Math.abs(ground - level) > OFF_LEVEL });
    }
  }
  const cover = coverByLevel(read.spots, cells, LEVEL_CELL);
  const offArea = cover.offCells * LEVEL_CELL * LEVEL_CELL;
  // (judged against the floor's own cover, never 100%: a ragged shape, pale frost on pale stone)
  const least = cover.on * OFF_LEVEL_SHARE;
  const covered = `the raised or sunk ground under it (${offArea.toFixed(1)} m², ${OFF_LEVEL} m or more off its`
    + ` middle's level) ${pct(cover.off)} covered, the level floor ${pct(cover.on)}`;
  const lines = [`${covered} (at least ${pct(least)} needed: ${OFF_LEVEL_SHARE * 100}% of the floor's)`];
  const problems: string[] = [];
  if (offArea < OFF_LEVEL_LEAST) problems.push(`only ${offArea.toFixed(2)} m² of its ground is off its level`);
  const fails = cover.off < least;
  if (!canary && fails) problems.push(`the raised or sunk ground ${pct(cover.off)} covered, under ${pct(least)}`);
  if (canary) lines.push(`canary: each box at its middle's ground alone, the raised ground ${pct(cover.off)} covered`);
  if (canary && !fails) problems.push('canary: laid at its middle\'s level alone, the raised ground read covered');
  const eachCovered = cellsCovered(read.spots, cells, LEVEL_CELL);
  const picture = coverPicture('the ground judged, straight down', read.plan, cells, eachCovered, LEVEL_CELL);
  return { lines, problems, picture };
}

/** Where the pictures straight down are centred: the ground under him, on either side of an A/B. */
const groundUnderHim = (): Vec3 => new Vec3(G.player.pos.x, G.player.pos.y, G.player.pos.z);

/** The cast on a commit with no marks: pictured as the mark is, at the same moment after the press, so an A/B's
 *  pictures set main's mesh decal beside the mark. Nothing is read: there's no pool to tell its marks by. */
async function decalsAlone(lab: Lab, skill: string, at: number, spot: [number, number], stand: Stand,
  gear?: HeldStyle): Promise<Report> {
  await lab.setup({ view: 'top', at: spot, gear });
  const step = stand === 'step' ? await layStep(lab, spot[0], spot[1]) : null;
  try {
    return await decalsPictured(lab, skill, at);
  } finally {
    step?.lift();
  }
}

/** The cast pictured with no pool to read. */
async function decalsPictured(lab: Lab, skill: string, at: number): Promise<Report> {
  bindKnown(skill);
  const { key, def } = skillNamed(skill);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  const aim = G.player.pos.clone().add(new Vec3(0, 0, 4));
  await lab.step(at, (frame) => (frame === 0 ? pressing(key, aim, true) : { aim }));
  const views: ViewName[] = ['top', 'third'];
  const label = `${def.name}'s mark`;
  const plan = { at: groundUnderHim(), distance: PLAN_DISTANCE };
  const moments = [lab.picture(label, views), lab.picture(`${label}, straight down`, ['plan'], [], plan)];
  return { text: `${def.name}: this commit lays no marks (its decals pictured alone)`, problems: [], moments };
}

/** The step he cast beside. */
function stepLine(step: LaidStep): string {
  return `beside a step of the lab's own ${STEP.high} m high, its middle at (${step.middle[0].toFixed(1)}, `
    + `${step.middle[1].toFixed(1)}), ${STEP.wide} by ${STEP.deep} m`;
}

/** A mark's kind by its number (`KINDS` in fx/marks.ts). */
const KIND_NAMES = ['scorch', 'frost', 'splash', 'crack', 'ring'];

const pct = (share: number): string => `${(share * 100).toFixed(2)}%`;
