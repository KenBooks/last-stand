// The windows the analysis frames are weighed by, as scipy and numpy make them.

/** scipy's periodic Hann window (`get_window('hann', n, fftbins=True)`), as librosa's STFT and wavelets take it. */
export function hannPeriodic(length: number): Float64Array {
  const window = new Float64Array(length);
  for (let n = 0; n < length; n++) window[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / length);
  return window;
}

/** numpy's symmetric Hann window (`np.hanning(n)`): zero at both ends. */
export function hannSymmetric(length: number): Float64Array {
  const window = new Float64Array(length);
  if (length === 1) {
    window[0] = 1;
    return window;
  }
  for (let n = 0; n < length; n++) window[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (length - 1));
  return window;
}

/** `window` padded with zeros either side to `size`, centred as librosa's `pad_center` centres it. */
export function padCenter(window: Float64Array, size: number): Float64Array {
  if (window.length > size) throw new Error(`a window of ${window.length} doesn't fit in ${size}`);
  const padded = new Float64Array(size);
  padded.set(window, Math.floor((size - window.length) / 2));
  return padded;
}

/** The zeroth-order modified Bessel function of the first kind (its series), for the Kaiser window. */
export function besselI0(x: number): number {
  let sum = 1;
  let term = 1;
  const quarter = (x * x) / 4;
  for (let k = 1; k < 200; k++) {
    term *= quarter / (k * k);
    sum += term;
    if (term < sum * 1e-17) break;
  }
  return sum;
}
