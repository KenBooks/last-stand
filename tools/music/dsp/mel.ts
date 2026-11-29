// librosa's mel spectrogram: Slaney's mel scale and filter norm (`filters.mel(htk=False, norm='slaney')`), the power
// spectrum (`power=2`) of a Hann-windowed centred STFT projected on it, and `power_to_db` (ref 1, amin 1e-10, top_db
// 80 under the whole spectrogram's loudest).
import { stft } from './stft.ts';
import { hannPeriodic } from './window.ts';

/** Slaney's linear part (Hz a mel), where its log part begins (Hz) and its log part's step. */
const MEL_SPACING = 200 / 3;
const LOG_FROM_HZ = 1000;
const LOG_STEP = Math.log(6.4) / 27;

/** A frequency (Hz) on Slaney's mel scale (`hz_to_mel(htk=False)`). */
export function hzToMel(hz: number): number {
  if (hz < LOG_FROM_HZ) return hz / MEL_SPACING;
  return LOG_FROM_HZ / MEL_SPACING + Math.log(hz / LOG_FROM_HZ) / LOG_STEP;
}

/** A mel (Slaney's) as a frequency (Hz). */
export function melToHz(mel: number): number {
  const logFromMel = LOG_FROM_HZ / MEL_SPACING;
  if (mel < logFromMel) return MEL_SPACING * mel;
  return LOG_FROM_HZ * Math.exp(LOG_STEP * (mel - logFromMel));
}

/** `count` frequencies evenly spaced in mels from `fmin` to `fmax` (`mel_frequencies`). */
export function melFrequencies(count: number, fmin: number, fmax: number): Float64Array {
  const low = hzToMel(fmin);
  const high = hzToMel(fmax);
  const frequencies = new Float64Array(count);
  const step = (high - low) / (count - 1);
  for (let index = 0; index < count; index++) {
    const mel = index === count - 1 ? high : low + index * step;
    frequencies[index] = melToHz(mel);
  }
  return frequencies;
}

/** One mel band: its weights over the FFT bins from `start`. */
export interface MelBand {
  start: number;
  weights: Float64Array;
}

/** The mel filterbank (`filters.mel(sr, n_fft, n_mels)`, fmin 0, fmax sr / 2, Slaney-normed), each band's bins. */
export function melFilters(rate: number, nFft: number, bands = 128): MelBand[] {
  const bins = nFft / 2 + 1;
  const edges = melFrequencies(bands + 2, 0, rate / 2);
  const filters: MelBand[] = [];
  for (let band = 0; band < bands; band++) {
    const weights = new Float64Array(bins);
    const norm = 2 / (edges[band + 2] - edges[band]);
    let first = -1;
    let last = -1;
    for (let bin = 0; bin < bins; bin++) {
      const hz = (bin * rate) / nFft;
      const lower = (hz - edges[band]) / (edges[band + 1] - edges[band]);
      const upper = (edges[band + 2] - hz) / (edges[band + 2] - edges[band + 1]);
      const weight = Math.max(0, Math.min(lower, upper)) * norm;
      weights[bin] = weight;
      if (weight > 0 && first < 0) first = bin;
      if (weight > 0) last = bin;
    }
    const start = Math.max(0, first);
    filters.push({ start, weights: weights.slice(start, last + 1) });
  }
  return filters;
}

/** A spectrogram: `frames` rows of `bands` values, frame-major. */
export interface Spectrogram {
  frames: number;
  bands: number;
  values: Float64Array;
}

/** The value at `frame`, `band`. */
export function valueAt(spectrogram: Spectrogram, frame: number, band: number): number {
  return spectrogram.values[frame * spectrogram.bands + band];
}

/** The mel power spectrogram (`melspectrogram(y, sr, n_fft, hop_length)`). */
export function melSpectrogram(signal: ArrayLike<number>, rate: number, nFft: number, hop: number): Spectrogram {
  const filters = melFilters(rate, nFft);
  const bands = filters.length;
  const frames = 1 + Math.floor(signal.length / hop);
  const values = new Float64Array(frames * bands);
  const power = new Float64Array(nFft / 2 + 1);
  stft(signal, { nFft, hop, window: hannPeriodic(nFft) }, (frame, spectrum) => {
    for (let bin = 0; bin < power.length; bin++) {
      power[bin] = spectrum.re[bin] * spectrum.re[bin] + spectrum.im[bin] * spectrum.im[bin];
    }
    for (let band = 0; band < bands; band++) {
      values[frame * bands + band] = bandSum(filters[band], power);
    }
  });
  return { frames, bands, values };
}

function bandSum(band: MelBand, power: Float64Array): number {
  let sum = 0;
  for (let index = 0; index < band.weights.length; index++) sum += band.weights[index] * power[band.start + index];
  return sum;
}

/** `power_to_db` in place: 10 log10 of each (at least 1e-10), floored 80 dB under the loudest. */
export function powerToDb(spectrogram: Spectrogram, topDb = 80): Spectrogram {
  const values = spectrogram.values;
  let loudest = -Infinity;
  for (let index = 0; index < values.length; index++) {
    values[index] = 10 * Math.log10(Math.max(1e-10, values[index]));
    loudest = Math.max(loudest, values[index]);
  }
  const floor = loudest - topDb;
  for (let index = 0; index < values.length; index++) values[index] = Math.max(values[index], floor);
  return spectrogram;
}
