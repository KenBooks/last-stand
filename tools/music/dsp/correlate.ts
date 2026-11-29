// Cross-correlation in 'valid' mode through the FFT (`scipy.signal.correlate(later, piece, 'valid', method='fft')`),
// and the sliding energy beside it, for lining a stretch up against a longer one.
import { Fft, halfSpectrum, powerOfTwoAtLeast, realPairSpectra } from './fft.ts';

/** For each shift s from 0 to later.length - piece.length: sum of piece[n] later[s + n]. */
export function correlateValid(later: Float64Array, piece: Float64Array): Float64Array {
  const shifts = later.length - piece.length + 1;
  if (shifts < 1) return new Float64Array(0);
  const size = powerOfTwoAtLeast(later.length);
  const fft = new Fft(size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  re.set(later);
  im.set(piece);
  const laterSpectrum = halfSpectrum(size / 2 + 1);
  const pieceSpectrum = halfSpectrum(size / 2 + 1);
  realPairSpectra(fft, re, im, laterSpectrum, pieceSpectrum);
  for (let k = 0; k <= size / 2; k++) {
    const productRe = laterSpectrum.re[k] * pieceSpectrum.re[k] + laterSpectrum.im[k] * pieceSpectrum.im[k];
    const productIm = laterSpectrum.im[k] * pieceSpectrum.re[k] - laterSpectrum.re[k] * pieceSpectrum.im[k];
    re[k] = productRe;
    im[k] = productIm;
    if (k > 0 && k < size / 2) {
      re[size - k] = productRe;
      im[size - k] = -productIm;
    }
  }
  fft.inverse(re, im);
  return re.slice(0, shifts);
}

/** For each shift s: the sum of later[s + n] squared over a window of `span`
 *  (`np.convolve(x ** 2, ones, 'valid')`). */
export function slidingEnergy(later: Float64Array, span: number): Float64Array {
  const shifts = later.length - span + 1;
  const energy = new Float64Array(Math.max(0, shifts));
  let sum = 0;
  for (let n = 0; n < span; n++) sum += later[n] * later[n];
  for (let shift = 0; shift < shifts; shift++) {
    energy[shift] = sum;
    if (shift + span < later.length) sum += later[shift + span] ** 2 - later[shift] ** 2;
  }
  return energy;
}
