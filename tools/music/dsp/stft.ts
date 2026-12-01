// librosa's short-time Fourier transform: centred frames (the signal padded with n_fft / 2 zeros either side, its
// `pad_mode='constant'`), `1 + floor(length / hop)` of them, each weighed by a window and transformed. The frames are
// handed to a callback two at a time through one complex transform, so a long piece's spectrogram is never held.
import { Fft, halfSpectrum, realPairSpectra, type HalfSpectrum } from './fft.ts';
import { padCenter } from './window.ts';

/** What a spectrogram is cut with: the transform's size, the hop (samples) and the window (padded to the size). */
export interface StftShape {
  nFft: number;
  hop: number;
  window: Float64Array;
}

/** How many frames a centred STFT of `length` samples has. */
export function frameCount(length: number, hop: number): number {
  return 1 + Math.floor(length / hop);
}

/** Each frame's half spectrum, in order: `onFrame(index, spectrum)` (the spectrum is reused between calls). */
export function stft(
  signal: ArrayLike<number>,
  shape: StftShape,
  onFrame: (index: number, spectrum: HalfSpectrum) => void,
): void {
  const { nFft, hop } = shape;
  const window = padCenter(shape.window, nFft);
  const fft = new Fft(nFft);
  const re = new Float64Array(nFft);
  const im = new Float64Array(nFft);
  const first = halfSpectrum(nFft / 2 + 1);
  const second = halfSpectrum(nFft / 2 + 1);
  const frames = frameCount(signal.length, hop);
  for (let index = 0; index < frames; index += 2) {
    fillFrame(signal, index * hop - nFft / 2, window, re);
    const paired = index + 1 < frames;
    if (paired) fillFrame(signal, (index + 1) * hop - nFft / 2, window, im);
    else im.fill(0);
    realPairSpectra(fft, re, im, first, paired ? second : null);
    onFrame(index, first);
    if (paired) onFrame(index + 1, second);
  }
}

/** The windowed frame from `start` (samples, zero outside the signal) into `out`. */
function fillFrame(signal: ArrayLike<number>, start: number, window: Float64Array, out: Float64Array): void {
  for (let n = 0; n < window.length; n++) {
    const at = start + n;
    out[n] = at >= 0 && at < signal.length ? signal[at] * window[n] : 0;
  }
}
