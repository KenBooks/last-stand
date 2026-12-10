// Moonleap's recorded sounds as the game sends them to WebAudio (tools/lab `moonleap`; src/core/sounds/moonleap.ts):
// every buffer source started on one of the owner's clips, read where it's started and stopped (when, by the game's
// clock, at what rate, looping or not), held to the leap's moments: the spring and the float's loop at the cast, the
// loop stopped and the landing at the landing, a loose a moon arrow, the mark once a head it settles on, and each
// headshot's impact on the frame its hit was dealt. The sounds' own bookkeeping is what's checked, so none is read.
import { MOON_CLIPS, MOON_CLIP_FAULTS } from '../../../src/core/sounds/moonleap';
import { ClipTapOf, clipsInOf, onsetOf, type Heard as HeardOf } from './clipTap';

export { onsetOf };

/** a clip's name in `MOON_CLIPS` */
type ClipName = keyof typeof MOON_CLIPS;

/** one frame of the lab's clock (s) and what a moment may miss by: a frame either way */
const FRAME = 1 / 60;
const ONE_FRAME = FRAME + 1e-3;
/** a loose's pitch may stray this share either way, and the float may take this long past its landing to stop (its
 *  fade out and the stop after, s) */
const STRAY = 0.04;
const FLOAT_STOPS_BY = 0.45;
/** the faults the sounds' canary plants: the headshot 120 ms late, the float never stopped, the mark every frame */
const PLANTED = { late: 0.12, floatKept: true, markEvery: true };

/** One of Moonleap's clips started (`clipTap.ts`). */
export type Heard = HeardOf<ClipName>;

/** Every source started on one of Moonleap's clips from now on, kept until `remove`. */
export class ClipTap extends ClipTapOf<ClipName> {
  constructor() {
    super(MOON_CLIPS);
  }
}

/** Every clip fetched and decoded, as a hero with the skill has them; the clips still missing after. */
export function clipsIn(): Promise<string[]> {
  return clipsInOf(MOON_CLIPS);
}

/** The sounds' faults planted (`on`), or none. */
export function plantSoundFaults(on: boolean): void {
  Object.assign(MOON_CLIP_FAULTS, on ? PLANTED : { late: 0, floatKept: false, markEvery: false });
}

/** The leap's moments the sounds are held to (the game's clock, s). */
export interface LeapMoments {
  cast: number;
  landed: number;
  /** her moon arrows loosed, and the times the mark settled on a head (shown, or moved to another) */
  loosed: number;
  marks: number;
  /** each headshot's hit, when dealt */
  heads: number[];
}

/** A line of what was heard. */
export function soundsLine(tap: ClipTap, moments: LeapMoments): string {
  const counts = Object.keys(MOON_CLIPS).map((name) => `${name} ${tap.of(name as ClipName).length}`).join(', ');
  const onset = MOON_CLIPS.headshot.buffer ? onsetOf(MOON_CLIPS.headshot.buffer) : 0;
  const offs = headshotOffs(tap, moments.heads, onset).map((off) => `${Math.round(off * 1000)}`).join(' ');
  return `sounds: ${counts}; headshot impact (its onset ${(onset * 1000).toFixed(1)} ms into the clip) off its hit by `
    + `[${offs}] ms; mark settled ${moments.marks} times`;
}

/** How far each headshot's impact sounded from its hit (s): the nearest headshot started to it, its onset added. */
function headshotOffs(tap: ClipTap, heads: number[], onset: number): number[] {
  const starts = tap.of('headshot');
  return heads.map((hit) => {
    const nearest = starts.map((heard) => heard.at + onset / heard.rate - hit);
    return nearest.reduce((best, off) => (Math.abs(off) < Math.abs(best) ? off : best), Infinity);
  });
}

/** What the sounds must have done, each a line saying so when they didn't. */
export function soundProblems(tap: ClipTap, moments: LeapMoments): string[] {
  const problems: string[] = [];
  const once = (clip: ClipName, at: number, what: string): void => {
    const starts = tap.of(clip);
    if (starts.length !== 1) problems.push(`${what}: heard ${starts.length} times, not once`);
    else if (Math.abs(starts[0].at - at) > ONE_FRAME) {
      problems.push(`${what}: heard ${((starts[0].at - at) * 1000).toFixed(0)} ms off its moment`);
    }
  };
  once('launch', moments.cast, 'the spring');
  once('float', moments.cast, 'the float');
  once('landing', moments.landed, 'the landing');
  const float = tap.of('float')[0];
  if (float && !float.loop) problems.push('the float played once through, not looped');
  if (float && float.stopped === null) problems.push('the float never stopped');
  else if (float && float.stopped !== null && (float.stopped < moments.landed - ONE_FRAME
    || float.stopped > moments.landed + FLOAT_STOPS_BY)) {
    problems.push(`the float stopped ${((float.stopped - moments.landed) * 1000).toFixed(0)} ms off her landing`);
  }
  const looses = tap.of('loose');
  if (looses.length !== moments.loosed) problems.push(`${looses.length} looses heard for ${moments.loosed} moon arrows`);
  if (looses.some((heard) => Math.abs(heard.rate - 1) > STRAY + 1e-6)) problems.push('a loose strayed past 4% in pitch');
  if (looses.length > 2 && new Set(looses.map((heard) => heard.rate.toFixed(4))).size === 1) {
    problems.push('every loose at one pitch');
  }
  const marks = tap.of('mark').length;
  if (marks === 0 || marks !== moments.marks) problems.push(`the mark heard ${marks} times as it settled ${moments.marks}`);
  const onset = MOON_CLIPS.headshot.buffer ? onsetOf(MOON_CLIPS.headshot.buffer) : 0;
  if (tap.of('headshot').length !== moments.heads.length) {
    problems.push(`${tap.of('headshot').length} headshots heard for ${moments.heads.length} dealt`);
  }
  const late = headshotOffs(tap, moments.heads, onset).filter((off) => Math.abs(off) > ONE_FRAME);
  if (late.length) problems.push(`${late.length} headshots heard off their hit's frame (by ${late.map((off) => `${Math.round(off * 1000)} ms`).join(', ')})`);
  return problems;
}

/** the problems the sounds' canary must be named by, one a fault */
export const SOUND_FAULTS = ['headshots heard off', 'float never stopped', 'mark heard'];
