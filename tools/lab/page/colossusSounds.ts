// Colossus Form's recorded sounds as the game sends them to WebAudio (tools/lab `colossus`;
// src/core/sounds/colossusForm.ts): the roar of the stone climbing over him started once, on the frame the form
// starts; the settle as the last plate goes home once, on the frame he's grown; the break once, its first crack its
// first sample, on the frame the shell starts falling. The clips are read as their buffer sources start
// (`clipTap.ts`); the settle is a procedural voice, read where the form calls it.
import { G } from '../../../src/state';
import { colossusSounds, COLOSSUS_CLIPS, COLOSSUS_CLIP_FAULTS } from '../../../src/core/sounds/colossusForm';
import { ClipTapOf, clipsInOf, onsetOf } from './clipTap';

/** a clip's name in `COLOSSUS_CLIPS` */
type ClipName = keyof typeof COLOSSUS_CLIPS;

/** one frame of the lab's clock (s), and what a moment may miss by: a frame either way */
const ONE_FRAME = 1 / 60 + 1e-3;
/** the faults the sounds' canary plants: the break 120 ms late, the roar started twice */
const PLANTED = { late: 0.12, castTwice: true };

/** The form's moments the sounds are held to (the game's clock, s). */
export interface FormMoments {
  /** the form started, he was grown (`grown` 1), the shell started falling */
  cast: number;
  grown: number;
  ending: number;
}

/** Every source started on one of the form's clips, and each settle called, from now on, kept until `remove`. */
export class FormSoundTap {
  readonly clips = new ClipTapOf<ClipName>(COLOSSUS_CLIPS);
  /** each settle's call (the game's clock, s) */
  readonly settles: number[] = [];
  private readonly settle = colossusSounds.settle;

  constructor() {
    const settles = this.settles;
    const settle = this.settle;
    colossusSounds.settle = (): void => {
      settles.push(G.time);
      settle();
    };
  }

  /** The page's own `start`, `stop` and settle put back. */
  remove(): void {
    this.clips.remove();
    colossusSounds.settle = this.settle;
  }
}

/** Both clips fetched and decoded, as a hero with the skill has them; the clips still missing after. */
export function formClipsIn(): Promise<string[]> {
  return clipsInOf(COLOSSUS_CLIPS);
}

/** The sounds' faults planted (`on`), or none. */
export function plantFormSoundFaults(on: boolean): void {
  Object.assign(COLOSSUS_CLIP_FAULTS, on ? PLANTED : { late: 0, castTwice: false });
}

/** How far the break's first crack sounded from the shell's first fall (s): its start, its onset added. */
function breakOff(tap: FormSoundTap, moments: FormMoments): number | null {
  const start = tap.clips.of('break')[0];
  const buffer = COLOSSUS_CLIPS.break.buffer;
  if (!start || !buffer) return null;
  return start.at + onsetOf(buffer) / start.rate - moments.ending;
}

/** A line of what was heard. */
export function formSoundsLine(tap: FormSoundTap, moments: FormMoments): string {
  const at = (times: number[], moment: number): string =>
    times.map((time) => `${Math.round((time - moment) * 1000)}`).join(' ') || '-';
  const roar = tap.clips.of('cast').map((heard) => heard.at);
  const off = breakOff(tap, moments);
  return `sounds: the roar at [${at(roar, moments.cast)}] ms of the cast, the settle at [${at(tap.settles, moments.grown)}]`
    + ` ms of his growth's end, the break's first crack at ${off === null ? '-' : Math.round(off * 1000)} ms of the`
    + ` shell's fall (${tap.clips.of('break').length} heard)`;
}

/** What the sounds must have done, each a line saying so when they didn't. */
export function formSoundProblems(tap: FormSoundTap, moments: FormMoments): string[] {
  const problems: string[] = [];
  const once = (times: number[], at: number, what: string): void => {
    if (times.length !== 1) problems.push(`${what}: heard ${times.length} times, not once`);
    else if (Math.abs(times[0] - at) > ONE_FRAME) {
      problems.push(`${what}: heard ${((times[0] - at) * 1000).toFixed(0)} ms off its moment`);
    }
  };
  once(tap.clips.of('cast').map((heard) => heard.at), moments.cast, 'the roar');
  once(tap.settles, moments.grown, 'the settle');
  const breaks = tap.clips.of('break');
  const off = breakOff(tap, moments);
  if (breaks.length !== 1) problems.push(`the break: heard ${breaks.length} times, not once`);
  else if (off !== null && Math.abs(off) > ONE_FRAME) {
    problems.push(`the break: heard ${(off * 1000).toFixed(0)} ms off the shell's first fall`);
  }
  return problems;
}
