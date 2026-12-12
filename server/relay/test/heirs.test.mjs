// Who takes a room as its host leaves (heirs.mjs), each rule on its own: open sockets first, a machine fit to run the
// fight (unless our server runs it), the least round trip, then the one in the room longest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIT_OF_BEST, TRIP_SLACK, heirAmong, powerOf } from '../heirs.mjs';

/** A player as `heirAmong` reads one: open, unmeasured and untimed unless said. */
const player = (id, { open = true, power = null, rtt = null } = {}) => ({ id, open, power, rtt });

test('with nothing measured, the room goes to the player in it longest', () => {
  assert.equal(heirAmong([player('a'), player('b')]), 'a');
  assert.equal(heirAmong([]), '');
});

test('a player whose socket is open goes before one held for the grace', () => {
  assert.equal(heirAmong([player('a', { open: false, rtt: 5 }), player('b', { rtt: 90 })]), 'b');
  // (nobody open: the one in the room longest still takes it, as one may come back)
  assert.equal(heirAmong([player('a', { open: false }), player('b', { open: false })]), 'a');
});

test('a machine too slow to run the fight is passed over, however near', () => {
  const slowPhone = player('phone', { power: 40, rtt: 10 });
  const laptop = player('laptop', { power: 8, rtt: 80 });
  assert.equal(heirAmong([slowPhone, laptop]), 'laptop');
  // (a phone as fast as the laptop is judged by its measure alone: the nearer of the two takes it)
  const fastPhone = player('phone', { power: 8 * FIT_OF_BEST, rtt: 10 });
  assert.equal(heirAmong([laptop, fastPhone]), 'phone');
});

test('a machine that measured nothing yields to one that did', () => {
  assert.equal(heirAmong([player('old', { rtt: 5 }), player('new', { power: 12, rtt: 60 })]), 'new');
});

test('of the machines fit to fight, the one nearest the relay takes it', () => {
  const players = [player('far', { power: 6, rtt: 140 }), player('near', { power: 7, rtt: 30 })];
  assert.equal(heirAmong(players), 'near');
});

test('round trips within the slack of the least are alike: the one in the room longest takes it', () => {
  const players = [player('first', { power: 6, rtt: 30 + TRIP_SLACK }), player('second', { power: 6, rtt: 30 })];
  assert.equal(heirAmong(players), 'first');
  players[0].rtt = 31 + TRIP_SLACK;
  assert.equal(heirAmong(players), 'second');
});

test('where our fight server runs the fights, the machine counts for nothing: the nearest takes it', () => {
  const players = [player('fast', { power: 5, rtt: 120 }), player('slow', { power: 60, rtt: 20 })];
  assert.equal(heirAmong(players, { serverFights: true }), 'slow');
  assert.equal(heirAmong(players), 'fast');
});

test('the canary hands the room by the order joined alone', () => {
  const players = [player('slow', { power: 60, rtt: 200 }), player('fast', { power: 5, rtt: 10 })];
  assert.equal(heirAmong(players, { byJoin: true }), 'slow');
});

test('a game\'s measure is read only where it means something', () => {
  assert.equal(powerOf({ ms: 7.5 }), 7.5);
  for (const ms of [0, -3, 'x', Infinity, 1e6, undefined]) assert.equal(powerOf({ ms }), null, `read ${ms}`);
});
