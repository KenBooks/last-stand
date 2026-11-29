// Resampling by a rational ratio with a linear-phase, Kaiser-windowed sinc, standing in for soxr's 'HQ' (librosa's
// default `res_type='soxr_hq'`): 20 bits' rejection (120 dB), its passband to 95% of the lower rate's Nyquist and its
// stopband from that Nyquist, and no delay (output sample m is the input at m * from / to). soxr's own filter isn't
// this one, so the two differ only in the last 5% under Nyquist, which the music tool's analysis barely reads.
import { besselI0 } from './window.ts';

/** soxr HQ's rejection (dB), and where its passband ends and its stopband begins (shares of the lower Nyquist). */
const REJECTION_DB = 120;
const PASSBAND_END = 0.95;
const STOPBAND_BEGIN = 1.0;

/** The greatest common divisor of two whole numbers. */
export function gcd(first: number, second: number): number {
  let a = Math.abs(first);
  let b = Math.abs(second);
  while (b > 0) {
    const rest = a % b;
    a = b;
    b = rest;
  }
  return a;
}

/** The Kaiser window's beta for a rejection of `db` (Kaiser's formula). */
function kaiserBeta(db: number): number {
  if (db > 50) return 0.1102 * (db - 8.7);
  if (db >= 21) return 0.5842 * (db - 21) ** 0.4 + 0.07886 * (db - 21);
  return 0;
}

/** The polyphase filter: for each of `up` phases, its taps over the inputs around an output's position. */
interface Polyphase {
  half: number;
  phases: Float64Array[];
}

/** The filter resampling by `up / down` (both whole, in lowest terms). */
function polyphase(up: number, down: number): Polyphase {
  const ratio = Math.min(1, up / down);
  const cutoff = 0.5 * ratio * ((PASSBAND_END + STOPBAND_BEGIN) / 2);
  const transition = 0.5 * ratio * (STOPBAND_BEGIN - PASSBAND_END);
  const taps = (REJECTION_DB - 7.95) / (14.36 * transition);
  const half = Math.ceil(taps / 2);
  const beta = kaiserBeta(REJECTION_DB);
  const norm = besselI0(beta);
  const phases: Float64Array[] = [];
  for (let phase = 0; phase < up; phase++) {
    const fraction = phase / up;
    const weights = new Float64Array(2 * half);
    let sum = 0;
    for (let index = 0; index < 2 * half; index++) {
      const offset = fraction + half - 1 - index;
      weights[index] = sincTap(offset, cutoff) * kaiserTap(offset / half, beta, norm);
      sum += weights[index];
    }
    for (let index = 0; index < 2 * half; index++) weights[index] /= sum;
    phases.push(weights);
  }
  return { half, phases };
}

/** The ideal low-pass's response `offset` samples off its centre (cutoff in cycles a sample). */
function sincTap(offset: number, cutoff: number): number {
  if (offset === 0) return 2 * cutoff;
  return Math.sin(2 * Math.PI * cutoff * offset) / (Math.PI * offset);
}

/** The Kaiser window at `position` (-1 to 1). */
function kaiserTap(position: number, beta: number, norm: number): number {
  if (Math.abs(position) > 1) return 0;
  return besselI0(beta * Math.sqrt(1 - position * position)) / norm;
}

/**
 * `signal` (at `fromRate`) resampled to `toRate`, `ceil(length * toRate / fromRate)` samples long (librosa's
 * `fix=True`), zero beyond its ends.
 */
export function resample(signal: ArrayLike<number>, fromRate: number, toRate: number): Float32Array {
  const divisor = gcd(fromRate, toRate);
  const up = toRate / divisor;
  const down = fromRate / divisor;
  const length = Math.ceil((signal.length * up) / down);
  const out = new Float32Array(length);
  const { half, phases } = polyphase(up, down);
  for (let m = 0; m < length; m++) {
    const position = m * down;
    const centre = Math.floor(position / up);
    const weights = phases[position - centre * up];
    const first = centre - half + 1;
    let sum = 0;
    const from = Math.max(0, -first);
    const to = Math.min(weights.length, signal.length - first);
    for (let index = from; index < to; index++) sum += weights[index] * signal[first + index];
    out[m] = sum;
  }
  return out;
}
