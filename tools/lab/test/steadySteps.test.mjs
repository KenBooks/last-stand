// The game's steps in a co-op room kept to the real clock (src/core/steadySteps.ts, #1018): a slow frame steps the
// time since the last step in short steps, each stamped with its own moment; frames late in coming let a tick step
// the game between them; solo, and at a good frame rate, nothing changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STEP_MOST, caughtUp, frameCatchesUp, stepNow, stepTo, tickDue, tickTo,
} from '../../../src/core/steadySteps.ts';

/** The steps `stepTo(now)` takes from where the steps came to: each one's length (s) and its moment (ms). */
function stepsTo(now, take = stepTo) {
  const steps = [];
  take(now, (dt) => steps.push({ dt, at: stepNow() }));
  return steps;
}

test('a frame a second steps the whole second in steps of at most STEP_MOST, each at its own moment', () => {
  caughtUp(1000);
  assert.equal(frameCatchesUp(2000, true), true);
  const steps = stepsTo(2000);
  const total = steps.reduce((sum, step) => sum + step.dt, 0);
  assert.ok(Math.abs(total - 1) < 1e-9, `stepped ${total} s of 1`);
  assert.ok(steps.every((step) => step.dt <= STEP_MOST + 1e-12));
  assert.equal(steps.length, 20);
  const moments = steps.map((step) => step.at);
  assert.deepEqual(moments, [...moments].sort((a, b) => a - b), 'the moments go on');
  assert.equal(new Set(moments).size, moments.length, 'every step its own moment');
  assert.equal(moments.at(-1), 2000);
});

test('solo, or at a good frame rate, a frame takes its own step', () => {
  caughtUp(1000);
  assert.equal(frameCatchesUp(2000, false), false, 'solo');
  assert.equal(frameCatchesUp(1000 + 1000 / 60, true), false, 'at 60 fps');
  assert.equal(frameCatchesUp(1000 + 1000 / 25, true), false, 'at 25 fps: within a step');
});

test('between late frames a tick steps the game at about 30 Hz, and the next frame steps on from it', () => {
  caughtUp(1000);
  assert.equal(tickDue(1030, true), false, 'the frame is not late yet');
  assert.equal(tickDue(1060, false), false, 'solo: never');
  assert.equal(tickDue(1060, true), true);
  assert.equal(stepsTo(1060, tickTo).reduce((sum, step) => sum + step.dt, 0).toFixed(3), '0.060');
  assert.equal(tickDue(1080, true), false, 'a tick\'s time not gone since the last step');
  assert.equal(tickDue(1095, true), true);
  stepsTo(1095, tickTo);
  assert.equal(frameCatchesUp(1100, true), true, 'a frame after a tick steps from it');
  const frame = stepsTo(1100);
  assert.ok(Math.abs(frame.reduce((sum, step) => sum + step.dt, 0) - 0.005) < 1e-9);
});

test('past the catch-up\'s most the rest is let go, as solo', () => {
  caughtUp(0);
  const total = stepsTo(10000).reduce((sum, step) => sum + step.dt, 0);
  assert.ok(Math.abs(total - 1.5) < 1e-9, `stepped ${total} s`);
});

test('outside a step the moment is the page\'s clock', () => {
  const before = performance.now();
  const now = stepNow();
  assert.ok(now >= before && now <= performance.now());
});

test('stepTo marks only the final catch-up step as last and reports whether any step ran', () => {
  caughtUp(1000);
  const flags = [];
  assert.equal(stepTo(1150, (_dt, last) => flags.push(last)), true);
  assert.deepEqual(flags, [false, false, true]);
  assert.equal(stepTo(1150.2, () => { throw new Error('should not run'); }), false);
});
