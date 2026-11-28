// The fight service's headroom (headroom.mjs): each line it refuses a room at, and the hysteresis of its cores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Headroom, LIMITS, p90 } from '../headroom.mjs';

/** A machine of 2 cores and 1 GB, nothing on it. */
const machine = () => new Headroom({ cores: 2, memoryMb: 1024 });

/** `room` busy `share` of a core every second for a minute, up to `now`. */
function busyFor(headroom, room, share, now = 60) {
  for (let at = now - 59; at <= now; at++) headroom.record(room, at, share * 1000, 1);
}

test('an idle machine takes a room', () => {
  assert.deepEqual(machine().admit(60, 100), { ok: true, why: '' });
});

test('its cores past 70% refuse, and only under 60% take rooms again', () => {
  const headroom = machine();
  busyFor(headroom, 'a', 0.75);
  busyFor(headroom, 'b', 0.75);
  assert.match(headroom.admit(60, 100).why, /cores 75% full/);
  // (65%: still refused, between the lines)
  headroom.forget('b');
  busyFor(headroom, 'b', 0.55);
  assert.equal(headroom.admit(60, 100).ok, false);
  headroom.forget('b');
  busyFor(headroom, 'b', 0.4);
  assert.equal(headroom.admit(60, 100).ok, true);
});

test('a room\'s seconds older than the window count for nothing', () => {
  const headroom = machine();
  busyFor(headroom, 'a', 1.9, 60);
  assert.equal(headroom.admit(60, 100).ok, false);
  assert.equal(headroom.cpuShare(200), 0);
});

test('a room whose steps\' 90th percentile is over 25 ms refuses', () => {
  const headroom = machine();
  headroom.record('a', 1, 10, LIMITS.stepP90Ms + 1);
  assert.match(headroom.admit(1, 100).why, /steps at 26 ms/);
});

test('memory under two rooms and a margin refuses', () => {
  const headroom = machine();
  const tight = 1024 - (2 * LIMITS.roomMb + LIMITS.marginMb) + 1;
  assert.match(headroom.admit(1, tight).why, /MB free/);
  assert.equal(headroom.admit(1, tight - 2).ok, true);
});

test('builds under way are held to half its cores', () => {
  const headroom = machine();
  headroom.building(1);
  assert.match(headroom.admit(1, 100).why, /1 battlegrounds building/);
  headroom.building(-1);
  assert.equal(headroom.admit(1, 100).ok, true);
});

test('p90 is the value 90% of them are at or under', () => {
  assert.equal(p90([]), 0);
  assert.equal(p90([5]), 5);
  assert.equal(p90([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), 10);
  assert.equal(p90([...Array(100).keys()]), 90);
});
