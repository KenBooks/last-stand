// The owner's recorded sounds as the game sends them to WebAudio (`src/core/clips.ts`): every buffer source started
// on one of a skill's clips, read where it's started and stopped (when, by the game's clock with its start's delay
// added, at what rate, looping or not). A skill's measure holds them to its moments (`moonleapSounds.ts`,
// `colossusSounds.ts`); the sounds' own bookkeeping is what's checked, so none of it is read.
import { G } from '../../../src/state';
import type { Clip } from '../../../src/core/clips';

/** One clip started: which, when it sounds (the game's clock, s: its start's delay added), its rate, whether it
 *  loops, and when it was stopped (null: never). */
export interface Heard<N extends string = string> {
  clip: N;
  at: number;
  rate: number;
  loop: boolean;
  stopped: number | null;
}

type Start = AudioBufferSourceNode['start'];
type Stop = AudioBufferSourceNode['stop'];

/** The game's time a source's `when` (the context's clock) falls at. */
function gameTimeOf(node: AudioScheduledSourceNode, when: number): number {
  return G.time + Math.max(0, when - node.context.currentTime);
}

/** Every source started on one of `clips` (each in by now) from now on, kept until `remove`. */
export class ClipTapOf<N extends string> {
  readonly heard: Heard<N>[] = [];
  private readonly names = new Map<AudioBuffer, N>();
  private readonly playing = new Map<AudioBufferSourceNode, Heard<N>>();
  private readonly start: Start;
  private readonly stop: Stop;

  constructor(clips: Record<N, Clip>) {
    for (const [name, clip] of Object.entries(clips) as [N, Clip][]) {
      if (clip.buffer) this.names.set(clip.buffer, name);
    }
    const prototype = AudioBufferSourceNode.prototype;
    this.start = prototype.start;
    this.stop = prototype.stop;
    const tap = this;
    prototype.start = function start(this: AudioBufferSourceNode, when = 0, ...rest: number[]): void {
      tap.started(this, when);
      tap.start.call(this, when, ...rest);
    };
    prototype.stop = function stop(this: AudioBufferSourceNode, when = 0): void {
      const heard = tap.playing.get(this);
      if (heard && heard.stopped === null) heard.stopped = gameTimeOf(this, when);
      tap.stop.call(this, when);
    };
  }

  private started(node: AudioBufferSourceNode, when: number): void {
    const clip = node.buffer ? this.names.get(node.buffer) : undefined;
    if (!clip) return;
    const heard = { clip, at: gameTimeOf(node, when), rate: node.playbackRate.value, loop: node.loop, stopped: null };
    this.heard.push(heard);
    this.playing.set(node, heard);
  }

  /** The clip's starts. */
  of(clip: N): Heard<N>[] {
    return this.heard.filter((heard) => heard.clip === clip);
  }

  /** The page's own `start` and `stop` put back. */
  remove(): void {
    AudioBufferSourceNode.prototype.start = this.start;
    AudioBufferSourceNode.prototype.stop = this.stop;
  }
}

/** Every clip of `clips` fetched and decoded, as a hero with their skill has them; the names still missing after. */
export async function clipsInOf(clips: Record<string, Clip>): Promise<string[]> {
  await Promise.all(Object.values(clips).map((clip) => clip.want()));
  return Object.entries(clips).filter(([, clip]) => !clip.buffer).map(([name]) => name);
}

/** a share of a clip's loudest sample its impact rises past: its onset */
const ONSET_SHARE = 0.1;

/** Where a buffer's impact starts (s): its first sample past `ONSET_SHARE` of its loudest, as decoded. */
export function onsetOf(buffer: AudioBuffer): number {
  const samples = buffer.getChannelData(0);
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  const at = samples.findIndex((sample) => Math.abs(sample) >= peak * ONSET_SHARE);
  return Math.max(0, at) / buffer.sampleRate;
}
