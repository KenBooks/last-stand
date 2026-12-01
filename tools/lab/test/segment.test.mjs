// A point's nearest point on a segment (page/segment.ts): along it, past either end, and on a segment away from the
// origin, where the old helper's answer (a + a t) went wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vec3 } from '../page/sceneApi.ts';
import { nearestOnSegment } from '../page/segment.ts';

const v = (x, y, z) => new Vec3(x, y, z);

test('a point beside a segment away from the origin is nearest its foot on it', () => {
  // (a knee at 0, -44, 15 and its ankle 40 cm under it: a point 11 cm before the knee)
  const out = v(0, 0, 0);
  const t = nearestOnSegment(v(0, -0.41, 0.26), v(0, -0.44, 0.15), v(0, -0.84, 0.15), out);
  assert.equal(t, 0);
  assert.ok(out.distanceTo(v(0, -0.44, 0.15)) < 1e-9, `nearest ${out.toArray()}`);
  assert.ok(Math.abs(out.distanceTo(v(0, -0.41, 0.26)) - Math.hypot(0.03, 0.11)) < 1e-9);
});

test('a point beside the middle of a segment is nearest its middle', () => {
  const out = v(0, 0, 0);
  const t = nearestOnSegment(v(1, 1, 0.5), v(2, 0, 0), v(2, 2, 0), out);
  assert.ok(Math.abs(t - 0.5) < 1e-9);
  assert.ok(out.distanceTo(v(2, 1, 0)) < 1e-9);
});

test('a point past either end is nearest that end', () => {
  const out = v(0, 0, 0);
  assert.equal(nearestOnSegment(v(5, 0, 0), v(1, 0, 0), v(2, 0, 0), out), 1);
  assert.ok(out.distanceTo(v(2, 0, 0)) < 1e-9);
  assert.equal(nearestOnSegment(v(-5, 0, 0), v(1, 0, 0), v(2, 0, 0), out), 0);
  assert.ok(out.distanceTo(v(1, 0, 0)) < 1e-9);
});

test('a segment of no length is its point', () => {
  const out = v(0, 0, 0);
  assert.equal(nearestOnSegment(v(3, 4, 0), v(1, 1, 1), v(1, 1, 1), out), 0);
  assert.ok(out.distanceTo(v(1, 1, 1)) < 1e-9);
});
