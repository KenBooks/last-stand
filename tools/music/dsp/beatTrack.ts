// librosa 0.11's dynamic-programming beat tracker (`beat.beat_track` at its defaults, after Ellis 2007), ported with
// its quirks, as they place the first and last beats: the tempo from the onsets' mean autocorrelation weighed by a
// log-normal prior about 120 beats a minute (`feature.tempo`), the onsets smoothed by a Gaussian a beat wide, the best
// path of beats about a beat apart, and the weak beats at either end trimmed.
import { Fft, powerOfTwoAtLeast } from './fft.ts';
import { hannPeriodic, hannSymmetric } from './window.ts';
import { median, roundHalfEven } from './stats.ts';

/** The tracker's defaults: the tempo it leans to, how widely (octaves), the fastest it allows, the autocorrelation's
 *  window (s) and how tightly beats keep to the tempo. */
const START_BPM = 120;
const STD_BPM = 1;
const MAX_TEMPO = 320;
const AC_SIZE = 8;
const TIGHTNESS = 100;

/** A tempo (beats a minute) and the frames its beats fall on. */
export interface Tracked {
  tempo: number;
  frames: number[];
}

/** The beats of an onset envelope (frames `hop` samples apart at `rate`). */
export function beatTrack(onsets: Float64Array, rate: number, hop: number): Tracked {
  if (!onsets.some((value) => value !== 0)) return { tempo: 0, frames: [] };
  const tempo = estimateTempo(onsets, rate, hop);
  const framesPerBeat = roundHalfEven(((rate / hop) * 60) / tempo);
  const local = localScore(normalized(onsets), framesPerBeat);
  const { backlink, cumulative } = trackPath(local, framesPerBeat);
  const beats = new Uint8Array(onsets.length);
  for (let frame = lastBeat(cumulative); frame >= 0; frame = backlink[frame]) beats[frame] = 1;
  trimBeats(local, beats);
  const frames: number[] = [];
  for (let frame = 0; frame < beats.length; frame++) if (beats[frame]) frames.push(frame);
  return { tempo, frames };
}

/** The tempo (`feature.tempo`): the mean of the onsets' windowed autocorrelations, frame by frame, each normalised by
 *  its largest, its best lag under the prior. */
export function estimateTempo(onsets: Float64Array, rate: number, hop: number): number {
  const window = Math.floor((AC_SIZE * rate) / hop);
  const mean = meanAutocorrelation(onsets, window);
  let best = -Infinity;
  let bestLag = 0;
  for (let lag = 1; lag < window; lag++) {
    const bpm = (60 * rate) / (hop * lag);
    if (bpm >= MAX_TEMPO) continue;
    const prior = -0.5 * ((Math.log2(bpm) - Math.log2(START_BPM)) / STD_BPM) ** 2;
    const score = Math.log1p(1e6 * mean[lag]) + prior;
    if (score > best) {
      best = score;
      bestLag = lag;
    }
  }
  return (60 * rate) / (hop * bestLag);
}

/**
 * The tempogram's mean over frames (`feature.tempogram`, centred): each frame the `window` onsets round it (padded by
 * a linear ramp to zero), Hann-weighed, autocorrelated and divided by its largest value. Two frames go through each
 * complex transform, and their power spectra back through one.
 */
export function meanAutocorrelation(onsets: Float64Array, window: number): Float64Array {
  const padded = rampPadded(onsets, Math.floor(window / 2));
  const weights = hannPeriodic(window);
  const size = powerOfTwoAtLeast(2 * window - 1);
  const fft = new Fft(size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const sum = new Float64Array(window);
  const frames = onsets.length;
  for (let frame = 0; frame < frames; frame += 2) {
    const paired = frame + 1 < frames;
    re.fill(0);
    im.fill(0);
    for (let n = 0; n < window; n++) {
      re[n] = padded[frame + n] * weights[n];
      if (paired) im[n] = padded[frame + 1 + n] * weights[n];
    }
    fft.forward(re, im);
    powerSpectraPacked(re, im, size);
    fft.inverse(re, im);
    addNormalized(sum, re);
    if (paired) addNormalized(sum, im);
  }
  for (let lag = 0; lag < window; lag++) sum[lag] /= frames;
  return sum;
}

/** Two real frames' spectra, packed as re + i im, replaced by their power spectra packed the same way (both are real
 *  and even, so their inverse transform is the two autocorrelations, real and imaginary). */
function powerSpectraPacked(re: Float64Array, im: Float64Array, size: number): void {
  // (bins k and size - k are read together and both written, so each pair is done once, in place)
  for (let k = 0; k <= size / 2; k++) {
    const mirror = (size - k) % size;
    const firstRe = (re[k] + re[mirror]) / 2;
    const firstIm = (im[k] - im[mirror]) / 2;
    const secondRe = (im[k] + im[mirror]) / 2;
    const secondIm = (re[mirror] - re[k]) / 2;
    const firstPower = firstRe * firstRe + firstIm * firstIm;
    const secondPower = secondRe * secondRe + secondIm * secondIm;
    re[k] = firstPower;
    re[mirror] = firstPower;
    im[k] = secondPower;
    im[mirror] = secondPower;
  }
}

/** `autocorrelation` divided by its largest magnitude (left as it is when that's nothing), added into `sum`. */
function addNormalized(sum: Float64Array, autocorrelation: Float64Array): void {
  let largest = 0;
  for (let lag = 0; lag < sum.length; lag++) largest = Math.max(largest, Math.abs(autocorrelation[lag]));
  const scale = largest < Number.MIN_VALUE ? 1 : 1 / largest;
  for (let lag = 0; lag < sum.length; lag++) sum[lag] += autocorrelation[lag] * scale;
}

/** `values` padded by `width` either side with numpy's `linear_ramp` to zero. */
function rampPadded(values: Float64Array, width: number): Float64Array {
  const padded = new Float64Array(values.length + 2 * width);
  const first = values[0];
  const last = values[values.length - 1];
  for (let index = 0; index < width; index++) {
    padded[index] = (first * index) / width;
    padded[width + values.length + index] = (last * (width - 1 - index)) / width;
  }
  padded.set(values, width);
  return padded;
}

/** The onsets divided by their standard deviation (ddof 1). */
function normalized(onsets: Float64Array): Float64Array {
  let mean = 0;
  for (const value of onsets) mean += value;
  mean /= onsets.length;
  let squares = 0;
  for (const value of onsets) squares += (value - mean) ** 2;
  const deviation = Math.sqrt(squares / (onsets.length - 1));
  return onsets.map((value) => value / (deviation + 1.1754943508222875e-38));
}

/** The onsets smoothed by a Gaussian a beat either side (`__beat_local_score`'s convolution, which leaves out the
 *  term reaching the envelope's first frame). */
function localScore(onsets: Float64Array, framesPerBeat: number): Float64Array {
  const kernel: number[] = [];
  for (let offset = -framesPerBeat; offset <= framesPerBeat; offset++) {
    kernel.push(Math.exp(-0.5 * ((offset * 32) / framesPerBeat) ** 2));
  }
  const size = kernel.length;
  const count = onsets.length;
  const half = Math.floor(size / 2);
  const local = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = Math.max(0, i + half - count + 1); k < Math.min(i + half, size); k++) {
      sum += kernel[k] * onsets[i + half - k];
    }
    local[i] = sum;
  }
  return local;
}

/** The dynamic program: each frame's best total score as a beat and the beat before it (-1 for none). */
function trackPath(local: Float64Array, framesPerBeat: number): { backlink: Int32Array; cumulative: Float64Array } {
  const count = local.length;
  const backlink = new Int32Array(count);
  const cumulative = new Float64Array(count);
  let largest = -Infinity;
  for (const value of local) largest = Math.max(largest, value);
  const threshold = 0.01 * largest;
  const nearest = roundHalfEven(framesPerBeat / 2);
  const logBeat = Math.log(framesPerBeat);
  let firstBeat = true;
  for (let i = 0; i < count; i++) {
    let best = -Infinity;
    let location = -1;
    for (let previous = i - nearest; previous > i - 2 * framesPerBeat - 1; previous--) {
      if (previous < 0) break;
      const score = cumulative[previous] - TIGHTNESS * (Math.log(i - previous) - logBeat) ** 2;
      if (score > best) {
        best = score;
        location = previous;
      }
    }
    cumulative[i] = location >= 0 ? local[i] + best : local[i];
    if (firstBeat && local[i] < threshold) {
      backlink[i] = -1;
    } else {
      backlink[i] = location;
      firstBeat = false;
    }
  }
  return { backlink, cumulative };
}

/** The last frame that is a local maximum of the total score and at least half the maxima's median. */
function lastBeat(cumulative: Float64Array): number {
  const maxima: number[] = [];
  const isMaximum = localMaxima(cumulative);
  for (let frame = 0; frame < cumulative.length; frame++) if (isMaximum[frame]) maxima.push(cumulative[frame]);
  const threshold = 0.5 * median(maxima);
  for (let frame = cumulative.length - 1; frame >= 0; frame--) {
    if (isMaximum[frame] && cumulative[frame] >= threshold) return frame;
  }
  return cumulative.length - 1;
}

/** librosa's `localmax`: greater than the value before and no less than the one after; the first never, the last
 *  when greater than the one before. */
export function localMaxima(values: ArrayLike<number>): Uint8Array {
  const count = values.length;
  const maxima = new Uint8Array(count);
  for (let i = 1; i < count - 1; i++) maxima[i] = values[i] > values[i - 1] && values[i] >= values[i + 1] ? 1 : 0;
  if (count > 1) maxima[count - 1] = values[count - 1] > values[count - 2] ? 1 : 0;
  return maxima;
}

/**
 * The beats at either end dropped as `__trim_beats` drops them: the threshold is half the RMS of the beats' scores
 * smoothed by a 5-point Hann (over the full convolution from its third value, as librosa slices it), and the frames
 * from either end are cleared while their own local score is at most that.
 */
function trimBeats(local: Float64Array, beats: Uint8Array): void {
  const scores: number[] = [];
  for (let frame = 0; frame < beats.length; frame++) if (beats[frame]) scores.push(local[frame]);
  const smooth = smoothedScores(scores, local.length);
  let squares = 0;
  for (const value of smooth) squares += value * value;
  const threshold = 0.5 * Math.sqrt(squares / smooth.length);
  for (let frame = 0; frame < local.length && local[frame] <= threshold; frame++) beats[frame] = 0;
  for (let frame = local.length - 1; frame >= 0 && local[frame] <= threshold; frame--) beats[frame] = 0;
}

/** `np.convolve(scores, np.hanning(5))[2 : frames + 2]`. */
function smoothedScores(scores: number[], frames: number): number[] {
  const kernel = hannSymmetric(5);
  const full: number[] = new Array(scores.length + kernel.length - 1).fill(0);
  for (let i = 0; i < scores.length; i++) {
    for (let k = 0; k < kernel.length; k++) full[i + k] += scores[i] * kernel[k];
  }
  return full.slice(2, frames + 2);
}
