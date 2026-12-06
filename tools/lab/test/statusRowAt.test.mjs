// Where the status row stands on a desktop (src/ui/statusRowAt.ts): in the window's bottom left corner, two columns
// beside the bottom bar, where the bar leaves the corner the room; over the bar where it doesn't: over the health's
// bar while that has the room, at the bar's left edge over the orb and the keys where it hasn't, and over the
// Frenzy's pips where it reaches under them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CORNER, OVER_BAR, OVER_FRENZY, OVER_KEYS, ROW_WIDE, statusPlace,
} from '../../../src/ui/statusRowAt.ts';

/** the health's side at its full width: its orb's room (80) and its bar (300), less the keys' overlap (3) */
const FULL_SIDE = 377;
/** the health's side as an orb alone: its neck piece (116), less the keys' overlap */
const ORB_SIDE = 113;
/** where the Frenzy's pips begin over keys 505 px wide: five pips (198 px wide), and ten under Unchained (263) */
const PIPS_AT = { five: (505 - 198) / 2, ten: (505 - 263) / 2 };
/** the corner's room left of the bar: a 1920x1080 window's (the HUD at 1.28), and one too small for two columns */
const ROOM = { wide: 118, none: 60 };
/** the least room the corner's columns take: their width and the least kept each side */
const LEAST_ROOM = CORNER.wide + 2 * CORNER.least;

test('with room in the corner the row stands there, in from the window\'s edge, near the window\'s foot', () => {
  const place = statusPlace({ room: ROOM.wide, reach: FULL_SIDE, frenzyAt: Infinity });
  assert.deepEqual(place, { corner: true, left: CORNER.inset, foot: CORNER.foot });
});

test('in a corner with little room the columns stand in its middle, clear of the bar beside them', () => {
  const place = statusPlace({ room: LEAST_ROOM, reach: ORB_SIDE, frenzyAt: 0 });
  assert.deepEqual(place, { corner: true, left: CORNER.least, foot: CORNER.foot });
  assert.equal(place.left + CORNER.wide + CORNER.least, LEAST_ROOM);
});

test('a corner a px short of the columns\' room sends the row over the bar', () => {
  const place = statusPlace({ room: LEAST_ROOM - 1, reach: FULL_SIDE, frenzyAt: Infinity });
  assert.equal(place.corner, false);
  assert.equal(place.foot, OVER_BAR);
});

test('over a full bar the row ends where the keys begin, at the bar\'s height', () => {
  const place = statusPlace({ room: ROOM.none, reach: FULL_SIDE, frenzyAt: Infinity });
  assert.deepEqual(place, { corner: false, left: ROOM.none + FULL_SIDE - ROW_WIDE, foot: OVER_BAR });
});

test('the Frenzy never moves a row that stands whole over the health\'s side', () => {
  const place = statusPlace({ room: ROOM.none, reach: ROW_WIDE, frenzyAt: 0 });
  assert.deepEqual(place, { corner: false, left: ROOM.none, foot: OVER_BAR });
});

test('over an orb alone the row starts at the bar\'s left edge, clear of the orb and the keys', () => {
  const place = statusPlace({ room: ROOM.none, reach: ORB_SIDE, frenzyAt: Infinity });
  assert.deepEqual(place, { corner: false, left: ROOM.none, foot: OVER_KEYS });
});

test('over an orb alone five pips of Frenzy stand clear of the row beside them', () => {
  assert.equal(statusPlace({ room: 0, reach: ORB_SIDE, frenzyAt: PIPS_AT.five }).foot, OVER_KEYS);
});

test('over an orb alone Unchained\'s ten pips reach the row, which stands over them', () => {
  assert.equal(statusPlace({ room: 0, reach: ORB_SIDE, frenzyAt: PIPS_AT.ten }).foot, OVER_KEYS + OVER_FRENZY);
});

test('over the keys alone the row stands over the Frenzy\'s pips, and at the keys\' height without them', () => {
  assert.equal(statusPlace({ room: 0, reach: 0, frenzyAt: PIPS_AT.five }).foot, OVER_KEYS + OVER_FRENZY);
  assert.equal(statusPlace({ room: 0, reach: 0, frenzyAt: Infinity }).foot, OVER_KEYS);
});

test('over a bar drawn smaller the row keeps its clearance over the keys, not its height over the window', () => {
  const fit = 0.6;
  const whole = statusPlace({ room: 0, reach: ORB_SIDE, frenzyAt: Infinity });
  const small = statusPlace({ room: 0, reach: ORB_SIDE * fit, frenzyAt: Infinity, fit });
  // (the keys stand 105 px up at the HUD's size, 63 on a bar 0.6 of it: the row 42 px lower, as clear of them)
  assert.equal(whole.foot - small.foot, 42);
  assert.equal(statusPlace({ room: 0, reach: ORB_SIDE, frenzyAt: Infinity, fit: 1 }).foot, OVER_KEYS);
});
