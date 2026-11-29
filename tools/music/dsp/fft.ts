// A radix-2 FFT, its twiddles and bit reversal made once a size, and two real frames transformed at once through one
// complex transform. numpy's sign convention: X[k] = sum x[n] e^(-2 pi i k n / N), its inverse scaled by 1 / N.

/** An FFT of one power-of-two size. */
export class Fft {
  /** the size it transforms */
  readonly size: number;
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private readonly reversed: Uint32Array;

  constructor(size: number) {
    if (size < 1 || (size & (size - 1)) !== 0) throw new Error(`an FFT's size must be a power of two, not ${size}`);
    this.size = size;
    this.cos = new Float64Array(size / 2);
    this.sin = new Float64Array(size / 2);
    for (let k = 0; k < size / 2; k++) {
      this.cos[k] = Math.cos((2 * Math.PI * k) / size);
      this.sin[k] = Math.sin((2 * Math.PI * k) / size);
    }
    this.reversed = bitReversal(size);
  }

  /** `re` and `im` transformed in place (forward, unscaled). */
  forward(re: Float64Array, im: Float64Array): void {
    this.transform(re, im, -1);
  }

  /** `re` and `im` transformed back in place (scaled by 1 / size). */
  inverse(re: Float64Array, im: Float64Array): void {
    this.transform(re, im, 1);
    const scale = 1 / this.size;
    for (let index = 0; index < this.size; index++) {
      re[index] *= scale;
      im[index] *= scale;
    }
  }

  private transform(re: Float64Array, im: Float64Array, sign: number): void {
    const size = this.size;
    for (let index = 0; index < size; index++) {
      const other = this.reversed[index];
      if (other > index) {
        swap(re, index, other);
        swap(im, index, other);
      }
    }
    firstStages(re, im, size, sign);
    // (each twiddle read once a stage, its butterflies all done with it)
    for (let half = 4; half < size; half *= 2) {
      const stride = size / (2 * half);
      for (let k = 0; k < half; k++) {
        const wr = this.cos[k * stride];
        const wi = sign * this.sin[k * stride];
        for (let top = k; top < size; top += 2 * half) {
          const bottom = top + half;
          const br = re[bottom] * wr - im[bottom] * wi;
          const bi = re[bottom] * wi + im[bottom] * wr;
          re[bottom] = re[top] - br;
          im[bottom] = im[top] - bi;
          re[top] += br;
          im[top] += bi;
        }
      }
    }
  }
}

/**
 * The first two stages at once, as radix-4 butterflies (their twiddles 1 and -/+i need no multiplying), over inputs
 * already in bit-reversed order. Sizes under 4 get the plain radix-2 stage.
 */
function firstStages(re: Float64Array, im: Float64Array, size: number, sign: number): void {
  if (size < 4) {
    if (size === 2) {
      const [r0, i0, r1, i1] = [re[0], im[0], re[1], im[1]];
      re[0] = r0 + r1;
      im[0] = i0 + i1;
      re[1] = r0 - r1;
      im[1] = i0 - i1;
    }
    return;
  }
  for (let start = 0; start < size; start += 4) {
    const sumRe = re[start] + re[start + 1];
    const sumIm = im[start] + im[start + 1];
    const diffRe = re[start] - re[start + 1];
    const diffIm = im[start] - im[start + 1];
    const nextSumRe = re[start + 2] + re[start + 3];
    const nextSumIm = im[start + 2] + im[start + 3];
    const nextDiffRe = re[start + 2] - re[start + 3];
    const nextDiffIm = im[start + 2] - im[start + 3];
    // the second difference turned by the twiddle sign * i: (a + bi)(sign i) = -sign b + sign a i
    const turnedRe = -sign * nextDiffIm;
    const turnedIm = sign * nextDiffRe;
    re[start] = sumRe + nextSumRe;
    im[start] = sumIm + nextSumIm;
    re[start + 2] = sumRe - nextSumRe;
    im[start + 2] = sumIm - nextSumIm;
    re[start + 1] = diffRe + turnedRe;
    im[start + 1] = diffIm + turnedIm;
    re[start + 3] = diffRe - turnedRe;
    im[start + 3] = diffIm - turnedIm;
  }
}

/** Each index's bit-reversed partner for a power-of-two `size`. */
function bitReversal(size: number): Uint32Array {
  const bits = Math.round(Math.log2(size));
  const reversed = new Uint32Array(size);
  for (let index = 0; index < size; index++) {
    let value = 0;
    for (let bit = 0; bit < bits; bit++) value |= ((index >> bit) & 1) << (bits - 1 - bit);
    reversed[index] = value;
  }
  return reversed;
}

function swap(values: Float64Array, first: number, second: number): void {
  const kept = values[first];
  values[first] = values[second];
  values[second] = kept;
}

/** The non-negative half of a real frame's spectrum (size / 2 + 1 bins). */
export interface HalfSpectrum {
  re: Float64Array;
  im: Float64Array;
}

/** A half spectrum of `bins` bins, zeroed. */
export function halfSpectrum(bins: number): HalfSpectrum {
  return { re: new Float64Array(bins), im: new Float64Array(bins) };
}

/**
 * Two real frames' half spectra from one complex transform: `first` goes in as the real part and `second` as the
 * imaginary, and the two are told apart by the spectrum's symmetry. `re` and `im` are the transform's scratch
 * (`fft.size` each); `second` may be null for a frame alone.
 */
export function realPairSpectra(
  fft: Fft,
  re: Float64Array,
  im: Float64Array,
  outFirst: HalfSpectrum,
  outSecond: HalfSpectrum | null,
): void {
  fft.forward(re, im);
  const size = fft.size;
  for (let k = 0; k <= size / 2; k++) {
    const mirror = (size - k) % size;
    const xr = re[k];
    const xi = im[k];
    const mr = re[mirror];
    const mi = im[mirror];
    outFirst.re[k] = (xr + mr) / 2;
    outFirst.im[k] = (xi - mi) / 2;
    if (outSecond) {
      outSecond.re[k] = (xi + mi) / 2;
      outSecond.im[k] = (mr - xr) / 2;
    }
  }
}

/** The smallest power of two at least `count`. */
export function powerOfTwoAtLeast(count: number): number {
  let size = 1;
  while (size < count) size *= 2;
  return size;
}
