// A track's loop as a browser plays it: decoded from its MP3, the stretch before its loop's end joined to its loop's
// start, against the same samples played straight (a track is cut so the two are the same, `track.ts`); a decoder's
// delay at the file's start shifts both alike. The seam is clean when the join differs from the straight samples no
// more than the MP3's own coding does.
import type { Audio } from './audio.ts';
import { LEAD } from './track.ts';

/** the stretch either side of the seam compared (s), the delays a decoder might add at the file's start (s: none, an
 *  MP3's own encoder delay, 50 ms), and the most a join may differ from straight (dB under the music) */
const SPAN = 0.4;
const DELAYS = [0.0, 1105 / 44100, 0.05];
const CLEAN_DB = -20.0;

/** A seam as heard after a decoder's `delay` (s): how far the join differs from straight, in dB under the music (the
 *  lower the cleaner), and its largest step from one sample to the next against straight's. */
export interface Seam {
  delay: number;
  differsDb: number;
  stepRatio: number;
}

/** The stretch before the loop's end, then the loop's start. */
function joined(samples: Float32Array, start: number, end: number, span: number): Float32Array {
  const join = new Float32Array(2 * span);
  join.set(samples.subarray(end - span, end));
  join.set(samples.subarray(start, start + span), span);
  return join;
}

/** The root mean square of `values`. */
function rms(values: ArrayLike<number>): number {
  let squares = 0;
  for (let index = 0; index < values.length; index++) squares += values[index] * values[index];
  return Math.sqrt(squares / values.length);
}

/** The largest step between neighbouring samples. */
function largestStep(values: Float32Array): number {
  let largest = 0;
  for (let index = 1; index < values.length; index++) {
    largest = Math.max(largest, Math.abs(values[index] - values[index - 1]));
  }
  return largest;
}

/** The mono mix of `audio` after a decoder's `delay` of silence (s). */
function delayedMono(audio: Audio, delay: number): Float32Array {
  const pad = audio.at(delay);
  const mixed = audio.mono();
  const samples = new Float32Array(pad + mixed.length);
  samples.set(mixed, pad);
  return samples;
}

/** The seam heard from `audio` played after a decoder's `delay` (s). */
function seamAfter(audio: Audio, loopStart: number, loopEnd: number, delay: number): Seam {
  const samples = delayedMono(audio, delay);
  const span = audio.at(SPAN);
  const start = audio.at(loopStart);
  const end = audio.at(loopEnd);
  const join = joined(samples, start, end, span);
  const straight = samples.slice(start - span, start + span);
  const level = rms(straight) + 1e-12;
  const difference = join.map((value, index) => value - straight[index]);
  const differs = rms(difference) + 1e-12;
  const steps = largestStep(join) / Math.max(largestStep(straight), 1e-12);
  return { delay, differsDb: 20 * Math.log10(differs / level), stepRatio: steps };
}

/** The seam after each delay a decoder might add (none past `LEAD`, which a track is cut to take). */
export function seams(audio: Audio, loopStart: number, loopEnd: number): Seam[] {
  return DELAYS.filter((delay) => delay < LEAD).map((delay) => seamAfter(audio, loopStart, loopEnd, delay));
}

/** Whether a seam is heard as none. */
export function clean(seam: Seam): boolean {
  return seam.differsDb <= CLEAN_DB && seam.stepRatio <= 1.5;
}

/** the windows the level through a crossfade is taken in (s), how far either side of it the music's own windows are
 *  (s), and the most its windows may dip under or rise over the music's quietest or loudest (dB): music swings between
 *  its hits and the gaps between them, so a dip is a window quieter than any round it */
const LEVEL_WINDOW = 0.25;
const AROUND = 3.0;
const LEVEL_SLACK = 3.0;

/** The level through a crossfade (dB, its quietest and loudest windows) and the music's round it (the same). */
export interface FadeLevel {
  quietest: number;
  loudest: number;
  aroundQuietest: number;
  aroundLoudest: number;
}

/** Whether a crossfade holds within the music's own range round it, give or take `LEVEL_SLACK`. */
export function even(level: FadeLevel): boolean {
  return level.quietest >= level.aroundQuietest - LEVEL_SLACK && level.loudest <= level.aroundLoudest + LEVEL_SLACK;
}

/** A stretch's level (dB, its RMS). */
export function levelDb(samples: ArrayLike<number>): number {
  return 20 * Math.log10(rms(samples) + 1e-12);
}

/** The level of each window from `start` to `end` (samples), as far as the samples go. */
function windowLevels(mono: Float32Array, start: number, end: number, window: number): number[] {
  const last = Math.min(end, mono.length);
  const levels: number[] = [];
  for (let at = Math.max(0, start); at < last - window + 1; at += window) {
    levels.push(levelDb(mono.subarray(at, at + window)));
  }
  return levels;
}

/** The level through the crossfade from `fadeFrom` (s) over `fade` s, against the music's `AROUND` either side. */
export function fadeLevel(audio: Audio, fadeFrom: number, fade: number): FadeLevel {
  const mono = audio.mono();
  const start = audio.at(fadeFrom);
  const end = audio.at(fadeFrom + fade);
  const window = audio.at(LEVEL_WINDOW);
  const around = audio.at(AROUND);
  const inside = windowLevels(mono, start, end, window);
  const outside = [
    ...windowLevels(mono, start - around, start, window),
    ...windowLevels(mono, end, end + around, window),
  ];
  return {
    quietest: Math.min(...inside),
    loudest: Math.max(...inside),
    aroundQuietest: Math.min(...outside),
    aroundLoudest: Math.max(...outside),
  };
}
