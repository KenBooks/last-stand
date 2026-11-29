// librosa's MFCCs (`feature.mfcc` at its defaults): the log-power mel spectrogram (n_fft 2048, 128 Slaney bands,
// `power_to_db`), then its orthonormal DCT-II over the bands, the first `count` coefficients kept.
import { melSpectrogram, powerToDb, type Spectrogram } from './mel.ts';

/** The orthonormal DCT-II's first `count` basis rows over `size` inputs (scipy's `dct(type=2, norm='ortho')`). */
export function dctBasis(size: number, count: number): Float64Array[] {
  const rows: Float64Array[] = [];
  for (let k = 0; k < count; k++) {
    const row = new Float64Array(size);
    const scale = k === 0 ? Math.sqrt(1 / size) : Math.sqrt(2 / size);
    for (let n = 0; n < size; n++) row[n] = scale * Math.cos((Math.PI * k * (2 * n + 1)) / (2 * size));
    rows.push(row);
  }
  return rows;
}

/** Each frame's first `count` MFCCs: `count` coefficients a frame, frame-major. */
export function mfcc(signal: ArrayLike<number>, rate: number, hop: number, count = 20): Spectrogram {
  const logMel = powerToDb(melSpectrogram(signal, rate, 2048, hop));
  const basis = dctBasis(logMel.bands, count);
  const values = new Float64Array(logMel.frames * count);
  for (let frame = 0; frame < logMel.frames; frame++) {
    const offset = frame * logMel.bands;
    for (let k = 0; k < count; k++) {
      let sum = 0;
      for (let band = 0; band < logMel.bands; band++) sum += basis[k][band] * logMel.values[offset + band];
      values[frame * count + k] = sum;
    }
  }
  return { frames: logMel.frames, bands: count, values };
}
