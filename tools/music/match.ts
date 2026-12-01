// Two stretches of a piece matched by their waveforms: the lag between them, to the sample, that lines them up best.
import type { Audio } from './audio.ts';
import { correlateValid, slidingEnergy } from './dsp/correlate.ts';
import { argmax } from './dsp/stats.ts';

/** how far either way of a lag found by the frames its waveform is searched (s), and over how long a stretch (s) */
const REACH = 0.06;
const SPAN = 8.0;

/** The lag near `lag` (s) at which the stretch from `at` best matches the piece that far on, and how well
 *  (correlation: 1 for an exact repeat, 0 for none). */
export function bestLag(audio: Audio, at: number, lag: number): [number, number] {
  const mono = Float64Array.from(audio.mono());
  const reach = audio.at(REACH);
  const span = audio.at(SPAN);
  const start = audio.at(at);
  const laterStart = start + audio.at(lag) - reach;
  const piece = mono.slice(start, start + span);
  const later = mono.slice(Math.max(0, laterStart), laterStart + span + 2 * reach);
  if (laterStart < 0 || piece.length < span || later.length < span + 2 * reach) return [lag, 0];
  const products = correlateValid(later, piece);
  const energy = slidingEnergy(later, span);
  let pieceEnergy = 0;
  for (const value of piece) pieceEnergy += value * value;
  const match = products.map((product, shift) => product / Math.max(Math.sqrt(energy[shift] * pieceEnergy), 1e-12));
  const best = argmax(match);
  return [(laterStart + best - start) / audio.rate, match[best]];
}
