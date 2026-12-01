// The DSP modules against the definitions they port and the numbers librosa's own documentation gives.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correlateValid, slidingEnergy } from '../dsp/correlate.ts';
import { Fft, halfSpectrum, realPairSpectra } from '../dsp/fft.ts';
import { hzToMel, melFilters, melFrequencies, melToHz } from '../dsp/mel.ts';
import { dctBasis } from '../dsp/mfcc.ts';
import { resample } from '../dsp/resample.ts';
import { hannPeriodic, hannSymmetric } from '../dsp/window.ts';

/** The direct DFT of a complex signal. */
function dft(re: Float64Array, im: Float64Array): [Float64Array, Float64Array] {
  const size = re.length;
  const outRe = new Float64Array(size);
  const outIm = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    for (let n = 0; n < size; n++) {
      const angle = (-2 * Math.PI * k * n) / size;
      outRe[k] += re[n] * Math.cos(angle) - im[n] * Math.sin(angle);
      outIm[k] += re[n] * Math.sin(angle) + im[n] * Math.cos(angle);
    }
  }
  return [outRe, outIm];
}

/** A seeded pseudo-random signal (so a failure repeats). */
function noise(length: number, seed: number): Float64Array {
  let state = seed;
  return Float64Array.from({ length }, () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296 - 0.5;
  });
}

/** The largest difference between two arrays. */
function largestDifference(first: ArrayLike<number>, second: ArrayLike<number>): number {
  let largest = 0;
  for (let index = 0; index < first.length; index++) {
    largest = Math.max(largest, Math.abs(first[index] - second[index]));
  }
  return largest;
}

test('the FFT is the DFT, forward and back, at every size', () => {
  for (const size of [1, 2, 4, 8, 32, 256]) {
    const re = noise(size, size);
    const im = noise(size, size + 1);
    const [expectedRe, expectedIm] = dft(re, im);
    const fft = new Fft(size);
    const outRe = re.slice();
    const outIm = im.slice();
    fft.forward(outRe, outIm);
    assert.ok(largestDifference(outRe, expectedRe) < 1e-10, `size ${size}`);
    assert.ok(largestDifference(outIm, expectedIm) < 1e-10, `size ${size}`);
    fft.inverse(outRe, outIm);
    assert.ok(largestDifference(outRe, re) < 1e-12);
    assert.ok(largestDifference(outIm, im) < 1e-12);
  }
});

test('two real frames come apart from one complex transform', () => {
  const size = 64;
  const first = noise(size, 3);
  const second = noise(size, 4);
  const fft = new Fft(size);
  const firstSpectrum = halfSpectrum(size / 2 + 1);
  const secondSpectrum = halfSpectrum(size / 2 + 1);
  realPairSpectra(fft, first.slice(), second.slice(), firstSpectrum, secondSpectrum);
  const [firstRe, firstIm] = dft(first, new Float64Array(size));
  const [secondRe, secondIm] = dft(second, new Float64Array(size));
  assert.ok(largestDifference(firstSpectrum.re, firstRe.slice(0, size / 2 + 1)) < 1e-12);
  assert.ok(largestDifference(firstSpectrum.im, firstIm.slice(0, size / 2 + 1)) < 1e-12);
  assert.ok(largestDifference(secondSpectrum.re, secondRe.slice(0, size / 2 + 1)) < 1e-12);
  assert.ok(largestDifference(secondSpectrum.im, secondIm.slice(0, size / 2 + 1)) < 1e-12);
});

test("the Hann windows are scipy's and numpy's", () => {
  // periodic: its mean exactly a half and its mean square three eighths (an equivalent noise bandwidth of 1.5)
  const window = hannPeriodic(1000);
  let sum = 0;
  let squares = 0;
  for (const value of window) {
    sum += value;
    squares += value * value;
  }
  assert.ok(Math.abs(sum - 500) < 1e-9);
  assert.ok(Math.abs(squares - 375) < 1e-9);
  assert.equal(window[0], 0);
  assert.ok(largestDifference(hannSymmetric(5), [0, 0.5, 1, 0.5, 0]) < 1e-15);
});

test("the mel scale is Slaney's, as librosa's documentation gives it", () => {
  assert.ok(Math.abs(hzToMel(60) - 0.9) < 1e-12);
  assert.deepEqual([110, 220, 440].map((hz) => Number(hzToMel(hz).toFixed(2))), [1.65, 3.3, 6.6]);
  assert.ok(Math.abs(melToHz(3) - 200) < 1e-9);
  assert.ok(Math.abs(melToHz(hzToMel(4321)) - 4321) < 1e-9);
  const frequencies = melFrequencies(40, 0, 11025);
  const documented = [0, 85.317, 170.635, 255.952, 341.269, 426.586, 511.904, 597.221, 682.538, 767.855, 853.173,
    938.49, 1024.856, 1119.114, 1222.042, 1334.436];
  documented.forEach((hz, index) => assert.ok(Math.abs(frequencies[index] - hz) < 1e-3, `band ${index}`));
  assert.equal(frequencies[39], 11025);
});

test('each mel band is a triangle of area-normalised weights over its own bins', () => {
  const filters = melFilters(22050, 2048);
  assert.equal(filters.length, 128);
  for (const band of filters) {
    assert.ok(band.weights.length > 0);
    assert.ok(band.weights.every((weight) => weight >= 0));
  }
  // Slaney's norm: the weights' height is 2 / the band's width (Hz), so its area under the bins' spacing is about 1
  const middle = filters[100];
  const binHz = 22050 / 2048;
  const area = middle.weights.reduce((sum, weight) => sum + weight * binHz, 0);
  assert.ok(Math.abs(area - 1) < 0.05, `area ${area}`);
});

test('the DCT basis is orthonormal', () => {
  const basis = dctBasis(128, 20);
  for (let first = 0; first < 20; first++) {
    for (let second = 0; second < 20; second++) {
      const dot = basis[first].reduce((sum, value, index) => sum + value * basis[second][index], 0);
      assert.ok(Math.abs(dot - (first === second ? 1 : 0)) < 1e-12);
    }
  }
});

test('resampling keeps a tone where it was and takes out what would alias', () => {
  const rate = 48000;
  const tone = (hz: number) => Float64Array.from({ length: rate }, (_, n) => Math.sin((2 * Math.PI * hz * n) / rate));
  const kept = resample(tone(1000), rate, 22050);
  assert.equal(kept.length, Math.ceil((rate * 22050) / rate));
  let largestError = 0;
  for (let m = 2000; m < kept.length - 2000; m++) {
    largestError = Math.max(largestError, Math.abs(kept[m] - Math.sin((2 * Math.PI * 1000 * m) / 22050)));
  }
  assert.ok(largestError < 1e-4, `a 1 kHz tone off by ${largestError}`);
  const aliased = resample(tone(13000), rate, 22050);
  const level = Math.sqrt(aliased.slice(2000, -2000).reduce((sum, value) => sum + value * value, 0) / 18050);
  assert.ok(20 * Math.log10(level + 1e-30) < -90, `13 kHz left at ${20 * Math.log10(level)} dB`);
  const halved = resample(tone(1000), 2, 1);
  assert.equal(halved.length, rate / 2);
});

test("'valid' correlation and sliding energy are the direct sums", () => {
  const later = noise(300, 7);
  const piece = noise(100, 8);
  const products = correlateValid(later, piece);
  assert.equal(products.length, 201);
  const energy = slidingEnergy(later, 100);
  for (const shift of [0, 57, 200]) {
    let direct = 0;
    let squares = 0;
    for (let n = 0; n < 100; n++) {
      direct += piece[n] * later[shift + n];
      squares += later[shift + n] ** 2;
    }
    assert.ok(Math.abs(products[shift] - direct) < 1e-10);
    assert.ok(Math.abs(energy[shift] - squares) < 1e-10);
  }
});
