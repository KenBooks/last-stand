// How smoothly a camera moved as a film's does (page/filmSmooth.ts): a cubic's ease kicks at its ends, a quintic's
// doesn't, and a turn is read as an angle a frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KICK_MOST, fastestTurn, kickOf } from '../page/filmSmooth.ts';

/** A point `x` along a line. */
const along = (x) => ({ x, y: 0, z: 0 });
/** Frames from 0 to `to` over `frames` by `curve` (0 to 1), still for 10 before and after. */
const moved = (to, frames, curve) => [...Array(frames + 21).keys()].map((i) => {
  const t = Math.min(1, Math.max(0, (i - 10) / frames));
  return along(to * curve(t));
});
const cubic = (t) => t * t * (3 - 2 * t);
const quintic = (t) => t * t * t * (t * (6 * t - 15) + 10);

test('a cubic ease over half a second kicks as it sets off', () => {
  const read = kickOf(moved(3, 30, cubic));
  assert.ok(read.kick > KICK_MOST, `${read.kick}`);
});

test('a quintic ease over 0.8 s does not kick', () => {
  const read = kickOf(moved(3, 48, quintic));
  assert.ok(read.kick < KICK_MOST, `${read.kick}`);
});

test('a cut is all kick', () => {
  const read = kickOf([along(0), along(0), along(3), along(3)]);
  assert.ok(read.kick >= 1);
});

test('nothing moved reads no kick', () => {
  assert.deepEqual(kickOf([along(1), along(1)]), { kick: 0, at: -1 });
});

test('a turn is read in degrees a frame', () => {
  const cameras = [along(0), along(0), along(0)];
  const aheads = [{ x: 1, y: 0, z: 0 }, { x: 1, y: 0, z: 1 }, { x: 0, y: 0, z: 1 }];
  assert.ok(Math.abs(fastestTurn(cameras, aheads) - 45) < 1e-9);
});
