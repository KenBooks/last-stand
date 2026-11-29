// librosa's onset strength (`onset.onset_strength` at its defaults): the log-power mel spectrogram (n_fft 2048), each
// band's rise from the frame before (lag 1, falls counted as none), averaged over the bands, and shifted by
// lag + n_fft / (2 hop) frames so each onset sits where it is heard (`center=True`), trimmed to the frames' count.
import { melSpectrogram, powerToDb } from './mel.ts';

/** The analysis frame's size (samples), as librosa's default. */
const N_FFT = 2048;

/** Each frame's onset strength (frames `hop` samples apart). */
export function onsetStrength(signal: ArrayLike<number>, rate: number, hop: number): Float64Array {
  const logMel = powerToDb(melSpectrogram(signal, rate, N_FFT, hop));
  const { frames, bands, values } = logMel;
  const shift = 1 + Math.floor(N_FFT / (2 * hop));
  const strength = new Float64Array(frames);
  for (let frame = 1; frame < frames; frame++) {
    const at = frame - 1 + shift;
    if (at >= frames) break;
    let sum = 0;
    for (let band = 0; band < bands; band++) {
      const rise = values[frame * bands + band] - values[(frame - 1) * bands + band];
      sum += Math.max(0, rise);
    }
    strength[at] = sum / bands;
  }
  return strength;
}
