import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrbMotion } from '../../../src/ui/orbMotion.ts';
import { WAVE, EDDY, waterSheet } from '../../../src/ui/sculpt/orbWater.ts';

test('an equal speed turn tips the surface opposite the acceleration at different frame rates', () => {
  for (const fps of [20, 60, 144]) {
    const m = new OrbMotion();
    // Quarter cycle: feet are level, so these samples isolate inertia.
    const at = (i, x, z) => m.step(i / fps, x, z, 1, 0, Math.PI / 2, 0.55, false);
    at(0, 4, 0);
    at(1, -4, 0);
    assert.ok(m.roll.height > 0);
    at(2, -4, 0);
    assert.ok(m.roll.height > 0.2);
    at(3, 0, -4);
    assert.ok(m.pitch.height < 0);
    for (let frame = 4; frame < fps * 2; frame++) at(frame, 0, 0);
    assert.ok(Math.max(Math.abs(m.roll.height), Math.abs(m.pitch.height)) < 0.002);
  }
});

test('camera motion alone, pause, full and empty orbs and reduced motion leave the liquid level', () => {
  const m = new OrbMotion();
  m.step(0, 0, 0, 1, 0, 0, 0.45, false);
  m.step(0.05, 0, 0, 0, 1, 0, 0.45, false);
  m.step(0.05, 4, 0, 0, 1, 1, 0.45, false);
  assert.equal(m.roll.height, 0);
  assert.equal(m.pitch.height, 0);
  for (const [i, share] of [0, 1, 0.45].entries()) {
    m.step(0.1 + i * 0.01, 4, 3, 1, 0, 1, share, share === 0.45);
    assert.equal(m.roll.height, 0);
    assert.equal(m.pitch.height, 0);
  }
});

test('damage sends a ripple, regen raises bubbles and a change of hero time resets the spring', () => {
  const m = new OrbMotion();
  m.step(1, 0, 0, 1, 0, 0, 1, false);
  m.step(1.05, 0, 0, 1, 0, 0, 0.5, false);
  assert.ok(m.pitch.height < -0.2);
  m.step(1.1, 0, 0, 1, 0, 0, 0.52, false);
  assert.ok(m.rising > 0);
  m.step(0, 0, 0, 1, 0, 0, 0.52, false);
  assert.equal(m.pitch.height, 0);
});

test('a positive roll puts the lit lip higher on the right of both glasses', () => {
  for (const red of [true, false]) {
    const { pixels, w } = waterSheet(true, red, 1);
    const lip = (x) => {
      const left = (WAVE.cols - 1) * WAVE.w;
      const top = (WAVE.rows - 1) / 2 * WAVE.h;
      const values = Array.from({ length: WAVE.h }, (_, y) =>
        pixels[4 * ((top + y) * w + left + x) + 1]);
      return values.indexOf(Math.max(...values));
    };
    assert.ok(lip(39) + 4 < lip(13));
  }
});

test('two sets of water pictures fit within 1.2 MiB per 1080p scale and have clear tile gutters', () => {
  let bytes = 0;
  for (const plan of [WAVE, EDDY]) {
    const { pixels, w, h } = waterSheet(plan === WAVE, true, 1.28);
    bytes += pixels.byteLength * 2;
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y += h / plan.rows) assert.equal(pixels[(y * w + x) * 4 + 3], 0);
    }
  }
  assert.ok(bytes <= 1.2 * 1024 * 1024, String(bytes));
});
