// The analysis librosa's functions were ported for, on signals whose answer is known: a tone's pitch class and
// tuning, a click track's onsets, tempo and beats.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beatTrack, localMaxima } from '../dsp/beatTrack.ts';
import { roundHalfEven } from '../dsp/stats.ts';
import { chromaCqt, cqtFrequencies } from '../dsp/cqt.ts';
import { onsetStrength } from '../dsp/onset.ts';
import { estimateTuning, pitchTuning } from '../dsp/tuning.ts';

const RATE = 22050;

/** `seconds` of a sine at `hz`, at the analysis rate. */
function sine(hz: number, seconds: number): Float32Array {
  const length = Math.round(seconds * RATE);
  return Float32Array.from({ length }, (_, n) => 0.5 * Math.sin((2 * Math.PI * hz * n) / RATE));
}

/** `seconds` of short noise bursts every `every` s, from `first` s. */
function clicks(every: number, seconds: number, first = 0.25): Float32Array {
  const signal = new Float32Array(Math.round(seconds * RATE));
  let state = 1;
  for (let at = first; at < seconds; at += every) {
    const start = Math.round(at * RATE);
    for (let n = 0; n < 200 && start + n < signal.length; n++) {
      state = (state * 1664525 + 1013904223) % 4294967296;
      signal[start + n] = (state / 4294967296 - 0.5) * Math.exp(-n / 40);
    }
  }
  return signal;
}

test("numpy's rounding and librosa's localmax (its documentation's example)", () => {
  assert.deepEqual([0.5, 1.5, 2.5, -0.5, 2.4, 2.6].map((value) => roundHalfEven(value) + 0), [0, 2, 2, 0, 2, 3]);
  const maxima = localMaxima([1, 0, 1, 2, -1, 0, -2, 1]);
  assert.deepEqual(Array.from(maxima, Boolean), [false, false, false, true, false, true, false, true]);
});

test('the tuning is read off the peaks, to a hundredth of a bin', () => {
  assert.equal(pitchTuning([440, 880, 220], 36), 0);
  const sharp = 440 * 2 ** (0.2 / 36);
  assert.ok(Math.abs(pitchTuning([sharp], 36) - 0.2) < 0.011);
  const estimated = estimateTuning(sine(sharp, 2), RATE, 36);
  assert.ok(Math.abs(estimated - 0.2) < 0.021, `a tone 0.2 bins sharp read as ${estimated}`);
});

test("the CQT's bins start at C1 and a tone's chroma peaks at its pitch class", () => {
  const frequencies = cqtFrequencies(0);
  assert.equal(frequencies.length, 252);
  assert.ok(Math.abs(frequencies[0] - 32.70319566257483) < 1e-9);
  assert.ok(Math.abs(frequencies[36] - 2 * frequencies[0]) < 1e-9);
  const chroma = chromaCqt(sine(440, 3), RATE, 512);
  const middle = Math.floor(chroma.frames / 2);
  const row = chroma.values.slice(middle * 12, middle * 12 + 12);
  assert.equal(row.indexOf(Math.max(...row)), 9, `A4's chroma ${Array.from(row, (value) => value.toFixed(2))}`);
  assert.equal(Math.max(...row), 1);
});

test('onsets rise where the clicks are, shifted to where they are heard', () => {
  const hop = 64;
  const strength = onsetStrength(clicks(0.5, 4), RATE, hop);
  assert.equal(strength.length, 1 + Math.floor((4 * RATE) / hop));
  for (const at of [0.75, 1.25, 1.75, 2.25]) {
    const frame = Math.round((at * RATE) / hop);
    const near = strength.slice(frame - 3, frame + 4);
    const away = strength.slice(frame + 40, frame + 60);
    assert.ok(Math.max(...near) > 5 * Math.max(...away), `no onset at ${at} s`);
  }
});

test('a click track at 120 beats a minute is tracked at 120, a beat on each click', () => {
  const hop = 64;
  const tracked = beatTrack(onsetStrength(clicks(0.5, 12), RATE, hop), RATE, hop);
  assert.ok(Math.abs(tracked.tempo - 120) < 1, `tempo ${tracked.tempo}`);
  const times = tracked.frames.map((frame) => (frame * hop) / RATE);
  assert.ok(times.length >= 18, `${times.length} beats`);
  for (const time of times) {
    const offClick = Math.abs(((time - 0.25 + 0.25) % 0.5) - 0.25);
    assert.ok(offClick < 0.02, `a beat at ${time.toFixed(3)} s, ${offClick.toFixed(3)} s off its click`);
  }
});
