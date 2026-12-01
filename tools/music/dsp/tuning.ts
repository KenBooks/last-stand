// librosa's tuning estimate (`estimate_tuning`, which `chroma_cqt` runs when not told the tuning): the spectral
// peaks from 150 Hz to 4 kHz (`piptrack`: magnitude STFT, n_fft 2048, hop 512, each peak placed by a parabola), those
// at least the median peak's height kept, and the commonest deviation of their pitch from the bins, in hundredths of
// a bin (`pitch_tuning`).
import { stft } from './stft.ts';
import { localMaxima } from './beatTrack.ts';
import { median } from './stats.ts';
import { hannPeriodic } from './window.ts';

/** piptrack's defaults: its frame, the band it looks in (Hz) and the share of a frame's peak a peak must reach. */
const N_FFT = 2048;
const HOP = 512;
const FMIN = 150;
const FMAX = 4000;
const THRESHOLD = 0.1;
/** pitch_tuning's resolution (a share of a bin) */
const RESOLUTION = 0.01;

/** A spectral peak: its frequency (Hz) and height. */
interface Peak {
  hz: number;
  height: number;
}

/** The tuning (a share of a bin, -0.5 to 0.5) at `binsPerOctave`. */
export function estimateTuning(signal: ArrayLike<number>, rate: number, binsPerOctave: number): number {
  const peaks = spectralPeaks(signal, rate);
  const threshold = median(peaks.map((peak) => peak.height));
  const pitches = peaks.filter((peak) => peak.height >= threshold).map((peak) => peak.hz);
  return pitchTuning(pitches, binsPerOctave);
}

/** Every frame's peaks, as `piptrack` finds them. */
function spectralPeaks(signal: ArrayLike<number>, rate: number): Peak[] {
  const bins = N_FFT / 2 + 1;
  const magnitude = new Float64Array(bins);
  const gated = new Float64Array(bins);
  const peaks: Peak[] = [];
  stft(signal, { nFft: N_FFT, hop: HOP, window: hannPeriodic(N_FFT) }, (_frame, spectrum) => {
    let largest = 0;
    for (let bin = 0; bin < bins; bin++) {
      magnitude[bin] = Math.hypot(spectrum.re[bin], spectrum.im[bin]);
      largest = Math.max(largest, magnitude[bin]);
    }
    const floor = THRESHOLD * largest;
    for (let bin = 0; bin < bins; bin++) gated[bin] = magnitude[bin] > floor ? magnitude[bin] : 0;
    const maxima = localMaxima(gated);
    for (let bin = 0; bin < bins; bin++) {
      const hz = (bin * rate) / N_FFT;
      if (!maxima[bin] || hz < FMIN || hz >= FMAX) continue;
      const shift = parabolicShift(magnitude, bin);
      const slope = gradient(magnitude, bin);
      peaks.push({ hz: ((bin + shift) * rate) / N_FFT, height: magnitude[bin] + 0.5 * slope * shift });
    }
  });
  return peaks.filter((peak) => peak.hz > 0);
}

/** The parabola's optimum through a bin and its neighbours (bins off it; 0 at the ends, or past a neighbour). */
function parabolicShift(values: Float64Array, bin: number): number {
  if (bin === 0 || bin === values.length - 1) return 0;
  const curve = values[bin + 1] + values[bin - 1] - 2 * values[bin];
  const slope = (values[bin + 1] - values[bin - 1]) / 2;
  if (Math.abs(slope) >= Math.abs(curve)) return 0;
  return -slope / curve;
}

/** `np.gradient` at `bin`: central inside, one-sided at the ends. */
function gradient(values: Float64Array, bin: number): number {
  if (bin === 0) return values[1] - values[0];
  if (bin === values.length - 1) return values[bin] - values[bin - 1];
  return (values[bin + 1] - values[bin - 1]) / 2;
}

/** The histogram peak of the pitches' deviations from the bins (`pitch_tuning`: its bin's left edge). */
export function pitchTuning(pitches: number[], binsPerOctave: number): number {
  const audible = pitches.filter((hz) => hz > 0);
  if (audible.length === 0) return 0;
  const count = Math.ceil(1 / RESOLUTION);
  const edges = linspace(-0.5, 0.5, count + 1);
  const counts = new Uint32Array(count);
  for (const hz of audible) {
    let residual = mod(binsPerOctave * Math.log2(hz / (440 / 16)), 1);
    if (residual >= 0.5) residual -= 1;
    counts[histogramBin(residual, edges)]++;
  }
  let best = 0;
  for (let bin = 1; bin < count; bin++) if (counts[bin] > counts[best]) best = bin;
  return edges[best];
}

/** numpy's `np.mod` for a positive divisor: the remainder with the divisor's sign. */
function mod(value: number, divisor: number): number {
  const rest = value % divisor;
  return rest < 0 ? rest + divisor : rest;
}

/** `np.linspace(start, stop, count)`. */
function linspace(start: number, stop: number, count: number): Float64Array {
  const values = new Float64Array(count);
  const step = (stop - start) / (count - 1);
  for (let index = 0; index < count; index++) values[index] = start + index * step;
  values[count - 1] = stop;
  return values;
}

/** The bin `np.histogram` puts `value` in over evenly spaced `edges` (the last bin closed on its right). */
function histogramBin(value: number, edges: Float64Array): number {
  const bins = edges.length - 1;
  const first = edges[0];
  const last = edges[bins];
  let index = Math.floor(((value - first) * bins) / (last - first));
  if (index === bins) index--;
  if (value < edges[index]) index--;
  if (value >= edges[index + 1] && index !== bins - 1) index++;
  return index;
}
