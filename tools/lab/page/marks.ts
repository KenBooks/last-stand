// `lab marks`: a skill's mark on the ground (`fx/marks.ts`, laid by the engine's lit shader) where the skill landed.
// Glacial Nova is cast from above, and the ground under it pictured straight down with the marks shown and without
// them, at one moment: the pixels they change are the mark as drawn, and their middle must lie where the skill laid
// it (a blow's scorch ahead of him, a nova's frost under him).
// Then its life is let run out, and none of it may be left. The canary lays every mark 2 m off (`marks.shift`).
// On a commit with no marks (main before them, its mesh decals: an A/B's other side) the cast is pictured alone at
// the same moment, so `--ab` sets the decal beside the mark.
import { Vec3 } from './sceneApi.ts';
import type { Drawn, Lab, Pictured, Report, ViewName } from './lab';
import { G } from '../../../src/state';
import type { BiomeId } from '../../../src/data/biomes';
type MarksModule = typeof import('../../../src/fx/marks');
import { bindKnown, pressing, skillNamed } from './cast';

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
}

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
/** frames past its life a mark must be gone by */
const GONE_PAST = 20;

/** What the marks drawn change in the picture: their share of it and their middle's offset from its middle (m). */
interface Changed {
  share: number;
  /** the ground they change, m² */
  area: number;
  east: number;
  south: number;
}

/** The picture with the marks and without them, compared pixel by pixel. */
function compare(shown: Drawn, hidden: Drawn): Changed {
  const width = shown.canvas.width;
  const height = shown.canvas.height;
  const seen = shown.canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const bare = hidden.canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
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
    }
  }
  // (straight down, north up: the picture's height is the field of view's span on the ground)
  const metresPerPixel = 2 * DISTANCE * Math.tan(FOV / 2 * Math.PI / 180) / height;
  if (count === 0) return { share: 0, area: 0, east: 0, south: 0 };
  return {
    share: count / (width * height),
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
  showBiome(options.biome);
  if (!POOL) return decalsAlone(lab, skill);
  const { MARKS, MARK_TUNE } = POOL;
  await lab.setup({ view: 'top', at: OPEN, tune: { 'marks.shift': [shift], 'marks.shown': [1] } });
  bindKnown(skill);
  const { key, def } = skillNamed(skill);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  const aim = G.player.pos.clone().add(new Vec3(0, 0, 4));
  const before = MARKS.laid.length;
  await lab.step(PICTURED_AT, (frame) => (frame === 0 ? pressing(key, aim, true) : { aim }));
  if (MARKS.laid.length <= before) throw new Error(`${def.name} laid no mark in ${PICTURED_AT} frames`);
  const laid = MARKS.laid[MARKS.laid.length - 1];
  // (where the skill laid it: the canary's shift is the engine's, not the skill's)
  const centre = new Vec3(laid.numbers[0] - MARK_TUNE.shift, laid.numbers[1], laid.numbers[2]);
  const read = drawnBothWays(lab, centre, POOL);
  const moments = picturedBothWays(lab, `${def.name}'s mark`, groundUnderHim(), POOL);
  await lab.until(() => !MARKS.laid.includes(laid), 60 * 30, `${def.name}'s mark never went`, () => ({ aim }));
  await lab.step(GONE_PAST, () => ({ aim }));
  const left = drawnBothWays(lab, centre, POOL);

  const off = Math.hypot(read.east, read.south);
  const across = laid.numbers[4] * 2;
  const ofDisc = read.area / (Math.PI * (across / 2) ** 2);
  const problems: string[] = [];
  if (ofDisc < DRAWN_LEAST) problems.push(`the mark changed ${pct(ofDisc)} of its disc: not drawn`);
  if (!options.canary && off > OFF_MOST) {
    problems.push(`the mark's middle lies ${off.toFixed(2)} m off where it was laid`);
  }
  if (options.canary && read.east < CANARY_READ) {
    problems.push(`canary: the mark laid ${CANARY_SHIFT} m east read ${read.east.toFixed(2)} m east`);
  }
  if (left.share > 0) problems.push(`its life over, the marks still change ${pct(left.share)} of the picture`);
  const lines = [
    `${def.name}: a ${KIND_NAMES[laid.numbers[7]]} ${across.toFixed(1)} m across changes ${pct(ofDisc)} of its disc`
      + ` (${pct(read.share)} of the ground pictured from ${DISTANCE} m)`,
    `its middle ${read.east.toFixed(2)} m east and ${read.south.toFixed(2)} m south of where it was laid`
      + ` (${off.toFixed(2)} m)`,
    `its life over: ${pct(left.share)} changed`,
  ];
  if (options.canary) lines.push(`canary: laid ${CANARY_SHIFT} m east, read ${read.east.toFixed(2)} m east`);
  return { text: lines.join('\n'), problems, moments };
}

/** Where the pictures straight down are centred: the ground under him, on either side of an A/B. */
const groundUnderHim = (): Vec3 => new Vec3(G.player.pos.x, G.player.pos.y, G.player.pos.z);

/** The cast on a commit with no marks: pictured as the mark is, at the same moment after the press, so an A/B's
 *  pictures set main's mesh decal beside the mark. Nothing is read: there's no pool to tell its marks by. */
async function decalsAlone(lab: Lab, skill: string): Promise<Report> {
  await lab.setup({ view: 'top', at: OPEN });
  bindKnown(skill);
  const { key, def } = skillNamed(skill);
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  const aim = G.player.pos.clone().add(new Vec3(0, 0, 4));
  await lab.step(PICTURED_AT, (frame) => (frame === 0 ? pressing(key, aim, true) : { aim }));
  const views: ViewName[] = ['top', 'third'];
  const label = `${def.name}'s mark`;
  const plan = { at: groundUnderHim(), distance: PLAN_DISTANCE };
  const moments = [lab.picture(label, views), lab.picture(`${label}, straight down`, ['plan'], [], plan)];
  return { text: `${def.name}: this commit lays no marks (its decals pictured alone)`, problems: [], moments };
}

/** A mark's kind by its number (`KINDS` in fx/marks.ts). */
const KIND_NAMES = ['scorch', 'frost', 'splash', 'crack', 'ring'];

const pct = (share: number): string => `${(share * 100).toFixed(2)}%`;
