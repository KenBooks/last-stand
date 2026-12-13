import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrbMotion } from '../../../src/ui/orbMotion.ts';
import { BAND, paintWater, waterHeight } from '../../../src/ui/sculpt/orbWater.ts';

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

test('a second impulse adds to a returning wave or cancels it at the opposite phase', () => {
  const at = (second, delay = Math.PI / 14) => {
    const m = new OrbMotion();
    const step = (t, x) => m.step(t, x, 0, 1, 0, Math.PI / 2, 0.62, false);
    step(0, 0);
    step(0.01, 3);
    // Half a cycle later the spring crosses level with reversed velocity.
    step(delay / 2, 3);
    step(delay, 3);
    step(delay + 0.06, 3 + second);
    return Math.abs(m.roll.height);
  };
  const remaining = 3 * Math.exp(-5 * Math.PI / 14);
  assert.ok(at(remaining) < 0.001);
  assert.ok(at(-remaining) > 1.9 * at(0));
  // Exactly the same push that cancelled at half a period reinforces at a full one.
  assert.ok(at(remaining, 2 * Math.PI / 14) > at(0, 2 * Math.PI / 14) * 3);
});

test('orbiting a moving wave carries the displacement and momentum into the new view', () => {
  const m = new OrbMotion();
  m.step(0, 4, 0, 1, 0, 0, 0.55, false);
  m.step(0.06, 0, 0, 1, 0, 0, 0.55, false);
  assert.ok(m.roll.height > 0.3);
  m.step(0.07, 0, 0, 0, 1, 0, 0.55, false);
  assert.equal(m.roll.height, 0);
  assert.ok(m.pitch.height > 0.3 && m.pitch.speed > 0);
});

test('a diagonal wave lifts one quarter of the bowl and cancels on the other diagonal', () => {
  const rise = (x, z) => waterHeight(x, z, 0.7, 0.7) - waterHeight(x, z, 0, 0);
  assert.ok(rise(0.55, -0.55) > 0.15);
  assert.ok(rise(-0.55, 0.55) < -0.15);
  assert.ok(Math.abs(rise(0.55, 0.55)) < 0.05);
});

function render(red, fill, roll, pitch, w = 144) {
  const h = Math.ceil(w * BAND);
  const pixels = new Uint8ClampedArray(w * h * 4);
  paintWater(pixels, w, h, red, fill, roll, pitch, 0);
  return { pixels, w, h };
}

test('the actual lip moves between the old angle bins and stays continuous across their edges', () => {
  for (const red of [true, false]) {
    const tilt = (roll) => {
      const { pixels, w, h } = render(red, 0.5, roll, 0);
      const centre = (from, to) => {
        let sum = 0, moment = 0;
        for (let i = from; i < to; i++) {
          for (let j = 0; j < h; j++) {
            const p = (j * w + i) * 4;
            const bright = pixels[p + 1] * pixels[p + 3];
            sum += bright;
            moment += bright * j;
          }
        }
        return moment / sum;
      };
      return centre(14, 54) - centre(90, 130);
    };
    assert.ok(tilt(0.8) > 8);
    assert.ok(tilt(0.08) - tilt(0.02) > 0.5);
    assert.ok(Math.abs(tilt(0.101) - tilt(0.099)) < 0.25);
    assert.notDeepEqual(render(red, 0.5, 0, 0.02).pixels, render(red, 0.5, 0, 0.08).pixels);
  }
});

test('the whole reflection stays in the sphere at all fills, including at maximum diagonal tilt', () => {
  for (const width of [65, 144, 287]) {
    for (const fill of [0, 0.003, 0.03, 0.15, 0.5, 0.83, 0.97, 0.997, 1]) {
      for (const roll of [-1, 0, 1]) for (const pitch of [-1, 0, 1]) {
        const { pixels, w, h } = render(false, fill, roll, pitch, width);
        let visible = 0;
        for (let i = 0; i < w * h; i++) {
          if (!pixels[i * 4 + 3]) continue;
          const x = (i % w + 0.5) / w - 0.5;
          const y = 0.5 - fill + ((Math.floor(i / w) + 0.5) / h - 0.5) * BAND;
          assert.ok(x * x + y * y <= 0.25);
          visible++;
        }
        if (fill === 0 || fill === 1) assert.equal(visible, 0);
        else if (fill >= 0.03 && fill <= 0.97) assert.ok(visible > 0);
      }
    }
  }
});
