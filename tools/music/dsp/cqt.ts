// librosa 0.11's constant-Q chromagram (`feature.chroma_cqt` at its defaults: 7 octaves from C1 at 36 bins an
// octave, hop 512, the tuning estimated): the CQT as librosa computes it (`vqt` with gamma 0), an octave at a time
// from the top, each octave's Hann-windowed complex wavelets L1-normed, padded to a power of two, transformed, rid of
// their smallest coefficients (1% of their magnitude) and laid over an unwindowed STFT of the signal, which is then
// halved in rate for the next octave down; each bin divided by the root of its wavelet's length, the bins folded into
// 12 pitch classes three bins each, and each frame divided by its largest.
import { Fft, type HalfSpectrum, powerOfTwoAtLeast } from './fft.ts';
import { resample } from './resample.ts';
import { frameCount, stft } from './stft.ts';
import { estimateTuning } from './tuning.ts';
import { hannPeriodic } from './window.ts';
import type { Spectrogram } from './mel.ts';

/** chroma_cqt's defaults: its octaves, bins an octave and pitch classes, and the share of each wavelet's spectrum
 *  left out; C1 (Hz) and the Hann window's equivalent noise bandwidth (librosa's table). */
const OCTAVES = 7;
const BINS_PER_OCTAVE = 36;
const CHROMA = 12;
const SPARSITY = 0.01;
const C1 = 440 * 2 ** ((24 - 69) / 12);
const HANN_BANDWIDTH = 1.50018310546875;

/** One wavelet's spectrum, its kept coefficients alone: the bins and their values. */
interface SparseFilter {
  bins: Int32Array;
  re: Float64Array;
  im: Float64Array;
}

/** The CQT bins' centre frequencies (Hz) for a tuning, lowest first. */
export function cqtFrequencies(tuning: number): Float64Array {
  const fmin = C1 * 2 ** (tuning / BINS_PER_OCTAVE);
  const frequencies = new Float64Array(OCTAVES * BINS_PER_OCTAVE);
  for (let octave = 0; octave < OCTAVES; octave++) {
    for (let bin = 0; bin < BINS_PER_OCTAVE; bin++) {
      frequencies[octave * BINS_PER_OCTAVE + bin] = fmin * 2 ** octave * 2 ** (bin / BINS_PER_OCTAVE);
    }
  }
  return frequencies;
}

/** Each bin's relative bandwidth (`filters._relative_bandwidth`), from the log-spacing round it. */
function relativeBandwidths(frequencies: Float64Array): Float64Array {
  const count = frequencies.length;
  const logs = frequencies.map(Math.log2);
  const alphas = new Float64Array(count);
  for (let index = 0; index < count; index++) {
    let binsPerOctave: number;
    if (index === 0) binsPerOctave = 1 / (logs[1] - logs[0]);
    else if (index === count - 1) binsPerOctave = 1 / (logs[count - 1] - logs[count - 2]);
    else binsPerOctave = 2 / (logs[index + 1] - logs[index - 1]);
    const spread = 2 ** (2 / binsPerOctave);
    alphas[index] = (spread - 1) / (spread + 1);
  }
  return alphas;
}

/** Each wavelet's length (samples at `rate`): Q rate / f, Q = 1 / alpha (`filters.wavelet_lengths`, gamma 0). */
function waveletLengths(frequencies: Float64Array, alphas: Float64Array, rate: number): Float64Array {
  return frequencies.map((hz, index) => ((1 / alphas[index]) * rate) / hz);
}

/** The highest frequency any wavelet reaches (Hz). */
function filterCutoff(frequencies: Float64Array, alphas: Float64Array): number {
  let cutoff = 0;
  frequencies.forEach((hz, index) => {
    cutoff = Math.max(cutoff, hz * (1 + 0.5 * HANN_BANDWIDTH * alphas[index]));
  });
  return cutoff;
}

/**
 * An octave's wavelets made into sparse spectra at `rate` (`__vqt_filter_fft`), scaled for `downsampled` (the rate's
 * root share of the first), and the transform size they take.
 */
function octaveFilters(
  frequencies: Float64Array,
  alphas: Float64Array,
  rate: number,
  downsampled: number,
  hop: number,
): { size: number; filters: SparseFilter[] } {
  const lengths = waveletLengths(frequencies, alphas, rate);
  const padded = powerOfTwoAtLeast(Math.ceil(Math.max(...lengths)));
  const size = Math.max(padded, 2 ** (1 + Math.ceil(Math.log2(hop))));
  const fft = new Fft(size);
  const filters: SparseFilter[] = [];
  frequencies.forEach((hz, index) => {
    const re = new Float64Array(size);
    const im = new Float64Array(size);
    fillWavelet(hz, lengths[index], rate, padded, re, im);
    const scale = lengths[index] / size;
    for (let n = 0; n < size; n++) {
      re[n] *= scale;
      im[n] *= scale;
    }
    fft.forward(re, im);
    filters.push(sparsified(re, im, size / 2 + 1, Math.sqrt(downsampled)));
  });
  return { size, filters };
}

/** One wavelet, centred in the first `padded` values of `re` and `im` (`filters.wavelet`; past them zeros, as an FFT
 *  of a larger size pads it): a Hann-windowed complex exponential, L1-normed. */
function fillWavelet(
  hz: number,
  length: number,
  rate: number,
  padded: number,
  re: Float64Array,
  im: Float64Array,
): void {
  const from = Math.floor(-length / 2);
  const to = Math.floor(length / 2);
  const count = to - from;
  const window = hannPeriodic(count);
  let norm = 0;
  for (let n = 0; n < count; n++) norm += Math.abs(window[n]);
  const offset = Math.floor((padded - count) / 2);
  for (let n = 0; n < count; n++) {
    const phase = (((from + n) * 2 * Math.PI) * hz) / rate;
    re[offset + n] = (Math.cos(phase) * window[n]) / norm;
    im[offset + n] = (Math.sin(phase) * window[n]) / norm;
  }
}

/** A spectrum's first `bins` coefficients with the smallest that sum to under `SPARSITY` of the whole left out
 *  (`util.sparsify_rows`), times `scale`. */
function sparsified(re: Float64Array, im: Float64Array, bins: number, scale: number): SparseFilter {
  const magnitudes = new Float64Array(bins);
  let total = 0;
  for (let bin = 0; bin < bins; bin++) {
    magnitudes[bin] = Math.hypot(re[bin], im[bin]);
    total += magnitudes[bin];
  }
  const sorted = Float64Array.from(magnitudes).sort();
  let cumulative = 0;
  let threshold = sorted[0];
  for (let index = 0; index < bins; index++) {
    cumulative += sorted[index] / total;
    if (cumulative >= SPARSITY) {
      threshold = sorted[index];
      break;
    }
  }
  const kept: number[] = [];
  for (let bin = 0; bin < bins; bin++) if (magnitudes[bin] >= threshold) kept.push(bin);
  const filter: SparseFilter = {
    bins: Int32Array.from(kept),
    re: new Float64Array(kept.length),
    im: new Float64Array(kept.length),
  };
  kept.forEach((bin, index) => {
    filter.re[index] = re[bin] * scale;
    filter.im[index] = im[bin] * scale;
  });
  return filter;
}

/** Each filter's response magnitude over an unwindowed centred STFT (`__cqt_response`), bins by frames. */
function octaveResponse(signal: Float32Array, size: number, hop: number, filters: SparseFilter[]): Float64Array[] {
  const frames = frameCount(signal.length, hop);
  const rows = filters.map(() => new Float64Array(frames));
  stft(signal, { nFft: size, hop, window: new Float64Array(size).fill(1) }, (frame, spectrum) => {
    filters.forEach((filter, index) => {
      rows[index][frame] = responseMagnitude(filter, spectrum);
    });
  });
  return rows;
}

/** |sum basis[k] D[k]| (complex, unconjugated, as `fft_basis.dot(D)`). */
function responseMagnitude(filter: SparseFilter, spectrum: HalfSpectrum): number {
  let re = 0;
  let im = 0;
  for (let index = 0; index < filter.bins.length; index++) {
    const bin = filter.bins[index];
    re += filter.re[index] * spectrum.re[bin] - filter.im[index] * spectrum.im[bin];
    im += filter.re[index] * spectrum.im[bin] + filter.im[index] * spectrum.re[bin];
  }
  return Math.hypot(re, im);
}

/** The CQT's magnitudes (`abs(cqt(...))` at chroma_cqt's settings): bins lowest first, each its frames. */
export function cqtMagnitudes(signal: Float32Array, rate: number, hop: number, tuning: number): Float64Array[] {
  const frequencies = cqtFrequencies(tuning);
  const alphas = relativeBandwidths(frequencies);
  if (filterCutoff(frequencies, alphas) > rate / 2) throw new Error('the CQT reaches past Nyquist');
  const octaves: Float64Array[][] = [];
  let current = signal;
  let currentRate = rate;
  let currentHop = hop;
  for (let octave = 0; octave < OCTAVES; octave++) {
    const top = frequencies.length - octave * BINS_PER_OCTAVE;
    const range = [top - BINS_PER_OCTAVE, top] as const;
    const { size, filters } = octaveFilters(
      frequencies.slice(...range),
      alphas.slice(...range),
      currentRate,
      rate / currentRate,
      currentHop,
    );
    octaves.unshift(octaveResponse(current, size, currentHop, filters));
    if (currentHop % 2 === 0) {
      currentHop /= 2;
      currentRate /= 2;
      current = halvedRate(current);
    }
  }
  const frames = Math.min(...octaves.map((rows) => rows[0].length));
  const lengths = waveletLengths(frequencies, alphas, rate);
  return octaves.flat().map((row, bin) => row.slice(0, frames).map((value) => value / Math.sqrt(lengths[bin])));
}

/** The signal at half its rate, scaled by root two (`resample(orig_sr=2, target_sr=1, scale=True)`). */
function halvedRate(signal: Float32Array): Float32Array {
  const halved = resample(signal, 2, 1);
  for (let index = 0; index < halved.length; index++) halved[index] *= Math.SQRT2;
  return halved;
}

/** The pitch class each CQT bin folds into (`filters.cq_to_chroma`, from C): three bins each, centred on its own. */
function chromaOf(bin: number): number {
  return Math.floor((((bin % BINS_PER_OCTAVE) + 1) % BINS_PER_OCTAVE) / (BINS_PER_OCTAVE / CHROMA));
}

/** The chromagram (`chroma_cqt(y, sr, hop_length)`): 12 pitch classes a frame, each frame's largest 1. */
export function chromaCqt(signal: Float32Array, rate: number, hop: number): Spectrogram {
  const tuning = estimateTuning(signal, rate, BINS_PER_OCTAVE);
  const magnitudes = cqtMagnitudes(signal, rate, hop, tuning);
  const frames = magnitudes[0].length;
  const values = new Float64Array(frames * CHROMA);
  magnitudes.forEach((row, bin) => {
    const pitchClass = chromaOf(bin);
    for (let frame = 0; frame < frames; frame++) values[frame * CHROMA + pitchClass] += row[frame];
  });
  for (let frame = 0; frame < frames; frame++) {
    let largest = 0;
    for (let pitchClass = 0; pitchClass < CHROMA; pitchClass++) {
      largest = Math.max(largest, values[frame * CHROMA + pitchClass]);
    }
    if (largest < 1.1754943508222875e-38) continue;
    for (let pitchClass = 0; pitchClass < CHROMA; pitchClass++) values[frame * CHROMA + pitchClass] /= largest;
  }
  return { frames, bands: CHROMA, values };
}

