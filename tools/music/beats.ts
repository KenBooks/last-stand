// A piece's beat: its tempo, where its beats fall, and two stretches' beats lined up by their onsets (where notes
// start), for loops whose two ends sound alike but aren't the same samples.
import type { Audio } from './audio.ts';
import { beatTrack } from './dsp/beatTrack.ts';
import { onsetStrength } from './dsp/onset.ts';
import { resample } from './dsp/resample.ts';
import { argmax, median, roundHalfEven } from './dsp/stats.ts';

/** the rate the onsets are found at, their hop (samples: 2.9 ms), how long a stretch is lined up (s), and how far
 *  either way of a lag it's searched (a share of a beat) */
const RATE = 22050;
const HOP = 64;
const SPAN = 8.0;
const REACH = 0.5;

/** The piece's tempo (beats a minute), its beats (s), and its onset strength (`step` s apart). */
export class Beat {
  readonly tempo: number;
  readonly beats: Float64Array;
  readonly onsets: Float64Array;
  readonly step: number;

  constructor(tempo: number, beats: Float64Array, onsets: Float64Array, step: number) {
    this.tempo = tempo;
    this.beats = beats;
    this.onsets = onsets;
    this.step = step;
  }

  /** A beat's length (s). */
  get seconds(): number {
    return 60.0 / this.tempo;
  }

  /** The index of the beat nearest `second`. */
  nearestIndex(second: number): number {
    return argmax(this.beats.map((beat) => -Math.abs(beat - second)));
  }

  /** The beat nearest `second`. */
  nearest(second: number): number {
    return this.beats[this.nearestIndex(second)];
  }
}

/** The piece's beat: its tempo by the median gap between its beats (the tracker's own estimate is rounded, 131.7
 *  for a piece whose 47.27 s repeat is 104 beats at 132; a line through all its beats was thrown off where they go at
 *  another tempo a while, and made a 149 beat loop 169). */
export function beatOf(audio: Audio): Beat {
  const mono = resample(audio.mono(), audio.rate, RATE);
  const onsets = onsetStrength(mono, RATE, HOP);
  const { frames } = beatTrack(onsets, RATE, HOP);
  const beats = Float64Array.from(frames, (frame) => (frame * HOP) / RATE);
  const gaps = beats.slice(1).map((beat, index) => beat - beats[index]);
  const period = median(gaps);
  return new Beat(60.0 / period, beats, onsets, HOP / RATE);
}

/** The lag near `lag` (s, within half a beat) at which the onsets from `at` best line up with those that far on,
 *  and how well (correlation of their onset strength, 1 at best). */
export function onsetLag(beat: Beat, at: number, lag: number): [number, number] {
  const span = Math.trunc(SPAN / beat.step);
  const reach = Math.trunc((REACH * beat.seconds) / beat.step);
  const start = Math.trunc(at / beat.step);
  const laterStart = start + roundHalfEven(lag / beat.step) - reach;
  const piece = beat.onsets.slice(start, start + span);
  const later = beat.onsets.slice(Math.max(0, laterStart), laterStart + span + 2 * reach);
  if (laterStart < 0 || piece.length < span || later.length < span + 2 * reach) return [lag, 0];
  const centredPiece = centred(piece);
  const pieceNorm = norm(centredPiece);
  const scores: number[] = [];
  for (let shift = 0; shift <= 2 * reach; shift++) {
    const window = centred(later.slice(shift, shift + span));
    let dot = 0;
    for (let index = 0; index < span; index++) dot += centredPiece[index] * window[index];
    scores.push(dot / Math.max(pieceNorm * norm(window), 1e-12));
  }
  const best = argmax(scores);
  return [(laterStart + best - start) * beat.step, scores[best]];
}

/** The values less their mean. */
function centred(values: Float64Array): Float64Array {
  let sum = 0;
  for (const value of values) sum += value;
  const mean = sum / values.length;
  return values.map((value) => value - mean);
}

/** The Euclidean length. */
function norm(values: Float64Array): number {
  let squares = 0;
  for (const value of values) squares += value * value;
  return Math.sqrt(squares);
}
