// `lab hallnear`: the other heroes asked for as the hero nears the village's hall, and not out on the square.
// `game/village.ts` asks for them outright within 22 m of the hall's door (`want`, 12 m on WebGL2): left to something
// else to ask, a return's plinths stood empty (from play: "forgot to render other heroes in hall"); crossing the square
// toward a portal or a house asks nothing. A boot asks for them as it ends (a return's in `main.ts`, the lab's own),
// so the heroes are made cold again first (`chill`, the lab's hook) and given back warm after: what's read is the
// asking, not a warm-up. Before the engine the warm-up began behind the lobby alone as he neared the hall, given up at
// a held frame, and asked for there at once a phone's square held frames of 280 to 320 ms (trace 476Y-88D5); under the
// engine the heroes' pipelines compile aside. `canary` stands him beyond the reach where he's checked near it, which
// must be caught.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { HALL, TERRACE } from '../../../src/data/village';
import * as warm from '../../../src/game/warm';
import { toLobby } from './hallMoves';

/** what `hallnear` takes */
export interface HallNearOptions {
  canary: boolean;
}

/** how far from the hall's door he's stood near it (m): within its 12 m on WebGL2, and so its 22 m on WebGPU */
const NEAR_DOOR = 8;
/** how far he's stood out on the square (m): past the 22 m it's neared at */
const FAR_FROM_DOOR = 30;
/** the frames he's given at each place to be asked for */
const ASK_FRAMES = 30;

/** A yes or a no. */
const yesNo = (value: boolean): string => (value ? 'yes' : 'no');

/** `frames` frames stepped until `done` says so; the frames stepped. */
async function stepUntil(lab: Lab, frames: number, done: () => boolean): Promise<number> {
  for (let frame = 0; frame < frames; frame++) {
    if (done()) return frame;
    await lab.step(1);
  }
  return frames;
}

/** Him stood on the square `fromDoor` metres from the hall's door, toward the square's middle; where, as a line. */
async function standFromDoor(lab: Lab, fromDoor: number): Promise<string> {
  const door = new Vec3(TERRACE.x, 0, HALL.door);
  const away = new Vec3(0, 0, 0).sub(door).setY(0).normalize();
  G.player.walkTo = null;
  G.player.pos.copy(door).addScaledVector(away, fromDoor);
  await lab.step(2);
  const at = G.player.pos;
  const measured = Math.hypot(at.x - TERRACE.x, at.z - HALL.door);
  return `stood at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}, ${measured.toFixed(1)} m from the hall's door; `
    + `the mode ${G.mode}, a menu ${G.menuOpen ? 'open' : 'shut'}, the place ${G.arena.place}`;
}

/** Out on the square: the heroes not asked for. */
async function whileFar(lab: Lab, lines: string[]): Promise<string[]> {
  lines.push(await standFromDoor(lab, FAR_FROM_DOOR));
  await stepUntil(lab, ASK_FRAMES, () => warm.isAsked('heroes'));
  lines.push(`out on the square: asked for: ${yesNo(warm.isAsked('heroes'))}`);
  return warm.isAsked('heroes') ? ['hallnear: the heroes asked for out on the square, far from the hall'] : [];
}

/** Near the hall (or, the canary, out on the square again): asked for within a few frames. */
async function whileNear(lab: Lab, lines: string[], canary: boolean): Promise<string[]> {
  lines.push(await standFromDoor(lab, canary ? FAR_FROM_DOOR : NEAR_DOOR));
  const frames = await stepUntil(lab, ASK_FRAMES, () => warm.isAsked('heroes'));
  const asked = warm.isAsked('heroes');
  lines.push(`near the hall: asked for: ${yesNo(asked)}${asked ? ` (in ${frames} frames)` : ''}`);
  return asked ? [] : [`hallnear: the heroes not asked for within ${ASK_FRAMES} frames near the hall`];
}

/** The other heroes asked for as he nears the hall, and not out on the square. */
export async function hallNear(lab: Lab, options: HallNearOptions): Promise<Report> {
  const lines: string[] = [];
  const wasWarm = warm.isWarm('heroes');
  let problems: string[];
  try {
    // (the set-up's run left for the village: the hall is neared only on its square, `villageActive` in main.ts)
    if (G.mode !== 'menu') await toLobby(lab);
    warm.chill('heroes');
    problems = [...await whileFar(lab, lines), ...await whileNear(lab, lines, options.canary)];
  } finally {
    if (wasWarm) warm.markWarm('heroes');
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const caught = problems.some((problem) => problem.includes('not asked for'));
  lines.push(`canary: stood out on the square where he's checked near the hall: ${caught ? 'caught' : 'missed'}`);
  return { text: lines.join('\n'), problems: caught ? [] : ['hallnear: the canary went unseen'] };
}
