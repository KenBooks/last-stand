// What `lab tavern` reads of Kenneth's round 7 on the tavern's keeper: the bottles tidied with one hand (his hands
// never crossed before him, his other at his side: "not both hands... his hands are crossed, and they are doing some
// weird motions"); his quiet tasks each seen in his day (the bottles looked over, the mugs counted, the counter's shelf
// checked, the plates studied); and the bar's call (`counterCalls`): a hero given an ale stood at the bar calls him no
// longer, a talk opened with him does ("Opening the talk menu with him should: that alone is his sign"). And its
// moments as the player sees them (`round7Looks`, `lab tavern --looks --round7`).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Keeper } from '../../../src/entities/models/keeper';
import { villageObject } from '../../../src/game/village';
import { tavernLink } from '../../../src/net/tavernLink';
import { stand, viewAs } from './houses';
import type { Stepper } from './takeAle';

/** the quiet tasks' steps, each of which his day must show (task: its step) */
export const QUIET: Readonly<Record<string, string>> = {
  lookBottles: 'look over bottles', count: 'count mugs', checkStock: 'check stock', plates: 'study plates',
};
/** tidying the bottles: his left hand at least this far to his left of his right (m across him: crossed, it was to the
 *  right of it), and no higher over his hips than this (m: at his side, it hangs about at them) */
export const BOTTLE_HANDS_APART = 0.08, BOTTLE_FREE_HAND_MOST = 0.15;
/** collecting a mug from a table: the most his body may be from the mug as he takes it (m, across the floor: from beyond
 *  the long table's bench, some 0.9 m, he bent right over it, Victor's review of #1062) */
export const PICK_REACH_MOST = 0.75;
/** how long a hand eases from one hold to the next (s: keeper.ts `ARM_BLEND`) */
const HOLD_BLEND = 0.7;
const RATE = 60;
/** the bar's call: how long he's watched not coming for a served hero at the bar, and given to come for a talk (frames) */
const NOT_CALLED_FOR = 6 * RATE, TALK_CALLS_IN = 8 * RATE, SETTLE_IN = 10 * RATE;

/** The worst of something, and where. */
class Worst {
  value = -Infinity;
  at = '';
  see(value: number, at: () => string): void {
    if (value <= this.value) return;
    this.value = value;
    this.at = at();
  }
}

/** What every frame of his day must keep (round 7). */
export class Round7Watch {
  private readonly hands: [Vec3, Vec3] = [new Vec3(), new Vec3()];
  private readonly v = new Vec3();
  private stepWas = '';
  private stepFor = 0;
  /** frames read tidying the bottles (after each hold's blend), the least his hands were apart across him, his free
   *  hand's most over his hips */
  bottleFrames = 0;
  readonly crossed = new Worst();
  readonly freeHand = new Worst();
  /** frames seen of each quiet task's step */
  readonly quiet = new Map<string, number>();
  /** collecting from a table: the mugs taken, and his body's furthest from the mug as his hand took it */
  picks = 0;
  readonly reach = new Worst();
  private carried = false;

  read(tv: TavernKeeper, keeper: Keeper, doing: string): void {
    const step = tv.doing().step;
    this.stepFor = step === this.stepWas ? this.stepFor + 1 / RATE : 0;
    this.stepWas = step;
    for (const name of Object.values(QUIET)) if (step === name) this.quiet.set(name, (this.quiet.get(name) ?? 0) + 1);
    this.readPick(tv, keeper, step, doing);
    if (step !== 'tidy bottles' || this.stepFor <= HOLD_BLEND) return;
    this.bottleFrames++;
    keeper.hands(this.hands);
    // (across him: his left as `ahead` has it, +cos, -sin of his facing)
    const yaw = keeper.root.rotation.y;
    const across = (p: Vec3) => p.x * Math.cos(yaw) - p.z * Math.sin(yaw);
    const apart = across(this.hands[0]) - across(this.hands[1]);
    this.crossed.see(-apart, () => `his hands ${(apart * 100).toFixed(1)} cm apart across him, ${doing}`);
    const up = this.hands[0].y - keeper.joints.hips.getWorldPosition(this.v).y;
    this.freeHand.see(up, () => `his free hand ${(up * 100).toFixed(0)} cm over his hips, ${doing}`);
  }

  /** a mug taken up from a table: how far his body was from it as his hand closed on it */
  private readPick(tv: TavernKeeper, keeper: Keeper, step: string, doing: string): void {
    // (the mug's place on its table read until he takes it: his body's distance to it then is how far he had to reach,
    // where his hand's distance is held to his arm's length however far over the table he bent: from beyond the bench
    // his hand read 62 cm out, from beside the table 59)
    const carried = tv.mugs.mugs.find((m) => m.place.at === 'keeper');
    const took = !!carried && !this.carried && step === 'collect' ? this.onTable.get(carried.id) : undefined;
    this.carried = !!carried;
    this.onTable.clear();
    for (const m of tv.mugs.mugs) if (m.place.at === 'table') this.onTable.set(m.id, { x: m.place.x, z: m.place.z });
    if (!took) return;
    const room = keeper.root.parent!;
    const me = room.worldToLocal(keeper.root.getWorldPosition(this.v));
    this.picks++;
    const reach = Math.hypot(took.x - me.x, took.z - me.z);
    this.reach.see(reach, () => `the mug ${(reach * 100).toFixed(0)} cm from his body across the floor as he took it, ${doing}`);
  }
  /** the mugs on the tables last frame, by id: where each stood (room m) */
  private readonly onTable = new Map<number, { x: number; z: number }>();

  problems(): string[] {
    const out: string[] = [];
    if (this.reach.value > PICK_REACH_MOST) out.push(`round 7: he bent over the table collecting a mug: ${this.reach.at}`);
    if (!this.bottleFrames) out.push('round 7: his bottles were never read tidied');
    if (-this.crossed.value < BOTTLE_HANDS_APART) out.push(`round 7: his hands crossed tidying the bottles: ${this.crossed.at}`);
    if (this.freeHand.value > BOTTLE_FREE_HAND_MOST) out.push(`round 7: both his hands on the bottles: ${this.freeHand.at}`);
    // (each quiet task's own frames are judged in `round7Looks`, where each is set: a day the lab watches ends before
    // the last of them comes round)
    return out;
  }

  said(): string {
    const cm = (w: Worst, sign = 1) => (w.value === -Infinity ? '-' : `${(sign * w.value * 100).toFixed(0)} cm`);
    const reach = this.reach.value === -Infinity ? '-' : `${(this.reach.value * 100).toFixed(0)} cm (${this.reach.at})`;
    return `round 7: ${this.picks} mugs collected from tables, at most ${reach} from his body as he took one; `
      + `tidying the bottles (${this.bottleFrames} frames) his hands at least ${cm(this.crossed, -1)} apart `
      + `across him, his free hand at most ${cm(this.freeHand)} over his hips; his quiet tasks seen `
      + Object.values(QUIET).map((name) => `${name} ${((this.quiet.get(name) ?? 0) / RATE).toFixed(1)} s`).join(', ');
  }
}

/** What a fixture gives `lab tavern`. */
export interface Found { lines: string[]; problems: string[]; moments: Pictured[] }

/** The bar's call once he's served this hero: stood at the bar he calls him no longer, a talk opened does. `shots`:
 *  the two moments pictured as the player sees them. */
export async function counterCalls(tv: TavernKeeper, run: Stepper, lab: Lab | null): Promise<Found> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const me = tavernLink.self() || 'me';
  if (!tv.served().includes(me)) {
    problems.push(`round 7: the hero was never counted served (served: ${tv.served().join(', ') || 'none'})`);
    return { lines, problems, moments };
  }
  keeperTalk.talking = false;
  standAtBar();
  // (his minding of the bar from before let go first, and a task begun)
  let settled = 0;
  for (; settled < SETTLE_IN && tv.doing().job === 'attend'; settled++) await run(1, () => ({}));
  if (tv.doing().job === 'attend') problems.push('round 7: he never left the bar with a served hero stood at it');
  let came = 0, cameAt = '';
  const jobs = new Set<string>();
  for (let f = 0; f < NOT_CALLED_FOR; f++) {
    await run(1, () => ({}));
    const d = tv.doing();
    jobs.add(d.job);
    if (d.job === 'attend' && !came++) cameAt = `${(f / RATE).toFixed(1)} s on, ${d.step}`;
  }
  if (lab) moments.push(await lab.screen('50-served-at-the-bar', ['a hero already given his ale stood at the bar: he goes on with his work']));
  lines.push(`round 7: a served hero at the bar for ${NOT_CALLED_FOR / RATE} s: ${came ? `he came to the bar (${cameAt})` : 'he went on with his work'} (${[...jobs].join(', ')})`);
  if (came) problems.push(`round 7: a served hero stood at the bar called him back to it (${cameAt})`);
  // (the talk opened: he comes)
  keeperTalk.talking = true;
  let at = -1;
  for (let f = 0; f < TALK_CALLS_IN && at < 0; f++) {
    await run(1, () => ({}));
    if (tv.doing().step === 'attend') at = f;
  }
  if (lab) moments.push(await lab.screen('51-talk-calls-him', ['the talk with him opened: he comes to the bar']));
  keeperTalk.talking = false;
  lines.push(`round 7: the talk opened: ${at < 0 ? 'he NEVER came to the bar' : `at the bar in ${(at / RATE).toFixed(1)} s`}`);
  if (at < 0) problems.push(`round 7: a talk opened with him never brought him to the bar (${tv.doing().job}: ${tv.doing().step})`);
  return { lines, problems, moments };
}

/** The hero stood before the tap at the bar, facing the keeper's stand there. */
function standAtBar(): void {
  const him = villageObject('keeper')!;
  G.player.walkTo = null;
  G.player.place(new Vec3(him.stand[0], 0, him.stand[1]), Math.atan2(him.at[0] - him.stand[0], him.at[1] - him.stand[1]));
}

/** a strip's frames: one every `EVERY` frames, `MOST` of them */
const EVERY = 30, MOST = 10;

/** Round 7's moments as the player sees them: a strip of each quiet task and of the bottles tidied, close in the room's
 *  light from beside and behind him, the hero by the door. */
export async function round7Looks(lab: Lab, tv: TavernKeeper, keeper: Keeper): Promise<{ moments: Pictured[]; problems: string[] }> {
  const moments: Pictured[] = [], problems: string[] = [];
  const tasks: [string, string, string][] = [
    ['bottles', 'tidy bottles', 'tidying the bottles: one hand, his rag down a bottle\'s side, then the next'],
    ['lookBottles', QUIET.lookBottles, 'looking over the bottles, one straightened on the way'],
    ['count', QUIET.count, 'counting the clean mugs by eye, a nod for each'],
    ['checkStock', QUIET.checkStock, 'checking the shelf under the back counter for what\'s missing'],
    ['plates', QUIET.plates, 'studying the plates on their shelf'],
  ];
  await stand(lab, [0.3, 2.9], Math.PI / 2);
  await viewAs(lab, 'top');
  for (const [task, step, note] of tasks) {
    tv.setTask(task);
    let on = 0;
    for (let f = 0; f < 3000 && on < 1; f++) {
      await lab.step(1);
      if (tv.doing().step === step) on++;
    }
    if (!on) {
      problems.push(`round 7: ${step} never came (${tv.doing().job}: ${tv.doing().step})`);
      continue;
    }
    const tiles: Tile[] = [];
    for (let f = 0; f < EVERY * MOST && tiles.length < MOST * 2; f++) {
      if (tv.doing().step !== step) break;
      if (f % EVERY === 0) tiles.push(...frameOf(lab, keeper, `${(f / RATE).toFixed(1)} s`));
      await lab.step(1);
    }
    moments.push({ label: `52-${task}`, tiles, notes: [`${note}: a frame every ${(EVERY / RATE).toFixed(1)} s, from behind his `
      + 'right shoulder and from his left, in the room\'s light'] });
  }
  return { moments, problems };
}

/** a strip's frame of him: from behind his right shoulder and from his left, his whole upper body, the hero hidden */
function frameOf(lab: Lab, keeper: Keeper, when: string): Tile[] {
  const at = keeper.joints.chest.getWorldPosition(new Vec3());
  const facing = G.player.facing;
  G.player.facing = keeper.root.rotation.y;
  lab.model.root.visible = false;
  const tiles = lab.capture(['back', 'left'], { at, distance: 2.2 }).map((tile) => ({ ...tile, view: `${when} ${tile.view}` }));
  lab.model.root.visible = true;
  G.player.facing = facing;
  return tiles;
}
